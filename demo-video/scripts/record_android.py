"""Record the Android segment on the running emulator, tapping UI elements by their text.

    python record_android.py
Writes raw/android.mp4 and raw/android_marks.json ({name: [start, end]} seconds from recording start).
"""
import json
import os
import re
import subprocess
import time

ADB = r"F:\android\sdk\platform-tools\adb.exe"
OUT = r"F:\PageTecher\demo-video\raw"
os.environ["MSYS_NO_PATHCONV"] = "1"


def adb(*a, check=False):
    return subprocess.run([ADB, *a], capture_output=True, text=True, encoding="utf8", errors="ignore", check=check).stdout


def nodes():
    adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
    xml = adb("shell", "cat", "/sdcard/ui.xml")
    out = []
    for m in re.finditer(r'<node [^>]*?text="([^"]*)"[^>]*?content-desc="([^"]*)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', xml):
        text, desc, x1, y1, x2, y2 = m.groups()
        out.append((text or desc, (int(x1) + int(x2)) // 2, (int(y1) + int(y2)) // 2, int(y1), int(y2)))
    return out


def find(label, exact=True, timeout=15):
    t0 = time.time()
    while time.time() - t0 < timeout:
        for text, x, y, y1, y2 in nodes():
            if (text.strip() == label if exact else label in text) and 250 < y < 2300:
                return x, y
        time.sleep(0.7)
    raise RuntimeError(f"not found: {label}")


def tap_text(label, exact=True, timeout=15):
    x, y = find(label, exact, timeout)
    adb("shell", "input", "tap", str(x), str(y))
    return x, y


def scroll_to(label, exact=True, max_swipes=8):
    for _ in range(max_swipes):
        try:
            return find(label, exact, timeout=1)
        except RuntimeError:
            adb("shell", "input", "swipe", "540", "1800", "540", "900", "500")
            time.sleep(0.8)
    return find(label, exact, timeout=3)


# clean start on Home
adb("shell", "input", "keyevent", "3")
for pkg in ("com.google.android.gm", "com.google.android.youtube", "com.pageteacher.app"):
    adb("shell", "am", "force-stop", pkg)
adb("shell", "am", "start", "-a", "android.intent.action.VIEW", "-d", "pageteacher://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8082")
find("Try a sample page", timeout=60)
time.sleep(2)

adb("shell", "rm", "-f", "/sdcard/demo.mp4")
rec = subprocess.Popen([ADB, "shell", "screenrecord", "--bit-rate", "8000000", "--time-limit", "170", "/sdcard/demo.mp4"])
time.sleep(2.5)
T0 = time.time()
marks = {}
rel = lambda: round(time.time() - T0, 2)

# 1. Home with the "Cloud fallback" card
s = rel(); time.sleep(2)
adb("shell", "input", "swipe", "540", "1700", "540", "1100", "700"); time.sleep(2.5)
marks["home"] = [s, rel()]

# 2. Bookshelf -> saved page: key points + quiz badged Cloud
scroll_to("Bookshelf")
tap_text("Bookshelf"); time.sleep(2.5)
tap_text("3.2 The Water Cycle", timeout=20); time.sleep(3)
s = rel(); time.sleep(3.5)
marks["page"] = [s, rel()]

# 3. Narrated lesson with the system voice
tap_text("Start the lesson"); find("Play", timeout=60); time.sleep(0.5)
tap_text("Play"); time.sleep(1)
s = rel(); time.sleep(5)
marks["lesson"] = [s, rel()]
try:
    tap_text("Pause", timeout=3)
except RuntimeError:
    pass

# 4. Private question: refused, nothing sent
adb("shell", "input", "keyevent", "4"); time.sleep(2)
scroll_to("Private (answer on this device only, never sent to the cloud)")
tap_text("Private (answer on this device only, never sent to the cloud)")
time.sleep(0.5)
tap_text("Type a question about this page")
time.sleep(0.8)
adb("shell", "input", "text", "Why")
time.sleep(0.5)
adb("shell", "input", "keyevent", "66")
time.sleep(2.5)
adb("shell", "input", "keyevent", "4")  # hide keyboard
time.sleep(1)
s = rel(); time.sleep(3.5)
marks["private"] = [s, rel()]

time.sleep(1)
adb("shell", "pkill", "-INT", "screenrecord")
rec.wait(timeout=20)
time.sleep(2)
adb("pull", "/sdcard/demo.mp4", os.path.join(OUT, "android.mp4"))
json.dump(marks, open(os.path.join(OUT, "android_marks.json"), "w"), indent=1)
print(marks)
