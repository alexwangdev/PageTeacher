// Topic explainer: the user types a topic or question ->
//   1. Gemini proposes short Wikipedia search queries            (PREFER_ON_DEVICE: short output)
//   2. Wikipedia search + article text, in the input's language  (no AI)
//   3. Gemini expands the request into narrated slides from them (PREFER_IN_CLOUD: multi-source, long)
//   4. each slide's imageQuery -> a Wikimedia Commons picture     (no AI)
// The result is saved to Firestore like other lessons, so it works offline later.
import { deckPrompt, deckSchema, isDeck, isWikiQueries, wikiQueriesPrompt, wikiQueriesSchema } from '../ai/prompts';
import { generateJson } from '../ai/structured';
import { newLessonId, saveTopic, type TopicRecord } from '../data';
import { detectLang, languageName } from '../lib/lang';
import { addSlideImages, fetchArticles, searchWikipedia } from './wiki';

export const MAX_TOPIC_CHARS = 500;
const MAX_ARTICLES = 3;

export async function explainTopic(topic: string, onStep: (label: string) => void): Promise<TopicRecord> {
  const t = topic.trim();
  if (!t) throw new Error('Type a topic or a question first.');
  if (t.length > MAX_TOPIC_CHARS) throw new Error(`Keep the topic under ${MAX_TOPIC_CHARS} characters.`);
  const lang = detectLang(t);
  const language = languageName(lang);

  onStep('Choosing what to look up…');
  const q = await generateJson(
    { mode: 'PREFER_ON_DEVICE', task: 'Search plan', lang, prompt: wikiQueriesPrompt(t, language), schema: wikiQueriesSchema },
    isWikiQueries,
  );

  onStep(`Searching Wikipedia: ${q.data.queries.join(' · ')}`);
  const titles = (await searchWikipedia(q.data.queries.slice(0, 3), lang)).slice(0, MAX_ARTICLES);
  const articles = await fetchArticles(titles, lang);

  onStep(articles.length ? `Writing slides from ${articles.length} article${articles.length > 1 ? 's' : ''}…` : 'Writing slides…');
  const deck = await generateJson(
    { mode: 'PREFER_IN_CLOUD', task: 'Topic slides', lang, prompt: deckPrompt(t, language, articles), schema: deckSchema },
    isDeck,
  );

  onStep('Finding pictures on Wikimedia Commons…');
  const slides = await addSlideImages(deck.data.slides);

  return saveTopic({
    id: newLessonId(),
    kind: 'topic',
    topic: t,
    title: deck.data.title.trim() || t,
    lang,
    slides,
    references: articles.map((a) => ({ title: a.title, url: a.url })),
    // The slides themselves are the cloud step's output; the search plan's source is kept separately.
    source: deck.source,
    planSource: q.source,
  });
}
