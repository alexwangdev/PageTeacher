// SDK-independent helpers for both data layers.
import type { Slide } from '../ai/prompts';
import { asLang } from '../lib/lang';
import { splitSentences } from '../lib/text';
import type { AttemptInput, ChapterRecord, LessonRecord, MistakeInput, MistakeRecord, PagePatch, PageRecord, TopicRecord } from './types';

/** Firestore rejects `undefined`; drop such keys recursively. */
export function stripUndefined<T>(v: T): T {
  if (Array.isArray(v)) return v.map(stripUndefined) as T;
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v)) if (val !== undefined) out[k] = stripUndefined(val);
    return out as T;
  }
  return v;
}

/** Merge-friendly update: nested `sources` keys are written individually so other steps' sources survive. */
export function pagePatchToUpdate(patch: PagePatch): Record<string, unknown> {
  const { sources, ...rest } = patch;
  const out: Record<string, unknown> = stripUndefined(rest);
  if (sources) out.sources = stripUndefined(sources);
  return out;
}

export function normalizePage(id: string, d: Record<string, unknown>): PageRecord {
  const sources = (d.sources ?? {}) as Partial<PageRecord['sources']>;
  return {
    id,
    owner: String(d.owner ?? ''),
    bookId: String(d.bookId ?? ''),
    title: String(d.title ?? 'Untitled page'),
    textPath: d.textPath === 'private' ? 'private' : 'standard',
    imagePath: String(d.imagePath ?? ''),
    extractMethod: d.extractMethod === 'mlkit_ocr' || d.extractMethod === 'sample' ? d.extractMethod : 'cloud_vision',
    text: String(d.text ?? ''),
    figures: Array.isArray(d.figures) ? (d.figures as string[]) : [],
    keyPoints: (d.keyPoints as PageRecord['keyPoints']) ?? null,
    quiz: (d.quiz as PageRecord['quiz']) ?? null,
    sources: {
      extract: sources.extract ?? null,
      keyPoints: sources.keyPoints ?? null,
      quiz: sources.quiz ?? null,
    },
    createdAt: typeof d.createdAt === 'number' ? d.createdAt : 0,
  };
}

export function normalizeLesson(id: string, d: Record<string, unknown>): LessonRecord {
  return {
    id,
    owner: String(d.owner ?? ''),
    pageIds: Array.isArray(d.pageIds) ? (d.pageIds as string[]) : [],
    kind: 'page_lecture',
    style: String(d.style ?? ''),
    slides: Array.isArray(d.slides) ? (d.slides as Slide[]) : Array.isArray(d.segments) ? legacySegmentsToSlides(d.segments) : [],
    lang: asLang(d.lang),
    quizSegment: Array.isArray(d.quizSegment) ? (d.quizSegment as number[]) : [],
    source: d.source === 'ON_DEVICE' ? 'ON_DEVICE' : 'IN_CLOUD',
    createdAt: typeof d.createdAt === 'number' ? d.createdAt : 0,
  };
}

/** Lectures saved before slides existed had {title, say, quote, keywords} segments. */
export function legacySegmentsToSlides(segments: unknown[]): Slide[] {
  return segments
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map((x) => ({
      title: String(x.title ?? ''),
      bullets: [],
      quote: typeof x.quote === 'string' ? x.quote : undefined,
      keywords: Array.isArray(x.keywords) ? (x.keywords as string[]) : [],
      lines: splitSentences(String(x.say ?? '')).map((say) => ({ say, focus: -1 })),
    }))
    .filter((s) => s.lines.length > 0);
}

export function attemptDoc(a: AttemptInput, owner: string) {
  const { reteachSegment, ...rest } = a;
  return stripUndefined({ ...rest, owner, reteachSegmentId: reteachSegment ?? null, createdAt: Date.now() });
}

export const shelfOrder = (pages: PageRecord[]) => [...pages].sort((a, b) => b.createdAt - a.createdAt);

const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

export function normalizeChapter(id: string, d: Record<string, unknown>): ChapterRecord | null {
  if (d.kind !== 'chapter') return null;
  const plan = (d.plan ?? {}) as Record<string, unknown>;
  const src = (v: unknown) => (v === 'ON_DEVICE' ? 'ON_DEVICE' : v === 'IN_CLOUD' ? 'IN_CLOUD' : null);
  return {
    id,
    owner: String(d.owner ?? ''),
    kind: 'chapter',
    title: String(d.title ?? 'Untitled lesson'),
    pageIds: strArr(d.pageIds),
    style: String(d.style ?? ''),
    plan: { objectives: strArr(plan.objectives), keyPoints: strArr(plan.keyPoints), difficulties: strArr(plan.difficulties) },
    script: Array.isArray(d.script) ? (d.script as ChapterRecord['script']) : [],
    boardNotes: strArr(d.boardNotes),
    classQuestions: strArr(d.classQuestions),
    homework: strArr(d.homework),
    source: src(d.source) ?? 'IN_CLOUD',
    scriptSource: src(d.scriptSource),
    scriptEdited: d.scriptEdited === true,
    createdAt: typeof d.createdAt === 'number' ? d.createdAt : 0,
    updatedAt: typeof d.updatedAt === 'number' ? d.updatedAt : 0,
  };
}

export const chapterOrder = (chs: ChapterRecord[]) => [...chs].sort((a, b) => b.updatedAt - a.updatedAt);

export function normalizeTopic(id: string, d: Record<string, unknown>): TopicRecord | null {
  if (d.kind !== 'topic') return null;
  return {
    id,
    owner: String(d.owner ?? ''),
    kind: 'topic',
    topic: String(d.topic ?? ''),
    title: String(d.title ?? 'Untitled'),
    lang: asLang(d.lang),
    slides: Array.isArray(d.slides) ? (d.slides as Slide[]) : [],
    references: Array.isArray(d.references) ? (d.references as TopicRecord['references']) : [],
    source: d.source === 'ON_DEVICE' ? 'ON_DEVICE' : 'IN_CLOUD',
    planSource: srcOrNull(d.planSource),
    quiz: Array.isArray(d.quiz) ? (d.quiz as TopicRecord['quiz']) : null,
    quizSource: srcOrNull(d.quizSource),
    createdAt: typeof d.createdAt === 'number' ? d.createdAt : 0,
  };
}

const srcOrNull = (v: unknown) => (v === 'ON_DEVICE' ? 'ON_DEVICE' : v === 'IN_CLOUD' ? 'IN_CLOUD' : null);

/** Stable id per (user, source, question text): a repeated mistake updates the same document. */
export function mistakeId(owner: string, m: Pick<MistakeInput, 'sourceId' | 'question'>): string {
  let h = 5381;
  for (const ch of m.question.question) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
  return `${owner}_${m.sourceId}_${h.toString(36)}`;
}

export function normalizeMistake(id: string, d: Record<string, unknown>): MistakeRecord | null {
  const q = d.question as MistakeRecord['question'] | undefined;
  if (!q || !Array.isArray(q.options)) return null;
  return {
    id,
    owner: String(d.owner ?? ''),
    sourceKind: d.sourceKind === 'topic' ? 'topic' : 'page',
    sourceId: String(d.sourceId ?? ''),
    sourceTitle: String(d.sourceTitle ?? ''),
    question: q,
    wrongCount: typeof d.wrongCount === 'number' ? d.wrongCount : 1,
    lastWrongAt: typeof d.lastWrongAt === 'number' ? d.lastWrongAt : 0,
  };
}
