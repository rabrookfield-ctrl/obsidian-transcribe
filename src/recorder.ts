export interface RecorderOptions {
  preferredMimeType: string;
  timesliceMs: number;
  maxSeconds: number;
  onTick?: (secondsElapsed: number) => void;
  onAutoStop?: () => void;
}

export type RecorderState = "idle" | "recording" | "paused" | "stopped";

export class SimpleRecorder {
  private opts: RecorderOptions;
  private mediaRecorder?: MediaRecorder;
  private stream?: MediaStream;
  private chunks: Blob[] = [];
  private timerId?: number;
  private startEpochMs = 0;
  private pausedTotalMs = 0;
  private pausedAtMs?: number;
  private _state: RecorderState = "idle";

  public mimeType: string = "audio/webm";

  constructor(opts: RecorderOptions) {
    this.opts = opts;
  }

  get state(): RecorderState {
    return this._state;
  }

  get maxSeconds(): number {
    return this.opts.maxSeconds;
  }

  /** Returns the raw MediaRecorder chunks captured so far. Valid after stop() resolves. */
  getChunks(): readonly Blob[] {
    return this.chunks;
  }

  get secondsElapsed(): number {
    if (this._state === "idle") return 0;
    const now = Date.now();
    const endMs =
      this._state === "paused" && this.pausedAtMs ? this.pausedAtMs : now;
    const elapsedMs = Math.max(0, endMs - this.startEpochMs - this.pausedTotalMs);
    return Math.floor(elapsedMs / 1000);
  }

  private pickMimeType(preferred: string): string {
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
        if ((window as any).MediaRecorder?.isTypeSupported?.(c)) return c;
      } catch {
        // ignore
      }
    }
    return "";
  }

  async start(): Promise<void> {
    if (this._state !== "idle") return;

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("getUserMedia is not available in this environment.");
    }

    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mt = this.pickMimeType(this.opts.preferredMimeType);
    const options: MediaRecorderOptions = mt ? { mimeType: mt } : {};
    this.mediaRecorder = new MediaRecorder(this.stream, options);
    this.mimeType = this.mediaRecorder.mimeType || mt || "audio/webm";
    this.chunks = [];

    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) this.chunks.push(e.data);
    };

    this.mediaRecorder.start(this.opts.timesliceMs);
    this.startEpochMs = Date.now();
    this.pausedTotalMs = 0;
    this.pausedAtMs = undefined;
    this._state = "recording";

    this.timerId = window.setInterval(() => {
      const s = this.secondsElapsed;
      this.opts.onTick?.(s);
      if (s >= this.opts.maxSeconds) {
        // Hard stop
        this.opts.onAutoStop?.();
        void this.stop();
      }
    }, 250);
  }

  pause(): void {
    if (!this.mediaRecorder) return;
    if (this._state !== "recording") return;
    this.mediaRecorder.pause();
    this.pausedAtMs = Date.now();
    this._state = "paused";
  }

  resume(): void {
    if (!this.mediaRecorder) return;
    if (this._state !== "paused") return;
    this.mediaRecorder.resume();
    if (this.pausedAtMs) {
      this.pausedTotalMs += Date.now() - this.pausedAtMs;
    }
    this.pausedAtMs = undefined;
    this._state = "recording";
  }

  async stop(): Promise<Blob> {
    if (!this.mediaRecorder) {
      throw new Error("Recorder not initialized.");
    }
    if (this._state === "stopped") {
      return new Blob(this.chunks, { type: this.mimeType });
    }

    this._state = "stopped";

    if (this.timerId) {
      window.clearInterval(this.timerId);
      this.timerId = undefined;
    }

    const mr = this.mediaRecorder;

    const stopped = new Promise<void>((resolve) => {
      mr.onstop = () => resolve();
    });

    mr.stop();
    await stopped;

    // Stop tracks
    if (this.stream) {
      for (const t of this.stream.getTracks()) t.stop();
    }

    return new Blob(this.chunks, { type: this.mimeType });
  }

  async cancel(): Promise<void> {
    try {
      if (this._state === "recording" || this._state === "paused") {
        await this.stop();
      }
    } catch {
      // ignore
    } finally {
      this._state = "idle";
      this.chunks = [];
    }
  }
}