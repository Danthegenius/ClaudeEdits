// Cinematic opening: a well of photos, the camera descends, memories float forward.
// Built into site/intro.js with intro-src/build.mjs (three.js is bundled in).
import {
  WebGLRenderer, Scene, PerspectiveCamera, FogExp2, Group, Mesh, PlaneGeometry,
  MeshBasicMaterial, TextureLoader, CanvasTexture, SRGBColorSpace, DoubleSide,
  CircleGeometry, TorusGeometry, BufferGeometry, Float32BufferAttribute, Points,
  PointsMaterial, AdditiveBlending, Vector3, Color
} from 'three';

const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  r.addColorStop(0, 'rgba(236,214,160,1)');
  r.addColorStop(0.18, 'rgba(198,161,91,.85)');
  r.addColorStop(0.45, 'rgba(21,107,81,.75)');
  r.addColorStop(0.8, 'rgba(13,74,56,.25)');
  r.addColorStop(1, 'rgba(4,20,15,0)');
  g.fillStyle = r; g.fillRect(0, 0, 512, 512);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,240,200,1)'); r.addColorStop(0.3, 'rgba(198,161,91,.6)'); r.addColorStop(1, 'rgba(198,161,91,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

// crop a texture to fill a w×h plane (like CSS object-fit: cover)
function cover(tex, w, h) {
  const img = tex.image; if (!img || !img.width) return;
  const a = img.width / img.height, b = w / h;
  if (a > b) { tex.repeat.set(b / a, 1); tex.offset.set((1 - b / a) / 2, 0); }
  else { tex.repeat.set(1, a / b); tex.offset.set(0, (1 - a / b) / 2); }
}

export function run(root, data, done) {
  const canvas = root.querySelector('canvas');
  const capEl = root.querySelector('.cine-cap');
  const titleEl = root.querySelector('.cine-title');
  const loadEl = root.querySelector('.cine-load');
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch (e) { done(); return () => {}; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x04140f);
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  scene.fog = new FogExp2(0x04140f, 0.06);
  const cam = new PerspectiveCamera(62, 1, 0.1, 120);
  cam.rotation.order = 'YXZ';

  // ---- photos ----
  const all = [];
  data.chapters.forEach(ch => ch.photos.forEach(p => all.push({ t: 'img/' + ch.key + '/' + p.t })));
  const N = Math.min(36, all.length), pool = [];
  for (let i = 0; i < N; i++) pool.push(all[Math.floor(i * all.length / N)]);

  const memories = [];
  data.chapters.forEach(ch => {
    if (!ch.photos.length || ch.key === 'hall') return;
    const p = ch.photos[Math.floor(ch.photos.length / 2)];
    memories.push({ src: 'img/' + ch.key + '/' + p.t, cap: p.c || ch.title, w: p.w, h: p.h });
  });

  const loader = new TextureLoader();
  let pending = 0, ready = false;
  function load(src, onload) {
    pending++;
    return loader.load(src, t => { t.colorSpace = SRGBColorSpace; onload && onload(t); if (--pending === 0) start(); },
      undefined, () => { if (--pending === 0) start(); });
  }

  // ---- the well ----
  const R = 6.4, RINGS = 8, PER = 14, GAP = 2.7, TW = 2.3, TH = 2.45;
  const BOTTOM = -RINGS * GAP - 0.6;
  const rings = [];
  const tileGeo = new PlaneGeometry(TW, TH);
  const texCache = {}, wallMats = [];
  let k = 0;
  for (let r = 0; r < RINGS; r++) {
    const g = new Group(); g.position.y = -r * GAP; g.userData.speed = (r % 2 ? -1 : 1) * (0.05 + r * 0.008);
    g.rotation.y = r * 0.37;
    for (let i = 0; i < PER; i++) {
      const p = pool[k++ % pool.length];
      const mat = new MeshBasicMaterial({ color: 0x1b3a30, side: DoubleSide });
      if (!texCache[p.t]) texCache[p.t] = { mats: [], tex: load(p.t, t => { cover(t, TW, TH); texCache[p.t].mats.forEach(m => { m.map = t; m.userData.base.set(0xffffff); m.color.copy(m.userData.base); m.needsUpdate = true; }); }) };
      texCache[p.t].mats.push(mat); mat.userData.base = mat.color.clone(); wallMats.push(mat);
      const m = new Mesh(tileGeo, mat);
      const a = i / PER * Math.PI * 2;
      m.position.set(Math.sin(a) * R, 0, Math.cos(a) * R);
      m.rotation.y = a + Math.PI;
      g.add(m);
    }
    scene.add(g); rings.push(g);
  }
  // gold rims between rings
  const goldMat = new MeshBasicMaterial({ color: 0xc6a15b, fog: true });
  for (let r = 0; r <= RINGS; r++) {
    const t = new Mesh(new TorusGeometry(R + 0.05, 0.025, 6, 96), goldMat);
    t.rotation.x = Math.PI / 2; t.position.y = -r * GAP + GAP / 2; scene.add(t);
  }
  // glowing floor with the monogram
  const floor = new Mesh(new CircleGeometry(R + 0.4, 64), new MeshBasicMaterial({ map: glowTexture(), transparent: true, fog: false }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = BOTTOM; scene.add(floor);

  // gold dust
  const DUST = 260, pos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * (R - 0.6);
    pos[i * 3] = Math.cos(a) * d; pos[i * 3 + 1] = BOTTOM + Math.random() * (RINGS * GAP + 6); pos[i * 3 + 2] = Math.sin(a) * d;
  }
  const dustGeo = new BufferGeometry(); dustGeo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  const dust = new Points(dustGeo, new PointsMaterial({ size: 0.09, map: dotTexture(), transparent: true, depthWrite: false, blending: AdditiveBlending, color: new Color(0xe9cf94) }));
  scene.add(dust);

  // memory cards
  const cardGeo = new PlaneGeometry(1, 1);
  memories.forEach(mem => {
    const mat = new MeshBasicMaterial({ color: 0x1b3a30, transparent: true, opacity: 0, fog: false, depthTest: false });
    mem.mesh = new Mesh(cardGeo, mat);
    mem.asp = mem.w / mem.h;
    const fr = new Mesh(cardGeo, new MeshBasicMaterial({ color: 0xc6a15b, transparent: true, opacity: 0, fog: false, depthTest: false }));
    fr.position.z = -0.01; fr.renderOrder = 9; mem.mesh.add(fr); mem.frame = fr;
    mem.mesh.renderOrder = 10; mem.mesh.visible = false; scene.add(mem.mesh);
    load(mem.src, t => { mat.map = t; mat.color.set(0xffffff); mat.needsUpdate = true; });
  });

  // ---- timeline ----
  const T_DESC = 6.5, T_MEM = 2.7, T_END = T_DESC + memories.length * T_MEM + 0.8;
  const TOP = 7, CARD_D = 3;
  let lastDim = 1, t0 = 0, raf = 0, last = 0, stopped = false, shownCap = -1;

  function resize() {
    const w = root.clientWidth, h = root.clientHeight;
    renderer.setSize(w, h, false); cam.aspect = w / h;
    cam.fov = w < h ? 70 : 58; cam.updateProjectionMatrix();
    // size each memory card to ~52% of the screen height (and 82% of its width) at its resting distance
    const vh = 2 * CARD_D * Math.tan(cam.fov * Math.PI / 360), vw = vh * cam.aspect;
    memories.forEach(mem => {
      let ch = vh * 0.6, cw = ch * mem.asp;
      if (cw > vw * 0.86) { cw = vw * 0.86; ch = cw / mem.asp; }
      mem.mesh.scale.set(cw, ch, 1);
      const b = 0.045 * Math.min(cw, ch); mem.frame.scale.set((cw + b) / cw, (ch + b) / ch, 1);
    });
  }
  window.addEventListener('resize', resize); resize();

  function setCap(i) {
    if (i === shownCap) return; shownCap = i;
    capEl.classList.remove('on');
    if (i >= 0) setTimeout(() => { if (shownCap === i) { capEl.textContent = memories[i].cap; capEl.classList.add('on'); } }, 180);
  }

  const fwd = new Vector3();
  function frame(now) {
    if (stopped) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    const t = (now - t0) / 1000;

    rings.forEach(g => { g.rotation.y += g.userData.speed * dt; });
    const p = dust.geometry.attributes.position;
    for (let i = 0; i < DUST; i++) { let y = p.array[i * 3 + 1] + dt * 0.35; if (y > TOP) y = BOTTOM; p.array[i * 3 + 1] = y; }
    p.needsUpdate = true;

    // camera: look straight down, sink through the well, level out at the bottom
    const d = ease(clamp(t / T_DESC, 0, 1));
    const lvl = ease(clamp((t - T_DESC * 0.3) / (T_DESC * 0.55), 0, 1));
    cam.position.set(0, lerp(TOP, BOTTOM + GAP * 1.35, d), 0);
    cam.rotation.set(lerp(-Math.PI / 2 + 0.001, 0.16, lvl), t * 0.12, 0);

    titleEl.style.opacity = clamp(1 - (t - 2) / 1.2, 0, 1);

    // memories float forward from the wall
    const mt = t - T_DESC;
    let active = -1;
    memories.forEach((mem, i) => {
      const lt = (mt - i * T_MEM) / (T_MEM + 0.6);
      const m = mem.mesh;
      if (lt <= 0 || lt >= 1) { m.visible = false; return; }
      active = i; m.visible = true;
      cam.getWorldDirection(fwd); mem.dir = fwd; mem.side = (i % 2 ? 1 : -1);
      const e = ease(lt);
      const dist = lerp(R - 0.4, CARD_D, e);
      m.position.copy(cam.position).addScaledVector(mem.dir, dist);
      m.position.x += mem.side * lerp(0.9, 0, e) * mem.dir.z;
      m.position.z -= mem.side * lerp(0.9, 0, e) * mem.dir.x;
      m.position.y += lerp(-0.4, 0.15, e);
      m.lookAt(cam.position);
      m.material.opacity = lt < 0.15 ? lt / 0.15 : lt > 0.82 ? (1 - lt) / 0.18 : 1;
      mem.frame.material.opacity = m.material.opacity;
    });
    setCap(active);
    // dim the walls so the floating memories stand out
    const dim = lerp(1, 0.13, ease(clamp(mt / 0.9, 0, 1)));
    if (dim !== lastDim) { lastDim = dim; wallMats.forEach(m => m.color.copy(m.userData.base).multiplyScalar(dim)); }

    renderer.render(scene, cam);
    if (t > T_END) finish();
  }

  function start() {
    if (ready || stopped) return; ready = true;
    loadEl.classList.add('gone');
    t0 = performance.now(); raf = requestAnimationFrame(frame);
  }
  // don't wait forever on slow connections: start with whatever has loaded
  const slow = setTimeout(start, 5000);

  function finish() {
    if (stopped) return; stopped = true;
    clearTimeout(slow); cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    done();
    setTimeout(() => {
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
      renderer.dispose();
      if (renderer.forceContextLoss) renderer.forceContextLoss();
    }, 1200);
  }
  return finish;
}
