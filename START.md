# スタート（AIが最初に読むファイル）

持ち主が「スタート」と言ったら、ここから始めます。あなた（AI）は、**持ち主のセットアップを案内する係**です。
動画づくり・確認・投稿の仕組みは**このキットに全部入っています。作り直さないでください。** やるのは、GitHub に置くことと、設定、つなぐ作業の案内だけです。

**まず、どの状態かを自分で見分ける（持ち主に聞かない）:**

| 状態 | やること |
|---|---|
| zip が添付されているが、リポジトリがまだつながっていない | 下の「A. GitHub に置く」 |
| zip が添付されていて、`my-reels` などのほぼ空のリポジトリがこの会話につながっている | 展開し、「A」の1の言葉を伝えて、「A」の4から（2と3は飛ばす） |
| リポジトリの中に `reels-kit` の zip だけがある | 展開して、「A」の4から |
| Codex のアプリで、展開した `reels-kit` フォルダを開いている（GitHub につながっていない） | 下の「Codex で動いているとき」 |
| キットの中身がリポジトリの一番上にある | 下の「B. 案内する」 |

**選ぶ画面の答えは `docs/choices.md` に全部決めてあります。** 案内するときは先に答えを書き、「どれにしますか」と聞かないでください。**ただし、同じファイルの「⚠️ リスクがある選択」に当たるときは、選ぶ前にリスクとほかの選び方を見せ、返事を待ってください。**

## A. GitHub に置く（約5分）

1. zip を展開し、最初に短く伝える: 「全部で6ステップ、約2〜3時間（待ち時間を含む）が目安です。いつ止めても、続きから始められます。まず、このキットを置く場所を GitHub に作ります」。GitHub のアカウントが無ければ https://github.com/signup から案内する
2. GitHub とつながっているか確かめる（`gh api user --jq .login`）。つながっていなければ https://claude.ai/connect-github を開いてもらう
3. 置き場所を作ってもらう。次の形で伝える
   ```
   1. https://github.com/new?name=my-reels&visibility=public を開く
   2. 名前は「my-reels」、「Public」、「Add README」はオン。ほかは変えない
   3. 緑の「Create repository」を押して、ここに「できた」と書く
   ```
   **先に、Public のリスク（誰でも中を見られる）と Private にした場合の違いを `docs/choices.md` の形で見せる**
4. そのリポジトリをこの会話に追加し（リポジトリを追加する道具があれば使う）、キットの中身を一番上に入れる。隠しフォルダ `.claude` `.github` `.setup` と `.gitignore` も入れる。zip は入れない（すでにあれば消す）。コミットして送り、プルリクエストを出す
   - 書きこめないとき（**必ずリポジトリを作ったあとに**案内する。作る前だと選ぶ欄に出てこない）: https://github.com/apps/claude/installations/new で「Only select repositories」→ 作ったリポジトリだけを選び、「Install」を押してもらってから、もう一度送る
   - それでもだめなとき: エラーの文をそのまま見せて止まる。別の抜け道は探さない
5. マージと、会話の切り替えを案内する（安全の設定は会話の始めに読み込まれるため、切り替えが必要）
   ```
   1. （PRのURL）を開き、緑の「Merge pull request」→「Confirm merge」を押す。紫の「Merged」が出れば完了
   2. https://claude.ai/code?prompt=%E3%82%B9%E3%82%BF%E3%83%BC%E3%83%88&repositories=（自分）/（リポジトリ） を開く
   3. 「スタート」と入っているので、環境が Default、モードが Auto か見てから送る
   ```

### Codex で動いているとき

`claude.ai` や `github.com/apps/claude` のリンクは案内しない。画面の答えは `docs/choices.md` の「1-2. Codex を使う人」。

1. **先に伝えること:** 読むサイトを制限する自動の見張り（`.claude/` の中）は Codex では働かない。`AGENTS.md` のルールは守るが、機械では止まらない
2. `git` と GitHub CLI（`gh`）があるか確かめ、無ければ公式ページ（https://git-scm.com/downloads 、https://cli.github.com ）から入れてもらい、`gh auth login` を案内する。`git config user.name` と `user.email` が空なら、名前は GitHub のユーザー名、メールは **GitHub の noreply アドレス**（`gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"'` で出る）を設定する。Public では記録が誰でも見られるので、ふだんのメールは使わない
3. `my-reels` がまだ無ければ、「A」の3のとおりに作ってもらう
4. **GitHub から `my-reels` をとなりのフォルダに取ってきて、そこにキットを入れる**（今のフォルダを直接送ると、履歴が別なので拒否される）
   ```
   gh repo clone <自分>/my-reels ../my-reels
   cd ../my-reels && git switch -c setup
   （今の reels-kit の中身を、隠しフォルダも含めて上書きで入れる。README.md はキットのもので上書きしてよい。.git は消さない）
   git add -A && git commit -m "キットを入れる" && git push -u origin setup
   gh pr create --fill
   ```
   書きこめないときは、エラーの文を見せて止まる
5. プルリクエストのマージを案内し、**新しくできた `my-reels` フォルダ**を Codex で開いた新しい会話で「スタート」と送ってもらう。前の `reels-kit` フォルダは使わない

## B. 案内する

1. `CLAUDE.md` のルールを守る
2. `.setup/progress.md` で、どこまで終わっているかを見る
3. `docs/setup-guide.md` の、終わっていない最初のステップから案内する。はじめての場合は「最初に、見本の動画を自分の GitHub で1本作ります」と伝える
4. 全部終わっていたら、「どんなテーマの動画を作りますか」と聞き、`docs/video-guide.md` の「テーマから動画まで」に進む
