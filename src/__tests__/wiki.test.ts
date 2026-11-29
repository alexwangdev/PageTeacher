import type { Slide } from '../ai/prompts';
import { normalizeTopic } from '../data/shared';
import { addSlideImages, fetchArticles, searchCommonsImage, searchWikipedia, shortAuthor } from '../features/wiki';

const commonsPage = (title: string, index: number, extra: Record<string, unknown> = {}) => ({
  title,
  index,
  imageinfo: [
    {
      thumburl: `https://upload.wikimedia.org/${encodeURIComponent(title)}.jpg`,
      thumbwidth: 800,
      thumbheight: 600,
      descriptionurl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(title)}`,
      mime: 'image/jpeg',
      extmetadata: { Artist: { value: '<a href="x">Jane Doe</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' } },
      ...extra,
    },
  ],
});

const respond = (body: unknown) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) } as Response);

beforeEach(() => {
  globalThis.fetch = jest.fn();
});

describe('searchCommonsImage', () => {
  it('skips results whose file name does not match the query, and credits the author', async () => {
    (globalThis.fetch as jest.Mock).mockReturnValueOnce(
      respond({ query: { pages: [commonsPage('File:Convex curve shortening.png', 1), commonsPage('File:Hash table 3 1 1 0 1 0 0 SP.jpg', 2)] } }),
    );
    const img = await searchCommonsImage('hash table diagram');
    expect(img).toEqual({
      url: 'https://upload.wikimedia.org/File%3AHash%20table%203%201%201%200%201%200%200%20SP.jpg.jpg',
      width: 800,
      height: 600,
      pageUrl: 'https://commons.wikimedia.org/wiki/File%3AHash%20table%203%201%201%200%201%200%200%20SP.jpg',
      author: 'Jane Doe',
      license: 'CC BY-SA 4.0',
    });
  });

  it('returns null without a license, for non-bitmaps, for empty queries, and on network errors', async () => {
    (globalThis.fetch as jest.Mock).mockReturnValueOnce(
      respond({ query: { pages: [commonsPage('File:Chloroplast.jpg', 1, { extmetadata: {} }), commonsPage('File:Chloroplast.tif', 2, { mime: 'image/tiff' })] } }),
    );
    expect(await searchCommonsImage('chloroplast')).toBeNull();
    expect(await searchCommonsImage('')).toBeNull();
    (globalThis.fetch as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    expect(await searchCommonsImage('chloroplast')).toBeNull();
  });
});

describe('addSlideImages', () => {
  it('adds pictures but never the same one twice', async () => {
    (globalThis.fetch as jest.Mock).mockImplementation(() => respond({ query: { pages: [commonsPage('File:Chloroplast.jpg', 1)] } }));
    const s = (imageQuery: string): Slide => ({ title: 't', bullets: [], imageQuery, lines: [{ say: 'x', focus: -1 }] });
    const out = await addSlideImages([s('chloroplast'), s('chloroplast structure'), s('')]);
    expect(out[0].image?.author).toBe('Jane Doe');
    expect(out[1].image).toBeUndefined();
    expect(out[2].image).toBeUndefined();
  });
});

describe('Wikipedia', () => {
  it('searches English Wikipedia and de-duplicates titles', async () => {
    (globalThis.fetch as jest.Mock).mockImplementation(() => respond({ query: { search: [{ title: 'URL shortening' }, { title: 'Hash table' }] } }));
    expect(await searchWikipedia(['url shortener', 'hash'])).toEqual(['URL shortening', 'Hash table']);
    expect((globalThis.fetch as jest.Mock).mock.calls[0][0]).toMatch(/^https:\/\/en\.wikipedia\.org\//);
  });

  it('fetches article text and drops missing pages', async () => {
    (globalThis.fetch as jest.Mock)
      .mockReturnValueOnce(respond({ query: { pages: [{ title: 'A', extract: 'Text A', fullurl: 'https://en.wikipedia.org/wiki/A' }] } }))
      .mockReturnValueOnce(respond({ query: { pages: [{ title: 'B', missing: true }] } }));
    expect(await fetchArticles(['A', 'B'])).toEqual([{ title: 'A', url: 'https://en.wikipedia.org/wiki/A', text: 'Text A' }]);
  });
});

describe('normalizeTopic', () => {
  it('only reads topic documents', () => {
    expect(normalizeTopic('x', { kind: 'chapter' })).toBeNull();
    const t = normalizeTopic('x', { kind: 'topic', topic: 'HTTPS', lang: 'en-US', slides: [], references: [{ title: 'TLS', url: 'u' }] })!;
    expect(t.lang).toBe('en-US');
    expect(t.references).toEqual([{ title: 'TLS', url: 'u' }]);
    expect(t.source).toBe('IN_CLOUD');
  });
});

describe('shortAuthor', () => {
  it('keeps just the name from long Commons credits', () => {
    expect(shortAuthor('Jane Q. Example (User:JQE) - Wikimedia Commons - © CC BY-SA 4.0')).toBe('Jane Q. Example');
    expect(shortAuthor('<a href="x">Jane Doe</a>')).toBe('Jane Doe');
    expect(shortAuthor('Korolev Alexandr')).toBe('Korolev Alexandr');
  });
});
