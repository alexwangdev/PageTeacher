# PageTeacher — #BuildHybridAI submission (draft)

> Fill in the bracketed items before submitting. Claims below are limited to what the app does today;
> keep them that way (judges test the hosted link).

**Platform:** Web (desktop Chrome) · **Repo:** [GitHub URL] · **Live app:** [Firebase Hosting URL] · **Video:** [YouTube URL]

## Tagline

Snap a printed page, or type a topic, and get narrated slides that teach it. Short, private work runs on
your device with Gemini Nano; long, multi-page work runs in the cloud, and every result shows where it ran.

## The problem

Students learn from printed textbooks that are often not available as files, and many study offline or on
shared devices where privacy matters. Teachers spend evenings turning a chapter into a lesson plan and a
script. Existing AI tutors expect a PDF upload, a constant connection, and sending everything to a server.

## What it does

- **Learn a page.** Photograph a printed page. Key points and a 3-question quiz appear and are generated
  **on device** when Gemini Nano is available. Then narrated slides explain the page: the spoken bullet lights
  up on the slide and its sentence lights up in the page text. A wrong quiz answer re-teaches **only** the
  slide that question came from.
- **Ask privately.** Ask about the page or the current slide. Tick **Private**, and the question is answered
  only on device; if no local model exists, the app says so and sends nothing.
- **Explain any topic.** Type a topic or question. A tiny search plan runs on device,
  the app pulls the matching Wikipedia articles, and the cloud model writes a 6–12 slide narrated talk.
  Each slide gets a Wikimedia Commons picture with credit. The device's own voice reads it aloud. A quiz
  (on device) checks understanding and replays the slide behind any wrong answer.
- **Prepare a class.** Teachers photograph up to 10 pages; the cloud writes a lesson plan, board notes,
  class questions, homework and a full script. They edit it as plain text, rehearse it as narrated slides
  (exactly the edited text), rewrite it simpler or for exam review, and export Markdown.
- **Works offline.** The bookshelf, lessons and explainers come from Firestore's local cache; on-device AI
  keeps working; cloud steps say they need a connection instead of hanging.

## How it uses Firebase AI Logic hybrid inference

One router (`src/ai/router.web.ts`) is the only AI entry point. It calls `getGenerativeModel` from
`firebase/ai` with an explicit `InferenceMode` per task, and every badge is filled from the response's
`inferenceSource`:

| Task | Mode |
|---|---|
| Key points, quiz, question about a page/slide, topic quiz, topic search plan | `PREFER_ON_DEVICE` |
| Private question | `ONLY_ON_DEVICE` |
| Page photo understanding (figures, formulas) | `ONLY_IN_CLOUD` |
| Slide lectures, chapter lesson plan + script, script rewrite, topic slides | `PREFER_IN_CLOUD` |

Beyond picking modes:

- **Structured output on both paths.** Every task requests JSON (cloud `responseJsonSchema`, on-device
  `responseConstraint`), is validated, and is retried once, so raw model text never reaches the UI.
- **Fits the on-device budget.** Long pages are split into segments that fit the on-device context, and
  only the relevant segment is sent.
- **Private means private.** The SDK would send ONLY_ON_DEVICE requests to the cloud on browsers without the
  Prompt API; the router refuses them before any request, so Private questions never leave the device.
- **Abuse limits.** App Check is enforced with single-use tokens, a per-user quota is set on the Firebase AI
  Logic API, and the app limits each device to 12 AI requests per minute and 150 per day.
- **`initializeDeviceModel()`** runs from a tap on the On-device setup screen, which also checks Chrome
  version, Prompt API presence and model availability, and runs an `ONLY_ON_DEVICE` test prompt.
- **AI activity screen.** A live log of every request: task, requested mode, where it actually ran,
  latency and routing reason. This is the hybrid behaviour made visible.

Other Firebase products: **App Check** (reCAPTCHA Enterprise; debug token in development), **Anonymous
Authentication**, **Firestore** with persistent local cache and owner-only security rules shipped in the
repo, **Remote Config** (lecture style), and **Hosting**.

## Built with

Expo (React Native + TypeScript) and Expo Router, Firebase JS SDK (`firebase/ai`, Auth, App Check,
Firestore, Remote Config), Chrome Prompt API (Gemini Nano) through Firebase AI Logic, Web Speech API,
Wikipedia and Wikimedia Commons APIs. The same codebase builds for Android through React Native Firebase.
On Android, AI is cloud-only in this version and is always badged "Cloud".

## Honest limits

- On Android, `@react-native-firebase/ai` has no hybrid mode, so every result is cloud and labelled so.
  The Android build has not been tested on a device for this submission.
- Narration uses the system voice; quality depends on the voices installed on the device.

## What's next

An Android on-device bridge (Gemini Nano through ML Kit GenAI), per-slide pictures chosen with image
understanding, and classroom sharing of explainers.
