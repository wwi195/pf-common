/* pf-ooatari.js — 大当たり回数・連チャン数を、データカウンター風の数字にする（オーナー 2026-12-30）。グールで試し、同じ日に「他の機種にも広げて」で全機種へ（トナラーは除く）。pf-key.js が、pf-kaiten.js の後に読みこむ
   ランプは「最高・大当・継続」。合算・BB はスロットの物なので出さない。
   ・上の欄の「大当たり」… 大当（まだ1回も回していない間は、最高＝これまでの一番）
   ・RUSH中の待ち画面の「○連チャン中」… 継続
   ・当たりの画面は「スタート」のカウンター、RUSH結果は金色のTOTALが主役なので、連チャンは文字のまま。ランキング・表・くわしいデータも文字のまま
   ・最高は、その機種で「1日＝2,000回転まで」に一番多く当てた回数（オーナー 2026-12-30「居座り続けた場合の数字も反映されるので…あくまで1日の回転数2000回転」）。2,000回転までに引いた当たりは、RUSHが終わるまで数える（RUSH中は総回転数が増えない）。端末の中だけに覚える */
(function () {
  const css = `.pf-hits,.hs-hits{position:relative}
.pfo-box{position:absolute;inset:0;border-radius:inherit;overflow:hidden;background:#050608;display:flex;align-items:center;justify-content:center}
.pfo-box svg{height:100%;width:100%;display:block}
.pfo{display:inline-block;line-height:0;vertical-align:middle}.pfo{margin:-3px 0}.pfo svg{height:44px;width:auto;display:block}
.pfo-niji{animation:pfo-niji 6s linear infinite}
@keyframes pfo-niji{to{transform:translateX(var(--pfo-w))}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const SEG = { a: '8,0 92,0 70,24 30,24', b: '100,6 76,30 76,74 90,87 100,80', c: '100,174 76,150 76,106 90,93 100,100', d: '30,156 70,156 92,180 8,180', e: '0,174 24,150 24,106 10,93 0,100', f: '0,6 24,30 24,74 10,87 0,80', g: '28,78 72,78 84,90 72,102 28,102 16,90' };
  const ON = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
  // レインボー：牙狼13の「6000ボーナス」の数字と同じ色・同じ速さで流れる（オーナー 2026-12-30）。つなぎ目で色が飛ばないよう、1周ぶん流す
  const NIJI = ['#ff3b3b', '#ff9d3b', '#ffe93b', '#3bff6a', '#3bcfff', '#6a3bff', '#ff3bcf', '#ff3b3b'];
  let id = 0;
  // 回数で色が変わる（オーナー 2026-12-30）：0〜9＝白、10〜19＝黄、20〜29＝緑（スタートのセグと同じ緑）、30〜39＝赤、40〜＝流れるレインボー（12-30 夜に5段階を決め直し）。「継続」だけは、何連チャンでも赤（12-30）
  const iro = (n) => (n >= 40 ? '' : n >= 30 ? '#f0484c' : n >= 20 ? '#7ddc83' : n >= 10 ? '#ffe14d' : '#f4f7fa');
  const LAMP = ['最高', '大当', '継続'];
  function board(num, lamp) {
    const d = String(num).padStart(3, ' ').slice(-4), n = d.length, W = 24 + n * 130 + 6;
    const lw = 112, gap = (W - 24 - lw * 3) / 2;
    const one = lamp === '継続' ? '#f0484c' : iro(+num), at = d.search(/\d/);   // at＝光っている一番左のけた
    const lamps = LAMP.map((t, i) => { const x = 12 + i * (lw + gap), on = t === lamp; return `<rect x="${x}" y="10" width="${lw}" height="46" rx="5" fill="${on ? '#f0484c' : '#1b2228'}"/><text x="${x + lw / 2}" y="47" text-anchor="middle" font-size="40" font-weight="900" fill="${on ? '#160506' : '#343e47'}" font-family="sans-serif">${t}</text>`; }).join('');
    const seg = (c, i, on) => Object.keys(SEG).filter((k) => (c !== ' ' && ON[c].includes(k)) === on).map((k) => `<polygon points="${SEG[k]}" transform="translate(${26 + i * 130} 70) skewX(-5)"/>`).join('');
    const all = (on) => [...d].map((c, i) => seg(c, i, on)).join('');
    let lit = `<g fill="${one}">${all(true)}</g>`;
    if (!one) {
      const x = 10 + at * 130, w = W - 6 - x, n0 = 'pfo' + (++id);   // w＝光っている数字の幅。虹の1周はその2倍（6000の文字と同じ）
      lit = `<defs><linearGradient id="${n0}g" gradientUnits="userSpaceOnUse" x1="${x}" x2="${x + w * 2}" y1="0" y2="0" spreadMethod="repeat">${NIJI.map((h, i) => `<stop offset="${i / 7}" stop-color="${h}"/>`).join('')}</linearGradient><clipPath id="${n0}c">${all(true)}</clipPath></defs>`
        + `<g clip-path="url(#${n0}c)"><rect class="pfo-niji" x="${x}" y="60" width="${w * 3 + 10}" height="200" fill="url(#${n0}g)" style="--pfo-w:${-w * 2}px;animation-delay:-${Math.round(performance.now() % 6000)}ms"/></g>`;
    }
    return `<svg viewBox="0 0 ${W} 262" role="img" aria-label="${lamp} ${num}"><rect width="${W}" height="262" rx="14" fill="#050608"/>${lamps}<g fill="#232c32">${all(false)}</g>${lit}</svg>`;
  }
  window.pfOoatariBoard = board;
  const num = (t) => +(String(t).replace(/,/g, '').match(/\d+/) || [0])[0];
  const KEY = 'pf-ooatari-best2000b:' + location.pathname.replace(/index\.html$/, '');
  const ICHINICHI = 2000;   // 1日の回転数。これを過ぎてからの回数は「最高」に入れない
  function head() {
    const v = document.querySelector('#pf-hits') || document.querySelector('.hs-hits #total-hit-count'); if (!v) return;
    const box = v.closest('.pf-hits,.hs-hits'), s = document.getElementById('pf-start');
    const n = num(v.textContent), G = typeof game !== 'undefined' ? game : {};
    // 打つ前（空き台）＝最初の2択の画面か、まだ1回も回していない間
    const erabi = !!s && s.getClientRects().length > 0;
    const mae = erabi || G.state === 'welcome' || (G.state === 'normal_idle' && G.totalSpins === 0 && !n); let best = 0;
    // 最初の画面に戻る時、回転数が先に0になり、前の遊技の合計が「最高」に入ることがあった。打つ前の画面では覚えない（2026-12-31）
    const oboeru = !erabi && !(G.totalSpins > ICHINICHI) && !(G.totalSpins === 0 && /^(normal_idle|welcome|spec_select)$/.test(G.state));
    try { best = +localStorage.getItem(KEY) || 0; if (n > best && oboeru) { localStorage.setItem(KEY, n); best = n; } } catch (e) { /* 覚えられない時は「最高」を出さないだけ */ }
    const key = mae && best ? '最高' + best : '大当' + n;
    if (box.dataset.pfo === key) return; box.dataset.pfo = key;
    let b = box.querySelector('.pfo-box'); if (!b) { b = document.createElement('div'); b.className = 'pfo-box'; box.appendChild(b); }
    b.innerHTML = board(key.slice(2), key.slice(0, 2));
  }
  function ren() {
    document.querySelectorAll('.chain-label,.rh-chain').forEach((e) => {
      if (e.dataset.pfo || e.classList.contains('pf-kaiten') || e.closest('details')) return;
      const t = e.textContent.trim(), m = t.match(/^(\d+)\s*連(チャン中|チャン)?$/); if (!m) return;
      if (document.querySelector('#main-screen .pf-kaiten')) return;   // 当たりの画面は文字のまま
      e.dataset.pfo = 1; e.style.cssText += ';background:none;border:0;box-shadow:none;clip-path:none'; e.innerHTML = '<span class="pfo">' + board(m[1], '継続') + '</span>';
    });
  }
  const run = () => { head(); ren(); };
  new MutationObserver(run).observe(document.body, { childList: true, subtree: true, characterData: true }); run();
})();
