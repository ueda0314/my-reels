# 動画の作り方（AIが読む）

動画は `videos/<slug>/script.json` 1つで決まる。3Dの絵・動き・カメラ・字幕・効果音・表紙・投稿文は、ここから自動で作られる。

## テーマから動画まで

1. **調べる** … `research/trusted_sites.txt` のサイトだけを読む。一次資料（論文・公的機関・公式）を優先。反論や例外が無いかも探す。使う主張ごとに、原文の引用を `videos/<slug>/sources.json` に残す:
   `[{"claim": "台本の主張", "quote": "資料の原文そのまま", "url": "https://..."}]`
2. **型を選ぶ** … `templates/quiz.json`（クイズ）／`explain.json`（解説）／`ranking.json`（ランキング）を写して始める。見本: `videos/sample-quiz`、`videos/sample-explain`
3. **台本を書く** … 下の「台本のコツ」
4. **動きを付ける** … 下の一覧から選ぶ。1場面に2〜4個
5. **チェック** … ✗ が0になるまで直す
   ```bash
   python3 pipeline/check_script.py videos/<slug>/script.json
   pip install -q budoux==0.7.0 numpy pillow; (cd video3d && npm ci)
   cd video3d; export NODE_PATH=$(npm root -g)
   DRAFT=1 python3 tts.py <slug> && python3 check.py <slug>     # 声なしの下書き。VOICEVOX が無くても動く
   node shot.js <slug> sheet                                    # 1秒ごとの静止画 → videos/<slug>/out/sheet/
   ```
   手元で動かないときは、プルリクエストを出せば GitHub が同じチェックをして、静止画を Artifacts に置く
6. **静止画を見る** … 物の見え方、文字との重なり、話と絵が合っているか
7. **プルリクエスト** … マージされると本番の声で動画ができ、【確認】Issue が届く

## 台本のコツ

- 最初の1文（hook）は34文字まで。答えが気になる問いか、当たり前を疑う一言にする
- 1場面 = 1つのこと。ナレーションは62文字まで。全体で40〜60秒
- 見出し（`head`）は2行、1行13文字まで。`hl` は強調する行の番号（0から）
- **答えを先に出さない。** 答えが入る見出しは `"hlOn": "言葉"` で、その言葉を言う瞬間に出す。`"answer"` に答えの言葉を書いておくと、先に出ていないかを自動で調べる
- 解説は「予想（普通ならこうなるはず）」のすぐ次に「ところが実際は」を置き、続けて読んで話がつながるか確かめる
- 読みまちがえる言葉は `"yomi"` に読みを書く
- 言い切らない。例外や限界は `citation.note` に書く

## 場面の書き方

```json
{ "id": "peanut", "say": "次は、ピーナッツ。細かくひいて入れる、味の決め手なのだ。",
  "head": ["材料2", "ピーナッツ"], "hl": 1, "cam": ["right", "near"],
  "acts": [ { "do": "drop", "item": "peanut", "count": 3, "on": "ピーナッツ", "color": "#c58f52" },
            { "do": "label", "text": "味の決め手！", "to": "pot", "color": "y", "on": "味の決め手" } ] }
```

- `on` … 動き出す時。ナレーションの中の言葉（その言葉を読み始める瞬間）か、場面の頭からの秒。`"wait": 0.3` で少し遅らせる
- `set` … 部屋。場面ごとに変えられる。`keep: true` … 前の場面の物を残す（書かなければ片づく）
- `cam` … カメラ。2つ以上並べるとカットが変わる。書かなければ自動

**部屋:** `kitchen`（鍋つき。材料を入れる動画）/ `room` / `lab` / `shop` / `street` / `stage`（台の上。数字やランキング）

**カメラ:** `front` `near`（寄り） `left` `right` `high` `low` `far`。`{"view":"near","on":"物の名前"}` で物に寄る

**置き場所（at / to）:** `center` `left` `right` `back` `frontleft` `frontright`、`row`（同じ場面の row どうしを横一列に並べる）、`[x, y, z]`

## 動き

| do | 何が起きるか | 主な書き方 |
|---|---|---|
| `show` | 上から弾んで出る | `item` か `who`、`at`、`size`、`from: "left"`（人が歩いて入る） |
| `drop` | 鍋に落ちて、しぶきが上がり、色が変わって具が浮かぶ | `item`（複数なら並び）、`count`、`color`（スープの色） |
| `stir` | おたまで混ぜる | `sec` |
| `move` / `walk` | 物が弧を描いて移る／人が歩く | `item` か `who`、`to` |
| `give` | 人から人へ渡す | `who`、`to`、`item` |
| `gesture` | 人のしぐさ | `who`、`pose`: think / point / cheer / hold / shrug / work / idle / nod / shake |
| `say` | 口を動かして吹き出し | `who`、`text`（10文字くらいまで） |
| `label` | 物の上に札 | `text`、`to`、`color`: red / teal / blue / y / w、`big` |
| `bars` | 棒グラフが1本ずつ伸びる | `bars: [{label, value, text, cls}]`、`gap` |
| `grid` | たくさん並べて数を見せる | `item`、`n`、`per`（横の数）、`at`、`id` |
| `count` | 3・2・1 のカウントダウン | `sec` |
| `reveal` | 光と紙ふぶきで答えが出る | `item` |
| `shake` / `hide` / `confetti` | 揺れる／消える／紙ふぶき | `item` |

**人** は `cast` に書き、`who` か `item` で呼ぶ: `"cast": {"a": {"shirt": "#2a9d8f", "hair": "#5b3a26", "style": "bun / long", "glasses": true, "coat": true}}`

**部品:** 食べ物 beef peanut rice annatto bananaflower eggplant beans greens paste stew tomato carrot onion egg apple fish bread jar cup ／ もの book phone laptop clock coin bill box gift pill bulb heart brain flask key mail magnifier trophy bed table chair tree house car sign（`text`） card（`text`） plant　（`color` で色を変えられるもの: jar cup book phone box gift heart flask table chair house car）

## 無い部品を足す

`videos/<slug>/items.js` に書く。床に置いた状態（底が y=0）、正面が +z、高さ 0.5 くらい。丸・箱・円柱・回転体の組み合わせで作り、**特徴を2〜3個**入れる（1色の丸だけにしない）。同じ名前にすれば、元の部品を置きかえられる。

```js
import {V, mat, ball, box, cyl, lathe, tube, limb} from '/video3d/parts.js';
export default {
  lemon(g) {
    ball(.2, mat(0xffd83b, {roughness: .35}), V(0, .2, 0), g, [1.25, 1, 1]);
    ball(.05, mat(0xf2c62c), V(.25, .2, 0), g);
    limb(V(-.24, .2, 0), V(-.3, .24, 0), .015, mat(0x5a8f3c), g);
  },
};
```

## 同じに見えないように

型と部品が同じでも、テーマごとに部屋・色・カメラ・見せ方を変える。似た動画の量産は SNS に嫌われ、YouTube では収益化の対象外になることがある。前の2本と同じ部屋・同じフックの言い方は避ける。
