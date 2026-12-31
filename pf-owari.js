// 「RUSH終了まで」：RUSH中のボタンの下に1つ足す。押すと、RUSHの結果の画面まで一気に進む
// （オーナー 2026-12-31「ラッシュ終了までスキップを搭載しようかと思う」→ P北斗の拳 暴凶星で試して、15機種へ「広げて」）
// pf-key.js から読む。載せるのは、下の KISHU に書いた機種だけ。抽選は、画面の「スキップ」「10回転」と同じ関数を使うので、確率も出玉も変わらない
(function () {
  const A = window.PF_AUTO, M = document.getElementById('main-screen');
  const koko = location.hostname === 'pachi-fukabori.com' ? location.pathname.split('/')[1] : location.hostname.split('.')[0];
  // gamen＝ボタンを出す画面（無ければ PF_AUTO.rushIdle の1つ目）　soba＝この下に出す　owari＝止まる画面（無ければ PF_AUTO.rushEndStates）　tobu＝待つ演出の代わりに呼ぶ物
  const KISHU = {
    pboukyousei: {}, boukyousei: {}, ghoul: {}, 'rezero-oni2': {}, garo13: {}, shanfro: {}, gundamseed: {}, lycoris: {}, megami: {}, kinniku: {}, bancho99: {}, okikai5: {},
    ghouldeka: { gamen: ['rush_idle'], soba: ['.rush-btn'] },
    oumi5sp: { gamen: ['rush_idle', 'jitan_idle'], owari: ['rush_session_result'] },   // 残保留の抽選は、いつも通り結果の画面のあとに自分で
    ring: { soba: ['.rush-spin-btns', '.btn-sub', '.gasha-button'], tobu: { te_rakka: () => setState('rush_hit') } },   // 最初の5回は保留の画面で、ボタンの形が違う
    juoh: { tobu: { charge: () => {
      const v = game.chargeView;
      if (!v.plan) { handleChargeStep(); return; }
      if (!v.judged) { handleJudgment(); return; }   // サバンナチャンス以外は、ここで結果まで進む
      while (game.charge.phase !== 'done') stepCharge();
      handleChargeFinish();
    } } },
  };
  const K = KISHU[koko];
  if (!K || !A || !M || window.pfRushOwari) return;
  const rushIdle = [].concat(A.rushIdle || []), gamen = K.gamen || rushIdle.slice(0, 1), idle = gamen.concat(rushIdle);
  const owari = [].concat(K.owari || A.rushEndStates || [], A.normalIdle, A.stopStates || [], A.pauseStates || []);
  const NAI = {};   // 進め方が分からない画面
  // 画面に出ていて押せるボタンの、関数の名前
  function botan(re) {
    const b = [...M.querySelectorAll('button[onclick]')].find((x) => !x.disabled && re.test(x.textContent.trim()));
    const m = b && /^(\w+)\(\)$/.exec(b.getAttribute('onclick'));
    return m && m[1];
  }
  function itte(s) {
    if (K.tobu && K.tobu[s]) return K.tobu[s]();
    const f = idle.includes(s) && (botan(/^スキップ/) || botan(/^10回転$/));   // 残り10回は「スキップ」が押せないので「10回転」
    if (f) return window[f]();
    const h = A.steps && A.steps[s];
    if (h) return typeof h === 'function' ? h() : window[h]();
    return rushIdle.includes(s) ? A.rushSpin() : NAI;
  }
  window.pfRushOwari = function () {
    if (!gamen.includes(A.state()) || (A.fastBusy && A.fastBusy())) return;
    const t = performance.now();
    let mae = '', onaji = 0;
    while (performance.now() - t < 10000) {
      const s = A.state();
      if (owari.includes(s) || document.getElementById('complete-overlay')) return;
      const ima = s + M.textContent;
      onaji = ima === mae ? onaji + 1 : 0; mae = ima;
      if (onaji > 60 || itte(s) === NAI) return;   // 進まない時は、その画面で止める
    }
  };
  const st = document.createElement('style');
  st.textContent = '.share-capturing #main-screen{zoom:1!important}.pf-owari{display:block;width:100%;max-width:320px;min-height:44px;margin:0 auto;padding:0 12px;border-radius:10px;border:1px solid #6b7280;background:#23262e;color:#fff;font-family:inherit;font-size:14px;font-weight:700;line-height:1.2;cursor:pointer;touch-action:manipulation}.pf-owari:active{transform:scale(.97)}.pf-owari:disabled,.fast-skipping .pf-owari{opacity:.4;cursor:default}.pf-owari:focus-visible{outline:3px solid #fff;outline-offset:2px}';
  document.head.appendChild(st);
  const hint = document.getElementById('pf-key-hint');   // PCの、キーの小さい説明
  if (hint) hint.insertAdjacentHTML('beforeend', '<span><b>5</b>RUSH終了まで</span>');
  // 押し間違いを防ぐ：ほかの画面からRUSHの画面に来てすぐの0.35秒は、薄くして押せなくする。小さいスマホは前の画面の「RUSHへ」が同じ場所に来るので、その時は1秒
  let oshita = null, mieteta = false;   // 前に指で押した所／RUSHのボタンが出続けているか（1回転ごとの描き直しでは薄くしない）
  addEventListener('click', (e) => { if (e.isTrusted) oshita = { x: e.clientX, y: e.clientY }; }, true);
  // 背の高いスマホは、オートのボタンが左下に浮いている。このボタンと重なる時だけ、台の画面を少し縮める（低いスマホは pf-fit.js が同じ事をしている）
  let haba = 0, soko = 0;   // 画面の幅／使える下の端（アドレス欄の出入りで大きさが変わらないよう、一番低い時で決める）
  function chijimeru(b) {
    const a = document.getElementById('pf-auto-btn');
    if (window.PF_FIT || innerWidth >= 768 || !a || !a.getClientRects().length || getComputedStyle(a).position !== 'fixed') return;
    const r = a.getBoundingClientRect();
    if (haba !== innerWidth) { haba = innerWidth; soko = Infinity; }
    soko = Math.min(soko, r.top - 6);
    M.style.zoom = '';
    if (b.getBoundingClientRect().left >= r.right) return;
    const ue = M.getBoundingClientRect().top + scrollY;
    for (let i = 0, z = 1; i < 5; i++) {
      const y = b.getBoundingClientRect().bottom + scrollY;
      if (y <= soko) break;
      z = Math.max(0.8, Math.floor(z * Math.min((soko - ue) / (y - ue), 0.99) * 100) / 100);
      M.style.zoom = z;
    }
  }
  function tasu() {
    const g = gamen.includes(A.state()) && (K.soba || ['.rush-spin-btns']).map((q) => M.querySelector(q)).find(Boolean);
    if (!g) {
      if (mieteta && !window.PF_FIT) M.style.zoom = '';
      mieteta = false;
      return;
    }
    if (g.dataset.owari) return;
    g.dataset.owari = 1;
    // 画面の側で先に置いてある機種は、それを使う
    if (!M.querySelector('.pf-owari')) g.insertAdjacentHTML('afterend', '<button type="button" class="pf-owari" onclick="pfRushOwari()">RUSH終了まで</button>');
    const b = M.querySelector('.pf-owari');
    chijimeru(b);
    if (mieteta) return;
    mieteta = true;
    const r = b.getBoundingClientRect(), o = oshita;
    const kasanaru = o && o.x > r.left - 20 && o.x < r.right + 20 && o.y > r.top - 20 && o.y < r.bottom + 20;
    b.disabled = true;
    setTimeout(() => { const n = M.querySelector('.pf-owari'); if (n) n.disabled = false; }, kasanaru ? 1000 : 350);
  }
  new MutationObserver(tasu).observe(M, { childList: true, subtree: true });
  tasu();
})();
