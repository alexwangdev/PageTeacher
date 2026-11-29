// Narrated slides for one typed topic, with the Wikipedia articles used and picture credits.
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';

import { slideToText } from '../../src/ai/prompts';
import { AskBox } from '../../src/components/AskBox';
import { Quiz } from '../../src/components/Quiz';
import { NarrationControls, SlideOutline, SlideStage } from '../../src/components/SlidePlayer';
import { VersionBar } from '../../src/components/VersionBar';
import type { SlideVersionResult } from '../../src/features/versions';
import { SourceBadge } from '../../src/components/SourceBadge';
import { Button, Busy, Card, ErrorText, Notice, styles } from '../../src/components/ui';
import { updateTopic, watchTopic, type TopicRecord } from '../../src/data';
import { mapQuizToSlides } from '../../src/features/lecture';
import { generateQuiz } from '../../src/features/pageAi';
import { noteAnswer } from '../../src/features/review';
import { DEFAULT_VOICE_LABEL } from '../../src/features/voice/speech';
import { useNarration } from '../../src/features/voice/useNarration';
import { userMessage } from '../../src/lib/errors';

export default function ExplainerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [ex, setEx] = useState<TopicRecord | null | undefined>(undefined);
  useEffect(() => watchTopic(id, setEx), [id]);
  const [version, setVersion] = useState<SlideVersionResult | null>(null);
  const slides = useMemo(() => version?.slides ?? ex?.slides ?? [], [ex, version]);
  const narration = useNarration(slides, ex?.lang ?? 'en-US');
  const [quizBusy, setQuizBusy] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [reteach, setReteach] = useState<number | null>(null);
  const quizMap = useMemo(() => (ex?.quiz ? mapQuizToSlides(ex.quiz, ex.slides) : []), [ex]);

  async function makeQuiz(t: TopicRecord) {
    setQuizBusy(true);
    setQuizError(null);
    try {
      // Short output: PREFER_ON_DEVICE (Chinese goes to the cloud; the badge shows where it ran).
      const r = await generateQuiz(t.slides.map(slideToText).join('\n\n'));
      updateTopic(t.id, { quiz: r.data, quizSource: r.source });
    } catch (e) {
      setQuizError(userMessage(e));
    } finally {
      setQuizBusy(false);
    }
  }

  if (ex === undefined) return <View style={styles.screen}><Busy label="Opening…" /></View>;
  if (ex === null) return <View style={styles.screen}><ErrorText>This explainer was not found.</ErrorText></View>;

  const { pos, status, play } = narration;
  const pictures = ex.slides.map((s, i) => ({ i, img: s.image })).filter((x) => x.img);

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Stack.Screen options={{ title: ex.title }} />
      <SlideStage title={ex.title} slides={slides} slide={pos.slide} line={pos.line} />
      <Card title={ex.title} right={<SourceBadge source={ex.source} />}>
        <VersionBar
          cacheKey={ex.id}
          slides={ex.slides}
          lang={ex.lang}
          current={version}
          onChange={(v) => {
            narration.stop();
            setVersion(v);
          }}
        />
        <NarrationControls narration={narration} slides={slides} />
        <Text style={styles.muted}>
          {DEFAULT_VOICE_LABEL} · {ex.lang === 'zh-CN' ? 'Chinese' : 'English'}
        </Text>
        <SlideOutline slides={slides} current={pos.slide} playing={status === 'playing'} onPick={(i) => play(i)} />
      </Card>

      <AskBox context={slideToText(ex.slides[pos.slide] ?? ex.slides[0])} title="Ask about this slide" placeholder="What didn't make sense?" />

      <Card title="Check your understanding" right={ex.quizSource && <SourceBadge source={ex.quizSource} />}>
        {reteach !== null && status !== 'idle' && <Notice>{`Replaying slide ${reteach + 1}, where this was explained.`}</Notice>}
        {ex.quiz ? (
          <Quiz
            questions={ex.quiz}
            onAnswer={(qi, _chosen, correct) => {
              noteAnswer({ kind: 'topic', id: ex.id, title: ex.title }, ex.quiz?.[qi], correct);
              if (correct) return;
              const s = Math.min(quizMap[qi] ?? 0, ex.slides.length - 1);
              setReteach(s);
              play(s, { only: true });
            }}
          />
        ) : (
          <>
            <Text style={styles.muted}>Three quick questions, written on this device when the on-device model is available.</Text>
            <Button label="Quiz me" onPress={() => makeQuiz(ex)} disabled={quizBusy} />
          </>
        )}
        {quizBusy && <Busy label="Writing 3 questions…" />}
        {quizError && <ErrorText>{quizError}</ErrorText>}
      </Card>

      <Card title="Sources">
        <Text style={styles.muted}>Request: {ex.topic}</Text>
        {ex.planSource && (
          <View style={styles.row}>
            <Text style={styles.muted}>Search plan ran:</Text>
            <SourceBadge source={ex.planSource} />
          </View>
        )}
        {ex.references.length > 0 ? (
          <View style={{ gap: 4 }}>
            <Text style={[styles.body, { fontWeight: '600' }]}>Wikipedia articles used (CC BY-SA)</Text>
            {ex.references.map((r) => (
              <Pressable key={r.url} onPress={() => Linking.openURL(r.url)} accessibilityRole="link">
                <Text style={link} numberOfLines={1}>
                  {r.title}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <Text style={styles.muted}>No matching Wikipedia article was found; the slides come from the model alone.</Text>
        )}
        {pictures.length > 0 && (
          <View style={{ gap: 4 }}>
            <Text style={[styles.body, { fontWeight: '600' }]}>Pictures (Wikimedia Commons)</Text>
            {pictures.map(({ i, img }) => (
              <Pressable key={img!.url} onPress={() => Linking.openURL(img!.pageUrl)} accessibilityRole="link">
                <Text style={link} numberOfLines={1}>
                  Slide {i + 1}: {img!.author}, {img!.license}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </Card>
    </ScrollView>
  );
}

const link = { color: '#244FA8', fontSize: 14 } as const;
