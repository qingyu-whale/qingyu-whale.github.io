/* =====================================================================
   about.js — small touches on the About page:
   tiles that tilt
   toward the pointer, figures that count up, a light that follows the
   pointer on the contact panel, copy buttons, and sections that ease in.
   Everything is skipped (content stays as written) under reduced motion.
   ===================================================================== */
(function(){
'use strict';
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const L = () => document.documentElement.dataset.lang === 'en' ? 'en' : 'zh';

function ready(fn){ document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn(); }

ready(() => {
  /* ---------- count-up and the little pictures, when a block comes into view ---------- */
  const fill = ul => ul.querySelectorAll('.v-bar').forEach(bar => {
    const v = parseFloat(getComputedStyle(bar).getPropertyValue('--v')) * 9;
    [...bar.children].forEach((seg, i) => {
      const f = Math.max(0, Math.min(1, v - i));
      setTimeout(() => seg.style.setProperty('--seg', (f*100).toFixed(0) + '%'), reduce ? 0 : i*80);
    });
  });
  const count = el => {
    const to = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0), pre = el.dataset.pre || '';
    if (reduce){ el.textContent = pre + to.toFixed(dec); return; }
    const t0 = performance.now(), D = 1100;
    (function step(now){
      const p = Math.min(1, (now - t0)/D), e = 1 - Math.pow(1 - p, 3);
      el.textContent = pre + (to*e).toFixed(dec);
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  };

  /* ---------- ease sections in ---------- */
  const targets = [...document.querySelectorAll('.ab-head, .ab-work li, .ab-ventures > li, .ab-stats, .ab-contact')];
  if (!reduce) targets.forEach((el, i) => { el.classList.add('rise'); el.style.transitionDelay = (el.matches('.ab-work li') ? [...el.parentNode.children].indexOf(el)*90 : 0) + 'ms'; });
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target; el.classList.add('in'); io.unobserve(el);
    if (el.matches('.ab-stats')){ fill(el); el.querySelectorAll('[data-count]').forEach(count); }
  }), {rootMargin:'0px 0px -8% 0px'});
  targets.forEach(el => io.observe(el));

  /* ---------- tiles tilt toward the pointer ---------- */
  if (!reduce) document.querySelectorAll('.ab-work a').forEach(a => {
    a.addEventListener('pointermove', e => {
      const r = a.getBoundingClientRect(), x = (e.clientX - r.left)/r.width - .5, y = (e.clientY - r.top)/r.height - .5;
      a.style.setProperty('--ry', (x*10).toFixed(2) + 'deg'); a.style.setProperty('--rx', (-y*8).toFixed(2) + 'deg');
    });
    a.addEventListener('pointerleave', () => { a.style.removeProperty('--ry'); a.style.removeProperty('--rx'); });
  });

  /* ---------- contact: light follows the pointer; copy buttons ---------- */
  const panel = document.querySelector('.ab-contact');
  if (panel && !reduce) panel.addEventListener('pointermove', e => {
    const r = panel.getBoundingClientRect();
    panel.style.setProperty('--mx', ((e.clientX - r.left)/r.width*100).toFixed(1) + '%');
    panel.style.setProperty('--my', ((e.clientY - r.top)/r.height*100).toFixed(1) + '%');
  });
  document.querySelectorAll('.ab-contact .links a').forEach(a => {
    const row = document.createElement('div'); row.className = 'row';
    a.replaceWith(row); row.appendChild(a);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'cp';
    const label = () => { btn.textContent = L() === 'en' ? 'Copy' : '复制'; };
    label(); window.addEventListener('langchange', label);
    btn.addEventListener('click', async () => {
      const text = a.dataset.copy || (a.querySelector('.ph-n') || a).textContent.replace(/\s/g, '');
      try { await navigator.clipboard.writeText(text); } catch(_){
        const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
      }
      btn.classList.add('done'); btn.textContent = L() === 'en' ? 'Copied' : '已复制';
      setTimeout(() => { btn.classList.remove('done'); label(); }, 1600);
    });
    row.appendChild(btn);
  });
});
})();
