import { StyleSheet, Text, View } from 'react-native';

import type { InferenceSource } from '../ai/router';

// §4: takes only AiResult.source. ON_DEVICE -> "On device", IN_CLOUD -> "Cloud".
export function SourceBadge({ source }: { source: InferenceSource }) {
  const onDevice = source === 'ON_DEVICE';
  return (
    <View
      style={[styles.badge, onDevice ? styles.device : styles.cloud]}
      accessibilityLabel={onDevice ? 'Generated on device' : 'Generated in the cloud'}
    >
      <Text style={[styles.text, onDevice ? styles.deviceText : styles.cloudText]}>
        {onDevice ? 'On device' : 'Cloud'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  device: { backgroundColor: '#E7F6EC', borderColor: '#2E8B57' },
  cloud: { backgroundColor: '#E8F0FE', borderColor: '#3B6FD8' },
  text: { fontSize: 12, fontWeight: '600' },
  deviceText: { color: '#1F6B41' },
  cloudText: { color: '#244FA8' },
});
