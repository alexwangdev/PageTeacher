"""English voiceover with the local Kokoro model (F:/Voice/tts-bench/models/kokoro-zh, English voices).

    F:/Voice/tts-bench/kokoro-venv/Scripts/python.exe tts.py lines.json out_dir [voice]

lines.json: {"id": "text", ...}. Writes out_dir/<id>.wav (24 kHz) and prints durations.
"""
import json
import os
import sys

import numpy as np
import soundfile as sf
import torch
from kokoro import KModel, KPipeline

REPO = "hexgrad/Kokoro-82M-v1.1-zh"
LOCAL = "F:/Voice/tts-bench/models/kokoro-zh"

lines = json.load(open(sys.argv[1], encoding="utf8"))
out = sys.argv[2]
voice = sys.argv[3] if len(sys.argv) > 3 else "af_sol"
os.makedirs(out, exist_ok=True)

dev = "cuda" if torch.cuda.is_available() else "cpu"
model = KModel(repo_id=REPO, config=f"{LOCAL}/config.json", model=f"{LOCAL}/kokoro-v1_1-zh.pth").to(dev).eval()
en = KPipeline(lang_code="a", repo_id=REPO, model=model)
vpath = f"{LOCAL}/voices/{voice}.pt"

durations = {}
for key, text in lines.items():
    audio = np.concatenate([r.audio.cpu().numpy() for r in en(text, voice=vpath, speed=1.0)])
    # 0.25 s of silence at the end so lines don't run into each other
    audio = np.concatenate([audio, np.zeros(6000, dtype=audio.dtype)])
    sf.write(os.path.join(out, f"{key}.wav"), audio, 24000)
    durations[key] = round(len(audio) / 24000, 2)
    print(f"{key}: {durations[key]}s")
json.dump(durations, open(os.path.join(out, "durations.json"), "w"), indent=1)
