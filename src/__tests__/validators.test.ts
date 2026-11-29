import { isChapterContent, isKeyPoints, isLecture, isQuiz, isScriptResult } from '../ai/prompts';
import { normalizeChapter } from '../data/shared';
import { splitIntoSegments } from '../lib/segment';

const q = { question: 'Q?', options: ['a', 'b', 'c', 'd'], answerIndex: 2, explanation: 'because' };

describe('validators', () => {
  it('quiz: exactly 4 options and an in-range answer', () => {
    expect(isQuiz({ questions: [q] })).toBe(true);
    expect(isQuiz({ questions: [{ ...q, options: ['a', 'b', 'c'] }] })).toBe(false);
    expect(isQuiz({ questions: [{ ...q, answerIndex: 4 }] })).toBe(false);
    expect(isQuiz({ questions: [] })).toBe(false);
  });

  it('key points need at least one point', () => {
    expect(isKeyPoints({ points: ['p'], keywords: [], difficulty: '' })).toBe(true);
    expect(isKeyPoints({ points: [], keywords: [], difficulty: '' })).toBe(false);
  });

  it('lecture slides need narration lines', () => {
    const s = { title: 't', bullets: ['b'], quote: 'q', keywords: [], lines: [{ say: 's', focus: 0 }] };
    expect(isLecture({ slides: [s, s] })).toBe(true);
    expect(isLecture({ slides: [s, { ...s, lines: [] }] })).toBe(false);
  });

  it('chapter content requires every part', () => {
    const c = {
      title: 'T',
      plan: { objectives: ['o'], keyPoints: ['k'], difficulties: ['d'] },
      script: [
        { title: 'a', say: 'x' },
        { title: 'b', say: 'y' },
      ],
      boardNotes: ['n'],
      classQuestions: ['q'],
      homework: ['h'],
    };
    expect(isChapterContent(c)).toBe(true);
    expect(isChapterContent({ ...c, homework: [] })).toBe(false);
    expect(isChapterContent({ ...c, script: [{ title: 'a', say: ' ' }, c.script[1]] })).toBe(false);
  });

  it('rewrite result accepts one or more non-empty segments', () => {
    expect(isScriptResult({ script: [{ title: 'a', say: 'x' }] })).toBe(true);
    expect(isScriptResult({ script: [] })).toBe(false);
  });
});

describe('normalizeChapter', () => {
  it('ignores page lectures stored in the same collection', () => {
    expect(normalizeChapter('lecture_1', { kind: 'page_lecture', owner: 'u' })).toBeNull();
  });

  it('fills safe defaults', () => {
    const c = normalizeChapter('L', { kind: 'chapter', owner: 'u', source: 'bogus' })!;
    expect(c.source).toBe('IN_CLOUD');
    expect(c.scriptSource).toBeNull();
    expect(c.plan.objectives).toEqual([]);
  });
});

describe('splitIntoSegments', () => {
  it('keeps short text whole and splits long text within the budget', () => {
    expect(splitIntoSegments('short text')).toEqual(['short text']);
    const long = Array.from({ length: 40 }, (_, i) => `Paragraph ${i} ${'word '.repeat(60).trim()}`).join('\n\n');
    const parts = splitIntoSegments(long, 500);
    expect(parts.length).toBeGreaterThan(1);
    parts.forEach((p) => expect(Math.ceil(p.length / 4)).toBeLessThanOrEqual(500));
    expect(parts.join('\n\n')).toBe(long);
  });
});
