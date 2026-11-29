// Shared prompt set for Web and Android (§4). Every prompt requests structured JSON and has a
// validator; generateJson() retries once on invalid output and never shows raw model text.

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isStrArr = (v: unknown, min = 0): v is string[] =>
  Array.isArray(v) && v.length >= min && v.every((s) => typeof s === 'string' && s.trim().length > 0);

// ---------- Page extraction (cloud vision, ONLY_IN_CLOUD) ----------

export const pageExtractSchema = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Section or chapter heading on the page, or a short topic name.' },
    text: { type: 'string', description: 'All printed body text in reading order.' },
    figures: {
      type: 'array',
      items: { type: 'string' },
      description: 'One short description per figure, diagram, table or formula block.',
    },
  },
  required: ['title', 'text', 'figures'],
} as const;

export interface PageExtract {
  title: string;
  text: string;
  figures: string[];
}

export const isPageExtract = (v: unknown): v is PageExtract =>
  isObj(v) && typeof v.title === 'string' && typeof v.text === 'string' && v.text.trim().length > 0 && isStrArr(v.figures);

export const pageExtractPrompt = [
  'This is a photo of one printed textbook page.',
  'Transcribe all printed body text in reading order into "text". Keep paragraph breaks as blank lines.',
  'Write formulas in plain text (e.g. "E = m c^2"). Skip page numbers, running headers and footers.',
  'Describe each figure, diagram, table or formula block in one sentence in "figures".',
  'Put the page heading (or a 2-5 word topic if there is none) in "title".',
  'If the image is not a printed page, return an empty "text".',
  'Respond only with JSON.',
].join('\n');

// ---------- Key points (PREFER_ON_DEVICE) ----------

export const keyPointsSchema = {
  type: 'object',
  properties: {
    points: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 5 },
    keywords: { type: 'array', items: { type: 'string' }, maxItems: 8 },
    difficulty: { type: 'string', description: 'One line: the hardest idea on this page and why.' },
  },
  required: ['points', 'keywords', 'difficulty'],
} as const;

export interface KeyPoints {
  points: string[];
  keywords: string[];
  difficulty: string;
}

export const isKeyPoints = (v: unknown): v is KeyPoints =>
  isObj(v) && isStrArr(v.points, 1) && isStrArr(v.keywords) && typeof v.difficulty === 'string';

export function keyPointsPrompt(text: string): string {
  return [
    'You are a teacher. Read this textbook passage.',
    'Return JSON with:',
    '- "points": 3 to 5 key points, each one short sentence.',
    '- "keywords": up to 8 important terms copied exactly as they appear in the passage.',
    '- "difficulty": one line naming the hardest idea and why.',
    'Write in the same language as the passage. Keep the whole answer under 150 words. Respond only with JSON.',
    '',
    'Passage:',
    text,
  ].join('\n');
}

// ---------- Quiz (PREFER_ON_DEVICE) ----------

export const quizSchema = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      minItems: 1,
      maxItems: 3,
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          options: { type: 'array', items: { type: 'string' }, minItems: 4, maxItems: 4 },
          answerIndex: { type: 'integer', minimum: 0, maximum: 3 },
          explanation: { type: 'string' },
        },
        required: ['question', 'options', 'answerIndex', 'explanation'],
      },
    },
  },
  required: ['questions'],
} as const;

export interface QuizQuestion {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface Quiz {
  questions: QuizQuestion[];
}

const isQuizQuestion = (v: unknown): v is QuizQuestion =>
  isObj(v) &&
  typeof v.question === 'string' &&
  isStrArr(v.options) &&
  v.options.length === 4 &&
  Number.isInteger(v.answerIndex) &&
  (v.answerIndex as number) >= 0 &&
  (v.answerIndex as number) < 4 &&
  typeof v.explanation === 'string';

export const isQuiz = (v: unknown): v is Quiz =>
  isObj(v) && Array.isArray(v.questions) && v.questions.length > 0 && v.questions.every(isQuizQuestion);

export function quizPrompt(text: string, count: number): string {
  return [
    `You are a teacher. Write ${count} multiple-choice question${count > 1 ? 's' : ''} that check understanding of this passage.`,
    'Each question has exactly 4 options, one correct. "answerIndex" is the 0-based index of the correct option.',
    '"explanation" is one short sentence saying why the answer is correct.',
    'Only ask about facts stated in the passage. Write in the same language as the passage. Respond only with JSON.',
    '',
    'Passage:',
    text,
  ].join('\n');
}

// ---------- Question about this page (PREFER_ON_DEVICE, or ONLY_ON_DEVICE when private) ----------

export const answerSchema = {
  type: 'object',
  properties: { answer: { type: 'string' } },
  required: ['answer'],
} as const;

export interface Answer {
  answer: string;
}

export const isAnswer = (v: unknown): v is Answer => isObj(v) && typeof v.answer === 'string' && v.answer.trim().length > 0;

export function answerPrompt(passage: string, question: string): string {
  return [
    'You are a patient teacher. Answer the student\'s question using the textbook passage.',
    'If the passage does not cover it, say so briefly and give a short general answer.',
    'Answer in the language of the question, in at most 4 sentences. Respond only with JSON: {"answer": string}.',
    '',
    'Passage:',
    passage,
    '',
    'Question:',
    question,
  ].join('\n');
}

// ---------- Narrated slides (shared by page lectures and topic explainers) ----------
// A slide shows a title, a few bullets, an optional callout and code block. It is narrated line by
// line; while a line plays, the bullet at `focus` is highlighted (-1 = none).

export interface SlideLine {
  say: string;
  focus: number;
  /** Voice language for this line when it differs from the deck's (bilingual versions). */
  lang?: 'en-US' | 'zh-CN';
}

export interface Slide {
  title: string;
  /** Section name shown in the chapter list (topic explainers). */
  chapter?: string;
  bullets: string[];
  /** Short callout box under the bullets. */
  note?: string;
  /** Code, command or formula block, shown monospaced. */
  code?: string;
  /** Page lectures: one sentence copied from the page, highlighted in the source text. */
  quote?: string;
  /** Page lectures: terms copied from the page, highlighted in the source text. */
  keywords?: string[];
  /** English Wikimedia Commons search words for a helpful picture; empty when none helps. */
  imageQuery?: string;
  /** Picture found on Wikimedia Commons for imageQuery (added by the app, not the model). */
  image?: SlideImage;
  lines: SlideLine[];
}

export interface SlideImage {
  url: string;
  width: number;
  height: number;
  /** Commons file page: author, license and full-size image. */
  pageUrl: string;
  author: string;
  license: string;
}

const imageQueryField = {
  type: 'string',
  description:
    'English, 2-4 concrete words naming a real photo or diagram that would help on this slide (e.g. "hash table diagram", "chloroplast"). Empty string if no picture helps.',
} as const;

/** Plain text of a slide (title, bullets, note, narration), for questions and quizzes. */
export const slideToText = (s: Slide) =>
  [s.title, ...s.bullets, s.note ?? '', ...s.lines.map((l) => l.say)].filter((x) => x.trim()).join('\n');

const lineSchema = {
  type: 'object',
  properties: {
    say: { type: 'string', description: 'One or two spoken sentences.' },
    focus: { type: 'integer', description: 'Index of the bullet this line talks about, or -1.' },
  },
  required: ['say', 'focus'],
} as const;

const isLine = (v: unknown): v is SlideLine =>
  isObj(v) &&
  typeof v.say === 'string' &&
  v.say.trim().length > 0 &&
  Number.isInteger(v.focus) &&
  (v.lang === undefined || v.lang === null || v.lang === 'en-US' || v.lang === 'zh-CN');

const optStr = (v: unknown) => v === undefined || v === null || typeof v === 'string';

export const isSlide = (v: unknown): v is Slide =>
  isObj(v) &&
  typeof v.title === 'string' &&
  Array.isArray(v.bullets) &&
  v.bullets.every((b) => typeof b === 'string') &&
  optStr(v.chapter) &&
  optStr(v.note) &&
  optStr(v.code) &&
  optStr(v.quote) &&
  (v.keywords === undefined || isStrArr(v.keywords)) &&
  optStr(v.imageQuery) &&
  Array.isArray(v.lines) &&
  v.lines.length > 0 &&
  v.lines.every(isLine);

const NARRATION_RULES = [
  'Narration rules:',
  '- "lines" is what the narrator says aloud on this slide, in order: 2 to 6 lines, each one or two plain spoken sentences.',
  '- Each line sets "focus" to the 0-based index of the bullet it is explaining, or -1 for an intro or wrap-up line.',
  '- Bullets are short (under 12 words). Spoken lines explain them in full sentences; do not just read the bullets.',
  '- No markdown, no emojis, no stage directions in any field.',
  '- Only in "lines", write symbols, codes and formulas the way a speaker says them; bullets, notes and code keep normal notation (e.g. "HTTP 301", "O(1)").',
];

// ---------- Page lecture (PREFER_IN_CLOUD: long output) ----------

// Array-length limits live in the prompt and isLecture(), not here (API schema-complexity limit).
export const lectureSchema = {
  type: 'object',
  properties: {
    slides: {
      type: 'array',
      minItems: 3,
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          bullets: { type: 'array', items: { type: 'string' } },
          quote: { type: 'string', description: 'One sentence copied exactly from the passage that this slide explains.' },
          keywords: { type: 'array', items: { type: 'string' } },
          imageQuery: imageQueryField,
          lines: { type: 'array', items: lineSchema },
        },
        required: ['title', 'bullets', 'quote', 'keywords', 'imageQuery', 'lines'],
      },
    },
  },
  required: ['slides'],
} as const;

export const isLecture = (v: unknown): v is { slides: Slide[] } =>
  isObj(v) && Array.isArray(v.slides) && v.slides.length >= 2 && v.slides.every(isSlide);

export function lecturePrompt(text: string, style: string, language: string): string {
  return [
    `You are a ${style} teacher giving a 2-3 minute narrated slide lesson on this textbook page to one student.`,
    `Write every field in ${language}.`,
    'Make 3 to 6 slides that follow the page in order and together cover every key idea.',
    'For each slide: "title"; 2-4 "bullets"; "quote": one sentence copied word for word from the passage;',
    '"keywords": up to 4 terms copied exactly from the passage; "imageQuery": English picture search words or "";',
    '"lines": the narration.',
    ...NARRATION_RULES,
    'Respond only with JSON.',
    '',
    'Passage:',
    text,
  ].join('\n');
}

// ---------- Topic explainer (PREFER_IN_CLOUD: multi-source, long output) ----------
// Step 1: short Wikipedia search queries for the request. Step 2: slides written from the
// Wikipedia articles found (plus the model's own knowledge where they are thin).

export const wikiQueriesSchema = {
  type: 'object',
  properties: { queries: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 3 } },
  required: ['queries'],
} as const;

export const isWikiQueries = (v: unknown): v is { queries: string[] } => isObj(v) && isStrArr(v.queries, 1);

export function wikiQueriesPrompt(topic: string, language: string): string {
  return [
    'Give 1 to 3 short Wikipedia search queries (article-title style, 1-4 words each) that would find the',
    `background articles needed to explain the request below. Write them in ${language}.`,
    'Respond only with JSON: {"queries": string[]}.',
    '',
    'Request:',
    topic,
  ].join('\n');
}

// No minItems/maxItems here: with nested arrays they exceed the API's schema-complexity limit.
// The prompt states the ranges and isDeck() validates the result.
export const deckSchema = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    slides: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          chapter: { type: 'string', description: 'Section name; consecutive slides share it.' },
          title: { type: 'string' },
          bullets: { type: 'array', items: { type: 'string' } },
          note: { type: 'string', description: 'Optional one-sentence callout: a key takeaway, pitfall or number. Empty if none.' },
          code: { type: 'string', description: 'Optional short code, command, formula or data example. Empty if none.' },
          imageQuery: imageQueryField,
          lines: { type: 'array', items: lineSchema },
        },
        required: ['chapter', 'title', 'bullets', 'note', 'code', 'imageQuery', 'lines'],
      },
    },
  },
  required: ['title', 'slides'],
} as const;

export interface Deck {
  title: string;
  slides: Slide[];
}

export const isDeck = (v: unknown): v is Deck =>
  isObj(v) && typeof v.title === 'string' && Array.isArray(v.slides) && v.slides.length >= 2 && v.slides.every(isSlide);

export function deckPrompt(topic: string, language: string, articles: { title: string; text: string }[]): string {
  return [
    'You are an expert explainer making a narrated slide talk (about 4-8 minutes) for a curious learner.',
    'Expand the request below into a complete talk: open with why it matters, build up step by step with',
    'specific details (definitions, how it works, real examples, numbers, trade-offs, common mistakes), and close with a short recap.',
    articles.length
      ? 'Base facts on the reference articles below where they cover the topic; use your own knowledge only to fill gaps, and do not invent figures.'
      : 'No reference articles were found; rely on well-established knowledge and do not invent figures.',
    `Write every field in ${language}, except "imageQuery", which is always English.`,
    'Make 6 to 12 slides grouped into 3 to 5 chapters. Each slide has "chapter", "title", 1-5 "bullets",',
    'an optional "note" callout and "code" block (use "" when not needed), "imageQuery", and "lines" (the narration).',
    ...NARRATION_RULES,
    'Respond only with JSON matching the schema.',
    '',
    'Request:',
    topic,
    ...articles.flatMap((a, i) => ['', `--- Reference ${i + 1}: Wikipedia, "${a.title}" ---`, a.text]),
  ].join('\n');
}

// ---------- Student lesson versions: simpler / exam / bilingual (PREFER_IN_CLOUD: long context) ----------

export const SLIDE_VERSIONS = ['simpler', 'exam', 'bilingual'] as const;
export type SlideVersion = (typeof SLIDE_VERSIONS)[number];

// No array-length limits: they would exceed the API's schema-complexity limit; isVersionedSlides checks counts.
export const versionedSlidesSchema = {
  type: 'object',
  properties: {
    slides: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          bullets: { type: 'array', items: { type: 'string' } },
          lines: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                say: { type: 'string' },
                focus: { type: 'integer' },
                lang: { type: 'string', enum: ['en-US', 'zh-CN'] },
              },
              required: ['say', 'focus', 'lang'],
            },
          },
        },
        required: ['title', 'bullets', 'lines'],
      },
    },
  },
  required: ['slides'],
} as const;

export const isVersionedSlides = (v: unknown): v is { slides: Pick<Slide, 'title' | 'bullets' | 'lines'>[] } =>
  isObj(v) &&
  Array.isArray(v.slides) &&
  v.slides.every(
    (s) => isObj(s) && typeof s.title === 'string' && isStrArr(s.bullets) && Array.isArray(s.lines) && s.lines.length > 0 && s.lines.every(isLine),
  );

export function slideVersionPrompt(
  slides: Pick<Slide, 'title' | 'bullets' | 'lines'>[],
  version: SlideVersion,
  lang: 'en-US' | 'zh-CN',
): string {
  const language = lang === 'zh-CN' ? 'Simplified Chinese' : 'English';
  const other = lang === 'zh-CN' ? 'English' : 'Simplified Chinese';
  const otherCode = lang === 'zh-CN' ? 'en-US' : 'zh-CN';
  const goal =
    version === 'simpler'
      ? `Rewrite it for a younger or struggling student, in ${language}: short sentences, everyday words, one concrete everyday example per slide.`
      : version === 'exam'
        ? `Rewrite it as an exam-review version, in ${language}: definitions, facts and steps a student must recall, and the common exam mistakes to avoid.`
        : `Make it bilingual: keep each original line in ${language} (lang "${lang}") and follow it with its ${other} translation as a separate line (lang "${otherCode}"). Write each bullet as "original / translation".`;
  return [
    'Here is a narrated slide lesson as JSON. Each line is spoken aloud; "focus" is the 0-based bullet it explains, or -1.',
    goal,
    `Return exactly ${slides.length} slides in the same order, each with "title", "bullets" and "lines" (every line has "say", "focus" and "lang").`,
    'Lines are plain spoken sentences: no markdown, no emojis. Respond only with JSON.',
    '',
    JSON.stringify({ slides: slides.map((s) => ({ title: s.title, bullets: s.bullets, lines: s.lines.map((l) => ({ say: l.say, focus: l.focus })) })) }),
  ].join('\n');
}

// ---------- Teacher chapter: plan + full script + board notes + questions + homework (PREFER_IN_CLOUD) ----------

const scriptSegmentSchema = {
  type: 'object',
  properties: {
    title: { type: 'string', description: '2-6 words.' },
    say: { type: 'string', description: 'What the teacher says aloud in class: 80-160 words of plain spoken English.' },
  },
  required: ['title', 'say'],
} as const;

export const chapterSchema = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Chapter or lesson title.' },
    plan: {
      type: 'object',
      properties: {
        objectives: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 5 },
        keyPoints: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 8 },
        difficulties: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 4 },
      },
      required: ['objectives', 'keyPoints', 'difficulties'],
    },
    script: { type: 'array', minItems: 3, maxItems: 10, items: scriptSegmentSchema },
    boardNotes: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 10 },
    classQuestions: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 6 },
    homework: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 5 },
  },
  required: ['title', 'plan', 'script', 'boardNotes', 'classQuestions', 'homework'],
} as const;

export interface ScriptSegment {
  title: string;
  say: string;
}

export interface LessonPlan {
  objectives: string[];
  keyPoints: string[];
  difficulties: string[];
}

export interface ChapterContent {
  title: string;
  plan: LessonPlan;
  script: ScriptSegment[];
  boardNotes: string[];
  classQuestions: string[];
  homework: string[];
}

const isScriptSegment = (v: unknown): v is ScriptSegment =>
  isObj(v) && typeof v.title === 'string' && typeof v.say === 'string' && v.say.trim().length > 0;

const isScript = (v: unknown): v is ScriptSegment[] => Array.isArray(v) && v.length >= 2 && v.every(isScriptSegment);

export const isChapterContent = (v: unknown): v is ChapterContent =>
  isObj(v) &&
  typeof v.title === 'string' &&
  isObj(v.plan) &&
  isStrArr(v.plan.objectives, 1) &&
  isStrArr(v.plan.keyPoints, 1) &&
  isStrArr(v.plan.difficulties, 1) &&
  isScript(v.script) &&
  isStrArr(v.boardNotes, 1) &&
  isStrArr(v.classQuestions, 1) &&
  isStrArr(v.homework, 1);

export function chapterPrompt(pages: { title: string; text: string }[], style: string, language: string): string {
  return [
    `You are an experienced ${style} teacher preparing one class period from these ${pages.length} textbook page${pages.length > 1 ? 's' : ''} of one chapter.`,
    `Write every field in ${language}.`,
    'Return JSON with:',
    '- "title": the lesson title.',
    '- "plan": "objectives" (what students will be able to do), "keyPoints" (the core content), "difficulties" (where students usually struggle and how to handle it).',
    '- "script": the full spoken lesson the teacher delivers to the class, 4 to 8 segments in teaching order covering all pages.',
    '  Each segment has a short "title" and "say": 80-160 words of plain spoken sentences. No lists, no markdown, no stage directions, no emojis.',
    '- "boardNotes": short lines the teacher writes on the board.',
    '- "classQuestions": questions to ask the class during the lesson.',
    '- "homework": homework tasks.',
    'Only teach what the pages contain. Respond only with JSON.',
    '',
    ...pages.flatMap((p, i) => [`--- Page ${i + 1}: ${p.title} ---`, p.text, '']),
  ].join('\n');
}

// ---------- Script rewrite (PREFER_IN_CLOUD: long context) ----------

export const REWRITE_KINDS = ['simpler', 'exam'] as const;
export type RewriteKind = (typeof REWRITE_KINDS)[number];

export const MAX_REWRITE_SEGMENTS = 10;

export const scriptSchema = {
  type: 'object',
  properties: { script: { type: 'array', minItems: 1, maxItems: MAX_REWRITE_SEGMENTS, items: scriptSegmentSchema } },
  required: ['script'],
} as const;

export const isScriptResult = (v: unknown): v is { script: ScriptSegment[] } =>
  isObj(v) && Array.isArray(v.script) && v.script.length >= 1 && v.script.every(isScriptSegment);

export function rewritePrompt(script: ScriptSegment[], kind: RewriteKind): string {
  const goal =
    kind === 'simpler'
      ? 'Rewrite it for younger or struggling students: shorter sentences, everyday words, one extra concrete example per segment.'
      : 'Rewrite it as an exam-review version: focus on definitions, facts and steps students must recall, and point out common exam mistakes.';
  return [
    'Here is a spoken lesson script, as JSON segments. Keep its language.',
    goal,
    `Return exactly ${script.length} segments, in the same order; you may adjust titles. Each "say" stays 60-160 words of plain spoken sentences, no markdown.`,
    'Respond only with JSON: {"script": [{"title": string, "say": string}]}.',
    '',
    JSON.stringify({ script }),
  ].join('\n');
}

// ---------- Stage 1 diagnostic ----------

export const summarySchema = {
  type: 'object',
  properties: { summary: { type: 'string' } },
  required: ['summary'],
} as const;

export interface Summary {
  summary: string;
}

export const isSummary = (v: unknown): v is Summary => isObj(v) && typeof v.summary === 'string' && v.summary.length > 0;

export function summaryPrompt(text: string): string {
  return [
    'You are a teacher. Summarize the following textbook passage for a student in one or two plain sentences.',
    'Respond only with JSON matching: {"summary": string}.',
    '',
    'Passage:',
    text,
  ].join('\n');
}
