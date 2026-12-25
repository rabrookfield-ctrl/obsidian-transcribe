"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => ObsidianTranscribePlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian5 = require("obsidian");

// src/settings.ts
var import_obsidian = require("obsidian");
var DEFAULT_SETTINGS = {
  apiKey: "",
  sttModel: "gpt-4o-mini-transcribe",
  sttLanguage: "",
  refineModel: "gpt-4o-mini",
  refinePrompt: "What are the most likely exact words spoken here? Fix only obvious transcription errors (especially very low-confidence words). Convert to normal written prose.",
  preferredMimeType: "audio/webm;codecs=opus",
  timesliceMs: 1e3,
  maxRecordingSeconds: 7200,
  outputMode: "cursor",
  timestampFormat: "###### dddd, MMMM DD, YYYY h:mm A [CST]",
  recordingsFolder: "Recordings/",
  transcriptsFolder: "Transcripts/",
  confidenceLogprobThreshold: -1,
  lowConfidenceTagOpen: "\u27E6LOW\u27E7",
  lowConfidenceTagClose: "\u27E6/LOW\u27E7",
  storeDebugArtifacts: false
};
var ObsidianTranscribeSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Obsidian Transcribe Settings" });
    containerEl.createEl("h3", { text: "OpenAI" });
    new import_obsidian.Setting(containerEl).setName("API Key").setDesc("Stored locally in your Obsidian settings.").addText(
      (t) => t.setPlaceholder("sk-...").setValue(this.plugin.settings.apiKey).onChange(async (v) => {
        this.plugin.settings.apiKey = v.trim();
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("STT model").setDesc("Used for /v1/audio/transcriptions.").addText(
      (t) => t.setValue(this.plugin.settings.sttModel).onChange(async (v) => {
        this.plugin.settings.sttModel = v.trim();
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("STT language (optional)").setDesc("Example: en. Leave blank for auto-detect.").addText(
      (t) => t.setValue(this.plugin.settings.sttLanguage ?? "").onChange(async (v) => {
        this.plugin.settings.sttLanguage = v.trim();
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Refine model").setDesc("Used for /v1/responses.").addText(
      (t) => t.setValue(this.plugin.settings.refineModel).onChange(async (v) => {
        this.plugin.settings.refineModel = v.trim();
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Refine prompt").setDesc("Prepended to the flagged transcript for refinement.").addTextArea((t) => {
      t.setValue(this.plugin.settings.refinePrompt);
      t.inputEl.rows = 4;
      t.onChange(async (v) => {
        this.plugin.settings.refinePrompt = v;
        await this.plugin.saveSettings();
      });
    });
    containerEl.createEl("h3", { text: "Recording" });
    new import_obsidian.Setting(containerEl).setName("Preferred mime type").setDesc("Default: audio/webm;codecs=opus. Falls back if unsupported.").addText(
      (t) => t.setValue(this.plugin.settings.preferredMimeType).onChange(async (v) => {
        this.plugin.settings.preferredMimeType = v.trim();
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Timeslice/chunk ms").setDesc("MediaRecorder timeslice in ms. Default 1000.").addText(
      (t) => t.setValue(String(this.plugin.settings.timesliceMs)).onChange(async (v) => {
        const n = Number(v);
        if (!Number.isFinite(n) || n < 100) return;
        this.plugin.settings.timesliceMs = Math.floor(n);
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Max recording seconds").setDesc("Hard cap. Default 7200 (2 hours). OpenAI's upload limit is 25 MB (~3+ hours at typical quality).").addText(
      (t) => t.setValue(String(this.plugin.settings.maxRecordingSeconds)).onChange(async (v) => {
        const n = Number(v);
        if (!Number.isFinite(n) || n < 10) return;
        this.plugin.settings.maxRecordingSeconds = Math.floor(n);
        await this.plugin.saveSettings();
      })
    );
    containerEl.createEl("h3", { text: "Output" });
    new import_obsidian.Setting(containerEl).setName("Output mode").setDesc("Insert at cursor or append to end.").addDropdown(
      (d) => d.addOption("cursor", "Insert at cursor").addOption("append", "Append to end").setValue(this.plugin.settings.outputMode).onChange(async (v) => {
        this.plugin.settings.outputMode = v;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Timestamp format").setDesc("Uses Obsidian's moment(). Default includes [CST] literal.").addText(
      (t) => t.setValue(this.plugin.settings.timestampFormat).onChange(async (v) => {
        this.plugin.settings.timestampFormat = v;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Recordings folder").setDesc("Where recorded audio is saved. Default Recordings/").addText(
      (t) => t.setValue(this.plugin.settings.recordingsFolder).onChange(async (v) => {
        this.plugin.settings.recordingsFolder = v;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Transcripts folder").setDesc("Where new transcript notes are created if no active note. Default Transcripts/").addText(
      (t) => t.setValue(this.plugin.settings.transcriptsFolder).onChange(async (v) => {
        this.plugin.settings.transcriptsFolder = v;
        await this.plugin.saveSettings();
      })
    );
    containerEl.createEl("h3", { text: "Flagging" });
    new import_obsidian.Setting(containerEl).setName("Logprob threshold").setDesc("Tokens with logprob below this will be wrapped. Default -1.0").addText(
      (t) => t.setValue(String(this.plugin.settings.confidenceLogprobThreshold)).onChange(async (v) => {
        const n = Number(v);
        if (!Number.isFinite(n)) return;
        this.plugin.settings.confidenceLogprobThreshold = n;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("LOW tag open").addText(
      (t) => t.setValue(this.plugin.settings.lowConfidenceTagOpen).onChange(async (v) => {
        this.plugin.settings.lowConfidenceTagOpen = v;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("LOW tag close").addText(
      (t) => t.setValue(this.plugin.settings.lowConfidenceTagClose).onChange(async (v) => {
        this.plugin.settings.lowConfidenceTagClose = v;
        await this.plugin.saveSettings();
      })
    );
    containerEl.createEl("h3", { text: "Debug" });
    new import_obsidian.Setting(containerEl).setName("Store debug artifacts next to audio").setDesc("Writes .stt.json, .flagged.txt, .refine-input.txt, .refined.txt, .request-ids.json").addToggle(
      (tg) => tg.setValue(this.plugin.settings.storeDebugArtifacts).onChange(async (v) => {
        this.plugin.settings.storeDebugArtifacts = v;
        await this.plugin.saveSettings();
      })
    );
  }
};

// src/recorder.ts
var SimpleRecorder = class {
  constructor(opts) {
    this.chunks = [];
    this.startEpochMs = 0;
    this.pausedTotalMs = 0;
    this._state = "idle";
    this.mimeType = "audio/webm";
    this.opts = opts;
  }
  get state() {
    return this._state;
  }
  get maxSeconds() {
    return this.opts.maxSeconds;
  }
  /** Returns the raw MediaRecorder chunks captured so far. Valid after stop() resolves. */
  getChunks() {
    return this.chunks;
  }
  get secondsElapsed() {
    if (this._state === "idle") return 0;
    const now = Date.now();
    const endMs = this._state === "paused" && this.pausedAtMs ? this.pausedAtMs : now;
    const elapsedMs = Math.max(0, endMs - this.startEpochMs - this.pausedTotalMs);
    return Math.floor(elapsedMs / 1e3);
  }
  pickMimeType(preferred) {
    const candidates = [
      preferred,
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4",
      "audio/ogg;codecs=opus",
      "audio/ogg"
    ].filter(Boolean);
    for (const c of candidates) {
      try {
        if (window.MediaRecorder?.isTypeSupported?.(c)) return c;
      } catch {
      }
    }
    return "";
  }
  async start() {
    if (this._state !== "idle") return;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("getUserMedia is not available in this environment.");
    }
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mt = this.pickMimeType(this.opts.preferredMimeType);
    const options = mt ? { mimeType: mt } : {};
    this.mediaRecorder = new MediaRecorder(this.stream, options);
    this.mimeType = this.mediaRecorder.mimeType || mt || "audio/webm";
    this.chunks = [];
    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) this.chunks.push(e.data);
    };
    this.mediaRecorder.start(this.opts.timesliceMs);
    this.startEpochMs = Date.now();
    this.pausedTotalMs = 0;
    this.pausedAtMs = void 0;
    this._state = "recording";
    this.timerId = window.setInterval(() => {
      const s = this.secondsElapsed;
      this.opts.onTick?.(s);
      if (s >= this.opts.maxSeconds) {
        this.opts.onAutoStop?.();
        void this.stop();
      }
    }, 250);
  }
  pause() {
    if (!this.mediaRecorder) return;
    if (this._state !== "recording") return;
    this.mediaRecorder.pause();
    this.pausedAtMs = Date.now();
    this._state = "paused";
  }
  resume() {
    if (!this.mediaRecorder) return;
    if (this._state !== "paused") return;
    this.mediaRecorder.resume();
    if (this.pausedAtMs) {
      this.pausedTotalMs += Date.now() - this.pausedAtMs;
    }
    this.pausedAtMs = void 0;
    this._state = "recording";
  }
  async stop() {
    if (!this.mediaRecorder) {
      throw new Error("Recorder not initialized.");
    }
    if (this._state === "stopped") {
      return new Blob(this.chunks, { type: this.mimeType });
    }
    this._state = "stopped";
    if (this.timerId) {
      window.clearInterval(this.timerId);
      this.timerId = void 0;
    }
    const mr = this.mediaRecorder;
    const stopped = new Promise((resolve) => {
      mr.onstop = () => resolve();
    });
    mr.stop();
    await stopped;
    if (this.stream) {
      for (const t of this.stream.getTracks()) t.stop();
    }
    return new Blob(this.chunks, { type: this.mimeType });
  }
  async cancel() {
    try {
      if (this._state === "recording" || this._state === "paused") {
        await this.stop();
      }
    } catch {
    } finally {
      this._state = "idle";
      this.chunks = [];
    }
  }
};

// src/modal.ts
var import_obsidian2 = require("obsidian");

// src/utils.ts
function joinPath(...parts) {
  const cleaned = parts.filter(Boolean).map((p) => p.replace(/\\/g, "/")).map((p, i) => i === 0 ? p.replace(/\/+$/g, "") : p.replace(/^\/+|\/+$/g, "")).filter((p) => p.length > 0);
  return cleaned.join("/");
}
function safeIsoTimestampForFilename(d = /* @__PURE__ */ new Date()) {
  const iso = d.toISOString();
  return iso.replace(/\.\d{3}Z$/, "Z").replace(/:/g, "-");
}
function ensureTrailingSlash(path) {
  if (!path) return "";
  return path.endsWith("/") ? path : path + "/";
}
function stripExtension(fileName) {
  const idx = fileName.lastIndexOf(".");
  if (idx <= 0) return fileName;
  return fileName.slice(0, idx);
}
function formatTimer(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds % 3600 / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
async function ensureFolderExists(app, folderPath) {
  const normalized = folderPath.replace(/\\/g, "/").replace(/^\/+/g, "").replace(/\/+$/g, "");
  if (!normalized) return;
  const parts = normalized.split("/");
  let current = "";
  for (const p of parts) {
    current = current ? `${current}/${p}` : p;
    const existing = app.vault.getAbstractFileByPath(current);
    if (!existing) {
      try {
        await app.vault.createFolder(current);
      } catch {
      }
    }
  }
}
function copyToClipboard(text) {
  return navigator.clipboard.writeText(text);
}

// src/modal.ts
var TranscribeModal = class extends import_obsidian2.Modal {
  constructor(app, recorder, onStopAndProcess) {
    super(app);
    this.stage = "recording";
    this.recordedAtLeastSeconds = 0;
    this.autoStopped = false;
    this.abortController = new AbortController();
    this.errorDetails = "";
    this.cancelConfirmPending = false;
    this.recorder = recorder;
    this.onStopAndProcess = onStopAndProcess;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "Obsidian Transcribe" });
    this.statusEl = contentEl.createDiv({ cls: "ot-status" });
    this.timerEl = contentEl.createDiv({ cls: "ot-timer" });
    this.btnRow = contentEl.createDiv({ cls: "ot-buttons" });
    this.pauseBtn = this.btnRow.createEl("button", { text: "Pause" });
    this.stopBtn = this.btnRow.createEl("button", { text: "Stop & Transcribe" });
    this.cancelBtn = this.btnRow.createEl("button", { text: "Cancel" });
    this.stopBtn.disabled = true;
    this.pauseBtn.onclick = () => {
      if (this.stage === "recording") {
        this.recorder.pause();
        this.setStage("paused");
      } else if (this.stage === "paused") {
        this.recorder.resume();
        this.setStage("recording");
      }
      this.updateButtons();
    };
    this.stopBtn.onclick = async () => {
      await this.stopAndProcess(false);
    };
    this.cancelBtn.onclick = async () => {
      const hasAudio = this.recordedAtLeastSeconds > 0;
      const inRecording = this.stage === "recording" || this.stage === "paused";
      if (inRecording && hasAudio && !this.cancelConfirmPending) {
        this.cancelConfirmPending = true;
        this.cancelBtn.textContent = "Confirm Discard?";
        this.cancelBtn.classList.add("mod-warning");
        this.statusEl.setText("Recording will be lost \u2014 click again to discard.");
        if (this.cancelConfirmTimer) window.clearTimeout(this.cancelConfirmTimer);
        this.cancelConfirmTimer = window.setTimeout(() => {
          if (this.cancelConfirmPending) {
            this.cancelConfirmPending = false;
            this.cancelBtn.textContent = "Cancel";
            this.cancelBtn.classList.remove("mod-warning");
            if (this.stage === "recording") this.statusEl.setText("Recording\u2026");
            else if (this.stage === "paused") this.statusEl.setText("Paused");
          }
        }, 3e3);
        return;
      }
      if (this.cancelConfirmTimer) {
        window.clearTimeout(this.cancelConfirmTimer);
        this.cancelConfirmTimer = void 0;
      }
      this.cancelConfirmPending = false;
      if (this.isProcessing()) {
        this.abortController.abort();
        new import_obsidian2.Notice("Processing canceled.");
      }
      await this.recorder.cancel();
      this.close();
    };
    this.setStage("recording");
    this.updateButtons();
    void this.startRecording();
    this.scope.register([], "Escape", () => {
      if (!this.isActiveSession()) this.close();
      return false;
    });
    this.guardBackdrop = (e) => {
      if (!(e.target instanceof Node)) return;
      if (!this.modalEl.contains(e.target) && this.isActiveSession()) e.stopPropagation();
    };
    this.containerEl.addEventListener("pointerdown", this.guardBackdrop, true);
    this.containerEl.addEventListener("click", this.guardBackdrop, true);
  }
  async startRecording() {
    try {
      await this.recorder.start();
      this.statusEl.setText("Recording\u2026");
      this.timerEl.setText(formatTimer(0));
    } catch (e) {
      this.showError(`Error: ${e?.message ?? String(e)}`, e?.stack ?? String(e));
    }
  }
  updateTimer(seconds) {
    this.recordedAtLeastSeconds = Math.max(this.recordedAtLeastSeconds, seconds);
    this.timerEl.setText(formatTimer(seconds));
    if (seconds >= 2) this.stopBtn.disabled = false;
  }
  notifyAutoStop() {
    this.autoStopped = true;
    const s = this.recorder.maxSeconds;
    const limitStr = s % 60 === 0 ? `${s / 60} minute` : `${s} second`;
    const msg = `Recording stopped at ${limitStr} limit.`;
    new import_obsidian2.Notice(msg);
    this.statusEl.setText(msg);
  }
  isProcessing() {
    return ["saving", "transcribing", "flagging", "refining", "inserting"].includes(this.stage);
  }
  isActiveSession() {
    return this.stage === "recording" || this.stage === "paused" || this.isProcessing();
  }
  setStage(stage) {
    this.stage = stage;
    switch (stage) {
      case "recording":
        this.statusEl.setText("Recording\u2026");
        break;
      case "paused":
        this.statusEl.setText("Paused");
        break;
      case "saving":
        this.statusEl.setText("Saving audio\u2026");
        break;
      case "transcribing":
        this.statusEl.setText("Transcribing\u2026");
        break;
      case "flagging":
        this.statusEl.setText("Flagging low confidence\u2026");
        break;
      case "refining":
        this.statusEl.setText("Refining\u2026");
        break;
      case "inserting":
        this.statusEl.setText("Inserting into note\u2026");
        break;
      case "done":
        this.statusEl.setText("Done!");
        break;
      case "error":
        break;
    }
  }
  updateButtons() {
    const recordingControls = this.stage === "recording" || this.stage === "paused";
    this.pauseBtn.disabled = !recordingControls;
    this.stopBtn.disabled = !recordingControls || this.recordedAtLeastSeconds < 2;
    this.cancelBtn.disabled = false;
    if (this.stage === "recording") this.pauseBtn.setText("Pause");
    if (this.stage === "paused") this.pauseBtn.setText("Resume");
    this.cancelBtn.setText(this.isProcessing() ? "Cancel Processing" : "Cancel");
  }
  async stopAndProcess(auto) {
    try {
      this.setStage("saving");
      this.updateButtons();
      this.abortController = new AbortController();
      const blob = await this.recorder.stop();
      if (this.abortController.signal.aborted) return;
      const chunks = this.recorder.getChunks();
      await this.onStopAndProcess(blob, chunks, this.recorder.mimeType, auto || this.autoStopped, this.abortController, this.recordedAtLeastSeconds);
      this.setStage("done");
      this.updateButtons();
    } catch (e) {
      const details = e?.details ?? e?.stack ?? String(e);
      this.showError(`Error: ${e?.message ?? String(e)}`, String(details));
    }
  }
  setProcessingStage(stage) {
    this.setStage(stage);
    this.updateButtons();
  }
  setStatus(text) {
    this.statusEl.setText(text);
  }
  showError(status, details) {
    this.stage = "error";
    this.statusEl.setText(status);
    this.errorDetails = details;
    if (!this.copyErrorBtn) {
      this.copyErrorBtn = this.btnRow.createEl("button", { text: "Copy error details" });
      this.copyErrorBtn.onclick = async () => {
        await copyToClipboard(this.errorDetails);
        new import_obsidian2.Notice("Copied error details to clipboard.");
      };
    }
    this.updateButtons();
  }
  onClose() {
    if (this.cancelConfirmTimer) {
      window.clearTimeout(this.cancelConfirmTimer);
      this.cancelConfirmTimer = void 0;
    }
    if (this.guardBackdrop) {
      this.containerEl.removeEventListener("pointerdown", this.guardBackdrop, true);
      this.containerEl.removeEventListener("click", this.guardBackdrop, true);
      this.guardBackdrop = void 0;
    }
    const { contentEl } = this;
    contentEl.empty();
  }
};

// src/openai.ts
var import_obsidian3 = require("obsidian");
function requireApiKey(settings) {
  if (!settings.apiKey) throw new Error("OpenAI API key is missing in settings.");
}
function getHeader(headers, key) {
  const k = key.toLowerCase();
  for (const [hk, hv] of Object.entries(headers ?? {})) {
    if (hk.toLowerCase() === k) return hv;
  }
  return void 0;
}
function buildMultipartBody(params) {
  const boundary = `----obsidiantranscribe_${Math.random().toString(16).slice(2)}`;
  const enc = new TextEncoder();
  const chunks = [];
  const pushText = (s) => chunks.push(enc.encode(s));
  for (const [k, v] of Object.entries(params.fields)) {
    pushText(`--${boundary}\r
`);
    pushText(`Content-Disposition: form-data; name="${k}"\r
\r
`);
    pushText(`${v}\r
`);
  }
  pushText(`--${boundary}\r
`);
  pushText(
    `Content-Disposition: form-data; name="${params.fileFieldName}"; filename="${params.fileName}"\r
`
  );
  pushText(`Content-Type: ${params.fileMime}\r
\r
`);
  chunks.push(params.fileBytes);
  pushText(`\r
--${boundary}--\r
`);
  const total = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return {
    body: out,
    contentType: `multipart/form-data; boundary=${boundary}`
  };
}
async function openAITranscribeAudio(params) {
  const { settings, audioBlob, fileName, abortSignal } = params;
  requireApiKey(settings);
  const buf = await audioBlob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const fields = {
    model: settings.sttModel,
    response_format: "json",
    "include[]": "logprobs"
  };
  if (settings.sttLanguage && settings.sttLanguage.trim().length > 0) {
    fields.language = settings.sttLanguage.trim();
  }
  const mp = buildMultipartBody({
    fields,
    fileFieldName: "file",
    fileName,
    fileMime: audioBlob.type || "audio/webm",
    fileBytes: bytes
  });
  const request = {
    url: "https://api.openai.com/v1/audio/transcriptions",
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.apiKey}`,
      "Content-Type": mp.contentType
    },
    body: mp.body.buffer,
    throw: false,
    signal: abortSignal,
    timeout: 3e5
  };
  const res = await (0, import_obsidian3.requestUrl)(request);
  const requestId = getHeader(res.headers ?? {}, "x-request-id");
  const rawText = res.text ?? "";
  if (res.status < 200 || res.status >= 300) {
    const err = new Error(`STT failed (${res.status}): ${rawText}`);
    err.details = rawText;
    err.requestId = requestId;
    throw err;
  }
  let raw;
  try {
    raw = JSON.parse(rawText);
  } catch {
    throw new Error(`STT response is not valid JSON (status ${res.status}): ${rawText.slice(0, 200)}`);
  }
  const text = raw.text ?? "";
  const tokenArr = (Array.isArray(raw?.logprobs) ? raw.logprobs : void 0) ?? (Array.isArray(raw?.logprobs?.tokens) ? raw.logprobs.tokens : void 0) ?? [];
  const tokens = tokenArr.map((t) => ({
    token: String(t.token ?? ""),
    logprob: Number(t.logprob ?? t.log_probability ?? NaN)
  })).filter((t) => t.token.length > 0 && Number.isFinite(t.logprob));
  return { text, raw, tokens: tokens.length ? tokens : void 0, requestId };
}
function splitIntoSTTBatches(chunks, mimeType, maxChunksPerBatch) {
  if (chunks.length === 0) return [];
  const MAX_BATCH_BYTES = 24 * 1024 * 1024;
  const chunkCap = maxChunksPerBatch && maxChunksPerBatch > 0 ? maxChunksPerBatch : Infinity;
  const initChunk = chunks[0];
  const batches = [];
  let batchStart = 0;
  while (batchStart < chunks.length) {
    const isFirst = batchStart === 0;
    let size = isFirst ? 0 : initChunk.size;
    let end = batchStart;
    let count = 0;
    while (end < chunks.length) {
      const next = chunks[end].size;
      if (end > batchStart && (size + next > MAX_BATCH_BYTES || count >= chunkCap)) break;
      size += next;
      end++;
      count++;
    }
    const parts = isFirst ? chunks.slice(batchStart, end) : [initChunk, ...chunks.slice(batchStart, end)];
    const batchBlob = new Blob(parts, { type: mimeType });
    if (batchBlob.size > 25 * 1024 * 1024) {
      const mb = (batchBlob.size / 1024 / 1024).toFixed(1);
      throw new Error(
        `Audio chunk is ${mb} MB, which exceeds OpenAI's 25 MB limit and cannot be split further. Lower the timeslice interval in settings to produce smaller chunks.`
      );
    }
    batches.push(batchBlob);
    batchStart = end;
  }
  return batches;
}
async function openAITranscribeChunked(params) {
  const { settings, chunks, mimeType, fileName, abortSignal, onBatchProgress, maxChunksPerBatch } = params;
  const batches = splitIntoSTTBatches(chunks, mimeType, maxChunksPerBatch);
  if (batches.length <= 1) {
    return openAITranscribeAudio({
      settings,
      audioBlob: batches[0] ?? new Blob([], { type: mimeType }),
      fileName,
      abortSignal
    });
  }
  const baseName = fileName.replace(/\.[^.]+$/, "");
  const ext = fileName.split(".").pop() ?? "webm";
  const results = [];
  for (let i = 0; i < batches.length; i++) {
    if (abortSignal?.aborted) throw new DOMException("Aborted", "AbortError");
    onBatchProgress?.(i + 1, batches.length);
    results.push(
      await openAITranscribeAudio({
        settings,
        audioBlob: batches[i],
        fileName: `${baseName}_part${i + 1}.${ext}`,
        abortSignal
      })
    );
  }
  const text = results.map((r) => r.text.trim()).join(" ");
  const allHaveTokens = results.every((r) => r.tokens && r.tokens.length > 0);
  const tokens = allHaveTokens ? results.flatMap((r) => r.tokens) : void 0;
  const requestId = results.map((r) => r.requestId).filter(Boolean).join(", ") || void 0;
  const raw = results.map((r) => r.raw);
  return { text, raw, tokens, requestId };
}
function extractResponsesText(json) {
  if (typeof json?.output_text === "string") return json.output_text;
  const out = json?.output;
  if (Array.isArray(out)) {
    for (const item of out) {
      const content = item?.content;
      if (Array.isArray(content)) {
        const texts = content.filter((c) => c?.type === "output_text" && typeof c?.text === "string").map((c) => c.text);
        if (texts.length) return texts.join("\n");
      }
    }
  }
  return "";
}
async function openAIRefineTranscript(params) {
  const { settings, refineInputText, abortSignal } = params;
  requireApiKey(settings);
  const body = {
    model: settings.refineModel,
    input: [
      {
        type: "message",
        role: "user",
        content: [{ type: "input_text", text: refineInputText }]
      }
    ]
  };
  const request = {
    url: "https://api.openai.com/v1/responses",
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body),
    throw: false,
    signal: abortSignal,
    timeout: 3e5
  };
  const res = await (0, import_obsidian3.requestUrl)(request);
  const requestId = getHeader(res.headers ?? {}, "x-request-id");
  const rawText = res.text ?? "";
  if (res.status < 200 || res.status >= 300) {
    const err = new Error(`Refine failed (${res.status}): ${rawText}`);
    err.details = rawText;
    err.requestId = requestId;
    throw err;
  }
  let raw;
  try {
    raw = JSON.parse(rawText);
  } catch {
    throw new Error(`Refine response is not valid JSON (status ${res.status}): ${rawText.slice(0, 200)}`);
  }
  const refinedText = extractResponsesText(raw) || "";
  return { refinedText, raw, requestId };
}

// src/flagging.ts
function buildFlaggedTranscript(params) {
  const { settings, fallbackText, tokens } = params;
  if (!tokens || tokens.length === 0) {
    return { flagged: fallbackText, usedTokens: false };
  }
  const thr = settings.confidenceLogprobThreshold;
  const open = settings.lowConfidenceTagOpen;
  const close = settings.lowConfidenceTagClose;
  let out = "";
  for (const t of tokens) {
    const tok = t.token;
    const isLow = t.logprob < thr;
    if (isLow) out += `${open}${tok}${close}`;
    else out += tok;
  }
  if (out.trim().length === 0) return { flagged: fallbackText, usedTokens: false };
  return { flagged: out, usedTokens: true };
}

// src/insert.ts
var import_obsidian4 = require("obsidian");
function getActiveMarkdownView(app) {
  return app.workspace.getActiveViewOfType(import_obsidian4.MarkdownView) ?? null;
}
function buildTranscriptNoteName(app) {
  const m = window.moment ? window.moment() : null;
  if (m) {
    const ts = m.format("YYYY-MM-DD HH-mm");
    return `Transcription - ${ts}`;
  }
  return `Transcription - ${safeIsoTimestampForFilename(/* @__PURE__ */ new Date())}`;
}
async function resolveInsertTarget(app, settings) {
  const view = getActiveMarkdownView(app);
  if (view?.file) {
    return { file: view.file, mode: settings.outputMode };
  }
  const folder = ensureTrailingSlash(settings.transcriptsFolder || "Transcripts/");
  await ensureFolderExists(app, folder);
  const base = buildTranscriptNoteName(app).replace(/[\\/:*?"<>|]/g, "-");
  let path = joinPath(folder, `${base}.md`);
  let attempt = 0;
  while (app.vault.getAbstractFileByPath(path)) {
    attempt++;
    path = joinPath(folder, `${base} (${attempt}).md`);
  }
  const file = await app.vault.create(path, "");
  await app.workspace.getLeaf(true).openFile(file);
  return { file, mode: "append" };
}
function buildInsertBlock(params) {
  const { settings, audioPath, refinedText } = params;
  const m = window.moment ? window.moment() : null;
  const tsLine = m ? m.format(settings.timestampFormat) : (/* @__PURE__ */ new Date()).toISOString();
  return `${tsLine}

![[${audioPath}]]

${refinedText}

`;
}
async function insertIntoNote(params) {
  const { app, target, block } = params;
  const view = app.workspace.getActiveViewOfType(import_obsidian4.MarkdownView);
  if (view?.file?.path === target.file.path && view.editor) {
    if (target.mode === "cursor") {
      view.editor.replaceSelection(block);
    } else {
      const lastLine = view.editor.lastLine();
      const lastCh = view.editor.getLine(lastLine).length;
      const prefix = view.editor.getValue().endsWith("\n") ? "" : "\n";
      view.editor.replaceRange(prefix + block, { line: lastLine, ch: lastCh });
    }
    return;
  }
  const existing = await app.vault.read(target.file);
  const next = existing + (existing.endsWith("\n") ? "" : "\n") + block;
  await app.vault.modify(target.file, next);
  new import_obsidian4.Notice("Inserted transcript.");
}

// src/audioDuration.ts
async function getBlobDurationSeconds(blob) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    audio.preload = "metadata";
    const cleanup = () => {
      URL.revokeObjectURL(url);
      audio.src = "";
    };
    audio.onloadedmetadata = () => {
      const d = Number.isFinite(audio.duration) ? audio.duration : NaN;
      cleanup();
      resolve(Number.isFinite(d) ? d : null);
    };
    audio.onerror = () => {
      cleanup();
      resolve(null);
    };
    audio.src = url;
  });
}

// src/main.ts
function isAudioFile(file) {
  const ext = file.extension.toLowerCase();
  return ["webm", "mp3", "wav", "m4a", "ogg", "opus", "aac", "flac", "mp4"].includes(ext);
}
var AUDIO_EXT_TO_MIME = {
  webm: "audio/webm",
  ogg: "audio/ogg",
  opus: "audio/ogg",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  aac: "audio/aac",
  flac: "audio/flac"
};
var AUDIO_MIME_TO_EXT = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/mp4": "m4a",
  "audio/aac": "aac",
  "audio/flac": "flac"
};
function guessMimeFromExt(ext) {
  return AUDIO_EXT_TO_MIME[ext.toLowerCase()] ?? "application/octet-stream";
}
var GPT4O_TRANSCRIBE_MAX_BATCH_SECONDS = 300;
function isGpt4oTranscribeModel(model) {
  return /^gpt-4o(-mini)?-transcribe/i.test(model.trim());
}
var ObsidianTranscribePlugin = class extends import_obsidian5.Plugin {
  async onload() {
    await this.loadSettings();
    this.addSettingTab(new ObsidianTranscribeSettingTab(this.app, this));
    const recordAndTranscribe = () => {
      void this.startRibbonRecordingFlow();
    };
    const ribbon = this.addRibbonIcon("mic", "Obsidian Transcribe", recordAndTranscribe);
    ribbon.addClass("obsidian-transcribe-ribbon");
    this.addCommand({
      id: "record-and-transcribe",
      name: "Record & transcribe",
      icon: "mic",
      callback: recordAndTranscribe
    });
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (!(file instanceof import_obsidian5.TFile)) return;
        if (!isAudioFile(file)) return;
        menu.addItem((item) => {
          item.setTitle("Transcribe with OpenAI").setIcon("mic").onClick(() => void this.transcribeExistingAudioFile(file));
        });
      })
    );
  }
  onunload() {
  }
  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  async startRibbonRecordingFlow() {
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
        overrideOutputMode: void 0,
        recordedSeconds
      });
    });
    modal.open();
  }
  async transcribeExistingAudioFile(file) {
    const statusNotice = new import_obsidian5.Notice("Transcribing: starting\u2026", 0);
    try {
      const bin = await this.app.vault.readBinary(file);
      const mime = guessMimeFromExt(file.extension);
      const audioBlob = new Blob([bin], { type: mime });
      const duration = await getBlobDurationSeconds(audioBlob);
      if (duration != null && duration > this.settings.maxRecordingSeconds) {
        statusNotice.hide();
        const limitMin = Math.round(this.settings.maxRecordingSeconds / 60);
        new import_obsidian5.Notice(`Audio is ${Math.round(duration)}s \u2014 max is ${this.settings.maxRecordingSeconds}s (${limitMin} min). Raise the limit in settings.`);
        return;
      }
      await this.processRecordedBlob({
        audioBlob,
        audioMime: mime,
        abortController: new AbortController(),
        modal: void 0,
        overrideOutputMode: "append",
        existingAudioFile: file,
        onStageChange: (stage) => {
          const labels = {
            transcribing: "Transcribing: sending to OpenAI\u2026",
            flagging: "Transcribing: analyzing confidence\u2026",
            refining: "Transcribing: refining with AI\u2026",
            inserting: "Transcribing: inserting into note\u2026"
          };
          statusNotice.messageEl.setText(labels[stage] ?? stage);
        }
      });
      statusNotice.hide();
      new import_obsidian5.Notice("Transcription inserted.");
    } catch (e) {
      statusNotice.hide();
      console.error(e);
      new import_obsidian5.Notice(`Transcribe failed: ${e?.message ?? String(e)}`);
    }
  }
  async processRecordedBlob(params) {
    const { audioBlob, abortController, modal, overrideOutputMode, existingAudioFile } = params;
    const notifyStage = (stage) => {
      modal?.setProcessingStage(stage);
      params.onStageChange?.(stage);
    };
    let audioPath = existingAudioFile?.path;
    let audioBasePathForArtifacts = "";
    if (!audioPath) {
      notifyStage("saving");
      const folder = ensureTrailingSlash(this.settings.recordingsFolder || "Recordings/");
      await ensureFolderExists(this.app, folder);
      const ts = safeIsoTimestampForFilename(/* @__PURE__ */ new Date());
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
    notifyStage("transcribing");
    const MAX_STT_BYTES = 25 * 1024 * 1024;
    let maxChunksPerBatch;
    if (isGpt4oTranscribeModel(this.settings.sttModel) && params.recordedSeconds && params.recordedSeconds > GPT4O_TRANSCRIBE_MAX_BATCH_SECONDS && params.audioChunks?.length) {
      maxChunksPerBatch = Math.max(
        1,
        Math.ceil(params.audioChunks.length * GPT4O_TRANSCRIBE_MAX_BATCH_SECONDS / params.recordedSeconds)
      );
    }
    let stt;
    if ((audioBlob.size > MAX_STT_BYTES || maxChunksPerBatch != null) && params.audioChunks?.length) {
      stt = await openAITranscribeChunked({
        settings: this.settings,
        chunks: params.audioChunks,
        mimeType: audioBlob.type || this.settings.preferredMimeType,
        fileName: audioPath.split("/").pop() || "audio.webm",
        abortSignal: abortController.signal,
        maxChunksPerBatch,
        onBatchProgress: (current, total) => {
          const msg = `Transcribing part ${current} of ${total}\u2026`;
          modal?.setStatus(msg);
          params.onStageChange?.(msg);
        }
      });
    } else if (audioBlob.size > MAX_STT_BYTES) {
      const mb = (audioBlob.size / 1024 / 1024).toFixed(1);
      throw new Error(`Audio is ${mb} MB \u2014 OpenAI's limit is 25 MB. Convert the file to a compressed format (MP3, AAC) to reduce its size.`);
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
    if (this.settings.storeDebugArtifacts) {
      await this.writeDebugText(`${audioBasePathForArtifacts}.stt.json`, JSON.stringify(stt.raw, null, 2));
    }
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
    if (abortController.signal.aborted) return;
    notifyStage("refining");
    const refineInput = `${this.settings.refinePrompt}

---

${flagged.flagged}`;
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
  audioExtForMime(mime) {
    const base = (mime || "").toLowerCase().split(";")[0].trim();
    return AUDIO_MIME_TO_EXT[base] ?? "webm";
  }
  async writeDebugText(path, text) {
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
};
