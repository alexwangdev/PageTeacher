/** Split into sentences, for English and Chinese punctuation. */
export function splitSentences(text: string): string[] {
  return (text.match(/[^.!?。！？；;]+[.!?。！？；;]*["'”’)\]）]*\s*/g) ?? [text]).map((s) => s.trim()).filter(Boolean);
}
