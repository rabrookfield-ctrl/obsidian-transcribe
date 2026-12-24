import { App, Modal, Notice } from "obsidian";
import { SimpleRecorder } from "./recorder";
import { formatTimer, copyToClipboard } from "./utils";

export type ModalStage =
  | "recording"
  | "paused"
  | "saving"
  | "transcribing"
  | "flagging"
  | "refining"
  | "inserting"
  | "done"
  | "error";

export class TranscribeModal extends Modal {
  private recorder: SimpleRecorder;
  private stage: ModalStage = "recording";
  private statusEl!: HTMLDivElement;
  private timerEl!: HTMLDivElement;
  private pauseBtn!: HTMLButtonElement;
  private stopBtn!: HTMLButtonElement;
  private cancelBtn!: HTMLButtonElement;
  private copyErrorBtn?: HTMLButtonElement;
  private btnRow!: HTMLDivElement;

  private recordedAtLeastSeconds = 0;
  private autoStopped = false;

  private onStopAndProcess: (audioBlob: Blob, audioChunks: readonly Blob[], audioMime: string, autoStopped: boolean, abortController: AbortController, recordedSeconds: number) => Promise<void>;

  private abortController = new AbortController();
  private errorDetails: string = "";
  private cancelConfirmPending = false;
  private cancelConfirmTimer?: number;
  private guardBackdrop?: (e: Event) => void;

  constructor(app: App, recorder: SimpleRecorder, onStopAndProcess: TranscribeModal["onStopAndProcess"]) {
    super(app);
    this.recorder = recorder;
    this.onStopAndProcess = onStopAndProcess;
  }

  onOpen(): void {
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
        this.statusEl.setText("Recording will be lost — click again to discard.");
        if (this.cancelConfirmTimer) window.clearTimeout(this.cancelConfirmTimer);
        this.cancelConfirmTimer = window.setTimeout(() => {
          if (this.cancelConfirmPending) {
            this.cancelConfirmPending = false;
            this.cancelBtn.textContent = "Cancel";
            this.cancelBtn.classList.remove("mod-warning");
            if (this.stage === "recording") this.statusEl.setText("Recording…");
            else if (this.stage === "paused") this.statusEl.setText("Paused");
          }
        }, 3000);
        return;
      }

      if (this.cancelConfirmTimer) {
        window.clearTimeout(this.cancelConfirmTimer);
        this.cancelConfirmTimer = undefined;
      }
      this.cancelConfirmPending = false;

      if (this.isProcessing()) {
        this.abortController.abort();
        new Notice("Processing canceled.");
      }
      await this.recorder.cancel();
      this.close();
    };

    this.setStage("recording");
    this.updateButtons();

    void this.startRecording();

    // Block ESC from closing during an active recording or processing session.
    this.scope.register([], "Escape", () => {
      if (!this.isActiveSession()) this.close();
      return false;
    });

    // Block backdrop taps/clicks during active sessions (covers mouse and touch via pointerdown).
    // Check against modalEl — anything outside it is the backdrop.
    this.guardBackdrop = (e: Event) => {
      if (!(e.target instanceof Node)) return;
      if (!this.modalEl.contains(e.target) && this.isActiveSession()) e.stopPropagation();
    };
    this.containerEl.addEventListener("pointerdown", this.guardBackdrop, true);
    this.containerEl.addEventListener("click", this.guardBackdrop, true);
  }

  private async startRecording(): Promise<void> {
    try {
      await this.recorder.start();
      this.statusEl.setText("Recording…");
      this.timerEl.setText(formatTimer(0));

      // Hook ticks
      // We passed onTick in recorder options, but keep UI updated anyway.
    } catch (e: any) {
      this.showError(`Error: ${e?.message ?? String(e)}`, e?.stack ?? String(e));
    }
  }

  public updateTimer(seconds: number): void {
    this.recordedAtLeastSeconds = Math.max(this.recordedAtLeastSeconds, seconds);
    this.timerEl.setText(formatTimer(seconds));
    if (seconds >= 2) this.stopBtn.disabled = false;
  }

  public notifyAutoStop(): void {
    this.autoStopped = true;
    const s = this.recorder.maxSeconds;
    const limitStr = s % 60 === 0 ? `${s / 60} minute` : `${s} second`;
    const msg = `Recording stopped at ${limitStr} limit.`;
    new Notice(msg);
    this.statusEl.setText(msg);
  }

  private isProcessing(): boolean {
    return ["saving", "transcribing", "flagging", "refining", "inserting"].includes(this.stage);
  }

  private isActiveSession(): boolean {
    return this.stage === "recording" || this.stage === "paused" || this.isProcessing();
  }

  private setStage(stage: ModalStage): void {
    this.stage = stage;
    switch (stage) {
      case "recording":
        this.statusEl.setText("Recording…");
        break;
      case "paused":
        this.statusEl.setText("Paused");
        break;
      case "saving":
        this.statusEl.setText("Saving audio…");
        break;
      case "transcribing":
        this.statusEl.setText("Transcribing…");
        break;
      case "flagging":
        this.statusEl.setText("Flagging low confidence…");
        break;
      case "refining":
        this.statusEl.setText("Refining…");
        break;
      case "inserting":
        this.statusEl.setText("Inserting into note…");
        break;
      case "done":
        this.statusEl.setText("Done!");
        break;
      case "error":
        // set by showError
        break;
    }
  }

  private updateButtons(): void {
    const recordingControls = this.stage === "recording" || this.stage === "paused";

    this.pauseBtn.disabled = !recordingControls;
    this.stopBtn.disabled = !recordingControls || this.recordedAtLeastSeconds < 2;
    this.cancelBtn.disabled = false;

    if (this.stage === "recording") this.pauseBtn.setText("Pause");
    if (this.stage === "paused") this.pauseBtn.setText("Resume");

    this.cancelBtn.setText(this.isProcessing() ? "Cancel Processing" : "Cancel");
  }

  private async stopAndProcess(auto: boolean): Promise<void> {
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
    } catch (e: any) {
      const details = e?.details ?? e?.stack ?? String(e);
      this.showError(`Error: ${e?.message ?? String(e)}`, String(details));
    }
  }

  public setProcessingStage(stage: "saving" | "transcribing" | "flagging" | "refining" | "inserting" | "done"): void {
    this.setStage(stage);
    this.updateButtons();
  }

  public setStatus(text: string): void {
    this.statusEl.setText(text);
  }

  public showError(status: string, details: string): void {
    this.stage = "error";
    this.statusEl.setText(status);
    this.errorDetails = details;

    if (!this.copyErrorBtn) {
      this.copyErrorBtn = this.btnRow.createEl("button", { text: "Copy error details" });
      this.copyErrorBtn.onclick = async () => {
        await copyToClipboard(this.errorDetails);
        new Notice("Copied error details to clipboard.");
      };
    }
    this.updateButtons();
  }

  onClose(): void {
    if (this.cancelConfirmTimer) {
      window.clearTimeout(this.cancelConfirmTimer);
      this.cancelConfirmTimer = undefined;
    }
    if (this.guardBackdrop) {
      this.containerEl.removeEventListener("pointerdown", this.guardBackdrop, true);
      this.containerEl.removeEventListener("click", this.guardBackdrop, true);
      this.guardBackdrop = undefined;
    }
    const { contentEl } = this;
    contentEl.empty();
  }
}