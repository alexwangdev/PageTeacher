import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { colors, styles } from './ui';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function withKeywords(text: string, keywords: string[], keyPrefix: string): ReactNode[] {
  const terms = keywords.filter((k) => k.trim().length > 1).sort((a, b) => b.length - a.length);
  if (!terms.length) return [text];
  const re = new RegExp(`(${terms.map(escape).join('|')})`, 'gi');
  const lowerTerms = new Set(terms.map((t) => t.toLowerCase()));
  return text.split(re).map((part, i) =>
    lowerTerms.has(part.toLowerCase()) ? (
      <Text key={`${keyPrefix}${i}`} style={{ backgroundColor: colors.highlight, fontWeight: '600' }}>
        {part}
      </Text>
    ) : (
      part
    ),
  );
}

/**
 * Source text with keywords highlighted; optionally an active span (the sentence the teacher
 * is explaining right now) shaded as well.
 */
export function HighlightedText({ text, keywords, active }: { text: string; keywords: string[]; active?: [number, number] | null }) {
  if (!active) return <Text style={styles.body}>{withKeywords(text, keywords, 'k')}</Text>;
  const [s, e] = active;
  return (
    <Text style={styles.body}>
      {withKeywords(text.slice(0, s), keywords, 'a')}
      <Text style={{ backgroundColor: '#DCEBFF', borderRadius: 3 }} accessibilityLabel="Currently explained">
        {withKeywords(text.slice(s, e), keywords, 'b')}
      </Text>
      {withKeywords(text.slice(e), keywords, 'c')}
    </Text>
  );
}
