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

function go(){ arch(); accuracy(); }
document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go();
})();
