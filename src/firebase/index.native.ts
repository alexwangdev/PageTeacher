// Android target: React Native Firebase only (never the Firebase Web SDK here).
// Config comes from google-services.json via the RNFB Expo plugin.
import { getApp } from '@react-native-firebase/app';
import {
  initializeAppCheck,
  ReactNativeFirebaseAppCheckProvider,
  type AppCheck,
} from '@react-native-firebase/app-check';
import { getAuth, onAuthStateChanged, signInAnonymously } from '@react-native-firebase/auth';
import { getFirestore } from '@react-native-firebase/firestore';
import { getStorage } from '@react-native-firebase/storage';
import { fetchAndActivate, getRemoteConfig, getValue } from '@react-native-firebase/remote-config';

import { getExtra } from '../lib/config';
import { REMOTE_CONFIG_DEFAULTS, type RemoteConfigKey } from '../lib/constants';
import type { FirebaseStatus, ProductStatus } from './types';

type RemoteConfig = ReturnType<typeof getRemoteConfig>;
type User = NonNullable<ReturnType<typeof getAuth>['currentUser']>;

let appCheckInstance: AppCheck | null = null;
let rc: RemoteConfig | null = null;
let initPromise: Promise<FirebaseStatus> | null = null;

export function getNativeAppCheck(): AppCheck | null {
  return appCheckInstance;
}

export function initFirebase(): Promise<FirebaseStatus> {
  initPromise ??= doInit().catch((e) => {
    initPromise = null;
    throw e;
  });
  return initPromise;
}

async function doInit(): Promise<FirebaseStatus> {
  const { appCheck } = getExtra();
  const app = getApp();
  const notes: string[] = [];

  let appCheckStatus: ProductStatus = 'ok';
  try {
    const provider = new ReactNativeFirebaseAppCheckProvider();
    provider.configure({
      android: __DEV__
        ? { provider: 'debug', debugToken: appCheck.debugToken || undefined }
        : { provider: 'playIntegrity' },
    });
    appCheckInstance = initializeAppCheck(app, { provider, isTokenAutoRefreshEnabled: true });
    if (__DEV__ && !appCheck.debugToken) notes.push('App Check debug: register the token printed in logcat.');
  } catch (e) {
    appCheckStatus = 'error';
    notes.push(`App Check: ${String(e)}`);
  }

  let firestoreStatus: ProductStatus = 'ok';
  try {
    getFirestore(app); // native offline persistence is on by default
  } catch (e) {
    firestoreStatus = 'error';
    notes.push(`Firestore: ${String(e)}`);
  }

  let storageStatus: ProductStatus = 'ok';
  try {
    getStorage(app);
  } catch (e) {
    storageStatus = 'error';
    notes.push(`Storage: ${String(e)}`);
  }

  rc = getRemoteConfig(app);
  let rcStatus: ProductStatus = 'ok';
  try {
    rc.defaultConfig = { ...REMOTE_CONFIG_DEFAULTS };
    await fetchAndActivate(rc);
  } catch (e) {
    rcStatus = 'error';
    notes.push(`Remote Config fetch failed, using defaults: ${String(e)}`);
  }

  const user = await ensureAnonymousUser();
  return {
    uid: user.uid,
    products: {
      auth: 'ok',
      appCheck: appCheckStatus,
      firestore: firestoreStatus,
      storage: storageStatus,
      remoteConfig: rcStatus,
    },
    notes,
  };
}

async function ensureAnonymousUser(): Promise<User> {
  const auth = getAuth();
  const existing = await new Promise<User | null>((resolve) => {
    const unsub = onAuthStateChanged(auth, (u) => {
      unsub();
      resolve(u);
    });
  });
  if (existing) return existing;
  return (await signInAnonymously(auth)).user;
}

export function getConfigValue(key: RemoteConfigKey): string | boolean {
  const def = REMOTE_CONFIG_DEFAULTS[key];
  if (!rc) return def;
  const v = getValue(rc, key);
  return typeof def === 'boolean' ? v.asBoolean() : v.asString();
}
