"""WebFetch の前に呼ばれ、URL のドメインが research/trusted_sites.txt に無ければ止める（プロンプトインジェクション対策）。

Claude Code のフック（PreToolUse）。終了コード 2 で止めると、理由が AI に伝わる。
一覧はリポジトリの持ち主だけが変える。
"""
import json, os, sys
from urllib.parse import urlparse

root = os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd()
path = os.path.join(root, "research", "trusted_sites.txt")


def load():
    try:
        with open(path, encoding="utf-8") as f:
            return [l.strip().lower().rstrip(".") for l in f if l.strip() and not l.lstrip().startswith("#")]
    except FileNotFoundError:
        return []


def allowed(host, rules):
    host = host.lower().rstrip(".")
    for r in rules:
        if r.startswith("*."):
            if host.endswith(r[1:]) and host != r[2:]:
                return True
        elif host == r:
            return True
    return False


try:
    data = json.load(sys.stdin)
except Exception:
    print("URL を確かめられなかったので止めました。", file=sys.stderr)
    sys.exit(2)

url = (data.get("tool_input") or {}).get("url", "")
p = urlparse(url)
host = p.hostname or ""
rules = load()
if p.scheme not in ("https", "http") or not host:
    print(f"止めました: URL の形が正しくありません（{url}）", file=sys.stderr)
    sys.exit(2)
if not rules:
    print("止めました: research/trusted_sites.txt がまだ無いか空です。持ち主にサイト一覧を決めてもらってください。", file=sys.stderr)
    sys.exit(2)
if not allowed(host, rules):
    print(f"止めました: {host} は research/trusted_sites.txt に載っていません。このサイトは読みません。"
          "必要だと思う場合は、理由を添えて持ち主に提案してください（一覧を変えるのは持ち主だけです）。", file=sys.stderr)
    sys.exit(2)
sys.exit(0)
