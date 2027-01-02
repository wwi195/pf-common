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
  // 0.000001%未満でも「3.5e-12」のような書き方にせず、小数で書く
  return v > 0 ? v.toFixed(Math.min(20, 1 - Math.floor(Math.log10(v)))).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') : '0';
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

// 記念カードに書く日時：2027/1/3 1:05（スマホ・パソコンの時計）
function nichijiText(d) {
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// ---- 最高出玉（オーナー 2026-12-30）：機種ごとに、1回のRUSHの獲得出玉の一番を端末の中だけに覚える。day＝その日の日付、honjitsu＝その日の一番、kako＝これまでの一番 ----
function saikouNext(old, day, balls) {
  const o = old || {}, n = Math.max(0, Math.round(balls) || 0), num = (v) => (v > 0 ? v : 0);
  const honjitsu = Math.max(o.day === day ? num(o.honjitsu) : 0, n);
  return { day, honjitsu, kako: Math.max(num(o.kako), honjitsu) };
}
let saikouMemo = null;   // 端末に覚えられない時（プライベートブラウズなど）は、開いている間だけ
function saikouRecord(balls) {
  const key = 'pf-saikou:' + location.pathname.replace(/index\.html$/, ''), t = new Date();
  const day = [t.getFullYear(), t.getMonth() + 1, t.getDate()].join('-');
  let old = saikouMemo;
  try { old = JSON.parse(localStorage.getItem(key)) || old; } catch (e) { /* 読めない時は、開いている間の記録を使う */ }
  saikouMemo = saikouNext(old, day, balls);
  try { localStorage.setItem(key, JSON.stringify(saikouMemo)); } catch (e) { /* 覚えられなくてもカードは出す */ }
  return saikouMemo;
}

const ShareCard = (() => {
  const jobs = new Map();
  const shown = new Set();
  let timer, version = 0, matsuKinen = '';   // matsuKinen＝記念カードが出るのを待っている間（'naga'＝とっておき、'sho'＝ショート）
  let machi = null, ato = null;   // machi＝出るのを待っている、ふつうのカード。ato＝ショートの記念カードを閉じたあとに出すカード（月に1回の物で、いつもの結果カードを消さない）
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

  // 連チャン数の板：データカウンターの「継続」。pf-ooatari.js の板と同じ形（4けたになったら、幅に合わせて縮めて下にそろえる）
  const SEG = { a: '8,0 92,0 70,24 30,24', b: '100,6 76,30 76,74 90,87 100,80', c: '100,174 76,150 76,106 90,93 100,100', d: '30,156 70,156 92,180 8,180', e: '0,174 24,150 24,106 10,93 0,100', f: '0,6 24,30 24,74 10,87 0,80', g: '28,78 72,78 84,90 72,102 28,102 16,90' };
  const SEG_ON = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
  function segKeta(ctx, x, y, c, on, off) {   // 1けた分（7本の棒）
    ctx.save(); ctx.translate(x, y); ctx.transform(1, 0, -Math.tan(Math.PI / 36), 1, 0, 0);
    Object.keys(SEG).forEach((g) => {
      ctx.beginPath(); SEG[g].split(' ').forEach((p, j) => ctx[j ? 'lineTo' : 'moveTo'](...p.split(',').map(Number))); ctx.closePath();
      ctx.fillStyle = c !== ' ' && SEG_ON[c].includes(g) ? on : off; ctx.fill();
    });
    ctx.restore();
  }
  function segIta(ctx, x, y, w, h, n) {
    const d = [...String(n).padStart(3, ' ')], W = 30 + d.length * 130, k = Math.min(w / W, h / 262);
    ctx.save();
    ctx.translate(x, y + h - 262 * k); ctx.scale(k, k);
    ctx.shadowColor = 'rgba(255,170,0,.55)'; ctx.shadowBlur = 26; ctx.fillStyle = '#050608'; roundRect(ctx, 0, 0, W, 262, 14); ctx.fill(); ctx.shadowBlur = 0;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = '900 40px sans-serif';
    ['最高', '大当', '継続'].forEach((t, i) => {
      const lx = 12 + i * (112 + (W - 360) / 2), on = i === 2;
      ctx.fillStyle = on ? '#f0484c' : '#1b2228'; roundRect(ctx, lx, 10, 112, 46, 5); ctx.fill();
      ctx.fillStyle = on ? '#160506' : '#343e47'; ctx.fillText(t, lx + 56, 47, 104);
    });
    d.forEach((c, i) => segKeta(ctx, 26 + i * 130, 70, c, '#f0484c', '#232c32'));
    ctx.restore();
  }

  // 「最高出玉数」の板：上が本日最高、下が過去最高。写真の配色をまねて、線と色だけで自作（写真は使わない）
  function saikouIta(ctx, x, y, w, h, v) {
    const P = (pts, f) => { ctx.beginPath(); pts.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](a, b)); ctx.closePath(); ctx.fillStyle = f; ctx.fill(); };
    const niji = (x0, y0, x1, y1) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); [['#8a5bb5', 0], ['#5f8fd0', .2], ['#6cc3d8', .36], ['#7fc77a', .52], ['#e8dc6a', .68], ['#e89a50', .83], ['#c9564c', 1]].forEach(([c, t]) => g.addColorStop(t, c)); return g; };
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 22; ctx.fillStyle = '#b9bcc4'; ctx.fillRect(x, y, w, h); ctx.shadowBlur = 0;
    const e = 13, hh = h * .235, fr = ctx.createLinearGradient(x, y, x + w, y + h);
    ['#fafbff', '#a3a7b3', '#eef0f6', '#9da2ae', '#f4f5fa'].forEach((c, i) => fr.addColorStop(i / 4, c)); ctx.fillStyle = fr; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = niji(0, y, 0, y + h); ctx.fillRect(x + 4, y + hh, 5, h - hh - 14); ctx.fillRect(x + w - 9, y + hh, 5, h - hh - 14);   // 両はしの虹
    // 見出し
    P([[x + e, y + 9], [x + w - e, y + 9], [x + w - e, y + hh - 22], [x + w - e - 20, y + hh - 4], [x + e + 20, y + hh - 4], [x + e, y + hh - 22]], niji(0, y + 9, 0, y + hh - 4));
    ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(x + e, y + 9, w - e * 2, (hh - 13) * .42);
    ctx.lineJoin = 'round'; ctx.textBaseline = 'middle';
    const ji = (t, px, py, size, fam, fill, line, lw, al = 'center') => { ctx.font = `900 ${size}px ${fam}`; ctx.textAlign = al; ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.strokeText(t, px, py); ctx.fillStyle = fill; ctx.fillText(t, px, py); };
    ctx.letterSpacing = '6px'; ji('最高出玉数', x + w / 2 + 3, y + hh / 2 + 4, 50, JP, '#fff', '#15151a', 11); ctx.letterSpacing = '0px';
    // 2つの段
    const top = y + hh + 3, rh = (h - hh - 3 - e - 6) / 2, lw = w * .292;
    [['本日', v.honjitsu], ['過去', v.kako]].forEach(([l, n], i) => {
      const ry = top + i * (rh + 6);
      [[x + e, lw], [x + e + lw + 6, w - e * 2 - lw - 6]].forEach(([bx, bw]) => {
        ctx.save(); ctx.beginPath(); ctx.rect(bx, ry, bw, rh); ctx.clip();
        const g = ctx.createLinearGradient(bx, ry, bx + bw, ry + rh); g.addColorStop(0, '#d9d3a6'); g.addColorStop(.5, '#f1eed6'); g.addColorStop(1, '#cfc896'); ctx.fillStyle = g; ctx.fillRect(bx, ry, bw, rh);
        // ひし形の地模様
        const d = 34; for (let a = -1; a * d < bw + rh; a++) for (let b = -1; b * d < bw + rh; b++) if ((a + b) % 2 === 0) { const cx0 = bx + a * d, cy0 = ry + b * d; if (cy0 > ry + rh + d) continue; P([[cx0, cy0 - d + 2], [cx0 + d - 2, cy0], [cx0, cy0 + d - 2], [cx0 - d + 2, cy0]], `rgba(${['255,255,250,.42', '176,168,108,.20', '255,255,250,.18', '150,160,90,.14', '255,255,250,.30'][Math.abs((a * 13 + b * 29 + a * b * 7 + i * 3) % 5)]})`); }
        ctx.restore(); ctx.strokeStyle = 'rgba(70,68,60,.75)'; ctx.lineWidth = 2; ctx.strokeRect(bx, ry, bw, rh);
      });
      ji(l, x + e + lw * .37, ry + rh * .3, 43, JP, '#fff', '#a5352a', 9); ji('最高', x + e + lw * .63, ry + rh * .71, 43, JP, '#fff', '#a5352a', 9);
      ji('玉', x + w - e - 32, ry + rh * .68, 42, JP, '#fff', '#26262b', 8);
      const t = String(Math.round(n)), rx = Math.round(x + w - e - 62), mx = Math.round(w - e * 2 - lw - 6 - 78), F = "'Arial Black','Hiragino Kaku Gothic StdN','Hiragino Sans','Noto Sans JP',sans-serif";
      // 数字：縦長・右に傾けた赤（幅に合わせて縮める）
      ctx.font = `900 100px ${F}`; const sx = Math.min(.8, mx / ctx.measureText(t).width);
      // 数字だけ、質の良くない液晶のような粗いドットにする（オーナー 2026-12-30）：小さい絵に描いて、ぼかさずに引きのばす。D＝1ドットの大きさ（オーナー「少し粗い」）
      const D = 2, bw = Math.ceil((mx + 40) / D), bh = Math.ceil(rh / D), low = document.createElement('canvas'); low.width = bw; low.height = bh;
      const L = low.getContext('2d', { willReadFrequently: true }), X = rx - mx - 22;
      L.setTransform(1 / D, 0, 0, 1 / D, 0, 0); L.translate(rx - X, rh * .53); L.transform(sx, 0, -.14, 1.12, 0, 0); L.font = `900 100px ${F}`; L.textAlign = 'right'; L.textBaseline = 'middle'; L.lineJoin = 'round';
      let iro = '#e4362a';
      if (n > 50000) { const tw = L.measureText(t).width; iro = L.createLinearGradient(-tw, 0, 0, 0); ['#ff3b3b', '#ff9d3b', '#ffe93b', '#3bff6a', '#3bcfff', '#6a3bff', '#ff3bcf'].forEach((c, k) => iro.addColorStop(k / 6, c)); }   // 5万を超えたらレインボー（オーナー 2026-12-30）。それまでは赤
      L.lineWidth = 11; L.strokeStyle = '#2a0705'; L.strokeText(t, 0, 0); L.fillStyle = iro; L.fillText(t, 0, 0);
      const px = L.getImageData(0, 0, bw, bh), q = px.data;   // 色の数もへらす（なめらかなふちを消して、ギザギザにする）
      for (let k = 0; k < q.length; k += 4) { q[k + 3] = q[k + 3] < 110 ? 0 : 255; for (let z = 0; z < 3; z++) q[k + z] = Math.min(255, Math.round(q[k + z] / 24) * 24); }
      L.putImageData(px, 0, 0);
      ctx.save(); ctx.beginPath(); ctx.rect(x + e + lw + 6, ry, w - e * 2 - lw - 6, rh); ctx.clip(); ctx.imageSmoothingEnabled = false; ctx.drawImage(low, X, Math.round(ry), bw * D, bh * D);
      // 液晶のドットのすき間（数字の上だけ、うっすら）
      ctx.fillStyle = 'rgba(0,0,0,.09)'; for (let b = 0; b < bh; b++) for (let a = 0; a < bw; a++) if (q[(b * bw + a) * 4 + 3]) { ctx.fillRect(X + a * D, Math.round(ry) + b * D + D - 1, D, 1); ctx.fillRect(X + a * D + D - 1, Math.round(ry) + b * D, 1, D - 1); }
      ctx.restore();
    });
    ctx.restore();
  }

  // ハマりの回転数の板：データカウンターの「スタート」（オーナー 2026-12-30）。画面の「○回転で当選」（pf-kaiten.js）と同じ形。右に「回転ハマり」を、数字の下にそろえて書く。cx＝全体の真ん中、mw＝使える幅
  // seg＝{ n:数字, moji:右の文字, lamp:[[左の文字, 高さ, 色, 大きさ]…], keta:けた数, iro:数字の色 }
  const MIDORI = '#7ddc83', AKA = '#f0484c', KIE = '#4c5861';
  const START_LAMP = [['スタート', 80, MIDORI], ['前日', 156, KIE], ['スタート', 212, KIE]];
  function kazuIta(ctx, cx, cy, mw, seg, FONT, good) {
    const d = [...String(seg.n).padStart(seg.keta || 4, ' ')], t = seg.moji, GAP = 22, bh = 200, hikari = good ? 'rgba(255,170,0,' : 'rgba(90,150,255,', lamp = seg.lamp || START_LAMP, iro = seg.iro || MIDORI;
    ctx.save();
    const lf = (z) => { ctx.font = `700 ${z || 46}px sans-serif`; };
    const LW = Math.max(168, Math.min(330, ...lamp.filter(([m]) => m !== 'スタート').map(([m, , , z]) => { lf(z); return ctx.measureText(m).width; })));   // 左の文字の幅。長い名前は330までに縮める
    const x0 = LW + 78, W = x0 + 4 + d.length * 134, bw = W * bh / 248;
    ctx.font = `900 84px ${FONT}`; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(t).width, k = Math.min(1, mw / (bw + GAP + tw));
    ctx.translate(cx - (bw + GAP + tw) * k / 2, cy - bh * k / 2); ctx.scale(k, k);
    ctx.save(); ctx.scale(bh / 248, bh / 248);
    ctx.shadowColor = hikari + '.6)'; ctx.shadowBlur = 26; ctx.fillStyle = '#050608'; roundRect(ctx, 2, 2, W - 4, 244, 16); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = '#3a4148'; ctx.lineWidth = 4; ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    lamp.forEach(([m, y, f, z]) => { ctx.save(); lf(z); ctx.translate(28, y); const w = ctx.measureText(m).width; if (m === 'スタート' || w > LW) ctx.scale(LW / w, 1); ctx.fillStyle = f; ctx.fillText(m, 0, 0); ctx.restore(); });
    d.forEach((c, i) => segKeta(ctx, x0 + i * 134, 34, c, iro, '#272f36'));
    ctx.restore();
    ctx.textAlign = 'left'; ctx.lineJoin = 'round';
    const x = bw + GAP, y = 214 * bh / 248 - ctx.measureText(t).actualBoundingBoxDescent, g = ctx.createLinearGradient(0, y - 42, 0, y + 42);
    (good ? ['#fff8d6', '#ffd23a', '#e08a00'] : ['#ffffff', '#bcd4ff', '#6f8fd8']).forEach((h, i) => g.addColorStop(i / 2, h));
    ctx.lineWidth = 14; ctx.strokeStyle = good ? '#3a0008' : '#020614'; ctx.strokeText(t, x, y);
    ctx.shadowColor = hikari + '.8)'; ctx.shadowBlur = 24; ctx.fillStyle = g; ctx.fillText(t, x, y);
    ctx.restore();
  }
  // カードの中身ごとのセグ。渡す物が無い時（スロットなど）は文字のまま
  function segOf(o) {
    if (o.hamari) return { n: o.hamari, moji: o.kind === 'good' ? '回転で当たり' : '回転ハマり' };
    if (o.renzoku) return { n: o.renzoku.n, moji: '回連続', keta: 3, iro: AKA, lamp: o.renzoku.moji.length > 1 ? [[o.renzoku.moji[0], 110, AKA, 50], [o.renzoku.moji[1], 186, AKA, 50]] : [[o.renzoku.moji[0], 150, AKA, 76]] };
    if (o.tassei) return { n: o.tassei, moji: '回転達成！', keta: 6, lamp: [['累計', 110, MIDORI, 56], ['スタート', 186, MIDORI]] };
    return null;
  }

  // 上：機種名と「シミュレーター」（オーナー 2026-12-30「機種名をサムネイルでも見れるように」「シミュレーターは…機種名よりは控えめ」）
  // 横に並べて機種名が小さくなる長い名前は、2段にして機種名の大きさを守る
  function title(ctx, name, cx, mw, good) {
    const SIM = 'シミュレーター', w = (t, s) => { ctx.font = `900 ${s}px ${JP}`; return ctx.measureText(t).width; };
    const put = (t, s, x, y, line) => { ctx.font = `900 ${s}px ${JP}`; ctx.lineWidth = line; ctx.strokeText(t, x, y); ctx.fillText(t, x, y); };
    ctx.save();
    ctx.lineJoin = 'round'; ctx.strokeStyle = good ? '#2a0006' : '#020614'; ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
    let s = 88;
    const all = () => w(name, s) + s * 0.28 + w(SIM, s * 0.56);
    while (all() > mw && s > 20) s -= 2;
    let two = 72;
    while (w(name, two) > mw && two > 20) two -= 2;
    if (s >= 60 || s >= two) {   // 1段：下をそろえる
      const n = w(name, s), x = cx - all() / 2, y = 88;
      ctx.textAlign = 'left';
      put(name, s, x, y, 16); put(SIM, s * 0.56, x + n + s * 0.28, y + s * 0.19, 12);
    } else { ctx.textAlign = 'center'; put(name, two, cx, 66, 14); put(SIM, 36, cx, 121, 10); }
    ctx.restore();
  }

  // 1200×675（Xの横長）のカードを描く
  function draw(o) {
    const W = 1200;
    const H = 675;
    const good = o.kind !== 'bad' && !o.kuro;   // kuro＝記念カードの「最悪な出来事」（暗い色にする）
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    // 背景：良い＝赤と金、悪い＝紺と青
    const bg = ctx.createLinearGradient(0, 0, W, H);
    if (good) { bg.addColorStop(0, '#1a0207'); bg.addColorStop(0.55, '#4a0614'); bg.addColorStop(1, '#14020a'); }
    else { bg.addColorStop(0, '#050a18'); bg.addColorStop(0.55, '#16224a'); bg.addColorStop(1, '#060914'); }
    ctx.fillStyle = o.sho ? (good ? '#2b1b1c' : '#191d26') : bg;   // sho＝ショートの記念カード（約1か月に1回）。虹・光・放射線は無しで、静かな色の一色（オーナー 2027-01-03「派手さを落とす(良いも悪いも)」）
    ctx.fillRect(0, 0, W, H);
    // 中央から広がる光
    const glow = ctx.createRadialGradient(W / 2, H * 0.44, 20, W / 2, H * 0.44, W * 0.55);
    glow.addColorStop(0, good ? 'rgba(255,190,60,.38)' : 'rgba(90,150,255,.32)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    if (!o.sho) ctx.fillRect(0, 0, W, H);
    // 放射線
    ctx.save();
    ctx.translate(W / 2, H * 0.44);
    ctx.fillStyle = good ? 'rgba(255,220,120,.06)' : 'rgba(150,190,255,.05)';
    for (let i = 0; i < (o.sho ? 0 : 24); i++) {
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
    ctx.strokeStyle = o.sho ? (good ? 'rgba(214,184,120,.5)' : 'rgba(160,170,190,.4)') : good ? 'rgba(255,200,80,.7)' : 'rgba(140,180,255,.6)';
    ctx.lineWidth = o.sho ? 3 : 6;
    roundRect(ctx, 18, 18, W - 36, H - 36, 28);
    ctx.stroke();

    // ふかぼりちゃん（右下）と吹き出し。キャラがいるときは文字を左寄せの中央にする
    const face = o.faceImg;
    const seg = segOf(o);
    const ita = o.saikou;   // 連チャンのカードだけ：右に「最高出玉数」の板 {honjitsu, kako}、連チャンの数字はデータカウンターの板（オーナー 2026-12-30。キャラは出さない）
    const cx = ita ? 336 : face ? 437 : W / 2;
    const mw = ita ? 570 : face ? 730 : W - 140;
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
    title(ctx, o.machine, ita ? W / 2 : cx, ita || seg || o.kinen ? W - 110 : mw, good);
    if (o.kinen) { (o.sho ? shoNaka : kinenNaka)(ctx, o, W); ashi(ctx, o, W, H); return c; }
    if (ita) saikouIta(ctx, 640, 150, 508, 390, ita);

    // でかい数字
    const big = ita ? '連チャン' : o.big;
    const ox = ita ? cx + 160 : cx;
    const bs = fit(ctx, big, 900, 190, NUM, ita ? 236 : mw);
    ctx.font = `900 ${bs}px ${NUM}`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 16;
    ctx.strokeStyle = good ? '#3a0008' : '#020614';
    if (ita) segIta(ctx, cx - 285, 153, 327, 204, o.renchan);
    const m0 = ctx.measureText(big), oy = ita ? 348 - m0.actualBoundingBoxDescent : 255;   // 連チャンの文字は、セグの数字の下にそろえる（オーナー 2026-12-30）
    if (seg) kazuIta(ctx, cx, 255, mw, seg, NUM, good); else ctx.strokeText(big, ox, oy);
    const gold = ctx.createLinearGradient(0, oy - bs / 2, 0, oy + bs / 2);
    if (good) { gold.addColorStop(0, '#fff8d6'); gold.addColorStop(0.45, '#ffd23a'); gold.addColorStop(1, '#e08a00'); }
    else { gold.addColorStop(0, '#ffffff'); gold.addColorStop(0.5, '#bcd4ff'); gold.addColorStop(1, '#6f8fd8'); }
    ctx.shadowColor = good ? 'rgba(255,170,0,.8)' : 'rgba(90,150,255,.8)';
    ctx.shadowBlur = 30;
    ctx.fillStyle = gold;
    if (!seg) ctx.fillText(big, ox, oy);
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

    ashi(ctx, o, W, H);
    return c;
  }

  // 下：URLと挑戦の一言
  function ashi(ctx, o, W, H) {
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.fillRect(24, H - 86, W - 48, 62);
    const foot = o.challenge || 'あなたも挑戦 →';
    fit(ctx, foot + '　' + (o.urlText || ''), 'bold', 30, JP, W - 112);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe28a';
    ctx.fillText(foot, 56, H - 55);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fd0ff';
    ctx.fillText(o.urlText || '', W - 56, H - 55);
  }

  // とっておきの記念カードの真ん中（ResultCards.kinen）：上＝ボーナスの名前（絵 eImg か、文字 ue）、大きい字（niji に書いた所だけ虹色）、「毎日2,000回転打って○年に1回」の帯、何回に1回か
  const NIJI = ['#ff3b3b', '#ff9a1f', '#ffe83b', '#3be06a', '#38b6ff', '#8a5bff', '#ff4fd8', '#ff3b3b'];
  function kinenNaka(ctx, o, W) {
    const cx = W / 2, mw = W - 130, kuro = !!o.kuro, FUCHI = kuro ? '#020614' : '#3a0008';
    ctx.save();
    ctx.lineJoin = 'round'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    if (o.eImg) {
      const k = Math.min(172 / o.eImg.height, mw / o.eImg.width), w = o.eImg.width * k, h = o.eImg.height * k;
      ctx.drawImage(o.eImg, cx - w / 2, 204 - h / 2, w, h);
    } else if (o.ue) {
      ctx.font = `900 ${fit(ctx, o.ue, 900, 84, JP, mw)}px ${JP}`;
      ctx.lineWidth = 14; ctx.strokeStyle = FUCHI; ctx.strokeText(o.ue, cx, 212);
      ctx.fillStyle = '#fff'; ctx.fillText(o.ue, cx, 212);
    }
    // 大きい字：金の所は濃い赤のふち、虹の所は白いふち。最悪な出来事（kuro）は、その所を黒く、ほかは銀にする（オーナー 2027-01-03「750発のレインボーを暗くして、黒っぽく？／750発が連続することは最悪なことだからね」）
    const toku = o.kuro || o.niji, s = fit(ctx, o.big, 900, 156, NUM, mw - 20), y = 362, i = toku ? o.big.indexOf(toku) : -1;
    const bun = i < 0 ? [[o.big, false]] : [[o.big.slice(0, i), false], [toku, true], [o.big.slice(i + toku.length), false]];
    ctx.font = `900 ${s}px ${NUM}`; ctx.textAlign = 'left';
    const kin = ctx.createLinearGradient(0, y - s / 2, 0, y + s / 2);
    (kuro ? ['#ffffff', '#c3cbe0', '#7f8aa8'] : ['#fff8d6', '#ffd23a', '#e08a00']).forEach((h, j) => kin.addColorStop([0, 0.45, 1][j], h));
    let x = cx - ctx.measureText(o.big).width / 2;
    bun.filter(([t]) => t).map(([t, n]) => { const w = ctx.measureText(t).width, r = { t, n, x, w }; x += w; return r; }).forEach((r, k, L) => {
      let g = kin;
      if (r.n && kuro) { g = ctx.createLinearGradient(0, y - s / 2, 0, y + s / 2); ['#5b5b6b', '#1d1d26', '#000000'].forEach((h, j) => g.addColorStop(j / 2, h)); }
      else if (r.n) { g = ctx.createLinearGradient(r.x, 0, r.x + r.w, 0); NIJI.forEach((h, j) => g.addColorStop(j / (NIJI.length - 1), h)); }
      ctx.shadowColor = kuro ? (r.n ? 'rgba(150,70,255,.95)' : 'rgba(90,110,180,.6)') : r.n ? 'rgba(255,255,255,.75)' : 'rgba(255,170,0,.8)'; ctx.shadowBlur = 30;
      ctx.lineWidth = r.n ? (kuro ? 12 : 18) : 16; ctx.strokeStyle = r.n ? (kuro ? '#c9c2e0' : '#fff') : FUCHI; ctx.strokeText(r.t, r.x, y);
      ctx.shadowBlur = 0; ctx.fillStyle = g;
      r.nuru = () => { ctx.fillStyle = g; ctx.fillText(r.t, r.x, y); };
      if (k === L.length - 1) L.forEach((q) => q.nuru());   // ふちを全部描いてから、字を塗る（となりの字にふちがかからないように）
    });
    // 帯
    ctx.textAlign = 'center';
    const os = fit(ctx, o.obi, 900, 60, JP, mw - 90), ow = (ctx.font = `900 ${os}px ${JP}`, ctx.measureText(o.obi).width) + 84;
    roundRect(ctx, cx - ow / 2, 443, ow, 92, 46);
    ctx.fillStyle = kuro ? '#d8e4ff' : '#ffd23a'; ctx.fill();
    ctx.fillStyle = kuro ? '#0b1638' : '#4a0010'; ctx.fillText(o.obi, cx, 492);
    // 何回に1回か（白）と、記録した日時（金。オーナー 2027-01-03「各機種、記録した日付と時間入れるのどう？」）
    const gyou = [onceInText(o.p, o.unit), o.sub].filter(Boolean).join('　'), hi = o.hi ? '　' + o.hi : '';
    ctx.font = `bold ${fit(ctx, gyou + hi, 'bold', 32, JP, mw)}px ${JP}`; ctx.textAlign = 'left';
    const gx = cx - ctx.measureText(gyou + hi).width / 2;
    ctx.fillStyle = '#fff'; ctx.fillText(gyou, gx, 566);
    ctx.fillStyle = '#ffe28a'; ctx.fillText(hi, gx + ctx.measureText(gyou).width, 566);
    ctx.restore();
  }

  // ショートの記念カードの真ん中：並びは kinenNaka と同じ。良い出来事＝落ち着いた金、最悪な出来事（kuro）＝灰色（kuro に書いた所だけ、もう少し暗く）
  function shoNaka(ctx, o, W) {
    const cx = W / 2, mw = W - 130, kuro = !!o.kuro, IRO = kuro ? '#b4bbc9' : '#e3c789';
    ctx.save();
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.font = `900 ${fit(ctx, o.ue || ' ', 900, 70, JP, mw)}px ${JP}`; ctx.fillStyle = '#eceaea'; ctx.fillText(o.ue, cx, 214);
    const s = fit(ctx, o.big, 900, 132, NUM, mw - 40), i = kuro ? o.big.indexOf(o.kuro) : -1, j = i + (kuro ? o.kuro.length : 0);
    ctx.font = `900 ${s}px ${NUM}`; ctx.textAlign = 'left';
    let x = cx - ctx.measureText(o.big).width / 2;
    (i < 0 ? [[o.big, IRO]] : [[o.big.slice(0, i), IRO], [o.kuro, '#7e8697'], [o.big.slice(j), IRO]]).forEach(([t, c]) => { ctx.fillStyle = c; ctx.fillText(t, x, 352); x += ctx.measureText(t).width; });
    ctx.textAlign = 'center';
    const os = fit(ctx, o.obi, 900, 52, JP, mw - 90), ow = (ctx.font = `900 ${os}px ${JP}`, ctx.measureText(o.obi).width) + 84;
    roundRect(ctx, cx - ow / 2, 446, ow, 84, 42);
    ctx.fillStyle = kuro ? '#2b313e' : '#46302a'; ctx.fill();
    ctx.fillStyle = kuro ? '#d5dae4' : '#f3e2b8'; ctx.fillText(o.obi, cx, 490);
    const gyou = [onceInText(o.p, o.unit), o.sub, o.hi].filter(Boolean).join('　');
    ctx.font = `bold ${fit(ctx, gyou, 'bold', 32, JP, mw)}px ${JP}`; ctx.fillStyle = '#c9c6c6'; ctx.fillText(gyou, cx, 564);
    ctx.restore();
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
    matsuKinen = ''; machi = ato = null;
    const active = ++version;
    if (typeof Share === 'undefined') return;
    const cfg = Share.config();
    const urlText = cfg.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    const faceImg = o.saikou || o.kinen || segOf(o) ? null : await loadFace(faceFor(o));
    const eImg = o.e ? await Promise.resolve().then(o.e).catch(() => null) : null;   // 記念カードの絵。読めなくても、文字でカードは出す
    const canvas = draw({ ...o, eImg, machine: o.machine || cfg.machine, urlText, faceImg, say: faceImg ? sayFor(o) : '' });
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
    // 記念カードが出る直前は、ほかのカードで上書きしない（「RUSH終了まで」で結果まで進んだ時など）。とっておきの方が、ショートより先
    if (matsuKinen && !o.kinen) { if (matsuKinen === 'sho') { shown.add(key); ato = o; } return; }
    if (matsuKinen === 'naga' && o.sho) return;
    shown.add(key);
    if (pfAuto) window.PFAuto.hold();
    clearTimeout(timer);
    if (o.sho) ato = machi || ato;
    matsuKinen = o.kinen ? (o.sho ? 'sho' : 'naga') : '';
    machi = o.kinen ? null : o;
    timer = setTimeout(function dasu() {
      const deteru = document.getElementById('share-modal');
      if (deteru && o.kinen) { timer = setTimeout(dasu, 500); return; }   // 記念カードは、前の窓が閉じるのを待ってから出す
      if (o.kinen && window.PFAuto && window.PFAuto.isOn()) window.PFAuto.hold();
      const a = o.sho ? ato : null;
      machi = null;
      if (!deteru) { const p = open(o), v = version; if (a) p.then(() => atode(a, v)); }
      else if (pfAuto) window.PFAuto.release();
    }, o.kinen ? 700 : 1200);
  }
  // ショートの記念カードを閉じたら、待っていたカードを出す（その間に、ほかのカードを開いた時・やり直した時は出さない。v＝その時の version）
  function atode(o, v) {
    const t = setInterval(() => {
      if (v === version && document.getElementById('share-modal')) return;
      clearInterval(t);
      if (v === version) open(o).then(() => { if (window.PFAuto && window.PFAuto.isOn()) window.PFAuto.hold(); });   // 絵を作っている間にオートが動き出したら、止め直す
    }, 100);
  }

  function reset() {
    clearTimeout(timer);
    matsuKinen = ''; machi = ato = null;
    version++;
    jobs.clear();
    shown.clear();
  }
  return { button, run, auto, open, draw, reset };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { saikouNext, rankPctText, luckLabel, rankLine, onceInText, nichijiText, CARD_AUTO_LIMIT };
}


// Cards are snapshots. Keep one per category through the current visit, even after the next spin.
const ResultCards = (() => {
  const QUICK_MAX_SPINS = 5;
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
    return { kind, big, sub, p, unit, text, event, challenge: 'パチンコ深堀シミュレーター' };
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

  // ハマりのカード：出現率1%未満だけ。全機種（オーナー 2026-12-30「各機種…1%未満のはまりをした時…カードが出るように」。12-18 からグール系などで止めていた data-drought="off" は、もう見ない）
  function dryCard(n, p, unit, sub) {
    const o = details('bad', fmt(n) + unit + 'ハマり', p, '', sub, 'dry');
    if (unit === '回転') o.hamari = n;   // カードの数字は「スタート」のデータカウンター
    save('dry', o);
    return o;
  }
  function drought(n, rate, unit = '回転', label = '初当たり') {
    if (n < 1 || !(rate > 0 && rate < 1)) return;
    const p = Math.exp(n * Math.log1p(-rate));
    if (rare(p)) dryCard(n, p, unit, label + 'なし');
  }

  function hit(n, rate, unit = '回転', label = '初当たり', quick = true) {
    if (label === '初当たり' && rate > 0 && typeof window !== 'undefined') window.PF_HIT_RATE = rate; // 記念カード（甘デジ判定）用
    if (n < 1 || !(rate > 0 && rate < 1)) return;
    // 第n回転での当選は、直前のn-1回転だけが外れ。
    // ハマりは、当たって回転数が決まった時に1回だけ自動で出す（回数は当たった回転も入れる＝画面の「○回転で当選」と同じ）。当たる前は、下のボタンで出せる
    const dry = Math.exp((n - 1) * Math.log1p(-rate));
    if (rare(dry)) {
      const o = dryCard(n, dry, unit, label + 'まで');
      if (anchor !== 'overlay-box') ShareCard.auto('dry-' + (++epoch), o);
    }
    const p = -Math.expm1(n * Math.log1p(-rate));
    if (quick && n <= QUICK_MAX_SPINS && p <= .10) {
      const o = details('good', fmt(n) + unit + 'で当たり', p, '', label + '・' + fmt(n) + unit + '以内', 'quick');
      if (unit === '回転') o.hamari = n;   // 数字は「スタート」のセグ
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
    if (n >= 2 && rare(p)) {
      const o = details('bad', label + n + unit + '連続', p, '', sub || '連続' + n + unit + 'の発生率', key);
      if (unit === '回') o.renzoku = { n, moji: /.外れ$/.test(label) ? [label.slice(0, -2), '外れ'] : [label] };   // 数字はセグ（連続＝赤）
      save(key, o);
    }
  }
  function single(yes, prob) { streak('single', yes, prob, '単発', '回', '初当たりから連チャンなし'); }
  function flash(miss, rate, label = '先バレ') { streak('flash', miss, rate, label + '外れ'); }
  function history(row, rate) {
    if (!row || row.chain == null || lastSingle === row) return;
    lastSingle = row;
    single(row.chain <= 1, rate);
  }
  const saikouOf = new WeakMap();   // 同じ結果を描き直しても、数えるのは1回（日付をまたいで前の日の出玉が「本日」に入らないように）
  function chain(n, balls, p, source, sub = '') {
    let memo = source && saikouOf.get(source);
    if (!memo || memo.balls !== balls) { memo = { balls, saikou: saikouRecord(balls) }; if (source) saikouOf.set(source, memo); }   // 単発も最高には数える
    if (!Number.isFinite(n) || n < 1) return '';   // 単発でもカードを作れる（オーナー 2026-12-30「基本、今回作った表示のカードにしたい」）
    const o = details('good', n < 2 ? '単発' : fmt(n) + '連チャン', p, '', '獲得出玉 ' + fmt(balls) + '発' + sub, 'chain');
    o.renchan = n; o.saikou = memo.saikou;
    if (source && !seen.has(source)) {
      seen.add(source);
      ShareCard.auto('chain-' + (++epoch), balls >= CARD_BIG_BALLS ? { ...o, force: true } : o);
    }
    return ShareCard.button(o);
  }
  // とっておきの記念カード：めったに起きない事を、機種ごとに1枚（オーナー 2027-01-03「こういうの、各機種に1枚ずつ入れていく」「これはオートの場合でも止めてください」）
  // その事が起きた時に、各機種から1回だけ呼ぶ。オートを止めて、自動で出す。あとから見直せるように、画面の下にボタンも残す
  // big＝大きい字（niji＝その中で虹色にする所。kuro＝最悪な出来事の時に黒くする所で、カード全体も暗い色になる）、ue＝上に出すボーナスの名前（e＝名前の代わりの絵を返す関数）、nan＝「16年」（毎日2,000回転打った時の目安）、p・unit＝何回に1回か、sho＝ショート（約1か月に1回の物。静かな見た目）
  function kinen({ big, niji = '', kuro = '', ue = '', e = null, nan, p, unit = '', sub = '', sho = false }) {
    const obi = `毎日2,000回転打って${nan}に1回`;
    const text = [Share.config().machine + ' シミュレーター', [ue, big].filter(Boolean).join(' '), obi, onceInText(p, unit), '#パチンコシミュレーター'].join('\n');
    const o = { kind: 'good', kinen: true, force: true, big, niji, kuro, ue, e, obi, p, unit, sub, sho, hi: nichijiText(new Date()), text, event: 'kinen', challenge: 'パチンコ深堀シミュレーター' };
    save(sho ? 'kinenSho' : 'kinen', o);   // ショートで、とっておきのボタンを消さない
    ShareCard.auto('kinen-' + (++epoch), o);
  }
  function slot(big, sub) {
    anchor = 'winDisplay';
    save('slot', details('good', big, null, '', sub, 'slot'));
  }
  function mount(id) { anchor = id; }
  return { reset, chain, hit, drought, single, flash, history, streak, kinen, slot, mount, render };
})();

// ---- RUSH結果の画面：主役は上の「結果カード」。画面の写し（元の「結果を共有」）は「詳細結果を出す」にして、下に小さく置く（オーナー 2026-12-30） ----
// 各機種の script.js は Share.button('#main-screen', '{chain}連チャン リザルト') などと書いている。その題名の時だけ見た目を変える（本日の収支・珍しい当たり・グラフの共有は、カードが無いので前のまま）
(function () {
  if (typeof Share === 'undefined' || !Share.button) return;
  const org = Share.button;
  Share.button = function (selector, title, opts = {}) {
    const html = org(selector, title, opts);
    if (opts.label || !/^(\{chain\}|RUSH \d+連)/.test(title)) return html;
    return html.replace('class="share-btn', 'class="share-btn pf-shosai').replace(/>[^<]*<\/button>$/, '>詳細結果を出す</button>');
  };
  const st = document.createElement('style');
  st.textContent = '.share-btn.pf-shosai{display:block;width:fit-content;margin:4px auto 0;padding:9px 14px;border:0;background:none;box-shadow:none;color:inherit;opacity:.75;font-size:12px;font-weight:700;text-decoration:underline;text-underline-offset:3px}';
  document.head.appendChild(st);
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
    const o = { kind: 'good', big, sub, p: null, unit: '', event: 'milestone', tassei: m, challenge: 'パチンコ深堀シミュレーター',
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
