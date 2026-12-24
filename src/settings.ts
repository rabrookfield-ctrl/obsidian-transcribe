import { App, PluginSettingTab, Setting } from "obsidian";

export type OutputMode = "cursor" | "append";

export interface ObsidianTranscribeSettings {
  // OpenAI
  apiKey: string;
  sttModel: string;
  sttLanguage?: string;
  refineModel: string;
  refinePrompt: string;

  // Recording
  preferredMimeType: string;
  timesliceMs: number;
  maxRecordingSeconds: number;

  // Output
  outputMode: OutputMode;
  timestampFormat: string;
  recordingsFolder: string;
  transcriptsFolder: string;

  // Flagging
  confidenceLogprobThreshold: number;
  lowConfidenceTagOpen: string;
  lowConfidenceTagClose: string;

  // Debug
  storeDebugArtifacts: boolean;
}

export const DEFAULT_SETTINGS: ObsidianTranscribeSettings = {
  apiKey: "",
  sttModel: "gpt-4o-mini-transcribe",
  sttLanguage: "",
  refineModel: "gpt-4o-mini",
  refinePrompt:
    "What are the most likely exact words spoken here? Fix only obvious transcription errors (especially very low-confidence words). Convert to normal written prose.",

  preferredMimeType: "audio/webm;codecs=opus",
  timesliceMs: 1000,
  maxRecordingSeconds: 7200,

  outputMode: "cursor",
  timestampFormat: "###### dddd, MMMM DD, YYYY h:mm A [CST]",
  recordingsFolder: "Recordings/",
  transcriptsFolder: "Transcripts/",

  confidenceLogprobThreshold: -1.0,
  lowConfidenceTagOpen: "⟦LOW⟧",
  lowConfidenceTagClose: "⟦/LOW⟧",

  storeDebugArtifacts: false
};

export class ObsidianTranscribeSettingTab extends PluginSettingTab {
  private plugin: any;

  constructor(app: App, plugin: any) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl("h2", { text: "Obsidian Transcribe Settings" });

    containerEl.createEl("h3", { text: "OpenAI" });

    new Setting(containerEl)
      .setName("API Key")
      .setDesc("Stored locally in your Obsidian settings.")
      .addText((t) =>
        t
          .setPlaceholder("sk-...")
          .setValue(this.plugin.settings.apiKey)
          .onChange(async (v) => {
            this.plugin.settings.apiKey = v.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("STT model")
      .setDesc("Used for /v1/audio/transcriptions.")
      .addText((t) =>
        t.setValue(this.plugin.settings.sttModel).onChange(async (v) => {
          this.plugin.settings.sttModel = v.trim();
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("STT language (optional)")
      .setDesc("Example: en. Leave blank for auto-detect.")
      .addText((t) =>
        t.setValue(this.plugin.settings.sttLanguage ?? "").onChange(async (v) => {
          this.plugin.settings.sttLanguage = v.trim();
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Refine model")
      .setDesc("Used for /v1/responses.")
      .addText((t) =>
        t.setValue(this.plugin.settings.refineModel).onChange(async (v) => {
          this.plugin.settings.refineModel = v.trim();
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Refine prompt")
      .setDesc("Prepended to the flagged transcript for refinement.")
      .addTextArea((t) => {
        t.setValue(this.plugin.settings.refinePrompt);
        t.inputEl.rows = 4;
        t.onChange(async (v) => {
          this.plugin.settings.refinePrompt = v;
          await this.plugin.saveSettings();
        });
      });

    containerEl.createEl("h3", { text: "Recording" });

    new Setting(containerEl)
      .setName("Preferred mime type")
      .setDesc("Default: audio/webm;codecs=opus. Falls back if unsupported.")
      .addText((t) =>
        t.setValue(this.plugin.settings.preferredMimeType).onChange(async (v) => {
          this.plugin.settings.preferredMimeType = v.trim();
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Timeslice/chunk ms")
      .setDesc("MediaRecorder timeslice in ms. Default 1000.")
      .addText((t) =>
        t.setValue(String(this.plugin.settings.timesliceMs)).onChange(async (v) => {
          const n = Number(v);
          if (!Number.isFinite(n) || n < 100) return;
          this.plugin.settings.timesliceMs = Math.floor(n);
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Max recording seconds")
      .setDesc("Hard cap. Default 7200 (2 hours). OpenAI's upload limit is 25 MB (~3+ hours at typical quality).")
      .addText((t) =>
        t.setValue(String(this.plugin.settings.maxRecordingSeconds)).onChange(async (v) => {
          const n = Number(v);
          if (!Number.isFinite(n) || n < 10) return;
          this.plugin.settings.maxRecordingSeconds = Math.floor(n);
          await this.plugin.saveSettings();
        })
      );

    containerEl.createEl("h3", { text: "Output" });

    new Setting(containerEl)
      .setName("Output mode")
      .setDesc("Insert at cursor or append to end.")
      .addDropdown((d) =>
        d
          .addOption("cursor", "Insert at cursor")
          .addOption("append", "Append to end")
          .setValue(this.plugin.settings.outputMode)
          .onChange(async (v) => {
            this.plugin.settings.outputMode = v as any;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Timestamp format")
      .setDesc("Uses Obsidian's moment(). Default includes [CST] literal.")
      .addText((t) =>
        t.setValue(this.plugin.settings.timestampFormat).onChange(async (v) => {
          this.plugin.settings.timestampFormat = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Recordings folder")
      .setDesc("Where recorded audio is saved. Default Recordings/")
      .addText((t) =>
        t.setValue(this.plugin.settings.recordingsFolder).onChange(async (v) => {
          this.plugin.settings.recordingsFolder = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Transcripts folder")
      .setDesc("Where new transcript notes are created if no active note. Default Transcripts/")
      .addText((t) =>
        t.setValue(this.plugin.settings.transcriptsFolder).onChange(async (v) => {
          this.plugin.settings.transcriptsFolder = v;
          await this.plugin.saveSettings();
        })
      );

    containerEl.createEl("h3", { text: "Flagging" });

    new Setting(containerEl)
      .setName("Logprob threshold")
      .setDesc("Tokens with logprob below this will be wrapped. Default -1.0")
      .addText((t) =>
        t.setValue(String(this.plugin.settings.confidenceLogprobThreshold)).onChange(async (v) => {
          const n = Number(v);
          if (!Number.isFinite(n)) return;
          this.plugin.settings.confidenceLogprobThreshold = n;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("LOW tag open")
      .addText((t) =>
        t.setValue(this.plugin.settings.lowConfidenceTagOpen).onChange(async (v) => {
          this.plugin.settings.lowConfidenceTagOpen = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("LOW tag close")
      .addText((t) =>
        t.setValue(this.plugin.settings.lowConfidenceTagClose).onChange(async (v) => {
          this.plugin.settings.lowConfidenceTagClose = v;
          await this.plugin.saveSettings();
        })
      );

    containerEl.createEl("h3", { text: "Debug" });

    new Setting(containerEl)
      .setName("Store debug artifacts next to audio")
      .setDesc("Writes .stt.json, .flagged.txt, .refine-input.txt, .refined.txt, .request-ids.json")
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.storeDebugArtifacts).onChange(async (v) => {
          this.plugin.settings.storeDebugArtifacts = v;
          await this.plugin.saveSettings();
        })
      );
  }
}