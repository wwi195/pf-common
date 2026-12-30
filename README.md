# pf-common — 全シミュレーター共通の部品（オーナー 2026-12-19）

ここを直すと、読み込んでいる全機種に反映されます（GitHub Pages：https://wwi195.github.io/pf-common/ 、キャッシュ約10分）。

| ファイル | 中身 |
|---|---|
| pf-hero.js / pf-hero.css | 上の収支ヘッダー・くわしいデータ／通算RUSH成績タブ |
| pf-start.js / pf-start.css | 開いた瞬間の「通常時から打つ／RUSHから打つ」2択（抽選の中身は各機種の window.PF_START） |
| share.js | 共有ボタン・画像化・「Xに投稿」 |
| pf-key.js | PCだけのキー操作（スペース＝進む、1〜4＝回すボタン、A＝オート）。画面のボタンを代わりに押すだけ |
| pf-kaiten.js | 「何回転で起きたか」の数字をデータカウンター風にする。pf-key.js が読みこむ（lab では読まない） |
| pf-ooatari.js | 大当たり回数（大当・最高）とRUSH中の連チャン数（継続）をデータカウンター風にする。今はグールだけ |
| pf-pad.js | 4つの四角と、外れた時の「はずれ」の文字（pfMissHtml・pfMissClear） |
| card.js | 結果カード（ハッシュタグ #パチンコシミュレーター） |
| vendor/html2canvas.min.js | 画面の撮影（MIT） |

## ルール
- 共通にするのは機種の仕様に関係ない「外側」だけ。確率・出玉・RUSHの流れ・演出・効果音は各機種に置く。
- 機種ごとに違うところは、各機種の設定（例：window.PF_START、Share.setup、data-属性）で上書きする。
- 直したら `npm test` と、数機種をローカルで開いて確認してから push（1か所のミスが全機種に出るため）。
- 旧・超デカ（ghouldeka）は対象外（更新しない）。
