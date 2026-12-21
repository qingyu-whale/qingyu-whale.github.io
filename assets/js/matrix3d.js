/* =====================================================================
   matrix3d.js — ApprenticeBench hero: 6 conditions × 5 learning signals
   as a field of cubes.  Filled cobalt = on, wireframe = off, translucent
   = placebo (same amount of old files, no pattern).  The "everything on"
   row sits on a tinted plate.  Hovering or tapping a row (or its label)
   shows the question that condition answers; dragging tilts the grid.
   ES module:
     <script type="module">import {initMatrix} from '../assets/js/matrix3d.js'; initMatrix(el, data);</script>
   Markup inside el:
     .mx-box > .mx-stage, .mx-cols, ol.mx-rows      .mx-read (role=status)
   data: {cols:[{zh,en,szh,sen}], rows:[{zh,en,cells:[0|1|2], q:{zh,en}, how:{zh,en}}], full, sel}
   Falls back to a static SVG (oblique cubes) without WebGL or with reduced motion.
   ===================================================================== */
const Site = window.Site;

export async function initMatrix(root, D){
  const box = root.querySelector('.mx-box'), stage = root.querySelector('.mx-stage');
  const rowsEl = root.querySelector('.mx-rows'), colsEl = root.querySelector('.mx-cols'), read = root.querySelector('.mx-read');
  const NR = D.rows.length, NC = D.cols.length, FULL = D.full;
  const reduce = Site.reduceMotion();
  const st = {sel: D.sel != null ? D.sel : FULL, hot: -1, lay: null};
  let eng = null;

  /* ---------- labels ---------- */
  rowsEl.innerHTML = D.rows.map((r, i) => `<li><button type="button" class="mx-row${i === FULL ? ' full' : ''}" data-i="${i}" aria-pressed="false">${Site.B(r.zh, r.en)}</button></li>`).join('');
  colsEl.innerHTML = D.cols.map(c => `<span class="mx-col"><span class="l">${Site.B(c.zh, c.en)}</span><span class="s">${Site.B(c.szh, c.sen)}</span></span>`).join('');
  const rowBtns = [...rowsEl.querySelectorAll('.mx-row')], colEls = [...colsEl.querySelectorAll('.mx-col')];

  function renderRead(){
    const i = st.hot >= 0 ? st.hot : st.sel, r = D.rows[i];
    const on = r.cells.map((v, c) => v === 1 ? D.cols[c] : null).filter(Boolean);
    const gives = on.length ? on.map(c => Site.B(c.zh, c.en)).join(Site.B('、', ', ')) : Site.B('无', 'none');
    read.innerHTML = `<div class="mx-read-l"><p class="mx-tag">${Site.B('当前条件', 'Condition')}</p><p class="mx-name">${Site.B(r.zh, r.en)}</p></div>
      <div class="mx-read-r"><p class="mx-q">${Site.B(r.q.zh, r.q.en)}</p><p class="mx-how">${Site.B('提供：', 'Provided: ')}${gives}${r.cells.includes(2) ? Site.B('；往届资料替换为不含规律的旧稿', '; past files replaced with ones that contain no pattern') : ''}<br>${Site.B(r.how.zh, r.how.en)}</p></div>`;
    rowBtns.forEach((b, k) => { b.classList.toggle('is-hot', k === st.hot); b.classList.toggle('is-sel', k === st.sel); b.setAttribute('aria-pressed', String(k === st.sel)); });
  }
  function setHot(i){ if (st.hot === i) return; st.hot = i; renderRead(); eng && eng.paint(); }
  function setSel(i){ st.sel = i; renderRead(); eng && eng.paint(); }
  rowBtns.forEach((b, i) => {
    b.addEventListener('pointerenter', () => setHot(i)); b.addEventListener('pointerleave', () => setHot(-1));
    b.addEventListener('focus', () => setHot(i)); b.addEventListener('blur', () => setHot(-1));
    b.addEventListener('click', () => setSel(i));
  });

  /* ---------- layout in px ---------- */
  function computeLayout(){
    const w = box.clientWidth, h = box.clientHeight, mobile = w < 560;
    const LW = mobile ? 86 : 138, TOP = mobile ? 30 : 48;
    const ax0 = LW + (mobile ? 12 : 22), ax1 = w - (mobile ? 4 : 18), ay0 = TOP + 8, ay1 = h - (mobile ? 6 : 12);
    const p = Math.min((ax1 - ax0)/NC, (ay1 - ay0)/NR, mobile ? 58 : 84);
    const px = Math.min((ax1 - ax0)/NC, p*1.32);            // columns may spread wider than rows
    return {w, h, mobile, LW, TOP, p, px, hs:px/p, gx:(ax0 + ax1)/2, gy:(ay0 + ay1)/2};
  }
  function placeLabels(rowPts, colPts){
    const l = st.lay;
    rowBtns.forEach((b, i) => { const q = rowPts[i]; const li = b.parentNode;
      li.style.width = l.LW + 'px'; li.style.transform = `translate(${(q.x - l.LW - (l.mobile ? 8 : 14)).toFixed(1)}px, ${(q.y - li.offsetHeight/2).toFixed(1)}px)`; });
    colEls.forEach((c, i) => { const q = colPts[i], cw = Math.max(l.px*.96, 44);
      c.style.width = cw.toFixed(1) + 'px'; c.style.transform = `translate(${(q.x - cw/2).toFixed(1)}px, ${(q.y - c.offsetHeight).toFixed(1)}px)`; });
  }

  /* ---------- static SVG: oblique cubes ---------- */
  function svgEngine(){
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'); stage.appendChild(svg);
    svg.addEventListener('pointerover', e => { const t = e.target.closest('[data-r]'); setHot(t ? +t.dataset.r : -1); });
    svg.addEventListener('pointerleave', () => setHot(-1));
    svg.addEventListener('click', e => { const t = e.target.closest('[data-r]'); if (t) setSel(+t.dataset.r); });
    let l = null;
    const P = {c:'#2247c2', top:'#5a78d6', side:'#17338f', off:'#8F9BA6', offFill:'rgba(255,255,255,.55)', tint:'#D8DFF3'};
    function draw(){
      if (!l) return;
      const {w, h, p, px, gx, gy} = l, s = p*.6, d = p*.2;
      const cx = c => gx + (c - (NC - 1)/2)*px - d/2, cy = r => gy + (r - (NR - 1)/2)*p + d/2;
      let out = '';
      for (let r = 0; r < NR; r++){
        const y = cy(r), x0 = cx(0) - s/2 - p*.18, x1 = cx(NC - 1) + s/2 + d + p*.18, hot = r === st.hot, sel = r === st.sel;
        const fill = r === FULL ? P.tint : (hot ? 'rgba(255,255,255,.75)' : 'transparent');
        out += `<g data-r="${r}" style="cursor:pointer"><rect x="${x0.toFixed(1)}" y="${(y - s/2 - d - p*.1).toFixed(1)}" width="${(x1 - x0).toFixed(1)}" height="${(s + d + p*.2).toFixed(1)}" fill="${fill}" stroke="${sel ? P.c : 'none'}" stroke-width="1.6"/>`;
        for (let c = 0; c < NC; c++){
          const v = D.rows[r].cells[c], X = cx(c) - s/2, Y = y - s/2;
          const front = `M${X} ${Y}h${s}v${s}h${-s}z`, top = `M${X} ${Y}l${d} ${-d}h${s}l${-d} ${d}z`, side = `M${X + s} ${Y}l${d} ${-d}v${s}l${-d} ${d}z`;
          if (v === 1) out += `<path d="${top}" fill="${P.top}"/><path d="${side}" fill="${P.side}"/><path d="${front}" fill="${P.c}"/>`;
          else if (v === 2) out += `<g fill="${P.c}" fill-opacity=".28" stroke="${P.c}" stroke-width="1"><path d="${top}"/><path d="${side}"/><path d="${front}"/></g>`;
          else out += `<g fill="${P.offFill}" stroke="${P.off}" stroke-width="1"><path d="${front}"/><path d="${top}"/><path d="${side}"/></g>`;
        }
        out += '</g>';
      }
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.innerHTML = out;
      placeLabels(D.rows.map((_, r) => ({x:cx(0) - s/2, y:cy(r)})), D.cols.map((_, c) => ({x:cx(c) + d/2, y:cy(0) - p*.46 - d - 4})));
    }
    return {animated:false, layout(x){ l = x; draw(); }, paint: draw};
  }

  /* ---------- Three.js ---------- */
  async function threeEngine(){
    const THREE = await import('three');
    const canvas = document.createElement('canvas'); stage.appendChild(canvas);
    const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setClearColor(0x000000, 0);
    const FOV = 24, DIST = 22;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, .1, 100);
    camera.position.set(0, 0, DIST); camera.lookAt(0, 0, 0);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c3cc, 1.7));
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-5, 7, 9); scene.add(key);
    const rim = new THREE.DirectionalLight(0xdfe7ff, .5); rim.position.set(6, -3, 4); scene.add(rim);

    const COB = new THREE.Color('#2247c2');
    const pivot = new THREE.Group(); scene.add(pivot);
    const grid = new THREE.Group(); pivot.add(grid);
    const S = .62, boxGeo = new THREE.BoxGeometry(1, 1, 1), edgeGeo = new THREE.EdgesGeometry(boxGeo);
    const plateGeo = new THREE.PlaneGeometry(1, 1);
    const plateEdge = new THREE.EdgesGeometry(plateGeo);
    const hits = [], cells = [], plates = [];
    for (let r = 0; r < NR; r++){
      const row = new THREE.Group(); row.position.y = (NR - 1)/2 - r; grid.add(row);
      const plate = new THREE.Mesh(plateGeo, new THREE.MeshBasicMaterial({color: r === FULL ? '#C9D4F2' : '#ffffff', transparent:true, opacity: r === FULL ? .95 : 0, depthWrite:false}));
      plate.scale.set(1, .9, 1); plate.position.z = -S/2 - .04; plate.userData.r = r;
      const outline = new THREE.LineSegments(plateEdge, new THREE.LineBasicMaterial({color:COB, transparent:true, opacity:0}));
      outline.scale.copy(plate.scale); outline.position.z = plate.position.z + .001;
      row.add(plate, outline); hits.push(plate);
      plates.push({row, plate, outline, lift:0});
      for (let c = 0; c < NC; c++){
        const v = D.rows[r].cells[c], g = new THREE.Group(); g.userData.c = c; row.add(g);
        let mesh, edges;
        if (v === 1){
          mesh = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({color:COB, roughness:.48, metalness:.05, emissive:'#0b1f6b', emissiveIntensity:.18}));
          edges = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({color:'#1a3596', transparent:true, opacity:.5}));
        } else if (v === 2){
          mesh = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({color:COB, roughness:.6, transparent:true, opacity:.26, depthWrite:false}));
          edges = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({color:COB, transparent:true, opacity:.9}));
          // a few loose specks inside: same amount of material, no pattern
          const sp = new THREE.Group(), sg = new THREE.BoxGeometry(.13, .13, .13), sm = new THREE.MeshStandardMaterial({color:COB, roughness:.6});
          let seed = 5; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647 - .5;
          for (let k = 0; k < 9; k++){ const q = new THREE.Mesh(sg, sm); q.position.set(rnd()*.7, rnd()*.7, rnd()*.7); q.rotation.set(rnd()*3, rnd()*3, 0); sp.add(q); }
          g.add(sp);
        } else {
          mesh = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({color:'#ffffff', transparent:true, opacity:.42, depthWrite:false}));
          edges = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({color:'#7F8C97', transparent:true, opacity:.85}));
        }
        mesh.userData.r = r; hits.push(mesh);
        g.add(mesh, edges); g.scale.setScalar(S);
        cells.push({g, r, c, v});
      }
    }

    const base = {y:-.42, x:.2};
    const drag = {y:0, x:0, ty:0, tx:0, active:false, moved:false, sx:0, sy:0, oy:0, ox:0, last:0};
    let lay = null, hs = 1, k = 1, t0 = -1, running = true, last = performance.now(), clock = 0;
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), v3 = new THREE.Vector3();

    function rowAt(e){
      const rc = canvas.getBoundingClientRect();
      ndc.set(((e.clientX - rc.left)/rc.width)*2 - 1, -((e.clientY - rc.top)/rc.height)*2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(hits, false)[0];
      return hit ? hit.object.userData.r : -1;
    }
    box.addEventListener('pointerdown', e => { if (e.target.closest('button')) return;
      drag.active = true; drag.moved = false; drag.sx = e.clientX; drag.sy = e.clientY; drag.oy = drag.ty; drag.ox = drag.tx; });
    box.addEventListener('pointermove', e => {
      if (drag.active){ const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
        if (!drag.moved && Math.hypot(dx, dy) > 5){ drag.moved = true; box.classList.add('dragging'); }
        if (drag.moved){ drag.ty = Math.max(-.55, Math.min(.55, drag.oy + dx*.006)); drag.tx = Math.max(-.28, Math.min(.28, drag.ox + dy*.004)); drag.last = performance.now(); }
        return; }
      if (e.target.closest('button')) return;
      const r = rowAt(e); box.style.cursor = r >= 0 ? 'pointer' : 'grab'; setHot(r);
    });
    const end = e => { if (!drag.active) return; drag.active = false; box.classList.remove('dragging');
      if (!drag.moved && e.type === 'pointerup' && !e.target.closest('button')){ const r = rowAt(e); if (r >= 0) setSel(r); } };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    box.addEventListener('pointerleave', e => { if (!drag.active && !e.relatedTarget?.closest?.('.mx')) setHot(-1); });

    const project = (x, y, z) => { v3.set(x, y, z); grid.localToWorld(v3); v3.project(camera); return {x:(v3.x + 1)/2*lay.w, y:(1 - v3.y)/2*lay.h}; };
    function labels(){
      const rp = [], cp = [];
      for (let r = 0; r < NR; r++){ const ly = plates[r].row.position.y, lz = plates[r].row.position.z; rp.push(project(-(NC - 1)/2*hs - S/2 - .12, ly, lz)); }
      for (let c = 0; c < NC; c++) cp.push(project((c - (NC - 1)/2)*hs, (NR - 1)/2 + .56, 0));
      placeLabels(rp, cp);
    }
    function paint(){
      plates.forEach((o, r) => {
        const sel = r === st.sel, hot = r === st.hot;
        o.target = sel ? .34 : hot ? .22 : 0;
        o.plate.material.opacity = r === FULL ? .95 : (hot ? .7 : sel ? .55 : 0);
        o.outline.material.opacity = sel ? 1 : 0;
      });
    }
    const ease = t => { t = Math.max(0, Math.min(1, t)); const c1 = 1.5, c3 = c1 + 1; return 1 + c3*Math.pow(t - 1, 3) + c1*Math.pow(t - 1, 2); };
    function frame(now){
      requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - last)/1000); last = now;
      if (!running || !lay) return;
      clock += dt; if (t0 < 0) t0 = clock;
      const idle = now - drag.last > 2600 && !drag.active;
      if (idle){ drag.ty *= 1 - Math.min(1, dt*1.2); drag.tx *= 1 - Math.min(1, dt*1.2); }
      drag.y += (drag.ty - drag.y)*Math.min(1, dt*10); drag.x += (drag.tx - drag.x)*Math.min(1, dt*10);
      const sway = Math.sin(clock*.45)*.06;
      pivot.rotation.y = base.y + drag.y + sway*(idle ? 1 : .3);
      pivot.rotation.x = base.x + drag.x + Math.sin(clock*.33)*.02;
      plates.forEach(o => { o.lift += ((o.target || 0) - o.lift)*Math.min(1, dt*9); o.row.position.z = o.lift; });
      cells.forEach(q => { const s = ease((clock - t0 - q.r*.08 - q.c*.035)/.55); q.g.scale.setScalar(S*Math.max(.001, s)); });
      renderer.render(scene, camera); labels();
    }
    requestAnimationFrame(frame);
    new IntersectionObserver(es => { running = es[0].isIntersecting && !document.hidden; last = performance.now(); }).observe(box);
    document.addEventListener('visibilitychange', () => { running = !document.hidden; last = performance.now(); });

    return {animated:true, paint,
      layout(l){ lay = l; hs = l.hs;
        cells.forEach(q => { q.g.position.x = (q.c - (NC - 1)/2)*hs; });
        plates.forEach(o => { o.plate.scale.x = o.outline.scale.x = (NC - 1)*hs + S + .5; });
        renderer.setSize(l.w, l.h, false); camera.aspect = l.w/l.h; camera.updateProjectionMatrix();
        k = 2*DIST*Math.tan(FOV/2*Math.PI/180)/l.h;
        pivot.position.set((l.gx - l.w/2)*k, -(l.gy - l.h/2)*k, 0); pivot.scale.setScalar(l.p*k*.9);
        paint(); pivot.updateMatrixWorld(true); renderer.render(scene, camera); labels(); }};
  }

  /* ---------- boot ---------- */
  renderRead();
  st.lay = computeLayout();
  if (Site.hasWebGL() && !reduce){ try { eng = await threeEngine(); } catch (e){ stage.innerHTML = ''; eng = svgEngine(); } }
  else eng = svgEngine();
  root.classList.add(eng.animated ? 'is-3d' : 'is-static');
  const relayout = () => { st.lay = computeLayout(); eng.layout(st.lay); };
  relayout();
  new ResizeObserver(relayout).observe(box);
  window.addEventListener('langchange', () => { renderRead(); requestAnimationFrame(relayout); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  return {select: setSel};
}
