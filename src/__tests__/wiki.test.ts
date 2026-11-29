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
  it('searches in the input language and de-duplicates titles', async () => {
    (globalThis.fetch as jest.Mock).mockImplementation(() => respond({ query: { search: [{ title: '缩略网址服务' }, { title: '哈希表' }] } }));
    expect(await searchWikipedia(['短网址', '哈希'], 'zh-CN')).toEqual(['缩略网址服务', '哈希表']);
    expect((globalThis.fetch as jest.Mock).mock.calls[0][0]).toMatch(/^https:\/\/zh\.wikipedia\.org\//);
  });

  it('fetches article text in simplified Chinese and drops missing pages', async () => {
    (globalThis.fetch as jest.Mock)
      .mockReturnValueOnce(respond({ query: { pages: [{ title: 'A', extract: 'Text A', fullurl: 'https://zh.wikipedia.org/wiki/A' }] } }))
      .mockReturnValueOnce(respond({ query: { pages: [{ title: 'B', missing: true }] } }));
    expect(await fetchArticles(['A', 'B'], 'zh-CN')).toEqual([{ title: 'A', url: 'https://zh.wikipedia.org/wiki/A', text: 'Text A' }]);
    expect((globalThis.fetch as jest.Mock).mock.calls[0][0]).toContain('variant=zh-cn');
  });
});

describe('normalizeTopic', () => {
  it('only reads topic documents', () => {
    expect(normalizeTopic('x', { kind: 'chapter' })).toBeNull();
    const t = normalizeTopic('x', { kind: 'topic', topic: 'HTTPS', lang: 'zh-CN', slides: [], references: [{ title: 'TLS', url: 'u' }] })!;
    expect(t.lang).toBe('zh-CN');
    expect(t.references).toEqual([{ title: 'TLS', url: 'u' }]);
    expect(t.source).toBe('IN_CLOUD');
  });
});

describe('shortAuthor', () => {
  it('keeps just the name from long Commons credits', () => {
    expect(shortAuthor('Donald Trung Quoc Don (Chữ Hán: 徵國單) - Wikimedia Commons - © CC BY-SA 4.0')).toBe('Donald Trung Quoc Don');
    expect(shortAuthor('<a href="x">Jane Doe</a>')).toBe('Jane Doe');
    expect(shortAuthor('Korolev Alexandr')).toBe('Korolev Alexandr');
  });
});
