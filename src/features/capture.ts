// Capture / pick one page image. expo-image-picker covers Web (file input) and Android
// (system camera + gallery); expo-image-manipulator normalises size and format.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export interface PickedImage {
  uri: string;
  width: number;
  height: number;
}

export interface PreparedImage {
  uri: string;
  base64: string;
  mimeType: 'image/jpeg';
}

// Long edge in px: enough for printed body text, small enough for a quick upload.
const MAX_EDGE = 2000;

export async function pickPageImage(source: 'camera' | 'library'): Promise<PickedImage | null> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Camera permission was denied.');
  }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: false };
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets[0]) return null;
  const a = res.assets[0];
  return { uri: a.uri, width: a.width, height: a.height };
}

/** Teacher mode: several pages at once from the library (camera still adds one at a time). */
export async function pickPageImages(source: 'camera' | 'library', limit: number): Promise<PickedImage[]> {
  if (limit <= 0) return [];
  if (source === 'camera') {
    const one = await pickPageImage('camera');
    return one ? [one] : [];
  }
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 1,
    allowsMultipleSelection: true,
    selectionLimit: limit,
  });
  if (res.canceled) return [];
  return res.assets.slice(0, limit).map((a) => ({ uri: a.uri, width: a.width, height: a.height }));
}

export async function preparePageImage(img: PickedImage): Promise<PreparedImage> {
  const ctx = ImageManipulator.manipulate(img.uri);
  const longEdge = Math.max(img.width, img.height);
  if (longEdge > MAX_EDGE) {
    ctx.resize(img.width >= img.height ? { width: MAX_EDGE } : { height: MAX_EDGE });
  }
  const rendered = await ctx.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  if (!saved.base64) throw new Error('Could not encode the image.');
  return { uri: saved.uri, base64: saved.base64, mimeType: 'image/jpeg' };
}
