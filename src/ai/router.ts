// AiRouter — the ONLY AI entry point (§4). Business code imports from here, never from
// a Firebase AI package.
//
// Implementations (Metro picks by platform at runtime):
//   router.web.ts    — Firebase Web SDK `firebase/ai` hybrid inference (Chrome Prompt API / Gemini Nano)
//   router.native.ts — `@react-native-firebase/ai`, cloud only in P0 (source is always IN_CLOUD)
import type { AiRequest, AiResult, OnDeviceCheck, OnDeviceInitResult } from './types';

export type { AiRequest, AiResult, GroundingInfo, InferenceMode, InferenceSource, OnDeviceCheck, OnDeviceInitResult } from './types';
export { AiParseError, AiRequestInvalid, OfflineNeedsCloud, OnDeviceInputTooLong, OnDeviceUnavailable, RateLimited } from './errors';

export declare function generate(req: AiRequest): Promise<AiResult>;

/**
 * Prepare the on-device model. On Web this must run inside a user gesture handler
 * (click/keypress) because Chrome may need to download Gemini Nano.
 */
export declare function initOnDevice(onProgress?: (p: number) => void): Promise<OnDeviceInitResult>;

/** Read-only checks of what on-device inference needs on this platform; never downloads anything. */
export declare function onDeviceDiagnostics(): Promise<OnDeviceCheck[]>;
