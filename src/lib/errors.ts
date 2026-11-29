import { AiParseError, OnDeviceInputTooLong, OnDeviceUnavailable } from '../ai/router';

/** User-facing text for an error. Never shows raw model output. */
export function userMessage(e: unknown): string {
  if (e instanceof OnDeviceUnavailable) return 'Private mode not supported on this device. Nothing was sent to the cloud.';
  if (e instanceof OnDeviceInputTooLong) return 'This part of the page is too long for on-device AI.';
  if (e instanceof AiParseError) return e.message;
  const msg = e instanceof Error ? e.message : String(e);
  if (/high demand|overloaded|503|500/i.test(msg)) return 'The cloud model is busy right now. Please try again in a moment.';
  if (/App Check/i.test(msg)) return 'Request blocked by App Check. Check the App Check setup for this app.';
  if (/network|Failed to fetch|offline/i.test(msg)) return 'No connection. This step needs the network on this device.';
  return msg;
}
