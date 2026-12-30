"""できあがりの自動チェック。動画を全部撮る前に、4分の1秒ごとの画面を見て調べる（約1分）。
usage: python3 check.py <slug>     → out/check.md（✗ が1つでもあれば終了コード 1）

✗ 直すまで動画にしない: 2秒以上止まる / 4.5秒以上なにも起きない / 字幕が消えている / 文字どうしの重なり / 文字・物が画面の外 / 答えが先に出ている / 同じ見せ方の連続
"""
import json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def run(slug):
    out = f"{HERE}/../videos/{slug}/out"
    n = min(4, os.cpu_count() or 2)
    ps = [subprocess.Popen(["node", "shot.js", slug, "probe"], cwd=HERE, env={**os.environ, "WORKERS": str(n), "WK": str(k)}) for k in range(n)]
    if any([p.wait() for p in ps]):
        sys.exit("✗ 画面を作れませんでした（上のエラーを直す）")
    parts = [json.load(open(f"{out}/probe-{k}.json")) for k in range(n)]
    for k in range(n):
        os.remove(f"{out}/probe-{k}.json")
    return parts[0]["info"], [s for p in parts for s in p["samples"]]


def spans(flags, step=0.25):
    """[(時刻, 真偽)] → 真が続いた (始まり, 長さ)"""
    res, st = [], None
    for t, f in flags + [(flags[-1][0] + step, False)]:
        if f and st is None:
            st = t
        elif not f and st is not None:
            res.append((st, t - st)); st = None
    return res


def check(slug):
    T = json.load(open(f"{HERE}/../videos/{slug}/out/timed.json", encoding="utf-8"))
    info, S = run(slug)
    at = lambda t: next((s["id"] for s in reversed(T["scenes"]) if t >= s["start"]), "?")
    bad = []
    body = [s for s in S if s["scene"] not in ("cite", "outro")]
    end = body[-1]["t"] + 0.25
    # 1. 止まっている時間
    still = []
    for a, b in zip(body, body[1:]):
        d = sum(abs(x - y) for x, y in zip(a["gray"], b["gray"])) / len(a["gray"])
        still.append((a["t"], d < 0.12))
    bad += [f"{t:.1f}秒「{at(t)}」: 画面が {d:.1f}秒 止まっています" for t, d in spans(still) if d >= 2]
    # 2. なにも起きない時間（カメラがゆっくり動くだけ、はスライドショーに見える）
    ev = sorted({0.0, end, *[e["t"] for e in info["events"] if e["t"] < end]})
    bad += [f"{a:.1f}秒「{at(a)}」: {b - a:.1f}秒 新しい動きがありません（動きかカットを足す）" for a, b in zip(ev, ev[1:]) if b - a > 4.5]
    # 3. 字幕が消えている
    bad += [f"{t:.1f}秒「{at(t)}」: 字幕が {d:.1f}秒 消えています" for t, d in spans([(s["t"], not s["cap"] and not s["count"]) for s in body]) if d >= 0.5]
    # 4. 重なり・はみ出し（0.5秒以上続くものだけ）
    hit = {}
    for s in S:
        R = s["rects"]
        for i, a in enumerate(R):
            if a.get("face"):
                pass
            elif a["x"] < 0 or a["y"] < 0 or a["x"] + a["w"] > 1080 or a["y"] + a["h"] > 1920:
                hit.setdefault(f"{a['n']}が画面からはみ出しています", []).append(s["t"])
            for b in R[i + 1:]:
                w = min(a["x"] + a["w"], b["x"] + b["w"]) - max(a["x"], b["x"]); h = min(a["y"] + a["h"], b["y"] + b["h"]) - max(a["y"], b["y"])
                if w > 8 and h > 8 and not (a.get("face") and b.get("face")):
                    hit.setdefault(f"{a['n']}と{b['n']}が重なっています", []).append(s["t"])
        for o in s["off"] if s["scene"] not in ("cite", "outro") else []:
            hit.setdefault(f"「{o}」が画面の端で切れています（at か cam を変える）", []).append(s["t"])
    bad += [f"{t[0]:.1f}秒「{at(t[0])}」: {k}" for k, t in hit.items() if len(t) >= 3]
    # 5. 答えが先に出ていないか（見出し・ラベル・字幕）
    ans = T.get("answer")
    if ans:
        said = next((s["start"] + s.get("hlAt", 0) for s in T["scenes"] if "hlAt" in s and any(ans in h for h in s.get("head", []))), None)
        said = said if said is not None else next((s["start"] for s in T["scenes"] if ans in s["say"]), None)
        if said is None:
            bad.append(f"答え「{ans}」がどの場面にも出てきません")
        else:
            early = [s["t"] for s in S if s["t"] < said - 0.3 and (ans in s["cap"] or any(ans in r["n"] for r in s["rects"]))]
            if early:
                bad.append(f"{early[0]:.1f}秒: 答え「{ans}」が、言う前（{said:.1f}秒）に出ています")
    # 6. 同じ見せ方が4場面続いていないか
    main = [next((a["do"] for a in s["acts"] if a["do"] not in ("label", "say", "stir")), "-") for s in T["scenes"][:-2]]
    cams = [json.dumps(s.get("cam")) for s in T["scenes"][:-2]]
    for i in range(len(main) - 3):
        if len(set(main[i:i + 4])) == 1 and len(set(cams[i:i + 4])) == 1:
            bad.append(f"「{T['scenes'][i]['id']}」から4場面、同じ見せ方が続いています")
    # 7. 長さ
    max_seconds = 300 if slug == "battery-inside" else 90  # 長尺版の確認用ブランチのみ
    if not 15 <= T["total"] <= max_seconds:
        bad.append(f"長さが {T['total']:.0f}秒です（15〜{max_seconds}秒にする）")
    return T, bad


if __name__ == "__main__":
    slug = sys.argv[1]
    T, bad = check(slug)
    md = f"## 🎬 映像の自動チェック: {'✗ 直すところが ' + str(len(bad)) + ' 件' if bad else '✓ 問題なし'}（{T['total']:.0f}秒）\n" + "".join(f"- ✗ {b}\n" for b in bad)
    if not bad:
        md += "- 止まっている所・空の字幕・文字の重なり・はみ出し・答えの先出しはありません\n"
    open(f"{HERE}/../videos/{slug}/out/check.md", "w", encoding="utf-8").write(md)
    print(md)
    sys.exit(1 if bad else 0)
