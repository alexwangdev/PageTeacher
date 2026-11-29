// PageTeacher is English-only: content, prompts and narration voice.
export type Lang = 'en-US';

export const APP_LANG: Lang = 'en-US';
export const APP_LANGUAGE = 'English';

/** Stored records may carry a language field; everything is read as English. */
export const asLang = (_v?: unknown): Lang => APP_LANG;
