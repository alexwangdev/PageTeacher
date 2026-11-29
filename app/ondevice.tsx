// On-device setup: what this browser/device has, a one-tap model download, and a test prompt that
// must run on device (ONLY_ON_DEVICE: never sent to the cloud).
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { summaryPrompt, summarySchema, isSummary } from '../src/ai/prompts';
import { initOnDevice, onDeviceDiagnostics, type InferenceSource, type OnDeviceCheck } from '../src/ai/router';
import { generateJson } from '../src/ai/structured';
import { SourceBadge } from '../src/components/SourceBadge';
import { Button, Busy, Card, colors, ErrorText, styles } from '../src/components/ui';
import { userMessage } from '../src/lib/errors';

const SAMPLE =
  'Plants make their own food through photosynthesis. Chlorophyll in the leaves absorbs sunlight, and the plant turns carbon dioxide and water into glucose, releasing oxygen.';

const ICON = { ok: '✓', warn: '…', fail: '✕' } as const;
const TONE = { ok: colors.ok, warn: colors.warn, fail: colors.danger } as const;

export default function OnDeviceScreen() {
  const [checks, setChecks] = useState<OnDeviceCheck[] | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [test, setTest] = useState<{ text: string; source: InferenceSource; ms: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    onDeviceDiagnostics().then(setChecks, (e) => setError(userMessage(e)));
  }, []);
  useEffect(refresh, [refresh]);

  async function download() {
    setError(null);
    setBusy(true);
    try {
      // Runs inside the tap: Chrome needs a user gesture to download Gemini Nano.
      const r = await initOnDevice((p) => setProgress(`Downloading on-device model… ${Math.round(p * 100)}%`));
      setProgress(r.detail);
    } catch (e) {
      setError(userMessage(e));
    } finally {
      setBusy(false);
      refresh();
    }
  }

  async function runTest() {
    setError(null);
    setTest(null);
    setBusy(true);
    const t0 = Date.now();
    try {
      const r = await generateJson(
        { mode: 'ONLY_ON_DEVICE', task: 'On-device test', lang: 'en', prompt: summaryPrompt(SAMPLE), schema: summarySchema },
        isSummary,
      );
      setTest({ text: r.data.summary, source: r.source, ms: Date.now() - t0 });
    } catch (e) {
      setError(userMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Card title="On-device AI on this device">
        {!checks && <Busy label="Checking…" />}
        {checks?.map((c) => (
          <View key={c.label} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Text style={{ color: TONE[c.status], fontWeight: '700', width: 16 }}>{ICON[c.status]}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.body}>{c.label}</Text>
              <Text style={styles.muted}>{c.detail}</Text>
            </View>
          </View>
        ))}
        <View style={styles.row}>
          <Button label="Download on-device model" onPress={download} disabled={busy} />
          <Button label="Run a test on device" variant="secondary" onPress={runTest} disabled={busy} />
          <Button label="Re-check" variant="secondary" onPress={refresh} disabled={busy} />
        </View>
        {progress && <Text style={styles.muted}>{progress}</Text>}
        {busy && !progress && <Busy label="Working…" />}
        {error && <ErrorText>{error}</ErrorText>}
        {test && (
          <View style={{ gap: 4 }}>
            <View style={styles.row}>
              <SourceBadge source={test.source} />
              <Text style={styles.muted}>{test.ms} ms · never sent to the cloud</Text>
            </View>
            <Text style={styles.body}>{test.text}</Text>
          </View>
        )}
      </Card>

      <Card title="How PageTeacher splits the work">
        <Text style={styles.body}>
          • On device (when available): key points, quizzes, questions about a page or slide, the topic search plan.
          {'\n'}• Always on device: Private questions. If the model is missing they fail clearly; nothing is sent.
          {'\n'}• Cloud: reading page photos, writing slide lectures, chapter lesson plans and topic explainers.
          {'\n'}• Chinese content runs in the cloud: the on-device model supports English, Japanese, Spanish, German and French.
        </Text>
      </Card>

      <Card title="Requirements (Chrome)">
        <Text style={styles.body}>
          Desktop Chrome 139+ on Windows 10/11, macOS 13+, Linux or ChromeOS (Chromebook Plus); at least 22 GB free disk;
          a GPU with more than 4 GB VRAM, or 16 GB RAM and 4+ CPU cores. When testing on localhost, enable
          chrome://flags/#prompt-api-for-gemini-nano-multimodal-input and restart Chrome. The model status is shown at
          chrome://on-device-internals.
        </Text>
        <Text style={styles.muted}>While the model downloads, requests that prefer on-device fall back to the cloud and are badged Cloud.</Text>
      </Card>
    </ScrollView>
  );
}
