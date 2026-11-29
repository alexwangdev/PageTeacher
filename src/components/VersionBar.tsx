// Original / Simpler / Exam review switcher for a lesson's slides.
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { SLIDE_VERSIONS, type Slide, type SlideVersion } from '../ai/prompts';
import { makeSlideVersion, VERSION_LABEL, type SlideVersionResult } from '../features/versions';
import { userMessage } from '../lib/errors';
import { SourceBadge } from './SourceBadge';
import { Busy, colors, ErrorText, styles } from './ui';

export function VersionBar({
  cacheKey,
  slides,
  current,
  onChange,
}: {
  cacheKey: string;
  slides: Slide[];
  current: SlideVersionResult | null;
  onChange: (v: SlideVersionResult | null) => void;
}) {
  const [busy, setBusy] = useState<SlideVersion | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pick(v: SlideVersion) {
    setError(null);
    setBusy(v);
    try {
      onChange(await makeSlideVersion(cacheKey, slides, v));
    } catch (e) {
      setError(userMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const chip = (label: string, on: boolean, onPress: () => void) => (
    <Pressable
      key={label}
      onPress={onPress}
      disabled={!!busy}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : '#FFFFFF', opacity: busy ? 0.6 : 1 }}
    >
      <Text style={{ fontSize: 13, fontWeight: '600', color: on ? '#FFFFFF' : colors.text }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ gap: 6 }}>
      <View style={styles.row}>
        <Text style={styles.muted}>Version</Text>
        {chip('Original', !current, () => onChange(null))}
        {SLIDE_VERSIONS.map((v) => chip(VERSION_LABEL[v], current?.version === v, () => pick(v)))}
        {current && <SourceBadge source={current.source} />}
      </View>
      {busy && <Busy label={`Rewriting as "${VERSION_LABEL[busy]}" in the cloud…`} />}
      {error && <ErrorText>{error}</ErrorText>}
    </View>
  );
}
