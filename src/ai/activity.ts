// Live log of every AiRouter call: what was asked for, where it actually ran, how long it took.
// It powers the "AI activity" screen, the on-device / cloud counters on Home, and the demo.
// In memory only (this app session); prompts and outputs are never logged.
import { useSyncExternalStore } from 'react';

import type { AiRequest, AiResult, InferenceMode, InferenceSource } from './types';

export interface AiActivity {
  id: number;
  at: number;
  task: string;
  mode: InferenceMode;
  /** Where it actually ran; undefined when it failed before producing a result. */
  source?: InferenceSource;
  ms: number;
  ok: boolean;
  /** Why the router chose this path (e.g. language not supported on device). */
  note?: string;
  error?: string;
  offline: boolean;
}

const MAX = 200;
let items: AiActivity[] = [];
let seq = 0;
const listeners = new Set<() => void>();

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function push(a: Omit<AiActivity, 'id'>) {
  items = [{ ...a, id: ++seq }, ...items].slice(0, MAX);
  listeners.forEach((l) => l());
}

/** Wrap one router call. Records success or failure, then returns or rethrows unchanged. */
export async function withActivity(req: AiRequest, run: () => Promise<AiResult>): Promise<AiResult> {
  const t0 = now();
  const base = { at: Date.now(), task: req.task ?? 'AI request', mode: req.mode, offline: isOffline() };
  try {
    const r = await run();
    push({ ...base, source: r.source, ms: Math.round(now() - t0), ok: true, note: r.routeNote });
    return r;
  } catch (e) {
    push({ ...base, ms: Math.round(now() - t0), ok: false, error: e instanceof Error ? e.message : String(e) });
    throw e;
  }
}

export function clearActivity() {
  items = [];
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const snapshot = () => items;

export function useAiActivity(): AiActivity[] {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export function summarize(list: AiActivity[]) {
  const ok = list.filter((a) => a.ok);
  return {
    onDevice: ok.filter((a) => a.source === 'ON_DEVICE').length,
    cloud: ok.filter((a) => a.source === 'IN_CLOUD').length,
    failed: list.length - ok.length,
  };
}
