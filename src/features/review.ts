// Review without new AI calls: flashcards are built from what is already saved (page key points,
// topic slides), and wrong quiz answers feed the mistake book.
import type { QuizQuestion } from '../ai/prompts';
import { addMistake, type PageRecord, type TopicRecord } from '../data';

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  /** Where the card came from, shown under it. */
  from: string;
}

const firstSentenceWith = (points: string[], term: string) => points.find((p) => p.toLowerCase().includes(term.toLowerCase()));

/** Front/back cards from page key points (keyword -> the point that explains it) and topic slides. */
export function buildFlashcards(pages: PageRecord[], topics: TopicRecord[]): Flashcard[] {
  const cards: Flashcard[] = [];
  for (const p of pages) {
    const kp = p.keyPoints;
    if (!kp) continue;
    const used = new Set<string>();
    for (const k of kp.keywords) {
      const back = firstSentenceWith(kp.points, k);
      if (!back || used.has(back)) continue;
      used.add(back);
      cards.push({ id: `${p.id}:k:${k}`, front: k, back, from: p.title });
    }
    // Points no keyword covered still become cards, asked by position.
    kp.points.forEach((pt, i) => {
      if (!used.has(pt)) cards.push({ id: `${p.id}:p:${i}`, front: `${p.title}: key point ${i + 1}`, back: pt, from: p.title });
    });
    if (kp.difficulty.trim()) cards.push({ id: `${p.id}:d`, front: `Hardest idea in "${p.title}"?`, back: kp.difficulty, from: p.title });
  }
  for (const t of topics) {
    t.slides.forEach((s, i) => {
      if (s.bullets.length === 0) return;
      cards.push({ id: `${t.id}:s:${i}`, front: s.title, back: s.bullets.map((b) => `• ${b}`).join('\n'), from: t.title });
    });
  }
  return cards;
}

/** Call from every quiz's onAnswer: wrong answers go to the mistake book. */
export function noteAnswer(
  source: { kind: 'page' | 'topic'; id: string; title: string },
  question: QuizQuestion | undefined,
  correct: boolean,
): void {
  if (correct || !question) return;
  addMistake({ sourceKind: source.kind, sourceId: source.id, sourceTitle: source.title, question });
}
