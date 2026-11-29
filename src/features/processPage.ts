// Capture -> text -> saved page. Key points and quiz are generated on the page screen.
import { newPageId, savePage, updatePage, uploadPageImage, type PageRecord, type TextPath } from '../data';
import type { PickedImage } from './capture';
import { preparePageImage } from './capture';
import { recognizeTextOnDevice } from './ocr';
import { extractPageFromImage } from './pageAi';

export class NoTextFound extends Error {
  constructor() {
    super('No printed text was found on this image. Try a sharper, well-lit photo of one page.');
    this.name = 'NoTextFound';
  }
}

function titleFromText(text: string): string {
  const first = text.split('\n').map((l) => l.trim()).find((l) => l.length > 0) ?? 'Untitled page';
  return first.length > 60 ? `${first.slice(0, 57)}…` : first;
}

export async function processCapturedPage(
  img: PickedImage,
  path: TextPath,
  onStep: (label: string) => void,
): Promise<PageRecord> {
  const id = newPageId();
  onStep('Preparing image…');
  const prepared = await preparePageImage(img);

  if (path === 'private') {
    // Image stays on the device; only recognized text continues (§2).
    onStep('Reading text on this device…');
    const text = (await recognizeTextOnDevice(prepared.uri)).trim();
    if (!text) throw new NoTextFound();
    return savePage({
      id,
      title: titleFromText(text),
      textPath: 'private',
      imagePath: '',
      extractMethod: 'mlkit_ocr',
      text,
      figures: [],
      keyPoints: null,
      quiz: null,
      sources: { extract: null, keyPoints: null, quiz: null },
    });
  }

  // Standard path: the page photo is uploaded and read by cloud vision.
  onStep('Reading the page in the cloud…');
  const extract = await extractPageFromImage(prepared.base64, prepared.mimeType);
  const text = extract.data.text.trim();
  if (!text) throw new NoTextFound();

  // Keep a copy of the photo in the user's Storage. Runs in the background: the Storage SDK
  // retries for minutes on failure, and the lesson must not wait on it.
  uploadPageImage(id, prepared.base64, prepared.mimeType)
    .then((imagePath) => updatePage(id, { imagePath }))
    .catch((e: unknown) => console.warn('[capture] page image upload failed; page kept without image', e));

  return savePage({
    id,
    title: extract.data.title.trim() || titleFromText(text),
    textPath: 'standard',
    imagePath: '',
    extractMethod: 'cloud_vision',
    text,
    figures: extract.data.figures,
    keyPoints: null,
    quiz: null,
    sources: { extract: extract.source, keyPoints: null, quiz: null },
  });
}
