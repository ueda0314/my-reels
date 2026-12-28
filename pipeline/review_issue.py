"""【確認】Issue の本文を作る。 usage: python3 pipeline/review_issue.py <slug> <release tag>"""
import json, os, sys

slug, tag = sys.argv[1:3]
d = f"videos/{slug}"
sp = json.load(open(f"{d}/script.json", encoding="utf-8"))
post = json.load(open("settings.json", encoding="utf-8"))["post"]
base = f"https://github.com/{os.environ['GITHUB_REPOSITORY']}/releases/download/{tag}"
read = lambda p: open(p, encoding="utf-8").read().strip() if os.path.exists(p) else ""
src = "\n".join(f"- {u}" for u in sp["citation"].get("urls", []))
say = "\n".join(f"{i + 1}. {s['say']}" for i, s in enumerate(sp["scenes"]))
print(f"""<!-- reel: slug={slug} tag={tag} -->
## 🎬 動画
**[▶ 動画を見る]({base}/{slug}.mp4)**

<img src="{base}/{slug}.jpg" width="270">

{read(f"{d}/out/check.md")}

## ✅ 見てほしいところ
- [ ] 話の内容と数字が、出典と合っている
- [ ] 読み上げと字幕にまちがいがない
- [ ] 見て「おもしろい」と思える

出典:
{src}

## 📝 投稿文
```
{read(f"{d}/out/{slug}.caption.txt")}
```

<details><summary>ナレーション全文</summary>

{say}
</details>

---
**この Issue にコメントしてください**
- `/approve` … 投稿待ちに入れます（毎日 {post['from']}〜{post['to']} に1本ずつ自動投稿）
- `/now` … 今すぐ投稿します
- `/reject` … 投稿せずに閉じます
- 直したいときは、AI との会話で「{slug} の◯◯を直して」と伝えてください""")
