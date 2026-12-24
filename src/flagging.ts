import { ObsidianTranscribeSettings } from "./settings";
import { SttTokenLogprob } from "./openai";

export function buildFlaggedTranscript(params: {
  settings: ObsidianTranscribeSettings;
  fallbackText: string;
  tokens?: SttTokenLogprob[];
}): { flagged: string; usedTokens: boolean } {
  const { settings, fallbackText, tokens } = params;

  if (!tokens || tokens.length === 0) {
    return { flagged: fallbackText, usedTokens: false };
    }

  const thr = settings.confidenceLogprobThreshold;
  const open = settings.lowConfidenceTagOpen;
  const close = settings.lowConfidenceTagClose;

  // Token-level reconstruction is not perfect for spacing, so we do a gentle join rule:
  // If token begins with whitespace, keep it; otherwise add it as-is.
  // Many STT tokenizers include leading spaces in tokens, which helps.
  let out = "";
  for (const t of tokens) {
    const tok = t.token;
    const isLow = t.logprob < thr;
    if (isLow) out += `${open}${tok}${close}`;
    else out += tok;
  }

  // Fallback if output looks empty
  if (out.trim().length === 0) return { flagged: fallbackText, usedTokens: false };
  return { flagged: out, usedTokens: true };
}