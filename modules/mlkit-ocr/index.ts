import { requireNativeModule } from 'expo';

interface MlkitOcrNative {
  recognize(uri: string): Promise<string>;
}

// Android only. Imported solely from src/features/ocr/index.native.ts.
export default requireNativeModule<MlkitOcrNative>('MlkitOcr');
