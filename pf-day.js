/* pf-day.js — 営業終了（1日の回転数の区切り）の扱いを全機種で統一（オーナー 2026-12-20）
   （12/20 最初の2択画面の切り替えは廃止。今は常に「居座る」。営業終了の画面でのプルダウン選択は今後追加）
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
  // 12/20 オーナー：最初の2択画面の切り替えは消す。営業終了の画面でプルダウンで選ぶ形にする予定（未実装）。それまでは常に「居座る」
  const mode = 'stay';
  try { localStorage.removeItem(KEY); } catch (e) { /* 何もしない */ }

  const css = document.createElement('style');
  css.textContent = `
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

  // 12/20 オーナー：営業終了の回転数ではオート中でも一旦止まり、各機種の営業終了画面（はい＝居座る／いいえ）で選ぶ。
  // 居座ったら、それ以降は止まらない（各機種の eigyoAlertShown）。自動で進める処理は止めておく（プルダウン追加時に使う）
  const AUTO_PROCEED = false;
  const orig = window.setState;
  window.setState = function () {
    const r = orig.apply(this, arguments);
    if (AUTO_PROCEED && arguments[0] === D.alertState) handleAlert();
    return r;
  };

  window.PFDay = { mode: () => mode };
})();
