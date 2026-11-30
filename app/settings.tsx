// AI status and diagnostics, kept off Home: on-device readiness, request counters, the AI activity
// log, and the Firebase product status.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { useAiActivity } from '../src/ai/activity';
import { onDeviceDiagnostics, type OnDeviceCheck } from '../src/ai/router';
import { HybridSummary } from '../src/components/HybridSummary';
import { Button, Card, colors, styles } from '../src/components/ui';
import { useFirebase } from '../src/firebase/FirebaseProvider';

export default function SettingsScreen() {
  const fb = useFirebase();
  const activity = useAiActivity();
  const [model, setModel] = useState<OnDeviceCheck | null>(null);

  useEffect(() => {
    if (fb.status !== 'ready') return;
    onDeviceDiagnostics().then(
      (cs) => setModel(cs.find((c) => c.label.startsWith('Gemini Nano')) ?? cs.find((c) => c.status === 'fail') ?? null),
      () => setModel(null),
    );
  }, [fb.status]);

  const ready = model?.status === 'ok';
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Card
        title="AI on this device"
        right={model && <Text style={{ color: ready ? colors.ok : colors.warn, fontWeight: '600', fontSize: 12 }}>{ready ? 'On-device ready' : 'Cloud fallback'}</Text>}
      >
        {model && <Text style={styles.muted}>{model.detail}</Text>}
        <Text style={styles.muted}>AI requests this session:</Text>
        <HybridSummary list={activity} />
        <View style={styles.row}>
          <Button label="On-device setup" variant="secondary" onPress={() => router.push('/ondevice')} />
          <Button label="AI activity" variant="secondary" onPress={() => router.push('/activity')} />
        </View>
      </Card>

      <Card title="Firebase">
        {fb.status === 'loading' && <ActivityIndicator />}
        {fb.status === 'error' && <Text style={styles.error}>{fb.error}</Text>}
        {fb.status === 'ready' && (
          <>
            <Text style={styles.mono}>
              {Object.entries(fb.info.products)
                .map(([k, v]) => `${k}: ${v}`)
                .join('  ·  ')}
            </Text>
            {fb.info.notes.map((n) => (
              <Text key={n} style={styles.muted}>
                {n}
              </Text>
            ))}
          </>
        )}
      </Card>
    </ScrollView>
  );
}
