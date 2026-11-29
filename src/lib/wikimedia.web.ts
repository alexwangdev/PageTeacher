// Browsers set User-Agent themselves; Wikimedia accepts Api-User-Agent from web pages.
const AGENT = 'PageTeacher/1.0 (https://github.com/alexwangdev/PageTeacher; educational app)';

export const WIKIMEDIA_HEADERS: Record<string, string> = { 'Api-User-Agent': AGENT };

export function wikimediaImageSource(uri: string): { uri: string; headers?: Record<string, string> } {
  return { uri };
}
