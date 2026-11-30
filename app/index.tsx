import { router, Stack } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { SlidePreview } from '../src/components/SlidePreview';
import { SourceBadge } from '../src/components/SourceBadge';
import { Busy, Button, colors, ErrorText, styles as ui } from '../src/components/ui';
import { watchChapters, watchShelf, watchTopics, type ChapterRecord, type PageRecord, type TopicRecord } from '../src/data';
import { useFirebase } from '../src/firebase/FirebaseProvider';
import { createSamplePage, SAMPLE_TOPIC } from '../src/features/samples';
import { userMessage } from '../src/lib/errors';

type Role = 'student' | 'teacher';
// Remembered for this app session, so returning to Home keeps the chosen mode.
let lastRole: Role = 'student';
const rememberRole = (r: Role) => {
  lastRole = r;
};

const WIDE = 760;
const RECENT = 4;

export default function Home() {
  const fb = useFirebase();
  const ready = fb.status === 'ready';
  const wide = useWindowDimensions().width >= WIDE;
  const [role, setRoleState] = useState<Role>(lastRole);
  const setRole = (r: Role) => {
    rememberRole(r);
    setRoleState(r);
  };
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

  return (
    <ScrollView contentContainerStyle={[st.screen, wide && st.screenWide]}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={() => router.push('/settings')} accessibilityRole="button" hitSlop={8} style={st.settings}>
              <Text style={st.settingsText}>Settings</Text>
            </Pressable>
          ),
        }}
      />

      <View style={[st.hero, wide && st.heroWide]}>
        <View style={[st.heroText, wide && { flex: 1.1 }]}>
          <Text style={[st.headline, wide && st.headlineWide]} accessibilityRole="header">
            Turn any textbook page into a <Text style={st.marker}>lesson</Text> you can watch
          </Text>
          <Text style={st.lede}>
            Snap a page or type a topic. You get narrated slides, then a short quiz. Miss a question and only that slide replays.
          </Text>
          <View style={ui.row}>
            <Button label="Try a sample page" onPress={trySamplePage} disabled={!ready || sampleBusy} />
            <Button
              label="Try a sample topic"
              variant="secondary"
              onPress={() => router.push({ pathname: '/explain', params: { topic: SAMPLE_TOPIC, auto: '1' } })}
              disabled={!ready}
            />
          </View>
          {/* Diagnostics live in Settings; Home only speaks up when the app can't work. */}
          {fb.status === 'loading' && <Busy label="Connecting…" />}
          {fb.status === 'error' && <ErrorText>{fb.error}</ErrorText>}
          {sampleError && <ErrorText>{sampleError}</ErrorText>}
        </View>
        <View style={wide && { flex: 1 }}>
          <SlidePreview />
        </View>
      </View>

      <View style={st.toggle} accessibilityRole="radiogroup">
        {(['student', 'teacher'] as const).map((r) => (
          <Pressable
            key={r}
            onPress={() => setRole(r)}
            style={[st.toggleItem, role === r && st.toggleItemOn]}
            accessibilityRole="radio"
            aria-checked={role === r}
          >
            <Text style={[st.toggleText, role === r && st.toggleTextOn]}>{r === 'student' ? 'Student' : 'Teacher'}</Text>
          </Pressable>
        ))}
      </View>

      <View style={[st.tiles, wide && st.tilesWide]}>
        {role === 'student' ? (
          <Tile
            art={<PageArt />}
            title="Learn a page"
            text="Photograph a printed page for key points, a quiz and a lesson."
            onPress={() => router.push('/capture')}
            disabled={!ready}
            wide={wide}
          />
        ) : (
          <Tile
            art={<PageArt stacked />}
            title="New chapter lesson"
            text="Photograph up to 10 pages for a lesson plan and a script to edit and rehearse."
            onPress={() => router.push('/teacher/new')}
            disabled={!ready}
            wide={wide}
          />
        )}
        <Tile
          art={<TopicArt />}
          title="Explain a topic"
          text="Type a question and get illustrated slides built from Wikipedia."
          onPress={() => router.push('/explain')}
          disabled={!ready}
          wide={wide}
        />
      </View>

      <View style={ui.row}>
        <Button label="Bookshelf" variant="secondary" onPress={() => router.push('/shelf')} disabled={!ready} />
        {role === 'student' && (
          <Button label="Mistakes & flashcards" variant="secondary" onPress={() => router.push('/review')} disabled={!ready} />
        )}
      </View>

      {ready && (role === 'student' ? <RecentLearning /> : <ChapterLessons />)}
    </ScrollView>
  );
}

function Tile({ art, title, text, onPress, disabled, wide }: { art: ReactNode; title: string; text: string; onPress: () => void; disabled: boolean; wide: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${text}`}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [st.tile, wide && { flex: 1 }, pressed && st.tilePressed, disabled && { opacity: 0.5 }]}
    >
      {art}
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={st.tileTitle}>{title}</Text>
        <Text style={st.tileText}>{text}</Text>
      </View>
    </Pressable>
  );
}

/** A printed page with one highlighted line. */
function PageArt({ stacked }: { stacked?: boolean }) {
  return (
    <View style={st.art}>
      {stacked && <View style={[st.sheet, st.sheetBehind]} />}
      <View style={st.sheet}>
        <View style={[st.line, { width: '60%', backgroundColor: colors.text }]} />
        <View style={st.line} />
        <View style={[st.line, st.lineMarked]} />
        <View style={st.line} />
        <View style={[st.line, { width: '70%' }]} />
      </View>
    </View>
  );
}

/** A typed question becoming a slide. */
function TopicArt() {
  return (
    <View style={st.art}>
      <View style={st.miniSlide}>
        <View style={[st.line, { width: '55%', backgroundColor: '#FFFFFF' }]} />
        <View style={[st.line, { width: '85%', backgroundColor: '#FFD166' }]} />
        <View style={[st.line, { width: '70%', backgroundColor: '#5A6B90' }]} />
        <View style={[st.line, { width: '78%', backgroundColor: '#5A6B90' }]} />
      </View>
    </View>
  );
}

function Row({ title, meta, onPress, badge }: { title: string; meta: string; onPress: () => void; badge?: ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [st.listRow, pressed && st.tilePressed]}>
      <View style={{ flex: 1 }}>
        <Text style={st.listTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={ui.muted} numberOfLines={1}>
          {meta}
        </Text>
      </View>
      {badge}
    </Pressable>
  );
}

/** Latest pages and topics together, newest first. Nothing is shown until there is something to resume. */
function RecentLearning() {
  const [pages, setPages] = useState<PageRecord[]>([]);
  const [topics, setTopics] = useState<TopicRecord[]>([]);
  useEffect(() => watchShelf(setPages), []);
  useEffect(() => watchTopics(setTopics), []);

  const items = [
    ...pages.map((p) => ({ id: p.id, at: p.createdAt, title: p.title, meta: 'Page', open: () => router.push(`/page/${p.id}`) })),
    ...topics.map((t) => ({ id: t.id, at: t.createdAt, title: t.title, meta: `Topic, ${t.slides.length} slides`, open: () => router.push(`/explain/${t.id}`) })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, RECENT);

  if (!items.length) return null;
  return (
    <View>
      <Text style={st.listHead}>Recent</Text>
      {items.map((i) => (
        <Row key={i.id} title={i.title} meta={i.meta} onPress={i.open} />
      ))}
    </View>
  );
}

function ChapterLessons() {
  const [chapters, setChapters] = useState<ChapterRecord[]>([]);
  useEffect(() => watchChapters(setChapters), []);
  if (!chapters.length) return null;
  return (
    <View>
      <Text style={st.listHead}>Your chapter lessons</Text>
      {chapters.map((c) => (
        <Row
          key={c.id}
          title={c.title}
          meta={`${c.pageIds.length} page${c.pageIds.length === 1 ? '' : 's'}, ${c.script.length} segments${c.scriptEdited ? ', edited' : ''}`}
          onPress={() => router.push(`/teacher/edit/${c.id}`)}
          badge={<SourceBadge source={c.source} />}
        />
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  screen: { padding: 20, gap: 24, width: '100%', maxWidth: 1000, alignSelf: 'center' },
  screenWide: { paddingVertical: 44, paddingHorizontal: 32, gap: 28 },
  settings: { paddingHorizontal: 14, paddingVertical: 8 },
  settingsText: { color: '#244FA8', fontWeight: '600', fontSize: 15 },

  hero: { gap: 28 },
  heroWide: { flexDirection: 'row', alignItems: 'center', gap: 48, marginBottom: 16 },
  heroText: { gap: 16 },
  headline: { fontSize: 32, lineHeight: 43, fontWeight: '800', letterSpacing: -0.6, color: colors.text },
  headlineWide: { fontSize: 42, lineHeight: 56, letterSpacing: -1 },
  marker: { backgroundColor: colors.highlight },
  lede: { fontSize: 17, lineHeight: 26, color: colors.body, maxWidth: 520 },

  toggle: { flexDirection: 'row', backgroundColor: '#E6E9EE', borderRadius: 10, padding: 4, alignSelf: 'flex-start' },
  toggleItem: { paddingHorizontal: 20, paddingVertical: 9, borderRadius: 7 },
  toggleItemOn: { backgroundColor: '#FFFFFF' },
  toggleText: { color: '#505A66', fontWeight: '600', fontSize: 15 },
  toggleTextOn: { color: colors.text },

  tiles: { gap: 14 },
  tilesWide: { flexDirection: 'row', gap: 18 },
  tile: { flexDirection: 'row', alignItems: 'center', gap: 18, padding: 18, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  tilePressed: { backgroundColor: '#EEF1F5' },
  tileTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  tileText: { fontSize: 15, lineHeight: 21, color: '#505A66' },

  art: { width: 76, height: 84, alignItems: 'center', justifyContent: 'center' },
  sheet: { width: 60, height: 78, borderRadius: 4, backgroundColor: '#FDFCF8', borderWidth: 1, borderColor: '#D9D5C7', padding: 9, gap: 7 },
  sheetBehind: { position: 'absolute', left: 14, top: 0, transform: [{ rotate: '7deg' }] },
  line: { height: 4, borderRadius: 2, backgroundColor: '#CFCBBD' },
  lineMarked: { height: 9, marginHorizontal: -3, backgroundColor: '#FFD54F' },
  miniSlide: { width: 76, height: 58, borderRadius: 7, backgroundColor: '#0F1724', padding: 10, gap: 7 },

  listHead: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 6 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderColor: colors.border },
  listTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
});
