import { parseProjectEnv } from '@expo/env';
import type { ConfigContext, ExpoConfig } from 'expo/config';

// All Firebase config and secrets come from .env (see .env.example). Nothing is hardcoded here.
// Parse .env explicitly: Metro workers that inline the web manifest don't inherit the CLI's
// loaded env, so relying on process.env alone ships empty values to the browser.
let fileEnv: Record<string, string | undefined> = {};
const env = (k: string) => process.env[k] || fileEnv[k] || '';

export default ({ config, projectRoot }: ConfigContext): ExpoConfig => {
  fileEnv = parseProjectEnv(projectRoot, { silent: true }).env;
  return buildConfig(config);
};

const buildConfig = (config: ConfigContext['config']): ExpoConfig => ({
  ...config,
  name: 'PageTeacher',
  slug: 'pageteacher',
  scheme: 'pageteacher',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  android: {
    package: env('ANDROID_PACKAGE') || 'com.pageteacher.app',
    googleServicesFile: env('GOOGLE_SERVICES_JSON') || './google-services.json',
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    bundler: 'metro',
    output: 'single',
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-router',
    '@react-native-firebase/app',
    '@react-native-firebase/auth',
    '@react-native-firebase/app-check',
    ['./plugins/withFirebaseBom', { bom: '34.19.0' }],
    [
      'expo-image-picker',
      {
        cameraPermission: 'PageTeacher uses the camera to photograph a printed textbook page.',
        photosPermission: 'PageTeacher opens a photo of a printed textbook page you choose.',
      },
    ],
  ],
  extra: {
    firebaseWeb: {
      apiKey: env('FIREBASE_API_KEY'),
      authDomain: env('FIREBASE_AUTH_DOMAIN'),
      projectId: env('FIREBASE_PROJECT_ID'),
      storageBucket: env('FIREBASE_STORAGE_BUCKET'),
      messagingSenderId: env('FIREBASE_MESSAGING_SENDER_ID'),
      appId: env('FIREBASE_APP_ID'),
    },
    appCheck: {
      recaptchaSiteKey: env('APPCHECK_RECAPTCHA_SITE_KEY'),
      recaptchaProvider: env('APPCHECK_RECAPTCHA_PROVIDER') === 'v3' ? 'v3' : 'enterprise',
      // The debug token lets a client bypass App Check, so it only goes into development builds.
      // Production exports (NODE_ENV=production, e.g. `expo export`) never contain it.
      debugToken: process.env.NODE_ENV === 'production' ? '' : env('APPCHECK_DEBUG_TOKEN'),
    },
    geminiModel: env('GEMINI_MODEL') || 'gemini-3.5-flash-lite',
  },
});
