/* =====================================================================
   pcard3d.js — small 3D models on the home-page project cards.
   Each model acts out the three steps listed beside it; the steps cycle
   every few seconds, and hovering / focusing a step jumps to it.
     <div class="pviz" data-scene="funnel|slabs|matrix|auction">
       <div class="pviz-stage"></div>
       <ol class="pviz-steps"><li>…</li><li>…</li><li>…</li></ol>
     </div>
   No WebGL → the stage hides and the steps stay as a plain list.
   Reduced motion → one still frame of the last step, no cycling.
   ===================================================================== */
const STEP_MS = 2800;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, t) => a + (b - a)*t;
const ease = t => t < .5 ? 2*t*t : 1 - Math.pow(-2*t + 2, 2)/2;

function hasGL(){
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
  catch(e){ return false; }
}

export async function initCards(){
  const boxes = [...document.querySelectorAll('.pviz')];
  if (!boxes.length) return;
  if (!hasGL()){ boxes.forEach(b => b.classList.add('no-gl')); return; }
  const THREE = await import('three');
  boxes.forEach(b => setup(THREE, b));
}

function setup(THREE, box){
  const stage = box.querySelector('.pviz-stage');
  const steps = [...box.querySelectorAll('.pviz-steps li')];
  const card = box.closest('.pcard') || box;
  const css = getComputedStyle(card);
  const C = {
    main: new THREE.Color(css.getPropertyValue('--c').trim() || '#15202B'),
    ink: new THREE.Color('#15202B'),
    paper: new THREE.Color('#F7F9FA'),
    rule: new THREE.Color('#9AA6AF'),
    alert: new THREE.Color('#C8361E'),
  };
  C.light = C.main.clone().lerp(C.paper, .62);
  C.mid = C.main.clone().lerp(C.paper, .3);

  const renderer = new THREE.WebGLRenderer({antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  stage.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 100);
  cam.position.set(7, 6.2, 7); cam.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c2c8, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(4, 8, 3); scene.add(sun);

  const S = SCENES[box.dataset.scene](THREE, scene, C);
  let view = S.view || 2.6;

  function size(){
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false);
    const a = w/h; cam.left = -view*a; cam.right = view*a; cam.top = view; cam.bottom = -view;
    cam.updateProjectionMatrix();
  }
  new ResizeObserver(size).observe(stage); size();

  let step = reduce ? steps.length - 1 : 0, t0 = performance.now(), held = false, visible = false, raf = 0;
  const mark = () => steps.forEach((li, i) => li.classList.toggle('on', i === step));
  const go = i => { step = i; t0 = performance.now(); mark(); kick(); };
  mark();
  steps.forEach((li, i) => {
    li.addEventListener('pointerenter', () => { held = true; go(i); });
    li.addEventListener('pointerleave', () => { held = false; t0 = performance.now(); });
  });
  card.addEventListener('focus', () => { held = false; });

  function frame(now){
    raf = 0;
    const el = now - t0;
    if (!reduce && !held && el > STEP_MS){ step = (step + 1) % steps.length; t0 = now; mark(); }
    const p = reduce ? 1 : Math.min(1, (now - t0)/900);
    S.update(step, ease(p), reduce ? 0 : now/1000);
    renderer.render(scene, cam);
    if (visible && !reduce) raf = requestAnimationFrame(frame);
  }
  function kick(){ if (!raf) raf = requestAnimationFrame(frame); }
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible){ t0 = performance.now(); kick(); } })
    .observe(box);
  kick();
}

/* ---------- shared helpers ---------- */
function mat(THREE, color, opts = {}){
  return new THREE.MeshStandardMaterial(Object.assign({color, roughness:.75, metalness:0}, opts));
}

/* ---------- 1 · traffic funnel: five stages, one stalls, then clears ---------- */
function funnel(THREE, scene, C){
  const g = new THREE.Group(); scene.add(g);
  const N = 5, rings = [], parts = [];
  for (let i = 0; i < N; i++){
    const r = 1.55 - i*.24, y = 1.55 - i*.68;
    const m = mat(THREE, C.light.clone(), {transparent:true, opacity:.92});
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r - .16, .22, 48, 1, true), m);
    m.side = THREE.DoubleSide; ring.position.y = y; g.add(ring);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(r, .035, 8, 64), mat(THREE, C.main.clone()));
    lip.rotation.x = Math.PI/2; lip.position.y = y + .11; g.add(lip);
    rings.push({ring, lip, y, r});
  }
  const dotG = new THREE.SphereGeometry(.06, 10, 8);
  for (let k = 0; k < 26; k++){
    const d = new THREE.Mesh(dotG, mat(THREE, C.ink.clone()));
    d.userData = {a: Math.random()*Math.PI*2, off: Math.random(), rr: Math.random()};
    g.add(d); parts.push(d);
  }
  const BAD = 2;                                    // the stage that stalls
  g.position.y = -.35; g.scale.setScalar(.92);
  return { view: 2.45, update(step, p, t){
    rings.forEach((o, i) => {
      const bad = i === BAD && step === 1, fixed = i === BAD && step === 2;
      const target = bad ? C.alert : (fixed ? C.main : C.light);
      o.ring.material.color.lerp(target, .12);
      o.lip.material.color.lerp(bad ? C.alert : C.main, .12);
      o.lip.scale.setScalar(bad ? 1 + .04*Math.sin(t*8) : 1);
    });
    g.rotation.y = t*.18;
    parts.forEach(d => {
      const u = (d.userData.off + t*.22) % 1;           // 0 top → 1 bottom
      let y = lerp(2.2, -1.6, u);
      const stopY = rings[BAD].y + .25;
      if (step === 1 && y < stopY && d.userData.rr > .25) y = stopY + .08*Math.sin(t*6 + d.userData.a);
      const k = Math.min(N - 1, Math.max(0, (1.55 - y)/.68));
      const r = (1.4 - k*.24)*.55*d.userData.rr;
      d.position.set(Math.cos(d.userData.a + t)*r, y, Math.sin(d.userData.a + t)*r);
      d.visible = y > -1.5;
    });
  }};
}

/* ---------- 2 · merchant memory: five layers fill bottom-up, top two in design ---------- */
function slabs(THREE, scene, C){
  const g = new THREE.Group(); scene.add(g); g.rotation.y = -.35;
  const layers = [];
  for (let i = 0; i < 5; i++){
    const solid = new THREE.Mesh(new THREE.BoxGeometry(3, .1, 2.1), mat(THREE, C.light.clone(), {transparent:true, opacity:.95}));
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(solid.geometry), new THREE.LineBasicMaterial({color:C.main}));
    const bars = new THREE.Group();
    for (let b = 0; b < 6; b++){
      const bar = new THREE.Mesh(new THREE.BoxGeometry(.22, 1, .22), mat(THREE, C.main.clone()));
      bar.position.set(-1.05 + b*.42, 0, (b % 2 ? .35 : -.35)); bar.userData.h = .18 + ((b*37 + i*11) % 7)/14;
      bars.add(bar);
    }
    const l = new THREE.Group(); l.add(solid, edge, bars); g.add(l);
    layers.push({l, solid, edge, bars});
  }
  return { view: 2.25, update(step, p, t){
    // step 0: L1–L2 lit · step 1: L3 lit · step 2: L4–L5 appear as outlines (in design)
    const lit = [step >= 0 ? 1 : 0, step >= 0 ? 1 : 0, step >= 1 ? 1 : 0, step >= 2 ? .5 : 0, step >= 2 ? .5 : 0];
    layers.forEach((o, i) => {
      const gap = .5 + .1*Math.sin(t*.8 + i*.6);
      o.l.position.y = -1.25 + i*gap;
      const on = lit[i], draft = i >= 3;
      o.solid.material.opacity += ((draft ? .18 : (on ? .95 : .35)) - o.solid.material.opacity)*.12;
      o.solid.material.color.lerp(on && !draft ? C.light : C.paper, .12);
      o.bars.children.forEach((b, k) => {
        const h = (on && !draft) ? b.userData.h*(.85 + .15*Math.sin(t*1.6 + k)) : .001;
        b.scale.y += (h - b.scale.y)*.14; b.position.y = .05 + b.scale.y/2;
      });
      o.edge.material.color.copy(draft && step >= 2 ? C.main : (on ? C.main : C.rule));
    });
    g.rotation.y = -.35 + .12*Math.sin(t*.3);
  }};
}

/* ---------- 3 · ApprenticeBench: 6 conditions × 5 phases, heights = scores ---------- */
function matrix(THREE, scene, C){
  const g = new THREE.Group(); scene.add(g);
  const R = 6, K = 5, cubes = [];
  const geo = new THREE.BoxGeometry(.42, 1, .42);
  const score = (r, k) => .25 + .75*((r === 5 ? .9 : .35 + r*.09) * (.55 + k*.11));   // illustrative
  for (let r = 0; r < R; r++) for (let k = 0; k < K; k++){
    const m = new THREE.Mesh(geo, mat(THREE, C.light.clone()));
    m.position.set((k - 2)*.56, 0, (r - 2.5)*.56); m.userData = {r, k, s: score(r, k)};
    m.scale.y = .02; g.add(m); cubes.push(m);
  }
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, .06, 3.8), mat(THREE, C.paper.clone()));
  base.position.y = -.05; g.add(base);
  return { view: 2.1, update(step, p, t){
    cubes.forEach(m => {
      const {r, k, s} = m.userData;
      // step 0: phases fill left → right · step 1: rows split by condition · step 2: final scores, best row marked
      const grown = step === 0 ? Math.max(0, Math.min(1, p*K - k)) : 1;
      const h = step === 0 ? .35*grown : (step === 1 ? .35 + r*.08 : s*1.9);
      m.scale.y += (Math.max(.02, h) - m.scale.y)*.12; m.position.y = m.scale.y/2;
      const best = step === 2 && r === 5;
      const tint = step === 0 ? C.light : (best ? C.main : C.light.clone().lerp(C.mid, r/6));
      m.material.color.lerp(tint, .12);
    });
    g.rotation.y = .5 + .15*Math.sin(t*.35);
  }};
}

/* ---------- 4 · ads & shelf: a boosted bid re-ranks, then the true diff shows ---------- */
function auction(THREE, scene, C){
  const g = new THREE.Group(); scene.add(g); g.rotation.y = -.55; g.position.set(.55, -.75, -.2);
  const vals = [1.15, 1.0, .86, .74, .62, .5], bars = [];
  const BOOST = 3;
  vals.forEach((v, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(.4, 1, .4), mat(THREE, (i === BOOST ? C.main : C.light).clone()));
    m.userData = {v, i}; g.add(m); bars.push(m);
  });
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(.42, 1, .42),
    new THREE.MeshBasicMaterial({color:C.alert, transparent:true, opacity:0, wireframe:true}));
  g.add(ghost);
  const shelf = new THREE.Group(); g.add(shelf);
  for (let i = 0; i < 8; i++){
    const b = new THREE.Mesh(new THREE.BoxGeometry(.5, .32, .5), mat(THREE, C.light.clone()));
    b.userData.i = i; shelf.add(b);
  }
  shelf.position.set(.2, 0, 1.35);
  return { update(step, p, t){
    const boosted = step >= 1 ? 1 : p;                        // α lifts the new-customer ad
    const order = vals.map((v, i) => ({i, v: i === BOOST ? v*(1 + .75*boosted) : v}))
      .sort((a, b) => b.v - a.v).map(o => o.i);
    bars.forEach(m => {
      const {v, i} = m.userData, rank = order.indexOf(i);
      const h = i === BOOST ? v*(step === 0 ? 1 + .75*p : 1.75) : v;
      m.scale.y += (h - m.scale.y)*.12; m.position.y = m.scale.y/2;
      m.position.x += ((rank - 2.5)*.58 - m.position.x)*.1; m.position.z = -.4;
    });
    const tb = bars[BOOST];
    ghost.scale.y = vals[BOOST]*.75; ghost.position.set(tb.position.x, vals[BOOST] + ghost.scale.y/2, -.4);
    ghost.material.opacity += ((step === 1 ? .9 : 0) - ghost.material.opacity)*.12;
    shelf.children.forEach((b, k) => {
      const col = k % 4, row = Math.floor(k/4);
      const on = step === 2;
      const tx = (col - 1.5)*.62, tz = row*.62 - .3;
      const hot = on && (k === 0 || k === 1 || k === 4);
      b.position.x += (tx - b.position.x)*.12; b.position.z += (tz - b.position.z)*.12;
      b.position.y = .16 + (hot ? .08 + .04*Math.sin(t*3 + k) : 0);
      b.material.color.lerp(hot ? C.main : (on ? C.light : C.paper), .12);
    });
    g.rotation.y = -.55 + .1*Math.sin(t*.3);
  }, view: 2.3};
}

const SCENES = {funnel, slabs, matrix, auction};
initCards();
