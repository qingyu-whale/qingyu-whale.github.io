/* =====================================================================
   starmap.js — the home-page "experience map" (ported from design-demos/dir-2).
   Time runs left → right (bottom → top on phones), the four kinds of work sit
   on four bands; every result is one hand-drawn glyph.  The plane can be dragged
   a few degrees; hover / tap a glyph to read the number, click a glyph or a
   project label to open that project.  Labels avoid each other, the glyphs, the
   axis text and the edges of the canvas.
   Markup:  <div class="map" id="map"><svg class="map-svg"></svg><div class="tip"></div><p class="map-note">…</p></div>
   Also exposes window.Glyph.mark(spec) for small inline glyphs (legend).
   ===================================================================== */
(function(){
'use strict';
const Site = window.Site;
const L = o => Site.t(o);
const NS = 'http://www.w3.org/2000/svg', TAU = Math.PI*2;
const INK = '#15202B', PAPER = '#EEF2F3';
const COL = {p1:'#e39a1e', p2:'#1e5b45', p3:'#2247c2', p4:'#a8432c', ink:INK};
let UID = 0;
const f1 = n => Math.round(n*10)/10;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function hash(s){ let h = 2166136261; for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 100000 + 1; }
function rng(seed){ let s = (seed*2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s/4294967296; }; }
function shade(hex, t = .32){ const n = parseInt(hex.slice(1), 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255, k = [0x15,0x20,0x2B];
  return '#' + [r, g, b].map((c, i) => Math.round(c + (k[i] - c)*t).toString(16).padStart(2,'0')).join(''); }

/* ---------------- glyph drawing (unchanged from dir-2) ---------------- */
function verts(shape, r){
  if (shape === 'square'){ const a = .87*r; return [[-a,-a],[a,-a],[a,a],[-a,a]]; }
  if (shape === 'triangle') return [[0,-1.5*r],[1.299*r,.75*r],[-1.299*r,.75*r]];
  if (shape === 'diamond') return [[0,-1.25*r],[1.15*r,0],[0,1.25*r],[-1.15*r,0]];
  return null;
}
function extent(shape, r){ return ({circle:[-r,r], square:[-.87*r,.87*r], diamond:[-1.25*r,1.25*r], triangle:[-1.5*r,.75*r]})[shape]; }
function widthAt(shape, r, y){
  if (shape === 'circle') return Math.abs(y) < r ? 2*Math.sqrt(r*r - y*y) : 0;
  if (shape === 'square') return Math.abs(y) <= .87*r ? 1.74*r : 0;
  if (shape === 'diamond') return Math.abs(y) <= 1.25*r ? 2.3*r*(1 - Math.abs(y)/(1.25*r)) : 0;
  const top = -1.5*r, bot = .75*r; return (y < top || y > bot) ? 0 : 2.598*r*((y - top)/(bot - top));
}
function fillTop(shape, r, f){ const [a, b] = extent(shape, r), N = 240; const ws = []; let tot = 0;
  for (let i = 0; i < N; i++){ const w = widthAt(shape, r, a + (i + .5)*(b - a)/N); ws.push(w); tot += w; }
  let acc = 0; for (let i = N - 1; i >= 0; i--){ acc += ws[i]; if (acc >= f*tot) return a + i*(b - a)/N; } return a; }
function perim(shape, r){
  if (shape === 'circle') return {f: u => [r*Math.cos(u*TAU - TAU/4), r*Math.sin(u*TAU - TAU/4)], corners: []};
  const V = verts(shape, r), n = V.length, Ls = []; let tot = 0;
  for (let i = 0; i < n; i++){ const a = V[i], b = V[(i+1)%n]; const l = Math.hypot(b[0]-a[0], b[1]-a[1]); Ls.push(l); tot += l; }
  const cum = [0]; for (let i = 0; i < n; i++) cum.push(cum[i] + Ls[i]/tot);
  return {corners: cum.slice(0, n), f: u => { u = ((u % 1) + 1) % 1; let i = 0; while (i < n - 1 && u > cum[i+1]) i++;
    const t = (u - cum[i])/(Ls[i]/tot), a = V[i], b = V[(i+1)%n]; return [a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t]; }};
}
function smooth(pts, closed){
  const n = pts.length; const g = i => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
  let d = `M${f1(pts[0][0])},${f1(pts[0][1])}`; const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++){ const p0 = g(i-1), p1 = g(i), p2 = g(i+1), p3 = g(i+2);
    d += `C${f1(p1[0] + (p2[0]-p0[0])/6)},${f1(p1[1] + (p2[1]-p0[1])/6)} ${f1(p2[0] - (p3[0]-p1[0])/6)},${f1(p2[1] - (p3[1]-p1[1])/6)} ${f1(p2[0])},${f1(p2[1])}`; }
  return closed ? d + 'Z' : d;
}
function shapePath(shape, r, seed, o = {}){
  const R = rng(seed), P = perim(shape, r);
  const a1 = R()*TAU, a2 = R()*TAU, k = 2 + Math.floor(R()*2);
  const amp = o.amp != null ? o.amp : .018;
  const nz = th => .6*Math.sin(k*th + a1) + .4*Math.sin((k+3)*th + a2);
  const open = !!o.open, over = o.over != null ? o.over : .045, drift = open ? (o.drift != null ? o.drift : .02) : 0;
  const u0 = (open || shape === 'circle') ? R() : 0, span = open ? 1 + over : 1;
  const N = o.N || (shape === 'circle' ? 30 : 36);
  let us = []; for (let i = 0; i < N; i++) us.push(i/N*span); if (open) us.push(span);
  const cs = [];
  P.corners.forEach(c => { let cc = c - u0; while (cc < 0) cc += 1; for (let m = cc; m <= span + 1e-9; m += 1) cs.push(m); });
  us = us.filter(u => !cs.some(c => Math.abs(c - u) < .012)).concat(cs).sort((a, b) => a - b);
  const pts = [];
  us.forEach(u => { const p = P.f(u0 + u); const th = Math.atan2(p[1], p[0]); const s = 1 + amp*nz(th) + drift*(u/span - .5);
    const q = [p[0]*s, p[1]*s]; pts.push(q); if (cs.some(c => Math.abs(c - u) < 1e-9)) pts.push(q.slice()); });
  return smooth(pts, !open);
}
function glyph(o){
  const shape = o.shape || 'circle', r = o.r || 10, seed = o.seed || 7;
  const col = COL[o.color] || o.color || INK;
  const gap = o.gap || Math.max(2.6, r*.22);
  let s = '';
  if (o.ghost) s += `<path d="${shapePath(shape, o.ghost, seed + 5, {open:true, amp:.014, over:.03})}" class="g-ghost"/>`;
  const body = shapePath(shape, r, seed);
  if (o.hollow){
    s += `<path d="${shapePath(shape, r, seed + 3, {open:true})}" fill="none" stroke="${col === INK ? INK : shade(col)}" stroke-width="${o.sw || 1.3}" stroke-linecap="round"${o.dash ? ' stroke-dasharray="3 3"' : ''}/>`;
  } else {
    if (o.fill != null && o.fill < 1){
      const id = 'q' + (++UID), yt = fillTop(shape, r, o.fill);
      s += `<path d="${body}" fill="${col}" fill-opacity=".16"/>`;
      s += `<clipPath id="${id}"><rect x="${f1(-3*r)}" y="${f1(yt)}" width="${f1(6*r)}" height="${f1(4*r)}"/></clipPath>`;
      s += `<path d="${body}" fill="${col}" class="g-fill" clip-path="url(#${id})"/>`;
    } else s += `<path d="${body}" fill="${col}" class="g-fill"${o.soft ? ' fill-opacity=".45"' : ''}/>`;
    if (o.strata){ const id = 'q' + (++UID), [a, b] = extent(shape, r); s += `<clipPath id="${id}"><path d="${body}"/></clipPath><g clip-path="url(#${id})">`;
      for (let i = 1; i < o.strata; i++){ const y = a + (b - a)*i/o.strata; s += `<line x1="${f1(-2*r)}" x2="${f1(2*r)}" y1="${f1(y)}" y2="${f1(y)}" class="${o.fill != null ? 'g-strata-i' : 'g-strata'}"/>`; }
      s += '</g>'; }
    s += `<path d="${shapePath(shape, r, seed + 3, {open:true})}" fill="none" stroke="${shade(col, .38)}" stroke-width="${o.sw || 1.1}" stroke-linecap="round"/>`;
  }
  if (o.twin) s += `<path d="${shapePath(shape, r*1.015, seed + 9, {open:true})}" transform="translate(${f1(r*.1)},${f1(-r*.07)})" fill="none" stroke="${INK}" stroke-width="1" stroke-linecap="round"/>`;
  const n = o.rings || 0;
  for (let i = 0; i < n; i++)
    s += `<path d="${shapePath(shape, r + gap*(i+1), seed + 11 + i*7, {open:true})}" fill="none" stroke="${o.ringColor ? shade(col, .12) : INK}" stroke-width="${o.ringColor ? 1.4 : 1.05}" stroke-opacity="${o.ringColor ? .95 : .8}" stroke-linecap="round"/>`;
  return s;
}
/* small glyph for legends: spec = "shape color [hollow] [rings=n] [r=.7] [fill=.42] [ghost]" */
function mark(spec, px = 18){
  const parts = spec.split(' '); const o = {shape:parts[0], color:parts[1], seed:hash(spec)}; let rk = 1;
  parts.slice(2).forEach(tk => { const [k, v] = tk.split('='); if (k === 'hollow') o.hollow = 1; else if (k === 'rings') o.rings = +v; else if (k === 'fill') o.fill = +v; else if (k === 'r') rk = +v; else if (k === 'ghost') o.ghostK = 1; });
  const half = px/2;
  let r = (o.shape === 'triangle' ? half*.5 : o.shape === 'diamond' ? half*.6 : half*.66)*rk;
  if (o.rings){ o.gap = 2.2; r = Math.min(r, half - o.rings*2.4 - 1.5); }
  if (o.ghostK){ o.ghost = half*.84; r = o.ghost*Math.sqrt(.33/.54); }
  o.r = r; o.sw = 1.2;
  return `<svg viewBox="${-half} ${-half} ${px} ${px}" xmlns="${NS}" aria-hidden="true">${glyph(o)}</svg>`;
}
function renderMarks(scope){ (scope || document).querySelectorAll('.mk[data-mk]').forEach(el => { el.innerHTML = mark(el.dataset.mk, el.classList.contains('lg') ? 28 : 18); }); }
window.Glyph = {glyph, mark, renderMarks};

/* ---------------- data: numbers only from content-v2 ---------------- */
const CL = {
  mt:{p:'p4', slug:'ads-and-shelf',      name:{zh:'美团 小象超市', en:'Meituan grocery'},  per:'2025.03–07'},
  ks:{p:'p4', slug:'ads-and-shelf',      name:{zh:'快手 电商广告', en:'Kuaishou ads'},     per:'2025.12–2026.03'},
  c1:{p:'p1', slug:'traffic-diagnosis',  name:{zh:'TikTok Shop 流量诊断', en:'TikTok Shop traffic'}, per:'2026.04–08'},
  c2:{p:'p2', slug:'merchant-diagnosis', name:{zh:'TikTok Shop 经营诊断', en:'TikTok Shop merchants'}, per:'2026.04–08'},
  sd:{p:'p3', slug:'apprenticebench',    name:{zh:'字节跳动 Seed 评测', en:'ByteDance Seed eval'}, per:'2026.10–12'}
};
const STARS = [
  {id:'mt1', cl:'mt', shape:'square',   m:.8,   y:.83,  z:.45,  s:.66, rings:2},
  {id:'mt2', cl:'mt', shape:'square',   m:3.4,  y:.915, z:-.4,  s:.82, rings:1},
  {id:'ks1', cl:'ks', shape:'triangle', m:9.3,  y:.64,  z:.35,  s:.72, rings:1},
  {id:'ks2', cl:'ks', shape:'triangle', m:10.9, y:.735, z:-.45, s:.98, rings:2},
  {id:'ks3', cl:'ks', shape:'triangle', m:12.3, y:.62,  z:.65,  s:.54, rings:1},
  {id:'c1e', cl:'c1', shape:'circle',   m:13.2, y:.43,  z:-.3,  s:.46},
  {id:'c1a', cl:'c1', shape:'circle',   m:14.1, y:.33,  z:.55,  s:1.18, rings:3},
  {id:'c1f', cl:'c1', shape:'circle',   m:14.9, y:.455, z:-.7,  s:.48, soft:1},
  {id:'c1b', cl:'c1', shape:'circle',   m:15.6, y:.24,  z:.05,  s:.78, rings:2},
  {id:'c1c', cl:'c1', shape:'circle',   m:16.6, y:.4,   z:.85,  s:.96, rings:2},
  {id:'c1d', cl:'c1', shape:'circle',   m:17.6, y:.29,  z:-.15, s:.58, ghost:.58*Math.sqrt(3.54/2.33), rings:1},
  {id:'c2a', cl:'c2', shape:'circle',   m:13.8, y:.6,   z:-.95, s:.82, rings:5, ringColor:1},
  {id:'c2b', cl:'c2', shape:'circle',   m:15.7, y:.625, z:-.5,  s:.76, strata:5},
  {id:'c2c', cl:'c2', shape:'circle',   m:17.3, y:.585, z:-1.05,s:.56, rings:2},
  {id:'sd1', cl:'sd', shape:'diamond',  m:19.1, y:.12,  z:.35,  s:.8,  rings:3},
  {id:'sd5', cl:'sd', shape:'diamond',  m:19.6, y:.26,  z:.85,  s:.82, strata:7},
  {id:'sd2', cl:'sd', shape:'diamond',  m:20.2, y:.185, z:-.3,  s:1.08, rings:1},
  {id:'sd3', cl:'sd', shape:'diamond',  m:20.8, y:.07,  z:.65,  s:.64, rings:1},
  {id:'sd4', cl:'sd', shape:'diamond',  m:21.2, y:.235, z:.1,   s:.72, twin:1}
];
const MET = {
  c1a:{n:'2,247', t:{zh:'条原因库', en:'rules in the reason library'}, full:{zh:'原因库 2,247 条', en:'2,247 rules in the reason library'}},
  c1b:{n:'100+', t:{zh:'日均调用', en:'calls a day'}, full:{zh:'日均调用 100+', en:'100+ calls a day'}},
  c1c:{n:'+23.47pp', t:{zh:'Oncall 事前拦截率', en:'tickets resolved before filing'}, full:{zh:'Oncall 事前拦截率 +23.47pp', en:'Tickets resolved before filing +23.47pp'}},
  c1d:{n:'3.54h → 2.33h', t:{zh:'单均值班工时', en:'on-call time per ticket'}, full:{zh:'单均值班工时 3.54h → 2.33h', en:'On-call time per ticket 3.54h → 2.33h'}},
  c1e:{n:'38', t:{zh:'个视频判定节点', en:'decision nodes for video'}, full:{zh:'视频 38 个判定节点', en:'38 decision nodes for video'}},
  c1f:{n:'40', t:{zh:'个直播判定节点', en:'decision nodes for live'}, full:{zh:'直播 40 个判定节点', en:'40 decision nodes for livestreams'}},
  c2a:{n:'5', t:{zh:'个数据域', en:'data domains'}, full:{zh:'一次诊断用到 5 个数据域', en:'5 data domains in one diagnosis'}},
  c2b:{n:'L1–L5', t:{zh:'五层 Memory，设计中', en:'five-layer memory, in design'}, full:{zh:'长程规划：五层 Memory（设计中）', en:'Long-range planning: five-layer memory (in design)'}},
  c2c:{n:'2', t:{zh:'个团队在用', en:'teams using it'}, full:{zh:'推广到诊断、方法论两个团队', en:'Rolled out to the diagnosis and methodology teams'}},
  sd1:{n:'100', t:{zh:'轮连续任务', en:'tasks in a row'}, full:{zh:'100 轮连续任务', en:'100 tasks in a row'}},
  sd2:{n:'1,045', t:{zh:'个判分点', en:'graded checks'}, full:{zh:'1,045 个判分点', en:'1,045 graded checks'}},
  sd3:{n:'6', t:{zh:'组对照', en:'comparison groups'}, full:{zh:'6 组对照', en:'6 comparison groups'}},
  sd4:{n:'κ≈0.96', t:{zh:'双判官一致性', en:'agreement between two judges'}, full:{zh:'双判官一致性 κ≈0.96', en:'Agreement between two judges κ≈0.96'}},
  sd5:{n:'K0–K6', t:{zh:'七层知识来源', en:'seven knowledge layers'}, full:{zh:'判分点按知识来源分为 K0–K6 七层', en:'Scoring checks grouped into seven knowledge layers, K0–K6'}},
  ks1:{n:'+1.01%', t:{zh:'从未下单用户广告转化', en:'ad conversion, first-time buyers'}, full:{zh:'从未下单用户广告转化 +1.01%', en:'Ad conversion for users who had never ordered +1.01%'}},
  ks2:{n:'+5.3%', t:{zh:'粗排通过的用户-类目对', en:'user–category pairs past pre-ranking'}, full:{zh:'粗排通过的用户-类目对占比 +5.3%', en:'Share of user–category pairs past pre-ranking +5.3%'}},
  ks3:{n:'+0.4%', t:{zh:'买家渗透率', en:'buyer penetration'}, full:{zh:'买家渗透率 +0.4%', en:'Buyer penetration +0.4%'}},
  mt1:{n:'+0.05pp', t:{zh:'大盘访购率', en:'visit-to-purchase rate'}, full:{zh:'大盘访购率 +0.05pp', en:'Visit-to-purchase rate +0.05pp'}},
  mt2:{n:'+0.89%', t:{zh:'人均购买细分品类数', en:'categories bought per user'}, full:{zh:'人均购买细分品类数 +0.89%', en:'Product categories bought per user +0.89%'}}
};
/* numbers written on the map; the rest show on hover */
const ANN_D = ['c1c', 'ks2', 'sd5'];
const ANN_M = ['c1c'];
const CLPOS_D = {mt:['bl','tl','r'], ks:['bl','br','tl'], c1:['tl','tr','r'], c2:['bl','br','l'], sd:['tl','tr','l','bl']};
const CLPOS_M = {mt:['r','l','tl'], ks:['r','l','bl'], c1:['r','tr','br'], c2:['l','bl','tl'], sd:['l','bl','tl']};

/* time axis only keeps the months I was in a role */
const SEG_D = [[0,4,.05,.2],[9,12.5,.29,.44],[13,17.8,.51,.75],[19,21.3,.83,.97]];
const SEG_M = [[0,4,.05,.18],[9,12.5,.25,.37],[13,17.8,.46,.68],[19,21.3,.79,.96]];
function tnorm(m, seg){ for (const [a, b, u, v] of seg) if (m >= a - 1e-9 && m <= b + 1e-9) return u + (m - a)/(b - a)*(v - u); return 0; }

/* ---------------- label placement ---------------- */
function overlap(a, b){ const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return w > 0 && h > 0 ? w*h : 0; }
function cost(box, obs, bounds){
  let c = 0;
  for (const o of obs) c += overlap(box, o)*(o.k || 1);
  const ox = Math.max(0, bounds.x - box.x) + Math.max(0, box.x + box.w - (bounds.x + bounds.w));
  const oy = Math.max(0, bounds.y - box.y) + Math.max(0, box.y + box.h - (bounds.y + bounds.h));
  return c + (ox + oy)*400;
}
/* try candidates in order; keep last frame's choice while it still fits */
function pick(cands, obs, bounds, prev){
  if (prev != null && cands[prev] && cost(cands[prev], obs, bounds) < 1) return prev;
  let best = 0, bc = Infinity;
  for (let i = 0; i < cands.length; i++){ const c = cost(cands[i], obs, bounds); if (c < 1) return i; if (c < bc){ bc = c; best = i; } }
  return best;
}

/* ---------------- the map ---------------- */
function init(host){
  const svg = host.querySelector('.map-svg'), tip = host.querySelector('.tip'), note = host.querySelector('.map-note');
  const animate = !Site.reduceMotion();
  const S = {ry:-10, rx:8, tRy:-10, tRx:8, t:0};
  let W, H, Wp, Hp, Dp, ox, oy, R0, Zp, mob, items = [], refs = {}, raf = 0, inView = true, pinned = null, built = false, labs = [];
  const ticks = [{m:0, t:'2025.03'}, {m:9, t:'2025.12'}, {m:13, t:'2026.04'}, {m:19, t:'2026.10'}];
  const bands = [{y:.165, zh:'评测', en:'Evaluation'}, {y:.47, zh:'Agent', en:'Agent'}, {y:.69, zh:'广告竞价', en:'Ad auction'}, {y:.875, zh:'电商货架', en:'Shelf'}];
  const uvOf = (m, y) => mob ? [1.035 - y*1.0, 1 - tnorm(m, SEG_M)] : [tnorm(m, SEG_D), y];
  const XY = (u, v) => [(u - .5)*Wp, (v - .5)*Hp];
  function P(x, y, z){
    const ry = S.ry*Math.PI/180, rx = S.rx*Math.PI/180;
    const x1 = x*Math.cos(ry) + z*Math.sin(ry), z1 = -x*Math.sin(ry) + z*Math.cos(ry);
    const y2 = y*Math.cos(rx) + z1*Math.sin(rx), z2 = -y*Math.sin(rx) + z1*Math.cos(rx);
    return [ox + x1, oy + y2, z2];
  }
  function el(tag, attrs, parent){ const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  const go = k => { location.href = Site.href(CL[k].slug); };

  function build(){
    W = host.clientWidth; H = host.clientHeight; if (!W || !H) return;
    mob = W < 560;
    Wp = W*.8; Hp = H*(mob ? .78 : .72); Dp = Math.min(W, H)*(mob ? .2 : .17); ox = W*(mob ? .5 : .5); oy = H*(mob ? .47 : .48);
    R0 = mob ? clamp(W*.03, 9, 12.5) : clamp(Math.min(W, H)*.026, 11, 19); Zp = -1.55*Dp;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = '';
    labs.forEach(l => l.el.remove()); labs = [];
    const gPlane = el('g', {}, svg);
    refs.frame = el('path', {class:'pl-frame'}, gPlane); refs.grid = el('path', {class:'pl-grid'}, gPlane);
    refs.tl = ticks.map(tk => { const t = el('text', {class:'pl-t num', 'text-anchor': mob ? 'start' : 'middle'}, gPlane); t.textContent = tk.t; return t; });
    refs.bl = bands.map(b => { const t = el('text', {class:'pl-t', 'text-anchor': mob ? 'middle' : 'start'}, gPlane); t.textContent = L(b); return t; });
    const gStem = el('g', {}, svg), gLink = el('g', {}, svg), gLead = el('g', {}, svg), gStar = el('g', {}, svg);
    refs.career = el('path', {class:'career'}, gLink);
    refs.links = Object.keys(CL).map(k => ({k, p: el('path', {class:'clink'}, gLink)}));
    items = STARS.map(st => {
      const [u, v] = uvOf(st.m, st.y), [x, y] = XY(u, v), z = st.z*Dp;
      const stem = el('path', {class:'stem'}, gStem), sh = el('circle', {class:'shadow', r:1.6}, gStem);
      return {st, x, y, z, stem, sh, ph: hash(st.id) % 628/100};
    });
    items.slice().sort((a, b) => a.z - b.z).forEach(it => {
      const c = CL[it.st.cl];
      const g = el('g', {class:'star', tabindex:'0', role:'link', 'aria-label': L(MET[it.st.id].full) + '，' + L(c.name)}, gStar);
      const rr = R0*it.st.s, gap = Math.max(2.3, R0*.17); it.hitR = Math.max(rr + (it.st.rings || 0)*3 + 6, mob ? 22 : 16);
      const o = {shape:it.st.shape, color:c.p, r:rr, seed:hash(it.st.id), rings:it.st.rings, ringColor:it.st.ringColor, fill:it.st.fill, twin:it.st.twin, strata:it.st.strata, soft:it.st.soft, gap};
      if (it.st.ghost) o.ghost = R0*it.st.ghost;
      g.innerHTML = `<circle class="hit" r="${f1(it.hitR)}"/>` + glyph(o);
      it.g = g; it.r = rr*(it.st.shape === 'triangle' ? 1.5 : it.st.shape === 'diamond' ? 1.25 : 1) + (it.st.rings || 0)*gap + (it.st.ghost ? (it.st.ghost - it.st.s)*R0 : 0);
      g.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') show(it); });
      g.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && pinned !== it) hide(); });
      g.addEventListener('focus', () => show(it)); g.addEventListener('blur', () => { if (pinned !== it) hide(); });
      g.addEventListener('keydown', e => { if (e.key === 'Enter') go(it.st.cl); if (e.key === 'Escape'){ hide(); g.blur(); } });
    });
    // project labels (links) and number callouts: HTML, placed every frame
    Object.keys(CL).forEach(k => {
      const c = CL[k], a = document.createElement('a');
      a.className = 'map-lab ' + c.p; a.href = Site.href(c.slug);
      const nm = L(c.name), cut = nm.lastIndexOf(' ');
      a.innerHTML = (mob && cut > 0 ? `<span class="cl-n"><i class="sw" aria-hidden="true"></i>${esc(nm.slice(0, cut))}</span><span class="cl-n">${esc(nm.slice(cut + 1))}</span>`
        : `<span class="cl-n"><i class="sw" aria-hidden="true"></i>${esc(nm)}</span>`) + `<span class="cl-p num">${c.per}</span>`;
      host.appendChild(a); labs.push({kind:'cl', k, el:a, prev:null});
    });
    (mob ? ANN_M : ANN_D).forEach(id => {
      const d = document.createElement('div'); d.className = 'map-lab'; d.setAttribute('aria-hidden', 'true');
      d.innerHTML = `<div class="an-num">${esc(L(MET[id].n))}</div><div class="an-lab">${esc(L(MET[id].t))}</div>`;
      host.appendChild(d); labs.push({kind:'ann', id, it: items.find(i => i.st.id === id), el:d, line: el('path', {class:'lead'}, gLead), prev:null});
    });
    labs.forEach(l => { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; });
    built = true; draw();
  }

  function draw(){
    if (!built) return;
    const now = S.t, hu = .53, hv = mob ? .56 : .58;
    const corner = (u, v) => P(u*Wp, v*Hp, Zp);
    const pc = [[-hu,-hv],[hu,-hv],[hu,hv],[-hu,hv]].map(([u, v]) => corner(u, v));
    refs.frame.setAttribute('d', 'M' + pc.map(p => f1(p[0]) + ',' + f1(p[1])).join('L') + 'Z');
    let gd = ''; const line = (a, b) => { gd += `M${f1(a[0])},${f1(a[1])}L${f1(b[0])},${f1(b[1])}`; };
    const axisBoxes = [];
    ticks.forEach((tk, i) => {
      let x, y;
      if (!mob){ const u = tnorm(tk.m, SEG_D) - .5, a = corner(u, -hv), b = corner(u, hv); line(a, b); x = b[0]; y = b[1] + 17; axisBoxes.push({x:x - 28, y:y - 12, w:56, h:16}); }
      else { const v = .5 - tnorm(tk.m, SEG_M), a = corner(-hu, v), b = corner(hu, v); line(a, b); x = a[0] + 6; y = a[1] - 5; axisBoxes.push({x, y:y - 12, w:54, h:16}); }
      refs.tl[i].setAttribute('x', f1(x)); refs.tl[i].setAttribute('y', f1(y));
    });
    bands.forEach((bd, i) => {
      let x, y; const tw = L(bd).length*(/[\u4e00-\u9fff]/.test(L(bd)) ? 12 : 7);
      if (!mob){ const v = bd.y - .5, a = corner(-hu, v), b = corner(hu, v); line(a, b); x = a[0] + 8; y = a[1] - 6; axisBoxes.push({x, y:y - 12, w:tw, h:16}); }
      else { const u = 1.035 - bd.y - .5, a = corner(u, -hv), b = corner(u, hv); line(a, b); x = b[0]; y = b[1] + 16; axisBoxes.push({x:x - tw/2, y:y - 12, w:tw, h:16}); }
      refs.bl[i].setAttribute('x', f1(x)); refs.bl[i].setAttribute('y', f1(y));
    });
    refs.grid.setAttribute('d', gd);
    axisBoxes.length = 0;
    refs.tl.concat(refs.bl).forEach(t => { try { const b = t.getBBox(); axisBoxes.push({x:b.x - 2, y:b.y - 1, w:b.width + 4, h:b.height + 2}); } catch (e) {} });
    items.forEach(it => {
      const bob = animate ? 2.4*Math.sin(now*.0011 + it.ph) : 0;
      const p = P(it.x, it.y + bob, it.z), q = P(it.x, it.y + bob, Zp);
      const k = 1 + .07*(p[2]/Dp); it.p = p; it.k = k;
      it.g.setAttribute('transform', `translate(${f1(p[0])},${f1(p[1])}) scale(${k.toFixed(3)})`);
      it.g.style.opacity = clamp(.8 + .16*(p[2]/Dp + 1), .74, 1).toFixed(2);
      it.stem.setAttribute('d', `M${f1(p[0])},${f1(p[1])}L${f1(q[0])},${f1(q[1])}`);
      it.sh.setAttribute('cx', f1(q[0])); it.sh.setAttribute('cy', f1(q[1]));
    });
    const cen = {};
    refs.links.forEach(({k, p}) => { const arr = items.filter(i => i.st.cl === k).sort((a, b) => a.st.m - b.st.m);
      p.setAttribute('d', 'M' + arr.map(i => f1(i.p[0]) + ',' + f1(i.p[1])).join('L'));
      const c = arr.reduce((a, i) => [a[0] + i.x/arr.length, a[1] + i.y/arr.length, a[2] + i.z/arr.length], [0,0,0]); cen[k] = P(c[0], c[1], c[2]); });
    refs.career.setAttribute('d', smooth(['mt', 'ks', 'c1', 'sd'].map(k => cen[k]), false));

    /* ---- place labels: glyphs and axis text are fixed obstacles; placed labels join them ---- */
    const noteH = note ? note.offsetHeight + 8 : 0;
    const bounds = {x:4, y:4, w:W - 8, h:H - 8 - (mob ? noteH : 0)};
    const obs = items.map(i => { const r = i.r*(i.k || 1) + 3; return {x:i.p[0] - r, y:i.p[1] - r, w:2*r, h:2*r, k:3}; }).concat(axisBoxes.map(b => Object.assign({k:2}, b)));
    if (note && !mob) obs.push({x:W - note.offsetWidth - 4, y:H - noteH, w:note.offsetWidth + 4, h:noteH, k:3});
    const POS = mob ? CLPOS_M : CLPOS_D;
    labs.forEach(lb => {
      const w = lb.w, h = lb.h; let cands;
      if (lb.kind === 'cl'){
        const arr = items.filter(i => i.st.cl === lb.k);
        const minx = Math.min(...arr.map(i => i.p[0] - i.r)), maxx = Math.max(...arr.map(i => i.p[0] + i.r));
        const miny = Math.min(...arr.map(i => i.p[1] - i.r)), maxy = Math.max(...arr.map(i => i.p[1] + i.r)), cy = (miny + maxy)/2;
        const at = {tl:{x:minx, y:miny - h - 8}, tr:{x:maxx - w, y:miny - h - 8}, bl:{x:minx, y:maxy + 8}, br:{x:maxx - w, y:maxy + 8},
          r:{x:maxx + 10, y:cy - h/2}, l:{x:minx - 10 - w, y:cy - h/2}};
        const order = POS[lb.k].concat(['tl','bl','r','l','tr','br'].filter(k => POS[lb.k].indexOf(k) < 0));
        cands = order.map(k => ({x:at[k].x, y:at[k].y, w, h}));
        // further out, and slid sideways, if the near spots are taken
        [20, 44, 72].forEach(d => order.forEach(k => [0, -.5, .5].forEach(sx => cands.push({
          x:at[k].x + (k === 'l' ? -d : k === 'r' ? d : sx*w), y:at[k].y + (k[0] === 't' ? -d : k[0] === 'b' ? d : sx*h*2), w, h}))));
      } else {
        const p = lb.it.p, r = lb.it.r*(lb.it.k || 1);
        cands = [];
        (mob ? [14, 34, 60] : [22, 46, 80]).forEach(d => [[1,.15],[1,-1.15],[-1,.15],[-1,-1.15],[0,1],[0,-1],[1,1],[-1,1],[1,-2],[-1,-2]].forEach(([sx, sy]) => {
          const x = sx > 0 ? p[0] + r + d : sx < 0 ? p[0] - r - d - w : p[0] - w/2;
          const y = sx === 0 ? (sy > 0 ? p[1] + r + d : p[1] - r - d - h) : p[1] + sy*h*.5 + (sy > 0 ? 6 : 0);
          cands.push({x, y, w, h}); }));
      }
      lb.prev = pick(cands, obs, bounds, lb.prev);
      const b = cands[lb.prev];
      if (lb.kind === 'ann'){ const bad = cost(b, obs, bounds) > 20; lb.el.style.opacity = bad ? 0 : 1; lb.line.style.opacity = bad ? 0 : 1; if (bad) return; }
      b.x = clamp(b.x, bounds.x, bounds.x + bounds.w - w); b.y = clamp(b.y, bounds.y, bounds.y + bounds.h - h);
      lb.el.style.transform = `translate(${f1(b.x)}px,${f1(b.y)}px)`;
      obs.push({x:b.x - 4, y:b.y - 3, w:w + 8, h:h + 6, k:4});
      if (lb.kind === 'ann'){ // leader: from the glyph's edge to the nearest point of the label
        const p = lb.it.p, ex = clamp(p[0], b.x, b.x + w), ey = clamp(p[1], b.y + 4, b.y + h - 4);
        const tx = ex === p[0] ? ex : (ex < p[0] ? b.x + w + 2 : b.x - 2), ang = Math.atan2(ey - p[1], tx - p[0]);
        const sx = p[0] + Math.cos(ang)*(lb.it.r + 3), sy = p[1] + Math.sin(ang)*(lb.it.r + 3);
        lb.line.setAttribute('d', `M${f1(sx)},${f1(sy)}L${f1(tx)},${f1(ey)}`);
      }
    });
    if (tip.classList.contains('on') && tip._it) place(tip._it);
  }

  function show(it){
    tip._it = it; const m = MET[it.st.id], c = CL[it.st.cl];
    tip.innerHTML = `<p class="tip-k">${esc(L(c.name))}<span class="num">　${c.per}</span></p><p class="tip-m">${esc(L(m.full))}</p><a href="${Site.href(c.slug)}">${Site.lang() === 'en' ? 'Open this project' : '看这个项目'}</a>`;
    tip.classList.add('on'); svg.classList.add('focus'); items.forEach(i => i.g.classList.toggle('on', i.st.cl === it.st.cl)); place(it);
  }
  function hide(){ pinned = null; tip.classList.remove('on'); tip._it = null; svg.classList.remove('focus'); items.forEach(i => i.g.classList.remove('on')); }
  function place(it){
    const tw = tip.offsetWidth || 260, th = tip.offsetHeight || 110; let x = it.p[0] + it.r + 14, y = it.p[1] - th/2;
    if (x + tw > W - 4) x = it.p[0] - it.r - 14 - tw;
    if (mob){ x = clamp(it.p[0] - tw/2, 8, W - tw - 8); y = it.p[1] > H/2 ? it.p[1] - it.r - th - 12 : it.p[1] + it.r + 12; }
    x = clamp(x, 4, Math.max(4, W - tw - 4)); y = clamp(y, 4, Math.max(4, H - th - 4));
    tip.style.left = f1(x) + 'px'; tip.style.top = f1(y) + 'px';
  }
  let drag = null;
  svg.addEventListener('pointerdown', e => { const g = e.target.closest && e.target.closest('.star');
    drag = {x:e.clientX, y:e.clientY, ry:S.tRy, rx:S.tRx, moved:false, type:e.pointerType, it: g ? items.find(i => i.g === g) : null}; });
  window.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 6){ drag.moved = true; host.classList.add('dragging'); }
    if (drag.moved){ S.tRy = clamp(drag.ry + dx*.11, -15, 15); S.tRx = clamp(drag.rx - dy*.08, -15, 15); if (!animate){ S.ry = S.tRy; S.rx = S.tRx; draw(); } } });
  const end = () => {
    if (drag && !drag.moved){
      if (drag.it){
        // mouse: click opens the project. touch: first tap reads the number, second tap on the same project opens it
        if (drag.type === 'mouse' || (pinned && pinned.st.cl === drag.it.st.cl)) go(drag.it.st.cl);
        else { pinned = drag.it; show(drag.it); }
      } else hide();
    }
    drag = null; host.classList.remove('dragging');
  };
  window.addEventListener('pointerup', end); window.addEventListener('pointercancel', () => { drag = null; host.classList.remove('dragging'); });
  document.addEventListener('pointerdown', e => { if (!host.contains(e.target)) hide(); });
  function loop(now){
    S.t = now;
    const aimY = clamp(S.tRy + 3*Math.sin(now*.00023), -15, 15), aimX = clamp(S.tRx + 1.8*Math.sin(now*.00017 + 1), -15, 15);
    S.ry += (aimY - S.ry)*.07; S.rx += (aimX - S.rx)*.07;
    draw(); raf = inView ? requestAnimationFrame(loop) : 0;
  }
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { inView = es[0].isIntersecting; if (animate && inView && !raf) raf = requestAnimationFrame(loop); }).observe(host);
  const rebuild = () => { hide(); build(); if (animate && !raf) raf = requestAnimationFrame(loop); };
  let rt = 0, lastW = 0;
  new ResizeObserver(() => { const w = host.clientWidth; if (Math.abs(w - lastW) < 2 && built) return; lastW = w; clearTimeout(rt); rt = setTimeout(rebuild, 120); }).observe(host);
  window.addEventListener('langchange', () => { renderMarks(); rebuild(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(rebuild);
  renderMarks(); rebuild();
  return {rebuild, hide, debug: () => labs.map(l => ({k:l.k || l.id, x:l.el.style.transform, w:l.w, h:l.h}))};
}

window.StarMap = {init};
})();
