#!/usr/bin/env bash
# Instagram 以外の SNS（YouTube ショート・Threads・Facebook ページ）にも同じ動画を投稿する。
#   bash pipeline/post_more.sh <リリースのタグ> <slug> [youtube threads facebook ...]
# プラットフォームを省くと「Secrets が登録されているもの全部」に投稿する。
# 1つ失敗しても他は続け、このスクリプト自体は失敗にしない（Instagram の投稿を巻き戻さないため）。
# 結果は Markdown の箇条書きで標準出力の最後に「---more---」の後ろに出す。
# 必要な環境変数: GH_TOKEN, GITHUB_REPOSITORY と、各 SNS の Secrets
#   YouTube: YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN（任意で YT_PRIVACY）
#   Threads: THREADS_ACCESS_TOKEN（任意で THREADS_USER_ID）。IG_LINK があると、スレッドの最後にインスタのリンクを返信する
#   Facebook: FB_PAGE_ID, FB_PAGE_TOKEN（ページアクセストークン）
set -uo pipefail
tag="$1"; slug="$2"; shift 2
want="$*"

enabled() {
  case "$1" in
    youtube) [ -n "${YT_REFRESH_TOKEN:-}" ] ;;
    threads) [ -n "${THREADS_ACCESS_TOKEN:-}" ] ;;
    facebook) [ -n "${FB_PAGE_TOKEN:-}" ] ;;
    *) return 1 ;;
  esac
}
label() { case "$1" in youtube) echo "YouTube ショート" ;; threads) echo "Threads" ;; facebook) echo "Facebook" ;; *) echo "$1" ;; esac; }

[ -n "$want" ] || want="youtube threads facebook"
mkdir -p dl-more
results=""
for p in $want; do
  if ! enabled "$p"; then
    echo "skip $p（Secrets 未登録）"
    case " $* " in *" $p "*) results+="- $(label "$p"): ⚠️ Secrets が未登録なので投稿していません"$'\n' ;; esac
    continue
  fi
  echo "::group::$p"
  log="dl-more/$p.log"
  case "$p" in
    youtube)
      ( [ -f "dl-more/$slug.mp4" ] || gh release download "$tag" --pattern "$slug.mp4" --dir dl-more ) &&
      ( [ -f "dl-more/$slug.caption.txt" ] || gh release download "$tag" --pattern "$slug.caption.txt" --dir dl-more ) &&
      thumb=""
      if [ -f "dl-more/$slug.jpg" ] || gh release download "$tag" --pattern "$slug.jpg" --dir dl-more 2>/dev/null; then thumb="dl-more/$slug.jpg"; fi
      python3 -I pipeline/yt.py publish "dl-more/$slug.mp4" "dl-more/$slug.caption.txt" $thumb 2>&1 | tee "$log"
      ok=${PIPESTATUS[0]} ;;
    threads)
      ( [ -f "dl-more/$slug.caption.txt" ] || gh release download "$tag" --pattern "$slug.caption.txt" --dir dl-more ) &&
      url=$(curl -sIL -o /dev/null -w '%{url_effective}' "https://github.com/$GITHUB_REPOSITORY/releases/download/$tag/$slug.mp4") &&
      python3 -I pipeline/threads.py publish "$url" "dl-more/$slug.caption.txt" "$slug" 2>&1 | tee "$log"
      ok=${PIPESTATUS[0]} ;;
    facebook)
      ( [ -f "dl-more/$slug.mp4" ] || gh release download "$tag" --pattern "$slug.mp4" --dir dl-more ) &&
      ( [ -f "dl-more/$slug.caption.txt" ] || gh release download "$tag" --pattern "$slug.caption.txt" --dir dl-more ) &&
      thumb=""
      if [ -f "dl-more/$slug.jpg" ] || gh release download "$tag" --pattern "$slug.jpg" --dir dl-more 2>/dev/null; then thumb="dl-more/$slug.jpg"; fi
      python3 -I pipeline/fb.py publish "dl-more/$slug.mp4" "dl-more/$slug.caption.txt" $thumb 2>&1 | tee "$log"
      ok=${PIPESTATUS[0]} ;;
  esac
  echo "::endgroup::"
  link=$(sed -n 's/^published: [^ ]* //p' "$log" 2>/dev/null | tail -1)
  if [ "${ok:-1}" = 0 ] && [ -n "$link" ]; then
    warn=""; grep -q '^WARNING:' "$log" && warn="（⚠️ YouTube 側で非公開に制限されています。docs/sns-manual.md の「2. YouTube」を見てください）"
    grep -q '^WARNING-THUMB:' "$log" && warn="$warn（⚠️ サムネは設定できませんでした。$( [ "$p" = facebook ] && echo 'Facebook の投稿の編集' || echo 'YouTube Studio' ) で手動で差し替えられます）"
    grep -q '^WARNING-LONG:' "$log" && warn="$warn（ℹ️ 90秒を超えるので、リールではなく通常の動画として投稿しました）"
    grep -q '^WARNING-EXPIRE:' "$log" && warn="$warn（⚠️ $(sed -n 's/^WARNING-EXPIRE: //p' "$log" | head -1)）"
    results+="- $(label "$p"): $link$warn"$'\n'
  else
    results+="- $(label "$p"): ❌ 失敗しました（\`/retry $p\` とコメントすると、この SNS だけやり直します）"$'\n'
  fi
  ok=1
done
echo "---more---"
printf '%s' "$results"
exit 0
