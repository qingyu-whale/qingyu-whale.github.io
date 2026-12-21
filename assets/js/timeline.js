/* =====================================================================
   timeline.js — the home-page timeline.  The markup is a plain list per lane
   (school, internships, projects), which is what phones show.  On wider
   screens this script lays each lane out by date: one bar per entry, and the
   labels stacked into as many rows as they need so none of them overlap.
   Markup:  <div class="tl" data-from="2021.01" data-to="2028.01">
              <div class="tl-years">…</div>
              <div class="tl-lane"><h3 class="tl-k">…</h3><ol class="tl-track">
                <li class="tl-i p4" data-from="2025.03" data-to="2025.07"><i class="tl-bar"></i><div class="tl-t">…</div></li>
   data-to is the last month of the entry (inclusive).
   ===================================================================== */
(function(){
'use strict';
const ym = s => { const p = String(s).split('.').map(Number); return p[0] + ((p[1] || 1) - 1)/12; };
const BAR = 12, GAP = 12, ROW = 12, MIN_W = 760;

function layout(root){
  const desk = root.clientWidth >= MIN_W;
  root.classList.toggle('tl-h', desk);
  const F = ym(root.dataset.from), T = ym(root.dataset.to);
  root.querySelectorAll('.tl-track').forEach(tr => {
    const items = Array.from(tr.children);
    if (!desk){ items.forEach(li => li.removeAttribute('style')); tr.style.height = ''; return; }
    const W = tr.clientWidth, X = v => (v - F)/(T - F)*W;
    const ends = [], placed = [];
    items.forEach(li => {
      const a = X(ym(li.dataset.from)), b = Math.max(X(ym(li.dataset.to) + 1/12), a + 6);
      li.style.setProperty('--x', a.toFixed(1) + 'px');
      li.style.setProperty('--w', Math.max(b - a - 2, 6).toFixed(1) + 'px');   // 2px gap between back-to-back entries
      const lab = li.querySelector('.tl-t'), lw = lab.offsetWidth;
      const flip = a + lw > W;                       // too close to the right edge: hang the label from the bar's end
      const lx = flip ? b - lw : a;
      li.classList.toggle('flip', flip);
      let k = ends.findIndex(e => e + 16 <= lx);
      if (k < 0){ k = ends.length; ends.push(0); }
      ends[k] = lx + lw;
      placed.push({li, lab, k});
    });
    const rowH = ends.map((_, k) => Math.max.apply(null, placed.filter(p => p.k === k).map(p => p.lab.offsetHeight)));
    let acc = 0; const tops = rowH.map(h => { const t = acc; acc += h + ROW; return t; });
    placed.forEach(p => p.li.style.setProperty('--ty', tops[p.k] + 'px'));
    tr.style.height = (BAR + GAP + acc - ROW + 4) + 'px';
  });
}

function init(root){
  if (!root) return;
  let last = 0, t = 0;
  const run = () => { last = root.clientWidth; layout(root); };
  run();
  if ('ResizeObserver' in window) new ResizeObserver(() => { if (Math.abs(root.clientWidth - last) < 1) return; clearTimeout(t); t = setTimeout(run, 60); }).observe(root);
  window.addEventListener('langchange', run);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(run);
}

window.Timeline = {init, layout};
})();
