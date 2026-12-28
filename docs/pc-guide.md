# パソコンで1回だけやる作業（YouTube か Threads をつなぐ人だけ）

YouTube は、「この人のアカウントに投稿してよい」という許可の鍵（トークン）を、**自分のパソコン**で1回だけ作ります。スマホだけではできません。Threads をつなぐ人も、鍵を長もちするものに交換するために使います。Instagram・Facebook では要りません。

## 1. キットを展開する

- **Windows:** zip を右クリック →「すべて展開」。ダブルクリックで中を見ただけでは展開されていません
- **Mac:** zip をダブルクリック

## 2. Python（プログラムを動かす無料の道具）を入れる

- https://www.python.org/downloads/ から入れる
- **Windows** では、最初の画面で「Add python.exe to PATH」に似た項目があればチェックを付ける

## 3. `reels-kit` フォルダでターミナル（文字で命令する画面）を開く

- **Windows:** 展開した `reels-kit` フォルダを開き、上の住所の欄に `cmd` と打って Enter
- **Mac:** 「ターミナル」アプリを開き、`cd ` と打ってから（後ろに空白）、`reels-kit` フォルダをその画面に引っぱって入れ、Enter

## 4. 命令を貼って Enter

| つなぐ SNS | Windows | Mac |
|---|---|---|
| YouTube | `py pipeline\yt.py auth` | `python3 pipeline/yt.py auth` |
| Threads（鍵を長くする） | `py pipeline\threads.py exchange` | `python3 pipeline/threads.py exchange` |

1. 聞かれた2つの値（ID とシークレット）を貼って Enter
2. YouTube はブラウザが開くので、**投稿したいアカウント**で許可する
3. ターミナルに出た長い文字を、そのまま GitHub の Secrets に登録する
4. 登録できたら、ターミナルを閉じる。**文字を、チャット・メモ・画面の写真に残さない**

うまくいかないときは、出たエラーの文だけを AI に見せてください（ID・シークレット・長い文字は消してから）。
