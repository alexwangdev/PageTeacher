# PageTeacher — Spec (Expo, EN)

One-liner: Snap a printed book page; a 3D teacher teaches that page. Students learn from it, teachers prep and rehearse with it. Teacher voice and model can be the user's own.

Stack: Expo (React Native + TypeScript) + Expo Router, one codebase for Web (Chrome) and Android. Firebase AI Logic for all AI.

## 0. Rules for Claude Code

- This file is the only source of truth. Build in the stage order in §11, stop after each stage, report its acceptance results, continue only when it passes.
- Do not expand scope (§7 Non-goals). Do not change the hybrid table (§2) or honesty rules (§2.1).
- All AI calls go through `AiRouter` (§4). Business code never imports a Firebase AI package directly.
- Verify native features (Firebase, 3D, camera, audio) with a development build only. Expo Go results do not count.
- Secrets and Firebase config only via `.env` / `app.config.ts` `extra`. Never hardcode or commit them.
- If something cannot be built as specified, stop and report the blocker. No fake data, fake badges, or fake on-device claims.

## 1. Product

Users: students with a printed book (often offline); teachers prepping a chapter.

Core loop (shared, do not fork the generation logic):

1. Capture one page (camera or image picker).
2. Extract text, show key points fast.
3. "Teach me": 3D teacher lectures 2–3 min in segments; current segment's keywords highlight in the source text; pause / replay a segment.
4. 3-question quiz after the lecture. Wrong answer re-teaches only that segment.
5. Ask box for questions about this page, each answer badged (§2).
6. Page auto-saves to a bookshelf, viewable offline.

Teacher mode: capture up to 10 pages of one chapter → cloud generates lesson plan (objectives, key points, difficulties), full script, board notes, class questions, homework. Teacher edits the script as plain text, taps Rehearse to hear the 3D teacher deliver the edited script, exports plan + script as Markdown / clipboard.

Home has one toggle: Student / Teacher. Same account, both modes. No classes, rosters, or grade dashboards.

Positioning (use this wording publicly): prior products exist (HoloTutor: file-upload lessons with 3D avatar; Tutezy: paid voice clone + photo avatar). Uploading a voice/model is a bonus, not the pitch. The difference is the combination: printed-page capture (not PDF upload) + real hybrid routing with visible badges + student and teacher loop + your own teacher (your voice + your model).

## 2. Hybrid routing (fixed)

On-device = short, fast, private. Cloud = heavy, multi-page, large-model. Every call sets a mode; the router returns the actual `source`, shown as a badge. The badge is the visible hybrid proof.

| Task | Mode | Why |
|---|---|---|
| Key points, keywords, one-line difficulty | `PREFER_ON_DEVICE` | Short, offline, page text stays on device |
| Quiz generation + answer explanation | `PREFER_ON_DEVICE` | Short output, works offline |
| Private question (user checks Private) | `ONLY_ON_DEVICE` | Never goes to cloud; if on-device is unavailable, error clearly — never silently fall back |
| Page image understanding (figures, formulas, layout) | `ONLY_IN_CLOUD` | On-device models cannot read complex images |
| Chapter lesson plan, full script, homework | `PREFER_IN_CLOUD` | Multi-page, long output |
| Script rewrite (simpler / exam version) | `PREFER_IN_CLOUD` | Long context |

On-device limits (code constants): single-turn text only, no multi-turn chat; input + output ≤ ~4000 tokens, output target ≤ ~256 tokens; split long pages and send only the current segment; foreground only (pause in background).

Two text paths, never claim "photos never leave the device":

- Private path (Android first): ML Kit OCR on device; image stays local, only recognized text reaches the on-device model.
- Standard path: image goes to cloud vision (handles figures/formulas). UI must say the page will be uploaded; user can switch to the private path.

### 2.1 Honesty rules (also copy into README and submission text)

- `@react-native-firebase/ai` is JS-only and exposes no hybrid mode: no `InferenceMode`, no `inferenceSource`. On Android it is cloud-only.
- Real on-device on Web: bypass React Native Firebase on the web target; use Firebase Web SDK `firebase/ai` with Chrome's Prompt API (Gemini Nano). Requires Firebase JS SDK ≥ v12.5.0, desktop Chrome ≥ 139, and `initializeDeviceModel()` called after a user interaction.
- Real on-device on Android is P1: a local Expo module bridging ML Kit GenAI Prompt API (`genai-prompt`); router tries it first, falls back to cloud. Must be verified on a real Gemini Nano device; emulators have no on-device model.
- P0 claim is only: "Hybrid as a project — Web shows real on-device, Android shows the cloud fallback." Never label an Android cloud result "On device".
- Cloud-only is a failure state: if Web on-device does not work, stop and fix it before adding features.

## 3. Architecture

```text
app/                      Expo Router
  _layout.tsx             Auth, providers
  index.tsx               Home, Student/Teacher toggle
  capture.tsx             Capture / pick image
  page/[id].tsx           Key points, quiz, ask box
  lesson/[id].tsx         Lecture: 3D teacher + highlight + re-teach
  teacher/edit/[id].tsx   Plan, script edit, rehearse, export
  shelf.tsx               Bookshelf (offline)
  settings/teacher.tsx    Built-in / uploaded teacher, voice
src/
  ai/                     AiRouter + prompts (§4)
  firebase/               Init, Auth, Firestore, Storage, Remote Config
  features/               capture / ocr / quiz / lecture / voice / model
  components/             UI + Teacher3D (§5)
  lib/                    Storage, audio, files, constants
modules/
  nano-bridge/            P1: ML Kit GenAI Prompt API bridge (Android)
  mlkit-ocr/              On-device OCR (Android)
assets/teachers/          Built-in .glb + license files
firebase/                 Firestore rules, Storage rules, Remote Config template
app.config.ts, eas.json   Config; dev / preview / production profiles
```

Rules:

- Platform differences only in `.web.ts(x)` / `.native.ts(x)` / `.android.ts(x)` files. No scattered `Platform.OS` branches choosing an AI backend.
- Development build required (`expo-dev-client`, EAS Build or `expo run:android`).
- Web: export and host on Firebase Hosting (primary demo). Android: installable EAS build.
- One Firebase project, one Firestore schema, one prompt set for both platforms.
- Server logic only in Cloud Functions (e.g. voice-clone callback, export). AI inference stays client-side via Firebase AI Logic, actually imported and called in code.
- Never mix two SDKs for the same Firebase product on one target. Web target: Web SDK only. Android data products: React Native Firebase; on-device AI: local module only.

Packages (install Expo packages with `npx expo install`):

| Use | Web | Android |
|---|---|---|
| Firebase core/data | `firebase` | `@react-native-firebase/app`, `auth`, `firestore`, `storage`, `remote-config`, `app-check` |
| AI cloud | `firebase/ai` | `@react-native-firebase/ai` (cloud only) |
| AI on-device | `firebase/ai` hybrid (Chrome Prompt API) | P1 local module `modules/nano-bridge` |
| 3D | `three`, `@react-three/fiber`, `@react-three/drei` | `@react-three/fiber/native`, `@react-three/drei/native`, `expo-gl` |
| Capture/files | Browser camera + `expo-image-picker` | `expo-camera`, `expo-image-picker`, `expo-file-system` |
| Audio | Browser recording + Web Audio | `expo-audio` |
| Default voice | Web Speech API | `expo-speech` |

## 4. AiRouter (only AI entry point)

`src/ai/router.ts`:

```ts
export type InferenceMode =
  | 'PREFER_ON_DEVICE' | 'ONLY_ON_DEVICE'
  | 'PREFER_IN_CLOUD' | 'ONLY_IN_CLOUD';
export type InferenceSource = 'ON_DEVICE' | 'IN_CLOUD';

export interface AiRequest {
  mode: InferenceMode;
  prompt: string;
  imageBase64?: string; // cloud vision only; on-device tasks never send an image to cloud
  schema?: object;      // structured JSON output
}
export interface AiResult {
  text: string;
  source: InferenceSource; // badge reads this; UI never guesses
  mode: InferenceMode;
}
export async function generate(req: AiRequest): Promise<AiResult>;
```

- `router.web.ts`: `firebase/ai` with the matching `InferenceMode`; call `initializeDeviceModel()` after a user interaction; fill `source` from `inferenceSource`. `ONLY_ON_DEVICE` failure throws — no silent cloud retry in this layer.
- `router.native.ts` (P0): `@react-native-firebase/ai` `getAI` + `getGenerativeModel`, cloud Gemini; `source` is always `IN_CLOUD`; keep the requested `mode` in the result. `ONLY_ON_DEVICE` throws `OnDeviceUnavailable` and sends no cloud request; UI shows "Private mode not supported on this device".
- `router.native.ts` (P1): probe `modules/nano-bridge` first. Bridge exposes only `isAvailable()`, `generate(prompt)`, `countTokens(text)` — no ML Kit types leak into business code. `PREFER_ON_DEVICE`: bridge first, cloud fallback, `source` = actual path. `ONLY_ON_DEVICE`: bridge only, else throw.

Prompts in one shared `src/ai/prompts.ts`: key points, quiz, lesson plan, script, rewrite — all structured JSON. On parse failure retry once, then error; never render raw model text.

`SourceBadge` takes only `AiResult.source`: `ON_DEVICE` → "On device", `IN_CLOUD` → "Cloud". Store each result's `source` so badges persist in the bookshelf.

## 5. 3D teacher

One scene component, `src/components/Teacher3D/`: scene logic written once (load `.glb`, lip sync, gestures, highlight sync); host layer per platform (Web: R3F; Android: R3F native + `expo-gl`). Metro must include `glb`/`gltf` asset extensions.

- Half-body teacher + simple classroom background only. No full body, no walkable scene.
- Speech: synthesize audio per script segment; drive lip sync from phoneme timing, or fall back to volume-envelope mouth open/close.
- Gestures, fixed set only: idle breathing, nod, explaining gesture, point at source text on the highlighted segment. No motion capture, no generated facial expressions.
- Fallback: if R3F native cannot load `.glb` on a real device, report first, then host the same Three.js page in a WebView. Do not drop Android lectures.

Built-in teacher: at least 1, target 2. First: Microsoft Rocketbox `Male_Adult_01` (MIT; ship attribution + license in repo), converted to `.glb`. Second (optional): a Talking Avatar SDK sample model — verify its license before bundling; unclear license = do not ship it.

### 5.1 Uploaded model (P1)

`.glb` only, ≤15 MB, stored in the user's private Storage path. Four steps, all required before the UI may say "ready":

1. Upload.
2. Client-side validation report (Three.js parse): mesh/textures complete, skeleton present, all 15 viseme morph targets present — each item pass/fail.
3. Preview: turntable + one test sentence with lip sync and gestures.
4. Activate as "my teacher".

Missing visemes: model may activate in Limited mode (nod + gestures, static mouth) only after a dialog lists the missing targets. No photo-to-3D generation.

### 5.2 Uploaded voice (P1)

- Record a fixed passage, 15–30 s. Live checks for noise / volume / length; failing recordings cannot be submitted.
- Consent gate: checkbox "This is my voice, or I have the speaker's consent" — submit stays disabled until checked. Profile is private to the owner, deletable anytime; deletion removes the raw recording and the clone.
- Cloning is async via Cloud Functions behind a `VoiceCloneProvider` interface (provider + key from config, never hardcoded). Until ready, lectures use the default voice and the voice page says so.
- Lecture audio is synthesized once per segment and cached. No real-time voice conversion.
- If no clone provider is configured: stop at "recording saved", fall back to system TTS (Web Speech API / `expo-speech`), and label it as the default voice.

## 6. Firebase and data

| Product | Use |
|---|---|
| AI Logic | All inference, via §4 |
| App Check | Web: reCAPTCHA + debug token; Android: Play Integrity via React Native Firebase |
| Authentication | Anonymous first; Google sign-in for cross-device bookshelf. No email/password |
| Firestore | Bookshelf, pages, scripts, quiz attempts, teacher/voice profile indexes |
| Storage | Page images (standard path), uploaded `.glb`, raw recordings, synthesized audio cache — all per-user |
| Remote Config | `lecture_style`, `hybrid_default_mode`, `voice_clone_enabled`, `model_upload_enabled`, `android_nano_bridge_enabled` |
| Hosting | Expo Web export |

Collections (key fields only):

- `users/{uid}`: display name, default mode, active teacher profile id
- `books/{bookId}`: owner, title, created at, page count
- `pages/{pageId}`: bookId, image Storage path (empty on private path), extracted text, key points, keywords, `source` per step
- `lessons/{lessonId}`: pageIds, plan, script segments, board notes, homework, style
- `attempts/{attemptId}`: page/lesson id, question, answer, correct, re-teach segment id
- `teacherProfiles/{profileId}`: owner, builtin/uploaded, model path, validation report, visemes complete, voice profile id
- `voiceProfiles/{profileId}`: owner, recording path, provider voice id, status (processing/ready/failed), consent timestamp

Security rules ship in the repo: every collection checks owner; Storage paths start with the uid. Offline reading uses Firestore local cache + local storage of generated content; no separate sync layer.

Repo must be public with an open-source license file (Apache-2.0) detectable at the repo root, and a README with: one-liner + positioning (§1), hybrid table (§2) + honesty rules (§2.1), run steps for Web and Android development build, repo structure, Non-goals (§7), built-in model attribution.

## 7. Scope

P0 (all required):

- One Expo codebase running on Web (hosted link) and Android (installable dev/preview build)
- Sign-in, capture, both text paths, key points + quiz + badges on both platforms; at least one real on-device success on Web (badge "On device")
- Student lecture loop: segmented script, 3D teacher, highlight sync, wrong-answer re-teach
- Teacher loop: multi-page capture, cloud plan + script, script edit, rehearse
- At least 1 built-in teacher; Web offline on-device features work
- Public repo, license, README, hosted link, demo video

P1 (only after P0 passes, in this order):

1. Android on-device bridge (`modules/nano-bridge`) — only then may Android show "On device", and only as verified on a real device
2. `.glb` upload + validation + Limited mode
3. Voice clone flow
4. Second built-in teacher; lecture style via Remote Config

Non-goals: handwriting or complex-formula on-device OCR (printed textbooks only); full-PDF / whole-book lectures; class management, rosters, grade dashboards; photo-to-3D generation; real-time voice conversion; multiple teachers on stage; iOS-specific adaptation or testing; any copy claiming Android on-device support before the P1 bridge is verified on a real device.

## 8. Platform matrix

| Feature | Web (Chrome) | Android |
|---|---|---|
| Capture / pick page | Camera + file | Camera + gallery |
| Key points + quiz | Real on-device when Nano available, else cloud fallback, badge truthful | P0: cloud, badge "Cloud". P1: on-device on supported real devices |
| Private question | Works when Nano available, else clear error | P0: clear error, no cloud request. P1: works via bridge |
| Private path (image stays on device) | Not supported; UI says cloud recognition is used | ML Kit on-device OCR (P0) |
| Cloud plan + rehearse | Yes | Yes |
| 3D lecture | R3F web | R3F native (`expo-gl`), WebView fallback |
| `.glb` upload + report | Yes (P1) | Yes (P1) |
| Voice recording | Browser | `expo-audio` |
| Offline bookshelf | Yes | Yes |

## 9. Acceptance (testable, check each)

- Web, desktop Chrome with Nano: capture a printed page → key points within ~3 s, badge "On device"; go offline, repeat → key points and quiz still work.
- Web, browser without on-device support: same flow falls back to cloud, badge "Cloud", no error dialogs.
- Android P0: same flow via cloud, badge "Cloud", never "On device". Private question shows the unavailable message and sends no cloud request (verify offline or by traffic inspection).
- Android P1, real Nano device: key points badge "On device" and work in airplane mode; unsupported device falls back to "Cloud" truthfully.
- Private question on any on-device-capable platform: when on-device is unavailable, clear message instead of cloud fallback.
- One wrong quiz answer re-teaches only that segment, not the whole lecture.
- Teacher captures 3 pages → plan + script generated; edit one sentence; rehearsal plays the edited version.
- Upload a viseme-complete `.glb` → report all-pass, can teach. Upload one missing visemes → Limited mode dialog lists the missing targets. Upload a non-`.glb` file → rejected with a reason.
- A 10 s recording is rejected as too short. A 20 s recording with consent unchecked keeps submit disabled.
- After deleting a voice profile, its recording and clone are gone from Storage and Firestore.
- Android evidence is a dev/preview build, not Expo Go. Repo root has `LICENSE`; README covers run steps, both platforms, hybrid table and honesty rules; the router's Firebase AI Logic call sites are findable in code.

## 10. Demo video outline (≤3 min, both platforms on screen)

- Hook + capture a printed page on Android (badge shown as-is).
- Web on desktop Chrome: on-device key points, close-up of the "On device" badge; offline quiz.
- 3D lecture with highlight sync; one deliberate wrong answer, single-segment re-teach.
- Teacher mode on Web: 3 pages → plan, edit one sentence, rehearse the edited version.
- Swap in the uploaded model + cloned voice, same script, ~10 s. If the P1 Android bridge works, add a short real-device "On device" shot here.
- Closing architecture slide: what runs on-device, what runs in cloud, where data lives; state plainly that Web on-device runs via Chrome and Android on-device via the local ML Kit bridge.

Submission description (starting draft):

> PageTeacher turns a photo of any printed textbook page into a lesson taught by a 3D teacher — in your own teacher's voice and likeness. Students snap a page and get instant key points and a quiz, then watch the teacher explain the page and re-teach only the parts they got wrong. Teachers snap a chapter and get a lesson plan and a full script they can edit, then hear their 3D teacher rehearse it before class. PageTeacher is one Expo (React Native + TypeScript) codebase for Web and Android, built on Firebase AI Logic. On Web (desktop Chrome), short private tasks such as summaries, keywords and quizzes run on-device with Gemini Nano through Firebase AI Logic hybrid inference, with an On device / Cloud badge read from the SDK's inference source on every result; image understanding, multi-page lesson plans and script generation run in the cloud. On Android, the same app routes through Firebase AI Logic in the cloud, with on-device inference bridged through a local Expo module over the ML Kit GenAI Prompt API where the device supports Gemini Nano. Users can upload a `.glb` teacher model (validated for lip-sync morph targets before it can teach) and clone a voice from a short consented recording.

## 11. Claude Code stage prompts (use in order, one at a time, next only after acceptance passes)

1. Scaffold: Expo Router + TypeScript project; Firebase (anonymous Auth, App Check debug, Firestore, Storage, Remote Config); development build config. Implement AiRouter (§4) for all platform files: on Web run one `PREFER_ON_DEVICE` summary via `firebase/ai` and show the badge; on Android run one cloud call via React Native Firebase and show a "Cloud" badge. Stop and report.
2. Capture loop: capture/pick image, Android ML Kit on-device OCR, cloud vision extraction, key points + 3-question quiz, bookshelf + offline cache. All badges from AiRouter results. Verify against §9, first four items.
3. 3D lecture: Teacher3D (R3F on both platforms, built-in `.glb`, per-segment audio, lip sync, highlight sync, wrong-answer re-teach). If R3F native fails on device, report first, then use the WebView fallback.
4. Teacher loop: multi-page capture, cloud plan + script generation, script editing, rehearsal playback, Markdown export.
5. P1: first `modules/nano-bridge` over the ML Kit Prompt API wired into the router (done only when verified on a real device), then `.glb` validation + Limited mode, then voice recording + consent gate + `VoiceCloneProvider` with default-TTS fallback.
6. Finish: security rules, README, LICENSE, Non-goals, full end-to-end regression on both platforms. No new features.
