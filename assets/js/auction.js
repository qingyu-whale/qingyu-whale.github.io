/* =====================================================================
   auction.js — the "ranking flip" on the Ads & Shelf page.
   Four ads compete for one slot.  Drag α to multiply ad B's score; past
   1.2 it overtakes A.  Two ledgers: the ranking score (with α) and the
   expected spend (α removed, real rates).  The lamp says whether the flip
   gained or lost.  Plain script, load after site.js:
     <script src="../assets/js/auction.js" defer></script>   Auction.init(el)
   Markup it expects inside el: .auc-stage > svg, input[type=range],
   output, [data-book="rank"] ol, [data-book="real"] ol, .auc-lamp, [data-scn] buttons.
   Illustrative numbers only.
   ===================================================================== */
(function(){
'use strict';
const S = window.Site;
const T = o => S.t(o), B = (zh, en) => S.B(zh, en);
const f1 = v => (Math.round(v*10)/10).toFixed(1);

const ADS = [
  {id:'A', name:{zh:'粉底液', en:'Foundation'},        ctr:2.0, cvr:1.5, bid:120},
  {id:'B', name:{zh:'坚果礼盒', en:'Nut gift box'},  ctr:3.0, cvr:4.0, bid:25, boost:true},
  {id:'C', name:{zh:'洗衣凝珠', en:'Laundry pods'},       ctr:1.8, cvr:2.5, bid:60},
  {id:'D', name:{zh:'羽绒服', en:'Down jacket'},        ctr:1.5, cvr:1.2, bid:150}
];
ADS.forEach((a, i) => { a.i = i; a.ecpm = a.ctr/100*a.cvr/100*a.bid*1000; });
const B_REAL_CVR = {acc:4.0, under:5.0};   // scenario: the model is right about B, or underrates it

const COL = {
  A:{f:'#4E5A66'}, C:{f:'#9AA6AF'}, D:{f:'#B7C1C8'},
  B:{f:'#a8432c'}, boost:{f:'#EFDCD6', s:'#a8432c'}
};
function mix(a, b, t){
  const p = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v)*t).toString(16).padStart(2, '0')).join('');
}

function init(root){
  if (!root || root.__auc) return; root.__auc = true;
  const stage = root.querySelector('.auc-stage'), svg = stage.querySelector('svg');
  const range = root.querySelector('input[type=range]'), out = root.querySelector('output');
  const bookRank = root.querySelector('[data-book="rank"] ol'), bookReal = root.querySelector('[data-book="real"] ol');
  const lamp = root.querySelector('.auc-lamp'), scnBtns = [...root.querySelectorAll('[data-scn]')];
  const reduce = S.reduceMotion();
  const st = {alpha:1, scn:'acc', pos:{}, touched:false, raf:0, visible:true};
  ADS.forEach(a => st.pos[a.id] = a.i === 0 ? 0 : a.i);   // A rank 0, B 1, C 2, D 3 at α = 1

  const score = a => Math.round(a.ecpm*(a.boost ? st.alpha : 1)*1e6)/1e6;
  const real = a => a.boost ? a.ctr/100*B_REAL_CVR[st.scn]/100*a.bid*1000 : a.ecpm;
  const ranked = () => ADS.slice().sort((x, y) => score(y) - score(x) || x.i - y.i);
  const realRanked = () => ADS.slice().sort((x, y) => real(y) - real(x) || x.i - y.i);

  /* ---------- ledgers + lamp (HTML) ---------- */
  function renderBooks(){
    const r = ranked(), win = r[0];
    bookRank.innerHTML = r.map((a, k) => `<li class="${a === win ? 'win' : ''}${a.boost ? ' is-b' : ''}"><span class="rk num">${k + 1}</span><span class="nm"><b>${a.id}</b> ${B(a.name.zh, a.name.en)}</span>` +
      `<span class="v num">${a.boost && st.alpha > 1 ? `<small>${f1(a.ecpm)}×${st.alpha.toFixed(2)}</small>` : ''}${f1(score(a))}</span></li>`).join('');
    bookReal.innerHTML = realRanked().map((a, k) => `<li class="${a === win ? 'win' : ''}${a.boost ? ' is-b' : ''}"><span class="rk num">${k + 1}</span><span class="nm"><b>${a.id}</b> ${B(a.name.zh, a.name.en)}</span>` +
      `<span class="v num">${a.boost && st.scn === 'under' ? `<small>${B('按实际 5.0%', 'at actual 5.0%')}</small>` : ''}${f1(real(a))}</span></li>`).join('');
    const A = ADS[0], Bd = ADS[1], flipped = win === Bd, diff = flipped ? real(Bd) - real(A) : 0;
    let cls, big, txt;
    if (!flipped){
      cls = 'idle'; big = '0';
      txt = st.scn === 'under'
        ? B(`B 仍排第二，广告位归 A。按实际转化率 5.0% 计算，B 的真实价值为 <b class="num">${f1(real(Bd))}</b>，高于 A；但模型低估了 B 的转化率，不加系数时 B 无法获得这个位置。`,
            `B still ranks second and A keeps the slot. At its actual conversion rate of 5.0%, B is worth <b class="num">${f1(real(Bd))}</b>, more than A, but the model underestimates B's conversion rate, so B cannot win the slot without a multiplier.`)
        : B(`B 仍排第二，广告位归 A。B 没有获得额外曝光，预期花费 diff 为 0；α 超过 <b class="num">1.2</b> 后 B 才会排到第一。`,
            `B still ranks second and A keeps the slot. B receives no additional exposure, so the expected-spend delta is 0. B moves into first place once α exceeds <b class="num">1.2</b>.`);
    } else if (diff < 0){
      cls = 'loss'; big = '−' + f1(-diff);
      txt = B(`B 排到第一并获得广告位，曝光增加，说明策略已经生效。去掉系数后，B 的真实价值为 <b class="num">${f1(real(Bd))}</b>，被替换的 A 为 <b class="num">${f1(real(A))}</b>，预期花费 diff 为负，这次替换没有带来真实收益。`,
              `B moves into first place and wins the slot, so its exposure increases and the strategy has taken effect. With α removed, B is worth <b class="num">${f1(real(Bd))}</b> and the displaced A was worth <b class="num">${f1(real(A))}</b>. The expected-spend delta is negative, so this swap brings no real gain.`);
    } else {
      cls = 'gain'; big = '+' + f1(diff);
      txt = B(`B 排到第一并获得广告位。按实际转化率计算，B 的真实价值为 <b class="num">${f1(real(Bd))}</b>，高于被替换的 A（<b class="num">${f1(real(A))}</b>），预期花费 diff 为正，这次替换带来了真实收益。`,
              `B moves into first place and wins the slot. At its actual conversion rate, B is worth <b class="num">${f1(real(Bd))}</b>, more than the displaced A (<b class="num">${f1(real(A))}</b>). The expected-spend delta is positive, so this swap brings a real gain.`);
    }
    lamp.className = 'auc-lamp ' + cls;
    lamp.innerHTML = `<i class="dot" aria-hidden="true"></i><p class="lamp-t">${txt}</p><p class="lamp-n"><small>${B('预期花费 diff', 'Expected-spend Δ')}</small><b class="num">${big}</b></p>`;
    out.value = st.alpha.toFixed(2); out.textContent = st.alpha.toFixed(2);
    range.setAttribute('aria-valuetext', `α ${st.alpha.toFixed(2)}, ${T(flipped ? {zh:'B 排第一', en:'B ranks first'} : {zh:'A 排第一', en:'A ranks first'})}`);
    svg.setAttribute('aria-label', T({zh:`排序分：${r.map(a => a.id + ' ' + f1(score(a))).join('，')}。示意数据`, en:`Ranking scores: ${r.map(a => a.id + ' ' + f1(score(a))).join(', ')}. Illustrative`}));
  }

  /* ---------- stage (isometric columns, SVG) ---------- */
  function draw(){
    const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
    const narrow = W < 420;
    const pad = narrow ? 6 : 14, slotW = (W - pad*2)/4, bw = Math.min(narrow ? 40 : 58, slotW*.46);
    const dx = bw*.46, dy = -bw*.26;
    const y0 = H - (narrow ? 74 : 82), top = narrow ? 76 : 50, k = (y0 - top + dy)/46;
    const cx = s => pad + slotW*(s + .5) - (bw + dx)/2;     // left edge of the front face for slot s
    const r = ranked();
    let s = `<defs><pattern id="auc-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${COL.boost.f}"/><rect width="2.4" height="6" fill="${COL.boost.s}" fill-opacity=".55"/></pattern></defs>`;

    // floor plates, one per rank
    for (let k2 = 0; k2 < 4; k2++){
      const x = cx(k2) - 10, w = bw + 20, y = y0 + 8;
      const on = k2 === 0;
      s += `<path d="M${x} ${y} L${x + w} ${y} L${x + w + dx} ${y + dy} L${x + dx} ${y + dy} Z" fill="${on ? '#EFDCD6' : '#E3E9EB'}" stroke="${on ? '#a8432c' : '#C3CCD2'}" stroke-width="${on ? 1.5 : 1}"/>`;
      const lx = x + (w + dx)/2;
      s += `<text x="${lx}" y="${y + (narrow ? 19 : 21)}" text-anchor="middle" font-size="12" fill="${on ? '#8a3522' : '#56626E'}" font-weight="${on ? 600 : 400}">${T(on ? (narrow ? {zh:'广告位', en:'the slot'} : {zh:'第 1 名，获得广告位', en:'#1, wins the slot'}) : {zh:`第 ${k2 + 1} 名`, en:`#${k2 + 1}`})}</text>`;
    }

    // threshold: A's score
    const yA = y0 - 36*k;
    s += `<line x1="${pad}" x2="${W - pad}" y1="${yA + dy/2}" y2="${yA + dy/2}" stroke="#4E5A66" stroke-width="1" stroke-dasharray="4 4"/>`;
    s += `<text x="${W - pad}" y="${yA + dy/2 - 6}" text-anchor="end" font-size="12" fill="#3F4C58">${T({zh:'A 的排序分 36.0', en:"A's score 36.0"})}</text>`;

    const prism = (x, yb, h, c) => { // front, side, top
      const yt = yb - h;
      return `<path d="M${x + bw} ${yb} L${x + bw + dx} ${yb + dy} L${x + bw + dx} ${yt + dy} L${x + bw} ${yt} Z" fill="${c.side}"/>` +
             `<rect x="${x}" y="${yt}" width="${bw}" height="${Math.max(h, .5)}" fill="${c.front}"/>` +
             (c.top ? `<path d="M${x} ${yt} L${x + dx} ${yt + dy} L${x + bw + dx} ${yt + dy} L${x + bw} ${yt} Z" fill="${c.top}"/>` : '');
    };
    const order = ADS.slice().sort((a, b) => st.pos[a.id] - st.pos[b.id]);
    order.forEach(a => {
      const x = cx(st.pos[a.id]), hBase = a.ecpm*k, sc = score(a), hAll = sc*k;
      const base = COL[a.id].f, side = mix(base, '#15202B', .28), topc = mix(base, '#ffffff', .32);
      const isBoosted = a.boost && st.alpha > 1.0001;
      s += prism(x, y0, hBase, {front:base, side, top:isBoosted ? null : topc});
      if (isBoosted){
        const hb = hAll - hBase;
        s += prism(x, y0 - hBase, hb, {front:'url(#auc-hatch)', side:'#E2C1B7', top:'#F5E3DD'});
        s += `<rect x="${x}" y="${y0 - hAll}" width="${bw}" height="${hb}" fill="none" stroke="#a8432c" stroke-width="1"/>`;
      }
      const vx = x + (bw + dx)/2, vy = y0 - hAll + dy - 8, lead = r[0] === a;
      s += `<text x="${vx}" y="${vy}" text-anchor="middle" font-size="${narrow ? 15 : 18}" font-family="Newsreader Variable, Songti SC, serif" fill="${a.boost ? '#8a3522' : '#15202B'}" style="font-variant-numeric:tabular-nums">${f1(sc)}</text>`;
      // name under the plate
      const ny = y0 + (narrow ? 45 : 54);
      const nc = a.boost ? '#8a3522' : '#15202B';
      if (narrow){ // letter on one line, name under it, so long English names don't collide
        s += `<text x="${vx}" y="${ny}" text-anchor="middle" font-size="14" font-weight="600" fill="${nc}">${a.id}</text>`;
        s += `<text x="${vx}" y="${ny + 16}" text-anchor="middle" font-size="12" fill="${nc}">${T(a.name)}</text>`;
      } else {
        s += `<text x="${vx}" y="${ny}" text-anchor="middle" font-size="14" font-weight="600" fill="${nc}">${a.id} ${T(a.name)}</text>`;
        s += `<text x="${vx}" y="${ny + 17}" text-anchor="middle" font-size="12" fill="#56626E" style="font-variant-numeric:tabular-nums">${a.ctr.toFixed(1)}% × ${a.cvr.toFixed(1)}% × ${a.bid}</text>`;
      }
      if (lead && a.boost) s += `<text x="${vx}" y="${vy - (narrow ? 17 : 21)}" text-anchor="middle" font-size="12" font-weight="600" fill="#a8432c">${T({zh:'被提升', en:'boosted'})}</text>`;
    });
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H);
    svg.innerHTML = s;
  }

  /* ---------- motion ---------- */
  function step(){
    st.raf = 0; const r = ranked(); let moving = false;
    r.forEach((a, k2) => { const d = k2 - st.pos[a.id];
      if (Math.abs(d) > .002 && !reduce){ st.pos[a.id] += d*.16; moving = true; } else st.pos[a.id] = k2; });
    draw();
    if (moving && st.visible) st.raf = requestAnimationFrame(step);
    else if (moving){ r.forEach((a, k2) => st.pos[a.id] = k2); draw(); }   // off screen: jump to the end
  }
  const kick = () => { if (!st.raf) st.raf = requestAnimationFrame(step); };
  function setAlpha(v, fromUser){
    st.alpha = Math.max(1, Math.min(1.5, Math.round(v*100)/100));
    if (fromUser) st.touched = true;
    if (+range.value !== st.alpha) range.value = st.alpha.toFixed(2);
    range.style.setProperty('--fill', ((st.alpha - 1)/.5*100).toFixed(1) + '%');
    renderBooks(); kick();
  }
  range.addEventListener('input', () => setAlpha(+range.value, true));
  scnBtns.forEach(b => b.addEventListener('click', () => {
    st.scn = b.dataset.scn; st.touched = true;
    scnBtns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    renderBooks(); kick();
  }));

  if ('ResizeObserver' in window) new ResizeObserver(() => draw()).observe(stage);
  if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(e => { st.visible = e.isIntersecting; if (st.visible) kick(); })).observe(stage);
  S.onLang(() => { renderBooks(); draw(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  setAlpha(1);

  // one gentle demo so the slider gets noticed: 1.00 → 1.30, stops if the reader touches anything
  if (!reduce){
    setTimeout(() => {
      if (st.touched) return;
      const t0 = performance.now(), dur = 1600, a0 = 1, a1 = 1.3;
      const run = now => { if (st.touched) return; const p = Math.min(1, (now - t0)/dur), e = p < .5 ? 2*p*p : 1 - Math.pow(-2*p + 2, 2)/2;
        setAlpha(a0 + (a1 - a0)*e); if (p < 1) requestAnimationFrame(run); };
      requestAnimationFrame(run);
    }, 1100);
  } else setAlpha(1.3);
}

window.Auction = {init, ADS};
})();
