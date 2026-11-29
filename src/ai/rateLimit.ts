// Client-side guard against bursts and runaway usage of the cloud model.
// It runs in the app, so it protects honest users and the demo, not against someone calling the API
// directly. The real protection is server-side: App Check enforcement with single-use (replay
// protected) tokens, and the per-user quota on the Firebase AI Logic API (see README, "Abuse limits").
import { RateLimited } from './errors';
import type { InferenceMode } from './types';

export const RATE_LIMITS = { perMinute: 12, perDay: 150 } as const;

const KEY = 'pageteacher.aiRequests';
const DAY = 24 * 60 * 60 * 1000;

type Storage = { getItem(k: string): string | null; setItem(k: string, v: string): void };
const storage = (): Storage | undefined => (globalThis as { localStorage?: Storage }).localStorage;

let memory: number[] = [];

function load(): number[] {
  try {
    const raw = storage()?.getItem(KEY);
    if (raw) return (JSON.parse(raw) as unknown[]).filter((t): t is number => typeof t === 'number');
  } catch {
    // storage blocked or corrupt: fall back to memory
  }
  return memory;
}

function save(ts: number[]) {
  memory = ts;
  try {
    storage()?.setItem(KEY, JSON.stringify(ts));
  } catch {
    // ignore: memory copy still applies for this session
  }
}

/**
 * Throws RateLimited when this device is over the limit; otherwise records the request.
 * ONLY_ON_DEVICE requests never reach the cloud, so they are not counted.
 */
export function takeRateLimitSlot(mode: InferenceMode, now = Date.now()): void {
  if (mode === 'ONLY_ON_DEVICE') return;
  const recent = load().filter((t) => now - t < DAY);
  const lastMinute = recent.filter((t) => now - t < 60_000);
  if (lastMinute.length >= RATE_LIMITS.perMinute) {
    const wait = Math.ceil((60_000 - (now - Math.min(...lastMinute))) / 1000);
    save(recent);
    throw new RateLimited(`You're sending AI requests too quickly. Please wait ${wait} s and try again.`);
  }
  if (recent.length >= RATE_LIMITS.perDay) {
    save(recent);
    throw new RateLimited(`Daily limit of ${RATE_LIMITS.perDay} AI requests reached on this device. Please come back tomorrow.`);
  }
  save([...recent, now]);
}

/** For tests. */
export function resetRateLimit() {
  save([]);
}
