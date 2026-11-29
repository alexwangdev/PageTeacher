"""Assemble the demo video: real footage per segment (waits removed) + voiceover + burned-in subtitles.

    F:/Voice/.tools/Scripts/python.exe assemble.py
Inputs (demo-video/): script.json, raw/voice/*.wav + durations.json, raw/web/{frames,timeline.json},
raw/android.mp4 (+ android_marks.json), raw/android_private.mp4, raw/close.png.
Output: out/pageteacher-demo.mp4
"""
import bisect
import json
import os
import re
import subprocess

ROOT = r"F:\PageTecher\demo-video"
RAW = os.path.join(ROOT, "raw")
OUT = os.path.join(ROOT, "out")
TMP = os.path.join(RAW, "build")
os.makedirs(OUT, exist_ok=True)
os.makedirs(TMP, exist_ok=True)
FPS = 30
PAD = 0.5          # silence after each voice line, seconds
MAX_SPEED = 2.2    # never speed footage up more than this; trim instead
FONT = "C\\:/Windows/Fonts/segoeui.ttf"

script = json.load(open(os.path.join(ROOT, "script.json"), encoding="utf8"))
vdur = json.load(open(os.path.join(RAW, "voice", "durations.json")))
ORDER = list(script.keys())


def run(args):
    r = subprocess.run(args, capture_output=True, text=True, encoding="utf8", errors="ignore")
    if r.returncode:
        raise RuntimeError(" ".join(args[:6]) + "\n" + r.stderr[-1500:])
    return r.stdout


def target(seg):
    return round(vdur[seg] + PAD, 3)


# ---------- web segments from screencast frames ----------
tl = json.load(open(os.path.join(RAW, "web", "timeline.json")))
frames = sorted(tl["frames"], key=lambda f: f[1])
ftimes = [f[1] for f in frames]
events = tl["timeline"]
cuts, seg_bounds = [], {}
open_cut = None
seg_list = [(e[1], e[2]) for e in events if e[0] == "seg"]
end_t = next((e[1] for e in events if e[0] == "end"), ftimes[-1])
for i, (name, t) in enumerate(seg_list):
    seg_bounds[name] = (t, seg_list[i + 1][1] if i + 1 < len(seg_list) else end_t)
for e in events:
    if e[0] == "cut" and e[1] == "start":
        open_cut = e[2]
    elif e[0] == "cut" and e[1] == "end" and open_cut is not None:
        cuts.append((open_cut, e[2]))
        open_cut = None


def kept_intervals(a, b):
    out, cur = [], a
    for ca, cb in sorted(cuts):
        if cb <= cur or ca >= b:
            continue
        if ca > cur:
            out.append((cur, ca))
        cur = max(cur, cb)
    if cur < b:
        out.append((cur, b))
    return out


def web_clip(seg):
    a, b = seg_bounds[seg]
    ivs = kept_intervals(a, b)
    samples = []  # frame index per output tick (in source time)
    for ia, ib in ivs:
        t = ia
        while t < ib:
            k = max(0, bisect.bisect_right(ftimes, t) - 1)
            samples.append(k)
            t += 1 / FPS
    kept = len(samples) / FPS
    want = target(seg)
    speed = kept / want if kept > want else 1.0
    if speed > MAX_SPEED:
        samples = samples[: int(want * MAX_SPEED * FPS)]
        speed = MAX_SPEED
    step = speed
    picked, x = [], 0.0
    while int(x) < len(samples):
        picked.append(samples[int(x)])
        x += step
    while len(picked) < want * FPS:  # hold the last frame
        picked.append(picked[-1])
    picked = picked[: int(round(want * FPS))]
    # run-length concat list
    lst = os.path.join(TMP, f"{seg}.txt")
    with open(lst, "w") as f:
        run_k, n = picked[0], 0
        for k in picked + [None]:
            if k == run_k:
                n += 1
                continue
            p = os.path.join(RAW, "web", "frames", frames[run_k][0]).replace("\\", "/")
            f.write(f"file '{p}'\nduration {n / FPS:.5f}\n")
            run_k, n = k, 1
        f.write(f"file '{p}'\n")
    out = os.path.join(TMP, f"{seg}.mp4")
    # The dev build shows Expo's tools button (a dark lightning badge) in the bottom-left corner. Cover it with
    # real background pixels copied from just to its right, so the patch always matches the page.
    vf = (f"scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=#F6F7F9,"
          f"split[a][b];[b]crop=74:74:80:646[p];[a][p]overlay=0:646,fps={FPS},format=yuv420p")
    run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst,
         "-filter_complex", vf, "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-t", str(want), out])
    print(f"{seg}: kept {kept:.1f}s -> {want:.1f}s (x{speed:.2f})")
    return out


# ---------- android segment ----------
def android_clip(seg):
    marks = json.load(open(os.path.join(RAW, "android_marks.json")))
    dur_main = float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", os.path.join(RAW, "android.mp4")]))
    stop = marks["private"][1] + 1.0
    off = dur_main - stop  # recording-start offset
    parts = [("android.mp4", marks[k][0] + off, marks[k][1] + off) for k in ("home", "page", "lesson")]
    dur_priv = float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", os.path.join(RAW, "android_private.mp4")]))
    parts.append(("android_private.mp4", max(0, dur_priv - 4.4), dur_priv - 0.2))
    kept = sum(max(0, b - max(0, a)) for _, a, b in parts)
    want = target(seg)
    speed = max(1.0, kept / want)
    inputs, chains = [], []
    for i, (fn, a, b) in enumerate(parts):
        inputs += ["-ss", f"{max(0, a):.2f}", "-to", f"{b:.2f}", "-i", os.path.join(RAW, fn)]
        chains.append(f"[{i}:v]setpts=(PTS-STARTPTS)/{speed:.4f},fps={FPS},scale=-2:660[v{i}]")
    concat = "".join(f"[v{i}]" for i in range(len(parts))) + f"concat=n={len(parts)}:v=1:a=0[ph]"
    stage = (
        f"color=c=#0F1724:s=1280x720:r={FPS}:d={want}[bg];"
        f"[bg][ph]overlay=x=640:y=(H-h)/2:shortest=0,"
        f"drawtext=fontfile='{FONT}':text='Android':x=90:y=250:fontsize=54:fontcolor=white,"
        f"drawtext=fontfile='{FONT}':text='Same Expo codebase':x=92:y=325:fontsize=28:fontcolor=#9FB3D9,"
        f"drawtext=fontfile='{FONT}':text='React Native Firebase AI = cloud only':x=92:y=370:fontsize=28:fontcolor=#9FB3D9,"
        f"drawtext=fontfile='{FONT}':text='Every result badged Cloud':x=92:y=415:fontsize=28:fontcolor=#FFD166,"
        f"tpad=stop_mode=clone:stop_duration={want},format=yuv420p[out]"
    )
    out = os.path.join(TMP, f"{seg}.mp4")
    run(["ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", ";".join(chains) + ";" + concat + ";" + stage,
         "-map", "[out]", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-t", str(want), out])
    print(f"{seg}: android kept {kept:.1f}s -> {want:.1f}s (x{speed:.2f})")
    return out


def still_clip(seg, png):
    want = target(seg)
    out = os.path.join(TMP, f"{seg}.mp4")
    run(["ffmpeg", "-y", "-v", "error", "-loop", "1", "-i", png, "-t", str(want),
         "-vf", f"scale=1280:720,fps={FPS},format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "18", out])
    print(f"{seg}: still {want:.1f}s")
    return out


# ---------- subtitles ----------
def srt_time(t):
    h, r = divmod(t, 3600)
    m, s = divmod(r, 60)
    return f"{int(h):02d}:{int(m):02d}:{int(s):02d},{int(round((s - int(s)) * 1000)):03d}"


def chunks(text, limit=78):
    words, out, cur = text.split(), [], ""
    for w in words:
        if len(cur) + len(w) + 1 > limit and cur:
            out.append(cur)
            cur = w
        else:
            cur = f"{cur} {w}".strip()
        if re.search(r"[.?!:]$", w) and len(cur) > 30:
            out.append(cur)
            cur = ""
    if cur:
        out.append(cur)
    return out


clips, t, srt, n = [], 0.0, [], 0
for seg in ORDER:
    if seg == "11_android":
        clips.append(android_clip(seg))
    elif seg == "12_close":
        clips.append(still_clip(seg, os.path.join(RAW, "close.png")))
    else:
        clips.append(web_clip(seg))
    speech = vdur[seg] - 0.25
    parts = chunks(script[seg])
    total_chars = sum(len(p) for p in parts)
    st = t
    for p in parts:
        d = speech * len(p) / total_chars
        n += 1
        srt.append(f"{n}\n{srt_time(st)} --> {srt_time(st + d)}\n{p}\n")
        st += d
    t += target(seg)
open(os.path.join(TMP, "subs.srt"), "w", encoding="utf8").write("\n".join(srt))

# ---------- audio: each voice line padded to its segment length ----------
alist = os.path.join(TMP, "audio.txt")
with open(alist, "w") as f:
    for seg in ORDER:
        padded = os.path.join(TMP, f"{seg}.wav")
        run(["ffmpeg", "-y", "-v", "error", "-i", os.path.join(RAW, "voice", f"{seg}.wav"), "-af", f"apad=whole_dur={target(seg)}",
             "-ar", "48000", "-ac", "2", padded])
        f.write(f"file '{padded.replace(chr(92), '/')}'\n")
vlist = os.path.join(TMP, "video.txt")
with open(vlist, "w") as f:
    for c in clips:
        f.write(f"file '{c.replace(chr(92), '/')}'\n")

final = os.path.join(OUT, "pageteacher-demo.mp4")
style = "FontName=Segoe UI,FontSize=17,PrimaryColour=&H00FFFFFF,BackColour=&H99000000,BorderStyle=3,Outline=6,Shadow=0,MarginV=18"
os.chdir(TMP)
run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", "video.txt", "-f", "concat", "-safe", "0", "-i", "audio.txt",
     "-vf", f"subtitles=subs.srt:force_style='{style}'", "-c:v", "libx264", "-preset", "slow", "-crf", "20",
     "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", final])
print("total", round(t, 1), "s ->", final)
