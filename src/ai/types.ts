// §4 — the only AI contract business code sees.
export type InferenceMode = 'PREFER_ON_DEVICE' | 'ONLY_ON_DEVICE' | 'PREFER_IN_CLOUD' | 'ONLY_IN_CLOUD';
export type InferenceSource = 'ON_DEVICE' | 'IN_CLOUD';

export interface AiRequest {
  mode: InferenceMode;
  prompt: string;
  /** Short label for the AI activity log, e.g. "Key points". */
  task?: string;
  /**
   * Language of the prompt and expected output. The on-device model only supports some languages;
   * PREFER_ON_DEVICE requests in other languages go to the cloud, ONLY_ON_DEVICE ones throw.
   */
  lang?: string;
  /** Cloud vision only (ONLY_IN_CLOUD). On-device tasks never carry an image. */
  imageBase64?: string;
  /** MIME type for imageBase64. Defaults to image/jpeg. */
  imageMimeType?: string;
  /** JSON Schema for structured JSON output. */
  schema?: object;
  /**
   * Ground the answer with Google Search. Cloud only (mode must be ONLY_IN_CLOUD). The result
   * must be shown unmodified together with its Search Suggestions and must not be stored or
   * fed into another model call (Gemini API "Grounding with Google Search" terms).
   */
  googleSearch?: boolean;
}

export interface GroundingInfo {
  /** Search queries the model ran. */
  queries: string[];
  /** Web sources the answer used. */
  sources: { title: string; uri: string }[];
  /** Google's Search Suggestions HTML (searchEntryPoint.renderedContent). Display unmodified; never store. */
  suggestionsHtml: string;
}

export interface AiResult {
  text: string;
  /** Actual path the SDK took. Badges read this; UI never guesses. */
  source: InferenceSource;
  /** The mode that was requested. */
  mode: InferenceMode;
  /** Present only for googleSearch requests. */
  grounding?: GroundingInfo;
  /** Why the router picked this path, when it overrode the usual choice. */
  routeNote?: string;
}

export type GenerateFn = (req: AiRequest) => Promise<AiResult>;
/** Must be called from a user gesture on Web (Chrome Prompt API requirement). */
export type InitOnDeviceFn = (onProgress?: (p: number) => void) => Promise<OnDeviceInitResult>;

export interface OnDeviceCheck {
  label: string;
  status: 'ok' | 'warn' | 'fail';
  detail: string;
}

/** Read-only checks; never downloads anything. */
export type OnDeviceDiagnosticsFn = () => Promise<OnDeviceCheck[]>;

export interface OnDeviceInitResult {
  /** Whether an on-device model is usable on this platform right now. */
  available: boolean;
  detail: string;
}
