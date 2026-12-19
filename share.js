'use strict';

// ---- 結果共有（全機種共通の予定・2026-12-17 オーナー指示） ----
// 画像の上には大きく「機種名・最高出玉・一言」、その下に「持ち玉・連チャン数」（2026-12-19）。
// 共有ボタンを押すと、今見えている画面（リザルト・大当たり履歴など）をそのまま画像にし、
// 上に機種名と見出し、下に日時・回転数とボーダー・0.1%未満の発生率・シミュレーターのURLを入れた帯を付ける。
// 画像はプレビューを出してから、スマホの共有メニュー（X・LINEなど）で画像＋リンクを送る。
// 共有メニューが使えない環境（パソコンなど）は、画像を保存してXやLINEの投稿画面を開く。
// 画面の撮影は vendor/html2canvas.min.js（MIT）を使う。
//
// 各機種では Share.setup({ machine, url, spinRate: () => 数値, border: 数値, footer: () => 追加の1行 }) を1回呼ぶ。
// ボタンは Share.button('#main-screen', '連チャン結果', { rare: [...], summary: '...' }) でHTMLを作る。
// rare を渡さないときは、写す画面の中から「0.1%未満の確率・発生率」を自動で拾う。
// title に {chain} と書くと、画面の「○連」を入れる。
// setup すると、①大当たり履歴の見出しに共有ボタン、②0.1%未満の表示が出た画面に「この画面を共有」ボタンを自動で付ける。

const RARE_SHARE_LIMIT = 0.001; // これ未満の発生率は「レア」として画像と本文に入れる

const Share = (() => {
  let cfg = { machine: '', url: location.href.split('?')[0], spinRate: () => null, border: null };
  const jobs = new Map();
  let modal = null;

  function setup(opts) {
    cfg = { ...cfg, ...opts };
    // 公開中のページなら、今開いているURLをそのまま共有に使う（ドメインを移しても直さなくて済む）
    if (/^https?:$/.test(location.protocol)) {
      cfg.url = location.origin + location.pathname.replace(/index\.html$/, '');
    }
    injectStyle();
    watch();
    titleButton();
  }

  // ---- 機種名の右の「共有」ボタン（オーナー 2026-12-19 A案）----
  // 今の画面を見出し付きの画像で共有。まだ打っていない時は、紹介画像＋リンク
  function titleButton() {
    const bar = document.getElementById('title-bar');
    if (!bar || document.getElementById('title-share')) return;
    bar.classList.add('has-share');
    const b = document.createElement('button');
    b.id = 'title-share';
    b.type = 'button';
    b.className = 'share-btn small';
    b.textContent = '📤 共有';
    b.addEventListener('click', shareNow);
    bar.appendChild(b);
  }
  function played() {
    const hits = document.getElementById('total-hit-count') || document.getElementById('pf-hits');
    const S = window.PFStats;
    return (hits && numOf(hits.textContent) > 0) || (S && S.best() > 0);
  }
  function shareNow() {
    track('title');
    const start = document.getElementById('pf-start');
    const startShown = start && start.offsetParent !== null;
    if (!startShown && played() && document.getElementById('main-screen')) {
      shoot('#main-screen', 'プレイ中の画面');
      return;
    }
    const c = introImage();
    c.toBlob((blob) => openModal([blob], [
      `【${cfg.machine}】シミュレーター`,
      '無料・登録なしで、確率どおりに打てる。何回に1回の大当たり・一撃を自分で体験',
      '#パチンコシミュレーター',
    ].join('\n')), 'image/png');
  }
  // 打つ前に共有した時の紹介画像（横:縦＝4:5）
  function introImage() {
    const W = 800, H = 1000, s = W / 400;
    const font = "'Hiragino Kaku Gothic ProN','Noto Sans JP',sans-serif";
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#1d1d2e');
    g.addColorStop(1, '#3a1430');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,.7)';
    ctx.font = `bold ${14 * s}px ${font}`;
    ctx.fillText('無料パチンコシミュレーター', W / 2, 120 * s);
    ctx.fillStyle = '#fff';
    let fs = 30;
    ctx.font = `900 ${fs * s}px ${font}`;
    while (fs > 16 && ctx.measureText(cfg.machine).width > W - 40 * s) { fs -= 1; ctx.font = `900 ${fs * s}px ${font}`; }
    ctx.fillText(cfg.machine, W / 2, 175 * s);
    ctx.fillStyle = '#ffd54a';
    ctx.font = `900 ${24 * s}px ${font}`;
    ctx.fillText('確率どおりに打てる', W / 2, 260 * s);
    ctx.fillStyle = '#e8e8f0';
    ctx.font = `bold ${15 * s}px ${font}`;
    ['何回に1回、大当たりする？', '一撃1万発はどれくらいレア？', 'お金もかからず、登録もいらない'].forEach((t, i) => ctx.fillText(t, W / 2, (320 + i * 30) * s));
    ctx.fillStyle = '#d7263d';
    const bw = 220 * s, bh = 44 * s, bx = (W - bw) / 2, by = 420 * s;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 22 * s); else ctx.rect(bx, by, bw, bh);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `900 ${18 * s}px ${font}`;
    ctx.fillText('スマホでそのまま打てる', W / 2, by + bh / 2);
    ctx.fillStyle = '#7cc4ff';
    ctx.font = `bold ${12 * s}px ${font}`;
    ctx.fillText(cfg.url, W / 2, 490 * s, W - 30 * s);
    return c;
  }

  // 画面から0.1%未満の確率・発生率の行を拾う（「○%」と「確率」「発生率」が同じ行にあるもの）
  function scanRare(root) {
    const out = [];
    const seen = new Set();
    root.querySelectorAll('.result-row, .streak-notice, .rare-note, .notice, p, li').forEach((el) => {
      if (el.querySelector('.result-row, .streak-notice, .rare-note, p')) return; // 一番内側の行だけ見る
      const t = el.innerText.replace(/\s+/g, ' ').trim();
      if (!/確率|発生率/.test(t)) return;
      const m = t.match(/([\d.]+)\s*%/);
      if (!m) return;
      const pct = parseFloat(m[1]);
      if (!(pct > 0) || pct >= RARE_SHARE_LIMIT * 100) return;
      const line = t.length > 70 ? t.slice(0, 70) + '…' : t;
      if (!seen.has(line)) { seen.add(line); out.push(line); }
    });
    return out;
  }

  function chainIn(root) {
    const m = root.innerText.match(/(\d+)\s*連/);
    return m ? m[1] : '';
  }

  // 大当たり履歴の共有ボタンと、レア表示の共有ボタンを自動で付ける
  function watch() {
    const main = document.getElementById('main-screen');
    if (main && !main._shareWatch) {
      main._shareWatch = true;
      const check = () => {
        if (main.querySelector('.share-btn')) return;
        if (!scanRare(main).length) return;
        const scr = main.querySelector('.screen') || main;
        scr.insertAdjacentHTML('beforeend', button('#main-screen', '激レア発生！', { label: 'この画面を共有' }));
      };
      new MutationObserver(check).observe(main, { childList: true });
      check();
    }
    const area = document.getElementById('hist-area');
    const title = area && area.querySelector('.hist-title');
    if (title && !document.getElementById('hist-share')) {
      const span = document.createElement('span');
      span.id = 'hist-share';
      title.insertBefore(span, title.lastElementChild);
    }
    // 差玉推移グラフの見出しにも共有ボタン
    const slumpTitle = document.querySelector('#slump-area .hist-title, #slump-area .slump-title');
    if (slumpTitle && !document.getElementById('slump-share')) {
      const span = document.createElement('span');
      span.id = 'slump-share';
      span.innerHTML = button('#slump-area', '差玉推移グラフ', { small: true, label: '共有' });
      const now = document.getElementById('slump-now');
      slumpTitle.insertBefore(span, now && now.parentNode === slumpTitle ? now : null);
    }
    const cols = document.getElementById('hist-cols');
    const sh = document.getElementById('hist-share');
    if (cols && sh && !cols._shareWatch) {
      cols._shareWatch = true;
      const fill = () => {
        const has = !!cols.querySelector('.hist-col:not(.now)');
        if (has && !sh.querySelector('.share-btn')) {
          sh.innerHTML = button('#hist-area', '直近10回の初当たり履歴', { small: true, label: '共有', onclone: trimHist });
        } else if (!has) sh.innerHTML = '';
      };
      new MutationObserver(fill).observe(cols, { childList: true });
      fill();
    }
  }

  // 共有画像では「現在」＋直近10回だけを写す
  function trimHist(doc) {
    doc.querySelectorAll('#hist-cols > *').forEach((c, i) => { if (i > 10) c.remove(); });
    const sc = doc.querySelector('#hist-area .hist-scroll');
    if (sc) { sc.style.overflow = 'hidden'; sc.scrollLeft = 0; }
    const cols = doc.querySelector('#hist-cols');
    if (cols) cols.style.gap = '2px';
    doc.querySelectorAll('#hist-cols .hist-col').forEach((c) => { c.style.width = '30px'; });
  }

  function pctText(prob) {
    const pct = prob * 100;
    return pct >= 1 ? pct.toFixed(1) : pct >= 0.01 ? pct.toFixed(2) : pct.toPrecision(2);
  }

  // 0.1%未満の発生率を1行の文字にする（0.1%以上なら null）
  function rareLine(label, prob) {
    if (!(prob > 0) || prob >= RARE_SHARE_LIMIT) return null;
    return `${label} ${pctText(prob)}%（約${Math.round(1 / prob).toLocaleString()}回に1回）`;
  }

  // 共有ボタンのHTML。押されたときの内容は番号で預かる（onclick に長い文字を書かないため）
  let seq = 0;
  function button(selector, title, opts = {}) {
    const id = ++seq;
    jobs.set(id, { selector, title, opts });
    if (jobs.size > 50) jobs.delete(jobs.keys().next().value);
    return `<button class="share-btn${opts.small ? ' small' : ''}" type="button" onclick="Share.run(${id})">📷 ${opts.label || '結果を共有'}</button>`;
  }

  function run(id) {
    const job = jobs.get(id);
    if (job) shoot(job.selector, job.title, job.opts);
  }

  function injectStyle() {
    if (document.getElementById('share-style')) return;
    const st = document.createElement('style');
    st.id = 'share-style';
    st.textContent = `
.share-btn{display:inline-flex;align-items:center;gap:6px;margin:10px auto 0;padding:9px 18px;border-radius:999px;
  border:1px solid rgba(255,255,255,.55);background:linear-gradient(135deg,#1d9bf0,#06c755);color:#fff;
  font-size:14px;font-weight:900;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.35);}
.share-btn.small{margin:0;padding:3px 10px;font-size:11px;white-space:nowrap;flex:none;}
#hist-share,#slump-share{flex:none;align-self:center;margin:0 4px;}
.share-btn:disabled{opacity:.6;}
.share-btn.card-btn{background:linear-gradient(135deg,#ffd23a,#ff7a00);color:#3a0008;border-color:#fff3c4;font-size:16px;padding:11px 22px;}
#share-modal{position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.82);display:flex;flex-direction:column;
  align-items:center;justify-content:center;gap:12px;padding:16px;}
#share-modal img{max-width:min(92vw,420px);max-height:62vh;border-radius:8px;box-shadow:0 4px 20px rgba(0,0,0,.6);}
#share-modal .sh-imgs.many{display:flex;gap:8px;overflow-x:auto;max-width:94vw;padding-bottom:4px;}
#share-modal .sh-imgs.many img{max-width:none;height:52vh;width:auto;flex:0 0 auto;}
#share-modal .sh-row{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:420px;}
#share-modal button,#share-modal a{border:none;border-radius:999px;padding:10px 16px;font-size:14px;font-weight:900;
  color:#fff;cursor:pointer;text-decoration:none;}
#share-modal .sh-main{background:linear-gradient(135deg,#1d9bf0,#06c755);font-size:16px;padding:12px 26px;}
#share-modal .sh-x{background:#000;border:1px solid #666;}
#share-modal .sh-line{background:#06c755;}
#share-modal .sh-save{background:#444;}
#share-modal .sh-close{background:transparent;border:1px solid #888;color:#ccc;}
html.share-capturing .gacha-title .gt-name::after,html.share-capturing .gacha-title .gt-rays{display:none!important;}
html.share-capturing .result-card::before,html.share-capturing .payout-row::before,html.share-capturing .payout-row::after{display:none!important;}
#title-bar.has-share{position:relative;padding-right:84px;}
#title-share{position:absolute;right:8px;top:50%;transform:translateY(-50%);margin:0;padding:5px 12px;font-size:12px;}
#share-modal .sh-note{color:#bbb;font-size:12px;text-align:center;max-width:380px;line-height:1.5;}
`;
    document.head.appendChild(st);
  }

  function nowText() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function spinText() {
    const rate = cfg.spinRate ? cfg.spinRate() : null;
    if (rate == null) return '';
    return `回転数 ${rate}回/千円${cfg.border ? `（ボーダー 約${Number(cfg.border).toFixed(1)}回）` : ''}`;
  }

  // 文字を幅に収まるように折り返す
  function wrap(ctx, text, maxW) {
    const lines = [];
    let line = '';
    for (const ch of text) {
      if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; } else line += ch;
    }
    if (line) lines.push(line);
    return lines;
  }

  // ---- 見出しの数字（オーナー 2026-12-19）：パッと見で分かるように、上に大きく ----
  // 機種名・最高出玉・一言、その下に持ち玉と連チャン数
  const numOf = (t) => { const m = String(t || '').replace(/,/g, '').match(/\d+/); return m ? +m[0] : 0; };
  function stats(el) {
    const S = window.PFStats || {};
    const txt = (el && el.innerText) || '';
    // 写す画面にある出玉（TOTAL・獲得など）と最高出玉の大きい方
    let screenBalls = 0;
    (txt.match(/(?:TOTAL|累計|総獲得|獲得出玉|獲得)\s*[:：]?\s*([\d,]+)\s*(?:個|発|球)/g) || [])
      .forEach((m) => { screenBalls = Math.max(screenBalls, numOf(m)); });
    const bestEl = document.getElementById('pf-best');
    const best = Math.max(S.best ? S.best() : 0, bestEl ? numOf(bestEl.textContent) : 0, screenBalls);
    const mochiEl = document.getElementById('mochi-dama') || document.getElementById('pf-mochi');
    const mochi = mochiEl ? numOf(mochiEl.textContent) : null;
    const chainM = txt.match(/(\d+)\s*連/);
    const chain = chainM ? +chainM[1] : (S.chain ? S.chain() : 0);
    // 画面にある一番珍しい％（発生率・確率・上位）
    let pMin = null;
    (txt.match(/(?:発生率|確率|上位)[^\d%\n]{0,12}([\d.]+)\s*%|([\d.]+)\s*%\s*(?:の|で|に)?\s*(?:確率|発生率)/g) || []).forEach((m) => {
      const v = parseFloat((m.match(/([\d.]+)\s*%/) || [])[1]);
      if (v > 0 && (pMin === null || v < pMin)) pMin = v;
    });
    // 一言は「この画面の結果」で決める（画面に出玉が無い時は最高出玉で）
    const ongoing = /連チャン中|連目/.test(txt); // RUSH中（まだ終わっていない）なら「単発…」にしない
    return { best, mochi, chain, pMin, ongoing, phrase: phraseOf(screenBalls || best, chain, pMin, ongoing) };
  }
  function pctShort(v) { return v >= 1 ? String(Math.round(v * 10) / 10) : v >= 0.1 ? v.toFixed(1) : v.toPrecision(1); }
  function phraseOf(best, chain, pMin, ongoing) {
    if (pMin !== null && pMin <= 1) return `${pctShort(pMin)}%の異次元`;
    if (best >= 10000) return `${Math.floor(best / 10000)}万発超え！`;
    if (pMin !== null && pMin <= 5) return `${pctShort(pMin)}%の選ばれし者`;
    if (ongoing) return chain > 0 ? `${chain}連チャン中！` : 'RUSH中！';
    if (chain === 1) return '単発…';
    if (chain >= 2) return `${chain}連チャン！`;
    return '';
  }

  // 撮った画面に、上（機種名・最高出玉・一言／持ち玉・連チャン）と下（日時・回転数・レア・URL）の帯を付ける。
  // Xのタイムラインで切れないよう、全体は横:縦＝4:5までに収める（画面が長い時は縮めて入れる）
  function compose(shot, title, rare, info) {
    const W = Math.max(800, shot.width);
    const s = W / 400; // 画面幅400pxを基準に文字の大きさを合わせる
    const pad = 14 * s;
    const font = "'Hiragino Kaku Gothic ProN','Noto Sans JP',sans-serif";
    const tmp = document.createElement('canvas').getContext('2d');
    const footer = [];
    tmp.font = `bold ${12 * s}px ${font}`;
    footer.push({ text: `${nowText()}　${title}`, color: '#ddd', size: 12 });
    const sp = spinText();
    if (sp) footer.push({ text: sp, color: '#fff', size: 12 });
    const extra = cfg.footer ? cfg.footer() : '';
    if (extra) footer.push({ text: extra, color: '#fff', size: 12 });
    rare.forEach((r) => wrap(tmp, `★ ${r}`, W - pad * 2).forEach((t) => footer.push({ text: t, color: '#ffd54a', size: 12 })));
    footer.push({ text: cfg.url, color: '#7cc4ff', size: 12 });
    const headH = 150 * s;
    const lineH = 18 * s;
    const footH = pad * 1.2 + footer.length * lineH;
    // 画面の写し：横幅いっぱい。全体が4:5を超えるなら縮める（横幅の70%まで）、それでも長ければ上の部分だけ写す
    const maxShotH = Math.max(W * 1.25 - headH - footH, W * 0.55);
    let sw = W, sh = shot.height * (W / shot.width), cut = false;
    if (sh > maxShotH) {
      sw = Math.max(W * 0.7, W * (maxShotH / sh));
      sh = shot.height * (sw / shot.width);
      if (sh > maxShotH) { sh = maxShotH; cut = true; }
    }
    const c = document.createElement('canvas');
    c.width = W;
    c.height = Math.round(headH + sh + footH);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0b0b10';
    ctx.fillRect(0, 0, W, c.height);
    // 上の帯（見出し）
    const g = ctx.createLinearGradient(0, 0, W, headH);
    g.addColorStop(0, '#1d1d2e');
    g.addColorStop(1, '#3a1430');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, headH);
    ctx.textBaseline = 'middle';
    // 機種名
    ctx.fillStyle = '#fff';
    ctx.font = `900 ${18 * s}px ${font}`;
    const name = wrap(ctx, cfg.machine, W - pad * 2)[0] || '';
    ctx.fillText(name, pad, 22 * s);
    // 最高出玉（特大）
    const best = info.best > 0 ? info.best.toLocaleString() : '―';
    ctx.font = `bold ${13 * s}px ${font}`;
    ctx.fillStyle = '#ffd54a';
    ctx.fillText('最高出玉', pad, 50 * s);
    ctx.font = `900 ${40 * s}px ${font}`;
    ctx.lineWidth = 4 * s;
    ctx.strokeStyle = '#5e3d00';
    const bx = pad + 64 * s;
    ctx.strokeText(best, bx, 66 * s);
    ctx.fillText(best, bx, 66 * s);
    const bw = ctx.measureText(best).width;
    ctx.font = `900 ${18 * s}px ${font}`;
    ctx.fillText('発', bx + bw + 4 * s, 74 * s);
    // 一言（赤い帯）
    if (info.phrase) {
      // 最高出玉の右に収まる大きさで（入りきらない時は文字を小さく）
      const room = W - pad - (bx + bw + 30 * s) - 22 * s;
      let fs = 20;
      ctx.font = `900 ${fs * s}px ${font}`;
      while (fs > 11 && ctx.measureText(info.phrase).width > room) { fs -= 1; ctx.font = `900 ${fs * s}px ${font}`; }
      const pw = ctx.measureText(info.phrase).width + 22 * s;
      const ph = (fs + 10) * s;
      const px = W - pad - pw, py = 66 * s - ph / 2;
      ctx.fillStyle = '#d7263d';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, 8 * s); else ctx.rect(px, py, pw, ph);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(info.phrase, px + 11 * s, py + ph / 2 + 1 * s);
    }
    // 持ち玉・連チャン数
    ctx.fillStyle = '#e8e8f0';
    ctx.font = `bold ${16 * s}px ${font}`;
    const parts = [];
    if (info.mochi !== null) parts.push(`持ち玉 ${info.mochi.toLocaleString()}玉`);
    if (info.chain > 0) parts.push(`${info.chain}連チャン${info.ongoing ? '中' : ''}`);
    ctx.fillText(parts.join('　｜　'), pad, 107 * s);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.font = `bold ${11 * s}px ${font}`;
    ctx.fillText('無料パチンコシミュレーター｜パチンコ深堀', pad, 136 * s);
    // 画面の写し
    const srcH = Math.min(shot.height, sh * (shot.width / sw));
    ctx.drawImage(shot, 0, 0, shot.width, srcH, (W - sw) / 2, headH, sw, sh);
    if (cut) {
      const fade = ctx.createLinearGradient(0, headH + sh - 40 * s, 0, headH + sh);
      fade.addColorStop(0, 'rgba(11,11,16,0)');
      fade.addColorStop(1, 'rgba(11,11,16,1)');
      ctx.fillStyle = fade;
      ctx.fillRect(0, headH + sh - 40 * s, W, 40 * s);
    }
    // 下の帯
    let y = headH + sh + pad * 0.6 + lineH / 2;
    footer.forEach((f) => {
      ctx.fillStyle = f.color;
      ctx.font = `bold ${f.size * s}px ${font}`;
      ctx.fillText(f.text, pad, y);
      y += lineH;
    });
    return c;
  }

  // 豪華な数字（流れる虹・金のつや・白黒キラキラ・金銀銅）は、画像にすると透明な文字や四角になってしまうので、
  // 写す直前に「その瞬間の色」をベタ塗りの色＋影の立体文字に置き換える（動きは止まるが雰囲気は残す）
  const EXTRUDE_GOLD = '1px 1px 0 #b07800, 2px 2px 0 #875a00, 3px 3px 0 #5e3d00';
  function paint(n, color, shadow) {
    n.style.background = 'none';
    n.style.webkitBackgroundClip = 'border-box';
    n.style.backgroundClip = 'border-box';
    n.style.webkitTextFillColor = color;
    n.style.color = color;
    n.style.webkitTextStroke = '0';
    n.style.filter = 'none';
    n.style.animation = 'none';
    n.style.textShadow = shadow;
  }
  function tierOf(el) {
    const row = el.closest('.payout-row');
    const own = ['tier5', 'tier3', 'tier2', 'tier1'].find((t) => el.classList.contains(t));
    if (own) return own;
    return row ? ['tier5', 'tier3', 'tier2', 'tier1'].find((t) => row.classList.contains(t)) || '' : '';
  }
  function fancyColor(tier, i, fallback) {
    if (tier === 'tier5') return { color: '#ffffff', shadow: '1px 0 0 #000, -1px 0 0 #000, 0 1px 0 #000, 0 -1px 0 #000, 2px 2px 0 #000, 3px 3px 0 #333, 0 0 8px rgba(255,200,40,.9)' };
    // 3万〜：文字は明るい白金にして、まわりに虹色の光をまとわせる（1文字ずつの色分けはしない）
    if (tier === 'tier3') return { color: '#fff3c4', shadow: `${EXTRUDE_GOLD}, 0 0 3px #fff, -3px 0 9px #ff3b3b, 3px 0 9px #3bbfff, 0 -3px 9px #ffd83b, 0 3px 9px #6a5bff, 0 0 16px #e23bcf` };
    if (tier === 'tier2') return { color: '#ffc928', shadow: `${EXTRUDE_GOLD}, 0 0 8px #d33bff, 0 0 14px #3bbfff` };
    if (tier === 'tier1') return { color: '#ffc928', shadow: `${EXTRUDE_GOLD}, 0 0 8px rgba(255,200,60,.9)` };
    return { color: fallback, shadow: '1px 1px 0 #a87a1a, 2px 2px 0 #6e4b08' };
  }
  function flattenFancy(doc, selector) {
    const win = doc.defaultView;
    const root = doc.querySelector(selector);
    if (!root) return;
    // 出玉・連チャン数の数字（1文字ずつ）
    root.querySelectorAll('.payout').forEach((p) => {
      const tier = tierOf(p);
      const base = win.getComputedStyle(p).color;
      const fallback = base && base !== 'rgba(0, 0, 0, 0)' ? base : '#1e4a9a';
      paint(p, fallback, 'none');
      let i = 0;
      p.querySelectorAll('.pd').forEach((d) => {
        const c = fancyColor(tier, d.classList.contains('unit') ? i : i++, fallback);
        paint(d, c.color, c.shadow);
      });
    });
    // ランキングの順位（金・銀・銅）と連チャン数
    const medal = { 'rank-1': ['#ffc928', '1px 1px 0 #b07800, 2px 2px 0 #5e3d00, 0 0 6px rgba(255,200,60,.8)'],
      'rank-2': ['#b9c2cf', '1px 1px 0 #6b7380, 2px 2px 0 #3d434c'],
      'rank-3': ['#d08a4e', '1px 1px 0 #7a3c12, 2px 2px 0 #4a2208'] };
    root.querySelectorAll('.rank-pos').forEach((n) => {
      const k = Object.keys(medal).find((c) => n.classList.contains(c));
      if (k) paint(n, medal[k][0], medal[k][1]);
    });
    root.querySelectorAll('.rank-chain').forEach((n) => {
      const tier = tierOf(n);
      const c = tier ? fancyColor(tier, 2, '#2f6fdc') : { color: '#2f6fdc', shadow: '1px 1px 0 #0d2756' };
      paint(n, c.color, c.shadow);
    });
    // 退店画面のお金の数字（金・赤銅・紺）
    const MONEY = { 'm-gold': ['#f2b818', '#8a5a00', '#5e3d00'], 'm-red': ['#d0412f', '#6e1a10', '#3e0b06'], 'm-navy': ['#3d6cc0', '#1a326a', '#0b1a3a'] };
    root.querySelectorAll('.money').forEach((m) => {
      const k = Object.keys(MONEY).find((c) => m.classList.contains(c));
      if (!k) return;
      const [c, d1, d2] = MONEY[k];
      paint(m, c, 'none');
      m.querySelectorAll('.m-num, .m-unit').forEach((n) => paint(n, c, `1px 1px 0 ${d1}, 2px 2px 0 ${d2}${k === 'm-gold' ? ', 0 0 6px rgba(255,200,60,.7)' : ''}`));
    });
    // リザルトのタイトル（RUSH名）：機種の色のベタ塗り＋濃い縁＋光彩
    root.querySelectorAll('.gacha-title .gt-name').forEach((n) => {
      const cs = win.getComputedStyle(n.closest('.gacha-title'));
      const c2 = cs.getPropertyValue('--gt-c2').trim() || '#ffd54a';
      const edge = cs.getPropertyValue('--gt-edge').trim() || '#000';
      const glow = cs.getPropertyValue('--gt-glow').trim() || c2;
      paint(n, c2, `0 0 0 #fff, 1px 1px 0 #fff, -1px -1px 0 #fff, 2px 0 0 ${edge}, -2px 0 0 ${edge}, 0 2px 0 ${edge}, 0 -2px 0 ${edge}, 0 4px 0 ${edge}, 0 0 12px ${glow}`);
    });
    // それ以外のグラデーション文字は金色の文字にする
    root.querySelectorAll('*').forEach((n) => {
      const cs = win.getComputedStyle(n);
      const clip = cs.backgroundClip === 'text' || cs.webkitBackgroundClip === 'text';
      const clear = cs.webkitTextFillColor === 'rgba(0, 0, 0, 0)' || cs.color === 'rgba(0, 0, 0, 0)';
      if (clip || clear) paint(n, '#ffd54a', '0 0 6px rgba(255,180,0,.6)');
    });
  }

  // 1つの画面を写して、帯付きの画像（canvas）にする
  async function capture(selector, title, opts, rare) {
    const el = document.querySelector(selector);
    if (!el) return null;
    const bg = getComputedStyle(document.body).backgroundColor;
    // 疑似要素の飾り（四隅の粒・キラキラ）は複製の前に消しておく（画像化で崩れるため）
    document.documentElement.classList.add('share-capturing');
    const shot = await html2canvas(el, {
      backgroundColor: bg && bg !== 'rgba(0, 0, 0, 0)' ? bg : '#111',
      scale: Math.min(2, window.devicePixelRatio || 1) * (400 / Math.max(el.offsetWidth, 1)),
      useCORS: true,
      imageTimeout: 4000,
      logging: false,
      onclone: (doc) => {
        // 画像にはボタンを写さない。フェードインなどの動きも止めて、表示しきった状態で写す
        doc.querySelectorAll(`${selector} button`).forEach((b) => b.remove());
        const st = doc.createElement('style');
        st.textContent = '*,*::before,*::after{animation:none!important;transition:none!important;}'
          // 画像化で崩れやすい飾り（内側の影・四隅の粒・キラキラ）は写さない
          + '.result-card,.rank-card{box-shadow:none!important;}'
          + '.rank-row.rank-new{box-shadow:none!important;outline:1.5px solid rgba(28,75,156,.35);outline-offset:-1.5px;}';
        doc.head.appendChild(st);
        flattenFancy(doc, selector);
        if (opts.onclone) opts.onclone(doc);
      },
    });
    document.documentElement.classList.remove('share-capturing');
    const canvas = compose(shot, title, rare, opts.info || stats(el));
    return new Promise((res) => canvas.toBlob(res, 'image/png'));
  }

  // 退店（収支）の共有は、収支の画面に加えて「大当たり履歴」と「差玉推移グラフ」も一緒に画像にする
  function extraShots(title, opts) {
    if (opts.also) return opts.also;
    if (!title.includes('収支')) return [];
    return [
      { selector: '#hist-area', title: '大当たり履歴（直近10回）', onclone: trimHist },
      { selector: '#slump-area', title: '差玉推移グラフ' },
    ].filter((x) => document.querySelector(x.selector));
  }

  async function shoot(selector, title, opts = {}) {
    injectStyle();
    const el = document.querySelector(selector);
    if (!el || typeof html2canvas !== 'function') {
      alert('画像を作れませんでした。');
      return;
    }
    const btns = document.querySelectorAll('.share-btn');
    btns.forEach((b) => { b.disabled = true; });
    try {
      const rare = (opts.rare ? opts.rare : scanRare(el)).filter(Boolean);
      if (title.includes('{chain}')) title = title.replace('{chain}', chainIn(el));
      const info = stats(el);
      const blobs = [await capture(selector, title, { ...opts, info }, rare)];
      for (const x of extraShots(title, opts)) {
        const b = await capture(x.selector, x.title, { onclone: x.onclone, info }, []);
        if (b) blobs.push(b);
      }
      // 本文の1行目も見出しと同じ中身（最高出玉・一言／持ち玉・連チャン）
      const head = [`【${cfg.machine}】`, info.best > 0 ? `最高${info.best.toLocaleString()}発` : '', info.phrase].filter(Boolean).join(' ');
      const sub = [info.mochi !== null ? `持ち玉${info.mochi.toLocaleString()}玉` : '', info.chain > 0 ? `${info.chain}連チャン${info.ongoing ? '中' : ''}` : ''].filter(Boolean).join('／');
      const text = [
        head,
        sub,
        title,
        opts.summary || '',
        ...rare.map((r) => `★${r}`),
        '#パチンコシミュレーター',
      ].filter(Boolean).join('\n');
      openModal(blobs.filter(Boolean), text);
    } catch (e) {
      console.error(e);
      alert('画像を作れませんでした。');
    } finally {
      btns.forEach((b) => { b.disabled = false; });
    }
  }

  function track(method) {
    try { if (window.SiteAnalytics) window.SiteAnalytics.event('share', method); } catch (e) { /* 計測の失敗は無視 */ }
  }

  function closeModal() {
    if (modal) {
      modal.querySelectorAll('img').forEach((img) => URL.revokeObjectURL(img.src));
      modal.remove();
    }
    modal = null;
  }

  // 画像（1枚〜複数枚）のプレビューと共有ボタン
  function openModal(blobs, text) {
    closeModal();
    // 冒頭に空行2つ：投稿する人が自分のコメントを書き足せるように（オーナー 12/19）
    text = `

${text}`;
    const stamp = Date.now();
    const files = blobs.map((b, i) => new File([b], `simulator-${stamp}${blobs.length > 1 ? `-${i + 1}` : ''}.png`, { type: 'image/png' }));
    const urls = blobs.map((b) => URL.createObjectURL(b));
    const canShareFile = !!(navigator.canShare && navigator.canShare({ files }));
    const shareText = `${text}\n${cfg.url}`;
    const many = files.length > 1;
    modal = document.createElement('div');
    modal.id = 'share-modal';
    modal.innerHTML = `
      <div class="sh-imgs${many ? ' many' : ''}">${urls.map((u, i) => `<img alt="共有する画像${i + 1}" src="${u}">`).join('')}</div>
      ${canShareFile ? `<button class="sh-main" type="button">📤 画像${many ? `${files.length}枚` : ''}とリンクを共有</button>` : ''}
      <div class="sh-row">
        ${urls.map((u, i) => `<a class="sh-save" href="${u}" download="${files[i].name}">画像${many ? i + 1 : ''}を保存</a>`).join('')}
        <a class="sh-x" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(cfg.url)}">Xに投稿</a>
        <a class="sh-line" target="_blank" rel="noopener" href="https://line.me/R/share?text=${encodeURIComponent(shareText)}">LINEで送る</a>
      </div>
      <p class="sh-note">${canShareFile
        ? `「画像${many ? `${files.length}枚` : ''}とリンクを共有」からX・LINEを選ぶと、画像付きで送れます。`
        : 'XやLINEで画像を付けるときは、先に「画像を保存」してから投稿画面で添付してください。'}</p>
      <button class="sh-close" type="button">閉じる</button>`;
    modal.querySelector('.sh-close').addEventListener('click', closeModal);
    // 共有の回数を数える（アクセス解析。計測タグが無いページでは何もしない）
    modal.querySelector('.sh-x').addEventListener('click', () => track('x'));
    // 「Xに投稿」でも画像が付くように（オーナー12/19 A＋B）
    //  スマホ：画像付きの共有メニューを開く（アプリ一覧からX）
    //  パソコン：画像をコピーしてからXの投稿画面を開く（Ctrl+Vで画像が付く）
    modal.querySelector('.sh-x').addEventListener('click', async (e) => {
      const href = e.currentTarget.href;
      const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      if (touch && canShareFile) {
        e.preventDefault();
        try { await navigator.share({ files, text: shareText }); } catch (err) { /* キャンセルは何もしない */ }
        return;
      }
      if (navigator.clipboard && window.ClipboardItem) {
        e.preventDefault();
        let copied = false;
        try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobs[0] })]); copied = true; } catch (err) { /* コピーできない環境はそのまま開く */ }
        const note = modal && modal.querySelector('.sh-note');
        if (note) note.textContent = copied ? '画像をコピーしました。Xの投稿画面で Ctrl+V（貼り付け）すると画像が付きます。' : 'XやLINEで画像を付けるときは、先に「画像を保存」してから投稿画面で添付してください。';
        window.open(href, '_blank', 'noopener');
      }
    });
    modal.querySelector('.sh-line').addEventListener('click', () => track('line'));
    modal.querySelectorAll('.sh-save').forEach((a) => a.addEventListener('click', () => track('save')));
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    const main = modal.querySelector('.sh-main');
    if (main) {
      main.addEventListener('click', async () => {
        try {
          await navigator.share({ files, text: shareText });
          track('menu');
        } catch (e) { /* キャンセルは何もしない */ }
      });
    }
    document.body.appendChild(modal);
  }

  return { setup, button, run, shoot, rareLine, pctText, config: () => cfg, openImages: (blobs, text) => openModal(blobs, text) };
})();
