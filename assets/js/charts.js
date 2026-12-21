/* =====================================================================
   charts.js — small report-style SVG charts.  Load after site.js:
     <script src="../assets/js/site.js" defer></script>
     <script src="../assets/js/charts.js" defer></script>
   Every function takes (element, options), draws into the element, and
   redraws itself on resize and on 中/EN switch.  Text can be a string or
   {zh:'…', en:'…'}.  Colours come from the element's CSS: --c (project),
   --up, --down; so put the chart inside a .p1–.p4 page/section.
   Colour keys you can pass: 'c' project, 'c2' light project, 'n' neutral grey,
   'n2' light grey, 'up', 'down', 'ink', or any '#hex'.

   Charts.kpis(el, [{label, value, note, delta:{text, dir:'up'|'down'}, neutral}])
   Charts.bar(el, {data:[{label, value, color, note}], fmt, height, yMax, yTicks})
   Charts.combo(el, {labels, bars:[{name, values, color}], line:{name, values, fmt}, fmt, height})
   Charts.waterfall(el, {items:[{label, value, total:true}], fmt, height})
       first and total items are drawn as full bars, the rest as +/- steps (green up, red down)
   Charts.donut(el, {data:[{label, value, color}], center:{value, label}, fmt})
   Charts.hbar(el, {data:[{label, value, color, highlight}], fmt, domain:[min,max], labelW})
       negative values are drawn to the left of a zero line
   Charts.funnel(el, {layers:[{label, n, pr, med}], stuck, fmt})
       rows: layer, count (log bar), pass rate vs median (dot vs tick)
   Charts.scatter(el, {points:[[x,y]], x:{label, fmt, log, domain}, y:{label, fmt, max}, trend:'log'|'linear', highlight:(p,i)=>bool, height})
   Charts.lanes(el, {from, to, ticks:[{at, label}], lanes:[{label, items:[{from, to, label, short, color}]}], narrow:{from, to, ticks}})
       a small gantt; dates are plain numbers (e.g. 2025.25 for April 2025); `narrow` zooms in on phones
   Charts.dots(el, {domain:[a,b], ticks:[…], rows:[{label, values:[…], arrow:true}], fmt})
       before → after on one axis
   Charts.svg(el, w => '<svg…>') draws any custom figure with the same redraw rules.
   ===================================================================== */
(function(){
'use strict';
const NS = 'http://www.w3.org/2000/svg';
const S = window.Site || {lang:() => 'zh', t: o => (o && o.zh) || o, onLang(){}};
const T = o => S.t(o);
const f1 = n => Math.round(n*10)/10;
const esc = s => String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const css = (el, name, fb) => (getComputedStyle(el).getPropertyValue(name) || '').trim() || fb;

function mix(a, b, t){
  const p = h => { h = h.replace('#',''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v)*t).toString(16).padStart(2,'0')).join('');
}
function palette(el){
  const c = css(el, '--c', '#3F4C58'), paper = '#EEF2F3';
  return {c, c2: c.startsWith('#') ? mix(c, '#ffffff', .52) : c, cInk: css(el, '--c-ink', c),
    n:'#8F9BA6', n2:'#C3CCD2', up: css(el, '--up', '#2f7a52'), down: css(el, '--down', '#b5473a'),
    ink:'#15202B', ink2:'#3F4C58', ink3:'#56626E', rule:'#C3CCD2', grid:'#D7DEE2', paper};
}
const col = (P, k) => !k ? P.c : (k[0] === '#' ? k : (P[k] || k));

/* ---------- registry: redraw on resize and on language change ---------- */
const reg = new Set();
let ro = null;
function mount(el, draw){
  el.__draw = draw; reg.add(el);
  if (!ro && 'ResizeObserver' in window){ ro = new ResizeObserver(es => es.forEach(e => { const w = Math.round(e.contentRect.width); if (w && w !== e.target.__w){ e.target.__w = w; e.target.__draw(); } })); }
  if (ro) ro.observe(el);
  el.__w = Math.round(el.clientWidth);
  if (el.__w) draw();   // width 0 (hidden): ResizeObserver draws once it gets a width
}
const redrawAll = () => reg.forEach(el => { if (el.clientWidth) el.__draw(); });
window.addEventListener('langchange', redrawAll);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(redrawAll);

const svgOpen = (w, h, label) => `<svg width="${f1(w)}" height="${f1(h)}" viewBox="0 0 ${f1(w)} ${f1(h)}" xmlns="${NS}" role="img"${label ? ` aria-label="${esc(T(label))}"` : ' aria-hidden="true"'}>`;
function txt(x, y, s, o = {}){
  return `<text x="${f1(x)}" y="${f1(y)}" font-size="${o.size || 12}" text-anchor="${o.anchor || 'start'}"${o.fill ? ` fill="${o.fill}"` : ''}${o.weight ? ` font-weight="${o.weight}"` : ''}${o.serif ? ' font-family="Newsreader Variable, Songti SC, serif"' : ''}${o.cls ? ` class="${o.cls}"` : ''} style="font-variant-numeric:tabular-nums">${esc(s)}</text>`;
}
function legend(items, P){
  return '<div class="ch-legend">' + items.map(i => `<span><i class="${i.line ? 'line' : ''}" style="background:${col(P, i.color)}"></i>${esc(T(i.name))}</span>`).join('') + '</div>';
}
function niceMax(v){ if (v <= 0) return 1; const e = Math.pow(10, Math.floor(Math.log10(v))), m = v/e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10)*e; }
const defFmt = v => (Math.abs(v) >= 1000 ? v.toLocaleString('en-US') : String(+v.toFixed(2)));

/* ---------- KPI cards ---------- */
function kpis(el, items){
  mount(el, () => {
    el.classList.add('kpis');
    el.innerHTML = items.map(k => `<div class="kpi"><p class="kpi-l">${esc(T(k.label))}</p><p class="kpi-v${k.neutral ? ' neutral' : ''}">${esc(T(k.value))}</p>` +
      (k.delta ? `<p class="kpi-n"><span class="${k.delta.dir === 'down' ? 'down' : 'up'}">${esc(T(k.delta.text))}</span> ${esc(T(k.note || ''))}</p>` : (k.note ? `<p class="kpi-n">${esc(T(k.note))}</p>` : '')) + '</div>').join('');
  });
}

/* ---------- vertical bars ---------- */
function bar(el, o){
  mount(el, () => {
    const P = palette(el), W = el.clientWidth, H = o.height || 240, fmt = o.fmt || defFmt;
    const m = {l:o.yAxis === false ? 8 : 44, r:8, t:22, b:o.xLabelH || 34};
    const max = o.yMax || niceMax(Math.max(...o.data.map(d => d.value))*1.05);
    const iw = W - m.l - m.r, ih = H - m.t - m.b, n = o.data.length, bw = Math.min(56, iw/n*.56);
    let s = svgOpen(W, H, o.title);
    const ticks = o.yTicks || 4;
    for (let i = 0; i <= ticks; i++){ const v = max*i/ticks, y = m.t + ih - ih*v/max;
      s += `<line x1="${m.l}" x2="${W - m.r}" y1="${f1(y)}" y2="${f1(y)}" stroke="${i ? P.grid : P.ink3}" stroke-width="${i ? 1 : 1}"/>`;
      if (o.yAxis !== false) s += txt(m.l - 8, y + 4, (o.yFmt || fmt)(v), {anchor:'end', fill:P.ink3}); }
    o.data.forEach((d, i) => { const cx = m.l + iw*(i + .5)/n, h = ih*d.value/max, y = m.t + ih - h;
      s += `<rect x="${f1(cx - bw/2)}" y="${f1(y)}" width="${f1(bw)}" height="${f1(Math.max(h, 1))}" fill="${col(P, d.color)}"/>`;
      s += txt(cx, y - 7, (d.valueLabel != null ? T(d.valueLabel) : fmt(d.value)), {anchor:'middle', fill:P.ink, size:12, weight:600});
      s += txt(cx, m.t + ih + 18, T(d.label), {anchor:'middle', fill:P.ink2, size:12});
      if (d.note) s += txt(cx, m.t + ih + 32, T(d.note), {anchor:'middle', fill:P.ink3, size:12}); });
    el.innerHTML = (o.legend ? legend(o.legend, P) : '') + s + '</svg>';
  });
}

/* ---------- bars + line on a second axis ---------- */
function combo(el, o){
  mount(el, () => {
    const P = palette(el), W = el.clientWidth, H = o.height || 260, fmt = o.fmt || defFmt, lf = (o.line && o.line.fmt) || defFmt;
    const m = {l:48, r:o.line ? 40 : 8, t:16, b:30}, iw = W - m.l - m.r, ih = H - m.t - m.b, n = o.labels.length;
    const max = o.yMax || niceMax(Math.max(...o.bars.flatMap(b => b.values))*1.05);
    const lmax = o.line ? (o.line.max || niceMax(Math.max(...o.line.values)*1.1)) : 1;
    const nb = o.bars.length, gw = iw/n, bw = Math.min(22, gw*.62/nb);
    let s = svgOpen(W, H, o.title);
    for (let i = 0; i <= 4; i++){ const y = m.t + ih - ih*i/4;
      s += `<line x1="${m.l}" x2="${W - m.r}" y1="${f1(y)}" y2="${f1(y)}" stroke="${i ? P.grid : P.ink3}"/>`;
      s += txt(m.l - 8, y + 4, fmt(max*i/4), {anchor:'end', fill:P.ink3});
      if (o.line) s += txt(W - m.r + 8, y + 4, lf(lmax*i/4), {fill:P.ink3}); }
    o.labels.forEach((lb, i) => { const gx = m.l + gw*i + gw/2;
      o.bars.forEach((b, j) => { const v = b.values[i], h = ih*v/max, x = gx - nb*bw/2 - (nb - 1)*1 + j*(bw + 2);
        s += `<rect x="${f1(x)}" y="${f1(m.t + ih - h)}" width="${f1(bw)}" height="${f1(Math.max(h, .8))}" fill="${col(P, b.color)}"/>`; });
      s += txt(gx, H - 10, T(lb), {anchor:'middle', fill:P.ink2}); });
    if (o.line){
      const pts = o.line.values.map((v, i) => [m.l + gw*i + gw/2, m.t + ih - ih*v/lmax]);
      let d = 'M' + pts.map(p => f1(p[0]) + ',' + f1(p[1])).join('L');
      if (pts.length > 2){ d = `M${f1(pts[0][0])},${f1(pts[0][1])}`; for (let i = 0; i < pts.length - 1; i++){ const p0 = pts[Math.max(0, i-1)], p1 = pts[i], p2 = pts[i+1], p3 = pts[Math.min(pts.length-1, i+2)];
        d += `C${f1(p1[0] + (p2[0]-p0[0])/6)},${f1(p1[1] + (p2[1]-p0[1])/6)} ${f1(p2[0] - (p3[0]-p1[0])/6)},${f1(p2[1] - (p3[1]-p1[1])/6)} ${f1(p2[0])},${f1(p2[1])}`; } }
      const lc = col(P, o.line.color || 'ink');
      s += `<path d="${d}" fill="none" stroke="${lc}" stroke-width="1.8"/>` + pts.map(p => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="3.2" fill="${P.paper}" stroke="${lc}" stroke-width="1.5"/>`).join('');
    }
    const lg = o.bars.map(b => ({name:b.name, color:b.color})).concat(o.line ? [{name:o.line.name, color:o.line.color || 'ink', line:1}] : []);
    el.innerHTML = legend(lg, P) + s + '</svg>';
  });
}

/* ---------- waterfall ---------- */
function waterfall(el, o){
  mount(el, () => {
    const P = palette(el), W = el.clientWidth, H = o.height || 260, fmt = o.fmt || defFmt;
    const narrow = W < 420, m = {l:narrow ? 40 : 48, r:6, t:22, b:narrow ? 44 : 34}, iw = W - m.l - m.r, ih = H - m.t - m.b, n = o.items.length;
    let run = 0; const segs = o.items.map((it, i) => { if (i === 0 || it.total){ const v = it.total && it.value == null ? run : it.value; run = v; return {it, a:0, b:v, total:true}; }
      const a = run; run += it.value; return {it, a, b:run, total:false}; });
    const max = o.yMax || niceMax(Math.max(...segs.map(s => Math.max(s.a, s.b)))*1.08);
    const gw = iw/n, bw = Math.min(54, gw*.58), Y = v => m.t + ih - ih*v/max;
    let s = svgOpen(W, H, o.title);
    for (let i = 0; i <= 4; i++){ const y = Y(max*i/4); s += `<line x1="${m.l}" x2="${W - m.r}" y1="${f1(y)}" y2="${f1(y)}" stroke="${i ? P.grid : P.ink3}"/>` + txt(m.l - 6, y + 4, fmt(max*i/4), {anchor:'end', fill:P.ink3}); }
    segs.forEach((g, i) => { const cx = m.l + gw*(i + .5), y0 = Y(Math.max(g.a, g.b)), y1 = Y(Math.min(g.a, g.b));
      const c = g.total ? P.c : (g.b >= g.a ? P.up : P.down);
      s += `<rect x="${f1(cx - bw/2)}" y="${f1(y0)}" width="${f1(bw)}" height="${f1(Math.max(1.5, y1 - y0))}" fill="${c}"/>`;
      if (i < segs.length - 1){ const ny = Y(g.b); s += `<line x1="${f1(cx + bw/2)}" x2="${f1(cx + gw - bw/2)}" y1="${f1(ny)}" y2="${f1(ny)}" stroke="${P.ink3}" stroke-dasharray="2 3"/>`; }
      const v = g.total ? fmt(g.b) : (g.it.value >= 0 ? '+' : '−') + fmt(Math.abs(g.it.value));
      s += txt(cx, y0 - 7, v, {anchor:'middle', size:12, weight:600, fill:g.total ? P.ink : c});
      const lab = T(g.it.label);
      if (narrow && lab.length > 5){ const k = Math.ceil(lab.length/2); s += txt(cx, H - 26, lab.slice(0, k), {anchor:'middle', fill:P.ink2}) + txt(cx, H - 11, lab.slice(k), {anchor:'middle', fill:P.ink2}); }
      else s += txt(cx, H - 12, lab, {anchor:'middle', fill:P.ink2}); });
    el.innerHTML = s + '</svg>';
  });
}

/* ---------- donut ---------- */
function donut(el, o){
  mount(el, () => {
    const P = palette(el), W = el.clientWidth, fmt = o.fmt || (v => v + '%');
    const side = W >= 380, D = Math.min(side ? W*.46 : W*.62, 220), H = side ? Math.max(D + 24, o.data.length*30 + 20) : D + 24 + o.data.length*26;
    const cx = side ? D/2 + 6 : W/2, cy = side ? H/2 : D/2 + 10, R = D/2, r = R*.6;
    const tot = o.data.reduce((a, d) => a + d.value, 0);
    let a0 = -Math.PI/2, s = svgOpen(W, H, o.title);
    o.data.forEach((d, i) => { const a1 = a0 + d.value/tot*Math.PI*2, big = a1 - a0 > Math.PI ? 1 : 0;
      const p = (a, rr) => [cx + rr*Math.cos(a), cy + rr*Math.sin(a)];
      const [x0, y0] = p(a0, R), [x1, y1] = p(a1, R), [x2, y2] = p(a1, r), [x3, y3] = p(a0, r);
      s += `<path d="M${f1(x0)},${f1(y0)}A${R},${R} 0 ${big} 1 ${f1(x1)},${f1(y1)}L${f1(x2)},${f1(y2)}A${r},${r} 0 ${big} 0 ${f1(x3)},${f1(y3)}Z" fill="${col(P, d.color || ['c','c2','n'][i] )}" stroke="${P.paper}" stroke-width="1.5"/>`;
      a0 = a1; });
    if (o.center){ s += txt(cx, cy + 4, T(o.center.value), {anchor:'middle', size:22, serif:1, fill:P.ink}) + txt(cx, cy + 22, T(o.center.label || ''), {anchor:'middle', size:12, fill:P.ink3}); }
    const lx = side ? D + 34 : 12, ly0 = side ? cy - (o.data.length - 1)*15 : D + 34;
    o.data.forEach((d, i) => { const y = ly0 + i*(side ? 30 : 26);
      s += `<rect x="${lx}" y="${f1(y - 10)}" width="12" height="12" fill="${col(P, d.color || ['c','c2','n'][i])}"/>` + txt(lx + 20, y, T(d.label), {size:13, fill:P.ink2}) +
        txt(side ? W - 4 : W - 12, y, fmt(d.value), {anchor:'end', size:13, weight:600, fill:P.ink}); });
    el.innerHTML = s + '</svg>';
  });
}

/* ---------- horizontal bars (supports negatives) ---------- */
function hbar(el, o){
  mount(el, () => {
    const P = palette(el), W = el.clientWidth, fmt = o.fmt || defFmt, rowH = o.rowH || 34;
    const lw = o.labelW || Math.min(110, W*.28), vw = 64, H = o.data.length*rowH + 8 + (o.axis ? 22 : 0);
    const vals = o.data.map(d => d.value), lo = o.domain ? o.domain[0] : Math.min(0, ...vals), hi = o.domain ? o.domain[1] : niceMax(Math.max(...vals));
    const x0 = lw + 8, x1 = W - vw, X = v => x0 + (v - lo)/(hi - lo)*(x1 - x0), z = X(0);
    let s = svgOpen(W, H, o.title);
    o.data.forEach((d, i) => { const y = 4 + i*rowH, bh = Math.min(16, rowH*.5), a = X(Math.min(0, d.value)), b = X(Math.max(0, d.value));
      const c = d.color ? col(P, d.color) : (d.highlight ? P.c : (d.value < 0 ? P.n2 : P.n));
      s += txt(lw, y + rowH/2 + 4, T(d.label), {anchor:'end', size:13, fill:d.highlight ? P.ink : P.ink2, weight:d.highlight ? 600 : null});
      s += `<rect x="${f1(x0)}" y="${f1(y + rowH/2 - bh/2)}" width="${f1(x1 - x0)}" height="${f1(bh)}" fill="${P.grid}" opacity=".45"/>`;
      s += `<rect x="${f1(a)}" y="${f1(y + rowH/2 - bh/2)}" width="${f1(Math.max(1.5, b - a))}" height="${f1(bh)}" fill="${c}"/>`;
      s += txt(W - 2, y + rowH/2 + 4, (d.value > 0 && o.signed ? '+' : '') + fmt(d.value), {anchor:'end', size:13, weight:600, fill:d.highlight ? P.cInk : P.ink}); });
    if (lo < 0) s += `<line x1="${f1(z)}" x2="${f1(z)}" y1="0" y2="${o.data.length*rowH + 8}" stroke="${P.ink}" stroke-width="1"/>`;
    if (o.axis){ const ty = o.data.length*rowH + 24; o.axis.forEach(v => { s += txt(X(v), ty, fmt(v), {anchor:'middle', size:12, fill:P.ink3}); }); }
    el.innerHTML = s + '</svg>';
  });
}

/* ---------- funnel table: count (log) + pass rate vs median ---------- */
function funnel(el, o){
  mount(el, () => {
    const P = palette(el), W = el.clientWidth, narrow = W < 520, fmt = v => v.toLocaleString('en-US');
    const rowH = narrow ? 58 : 48, H = o.layers.length*rowH + 30;
    const c1 = narrow ? 56 : 70, c2 = narrow ? W*.5 : W*.52, lmax = Math.log10(o.layers[0].n);
    let s = svgOpen(W, H, o.title);
    s += txt(0, 14, T({zh:'层', en:'Layer'}), {size:12, fill:P.ink3}) + txt(c1, 14, T({zh:'候选量（对数）', en:'Candidates (log)'}), {size:12, fill:P.ink3}) +
      txt(c2 + 10, 14, T({zh:'通过率 vs 大盘中位数', en:'Pass rate vs median'}), {size:12, fill:P.ink3});
    const gx0 = c2 + 10, gx1 = W - 4, G = r => gx0 + clamp(r, 0, 1.2)/1.2*(gx1 - gx0);
    o.layers.forEach((L, i) => { const y = 26 + i*rowH, hit = i === o.stuck, mid = y + rowH/2;
      s += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="${i ? P.grid : P.ink}"/>`;
      if (hit) s += `<rect x="0" y="${y}" width="${W}" height="${rowH}" fill="${mix(P.c, '#ffffff', .78)}"/>`;
      s += txt(0, mid + 5, T(L.label), {size:14, weight:hit ? 600 : null, fill:hit ? P.ink : P.ink2});
      const bw = (Math.log10(L.n) - 2)/(lmax - 2)*(c2 - c1 - 84);
      s += `<rect x="${c1}" y="${f1(mid - 5)}" width="${f1(Math.max(2, bw))}" height="10" fill="${hit ? P.c : P.n}"/>`;
      s += txt(c1 + bw + 6, mid + 4, fmt(L.n), {size:12, fill:P.ink2});
      if (L.pr == null){ s += txt(gx0, mid + 4, T({zh:'起点', en:'start'}), {size:12, fill:P.ink3}); return; }
      const ratio = L.pr/L.med;
      s += `<line x1="${f1(gx0)}" x2="${f1(gx1)}" y1="${mid}" y2="${mid}" stroke="${P.grid}" stroke-width="3"/>`;
      s += `<line x1="${f1(G(1))}" x2="${f1(G(1))}" y1="${mid - 8}" y2="${mid + 8}" stroke="${P.ink}" stroke-width="1.2"/>`;
      s += `<line x1="${f1(G(1))}" x2="${f1(G(ratio))}" y1="${mid}" y2="${mid}" stroke="${hit ? P.c : P.n}" stroke-width="3"/>`;
      s += `<circle cx="${f1(G(ratio))}" cy="${mid}" r="${hit ? 6 : 4.5}" fill="${hit ? P.c : P.ink2}"/>`;
      const lab = `${L.pr.toFixed(1)}% / ${L.med.toFixed(1)}%`;
      s += txt(gx0, mid - 10, lab, {size:12, fill:hit ? P.cInk : P.ink3, weight:hit ? 600 : null}); });
    s += `<line x1="0" x2="${W}" y1="${26 + o.layers.length*rowH}" y2="${26 + o.layers.length*rowH}" stroke="${P.ink}"/>`;
    el.innerHTML = s + '</svg>';
  });
}

/* ---------- scatter with trend ---------- */
function scatter(el, o){
  mount(el, () => {
    const P = palette(el), W = el.clientWidth, H = o.height || 280, m = {l:48, r:12, t:12, b:40};
    const xs = o.points.map(p => p[0]), ys = o.points.map(p => p[1]);
    const xl = !!(o.x && o.x.log), xd = o.x && o.x.domain;
    const xa = xl ? Math.log10(xd ? xd[0] : Math.min(...xs)) : (xd ? xd[0] : 0), xb = xl ? Math.log10(xd ? xd[1] : Math.max(...xs)) : (xd ? xd[1] : niceMax(Math.max(...xs)));
    const yb = (o.y && o.y.max) || niceMax(Math.max(...ys));
    const X = v => m.l + ((xl ? Math.log10(v) : v) - xa)/(xb - xa)*(W - m.l - m.r), Y = v => m.t + (H - m.t - m.b)*(1 - v/yb);
    const xf = (o.x && o.x.fmt) || defFmt, yf = (o.y && o.y.fmt) || defFmt;
    let s = svgOpen(W, H, o.title);
    for (let i = 0; i <= 4; i++){ const v = yb*i/4; s += `<line x1="${m.l}" x2="${W - m.r}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" stroke="${i ? P.grid : P.ink3}"/>` + txt(m.l - 8, Y(v) + 4, yf(v), {anchor:'end', fill:P.ink3}); }
    const xt = xl ? [] : [0, .25, .5, .75, 1].map(k => k*xb);
    if (xl) for (let e = Math.ceil(xa - 1e-9); e <= Math.floor(xb + 1e-9); e++) xt.push(Math.pow(10, e));
    xt.forEach(v => { s += txt(X(v), H - m.b + 18, xf(v), {anchor:'middle', fill:P.ink3}); });
    s += o.points.map((p, i) => `<circle cx="${f1(X(p[0]))}" cy="${f1(Y(p[1]))}" r="2.6" fill="${o.highlight && o.highlight(p, i) ? P.c : P.n}" fill-opacity="${o.highlight && o.highlight(p, i) ? .95 : .55}"/>`).join('');
    if (o.trend){ // least squares on (log x, y)
      const tx = v => xl || o.trend === 'log' ? Math.log10(v) : v; const n = xs.length;
      const mx = xs.reduce((a, v) => a + tx(v), 0)/n, my = ys.reduce((a, v) => a + v, 0)/n;
      let num = 0, den = 0; xs.forEach((v, i) => { num += (tx(v) - mx)*(ys[i] - my); den += (tx(v) - mx)*(tx(v) - mx); });
      const k = num/den, b = my - k*mx, lo = Math.min(...xs), hi = Math.max(...xs), N = 30; let d = '';
      for (let i = 0; i <= N; i++){ const v = xl ? Math.pow(10, Math.log10(lo) + (Math.log10(hi) - Math.log10(lo))*i/N) : lo + (hi - lo)*i/N; d += (i ? 'L' : 'M') + f1(X(v)) + ',' + f1(Y(clamp(k*tx(v) + b, 0, yb))); }
      s += `<path d="${d}" fill="none" stroke="${P.c}" stroke-width="2.4"/>`;
    }
    if (o.x && o.x.label) s += txt(W - m.r, H - 6, T(o.x.label), {anchor:'end', fill:P.ink2, size:12});
    if (o.y && o.y.label) s += txt(m.l, m.t - 0 + 2, '', {});
    el.innerHTML = (o.y && o.y.label ? `<p class="ch-note">${esc(T(o.y.label))}</p>` : '') + s + '</svg>';
  });
}

/* ---------- lanes (small gantt) ---------- */
function lanes(el, o){
  mount(el, () => {
    const P = palette(el), W = el.clientWidth, narrow = W < 560, lw = narrow ? 0 : 92, laneH = narrow ? 58 : 46, top = narrow ? 18 : 6;
    const D = narrow && o.narrow ? Object.assign({}, o, o.narrow) : o;   // a phone can zoom into a shorter window
    const H = top + o.lanes.length*laneH + 26, X = v => lw + 8 + (clamp(v, D.from, D.to) - D.from)/(D.to - D.from)*(W - lw - 16);
    let s = svgOpen(W, H, o.title);
    (D.ticks || []).forEach(tk => { const x = X(tk.at); s += `<line x1="${f1(x)}" x2="${f1(x)}" y1="${top}" y2="${H - 22}" stroke="${P.grid}" stroke-dasharray="2 4"/>` + txt(x, H - 6, T(tk.label), {anchor:'middle', fill:P.ink3}); });
    o.lanes.forEach((ln, i) => { const y = top + i*laneH + (narrow ? 16 : 10);
      if (!narrow) s += txt(lw, y + 15, T(ln.label), {anchor:'end', size:13, fill:P.ink2});
      else s += txt(8, y - 4, T(ln.label), {size:12, fill:P.ink3});
      s += `<line x1="${lw + 8}" x2="${W - 8}" y1="${y + 11}" y2="${y + 11}" stroke="${P.rule}"/>`;
      ln.items.forEach(it => { const a = X(it.from), b = Math.max(X(it.to), a + 8);
        s += `<rect x="${f1(a)}" y="${y + 3}" width="${f1(b - a)}" height="16" fill="${col(P, it.color || 'ink')}"/>`;
        if (it.label){ const lab = T(narrow && it.short ? it.short : it.label), tw = lab.length*(/[\u4e00-\u9fff]/.test(lab) ? 12.5 : 6.6);
          const inside = b - a > tw + 12, xx = inside ? a + 6 : (b + tw + 8 < W ? b + 6 : a - 6);
          s += txt(xx, y + 15.5, lab, {size:12, anchor:!inside && b + tw + 8 >= W ? 'end' : 'start', fill:inside ? (it.on || '#fff') : P.ink2, weight:inside ? 600 : null}); } }); });
    el.innerHTML = s + '</svg>';
  });
}

/* ---------- dots: before → after on one axis ---------- */
function dots(el, o){
  mount(el, () => {
    const P = palette(el), W = el.clientWidth, fmt = o.fmt || (v => v.toFixed(2)), rowH = o.rowH || 30, n = o.rows.length;
    const H = 26 + n*rowH + 22, lw = o.labelW || 0, X = v => lw + 12 + (v - o.domain[0])/(o.domain[1] - o.domain[0])*(W - lw - 24), ay = 26 + n*rowH;
    let s = svgOpen(W, H, o.title);
    s += `<line x1="${lw + 12}" x2="${W - 12}" y1="${ay}" y2="${ay}" stroke="${P.ink3}"/>`;
    (o.ticks || []).forEach(v => { s += `<line x1="${f1(X(v))}" x2="${f1(X(v))}" y1="${ay - 3}" y2="${ay + 3}" stroke="${P.ink3}"/>` + txt(X(v), ay + 17, fmt(v), {anchor:'middle', fill:P.ink3}); });
    o.rows.forEach((r, i) => { const y = 22 + i*rowH + rowH/2, v = r.values;
      if (r.label) s += txt(lw, y + 4, T(r.label), {anchor:'end', size:12, fill:P.ink3});
      if (v.length > 1) s += `<line x1="${f1(X(v[0]))}" x2="${f1(X(v[v.length - 1]))}" y1="${y}" y2="${y}" stroke="${P.ink2}" stroke-width="1.2"${r.arrow ? '' : ' stroke-dasharray="2 3"'}/>`;
      if (r.arrow && v.length > 1){ const xe = X(v[v.length - 1]), dir = v[v.length - 1] < v[0] ? 1 : -1; s += `<path d="M${f1(xe + dir*9)},${y - 4}L${f1(xe + dir*3)},${y}L${f1(xe + dir*9)},${y + 4}" fill="none" stroke="${P.ink2}" stroke-width="1.2"/>`; }
      // label every dot unless they crowd; then only the first and the last, joined by an arrow-free range
      const crowded = v.some((x, k) => k && Math.abs(X(x) - X(v[k - 1])) < 36);
      v.forEach((x, k) => { const last = k === v.length - 1;
        s += `<circle cx="${f1(X(x))}" cy="${y}" r="${last ? 6 : 5}" fill="${last ? P.c : P.paper}" stroke="${last ? P.c : P.ink2}" stroke-width="1.5"/>`; });
      if (crowded) s += txt(X(v[v.length - 1]), y - 12, v.map(fmt).join(' → '), {anchor:'end', size:12, weight:600, fill:P.cInk});
      else v.forEach((x, k) => { const last = k === v.length - 1; s += txt(X(x), y - 11, fmt(x), {anchor:'middle', size:12, weight:last ? 600 : null, fill:last ? P.cInk : P.ink3}); }); });
    el.innerHTML = s + '</svg>';
  });
}

/* ---------- custom ---------- */
function svg(el, fn){ mount(el, () => { const P = palette(el); el.innerHTML = fn(el.clientWidth, P); }); }

window.Charts = {kpis, bar, combo, waterfall, donut, hbar, funnel, scatter, lanes, dots, svg, palette, mix, txt, svgOpen, esc};
})();
