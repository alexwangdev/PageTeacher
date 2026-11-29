# Demo video script (≤ 3:00, English)

Record on desktop Chrome with Gemini Nano **available** (check the On-device setup screen first), at 1080p.
Keep the AI activity screen in a second tab. Captions in English.

| Time | Screen | Voice-over |
|---|---|---|
| 0:00–0:15 | Home: tagline, "Hybrid AI on this device: On-device ready", counters at 0 | "Students learn from printed books, often offline. PageTeacher turns any page, or any topic, into a narrated lesson, using Gemini Nano on your device when it can and the cloud when it must." |
| 0:15–0:45 | Capture a printed page → key points with **On device** badge → quiz **On device** | "I photograph a page. The cloud reads the photo, figures and formulas included. Key points and the quiz are written on this laptop by Gemini Nano. Look at the badge." |
| 0:45–1:05 | Turn Wi-Fi off. Banner appears. Ask a **Private** question → answer **On device**. Try a cloud step → clear message | "Offline, the private question still gets an answer, and it never leaves the device. Cloud steps say they need a connection instead of hanging." |
| 1:05–1:40 | Wi-Fi on. Start the lesson: narrated slides, bullet highlight, page sentence highlight. Answer a quiz question wrong → only that slide replays | "Narrated slides explain the page with the device's own voice. A wrong answer re-teaches only the slide it came from." |
| 1:40–2:15 | Explain a topic: type "How does HTTPS keep a connection private?" → progress steps → illustrated slides playing → Sources card | "Now any topic. The search plan runs on device, the app pulls Wikipedia articles, and the cloud writes an illustrated talk with credited pictures." |
| 2:15–2:35 | Type a Chinese topic, then open AI activity: "zh-CN is not supported by the on-device model; sent to the cloud" | "Gemini Nano doesn't speak Chinese yet, so the router sends that work to the cloud and says why. Every call is logged: what we asked for, where it ran, how long it took." |
| 2:35–2:55 | Teacher mode: 3 pages → lesson plan + script (Cloud) → edit one sentence → Rehearse plays the edited line → Export Markdown | "Teachers get a full lesson plan and script from a chapter, edit it, rehearse it and export it." |
| 2:55–3:00 | Architecture slide: on device vs cloud, Firestore, App Check | "One Firebase AI Logic SDK: on device when it can, cloud when it must." |

Before recording: clear AI activity, pre-print the page, check `chrome://on-device-internals`, and make
sure the Chinese and English system voices are installed.
