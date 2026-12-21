/* =====================================================================
   toc.js — in-page table of contents for project pages.  <script src defer>.
   Builds two navs from `.body > .co` (company sections, ads page) and
   `.chap .chap-h`:
   - .toc-side  ≥1200px: sticky list in the left column, current chapter marked
   - .toc-bar   <1200px: sticky bar under the nav, opens a chapter list
   On pages with `.co` sections both navs also get a segment switch (快手 | 美团).
   A chapter with data-toc-top sits outside any segment (e.g. the shared 复盘).
   Headings are cloned with their zh/en spans, so the language switch is
   handled by site.css; `langchange` only re-measures.
   ===================================================================== */
(function(){
'use strict';
const body = document.querySelector('main .body');
if (!body) return;

const L = (zh, en) => `<span lang="zh">${zh}</span><span lang="en">${en}</span>`;
const lang = () => document.documentElement.dataset.lang === 'en' ? 'en' : 'zh';
const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const clean = h => { const c = h.cloneNode(true); c.querySelectorAll('small,.sym').forEach(n => n.remove()); c.querySelectorAll('[id]').forEach(n => n.removeAttribute('id')); return c.innerHTML.trim(); };

/* ---------- collect ---------- */
const segs = [], items = [];
let seg = null;
body.querySelectorAll(':scope > .co, :scope > .chap').forEach(sec => {
  if (sec.classList.contains('co')){
    const h = sec.querySelector('h2'); if (!h) return;
    seg = {el:sec, id:sec.id || h.id, html:clean(h), items:[]};
    segs.push(seg); return;
  }
  const h = sec.querySelector('.chap-h'); if (!h || !h.id) return;
  const it = {el:sec, h, id:h.id, html:clean(h), seg:sec.hasAttribute('data-toc-top') ? null : seg};
  if (it.seg) it.seg.items.push(it);
  items.push(it);
});
if (items.length < 2) return;

/* ---------- build ---------- */
const segHTML = cls => segs.length ? `<div class="toc-seg ${cls}" role="group" data-aria-zh="分段" data-aria-en="Sections" aria-label="${lang() === 'en' ? 'Sections' : '分段'}">${
  segs.map(s => `<a href="#${s.id}" data-seg="${s.id}">${s.html}</a>`).join('')}</div>` : '';
// a thin rule between segments (ads page); no labels, the switch above names them
const listHTML = items.map((it, i) => {
  const gap = i > 0 && it.seg !== items[i - 1].seg ? ' class="toc-gap"' : '';
  return `<li${gap}><a href="#${it.id}" data-to="${it.id}">${it.html}</a></li>`;
}).join('');

const side = document.createElement('nav');
side.className = 'toc-side';
side.setAttribute('data-aria-zh', '本页目录'); side.setAttribute('data-aria-en', 'On this page');
side.innerHTML = `<div class="toc-in"><p class="toc-k">${L('本页目录', 'On this page')}</p>${segHTML('seg-side')}<ol class="toc-list">${listHTML}</ol></div>`;

const bar = document.createElement('nav');
bar.className = 'toc-bar' + (segs.length ? ' has-seg' : '');
bar.setAttribute('data-aria-zh', '本页目录'); bar.setAttribute('data-aria-en', 'On this page');
bar.innerHTML = `<div class="tb-row">${segHTML('seg-bar')}<button type="button" class="tb-btn" aria-expanded="false" aria-controls="tb-list">
    <span class="tb-k">${segs.length ? L('目录', 'Contents') : L('本页目录', 'On this page')}</span><span class="tb-cur" aria-hidden="true"></span><i class="tb-chev" aria-hidden="true"></i></button></div>
  <ol class="tb-list" id="tb-list" hidden>${listHTML}</ol>`;

body.classList.add('has-toc');
body.prepend(bar);
body.prepend(side);
document.documentElement.classList.add('has-tocbar');
const setAria = () => [side, bar, ...document.querySelectorAll('.toc-seg')].forEach(n => { if (n.dataset.ariaZh) n.setAttribute('aria-label', n.dataset[lang() === 'en' ? 'ariaEn' : 'ariaZh']); });
setAria();

/* ---------- open / close the bar list ---------- */
const btn = bar.querySelector('.tb-btn'), list = bar.querySelector('.tb-list'), cur = bar.querySelector('.tb-cur');
let openedAt = 0;
function openList(v){
  if (v) openedAt = window.scrollY;
  btn.setAttribute('aria-expanded', String(v));
  list.hidden = !v; bar.classList.toggle('open', v);
}
btn.addEventListener('click', e => { e.stopPropagation(); openList(list.hidden); });
document.addEventListener('click', e => { if (!list.hidden && !bar.contains(e.target)) openList(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !list.hidden){ openList(false); btn.focus(); } });

/* ---------- jump ---------- */
function offset(){
  const nav = document.querySelector('.nav'), nh = nav ? nav.getBoundingClientRect().height : 64;
  const bh = getComputedStyle(bar).display !== 'none' ? bar.querySelector('.tb-row').getBoundingClientRect().height : 0;
  return nh + bh + 16;
}
function jump(el, focusEl){
  const y = el.getBoundingClientRect().top + window.scrollY - offset();
  window.scrollTo({top:Math.max(0, y), behavior:reduce() ? 'instant' : 'smooth'});
  if (focusEl){ if (!focusEl.hasAttribute('tabindex')) focusEl.setAttribute('tabindex', '-1'); focusEl.focus({preventScroll:true}); }
  if (history.replaceState) history.replaceState(null, '', '#' + (focusEl ? focusEl.id : el.id));
}
const byId = {}; items.forEach(it => { byId[it.id] = it; });
const segById = {}; segs.forEach(s => { segById[s.id] = s; });
[side, bar].forEach(nav => nav.addEventListener('click', e => {
  const a = e.target.closest('a'); if (!a) return;
  if (a.dataset.to && byId[a.dataset.to]){ e.preventDefault(); openList(false); jump(byId[a.dataset.to].el, byId[a.dataset.to].h); setActive(byId[a.dataset.to], true); }
  else if (a.dataset.seg && segById[a.dataset.seg]){ const s = segById[a.dataset.seg]; e.preventDefault(); openList(false); jump(s.el, s.el.querySelector('h2')); setActiveSeg(s); }
}));

/* ---------- current chapter ---------- */
let active = null, lockUntil = 0;
function setActiveSeg(s){
  document.querySelectorAll('.toc-seg a').forEach(a => a.setAttribute('aria-current', String(!!s && a.dataset.seg === s.id)));
}
function setActive(it, lock){
  if (lock) lockUntil = Date.now() + (reduce() ? 80 : 900);
  active = it;
  [side, bar].forEach(nav => nav.querySelectorAll('.toc-list a, .tb-list a').forEach(a => {
    if (it && a.dataset.to === it.id) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
  }));
  cur.innerHTML = it ? it.html : '';
  bar.classList.toggle('has-cur', !!it);
  if (segs.length) setActiveSeg(it ? it.seg : null);
  const a = it && side.querySelector(`a[data-to="${it.id}"]`);
  side.classList.toggle('on', !!it);
  if (a) side.style.setProperty('--mark-y', a.offsetTop + 'px'), side.style.setProperty('--mark-h', a.offsetHeight + 'px');
}
/* The band between the sticky bars and 45% of the viewport decides the
   current chapter; IntersectionObserver re-runs the pick when it changes. */
const all = [...segs.map(s => s.el), ...items.map(it => it.el)];
function pick(){
  if (Date.now() < lockUntil) return;
  const line = Math.min(window.innerHeight * 0.45, offset() + 220);
  let best = null, bestSeg = null;
  items.forEach(it => { if (it.el.getBoundingClientRect().top <= line) best = it; });
  segs.forEach(s => { if (s.el.getBoundingClientRect().top <= line) bestSeg = s; });
  // a company section reached after the last chapter: mark only its segment
  if (bestSeg && (!best || bestSeg.el.compareDocumentPosition(best.el) & Node.DOCUMENT_POSITION_PRECEDING)){
    setActive(null); setActiveSeg(bestSeg); return;
  }
  if (best !== active) setActive(best);
  else if (best && segs.length) setActiveSeg(best.seg);
}
let raf = 0;
const schedule = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; pick(); }); };
if ('IntersectionObserver' in window){
  const thresholds = Array.from({length:11}, (_, i) => i / 10);
  const io = new IntersectionObserver(schedule, {rootMargin:'0px 0px -50% 0px', threshold:thresholds});
  all.forEach(el => io.observe(el));
}
addEventListener('scroll', () => {   // also covers long chapters whose ratio stops changing
  if (Date.now() < lockUntil) return;
  if (!list.hidden && Math.abs(window.scrollY - openedAt) > 80) openList(false);   // the page moved under an open list
  schedule();
}, {passive:true});
addEventListener('scrollend', () => { lockUntil = 0; schedule(); });
addEventListener('resize', schedule, {passive:true});
window.addEventListener('langchange', () => { setAria(); setActive(active); schedule(); });
pick();
})();
