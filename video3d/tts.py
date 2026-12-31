"""台本 → ナレーション（VOICEVOX）と、すべての動き・字幕の時刻。

usage: python3 tts.py <slug>     videos/<slug>/script.json → videos/<slug>/out/{vo*.wav, timed.json}

動きの時刻は台本の "on" で決まる:  "on": "ピーナッツ" … その言葉を読み始めた瞬間 / "on": 1.5 … 場面の頭からの秒
"wait": 0.3 を足すと、その秒数だけ遅らせる。
"""
import hashlib, json, os, subprocess, sys, urllib.parse, urllib.request
import budoux

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
URL = os.environ.get("VOICEVOX_URL", "http://localhost:50021")
_op = urllib.request.build_opener(urllib.request.ProxyHandler({}))
_bx = budoux.load_default_japanese_parser()
PAD = {"hook": 0.35, "cite": 1.6, "outro": 1.4}
LEAD = 0.05  # 声の前の無音


def post(path, body=None):
    r = urllib.request.Request(URL + path, data=body, method="POST", headers={"Content-Type": "application/json"})
    return _op.open(r, timeout=120).read()


DRAFT = os.environ.get("DRAFT") == "1"  # 声なしの下書き（VOICEVOX が無い所で、絵と動きだけ確かめる）
STYLE_VOICE = os.environ.get("TTS_BACKEND", "style-bert-vits2") == "style-bert-vits2"


def query(text, spk):
    if DRAFT or STYLE_VOICE:  # 概算時刻を実際の音声の長さに合わせる
        return {"accent_phrases": [{"moras": [{"vowel_length": 0.35 if c in "、。？！" else 0.135}]} for c in text]}
    return json.loads(post(f"/audio_query?speaker={spk}&text=" + urllib.parse.quote(text)))


def length(q, speed):
    """読み上げの長さ（秒）"""
    t = 0
    for p in q["accent_phrases"]:
        for m in p["moras"] + ([p["pause_mora"]] if p.get("pause_mora") else []):
            t += (m.get("consonant_length") or 0) + m["vowel_length"]
    return t / speed


def when(say, idx, spk, speed, dur, total):
    """say の idx 文字目を読み始める時刻（声の頭から）。前半だけを読ませた長さで測り、全体の長さに合わせる"""
    if idx <= 0:
        return LEAD
    return LEAD + min(0.98, length(query(say[:idx], spk), speed) / max(total, 1e-6)) * (dur - LEAD)


def pages(say, maxc=15, answer=None):
    """字幕を文節で区切り、1枚 maxc 文字までにまとめる → [(始まりの文字位置, 文)]"""
    out, cur, start, pos = [], "", 0, 0
    for seg in _bx.parse(say):
        if cur and (len((cur + seg).rstrip("、。")) > maxc or (cur[-1] == "、" and len(cur) >= 7)):
            out.append((start, cur)); cur, start = "", pos
        cur += seg; pos += len(seg)
        if seg[-1] in "。？！":
            out.append((start, cur)); cur, start = "", pos
    if cur:
        out.append((start, cur))
    # 1〜3文字だけの切れ端は前とまとめる
    res = []
    for s, c in out:
        if res and len(c.rstrip("、。")) <= 3 and res[-1][1][-1] not in "。？！":
            res[-1] = (res[-1][0], res[-1][1] + c)
        else:
            res.append((s, c))
    if answer:  # 答えは、言う瞬間まで字幕に出さない
        cut = []
        for s, c in res:
            j = c.find(answer)
            cut += [(s, c[:j]), (s + j, c[j:])] if j > 0 else [(s, c)]
        res = cut
    return [(s, c.rstrip("。").rstrip("、").replace("、", "\u2002")) for s, c in res]


def main(slug):
    d = f"{ROOT}/videos/{slug}"
    out = f"{d}/out"
    os.makedirs(f"{out}/cache", exist_ok=True)
    sp = json.load(open(f"{d}/script.json", encoding="utf-8"))
    cfg = json.load(open(f"{ROOT}/settings.json", encoding="utf-8"))
    v = {**cfg["voice"], **sp.get("voice", {})}
    scenes = list(sp["scenes"])
    cit = sp["citation"]
    scenes.append({"id": "cite", "say": cit["say"], "keep": True, **({"yomi": cit["yomi"]} if "yomi" in cit else {})})
    o = {**cfg["outro"], **sp.get("outro", {})}
    scenes.append({"id": "outro", "say": o["say"], "head": o["head"], "hl": len(o["head"]) - 1, "keep": True})
    t, timed = 0.0, []
    for i, s in enumerate(scenes):
        text = s.get("yomi", s["say"])
        speed = s.get("speed", v["speed"])
        q = query(text, v["speaker"])
        total = length(q, speed)
        q.update(speedScale=speed, prePhonemeLength=LEAD * speed, postPhonemeLength=0.08)
        if s["id"] == "hook":
            q["intonationScale"] = 1.15
        style = s.get("voice_style", v.get("style", "Happy"))
        weight = s.get("voice_weight", v.get("style_weight", 1.35))
        key = hashlib.sha256(json.dumps([DRAFT, STYLE_VOICE, v["speaker"], text, q, style, weight], ensure_ascii=False).encode()).hexdigest()[:24]
        c = f"{out}/cache/{key}.wav"
        if not os.path.exists(c):
            if DRAFT:
                subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", f"{total + 0.15:.3f}", c], check=True)
            elif STYLE_VOICE:
                from style_voice import synthesize
                synthesize(text, c, speed=speed, style=style, weight=weight)
            else:
                open(c, "wb").write(post(f"/synthesis?speaker={v['speaker']}", json.dumps(q).encode()))
        open(f"{out}/vo{i}.wav", "wb").write(open(c, "rb").read())
        dur = float(subprocess.check_output(["ffprobe", "-v", "0", "-show_entries", "format=duration", "-of", "csv=p=0", c]))

        def at(on):
            if isinstance(on, (int, float)):
                return float(on)
            j = s["say"].find(on)
            if "yomi" in s:
                k = s["yomi"].find(on)
                if k >= 0:
                    return when(s["yomi"], k, v["speaker"], speed, dur, total)
                if j < 0:
                    raise SystemExit(f"場面「{s['id']}」: 言葉「{on}」がナレーションにありません")
                return LEAD + (dur - LEAD) * j / len(s["say"])
            if j < 0:
                raise SystemExit(f"場面「{s['id']}」: 言葉「{on}」がナレーションにありません")
            return when(s["say"], j, v["speaker"], speed, dur, total)

        acts = [dict(a, t=round(t + at(a.get("on", 0)) + a.get("wait", 0), 3)) for a in s.get("acts", [])]
        ln = dur + s.get("pad", PAD.get(s["id"], 0.2))
        for a in acts:  # カウントダウンの秒数は、場面の長さに自動で足す
            if a["do"] == "count":
                a["t"] = max(a["t"], round(t + dur, 3)) if "on" not in a else a["t"]
                ln = max(ln, a["t"] - t + a.get("sec", 3) + 0.1)
        def cap_at(j):
            if "yomi" in s:  # 読みを変えた場面は、文字数の割合で合わせる
                return LEAD + (dur - LEAD) * j / len(s["say"])
            return when(s["say"], j, v["speaker"], speed, dur, total)

        caps = [{"t": round(t + cap_at(j), 3), "text": c} for j, c in pages(s["say"], answer=sp.get("answer"))]
        e = {k: x for k, x in s.items() if k != "acts"}
        if "hlOn" in s:
            e["hlAt"] = round(at(s["hlOn"]), 3)
        e.update(start=round(t, 3), dur=round(dur, 3), len=round(ln, 3), acts=sorted(acts, key=lambda a: a["t"]), caps=caps)
        timed.append(e)
        t += ln
    credit = "Style-Bert-VITS2 / jvnv-M2-jp (JVNV, CC BY-SA 4.0)" if STYLE_VOICE else f"VOICEVOX:{v['name']}"
    json.dump({"slug": slug, "total": round(t, 3), "credit": credit, "citation": cit, "button": o["button"], "accent": cfg["accent"],
               "bgm": sp.get("bgm", cfg["bgm"]), "cast": sp.get("cast", {}), "set": sp.get("set", "stage"), "answer": sp.get("answer"), "scenes": timed},
              open(f"{out}/timed.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{slug}: {t:.1f}秒")
    for s in timed:
        print(f"  {s['start']:6.2f}  {s['id']:<10} {s['len']:.2f}秒  " + " ".join(f"{a['do']}@{a['t'] - s['start']:.1f}" for a in s["acts"]))


if __name__ == "__main__":
    main(sys.argv[1])
