// 通常時の回すボタン（1・10・50・100回転の4つの四角）。オーナー 2026-12-28：丸いSTARTボタンの代わり。
// 各機種の script.js より前に読み、待ち画面で pfPadHtml(押せるか) を呼ぶ。
// 1回転は handleStart()、10回転からは autoSpin(回転数)。当たり・営業終了で止まるのは各機種の autoSpin が受け持つ。
(function () {
  const COUNTS = [1, 10, 50, 100];
  window.pfPadHtml = function (interactive) {
    const on = interactive !== false;
    return `<div class="pf-pad${on ? '' : ' off'}" role="group" aria-label="回す数">${COUNTS.map((n) =>
      `<button type="button" class="pf-pad-b"${on ? ` onclick="${n === 1 ? 'handleStart()' : `autoSpin(${n})`}"` : ''} aria-label="${n}回転"><b>${n}</b><span>回転</span></button>`).join('')}</div>`;
  };
  const st = document.createElement('style');
  st.textContent = `.pf-pad{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:10px;width:196px;max-width:100%;height:148px;margin:0 auto;box-sizing:border-box}
.pf-pad-b{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:0;min-height:44px;margin:0;padding:0 2px;border-radius:12px;border:3px solid var(--pf-lt,#ffe58a);box-sizing:border-box;cursor:pointer;color:#fff;font-family:inherit;font-weight:bold;line-height:1;background:radial-gradient(circle at 35% 30%,var(--pf-lt,#ffe58a),var(--pf-main,#d4a017) 48%,var(--pf-dk,#5a3f08));box-shadow:0 0 14px rgba(var(--pf-main-rgb,212,160,23),.45),0 3px 8px rgba(0,0,0,.18);transition:transform .1s,box-shadow .1s;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.pf-pad-b b{font-size:26px;letter-spacing:1px;text-shadow:0 1px 3px rgba(0,0,0,.6)}
.pf-pad-b span{font-size:12px;letter-spacing:1px;text-shadow:0 1px 2px rgba(0,0,0,.6)}
.pf-pad-b:active{transform:scale(.94)}
.pf-pad-b:focus-visible{outline:3px solid #fff;outline-offset:2px}
.pf-pad.off .pf-pad-b{cursor:default}`;
  document.head.appendChild(st);
})();
