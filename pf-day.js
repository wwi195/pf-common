/* pf-day.js — 営業終了（1日の回転数の区切り）の扱いを全機種で統一（オーナー 2026-12-20）
   営業終了の回転数に来たら、オート中でも一旦止まって各機種の営業終了画面を出す。
   その画面の「このまま居座り続けますか？」をプルダウンにして、もう1つの選択肢「翌日も打ちますか？」を選べるようにする（初期値＝居座る）。
   目立たせない「サイレント機能」：気づいた人だけが使う。
     居座る（はい） … そのまま打ち続ける。以降は営業終了で止まらない
     翌日（はい）   … 持ち玉を換金して翌日へ。コンプリートの判定もリセット
     いいえ         … 退店（各機種のまま）
   翌日の換金（PFDay.cashOut、各機種の翌日処理から呼ぶ）：
     持ち玉は500円単位で換金（等価 1玉4円＝125玉で500円）。500円未満の端数は「お菓子」として別に数える。
     投資額はそのまま。収支＝換金額の合計＋今の持ち玉−投資。差玉グラフは台の差玉（換金した玉も含む）で続ける。
     → 翌日をくり返すほど、台で出た玉と手元のお金にお菓子のぶんだけズレが出る。お菓子の記録はタブにしまっておく。

   各機種は script.js の後で window.PF_DAY を定義してから、このファイルを読む：
   window.PF_DAY = {
     state: () => game.state,          // 今の画面
     alertState: 'eigyo_alert',        // 営業終了の画面
     stay: 'handleEigyoHai',           // 居座る時に呼ぶ関数名
     next: 'pfNextDay',                // 翌日へ進む時に呼ぶ関数名
     day: () => game.dayNumber,        // 何日目か（知らせに出す。無くてもよい）
   };
   各機種の game に bankedYen（換金額の合計）・snackYen（お菓子）・bankedBalls（換金した玉）を持ち、
   収支と差玉の式に足しておく。
*/
(function () {
  const D = window.PF_DAY;
  const YEN_PER_BALL_PF = 4;
  const CASH_UNIT = 500;
  let lastCash = null;

  function g() { return typeof game !== 'undefined' ? game : null; }

  // 持ち玉を換金する（翌日へ進むときに各機種から呼ぶ）。{ balls, cash, snack } を返す
  function cashOut() {
    const s = g();
    if (!s || typeof s.mochiDama !== 'number') return { balls: 0, cash: 0, snack: 0 };
    const balls = Math.max(0, Math.floor(s.mochiDama));
    const yen = balls * YEN_PER_BALL_PF;
    const cash = Math.floor(yen / CASH_UNIT) * CASH_UNIT;
    const snack = yen - cash;
    s.bankedYen = (s.bankedYen || 0) + cash;
    s.snackYen = (s.snackYen || 0) + snack;
    s.bankedBalls = (s.bankedBalls || 0) + balls;
    s.mochiDama -= balls;
    lastCash = { balls, cash, snack };
    return lastCash;
  }

  window.PFDay = { cashOut, mode: () => 'stay' };

  // 持ち玉が1玉・収支が4円少なく出るのを防ぐ（オーナー 2026-12-28）：
  // 1回転の玉（250÷回り）が小数のため、引き算をくり返すと「ちょうど整数」の所がほんの少し下になり（124.99999999999996 など）、
  // 切り捨てで持ち玉が1玉・収支が4円少なく出る。機種の consumeSpinCost（1回転の玉を引く関数）をくるみ、
  // 引いた後に、整数との差が0.000001より小さければ整数にそろえる（本当の持ち玉の小数は一番細かくても約1/6402玉なので、まちがえない）
  const origSpin = window.consumeSpinCost;
  if (typeof origSpin === 'function' && !origSpin.pfdSnap) {
    const ws = function () {
      const r0 = origSpin.apply(this, arguments);
      const s = g();
      if (s && typeof s.mochiDama === 'number') {
        const r = Math.round(s.mochiDama);
        if (Math.abs(s.mochiDama - r) < 1e-6) s.mochiDama = Math.max(0, r);
      }
      return r0;
    };
    ws.pfdSnap = true;
    window.consumeSpinCost = ws;
  }
  if (!D || typeof window.setState !== 'function') return;

  const css = document.createElement('style');
  css.textContent = `
#pfd-toast{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:9500;padding:10px 16px;border-radius:12px;
  background:rgba(14,14,18,.92);color:#fff;font-size:14px;font-weight:bold;box-shadow:0 6px 20px rgba(0,0,0,.4);
  text-align:center;line-height:1.5;pointer-events:none;animation:pfdIn .25s ease both}
@keyframes pfdIn{from{opacity:0;transform:translate(-50%,-8px)}to{opacity:1;transform:translate(-50%,0)}}
.pfd-select{display:block;margin:6px auto;max-width:100%;padding:6px 10px;border-radius:8px;border:1px solid rgba(128,128,128,.45);
  background:transparent;color:inherit;font:inherit;font-size:16px;text-align:center;cursor:pointer}
.pfd-select option{color:#222}
.pfd-yn{width:100%;max-width:300px}
.pfd-yn>button{min-width:0;padding-left:8px;padding-right:8px;white-space:nowrap}
#pfd-snack{max-width:520px;margin:8px auto;padding:0 6px;font-size:13px;box-sizing:border-box}
#pfd-snack summary{cursor:pointer;padding:8px 12px;border-radius:10px;background:rgba(255,255,255,.92);color:#333;font-weight:bold}
#pfd-snack .pfd-body{padding:8px 12px;background:rgba(255,255,255,.85);color:#333;border-radius:0 0 10px 10px;line-height:1.7}
#pfd-snack .pfd-row{display:flex;justify-content:space-between}`;
  document.head.appendChild(css);

  function toast(text) {
    const old = document.getElementById('pfd-toast');
    if (old) old.remove();
    const t = document.createElement('div');
    t.id = 'pfd-toast';
    t.innerHTML = text;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }

  // 営業終了画面：「このまま居座り続けますか？」（暴凶星などは「翌日も打ちますか？」）の行をプルダウンに置き換え、
  // 「はい」は選んだ方へ進める
  function mountSelect() {
    const main = document.getElementById('main-screen') || document.body;
    if (main.querySelector('.pfd-select')) return;
    const p = [...main.querySelectorAll('p, div, span')].find((el) => el.children.length === 0
      && /このまま居座り続けますか|翌日も打ちますか/.test(el.textContent));
    const yes = [...main.querySelectorAll('button')].find((b) => b.textContent.trim() === 'はい');
    if (!p || !yes) return;
    const sel = document.createElement('select');
    sel.className = 'pfd-select';
    sel.setAttribute('aria-label', '営業終了後');
    sel.innerHTML = '<option value="stay">このまま居座り続けますか？</option><option value="next">翌日も打ちますか？</option>';
    p.textContent = '';
    p.appendChild(sel);
    if ([...yes.parentElement.children].some((b) => b.textContent.trim() === 'いいえ')) yes.parentElement.classList.add('pfd-yn');   // 字の幅だけで並ぶので、「いいえ」が「いい／え」と2行になっていた（2027-01-02）
    yes.removeAttribute('onclick');
    yes.addEventListener('click', () => {
      if (D.state() !== D.alertState) return;
      const next = sel.value === 'next';
      const fn = window[next ? D.next : D.stay];
      if (typeof fn !== 'function') return;
      lastCash = null;
      fn();
      if (next) {
        const day = D.day ? D.day() : null;
        const c = lastCash;
        toast(`${day ? day + '日目' : '翌日'}へ` + (c && c.balls > 0
          ? `<br><small>持ち玉${c.balls.toLocaleString()}発 → 換金 ${c.cash.toLocaleString()}円${c.snack ? `（端数${c.snack}円はお菓子に）` : ''}</small>` : '')
          + '<br><small>コンプリートの判定はリセット</small>');
      }
      if (window.PFAuto && window.PFAuto.resume) window.PFAuto.resume();
      paintSnack();
    });
  }

  // 換金とお菓子の記録（換金したことがある時だけ出す。普段は閉じておく）
  function paintSnack() {
    const s = g();
    let box = document.getElementById('pfd-snack');
    if (!s || !((s.bankedYen || 0) > 0 || (s.snackYen || 0) > 0)) { if (box) box.remove(); return; }
    const main = document.getElementById('main-screen');
    if (!main) return;
    if (!box) {
      box = document.createElement('details');
      box.id = 'pfd-snack';
      box.innerHTML = '<summary>🍬 換金とお菓子の記録</summary><div class="pfd-body"></div>';
    }
    if (!box.isConnected) main.after(box);
    box.querySelector('.pfd-body').innerHTML = `
      <div class="pfd-row"><span>換金した額（合計）</span><b>${(s.bankedYen || 0).toLocaleString()}円</b></div>
      <div class="pfd-row"><span>お菓子（500円未満の端数）</span><b>${(s.snackYen || 0).toLocaleString()}円</b></div>
      <div class="pfd-row"><span>換金した玉（合計）</span><b>${(s.bankedBalls || 0).toLocaleString()}発</b></div>
      <div style="font-size:11px;opacity:.75;margin-top:4px">換金は500円単位。端数はお金にならずお菓子に。台の差玉グラフと収支は、お菓子のぶんだけズレていきます</div>`;
  }

  const orig = window.setState;
  window.setState = function () {
    // 最初からやり直した（回転数が0に戻った）ら、換金の記録も消す
    const s = g();
    if (s && s.totalSpins === 0 && (s.bankedYen || s.snackYen || s.bankedBalls)) { s.bankedYen = 0; s.snackYen = 0; s.bankedBalls = 0; }
    const r = orig.apply(this, arguments);
    if (arguments[0] === D.alertState) mountSelect();
    paintSnack();
    return r;
  };

  // 「最初の画面に戻る」（resetGame）で、換金の記録と日数も0に戻す
  // 機種の resetGame は setState を通らず描き直すだけのことが多く、上の「回転数0」の見張りに掛からないため。
  // 元の resetGame が描き直す前に0にする（差玉グラフの最初の点を正しくするため）
  const origReset = window.resetGame;
  if (typeof origReset === 'function' && !origReset.pfdReset) {
    const w = function () {
      const s = g();
      if (s) {
        s.bankedYen = 0; s.snackYen = 0; s.bankedBalls = 0;
        if ('dayNumber' in s) s.dayNumber = 1;
        if ('dayStartSpins' in s) s.dayStartSpins = 0;
      }
      if (s && Array.isArray(s.log)) s.log = [];   // 前の遊技の記録が残らないように（消していない機種があった）
      const r = origReset.apply(this, arguments);
      if (typeof window.renderLog === 'function') window.renderLog();
      paintSnack(); // 換金の記録の箱をすぐ消す
      return r;
    };
    w.pfdReset = true;
    Object.keys(origReset).forEach((k) => { w[k] = origReset[k]; });
    window.resetGame = w;
  }
})();
