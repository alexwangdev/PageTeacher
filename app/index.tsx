import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAiActivity } from '../src/ai/activity';
import { onDeviceDiagnostics, type OnDeviceCheck } from '../src/ai/router';
import { HybridSummary } from '../src/components/HybridSummary';
import { SourceBadge } from '../src/components/SourceBadge';
import { Button, Card, colors, styles as ui } from '../src/components/ui';
import { watchChapters, type ChapterRecord } from '../src/data';
import { useFirebase } from '../src/firebase/FirebaseProvider';
import { createSamplePage, SAMPLE_TOPIC } from '../src/features/samples';
import { userMessage } from '../src/lib/errors';

type Role = 'student' | 'teacher';
// Remembered for this app session, so returning to Home keeps the chosen mode.
let lastRole: Role = 'student';
const rememberRole = (r: Role) => {
  lastRole = r;
};

export default function Home() {
  const fb = useFirebase();
  const [role, setRoleState] = useState<Role>(lastRole);
  const setRole = (r: Role) => {
    rememberRole(r);
    setRoleState(r);
  };
  const activity = useAiActivity();
  const [sampleBusy, setSampleBusy] = useState(false);
  const [sampleError, setSampleError] = useState<string | null>(null);

  async function trySamplePage() {
    setSampleBusy(true);
    setSampleError(null);
    try {
      const p = await createSamplePage();
      router.push(`/page/${p.id}`);
    } catch (e) {
      setSampleError(userMessage(e));
    } finally {
      setSampleBusy(false);
    }
  }
  const [model, setModel] = useState<OnDeviceCheck | null>(null);
  useEffect(() => {
    if (fb.status !== 'ready') return;
    onDeviceDiagnostics().then(
      (cs) => setModel(cs.find((c) => c.label.startsWith('Gemini Nano')) ?? cs.find((c) => c.status === 'fail') ?? null),
      () => setModel(null),
    );
  }, [fb.status]);

  return (
    <ScrollView contentContainerStyle={ui.screen}>
      <View style={{ gap: 4 }}>
        <Text style={styles.tagline}>Snap a page or type a topic. Get narrated slides that teach it.</Text>
        <Text style={ui.muted}>
          Short, private work runs on your device with Gemini Nano; long, multi-page work runs in the cloud. Every result shows where it ran.
        </Text>
      </View>

      <Card title="Try it in 30 seconds">
        <Text style={ui.body}>No book or camera needed: open a built-in textbook page, or watch a topic turn into narrated slides.</Text>
        <View style={ui.row}>
          <Button label="Try a sample page" onPress={trySamplePage} disabled={fb.status !== 'ready' || sampleBusy} />
          <Button
            label="Try a sample topic"
            variant="secondary"
            onPress={() => router.push({ pathname: '/explain', params: { topic: SAMPLE_TOPIC, auto: '1' } })}
            disabled={fb.status !== 'ready'}
          />
        </View>
        {sampleError && <Text style={ui.error}>{sampleError}</Text>}
      </Card>

      <Card title="Hybrid AI on this device" right={model && <Text style={{ color: model.status === 'ok' ? colors.ok : colors.warn, fontWeight: '600', fontSize: 12 }}>{model.status === 'ok' ? 'On-device ready' : 'Cloud fallback'}</Text>}>
        {model && <Text style={ui.muted}>{model.detail}</Text>}
        <HybridSummary list={activity} />
        <View style={ui.row}>
          <Button label="On-device setup" variant="secondary" onPress={() => router.push('/ondevice')} />
          <Button label="AI activity" variant="secondary" onPress={() => router.push('/activity')} />
        </View>
      </Card>

      <View style={styles.toggle} accessibilityRole="radiogroup">
        {(['student', 'teacher'] as const).map((r) => (
          <Pressable
            key={r}
            onPress={() => setRole(r)}
            style={[styles.toggleItem, role === r && styles.toggleItemOn]}
            accessibilityRole="radio"
            accessibilityState={{ selected: role === r }}
          >
            <Text style={[styles.toggleText, role === r && styles.toggleTextOn]}>{r === 'student' ? 'Student' : 'Teacher'}</Text>
          </Pressable>
        ))}
      </View>

      <Card title="Explain a topic">
        <Text style={ui.body}>Type a topic or question. PageTeacher looks it up on Wikipedia, turns it into illustrated slides, and your device reads them aloud.</Text>
        <Button label="Explain a topic" onPress={() => router.push('/explain')} disabled={fb.status !== 'ready'} />
      </Card>

      {role === 'student' ? (
        <Card title="Learn a page">
          <Text style={ui.body}>Take a photo of one printed page to get key points, a quick quiz, and answers to your questions.</Text>
          <View style={ui.row}>
            <Button label="Capture a page" onPress={() => router.push('/capture')} disabled={fb.status !== 'ready'} />
            <Button label="Bookshelf" variant="secondary" onPress={() => router.push('/shelf')} disabled={fb.status !== 'ready'} />
            <Button label="Review: mistakes & flashcards" variant="secondary" onPress={() => router.push('/review')} disabled={fb.status !== 'ready'} />
          </View>
        </Card>
      ) : (
        <TeacherHome ready={fb.status === 'ready'} />
      )}

      <Card title="Firebase">
        {fb.status === 'loading' && <ActivityIndicator />}
        {fb.status === 'error' && <Text style={ui.error}>{fb.error}</Text>}
        {fb.status === 'ready' && (
          <>
            <Text style={ui.mono}>
              {Object.entries(fb.info.products)
                .map(([k, v]) => `${k}: ${v}`)
                .join('  ·  ')}
            </Text>
            {fb.info.notes.map((n) => (
              <Text key={n} style={ui.muted}>
                {n}
              </Text>
            ))}
          </>
        )}
      </Card>
    </ScrollView>
  );
}

function TeacherHome({ ready }: { ready: boolean }) {
  const [chapters, setChapters] = useState<ChapterRecord[] | null>(null);
  useEffect(() => (ready ? watchChapters(setChapters) : undefined), [ready]);
  return (
    <Card title="Prepare a chapter">
      <Text style={ui.body}>
        Photograph up to 10 pages of one chapter to get a lesson plan and a full script you can edit, rehearse as narrated
        slides, and export.
      </Text>
      <View style={ui.row}>
        <Button label="New chapter lesson" onPress={() => router.push('/teacher/new')} disabled={!ready} />
        <Button label="Bookshelf" variant="secondary" onPress={() => router.push('/shelf')} disabled={!ready} />
      </View>
      {chapters && chapters.length > 0 && (
        <View style={{ gap: 6 }}>
          <Text style={ui.muted}>Your chapter lessons</Text>
          {chapters.map((c) => (
            <Pressable
              key={c.id}
              onPress={() => router.push(`/teacher/edit/${c.id}`)}
              accessibilityRole="button"
              style={styles.chapterRow}
            >
              <View style={{ flex: 1 }}>
                <Text style={ui.body} numberOfLines={1}>
                  {c.title}
                </Text>
                <Text style={ui.muted}>
                  {c.pageIds.length} page{c.pageIds.length === 1 ? '' : 's'} · {c.script.length} segments
                  {c.scriptEdited ? ' · edited' : ''}
                </Text>
              </View>
              <SourceBadge source={c.source} />
            </Pressable>
          ))}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  chapterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1, borderColor: colors.border },
  tagline: { fontSize: 18, fontWeight: '600', color: colors.text },
  toggle: { flexDirection: 'row', backgroundColor: '#EEF0F3', borderRadius: 10, padding: 4, alignSelf: 'flex-start' },
  toggleItem: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8 },
  toggleItemOn: { backgroundColor: '#FFFFFF' },
  toggleText: { color: '#5B6470', fontWeight: '500' },
  toggleTextOn: { color: colors.text },
});
