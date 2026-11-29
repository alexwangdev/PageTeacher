// One-tap personalised versions of a lesson's slides: simpler, exam review, or bilingual (zh <-> en).
// Same cloud rewrite path as the teacher's script rewrite (PREFER_IN_CLOUD: long context).
// Versions are kept in memory for this session; the saved lesson is never changed.
import { isVersionedSlides, slideVersionPrompt, versionedSlidesSchema, type Slide, type SlideVersion } from '../ai/prompts';
import type { InferenceSource } from '../ai/router';
import { generateJson } from '../ai/structured';
import type { Lang } from '../lib/lang';

export interface SlideVersionResult {
  version: SlideVersion;
  slides: Slide[];
  source: InferenceSource;
}

export const VERSION_LABEL: Record<SlideVersion, string> = {
  simpler: 'Simpler',
  exam: 'Exam review',
  bilingual: '中英 Bilingual',
};

const cache = new Map<string, SlideVersionResult>();

export async function makeSlideVersion(key: string, slides: Slide[], version: SlideVersion, lang: Lang): Promise<SlideVersionResult> {
  const hit = cache.get(`${key}:${version}`);
  if (hit) return hit;
  // Same slide count, so quiz -> slide mapping and re-teach keep working on the new version.
  const sameCount = (v: unknown): v is { slides: Pick<Slide, 'title' | 'bullets' | 'lines'>[] } =>
    isVersionedSlides(v) && v.slides.length === slides.length;
  const r = await generateJson(
    {
      mode: 'PREFER_IN_CLOUD',
      task: `Lesson version (${version})`,
      lang,
      prompt: slideVersionPrompt(slides, version, lang),
      schema: versionedSlidesSchema,
    },
    sameCount,
  );
  const out: SlideVersionResult = {
    version,
    // Keep what the rewrite doesn't touch: source quote/keywords for highlighting, picture, chapter, code.
    slides: r.data.slides.map((s, i) => ({
      ...slides[i],
      title: s.title,
      bullets: s.bullets,
      lines: s.lines.map((l) => ({ say: l.say, focus: l.focus, lang: version === 'bilingual' ? l.lang : undefined })),
    })),
    source: r.source,
  };
  cache.set(`${key}:${version}`, out);
  return out;
}
