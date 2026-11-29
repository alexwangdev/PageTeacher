// SDK-independent reader for a candidate's groundingMetadata (same shape in `firebase/ai` and
// `@react-native-firebase/ai`).
import type { GroundingInfo } from './types';

type Meta = {
  webSearchQueries?: string[];
  groundingChunks?: { web?: { uri?: string; title?: string } }[];
  searchEntryPoint?: { renderedContent?: string };
};

export function readGrounding(meta: unknown): GroundingInfo {
  const m = (meta ?? {}) as Meta;
  const seen = new Set<string>();
  const sources: GroundingInfo['sources'] = [];
  for (const c of m.groundingChunks ?? []) {
    const uri = c.web?.uri;
    if (!uri || seen.has(uri)) continue;
    seen.add(uri);
    sources.push({ uri, title: c.web?.title || uri });
  }
  return {
    queries: (m.webSearchQueries ?? []).filter((q) => typeof q === 'string' && q.trim()),
    sources,
    suggestionsHtml: m.searchEntryPoint?.renderedContent ?? '',
  };
}
