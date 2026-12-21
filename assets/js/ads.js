/* =====================================================================
   ads.js — figures for projects/ads-and-shelf.html.  Load after charts.js
   and auction.js (all defer).  Every number here is illustrative except
   the results that also appear in the page text.
   ===================================================================== */
(function(){
'use strict';
const $ = id => document.getElementById(id);

addEventListener('DOMContentLoaded', () => {
  const S = window.Site, C = window.Charts, T = o => S.t(o), {txt} = C;
  const SERIF = 'Newsreader Variable, Songti SC, serif';
  const f1 = v => v.toFixed(1);

  // site.css has `.chart text{fill:…}`, which beats the fill attribute Charts.txt writes;
  // move each text's fill into its inline style so the colours in these figures survive.
  const fix = s => s.replace(/<text([^>]*?) fill="([^"]+)"([^>]*?) style="/g, '<text$1$3 style="fill:$2;');
  const SV = (el, fn) => C.svg(el, (w, P) => fix(fn(w, P)));

  Auction.init($('auc'));

  /* ---------- 1. two ledgers for the flip at α = 1.25 ---------- */
  const N = [{zh:'A 粉底液', en:'A Foundation'}, {zh:'B 坚果礼盒', en:'B Nut gift box'}, {zh:'C 洗衣凝珠', en:'C Laundry pods'}, {zh:'D 羽绒服', en:'D Down jacket'}];
  C.bar($('ch-rank'), {height:230, xLabelH:46, yMax:40, yTicks:4, fmt:f1, yFmt:v => v.toFixed(0), title:{zh:'排序分，B 加了系数 1.25，示意数据', en:'Ranking score with α 1.25 on B, illustrative'},
    data:[{label:N[1], value:37.5, color:'c', note:{zh:'第 1', en:'1st'}}, {label:N[0], value:36.0, color:'n', note:{zh:'第 2', en:'2nd'}}, {label:N[2], value:27.0, color:'n2'}, {label:N[3], value:27.0, color:'n2'}]});
  C.bar($('ch-real'), {height:230, xLabelH:46, yMax:40, yTicks:4, fmt:f1, yFmt:v => v.toFixed(0), title:{zh:'去掉系数后的真实值，示意数据', en:'Real value without α, illustrative'},
    data:[{label:N[1], value:30.0, color:'c', note:{zh:'获得位置', en:'wins the slot'}}, {label:N[0], value:36.0, color:'n', note:{zh:'被替换', en:'displaced'}}, {label:N[2], value:27.0, color:'n2'}, {label:N[3], value:27.0, color:'n2'}]});

  /* ---------- 2a. hit-product pool: three top-100 lists, union ≈ 260 ---------- */
  SV($('ch-venn'), (w, P) => {
    const H = 300, R = Math.min(92, w*.25), cx = w/2, cy = 156, d = R*.78;
    const cs = [[cx - d*.55, cy - d*.36], [cx + d*.55, cy - d*.36], [cx, cy + d*.6]];
    const names = [{zh:'广告消耗前 100', en:'Top 100 by ad spend'}, {zh:'订单数前 100', en:'Top 100 by orders'}, {zh:'品牌商家消耗前 100', en:'Top 100 by brand spend'}];
    let s = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="${T({zh:'三个前 100 名单取并集，约 260 个品，示意数据', en:'Union of three top-100 lists, about 260 products, illustrative'})}">`;
    cs.forEach((c, i) => s += `<circle cx="${c[0]}" cy="${c[1]}" r="${R}" fill="${i === 1 ? P.c : P.c2}" fill-opacity="${i === 1 ? .2 : .26}" stroke="${i === 1 ? P.c : P.cInk}" stroke-width="1.4"/>`);
    // region counts (illustrative): 68 / 76 / 80 only, 16 / 12 / 4 pairs, 4 in all three → 260
    const at = (a, b, t) => [a[0] + (b[0] - a[0])*t, a[1] + (b[1] - a[1])*t];
    const mid = [cx, cy - d*.04];
    const reg = [[at(mid, cs[0], 1.75), 68], [at(mid, cs[1], 1.75), 76], [at(mid, cs[2], 1.6), 80],
                 [at(mid, [(cs[0][0] + cs[1][0])/2, (cs[0][1] + cs[1][1])/2], 2.2), 16], [at(mid, [(cs[0][0] + cs[2][0])/2, (cs[0][1] + cs[2][1])/2], 1.9), 12],
                 [at(mid, [(cs[1][0] + cs[2][0])/2, (cs[1][1] + cs[2][1])/2], 1.9), 4], [mid, 4]];
    reg.forEach(([p, n]) => s += txt(p[0], p[1] + 5, n, {anchor:'middle', size:n > 20 ? 17 : 14, serif:1, fill:P.ink}));
    s += txt(cs[0][0] - R*.5, cs[0][1] - R - 10, T(names[0]), {anchor:'middle', size:13, fill:P.ink2});
    s += txt(cs[1][0] + R*.5, cs[1][1] - R - 10, T(names[1]), {anchor:'middle', size:13, fill:P.cInk, weight:600});
    s += txt(cs[2][0], cs[2][1] + R + 20, T(names[2]), {anchor:'middle', size:13, fill:P.ink2});
    return s + '</svg>';
  });

  /* ---------- 2b. GMV leaders vs order-count leaders (rank slope) ---------- */
  SV($('ch-slope'), (w, P) => {
    const cats = [ // [name, rank by GMV, rank by orders]
      [{zh:'酒水', en:'Liquor'}, 1, 6], [{zh:'家电', en:'Appliances'}, 2, 7], [{zh:'手机数码', en:'Phones'}, 3, 5], [{zh:'美妆', en:'Beauty'}, 4, 4],
      [{zh:'服饰', en:'Apparel'}, 5, 3], [{zh:'零食', en:'Snacks'}, 6, 1], [{zh:'日化清洁', en:'Household'}, 7, 2]];
    const H = 300, top = 46, gap = (H - top - 16)/6, lw = w < 420 ? 84 : 112, x1 = lw + 10, x2 = w - lw - 10;
    const y = r => top + (r - 1)*gap;
    let s = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="${T({zh:'GMV 排名和订单数排名，示意数据', en:'Rank by GMV vs rank by orders, illustrative'})}">`;
    s += txt(x1, 18, T({zh:'按 GMV 排', en:'By GMV'}), {anchor:'end', size:13, weight:600, fill:P.ink});
    s += txt(x2, 18, T({zh:'按订单数排', en:'By orders'}), {size:13, weight:600, fill:P.cInk});
    cats.forEach(([n, a, b]) => {
      const up = b < a - 2, dn = a < b - 2, c = up ? P.c : dn ? P.ink2 : P.n2;
      s += `<line x1="${x1 + 6}" y1="${y(a)}" x2="${x2 - 6}" y2="${y(b)}" stroke="${c}" stroke-width="${up || dn ? 2.4 : 1.4}"/>`;
      s += `<circle cx="${x1 + 6}" cy="${y(a)}" r="4" fill="${c}"/><circle cx="${x2 - 6}" cy="${y(b)}" r="4" fill="${c}"/>`;
      s += txt(x1 - 6, y(a) + 5, `${a}  ${T(n)}`, {anchor:'end', size:14, fill:up || dn ? P.ink : P.ink3, weight:up ? 600 : null});
      s += txt(x2 + 6, y(b) + 5, `${b}  ${T(n)}`, {size:14, fill:up ? P.cInk : dn ? P.ink : P.ink3, weight:up ? 600 : null});
    });
    return s + '</svg>';
  });

  /* ---------- 2c. results ---------- */
  C.kpis($('kpi-lowu'), [
    {label:{zh:'从未下单用户', en:'Never-ordered users'}, value:'+1.01%', note:{zh:'广告独立转化', en:'ad-only conversion'}},
    {label:{zh:'新客', en:'New customers'}, value:'+0.57%', note:{zh:'广告与自然共同转化', en:'ad + organic conversion'}},
    {label:{zh:'站内电商广告', en:'On-site e-commerce ads'}, value:'+0.05pp', note:{zh:'日活买家', en:'daily active buyers'}}
  ]);

  /* ---------- 3a. category tree: L4 match vs L3 match ---------- */
  let mode = 'l4';
  const TR = {
    root:{zh:'美妆个护', en:'Beauty & care'}, l2:{zh:'彩妆', en:'Makeup'},
    l3:[{zh:'唇部彩妆', en:'Lip makeup'}, {zh:'底妆', en:'Base makeup'}],
    l4:[[{zh:'哑光口红', en:'Matte lipstick'}, {zh:'唇釉', en:'Lip glaze'}, {zh:'唇线笔', en:'Lip liner'}],
        [{zh:'粉底液', en:'Foundation'}, {zh:'定妆散粉', en:'Setting powder'}, {zh:'气垫', en:'Cushion'}]]
  };
  const tw = (s, fs) => [...s].reduce((a, ch) => a + (/[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? fs : fs*.56), 0);
  function node(x, y, label, P, o = {}){ // centred box, wraps to two lines when too wide
    const fs = o.fs || 13, max = o.max || 120; let lines = [label];
    if (tw(label, fs) + 18 > max && label.includes(' ')){ const ws = label.split(' '), h = Math.ceil(ws.length/2); lines = [ws.slice(0, h).join(' '), ws.slice(h).join(' ')]; }
    const bw = Math.min(max, Math.max(...lines.map(l => tw(l, fs))) + 18), bh = lines.length*(fs + 4) + 12;
    const fill = o.on ? P.c : o.soft ? '#fff' : P.paper, stroke = o.on ? P.c : o.hl ? P.c : P.ink3, tc = o.on ? '#fff' : P.ink;
    let s = `<rect x="${x - bw/2}" y="${y - bh/2}" width="${bw}" height="${bh}" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="${o.hl || o.on ? 1.6 : 1}"/>`;
    lines.forEach((l, i) => s += txt(x, y - (lines.length - 1)*(fs + 4)/2 + i*(fs + 4) + fs*.36, l, {anchor:'middle', size:fs, fill:tc, weight:o.on || o.hl ? 600 : null}));
    return {s, bw, bh};
  }
  SV($('ch-tree'), (w, P) => {
    const narrow = w < 560, l3 = mode === 'l3';
    const el = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} V${(y1 + y2)/2} H${x2} V${y2}" fill="none" stroke="${P.n}" stroke-width="1"/>`;
    const elH = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} H${(x1 + x2)/2} V${y2} H${x2}" fill="none" stroke="${P.n}" stroke-width="1"/>`;
    let s, H;
    if (!narrow){
      H = 330; const Y = [26, 88, 156, 238], X3 = [w*.25, w*.75], X4 = [1, 3, 5, 7, 9, 11].map(k => w*k/12);
      s = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="${T(l3 ? {zh:'三级匹配：唇部彩妆整组连到底妆', en:'Level-3 matching: all lip makeup links to all base makeup'} : {zh:'四级匹配：只有哑光口红连到定妆散粉', en:'Level-4 matching: only matte lipstick links to setting powder'})}">`;
      if (l3){ // whole groups shaded and joined
        [0, 1].forEach(g => s += `<rect x="${X4[g*3] - w/13}" y="${Y[2] - 22}" width="${X4[g*3 + 2] - X4[g*3] + w*2/13}" height="${Y[3] - Y[2] + 50}" fill="${P.c}" fill-opacity=".09" stroke="${P.c}" stroke-opacity=".5" stroke-dasharray="4 3"/>`);
        s += `<line x1="${X3[0] + 52}" y1="${Y[2]}" x2="${X3[1] - 44}" y2="${Y[2]}" stroke="${P.c}" stroke-width="7" stroke-opacity=".75"/>`;
        s += txt(w/2, Y[2] - 12, T({zh:'整组相连', en:'whole groups linked'}), {anchor:'middle', size:13, weight:600, fill:P.cInk});
      }
      s += el(w/2, Y[0] + 12, w/2, Y[1] - 12);
      X3.forEach(x => s += el(w/2, Y[1] + 12, x, Y[2] - 12));
      X4.forEach((x, i) => s += el(X3[i < 3 ? 0 : 1], Y[2] + 12, x, Y[3] - 14));
      if (!l3){
        const a = X4[0], b = X4[4], yb = Y[3] + 26;
        s += `<path d="M${a} ${yb - 6} C${a} ${yb + 52}, ${b} ${yb + 52}, ${b} ${yb - 6}" fill="none" stroke="${P.c}" stroke-width="1.6"/>`;
        s += `<circle cx="${a}" cy="${yb - 6}" r="3" fill="${P.c}"/><circle cx="${b}" cy="${yb - 6}" r="3" fill="${P.c}"/>`;
        s += txt((a + b)/2, yb + 52, T({zh:'仅此一对相连', en:'only this pair links'}), {anchor:'middle', size:13, weight:600, fill:P.cInk});
      }
      s += node(w/2, Y[0], T(TR.root), P, {}).s + node(w/2, Y[1], T(TR.l2), P, {}).s;
      X3.forEach((x, i) => s += node(x, Y[2], T(TR.l3[i]), P, {on:l3, max:130}).s);
      X4.forEach((x, i) => { const g = i < 3 ? 0 : 1, j = i % 3, hl = !l3 && (i === 0 || i === 4);
        s += node(x, Y[3], T(TR.l4[g][j]), P, {hl, soft:l3, max:w/6 - 8}).s; });
    } else {
      H = 360; const X = [34, w*.29, w*.55, w - 58], Y4 = [0, 1, 2, 3, 4, 5].map(k => 30 + k*54 + (k > 2 ? 16 : 0)), Y3 = [Y4[1], Y4[4]], Ym = (Y3[0] + Y3[1])/2;
      s = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="${T(l3 ? {zh:'三级匹配', en:'Level-3 matching'} : {zh:'四级匹配', en:'Level-4 matching'})}">`;
      if (l3){
        [0, 1].forEach(g => s += `<rect x="${X[2] - 40}" y="${Y4[g*3] - 22}" width="${w - X[2] + 38}" height="${Y4[g*3 + 2] - Y4[g*3] + 44}" fill="${P.c}" fill-opacity=".09" stroke="${P.c}" stroke-opacity=".5" stroke-dasharray="4 3"/>`);
        s += `<line x1="${X[2]}" y1="${Y3[0] + 18}" x2="${X[2]}" y2="${Y3[1] - 18}" stroke="${P.c}" stroke-width="7" stroke-opacity=".75"/>`;
      }
      s += elH(X[0] + 30, Ym, X[1] - 20, Ym);
      Y3.forEach(y => s += elH(X[1] + 20, Ym, X[2] - 36, y));
      Y4.forEach((y, i) => s += elH(X[2] + 36, Y3[i < 3 ? 0 : 1], X[3] - 50, y));
      if (!l3){ const a = Y4[0], b = Y4[4], xr = w - 4;
        s += `<path d="M${w - 6} ${a} C${xr + 22} ${a}, ${xr + 22} ${b}, ${w - 6} ${b}" fill="none" stroke="${P.c}" stroke-width="1.6"/>`; }
      s += node(X[0], Ym, T(TR.root), P, {fs:12, max:64}).s + node(X[1], Ym, T(TR.l2), P, {fs:12, max:64}).s;
      Y3.forEach((y, i) => s += node(X[2], y, T(TR.l3[i]), P, {on:l3, fs:12, max:76}).s);
      Y4.forEach((y, i) => { const g = i < 3 ? 0 : 1, j = i % 3; s += node(X[3], y, T(TR.l4[g][j]), P, {hl:!l3 && (i === 0 || i === 4), soft:l3, fs:12, max:100}).s; });
    }
    return s + '</svg>';
  });
  const survive = {l4:[120, 9], l3:[860, 214]};
  const sOpts = {height:250, yMax:1000, yTicks:4, title:{zh:'每千个用户配出的组合，示意数据', en:'Pairs per 1,000 users, illustrative'},
    data:[{label:{zh:'配出的组合', en:'Pairs matched'}, value:120, color:'n'}, {label:{zh:'通过粗排', en:'Pass pre-rank'}, value:9, color:'c'}]};
  C.bar($('ch-survive'), sOpts);
  const note = $('tree-note');
  const setMode = m => {
    mode = m; sOpts.data[0].value = survive[m][0]; sOpts.data[1].value = survive[m][1];
    document.querySelectorAll('[data-tree]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tree === m)));
    note.querySelectorAll('[data-for]').forEach(p => p.hidden = p.dataset.for !== m);
    $('ch-tree').__draw(); $('ch-survive').__draw();
  };
  document.querySelectorAll('[data-tree]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.tree)));
  setMode('l4');

  /* ---------- 3b. PCOC: the model underrates associated pairs ---------- */
  SV($('ch-pcoc'), (w, P) => {
    const rows = [[{zh:'口红 → 定妆散粉', en:'Lipstick → setting powder'}, .78], [{zh:'奶粉 → 纸尿裤', en:'Formula → diapers'}, .81],
                  [{zh:'洗发水 → 护发素', en:'Shampoo → conditioner'}, .84], [{zh:'手机 → 手机壳', en:'Phone → phone case'}, .88], [{zh:'全部组合的平均', en:'All pairs, average'}, 1.0, true]];
    // narrow English: longer row names need a wider label column, and the two top labels get a line each
    const ne = w < 460 && S.lang() === 'en';
    const lw = ne ? 166 : w < 460 ? 132 : 190, x0 = lw + 8, x1 = w - 16, dom = [.6, 1.1];
    const t = ne ? 16 : 0, H = rows.length*42 + 50 + t;
    const X = v => x0 + (v - dom[0])/(dom[1] - dom[0])*(x1 - x0);
    let s = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="${T({zh:'关联组合的 PCOC 都小于 1，示意数据', en:'PCOC below 1 for associated pairs, illustrative'})}">`;
    [.6, .7, .8, .9, 1.0, 1.1].forEach(v => { s += `<line x1="${X(v)}" x2="${X(v)}" y1="${20 + t}" y2="${H - 28}" stroke="${v === 1 ? P.ink : P.grid}" stroke-width="${v === 1 ? 1.4 : 1}"${v === 1 ? ' stroke-dasharray="5 4"' : ''}/>` + txt(X(v), H - 10, v.toFixed(1), {anchor:'middle', size:12, fill:P.ink3}); });
    s += txt(ne ? w - 2 : X(1), 12, T({zh:'预估 = 实际', en:'predicted = actual'}), {anchor:ne ? 'end' : 'middle', size:12, fill:P.ink2});
    s += txt(X(.6), 12 + t, T({zh:'← 低估', en:'← underrated'}), {size:12, fill:P.cInk, weight:600});
    rows.forEach(([n, v, base], i) => { const y = 42 + t + i*42;
      s += txt(lw, y + 5, T(n), {anchor:'end', size:ne ? 13 : 14, fill:base ? P.ink3 : P.ink});
      if (!base) s += `<line x1="${X(v)}" x2="${X(1)}" y1="${y}" y2="${y}" stroke="${P.c2}" stroke-width="5"/>`;
      s += `<circle cx="${X(v)}" cy="${y}" r="7" fill="${base ? P.paper : P.c}" stroke="${base ? P.ink3 : P.c}" stroke-width="1.6"/>`;
      if (!base) s += txt(X(v) - 12, y + 5, v.toFixed(2), {anchor:'end', size:13, fill:P.cInk, weight:600}); });
    return s + '</svg>';
  });
  C.kpis($('kpi-assoc'), [
    {label:{zh:'粗排通过的用户-类目对占比', en:'Share of user–category pairs passing pre-rank'}, value:'+5.3%'},
    {label:{zh:'买家渗透率', en:'Buyer penetration'}, value:'+0.4%'}
  ]);

  /* ---------- 5. Meituan home-page results ---------- */
  C.kpis($('kpi-home'), [
    {label:{zh:'大盘访购率', en:'Visit-to-purchase rate'}, value:'+0.05pp', note:{zh:'首屏改版上线后', en:'after the above-the-fold rework'}},
    {label:{zh:'人均买的细分品类数', en:'Categories bought per user'}, value:'+0.89%', note:{zh:'首屏改版上线后', en:'after the above-the-fold rework'}}
  ]);

  /* ---------- 6. two kinds of slot ---------- */
  SV($('ch-recap'), (w, P) => {
    const narrow = w < 620, H = narrow ? 460 : 230, half = narrow ? w : w/2 - 14;
    let s = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="${T({zh:'广告位和货架坑位：候选多，位置少', en:'Ad slots and shelf slots: many candidates, few places'})}">`;
    const panel = (ox, oy, title, cands, slots, pick, foot) => {
      let g = txt(ox, oy + 16, T(title), {size:15, weight:600, fill:P.ink});
      const cw = Math.min(30, (half - 40)/cands - 6), cy = oy + 52;
      for (let i = 0; i < cands; i++){ const x = ox + i*(cw + 6), on = pick.includes(i);
        g += `<rect x="${x}" y="${cy}" width="${cw}" height="${cw}" fill="${on ? P.c : P.paper}" stroke="${on ? P.c : P.n}" stroke-width="1.2"/>`; }
      const sy = oy + 140, sw = 44, totalW = slots*sw + (slots - 1)*10, sx0 = ox + (Math.min(half, cands*(cw + 6)) - totalW)/2;
      for (let j = 0; j < slots; j++){ const x = sx0 + j*(sw + 10);
        g += `<rect x="${x}" y="${sy}" width="${sw}" height="${sw*.8}" fill="${P.c2}" fill-opacity=".35" stroke="${P.c}" stroke-width="1.6"/>`;
        const from = ox + pick[j]*(cw + 6) + cw/2;
        g += `<path d="M${from} ${cy + cw + 3} C${from} ${cy + cw + 40}, ${x + sw/2} ${sy - 40}, ${x + sw/2} ${sy - 3}" fill="none" stroke="${P.c}" stroke-width="1.3"/>`; }
      g += txt(ox, sy + sw*.8 + 26, T(foot), {size:13, fill:P.ink2});
      return g;
    };
    s += panel(0, 0, {zh:'广告：一次请求，一个位置', en:'Ads: one request, one slot'}, 4, 1, [1], {zh:'衡量口径：预期花费 diff', en:'Measured by the expected-spend Δ'});
    s += panel(narrow ? 0 : w/2 + 14, narrow ? 244 : 0, {zh:'货架：一池商品，几个坑位', en:'Shelf: one pool, a few slots'}, 12, 3, [2, 5, 9], {zh:'衡量口径：访购率和品类数', en:'Measured by purchase rate and categories'});
    return s + '</svg>';
  });
});
})();
