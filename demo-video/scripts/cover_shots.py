"""Cover screenshots (1920x1280, 3:2) of the real app into docs/screenshots/.

    F:/Voice/.tools/Scripts/python.exe cover_shots.py <base_url>
"""
import os
import re
import sys

from playwright.sync_api import sync_playwright

URL = sys.argv[1]
OUT = r"F:\PageTecher\docs\screenshots"
os.makedirs(OUT, exist_ok=True)

# The dev build draws Expo's tools badge outside the app root; it is not part of the app.
HIDE_DEV = "() => { for (const n of document.body.children) if (n.id !== 'root' && n.tagName !== 'SCRIPT') n.style.setProperty('display', 'none', 'important'); }"

with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge", headless=False, args=["--mute-audio", "--window-size=1000,800"])
    ctx = b.new_context(viewport={"width": 960, "height": 640}, device_scale_factor=2)
    pg = ctx.new_page()
    pg.add_init_script("setInterval(() => document.body && (" + HIDE_DEV + ")(), 50)")
    body = lambda: pg.inner_text("body")

    def btn(label):
        return pg.locator("[role=button]:visible", has_text=re.compile(rf"^\s*{re.escape(label)}\s*$")).last

    def wait(pred, s=90):
        for _ in range(s * 2):
            try:
                if pred():
                    return
            except Exception:
                pass
            pg.wait_for_timeout(500)
        raise RuntimeError("timed out; page says: " + body()[:300])

    def shot(name):
        pg.evaluate(HIDE_DEV)
        pg.wait_for_timeout(400)
        pg.screenshot(path=os.path.join(OUT, name + ".png"))
        print(name)

    def go(path):
        pg.evaluate(f"history.pushState({{}}, '', '{path}'); window.dispatchEvent(new PopStateEvent('popstate', {{state: {{}}}}))")

    pg.goto(URL + "/", timeout=240000)
    wait(lambda: btn("Try a sample page").get_attribute("aria-disabled") != "true", 120)
    pg.wait_for_timeout(1500)
    shot("01-home")

    btn("Try a sample page").click()
    wait(lambda: re.search(r"Quiz\n(Cloud|On device)", body()))
    shot("02-page-key-points")

    btn("Start the lesson").click()
    wait(lambda: btn("Play").count() and btn("Play").is_visible())
    pg.wait_for_timeout(3000)  # let the picture load
    btn("Play").click()
    wait(lambda: pg.locator("text=▸").count() > 0, 30)
    pg.mouse.move(480, 400)
    pg.mouse.wheel(0, -5000)
    pg.wait_for_timeout(600)
    shot("03-lesson")
    if btn("Pause").count():
        btn("Pause").click()

    go("/explain?topic=How+does+HTTPS+keep+a+connection+private%3F&auto=1")
    wait(lambda: re.search(r"/explain/\w+$", pg.url) and btn("Play").count())
    for _ in range(12):
        if pg.locator("img[src*='wikimedia']:visible").count():
            break
        btn("Next ▶").click()
        pg.wait_for_timeout(600)
    pg.mouse.move(480, 400)
    pg.mouse.wheel(0, -5000)
    pg.wait_for_timeout(3000)
    shot("04-topic-slide")

    go("/activity")
    pg.wait_for_timeout(1500)
    shot("05-ai-activity")
    b.close()
