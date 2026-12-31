"""台本の自動チェック（動画を作る前）。形・型の順番・出典・数字を確かめる。
usage: python3 pipeline/check_script.py videos/<slug>/script.json     ✗ があれば終了コード 1

数字の確かめ方: 台本に出てくる数字は、videos/<slug>/sources.json の引用（原文）の中に無ければならない。
  sources.json: [{"claim": "台本の主張", "quote": "資料の原文そのまま", "url": "https://..."}]
名前が sample- で始まる見本だけは、出典サイトと数字の照合をしない。
"""
import json, os, re, sys, unicodedata, urllib.parse

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
NG = ["必ず治", "絶対に治", "必ず痩せ", "必ずもうか", "必ず儲か", "絶対に儲", "誰でも稼", "100%治"]
NUM = re.compile(r"\d+(?:\.\d+)?")


def nums(t):
    return [n for n in NUM.findall(unicodedata.normalize("NFKC", t).replace(",", ""))]


def trusted():
    p = os.path.join(ROOT, "research", "trusted_sites.txt")
    return [l.split("#")[0].strip().lower() for l in open(p, encoding="utf-8") if l.split("#")[0].strip()] if os.path.exists(p) else []


def check(path):
    bad = []
    slug = os.path.basename(os.path.dirname(os.path.abspath(path)))
    try:
        sp = json.load(open(path, encoding="utf-8"))
    except json.JSONDecodeError as e:
        return [f"JSON の書き方がまちがっています: {e.lineno}行目 {e.msg}"]
    if not re.fullmatch(r"[a-z0-9_-]+", slug):
        bad.append("フォルダ名は英小文字・数字・ハイフンだけにする")
    for k in ("scenes", "citation", "caption", "template"):
        if not sp.get(k):
            bad.append(f"「{k}」がありません")
    if bad:
        return bad
    sc = sp["scenes"]; ids = [s.get("id") for s in sc]
    if len(set(ids)) != len(ids):
        bad.append("場面の id が重複しています")
    if ids[0] != "hook":
        bad.append("最初の場面の id は hook にする（最初の3秒で引きつける場面）")
    for s in sc:
        n = f"場面「{s.get('id')}」"
        if not s.get("say"):
            bad.append(f"{n}: say（ナレーション）がありません"); continue
        if len(s["say"]) > 62:
            bad.append(f"{n}: ナレーションが {len(s['say'])}文字です（62文字まで。2つの場面に分ける）")
        if len(s.get("head", [])) > 2:
            bad.append(f"{n}: 見出しは2行まで")
        bad += [f"{n}: 見出し「{h}」が長すぎます（13文字まで）" for h in s.get("head", []) if len(h) > 13]
        if not s.get("acts"):
            bad.append(f"{n}: 動き（acts）がありません")
        bad += [f"{n}: 言い切りの表現「{w}」は使わない" for w in NG if w in s["say"]]
    if len(sc[0]["say"]) > 34:
        bad.append(f"最初の場面が長すぎます（{len(sc[0]['say'])}文字。34文字まで）")
    acts = {s["id"]: [a.get("do") for a in s.get("acts", [])] for s in sc}
    ans = sp.get("answer")
    if sp["template"] == "quiz":
        cnt = [i for i, x in enumerate(ids) if "count" in acts[x]]; rev = [i for i, x in enumerate(ids) if "reveal" in acts[x]]
        if not ans: bad.append("クイズには answer（答え）が必要です")
        if not cnt or not rev or rev[0] != cnt[-1] + 1: bad.append("クイズは「考える時間（count）」のすぐ次の場面で答え（reveal）を出す")
        if ans and ans in sp["caption"] + sp["citation"].get("note", "") + " ".join(sp.get("hashtags", [])):
            bad.append(f"投稿文・注意書き・ハッシュタグに、答え「{ans}」が出ています")
        if ans: bad += [f"場面「{s['id']}」: 答え「{ans}」を先に言っています" for s in sc[: rev[0] if rev else 0] if ans in s["say"] + "".join(s.get("head", []))]
    elif sp["template"] == "explain":
        if "predict" not in ids or "result" not in ids or ids.index("result") != ids.index("predict") + 1:
            bad.append("解説は「予想（predict）」のすぐ次に「結果（result）」を置く")
    elif sp["template"] == "ranking":
        r = [x for x in ids if re.fullmatch(r"rank\d", x)]
        if len(r) < 3 or r != sorted(r, reverse=True) or r[-1] != "rank1": bad.append("ランキングは rank3 → rank2 → rank1 の順に並べる")
    else:
        bad.append("template は quiz / explain / ranking のどれか")
    urls = sp["citation"].get("urls", [])
    if not urls:
        bad.append("citation.urls（出典の URL）がありません")
    if not slug.startswith("sample-"):
        ok = trusted()
        for u in urls:
            h = (urllib.parse.urlparse(u).hostname or "").lower()
            if h.endswith("wikipedia.org"):
                bad.append("Wikipedia は出典にできません（元の資料を出典にする）")
            elif not any(h == d or (d.startswith("*.") and h.endswith(d[1:])) for d in ok):
                bad.append(f"出典のサイト {h} は、信用できるサイト一覧にありません")
        sp_ = os.path.join(os.path.dirname(path), "sources.json")
        q = json.load(open(sp_, encoding="utf-8")) if os.path.exists(sp_) else []
        if not q:
            bad.append("sources.json（資料の原文の引用）がありません")
        have = set(nums(" ".join(x.get("quote", "") for x in q)))
        # 架空の倍増実験だけは、出典の開始値から計算した電圧を場面ごとに検証する。
        voltage_steps = sp.get("fictional_voltage_steps", {})
        if voltage_steps:
            base = voltage_steps.get("base")
            steps = voltage_steps.get("scenes", [])
            if type(base) is not int or base <= 0 or str(base) not in have or not isinstance(steps, list) or len(set(steps)) != len(steps) or any(x not in ids for x in steps):
                bad.append("架空電圧の開始値・場面は出典と台本に一致させる")
                voltage_steps = {}
        for s in sc:
            t = s["say"] + " " + " ".join(s.get("head", [])) + " " + " ".join(str(b.get("value", "")) + " " + str(b.get("text", "")) for a in s.get("acts", []) for b in a.get("bars", [])) + " " + " ".join(str(a.get("text", "")) for a in s.get("acts", []))
            t = re.sub(r"(第|その|材料|ヒント|No\.?)\s*\d+|\d+\s*(つ|位|番目)", " ", unicodedata.normalize("NFKC", t))
            allowed = have
            if voltage_steps and s["id"] in steps:
                expected = base * (2 ** steps.index(s["id"]))
                if not any("架空" in h for h in s.get("head", [])) or f"{expected:,}V" not in s.get("head", []):
                    bad.append(f"場面「{s['id']}」: 架空の電圧を {expected:,}V と表示する")
                else:
                    allowed = have | {str(expected)}
            miss = sorted({x for x in nums(t) if x not in allowed})
            if miss:
                bad.append(f"場面「{s['id']}」: 数字 {'・'.join(miss)} が sources.json の引用に見つかりません")
    return bad


if __name__ == "__main__":
    b = check(sys.argv[1])
    print("## 📝 台本の自動チェック: " + (f"✗ 直すところが {len(b)} 件" if b else "✓ 問題なし"))
    print("\n".join("- ✗ " + x for x in b))
    sys.exit(1 if b else 0)
