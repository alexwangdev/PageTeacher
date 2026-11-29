import { Text, View } from 'react-native';

import { useOnline } from '../lib/online';
import { colors } from './ui';

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <View accessibilityRole="alert" style={{ backgroundColor: colors.warnBg, paddingVertical: 8, paddingHorizontal: 16 }}>
      <Text style={{ color: colors.warn, fontSize: 13, textAlign: 'center' }}>
        You&apos;re offline. Your bookshelf, saved lessons and on-device AI (key points, quizzes, questions) still work;
        cloud steps are paused.
      </Text>
    </View>
  );
}
