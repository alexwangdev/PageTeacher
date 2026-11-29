import * as Clipboard from 'expo-clipboard';

export async function copyText(text: string): Promise<void> {
  const ok = await Clipboard.setStringAsync(text);
  if (!ok) throw new Error('Could not copy to the clipboard.');
}
