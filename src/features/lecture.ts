// Student lecture: narrated slides for one page, quiz -> slide mapping for re-teach, and
// locating each slide's quote in the source text for highlight sync.
import { isLecture, lecturePrompt, lectureSchema, type QuizQuestion, type Slide } from '../ai/prompts';
import { generateJson } from '../ai/structured';
import { getConfigValue } from '../firebase';
import { detectLang, languageName, type Lang } from '../lib/lang';
import type { Sourced } from './pageAi';

export async function generateLecture(pageText: string): Promise<Sourced<Slide[]> & { lang: Lang }> {
  const style = String(getConfigValue('lecture_style') || 'friendly');
  const lang = detectLang(pageText);
  // Hybrid table (§2): long script output => PREFER_IN_CLOUD.
  const r = await generateJson(
    { mode: 'PREFER_IN_CLOUD', task: 'Lecture slides', lang, prompt: lecturePrompt(pageText, style, languageName(lang)), schema: lectureSchema },
    isLecture,
  );
  const lower = pageText.toLowerCase();
  const slides = r.data.slides.map((s) => ({
    ...s,
    // Highlighting only uses terms that really occur on the page.
    keywords: (s.keywords ?? []).filter((k) => k.trim() && lower.includes(k.trim().toLowerCase())),
  }));
  return { data: slides, source: r.source, lang };
}

// Latin words of 3+ letters, plus Chinese character pairs, so overlap also works for Chinese.
const words = (s: string) => {
  const lower = s.toLowerCase();
  const latin = (lower.match(/[a-z0-9]{3,}/g) ?? []).filter((w) => !STOP.has(w));
  const han = lower.match(/[\u3400-\u9fff]+/g) ?? [];
  const pairs = han.flatMap((run) => Array.from({ length: Math.max(0, run.length - 1) }, (_, i) => run.slice(i, i + 2)));
  return new Set([...latin, ...pairs]);
};
const STOP = new Set(['the', 'and', 'that', 'this', 'with', 'from', 'what', 'which', 'when', 'into', 'are', 'for', 'was', 'its', 'not', 'does']);

const slideText = (s: Slide) =>
  `${s.title} ${s.bullets.join(' ')} ${s.lines.map((l) => l.say).join(' ')} ${s.quote ?? ''} ${(s.keywords ?? []).join(' ')}`;

/** For each quiz question, the index of the slide that teaches it (word overlap, deterministic). */
export function mapQuizToSlides(quiz: QuizQuestion[], slides: Slide[]): number[] {
  const segWords = slides.map((s) => words(slideText(s)));
  return quiz.map((q) => {
    const qw = words(`${q.question} ${q.options[q.answerIndex] ?? ''} ${q.explanation}`);
    let best = 0;
    let bestScore = -1;
    segWords.forEach((sw, i) => {
      let score = 0;
      qw.forEach((w) => sw.has(w) && score++);
      if (score > bestScore) {
        best = i;
        bestScore = score;
      }
    });
    return best;
  });
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Character range of `quote` inside `text`, tolerant of whitespace/case differences. */
export function findQuote(text: string, quote: string): [number, number] | null {
  const q = norm(quote).replace(/[.!?]$/, '');
  if (q.length < 8) return null;
  // Build a normalized copy of text with a map back to original indices.
  const map: number[] = [];
  let flat = '';
  let prevSpace = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const space = /\s/.test(ch);
    if (space && prevSpace) continue;
    flat += space ? ' ' : ch.toLowerCase();
    map.push(i);
    prevSpace = space;
  }
  let at = flat.indexOf(q);
  let len = q.length;
  if (at < 0) {
    // Fall back to the longest matching prefix of at least 30 chars.
    for (let l = Math.min(q.length, 120); l >= 30 && at < 0; l -= 10) {
      at = flat.indexOf(q.slice(0, l));
      len = l;
    }
  }
  if (at < 0) return null;
  return [map[at], map[Math.min(at + len, map.length) - 1] + 1];
}
