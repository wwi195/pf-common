/* pf-day.js — 営業終了（1日の回転数の区切り）の扱いを全機種で統一（オーナー 2026-12-20）
   最初の2択画面に「営業終了後：居座る／翌日も打つ」の切り替えを出す（初期値＝居座る。選んだ方は次回も覚えておく）。
   営業終了の画面になったら、聞かずに選んだ方で進める：
     居座る     … そのまま打ち続ける
     翌日も打つ … 翌日へ。コンプリートの判定はリセット（実機と同じく営業日が変わったら取り直し）
   どちらも画面上部に1.5秒ほど知らせを出す。オート中も止まらずに続ける。

   各機種は script.js の後で window.PF_DAY を定義してから、このファイルを読む：
   window.PF_DAY = {
     state: () => game.state,          // 今の画面
     alertState: 'eigyo_alert',        // 営業終了の画面
     stay: 'handleEigyoHai',           // 居座る時に呼ぶ関数名
     next: 'pfNextDay',                // 翌日へ進む時に呼ぶ関数名
     day: () => game.dayNumber,        // 何日目か（知らせに出す。無くてもよい）
   };
*/
(function () {
  const D = window.PF_DAY;
  if (!D || typeof window.setState !== 'function') return;
  const KEY = 'pfDayMode';
  const WAIT_MS = 700; // 営業終了の画面を少し見せてから進める
  let mode = 'stay';
  try { if (localStorage.getItem(KEY) === 'next') mode = 'next'; } catch (e) { /* 保存できない環境は初期値のまま */ }

  const css = document.createElement('style');
  css.textContent = `
.pfd-toggle{display:flex;align-items:center;justify-content:center;gap:8px;margin:0 auto 12px;width:max-content;
  padding:6px 10px;border-radius:999px;background:rgba(14,14,18,.88);color:#fff;font-size:13px;font-weight:bold}
.pfd-toggle button{padding:7px 12px;border-radius:999px;border:2px solid rgba(255,255,255,.35);background:transparent;
  color:#fff;font-weight:bold;font-size:13px;cursor:pointer}
.pfd-toggle button.sel{background:linear-gradient(135deg,#3a8bff,#1a3f9a);border-color:#cfe2ff}
#pfd-toast{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:9500;padding:10px 16px;border-radius:12px;
  background:rgba(14,14,18,.92);color:#fff;font-size:14px;font-weight:bold;box-shadow:0 6px 20px rgba(0,0,0,.4);
  text-align:center;line-height:1.5;pointer-events:none;animation:pfdIn .25s ease both}
@keyframes pfdIn{from{opacity:0;transform:translate(-50%,-8px)}to{opacity:1;transform:translate(-50%,0)}}`;
  document.head.appendChild(css);

  function toast(text) {
    const old = document.getElementById('pfd-toast');
    if (old) old.remove();
    const t = document.createElement('div');
    t.id = 'pfd-toast';
    t.innerHTML = text;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 1800);
  }

  function mountToggle() {
    const box = document.getElementById('pf-start');
    if (document.querySelector('.pfd-toggle')) return;
    if (!box) {
      // 2択画面が無い機種：メイン画面のすぐ下に置く
      const main = document.getElementById('main-screen');
      if (!main) return;
      const t = buildToggle();
      t.style.marginTop = '10px';
      main.after(t);
      return;
    }
    const t = buildToggle();
    // オートの切り替えのすぐ下に置く（無ければ一番上）
    const auto = box.querySelector('.pfa-toggle');
    if (auto) auto.after(t); else box.insertBefore(t, box.firstChild);
  }
  function buildToggle() {
    const t = document.createElement('div');
    t.className = 'pfd-toggle';
    t.innerHTML = '<span>営業終了後</span><button type="button" data-v="stay">居座る</button><button type="button" data-v="next">翌日も打つ</button>';
    const paintT = () => t.querySelectorAll('button').forEach((b) => b.classList.toggle('sel', b.dataset.v === mode));
    t.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      mode = b.dataset.v;
      try { localStorage.setItem(KEY, mode); } catch (err) { /* 覚えられなくても動く */ }
      paintT();
    });
    paintT();
    return t;
  }
  // 2択画面（pf-start.js）が出来上がってから置く
  const mountLater = () => setTimeout(() => {
    mountToggle();
    const box = document.getElementById('pf-start');
    const t = box && box.querySelector('.pfd-toggle');
    const auto = box && box.querySelector('.pfa-toggle');
    if (t && auto && auto.nextSibling !== t) auto.after(t);
  }, 50);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountLater);
  else mountLater();

  let pending = null;
  function handleAlert() {
    clearTimeout(pending);
    pending = setTimeout(() => {
      if (D.state() !== D.alertState) return; // もう別の画面（手で押した等）
      const fn = window[mode === 'next' ? D.next : D.stay];
      if (typeof fn !== 'function') return;
      fn();
      if (mode === 'next') {
        const day = D.day ? D.day() : null;
        toast(`営業終了 → ${day ? day + '日目' : '翌日'}へ<br><small>コンプリートの判定はリセット</small>`);
      } else {
        toast('営業終了 → このまま居座ります');
      }
      if (window.PFAuto && window.PFAuto.resume) window.PFAuto.resume();
    }, WAIT_MS);
  }

  const orig = window.setState;
  window.setState = function () {
    const r = orig.apply(this, arguments);
    if (arguments[0] === D.alertState) handleAlert();
    return r;
  };

  window.PFDay = { mode: () => mode };
})();
