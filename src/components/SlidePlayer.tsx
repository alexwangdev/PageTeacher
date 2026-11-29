// Narrated slide player: a dark "stage" (title, bullets with the spoken one highlighted, callout,
// code block, subtitle of the current line, progress), playback controls with speed, and an
// outline grouped by chapter. Shared by page lectures, teacher rehearsal and topic explainers.
import type { ReactNode } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { Slide } from '../ai/prompts';
import { RATES, type Narration } from '../features/voice/useNarration';
import { wikimediaImageSource } from '../lib/wikimedia';
import { Button, colors } from './ui';

const C = {
  bg: '#0F1724',
  bar: '#16213A',
  border: '#243457',
  text: '#E8EDF5',
  dim: '#9FB3D9',
  gold: '#FFD166',
  onBg: '#22345C',
  box: '#18233D',
  boxBorder: '#2F4473',
  code: '#0A1020',
};

const mono = { fontFamily: 'monospace' } as const;

export function SlideStage({ title, slides, slide, line }: { title: string; slides: Slide[]; slide: number; line: number }) {
  const s = slides[slide];
  if (!s) return null;
  const focus = line >= 0 ? s.lines[line]?.focus ?? -1 : -1;
  const sub = line >= 0 ? s.lines[line]?.say ?? '' : '';
  const progress = slides.length ? (slide + (line >= 0 ? (line + 1) / Math.max(1, s.lines.length) : 0)) / slides.length : 0;
  const textOnly = s.bullets.length === 0;

  return (
    <View style={st.stage} accessibilityLabel={`Slide ${slide + 1} of ${slides.length}: ${s.title}`}>
      <View style={st.top}>
        <Text style={st.topText} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[st.topText, { color: C.gold }]} numberOfLines={1}>
          {s.chapter ? `${s.chapter} · ` : ''}
          {slide + 1}/{slides.length}
        </Text>
      </View>
      <View style={st.progressTrack}>
        <View style={[st.progress, { width: `${Math.min(100, progress * 100)}%` }]} />
      </View>

      <View style={st.body}>
        <Text style={st.h1}>{s.title}</Text>

        {!textOnly &&
          s.bullets.map((b, i) => (
            <Text key={i} style={[st.bullet, focus === i && st.bulletOn, focus >= 0 && focus !== i && st.dim]}>
              {focus === i ? '▸ ' : '• '}
              {b}
            </Text>
          ))}

        {/* Script-only slides (teacher rehearsal): the lines are the content. */}
        {textOnly &&
          s.lines.map((l, i) => (
            <Text key={i} style={[st.para, i === line && st.paraOn, line >= 0 && i !== line && st.dim]}>
              {l.say}
            </Text>
          ))}

        {!!s.note?.trim() && (
          <View style={st.note}>
            <Text style={st.noteText}>{s.note}</Text>
          </View>
        )}
        {s.image && (
          <View style={{ gap: 4 }}>
            <Image
              source={wikimediaImageSource(s.image.url)}
              accessibilityLabel={s.imageQuery || s.title}
              resizeMode="contain"
              style={{ width: '100%', maxHeight: 260, aspectRatio: s.image.width / Math.max(1, s.image.height), borderRadius: 8, backgroundColor: '#0A1020' }}
            />
            <Pressable onPress={() => Linking.openURL(s.image!.pageUrl)} accessibilityRole="link">
              <Text style={st.credit} numberOfLines={1}>
                Image: {s.image.author} · {s.image.license} · Wikimedia Commons
              </Text>
            </Pressable>
          </View>
        )}
        {!!s.code?.trim() && (
          <ScrollView horizontal style={st.code} contentContainerStyle={{ padding: 14 }}>
            <Text style={[st.codeText, mono]}>{s.code}</Text>
          </ScrollView>
        )}
      </View>

      {!textOnly && (
        <View style={st.sub} accessibilityLiveRegion="polite">
          <Text style={st.subText}>{sub || ' '}</Text>
        </View>
      )}
    </View>
  );
}

export function NarrationControls({ narration, slides, extra }: { narration: Narration; slides: Slide[]; extra?: ReactNode }) {
  const { status, pos, rate, setRate, play, pause, resume, show } = narration;
  const last = slides.length - 1;
  return (
    <View style={{ gap: 8 }}>
      <View style={st.row}>
        {status === 'idle' && <Button label={pos.slide === 0 ? 'Play' : 'Play from here'} onPress={() => play(pos.slide)} disabled={!slides.length} />}
        {status === 'playing' && <Button label="Pause" onPress={pause} />}
        {status === 'paused' && <Button label="Resume" onPress={resume} />}
        <Button label="◀ Prev" variant="secondary" onPress={() => (status === 'playing' ? play(Math.max(0, pos.slide - 1)) : show(Math.max(0, pos.slide - 1)))} disabled={pos.slide <= 0} />
        <Button label="Next ▶" variant="secondary" onPress={() => (status === 'playing' ? play(Math.min(last, pos.slide + 1)) : show(Math.min(last, pos.slide + 1)))} disabled={pos.slide >= last} />
        <Button label="Replay slide" variant="secondary" onPress={() => play(pos.slide)} disabled={!slides.length} />
        {extra}
      </View>
      <View style={st.row}>
        <Text style={{ color: colors.muted, fontSize: 13 }}>Speed</Text>
        {RATES.map((r) => (
          <Pressable
            key={r}
            onPress={() => setRate(r)}
            accessibilityRole="button"
            accessibilityState={{ selected: rate === r }}
            accessibilityLabel={`Speed ${r}x`}
            style={[st.chip, rate === r && st.chipOn]}
          >
            <Text style={[st.chipText, rate === r && { color: '#FFFFFF' }]}>{r}x</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function SlideOutline({ slides, current, playing, onPick }: { slides: Slide[]; current: number; playing: boolean; onPick: (i: number) => void }) {
  return (
    <View style={{ gap: 2 }}>
      {slides.map((s, i) => {
        const newChapter = !!s.chapter && s.chapter !== slides[i - 1]?.chapter;
        const on = i === current;
        return (
          <View key={i}>
            {newChapter && <Text style={st.chapter}>{s.chapter}</Text>}
            <Pressable
              onPress={() => onPick(i)}
              accessibilityRole="button"
              accessibilityLabel={`Play slide ${i + 1}: ${s.title}`}
              style={[st.outlineRow, on && st.outlineRowOn]}
            >
              <Text style={[st.outlineText, on && { color: colors.text, fontWeight: '600' }]}>
                {on && playing ? '▶ ' : ''}
                {i + 1}. {s.title}
              </Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  stage: { backgroundColor: C.bg, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: C.border, minHeight: 320 },
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: C.bar },
  topText: { color: C.dim, fontSize: 13, flexShrink: 1 },
  progressTrack: { height: 3, backgroundColor: C.border },
  progress: { height: 3, backgroundColor: C.gold },
  body: { padding: 18, gap: 10, flexGrow: 1 },
  h1: { color: '#FFFFFF', fontSize: 22, fontWeight: '700', marginBottom: 4 },
  bullet: { color: C.text, fontSize: 17, lineHeight: 25, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 8 },
  bulletOn: { backgroundColor: C.onBg, color: '#FFFFFF' },
  dim: { opacity: 0.5 },
  para: { color: C.text, fontSize: 16, lineHeight: 24, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6 },
  paraOn: { backgroundColor: C.onBg, color: '#FFFFFF', opacity: 1 },
  note: { backgroundColor: C.box, borderWidth: 1, borderColor: '#E0A03E', borderRadius: 10, padding: 12 },
  noteText: { color: '#FFE3A3', fontSize: 15, lineHeight: 22 },
  code: { backgroundColor: C.code, borderWidth: 1, borderColor: '#2A3A60', borderRadius: 10 },
  credit: { color: C.dim, fontSize: 11 },
  codeText: { color: '#DFE8FF', fontSize: 14, lineHeight: 20 },
  sub: { minHeight: 64, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: 'rgba(5,10,20,0.92)', borderTopWidth: 1, borderTopColor: C.border, justifyContent: 'center' },
  subText: { color: '#FFFFFF', fontSize: 16, lineHeight: 23, textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.text },
  chapter: { fontSize: 12, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', marginTop: 8, marginBottom: 2 },
  outlineRow: { paddingVertical: 6, paddingHorizontal: 8, borderRadius: 6 },
  outlineRowOn: { backgroundColor: '#EEF3FF' },
  outlineText: { fontSize: 13, color: colors.muted },
});
