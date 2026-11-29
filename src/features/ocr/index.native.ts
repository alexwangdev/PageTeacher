import MlkitOcr from '../../../modules/mlkit-ocr';

export const privateOcrSupported = true;
export const privateOcrUnavailableReason = '';

export async function recognizeTextOnDevice(imageUri: string): Promise<string> {
  return MlkitOcr.recognize(imageUri);
}
