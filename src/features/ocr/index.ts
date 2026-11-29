// Private text path (§2). index.native.ts: ML Kit on-device OCR (Android).
// index.web.ts: not supported; the UI must say cloud recognition is used instead.

/** True when the private path (image never leaves the device) is available. */
export declare const privateOcrSupported: boolean;
/** Explains why the private path is unavailable, for the UI. */
export declare const privateOcrUnavailableReason: string;
/** Recognize printed text on device. Throws if unsupported. */
export declare function recognizeTextOnDevice(imageUri: string): Promise<string>;
