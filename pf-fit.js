/* pf-fit.js — スマホで、進むボタンを画面の中に収める（見える高さ820以下のスマホ。2026-12-30 に700以下で作り、2027-01-02 に820以下へ広げた）
   ・オートのボタンを、上の段（通常時／○回転／残り の行）の左へ移す。左下に浮かせたままだと「10回転」や「▶ 次へ」に重なるため。トナラーと同じ置き方
   ・当たり画面・RUSH中などで進むボタンが下に切れる時だけ、台の画面（#main-screen）を少し縮める（いちばん小さくて76%）
   ・それより背の高いスマホ・タブレット・PCでは何もしない。抽選や玉の計算には触らない
   ・共有の写しを撮る間は、元の大きさに戻す（share.js が付ける share-capturing）
   pf-key.js から読む */
(function () {
  // 820：左下のオートのボタンが「RUSHへ」「次へ」に重なるのも、グールRUSH・超デカRUSHの「スタート」が下に隠れるのも、見える高さ800くらいまで起きるため（横402のiPhoneは、サファリの枠が出ている時 約714）
  const SMALL_H = 820, MIN = 0.76, YOHAKU = 8;
  const main = document.getElementById('main-screen');
  if (!main || innerWidth >= 768 || innerHeight > SMALL_H || window.PF_FIT) return;
  window.PF_FIT = true;
  const RUSH_ONLY = !!document.getElementById('start-btn');   // グールRUSH・超デカRUSH
  const css = document.createElement('style');
  css.textContent = `.share-capturing #main-screen{zoom:1!important}
.pf-hero-sub:has(#pf-auto-btn:not(.hide)){justify-content:flex-start;gap:4px 10px;padding:2px 8px 6px}
.pf-hero-sub #pf-auto-btn,.pf-hero-sub #pf-auto-btn.on{position:static;margin:0;padding:0 12px;min-height:36px;min-width:94px;font-size:13px;letter-spacing:0;white-space:nowrap;box-shadow:none;border-width:1.5px}
.pf-hero-sub #pf-auto-btn small{margin-top:3px}
.pf-hero-sub.pf-fit-t:has(#pf-auto-btn:not(.hide)){gap:4px 6px;padding:2px 6px 6px}
.pf-hero-sub.pf-fit-t>*:not(#pf-auto-btn){zoom:var(--tsume)}
.pf-hero-sub.pf-fit-t #mode-badge{padding:3px 7px;letter-spacing:0}
.pf-hero-sub.pf-fit-t #pf-auto-btn,.pf-hero-sub.pf-fit-t #pf-auto-btn.on{min-width:78px;padding:0 8px}
#main-screen.pf-fit-e img{max-height:30vh;object-fit:contain}
#start-controls #start-btn{position:sticky;bottom:10px;z-index:5;width:240px;height:54px;min-height:0;padding:0;border-radius:999px;font-size:20px;box-shadow:0 0 0 8px rgba(12,10,14,.92)}`;
  if (RUSH_ONLY) css.textContent += '#header .hrow{padding-top:2px;padding-bottom:2px}#header .esup-label,#header .stat-label{line-height:1.2}';   // 上の数字の欄が高いので、すき間を詰める
  document.head.appendChild(css);

  // オートのボタンを上の段へ（上の段が無い機種は、今までどおり左下）
  function ue() {
    const b = document.getElementById('pf-auto-btn'), sub = document.querySelector('.pf-hero-sub');
    if (b && sub && b.parentElement !== sub) sub.prepend(b);
    ichigyou(sub);
  }
  // モードの名前が長い機種（ガンダムSEED・沖海5のRUSH中）は、オートを入れると上の段が2行になる → すき間をつめて1行に。それでも入らない時だけ、字を少し小さく
  function ichigyou(sub) {
    if (!sub || !sub.querySelector('#pf-auto-btn')) return;
    sub.classList.remove('pf-fit-t');
    for (const z of [1, 0.94, 0.88]) {
      if (sub.getBoundingClientRect().height < 56) return;
      sub.classList.add('pf-fit-t');
      sub.style.setProperty('--tsume', z);
    }
  }

  // 進むボタン・回すボタンだけを見る。退店・共有・説明などは切れていてもよい
  const HOKA = /退店|詳細|共有|カード|振り分け|説明|ランキング|最初の画面|スタート$/;
  function shita() {
    let y = 0;
    main.querySelectorAll('button').forEach((b) => {
      if (HOKA.test(b.textContent) || b.closest('details') || !b.getClientRects().length) return;
      y = Math.max(y, b.getBoundingClientRect().bottom + scrollY);
    });
    return y;
  }
  // 上の段が無い機種は、左下のオートのボタンの分もあける
  function yohaku() {
    const b = document.getElementById('pf-auto-btn');
    return b && b.getClientRects().length && getComputedStyle(b).position === 'fixed' ? innerHeight - b.getBoundingClientRect().top + 6 : YOHAKU;
  }
  // 見える高さ：スクロールでアドレス欄が縮むたびに中身の大きさが変わらないよう、一番低い時の高さで決める（横向きにしたら測り直す）
  let takasa = innerHeight, haba = innerWidth;
  function fit() {
    if (innerWidth !== haba) { haba = innerWidth; takasa = innerHeight; }
    takasa = Math.min(takasa, innerHeight);
    main.style.zoom = ''; main.classList.remove('pf-fit-e');
    const ue0 = main.getBoundingClientRect().top + scrollY, waku = takasa - yohaku() - ue0;
    if (!RUSH_ONLY && shita() - ue0 > waku * 1.9) return;   // 結果の一覧など、縮めても入らない長い画面はそのまま
    let z = 1;
    for (let i = 0; i < 7; i++) {
      const y = shita() - ue0;
      if (y <= waku) break;
      if (z <= MIN) {   // 縮めても入らない時は、絵の高さもおさえる
        if (main.classList.contains('pf-fit-e')) break;
        main.classList.add('pf-fit-e');
        continue;
      }
      z = Math.max(MIN, Math.floor(z * Math.min(waku / y, 0.99) * 100) / 100);
      main.style.zoom = z;
    }
  }
  ue(); fit();
  if (RUSH_ONLY) {   // 中だけが書きかわる作りなので、出ているボタンが変わった時だけ測り直す
    let mae = '', t = 0;
    const na = () => [...main.querySelectorAll('button')].filter((b) => b.getClientRects().length).map((b) => b.id + b.className).join();
    new MutationObserver(() => { if (!t) t = setTimeout(() => { t = 0; const k = na(); if (k !== mae) { mae = k; fit(); } }, 60); }).observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'style', 'class'] });
  } else {
    new MutationObserver(() => { ue(); Promise.resolve().then(fit); }).observe(main, { childList: true });   // ほかの部品（回転数のセグなど）が書きかえた後に測る。画面に出る前なので、ちらつかない
  }
  addEventListener('load', () => { ue(); fit(); });
  addEventListener('resize', fit);
  main.addEventListener('load', fit, true);   // 絵は後から読まれて背がのびる
  const head = document.getElementById('header');
  if (head && window.ResizeObserver) new ResizeObserver(() => { ichigyou(document.querySelector('.pf-hero-sub')); fit(); }).observe(head);   // 上の字は、台の画面より後に書きかわる機種がある
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();
