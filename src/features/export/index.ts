// Markdown export contract. Web downloads a .md file; Android opens the system share sheet.
// Copy-to-clipboard is shared (expo-clipboard) and lives in clipboard.ts.
export declare const SAVE_LABEL: string;
export declare function saveMarkdown(filename: string, markdown: string): Promise<void>;
