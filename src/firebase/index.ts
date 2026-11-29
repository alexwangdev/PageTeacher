// Platform implementations: index.web.ts (Firebase Web SDK) and index.native.ts
// (React Native Firebase). This file only declares the shared contract for TypeScript;
// Metro always resolves the platform file at runtime.
import type { RemoteConfigKey } from '../lib/constants';
import type { FirebaseStatus } from './types';

export type { FirebaseStatus, ProductStatus } from './types';

/** Initialise app, App Check, anonymous Auth, Firestore (offline cache), Storage, Remote Config. Idempotent. */
export declare function initFirebase(): Promise<FirebaseStatus>;
export declare function getConfigValue(key: RemoteConfigKey): string | boolean;
