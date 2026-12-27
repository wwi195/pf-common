'use strict';
// ---- 開いた瞬間の2択（通常時から打つ／RUSHから打つ）オーナー 2026-12-19 ----
// 各機種の script.js で window.PF_START を定義してから、このファイルを読み込む。
//   rushStart()  : RUSHに入る初当たりを振り分けどおりに抽選して、RUSHの入口の画面へ進める
//   endHandlers  : RUSH終了画面の「通常へ戻る」ボタンが呼ぶ関数名（配列）。RUSHから打つ時はこのボタンを差し替える
//   reset()      : ゲームを最初の状態に戻す関数
// RUSHから打つ時は投資なし。収支は「―」表示。RUSH1回で完結（通常時には戻らない）。
(() => {
  const C = () => window.PF_START || {};
  let box = null;
  window.PF_RUSH_ONLY = false;

  function main() { return document.getElementById('main-screen'); }

  function show() {
    const m = main();
    if (!m) return;
    if (!box) {
      box = document.createElement('div');
      box.id = 'pf-start';
      box.innerHTML = `
        <p class="pfs-catch">どこから打つ？</p>
        <button type="button" class="pfs-btn pfs-normal"><span class="pfs-t">通常時から打つ</span><span class="pfs-s">いつもどおり1回転目から</span></button>
        <button type="button" class="pfs-btn pfs-rush"><span class="pfs-t">RUSHから打つ</span><span class="pfs-s">初当たりからRUSH1回で完結（投資なし）</span></button>`;
      box.querySelector('.pfs-normal').addEventListener('click', startNormal);
      box.querySelector('.pfs-rush').addEventListener('click', startRush);
      m.parentNode.insertBefore(box, m);
    }
    box.style.display = '';
    m.style.display = 'none';
    window.scrollTo({ top: 0 });
  }
  function hide() {
    if (box) box.style.display = 'none';
    const m = main();
    if (m) m.style.display = '';
  }
  function startNormal() {
    window.PF_RUSH_ONLY = false;
    hide();
  }
  function startRush() {
    window.PF_RUSH_ONLY = true;
    hide();
    C().rushStart();
    paintMoney();
    window.scrollTo({ top: 0 });
  }
  let quiet = false; // 「もう一回RUSHから」の時は選択画面を出さない
  function again() {
    quiet = true;
    try { C().reset(); } finally { quiet = false; }
    startRush();
  }
  function toTop() {
    window.PF_RUSH_ONLY = false;
    C().reset();
    show();
  }

  // RUSHから打つ時は、RUSH終了画面の「通常へ戻る」を「もう一回／最初の画面へ」に差し替える
  function swapEndButtons() {
    if (!window.PF_RUSH_ONLY) return;
    const names = C().endHandlers || [];
    main().querySelectorAll('button[onclick]').forEach((b) => {
      const oc = b.getAttribute('onclick') || '';
      if (!names.some((n) => oc.startsWith(n + '('))) return;
      const wrap = document.createElement('div');
      wrap.className = 'pfs-end';
      wrap.innerHTML = `<button type="button" class="btn-action pfs-again">▶ もう一回RUSHから</button>
        <button type="button" class="btn-sub pfs-top">▶ 最初の画面に戻る</button>`;
      wrap.querySelector('.pfs-again').addEventListener('click', again);
      wrap.querySelector('.pfs-top').addEventListener('click', toTop);
      b.replaceWith(wrap);
    });
  }
  // RUSHから打つ時は回転数が0なので「0回転で大当たり」のような行は出さない
  function hideZeroSpin() {
    if (!window.PF_RUSH_ONLY) return;
    main().querySelectorAll('p, div, span').forEach((el) => {
      if (el.children.length) return;
      if (/^\s*0\s*回転(で|目|以内)/.test(el.textContent)) el.style.display = 'none';
    });
  }
  // 投資が無いので収支は出さない
  function paintMoney() {
    if (!window.PF_RUSH_ONLY) return;
    const el = document.getElementById('shuushi-value');
    if (el && el.textContent !== '―') el.textContent = '―';
  }

  function init() {
    const m = main();
    if (!m || !window.PF_START) return;
    new MutationObserver(() => { swapEndButtons(); hideZeroSpin(); paintMoney(); }).observe(m, { childList: true, subtree: true });
    // 退店→「最初の画面に戻る」（resetGame）で、遊び方の選択画面（この2択）に戻す（オーナー 12/20）
    if (typeof window.resetGame === 'function' && !window.resetGame.pfStart) {
      const origReset = window.resetGame;
      const wrapped = function () {
        const r = origReset.apply(this, arguments);
        if (!quiet) { window.PF_RUSH_ONLY = false; show(); }
        return r;
      };
      wrapped.pfStart = true;
      window.resetGame = wrapped;
    }
    const sh = document.getElementById('shuushi-value');
    if (sh) new MutationObserver(paintMoney).observe(sh, { childList: true, characterData: true, subtree: true });
    show();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.PFStart = { show, startRush, startNormal };
})();
