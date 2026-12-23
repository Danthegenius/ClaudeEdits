// 3D walkthrough: a guide walks a hallway and opens one door per project.
import * as THREE from './lib/three.module.min.js';

export function startTour(stage, stops, ui) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = stage.querySelector('canvas');
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true });
  gl.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#ffd86b');
  scene.fog = new THREE.Fog('#ffd86b', 14, 34);
  const cam = new THREE.PerspectiveCamera(50, 1, .05, 60);

  // ---------- helpers ----------
  const mat = (color, rough = .8, extra) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
  const mesh = (geo, m, x = 0, y = 0, z = 0, parent, cast = true) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true;
    if (parent) parent.add(o); return o;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const paint = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  const wrap = (g, text, x, y, max, lh) => {
    let line = '';
    for (const w of text.split(' ')) { if (line && g.measureText(line + w).width > max) { g.fillText(line.trim(), x, y); y += lh; line = ''; } line += w + ' '; }
    g.fillText(line.trim(), x, y); return y + lh;
  };

  // ---------- light ----------
  scene.add(new THREE.HemisphereLight('#fffaf0', '#f2d9a4', 3.1));
  const sun = new THREE.DirectionalLight('#fff4dc', 1.5);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .5, far: 14 });
  scene.add(sun, sun.target);

  // ---------- hallway ----------
  const HW = 2.5, HH = 3.3, GAP = 3.6, DW = 1.5, DH = 2.45;
  const N = stops.length, zOf = i => -5 - i * GAP, END = zOf(N - 1) - 5;
  const wallM = mat('#ffc21a', .9), trimM = mat('#fffaf0', .6), floorM = mat('#2b2417', .55), rugM = mat('#2340e8', .95), brass = mat('#e9c46a', .3, { metalness: .6 });
  const len = 9 - END, mid = (9 + END) / 2;
  mesh(box(HW * 2, .1, len), floorM, 0, -.05, mid, scene, false);
  mesh(box(1.9, .02, len), rugM, 0, .005, mid, scene, false);
  mesh(box(HW * 2, .1, len), trimM, 0, HH + .05, mid, scene, false).receiveShadow = false;
  const lamp = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  for (let z = 6; z > END; z -= GAP) mesh(box(1.1, .04, 1.5), lamp, 0, HH - .02, z, scene, false);
  const wallPiece = (s, z0, z1, y0, y1) => mesh(box(.14, y1 - y0, z0 - z1), wallM, s * (HW + .07), (y0 + y1) / 2, (z0 + z1) / 2, scene, false);
  for (const s of [-1, 1]) {
    let z = 9;
    stops.forEach((_, i) => { if ((i % 2 ? 1 : -1) !== s) return; const c = zOf(i); wallPiece(s, z, c + DW / 2, 0, HH); wallPiece(s, c + DW / 2, c - DW / 2, DH, HH); mesh(box(.04, .16, z - c - DW / 2 - .1), trimM, s * (HW - .02), .08, (z + c + DW / 2) / 2, scene, false); z = c - DW / 2; });
    wallPiece(s, z, END, 0, HH);
  }
  mesh(box(HW * 2, HH, .14), mat('#2340e8', .9), 0, HH / 2, END, scene, false);
  const endSign = mesh(new THREE.PlaneGeometry(3.7, 1.75), new THREE.MeshBasicMaterial({ map: paint(1024, 484, (g, w) => {
    g.fillStyle = '#ffc21a'; g.fillRect(0, 0, w, 484); g.fillStyle = '#15130e'; g.font = '800 92px Archivo, Arial, sans-serif'; g.fillText('Your project', 60, 160); g.fillText('could be next.', 60, 262);
    g.font = '600 40px Archivo, Arial, sans-serif'; g.fillText('+234 704 284 3228', 60, 350); g.fillText('webdoclabs@gmail.com', 60, 404); }) }), 0, 1.95, END + .08, scene, false);

  // ---------- doors and rooms ----------
  const loader = new THREE.TextureLoader();
  const doors = stops.map((st, i) => {
    const s = i % 2 ? 1 : -1, g = new THREE.Group();
    g.position.set(s * HW, 0, zOf(i)); g.rotation.y = s * Math.PI / 2; scene.add(g); // local +z points into the room
    const room = mat(st.color, .95), W = 6, D = 5.2;
    const inner = new THREE.Group(); g.add(inner);
    mesh(box(W, HH, .1), room, 0, HH / 2, D, inner, false);
    mesh(box(.1, HH, D), room, W / 2, HH / 2, D / 2 + .1, inner, false); mesh(box(.1, HH, D), room, -W / 2, HH / 2, D / 2 + .1, inner, false);
    mesh(box(W, .1, D), mat('#efe6d2', .8), 0, -.05, D / 2 + .1, inner, false); mesh(box(W, .1, D), trimM, 0, HH + .05, D / 2 + .1, inner, false);
    // frame
    mesh(box(.12, DH + .12, .3), trimM, DW / 2 + .06, DH / 2 + .06, .06, g); mesh(box(.12, DH + .12, .3), trimM, -DW / 2 - .06, DH / 2 + .06, .06, g); mesh(box(DW, .12, .3), trimM, 0, DH + .06, .06, g);
    // door leaf, hinged on the viewer's left
    const hinge = new THREE.Group(); hinge.position.set(DW / 2, 0, .1); g.add(hinge);
    const dm = mat(st.color, .55); mesh(box(DW - .02, DH - .02, .07), dm, -DW / 2, DH / 2, 0, hinge);
    const pm = mat(new THREE.Color(st.color).multiplyScalar(.78), .6);
    for (const f of [-1, 1]) { mesh(box(1.1, .72, .02), pm, -DW / 2, .56, f * .04, hinge, false); mesh(new THREE.SphereGeometry(.05, 16, 12), brass, -DW + .14, 1.05, f * .1, hinge); mesh(box(.05, .18, .02), brass, -DW + .14, 1.05, f * .045, hinge, false); }
    const label = mesh(new THREE.PlaneGeometry(1.14, .86), new THREE.MeshBasicMaterial({ map: paint(512, 386, (c, w, h) => {
      c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); c.fillStyle = '#15130e'; c.font = '600 34px Archivo, Arial, sans-serif'; c.fillText(st.kind, 36, 66); c.font = '800 62px Archivo, Arial, sans-serif'; wrap(c, st.t, 36, 150, w - 60, 66); }) }), -DW / 2, 1.72, -.046, hinge, false);
    label.rotation.y = Math.PI;
    inner.visible = false;
    return { g, inner, hinge, st, s, D, loaded: false, open: 0, screens: [] };
  });

  const hang = (d, tex, w, h, x, y) => {
    const f = new THREE.Group(); f.position.set(x, y, d.D - .1); f.rotation.y = Math.PI; d.inner.add(f);
    mesh(box(w + .14, h + .14, .06), mat('#15130e', .5), 0, 0, 0, f); mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }), 0, 0, .035, f, false);
  };
  const load = i => {
    const d = doors[i]; if (!d || d.loaded) return; d.loaded = true;
    const y = 1.85, st = d.st;
    if (st.video) {
      const v = document.createElement('video'); Object.assign(v, { src: st.video, muted: true, loop: true, playsInline: true, preload: 'auto' }); v.setAttribute('playsinline', '');
      d.video = v; const t = new THREE.VideoTexture(v); t.colorSpace = THREE.SRGBColorSpace;
      const h = st.tall ? 2.6 : 2.05; hang(d, t, st.tall ? h * 608 / 1080 : h * 16 / 9, h, 0, st.tall ? 1.72 : y);
    } else if (st.lines) {
      hang(d, paint(1200, 750, (g, w, h) => { g.fillStyle = '#15130e'; g.fillRect(0, 0, w, h); let yy = 120; for (const [a, b] of st.lines) { g.fillStyle = '#ffc21a'; g.font = '800 62px Archivo, Arial, sans-serif'; g.fillText(a, 70, yy); g.fillStyle = '#fff'; g.font = '500 38px Archivo, Arial, sans-serif'; yy = wrap(g, b, 70, yy + 60, w - 140, 50) + 60; } }), 3.5, 2.19, 0, y);
    } else {
      const list = st.imgs, k = list.length;
      list.forEach((im, n) => loader.load(im.src, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const r = t.image.width / t.image.height;
        if (k === 1) hang(d, t, 3.5, 3.5 / r, 0, y); else if (tall) { const h = Math.min(1.12, .95 / r); hang(d, t, h * r, h, n % 2 ? -.28 : .82, n < 2 ? 2.5 : 1.2); } else { const h = Math.min(1.55, 1.12 / r); hang(d, t, h * r, h, (k - 1) * .66 - n * 1.32 + .42, y); } }));
    }
  };

  // ---------- the guide ----------
  const skin = mat('#6b4028', .6), cloth = mat('#fffaf0', .85), cloth2 = mat('#e4dccb', .9), jean = mat('#1c2a63', .85), shoe = mat('#f4f1ea', .5), sole = mat('#e0115f', .6), hair = mat('#0e0b0a', 1), white = mat('#ffffff', .3), dark = mat('#120d0a', .3);
  const joint = (parent, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j; };
  const sph = (r, m, p, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = mesh(new THREE.SphereGeometry(r, 28, 20), m, x, y, z, p); o.scale.set(sx, sy, sz); return o; };
  // tapered limb hanging down from the joint
  const limb = (p, r0, r1, l, m) => { mesh(new THREE.CylinderGeometry(r0, r1, l, 20), m, 0, -l / 2, 0, p); sph(r0, m, p, 0, 0, 0); sph(r1, m, p, 0, -l, 0); };
  const man = new THREE.Group(); scene.add(man);
  const hips = joint(man, 0, .9, 0);
  sph(.155, jean, hips, 0, -.01, 0, 1.05, .8, .82);
  const spine = joint(hips, 0, .03, 0);
  const profile = [[.0, -.05], [.165, -.05], [.178, -.02], [.172, .03], [.176, .16], [.19, .3], [.196, .4], [.17, .485], [.1, .535], [.06, .55], [0, .55]].map(([a, b]) => new THREE.Vector2(a, b));
  const torso = mesh(new THREE.LatheGeometry(profile, 36), cloth, 0, 0, 0, spine); torso.scale.z = .72;
  const hem = mesh(new THREE.TorusGeometry(.168, .02, 10, 36), cloth2, 0, -.03, 0, spine); hem.rotation.x = Math.PI / 2; hem.scale.y = .74;
  const pocket = mesh(box(.2, .1, .02), cloth2, 0, .1, .122, spine); pocket.rotation.x = .02;
  const hood = mesh(new THREE.TorusGeometry(.092, .038, 12, 28), cloth2, 0, .535, -.025, spine); hood.rotation.x = Math.PI / 2 - .28;
  for (const x of [-.035, .035]) mesh(new THREE.CylinderGeometry(.005, .005, .13, 6), sole, x, .43, .142, spine).rotation.x = -.12;
  const neck = joint(spine, 0, .54, 0); mesh(new THREE.CylinderGeometry(.05, .058, .12, 18), skin, 0, .03, 0, neck);
  const head = joint(neck, 0, .09, .01);
  sph(.125, skin, head, 0, .12, 0, .9, 1.12, .96); sph(.085, skin, head, 0, .045, .022, 1, .82, .98);
  const cap = mesh(new THREE.SphereGeometry(.131, 32, 20, 0, Math.PI * 2, 0, 1.42), hair, 0, .135, -.012, head); cap.scale.set(.93, 1.12, 1); cap.rotation.x = -.34;
  for (const e of [-1, 1]) {
    sph(.026, skin, head, e * .113, .1, -.005, .5, 1.1, .85);
    sph(.0215, white, head, e * .043, .125, .102, 1, 1.05, .5); sph(.0115, dark, head, e * .042, .125, .1115, 1, 1.1, .45);
    const b = mesh(new THREE.CapsuleGeometry(.0055, .034, 4, 8), hair, e * .044, .163, .108, head); b.rotation.set(0, e * .3, Math.PI / 2 + e * -.12);
  }
  sph(.018, skin, head, 0, .085, .121, 1.15, .95, .9); sph(.013, skin, head, 0, .108, .117, .8, 1.6, .7);
  const smile = mesh(new THREE.TorusGeometry(.03, .006, 8, 20, Math.PI * .8), mat('#fff', .4), 0, .062, .098, head, false); smile.rotation.set(-.12, 0, Math.PI + Math.PI * .1);
  const arm = x => {
    const sh = joint(spine, x * .2, .445, 0); limb(sh, .064, .052, .27, cloth);
    const el = joint(sh, 0, -.27, 0); limb(el, .052, .043, .2, cloth); mesh(new THREE.CylinderGeometry(.046, .044, .04, 18), cloth2, 0, -.215, 0, el);
    const ha = joint(el, 0, -.235, 0); sph(.036, skin, ha, 0, -.045, 0, .62, 1.25, 1); 
    for (let f = 0; f < 4; f++) mesh(new THREE.CapsuleGeometry(.0088, .05, 4, 8), skin, 0, -.108 + Math.abs(f - 1.4) * .006, -.025 + f * .0168, ha);
    const th = mesh(new THREE.CapsuleGeometry(.0098, .036, 4, 8), skin, 0, -.055, .042, ha); th.rotation.x = -.6;
    return { sh, el, ha };
  };
  const leg = x => {
    const hp = joint(hips, x * .085, -.04, 0); limb(hp, .088, .066, .4, jean);
    const kn = joint(hp, 0, -.4, 0); limb(kn, .066, .052, .38, jean);
    const ft = joint(kn, 0, -.4, 0); sph(.05, shoe, ft, 0, -.012, .0, .95, .9, 1.2); sph(.05, shoe, ft, 0, -.025, .085, 1, .72, 1.55); mesh(box(.088, .024, .235), sole, 0, -.062, .055, ft);
    return { hp, kn, ft };
  };
  const RA = arm(-1), LA = arm(1), RL = leg(-1), LL = leg(1);

  let mode = 'idle', side = 1, phase = 0, walk = 0, speed = 0, clock = 0, yaw = 0, wantYaw = 0;
  const damp = (o, k, v, r, dt) => { o[k] += (v - o[k]) * (1 - Math.exp(-r * dt)); };
  const pose = dt => {
    clock += dt; phase += speed * dt * 4.5; damp(walkObj, 'v', speed > .05 ? 1 : 0, 9, dt); walk = walkObj.v;
    const s = Math.sin(phase), c = Math.cos(phase), br = Math.sin(clock * 1.9);
    const legs = (L, a, v) => { const th = a * .5 * walk, kn = (.1 + Math.pow(Math.max(0, v), 1.4) * .95) * walk; L.hp.rotation.x = -th; L.kn.rotation.x = kn; L.ft.rotation.x = (th - kn) * .55; return .4 * Math.cos(th) + .4 * Math.cos(th - kn); };
    hips.position.y = Math.max(legs(RL, s, c), legs(LL, -s, -c)) + .04 + .074;
    hips.rotation.y = s * .07 * walk; hips.position.x = Math.sin(phase) * .012 * walk;
    spine.rotation.set(.05 * walk + br * .006, -s * .13 * walk, 0);
    const arms = (A, x, sw) => {
      let sx = -sw * .5 * walk, sz = x * (.13 + br * .008), ex = -.22 - .3 * walk, ez = 0, hz = 0, hy = 0;
      const use = side === x;
      if (mode === 'reach' && use) { sx = -1.18; sz = x * .05; ex = -.32; }
      if (mode === 'show') { if (use) { sx = -.55; sz = x * 1.22; ex = -.25; hy = x * .6; } else { sx = -.1; ex = -.5; } }
      if (mode === 'wave' && x === -1) { sx = -.25; sz = x * 2.35; ex = 0; ez = x * (.5 + Math.sin(clock * 7) * .32); }
      const q = mode === 'idle' && walk > .3 ? 22 : 8;
      damp(A.sh.rotation, 'x', sx, q, dt); damp(A.sh.rotation, 'z', sz, 8, dt); damp(A.el.rotation, 'x', ex, q, dt); damp(A.el.rotation, 'z', ez, 14, dt); damp(A.ha.rotation, 'z', hz, 8, dt); damp(A.ha.rotation, 'y', hy, 8, dt);
    };
    arms(RA, -1, -s); arms(LA, 1, s);
    let d = wantYaw - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d * (1 - Math.exp(-9 * dt)); man.rotation.y = yaw;
    const look = mode === 'show' ? side * (.35 + .35 * Math.sin(clock * .7)) : 0;
    damp(head.rotation, 'y', look, 4, dt); damp(head.rotation, 'x', mode === 'wave' ? -.05 : .02 + br * .012, 4, dt); damp(head.rotation, 'z', mode === 'wave' ? .09 : 0, 4, dt);
  };
  const walkObj = { v: 0 };

  // ---------- timeline ----------
  const jobs = new Set();
  const run = f => new Promise(done => { const j = dt => { if (f(dt)) { jobs.delete(j); done(); } }; jobs.add(j); });
  const wait = t => run(dt => (t -= dt) <= 0);
  const tween = (dur, f) => { let t = 0; return run(dt => { t = Math.min(1, t + dt / dur); f(t * t * (3 - 2 * t)); return t >= 1; }); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const at = (i, x, z, y = 0) => doors[i].g.localToWorld(V(x, y, z));
  const face = p => { wantYaw = Math.atan2(p.x - man.position.x, p.z - man.position.z); };
  const go = (p, v = 2.3) => run(dt => {
    const dx = p.x - man.position.x, dz = p.z - man.position.z, d = Math.hypot(dx, dz);
    if (d < .03) { speed = 0; return true; }
    speed += (Math.min(v, .5 + d * 3) - speed) * Math.min(1, dt * 7); const m = Math.min(d, speed * dt);
    man.position.x += dx / d * m; man.position.z += dz / d * m; if (d > .08) wantYaw = Math.atan2(dx, dz); return false;
  });
  const path = async ps => { for (const p of ps) await go(p); };
  const swing = (d, to) => { const from = d.open; return tween(.75, t => { d.open = from + (to - from) * t; d.hinge.rotation.y = d.open * 1.75; }); };

  // ---------- camera ----------
  const eye = V(0, 1.6, 6), eyeT = eye.clone(), aim = V(0, 1.2, 0), aimT = aim.clone();
  let follow = null, tall = false;
  const shot = (e, a) => { eyeT.copy(e); aimT.copy(a); };
  const hallCam = () => { eyeT.set(man.position.x * .25, 1.75, man.position.z + (tall ? 4.4 : 3.7)); aimT.set(man.position.x * .6, tall ? 1.0 : 1.15, man.position.z - 1.4); };
  const doorCam = i => { const z = tall ? -4.3 : -3.6; shot(at(i, .5, z, 1.6), at(i, 0, .6, tall ? 1 : 1.2)); };
  const roomCam = i => shot(at(i, tall ? 0 : -.1, tall ? -2.5 : .2, 1.62), tall ? at(i, 0, 5, .95) : at(i, -.32, 5, 1.42));

  // ---------- choreography ----------
  let cur = -1, busy = false, next = null, auto = false, timer = 0, inside = -1, gone = false;
  const veil = stage.querySelector('.veil');
  const cut = async fn => { veil.style.opacity = 1; await wait(.35); fn(); eye.copy(eyeT); aim.copy(aimT); await wait(.1); veil.style.opacity = 0; };
  const enter = async i => {
    const d = doors[i]; d.inner.visible = true; load(i); load(i + 1);
    follow = null; doorCam(i); mode = 'idle';
    await go(at(i, -.38, -.62)); face(at(i, -.38, 2)); await wait(.22);
    side = -1; mode = 'reach'; await wait(.32);
    d.video && d.video.play().catch(() => {});
    const o = swing(d, 1); await wait(.35); mode = 'idle'; await o;
    ui.stop(i);
    await go(at(i, -.2, .5)); const far = go(tall ? at(i, -.85, 3.1) : at(i, -1.95, 3.95)); await wait(tall ? .1 : .75); roomCam(i); await far;
    inside = i; wantYaw = d.g.rotation.y + Math.PI + (tall ? -.1 : .35); side = -1; mode = 'show'; await wait(.3);
  };
  const leave = async () => {
    const i = inside, d = doors[i]; inside = -1; mode = 'idle'; ui.moving(); doorCam(i);
    await path([at(i, -.1, .6), at(i, -.35, -.75)]);
    face(at(i, -.35, 2)); side = -1; mode = 'reach'; await wait(.18); await swing(d, 0); mode = 'idle';
    d.video && d.video.pause(); d.inner.visible = false;
  };
  const jump = async i => cut(() => { doors.forEach(d => { d.open = 0; d.hinge.rotation.y = 0; d.inner.visible = false; d.video && d.video.pause(); }); inside = -1; speed = 0; mode = 'idle'; man.position.set(0, 0, (i < N ? zOf(i) : END + 3) + 2.6); yaw = wantYaw = Math.PI; hallCam(); });
  const visit = async i => {
    if (busy) { next = i; return; }
    if (i === cur) return;
    busy = true; timer = 0; ui.at(i);
    try {
      const far = Math.abs(i - cur) > 1 || i < cur;
      if (reduce) { await jump(i); if (i < N) { const d = doors[i]; d.inner.visible = true; load(i); d.open = 1; d.hinge.rotation.y = 1.75; man.position.copy(tall ? at(i, -.85, 3.1) : at(i, -1.95, 3.95)); yaw = wantYaw = d.g.rotation.y + Math.PI; roomCam(i); eye.copy(eyeT); aim.copy(aimT); side = -1; mode = 'show'; inside = i; ui.stop(i); d.video && d.video.play().catch(() => {}); } }
      else {
        if (far && cur >= 0) { ui.moving(); await jump(i); } else if (inside >= 0) await leave(); else ui.moving();
        cur = i;
        if (i < N) { load(i); follow = hallCam; await go(V(doors[i].s * .7, 0, zOf(i) + 1.1)); await enter(i); }
      }
      if (i === N) { follow = hallCam; ui.moving(); await go(V(tall ? 1.15 : 1.5, 0, END + 1.6)); follow = null; shot(V(0, 1.6, END + (tall ? 7.2 : 4.6)), V(0, 1.45, END)); wantYaw = 0; mode = 'wave'; ui.stop(N); }
      cur = i;
    } finally { busy = false; }
    if (next !== null) { const n = next; next = null; visit(n); }
  };

  // opening shot
  const opening = () => { man.position.set(tall ? 0 : 1.2, 0, .6); yaw = wantYaw = tall ? 0 : -.15; mode = 'wave'; shot(tall ? V(0, 1.75, 5.4) : V(0, 1.5, 4.3), tall ? V(0, 1.75, 0) : V(.1, 1.2, 0)); eye.copy(eyeT); aim.copy(aimT); };

  // ---------- loop ----------
  const size = () => { const w = stage.clientWidth, h = stage.clientHeight; gl.setSize(w, h, false); cam.aspect = w / h; const t = w / h < .85; cam.fov = t ? 62 : w / h < 1.4 ? 56 : 48; cam.updateProjectionMatrix(); if (t !== tall) { tall = t; if (cur < 0) opening(); else if (inside >= 0) { roomCam(inside); man.position.copy(tall ? at(inside, -.85, 3.1) : at(inside, -1.95, 3.95)); } } };
  const tick = dt => {
    for (const j of [...jobs]) j(dt);
    if (follow) follow();
    const k = 1 - Math.exp(-3.4 * dt); eye.lerp(eyeT, k); aim.lerp(aimT, k);
    pose(dt);
    sun.position.set(man.position.x + 1.6, 6.5, man.position.z + 2.6); sun.target.position.copy(man.position);
    if (auto && !busy && cur >= 0 && cur < N && (timer += dt) > (stops[cur].video ? 12 : 6)) visit(cur + 1);
  };
  const draw = () => { cam.position.copy(eye); cam.lookAt(aim); gl.render(scene, cam); };
  let seen = true, last = 0;
  new IntersectionObserver(e => { seen = e[0].isIntersecting; if (!seen) doors.forEach(d => d.video && d.video.pause()); else if (inside >= 0 && doors[inside].video) doors[inside].video.play().catch(() => {}); }).observe(stage);
  const loop = now => { if (gone) return; requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (!seen || stage.dataset.hold) return; tick(dt); draw(); };
  new ResizeObserver(size).observe(stage); size(); opening(); requestAnimationFrame(loop);
  return { visit, tick, draw, get cur() { return cur; }, get busy() { return busy; }, set auto(v) { auto = v; timer = 0; }, get auto() { return auto; } };
}
