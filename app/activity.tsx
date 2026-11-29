// Every AI call this session: requested mode -> where it actually ran, how long it took, and why
// the router chose that path. This is the visible proof of hybrid inference.
import { ScrollView, Text, View } from 'react-native';

import { clearActivity, useAiActivity, type AiActivity } from '../src/ai/activity';
import { HybridSummary } from '../src/components/HybridSummary';
import { SourceBadge } from '../src/components/SourceBadge';
import { Button, Card, colors, styles } from '../src/components/ui';

const MODE_LABEL: Record<AiActivity['mode'], string> = {
  PREFER_ON_DEVICE: 'Prefer on device',
  ONLY_ON_DEVICE: 'Only on device',
  PREFER_IN_CLOUD: 'Prefer cloud',
  ONLY_IN_CLOUD: 'Only cloud',
};

export default function ActivityScreen() {
  const list = useAiActivity();
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Card title="Hybrid AI activity (this session)">
        <HybridSummary list={list} />
        <Text style={styles.muted}>
          Each row is one Firebase AI Logic request: the mode the app asked for, where the SDK actually ran it (from its
          inference source), and the time it took. Prompts and answers are not logged.
        </Text>
        {list.length > 0 && <Button label="Clear" variant="secondary" onPress={clearActivity} />}
      </Card>

      <Card title={list.length ? `${list.length} request${list.length > 1 ? 's' : ''}` : 'No AI requests yet'}>
        {list.length === 0 && <Text style={styles.muted}>Capture a page, ask a question or explain a topic, then come back.</Text>}
        {list.map((a) => (
          <View key={a.id} style={{ borderTopWidth: 1, borderColor: colors.border, paddingTop: 8, gap: 3 }}>
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <Text style={[styles.body, { fontWeight: '600' }]}>{a.task}</Text>
              {a.ok && a.source ? <SourceBadge source={a.source} /> : <Text style={{ color: colors.danger, fontWeight: '600', fontSize: 12 }}>Not run</Text>}
            </View>
            <Text style={styles.muted}>
              {new Date(a.at).toLocaleTimeString()} · asked: {MODE_LABEL[a.mode]} · {a.ms} ms{a.offline ? ' · offline' : ''}
            </Text>
            {a.note && <Text style={[styles.muted, { color: colors.warn }]}>Routing: {a.note}</Text>}
            {a.error && (
              <Text style={[styles.muted, { color: colors.danger }]} numberOfLines={2}>
                {a.error}
              </Text>
            )}
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}
