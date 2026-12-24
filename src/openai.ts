import { requestUrl, type RequestUrlParam } from "obsidian";
import { ObsidianTranscribeSettings } from "./settings";

// These extra options are best effort. Obsidian does not guarantee support,
// so the pipeline also checks for cancellation between stages.
type TranscribeRequest = RequestUrlParam & {
  signal?: AbortSignal;
  timeout: number;
};

export interface OpenAIRequestIds {
  sttRequestId?: string;
  refineRequestId?: string;
}

export interface SttTokenLogprob {
  token: string;
  logprob: number;
}

export interface SttResult {
  text: string;
  raw: any;
  tokens?: SttTokenLogprob[];
  requestId?: string;
}

function requireApiKey(settings: ObsidianTranscribeSettings) {
  if (!settings.apiKey) throw new Error("OpenAI API key is missing in settings.");
}

function getHeader(headers: Record<string, string>, key: string): string | undefined {
  const k = key.toLowerCase();
  for (const [hk, hv] of Object.entries(headers ?? {})) {
    if (hk.toLowerCase() === k) return hv;
  }
  return undefined;
}

function buildMultipartBody(params: {
  fields: Record<string, string>;
  fileFieldName: string;
  fileName: string;
  fileMime: string;
  fileBytes: Uint8Array;
}) {
  const boundary = `----obsidiantranscribe_${Math.random().toString(16).slice(2)}`;
  const enc = new TextEncoder();

  const chunks: Uint8Array[] = [];
  const pushText = (s: string) => chunks.push(enc.encode(s));

  for (const [k, v] of Object.entries(params.fields)) {
    pushText(`--${boundary}\r\n`);
    pushText(`Content-Disposition: form-data; name="${k}"\r\n\r\n`);
    pushText(`${v}\r\n`);
  }

  pushText(`--${boundary}\r\n`);
  pushText(
    `Content-Disposition: form-data; name="${params.fileFieldName}"; filename="${params.fileName}"\r\n`
  );
  pushText(`Content-Type: ${params.fileMime}\r\n\r\n`);
  chunks.push(params.fileBytes);
  pushText(`\r\n--${boundary}--\r\n`);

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

export async function openAITranscribeAudio(params: {
  settings: ObsidianTranscribeSettings;
  audioBlob: Blob;
  fileName: string;
  abortSignal?: AbortSignal;
}): Promise<SttResult> {
  const { settings, audioBlob, fileName, abortSignal } = params;
  requireApiKey(settings);

  const buf = await audioBlob.arrayBuffer();
  const bytes = new Uint8Array(buf);

  const fields: Record<string, string> = {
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

  const request: TranscribeRequest = {
    url: "https://api.openai.com/v1/audio/transcriptions",
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.apiKey}`,
      "Content-Type": mp.contentType
    },
    body: mp.body.buffer,
    throw: false,
    signal: abortSignal,
    timeout: 300000
  };
  const res = await requestUrl(request);

  const requestId = getHeader(res.headers ?? {}, "x-request-id");
  const rawText = res.text ?? "";

  if (res.status < 200 || res.status >= 300) {
    const err = new Error(`STT failed (${res.status}): ${rawText}`);
    (err as any).details = rawText;
    (err as any).requestId = requestId;
    throw err;
  }

  let raw: any;
  try {
    raw = JSON.parse(rawText);
  } catch {
    throw new Error(`STT response is not valid JSON (status ${res.status}): ${rawText.slice(0, 200)}`);
  }
  const text: string = raw.text ?? "";

  const tokenArr: any[] =
    (Array.isArray(raw?.logprobs) ? raw.logprobs : undefined) ??
    (Array.isArray(raw?.logprobs?.tokens) ? raw.logprobs.tokens : undefined) ??
    [];

  const tokens = tokenArr
    .map((t) => ({
      token: String(t.token ?? ""),
      logprob: Number(t.logprob ?? t.log_probability ?? NaN)
    }))
    .filter((t) => t.token.length > 0 && Number.isFinite(t.logprob));

  return { text, raw, tokens: tokens.length ? tokens : undefined, requestId };
}

/**
 * Groups MediaRecorder chunk blobs into batches that each fit within OpenAI's
 * 25 MB upload limit.  For webm (the default format) chunk[0] is the EBML
 * init segment (header + Tracks); every batch after the first must have it
 * prepended so the slice is independently decodable.
 *
 * `maxChunksPerBatch`, when set, caps each batch by chunk count as well —
 * used to force smaller (shorter-duration) batches for STT models that are
 * unreliable on long single-shot audio, independent of the byte-size limit.
 */
function splitIntoSTTBatches(chunks: readonly Blob[], mimeType: string, maxChunksPerBatch?: number): Blob[] {
  if (chunks.length === 0) return [];

  const MAX_BATCH_BYTES = 24 * 1024 * 1024; // 24 MB — leave 1 MB headroom for multipart overhead
  const chunkCap = maxChunksPerBatch && maxChunksPerBatch > 0 ? maxChunksPerBatch : Infinity;
  const initChunk = chunks[0];
  const batches: Blob[] = [];
  let batchStart = 0;

  while (batchStart < chunks.length) {
    const isFirst = batchStart === 0;
    let size = isFirst ? 0 : initChunk.size; // non-first batches will carry the init segment
    let end = batchStart;
    let count = 0;

    while (end < chunks.length) {
      const next = chunks[end].size;
      // Always include at least one chunk per batch to avoid an infinite loop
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
        `Audio chunk is ${mb} MB, which exceeds OpenAI's 25 MB limit and cannot be split further. ` +
        `Lower the timeslice interval in settings to produce smaller chunks.`
      );
    }
    batches.push(batchBlob);
    batchStart = end;
  }

  return batches;
}

/**
 * Transcribes audio that may exceed OpenAI's 25 MB per-request limit by
 * splitting the raw MediaRecorder chunks into batches, transcribing each, and
 * merging the results.  Falls through to a single openAITranscribeAudio call
 * when the audio fits in one batch.
 */
export async function openAITranscribeChunked(params: {
  settings: ObsidianTranscribeSettings;
  chunks: readonly Blob[];
  mimeType: string;
  fileName: string;
  abortSignal?: AbortSignal;
  onBatchProgress?: (current: number, total: number) => void;
  maxChunksPerBatch?: number;
}): Promise<SttResult> {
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
  const results: SttResult[] = [];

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

  // Merge: concatenate text with a single space; concatenate token arrays when
  // all batches returned logprobs; collect all request IDs for debug output.
  const text = results.map(r => r.text.trim()).join(" ");
  const allHaveTokens = results.every(r => r.tokens && r.tokens.length > 0);
  const tokens = allHaveTokens ? results.flatMap(r => r.tokens!) : undefined;
  const requestId = results.map(r => r.requestId).filter(Boolean).join(", ") || undefined;
  const raw = results.map(r => r.raw);

  return { text, raw, tokens, requestId };
}

function extractResponsesText(json: any): string {
  if (typeof json?.output_text === "string") return json.output_text;

  const out = json?.output;
  if (Array.isArray(out)) {
    for (const item of out) {
      const content = item?.content;
      if (Array.isArray(content)) {
        const texts = content
          .filter((c: any) => c?.type === "output_text" && typeof c?.text === "string")
          .map((c: any) => c.text);
        if (texts.length) return texts.join("\n");
      }
    }
  }
  return "";
}

export async function openAIRefineTranscript(params: {
  settings: ObsidianTranscribeSettings;
  refineInputText: string;
  abortSignal?: AbortSignal;
}): Promise<{ refinedText: string; raw: any; requestId?: string }> {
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

  const request: TranscribeRequest = {
    url: "https://api.openai.com/v1/responses",
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body),
    throw: false,
    signal: abortSignal,
    timeout: 300000
  };
  const res = await requestUrl(request);

  const requestId = getHeader(res.headers ?? {}, "x-request-id");
  const rawText = res.text ?? "";

  if (res.status < 200 || res.status >= 300) {
    const err = new Error(`Refine failed (${res.status}): ${rawText}`);
    (err as any).details = rawText;
    (err as any).requestId = requestId;
    throw err;
  }

  let raw: any;
  try {
    raw = JSON.parse(rawText);
  } catch {
    throw new Error(`Refine response is not valid JSON (status ${res.status}): ${rawText.slice(0, 200)}`);
  }
  const refinedText = extractResponsesText(raw) || "";
  return { refinedText, raw, requestId };
}