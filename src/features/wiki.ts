// Free, key-less sources for topic explainers:
// - Wikipedia (en / zh) search + plain-text extracts, given to Gemini as reference material.
//   Content is CC BY-SA; the UI links every article used.
// - Wikimedia Commons image search for slide pictures, with author + license credit.
// Both APIs allow anonymous cross-origin requests (`origin=*`).
import type { Slide, SlideImage } from '../ai/prompts';
import type { Lang } from '../lib/lang';

const HEADERS = { 'Api-User-Agent': 'PageTeacher/1.0 (educational app)' };
const ARTICLE_CHARS = 6000;

export type { SlideImage };

export interface WikiArticle {
  title: string;
  url: string;
  text: string;
}


async function getJson(url: string): Promise<Record<string, unknown>> {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`Wikimedia request failed (${res.status}).`);
  return (await res.json()) as Record<string, unknown>;
}

const qs = (p: Record<string, string | number>) =>
  Object.entries({ format: 'json', formatversion: 2, origin: '*', ...p })
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&');

const wikiHost = (lang: Lang) => (lang === 'zh-CN' ? 'zh.wikipedia.org' : 'en.wikipedia.org');

/** Titles of the best-matching articles for each query, de-duplicated, in rank order. */
export async function searchWikipedia(queries: string[], lang: Lang, perQuery = 2): Promise<string[]> {
  const results = await Promise.all(
    queries.map((q) =>
      getJson(`https://${wikiHost(lang)}/w/api.php?${qs({ action: 'query', list: 'search', srsearch: q, srlimit: perQuery })}`)
        .then((j) => ((j.query as { search?: { title: string }[] })?.search ?? []).map((s) => s.title))
        .catch(() => [] as string[]),
    ),
  );
  return [...new Set(results.flat())];
}

/** Plain-text article bodies (simplified Chinese for zh), trimmed to keep the prompt small. */
export async function fetchArticles(titles: string[], lang: Lang): Promise<WikiArticle[]> {
  const out = await Promise.all(
    titles.map(async (title) => {
      try {
        const j = await getJson(
          `https://${wikiHost(lang)}/w/api.php?${qs({
            action: 'query',
            prop: 'extracts|info',
            explaintext: 1,
            inprop: 'url',
            redirects: 1,
            titles: title,
            ...(lang === 'zh-CN' ? { variant: 'zh-cn' } : {}),
          })}`,
        );
        const page = (j.query as { pages?: { title: string; extract?: string; fullurl?: string; missing?: boolean }[] })?.pages?.[0];
        if (!page || page.missing || !page.extract?.trim()) return null;
        return { title: page.title, url: page.fullurl ?? `https://${wikiHost(lang)}/wiki/${encodeURIComponent(page.title)}`, text: page.extract.slice(0, ARTICLE_CHARS) };
      } catch {
        return null;
      }
    }),
  );
  return out.filter((a): a is WikiArticle => a !== null);
}

const stripHtml = (s: string) => s.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
/** Commons "Artist" is free-form and can be a paragraph; keep the name part. */
export const shortAuthor = (s: string) => {
  const name = stripHtml(s).split(/\s[-–]\s|\(/)[0].trim();
  return name.length > 60 ? `${name.slice(0, 57)}…` : name;
};
const terms = (s: string) => (s.toLowerCase().match(/[a-z0-9]{4,}/g) ?? []).filter((w) => !['diagram', 'photo', 'image', 'illustration'].includes(w));

/**
 * One relevant Commons bitmap for an English query, or null. Commons search is loose, so a result
 * is only used if its file name shares a word with the query.
 */
export async function searchCommonsImage(query: string): Promise<SlideImage | null> {
  const q = query.trim();
  if (!q) return null;
  const want = terms(q);
  if (!want.length) return null;
  try {
    const j = await getJson(
      `https://commons.wikimedia.org/w/api.php?${qs({
        action: 'query',
        generator: 'search',
        gsrsearch: `filetype:bitmap ${q}`,
        gsrnamespace: 6,
        gsrlimit: 8,
        prop: 'imageinfo',
        iiprop: 'url|extmetadata|mime',
        iiurlwidth: 800,
        iiextmetadatafilter: 'Artist|LicenseShortName',
      })}`,
    );
    type Info = {
      thumburl?: string;
      thumbwidth?: number;
      thumbheight?: number;
      descriptionurl?: string;
      mime?: string;
      extmetadata?: { Artist?: { value: string }; LicenseShortName?: { value: string } };
    };
    const pages = ((j.query as { pages?: { title: string; index?: number; imageinfo?: Info[] }[] })?.pages ?? []).sort(
      (a, b) => (a.index ?? 0) - (b.index ?? 0),
    );
    for (const p of pages) {
      const info = p.imageinfo?.[0];
      if (!info?.thumburl || !/^image\/(jpeg|png|webp)$/.test(info.mime ?? '')) continue;
      const name = p.title.toLowerCase();
      if (!want.some((w) => name.includes(w))) continue;
      const license = stripHtml(info.extmetadata?.LicenseShortName?.value ?? '');
      if (!license) continue;
      return {
        url: info.thumburl,
        width: info.thumbwidth ?? 800,
        height: info.thumbheight ?? 600,
        pageUrl: info.descriptionurl ?? 'https://commons.wikimedia.org',
        author: shortAuthor(info.extmetadata?.Artist?.value ?? '') || 'Unknown author',
        license,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/** Attach a Commons picture to every slide that asks for one. Failures just leave the slide without. */
export async function addSlideImages(slides: Slide[]): Promise<Slide[]> {
  const images = await Promise.all(slides.map((s) => searchCommonsImage(s.imageQuery ?? '')));
  const used = new Set<string>();
  return slides.map((s, i) => {
    const img = images[i];
    // The same picture twice in one talk looks broken; keep only its first use.
    if (!img || used.has(img.url)) return s;
    used.add(img.url);
    return { ...s, image: img };
  });
}
