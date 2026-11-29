"""Short Android clip: Private question refused on a device without an on-device model.
Starts from the Bookshelf screen. Writes raw/android_private.mp4 and prints the hold window."""
import os
import subprocess
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ["MSYS_NO_PATHCONV"] = "1"
ADB = r"F:\android\sdk\platform-tools\adb.exe"
OUT = r"F:\PageTecher\demo-video\raw"


def adb(*a):
    return subprocess.run([ADB, *a], capture_output=True, text=True, encoding="utf8", errors="ignore").stdout


# reuse the text-based helpers
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "record_android.py"), encoding="utf8").read()
exec(src.split("# clean start on Home")[0])  # defines adb, nodes, find, tap_text, scroll_to

tap_text("3.2 The Water Cycle", timeout=20)
time.sleep(3)
scroll_to("Private (answer on this device only, never sent to the cloud)")
adb("shell", "input", "swipe", "540", "1500", "540", "1100", "400")  # leave room below for the message
time.sleep(1)

adb("shell", "rm", "-f", "/sdcard/private.mp4")
rec = subprocess.Popen([ADB, "shell", "screenrecord", "--bit-rate", "8000000", "--time-limit", "60", "/sdcard/private.mp4"])
time.sleep(2.5)
T0 = time.time()
tap_text("Private (answer on this device only, never sent to the cloud)")
time.sleep(0.6)
tap_text("Type a question about this page")
time.sleep(0.8)
adb("shell", "input", "text", "Why")
time.sleep(0.4)
adb("shell", "input", "keyevent", "66")
time.sleep(2)
find("Nothing was sent to the cloud", exact=False, timeout=10)
x, y = find("Nothing was sent to the cloud", exact=False, timeout=3)
if y > 1300:  # keyboard may cover it: scroll it up into view
    adb("shell", "input", "swipe", "540", "1200", "540", "700", "400")
time.sleep(1)
s = round(time.time() - T0, 2)
time.sleep(4)
e = round(time.time() - T0, 2)
adb("shell", "pkill", "-INT", "screenrecord")
rec.wait(timeout=20)
time.sleep(2)
adb("pull", "/sdcard/private.mp4", os.path.join(OUT, "android_private.mp4"))
print({"private": [s, e]})
