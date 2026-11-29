// On-device limits (§2). Single-turn text only; callers must split long pages and
// send only the current segment.
export const ON_DEVICE_MAX_TOTAL_TOKENS = 4000;
export const ON_DEVICE_OUTPUT_TARGET_TOKENS = 256;
export const ON_DEVICE_MAX_INPUT_TOKENS = ON_DEVICE_MAX_TOTAL_TOKENS - ON_DEVICE_OUTPUT_TARGET_TOKENS;

// Languages the on-device model (Chrome Prompt API / Gemini Nano) accepts, as BCP-47 base codes.
// Chinese is not among them, so Chinese content always runs in the cloud.
export const ON_DEVICE_LANGUAGES = ['en', 'ja', 'es', 'de', 'fr'] as const;
export const onDeviceSupportsLang = (lang?: string) => !lang || (ON_DEVICE_LANGUAGES as readonly string[]).includes(lang.split('-')[0].toLowerCase());

// Rough estimate used only for the pre-flight limit check (~4 chars/token for English).
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

// Remote Config keys and in-app defaults (§6).
export const REMOTE_CONFIG_DEFAULTS = {
  lecture_style: 'friendly',
  hybrid_default_mode: 'PREFER_ON_DEVICE',
  voice_clone_enabled: false,
  model_upload_enabled: false,
  android_nano_bridge_enabled: false,
} as const;
export type RemoteConfigKey = keyof typeof REMOTE_CONFIG_DEFAULTS;
