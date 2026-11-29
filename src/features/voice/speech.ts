// Default voice: system text-to-speech via expo-speech (Web Speech API on Web, Android TTS on
// Android). The language follows the content (en-US / zh-CN). No cloud voice model is used.
// Each line is spoken sentence by sentence, because Chrome cuts off long utterances.
import * as Speech from 'expo-speech';

import type { Lang } from '../../lib/lang';
import { splitSentences } from '../../lib/text';

export { splitSentences };

export const DEFAULT_VOICE_LABEL = 'System voice (text-to-speech)';

let token = 0;

function speakOne(text: string, lang: Lang, rate: number, my: number): Promise<boolean> {
  return new Promise((resolve) => {
    Speech.speak(text, {
      language: lang,
      rate,
      onDone: () => resolve(my === token),
      onStopped: () => resolve(false),
      onError: () => resolve(false),
    });
  });
}

/** Speak one narration line. Resolves true when finished, false if stopped or superseded. */
export async function speakLine(text: string, lang: Lang, rate = 1): Promise<boolean> {
  const my = ++token;
  for (const sentence of splitSentences(text)) {
    if (my !== token) return false;
    if (!(await speakOne(sentence, lang, rate, my))) return false;
  }
  return my === token;
}

export async function stopSpeaking(): Promise<void> {
  token++;
  await Speech.stop();
}
