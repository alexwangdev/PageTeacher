import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { AskBox } from '../../src/components/AskBox';
import { HighlightedText } from '../../src/components/HighlightedText';
import { Quiz } from '../../src/components/Quiz';
import { SourceBadge } from '../../src/components/SourceBadge';
import { Button, Busy, Card, ErrorText, styles } from '../../src/components/ui';
import { recordAttempt, updatePage, watchPage, type PageRecord } from '../../src/data';
import { generateKeyPoints, generateQuiz } from '../../src/features/pageAi';
import { noteAnswer } from '../../src/features/review';
import { userMessage } from '../../src/lib/errors';

type Job = { state: 'idle' } | { state: 'running' } | { state: 'error'; message: string };

export default function PageScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [page, setPage] = useState<PageRecord | null | undefined>(undefined);
  const [kpJob, setKpJob] = useState<Job>({ state: 'idle' });
  const [quizJob, setQuizJob] = useState<Job>({ state: 'idle' });
  const started = useRef({ kp: false, quiz: false });

  useEffect(() => watchPage(id, setPage), [id]);

  async function runKeyPoints(p: PageRecord) {
    started.current.kp = true;
    setKpJob({ state: 'running' });
    try {
      const r = await generateKeyPoints(p.text);
      updatePage(p.id, { keyPoints: r.data, sources: { keyPoints: r.source } });
      setKpJob({ state: 'idle' });
    } catch (e) {
      setKpJob({ state: 'error', message: userMessage(e) });
    }
  }

  async function runQuiz(p: PageRecord) {
    started.current.quiz = true;
    setQuizJob({ state: 'running' });
    try {
      const r = await generateQuiz(p.text);
      updatePage(p.id, { quiz: r.data, sources: { quiz: r.source } });
      setQuizJob({ state: 'idle' });
    } catch (e) {
      setQuizJob({ state: 'error', message: userMessage(e) });
    }
  }

  // Auto-generate missing steps once: key points first (fast feedback), then the quiz.
  useEffect(() => {
    if (!page) return;
    if (!page.keyPoints && !started.current.kp) runKeyPoints(page);
    else if (page.keyPoints && !page.quiz && !started.current.quiz) runQuiz(page);
  }, [page]);

  if (page === undefined) return <View style={styles.screen}><Busy label="Opening page…" /></View>;
  if (page === null) return <View style={styles.screen}><ErrorText>This page was not found.</ErrorText></View>;

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Stack.Screen options={{ title: page.title }} />

      <Card title="Teach me">
        <Text style={styles.body}>Narrated slides explain this page in 2-3 minutes, then you take a short quiz.</Text>
        <Button label="Start the lesson" onPress={() => router.push(`/lesson/${page.id}`)} />
      </Card>

      <Card title="Key points" right={page.sources.keyPoints && <SourceBadge source={page.sources.keyPoints} />}>
        {page.keyPoints ? (
          <>
            {page.keyPoints.points.map((pt, i) => (
              <Text key={i} style={styles.body}>
                • {pt}
              </Text>
            ))}
            {!!page.keyPoints.difficulty && <Text style={styles.muted}>Hardest part: {page.keyPoints.difficulty}</Text>}
          </>
        ) : kpJob.state === 'error' ? (
          <>
            <ErrorText>{kpJob.message}</ErrorText>
            <Button label="Try again" variant="secondary" onPress={() => runKeyPoints(page)} />
          </>
        ) : (
          <Busy label="Finding key points…" />
        )}
      </Card>

      <Card title="Quiz" right={page.sources.quiz && <SourceBadge source={page.sources.quiz} />}>
        {page.quiz ? (
          <Quiz
            questions={page.quiz}
            onAnswer={(qi, chosen, correct) => {
              recordAttempt({ pageId: page.id, questionIndex: qi, question: page.quiz![qi].question, chosenIndex: chosen, correct });
              noteAnswer({ kind: 'page', id: page.id, title: page.title }, page.quiz![qi], correct);
            }}
          />
        ) : quizJob.state === 'error' ? (
          <>
            <ErrorText>{quizJob.message}</ErrorText>
            <Button label="Try again" variant="secondary" onPress={() => runQuiz(page)} />
          </>
        ) : page.keyPoints ? (
          <Busy label="Writing 3 questions…" />
        ) : (
          <Text style={styles.muted}>Comes after the key points.</Text>
        )}
      </Card>

      <AskBox context={page.text} />

      <Card
        title="Page text"
        right={
          page.extractMethod === 'sample' ? (
            <Text style={styles.muted}>Built-in sample page</Text>
          ) : page.extractMethod === 'mlkit_ocr' ? (
            <Text style={styles.muted}>Read on this device · photo not uploaded</Text>
          ) : (
            page.sources.extract && <SourceBadge source={page.sources.extract} />
          )
        }
      >
        <HighlightedText text={page.text} keywords={page.keyPoints?.keywords ?? []} />
        {page.figures.length > 0 && (
          <View style={{ gap: 4 }}>
            <Text style={[styles.muted, { fontWeight: '600' }]}>Figures</Text>
            {page.figures.map((f, i) => (
              <Text key={i} style={styles.muted}>
                – {f}
              </Text>
            ))}
          </View>
        )}
      </Card>
    </ScrollView>
  );
}
