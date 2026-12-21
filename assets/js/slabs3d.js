/* =====================================================================
   slabs3d.js — five translucent memory layers (L1–L5) for the merchant
   diagnosis page.  Closed when the figure enters the viewport, opens layer by
   layer as you scroll; layer `hot` is green and carries three tags
   ("advice → adopted → result") that loop around its top face.
     <script type="importmap">{"imports":{"three":"…/three.module.js"}}</script>
     <script type="module">import {initSlabs} from '../assets/js/slabs3d.js'; initSlabs(el, {layers, hot, tags});</script>
   Markup inside el:  .sl-stage (canvas or svg)   .sl-over (html labels)
   Falls back to a static SVG (opened) when WebGL is missing or motion is reduced.
   ===================================================================== */
const Site = window.Site;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3)/2;
const SX = 3.4, SZ = 2.4, TH = .07, G0 = .07, G1 = .6;        // slab size, thickness, closed / open gap
const INSET = {x:1.28, z:.82};                                  // tag loop on the hot layer

export async function initSlabs(root, opts){
  const stage = root.querySelector('.sl-stage'), over = root.querySelector('.sl-over');
  const L = opts.layers, HOT = opts.hot, TAGS = opts.tags || [];

  /* ---------- open amount from scroll: 0 when the figure enters, 1 by mid-screen ---------- */
  function scrollTarget(){
    const r = root.getBoundingClientRect(), vh = innerHeight || 800;
    return clamp((vh*.95 - r.top)/(vh*.6), 0, 1);
  }
  // gap below layer k (k = 1..4) for open amount p: lower gaps open first
  const gapAt = (k, p) => G0 + (G1 - G0)*ease(clamp((p - (k - 1)*.13)/.48, 0, 1));
  function loopPoint(u){ // perimeter of the inset rectangle, u in [0,1)
    const a = 2*INSET.x, b = 2*INSET.z, per = 2*(a + b); let d = ((u % 1) + 1) % 1*per;
    if (d < a) return [-INSET.x + d, INSET.z]; d -= a;
    if (d < b) return [INSET.x, INSET.z - d]; d -= b;
    if (d < a) return [INSET.x - d, -INSET.z]; d -= a;
    return [-INSET.x, -INSET.z + d];
  }

  /* ---------- WebGL ---------- */
  async function threeEngine(){
    const THREE = await import('three');
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setClearColor(0x000000, 0);
    stage.appendChild(canvas);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, .1, 200);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xc9d3d8, 2.1));
    const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(3, 8, 5); scene.add(sun);
    const stack = new THREE.Group(); scene.add(stack);
    const box = new THREE.BoxGeometry(SX, TH, SZ), edges = new THREE.EdgesGeometry(box);
    const slabs = L.map((_, i) => {
      const hot = i === HOT, g = new THREE.Group();
      const mesh = new THREE.Mesh(box, new THREE.MeshLambertMaterial({color:hot ? 0x1e5b45 : 0xE2EAED, transparent:true, opacity:hot ? .9 : .6, depthWrite:false}));
      const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({color:hot ? 0x0e3326 : 0x56626E, transparent:true, opacity:hot ? .9 : .6}));
      mesh.renderOrder = i*2; line.renderOrder = i*2 + 1; g.add(mesh, line); stack.add(g);
      return {g, y:0};
    });
    // dashed loop + three markers on the hot layer
    const loop = []; for (let k = 0; k <= 120; k++){ const [x, z] = loopPoint(k/120); loop.push(new THREE.Vector3(x, TH/2 + .004, z)); }
    const dash = new THREE.Line(new THREE.BufferGeometry().setFromPoints(loop), new THREE.LineDashedMaterial({color:0xffffff, dashSize:.09, gapSize:.07, transparent:true, opacity:.85}));
    dash.computeLineDistances(); dash.renderOrder = 20; slabs[HOT].g.add(dash);
    const dotGeo = new THREE.SphereGeometry(.055, 16, 12);
    const dots = TAGS.map(() => { const m = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({color:0xffffff})); m.renderOrder = 21; slabs[HOT].g.add(m); return m; });

    over.innerHTML = labelsHTML();
    const labs = [...over.querySelectorAll('.sl-lab')], tags = [...over.querySelectorAll('.sl-tag')];

    let W = 1, H = 1, room = 0, p = 0;
    const v = new THREE.Vector3();
    function layout(){
      W = Math.max(1, stage.clientWidth); H = Math.max(1, stage.clientHeight);
      renderer.setSize(W, H, false);
      room = W < 520 ? 128 : 190;                                 // space kept on the right for labels
      const aspect = W/H, t = Math.tan(13*Math.PI/180);
      const dW = 5.0/(2*t*aspect*((W - room)/W)), dH = 5.1/(2*t);
      const d = Math.max(dW, dH), az = 38*Math.PI/180, el = 27*Math.PI/180;
      camera.position.set(d*Math.cos(el)*Math.sin(az), d*Math.sin(el), d*Math.cos(el)*Math.cos(az));
      camera.lookAt(0, 0, 0);
      camera.setViewOffset(W, H, room/2, 0, W, H);
      camera.aspect = aspect; camera.updateProjectionMatrix();
    }
    function place(){
      let y = 0; const ys = [0];
      for (let k = 1; k < L.length; k++){ y += TH + gapAt(k, p); ys.push(y); }
      slabs.forEach((s, i) => { s.g.position.y = ys[i] - y/2; });
      stack.updateMatrixWorld(true);
    }
    const toScreen = (obj, x, y, z) => { v.set(x, y, z); obj.localToWorld(v); v.project(camera); return [(v.x + 1)/2*W, (1 - v.y)/2*H]; };
    function overlay(time){
      const open = (k) => clamp((gapAt(Math.max(1, k), p) - .2)/.25, 0, 1);
      slabs.forEach((s, i) => {
        let mx = -1e9, my = 0;
        [[SX/2, SZ/2], [SX/2, -SZ/2], [-SX/2, SZ/2], [-SX/2, -SZ/2]].forEach(([x, z]) => { const q = toScreen(s.g, x, 0, z); if (q[0] > mx){ mx = q[0]; my = q[1]; } });
        labs[i].style.transform = `translate(${(mx + 10).toFixed(1)}px,${(my - 10).toFixed(1)}px)`;
        labs[i].style.opacity = open(Math.max(1, i)).toFixed(2);
      });
      const tagA = clamp((p - .62)/.25, 0, 1), speed = .028;
      tags.forEach((el, k) => {
        const u = time*speed - k/TAGS.length*.62; const [x, z] = loopPoint(u);
        dots[k].position.set(x, TH/2 + .05, z); dots[k].visible = tagA > .05;
        const q = toScreen(slabs[HOT].g, x, TH/2 + .05, z);
        el.style.transform = `translate(${(q[0]).toFixed(1)}px,${(q[1] - 14).toFixed(1)}px) translate(-50%,-100%)`;
        el.style.opacity = tagA.toFixed(2);
      });
    }
    let visible = true, last = performance.now(), clock = 0;
    function frame(now){
      requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - last)/1000); last = now; if (!visible) return;
      clock += dt;
      p += (scrollTarget() - p)*Math.min(1, dt*4.5);
      stack.rotation.y = Math.sin(clock*.25)*.07;
      place(); overlay(clock); renderer.render(scene, camera);
    }
    layout(); p = scrollTarget(); place(); overlay(0); renderer.render(scene, camera);
    requestAnimationFrame(frame);
    new ResizeObserver(() => { layout(); place(); overlay(clock); renderer.render(scene, camera); }).observe(stage);
    new IntersectionObserver(es => { visible = es[0].isIntersecting && !document.hidden; last = performance.now(); }, {rootMargin:'80px'}).observe(root);
    document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });
    root.classList.add('is-3d');
  }

  function labelsHTML(){
    return L.map((d, i) => `<div class="sl-lab${i === HOT ? ' hot' : ''}"><b>L${i + 1}</b><span>${Site.B(d.zh, d.en)}</span></div>`).join('') +
      TAGS.map(t => `<span class="sl-tag">${Site.B(t.zh, t.en)}</span>`).join('');
  }

  /* ---------- static SVG (opened) ---------- */
  function staticEngine(){
    over.innerHTML = '';
    root.classList.add('is-static');
    const draw = (w, P) => {
      const h = stage.clientHeight || 460, narrow = w < 520, room = narrow ? 120 : 190;
      const s = Math.min((w - room)/5.6, h/6.2), cx = (w - room)/2 + 6, cy = h/2 + s*.2;
      const iso = (x, y, z) => [cx + (x - z)*.866*s*.92, cy + (x + z)*.42*s - y*s];
      const gap = G1 + TH, total = gap*(L.length - 1);
      const ink2 = '#3F4C58', green = '#1e5b45';
      let out = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">`, tagsOut = '';
      L.forEach((d, i) => {
        const y = i*gap - total/2, hot = i === HOT, top = TH/2;
        const c = [[-SX/2, -SZ/2], [SX/2, -SZ/2], [SX/2, SZ/2], [-SX/2, SZ/2]].map(([x, z]) => iso(x, y + top, z));
        const b = [[SX/2, -SZ/2], [SX/2, SZ/2], [-SX/2, SZ/2]].map(([x, z]) => iso(x, y - top, z));
        const pt = a => a.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ');
        out += `<polygon points="${pt([c[1], c[2], b[1], b[0]])}" fill="${hot ? '#163f31' : '#C9D4D9'}" opacity=".9"/>`;
        out += `<polygon points="${pt([c[2], c[3], b[2], b[1]])}" fill="${hot ? '#245f4a' : '#D5DEE2'}" opacity=".9"/>`;
        out += `<polygon points="${pt(c)}" fill="${hot ? green : '#E6EDEF'}" fill-opacity="${hot ? .95 : .75}" stroke="${hot ? '#0e3326' : '#56626E'}" stroke-width="1"/>`;
        if (hot){
          const lp = [[-INSET.x, INSET.z], [INSET.x, INSET.z], [INSET.x, -INSET.z], [-INSET.x, -INSET.z]].map(([x, z]) => iso(x, y + top, z));
          out += `<polygon points="${pt(lp)}" fill="none" stroke="#fff" stroke-width="1.2" stroke-dasharray="5 4" opacity=".85"/>`;
          TAGS.forEach((t, k) => { const [x, z] = loopPoint(.12 + k*.2), q = iso(x, y + top, z), lab = Site.t(t), tw = lab.length*(/[\u4e00-\u9fff]/.test(lab) ? 13 : 7.4) + 18;
            tagsOut += `<circle cx="${q[0]}" cy="${q[1]}" r="3.4" fill="#fff"/><line x1="${q[0]}" y1="${q[1]}" x2="${q[0]}" y2="${q[1] - 12}" stroke="#fff"/>`;
            tagsOut += `<rect x="${q[0] - tw/2}" y="${q[1] - 38}" width="${tw}" height="26" rx="13" fill="#fff" stroke="${green}" stroke-width="1.5"/>`;
            tagsOut += Charts.txt(q[0], q[1] - 20.5, lab, {anchor:'middle', size:13, weight:600, fill:green}); });
        }
        const r = c.reduce((a, q) => q[0] > a[0] ? q : a, [-1e9, 0]), lx = r[0] + 10;
        out += `<line x1="${lx}" y1="${r[1]}" x2="${lx + (narrow ? 11 : 16)}" y2="${r[1]}" stroke="${hot ? green : '#56626E'}"/>`;
        out += Charts.txt(lx + (narrow ? 16 : 22), r[1] + 4, 'L' + (i + 1), {size:13, weight:600, fill:hot ? green : '#56626E'});
        out += Charts.txt(lx + (narrow ? 40 : 48), r[1] + 4.5, Site.t(d), {size:narrow ? 13 : 15, weight:hot ? 600 : null, fill:hot ? green : ink2});
      });
      return out + tagsOut + '</svg>';
    };
    Charts.svg(stage, draw);
  }

  /* ---------- boot ---------- */
  if (Site.hasWebGL() && !Site.reduceMotion()){
    try { await threeEngine(); return; } catch (e){ stage.innerHTML = ''; over.innerHTML = ''; }
  }
  staticEngine();
}
