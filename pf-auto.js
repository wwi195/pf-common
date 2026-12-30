/* pf-auto.js — オート機能（オーナー 2026-12-19）
   通常時：1秒に50回転で数えながら回し、当たり（演出が出る）で止まる（オーナー 2026-12-28。前は当たりまで一瞬でスキップ）。
     回転数・投資・持ち玉が増減するのを、4つの四角の場所に出す。結果画面は少し見せてから自動で次へ。
   RUSH：ST残り10回より多ければ高速消化、残り10回からは1回転ずつ0.2秒。
   3段階（オーナー 2026-12-30「遅オート…今のオートは速オートとする」）：押すたびに 切 → 遅オート → 速オート → 切。
     速オート＝上に書いた速さ。遅オート＝トナラーを撃破せよのオートと同じ速さ（通常時1秒に7.5回転、残り10回からは0.27秒、結果画面は1.2秒）。
     遅→速は、押してから0.7秒後に速くなる。その間にもう1回押せば、速く回らずに切れる。
   オートは通常時もRUSH時も、自分で押すまでOFF（オーナー 12/20。前にあった「RUSHの時だけ自動でON」は廃止。rushAutoCheck は残っているが呼ばれていない）。
   営業終了の画面で一時停止。「はい（居座る）」を押すと再開し、以降は停止を押すまで止まらない。退店で終了。
   共有カードはオート中は0.5%以下の時だけ出る（card.js）。出たら一旦止まり、カードを閉じると再開。
   最初の2択画面の上に「OFF／遅オート／速オート」の切り替え（初期値OFF・オーナー 12/20）。選んでおくと、そのままオートで始まる。
   「RUSHから打つ」ではRUSH終了画面で止まる（RUSH1回で完結）。
   演出中でボタンが押せない間は待つ。自分の速さで進む演出（鬼の歩きなど）は機種側でオート中だけ省く。

   各機種は script.js の後で window.PF_AUTO を定義してから、このファイルを読む：
   window.PF_AUTO = {
     state: () => game.state,
     normalIdle: 'normal_idle', rushIdle: 'rush_idle',   // RUSHが1回ずつ進む型（ST消化なし）なら rushIdle は書かず steps に入れる
     normalSkip()     // 使っていない（数えながら回す countUp が runNormalSpin()・checkEigyoAlert()・renderHeader() を直接呼ぶ。無い機種だけ予備で使う）
     onNormalHit()    // runNormalSpin() が当たりの画面へ進めない機種だけ書く（SAOファントム）
     stRemaining()    // ST残り回数
     rushFast()       // 高速消化（残り10回で止まって rushIdle に戻る）
     rushSpin()       // RUSH 1回転
     fastBusy()       // 高速消化の途中なら true
     steps: { 状態名: 'ボタンの関数名' },   // 結果画面で押すボタン
     pauseStates: ['eigyo_alert'], resumeHandlers: ['handleEigyoHai'], stopStates: ['taiten_result'],
     rushEndStates: ['rush_result'],   // RUSHから打つ時はここで止める
   };
   ここに無い状態（自動で次へ進む待ち画面など）では何もしない。 */
(function () {
  const A = window.PF_AUTO;
  if (!A || typeof window.setState !== 'function') return;

  const SLOW_LEFT = 10;    // ST残りこの回数から1回転ずつ
  // result＝結果画面を見せる時間、st＝ST残り10回からの1回転の間隔（速は0.3→0.2秒 オーナー 2026-12-22）、spin＝通常時の1回転、poll＝数字を書きかえる間隔（ミリ秒）
  const MODE = {
    oso: { name: '遅オート', tsugi: '押すと速オート', result: 1200, st: 270, spin: 200 / 1.5, poll: 40 },
    haya: { name: '速オート', tsugi: '押すと停止', result: 900, st: 200, spin: 20, poll: 20 },
  };
  const KIRIKAE_MS = 700;  // 遅→速に変えてから、速く回り出すまで
  let mode = 'haya';
  const M = () => MODE[mode];
  let on = false;
  let paused = false;
  let timer = null;
  let waiting = false;     // 次の一手を待っている間（timer が動いている間）
  let counting = null;     // 数えながら回している間のタイマー
  let held = false;        // 共有カード表示中
  let wantAuto = ''; // 2択画面の切り替え。全機種で初期OFF（オーナー 12/20）。PF_AUTO.defaultOff は残っていても影響なし

  const css = document.createElement('style');
  css.textContent = `
#pf-auto-btn{position:fixed;z-index:50;bottom:16px;left:max(12px,calc(50vw - 183px));
  padding:10px 16px;border-radius:999px;border:2px solid rgba(255,255,255,.75);
  background:linear-gradient(135deg,#3a3a46,#15151c);color:#fff;font:700 14px/1 sans-serif;
  letter-spacing:.06em;box-shadow:0 4px 14px rgba(0,0,0,.5);cursor:pointer}
#pf-auto-btn.on{background:linear-gradient(135deg,#ff5a5a,#a00f1e);border-color:#ffd0d0;animation:pfAutoPulse 1.2s ease-in-out infinite}
#pf-auto-btn.on.oso{background:linear-gradient(135deg,#3f8cff,#12397f);border-color:#cfe2ff;animation:none}
#pf-auto-btn small{display:block;margin-top:4px;font-size:10px;letter-spacing:0;font-weight:700;opacity:.9}
#pf-auto-btn.on{padding:8px 16px;text-align:center}
#pf-auto-btn.paused{background:linear-gradient(135deg,#d4a017,#5a3f08)}
#pf-start ~ #pf-auto-btn,#pf-auto-btn.hide{display:none}
.pfa-toggle{display:flex;align-items:center;justify-content:center;gap:6px;margin:0 auto 12px;width:max-content;
  padding:6px 8px;border-radius:999px;background:rgba(14,14,18,.88);border:1px solid rgba(255,255,255,.18);
  color:#fff;font:700 14px/1 sans-serif;box-shadow:0 4px 12px rgba(0,0,0,.4)}
.pfa-toggle button{min-width:72px;padding:9px 14px;border-radius:999px;border:2px solid rgba(255,255,255,.35);
  background:rgba(255,255,255,.08);color:#fff;font:700 14px/1 sans-serif;cursor:pointer}
.pfa-toggle button.sel{background:linear-gradient(135deg,#ff5a5a,#a00f1e);border-color:#ffd0d0;color:#fff}
.pfa-toggle button.sel.oso{background:linear-gradient(135deg,#3f8cff,#12397f);border-color:#cfe2ff}
.pfa-toggle button.sel.off{background:linear-gradient(135deg,#666,#333);border-color:#aaa}
.pfa-count{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;box-sizing:border-box;
  border-radius:12px;border:3px solid var(--pf-lt,#ffe58a);background:#121018;color:#fff;font-weight:700;line-height:1;font-variant-numeric:tabular-nums;white-space:nowrap}
.pfa-count p{margin:0;font-size:14px;color:#fff}
.pfa-count .n{font-size:16px}
.pfa-count .n b{font-size:42px;margin-right:4px;color:var(--pf-lt,#ffe58a)}
.pfa-count .y{font-size:17px}
@keyframes pfAutoPulse{50%{box-shadow:0 0 18px rgba(255,80,80,.9)}}`;
  document.head.appendChild(css);

  const btn = document.createElement('button');
  btn.id = 'pf-auto-btn';
  btn.type = 'button';
  document.body.appendChild(btn);

  function paint() {
    btn.classList.toggle('on', on);
    btn.classList.toggle('paused', paused && !on);
    btn.classList.toggle('oso', on && mode === 'oso');
    if (on) { btn.innerHTML = `${M().name}<small>${M().tsugi}</small>`; } else btn.textContent = held ? (document.getElementById('complete-overlay') ? 'コンプリートで一時停止' : 'カード表示中（閉じると再開）') : paused ? '営業終了で一時停止' : '▶ オート';
    const box = document.getElementById('pf-start');
    btn.classList.toggle('hide', !!box && box.style.display !== 'none');
  }

  function call(h) {
    if (typeof h === 'function') h();
    else if (typeof window[h] === 'function') window[h]();
  }

  // 演出中でボタンが押せない（disabled）間は待つ。演出と置いていかれないように（最大8秒）
  function press(h, s, n) {
    if (!on || A.state() !== s) return;
    if (typeof h === 'string' && n < 40) {
      const b = [...document.querySelectorAll('#main-screen button[onclick]')]
        .find((x) => (x.getAttribute('onclick') || '').startsWith(h + '('));
      if (b && b.disabled) { later(200, () => press(h, s, n + 1)); return; }
    }
    call(h);
  }

  function later(ms, fn) {
    clearTimeout(timer);
    waiting = true;
    timer = setTimeout(() => { waiting = false; if (on) fn(); }, ms);
  }

  // 通常時：数えながら回す。見た目は上の数字と、4つの四角の場所の大きな数字だけを書きかえる（全部描き直すと重い）
  function showCount() {
    const pad = document.querySelector('#main-screen .pf-pad');
    if (!pad) return;
    let c = pad.querySelector('.pfa-count');
    if (!c) {
      pad.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      c = document.createElement('div');
      c.className = 'pfa-count';
      c.innerHTML = '<p class="n"><b></b>回転</p><p class="y"></p><p class="m"></p>';
      pad.appendChild(c);
    }
    c.querySelector('b').textContent = game.currentSpins.toLocaleString();
    c.querySelector('.y').textContent = `投資 ${Math.round(game.toushi).toLocaleString()}円`;
    c.querySelector('.m').textContent = `持ち玉 ${Math.floor(game.mochiDama).toLocaleString()}玉`;
  }
  function endCount() { clearInterval(counting); counting = null; }
  function countUp() {
    if (typeof runNormalSpin !== 'function' || typeof checkEigyoAlert !== 'function' || typeof renderHeader !== 'function') { A.normalSkip(); return; }
    endCount();
    let last = performance.now();
    showCount();
    counting = setInterval(() => {
      if (!on || A.state() !== A.normalIdle) { endCount(); return; }
      const now = performance.now();
      if (document.getElementById('taiten-confirm')) { last = now; return; }   // 「退店しますか？」の間は回さない
      const n = Math.min(50, Math.floor((now - last) / M().spin));   // 画面が裏にある間は1秒に1回しか呼ばれないので、まとめて追いつく
      if (n < 1) return;
      last = n === 50 ? now : last + n * M().spin;
      for (let i = 0; i < n; i++) {
        if (checkEigyoAlert()) { endCount(); return; }
        if (runNormalSpin()) {
          endCount();
          if (A.onNormalHit) A.onNormalHit();
          else if (A.state() === A.normalIdle && typeof hitStateFor === 'function') window.setState(hitStateFor(game.pending));   // 前の版のSAOファントム用
          return;
        }
      }
      renderHeader();
      showCount();
    }, M().poll);
  }

  function step(s) {
    if (!on) return;
    if ((A.stopStates || []).includes(s)) { stop(); return; }
    if ((A.pauseStates || []).includes(s)) { on = false; paused = true; clearTimeout(timer); paint(); return; }
    if (window.PF_RUSH_ONLY && (A.rushEndStates || []).includes(s)) { stop(); return; }
    if (s === A.normalIdle) {
      if (rushAuto) { rushAuto = false; stop(); return; }   // RUSHで自動ONにした分は、通常時に戻ったら止める
      later(typeof game !== 'undefined' && game.missNote ? M().result : 150, countUp); return;   // 「はずれ」の文字は、結果画面と同じ長さだけ見せる
    }
    if ([].concat(A.rushIdle || []).includes(s)) {   // rushIdle は1つでも配列でも可（SAOは sr_idle／wou_idle）
      if (A.fastBusy && A.fastBusy()) return;              // 高速消化が終われば rushIdle に戻ってくる
      if (A.stRemaining() > SLOW_LEFT) later(400, () => A.rushFast());
      else later(M().st, () => A.rushSpin());
      return;
    }
    const h = A.steps && A.steps[s];
    // 結果画面を見せる時間。機種ごとに resultMs(state) で長くできる（鬼がかり2の6000ボーナスなど）
    const ms = (A.resultMs && A.resultMs(s)) || M().result;
    if (h) later(ms, () => press(h, s, 0));
  }

  // 遅→速。数えている途中・次の一手を待っている途中だけ、待ってからやり直す（演出の途中なら、次の画面から速くなる）
  function speedUp() {
    const redo = !!counting || waiting;
    mode = 'haya'; endCount(); paint();
    if (redo) later(KIRIKAE_MS, () => step(A.state()));
  }
  function start() { on = true; paused = false; held = false; waiting = false; paint(); step(A.state()); }
  function stop() {
    on = false; paused = false; held = false; rushAuto = false; clearTimeout(timer); paint();
    // 数えている途中で止めたら、画面を描き直して4つの四角を戻す
    if (document.querySelector('.pfa-count')) { endCount(); if (A.state() === A.normalIdle) window.setState(A.normalIdle); }
  }
  // 以下の rushAuto／rushOptOut／rushAutoCheck は、廃止した「RUSHの時だけ自動でON」（12/20）の名残。rushAutoCheck はどこからも呼ばれていない
  let rushAuto = false;
  let rushOptOut = false;
  function rushAutoCheck(s) {
    if (s === A.normalIdle) { rushOptOut = false; return; }
    if (on || held || paused || rushOptOut) return;
    if (![].concat(A.rushIdle || []).includes(s)) return;
    const box = document.getElementById('pf-start');
    if (box && box.style.display !== 'none') return;
    rushAuto = true;
    start();
    rushAuto = true;
  }
  // 共有カード（card.js）：出す前に止め、閉じたら再開
  function hold() { if (!on) return; on = false; held = true; clearTimeout(timer); paint(); }
  function release() { if (held && !document.getElementById('complete-overlay')) start(); }
  // コンプリートの画面（complete.js の #complete-overlay）が出ている間も止める。閉じて「無視して続ける」なら再開、「結果を見る」なら退店で終わる
  const covered = () => !!(document.getElementById('share-modal') || document.getElementById('complete-overlay'));
  new MutationObserver(() => {
    if (on && document.getElementById('complete-overlay')) { hold(); return; }
    if (held && !covered()) setTimeout(() => { if (held && !covered()) release(); }, 300);
  }).observe(document.body, { childList: true });

  // 最初の2択画面（pf-start.js）に「オート ON／OFF」。選んだらONならそのまま開始。最初の画面に戻ったら止める
  function mountToggle() {
    const box = document.getElementById('pf-start');
    if (!box || box.querySelector('.pfa-toggle')) return;
    const t = document.createElement('div');
    t.className = 'pfa-toggle';
    t.innerHTML = '<button type="button" data-v="">オートOFF</button><button type="button" data-v="oso">遅オート</button><button type="button" data-v="haya">速オート</button>';
    const paintT = () => t.querySelectorAll('button').forEach((b) => {
      const sel = b.dataset.v === wantAuto;
      b.classList.toggle('sel', sel);
      b.classList.toggle('off', sel && !wantAuto);
      b.classList.toggle('oso', sel && wantAuto === 'oso');
    });
    t.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; wantAuto = b.dataset.v; paintT(); });
    paintT();
    box.insertBefore(t, box.firstChild);
    box.querySelectorAll('.pfs-normal, .pfs-rush').forEach((b) => b.addEventListener('click', () => {
      paint();
      if (wantAuto) { mode = wantAuto; setTimeout(start, 300); }
    }));
    new MutationObserver(() => { if (box.style.display !== 'none') stop(); paint(); }).observe(box, { attributes: true, attributeFilter: ['style'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { mountToggle(); paint(); });
  else mountToggle();

  btn.addEventListener('click', () => {
    if (on && mode === 'oso') speedUp();
    else if (on) { if (rushAuto || isRushState()) rushOptOut = true; stop(); }
    else { rushAuto = false; if (!held && !paused) mode = 'oso'; start(); }
  });
  function isRushState() { const s = A.state(); return s !== A.normalIdle && [].concat(A.rushIdle || []).includes(s); }

  // 画面が変わるたびに次の一手を決める
  const origSetState = window.setState;
  window.setState = function () {
    const r = origSetState.apply(this, arguments);
    // RUSH時の自動ONは廃止（オーナー 12/20：通常時もRUSH時もオートは自分で押すまでOFF）
    step(arguments[0]);
    return r;
  };

  // 営業終了で「はい（居座る）」→ 再開。以降は停止を押すまで止まらない
  (A.resumeHandlers || []).forEach((name) => {
    const orig = window[name];
    if (typeof orig !== 'function') return;
    window[name] = function () {
      const r = orig.apply(this, arguments);
      if (paused) start();
      return r;
    };
  });

  // pf-day.js が営業終了を自動で進めた後に呼ぶ（止まっていたら再開）
  function resume() { if (paused) start(); }
  window.PFAuto = { start, stop, hold, release, resume, isOn: () => on, mode: () => (on ? mode : '') };
  paint();
})();
