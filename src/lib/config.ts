import Constants from 'expo-constants';

// Values injected by app.config.ts `extra` from .env. Never hardcode secrets.
export interface AppExtra {
  firebaseWeb: {
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket: string;
    messagingSenderId: string;
    appId: string;
  };
  appCheck: { recaptchaSiteKey: string; recaptchaProvider: 'enterprise' | 'v3'; debugToken: string };
  geminiModel: string;
}

export function getExtra(): AppExtra {
  const extra = Constants.expoConfig?.extra as Partial<AppExtra> | undefined;
  if (!extra?.firebaseWeb || !extra.appCheck || !extra.geminiModel) {
    throw new Error('App config `extra` is missing. Check app.config.ts and .env.');
  }
  return extra as AppExtra;
}
