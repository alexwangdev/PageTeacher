// Teacher mode step 1 (§1): capture up to 10 pages of one chapter, read each page (same capture
// pipeline as students), then generate the lesson plan + full script in the cloud.
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';

import { Button, Busy, Card, colors, ErrorText, Notice, styles, Toggle } from '../../src/components/ui';
import { newLessonId, saveChapter, type PageRecord, type TextPath } from '../../src/data';
import { pickPageImages, type PickedImage } from '../../src/features/capture';
import { generateChapter, lectureStyle, MAX_CHAPTER_PAGES } from '../../src/features/chapter';
import { privateOcrSupported, privateOcrUnavailableReason } from '../../src/features/ocr';
import { processCapturedPage } from '../../src/features/processPage';
import { userMessage } from '../../src/lib/errors';

type Item = { key: number; img: PickedImage; page: PageRecord | null };

export default function NewChapterScreen() {
  const [items, setItems] = useState<Item[]>([]);
  const [path, setPath] = useState<TextPath>(privateOcrSupported ? 'private' : 'standard');
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const nextKey = useRef(0);
  const busy = step !== null;
  const room = MAX_CHAPTER_PAGES - items.length;

  async function add(source: 'camera' | 'library') {
    setError(null);
    try {
      const picked = await pickPageImages(source, room);
      setItems((prev) => [...prev, ...picked.map((img) => ({ key: nextKey.current++, img, page: null }))].slice(0, MAX_CHAPTER_PAGES));
    } catch (e) {
      setError(userMessage(e));
    }
  }

  function move(i: number, d: -1 | 1) {
    setItems((prev) => {
      const j = i + d;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  async function go() {
    setError(null);
    try {
      // Read each page once; pages already read (e.g. before a failed plan request) are reused.
      const pages: PageRecord[] = [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const page =
          it.page ?? (await processCapturedPage(it.img, path, (s) => setStep(`Page ${i + 1} of ${items.length}: ${s}`)));
        pages.push(page);
        setItems((prev) => prev.map((p) => (p.key === it.key ? { ...p, page } : p)));
      }
      setStep(`Writing the lesson plan and script from ${pages.length} page${pages.length > 1 ? 's' : ''} in the cloud…`);
      const r = await generateChapter(pages);
      const ch = await saveChapter({
        id: newLessonId(),
        kind: 'chapter',
        title: r.data.title.trim() || pages[0].title,
        pageIds: pages.map((p) => p.id),
        style: lectureStyle(),
        plan: r.data.plan,
        script: r.data.script,
        boardNotes: r.data.boardNotes,
        classQuestions: r.data.classQuestions,
        homework: r.data.homework,
        source: r.source,
        scriptSource: null,
        scriptEdited: false,
      });
      router.replace(`/teacher/edit/${ch.id}`);
    } catch (e) {
      setError(userMessage(e));
    } finally {
      setStep(null);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Card title={`1. Photograph the chapter's pages (${items.length}/${MAX_CHAPTER_PAGES})`}>
        <View style={styles.row}>
          <Button label="Take photo" onPress={() => add('camera')} disabled={busy || room <= 0} />
          <Button label="Choose images" variant="secondary" onPress={() => add('library')} disabled={busy || room <= 0} />
        </View>
        {items.length === 0 && <Text style={styles.muted}>Add the pages in teaching order. You can reorder them below.</Text>}
        {items.map((it, i) => (
          <View key={it.key} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', borderTopWidth: 1, borderColor: colors.border, paddingTop: 8 }}>
            <Image
              source={{ uri: it.img.uri }}
              accessibilityLabel={`Page ${i + 1} photo`}
              style={{ width: 56, height: 72, borderRadius: 4, backgroundColor: '#EEE' }}
              resizeMode="cover"
            />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.body}>Page {i + 1}</Text>
              <Text style={styles.muted} numberOfLines={1}>
                {it.page ? `Read: ${it.page.title}` : 'Not read yet'}
              </Text>
            </View>
            <SmallBtn label="↑" a11y={`Move page ${i + 1} up`} onPress={() => move(i, -1)} disabled={busy || i === 0} />
            <SmallBtn label="↓" a11y={`Move page ${i + 1} down`} onPress={() => move(i, 1)} disabled={busy || i === items.length - 1} />
            <SmallBtn
              label="✕"
              a11y={`Remove page ${i + 1}`}
              onPress={() => setItems((prev) => prev.filter((p) => p.key !== it.key))}
              disabled={busy}
            />
          </View>
        ))}
      </Card>

      <Card title="2. How should the text be read?">
        {privateOcrSupported ? (
          <>
            <Toggle
              label="Private: read text on this device (photos never leave the phone)"
              value={path === 'private'}
              onChange={(v) => setPath(v ? 'private' : 'standard')}
              disabled={busy}
            />
            {path === 'private' ? (
              <Notice tone="ok">Only the recognized text is used. Figures and formulas may be missed.</Notice>
            ) : (
              <Notice>These page photos will be uploaded to the cloud to read text, figures and formulas.</Notice>
            )}
          </>
        ) : (
          <>
            <Notice>These page photos will be uploaded to the cloud to read text, figures and formulas.</Notice>
            <Text style={styles.muted}>{privateOcrUnavailableReason}</Text>
          </>
        )}
        <Notice>
          The lesson plan and script are always written in the cloud: they need all pages at once and a long answer.
          Only the pages&apos; text is sent for this step.
        </Notice>
      </Card>

      <Card>
        <Button
          label={items.length ? `Read ${items.length} page${items.length > 1 ? 's' : ''} and write the lesson` : 'Add pages first'}
          onPress={go}
          disabled={items.length === 0 || busy}
        />
        {step && <Busy label={step} />}
        {error && <ErrorText>{error}</ErrorText>}
      </Card>
    </ScrollView>
  );
}

function SmallBtn({ label, a11y, onPress, disabled }: { label: string; a11y: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: colors.border, opacity: disabled ? 0.35 : 1 }}
    >
      <Text style={{ color: colors.text, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}
