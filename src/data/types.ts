import type { KeyPoints, LessonPlan, QuizQuestion, ScriptSegment, Slide } from '../ai/prompts';
import type { Lang } from '../lib/lang';
import type { InferenceSource } from '../ai/router';

export type TextPath = 'private' | 'standard';

// §6 `pages/{pageId}`
export interface PageRecord {
  id: string;
  owner: string;
  bookId: string;
  title: string;
  textPath: TextPath;
  /** Storage path of the page photo. Empty on the private path (image never uploaded). */
  imagePath: string;
  /** How text was obtained. ML Kit OCR is not an AI result, so it has no AI source badge. */
  extractMethod: 'mlkit_ocr' | 'cloud_vision' | 'sample';
  text: string;
  figures: string[];
  keyPoints: KeyPoints | null;
  quiz: QuizQuestion[] | null;
  /** `source` per AI step, persisted so badges survive in the bookshelf (§4). */
  sources: {
    extract: InferenceSource | null;
    keyPoints: InferenceSource | null;
    quiz: InferenceSource | null;
  };
  createdAt: number;
}

export type PagePatch = Partial<Omit<PageRecord, 'id' | 'owner' | 'sources'>> & {
  sources?: Partial<PageRecord['sources']>;
};

// §6 `attempts/{attemptId}`
export interface AttemptInput {
  pageId: string;
  lessonId?: string;
  questionIndex: number;
  question: string;
  chosenIndex: number;
  correct: boolean;
  /** Segment index re-taught after a wrong answer, if any. */
  reteachSegment?: number | null;
}

// §6 `lessons/{lessonId}`, kind 'page_lecture': student lecture for one page
export interface LessonRecord {
  id: string;
  owner: string;
  pageIds: string[];
  kind: 'page_lecture';
  style: string;
  /** Narrated slides. Lectures saved before slides existed are converted on read. */
  slides: Slide[];
  lang: Lang;
  /** quiz question index -> slide index, for single-slide re-teach. */
  quizSegment: number[];
  source: InferenceSource;
  createdAt: number;
}

// §6 `lessons/{lessonId}`, kind 'chapter': teacher lesson for up to 10 pages of one chapter
export interface ChapterRecord {
  id: string;
  owner: string;
  kind: 'chapter';
  title: string;
  pageIds: string[];
  style: string;
  plan: LessonPlan;
  /** The teacher's current (possibly edited) script. Rehearsal plays exactly this. */
  script: ScriptSegment[];
  boardNotes: string[];
  classQuestions: string[];
  homework: string[];
  /** Source of the generated plan (always requested PREFER_IN_CLOUD). */
  source: InferenceSource;
  /** Source of the last AI rewrite of the script, if any. */
  scriptSource: InferenceSource | null;
  /** True once the teacher has edited the script text by hand. */
  scriptEdited: boolean;
  createdAt: number;
  updatedAt: number;
}

export type ChapterPatch = Partial<Pick<ChapterRecord, 'title' | 'script' | 'scriptSource' | 'scriptEdited'>>;

// §6 `lessons/{lessonId}`, kind 'topic': narrated slides explaining a typed topic
export interface TopicRecord {
  id: string;
  owner: string;
  kind: 'topic';
  /** What the user typed. */
  topic: string;
  title: string;
  lang: Lang;
  slides: Slide[];
  /** Wikipedia articles given to the model as reference material. */
  references: { title: string; url: string }[];
  /** Where the slides were written (requested PREFER_IN_CLOUD). */
  source: InferenceSource;
  /** Where the Wikipedia search plan ran (requested PREFER_ON_DEVICE). */
  planSource: InferenceSource | null;
  /** 3-question check, generated on demand (PREFER_ON_DEVICE). */
  quiz: QuizQuestion[] | null;
  quizSource: InferenceSource | null;
  createdAt: number;
}

export type TopicPatch = Partial<Pick<TopicRecord, 'quiz' | 'quizSource'>>;

// `mistakes/{id}`: a quiz question the user got wrong; removed once answered correctly in review.
export interface MistakeRecord {
  id: string;
  owner: string;
  sourceKind: 'page' | 'topic';
  sourceId: string;
  sourceTitle: string;
  question: QuizQuestion;
  wrongCount: number;
  lastWrongAt: number;
}

export type MistakeInput = Pick<MistakeRecord, 'sourceKind' | 'sourceId' | 'sourceTitle' | 'question'>;

export type Unsubscribe = () => void;
