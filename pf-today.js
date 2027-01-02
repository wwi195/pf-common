/* pf-today.js — 全機種共通：「📋 今日の成績まとめ」タブ（オーナー 2026-12-26・12-28。手本は「トナラーを回避せよ」）
   これを読んだ機種では「📊 くわしいデータ」タブを隠す（中の数字は各機種の script.js が書き込むので、消さずに隠すだけ）。
   pf-hero.js の後に読む。機種は script.js の中で window.PF_TODAY を定義する：
   window.PF_TODAY = {
     rush: 'ST',                    // 突入先の呼び名
     prob: '1/319.7',               // 公表の大当たり確率
     counts: () => ({ first: 3, rushIn: 2, rushHits: 8 }),   // 初当たり・突入・突入中の大当たりの回数。waiting: true ＝ 突入か単発かがまだ決まっていない当たりがある
     extra: () => [['時短引き戻し', '1回']],                  // その機種だけの行（無くてもよい）
     game: () => game,              // 総回転・投資・持ち玉・履歴を持つ物
     // ここから下は、要る機種だけ
     theory: '約41%',               // 突入率の理論値
     live: () => 4500,              // いま続いている連チャンの、ここまでの表示出玉
     rate: () => 4,                 // 1玉の値段（書かなければ4円）
     fee: () => '16回転',           // 千円での回転数（書かなければ game.spinRate）
     best: () => 9000, only: () => false,        // 最高出玉・「RUSHから打つ」中か（共通の部品を使わない機種）
     host: '#tabs-panel', tabClass: 'memo',      // タブを入れる場所と形（pf-hero.js を使わない機種）
     entry: '確変移行',             // 突入の行の名前（書かなければ「○○突入」）。counts の rushBase ＝ その割合の分母
     // counts の spins ＝ 初当たり確率の分母にする回転数（CZなどを含めない機種）。prob は関数でもよい
   }; */
(function () {
  'use strict';
  const C = () => window.PF_TODAY;
  const n = (x) => Math.round(x).toLocaleString();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const css = `
.pf-data,.data-tab{display:none!important}
#pf-tabs .pf-tab[open]>summary{color:inherit!important}
.pft table{width:100%;margin:0;border:0;background:none;color:inherit;border-collapse:collapse;font-size:14px}
.pft td{padding:7px 4px;text-align:left;background:none;color:inherit;border:0;border-bottom:1px solid rgba(128,128,128,.25)}
.pft td:last-child{text-align:right;font-weight:700;font-variant-numeric:tabular-nums}
.pft td small{display:inline-block;white-space:nowrap;margin-left:6px;font-size:12px;font-weight:400;opacity:.8}
.pft .has-sub td{border-bottom:0;padding-bottom:0}.pft tr.sub td{padding-top:0;text-align:right;font-size:12px;font-weight:400;opacity:.8}
.pft .plus{color:#2e9e5b}.pft .minus{color:#d24141}
.pft-note{font-size:12px;opacity:.8;margin:12px 0 0!important}
.pft-hits{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px!important}
.pft-hit{min-width:72px;padding:5px 6px;border-radius:8px;text-align:center;font-size:12px;line-height:1.4;background:rgba(128,128,128,.14);border:1px solid rgba(128,128,128,.3)}
.pft-hit b{display:block;font-size:15px}
.pft-hit.c2{background:rgba(255,170,0,.16);border-color:rgba(255,170,0,.55)}
.pft-hit.c10{background:rgba(255,60,90,.18);border-color:rgba(255,60,90,.6)}`;

  function rows() {
    const c = C(), g = c.game(), k = c.counts();
    const mochi = Math.floor(g.mochiDama);
    const yen = (g.bankedYen || 0) + Math.round(mochi * (c.rate ? c.rate() : 4)) - g.toushi;
    const hh = g.hitHistory || [];
    const old = hh.old || { chain: 0, games: 0, balls: 0 };   // 50件より前の分（card.js が残す）
    const chain = hh.reduce((a, h) => Math.max(a, h.chain || 0), old.chain);
    // いま続いているハマりも、履歴と同じく「前の当たり（チャージも入れる）から」で数える。currentSpins が図柄揃いからの回転数の機種では、そのまま使うと、当たった時に最大ハマりが減っていた（2027-01-02）
    const ima = typeof g.lastAnyHitTotal === 'number' ? g.totalSpins - g.lastAnyHitTotal : g.currentSpins || 0;
    const hamari = hh.reduce((a, h) => Math.max(a, h.games || 0), Math.max(ima, old.games));
    const best = c.best ? c.best() : window.PFStats ? PFStats.best() : hh.reduce((a, h) => Math.max(a, h.balls || 0), Math.max(old.balls, (hh[0] && hh[0].chain == null && c.live && c.live()) || 0));
    const only = c.only ? c.only() : window.PF_RUSH_ONLY;   // RUSHから打つ時は投資なし。収支は出さない
    // 当たった直後で、突入か単発かがまだ決まっていない1回も初当たりに数える（突入率は決まった分だけで出す）
    const first = k.first + (k.waiting ? 1 : 0);
    const spins = k.spins == null ? g.totalSpins : k.spins, prob = typeof c.prob === 'function' ? c.prob() : c.prob;
    // 突入率は「図柄揃いから」（公表と同じ数え方）。チャージのある機種は、下に小さくチャージ込みの割合も出す（オーナー 2026-12-28）
    const base = k.zugar != null ? k.zugar : k.rushBase == null ? k.first : k.rushBase;   // 分母
    const zIn = k.zugar != null ? k.zRush : k.rushIn;
    const theory = typeof c.theory === 'function' ? c.theory() : c.theory;
    const r = [];
    if ((g.dayNumber || 1) > 1) r.push(['打った日数', `${g.dayNumber}日目<small>下は合計</small>`]);
    r.push(['総回転', `${n(g.totalSpins)}回`]);
    if (!only) r.push(['千円で', c.fee ? esc(c.fee()) : `${g.spinRate}回転`]);
    r.push(['投資金額', only ? '―' : `${n(g.toushi)}円`]);
    r.push(['持ち玉', `${n(mochi)}玉`]);
    r.push(['収支', only ? '―' : `<span class="${yen >= 0 ? 'plus' : 'minus'}">${yen >= 0 ? '+' : ''}${n(yen)}円</span>`]);
    r.push(['初当たり', `${first}回${first && spins ? `（1/${n(spins / first)}）` : ''}${prob ? `<small>公表 ${esc(prob)}</small>` : ''}`]);
    r.push([esc(c.entry || c.rush + '突入'), `${k.rushIn}回${base ? `（図柄揃いから ${Math.round(zIn / base * 100)}%）` : ''}${theory ? `<small>理論 ${esc(theory)}</small>` : ''}`,
      k.zugar == null ? '' : `チャージ込みの初当たりから ${k.first ? Math.round(k.rushIn / k.first * 100) : '―'}%${c.theoryAll ? `（理論 ${esc(c.theoryAll)}）` : ''}`]);
    r.push([`${esc(c.rush)}中の大当たり`, `${k.rushHits}回`]);
    ((c.extra && c.extra()) || []).forEach((x) => r.push(x.map(esc)));
    r.push(['最大連チャン', chain ? `${chain}連` : '―']);
    r.push(['最高出玉', best ? `${n(best)}発` : '―']);
    r.push(['最大ハマり', `${n(hamari)}回転`]);
    return r;
  }
  function html() {
    const hh = C().game().hitHistory || [];
    const total = hh.length + (hh.old ? hh.old.n : 0);
    let h = `<div class="pft"><table>${rows().map(([a, b, s]) => `<tr${s ? ' class="has-sub"' : ''}><td>${a}</td><td>${b}</td></tr>${s ? `<tr class="sub"><td colspan="2">${s}</td></tr>` : ''}`).join('')}</table>`;
    if (!hh.length) return h + '<p class="pft-note">まだ大当たりがありません。</p></div>';
    h += '<p class="pft-note">当たり履歴（左が新しい。回転数＝その当たりまで）</p><div class="pft-hits">';
    h += hh.slice(0, 30).map((x, i) => {
      const balls = (i === 0 && x.chain == null && C().live && C().live()) || x.balls;
      const cls = x.chain >= 10 ? ' c10' : x.chain >= 2 ? ' c2' : '';
      const ch = x.chain == null ? '途中' : x.chain >= 2 ? `${x.chain}連` : '単発';
      return `<div class="pft-hit${cls}">${total - i}回目<b>${n(x.games)}</b>回転 ${ch}${balls ? `<br>${n(balls)}発` : ''}</div>`;
    }).join('');
    return h + '</div></div>';
  }

  function init() {
    const tabs = document.querySelector((C() && C().host) || '#pf-tabs'), main = document.getElementById('main-screen');
    if (!C() || !tabs || !main || document.getElementById('pf-today')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const tab = document.createElement('details');
    tab.className = C().tabClass || 'pf-tab'; tab.id = 'pf-today';
    tab.innerHTML = '<summary>📋 今日の成績まとめ</summary><div class="pf-tab-body"></div>';
    const body = tab.lastElementChild;
    let queued = false;
    const paint = () => { queued = false; if (tab.open) body.innerHTML = html(); };
    const later = () => { if (tab.open && !queued) { queued = true; requestAnimationFrame(paint); } };
    tab.addEventListener('toggle', paint);
    // 開いている間だけ、画面か上の数字が変わるたびに1コマに1回だけ書き直す
    const ob = new MutationObserver(later);
    [main, document.getElementById('header')].forEach((e) => e && ob.observe(e, { childList: true, subtree: true, characterData: true }));
    tabs.insertBefore(tab, tabs.firstChild);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 0));
  else setTimeout(init, 0);
})();
