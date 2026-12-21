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

  const rig = new THREE.Group(); scene.add(rig);              // user rotation sits on top of each scene's own motion
  const S = SCENES[box.dataset.scene](THREE, rig, C);
  let view = S.view || 2.6;

  function size(){
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false);
    const a = w/h; cam.left = -view*a; cam.right = view*a; cam.top = view; cam.bottom = -view;
    cam.updateProjectionMatrix();
  }
  new ResizeObserver(size).observe(stage); size();

  /* hint under the steps */
  const ol = box.querySelector('.pviz-side') || box.querySelector('.pviz-steps');
  const hint = document.createElement('p'); hint.className = 'pviz-hint';
  hint.innerHTML = '<span lang="zh">拖动模型旋转，点步骤切换</span><span lang="en">Drag to turn, click a step to jump</span>';
  ol.after(hint);

  let step = reduce ? steps.length - 1 : 0, t0 = performance.now(), held = false, visible = false, raf = 0;
  let hold = 0;                                                // after a click, stay on that step a while
  const mark = () => steps.forEach((li, i) => li.classList.toggle('on', i === step));
  const go = i => { step = i; t0 = performance.now(); mark(); kick(); };
  mark();
  steps.forEach((li, i) => {
    li.tabIndex = -1;
    li.addEventListener('pointerenter', () => { held = true; go(i); });
    li.addEventListener('pointerleave', () => { held = false; t0 = performance.now(); });
    li.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); hold = performance.now() + 6000; go(i); });
  });

  /* pointer: tilt toward the cursor, drag to turn; a drag never follows the card's link */
  let yaw = 0, yawT = 0, pitchT = 0, pitch = 0, look = 0, lookT = 0, drag = null, dragged = false, hover = false, burst = 0;
  stage.addEventListener('pointerenter', () => { hover = true; kick(); });
  stage.addEventListener('pointerleave', () => { hover = false; pitchT = 0; lookT = 0; kick(); });
  stage.addEventListener('pointermove', e => {
    const r = stage.getBoundingClientRect(), nx = (e.clientX - r.left)/r.width - .5, ny = (e.clientY - r.top)/r.height - .5;
    if (drag){
      const dx = e.clientX - drag.x; if (Math.abs(dx) > 4) dragged = true;
      yawT = drag.yaw + dx*.012;
    } else { pitchT = ny*.22; lookT = nx*.45; }
    kick();
  });
  stage.addEventListener('pointerdown', e => {
    drag = {x: e.clientX, yaw: yawT}; dragged = false; stage.setPointerCapture(e.pointerId); stage.classList.add('grab');
  });
  const end = e => { if (!drag) return; drag = null; stage.classList.remove('grab'); try{ stage.releasePointerCapture(e.pointerId); }catch(_){} };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  stage.addEventListener('click', e => {
    e.preventDefault(); e.stopPropagation();
    if (!dragged){ hold = performance.now() + 6000; burst = performance.now(); go((step + 1) % steps.length); }
  });

  function frame(now){
    raf = 0;
    const el = now - t0;
    if (!reduce && !held && now > hold && el > STEP_MS){ step = (step + 1) % steps.length; t0 = now; mark(); }
    const p = reduce ? 1 : Math.min(1, (now - t0)/900);
    yaw += (yawT - yaw)*.12; pitch += (pitchT - pitch)*.1; look += (lookT - look)*.08;
    rig.rotation.y = yaw + look; rig.rotation.x = pitch;
    const pop = Math.max(0, 1 - (now - burst)/450);           // a small bounce when a click changes the step
    rig.scale.setScalar(1 + .05*Math.sin(pop*Math.PI) + (hover ? .03 : 0));
    S.update(step, ease(p), reduce ? 0 : now/1000, hover);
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
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, .14, 48), mat(THREE, C.paper.clone()));
  plinth.position.y = -1.62; g.add(plinth);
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
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.4, .12, 2.5), mat(THREE, C.paper.clone()));
  plinth.position.y = -1.5; g.add(plinth);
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

/* ---------- 4 · ads & shelf: bid-up → billing discount → expected-spend Δ → shelf reshuffle ---------- */
function auction(THREE, scene, C){
  const root = new THREE.Group(); scene.add(root); root.rotation.y = -.5; root.position.y = -1.15;
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, .08, 2.6), mat(THREE, C.paper.clone()));
  base.position.y = -.04; root.add(base);

  const ads = new THREE.Group(); root.add(ads);
  const vals = [1.25, 1.08, .94, .8, .66], BOOST = 3, A = 1.75, X = r => -1.6 + r*.8;
  const bars = vals.map((v, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(.5, 1, .5), mat(THREE, (i === BOOST ? C.main : C.light).clone()));
    const cap = new THREE.Mesh(new THREE.BoxGeometry(.56, .1, .56), mat(THREE, (i === BOOST ? C.main : C.mid).clone()));
    m.userData = {v, i, cap}; m.position.x = X(i); ads.add(m, cap); return m;
  });
  const slot = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.74, 1.95, .74)),
    new THREE.LineBasicMaterial({color:C.ink, transparent:true, opacity:.35}));
  slot.position.set(X(0), .975, 0); ads.add(slot);
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(.52, 1, .52),
    new THREE.MeshBasicMaterial({color:C.alert, wireframe:true, transparent:true, opacity:0}));
  ads.add(ghost);
  const sparks = [];
  for (let k = 0; k < 14; k++){
    const sp = new THREE.Mesh(new THREE.BoxGeometry(.07, .07, .07), mat(THREE, C.main.clone(), {transparent:true}));
    sp.userData = {a: k/14*Math.PI*2, o: Math.random()}; ads.add(sp); sparks.push(sp);
  }
  /* the advertiser's charge: a stack of coins in front of the boosted ad */
  const coins = [];
  for (let k = 0; k < 7; k++){
    const c = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .07, 24), mat(THREE, C.mid.clone(), {transparent:true}));
    c.userData.k = k; ads.add(c); coins.push(c);
  }

  const shelf = new THREE.Group(); root.add(shelf);
  const tiles = [];
  for (let k = 0; k < 9; k++){
    const tl = new THREE.Mesh(new THREE.BoxGeometry(.62, .42, .62), mat(THREE, C.light.clone()));
    tl.userData = {k, hot: k === 4 || k === 7 || k === 8}; shelf.add(tl); tiles.push(tl);
  }
  const SLOT = k => [(k % 3 - 1)*.78, Math.floor(k/3)];
  let mix = 0;

  return { view: 2.45, update(step, p, t, hover){
    mix += ((step === 3 ? 1 : 0) - mix)*.08;
    ads.position.y = -3.2*mix; ads.visible = mix < .97;
    shelf.position.y = -3.2*(1 - mix); shelf.visible = mix > .03;

    const alpha = step === 0 ? 1 + (A - 1)*p : (step === 3 ? 1 : A);
    const score = i => i === BOOST ? vals[i]*alpha : vals[i];
    const order = vals.map((_, i) => i).sort((a, b) => score(b) - score(a));
    bars.forEach(m => {
      const {i, cap} = m.userData, r = order.indexOf(i);
      const h = i === BOOST ? (step === 2 ? vals[i] : vals[i]*alpha) : vals[i];
      m.scale.y += (h - m.scale.y)*.14; m.position.y = m.scale.y/2;
      m.position.x += (X(r) - m.position.x)*.09;
      m.position.z = i === BOOST && step === 0 ? .25*Math.sin(p*Math.PI) : 0;
      cap.position.set(m.position.x, m.scale.y + .05, m.position.z);
      const displaced = step === 2 && r === 1 && i !== BOOST;
      m.material.color.lerp(i === BOOST ? C.main : (displaced ? C.mid : C.light), .1);
    });
    const won = order[0] === BOOST && step < 3;
    slot.material.opacity += ((won ? .9 : .35) - slot.material.opacity)*.1;
    slot.material.color.lerp(won ? C.main : C.ink, .1);

    const b = bars[BOOST];
    ghost.scale.y = vals[BOOST]*(A - 1); ghost.position.set(b.position.x, vals[BOOST] + ghost.scale.y/2, b.position.z);
    ghost.material.opacity += ((step === 2 ? .95 : 0) - ghost.material.opacity)*.12;

    sparks.forEach(sp => {
      const u = (sp.userData.o + t*.7) % 1;
      sp.position.set(b.position.x + Math.cos(sp.userData.a + t*3)*.42, u*b.scale.y*1.1, b.position.z + Math.sin(sp.userData.a + t*3)*.42);
      sp.material.opacity = step === 0 ? (1 - u) : 0; sp.visible = step === 0;
    });

    /* coins: spend climbs with α (step 1 start), then the discount takes the extra coins away */
    const full = step === 0 ? 3 + 4*p : (step === 1 ? 7 - 4*p : 3);
    coins.forEach(c => {
      const k = c.userData.k, on = k < full - .01;
      const leaving = step === 1 && k >= 3;
      c.position.x = b.position.x + .62; c.position.z = .55;
      const ty = .04 + k*.075 + (leaving ? (1 - Math.min(1, full - k))*.9 : 0);
      c.position.y += (ty - c.position.y)*.2;
      c.material.opacity += ((on ? 1 : 0) - c.material.opacity)*.15;
      c.material.color.lerp(leaving ? C.alert : C.mid, .1);
      c.visible = c.material.opacity > .02;
    });

    tiles.forEach(tl => {
      const {k, hot} = tl.userData;
      const order3 = [4, 7, 8, 0, 1, 2, 3, 5, 6];
      const pos = step === 3 ? order3.indexOf(k) : k;
      const delay = step === 3 ? Math.min(1, Math.max(0, p*3 - pos*.25)) : 1;
      const [tx, row] = SLOT(pos);
      tl.position.x += (tx - tl.position.x)*.12*delay; tl.position.z += ((row - 1)*.78 - tl.position.z)*.12*delay;
      const jump = step === 3 && hot ? Math.max(0, Math.sin(Math.min(1, delay)*Math.PI))*.7 : 0;
      tl.position.y = .21 + jump + (step === 3 && hot ? .05*Math.sin(t*3 + k) : 0);
      tl.material.color.lerp(step === 3 && hot ? C.main : C.light, .1);
    });
    root.rotation.y = -.5 + .08*Math.sin(t*.4) + (hover ? .05 : 0);
  }};
}

const SCENES = {funnel, slabs, matrix, auction};
initCards();
