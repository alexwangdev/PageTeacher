// Page-level AI tasks. Everything goes through the AiRouter (§4); modes follow the hybrid table (§2).
import {
  answerPrompt,
  answerSchema,
  isAnswer,
  isKeyPoints,
  isPageExtract,
  isQuiz,
  keyPointsPrompt,
  keyPointsSchema,
  pageExtractPrompt,
  pageExtractSchema,
  quizPrompt,
  quizSchema,
  type KeyPoints,
  type PageExtract,
  type QuizQuestion,
} from '../ai/prompts';
import type { InferenceMode, InferenceSource } from '../ai/router';
import { generateJson } from '../ai/structured';
import { detectLang } from '../lib/lang';
import { pickRelevantSegment, splitIntoSegments } from '../lib/segment';

export interface Sourced<T> {
  data: T;
  /** If any segment ran in the cloud, the combined result is reported as IN_CLOUD. */
  source: InferenceSource;
}

const combine = (sources: InferenceSource[]): InferenceSource =>
  sources.every((s) => s === 'ON_DEVICE') ? 'ON_DEVICE' : 'IN_CLOUD';

/** Standard path: page image -> text via cloud vision (ONLY_IN_CLOUD). The image is uploaded. */
export async function extractPageFromImage(imageBase64: string, mimeType: string): Promise<Sourced<PageExtract>> {
  const r = await generateJson(
    { mode: 'ONLY_IN_CLOUD', task: 'Read page photo', prompt: pageExtractPrompt, imageBase64, imageMimeType: mimeType, schema: pageExtractSchema },
    isPageExtract,
  );
  return { data: r.data, source: r.source };
}

/** Key points, keywords, one-line difficulty (PREFER_ON_DEVICE), one segment at a time. */
export async function generateKeyPoints(text: string): Promise<Sourced<KeyPoints>> {
  const segments = splitIntoSegments(text);
  const lang = detectLang(text);
  const results = [];
  for (const seg of segments) {
    results.push(await generateJson({ mode: 'PREFER_ON_DEVICE', task: 'Key points', lang, prompt: keyPointsPrompt(seg), schema: keyPointsSchema }, isKeyPoints));
  }
  const lower = text.toLowerCase();
  const keywords = [...new Set(results.flatMap((r) => r.data.keywords).map((k) => k.trim()))]
    // Keep only terms that really occur in the page text (they drive highlighting later).
    .filter((k) => k && lower.includes(k.toLowerCase()))
    .slice(0, 8);
  return {
    data: {
      points: results.flatMap((r) => r.data.points).slice(0, 5),
      keywords,
      difficulty: results[0]?.data.difficulty ?? '',
    },
    source: combine(results.map((r) => r.source)),
  };
}

/** 3-question quiz with explanations (PREFER_ON_DEVICE), spread across segments. */
export async function generateQuiz(text: string, total = 3): Promise<Sourced<QuizQuestion[]>> {
  const segments = splitIntoSegments(text).slice(0, total);
  const lang = detectLang(text);
  const perSegment = Math.ceil(total / segments.length);
  const questions: QuizQuestion[] = [];
  const sources: InferenceSource[] = [];
  for (const seg of segments) {
    if (questions.length >= total) break;
    const want = Math.min(perSegment, total - questions.length);
    const r = await generateJson({ mode: 'PREFER_ON_DEVICE', task: 'Quiz', lang, prompt: quizPrompt(seg, want), schema: quizSchema }, isQuiz);
    questions.push(...r.data.questions.slice(0, want));
    sources.push(r.source);
  }
  return { data: questions, source: combine(sources) };
}

/**
 * Question about this page. Private => ONLY_ON_DEVICE: never goes to the cloud and throws
 * OnDeviceUnavailable when no on-device model exists.
 */
export async function askAboutPage(text: string, question: string, isPrivate: boolean): Promise<Sourced<string> & { mode: InferenceMode }> {
  const passage = pickRelevantSegment(splitIntoSegments(text), question);
  const mode: InferenceMode = isPrivate ? 'ONLY_ON_DEVICE' : 'PREFER_ON_DEVICE';
  const r = await generateJson(
    { mode, task: isPrivate ? 'Private question' : 'Question', lang: detectLang(`${question} ${passage}`), prompt: answerPrompt(passage, question), schema: answerSchema },
    isAnswer,
  );
  return { data: r.data.answer, source: r.source, mode };
}
