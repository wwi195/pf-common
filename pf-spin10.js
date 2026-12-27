// RUSH・ST・時短中の「10回転」ボタン。残り10回までは今までどおりまとめて回し、残り10回からは1回転ずつ0.2秒で見せる。
// 高速消化の最後の10回と同じ見せ方にそろえる（オーナー 2026-12-28）。各機種の script.js より前に読む。
// pfSpin10({
//   remaining()  残り回数
//   spin()       1回転。当たり・終わりで画面が変わったら true
//   toIdle()     待ち画面を出し直す
//   busy()       高速消化などの途中なら true
//   lock(v)      途中かどうかの印（オートはこれを見て待つ）
// })
(function () {
  const SLOW_FROM = 10;
  const SLOW_MS = 200;
  window.pfSpin10 = function (o) {
    if (o.busy() || o.remaining() <= 0) return;
    let left = 10;
    while (left > 0 && o.remaining() > SLOW_FROM) {
      left--;
      if (o.spin()) return;
    }
    if (left < 10) o.toIdle();
    if (left <= 0) return;

    const state = game.state;
    const freeze = () => document.querySelectorAll('#main-screen button').forEach((b) => { b.disabled = true; });
    o.lock(true);
    freeze();
    // 印を外してから画面を出し直す（逆だとオートが待ち続ける）
    const finish = () => {
      o.lock(false);
      if (game.state === state) o.toIdle();
    };
    let last = performance.now();
    let acc = SLOW_MS; // 押した瞬間に1回目
    const tick = (now) => {
      if (game.state !== state) { o.lock(false); return; } // 退店などで画面が変わった
      acc = Math.min(acc + (now - last), 1000);
      last = now;
      while (acc >= SLOW_MS) {
        acc -= SLOW_MS;
        left--;
        if (o.spin() || left <= 0 || o.remaining() <= 0) { finish(); return; }
        const num = document.getElementById('st-remaining-num');
        if (num) num.textContent = o.remaining();
        else { o.toIdle(); freeze(); }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
})();
