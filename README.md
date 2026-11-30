# PageTeacher

**Snap a printed page, or type a topic, and get narrated slides that teach it.** Students get instant key
points and a quiz, watch narrated slides explain the page, and get re-taught only the slide they got wrong.
Anyone can type a topic or question: the app looks it up on Wikipedia, expands it into a slide talk with
Wikimedia Commons pictures, and reads it aloud. Teachers snap a chapter and get a lesson plan and a full
script they can edit, rehearse as narrated slides, and export.

Narration uses the device's **system voice** (Web Speech API / Android TTS). PageTeacher is English-only.
No voice model runs on a server.

One Expo (React Native + TypeScript) codebase for **Web** and **Android**, built on **Firebase AI Logic**.

## Positioning

The difference is the combination: **printed-page capture** (not PDF upload) + **typed topics expanded
from Wikipedia into narrated slides** + **real hybrid routing with visible badges** + **a student and a
teacher loop**.

## Hybrid routing

On-device = short, fast, private. Cloud = heavy, multi-page, large-model. Every AI call goes through one
router ([`src/ai/router.ts`](src/ai/router.ts)) with an explicit mode; the router returns the source that
actually ran, and the UI shows it as an **On device** / **Cloud** badge. Badges are stored with each result,
so they persist in the bookshelf.

| Task | Mode | Why |
|---|---|---|
| Key points, keywords, one-line difficulty | `PREFER_ON_DEVICE` | Short, offline, page text stays on device |
| Quiz generation + answer explanation | `PREFER_ON_DEVICE` | Short output, works offline |
| Private question (user checks Private) | `ONLY_ON_DEVICE` | Never goes to cloud; if on-device is unavailable, error clearly — never silently fall back |
| Page image understanding (figures, formulas, layout) | `ONLY_IN_CLOUD` | On-device models cannot read complex images |
| Chapter lesson plan, full script, homework | `PREFER_IN_CLOUD` | Multi-page, long output |
| Script rewrite (simpler / exam version) | `PREFER_IN_CLOUD` | Long context |
| Question about the current slide (lesson or topic) | `PREFER_ON_DEVICE` (`ONLY_ON_DEVICE` if Private) | Short, private, works offline |
| Topic quiz (3 questions from the slides) | `PREFER_ON_DEVICE` | Short output, works offline on saved explainers |
| Topic search plan (Wikipedia queries) | `PREFER_ON_DEVICE` | Tiny output; keeps the first step local |
| Topic slides from the Wikipedia articles | `PREFER_IN_CLOUD` | Multi-source, long output |
| Narrated slides for a page lecture | `PREFER_IN_CLOUD` | Long structured output |

### What makes the routing visible

- **Badges everywhere.** Every AI result shows **On device** or **Cloud**, read from the SDK's
  `inferenceSource`, never guessed, and stored with the result.
- **AI activity screen** ([`app/activity.tsx`](app/activity.tsx)). Every router call is logged
  ([`src/ai/activity.ts`](src/ai/activity.ts)) with the task, the mode the app asked for, where it actually ran,
  the latency, and *why* the router chose that path. Prompts and answers are not logged.
- **Private means private.** `firebase/ai` sends every request to the cloud when the browser has no Prompt API,
  even `ONLY_ON_DEVICE`. The web router refuses `ONLY_ON_DEVICE` before any request in that case, and discards any
  on-device-only result that did not come from the device ([`src/ai/router.web.ts`](src/ai/router.web.ts),
  regression tests in [`src/__tests__/router.web.test.ts`](src/__tests__/router.web.test.ts)).
- **On-device setup screen** ([`app/ondevice.tsx`](app/ondevice.tsx)). It checks Chrome version, the Prompt API and model
  availability, downloads Gemini Nano on a tap (`initializeDeviceModel`), and runs a test prompt with
  `ONLY_ON_DEVICE`.
- **Offline.** Firestore's persistent cache keeps the bookshelf, lessons and explainers. On-device tasks
  keep working; cloud steps fail fast with a clear message instead of hanging, and a banner says so.

Topic explainers search English Wikipedia and Wikimedia Commons directly from the app; those requests are
not AI calls and carry only the search words. Wikipedia text is CC BY-SA and every article used is linked;
every picture shows its author and license and links to its Commons page.

On-device limits (code constants in [`src/lib/constants.ts`](src/lib/constants.ts)): single-turn text only;
input + output ≤ ~4000 tokens, output target ≤ ~256 tokens; long pages are split and only the current
segment is sent; on-device calls run in the foreground only.

Two text paths — we never claim "photos never leave the device":

- **Private path (Android):** ML Kit OCR on device; the image stays local, only recognized text continues.
- **Standard path:** the page photo goes to cloud vision (handles figures and formulas). The UI says the
  page will be uploaded, and the user can switch to the private path where it exists.

### Honesty rules

- `@react-native-firebase/ai` is JS-only and exposes no hybrid mode: no `InferenceMode`, no
  `inferenceSource`. On Android it is cloud-only.
- Real on-device on Web: the web target bypasses React Native Firebase and uses the Firebase Web SDK
  `firebase/ai` with Chrome's Prompt API (Gemini Nano). Requires Firebase JS SDK ≥ v12.5.0, desktop
  Chrome ≥ 139, and `initializeDeviceModel()` called after a user interaction.
- Real on-device on Android is P1: a local Expo module bridging the ML Kit GenAI Prompt API. It must be
  verified on a real Gemini Nano device; emulators have no on-device model.
- The P0 claim is only: **"Hybrid as a project — Web shows real on-device, Android shows the cloud
  fallback."** An Android cloud result is never labelled "On device".
- Cloud-only is a failure state for Web.

Where the Firebase AI Logic calls live: [`src/ai/router.web.ts`](src/ai/router.web.ts) (`firebase/ai`,
hybrid) and [`src/ai/router.native.ts`](src/ai/router.native.ts) (`@react-native-firebase/ai`, cloud).

## Status

| | Web (Chrome) | Android |
|---|---|---|
| Sample page → key points, quiz, ask (Cloud badge) | Verified | Verified on emulator (Android 16), badge "Cloud" |
| Real "On device" badge (Gemini Nano) | **Not yet verified** | P1, not built |
| Private question without on-device → clear error, no request | Verified | Verified on emulator |
| Private path (ML Kit OCR) | Not supported on Web (UI says so) | Built, not yet compiled |
| Narrated slide lecture, highlight sync, single-slide re-teach | Verified | Lecture + system voice verified on emulator; re-teach not yet |
| Typed topic → Wikipedia → narrated slides with Commons pictures | Verified | Verified on emulator |
| AI activity log, offline banner, rate limit | Verified | Not yet run on a device |
| Teacher: 3 pages → plan + script, edit, rehearse, export | Verified | Not yet run on a device |
| Offline bookshelf | Built, offline not yet tested | Not yet run on a device |

## Run it

### Prerequisites

- Node.js 20+ and npm.
- A Firebase project with **Anonymous Auth**, **Firestore**, **Storage**, **Remote Config**,
  **App Check** and **Firebase AI Logic** (Gemini Developer API) enabled.
- A **web app** registered in the project (for the web config) and, for Android, an **Android app** whose
  package name matches `ANDROID_PACKAGE`.

### Configure

```sh
npm install
cp .env.example .env   # then fill it in
```

All Firebase config and secrets come only from `.env` via [`app.config.ts`](app.config.ts) → `extra`.
Never commit `.env`, `google-services.json` or App Check debug tokens (they are git-ignored).

App Check on Web uses reCAPTCHA Enterprise (or v3): put the site key in `APPCHECK_RECAPTCHA_SITE_KEY`.
For local development, register a debug token in the Firebase console and put it in
`APPCHECK_DEBUG_TOKEN`; it is only used in development builds.

### Abuse limits

AI requests cost money, so they are limited in three layers:

1. **App Check, enforced** for Firebase AI Logic, so requests must come from a verified app. Replay protection
   with single-use tokens (`useLimitedUseAppCheckTokens`) is available but off: it needs a fresh reCAPTCHA check
   per request and only protects once *Replay protection* is enforced in the Firebase console.
2. **Server-side per-user quota.** Google Cloud console → APIs & Services → Firebase AI Logic API
   (`firebasevertexai.googleapis.com`) → Manage → *Quotas & System Limits* → "Generate content requests" (per
   user, per region) → Edit quota. The default is 100 requests per minute per user; PageTeacher needs about 10.
   Also set a budget alert on the billing account.
3. **In-app limit** ([`src/ai/rateLimit.ts`](src/ai/rateLimit.ts)): 12 AI requests per minute and 150 per day per
   device, with a clear message. It runs on the client, so it guards honest users against bursts; layers 1–2 are
   what stop deliberate abuse. Private (on-device only) requests are not counted.

### Security notes

- `.env`, `google-services.json` and `GoogleService-Info.plist` are git-ignored; `.env.example` lists the keys.
- The App Check **debug token** is only put into development builds; production exports (`npm run build:web`)
  leave it out, so it never reaches a deployed bundle.
- The Firebase web API key, App ID and reCAPTCHA site key are public by design in any web app. Protect them
  with App Check enforcement, the shipped security rules, and by restricting the API key to your domains
  (Google Cloud console → Credentials) and adding your Hosting domain to the reCAPTCHA key.

### Web

```sh
npx expo start --web          # development
npm run build:web             # production export to dist/
```

For on-device inference, use desktop Chrome ≥ 139 with the Prompt API (Gemini Nano) available, then press
**Settings → On-device setup → Download on-device model** (a user gesture is required to download the model).

### Android (development build — not Expo Go)

The app uses native modules (React Native Firebase, ML Kit OCR), so it needs a development build.

1. Download `google-services.json` from the Firebase console into the project root (or point
   `GOOGLE_SERVICES_JSON` at it).
2. Build and install:

   ```sh
   npx expo run:android                                   # local build on a connected device
   npx eas-cli@latest build --profile development -p android   # or a cloud build (APK)
   ```

3. Start the dev server: `npm start`.

Notes from building on Windows:

- Use JDK 17 (React Native 0.88 does not build with older JDKs).
- `plugins/withFirebaseBom.js` pins the Firebase Android BoM to 34.19.0: the BoM bundled with
  React Native Firebase 27 ships firebase-auth compiled with Kotlin 2.4, which the Kotlin 2.2 toolchain
  of Expo SDK 58 cannot read.
- React Native Gesture Handler generates object-file paths longer than 260 characters. Enable Windows
  long paths and use a ninja ≥ 1.12 (the one in the SDK's CMake 4.x package) in place of the ninja
  bundled with CMake 3.22.1, or build in the cloud with EAS.
- App Check: register the development debug token for the **Android app** too
  (Firebase console → App Check → Apps → the Android app → Manage debug tokens).

`npx eas-cli@latest build --profile preview -p android` produces an installable preview APK.

### Firebase rules, Remote Config and Hosting

Security rules and the Remote Config template ship in [`firebase/`](firebase); [`firebase.json`](firebase.json)
points at them and hosts `dist/`.

```sh
npm run build:web
npx firebase-tools use <your-project-id>
npx firebase-tools deploy --only firestore:rules,storage,remoteconfig,hosting
```

Rules: every Firestore document carries `owner` = the user's uid and only that user can read or change it;
every Storage path starts with `users/{uid}/`.

### Checks

```sh
npm run typecheck
npm run lint
npm test
```

## Repo structure

```text
app/                      Expo Router screens
  _layout.tsx             Providers + navigator
  index.tsx               Home: samples, Student/Teacher toggle
  settings.tsx            AI status, on-device setup, AI activity, Firebase status
  capture.tsx             Capture / pick one page
  page/[id].tsx           Key points, quiz, ask box
  lesson/[id].tsx         Lecture: narrated slides + highlight + re-teach
  explain/index.tsx       Type a topic; saved explainers
  explain/[id].tsx        Narrated topic slides, sources, picture credits
  teacher/new.tsx         Teacher: capture up to 10 pages
  teacher/edit/[id].tsx   Plan, script edit, rehearse, rewrite, export
  shelf.tsx               Bookshelf (offline via Firestore cache)
src/
  ai/                     AiRouter (.web / .native), prompts + validators, structured JSON
  firebase/               Init, Auth, App Check, Firestore, Storage, Remote Config (.web / .native)
  data/                   Firestore data layer (.web / .native), shared normalizers
  features/               capture, OCR, page AI, lecture, chapter, topic, wiki, export, voice
  components/             UI, SourceBadge, Quiz, HighlightedText, SlidePlayer
  lib/                    constants, segmenting, errors
modules/mlkit-ocr/        On-device OCR Expo module (Android)
firebase/                 Firestore rules, Storage rules, Remote Config template
app.config.ts, eas.json   Config; development / preview / production profiles
```

Platform differences live only in `.web.ts(x)` / `.native.ts(x)` files; `src/contracts.typecheck.ts`
checks that every platform file implements its shared contract.

## Changes from the original spec

`pageteacher-spec-en.md` asks for a 3D teacher (§5). That was built, then removed at the product owner's
request in favour of narrated slides with the system voice, plus typed-topic explainers. Uploaded models and
cloned voices (§5.1, §5.2) are therefore out of scope.

## Non-goals

Handwriting or complex-formula on-device OCR (printed textbooks only); full-PDF or whole-book lectures;
class management, rosters, grade dashboards; photo-to-3D generation; real-time voice conversion; multiple
teachers on stage; iOS-specific adaptation or testing; any copy claiming Android on-device support before
the P1 bridge is verified on a real device.

## Content attribution

- Topic explainers use text from **Wikipedia** (CC BY-SA); the articles used are linked under each explainer.
- Slide pictures come from **Wikimedia Commons**; each one shows its author and license and links to its
  file page.
- The voice is the device's system text-to-speech (Web Speech API on Web, `expo-speech` on Android) and is
  labelled as such in the app.

## License

[Apache License 2.0](LICENSE).
