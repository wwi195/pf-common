/* pf-oshi.js — 続けて押した時の押し間違いを防ぐ（2026-12-31）
   ・当たり画面の「続ける」「▶ 次へ」を2回押すと、2回目が次の画面の同じ場所にある「退店する」「約○万円」「スキップ」などに当たっていた。
     画面が切り替わってすぐ（0.35秒）の、同じ場所への2回目だけを効かなくする
   ・同じボタンの連打（10回転など）、場所のちがうボタン、オート・キーボードは今までどおり
   ・退店の確認の窓は、Escキーで閉じる
   抽選や玉の計算には触らない。pf-key.js から読む */
(function () {
  if (window.PF_OSHI) return;
  window.PF_OSHI = true;
  const MA = 350, CHIKAKU = 48;
  const TOMERU = /^(退店する|スキップ|高速消化|最後まで|決着まで|次のあたりまで|\d{2,}回転|[\d,]+万円.*|約?[\d,.]+万円.*|▶?最初.*|.*成績.*)$/;
  const na = (b) => b.textContent.replace(/\s+/g, '');
  let mae = null;   // 前に指で押したボタン
  addEventListener('click', (e) => {
    if (!e.isTrusted || !e.target.closest) return;
    const b = e.target.closest('button,summary');
    if (!b) { mae = null; return; }
    const t = performance.now(), n = na(b);
    if (mae && t - mae.t < MA && n !== mae.n && Math.hypot(e.clientX - mae.x, e.clientY - mae.y) < CHIKAKU && TOMERU.test(n)) {
      e.preventDefault(); e.stopImmediatePropagation();
      mae.t = t;   // 連打が続いている間は止めたままにする
      return;
    }
    mae = { t, n, x: e.clientX, y: e.clientY };
  }, true);
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const b = document.querySelector('#taiten-confirm .tc-no');
    if (b) { e.preventDefault(); b.click(); }
  });
})();
