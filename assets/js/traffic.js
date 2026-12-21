/* traffic-diagnosis page: steps of the architecture light up in turn; the accuracy chain multiplies live */
(function(){
'use strict';
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const T = o => (window.Site ? Site.t(o) : o.zh);
const B = (zh, en) => `<span lang="zh">${zh}</span><span lang="en">${en}</span>`;

function arch(){
  const ol = document.querySelector('.arch-flow'); if (!ol) return;
  const items = [...ol.children]; let i = 0, held = false, timer = 0, visible = false;
  const show = k => { i = k; items.forEach((li, j) => li.classList.toggle('on', j === k)); ol.style.setProperty('--prog', k/(items.length - 1)); };
  const loop = () => { clearTimeout(timer); if (!held && visible && !reduce) timer = setTimeout(() => { show((i + 1) % items.length); loop(); }, 1600); };
  items.forEach((li, k) => {
    li.addEventListener('pointerenter', () => { held = true; show(k); });
    li.addEventListener('pointerleave', () => { held = false; loop(); });
  });
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) loop(); }).observe(ol);
  show(reduce ? items.length - 1 : 0);
}

function accuracy(){
  const fig = document.getElementById('acc'); if (!fig) return;
  const chain = fig.querySelector('.acc-chain'), eq = fig.querySelector('.acc-eq'), fixes = fig.querySelector('.acc-fixes');
  const STEPS = [
    {k:'route', n:{zh:'选对流程', en:'Right flow'},    v:.90},
    {k:'param', n:{zh:'填对参数', en:'Right inputs'},  v:.92},
    {k:'tool',  n:{zh:'工具成功', en:'Tool succeeds'}, v:.95},
    {k:'read',  n:{zh:'读对结果', en:'Reads it right'},v:.86},
    {k:'stop',  n:{zh:'该停就停', en:'Stops in time'}, v:.90}
  ];
  const FIX = [
    {zh:'确定性路由', en:'Deterministic routing', d:{zh:'按 ID 前缀识别视频或直播，不让模型选', en:'ID prefix decides video vs live; the model does not choose'}, eff:{route:.99}},
    {zh:'工具单一职责', en:'One job per tool', d:{zh:'视频、直播、判罚查询分开封装，写明何时用、何时不用', en:'Video, live and penalty lookups are separate, each with when-to-use rules'}, eff:{param:.98}},
    {zh:'硬判断下沉到代码', en:'Hard checks in code', d:{zh:'漏斗计算、阈值和 P0–P3 由代码完成', en:'Funnel maths, thresholds and P0–P3 are done in code'}, eff:{read:.95}},
    {zh:'结论绑定证据', en:'Evidence-bound answers', d:{zh:'证据不足就输出「证据不足」，不硬下结论', en:'Without enough evidence it says so instead of guessing'}, eff:{stop:.97, read:.02}},
    {zh:'分层评测', en:'Layered evaluation', d:{zh:'分开评测选工具、填参数、证据和结论，按 bad case 聚类迭代', en:'Tool choice, inputs, evidence and verdict are scored separately; bad cases are clustered and fixed'}, eff:{all:.01}}
  ];
  const on = FIX.map(() => false);
  fixes.innerHTML = FIX.map((f, i) => `<button type="button" class="acc-fix" aria-pressed="false" data-i="${i}"><b>${B(f.zh, f.en)}</b><small>${B(f.d.zh, f.d.en)}</small></button>`).join('');
  chain.innerHTML = STEPS.map(s => `<div class="acc-link" data-k="${s.k}"><span class="acc-v num"></span><span class="acc-bar"><i></i></span><span class="acc-n">${B(s.n.zh, s.n.en)}</span></div>`).join('');
  const links = [...chain.children];
  let shown = null;
  function calc(){
    const v = {}; STEPS.forEach(s => v[s.k] = s.v);
    FIX.forEach((f, i) => { if (!on[i]) return; Object.entries(f.eff).forEach(([k, x]) => {
      if (k === 'all') Object.keys(v).forEach(kk => v[kk] = Math.min(.99, v[kk] + x));
      else if (x < .5) v[k] = Math.min(.99, v[k] + x); else v[k] = Math.min(.99, Math.max(v[k], x));
    }); });
    return v;
  }
  function render(){
    const v = calc(), vals = STEPS.map(s => v[s.k]), total = vals.reduce((a, b) => a*b, 1), min = Math.min(...vals);
    links.forEach((el, i) => {
      el.style.setProperty('--v', vals[i]);
      el.querySelector('.acc-v').textContent = Math.round(vals[i]*100) + '%';
      el.classList.toggle('up', vals[i] > STEPS[i].v + .001);
      el.classList.toggle('weak', vals[i] === min && total < .9);
    });
    const from = shown == null ? total : shown, t0 = performance.now(), D = reduce ? 0 : 600;
    const tick = now => {
      const p = D ? Math.min(1, (now - t0)/D) : 1, cur = from + (total - from)*(1 - Math.pow(1 - p, 3));
      eq.innerHTML = vals.map(x => Math.round(x*100) + '%').join(' × ') + ` = <b>${Math.round(cur*100)}%</b>`;
      if (p < 1) requestAnimationFrame(tick); else shown = total;
    };
    requestAnimationFrame(tick);
  }
  fixes.addEventListener('click', e => {
    const b = e.target.closest('.acc-fix'); if (!b) return;
    const i = +b.dataset.i; on[i] = !on[i]; b.setAttribute('aria-pressed', on[i]); render();
  });
  render();
  // the first time the figure is seen, switch the measures on one by one
  if (!reduce) new IntersectionObserver((es, io) => {
    if (!es[0].isIntersecting) return; io.disconnect();
    FIX.forEach((_, i) => setTimeout(() => { if (on[i]) return; on[i] = true; fixes.children[i].setAttribute('aria-pressed', 'true'); render(); }, 900 + i*700));
  }, {threshold:.5}).observe(fig);
}

function myths(){
  document.querySelectorAll('.myth').forEach(b => b.addEventListener('click', () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true')));
  // the first card turns over by itself once, so it is clear the cards can be opened
  const first = document.querySelector('.myth'); if (!first || reduce) return;
  new IntersectionObserver((es, io) => { if (!es[0].isIntersecting) return; io.disconnect();
    setTimeout(() => first.setAttribute('aria-pressed', 'true'), 700); }, {threshold:.6}).observe(first);
}

function triage(){
  const fig = document.getElementById('triage'); if (!fig) return;
  const btns = [...fig.querySelectorAll('.tri-pick button')], brs = [...fig.querySelectorAll('.t-br')];
  const set = k => { btns.forEach(b => b.setAttribute('aria-pressed', b.dataset.path === k)); brs.forEach(b => b.classList.toggle('on', b.dataset.path === k)); };
  btns.forEach(b => b.addEventListener('click', () => set(b.dataset.path)));
  brs.forEach(b => b.addEventListener('pointerenter', () => set(b.dataset.path)));
  set('mis');
}


/* ---------- high exposure, low conversion: four charts (illustrative data) ---------- */
function hxCharts(){
  if (!window.Charts || !document.getElementById('ch-scatter')) return;
  const C = window.Charts, txt = C.txt;
  const fmtK = v => v >= 1e6 ? (v/1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? Math.round(v/1e3) + 'K' : String(Math.round(v));
  let seed = 11; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647;
  const gauss = () => { let u = 0; for (let i = 0; i < 4; i++) u += rnd(); return (u - 2)/1.15; };
  const trendY = lx => 5.2 - 1.25*(lx - 3);

  /* 1 · scatter: 500 videos + 500 livestreams */
  const pts = [];
  for (let i = 0; i < 1000; i++){
    const live = i % 2 === 1, lx = 3 + 3*Math.pow(rnd(), live ? 1.15 : 1.4), x = Math.pow(10, lx);
    const y = Math.max(.05, trendY(lx) + (live ? .35 : 0) + gauss()*1.05*(1.15 - (lx - 3)*.2));
    pts.push({x, lx, y:+y.toFixed(2), t: live ? 'l' : 'v', hot: x > 4e4 && y > trendY(lx) + .75});
  }
  const sc = document.getElementById('ch-scatter'), fig = document.getElementById('hx-scatter'), tip = fig.querySelector('.hx-tip');
  let filter = 'all', geo = null;
  C.svg(sc, (w, P) => {
    const H = w < 520 ? 280 : 340, m = {l:44, r:14, t:14, b:38}, iw = w - m.l - m.r, ih = H - m.t - m.b;
    const X = lx => m.l + (lx - 3)/3*iw, Y = y => m.t + ih - Math.min(y, 8)/8*ih;
    let s = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="${Site.t({zh:'曝光与转化率散点图，示意数据', en:'Exposure vs conversion scatter, illustrative'})}">`;
    [0, 2, 4, 6, 8].forEach(v => { s += `<line x1="${m.l}" x2="${w - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="${P.grid}"/>` + txt(m.l - 8, Y(v) + 4, v + '%', {anchor:'end', size:12, fill:P.ink3}); });
    [3, 4, 5, 6].forEach(v => { s += txt(X(v), H - 14, fmtK(Math.pow(10, v)), {anchor:'middle', size:12, fill:P.ink3}); });
    s += txt(w - m.r, H - 2, Site.t({zh:'曝光 →', en:'exposure →'}), {anchor:'end', size:12, fill:P.ink3});
    // binned middle half and median
    const bins = []; for (let b = 0; b < 12; b++){ const a = 3 + b*.25, z = a + .25, ys = pts.filter(p => p.lx >= a && p.lx < z && (filter === 'all' || p.t === filter)).map(p => p.y).sort((p, q) => p - q);
      if (ys.length > 6) bins.push({c:a + .125, q1:ys[Math.floor(ys.length*.25)], q2:ys[Math.floor(ys.length*.5)], q3:ys[Math.floor(ys.length*.75)]}); }
    s += `<path d="${bins.map((b, i) => (i ? 'L' : 'M') + X(b.c).toFixed(1) + ' ' + Y(b.q3).toFixed(1)).join(' ')} ${bins.slice().reverse().map(b => 'L' + X(b.c).toFixed(1) + ' ' + Y(b.q1).toFixed(1)).join(' ')} Z" fill="${P.ink}" opacity=".07"/>`;
    const shown = pts.filter(p => filter === 'all' || p.t === filter);
    shown.forEach(p => { if (!p.hot) s += `<circle cx="${X(p.lx).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="2.3" fill="${p.t === 'l' ? P.ink3 : P.n}" opacity="${p.t === 'l' ? .45 : .5}"/>`; });
    s += `<path d="${bins.map((b, i) => (i ? 'L' : 'M') + X(b.c).toFixed(1) + ' ' + Y(b.q2).toFixed(1)).join(' ')}" fill="none" stroke="${P.ink}" stroke-width="2"/>`;
    shown.forEach(p => { if (p.hot) s += `<circle cx="${X(p.lx).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="3.6" fill="${P.c}" stroke="#fff" stroke-width=".8"/>`; });
    const nHot = shown.filter(p => p.hot).length;
    if (w > 520) s += txt(w - m.r - 4, m.t + 14, Site.t({zh:`曝光高且转化也高：${nHot} 条`, en:`high exposure and high conversion: ${nHot}`}), {anchor:'end', size:13, fill:P.cInk, weight:600});
    s += `<circle class="hx-focus" r="6" fill="none" stroke="${P.ink}" stroke-width="1.5" cx="-20" cy="-20"/>`;
    geo = {X, Y, shown};
    return s + '</svg>';
  });
  fig.querySelectorAll('.seg-mini button').forEach(b => b.addEventListener('click', () => {
    filter = b.dataset.t; fig.querySelectorAll('.seg-mini button').forEach(x => x.setAttribute('aria-pressed', x === b)); sc.__draw(); tip.hidden = true; }));
  sc.addEventListener('pointermove', e => {
    if (!geo) return; const r = sc.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = null, bd = 196; geo.shown.forEach(p => { const dx = geo.X(p.lx) - mx, dy = geo.Y(p.y) - my, d = dx*dx + dy*dy; if (d < bd){ bd = d; best = p; } });
    const ring = sc.querySelector('.hx-focus');
    if (!best){ tip.hidden = true; ring && ring.setAttribute('cx', -20); return; }
    ring.setAttribute('cx', geo.X(best.lx)); ring.setAttribute('cy', geo.Y(best.y));
    tip.hidden = false; tip.innerHTML = `<b>${Site.t(best.t === 'l' ? {zh:'直播', en:'Live'} : {zh:'视频', en:'Video'})}</b> ${Site.t({zh:'曝光', en:'exposure'})} ${fmtK(best.x)} · ${Site.t({zh:'转化', en:'conversion'})} ${best.y.toFixed(1)}%` + (best.hot ? ` · <em>${Site.t({zh:'高转化供给', en:'high-converting supply'})}</em>` : '');
    const fr = fig.getBoundingClientRect(); tip.style.left = Math.min(fr.width - 260, Math.max(8, e.clientX - fr.left + 14)) + 'px'; tip.style.top = (e.clientY - fr.top - 44) + 'px';
  });
  sc.addEventListener('pointerleave', () => { tip.hidden = true; const ring = sc.querySelector('.hx-focus'); ring && ring.setAttribute('cx', -20); });

  /* 2 · who the impressions reach, by exposure band */
  const BANDS = [{l:'1K–5K', m:[.42, .36, .22]}, {l:'5K–20K', m:[.33, .37, .30]}, {l:'20K–100K', m:[.24, .36, .40]}, {l:'100K–500K', m:[.16, .32, .52]}, {l:'500K+', m:[.10, .27, .63]}];
  const CVR = [8, 2.5, .4];
  let grown = false; const it = document.getElementById('ch-intent');
  C.svg(it, (w, P) => {
    const H = 280, m = {l:40, r:40, t:52, b:34}, iw = w - m.l - m.r, ih = H - m.t - m.b, bw = Math.min(54, iw/5*.56);
    const cols = [P.c, C.mix(P.c, '#ffffff', .55), P.n2];
    let s = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="${Site.t({zh:'各曝光段的人群构成与转化率，示意数据', en:'Audience mix and conversion by exposure band, illustrative'})}">`;
    const leg = [{zh:'高意图', en:'high intent'}, {zh:'中', en:'mid'}, {zh:'低意图', en:'low intent'}];
    let lx = m.l; leg.forEach((g, i) => { s += `<rect x="${lx}" y="6" width="10" height="10" fill="${cols[i]}"/>` + txt(lx + 14, 15, Site.t(g), {size:12, fill:P.ink2}); lx += 14 + Site.t(g).length*(Site.t(g).charCodeAt(0) > 255 ? 13 : 7) + 14; });
    const pts2 = [];
    BANDS.forEach((b, i) => {
      const cx = m.l + iw*(i + .5)/5; let y = m.t + ih;
      b.m.forEach((v, k) => { const h = v*ih*(grown ? 1 : 0); y -= h; s += `<rect class="ib" x="${(cx - bw/2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" fill="${cols[k]}" style="transition:all .7s ${i*.08}s"/>`; });
      s += txt(cx, H - 12, w < 460 ? b.l.split('–')[0] + (i === 4 ? '' : '+') : b.l, {anchor:'middle', size:11, fill:P.ink3});
      const cv = b.m.reduce((a, v, k) => a + v*CVR[k], 0); pts2.push([cx, m.t + ih - cv/4*ih, cv]);
    });
    s += `<path d="${pts2.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ')}" fill="none" stroke="${P.ink}" stroke-width="2" stroke-dasharray="${grown ? 'none' : '0 999'}"/>`;
    pts2.forEach(p => { s += `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${P.paper}" stroke="${P.ink}" stroke-width="2"/>` + txt(p[0] + 7, p[1] - 7, p[2].toFixed(1) + '%', {size:12, fill:P.ink, weight:600}); });
    s += `<line x1="${w - 64}" x2="${w - 48}" y1="11" y2="11" stroke="${P.ink}" stroke-width="2"/><circle cx="${w - 56}" cy="11" r="3" fill="${P.paper}" stroke="${P.ink}" stroke-width="1.6"/>` + txt(w - 4, 15, Site.t({zh:'转化率', en:'conv.'}), {anchor:'end', size:12, fill:P.ink2});
    return s + '</svg>';
  });
  new IntersectionObserver((es, io) => { if (!es[0].isIntersecting) return; io.disconnect(); setTimeout(() => { grown = true; it.__draw(); }, reduce ? 0 : 150); }, {threshold:.4}).observe(it);

  /* 3 · candidate supply: ranking stays, the pool changes */
  const sp = document.getElementById('ch-supply'), rng = document.getElementById('sup-r'), out = sp.parentNode.querySelector('output');
  const pool = share => { let sd = 7; const r = () => (sd = (sd*16807) % 2147483647)/2147483647;
    return Array.from({length:40}, (_, i) => { const hi = r() < share/100; const cvr = hi ? 5 + r()*3 : .5 + r()*2.5; const score = cvr*.35 + r()*3.2 + (hi ? .4 : 0); return {cvr, score, hi}; }); };
  let cur = pool(10); const meanOf = pl => pl.slice().sort((a, b) => b.score - a.score).slice(0, 8).reduce((a, c) => a + c.cvr, 0)/8; const base = meanOf(pool(5));
  C.svg(sp, (w, P) => {
    const H = 190, cols = 10, gap = 6, sz = Math.min(22, (w - 150 - gap*(cols - 1))/cols);
    const sorted = cur.slice().sort((a, b) => b.score - a.score), pick = new Set(sorted.slice(0, 8));
    const mean = sorted.slice(0, 8).reduce((a, c) => a + c.cvr, 0)/8;
    let s = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="${Site.t({zh:'候选池与排序结果，示意数据', en:'Candidate pool and ranking output, illustrative'})}">`;
    sorted.forEach((c, i) => { const r = Math.floor(i/cols), k = i % cols, x = k*(sz + gap), y = 10 + r*(sz + gap);
      const t = Math.min(1, c.cvr/8), fill = C.mix(P.c, '#ffffff', 1 - (.15 + .85*t));
      s += `<rect x="${x}" y="${y}" width="${sz}" height="${sz}" rx="4" fill="${fill}" stroke="${pick.has(c) ? P.ink : 'none'}" stroke-width="2" style="transition:fill .4s"/>`; });
    const gx = cols*(sz + gap) + 20;
    s += txt(gx, 26, Site.t({zh:'排序选出的 8 条', en:'Top 8 picked'}), {size:12, fill:P.ink3}) + txt(gx, 26 + 15, Site.t({zh:'平均转化率', en:'average conversion'}), {size:12, fill:P.ink3});
    s += txt(gx, 84, mean.toFixed(1) + '%', {size:34, serif:1, fill:P.cInk});
    const bh = 70, bx = gx + 4, by = 100; s += `<rect x="${bx}" y="${by}" width="18" height="${bh}" fill="${P.grid}"/><rect x="${bx}" y="${by + bh - Math.min(1, mean/6)*bh}" width="18" height="${Math.min(1, mean/6)*bh}" fill="${P.c}" style="transition:all .4s"/>`;
    const byB = by + bh - Math.min(1, base/6)*bh; s += `<line x1="${bx - 4}" x2="${bx + 22}" y1="${byB}" y2="${byB}" stroke="${P.ink}" stroke-width="1.5" stroke-dasharray="3 2"/>` + txt(bx + 28, byB + 4, Site.t({zh:`供给 5% 时 ${base.toFixed(1)}%`, en:`at 5%: ${base.toFixed(1)}%`}), {size:11, fill:P.ink2});
    s += txt(gx, H - 4, Site.t({zh:'黑框为被选中的候选', en:'outlined: picked'}), {size:11, fill:P.ink3});
    return s + '</svg>';
  });
  rng.addEventListener('input', () => { out.textContent = rng.value + '%'; cur = pool(+rng.value); sp.__draw(); });

  /* 4 · triage quadrant, linked to the two examples */
  const qd = document.getElementById('ch-quad'), tri = document.getElementById('triage');
  let sd2 = 23; const r2 = () => (sd2 = (sd2*16807) % 2147483647)/2147483647;
  const QP = [];
  for (let i = 0; i < 90; i++){ const k = i < 38 ? 'mis' : i < 70 ? 'weak' : 'mid';
    const lx = k === 'mis' ? .55 + r2()*.35 : k === 'weak' ? r2()*.32 : .3 + r2()*.3, y = k === 'mis' ? 2.4 + r2()*2.6 : k === 'weak' ? .4 + r2()*1.6 : 1.6 + r2()*1.6;
    QP.push({lx, y, k}); }
  const EX = {mis:{lx:.8, y:3.6}, weak:{lx:.12, y:1.0}};
  let active = 'mis';
  C.svg(qd, (w, P) => {
    const H = 240, m = {l:42, r:12, t:14, b:34}, iw = w - m.l - m.r, ih = H - m.t - m.b;
    const X = v => m.l + v*iw, Y = v => m.t + ih - v/5.5*ih, cx = X(.45), cy = Y(2.0);
    let s = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="${Site.t({zh:'分流象限图，示意数据', en:'Triage quadrant, illustrative'})}">`;
    s += `<rect x="${cx}" y="${m.t}" width="${X(1) - cx}" height="${cy - m.t}" fill="${active === 'mis' ? C.mix(P.c, '#ffffff', .82) : 'transparent'}" style="transition:fill .4s"/>`;
    s += `<rect x="${m.l}" y="${cy}" width="${cx - m.l}" height="${m.t + ih - cy}" fill="${active === 'weak' ? C.mix(P.c, '#ffffff', .82) : 'transparent'}" style="transition:fill .4s"/>`;
    s += `<line x1="${cx}" x2="${cx}" y1="${m.t}" y2="${m.t + ih}" stroke="${P.ink3}" stroke-dasharray="4 4"/><line x1="${m.l}" x2="${X(1)}" y1="${cy}" y2="${cy}" stroke="${P.ink3}" stroke-dasharray="4 4"/>`;
    s += `<line x1="${m.l}" x2="${X(1)}" y1="${m.t + ih}" y2="${m.t + ih}" stroke="${P.rule}"/><line x1="${m.l}" x2="${m.l}" y1="${m.t}" y2="${m.t + ih}" stroke="${P.rule}"/>`;
    QP.forEach(p => { const on = p.k === active; s += `<circle cx="${X(p.lx).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${on ? 3.6 : 2.6}" fill="${on ? P.c : P.n2}" opacity="${on ? .95 : .8}" style="transition:all .4s"/>`; });
    const e = EX[active]; s += `<circle cx="${X(e.lx)}" cy="${Y(e.y)}" r="8" fill="none" stroke="${P.ink}" stroke-width="2"/>` + txt(X(e.lx) + 12, Y(e.y) + 4, Site.t(active === 'mis' ? {zh:'例 A', en:'Ex. A'} : {zh:'例 B', en:'Ex. B'}), {size:13, fill:P.ink, weight:600});
    s += txt(X(1) - 4, m.t + 14, Site.t({zh:'受众错配', en:'Audience mismatch'}), {anchor:'end', size:13, fill:active === 'mis' ? P.cInk : P.ink3, weight:600});
    s += txt(m.l + 6, m.t + ih - 8, Site.t({zh:'商品吸引力不足', en:'Less attractive product'}), {size:13, fill:active === 'weak' ? P.cInk : P.ink3, weight:600});
    s += txt(X(1), H - 6, Site.t({zh:'商品卡展示 ÷ 精排输出 →', en:'card shows ÷ ranking output →'}), {anchor:'end', size:12, fill:P.ink3});
    s += txt(m.l - 8, m.t + 10, Site.t({zh:'转化预估', en:'pred. CVR'}), {anchor:'end', size:11, fill:P.ink3});
    return s + '</svg>';
  });
  tri.addEventListener('click', e => { const b = e.target.closest('[data-path]'); if (b && b.tagName === 'BUTTON'){ active = b.dataset.path; qd.__draw(); } });
  tri.querySelectorAll('.t-br').forEach(br => br.addEventListener('pointerenter', () => { active = br.dataset.path; qd.__draw(); }));
}

function go(){ arch(); accuracy(); myths(); triage(); hxCharts(); }
document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go();
})();
