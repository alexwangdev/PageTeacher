// Android's default HTTP client User-Agent is refused by Wikimedia (403), so identify the app.
const AGENT = 'PageTeacher/1.0 (https://github.com/alexwangdev/PageTeacher; educational app)';

export const WIKIMEDIA_HEADERS: Record<string, string> = { 'User-Agent': AGENT, 'Api-User-Agent': AGENT };

export function wikimediaImageSource(uri: string): { uri: string; headers?: Record<string, string> } {
  return { uri, headers: { 'User-Agent': AGENT } };
}
