"""Threads API の小さなクライアント（標準ライブラリだけ）。動画を Threads に投稿する。

環境変数（GitHub Secrets から渡す。ログには出さない）: THREADS_ACCESS_TOKEN（必須）, THREADS_USER_ID（任意）
任意: AI_LABEL（既定は付ける。0 にすると本文末尾の AI 表記を付けない）
Threads API には AI ラベルの指定が無いので、本文の最後に AI 作成の表記を入れる。

  python3 -I pipeline/threads.py check                                  # 接続テスト（投稿しない）
  python3 -I pipeline/threads.py publish <動画URL> <キャプションファイル> [slug]
  python3 pipeline/threads.py exchange                                  # 手元のPCで。1時間のトークンを60日のものに交換する
  python3 -I pipeline/threads.py refresh <出力ファイル>                  # 長期トークン（60日）を延長する
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

TOKEN = os.environ.get("THREADS_ACCESS_TOKEN", "").strip()
USER = os.environ.get("THREADS_USER_ID", "").strip() or "me"
ROOT = "https://graph.threads.net"
BASE = ROOT + "/v1.0"
LIMIT = 500
AI_LABEL = os.environ.get("AI_LABEL", "").strip() not in ("0", "false", "no")
AI_NOTE = "🤖 この動画はAIツール（3DCG・合成音声）で作成しています"


def call(method, path, **params):
    params["access_token"] = TOKEN
    q = urllib.parse.urlencode(params)
    # 「/」で始まるパスはバージョンなし（トークン延長など）
    url, data = (ROOT + path if path.startswith("/") else f"{BASE}/{path}"), None
    if method == "GET":
        url += "?" + q
    else:
        data = q.encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data=data, method=method), timeout=60) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        body = e.read().decode(errors="replace")
        if TOKEN:
            body = body.replace(TOKEN, "***")
        shown = path.replace(USER, "<THREADS_USER_ID>") if USER != "me" else path
        raise SystemExit(f"Threads API error {e.code} on {method} /{shown.lstrip('/')}: {body}")


def need():
    if not TOKEN:
        raise SystemExit("THREADS_ACCESS_TOKEN が Secrets に登録されていません")


def check():
    need()
    me = call("GET", "me", fields="id,username")
    print("アカウント:", me.get("username"))
    print("OK: 接続できました（投稿はしていません）")


def refresh(out_file):
    need()
    r = call("GET", "/refresh_access_token", grant_type="th_refresh_token")
    new = r.get("access_token", "")
    if not new:
        raise SystemExit("新しいトークンを受け取れませんでした")
    if os.environ.get("GITHUB_ACTIONS"):
        print(f"::add-mask::{new}")
    with open(out_file, "w") as f:
        f.write(new)
    days = int(r.get("expires_in", 0)) // 86400
    print(f"OK: トークンを延長しました（あと約{days}日有効）")


def shorten(caption, limit=LIMIT):
    caption = caption.strip()
    if len(caption) <= limit:
        return caption
    lines = [l.strip() for l in caption.splitlines() if l.strip()]
    keep = [lines[0]] if lines else []
    doi = next((l for l in lines if re.match(r"https?://", l)), "")
    credit = next((l for l in lines if l.startswith("音声:")), "")
    if doi:
        keep.append("📄 出典: " + doi)
    if credit:
        keep.append(credit)
    text = "\n\n".join(keep)
    return text[:limit - 1] + "…" if len(text) > limit else text


def compose(caption):
    """Threads に出す本文。AI 表記の分を空けて縮め、最後に AI 表記を付ける"""
    if not AI_LABEL:
        return shorten(caption)
    return shorten(caption, LIMIT - len(AI_NOTE) - 2) + "\n\n" + AI_NOTE


def wait_ready(cid, what):
    for _ in range(60):  # 最大10分待つ
        st = call("GET", cid, fields="status,error_message")
        print("status:", st.get("status"))
        if st.get("status") == "FINISHED":
            return
        if st.get("status") in ("ERROR", "EXPIRED"):
            raise SystemExit(f"{what}の処理に失敗: {st}")
        time.sleep(10 if what == "動画" else 3)
    raise SystemExit(f"{what}の処理が10分で終わりませんでした")


def exchange():
    """手元のPCで実行する。短いトークン（1時間）を長いもの（60日）に交換して表示する"""
    from getpass import getpass
    print("貼った文字は画面に出ません。貼ったら Enter を押してください")
    q = urllib.parse.urlencode({"grant_type": "th_exchange_token", "client_secret": getpass("Threads の app secret: ").strip(),
                                "access_token": getpass("今のトークン: ").strip()})
    try:
        with urllib.request.urlopen(f"{ROOT}/access_token?{q}", timeout=60) as r:
            tok = json.loads(r.read())
    except urllib.error.HTTPError as e:
        raise SystemExit(f"交換できませんでした（{e.code}）。もう長いトークンか、app secret が Threads のものではないかもしれません")
    print(f"\nTHREADS_ACCESS_TOKEN に登録する値（人に見せないでください。約{tok.get('expires_in', 0) // 86400}日有効）:\n")
    print(tok["access_token"])


def publish(video_url, caption_file, slug=""):
    need()
    c = call("POST", f"{USER}/threads", media_type="VIDEO", video_url=video_url, text=compose(open(caption_file).read()))
    print("container:", c["id"])
    wait_ready(c["id"], "動画")
    p = call("POST", f"{USER}/threads_publish", creation_id=c["id"])
    print("published:", p["id"], call("GET", p["id"], fields="permalink").get("permalink", ""))


if __name__ == "__main__":
    if sys.argv[1:2] == ["check"]:
        check()
    elif sys.argv[1:2] == ["exchange"]:
        exchange()
    elif sys.argv[1:2] == ["refresh"] and len(sys.argv) == 3:
        refresh(sys.argv[2])
    elif sys.argv[1:2] == ["publish"] and len(sys.argv) in (4, 5):
        publish(*sys.argv[2:])
    else:
        print(__doc__)
        sys.exit(2)
