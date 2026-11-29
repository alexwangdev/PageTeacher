import { isSlide, isVersionedSlides, slideVersionPrompt, type Slide } from '../ai/prompts';
import type { PageRecord, TopicRecord } from '../data/types';
import { mistakeId, normalizeMistake } from '../data/shared';
import { buildFlashcards } from '../features/review';

jest.mock('../data', () => ({ addMistake: jest.fn() }));

const page = {
  id: 'p1',
  title: 'The Water Cycle',
  keyPoints: {
    points: ['Evaporation turns water into vapour.', 'Condensation forms clouds.', 'Run-off returns water to the sea.'],
    keywords: ['Evaporation', 'Condensation', 'missing term'],
    difficulty: 'Telling condensation from evaporation.',
  },
} as unknown as PageRecord;

const topic = {
  id: 't1',
  title: 'HTTPS',
  slides: [
    { title: 'TLS handshake', bullets: ['Agree keys', 'Verify certificate'], lines: [{ say: 'x', focus: 0 }] },
    { title: 'Recap', bullets: [], lines: [{ say: 'y', focus: -1 }] },
  ],
} as unknown as TopicRecord;

describe('buildFlashcards', () => {
  it('turns keywords, leftover points, the hardest idea and topic slides into cards', () => {
    const cards = buildFlashcards([page], [topic]);
    expect(cards.map((c) => [c.front, c.back])).toEqual([
      ['Evaporation', 'Evaporation turns water into vapour.'],
      ['Condensation', 'Condensation forms clouds.'],
      ['The Water Cycle: key point 3', 'Run-off returns water to the sea.'],
      ['Hardest idea in "The Water Cycle"?', 'Telling condensation from evaporation.'],
      ['TLS handshake', '• Agree keys\n• Verify certificate'],
    ]);
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
  });

  it('skips pages without key points', () => {
    expect(buildFlashcards([{ ...page, keyPoints: null }], [])).toEqual([]);
  });
});

describe('mistake book', () => {
  const q = { question: 'What forms clouds?', options: ['a', 'b', 'c', 'd'], answerIndex: 1, explanation: '' };

  it('gives the same question from the same source one stable id', () => {
    expect(mistakeId('u', { sourceId: 'p1', question: q })).toBe(mistakeId('u', { sourceId: 'p1', question: { ...q } }));
    expect(mistakeId('u', { sourceId: 'p1', question: q })).not.toBe(mistakeId('u', { sourceId: 'p2', question: q }));
    expect(mistakeId('u', { sourceId: 'p1', question: q })).not.toBe(mistakeId('u', { sourceId: 'p1', question: { ...q, question: 'Other?' } }));
  });

  it('normalizes stored mistakes and drops broken ones', () => {
    expect(normalizeMistake('m', { question: q, sourceKind: 'topic', wrongCount: 3 })).toMatchObject({ sourceKind: 'topic', wrongCount: 3 });
    expect(normalizeMistake('m', { sourceKind: 'page' })).toBeNull();
  });
});

describe('lesson versions', () => {
  const s: Slide = { title: 'T', bullets: ['b'], lines: [{ say: 'Hello.', focus: 0 }] };

  it('accepts per-line voice languages and rejects unknown ones', () => {
    expect(isSlide({ ...s, lines: [{ say: '你好。', focus: 0, lang: 'zh-CN' }] })).toBe(true);
    expect(isSlide({ ...s, lines: [{ say: 'Hola.', focus: 0, lang: 'es-ES' }] })).toBe(false);
    expect(isVersionedSlides({ slides: [{ title: 'T', bullets: ['b'], lines: [{ say: 'Hi.', focus: 0, lang: 'en-US' }] }] })).toBe(true);
    expect(isVersionedSlides({ slides: [{ title: 'T', bullets: ['b'], lines: [] }] })).toBe(false);
  });

  it('asks for the same slide count and the other language for bilingual', () => {
    const p = slideVersionPrompt([s, s], 'bilingual', 'en-US');
    expect(p).toContain('Return exactly 2 slides');
    expect(p).toContain('Simplified Chinese translation');
    expect(p).toContain('"zh-CN"');
  });
});
