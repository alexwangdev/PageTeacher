// Teacher mode step 2 (§1): lesson plan, plain-text script editing, rehearsal (narrated with the
// system voice) of exactly the edited text, AI rewrite (simpler / exam), and Markdown / clipboard export.
import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';

import { MAX_REWRITE_SEGMENTS, type RewriteKind, type ScriptSegment, type Slide } from '../../../src/ai/prompts';
import { NarrationControls, SlideStage } from '../../../src/components/SlidePlayer';
import { SourceBadge } from '../../../src/components/SourceBadge';
import { Button, Busy, Card, colors, ErrorText, Notice, styles } from '../../../src/components/ui';
import { updateChapter, watchChapter, watchShelf, type ChapterRecord, type PageRecord } from '../../../src/data';
import { chapterToMarkdown, rewriteScript, slugify } from '../../../src/features/chapter';
import { SAVE_LABEL, saveMarkdown } from '../../../src/features/export';
import { copyText } from '../../../src/features/export/clipboard';
import { DEFAULT_VOICE_LABEL } from '../../../src/features/voice/speech';
import { useNarration } from '../../../src/features/voice/useNarration';
import { detectLang } from '../../../src/lib/lang';
import { splitSentences } from '../../../src/lib/text';
import { userMessage } from '../../../src/lib/errors';

const SAVE_DELAY_MS = 700;

export default function TeacherEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [ch, setCh] = useState<ChapterRecord | null | undefined>(undefined);
  const [pages, setPages] = useState<PageRecord[]>([]);
  const [draft, setDraft] = useState<ScriptSegment[] | null>(null);
  const [saved, setSaved] = useState(true);
  const [rewriting, setRewriting] = useState<RewriteKind | null>(null);
  const [undo, setUndo] = useState<{ script: ScriptSegment[]; ch: Pick<ChapterRecord, 'scriptSource' | 'scriptEdited'> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const draftRef = useRef<ScriptSegment[] | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => watchChapter(id, setCh), [id]);
  useEffect(() => watchShelf(setPages), []);
  // Take the stored script as the draft once; afterwards the draft is the source of truth here.
  useEffect(() => {
    if (ch && draftRef.current === null) setDraft(ch.script);
  }, [ch]);

  const flush = useCallback(
    (next: ScriptSegment[]) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      updateChapter(id, { script: next, scriptEdited: true });
      setSaved(true);
    },
    [id],
  );

  // Save pending edits when leaving the screen.
  useEffect(
    () => () => {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        if (draftRef.current) updateChapter(id, { script: draftRef.current, scriptEdited: true });
      }
    },
    [id],
  );

  function edit(i: number, field: keyof ScriptSegment, value: string) {
    const prev = draftRef.current;
    if (!prev) return;
    const next = prev.map((s, j) => (j === i ? { ...s, [field]: value } : s));
    draftRef.current = next;
    setDraft(next);
    setSaved(false);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveTimer.current = null;
      flush(next);
    }, SAVE_DELAY_MS);
  }

  function structural(next: ScriptSegment[]) {
    draftRef.current = next;
    setDraft(next);
    flush(next);
  }

  async function rewrite(kind: RewriteKind) {
    if (!draft || !ch) return;
    setError(null);
    setRewriting(kind);
    await narration.stop();
    try {
      const r = await rewriteScript(draft, kind);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      setUndo({ script: draft, ch: { scriptSource: ch.scriptSource, scriptEdited: ch.scriptEdited } });
      setDraft(r.data);
      updateChapter(id, { script: r.data, scriptSource: r.source, scriptEdited: false });
      setSaved(true);
    } catch (e) {
      setError(userMessage(e));
    } finally {
      setRewriting(null);
    }
  }

  function undoRewrite() {
    if (!undo) return;
    setDraft(undo.script);
    updateChapter(id, { script: undo.script, ...undo.ch });
    setUndo(null);
    setSaved(true);
  }


  // ---- Rehearsal: each script segment becomes a text-only slide, one narration line per sentence.
  // The player reads lines at the moment they start, so edits made while rehearsing are spoken.
  const slides: Slide[] = useMemo(
    () => (draft ?? []).map((seg) => ({ title: seg.title, bullets: [], lines: splitSentences(seg.say).map((say) => ({ say, focus: -1 })) })),
    [draft],
  );
  const lang = useMemo(() => detectLang((draft ?? []).map((seg) => seg.say).join(' ')), [draft]);
  const narration = useNarration(slides, lang);
  const rehearsal = narration.status;
  const current = narration.pos.slide;
  const rehearseFrom = (i: number) => narration.play(i);

  // ---- Export ----
  const markdown = useMemo(() => {
    if (!ch || !draft) return '';
    const titles = ch.pageIds.map((pid) => pages.find((p) => p.id === pid)?.title).filter((t): t is string => !!t);
    return chapterToMarkdown({ ...ch, scriptEdited: ch.scriptEdited || !saved }, draft, titles);
  }, [ch, draft, pages, saved]);

  async function exportAs(how: 'copy' | 'save') {
    setExportMsg(null);
    try {
      if (how === 'copy') {
        await copyText(markdown);
        setExportMsg('Plan and script copied as Markdown.');
      } else {
        await saveMarkdown(`${slugify(ch?.title ?? 'lesson')}.md`, markdown);
        setExportMsg(null);
      }
    } catch (e) {
      setExportMsg(userMessage(e));
    }
  }

  if (ch === undefined) return <View style={styles.screen}><Busy label="Opening lesson…" /></View>;
  if (ch === null) return <View style={styles.screen}><ErrorText>This lesson was not found.</ErrorText></View>;

  const script = draft ?? ch.script;
  const edited = ch.scriptEdited || !saved;
  const canRewrite = !rewriting && script.length >= 1 && script.length <= MAX_REWRITE_SEGMENTS && script.every((s) => s.say.trim());

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Stack.Screen options={{ title: ch.title }} />

      <Card title="Lesson plan" right={<SourceBadge source={ch.source} />}>
        <Text style={styles.muted}>
          From {ch.pageIds.length} page{ch.pageIds.length === 1 ? '' : 's'} · style: {ch.style}
        </Text>
        <Section title="Objectives" items={ch.plan.objectives} />
        <Section title="Key points" items={ch.plan.keyPoints} />
        <Section title="Difficulties" items={ch.plan.difficulties} />
        <Section title="Board notes" items={ch.boardNotes} />
        <Section title="Class questions" items={ch.classQuestions} numbered />
        <Section title="Homework" items={ch.homework} />
      </Card>

      <Card title="Rehearse">
        <SlideStage title={ch.title} slides={slides} slide={Math.min(current, Math.max(0, slides.length - 1))} line={narration.pos.line} />
        <NarrationControls narration={narration} slides={slides} />
        <Text style={styles.muted}>
          {DEFAULT_VOICE_LABEL}. The script below is read exactly as it is now, including unsaved edits.
        </Text>
      </Card>

      <Card
        title="Script"
        right={
          edited ? (
            <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderColor: colors.border }}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.muted }}>Edited by you</Text>
            </View>
          ) : (
            <SourceBadge source={ch.scriptSource ?? ch.source} />
          )
        }
      >
        <View style={styles.row}>
          <Text style={styles.muted}>{saved ? 'All changes saved.' : 'Saving…'}</Text>
        </View>
        <View style={styles.row}>
          <Button label="Rewrite simpler" variant="secondary" onPress={() => rewrite('simpler')} disabled={!canRewrite} />
          <Button label="Rewrite for exam review" variant="secondary" onPress={() => rewrite('exam')} disabled={!canRewrite} />
          {undo && !rewriting && <Button label="Undo rewrite" variant="secondary" onPress={undoRewrite} />}
        </View>
        {!rewriting && !canRewrite && (
          <Text style={styles.muted}>AI rewrite needs 1-{MAX_REWRITE_SEGMENTS} segments, none of them empty.</Text>
        )}
        {rewriting && <Busy label={`Rewriting the script (${rewriting === 'simpler' ? 'simpler' : 'exam review'}) in the cloud…`} />}
        {error && <ErrorText>{error}</ErrorText>}

        {script.map((s, i) => {
          const on = rehearsal !== 'idle' && i === current;
          return (
            <View
              key={i}
              style={{ gap: 6, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: on ? '#3B6FD8' : colors.border, backgroundColor: on ? '#EEF3FF' : 'transparent' }}
            >
              <View style={[styles.row, { justifyContent: 'space-between' }]}>
                <Text style={styles.muted}>Segment {i + 1}</Text>
                <View style={styles.row}>
                  <Button label="Rehearse from here" variant="secondary" onPress={() => rehearseFrom(i)} />
                  <Button
                    label="Remove"
                    variant="secondary"
                    onPress={() => structural(script.filter((_, j) => j !== i))}
                    disabled={script.length <= 1 || rehearsal !== 'idle'}
                  />
                </View>
              </View>
              <TextInput
                value={s.title}
                onChangeText={(v) => edit(i, 'title', v)}
                accessibilityLabel={`Segment ${i + 1} title`}
                style={[inputStyle, { fontWeight: '600' }]}
              />
              <TextInput
                value={s.say}
                onChangeText={(v) => edit(i, 'say', v)}
                multiline
                accessibilityLabel={`Segment ${i + 1} script`}
                style={[inputStyle, { minHeight: 120, textAlignVertical: 'top', lineHeight: 22 }]}
              />
            </View>
          );
        })}
        <Button
          label="Add segment"
          variant="secondary"
          onPress={() => structural([...script, { title: 'New segment', say: '' }])}
          disabled={rehearsal !== 'idle'}
        />
      </Card>

      <Card title="Export">
        <Text style={styles.muted}>Plan + current script as Markdown.</Text>
        <View style={styles.row}>
          <Button label="Copy Markdown" onPress={() => exportAs('copy')} disabled={!markdown} />
          <Button label={SAVE_LABEL} variant="secondary" onPress={() => exportAs('save')} disabled={!markdown} />
        </View>
        {exportMsg && <Notice tone="ok">{exportMsg}</Notice>}
      </Card>
    </ScrollView>
  );
}

const inputStyle = {
  borderWidth: 1,
  borderColor: colors.border,
  borderRadius: 8,
  padding: 10,
  fontSize: 15,
  color: colors.text,
  backgroundColor: '#FFFFFF',
} as const;

function Section({ title, items, numbered }: { title: string; items: string[]; numbered?: boolean }) {
  if (!items.length) return null;
  return (
    <View style={{ gap: 4 }}>
      <Text style={[styles.body, { fontWeight: '600' }]}>{title}</Text>
      {items.map((t, i) => (
        <Text key={i} style={styles.body}>
          {numbered ? `${i + 1}. ` : '• '}
          {t}
        </Text>
      ))}
    </View>
  );
}
