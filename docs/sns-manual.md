# SNS連携マニュアル

（2026年12月時点の各社の画面と規約で確かめた内容。画面の名前はよく変わるので、見つからないときは似た名前を探してください）

**画面で選ぶものは [`choices.md`](choices.md) に全部決めてあります。** 迷ったらそちらを見てください。

## 0. はじめに：共通の考え方

- **秘密の情報は GitHub の Secrets にだけ登録する。** リポジトリの Settings → Secrets and variables → Actions → New repository secret。コードやメモ帳アプリに残さない
- **SNS は1つずつつなぐ。** Instagram を先に動かし、毎日投稿が安定してから他を足す
- **つないだら、まず「投稿しない接続テスト」を動かす。** `check.yml`。「アカウント: ◯◯」と出れば成功
- **Secrets が無い SNS は何もしない作りにする。** 登録した SNS にだけ投稿されるので、途中まで設定した状態でも壊れない
- **期限のあるトークン一覧（カレンダーに入れておく）**
  - Instagram: 新しい方式は設定の画面に出る期限。`IG` で始まる前の方式は60日
  - Threads の長期トークン: 60日
  - YouTube のリフレッシュトークン: OAuth 同意画面を「本番環境」にすれば、使い続けるかぎり基本的に切れない（「テスト」のままだと7日）
  - Facebook ページのトークン: 期限なし（パスワードを変えたり、アプリの許可を外したりすると無効）
  - TikTok のリフレッシュトークン: 365日（更新のたびに新しくなることがある）

---

## 1. Instagram（リール）

### できること・前提

- **アカウントはプロアカウント（ビジネスかクリエイター）が必要。** 個人アカウントなら、Instagram アプリの 設定 → アカウントの種類とツール → プロアカウントに切り替える（無料）
- **新しく作るアプリは「Unified login（統合ログイン）」という方式だけになった**（2026年11月更新の[Meta の説明](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/migration-guide)）。Facebook ページは要らないが、アプリを**ビジネスポートフォリオ**（Meta の管理用の入れ物。無料）につなぐ必要がある
- 自分のアカウントだけに投稿するなら、アプリの審査（App Review）には出さない（アプリに役割を持つ人のアカウントは Standard Access で使える）
- 投稿の上限: 24時間あたりの上限がある（Meta の資料では 50件・100件の記載がある）。1日1本なら気にしなくてよい。接続テストで残りの枠を表示しておくと安心

### 手順（新しく始める人）

1. [Meta for Developers](https://developers.facebook.com/) に Facebook アカウントでログインし、開発者として登録する
2. [アプリを作成](https://developers.facebook.com/apps/creation/) を開き、名前は `my-reels-post`、ユースケースは **Instagram の「メッセージとコンテンツを管理」**（Manage messaging & content on Instagram）を選ぶ
3. ビジネスポートフォリオを聞かれたら、自分のものを選ぶ。無ければ**新しく作る**（名前は `my-reels`）。「接続しない」を選ぶと、次の画面の「Unified login」が出ない
4. アプリの画面でユースケースの「カスタマイズ」→ **API setup with Unified login** を開き、設定（configuration）を1つ作る。権限に `instagram_basic` と `instagram_content_publish` が入っていることを見る。広告（`ads_…`）は使わないので、外せるなら外す
5. **自分の Instagram を「Instagram テスター」として招待する。** パソコンの Instagram の 設定 → ウェブサイトのアクセス許可 → アプリとウェブサイト → テスターへの招待 で承認する
6. 戻って **Generate token** を押し、投稿したいアカウント**だけ**を選んで許可し、トークンをコピーする。**1回しか表示されない**ので、そのまま次へ進む
7. GitHub の Secrets に `IG_ACCESS_TOKEN` として登録する。アカウントの番号は自動で調べるので、ほかには要らない（アカウントが2つ以上あって止まったときだけ、表示された番号を `IG_USER_ID` に登録する）
8. 接続テストを動かす（Actions → check → Run workflow）
9. 手順4の画面に出ているトークンの期限を見て、期限があればカレンダーに「作り直す日」を入れる

**画面に「API setup with Instagram login」だけが出る人（前からアプリを持っている人）:** その画面の「アカウントを追加」→「Generate token」で作った `IG` で始まるトークンを、同じ `IG_ACCESS_TOKEN` に登録すれば動く（60日で切れる）。

### 投稿のしかた（プログラムの中身）

3回の通信で投稿する:

1. 入れ物を作る: `POST /{IG_USER_ID}/media` に `media_type=REELS`、`video_url=動画の公開URL`、`caption=本文`、`share_to_feed=true`、（任意）`cover_url=表紙JPEGの公開URL`、**`is_ai_generated=true`（AIラベル）**
2. 動画の処理が終わるまで待つ: `GET /{入れ物のID}?fields=status_code` が `FINISHED` になるまで数十秒おきに確かめる（`ERROR` なら中止して Issue に ⚠️）
3. 公開: `POST /{IG_USER_ID}/media_publish` に `creation_id={入れ物のID}`

- 通信先は、`IG` で始まるトークンなら `graph.instagram.com`、Facebook ログインのトークンなら `graph.facebook.com`
- **動画は「公開URL」から Instagram が取りに来る。** GitHub の公開リポジトリの Releases に置けば、そのURLが使える
  - 非公開リポジトリにしたい場合は、URL を使わない「再開可能アップロード」（`upload_type=resumable` → `rupload.facebook.com` にファイルを送る）があるが、Meta の資料ではこれは「Facebook Login for Business を実装したアプリ」向け。最初は公開URL方式がかんたん

### トークンの更新（`IG` で始まるトークンだけ。60日ごと）

新しい方式のトークンは、切れたら手順6で作り直す。

- 期限が切れる前に次を開くと、新しい60日のトークンがもらえる（トークンが24時間以上前に作られていて、まだ有効なとき）:
  ```
  https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=<今のトークン>
  ```
- 返ってきたトークンで `IG_ACCESS_TOKEN` を登録し直す
- 自動化したいときは、月1回この更新を動かし、GitHub の Secrets を書き換えるワークフローを作る（Secrets の書き換えには「このリポジトリだけ・Secrets: Read and write」の Fine-grained トークンが要る）

### よくあるエラー

- `Application does not have permission` … スコープ（権限）が足りない。6 でトークンを作り直す
- 動画の処理が `ERROR` … 縦 9:16、MP4（H.264 / AAC）、長さと容量が範囲内か確かめる
- `Invalid OAuth access token` … 期限切れ。更新するか作り直す

---

## 2. YouTube ショート

### まず知っておくこと（公開の制限）

- **監査を受けていない Google Cloud プロジェクトから API で上げた動画は、YouTube 側で「非公開」に固定される。**
  - [YouTube API サービスの監査フォーム](https://support.google.com/youtube/contact/yt_api_form)を出す（無料。数週間かかることがある）
  - 通るまでは、YouTube Studio で手で「公開」に切り替える。仕組み側では、非公開に固定されたら Issue に ⚠️ を出すようにしておく
- ショートの条件（縦長・3分以内）を投稿前に確かめ、外れていたら YouTube には出さない

### 手順（1回だけ）

1. [Google Cloud Console](https://console.cloud.google.com/) で新しいプロジェクトを作る
2. 「API とサービス」→「ライブラリ」で **YouTube Data API v3** を有効にする
3. 「OAuth 同意画面」を作る（User Type: 外部、アプリ名は何でも可）
   - 作ったら **「アプリを公開」で「本番環境」にする。** 「テスト」のままだとトークンが7日で切れて投稿が止まる
   - 確認前の警告画面が出るが、自分で使うだけなら「詳細」→「移動」で進めてよい
4. 「認証情報」→「認証情報を作成」→「OAuth クライアント ID」→ 種類 **デスクトップ アプリ** → クライアント ID とシークレットをメモ
5. 手元のPCで、リフレッシュトークンを取るスクリプトを動かす（`python3 pipeline/yt.py auth`。キットに入っています。ブラウザが開くので、**投稿したいチャンネルのアカウント**で許可する）
   - スコープは `youtube.upload`（投稿）と `youtube.readonly`（接続テストでチャンネル名を見る）だけにする
6. Secrets に3つ登録: `YT_CLIENT_ID` / `YT_CLIENT_SECRET` / `YT_REFRESH_TOKEN`
7. 接続テストで「チャンネル: ◯◯」と出れば完了

### 投稿の中身

- タイトル: キャプションの1行目 + ` #Shorts`（100文字以内）
- 説明欄: キャプション全文（出典・VOICEVOX表記入り）
- タグ: ハッシュタグから作る
- **AIラベル:** `status.containsSyntheticMedia=true`（「改変または合成されたコンテンツ」の申告）
- サムネイル: `thumbnails.set` で表紙画像を設定。チャンネルが未確認（電話番号の確認をしていない）だと失敗するので、失敗しても動画の投稿はそのままにして ⚠️ だけ出す
- 最初は様子を見たいときは、公開範囲を `unlisted`（限定公開）にする設定を Variables で切り替えられるようにしておく

### 監査フォームに出すときに要るもの

- プライバシーポリシーの URL（「自分のチャンネルに自分の動画を上げるためだけの個人用ツール。使う権限は upload と readonly だけ。データは第三者に渡さない」と書いたページ。リポジトリの `docs/privacy.md` を GitHub 上で見せればよい）
- 何に使うかの説明（英語）。「Personal tool that uploads my own videos to my own channel once a day after manual review」のように短く正直に

### YouTube の収益化について

YouTube は 2026年7月に、「テンプレートで作った似た動画の量産」「AIの人物が医療・お金・法律を語る動画」は収益化の対象外とはっきりさせた。この仕組みで作る動画も、**テーマごとに調べて構成を変え、人が確認する**ことで「量産」に見えないようにする。収益化できるかは YouTube の判断で、保証はできない。

---

## 3. Threads

### 手順

1. Meta for Developers で、Instagram と同じかもう1つのアプリに **Threads のユースケース**を追加する
2. 権限は `threads_basic` と `threads_content_publish`
3. アプリの役割（Roles）で、自分の Threads アカウントを**テスター**として追加し、Threads アプリ（またはウェブ）の 設定 → アカウント → ウェブサイトのアクセス許可 で招待を承認する
4. トークンを作る（ダッシュボードの「アクセストークンを生成」や、Graph API エクスプローラーで Threads を選ぶ）。短期トークンなら長期トークン（60日）に交換する
5. ユーザー ID を調べる: `https://graph.threads.net/v1.0/me?fields=id,username&access_token=<トークン>`
6. Secrets に2つ登録: `THREADS_USER_ID` / `THREADS_ACCESS_TOKEN`

### 投稿の中身

- Instagram と同じ流れ（入れ物を作る `media_type=VIDEO` + `video_url` + `text` → 処理を待つ → 公開）
- **本文は500文字まで。** 長いキャプションは「1行目 + 出典のURL + 音声クレジット」に縮める（全文は Instagram・YouTube にある）
- **AIラベル:** API に指定する項目が無い（2026年12月時点）ので、本文の最後に「🤖 この動画はAIツール（合成音声など）で作成しています」と入れる
- トークンは60日で切れる。切れる前に `refresh_access_token`（`grant_type=th_refresh_token`）で更新するか作り直す

---

## 4. Facebook ページ（任意）

### できること・前提

- **個人のプロフィールには API で投稿できない。** Facebook「ページ」を作ってそこに投稿する
- 90秒以下の動画は**リール**として投稿する（API のリールは3〜90秒）。90秒を超える動画はページの通常の動画として投稿する
- キャプションは Instagram と同じ全文。表紙も同じ画像を設定する（失敗しても投稿は続け、⚠️ を出す）
- 自分のページに投稿するだけなら、アプリレビューやビジネス認証は要らない

### 手順（1回だけ）

1. **ページを作る**: Facebook にログインして [ページを作成](https://www.facebook.com/pages/create) を開く。ページ名（例: Instagram と同じアカウント名）とカテゴリ（例:「教育」）を入れて作る
2. **Meta のアプリに権限を足す**: [Meta for Developers](https://developers.facebook.com/apps/) で Instagram 用に作ったアプリを開く
   - 「ユースケース」→「ユースケースを追加」→ **「ページのすべてを管理」**を追加
   - 権限 `pages_show_list`、`pages_read_engagement`、`pages_manage_posts` を「追加」にする（表紙も付けるなら `pages_manage_engagement`、`pages_read_user_content` も）
3. **トークンを作る**: [グラフAPIエクスプローラ](https://developers.facebook.com/tools/explorer/) を開く
   - 右上の「Meta App」で手順2のアプリを選び、「ユーザートークンを取得」
   - 「許可」に手順2の権限を全部入れて **Generate Access Token** → ログイン画面で**手順1のページ**にチェックを入れて許可
4. **長期トークンにする**: 出てきたトークンを [アクセストークンデバッガー](https://developers.facebook.com/tools/debug/accesstoken/) に貼って「デバッグ」→ 一番下の **「アクセストークンを延長」** → 長期トークンをコピー
5. **ページのトークンを取る**: グラフAPIエクスプローラに戻り、「アクセストークン」欄に手順4の長期トークンを貼る。下の欄に `me/accounts?fields=id,name,access_token` と入れて**送信**
   - 手順1のページの `id` → **`FB_PAGE_ID`**、`access_token` → **`FB_PAGE_TOKEN`**
   - このページトークンは**期限なし**（デバッガーで「有効期限: なし」と出る）
6. GitHub の Secrets に `FB_PAGE_ID` と `FB_PAGE_TOKEN` を登録する
7. 接続テストで「ページ: ◯◯」「期限: なし」と出れば完了
8. 最初の投稿のあと、ログインしていないブラウザ（シークレットウィンドウ）でページを開き、動画が見えるか確かめる。見えないときはアプリが「開発」モードのままなので、アプリの画面上部で **「公開」（Live）** に切り替える（プライバシーポリシーの URL が求められる。「自分のページに自分の動画を上げるためだけの個人用ツール」と書いたページを用意する）

### リスク

- ページのトークンは期限がないぶん、**漏れたときの被害が長く続きます。** Secrets 以外に置かないでください。漏れたかもと思ったら、Facebook の設定でアプリの許可を外す

---

## 5. TikTok

### まず知っておくこと（いちばん制限が強い）

- **API でそのまま「全員に公開」で出すには、TikTok の監査が必要。** 監査前のアプリで投稿すると「自分だけ」に固定され、投稿するアカウントも非公開にしておく必要がある
- しかも TikTok の規約では、**「自分やチームのアカウントに上げるための道具」は監査に通らない例**として挙がっている。この仕組みはまさにそれなので、**監査は通らない前提で考える**
- そこで **下書き（inbox）モード**にする: 毎日の投稿のときに、TikTok アプリの受信箱へ動画を「下書き」として送る。スマホに通知が来るので、開いてキャプションを貼り、**「AI生成コンテンツ」をオン**にして投稿する。音楽や表紙もアプリで選べる
  - 下書きは24時間で5本まで送れる（1日1本なら足りる）

### 手順（1回だけ）

1. [TikTok for Developers](https://developers.tiktok.com/) に TikTok アカウントでログインし、**Manage apps → Connect an app** でアプリを作る（アイコン・説明・利用規約とプライバシーポリシーのURLが求められる）
2. アプリに **Login Kit** と **Content Posting API** を追加する
   - Login Kit のプラットフォームは **Desktop**、Redirect URI に `http://127.0.0.1:8765/callback/` を登録する
   - スコープは `user.info.basic` と `video.upload`
3. アプリを **審査に出す（Submit for review）**。これは上の「監査」とは別で、本番のアカウントで使うために要る。審査が通るまでは Sandbox に自分のアカウントを Target user として足して試せる
4. **Client key** と **Client secret** をメモ
5. 手元のPCで、リフレッシュトークンを取るスクリプトを動かす（`python3 pipeline/tiktok.py auth`。キットに入っています。ブラウザが開くので**投稿したいアカウント**で許可）
6. Secrets に3つ登録: `TIKTOK_CLIENT_KEY` / `TIKTOK_CLIENT_SECRET` / `TIKTOK_REFRESH_TOKEN`
7. （任意。リスクは choices.md）TikTok はトークンを更新するとき、リフレッシュトークン自体を新しくすることがある。自動で Secrets を書き換えるために、[Fine-grained personal access token](https://github.com/settings/personal-access-tokens/new) を「このリポジトリだけ・Secrets: Read and write」で作り、`TIKTOK_SECRET_WRITER` として登録する。登録しない場合は、トークンが変わったときに Issue に ⚠️ を出し、手で登録し直す
8. 接続テストで「アカウント: ◯◯」と出れば完了

### 投稿の中身

- 下書きモード: 動画をアップロードして受信箱に送るだけ。キャプションは API で渡せないので、確認 Issue のコメントに **TikTok 用のキャプション**（短め・ハッシュタグ入り）を書き出しておき、スマホでコピーして貼る
- 監査が通った場合や「自分だけ」で試す場合は直接投稿モードに切り替え、**AIラベル `is_aigc=true`** を付ける
- リフレッシュトークンは365日で切れる。切れる30日前から ⚠️ を出す

---

## 6. AIラベルのまとめ

- Instagram: `is_ai_generated=true`（API が受け付けなかったときはラベル無しで投稿を続け、ログに警告）
- YouTube: `status.containsSyntheticMedia=true`
- Threads: 本文の最後に AI 作成の表記
- Facebook: 本文の最後に AI 作成の表記
- TikTok: 直接投稿は `is_aigc=true`、下書きはアプリで「AI生成コンテンツ」をオン
- すでに投稿した動画には後から自動では付かない。アプリから手で付ける（Instagram: 投稿の「…」→「編集」→「AI情報」、YouTube Studio: 動画の詳細 →「改変または合成されたコンテンツ」）

---

## 7. 接続テストで見る項目（check.yml）

- Instagram: アカウント名、投稿数、今日の投稿枠の残り
- YouTube: チャンネル名
- Threads: アカウント名
- Facebook: ページ名、トークンの期限
- TikTok: アカウント名、リフレッシュトークンの残り日数
- **投稿は絶対にしない**（テストで本番に出してしまう事故を防ぐ）
