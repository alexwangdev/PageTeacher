import { router } from 'expo-router';
import { useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';

import { initOnDevice } from '../src/ai/router';
import { Button, Busy, Card, ErrorText, Notice, styles, Toggle } from '../src/components/ui';
import type { TextPath } from '../src/data';
import { pickPageImage, type PickedImage } from '../src/features/capture';
import { privateOcrSupported, privateOcrUnavailableReason } from '../src/features/ocr';
import { processCapturedPage } from '../src/features/processPage';
import { userMessage } from '../src/lib/errors';

export default function CaptureScreen() {
  const [img, setImg] = useState<PickedImage | null>(null);
  const [path, setPath] = useState<TextPath>(privateOcrSupported ? 'private' : 'standard');
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pick(source: 'camera' | 'library') {
    setError(null);
    try {
      const picked = await pickPageImage(source);
      if (picked) setImg(picked);
    } catch (e) {
      setError(userMessage(e));
    }
  }

  async function go() {
    if (!img) return;
    setError(null);
    // Inside the tap handler: Chrome needs a user gesture to download Gemini Nano. Not awaited,
    // so page reading starts immediately; key points later use on-device if it's ready.
    initOnDevice().catch((e) => console.warn('[capture] on-device init', e));
    try {
      const page = await processCapturedPage(img, path, setStep);
      router.replace(`/page/${page.id}`);
    } catch (e) {
      setError(userMessage(e));
    } finally {
      setStep(null);
    }
  }

  const busy = step !== null;

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Card title="1. Photograph one printed page">
        <View style={styles.row}>
          <Button label="Take photo" onPress={() => pick('camera')} disabled={busy} />
          <Button label="Choose image" variant="secondary" onPress={() => pick('library')} disabled={busy} />
        </View>
        {img && (
          <Image
            source={{ uri: img.uri }}
            accessibilityLabel="Selected page photo"
            style={{ width: '100%', aspectRatio: img.width / img.height, maxHeight: 420, borderRadius: 8, backgroundColor: '#EEE' }}
            resizeMode="contain"
          />
        )}
      </Card>

      <Card title="2. How should the text be read?">
        {privateOcrSupported ? (
          <>
            <Toggle
              label="Private: read text on this device (photo never leaves the phone)"
              value={path === 'private'}
              onChange={(v) => setPath(v ? 'private' : 'standard')}
              disabled={busy}
            />
            {path === 'private' ? (
              <Notice tone="ok">Only the recognized text is used. Figures and formulas may be missed.</Notice>
            ) : (
              <Notice>This page photo will be uploaded to the cloud to read text, figures and formulas.</Notice>
            )}
          </>
        ) : (
          <>
            <Notice>This page photo will be uploaded to the cloud to read text, figures and formulas.</Notice>
            <Text style={styles.muted}>{privateOcrUnavailableReason}</Text>
          </>
        )}
      </Card>

      <Card>
        <Button label="Read this page" onPress={go} disabled={!img || busy} />
        {step && <Busy label={step} />}
        {error && <ErrorText>{error}</ErrorText>}
      </Card>
    </ScrollView>
  );
}
