"""BGM と効果音。timed.json の動きに合わせて自動で付ける（外部の音源は使わない）。
usage: python3 sfx.py <timed.json> <out.wav>     BGM は settings.json の "bgm": fun / calm / serious / none"""
import json, sys, wave
import numpy as np

SR = 48000
T = json.load(open(sys.argv[1], encoding="utf-8"))
n = int(SR * (T["total"] + 0.5))
fx, bg = np.zeros(n), np.zeros(n)
rng = np.random.default_rng(1)


def add(x, sig, at, g=1.0):
    i = max(0, int(at * SR)); j = min(n, i + len(sig))
    if j > i:
        x[i:j] += g * sig[: j - i]


def k(d):
    return np.arange(int(d * SR)) / SR


def tone(f, d, r):
    x = k(d); return np.sin(2 * np.pi * f * x) * np.exp(-x / r) * np.minimum(1, x / .004)


def bell(f, d=.5):
    return tone(f, d, d / 4) + .35 * tone(f * 3.0, d, d / 9)


def noise(d, w):
    x = rng.standard_normal(int(d * SR)); return np.convolve(x, np.ones(w) / w, "same") * np.sqrt(w) * .3


def swell(d, w, p=2):
    x = noise(d, w); return x * np.sin(np.pi * np.arange(len(x)) / len(x)) ** p


def pop(at, f=620, g=.2):
    x = k(.14); add(fx, np.sin(2 * np.pi * (f + 1500 * x) * x) * np.exp(-x / .035), at, g)


def plop(at):  # 水に落ちる音
    x = k(.28); add(fx, np.sin(2 * np.pi * (260 + 900 * x) * x) * np.exp(-x / .06), at, .32); add(fx, noise(.3, 12) * np.exp(-k(.3) / .07), at, .12)


for s in T["scenes"][1:]:
    if not s.get("keep"):
        add(fx, swell(.32, 40), s["start"] - .14, .16)
for s in T["scenes"]:
    for a in s["acts"]:
        t, d = a["t"], a["do"]
        if d == "show": pop(t)
        elif d == "label": pop(t, 880, .14)
        elif d == "say": pop(t, 760, .12)
        elif d == "drop":
            pop(t, 520, .15)
            for i in range(a.get("count", 1)): plop(t + a.get("hold", .45) + .42 + i * .14)
        elif d == "reveal":
            add(fx, swell(.5, 30), t - .35, .3)
            for i, f in enumerate([523, 659, 784, 1047]): add(fx, bell(f, 1.1), t + i * .07, .16)
        elif d == "confetti": add(fx, swell(.6, 8), t, .12)
        elif d == "count":
            for i in range(a.get("sec", 3)): add(fx, bell(880, .3), t + i, .2)
        elif d == "bars":
            x = k(.5)
            for i in range(len(a["bars"])): add(fx, np.sin(2 * np.pi * (260 + 420 * x) * x) * np.sin(np.pi * x / .5), t + i * a.get("gap", .9), .1)
        elif d == "walk":
            for b in np.arange(.1, a.get("sec", 1.2), .35): add(fx, noise(.06, 60) * np.exp(-k(.06) / .015), t + b, .35)
        elif d in ("move", "give", "hide", "grid"): add(fx, swell(.3, 25), t, .14)
        elif d == "shake":
            for b in np.arange(0, .5, .1): add(fx, noise(.05, 20) * np.exp(-k(.05) / .012), t + b, .25)

mood = T["bgm"]
if mood != "none":
    BPM = {"fun": 112, "calm": 80, "serious": 72}[mood]
    CH = {"fun": [[60, 64, 67, 71], [57, 60, 64, 67], [65, 69, 72, 76], [67, 71, 74, 77]],
          "calm": [[60, 64, 67, 74], [65, 69, 72, 76], [57, 60, 64, 71], [67, 71, 74, 79]],
          "serious": [[57, 60, 64, 71], [53, 57, 60, 67], [50, 57, 60, 65], [52, 56, 59, 62]]}[mood]
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)
    beat, t, i = 60 / BPM, 0.0, 0
    pat = [0, 2, 1, 3, 2, 1, 3, 2] if mood == "fun" else [0, -1, 2, -1, 1, -1, 3, -1]
    while t < T["total"]:
        c = CH[(i // 8) % 4]; p = pat[i % 8]
        if p >= 0: add(bg, bell(hz(c[p] + (12 if mood == "fun" else 0)), .7 if mood == "fun" else 1.6), t, .1)
        if i % 4 == 0: add(bg, tone(hz(c[0] - 24), .6, .22), t, .22)
        if mood == "fun" and i % 2: add(bg, noise(.04, 2) * np.exp(-k(.04) / .008), t, .05)
        t += beat / 2; i += 1
    bg *= np.minimum(1, (T["total"] + .3 - np.arange(n) / SR) / 1.2).clip(0, 1)
x = np.clip(fx * 1.0 + bg * .55, -1, 1)
w = wave.open(sys.argv[2], "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()
