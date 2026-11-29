import { readGrounding } from '../ai/grounding';
import { isDeck, isLecture, isSlide } from '../ai/prompts';
import { validateRequest } from '../ai/validate';
import { legacySegmentsToSlides, normalizeLesson } from '../data/shared';
import { splitSentences } from '../lib/text';

const slide = { title: 'T', bullets: ['a', 'b'], lines: [{ say: 'Hello.', focus: 0 }] };

describe('splitSentences', () => {
  it('splits on sentence punctuation', () => {
    expect(splitSentences('One. Two! Three?')).toEqual(['One.', 'Two!', 'Three?']);
    expect(splitSentences('No end mark')).toEqual(['No end mark']);
  });
});

describe('slide validators', () => {
  it('accepts a well-formed slide and rejects broken ones', () => {
    expect(isSlide(slide)).toBe(true);
    expect(isSlide({ ...slide, note: '', code: '', chapter: 'Intro' })).toBe(true);
    expect(isSlide({ ...slide, lines: [] })).toBe(false);
    expect(isSlide({ ...slide, lines: [{ say: ' ', focus: 0 }] })).toBe(false);
    expect(isSlide({ ...slide, lines: [{ say: 'x', focus: 0.5 }] })).toBe(false);
    expect(isSlide({ ...slide, bullets: [1] })).toBe(false);
  });

  it('decks and lectures need at least two slides', () => {
    expect(isDeck({ title: 'D', slides: [slide, slide] })).toBe(true);
    expect(isDeck({ title: 'D', slides: [slide] })).toBe(false);
    expect(isLecture({ slides: [slide, slide] })).toBe(true);
  });
});

describe('legacy lectures', () => {
  it('converts old segments to text-only slides, one line per sentence', () => {
    const slides = legacySegmentsToSlides([{ title: 'Water', say: 'It moves. It evaporates.', quote: 'q', keywords: ['water'], gesture: 'nod' }]);
    expect(slides).toEqual([
      { title: 'Water', bullets: [], quote: 'q', keywords: ['water'], lines: [{ say: 'It moves.', focus: -1 }, { say: 'It evaporates.', focus: -1 }] },
    ]);
  });

  it('normalizeLesson reads slides, or converts segments, and defaults the language', () => {
    expect(normalizeLesson('l', { slides: [slide], lang: 'en-US' }).slides).toEqual([slide]);
    const old = normalizeLesson('l', { segments: [{ title: 'A', say: 'Hi.' }] });
    expect(old.slides[0].lines[0].say).toBe('Hi.');
    expect(old.lang).toBe('en-US');
  });
});

describe('Google Search grounding', () => {
  it('reads queries, de-duplicated sources and the suggestions HTML', () => {
    const g = readGrounding({
      webSearchQueries: ['https explained', ''],
      groundingChunks: [{ web: { uri: 'https://a', title: 'A' } }, { web: { uri: 'https://a', title: 'A' } }, { web: { uri: 'https://b' } }, {}],
      searchEntryPoint: { renderedContent: '<div>chips</div>' },
    });
    expect(g).toEqual({
      queries: ['https explained'],
      sources: [
        { uri: 'https://a', title: 'A' },
        { uri: 'https://b', title: 'https://b' },
      ],
      suggestionsHtml: '<div>chips</div>',
    });
    expect(readGrounding(undefined)).toEqual({ queries: [], sources: [], suggestionsHtml: '' });
  });

  it('is only allowed with ONLY_IN_CLOUD', () => {
    expect(() => validateRequest({ mode: 'PREFER_IN_CLOUD', prompt: 'x', googleSearch: true })).toThrow(/ONLY_IN_CLOUD/);
    expect(() => validateRequest({ mode: 'PREFER_ON_DEVICE', prompt: 'x', googleSearch: true })).toThrow(/ONLY_IN_CLOUD/);
    expect(() => validateRequest({ mode: 'ONLY_IN_CLOUD', prompt: 'x', googleSearch: true })).not.toThrow();
  });
});
