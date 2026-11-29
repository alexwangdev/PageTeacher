// Student lecture for one page (§1 steps 3-4): narrated slides with the system voice, the spoken
// bullet highlighted on the slide and the slide's quote highlighted in the page text, then the
// 3-question quiz where a wrong answer re-teaches only the slide that question came from.
import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { slideToText, type QuizQuestion } from '../../src/ai/prompts';
import { AskBox } from '../../src/components/AskBox';
import { HighlightedText } from '../../src/components/HighlightedText';
import { Quiz } from '../../src/components/Quiz';
import { NarrationControls, SlideOutline, SlideStage } from '../../src/components/SlidePlayer';
import { VersionBar } from '../../src/components/VersionBar';
import type { SlideVersionResult } from '../../src/features/versions';
import { SourceBadge } from '../../src/components/SourceBadge';
import { Button, Busy, Card, ErrorText, Notice, styles } from '../../src/components/ui';
import { recordAttempt, saveLesson, updatePage, watchLesson, watchPage, type LessonRecord, type PageRecord } from '../../src/data';
import { getConfigValue } from '../../src/firebase';
import { findQuote, generateLecture, mapQuizToSlides } from '../../src/features/lecture';
import { generateQuiz } from '../../src/features/pageAi';
import { noteAnswer } from '../../src/features/review';
import { addSlideImages } from '../../src/features/wiki';
import { DEFAULT_VOICE_LABEL } from '../../src/features/voice/speech';
import { useNarration } from '../../src/features/voice/useNarration';
import { userMessage } from '../../src/lib/errors';

type Phase = 'lecture' | 'quiz' | 'reteach';

export default function LessonScreen() {
  const { id: pageId } = useLocalSearchParams<{ id: string }>();
  const lessonId = `lecture_${pageId}`;
  const [page, setPage] = useState<PageRecord | null | undefined>(undefined);
  const [lesson, setLesson] = useState<LessonRecord | null | undefined>(undefined);
  const [genError, setGenError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [phase, setPhase] = useState<Phase>('lecture');
  const [reteachIdx, setReteachIdx] = useState<number | null>(null);
  const [quizKey, setQuizKey] = useState(0);
  const started = useRef(false);

  const [version, setVersion] = useState<SlideVersionResult | null>(null);
  const slides = useMemo(() => version?.slides ?? lesson?.slides ?? [], [lesson, version]);
  // Reaching the end of the lecture, or of a re-taught slide, (re)opens the quiz.
  const narration = useNarration(slides, lesson?.lang ?? 'en-US', () => setPhase('quiz'));
  const { status, pos, play } = narration;

  useEffect(() => watchPage(pageId, setPage), [pageId]);
  useEffect(() => watchLesson(lessonId, setLesson), [lessonId]);

  const generate = useCallback(
    async (p: PageRecord) => {
      started.current = true;
      setGenerating(true);
      setGenError(null);
      try {
        const lecture = await generateLecture(p.text);
        const slides = await addSlideImages(lecture.data);
        let quiz: QuizQuestion[] | null = p.quiz;
        if (!quiz) {
          const q = await generateQuiz(p.text);
          quiz = q.data;
          updatePage(p.id, { quiz: q.data, sources: { quiz: q.source } });
        }
        const saved = await saveLesson({
          id: lessonId,
          pageIds: [p.id],
          kind: 'page_lecture',
          style: String(getConfigValue('lecture_style') || 'friendly'),
          slides,
          lang: lecture.lang,
          quizSegment: mapQuizToSlides(quiz, slides),
          source: lecture.source,
        });
        setLesson(saved);
      } catch (e) {
        setGenError(userMessage(e));
      } finally {
        setGenerating(false);
      }
    },
    [lessonId],
  );

  useEffect(() => {
    if (page && lesson === null && !started.current) generate(page);
  }, [page, lesson, generate]);

  // A lecture saved before slides existed (or an empty one) is regenerated once.
  useEffect(() => {
    if (page && lesson && lesson.slides.length === 0 && !started.current) generate(page);
  }, [page, lesson, generate]);

  const activeSlide = slides[phase === 'reteach' && reteachIdx !== null ? reteachIdx : pos.slide];
  const showHighlight = status !== 'idle' || phase === 'reteach';
  const activeRange = useMemo(
    () => (page && activeSlide?.quote && showHighlight ? findQuote(page.text, activeSlide.quote) : null),
    [page, activeSlide, showHighlight],
  );

  if (page === undefined || lesson === undefined) return <View style={styles.screen}><Busy label="Opening lesson…" /></View>;
  if (page === null) return <View style={styles.screen}><ErrorText>This page was not found.</ErrorText></View>;

  const showQuiz = phase === 'quiz' || phase === 'reteach';

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Stack.Screen options={{ title: `Lesson: ${page.title}` }} />

      {!lesson || !slides.length ? (
        <Card title="Preparing the lesson">
          {(generating || !genError) && <Busy label="Making narrated slides for this page…" />}
          {genError && (
            <>
              <ErrorText>{genError}</ErrorText>
              <Button label="Try again" variant="secondary" onPress={() => generate(page)} />
            </>
          )}
        </Card>
      ) : (
        <>
          {phase === 'reteach' && <Notice>{"Let's go over just this part again."}</Notice>}
          <SlideStage title={page.title} slides={slides} slide={pos.slide} line={pos.line} />
          <Card right={<SourceBadge source={lesson.source} />} title={phase === 'reteach' && activeSlide ? `Re-teaching: ${activeSlide.title}` : 'Lesson'}>
            <VersionBar
              cacheKey={lesson.id}
              slides={lesson.slides}
              lang={lesson.lang}
              current={version}
              onChange={(v) => {
                narration.stop();
                setVersion(v);
              }}
            />
            <NarrationControls
              narration={narration}
              slides={slides}
              extra={phase !== 'lecture' && <Button label="Watch the lesson again" variant="secondary" onPress={() => { setPhase('lecture'); play(0); }} />}
            />
            <Text style={styles.muted}>{DEFAULT_VOICE_LABEL}</Text>
            <SlideOutline slides={slides} current={pos.slide} playing={status === 'playing'} onPick={(i) => play(i)} />
          </Card>

          {showQuiz && page.quiz && (
            <Card title="Check your understanding" right={page.sources.quiz && <SourceBadge source={page.sources.quiz} />}>
              <Quiz
                key={quizKey}
                questions={page.quiz}
                onAnswer={(qi, chosen, correct) => {
                  const slideIdx = Math.min(lesson.quizSegment[qi] ?? 0, slides.length - 1);
                  recordAttempt({
                    pageId: page.id,
                    lessonId: lesson.id,
                    questionIndex: qi,
                    question: page.quiz![qi].question,
                    chosenIndex: chosen,
                    correct,
                    reteachSegment: correct ? null : slideIdx,
                  });
                  noteAnswer({ kind: 'page', id: page.id, title: page.title }, page.quiz![qi], correct);
                  if (!correct) {
                    setReteachIdx(slideIdx);
                    setPhase('reteach');
                    play(slideIdx, { only: true });
                  }
                }}
              />
              <Button label="Retake quiz" variant="secondary" onPress={() => setQuizKey((k) => k + 1)} />
            </Card>
          )}
        </>
      )}

      {activeSlide && (
        <AskBox context={`${slideToText(activeSlide)}\n\n${page.text}`} title="Ask about this slide" placeholder="What didn't make sense?" />
      )}

      <Card title="Page text">
        <HighlightedText
          text={page.text}
          keywords={activeSlide && showHighlight ? activeSlide.keywords ?? [] : page.keyPoints?.keywords ?? []}
          active={activeRange}
        />
      </Card>
    </ScrollView>
  );
}
