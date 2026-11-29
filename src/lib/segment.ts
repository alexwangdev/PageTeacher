import { estimateTokens, ON_DEVICE_MAX_INPUT_TOKENS } from './constants';

// Room left for page text in an on-device prompt after instructions/question (§2).
export const SEGMENT_MAX_TOKENS = ON_DEVICE_MAX_INPUT_TOKENS - 600;

/**
 * Split page text into segments that each fit the on-device input budget.
 * Splits on paragraphs, then sentences, then hard-wraps as a last resort.
 */
export function splitIntoSegments(text: string, maxTokens = SEGMENT_MAX_TOKENS): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (estimateTokens(clean) <= maxTokens) return [clean];

  const maxChars = maxTokens * 4;
  const units = clean
    .split(/\n\s*\n/)
    .flatMap((p) => (p.length <= maxChars ? [p] : p.split(/(?<=[.!?。！？])\s+/)))
    .flatMap((s) => (s.length <= maxChars ? [s] : s.match(new RegExp(`[\\s\\S]{1,${maxChars}}`, 'g')) ?? []));

  const out: string[] = [];
  let cur = '';
  for (const u of units) {
    const next = cur ? `${cur}\n\n${u}` : u;
    if (estimateTokens(next) > maxTokens && cur) {
      out.push(cur);
      cur = u;
    } else {
      cur = next;
    }
  }
  if (cur) out.push(cur);
  return out;
}

/** Pick the segment sharing the most words with `query` (used for questions on long pages). */
export function pickRelevantSegment(segments: string[], query: string): string {
  if (segments.length <= 1) return segments[0] ?? '';
  const words = new Set(query.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []);
  let best = segments[0];
  let bestScore = -1;
  for (const s of segments) {
    const sw = s.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];
    const score = sw.reduce((n, w) => n + (words.has(w) ? 1 : 0), 0);
    if (score > bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best;
}
