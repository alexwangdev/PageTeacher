import { Text, View } from 'react-native';

import { summarize, type AiActivity } from '../ai/activity';
import { colors, styles } from './ui';

export function HybridSummary({ list }: { list: AiActivity[] }) {
  const s = summarize(list);
  return (
    <View style={styles.row}>
      <Stat n={s.onDevice} label="on device" color="#1F6B41" bg="#E7F6EC" />
      <Stat n={s.cloud} label="in cloud" color="#244FA8" bg="#E8F0FE" />
      <Stat n={s.failed} label="failed / blocked" color={colors.warn} bg={colors.warnBg} />
    </View>
  );
}

function Stat({ n, label, color, bg }: { n: number; label: string; color: string; bg: string }) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12, minWidth: 96 }}>
      <Text style={{ color, fontSize: 22, fontWeight: '700' }}>{n}</Text>
      <Text style={{ color, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

