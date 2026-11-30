"""Record the web part of the demo on the live site with a real Edge window.

    F:/Voice/.tools/Scripts/python.exe record_web.py <out_dir>

Frames come from the Chrome DevTools screencast (each JPEG is saved with its timestamp), so the
assembler can show real motion and drop every AI wait exactly. timeline.json lists:
  ["seg", name, t]  - segment starts (ends at the next "seg" or "end")
  ["cut", "start"|"end", t] - wall time to remove (waiting on the network / model)
"""
import base64
import json
import os
import re
import sys
import time

from playwright.sync_api import sync_playwright

URL = "http://localhost:8082"  # dev build: App Check via the registered debug token
OUT = sys.argv[1]
FR = os.path.join(OUT, "frames")
os.makedirs(FR, exist_ok=True)

PAGES = [
    ("5.1 Photosynthesis", [
        "Plants make their own food through photosynthesis. In the chloroplasts of leaf cells, the green pigment chlorophyll absorbs light energy from the Sun.",
        "The plant takes in carbon dioxide from the air through tiny pores called stomata, and water from the soil through its roots.",
        "Using the absorbed light energy, the plant converts carbon dioxide and water into glucose and oxygen. Oxygen is released into the air as a by-product."]),
    ("5.2 Factors Affecting Photosynthesis", [
        "The rate of photosynthesis depends on light intensity, carbon dioxide concentration and temperature.",
        "When one factor is in short supply it limits the rate, even if the other factors are plentiful. This is called a limiting factor.",
        "Enzymes control the reactions of photosynthesis, so a temperature that is too high damages the enzymes and the rate falls."]),
    ("5.3 Uses of Glucose", [
        "Plants use the glucose made in photosynthesis in several ways. Some glucose is used in respiration to release energy for the cell.",
        "Glucose can be converted into starch for storage, because starch is insoluble and does not affect the water balance of cells.",
        "Plants also use glucose to make cellulose for strong cell walls, and combine it with nitrate ions from the soil to make proteins."]),
]

timeline = []
frames = []


def mark(*a):
    timeline.append([*a, time.time()])


def save():
    json.dump({"frames": frames, "timeline": timeline}, open(os.path.join(OUT, "timeline.json"), "w"), indent=0)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(
            channel="msedge",
            headless=False,
            args=["--disable-blink-features=AutomationControlled", "--mute-audio", "--window-size=1060,700"],
        )
        ctx = browser.new_context(viewport={"width": 1024, "height": 576}, device_scale_factor=1.25)
        ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=URL)

        # Printed-page photos for the teacher segment, rendered before recording starts.
        shots = []
        rp = ctx.new_page()
        for i, (title, paras) in enumerate(PAGES):
            html = "<body style='margin:0;background:#fdfcf8;font-family:Georgia;width:900px;padding:60px 70px;box-sizing:border-box'>" \
                   f"<h1 style='font-size:34px'>{title}</h1>" + "".join(f"<p style='font-size:22px;line-height:1.6'>{t}</p>" for t in paras) + \
                   f"<p style='text-align:center;color:#555;margin-top:40px'>{88 + i}</p></body>"
            rp.set_viewport_size({"width": 900, "height": 1150})
            rp.set_content(html)
            path = os.path.join(OUT, f"page{i + 1}.png")
            rp.screenshot(path=path, full_page=True)
            shots.append(path)
        rp.close()

        page = ctx.new_page()
        # Expo's dev build draws a tools badge next to the app root and re-adds it; keep it hidden.
        page.add_init_script("""setInterval(() => { if (!document.body) return; for (const n of document.body.children)
          if (n.id !== 'root' && n.tagName !== 'SCRIPT') n.style.setProperty('display', 'none', 'important'); }, 50)""")
        cdp = ctx.new_cdp_session(page)

        def on_frame(ev):
            n = len(frames) + 1
            fn = f"{n:06d}.jpg"
            open(os.path.join(FR, fn), "wb").write(base64.b64decode(ev["data"]))
            frames.append([fn, ev["metadata"]["timestamp"]])
            try:
                cdp.send("Page.screencastFrameAck", {"sessionId": ev["sessionId"]})
            except Exception:
                pass

        cdp.on("Page.screencastFrame", on_frame)

        def btn(label, exact=True):
            pat = re.compile(rf"^\s*{re.escape(label)}\s*$") if exact else re.compile(re.escape(label))
            return page.locator("[role=button]:visible", has_text=pat).last

        def wait_for(pred, timeout=120, cut=True, label=""):
            if cut:
                mark("cut", "start")
            t0 = time.time()
            while time.time() - t0 < timeout:
                try:
                    if pred():
                        break
                except Exception:
                    pass
                page.wait_for_timeout(300)
            else:
                print("TIMEOUT waiting", label, file=sys.stderr)
            if cut:
                page.wait_for_timeout(400)  # let the result render before cutting back in
                mark("cut", "end")

        body = lambda: page.inner_text("body")

        def scroll(dy, steps=12):
            page.mouse.move(512, 330)
            for _ in range(steps):
                page.mouse.wheel(0, dy / steps)
                page.wait_for_timeout(35)

        def goto_in_app(path):
            page.evaluate(f"history.pushState({{}}, '', '{path}'); window.dispatchEvent(new PopStateEvent('popstate', {{state: {{}}}}))")

        page.goto(URL + "/", timeout=240000)
        cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 88, "maxWidth": 1280, "maxHeight": 720})
        mark("cut", "start")
        wait_for(lambda: btn("Try a sample page").get_attribute("aria-disabled") != "true", cut=False)
        page.wait_for_timeout(600)
        mark("cut", "end")

        # 01 hook: home
        mark("seg", "01_hook")
        page.wait_for_timeout(2500)
        scroll(260)
        page.wait_for_timeout(2000)
        scroll(-260)
        page.wait_for_timeout(1500)

        # 02 sample page -> key points + quiz with badges
        mark("seg", "02_sample")
        btn("Try a sample page").click()
        wait_for(lambda: re.search(r"Quiz\n(Cloud|On device)", body()))
        page.wait_for_timeout(1200)
        scroll(300)
        page.wait_for_timeout(2500)
        scroll(420)
        page.wait_for_timeout(2500)

        # 03 lesson playback
        mark("seg", "03_lesson")
        scroll(-2000, 6)
        btn("Start the lesson").click()
        wait_for(lambda: btn("Play").count() and btn("Play").is_visible())
        btn("Play").click()
        scroll(-3000, 6)
        page.wait_for_timeout(5000)
        # the sentence being explained, highlighted in the page text
        page.locator("[aria-label='Currently explained']:visible").last.evaluate("e => e.scrollIntoView({behavior: 'smooth', block: 'center'})")
        page.wait_for_timeout(4500)

        # 04 versions: simpler
        mark("seg", "04_versions")
        btn("Pause").click()
        btn("Simpler").evaluate("e => e.scrollIntoView({block: 'center'})")
        page.wait_for_timeout(900)
        btn("Simpler").click()
        page.wait_for_timeout(700)
        wait_for(lambda: re.search(r"Exam review\n(Cloud|On device)", body()))
        page.wait_for_timeout(900)
        btn("Play").click()
        scroll(-3000, 6)
        page.wait_for_timeout(3500)

        # jump to the last slide so the lecture ends and the quiz opens (cut)
        mark("cut", "start")
        for _ in range(6):
            nxt = btn("Next ▶")
            if nxt.get_attribute("aria-disabled") == "true":
                break
            nxt.click()
            page.wait_for_timeout(300)
        page.locator("[aria-label='Speed 1.5x']:visible").last.click()
        wait_for(lambda: "Check your understanding" in body(), timeout=150, cut=False)
        page.wait_for_timeout(500)
        mark("cut", "end")

        # 05 wrong answer -> re-teach only that slide
        mark("seg", "05_reteach")
        page.locator("text=Check your understanding").scroll_into_view_if_needed()
        page.wait_for_timeout(1200)
        wrong = False
        for qi in range(3):
            # option 0 of each question in turn until one is wrong
            opts = page.locator("[role=radio]:visible")
            idx = None
            texts = [opts.nth(k).inner_text().strip() for k in range(opts.count())]
            # skip Student/Teacher radios from the home screen kept in the stack
            choices = [k for k, t in enumerate(texts) if t not in ("Student", "Teacher")]
            idx = choices[qi * 4]
            opts.nth(idx).click()
            page.wait_for_timeout(600)
            if len(re.findall(r"Not quite\.", body())) > 0:
                wrong = True
                break
        print("wrong answer found:", wrong)
        page.wait_for_timeout(800)
        scroll(-2500, 8)
        page.wait_for_timeout(4500)

        # 06 private question on this slide (no local model on this machine -> refused, nothing sent)
        mark("seg", "06_private")
        btn("Pause").click() if btn("Pause").count() else None
        box = page.locator("[aria-label='Ask about this slide']:visible").last
        box.scroll_into_view_if_needed()
        box.click()
        page.keyboard.type("Why does the vapour rise?", delay=35)
        page.locator("[role=checkbox]:visible").last.click()
        btn("Ask").click()
        wait_for(lambda: "Nothing was sent to the cloud" in body() or "Private mode" in body(), timeout=60)
        page.wait_for_timeout(3000)

        # 07 review: mistakes + flashcards
        mark("seg", "07_review")
        goto_in_app("/review")
        wait_for(lambda: re.search(r"Mistakes \(\d+\)", body()) and "Loading" not in body(), timeout=30)
        page.wait_for_timeout(1800)
        page.locator("[role=tab]:visible", has_text="Flashcards").last.click()
        page.wait_for_timeout(1500)
        page.locator("[aria-label='Show the answer side']:visible").last.click()
        page.wait_for_timeout(1800)
        btn("Next ▶").click()
        page.wait_for_timeout(1200)

        # 08 topic explainer
        mark("seg", "08_topic")
        goto_in_app("/")
        page.wait_for_timeout(800)
        btn("Try a sample topic").click()
        page.wait_for_timeout(2500)  # keep the first step labels on screen
        wait_for(lambda: "/explain/" in page.url and btn("Play").count() > 0)
        page.wait_for_timeout(1500)
        for _ in range(7):
            if page.locator("img[src*='wikimedia']").count():
                break
            btn("Next ▶").click()
            page.wait_for_timeout(500)
        scroll(-3000, 6)
        page.wait_for_timeout(4000)
        page.locator("text=Wikipedia articles used").scroll_into_view_if_needed()
        page.wait_for_timeout(2500)

        # 09 AI activity: every request, requested mode vs where it ran
        mark("seg", "09_activity")
        goto_in_app("/settings")
        page.wait_for_timeout(2200)
        btn("AI activity").click()
        page.wait_for_timeout(3000)
        scroll(300)
        page.wait_for_timeout(3500)
        scroll(300)
        page.wait_for_timeout(3000)

        # 10 teacher mode
        mark("seg", "10_teacher")
        goto_in_app("/")
        page.wait_for_timeout(600)
        page.locator("[role=radio]:visible", has_text="Teacher").first.click()
        page.wait_for_timeout(800)
        page.locator("[role=button][aria-label^='New chapter lesson']:visible").last.click()
        page.wait_for_timeout(1000)
        with page.expect_file_chooser() as fc:
            btn("Choose images").click()
        fc.value.set_files(shots)
        page.wait_for_timeout(1800)
        btn("Read 3 pages and write the lesson").click()
        page.wait_for_timeout(1500)
        wait_for(lambda: "/teacher/edit/" in page.url and "Lesson plan" in body(), timeout=180)
        page.wait_for_timeout(1500)
        scroll(500)
        page.wait_for_timeout(1500)
        ta = page.locator("textarea[aria-label='Segment 1 script']:visible").last
        ta.scroll_into_view_if_needed()
        ta.click()
        page.keyboard.press("Control+Home")
        page.keyboard.type("Good morning, class nine B. ", delay=30)
        page.wait_for_timeout(1200)
        btn("Play").scroll_into_view_if_needed()
        page.wait_for_timeout(800)
        btn("Play").click()
        page.wait_for_timeout(4000)
        btn("Pause").click()
        btn("Copy Markdown").scroll_into_view_if_needed()
        btn("Copy Markdown").click()
        page.wait_for_timeout(2000)

        mark("end")
        page.wait_for_timeout(500)
        cdp.send("Page.stopScreencast")
        print("frames:", len(frames))
        ctx.close()
        browser.close()


try:
    main()
finally:
    save()
