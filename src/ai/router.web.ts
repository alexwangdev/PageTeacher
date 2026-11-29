// Web AiRouter: Firebase Web SDK `firebase/ai` with hybrid inference.
// On-device = Chrome Prompt API (Gemini Nano) via the SDK; `source` comes from the
// SDK's `inferenceSource` on every response. Requires firebase >= 12.5, desktop Chrome >= 139.
import {
  AIError,
  AIErrorCode,
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode as SdkMode,
  InferenceSource as SdkSource,
  type GenerativeModel,
  type HybridParams,
  type LanguageModelCreateOptions,
  type Part,
} from 'firebase/ai';

import { getWebApp, initFirebase } from '../firebase/index.web';
import { getExtra } from '../lib/config';
import { onDeviceSupportsLang } from '../lib/constants';
import { isOnline } from '../lib/online';
import { withActivity } from './activity';
import { OfflineNeedsCloud, OnDeviceUnavailable } from './errors';
import { readGrounding } from './grounding';
import type { AiRequest, AiResult, InferenceMode, InferenceSource, OnDeviceCheck, OnDeviceInitResult } from './types';
import { isOnDeviceMode, validateRequest } from './validate';

// Metro resolves `./router` to this file on web, so it must re-export everything router.ts does.
export { AiParseError, AiRequestInvalid, OfflineNeedsCloud, OnDeviceInputTooLong, OnDeviceUnavailable } from './errors';

const MODE_MAP: Record<InferenceMode, HybridParams['mode']> = {
  PREFER_ON_DEVICE: SdkMode.PREFER_ON_DEVICE,
  ONLY_ON_DEVICE: SdkMode.ONLY_ON_DEVICE,
  PREFER_IN_CLOUD: SdkMode.PREFER_IN_CLOUD,
  ONLY_IN_CLOUD: SdkMode.ONLY_IN_CLOUD,
};

// On-device is single-turn text only (§2).
const CREATE_OPTIONS: LanguageModelCreateOptions = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
};

const models = new Map<string, GenerativeModel>();

function modelFor(mode: InferenceMode, schema?: object, googleSearch = false): GenerativeModel {
  const key = `${mode}|${googleSearch}|${schema ? JSON.stringify(schema) : ''}`;
  let m = models.get(key);
  if (!m) {
    const ai = getAI(getWebApp(), { backend: new GoogleAIBackend() });
    m = getGenerativeModel(ai, {
      mode: MODE_MAP[mode],
      inCloudParams: {
        model: getExtra().geminiModel,
        tools: googleSearch ? [{ googleSearch: {} }] : undefined,
        generationConfig: schema
          ? { responseMimeType: 'application/json', responseJsonSchema: schema as Record<string, unknown> }
          : undefined,
      },
      onDeviceParams: {
        createOptions: { ...CREATE_OPTIONS },
        promptOptions: schema ? { responseConstraint: schema } : undefined,
      },
    });
    models.set(key, m);
  }
  return m;
}

function mapSource(s: SdkSource | undefined): InferenceSource {
  if (s === SdkSource.ON_DEVICE) return 'ON_DEVICE';
  if (s === SdkSource.IN_CLOUD) return 'IN_CLOUD';
  // The SDK always sets inferenceSource; if it ever doesn't, refuse to guess.
  throw new Error('firebase/ai response has no inferenceSource; refusing to guess the badge.');
}

/** On-device work is foreground only (§2): wait while the tab is hidden. */
function whenVisible(): Promise<void> {
  if (typeof document === 'undefined' || !document.hidden) return Promise.resolve();
  return new Promise((resolve) => {
    const onChange = () => {
      if (!document.hidden) {
        document.removeEventListener('visibilitychange', onChange);
        resolve();
      }
    };
    document.addEventListener('visibilitychange', onChange);
  });
}

export function generate(req: AiRequest): Promise<AiResult> {
  return withActivity(req, () => run(req));
}

async function run(req: AiRequest): Promise<AiResult> {
  validateRequest(req);
  // Language-aware routing: the on-device model does not support every language (e.g. Chinese).
  if (isOnDeviceMode(req.mode) && !onDeviceSupportsLang(req.lang)) {
    const why = `${req.lang} is not supported by the on-device model`;
    if (req.mode === 'ONLY_ON_DEVICE') throw new OnDeviceUnavailable(`${why}, and this request must stay on this device.`);
    const r = await run({ ...req, mode: 'ONLY_IN_CLOUD', lang: undefined });
    return { ...r, mode: req.mode, routeNote: `${why}; sent to the cloud` };
  }
  // ONLY_ON_DEVICE must never reach the cloud. The SDK only creates its on-device adapter when the
  // browser exposes the Prompt API (`LanguageModel`); without it, firebase/ai sends *every* request,
  // ONLY_ON_DEVICE included, to the cloud. So refuse here, before any request is made.
  if (req.mode === 'ONLY_ON_DEVICE' && !(globalThis as { LanguageModel?: unknown }).LanguageModel) {
    throw new OnDeviceUnavailable('this browser has no on-device model (Prompt API).');
  }
  // Cloud-only work fails fast offline instead of waiting on the network.
  if (!isOnDeviceMode(req.mode) && !isOnline()) throw new OfflineNeedsCloud();
  await initFirebase();
  if (isOnDeviceMode(req.mode)) await whenVisible();

  const parts: (string | Part)[] = [req.prompt];
  if (req.imageBase64) {
    parts.push({ type: 'inlineData', inlineData: { data: req.imageBase64, mimeType: req.imageMimeType ?? 'image/jpeg' } });
  }

  try {
    const result = await modelFor(req.mode, req.schema, !!req.googleSearch).generateContent(parts);
    const source = mapSource(result.response.inferenceSource);
    if (req.mode === 'ONLY_ON_DEVICE' && source !== 'ON_DEVICE') {
      // Backstop: never show a cloud answer for a request that had to stay on the device.
      throw new Error('An on-device-only request was answered by the cloud; the answer was discarded.');
    }
    return {
      text: result.response.text(),
      source,
      mode: req.mode,
      grounding: req.googleSearch ? readGrounding(result.response.candidates?.[0]?.groundingMetadata) : undefined,
    };
  } catch (e) {
    // ONLY_ON_DEVICE: the SDK never falls back to cloud; surface a clear typed error.
    if (req.mode === 'ONLY_ON_DEVICE' && e instanceof AIError) {
      if (e.code === AIErrorCode.UNSUPPORTED || e.code === AIErrorCode.API_NOT_ENABLED) {
        throw new OnDeviceUnavailable(e.message);
      }
    }
    throw e;
  }
}

type LanguageModelGlobal = {
  availability(opts?: LanguageModelCreateOptions): Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>;
};

export async function initOnDevice(onProgress?: (p: number) => void): Promise<OnDeviceInitResult> {
  await initFirebase();
  const lm = (globalThis as { LanguageModel?: LanguageModelGlobal }).LanguageModel;
  if (!lm) {
    return { available: false, detail: 'This browser has no Prompt API (needs desktop Chrome 139+ with Gemini Nano).' };
  }
  // Triggers the Gemini Nano download if needed; must run inside a user gesture.
  await modelFor('PREFER_ON_DEVICE').initializeDeviceModel(onProgress);
  const availability = await lm.availability(CREATE_OPTIONS);
  return {
    available: availability === 'available',
    detail: `Chrome Prompt API availability: ${availability}`,
  };
}

export async function onDeviceDiagnostics(): Promise<OnDeviceCheck[]> {
  const checks: OnDeviceCheck[] = [];
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const chrome = Number(ua.match(/Chrome\/(\d+)/)?.[1] ?? 0);
  const mobile = /Android|Mobile|iPhone|iPad/i.test(ua);
  checks.push({
    label: 'Desktop Chrome 139 or newer',
    status: chrome >= 139 && !mobile ? 'ok' : 'fail',
    detail: chrome ? `${mobile ? 'Mobile ' : ''}Chrome ${chrome}` : 'Not Chrome',
  });
  const lm = (globalThis as { LanguageModel?: LanguageModelGlobal }).LanguageModel;
  checks.push({
    label: 'Prompt API (LanguageModel) in this page',
    status: lm ? 'ok' : 'fail',
    detail: lm ? 'Available' : 'Missing: enable chrome://flags/#prompt-api-for-gemini-nano-multimodal-input and restart Chrome',
  });
  if (lm) {
    try {
      const a = await lm.availability(CREATE_OPTIONS);
      checks.push({
        label: 'Gemini Nano model (English)',
        status: a === 'available' ? 'ok' : a === 'unavailable' ? 'fail' : 'warn',
        detail:
          a === 'available'
            ? 'Ready on this device'
            : a === 'unavailable'
              ? 'This device does not meet the hardware requirements'
              : a === 'downloading'
                ? 'Downloading… requests use the cloud until it finishes'
                : 'Downloadable: press "Download on-device model"',
      });
    } catch (e) {
      checks.push({ label: 'Gemini Nano model (English)', status: 'fail', detail: e instanceof Error ? e.message : String(e) });
    }
  }
  checks.push({
    label: 'Network',
    status: typeof navigator !== 'undefined' && navigator.onLine === false ? 'warn' : 'ok',
    detail: typeof navigator !== 'undefined' && navigator.onLine === false ? 'Offline: only on-device AI works' : 'Online',
  });
  return checks;
}
