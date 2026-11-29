// Android: hand the Markdown text to the system share sheet (save to Files, Drive, email…).
import { Share } from 'react-native';

export const SAVE_LABEL = 'Share .md';

export async function saveMarkdown(filename: string, markdown: string): Promise<void> {
  await Share.share({ title: filename, message: markdown });
}
