// Home hero: a small, self-playing picture of the real slide player (same colours, spoken bullet
// highlighted, subtitle below). Content is the built-in sample page. Still when reduced motion is on.
import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';

const LINES = [
  { bullet: 'The Sun heats water', say: 'Heat from the Sun turns water into vapour.' },
  { bullet: 'Vapour cools into clouds', say: 'High up, the vapour cools into tiny droplets.' },
  { bullet: 'Rain brings it back', say: 'When the droplets get heavy, they fall as rain.' },
];
const STEP_MS = 2800;

export function SlidePreview() {
  const [on, setOn] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    let gone = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (!reduce && !gone) timer = setInterval(() => setOn((i) => (i + 1) % LINES.length), STEP_MS);
    });
    return () => {
      gone = true;
      if (timer) clearInterval(timer);
    };
  }, []);

  return (
    <View style={st.stage} accessible accessibilityRole="image" accessibilityLabel="Example of a narrated slide about the water cycle">
      <View style={st.track}>
        <View style={[st.progress, { width: `${((on + 1) / LINES.length) * 100}%` }]} />
      </View>
      <View style={st.body}>
        <Text style={st.title}>The Water Cycle</Text>
        {LINES.map((l, i) => (
          <View key={l.bullet} style={[st.bullet, i === on && st.bulletOn]}>
            <View style={[st.dot, i === on && st.dotOn]} />
            <Text style={[st.bulletText, i === on && st.bulletTextOn]}>{l.bullet}</Text>
          </View>
        ))}
      </View>
      <View style={st.sub}>
        <Text style={st.subText}>{LINES[on].say}</Text>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  stage: { backgroundColor: '#0F1724', borderRadius: 16, overflow: 'hidden' },
  track: { height: 4, backgroundColor: '#243457' },
  progress: { height: 4, backgroundColor: '#FFD166' },
  body: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16, gap: 4 },
  title: { color: '#FFFFFF', fontSize: 21, fontWeight: '700', marginBottom: 8 },
  bullet: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8 },
  bulletOn: { backgroundColor: '#22345C' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#5A6B90' },
  dotOn: { backgroundColor: '#FFD166' },
  bulletText: { color: '#9FB3D9', fontSize: 16, flexShrink: 1 },
  bulletTextOn: { color: '#FFFFFF' },
  // Two lines reserved, so the card keeps its height as the subtitle changes.
  sub: { backgroundColor: '#080E1A', minHeight: 68, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  subText: { color: '#FFFFFF', fontSize: 15, lineHeight: 21, textAlign: 'center' },
});
