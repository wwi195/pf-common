/* pf-auto.js — オート機能（オーナー 2026-12-19）
   通常時：当たり（演出が出る）まで一気にスキップ。結果画面は少し見せてから自動で次へ。
   RUSH：ST残り10回より多ければ高速消化、残り10回からは1回転ずつ0.3秒。
   営業終了の画面で一時停止。「はい（居座る）」を押すと再開し、以降は停止を押すまで止まらない。退店で終了。

   各機種は script.js の後で window.PF_AUTO を定義してから、このファイルを読む：
   window.PF_AUTO = {
     state: () => game.state,
     normalIdle: 'normal_idle', rushIdle: 'rush_idle',
     normalSkip()     // 画面が変わる（当たり・営業終了など）まで通常回転を回す
     stRemaining()    // ST残り回数
     rushFast()       // 高速消化（残り10回で止まって rushIdle に戻る）
     rushSpin()       // RUSH 1回転
     fastBusy()       // 高速消化の途中なら true
     steps: { 状態名: 'ボタンの関数名' },   // 結果画面で押すボタン
     pauseStates: ['eigyo_alert'], resumeHandlers: ['handleEigyoHai'], stopStates: ['taiten_result'],
   };
   ここに無い状態（自動で次へ進む待ち画面など）では何もしない。 */
(function () {
  const A = window.PF_AUTO;
  if (!A || typeof window.setState !== 'function') return;

  const RESULT_MS = 900;   // 結果画面を見せる時間
  const SLOW_LEFT = 10;    // ST残りこの回数から1回転ずつ
  const SLOW_MS = 300;     // 1回転ずつの間隔
  let on = false;
  let paused = false;
  let timer = null;

  const css = document.createElement('style');
  css.textContent = `
#pf-auto-btn{position:fixed;z-index:50;bottom:16px;left:max(12px,calc(50vw - 183px));
  padding:10px 16px;border-radius:999px;border:2px solid rgba(255,255,255,.75);
  background:linear-gradient(135deg,#3a3a46,#15151c);color:#fff;font:700 14px/1 sans-serif;
  letter-spacing:.06em;box-shadow:0 4px 14px rgba(0,0,0,.5);cursor:pointer}
#pf-auto-btn.on{background:linear-gradient(135deg,#ff5a5a,#a00f1e);border-color:#ffd0d0;animation:pfAutoPulse 1.2s ease-in-out infinite}
#pf-auto-btn.paused{background:linear-gradient(135deg,#d4a017,#5a3f08)}
@keyframes pfAutoPulse{50%{box-shadow:0 0 18px rgba(255,80,80,.9)}}`;
  document.head.appendChild(css);

  const btn = document.createElement('button');
  btn.id = 'pf-auto-btn';
  btn.type = 'button';
  document.body.appendChild(btn);

  function paint() {
    btn.classList.toggle('on', on);
    btn.classList.toggle('paused', paused && !on);
    btn.textContent = on ? '■ オート停止' : paused ? '営業終了で一時停止' : '▶ オート';
  }

  function call(h) {
    if (typeof h === 'function') h();
    else if (typeof window[h] === 'function') window[h]();
  }

  function later(ms, fn) {
    clearTimeout(timer);
    timer = setTimeout(() => { if (on) fn(); }, ms);
  }

  function step(s) {
    if (!on) return;
    if ((A.stopStates || []).includes(s)) { stop(); return; }
    if ((A.pauseStates || []).includes(s)) { on = false; paused = true; clearTimeout(timer); paint(); return; }
    if (s === A.normalIdle) { later(150, () => A.normalSkip()); return; }
    if (s === A.rushIdle) {
      if (A.fastBusy && A.fastBusy()) return;              // 高速消化が終われば rushIdle に戻ってくる
      if (A.stRemaining() > SLOW_LEFT) later(400, () => A.rushFast());
      else later(SLOW_MS, () => A.rushSpin());
      return;
    }
    const h = A.steps && A.steps[s];
    if (h) later(RESULT_MS, () => call(h));
  }

  function start() { on = true; paused = false; paint(); step(A.state()); }
  function stop() { on = false; paused = false; clearTimeout(timer); paint(); }

  btn.addEventListener('click', () => { if (on) stop(); else start(); });

  // 画面が変わるたびに次の一手を決める
  const origSetState = window.setState;
  window.setState = function () {
    const r = origSetState.apply(this, arguments);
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

  window.PFAuto = { start, stop, isOn: () => on };
  paint();
})();
