// RUSH・ST・時短中の「10回転」ボタン。10回転ぶんを一瞬でまとめて回す。残り10回以下なら、残りを一括で消化する（オーナー 2026-12-28）。
// 最後の10回を1回転ずつ見せるのは「高速消化」とオートだけ。各機種の script.js より前に読む。
// pfSpin10({
//   remaining()  残り回数
//   spin()       1回転。当たり・終わりで画面が変わったら true
//   toIdle()     待ち画面を出し直す
//   busy()       高速消化などの途中なら true
//   lock(v)      使っていない（1回転ずつ見せていた時の名残。各機種はそのまま渡してくる）
// })
(function () {
  window.pfSpin10 = function (o) {
    if (o.busy() || o.remaining() <= 0) return;
    const state = game.state;
    for (let i = 0; i < 10 && o.remaining() > 0; i++) {
      if (o.spin()) return;
    }
    if (game.state === state) o.toIdle();
  };
})();
