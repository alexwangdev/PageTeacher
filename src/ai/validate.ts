import { estimateTokens, ON_DEVICE_MAX_INPUT_TOKENS } from '../lib/constants';
import { AiRequestInvalid, OnDeviceInputTooLong } from './errors';
import type { AiRequest } from './types';

export const isOnDeviceMode = (m: AiRequest['mode']) => m === 'PREFER_ON_DEVICE' || m === 'ONLY_ON_DEVICE';

/** Shared pre-flight checks, run by every platform router before any request. */
export function validateRequest(req: AiRequest): void {
  if (!req.prompt.trim()) throw new AiRequestInvalid('Empty prompt.');
  if (req.imageBase64 && req.mode !== 'ONLY_IN_CLOUD') {
    // Hybrid table (§2): page image understanding is ONLY_IN_CLOUD.
    throw new AiRequestInvalid('Images may only be sent with mode ONLY_IN_CLOUD.');
  }
  if (req.googleSearch && req.mode !== 'ONLY_IN_CLOUD') {
    // Grounding with Google Search exists only in the cloud.
    throw new AiRequestInvalid('Google Search grounding may only be used with mode ONLY_IN_CLOUD.');
  }
  if (isOnDeviceMode(req.mode)) {
    const tokens = estimateTokens(req.prompt);
    if (tokens > ON_DEVICE_MAX_INPUT_TOKENS) throw new OnDeviceInputTooLong(tokens, ON_DEVICE_MAX_INPUT_TOKENS);
  }
}
