/* pf-key.js — PCのキーボード操作（オーナー 2026-12-29「pcのみに、全部搭載してください」）
   スペース＝進む（当たり・演出・結果の画面は進むボタン。回す画面は、最後に押した回し方でもう1回）
   1〜4＝画面の回すボタン（左上から順）　5＝RUSH終了まで　A＝オートの開始・停止
   ・マウスのある端末だけ。スマホ・タブレットでは何もしない
   ・画面に出ているボタンを代わりに押すだけなので、抽選や玉の計算には触らない。押せないボタンはキーでも押せない
   ・退店する／最初の画面に戻る／営業終了の「はい・いいえ」などは、キーでは押さない（DENY）
   ・押しっぱなしでは進まない。共有カードなどの窓が開いている間、文字を入れている間は効かない
   各機種の script.js・pf-auto.js より後で読む */
/* 回転数の数字をデータカウンター風にする部品（pf-kaiten.js）を読む。スマホでも要るので、PCだけの決まりより前に置く。
   試作置き場（lab）では読まない。トナラーは 2026-12-30 オーナー「公開して」で読むようにした */
(function () {
  const me = document.currentScript;
  if (!me || location.hostname.startsWith('lab.')) return;
  const yomu = (f) => { const s = document.createElement('script'); s.async = false; s.src = me.src.replace(/pf-key\.js.*$/, f); document.head.appendChild(s); };
  yomu('pf-kaiten.js?v=2');
  yomu('pf-oshi.js?v=1');   // 続けて押した時の押し間違いを防ぐ
  if (!location.pathname.startsWith('/tonara/')) yomu('pf-fit.js?v=2');   // 画面の低いスマホで、進むボタンを画面に収める。トナラーは座席表があるので別
  if (!location.pathname.startsWith('/tonara/')) yomu('pf-ooatari.js?v=8');   // 大当たり回数のカウンター：全機種（オーナー 2026-12-30「他の機種にも広げて」）。トナラーは上の枠が低いので読まない
  if (!location.pathname.startsWith('/tonara/')) yomu('pf-owari.js?v=1');   // RUSH中の「RUSH終了まで」のボタン（載せる機種は pf-owari.js の中に書いてある。オーナー 2026-12-31）
})();
(function () {
  if (!window.matchMedia || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  const DENY = /handleTaiten|resetGame|handleEigyo|handleNextDay|pfNextDay|pfStay|handleToggle|toggle[A-Z]|Ranking|Share|handleReveal|Pick\(|handleSpecSelect|quickRush|quickStart|startGame|openSettings|doRetire|location\.|detailSetup/;
  const DENY_ID = /^(restart-btn|reset-btn|pause-btn|end-rush-btn|intro-tab-btn|tsukiyama-btn|pf-auto-btn)$/;
  const SPIN = /^(\d+回転|高速消化|スキップ|1発撃つ|決着まで|最後まで|START|スタート|保留\d+個を一気に貯める)$/;   // 回すボタンの並び（1〜4で選べる画面）
  let lastPad = 0;      // 通常時：最後に押した四角（何番目か）
  let lastRush = '';    // RUSH中：最後に押したボタンの名前
  let tabbed = false;   // Tabキーでボタンを選んでいる間は、ブラウザの動きに任せる

  const text = (b) => b.textContent.replace(/\s+/g, '');
  const shown = (b) => b.getClientRects().length > 0 && getComputedStyle(b).visibility !== 'hidden';
  const usable = (b) => shown(b) && !DENY.test(b.getAttribute('onclick') || '') && !DENY_ID.test(b.id) && !b.closest('.sh-row, .pf-result-cards') && (b.hasAttribute('onclick') || b.id || b.disabled);

  // 画面いっぱいの窓が上にかぶさっていたら、その窓
  function cover() {
    let e = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    for (; e && e !== document.body; e = e.parentElement) {
      if (getComputedStyle(e).position !== 'fixed') continue;
      const r = e.getBoundingClientRect();
      if (r.width >= innerWidth * 0.8 && r.height >= innerHeight * 0.8) return e;
    }
    return null;
  }
  function blocked() {
    if (['share-modal', 'complete-overlay', 'taiten-confirm'].some((id) => document.getElementById(id))) return true;
    const s = document.getElementById('pf-start');
    return !!s && s.style.display !== 'none' && shown(s);
  }
  function buttons() {
    const c = cover();
    const root = c && c.id === 'ov' ? c : document.getElementById('main-screen') || document.getElementById('ctrl');   // #ov・#ctrl は牙狼7500
    if (!root || (root.id === 'ov' && root.querySelector('select'))) return [];
    const list = [...root.querySelectorAll('button')].filter(usable);
    if (!c || c === root) return list;
    return list.filter((b) => {   // 演出の幕の上に出ているボタンだけ押せる
      const r = b.getBoundingClientRect();
      const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return e && b.contains(e);
    });
  }
  function group(list) {
    const pad = list.filter((b) => b.classList.contains('pf-pad-b'));
    if (pad.length) return { pad: true, list: pad };
    const ima = list.filter((b) => !b.classList.contains('pf-owari'));   // 「RUSH終了まで」は 5 だけ。1〜4とスペースでは押さない
    return ima.some((b) => SPIN.test(text(b))) ? { pad: false, list: ima } : null;
  }
  const canPress = (b) => !!b && !b.disabled && !(b.classList.contains('pf-pad-b') && !b.hasAttribute('onclick')) && !(b.closest('.pf-pad') && b.closest('.pf-pad').querySelector('.pfa-count'));
  const press = (b) => { if (canPress(b)) b.click(); };

  function space() {
    const list = buttons();
    const g = group(list);
    if (g) {
      if (g.pad) { press(g.list[lastPad]); return; }
      const same = g.list.find((b) => text(b) === lastRush);
      press(canPress(same) ? same : g.list.find(canPress));
      return;
    }
    const step = window.PF_AUTO && PF_AUTO.steps && PF_AUTO.steps[PF_AUTO.state()];
    const main = typeof step === 'string' && list.find((b) => (b.getAttribute('onclick') || '').startsWith(step + '('));
    if (main) press(main);          // 演出中で押せない間は待つ
    else press(list.find(canPress));
  }

  // マウスで押した回し方も覚える
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('button');
    if (!b) return;
    if (b.classList.contains('pf-pad-b')) lastPad = Math.max(0, [...b.parentNode.querySelectorAll('.pf-pad-b')].indexOf(b));
    else if (SPIN.test(text(b)) && b.closest('#main-screen')) lastRush = text(b);
  }, true);
  document.addEventListener('pointerdown', () => { tabbed = false; }, true);

  let eat = false;
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Tab') { tabbed = true; return; }
    if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
    const n = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
    if (e.code !== 'Space' && e.code !== 'KeyA' && !n) return;
    const f = document.activeElement;
    if (f && (f.isContentEditable || /^(TEXTAREA|SELECT)$/.test(f.tagName) || (f.tagName === 'INPUT' && !/^(button|checkbox|radio)$/.test(f.type)))) return;
    if (tabbed && f && f !== document.body) return;
    if (blocked()) return;
    e.preventDefault();             // スペースで画面が下に動かないように
    eat = true;
    if (f && f !== document.body && f.blur) f.blur();
    if (e.repeat) return;           // 押しっぱなしでは進まない
    const auto = document.getElementById('pf-auto-btn');
    if (e.code === 'KeyA') { if (auto && shown(auto)) auto.click(); return; }
    if (window.PFAuto && PFAuto.isOn()) return;   // オート中は、Aで止めてから
    if (e.code === 'Space') { space(); return; }
    const list = buttons(), g = group(list);
    if (n[1] === '5') press(list.find((b) => b.classList.contains('pf-owari')));
    else if (g) press(g.list[Number(n[1]) - 1]);
  });
  document.addEventListener('keyup', (e) => { if (eat) { e.preventDefault(); eat = false; } });
  // 回転率などを選び終わったら、すぐキーで回せるように
  document.addEventListener('change', (e) => { if (e.target.tagName === 'SELECT') e.target.blur(); });

  // 小さい説明：ゲームの画面の右横、4つの四角の高さ。窓が狭くて横に置けない時は右下
  const css = document.createElement('style');
  css.textContent = `#pf-key-hint{position:fixed;z-index:49;right:max(12px,calc(50vw - 183px));bottom:18px;padding:7px 11px;border-radius:9px;background:rgba(20,20,28,.86);
color:#fff;font:700 12px/1.5 sans-serif;pointer-events:none;border:1px solid rgba(255,255,255,.25)}
#pf-key-hint b{display:inline-block;margin-right:4px;padding:0 6px;border-radius:4px;background:#fff;color:#1a1a22}
#pf-key-hint span+span{margin-left:9px}
@media (min-width:760px){#pf-key-hint{right:auto;left:calc(50vw + 203px);top:200px;bottom:auto}#pf-key-hint span{display:block}#pf-key-hint span+span{margin:5px 0 0}}`;
  document.head.appendChild(css);
  const hint = document.createElement('div');
  hint.id = 'pf-key-hint';
  const has = (id) => document.getElementById(id);
  hint.innerHTML = '<span><b>スペース</b>進む</span>' + (window.pfPadHtml ? '<span><b>1〜4</b>回す</span>' : '') + (has('pf-auto-btn') ? '<span><b>A</b>オート</span>' : '');
  document.body.appendChild(hint);
  let watched = null;   // 最初の2択画面（pf-start.js）は、あとから作られる
  const paint = () => {
    const box = has('pf-start');
    if (box && box !== watched) { watched = box; new MutationObserver(paint).observe(box, { attributes: true, attributeFilter: ['style', 'class'] }); }
    hint.style.display = blocked() ? 'none' : '';
  };
  new MutationObserver(paint).observe(document.body, { childList: true });
  paint();
})();
