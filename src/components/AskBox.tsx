// Ask a question about some text (a page or the current slide). PREFER_ON_DEVICE, or
// ONLY_ON_DEVICE when Private is checked: then nothing is ever sent to the cloud.
import { useState } from 'react';
import { Text, TextInput } from 'react-native';

import type { InferenceSource } from '../ai/router';
import { askAboutPage } from '../features/pageAi';
import { userMessage } from '../lib/errors';
import { SourceBadge } from './SourceBadge';
import { Button, Busy, Card, colors, ErrorText, styles, Toggle } from './ui';

export function AskBox({ context, title = 'Ask about this page', placeholder = 'Type a question about this page' }: { context: string; title?: string; placeholder?: string }) {
  const [q, setQ] = useState('');
  const [isPrivate, setPrivate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<{ text: string; source: InferenceSource } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function ask() {
    if (!q.trim()) return;
    setBusy(true);
    setError(null);
    setAnswer(null);
    try {
      const r = await askAboutPage(context, q.trim(), isPrivate);
      setAnswer({ text: r.data, source: r.source });
    } catch (e) {
      setError(userMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title={title} right={answer && <SourceBadge source={answer.source} />}>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        onSubmitEditing={ask}
        editable={!busy}
        accessibilityLabel={title}
        style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 10, fontSize: 15, color: colors.text }}
      />
      <Toggle label="Private (answer on this device only, never sent to the cloud)" value={isPrivate} onChange={setPrivate} disabled={busy} />
      <Button label="Ask" onPress={ask} disabled={busy || !q.trim()} />
      {busy && <Busy label={isPrivate ? 'Thinking on this device…' : 'Thinking…'} />}
      {error && <ErrorText>{error}</ErrorText>}
      {answer && <Text style={styles.body}>{answer.text}</Text>}
    </Card>
  );
}
