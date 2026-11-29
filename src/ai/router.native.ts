// Android AiRouter (P0): `@react-native-firebase/ai` is JS-only and has no hybrid mode,
// so every call is a cloud Gemini call and `source` is always IN_CLOUD (§2.1).
// ONLY_ON_DEVICE throws OnDeviceUnavailable before any network request.
// P1 will probe modules/nano-bridge here first.
import { getApp } from '@react-native-firebase/app';
import { getAI, getGenerativeModel, GoogleAIBackend, type GenerativeModel, type Part } from '@react-native-firebase/ai';
import { getAuth } from '@react-native-firebase/auth';

import { getNativeAppCheck, initFirebase } from '../firebase/index.native';
import { getExtra } from '../lib/config';
import { withActivity } from './activity';
import { OnDeviceUnavailable } from './errors';
import { readGrounding } from './grounding';
import { takeRateLimitSlot } from './rateLimit';
import type { AiRequest, AiResult, OnDeviceCheck, OnDeviceInitResult } from './types';
import { validateRequest } from './validate';

// Metro resolves `./router` to this file on native, so it must re-export everything router.ts does.
export { AiParseError, AiRequestInvalid, OfflineNeedsCloud, OnDeviceInputTooLong, OnDeviceUnavailable, RateLimited } from './errors';

const models = new Map<string, GenerativeModel>();

function modelFor(schema?: object, googleSearch = false): GenerativeModel {
  const key = `${googleSearch}|${schema ? JSON.stringify(schema) : ''}`;
  let m = models.get(key);
  if (!m) {
    const ai = getAI(getApp(), {
      backend: new GoogleAIBackend(),
      // Single-use App Check tokens: a captured token cannot be replayed.
      useLimitedUseAppCheckTokens: true,
      appCheck: getNativeAppCheck(),
      auth: getAuth(),
    });
    m = getGenerativeModel(ai, {
      model: getExtra().geminiModel,
      tools: googleSearch ? [{ googleSearch: {} }] : undefined,
      generationConfig: schema
        ? { responseMimeType: 'application/json', responseJsonSchema: schema as Record<string, unknown> }
        : undefined,
    });
    models.set(key, m);
  }
  return m;
}

export function generate(req: AiRequest): Promise<AiResult> {
  return withActivity(req, async () => {
    takeRateLimitSlot(req.mode);
    return run(req);
  });
}

async function run(req: AiRequest): Promise<AiResult> {
  if (req.mode === 'ONLY_ON_DEVICE') {
    // Never silently fall back to cloud. No request is sent.
    throw new OnDeviceUnavailable('Private mode not supported on this device');
  }
  validateRequest(req);
  await initFirebase();

  const parts: (string | Part)[] = [req.prompt];
  if (req.imageBase64) {
    parts.push({ type: 'inlineData', inlineData: { data: req.imageBase64, mimeType: req.imageMimeType ?? 'image/jpeg' } });
  }
  const result = await modelFor(req.schema, !!req.googleSearch).generateContent(parts);
  return {
    text: result.response.text(),
    source: 'IN_CLOUD',
    mode: req.mode,
    routeNote: req.mode === 'PREFER_ON_DEVICE' ? 'Android on-device model not available in this build; cloud fallback' : undefined,
    grounding: req.googleSearch ? readGrounding(result.response.candidates?.[0]?.groundingMetadata) : undefined,
  };
}

export async function initOnDevice(): Promise<OnDeviceInitResult> {
  return { available: false, detail: 'Android on-device bridge not built yet (P1). All AI runs in the cloud.' };
}

export async function onDeviceDiagnostics(): Promise<OnDeviceCheck[]> {
  return [
    {
      label: 'Android on-device model',
      status: 'fail',
      detail: 'Not in this build: @react-native-firebase/ai is cloud-only, so every request runs in the cloud and is badged "Cloud".',
    },
  ];
}
