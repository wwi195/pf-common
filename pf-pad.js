// 通常時の回すボタン（1回転・10回転・1万円・1000回転の4つの四角）。オーナー 2026-12-28：丸いSTARTボタンの代わり。
// 1万円は「1万円分回す」ボタンの代わり（回転数は各機種の tenThousandYenSpins()）。1000回転は、オートをカウントアップにした代わりの一気に回すボタン。
// 各機種の script.js より前に読み、待ち画面で pfPadHtml(押せるか) を呼ぶ。
// 右下だけ機種ごとに変えられる：pfPadHtml(押せるか, { big, small, call })（エヴァ15の「次のあたりまで」。オーナー 2026-12-28）
// 1回転は handleStart()、10回転からは autoSpin(回転数)。当たり・営業終了で止まるのは各機種の autoSpin が受け持つ。
(function () {
  // 操作の案内：4つの四角の上に出す（オーナー 2026-12-31「1と10の上に、なにをすればゲームが進むか、明記して」「まとめて入れる」）。
  // 文字の色は、白い画面の機種でも読めるよう、その画面の色を継ぐ。トナラーは画面がせまいので出さない。機種の側に自分の案内（PAD_ANNAI）がある時も出さない
  const ANNAI = /\/tonara/.test(location.pathname) ? '' : '<p class="pf-annai">▼ ボタンを押すと、台が回ります<small>図柄がそろえば大当たり</small></p>';
  window.pfPadHtml = function (interactive, last) {
    const on = interactive !== false;
    const yen = typeof tenThousandYenSpins === 'function' ? Math.round(tenThousandYenSpins()) : 179;
    const cells = [[1, '1', '回転'], [10, '10', '回転'], [yen, '1万円', `約${yen}回転`], last ? [last.call, last.big, last.small] : [1000, '1000', '回転']];
    return `${typeof PAD_ANNAI === 'string' ? '' : ANNAI}<div class="pf-pad${on ? '' : ' off'}" role="group" aria-label="回す数">${cells.map(([n, big, small]) =>
      `<button type="button" class="pf-pad-b${typeof n === 'string' ? ' word' : ''}"${on ? ` onclick="${typeof n === 'string' ? n : n === 1 ? 'handleStart()' : `autoSpin(${n})`}"` : ''} aria-label="${typeof n === 'string' ? big + small : big === '1万円' ? `1万円分（約${n}回転）` : `${n}回転`}"><b>${big}</b><span>${small}</span></button>`).join('')}</div>`;
  };
  // リーチ・先バレなどが外れた時の「はずれ」の文字（オーナー 2026-12-29「はずれと文字で表さないとあかん」）。画面は増やさず、4つの四角の下に出し、次に回したら消す。
  // 外れた時に game.missNote = pfMissHtml(連続中などの知らせ, 言葉) を入れて通常の画面へ。言葉を '' にすると知らせだけ（エヴァ15は絵で分かるので）
  window.pfMissHtml = (note, word = 'はずれ') => (word || note ? `<div class="pf-miss" role="status">${word ? `<p class="pf-miss-w">${word}</p>` : ''}${note || ''}</div>` : '');
  window.pfMissClear = () => {   // 1回転ごとに呼ぶ。オートは画面を描き直さずに回すので、出ている文字も消す
    if (!game.missNote) return;
    game.missNote = '';
    document.querySelectorAll('.pf-miss').forEach((e) => e.remove());
  };
  const st = document.createElement('style');
  st.textContent = `.pf-annai{margin:6px auto 0;text-align:center;font-size:16px;font-weight:800;line-height:1.5;color:inherit}
.pf-annai small{display:block;font-size:12px;font-weight:400;opacity:.75}
.pf-pad{position:relative;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:10px;width:196px;max-width:100%;height:148px;margin:0 auto;box-sizing:border-box}
.pf-pad-b{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:0;min-height:44px;margin:0;padding:0 2px;border-radius:12px;border:3px solid var(--pf-lt,#ffe58a);box-sizing:border-box;cursor:pointer;color:#fff;font-family:inherit;font-weight:bold;line-height:1;background:radial-gradient(circle at 35% 30%,var(--pf-lt,#ffe58a),var(--pf-main,#d4a017) 48%,var(--pf-dk,#5a3f08));box-shadow:0 0 14px rgba(var(--pf-main-rgb,212,160,23),.45),0 3px 8px rgba(0,0,0,.18);transition:transform .1s,box-shadow .1s;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.pf-pad-b b{font-size:26px;letter-spacing:1px;text-shadow:0 1px 3px rgba(0,0,0,.6)}
.pf-pad-b span{font-size:12px;letter-spacing:1px;text-shadow:0 1px 2px rgba(0,0,0,.6)}
.pf-pad-b.word{gap:6px}.pf-pad-b.word b,.pf-pad-b.word span{font-size:15px;letter-spacing:0;white-space:nowrap;text-shadow:0 1px 3px rgba(0,0,0,.6)}
.pf-pad-b:active{transform:scale(.94)}
.pf-pad-b:focus-visible{outline:3px solid #fff;outline-offset:2px}
.pf-pad.off .pf-pad-b{cursor:default}
.pf-miss{display:flex;flex-direction:column;align-items:center;gap:6px;width:100%}
.pf-miss-w{margin:0;padding:5px 22px;border-radius:999px;background:#2b2d38;border:1px solid rgba(255,255,255,.35);color:#fff;font-size:20px;font-weight:700;line-height:1.3;letter-spacing:.08em}`;
  document.head.appendChild(st);
})();
