import { AiParseError } from './errors';
import { generate } from './router';
import type { AiRequest, GroundingInfo, InferenceMode, InferenceSource } from './types';

export interface StructuredResult<T> {
  data: T;
  source: InferenceSource;
  mode: InferenceMode;
  grounding?: GroundingInfo;
  routeNote?: string;
}

/**
 * Structured JSON call through the AiRouter. On parse/shape failure retry once, then
 * throw AiParseError. Raw model text is never returned to the UI.
 */
export async function generateJson<T>(
  req: AiRequest & { schema: object },
  isValid: (v: unknown) => v is T,
): Promise<StructuredResult<T>> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await generate(req);
    const parsed = tryParse(res.text);
    if (parsed !== undefined && isValid(parsed)) {
      return { data: parsed, source: res.source, mode: res.mode, grounding: res.grounding, routeNote: res.routeNote };
    }
  }
  throw new AiParseError();
}

function tryParse(text: string): unknown {
  // Some on-device outputs wrap JSON in a code fence; strip it.
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(cleaned);
  } catch {
    return undefined;
  }
}
