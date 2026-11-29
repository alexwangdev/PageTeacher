"""Render the closing card (1280x720) to raw/close.png."""
from playwright.sync_api import sync_playwright

HTML = """<!doctype html><html><head><meta charset='utf-8'><style>
*{box-sizing:border-box;margin:0;padding:0}
body{width:1280px;height:720px;background:#0F1724;color:#E8EDF5;font-family:'Segoe UI',sans-serif;padding:56px 72px}
h1{font-size:54px;color:#fff;font-weight:700}
.tag{font-size:24px;color:#9FB3D9;margin:8px 0 34px}
.cols{display:flex;gap:28px}
.col{flex:1;border-radius:16px;padding:22px 26px;border:2px solid #2F4473;background:#16213A}
.col h2{font-size:26px;margin-bottom:12px}
.dev h2{color:#7EE0A8}.cloud h2{color:#8AB4FF}
.col li{font-size:21px;line-height:1.55;list-style:none;color:#DDE6F5}
.col li:before{content:'\\2022  ';color:#FFD166}
.sub{font-size:17px;color:#9FB3D9;margin-top:10px}
.foot{margin-top:30px;font-size:20px;color:#9FB3D9;display:flex;justify-content:space-between}
.foot b{color:#FFD166;font-weight:600}
</style></head><body>
<h1>PageTeacher</h1>
<div class='tag'>One Firebase AI Logic SDK: on device when it can, cloud when it must.</div>
<div class='cols'>
 <div class='col dev'><h2>On device &middot; Gemini Nano in Chrome</h2><ul>
  <li>Key points, quizzes</li><li>Questions about a page or slide</li><li>Private questions (never leave the device)</li><li>Topic search plan</li></ul>
  <div class='sub'>PREFER_ON_DEVICE / ONLY_ON_DEVICE &middot; English, Japanese, Spanish, German, French</div></div>
 <div class='col cloud'><h2>Cloud &middot; Gemini</h2><ul>
  <li>Reading page photos (figures, formulas)</li><li>Narrated slide lectures, lesson versions</li><li>Chapter lesson plans and scripts</li><li>Topic slides from Wikipedia</li></ul>
  <div class='sub'>PREFER_IN_CLOUD / ONLY_IN_CLOUD &middot; fallback when no local model or for Chinese</div></div>
</div>
<div class='foot'><span>App Check &middot; Auth &middot; Firestore (offline cache) &middot; Remote Config &middot; Hosting</span>
<span><b>pageteacher.web.app</b> &nbsp; github.com/alexwangdev/PageTeacher</span></div>
</body></html>"""

with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge")
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    pg.set_content(HTML)
    pg.wait_for_timeout(300)
    pg.screenshot(path=r"F:\PageTecher\demo-video\raw\close.png")
    b.close()
print("ok")
