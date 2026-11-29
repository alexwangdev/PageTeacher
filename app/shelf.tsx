import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';

import { SourceBadge } from '../src/components/SourceBadge';
import { Busy, colors, styles } from '../src/components/ui';
import { watchShelf, type PageRecord } from '../src/data';

export default function ShelfScreen() {
  const [pages, setPages] = useState<PageRecord[] | null>(null);
  useEffect(() => watchShelf(setPages), []);

  if (!pages) return <View style={styles.screen}><Busy label="Loading bookshelf…" /></View>;

  return (
    <FlatList
      contentContainerStyle={styles.screen}
      data={pages}
      keyExtractor={(p) => p.id}
      ListEmptyComponent={<Text style={styles.muted}>No pages yet. Capture a page to start your bookshelf.</Text>}
      renderItem={({ item }) => (
        <Pressable
          onPress={() => router.push(`/page/${item.id}`)}
          style={({ pressed }) => [styles.card, { gap: 6, opacity: pressed ? 0.85 : 1 }]}
          accessibilityRole="link"
        >
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.muted} numberOfLines={2}>
              {item.keyPoints?.points[0] ?? item.text.slice(0, 140)}
            </Text>
            <View style={styles.row}>
              {item.sources.keyPoints && <SourceBadge source={item.sources.keyPoints} />}
              <Text style={[styles.muted, { color: colors.muted }]}>
                {item.textPath === 'private' ? 'Private path' : 'Cloud-read'} · {new Date(item.createdAt).toLocaleDateString()}
              </Text>
            </View>
        </Pressable>
      )}
    />
  );
}
