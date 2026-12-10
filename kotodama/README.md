# ことだまバトル

ひらがなの文字札をならべて言葉を作ると、その言葉がHPと攻撃を持って戦うゲーム。

- 遊ぶページ: https://aass1010.github.io/cards2/kotodama/
- いまの版: v0.25（対CPUと、友だち対戦）。手書きの図鑑399語と、手で書いた「大きな図鑑」（`src/game/z2/`。書き足し中）がページに入っている。そこにある読みは待たずに出る。どちらにもない言葉は「受付係」がAIに聞いて判定する（試運転中。試しに登録された言葉は、あとで一度まっさらにする）。
- 友だち対戦: タイトルの「友だちと対戦する」で部屋を作り、出てきたURLを友だちに送る。友だちは開くだけ（登録もアプリもいらない）。決まりは対CPUと同じ。どちらも、1体を作るのは60秒まで（AIの判定中は時計が止まる。時間切れは「じかんぎれ」の札。のこり10秒からは手札のすぐ上に大きく出る）。
- このフォルダは、札の卓の置き場の中に間借りしている。**このフォルダの外（札の卓のファイル）には触れないこと。**

## 中身

| ファイル | 中身 |
|---|---|
| `index.html` | 遊ぶページ。これ1つで動く（`src/game/build.py` が作る `dist/index.html` の写し） |
| `uketsuke.gs` | 受付係のプログラム（Googleシートの中に貼るもの）。`src/uketsuke/uketsuke.gs` と同じ |
| `prompt.json` | AIへの頼み方（文章・使うAI・考える深さ）。受付係が2分ごとにここを読むので、**このファイルを直して送るだけで、受付係を貼り直さずにAIへの頼み方を変えられる**。数値の目安と見本、ひとことの見本もここ。`src/uketsuke/prompt.json` と同じ中身にしておく |
| `src/game/` | ページのもと。`template.html`（骨組みと見た目）、`script.js`（本体）、`sound.js`（音）、`zukan.txt`（手書きの図鑑。1行が「よみ・表記・絵文字・ジャンル・HP・攻撃・ひとこと」）、`build.py`（1つにまとめる）、`config.json`（受付係のURL。空なら手書きの図鑑だけ） |
| `src/uketsuke/` | 受付係のプログラムの大もと（`uketsuke.template.gs`）。AIへの頼み方と数値の目安もここ。`build.py` が手書きの図鑑の表記を入れて `uketsuke.gs` を作る |
| `src/sim/` | 作業場で確かめるための代役（受付係のプログラムそのものを動かす `daiyaku.js`、Googleの部品の代わり `gas_mock.js`、AIの代わり `fake_ai.js`、友だち対戦の通り道 ntfy.sh の代わり `toorimichi.js`）と、合格テスト `test_a.js` |
| `src/game/z2/*.txt`、`zukan2.txt`、`check_zukan2.py` | 大きな図鑑（手で書いた第2部）。`z2/` の中のファイルを名前の順につなげたものが `zukan2.txt`。`python3 check_zukan2.py` が点検して書き出す（読みが文字札で作れるか、数値が5きざみ・合計950まで、手書きの399語と重ならないか）。ここに出てくる読みは「同じ読みの言葉をぜんぶ書いた」あつかいで、AIには聞きに行かない |
| `version.txt` | 版の番号だけ。ページが開いたときに見て、新しい版が出ていたら自分で読み直す |
| `src/game/t*.py` | 画面の検査（t8 対戦、t9 引き直し、t10 受付係とのやりとりを2台ぶん、t11 えらぶ画面の重なり、t12 友だち対戦を2台ぶん、t6 音） |

## 直すときの流れ

1. `src/` の中身を `/home/claude/` に写す（検査がその道筋で書いてある: `/home/claude/game/`、`/home/claude/sim/`、`/home/claude/uketsuke/`）。
2. `cd /home/claude/game && mkdir -p shots && python3 build.py`
3. 別の窓で `node /home/claude/sim/daiyaku.js 8787` と `node /home/claude/sim/toorimichi.js 8788`
4. `node /home/claude/sim/test_a.js 8787 --real`、`python3 t10.py`、`python3 t11.py`、`python3 t12.py`、`python3 t8.py`、`python3 t9.py` が全部通ることを見る。
5. `dist/index.html` を、このフォルダの `index.html` に写す。`uketsuke.gs` と `prompt.json` も同じように写す。
6. 受付係のプログラム（`uketsuke.gs`）を変えたときだけ、持ち主がGoogleシートの中に貼り直して「デプロイを管理 → 新バージョン」で公開し直す必要がある。`prompt.json` だけの直しなら、いらない。

## 決まり

- ゲームのルールと見た目、手書きの図鑑399語は、持ち主と決めたもの。変えるときは、持ち主の了解を取る。
- AIの鍵は、受付係（Googleシートの中の設定）にだけ置く。このフォルダにも、ページにも書かない。
- 端末に覚えるデータの名前は `kotodama.` で始める（同じ住所の札の卓は `fuda2-` を使っている。保存場所を分け合っているので、大きくしすぎない）。
- 友だち対戦の通り道は ntfy.sh の `kotodama1-部屋の名前`（札の卓の `maoufuda2-`、3枚ならべの `narabe3-` とは混ざらない）。通り道はだれでも読めるので、流すのは短い知らせだけ。相手の言葉は、2人とも3体そろえるまで「中身を当てられない印」しか流さない。1試合で1人が送るのは10通ほど（ntfy.sh は1つの回線から1日250通まで）。
