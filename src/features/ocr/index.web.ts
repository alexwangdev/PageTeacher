// §8: the private path is not supported on Web; page text comes from cloud recognition.
export const privateOcrSupported = false;
export const privateOcrUnavailableReason =
  'On Web the page photo is read by cloud recognition. The private path (on-device OCR) is Android only.';

export async function recognizeTextOnDevice(): Promise<string> {
  throw new Error(privateOcrUnavailableReason);
}
