/* =====================================================================
   funnel3d.js — 3D particle funnel with a "diagnose" button (from dir-1),
   redrawn for the light paper palette.  ES module:
     <script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js"}}</script>
     <script type="module">import {initFunnel} from '../assets/js/funnel3d.js'; initFunnel(el, {layers, stuck});</script>
   Markup it expects inside el (see projects/traffic-diagnosis.html):
     .f-stage  .f-leaders  .f-labels  .f-act > .btn-diag   .f-verdict [data-reset]
   Falls back to a static SVG funnel when WebGL is missing or motion is reduced.
   ===================================================================== */
const Site = window.Site;

export async function initFunnel(root, opts){
  const LAY = opts.layers, STUCK = opts.stuck;
  const stage = root.querySelector('.f-stage'), leaders = root.querySelector('.f-leaders'), labelBox = root.querySelector('.f-labels');
  const btn = root.querySelector('.btn-diag'), btnReset = root.querySelector('[data-reset]');
  const reduce = Site.reduceMotion();
  const fmt = n => n.toLocaleString('en-US');
  const W8 = LAY.map(d => Math.log10(d.n) - 2);
  const SURV = W8.map((w, i) => i === 0 ? 1 : w/W8[i-1]);
  const RF = W8.map(w => .22 + .78*(w/W8[0]));
  const state = {diag:false, hot:-1, lock:-1, scanning:false, layout:null};
  let engine = null;

  /* ---------- labels ---------- */
  labelBox.innerHTML = LAY.map((d, i) => `<li class="f-row" data-i="${i}" tabindex="0">
      <span class="f-name">${Site.B(d.zh, d.en)}</span><span class="f-n num">${fmt(d.n)}</span>
      <span class="f-pr num">${d.pr == null ? Site.B('起点', 'start') : Site.B(`通过率 ${d.pr.toFixed(1)}%，大盘 ${d.med.toFixed(1)}%`, `${d.pr.toFixed(1)}% pass, median ${d.med.toFixed(1)}%`)}</span>
      <span class="f-pr-s num">${d.pr == null ? Site.B('起点', 'start') : `${d.pr.toFixed(1)}% vs ${d.med.toFixed(1)}%`}</span></li>`).join('');
  const rows = [...labelBox.querySelectorAll('.f-row')];

  function computeLayout(){
    const w = stage.clientWidth, h = stage.clientHeight, mobile = w < 560;
    const LW = mobile ? 118 : 214, area = w - LW - (mobile ? 8 : 20);
    const cx = area/2 + (mobile ? 2 : 6);
    const top = h*(mobile ? .14 : .13), bot = h*(mobile ? .86 : .87);
    const ys = LAY.map((_, i) => top + (bot - top)*i/(LAY.length - 1));
    const rTop = Math.min(area/2 - (mobile ? 6 : 18), 250);
    return {w, h, cx, ys, rx: RF.map(f => rTop*f), mobile, LW};
  }
  function drawLeaders(lay){
    const x1 = lay.w - lay.LW;
    let s = '';
    lay.ys.forEach((y, i) => {
      const cls = state.diag && i === STUCK ? 'stuck' : (i === state.hot ? 'hot' : '');
      s += `<g class="${cls}"><line x1="${(lay.cx + lay.rx[i] + 6).toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x1 - 6).toFixed(1)}" y2="${y.toFixed(1)}"/><circle cx="${(lay.cx + lay.rx[i] + 6).toFixed(1)}" cy="${y.toFixed(1)}" r="2.4"/></g>`;
    });
    leaders.setAttribute('viewBox', `0 0 ${lay.w} ${lay.h}`);
    leaders.innerHTML = s;
    rows.forEach((r, i) => { r.style.left = (x1) + 'px'; r.style.width = (lay.LW) + 'px'; r.style.top = (lay.ys[i] - r.offsetHeight/2).toFixed(1) + 'px'; });
  }
  function relayout(){ const lay = computeLayout(); state.layout = lay; if (engine) engine.layout(lay); drawLeaders(lay); }

  function setHot(i){
    if (state.hot === i) return; state.hot = i;
    rows.forEach((r, k) => r.classList.toggle('is-hot', k === i));
    if (state.layout) drawLeaders(state.layout);
    engine && engine.paint();
  }
  const eff = () => state.lock >= 0 ? state.lock : -1;
  rows.forEach((r, i) => {
    r.addEventListener('pointerenter', () => setHot(i)); r.addEventListener('pointerleave', () => setHot(eff()));
    r.addEventListener('focus', () => setHot(i)); r.addEventListener('blur', () => setHot(eff()));
    r.addEventListener('click', () => { state.lock = state.lock === i ? -1 : i; setHot(state.lock >= 0 ? state.lock : i); });
  });
  function applyDiag(on){
    state.diag = on; root.classList.toggle('diag', on);
    rows.forEach((r, k) => r.classList.toggle('is-stuck', on && k === STUCK));
    engine && engine.setDiag(on); if (state.layout) drawLeaders(state.layout);
  }
  function runDiagnose(viaKey){
    if (state.scanning || state.diag) return;
    const done = () => { applyDiag(true); if (viaKey && btnReset) btnReset.focus({preventScroll:true}); };
    if (reduce || !engine || !engine.animated){ done(); return; }
    state.scanning = true; btn.disabled = true; let k = 0;
    const tick = () => {
      rows.forEach((r, j) => r.classList.toggle('is-scan', j === k)); engine.pulse(k); k++;
      if (k <= STUCK) setTimeout(tick, 280);
      else setTimeout(() => { rows.forEach(r => r.classList.remove('is-scan')); state.scanning = false; btn.disabled = false; done(); }, 320);
    };
    tick();
  }
  btn.addEventListener('click', e => runDiagnose(e.detail === 0));
  if (btnReset) btnReset.addEventListener('click', e => { applyDiag(false); if (e.detail === 0) btn.focus({preventScroll:true}); });

  /* ---------- static SVG funnel ---------- */
  function svgEngine(){
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'); stage.appendChild(svg);
    let lay = null;
    const rnd = seed => { let s = seed; return () => (s = (s*16807) % 2147483647)/2147483647; };
    function draw(){
      if (!lay) return;
      const {w, h, cx, ys, rx} = lay, ry = rx.map((r, i) => r*(.13 + .03*i));
      let s = '';
      for (let m = 0; m < 16; m++){ const a = Math.PI*2*m/16; let d = '';
        ys.forEach((y, i) => { d += (i ? 'L' : 'M') + (cx + rx[i]*Math.cos(a)).toFixed(1) + ' ' + (y + ry[i]*Math.sin(a)).toFixed(1); });
        s += `<path d="${d}" fill="none" stroke="#B7C2CA" stroke-width="1" opacity="${Math.sin(a) > 0 ? .9 : .45}"/>`; }
      const r = rnd(7);
      for (let i = 0; i < LAY.length; i++){
        const count = Math.round(70*W8[i]/W8[0]) + 8, y0 = ys[i], y1 = i < LAY.length - 1 ? ys[i+1] : ys[i] + 40;
        for (let k = 0; k < count; k++){ const t = r(), yy = y0 + (y1 - y0)*t;
          const rad = (rx[i] + ((i < LAY.length - 1 ? rx[i+1] : rx[i]*.5) - rx[i])*t)*Math.sqrt(r())*.9, a = r()*Math.PI*2;
          s += `<circle cx="${(cx + rad*Math.cos(a)).toFixed(1)}" cy="${(yy + rad*Math.sin(a)*.16).toFixed(1)}" r="1.5" fill="#3F4C58" opacity="${(.3 + r()*.45).toFixed(2)}"/>`; } }
      if (state.diag){ const r2 = rnd(31);
        for (let k = 0; k < 80; k++){ const a = r2()*Math.PI*2, d = rx[STUCK]*(1.05 + r2()*.55);
          s += `<circle cx="${(cx + d*Math.cos(a)).toFixed(1)}" cy="${(ys[STUCK] + d*Math.sin(a)*.2 + r2()*46).toFixed(1)}" r="${(1.4 + r2()*1.6).toFixed(1)}" fill="#e39a1e" opacity="${(.5 + r2()*.45).toFixed(2)}"/>`; } }
      ys.forEach((y, i) => { const stuck = state.diag && i === STUCK, hot = i === state.hot;
        s += `<ellipse cx="${cx}" cy="${y}" rx="${rx[i]}" ry="${ry[i]}" fill="${stuck ? 'rgba(227,154,30,.2)' : 'rgba(255,255,255,.35)'}" stroke="${stuck ? '#c98410' : hot ? '#15202B' : '#56626E'}" stroke-width="${stuck ? 2.4 : hot ? 1.8 : 1.2}"/>`; });
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.innerHTML = s;
    }
    return {animated:false, layout(l){ lay = l; draw(); }, paint: draw, setDiag: draw, pulse(){}};
  }

  /* ---------- Three.js funnel ---------- */
  async function threeEngine(){
    const THREE = await import('three');
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true});
    stage.appendChild(canvas);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, .1, 100);
    camera.position.set(0, 3.4, 16); camera.lookAt(0, 0, 0);
    const C = {ring:new THREE.Color('#6B7782'), ringHi:new THREE.Color('#15202B'), amber:new THREE.Color('#d98c12'),
      flow:new THREE.Color('#2B3A48'), dim:new THREE.Color('#9AA6B0'), exit:new THREE.Color('#b87308'), wall:new THREE.Color('#AEB9C1'), debris:new THREE.Color('#e39a1e')};
    const group = new THREE.Group(); scene.add(group); const spin = new THREE.Group(); group.add(spin);
    const Y = LAY.map(() => 0), R = LAY.map(() => 1);
    const circlePts = []; for (let k = 0; k < 160; k++){ const a = k/160*Math.PI*2; circlePts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a))); }
    const circleGeo = new THREE.BufferGeometry().setFromPoints(circlePts);
    const tickPos = []; for (let k = 0; k < 72; k++){ const a = k/72*Math.PI*2; tickPos.push(Math.cos(a), 0, Math.sin(a)); }
    const tickGeo = new THREE.BufferGeometry(); tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(tickPos, 3));
    const discGeo = new THREE.CircleGeometry(1, 96); discGeo.rotateX(-Math.PI/2);
    const layers = LAY.map(() => {
      const ring = new THREE.LineLoop(circleGeo, new THREE.LineBasicMaterial({color:C.ring, transparent:true, opacity:.9}));
      const ticks = new THREE.Points(tickGeo, new THREE.PointsMaterial({color:C.ring, size:2, sizeAttenuation:false, transparent:true, opacity:.6}));
      const disc = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:.28, depthWrite:false, side:THREE.DoubleSide}));
      const glow = new THREE.Mesh(new THREE.TorusGeometry(1, .022, 6, 180), new THREE.MeshBasicMaterial({color:C.amber, transparent:true, opacity:0, depthWrite:false}));
      glow.rotation.x = Math.PI/2;
      const g = new THREE.Group(); g.add(ring, disc); spin.add(ticks); group.add(g); group.add(glow);
      return {g, ring, ticks, disc, glow, pulse:0};
    });
    let walls = null;
    function buildWalls(){
      if (walls){ spin.remove(walls); walls.geometry.dispose(); }
      const pos = [], M = 22;
      for (let m = 0; m < M; m++){
        const a = m/M*Math.PI*2, ca = Math.cos(a), sa = Math.sin(a);
        const pts = [new THREE.Vector3(R[0]*ca, Y[0] + .55, R[0]*sa)];
        for (let i = 0; i < LAY.length; i++) pts.push(new THREE.Vector3(R[i]*ca, Y[i], R[i]*sa));
        pts.push(new THREE.Vector3(R[4]*.5*ca, Y[4] - .75, R[4]*.5*sa));
        const s = new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(90);
        for (let k = 0; k < s.length - 1; k++) pos.push(s[k].x, s[k].y, s[k].z, s[k+1].x, s[k+1].y, s[k+1].z);
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      walls = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({color:C.wall, transparent:true, opacity:.55})); spin.add(walls);
    }
    const N = state.layout && state.layout.mobile ? 1100 : 2400;
    const pos = new Float32Array(N*3), col = new Float32Array(N*3), alp = new Float32Array(N), siz = new Float32Array(N);
    const py = new Float32Array(N), th = new Float32Array(N), rho = new Float32Array(N), sp = new Float32Array(N);
    const nx = new Int8Array(N), mode = new Uint8Array(N), lay = new Int8Array(N);
    const vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N), life = new Float32Array(N), lifeMax = new Float32Array(N);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alp, 1)); geo.setAttribute('aSize', new THREE.BufferAttribute(siz, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms:{uPR:{value:renderer.getPixelRatio()}},
      vertexShader:`attribute vec3 aColor; attribute float aAlpha; attribute float aSize; uniform float uPR; varying vec3 vC; varying float vA;
        void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = aSize*uPR*(16.0/-mv.z); vC = aColor; vA = aAlpha; }`,
      fragmentShader:`varying vec3 vC; varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard; float a = smoothstep(0.5, 0.2, d); gl_FragColor = vec4(vC, a*vA); }`,
      transparent:true, depthWrite:false, blending:THREE.NormalBlending
    });
    const points = new THREE.Points(geo, mat); points.frustumCulled = false; group.add(points);
    function radiusAt(y){
      if (y >= Y[0]) return R[0];
      for (let i = 0; i < LAY.length - 1; i++) if (y >= Y[i+1]){ const t = (Y[i] - y)/(Y[i] - Y[i+1]); return R[i] + (R[i+1] - R[i])*t; }
      const t = Math.min(1, (Y[4] - y)/.75); return R[4]*(1 - .5*t);
    }
    function setCol(i, c){ col[i*3] = c.r; col[i*3+1] = c.g; col[i*3+2] = c.b; }
    function spawn(i, scatter){
      py[i] = scatter ? Y[0] + .9 - Math.random()*(Y[0] - Y[4] + 1.6) : Y[0] + .4 + Math.random();
      th[i] = Math.random()*Math.PI*2; rho[i] = Math.sqrt(Math.random())*.92; sp[i] = .5 + Math.random()*.35;
      nx[i] = 0; mode[i] = 0; alp[i] = 0; siz[i] = 2 + Math.random()*1.1;
      if (scatter){ while (nx[i] < LAY.length && py[i] < Y[nx[i]]) nx[i]++; if (nx[i] >= LAY.length) mode[i] = 2; }
      setCol(i, C.flow);
    }
    function deflect(i, k){
      mode[i] = 1; lay[i] = k; const stuck = state.diag && k === STUCK;
      const out = stuck ? .5 + Math.random()*1.6 : .6 + Math.random()*.9, tan = (Math.random() - .5)*(stuck ? 1.2 : .5);
      const c = Math.cos(th[i]), s = Math.sin(th[i]);
      vx[i] = c*out - s*tan; vz[i] = s*out + c*tan; vy[i] = stuck ? -.1 + Math.random()*.5 : .15 + Math.random()*.35;
      lifeMax[i] = life[i] = stuck ? 2.2 + Math.random()*1.6 : .8 + Math.random()*.6;
      setCol(i, stuck ? C.debris : C.dim); siz[i] = stuck ? 3.2 + Math.random()*1.8 : 1.9;
    }
    function step(dt){
      const span = Y[0] - Y[4];
      for (let i = 0; i < N; i++){
        const m = mode[i];
        if (m === 1){
          const stuck = lay[i] === STUCK && state.diag;
          vy[i] -= (stuck ? 1.1 : .8)*dt; const drag = 1 - (stuck ? .35 : .9)*dt; vx[i] *= drag; vz[i] *= drag;
          pos[i*3] += vx[i]*dt; pos[i*3+1] += vy[i]*dt; pos[i*3+2] += vz[i]*dt;
          life[i] -= dt; const f = Math.max(0, life[i]/lifeMax[i]); alp[i] = (stuck ? .95 : .5)*Math.pow(f, 1.3);
          if (life[i] <= 0) spawn(i, false); continue;
        }
        const depth = Math.min(1, Math.max(0, (Y[0] - py[i])/span));
        py[i] -= sp[i]*(1 + 1.5*depth)*dt; th[i] += (.18 + .6*depth)*dt;
        if (m === 0){
          while (nx[i] < LAY.length && py[i] < Y[nx[i]]){ if (nx[i] > 0 && Math.random() > SURV[nx[i]]){ deflect(i, nx[i]); break; } nx[i]++; }
          if (mode[i] === 1) continue;
          if (nx[i] >= LAY.length) mode[i] = 2;
        }
        const r = rho[i]*radiusAt(py[i]);
        pos[i*3] = r*Math.cos(th[i]); pos[i*3+1] = py[i]; pos[i*3+2] = r*Math.sin(th[i]);
        if (mode[i] === 2){ const f = 1 - Math.min(1, (Y[4] - py[i])/.9); alp[i] = .9*f; setCol(i, C.exit); if (f <= 0) spawn(i, false); }
        else { const fin = Math.min(1, (Y[0] + 1.4 - py[i])/.9); alp[i] = .62*Math.max(0, fin); }
      }
      for (const k of ['position', 'aColor', 'aAlpha', 'aSize']) geo.attributes[k].needsUpdate = true;
    }
    function paint(){
      layers.forEach((o, i) => {
        const stuck = state.diag && i === STUCK, hot = i === state.hot, p = o.pulse;
        const c = (stuck ? C.amber : hot ? C.ringHi : C.ring).clone().lerp(C.ringHi, stuck ? 0 : p);
        o.ring.material.color.copy(c); o.ticks.material.color.copy(c);
        o.ring.material.opacity = stuck || hot || p > .05 ? 1 : (state.diag ? .55 : .9);
        o.ticks.material.opacity = stuck || hot ? 1 : (state.diag ? .3 : .55);
        o.disc.material.color.set(stuck ? 0xe39a1e : 0xffffff);
        o.disc.material.opacity = stuck ? .22 : (hot ? .5 : .28) + p*.2;
        o.glow.material.opacity = stuck ? .95 : 0;
      });
    }
    const v3 = new THREE.Vector3();
    function hitZ0(nxs, nys){ v3.set(nxs, nys, .5).unproject(camera).sub(camera.position).normalize(); const t = -camera.position.z/v3.z; return camera.position.clone().add(v3.multiplyScalar(t)); }
    let warmed = false;
    const api = {
      animated:true, paint,
      layout(l){
        renderer.setSize(l.w, l.h, false); camera.aspect = l.w/l.h; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
        const ncx = (l.cx/l.w)*2 - 1;
        l.ys.forEach((y, i) => { const ny = -(y/l.h*2 - 1), p = hitZ0(ncx, ny); Y[i] = p.y; if (i === 0) group.position.x = p.x;
          const q = hitZ0(((l.cx + l.rx[i])/l.w)*2 - 1, ny); R[i] = Math.abs(q.x - p.x); });
        layers.forEach((o, i) => { o.g.position.y = Y[i]; o.g.scale.set(R[i], 1, R[i]); o.ticks.position.y = Y[i]; o.ticks.scale.set(R[i], 1, R[i]); o.glow.position.y = Y[i]; o.glow.scale.set(R[i], R[i], 1); });
        buildWalls();
        if (!warmed){ for (let i = 0; i < N; i++) spawn(i, true); for (let k = 0; k < 90; k++) step(1/30); warmed = true; }
        paint(); renderer.render(scene, camera);
      },
      setDiag(){ paint(); },
      pulse(i){ layers[i].pulse = 1; }
    };
    let running = true, last = performance.now();
    function frame(now){
      requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - last)/1000); last = now; if (!running) return;
      spin.rotation.y += dt*.05;
      layers.forEach(o => { if (o.pulse > 0) o.pulse = Math.max(0, o.pulse - dt*2.2); });
      step(dt); paint(); renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
    new IntersectionObserver(es => { running = es[0].isIntersecting && !document.hidden; last = performance.now(); }).observe(stage);
    document.addEventListener('visibilitychange', () => { running = !document.hidden; last = performance.now(); });
    return api;
  }

  /* ---------- boot ---------- */
  state.layout = computeLayout();
  if (Site.hasWebGL() && !reduce){ try { engine = await threeEngine(); } catch (e){ stage.innerHTML = ''; engine = svgEngine(); } }
  else engine = svgEngine();
  root.classList.add(engine.animated ? 'is-3d' : 'is-static');
  relayout();
  new ResizeObserver(() => relayout()).observe(root);
  window.addEventListener('langchange', () => requestAnimationFrame(relayout));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  return {diagnose: () => runDiagnose(false), reset: () => applyDiag(false)};
}
