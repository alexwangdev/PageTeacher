// Web target: Firebase Web SDK only (never React Native Firebase here).
import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getToken as getAppCheckToken,
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
} from 'firebase/app-check';
import { getAuth, onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { fetchAndActivate, getRemoteConfig, getValue, type RemoteConfig } from 'firebase/remote-config';

import { getExtra } from '../lib/config';
import { REMOTE_CONFIG_DEFAULTS, type RemoteConfigKey } from '../lib/constants';
import type { FirebaseStatus, ProductStatus } from './types';

let app: FirebaseApp | null = null;
let rc: RemoteConfig | null = null;
let initPromise: Promise<FirebaseStatus> | null = null;
// Survives Fast Refresh re-evaluating this module while the Firebase app object persists.
const firestoreInitialised: WeakSet<FirebaseApp> = ((globalThis as { __ptFirestoreInit?: WeakSet<FirebaseApp> })
  .__ptFirestoreInit ??= new WeakSet<FirebaseApp>());

function withTimeout<T>(p: Promise<T>, ms: number, msg: string): Promise<T> {
  return Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error(msg)), ms))]);
}

export function getWebApp(): FirebaseApp {
  if (!app) throw new Error('Firebase not initialised. Call initFirebase() first.');
  return app;
}

export function initFirebase(): Promise<FirebaseStatus> {
  initPromise ??= doInit().catch((e) => {
    initPromise = null;
    throw e;
  });
  return initPromise;
}

async function doInit(): Promise<FirebaseStatus> {
  const { firebaseWeb, appCheck } = getExtra();
  if (!firebaseWeb.apiKey || !firebaseWeb.projectId || !firebaseWeb.appId) {
    throw new Error('Firebase web config missing. Fill FIREBASE_* in .env (see .env.example).');
  }
  const notes: string[] = [];
  app = getApps()[0] ?? initializeApp(firebaseWeb);

  // App Check first, before other products make requests.
  let appCheckStatus: ProductStatus = 'not_configured';
  if (appCheck.recaptchaSiteKey) {
    if (__DEV__) {
      (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN =
        appCheck.debugToken || true;
      if (!appCheck.debugToken) notes.push('App Check debug token auto-generated: copy it from the console and register it.');
    }
    try {
      const ac = initializeAppCheck(app, {
        provider:
          appCheck.recaptchaProvider === 'v3'
            ? new ReCaptchaV3Provider(appCheck.recaptchaSiteKey)
            : new ReCaptchaEnterpriseProvider(appCheck.recaptchaSiteKey),
        isTokenAutoRefreshEnabled: true,
      });
      // Report whether a token is actually issued, not just whether init ran.
      // Enforced products (e.g. AI Logic) reject requests without a valid token.
      await withTimeout(getAppCheckToken(ac), 10_000, 'timed out getting a token');
      appCheckStatus = 'ok';
    } catch (e) {
      appCheckStatus = 'error';
      notes.push(`App Check: ${String(e)}`);
    }
  } else {
    notes.push('App Check: APPCHECK_RECAPTCHA_SITE_KEY not set.');
  }

  // Firestore with persistent local cache = offline bookshelf (§6).
  let firestoreStatus: ProductStatus = 'ok';
  try {
    if (!firestoreInitialised.has(app)) {
      initializeFirestore(app, {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      });
      firestoreInitialised.add(app);
    }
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
  rc.defaultConfig = { ...REMOTE_CONFIG_DEFAULTS };
  let rcStatus: ProductStatus = 'ok';
  try {
    await fetchAndActivate(rc);
  } catch (e) {
    rcStatus = 'error';
    notes.push(`Remote Config fetch failed, using defaults: ${String(e)}`);
  }

  const user = await ensureAnonymousUser(app);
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

async function ensureAnonymousUser(a: FirebaseApp): Promise<User> {
  const auth = getAuth(a);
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
