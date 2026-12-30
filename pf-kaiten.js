/* pf-kaiten.js — 「何回転で起きたか」の数字を、データカウンター風の緑の数字にする（オーナー 2026-12-30「公開して」）
   画面に出た「○回転」「○回転で当選」「ST○回転目」などの数字だけを置きかえる。文・抽選は変えない。pf-key.js が読みこむ */
(function () {
  const css = `.pf-kaiten{line-height:1.2!important;display:flex!important;align-items:center;justify-content:center;gap:7px;flex-wrap:wrap}
.pf-kaiten.enzoku-label{font-size:17px!important;letter-spacing:0!important}
.pf-kaiten:not(.enzoku-label):not(.chain-label){font-size:15px!important}
.pf-kaiten span.pf-kaiten-n{display:inline-block!important;line-height:0!important;margin:0!important;flex:none}
.pf-kaiten-n svg{display:block;height:44px;width:auto}`;
  // 7本の棒の数字。消えている棒もうっすら見せる（本物のデータカウンターと同じ）
  const SEG = { a: '8,0 92,0 70,24 30,24', b: '100,6 76,30 76,74 90,87 100,80', c: '100,174 76,150 76,106 90,93 100,100', d: '30,156 70,156 92,180 8,180', e: '0,174 24,150 24,106 10,93 0,100', f: '0,6 24,30 24,74 10,87 0,80', g: '28,78 72,78 84,90 72,102 28,102 16,90' };
  const ON = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
  function lcd(num) {
    const d = num.replace(/\D/g, '').padStart(4, ' '), W = 250 + d.length * 134;
    const digits = [...d].map((c, i) => `<g transform="translate(${246 + i * 134} 34) skewX(-5)">` + Object.keys(SEG).map((k) => `<polygon points="${SEG[k]}" fill="${c !== ' ' && ON[c].includes(k) ? '#7ddc83' : '#272f36'}"/>`).join('') + '</g>').join('');
    return `<svg viewBox="0 0 ${W} 248" role="img" aria-label="${num}"><rect x="2" y="2" width="${W - 4}" height="244" rx="16" fill="#050608" stroke="#3a4148" stroke-width="4"/><text x="28" y="80" font-size="46" font-weight="700" textLength="168" lengthAdjust="spacingAndGlyphs" fill="#7ddc83" font-family="sans-serif">スタート</text><text x="28" y="156" font-size="46" font-weight="700" fill="#4c5861" font-family="sans-serif">前日</text><text x="28" y="212" font-size="46" font-weight="700" textLength="168" lengthAdjust="spacingAndGlyphs" fill="#4c5861" font-family="sans-serif">スタート</text>${digits}</svg>`;
  }
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  // 残り回数・これから回す回数・確率の説明は対象にしない
  const NG = /残り|前半|後半|時短|継続率|以上|以内|ハマ|へ$|千円|ボーダー|未満|連続|約/;
  const OK = /(^|[^\d,.])([\d,]+)回転(目|で|　|$|\s|（|）$)/;
  const SEL = '.hit-interval,.result-sub,.enzoku-label,.chain-label,.charge-spins,.result-detail,.ms2 ~ div,.mt ~ div';
  function mark(p) {
    if (p.dataset.pfKaiten || p.closest('.pf-kaiten')) return;
    const t = p.textContent.trim(), m = t.length < 60 && t.match(OK);
    if (!m || NG.test(t)) return;
    const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) {
      const at = n.data.indexOf(m[2] + '回転') >= 0 ? n.data.indexOf(m[2] + '回転') : (n.data.trim() === m[2] ? n.data.indexOf(m[2]) : -1);
      if (at < 0) continue;
      const r = n.splitText(at); r.splitText(m[2].length);
      const b = document.createElement('span'); b.className = 'pf-kaiten-n'; r.replaceWith(b); b.innerHTML = lcd(m[2]);
      p.dataset.pfKaiten = 1; p.classList.add('pf-kaiten'); return;
    }
  }
  const run = () => document.querySelectorAll(SEL).forEach(mark);
  window.pfKaiten = run;
  if (!window.PF_KAITEN_TE) { new MutationObserver(run).observe(document.body, { childList: true, subtree: true }); run(); }
})();
