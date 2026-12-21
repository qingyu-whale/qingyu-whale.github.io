/* =====================================================================
   site.js — shared behaviour for every page.  Load with <script src defer>.
   - language switch (中 / EN), remembered in localStorage across pages
   - nav (with the 项目 dropdown), footer and project pager, rendered from PROJECTS
   - project symbols: <i class="sym" data-sym="funnel"></i>
   - phone number assembled in JS: <a data-phone></a>
   - contact popover (email, phone): any <a data-contact href="#site-contact"> opens it; the nav's 联系 uses it too
   - back-to-top button, shown after two screens of scrolling
   - helpers on window.Site: lang(), t({zh,en}), onLang(fn), reduceMotion(), hasWebGL(), PROJECTS
   Page setup:  <body data-root="../" data-page="traffic-diagnosis">
     data-root: path from this page back to the site root ("" on root pages)
     data-page: "home" | "about" | a project slug
   ===================================================================== */
(function(){
'use strict';
const root = document.documentElement, body = document.body;
const BASE = body.dataset.root || '';
const PAGE = body.dataset.page || '';

/* ---------- projects (one source for nav, pager, cards) ---------- */
const PROJECTS = [
  {slug:'traffic-diagnosis',  p:'p1', sym:'funnel', zh:'流量诊断 Agent',  en:'Traffic Diagnosis Agent',  co:{zh:'TikTok Shop', en:'TikTok Shop'}},
  {slug:'merchant-diagnosis', p:'p2', sym:'slabs',  zh:'商家经营诊断',     en:'Merchant Business Diagnosis', co:{zh:'TikTok Shop', en:'TikTok Shop'}},
  {slug:'apprenticebench',    p:'p3', sym:'quin',   zh:'ApprenticeBench', en:'ApprenticeBench',          co:{zh:'字节跳动 Seed', en:'ByteDance Seed'}},
  {slug:'ads-and-shelf',      p:'p4', sym:'frac',   zh:'广告与货架策略',   en:'Ads & Shelf Strategy',      co:{zh:'快手、美团', en:'Kuaishou, Meituan'}}
];
const href = slug => `${BASE}projects/${slug}.html`;

/* ---------- symbols: geometry from dir-3, 100×100 box ---------- */
function rect(x0, y0, x1, y1){ return [[x0,y0],[x1,y0],[x1,y1],[x0,y1]]; }
function ring(x0, y0, x1, y1, t){ return {outer:rect(x0,y0,x1,y1), holes:[rect(x0+t,y0+t,x1-t,y1-t)]}; }
const SYMS = {};
(function(){ // funnel: five bands, recall → exposure
  const top = 8, bot = 92, hw0 = 45, n = 5, g = 3.6, H = bot - top, h = (H - g*(n-1))/n, hw = y => hw0*(bot - y)/H;
  SYMS.funnel = [];
  for (let i = 0; i < n; i++){ const y0 = top + i*(h + g), y1 = y0 + h, a = hw(y0), b = hw(y1);
    SYMS.funnel.push({outer: i === n-1 ? [[50-a,y0],[50+a,y0],[50,y1]] : [[50-a,y0],[50+a,y0],[50+b,y1],[50-b,y1]]}); }
})();
SYMS.slabs = []; // five memory layers
for (let j = 0; j < 5; j++){ const hh = 13, gg = 4.6, w = 56, st = 8.5, yb = 91.7 - j*(hh + gg), x0 = 6 + j*st; SYMS.slabs.push({outer:rect(x0, yb - hh, x0 + w, yb)}); }
(function(){ // six-condition grid, one filled
  const c = 25, gp = 11.5, o = 1, P = k => o + k*(c + gp);
  SYMS.quin = [[0,0,0],[2,0,0],[1,1,1],[0,2,0],[2,2,0]].map(q => { const x = P(q[0]), y = P(q[1]); return q[2] ? {outer:rect(x,y,x+c,y+c)} : ring(x,y,x+c,y+c,6.5); });
})();
SYMS.frac = [{outer:rect(37,7,63,33)},{outer:rect(6,44,94,56)},{outer:rect(6,67,28,89)},{outer:rect(39,67,61,89)},{outer:rect(72,67,94,89)}];
const dPath = p => 'M' + p.map(q => (+q[0].toFixed(2)) + ' ' + (+q[1].toFixed(2))).join('L') + 'Z';
function symbolSVG(name){
  const s = SYMS[name]; if (!s) return '';
  return '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
    s.map(o => `<path fill-rule="evenodd" d="${dPath(o.outer)}${(o.holes || []).map(dPath).join('')}"/>`).join('') + '</svg>';
}
function fillSymbols(scope){ (scope || document).querySelectorAll('[data-sym]').forEach(el => { if (!el.querySelector('svg')) el.insertAdjacentHTML('afterbegin', symbolSVG(el.dataset.sym)); }); }

/* ---------- language ---------- */
function lang(){ return root.dataset.lang === 'en' ? 'en' : 'zh'; }
function t(o){ return (o && typeof o === 'object' && ('zh' in o || 'en' in o)) ? (o[lang()] != null ? o[lang()] : o.zh) : o; }
const B = (zh, en) => `<span lang="zh">${zh}</span><span lang="en">${en}</span>`;
function setLang(l, silent){
  root.dataset.lang = l; root.lang = l === 'en' ? 'en' : 'zh-CN';
  const tt = root.dataset['title' + (l === 'en' ? 'En' : 'Zh')]; if (tt) document.title = tt;
  document.querySelectorAll('[data-aria-zh]').forEach(el => el.setAttribute('aria-label', el.dataset[l === 'en' ? 'ariaEn' : 'ariaZh']));
  document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.setLang === l)));
  try { localStorage.setItem('qw-lang', l); } catch (e) {}
  if (!silent) window.dispatchEvent(new CustomEvent('langchange', {detail:{lang:l}}));
}
function onLang(fn){ window.addEventListener('langchange', () => fn(lang())); }

/* ---------- env helpers ---------- */
const mqReduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : {matches:false};
function reduceMotion(){ return mqReduce.matches; }
let glCache = null;
function hasWebGL(){
  if (glCache !== null) return glCache;
  try { const c = document.createElement('canvas'); const g = c.getContext('webgl2') || c.getContext('webgl');
    glCache = !!g; if (g){ const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } } catch (e){ glCache = false; }
  return glCache;
}

/* ---------- nav ---------- */
function renderNav(){
  const host = document.querySelector('[data-nav]'); if (!host) return;
  const cur = PROJECTS.find(p => p.slug === PAGE);
  host.classList.add('nav');
  host.innerHTML = `<div class="nav-in">
    <a class="brand" href="${BASE}index.html">${B('王擎宇', 'Qingyu Wang')}<small>${B('Qingyu Wang', '王擎宇')}</small></a>
    <ul class="nav-links">
      <li class="nav-home"><a href="${BASE}index.html"${PAGE === 'home' ? ' aria-current="page"' : ''}>${B('首页', 'Home')}</a></li>
      <li><button type="button" class="dd-btn" aria-expanded="false" aria-controls="dd-projects"${cur ? ' aria-current="page"' : ''}>${B('项目', 'Projects')}<i class="chev" aria-hidden="true"></i></button>
        <ul class="dd" id="dd-projects">${PROJECTS.map(p => `<li class="${p.p}"><a href="${href(p.slug)}"${p.slug === PAGE ? ' aria-current="page"' : ''}><i class="sym" data-sym="${p.sym}"></i><span>${B(p.zh, p.en)}<small>${B(p.co.zh, p.co.en)}</small></span></a></li>`).join('')}</ul></li>
      <li><a href="${BASE}about.html"${PAGE === 'about' ? ' aria-current="page"' : ''}>${B('关于', 'About')}</a></li>
      <li class="nav-contact"><a href="#site-contact" data-contact>${B('联系', 'Contact')}</a></li>
    </ul>
    <div class="lang" role="group" aria-label="语言 Language"><button type="button" data-set-lang="zh" aria-pressed="true">中</button><button type="button" data-set-lang="en" aria-pressed="false">EN</button></div>
  </div>`;
  const btn = host.querySelector('.dd-btn'), dd = host.querySelector('.dd');
  const open = v => { btn.setAttribute('aria-expanded', String(v)); dd.classList.toggle('open', v); };
  btn.addEventListener('click', e => { e.stopPropagation(); open(btn.getAttribute('aria-expanded') !== 'true'); });
  document.addEventListener('click', e => { if (!host.contains(e.target)) open(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && dd.classList.contains('open')){ open(false); btn.focus(); } });
  host.addEventListener('focusout', e => { if (!host.contains(e.relatedTarget)) open(false); });
  host.querySelectorAll('[data-set-lang]').forEach(b => b.addEventListener('click', () => { if (b.dataset.setLang !== lang()) setLang(b.dataset.setLang); }));
  const sc = () => host.classList.toggle('scrolled', window.scrollY > 8);
  addEventListener('scroll', sc, {passive:true}); sc();
}

/* ---------- footer ---------- */
function renderFoot(){
  const host = document.querySelector('[data-foot]'); if (!host) return;
  host.classList.add('foot'); host.id = 'site-contact';
  host.innerHTML = `<span>© 2026 ${B('王擎宇', 'Qingyu Wang')}</span>
    <a href="mailto:whalewqy@163.com">whalewqy@163.com</a>
    <a data-phone href="#">…</a>
    <span class="note">${B('项目页图表均使用示意数据', 'Charts on project pages use illustrative data')}</span>`;
}

/* ---------- pager: previous / next project ---------- */
function renderPager(){
  const host = document.querySelector('[data-pager]'); if (!host) return;
  const i = PROJECTS.findIndex(p => p.slug === (host.dataset.pager || PAGE)); if (i < 0) return;
  const prev = PROJECTS[(i + PROJECTS.length - 1) % PROJECTS.length], next = PROJECTS[(i + 1) % PROJECTS.length];
  host.classList.add('pager'); host.setAttribute('aria-label', lang() === 'en' ? 'More projects' : '其他项目');
  const card = (p, cls, zh, en) => `<a class="${cls} ${p.p}" href="${href(p.slug)}"><i class="sym" data-sym="${p.sym}"></i><small>${B(zh, en)}</small><b>${B(p.zh, p.en)}</b></a>`;
  host.innerHTML = card(prev, 'prev', '上一个项目', 'Previous project') + card(next, 'next', '下一个项目', 'Next project');
}


/* ---------- contact popover ---------- */
const PHONE = ['139', '9824', '3537'];
function initContact(){
  const triggers = Array.from(document.querySelectorAll('[data-contact]')); if (!triggers.length) return;
  const pop = document.createElement('div');
  pop.className = 'cpop'; pop.id = 'cpop'; pop.hidden = true; pop.setAttribute('role', 'dialog');
  pop.setAttribute('data-aria-zh', '联系方式'); pop.setAttribute('data-aria-en', 'Contact details');
  const copyable = !!(navigator.clipboard && window.isSecureContext);
  const row = (k, href, val, copyVal) => `<div class="cpop-r"><a href="${href}"><small>${k}</small><span class="num">${val}</span></a>` +
    (copyable ? `<button type="button" class="cpop-copy" data-copy="${copyVal}">${B('复制', 'Copy')}</button>` : '') + '</div>';
  pop.innerHTML = row(B('邮箱', 'Email'), 'mailto:whalewqy@163.com', 'whalewqy@163.com', 'whalewqy@163.com') +
    row(B('手机', 'Phone'), 'tel:+86' + PHONE.join(''), PHONE.join(' '), PHONE.join('')) +
    `<p class="cpop-note">${B('方向：搜广推策略 · AI、Agent、评测产品', 'Looking for: ads &amp; recommendation strategy · AI, agent and evaluation products')}</p>` +
    `<p class="cpop-done" role="status" aria-live="polite"></p>` +
    `<button type="button" class="cpop-x" data-aria-zh="关闭" data-aria-en="Close" aria-label="关闭"><i aria-hidden="true"></i></button>`;
  body.appendChild(pop);
  let from = null;
  const place = () => {
    if (!from || pop.hidden) return;
    const r = from.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, vw = document.documentElement.clientWidth;
    let x = Math.min(Math.max(8, r.left), vw - w - 8); if (r.right - w >= 8 && r.left + w > vw - 8) x = r.right - w;
    let y = r.bottom + 8;
    if (y + h > innerHeight - 8 && r.top - h - 8 > 8) y = r.top - h - 8;
    pop.style.left = Math.round(x) + 'px'; pop.style.top = Math.round(y) + 'px';
  };
  const close = (refocus) => {
    if (pop.hidden) return; pop.hidden = true;
    triggers.forEach(t => t.setAttribute('aria-expanded', 'false'));
    if (refocus && from) from.focus(); from = null;
  };
  const open = t => {
    from = t; pop.hidden = false; pop.querySelector('.cpop-done').textContent = '';
    triggers.forEach(x => x.setAttribute('aria-expanded', String(x === t)));
    // make room below the trigger instead of covering what's above it
    const need = t.getBoundingClientRect().bottom + 8 + pop.offsetHeight + 12 - innerHeight;
    if (need > 0 && !t.closest('.nav')) window.scrollBy(0, need);
    place(); pop.querySelector('a').focus({preventScroll:true});
  };
  triggers.forEach(t => {
    t.setAttribute('aria-haspopup', 'dialog'); t.setAttribute('aria-controls', 'cpop'); t.setAttribute('aria-expanded', 'false');
    t.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (!pop.hidden && from === t) close(false); else open(t); });
  });
  pop.querySelector('.cpop-x').addEventListener('click', () => close(true));
  pop.querySelectorAll('.cpop-copy').forEach(b => b.addEventListener('click', () => {
    navigator.clipboard.writeText(b.dataset.copy).then(() => { pop.querySelector('.cpop-done').textContent = lang() === 'en' ? 'Copied' : '已复制'; }, () => {});
  }));
  document.addEventListener('click', e => { if (!pop.hidden && !pop.contains(e.target)) close(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) close(true); });
  pop.addEventListener('focusout', e => { if (e.relatedTarget && !pop.contains(e.relatedTarget) && e.relatedTarget !== from) close(false); });
  addEventListener('scroll', place, {passive:true}); addEventListener('resize', place);
}

/* ---------- back to top ---------- */
function initToTop(){
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'totop';
  b.setAttribute('data-aria-zh', '回到顶部'); b.setAttribute('data-aria-en', 'Back to top'); b.setAttribute('aria-label', '回到顶部');
  b.innerHTML = '<i aria-hidden="true"></i>';
  body.appendChild(b);
  let on = null;
  const sync = () => { const v = window.scrollY > innerHeight*2; if (v !== on){ on = v; b.classList.toggle('on', v); b.tabIndex = v ? 0 : -1; b.setAttribute('aria-hidden', String(!v)); } };
  b.addEventListener('click', () => {
    window.scrollTo({top:0, behavior: reduceMotion() ? 'instant' : 'smooth'});
    const sk = document.querySelector('.brand'); if (sk) sk.focus({preventScroll:true});
  });
  addEventListener('scroll', sync, {passive:true}); addEventListener('resize', sync); sync();
}

/* ---------- phone (not in the page source) ---------- */
function fillPhone(){
  const p = PHONE;
  document.querySelectorAll('[data-phone]').forEach(a => { const n = a.querySelector('.ph-n') || a; n.textContent = p.join(' '); a.href = 'tel:+86' + p.join(''); });   // a .ph-n child keeps the link's label
}

/* ---------- boot ---------- */
let saved = null; try { saved = localStorage.getItem('qw-lang'); } catch (e) {}
const q = new URLSearchParams(location.search).get('lang');
renderNav(); renderFoot(); renderPager();
fillSymbols(); fillPhone(); initContact(); initToTop();
setLang(q === 'en' || q === 'zh' ? q : (saved === 'en' ? 'en' : 'zh'), true);

window.Site = {lang, t, B, setLang, onLang, reduceMotion, hasWebGL, PROJECTS, href, symbolSVG, fillSymbols, BASE};
})();

/* ---------- sections ease in as they reach the viewport (skipped under reduced motion; about.js runs its own) ---------- */
(function(){
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.dataset.page === 'about') return;
  const go = () => {
    const els = [...document.querySelectorAll('.sec-head, .atlas-l, .legend, .pcard, .tl-lane, .chap-b > *:not(.chap-h), .brief, .kpis')]
      .filter(el => el.getBoundingClientRect().top > innerHeight*.9);          // leave what is already on screen alone
    els.forEach(el => el.classList.add('rise'));
    document.querySelectorAll('.cards .pcard.rise').forEach((el, i) => el.style.transitionDelay = (i % 2)*110 + 'ms');
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } }),
      {rootMargin:'0px 0px -6% 0px'});
    els.forEach(el => io.observe(el));
    // safety net: anything the observer missed shows once it is on screen
    const sweep = () => els.forEach(el => { if (!el.classList.contains('in') && el.getBoundingClientRect().top < innerHeight) el.classList.add('in'); });
    addEventListener('scroll', () => requestAnimationFrame(sweep), {passive:true}); setTimeout(sweep, 1500);
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go();
})();

/* ---------- small motions across the site (all skipped under reduced motion) ---------- */
(function(){
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const page = document.body.dataset.page || '';
  const go = () => {
    /* nav: slides away while reading down, comes back on the way up; project pages get a reading-progress line */
    const nav = document.querySelector('.nav');
    if (nav){
      let lastY = scrollY, bar = null;
      if (!/^(|index|about)$/.test(page)){ bar = document.createElement('i'); bar.className = 'read-bar'; nav.appendChild(bar); }
      addEventListener('scroll', () => requestAnimationFrame(() => {
        const y = scrollY, open = document.querySelector('.cpop:not([hidden]), [aria-expanded="true"]');
        nav.classList.toggle('tuck', y > 320 && y > lastY + 4 && !open);
        if (y < lastY - 4 || y < 320) nav.classList.remove('tuck');
        lastY = y;
        if (bar){ const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? Math.min(1, y/h) : 0})`; }
      }), {passive:true});
    }

    /* key figures count up the first time they are seen */
    const pat = /^([+\-−]?)(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(.*)$/;
    const figs = [...document.querySelectorAll('.nstrip b, .kpi b, .pcard-nums b')].filter(b => !b.children.length && pat.test(b.textContent.trim()) && !/→/.test(b.textContent));
    const run = b => {
      const [, sign, num, tail] = b.textContent.trim().match(pat), comma = num.includes(','), to = parseFloat(num.replace(/,/g, '')), dec = (num.split('.')[1] || '').length;
      const t0 = performance.now(), D = 1000;
      (function step(now){
        const p = Math.min(1, (now - t0)/D), v = to*(1 - Math.pow(1 - p, 3));
        let s = v.toFixed(dec); if (comma) s = Number(s).toLocaleString('en-US');
        b.textContent = sign + s + tail; if (p < 1) requestAnimationFrame(step);
      })(t0);
    };
    const fio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ run(e.target); fio.unobserve(e.target); } }), {threshold:.6});
    figs.forEach(b => fio.observe(b));

    /* home: the photo card leans toward the pointer; the greeting writes itself in */
    if (page === 'index' || page === ''){
      const ph = document.querySelector('.intro-photo');
      if (ph){
        const box = ph.closest('.intro') || ph;
        box.addEventListener('pointermove', e => {
          const r = ph.getBoundingClientRect(), x = (e.clientX - (r.left + r.width/2))/innerWidth, y = (e.clientY - (r.top + r.height/2))/innerHeight;
          ph.style.setProperty('--ry', (x*10).toFixed(2) + 'deg'); ph.style.setProperty('--rx', (-y*8).toFixed(2) + 'deg');
        });
        box.addEventListener('pointerleave', () => { ph.style.removeProperty('--rx'); ph.style.removeProperty('--ry'); });
      }
      const h1 = document.querySelector('.intro h1');
      if (h1) h1.querySelectorAll('span[lang]').forEach(sp => {
        const chars = [...sp.textContent]; sp.textContent = '';
        chars.forEach((ch, i) => { const c = document.createElement('span'); c.className = 'ch'; c.style.animationDelay = (120 + i*45) + 'ms'; c.textContent = ch; sp.appendChild(c); });
      });
    }
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go();
})();
