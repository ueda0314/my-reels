"""投稿文を作る（本文 + 注意書き + 出典 + 音声クレジット + ハッシュタグ）。
usage: python3 pipeline/caption.py <script.json> <出力.txt>"""
import html, json, os, re, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")


def spoils(sp, text):
    return sp.get("template") == "quiz" and bool(sp.get("answer")) and sp["answer"] in text


def caption(sp, cfg):
    c = sp["citation"]
    v = {**cfg["voice"], **sp.get("voice", {})}
    text = html.unescape(re.sub(r"<[^>]+>", "", re.sub(r"<br\s*/?>", "\n", c["text"])))
    tags = " ".join("#" + t.lstrip("#") for t in sp.get("hashtags", []))
    src = "📚 出典\n" + text
    if spoils(sp, text):  # クイズの出典に答えが入るときは、下に離して先にことわる
        src = "⬇️ この下の出典に、答えの名前が出ます\n" + "\n".join(["・"] * 6) + "\n" + src
    return "\n\n".join(x for x in [sp["caption"].strip(), c.get("note", ""), src, f"音声: VOICEVOX:{v['name']}", tags] if x) + "\n"


if __name__ == "__main__":
    sp = json.load(open(sys.argv[1], encoding="utf-8"))
    open(sys.argv[2], "w", encoding="utf-8").write(caption(sp, json.load(open(os.path.join(ROOT, "settings.json"), encoding="utf-8"))))
