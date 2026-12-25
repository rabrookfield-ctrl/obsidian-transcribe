import { Menu, Notice, Plugin, TFile } from "obsidian";
import { DEFAULT_SETTINGS, ObsidianTranscribeSettingTab, ObsidianTranscribeSettings } from "./settings";
import { SimpleRecorder } from "./recorder";
import { TranscribeModal } from "./modal";
import { ensureFolderExists, ensureTrailingSlash, joinPath, safeIsoTimestampForFilename, stripExtension } from "./utils";
import { openAIRefineTranscript, openAITranscribeAudio, openAITranscribeChunked, SttResult } from "./openai";
import { buildFlaggedTranscript } from "./flagging";
import { buildInsertBlock, insertIntoNote, resolveInsertTarget } from "./insert";
import { getBlobDurationSeconds } from "./audioDuration";

function isAudioFile(file: TFile): boolean {
  const ext = file.extension.toLowerCase();
  return ["webm", "mp3", "wav", "m4a", "ogg", "opus", "aac", "flac", "mp4"].includes(ext);
}

const AUDIO_EXT_TO_MIME: Record<string, string> = {
  webm: "audio/webm",
  ogg:  "audio/ogg",
  opus: "audio/ogg",
  mp3:  "audio/mpeg",
  wav:  "audio/wav",
  m4a:  "audio/mp4",
  mp4:  "audio/mp4",
  aac:  "audio/aac",
  flac: "audio/flac",
};

const AUDIO_MIME_TO_EXT: Record<string, string> = {
  "audio/webm":  "webm",
  "audio/ogg":   "ogg",
  "audio/mpeg":  "mp3",
  "audio/wav":   "wav",
  "audio/mp4":   "m4a",
  "audio/aac":   "aac",
  "audio/flac":  "flac",
};

function guessMimeFromExt(ext: string): string {
  return AUDIO_EXT_TO_MIME[ext.toLowerCase()] ?? "application/octet-stream";
}

// gpt-4o-transcribe / gpt-4o-mini-transcribe are considerably less reliable
// on long single-shot audio than whisper-1 (OpenAI recommends chunking for
// these models regardless of the 25 MB size cap). Force smaller batches for
// them so long recordings don't 500.
const GPT4O_TRANSCRIBE_MAX_BATCH_SECONDS = 300;

function isGpt4oTranscribeModel(model: string): boolean {
  return /^gpt-4o(-mini)?-transcribe/i.test(model.trim());
}

export default class ObsidianTranscribePlugin extends Plugin {
  settings!: ObsidianTranscribeSettings;

  async onload(): Promise<void> {
    await this.loadSettings();
    this.addSettingTab(new ObsidianTranscribeSettingTab(this.app, this));

    const recordAndTranscribe = () => {
      void this.startRibbonRecordingFlow();
    };

    // Keep the original ribbon button and expose the same action to mobile navigation.
    const ribbon = this.addRibbonIcon("mic", "Obsidian Transcribe", recordAndTranscribe);
    ribbon.addClass("obsidian-transcribe-ribbon");
    this.addCommand({
      id: "record-and-transcribe",
      name: "Record & transcribe",
      icon: "mic",
      callback: recordAndTranscribe,
    });

    // File explorer context menu
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu: Menu, file) => {
        if (!(file instanceof TFile)) return;
        if (!isAudioFile(file)) return;

        menu.addItem((item) => {
          item
            .setTitle("Transcribe with OpenAI")
            .setIcon("mic")
            .onClick(() => void this.transcribeExistingAudioFile(file));
        });
      })
    );
  }

  onunload(): void {}

  async loadSettings(): Promise<void> {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  private async startRibbonRecordingFlow(): Promise<void> {
    const recorder = new SimpleRecorder({
      preferredMimeType: this.settings.preferredMimeType,
      timesliceMs: this.settings.timesliceMs,
      maxSeconds: this.settings.maxRecordingSeconds,
      onTick: (s) => modal.updateTimer(s),
      onAutoStop: () => modal.notifyAutoStop()
    });

    const modal = new TranscribeModal(this.app, recorder, async (audioBlob, audioChunks, audioMime, autoStopped, abortController, recordedSeconds) => {
      await this.processRecordedBlob({
        audioBlob,
        audioChunks,
        audioMime,
        abortController,
        modal,
        overrideOutputMode: undefined,
        recordedSeconds
      });
    });

    modal.open();
  }

  private async transcribeExistingAudioFile(file: TFile): Promise<void> {
    const statusNotice = new Notice("Transcribing: starting…", 0);
    try {
      const bin = await this.app.vault.readBinary(file);
      const mime = guessMimeFromExt(file.extension);
      const audioBlob = new Blob([bin], { type: mime });

      const duration = await getBlobDurationSeconds(audioBlob);
      if (duration != null && duration > this.settings.maxRecordingSeconds) {
        statusNotice.hide();
        const limitMin = Math.round(this.settings.maxRecordingSeconds / 60);
        new Notice(`Audio is ${Math.round(duration)}s — max is ${this.settings.maxRecordingSeconds}s (${limitMin} min). Raise the limit in settings.`);
        return;
      }

      await this.processRecordedBlob({
        audioBlob,
        audioMime: mime,
        abortController: new AbortController(),
        modal: undefined,
        overrideOutputMode: "append",
        existingAudioFile: file,
        onStageChange: (stage) => {
          const labels: Record<string, string> = {
            transcribing: "Transcribing: sending to OpenAI…",
            flagging:     "Transcribing: analyzing confidence…",
            refining:     "Transcribing: refining with AI…",
            inserting:    "Transcribing: inserting into note…",
          };
          statusNotice.messageEl.setText(labels[stage] ?? stage);
        }
      });

      statusNotice.hide();
      new Notice("Transcription inserted.");
    } catch (e: any) {
      statusNotice.hide();
      console.error(e);
      new Notice(`Transcribe failed: ${e?.message ?? String(e)}`);
    }
  }

  private async processRecordedBlob(params: {
    audioBlob: Blob;
    audioChunks?: readonly Blob[];
    audioMime: string;
    abortController: AbortController;
    modal?: TranscribeModal;
    overrideOutputMode?: "cursor" | "append";
    existingAudioFile?: TFile;
    onStageChange?: (stage: string) => void;
    recordedSeconds?: number;
  }): Promise<void> {
    const { audioBlob, abortController, modal, overrideOutputMode, existingAudioFile } = params;
    const notifyStage = (stage: "saving" | "transcribing" | "flagging" | "refining" | "inserting" | "done") => {
      modal?.setProcessingStage(stage);
      params.onStageChange?.(stage);
    };

    // 1) Save audio (if it came from recording). If existing file, reuse its path for embed.
    let audioPath = existingAudioFile?.path;
    let audioBasePathForArtifacts = "";

    if (!audioPath) {
      notifyStage("saving");

      const folder = ensureTrailingSlash(this.settings.recordingsFolder || "Recordings/");
      await ensureFolderExists(this.app, folder);

      const ts = safeIsoTimestampForFilename(new Date());
      const ext = this.audioExtForMime(audioBlob.type || this.settings.preferredMimeType);
      let fileName = `${ts}_Recording.${ext}`;
      audioPath = joinPath(folder, fileName);
      let attempt = 0;
      while (this.app.vault.getAbstractFileByPath(audioPath)) {
        attempt++;
        fileName = `${ts}_Recording_${attempt}.${ext}`;
        audioPath = joinPath(folder, fileName);
      }

      const arrayBuffer = await audioBlob.arrayBuffer();
      await this.app.vault.createBinary(audioPath, arrayBuffer);

      audioBasePathForArtifacts = joinPath(folder, stripExtension(fileName));
    } else {
      audioBasePathForArtifacts = stripExtension(audioPath);
    }

    // 2) STT
    notifyStage("transcribing");

    const MAX_STT_BYTES = 25 * 1024 * 1024;

    let maxChunksPerBatch: number | undefined;
    if (
      isGpt4oTranscribeModel(this.settings.sttModel) &&
      params.recordedSeconds &&
      params.recordedSeconds > GPT4O_TRANSCRIBE_MAX_BATCH_SECONDS &&
      params.audioChunks?.length
    ) {
      maxChunksPerBatch = Math.max(
        1,
        Math.ceil((params.audioChunks.length * GPT4O_TRANSCRIBE_MAX_BATCH_SECONDS) / params.recordedSeconds)
      );
    }

    let stt: SttResult;
    if ((audioBlob.size > MAX_STT_BYTES || maxChunksPerBatch != null) && params.audioChunks?.length) {
      // Recording exceeded 25 MB, or the selected model needs shorter batches — transcribe
      // in batches using the raw MediaRecorder chunks.
      stt = await openAITranscribeChunked({
        settings: this.settings,
        chunks: params.audioChunks,
        mimeType: audioBlob.type || this.settings.preferredMimeType,
        fileName: audioPath.split("/").pop() || "audio.webm",
        abortSignal: abortController.signal,
        maxChunksPerBatch,
        onBatchProgress: (current, total) => {
          const msg = `Transcribing part ${current} of ${total}…`;
          modal?.setStatus(msg);
          params.onStageChange?.(msg);
        }
      });
    } else if (audioBlob.size > MAX_STT_BYTES) {
      const mb = (audioBlob.size / 1024 / 1024).toFixed(1);
      throw new Error(`Audio is ${mb} MB — OpenAI's limit is 25 MB. Convert the file to a compressed format (MP3, AAC) to reduce its size.`);
    } else {
      stt = await openAITranscribeAudio({
        settings: this.settings,
        audioBlob,
        fileName: audioPath.split("/").pop() || "audio.webm",
        abortSignal: abortController.signal
      });
    }

    if (stt.requestId) {
      console.log("OpenAI STT x-request-id:", stt.requestId);
    }

    // Debug artifacts: .stt.json
    if (this.settings.storeDebugArtifacts) {
      await this.writeDebugText(`${audioBasePathForArtifacts}.stt.json`, JSON.stringify(stt.raw, null, 2));
    }

    // 3) Flagging
    if (abortController.signal.aborted) return;
    notifyStage("flagging");

    const flagged = buildFlaggedTranscript({
      settings: this.settings,
      fallbackText: stt.text,
      tokens: stt.tokens
    });

    if (this.settings.storeDebugArtifacts) {
      await this.writeDebugText(`${audioBasePathForArtifacts}.flagged.txt`, flagged.flagged);
    }

    // 4) Refinement
    if (abortController.signal.aborted) return;
    notifyStage("refining");

    const refineInput = `${this.settings.refinePrompt}\n\n---\n\n${flagged.flagged}`;
    if (this.settings.storeDebugArtifacts) {
      await this.writeDebugText(`${audioBasePathForArtifacts}.refine-input.txt`, refineInput);
    }

    const refined = await openAIRefineTranscript({
      settings: this.settings,
      refineInputText: refineInput,
      abortSignal: abortController.signal
    });

    if (refined.requestId) {
      console.log("OpenAI Refine x-request-id:", refined.requestId);
    }

    if (this.settings.storeDebugArtifacts) {
      await this.writeDebugText(`${audioBasePathForArtifacts}.refined.txt`, refined.refinedText);
      await this.writeDebugText(
        `${audioBasePathForArtifacts}.request-ids.json`,
        JSON.stringify(
          { stt: stt.requestId ?? null, refine: refined.requestId ?? null },
          null,
          2
        )
      );
    }

    // 5) Insert into note
    if (abortController.signal.aborted) return;
    notifyStage("inserting");

    const target = await resolveInsertTarget(this.app, this.settings);
    const mode = overrideOutputMode ?? target.mode;

    const block = buildInsertBlock({
      settings: this.settings,
      audioPath,
      refinedText: refined.refinedText
    });

    await insertIntoNote({
      app: this.app,
      target: { file: target.file, mode },
      block
    });

    notifyStage("done");
  }

  private audioExtForMime(mime: string): string {
    const base = (mime || "").toLowerCase().split(";")[0].trim();
    return AUDIO_MIME_TO_EXT[base] ?? "webm";
  }

  private async writeDebugText(path: string, text: string): Promise<void> {
    const adapter = this.app.vault.adapter;
    try {
      await adapter.write(path, text);
    } catch (e) {
      try {
        const folder = path.split("/").slice(0, -1).join("/");
        if (folder) await ensureFolderExists(this.app, folder);
        await adapter.write(path, text);
      } catch (retryErr) {
        console.warn("writeDebugText: failed to write", path, e, retryErr);
      }
    }
  }
}
