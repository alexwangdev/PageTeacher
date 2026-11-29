// Wikimedia asks every client to identify itself (User-Agent policy) and rejects Android's default
// HTTP client. Browsers forbid setting User-Agent, so Web sends Api-User-Agent instead.
// Implementations: wikimedia.web.ts, wikimedia.native.ts.
export declare const WIKIMEDIA_HEADERS: Record<string, string>;
/** Image source for a Wikimedia picture (adds headers where the platform allows it). */
export declare function wikimediaImageSource(uri: string): { uri: string; headers?: Record<string, string> };
