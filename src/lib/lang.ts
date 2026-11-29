// Narration language follows the input: Chinese text -> zh-CN, otherwise en-US. The UI stays English.
export type Lang = 'en-US' | 'zh-CN';

export function detectLang(text: string): Lang {
  const sample = text.slice(0, 4000);
  const han = (sample.match(/[㐀-鿿]/g) ?? []).length;
  const latin = (sample.match(/[A-Za-z]/g) ?? []).length;
  // A Han character carries roughly as much content as a 3-letter chunk of Latin text.
  return han > 0 && han * 3 >= latin ? 'zh-CN' : 'en-US';
}

export const languageName = (l: Lang) => (l === 'zh-CN' ? 'Simplified Chinese' : 'English');

export const asLang = (v: unknown): Lang => (v === 'zh-CN' ? 'zh-CN' : 'en-US');
