'use strict';

// ---- 結果カード（X用の横長1枚・2026-12-18 オーナー指示で鬼がかり2に試作） ----
// 画面のスクショではなく「自慢したくなる1枚」を描く：でかい数字＋何回に1回か＋上位◯%。
// 連チャン・ハマり・即当たり・連続記録からカードを作り、共有画面へ（共有画面は share.js を使う）。
// 各画面では ShareCard.button({...}) でボタンHTMLを作り、ShareCard.auto(key, {...}) で1回だけ自動表示する。
// opts: { kind: 'good'|'bad', big: '12連チャン', p: 発生率, unit: 'RUSH', sub: '獲得出玉 …', text: 投稿文 }

const CARD_AUTO_LIMIT = 0.05;  // 好結果は出現率5%以下の時だけ自動表示。それ以外はボタンで手動（オーナー 2026-12-28。前は10%）。悪い結果は1%未満で手動作成
const CARD_AUTO_LIMIT_ON_AUTO = 0.005; // オート中はこれ以下だけ自動表示（出たらオートを一旦止める）
const CARD_BIG_BALLS = 50000;  // 一撃の獲得出玉がこれ以上なら、確率に関係なくカードを出す（オート中も止める。オーナー 2026-12-30）
const CARD_RANK_LIMIT = 0.5;   // 上位50%より下は「上位◯%」を書かない

// 上位◯% の数字部分（10%以上は整数、1%以上は小数1桁、それ未満は有効数字2桁）
function rankPctText(p) {
  const v = p * 100;
  if (v < 1 && v >= .995) return String(Math.min(0.9999, Number(v.toPrecision(4))));
  if (v >= 10) return String(Math.round(v));
  if (v >= 1) return v.toFixed(1).replace(/\.0$/, '');
  return String(Number(v.toPrecision(2)));
}

// 運のラベル（良い：神引き/豪運/強運、悪い：伝説級の不運/地獄ハマり/不運）
function luckLabel(p, kind) {
  const good = kind !== 'bad';
  if (p <= 0.001) return good ? '神引き' : '伝説級の不運';
  if (p <= 0.01) return good ? '豪運' : '地獄ハマり';
  if (p <= 0.1) return good ? '強運' : '不運';
  return '';
}

// 「上位2.1%の豪運」のような1行（上位50%より下は null）
function rankLine(p, kind) {
  if (!(p > 0) || p > CARD_RANK_LIMIT) return null;
  const label = luckLabel(p, kind);
  return `上位${rankPctText(p)}%${label ? `の${label}` : ''}`;
}

function onceInText(p, unit) {
  return `${unit ? `${unit}` : ''}約${Math.round(1 / p).toLocaleString()}回に1回`;
}

const ShareCard = (() => {
  const jobs = new Map();
  const shown = new Set();
  let timer, version = 0;
  let seq = 0;

  const JP = "'Hiragino Kaku Gothic ProN','Hiragino Sans','Noto Sans JP','Yu Gothic','Meiryo',sans-serif";
  const NUM = "'Arial Black','Hiragino Kaku Gothic StdN','Hiragino Sans','Noto Sans JP','Yu Gothic',sans-serif";

  // 文字が幅に収まる大きさにする
  function fit(ctx, text, weight, size, family, maxW) {
    let s = size;
    ctx.font = `${weight} ${s}px ${family}`;
    while (ctx.measureText(text).width > maxW && s > 20) {
      s -= 4;
      ctx.font = `${weight} ${s}px ${family}`;
    }
    return s;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // 1200×675（Xの横長）のカードを描く
  function draw(o) {
    const W = 1200;
    const H = 675;
    const good = o.kind !== 'bad';
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    // 背景：良い＝赤と金、悪い＝紺と青
    const bg = ctx.createLinearGradient(0, 0, W, H);
    if (good) { bg.addColorStop(0, '#1a0207'); bg.addColorStop(0.55, '#4a0614'); bg.addColorStop(1, '#14020a'); }
    else { bg.addColorStop(0, '#050a18'); bg.addColorStop(0.55, '#16224a'); bg.addColorStop(1, '#060914'); }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // 中央から広がる光
    const glow = ctx.createRadialGradient(W / 2, H * 0.44, 20, W / 2, H * 0.44, W * 0.55);
    glow.addColorStop(0, good ? 'rgba(255,190,60,.38)' : 'rgba(90,150,255,.32)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    // 放射線
    ctx.save();
    ctx.translate(W / 2, H * 0.44);
    ctx.fillStyle = good ? 'rgba(255,220,120,.06)' : 'rgba(150,190,255,.05)';
    for (let i = 0; i < 24; i++) {
      ctx.rotate(Math.PI / 12);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W, -40);
      ctx.lineTo(W, 40);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // 枠
    ctx.strokeStyle = good ? 'rgba(255,200,80,.7)' : 'rgba(140,180,255,.6)';
    ctx.lineWidth = 6;
    roundRect(ctx, 18, 18, W - 36, H - 36, 28);
    ctx.stroke();

    // ふかぼりちゃん（右下）と吹き出し。キャラがいるときは文字を左寄せの中央にする
    const face = o.faceImg;
    const cx = face ? 437 : W / 2;
    const mw = face ? 730 : W - 140;
    if (face) {
      const fh = 400;
      const fw = face.width * fh / face.height;
      const fx = W - 40 - fw;
      const fy = H - 92 - fh;
      ctx.save();
      ctx.shadowColor = 'rgba(255,255,255,.85)';
      ctx.shadowBlur = 18;
      ctx.drawImage(face, fx, fy, fw, fh);
      ctx.restore();
      if (o.say) {
        ctx.font = `900 28px ${JP}`;
        const tw = ctx.measureText(o.say).width + 44;
        const bx = Math.min(W - 30 - tw, fx + fw / 2 - tw / 2);
        const by = fy - 74;
        roundRect(ctx, bx, by, tw, 58, 29);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(bx + tw / 2 - 12, by + 56);
        ctx.lineTo(bx + tw / 2 + 12, by + 56);
        ctx.lineTo(bx + tw / 2 + 4, by + 76);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#222';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(o.say, bx + tw / 2, by + 30);
      }
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // 上：機種名
    ctx.fillStyle = '#fff';
    fit(ctx, o.machine + ' シミュレーター', 900, 40, JP, mw);
    ctx.fillText(`${o.machine} シミュレーター`, cx, 80);

    // でかい数字
    const big = o.big;
    const bs = fit(ctx, big, 900, 190, NUM, mw);
    ctx.font = `900 ${bs}px ${NUM}`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 16;
    ctx.strokeStyle = good ? '#3a0008' : '#020614';
    ctx.strokeText(big, cx, 255);
    const gold = ctx.createLinearGradient(0, 255 - bs / 2, 0, 255 + bs / 2);
    if (good) { gold.addColorStop(0, '#fff8d6'); gold.addColorStop(0.45, '#ffd23a'); gold.addColorStop(1, '#e08a00'); }
    else { gold.addColorStop(0, '#ffffff'); gold.addColorStop(0.5, '#bcd4ff'); gold.addColorStop(1, '#6f8fd8'); }
    ctx.shadowColor = good ? 'rgba(255,170,0,.8)' : 'rgba(90,150,255,.8)';
    ctx.shadowBlur = 30;
    ctx.fillStyle = gold;
    ctx.fillText(big, cx, 255);
    ctx.shadowBlur = 0;

    // 上位◯%（バッジ）
    const rank = !good && o.p > 0 ? '発生率 ' + rankPctText(o.p) + '% の不運' : rankLine(o.p, o.kind);
    let y = 430;
    if (rank) {
      const rs = fit(ctx, rank, 900, 64, JP, mw - 100);
      ctx.font = `900 ${rs}px ${JP}`;
      const rw = ctx.measureText(rank).width + 80;
      roundRect(ctx, cx - rw / 2, y - 50, rw, 100, 50);
      ctx.fillStyle = good ? '#ffd23a' : '#d8e4ff';
      ctx.fill();
      ctx.fillStyle = good ? '#4a0010' : '#0b1638';
      ctx.fillText(rank, cx, y + 3);
      y += 95;
    } else {
      y = 450;
    }
    // 何回に1回 ＋ 補足
    const lines = [];
    if (o.p > 0 && o.p <= CARD_RANK_LIMIT) lines.push(onceInText(o.p, o.unit));
    if (o.sub) lines.push(o.sub);
    ctx.fillStyle = '#fff';
    const ls = fit(ctx, lines.join('　'), 'bold', 38, JP, mw);
    ctx.font = `bold ${ls}px ${JP}`;
    ctx.fillText(lines.join('　'), cx, y);

    // 下：URLと挑戦の一言
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.fillRect(24, H - 86, W - 48, 62);
    ctx.font = `bold 30px ${JP}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe28a';
    ctx.fillText(o.challenge || 'あなたも挑戦 →', 56, H - 55);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fd0ff';
    ctx.fillText(o.urlText || '', W - 56, H - 55);
    return c;
  }

  // ふかぼりちゃんの表情：上位1%以内の大当たり＝ドヤ顔、大当たり＝わーい、ハマり＝驚き
  function faceFor(o) {
    if (o.kind === 'bad') return 'odoroki';
    return o.p > 0 && o.p <= 0.01 ? 'doya' : 'waai';
  }
  function sayFor(o) {
    const f = faceFor(o);
    if (f === 'odoroki') return o.event === 'dry' ? 'ハマりすぎ…' : 'またなの…？';
    if (f === 'doya') return 'ふかぼり、びっくりした';
    return 'すごいです！';
  }
  const faces = {};
  function loadFace(name) {
    if (!faces[name]) {
      faces[name] = new Promise((res) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = () => res(null); // 画像がなくてもカードは出す
        img.src = `chara/face-${name}.png`;
      });
    }
    return faces[name];
  }

  async function open(o) {
    clearTimeout(timer);
    const active = ++version;
    if (typeof Share === 'undefined') return;
    const cfg = Share.config();
    const urlText = cfg.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    const faceImg = await loadFace(faceFor(o));
    const canvas = draw({ ...o, machine: o.machine || cfg.machine, urlText, faceImg, say: faceImg ? sayFor(o) : '' });
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    if (active === version && blob) Share.openImages([blob], o.text);
  }

  // 押すとカードを出すボタンのHTML
  function button(o) {
    const id = ++seq;
    jobs.set(id, o);
    if (jobs.size > 30) jobs.delete(jobs.keys().next().value);
    return `<button class="share-btn card-btn" type="button" onclick="ShareCard.run(${id})">🏆 結果カードを作成</button>`;
  }

  function run(id) {
    const o = jobs.get(id);
    if (o) open(o);
  }

  // 上位5%以内なら、同じ出来事につき1回だけ、少し待ってから自動で出す
  // オート中（pf-auto.js）は 0.5%以下の珍しい時だけ出し、出す時はオートを一旦止める（オーナー 2026-12-19）
  function auto(key, o) {
    const pfAuto = typeof window !== 'undefined' && window.PFAuto && window.PFAuto.isOn();
    const limit = pfAuto ? CARD_AUTO_LIMIT_ON_AUTO : CARD_AUTO_LIMIT;
    if ((!o.force && (!(o.p > 0) || o.p > limit)) || shown.has(key)) return;
    shown.add(key);
    if (pfAuto) window.PFAuto.hold();
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!document.getElementById('share-modal')) open(o);
      else if (pfAuto) window.PFAuto.release();
    }, 1200);
  }

  function reset() {
    clearTimeout(timer);
    version++;
    jobs.clear();
    shown.clear();
  }
  return { button, run, auto, open, draw, reset };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { rankPctText, luckLabel, rankLine, onceInText, CARD_AUTO_LIMIT };
}


// Cards are snapshots. Keep one per category through the current visit, even after the next spin.
const ResultCards = (() => {
  const QUICK_MAX_SPINS = 5;
  // チャージを当たりに数えない機種では、HTML側でハマりカードだけ一時停止。
  const droughtEnabled = typeof document === 'undefined' || document.currentScript?.dataset?.drought !== 'off';
  const items = new Map();
  const seen = new WeakSet();
  const counts = new Map();
  let scheduled = false, panel, anchor = 'main-screen', lastSingle, epoch = 0;
  // Decimal 10% x 10% must not slip under 1% through floating point error.
  const rare = p => p > 0 && p < .01 && .01 - p > 8 * Number.EPSILON * .01;
  const fmt = n => Math.round(n).toLocaleString('ja-JP');

  function reset() {
    counts.clear();
    items.clear();
    lastSingle = null;
    epoch++;
    if (panel) panel.remove();
    panel = null;
    ShareCard.reset();
  }

  function details(kind, big, p, unit, sub, event) {
    const machine = Share.config().machine;
    const chance = p > 0 && p <= .5 ? '発生率 ' + rankPctText(p) + '%（' + onceInText(p, unit) + '）' : '';
    const text = [machine + ' シミュレーター', big, sub, chance, '#パチンコシミュレーター'].filter(Boolean).join('\n');
    return { kind, big, sub, p, unit, text, event, challenge: 'パチンコ深堀ちゃんねる' };
  }

  function render() {
    const batch = anchor === 'winDisplay' && document.querySelector('#tab-batch.active');
    const target = batch || document.getElementById(anchor);
    if (!target || !items.size) return;
    if (!panel || !panel.isConnected) {
      panel = document.createElement('div');
      panel.className = 'pf-result-cards';
      panel.style.cssText = 'display:grid;gap:6px;position:relative;max-width:520px;width:100%;margin:10px auto;box-sizing:border-box;padding:0 6px;grid-column:1/-1';
      }
    if (batch || anchor === 'overlay-box') {
      if (panel.parentNode !== target) target.append(panel);
    } else {
      if (target.nextElementSibling !== panel) target.after(panel);
    }
    panel.replaceChildren();
    for (const o of [...items.values()].reverse()) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pf-card-open';
      b.style.cssText = 'width:100%;white-space:normal;line-height:1.45;min-height:44px;padding:9px 6px;border-radius:12px;cursor:pointer;font-size:14px;font-weight:800;border:1px solid #97c0ff;background:linear-gradient(120deg,#13254b,#254484);color:white';
      if (o.kind === 'good') b.style.cssText += ';background:linear-gradient(120deg,#ffe483,#ffa22a);border-color:#ffcf50;color:#411600';
      b.textContent = o.big + (o.kind === 'bad' ? '（' + rankPctText(o.p) + '%）' : '') + ' ｜ 結果カード';
      b.onclick = () => ShareCard.open(o);
      panel.append(b);
    }
  }

  function save(key, o) {
    if (o.kind === 'bad' && !rare(o.p)) return;
    const old = items.get(key);
    if (old && old.big === o.big && old.p === o.p && old.sub === o.sub) return;
    items.delete(key);
    items.set(key, o);
    if (!scheduled) {
      scheduled = true;
      queueMicrotask(() => { scheduled = false; render(); });
    }
  }

  function drought(n, rate, unit = '回転', label = '初当たり') {
    if (!droughtEnabled) return;
    if (n < 1 || !(rate > 0 && rate < 1)) return;
    const p = Math.exp(n * Math.log1p(-rate));
    if (rare(p)) save('dry', details('bad', fmt(n) + unit + 'ハマり', p, '', label + 'なし', 'dry'));
  }

  function hit(n, rate, unit = '回転', label = '初当たり', quick = true) {
    if (label === '初当たり' && rate > 0 && typeof window !== 'undefined') window.PF_HIT_RATE = rate; // 記念カード（甘デジ判定）用
    if (n < 1 || !(rate > 0 && rate < 1)) return;
    // 第n回転での当選は、直前のn-1回転だけが外れ。
    drought(n - 1, rate, unit, label);
    const p = -Math.expm1(n * Math.log1p(-rate));
    if (quick && n <= QUICK_MAX_SPINS && p <= .10) {
      const o = details('good', fmt(n) + unit + 'で当たり', p, '', label + '・' + fmt(n) + unit + '以内', 'quick');
      save('quick', o);
      if (unit === '回転' && anchor !== 'overlay-box') ShareCard.auto('quick-' + (++epoch), o);
    }
  }

  // Multiply each observed conditional rate. A change of flash setting does not
  // retroactively change the probability of older misses.
  function streak(key, yes, rate, label, unit = '回', sub = '') {
    if (!yes || !(rate > 0 && rate < 1)) { counts.delete(key); return; }
    const prev = counts.get(key) || { n: 0, p: 1 };
    const n = prev.n + 1, p = prev.p * rate;
    counts.set(key, { n, p });
    if (n >= 2 && rare(p)) save(key, details('bad', label + n + unit + '連続', p, '', sub || '連続' + n + unit + 'の発生率', key));
  }
  function single(yes, prob) { streak('single', yes, prob, '単発', '回', '初当たりから連チャンなし'); }
  function flash(miss, rate, label = '先バレ') { streak('flash', miss, rate, label + '外れ'); }
  function history(row, rate) {
    if (!row || row.chain == null || lastSingle === row) return;
    lastSingle = row;
    single(row.chain <= 1, rate);
  }
  function chain(n, balls, p, source, sub = '') {
    if (!Number.isFinite(n) || n < 2) return '';
    const o = details('good', fmt(n) + '連チャン', p, '', '獲得出玉 ' + fmt(balls) + '発' + sub, 'chain');
    if (source && !seen.has(source)) {
      seen.add(source);
      ShareCard.auto('chain-' + (++epoch), balls >= CARD_BIG_BALLS ? { ...o, force: true } : o);
    }
    return ShareCard.button(o);
  }
  function slot(big, sub) {
    anchor = 'winDisplay';
    save('slot', details('good', big, null, '', sub, 'slot'));
  }
  function mount(id) { anchor = id; }
  return { reset, chain, hit, drought, single, flash, history, streak, slot, mount, render };
})();

// ---- 大当たり履歴は直近50本まで（全機種・オーナー 2026-12-20） ----
// ---- 回転数の記念カード：10万・100万・200万・300万…回転でオート中でも止めてカードを出す（オーナー 2026-12-20） ----
// 各機種の game（script.js の const game）を画面が変わるたびに見る。何十万回転も回すと履歴の棒グラフが重くなるので、描く前に50本へ切る。
const PF_HISTORY_MAX = 50;
// 甘デジ（通常時の当たり確率が1/100以上に軽い台）は1万回転でもカードを出す（オーナー 2026-12-20）
function pfHitRate() {
  if (typeof window !== 'undefined' && window.PF_HIT_RATE > 0) return window.PF_HIT_RATE;
  if (typeof P_NORMAL_HIT !== 'undefined' && P_NORMAL_HIT > 0) return P_NORMAL_HIT;
  if (typeof P_TOTAL_HIT !== 'undefined' && P_TOTAL_HIT > 0) return P_TOTAL_HIT;
  return 0;
}
function pfMilestoneFor(spins) {
  if (spins >= 1000000) return Math.floor(spins / 1000000) * 1000000;
  if (spins >= 100000) return 100000;
  if (spins >= 10000 && pfHitRate() >= 1 / 100) return 10000;
  return 0;
}
function pfMilestoneLabel(m) {
  return m >= 1000000 ? `${m / 1000000 * 100}万回転達成！` : `${m / 10000}万回転達成！`;
}
(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  let timer = null;
  function showMilestone(m) {
    const g = game;
    const machine = typeof Share !== 'undefined' ? Share.config().machine : '';
    const hits = g.normalHitCount || 0;
    const spins = g.normalSpins || g.totalSpins;
    const parts = [];
    if (hits > 0) parts.push(`初当たり ${hits.toLocaleString()}回（1/${Math.round(spins / hits).toLocaleString()}）`);
    if (typeof g.mochiDama === 'number' && typeof g.toushi === 'number' && typeof YEN_PER_BALL !== 'undefined') {
      const yen = Math.round(g.mochiDama * YEN_PER_BALL - g.toushi);
      parts.push(`収支 ${yen >= 0 ? '+' : ''}${yen.toLocaleString()}円`);
    }
    const big = pfMilestoneLabel(m);
    const sub = parts.join('　');
    const o = { kind: 'good', big, sub, p: null, unit: '', event: 'milestone', challenge: 'パチンコ深堀ちゃんねる',
      text: [machine + ' シミュレーター', big, sub, '#パチンコシミュレーター'].filter(Boolean).join('\n') };
    const pfAuto = window.PFAuto && window.PFAuto.isOn();
    if (pfAuto) window.PFAuto.hold();
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!document.getElementById('share-modal')) ShareCard.open(o);
      else if (pfAuto) window.PFAuto.release();
    }, 600);
  }
  function check() {
    if (typeof game === 'undefined' || !game) return;
    const hh = game.hitHistory;
    if (Array.isArray(hh) && hh.length > PF_HISTORY_MAX) {
      // 消す分の回数と最大の値は残す（pf-today.js の「○回目」「最大連チャン」「最大ハマり」で使う）。やり直すと配列ごと新しくなる
      const old = hh.old || (hh.old = { n: 0, chain: 0, games: 0, balls: 0 });
      hh.splice(PF_HISTORY_MAX).forEach((h) => { old.n++; old.chain = Math.max(old.chain, h.chain || 0); old.games = Math.max(old.games, h.games || 0); old.balls = Math.max(old.balls, h.balls || 0); });
    }
    const spins = game.totalSpins;
    if (typeof spins !== 'number') return;
    const m = pfMilestoneFor(spins);
    // リセット等で回転数が戻ったら、記念カードも取り直し
    if (!(game.pfMilestone <= spins)) game.pfMilestone = pfMilestoneFor(spins);
    if (m > (game.pfMilestone || 0)) {
      game.pfMilestone = m;
      showMilestone(m);
    }
  }
  function wrap() {
    if (typeof window.setState !== 'function' || window.setState.pfMilestone) return;
    const orig = window.setState;
    const wrapped = function () {
      try { check(); } catch (e) { /* 記念カードで本体を止めない */ }
      return orig.apply(this, arguments);
    };
    wrapped.pfMilestone = true;
    window.setState = wrapped;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wrap);
  else setTimeout(wrap, 0);
})();
