// Type a topic or question -> Wikipedia-backed narrated slides with Wikimedia Commons pictures.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { SourceBadge } from '../../src/components/SourceBadge';
import { Button, Busy, Card, colors, ErrorText, Notice, styles } from '../../src/components/ui';
import { watchTopics, type TopicRecord } from '../../src/data';
import { explainTopic, MAX_TOPIC_CHARS } from '../../src/features/topic';
import { userMessage } from '../../src/lib/errors';

const EXAMPLES = [
  'How does HTTPS keep a connection private?',
  'Explain photosynthesis for a 12-year-old',
  '系统设计：如何做一个短链接服务',
];

export default function ExplainScreen() {
  // ?topic=...&auto=1 (the Home "Try a topic" button) fills the box and starts at once.
  const params = useLocalSearchParams<{ topic?: string; auto?: string }>();
  const [topic, setTopic] = useState(params.topic ?? '');
  const autoStarted = useRef(false);
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<TopicRecord[] | null>(null);
  const busy = step !== null;

  useEffect(() => watchTopics(setSaved), []);

  useEffect(() => {
    if (params.auto === '1' && params.topic && !autoStarted.current) {
      autoStarted.current = true;
      go(params.topic);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once for the deep link
  }, []);

  async function go(text = topic) {
    setError(null);
    setStep('Starting…');
    try {
      const ex = await explainTopic(text, setStep);
      setTopic('');
      // The sample deep link replaces itself so Back returns Home; a typed topic keeps this screen.
      if (params.auto === '1') router.replace(`/explain/${ex.id}`);
      else router.push(`/explain/${ex.id}`);
    } catch (e) {
      setError(userMessage(e));
    } finally {
      setStep(null);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Card title="What should be explained?">
        <TextInput
          value={topic}
          onChangeText={setTopic}
          placeholder="A topic or a question, in English or Chinese"
          placeholderTextColor={colors.muted}
          multiline
          maxLength={MAX_TOPIC_CHARS}
          editable={!busy}
          accessibilityLabel="Topic or question"
          style={{ minHeight: 80, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 10, fontSize: 15, color: colors.text, textAlignVertical: 'top' }}
        />
        <View style={styles.row}>
          {EXAMPLES.map((e) => (
            <Pressable key={e} onPress={() => setTopic(e)} disabled={busy} accessibilityRole="button" style={chip}>
              <Text style={{ fontSize: 13, color: colors.text }}>{e}</Text>
            </Pressable>
          ))}
        </View>
        <Button label="Search and explain" onPress={() => go()} disabled={busy || !topic.trim()} />
        {step && <Busy label={step} />}
        {error && <ErrorText>{error}</ErrorText>}
        <Notice>
          Your text is sent to Gemini in the cloud and used to search Wikipedia and Wikimedia Commons. The slides are
          narrated with your device&apos;s system voice, in the language you type.
        </Notice>
      </Card>

      {saved && saved.length > 0 && (
        <Card title="Your explainers">
          {saved.map((ex) => (
            <Pressable key={ex.id} onPress={() => router.push(`/explain/${ex.id}`)} accessibilityRole="button" style={row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.body} numberOfLines={1}>
                  {ex.title}
                </Text>
                <Text style={styles.muted} numberOfLines={1}>
                  {ex.slides.length} slides · {ex.topic}
                </Text>
              </View>
              <SourceBadge source={ex.source} />
            </Pressable>
          ))}
        </Card>
      )}
    </ScrollView>
  );
}

const chip = { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: colors.border } as const;
const row = { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1, borderColor: colors.border } as const;
