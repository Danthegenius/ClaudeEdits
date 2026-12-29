// First-person film: down the stairs, along the hallway, one door per project.
// The rooms and their lighting are modelled and light-baked offline (film/*.glb, film/lm_*.webp).
import * as THREE from 'three';
import { GLTFLoader } from './lib/addons/loaders/GLTFLoader.js';

const W = 1.2, H = 2.8, TOP = 2.45, DW = .95, END = -26, OX = 60, EYE = 1.58;
const doorZ = i => -2.4 - 3 * (i >> 1), sideOf = i => i % 2 ? 1 : -1;
const SCREEN = { w: 2.9, h: 1.8125, y: 1.62, z: 4.6 - .1535 };
const LM = { stair: 11, hall: 3, room: 3 };          // brightest value stored in each light map

// Baked light already holds the bounce light, so reflections only add shine, and less of it in the dark.
const C = THREE.ShaderChunk;
C.lights_fragment_maps = C.lights_fragment_maps
  .replace('#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )', '#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV ) && ! defined( USE_LIGHTMAP )')
  .replace('radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', `radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
  #ifdef USE_LIGHTMAP
    radiance *= clamp( dot( lightMapIrradiance, vec3( .5 ) ), 0., 1. );
  #endif`);

export async function createFilm(root, stops, ui, onProgress) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = root.querySelector('canvas'), veil = root.querySelector('.veil');
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.toneMapping = THREE.AgXToneMapping; gl.toneMappingExposure = 1.12;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b2034);
  const cam = new THREE.PerspectiveCamera(60, 1, .04, 60); cam.rotation.order = 'YXZ';

  // ---------- load ----------
  const man = new THREE.LoadingManager(); man.onProgress = (_, a, b) => onProgress && onProgress(a / Math.max(b, 16));
  const TL = new THREE.TextureLoader(man);
  const tex = (n, srgb, rep) => TL.loadAsync(`film/${n}.webp`).then(t => { t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / rep, 1 / rep); t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy()); } else t.channel = 1; return t; });
  const [gltf, lmStair, lmHall, lmRoom, oak, oakN, oakR, car, carN, pnt, clo, cloN] = await Promise.all([
    new GLTFLoader(man).loadAsync('film/scene.glb'), tex('lm_stair', 1), tex('lm_hall', 1), tex('lm_room', 1),
    tex('oak', 1, 1.92), tex('oak_n', 0, 1.92), tex('oak_r', 0, 1.92), tex('carpet', 1, .46), tex('carpet_n', 0, .46), tex('paint_n', 0, 1), tex('cloth', 1, .2), tex('cloth_n', 0, .2)]);
  const lms = { stair: lmStair, hall: lmHall, room: lmRoom };

  // ---------- materials ----------
  const rgb = (r, g, b) => new THREE.Color().setRGB(r, g, b);
  const turn = t => { const c = t.clone(); c.rotation = Math.PI / 2; c.needsUpdate = true; return c; };
  const oakS = [oak, oakN, oakR].map(turn);
  const refl = { tex: { value: null }, mat: { value: new THREE.Matrix4() }, on: { value: 0 } };
  const defs = {
    oak: z => ({ map: z === 'stair' ? oakS[0] : oak, normalMap: z === 'stair' ? oakS[1] : oakN, roughnessMap: z === 'stair' ? oakS[2] : oakR, roughness: 1, normalScale: [.6, .6] }),
    wall: () => ({ color: rgb(.80, .77, .71), roughness: .82, normalMap: pnt, normalScale: [.22, .22] }),
    ceil: () => ({ color: rgb(.86, .85, .82), roughness: .95 }),
    trim: () => ({ color: rgb(.84, .82, .78), roughness: .38 }),
    door: () => ({ color: rgb(.040, .053, .118), roughness: .34, normalMap: pnt, normalScale: [.07, .07] }),
    gold: () => ({ color: rgb(.040, .053, .118), roughness: .7, normalMap: pnt, normalScale: [.22, .22] }),
    runner: () => ({ color: rgb(.034, .045, .115), map: car, normalMap: carN, roughness: 1, normalScale: [.9, .9] }),
    rug: () => ({ color: rgb(.72, .66, .57), map: car, normalMap: carN, roughness: 1 }),
    cloth: () => ({ color: rgb(.62, .53, .42), map: clo, normalMap: cloN, roughness: 1 }),
    room: () => ({ color: rgb(.10, .13, .22), roughness: .8, normalMap: pnt, normalScale: [.22, .22] }),
    leaf: () => ({ color: rgb(.055, .16, .045), roughness: .38, side: THREE.DoubleSide }),
    pot: () => ({ color: rgb(.55, .50, .45), roughness: .6 }), soil: () => ({ color: rgb(.05, .035, .025), roughness: 1 }), dark: () => ({ color: rgb(.03, .03, .035), roughness: .35 }),
    brass: () => ({ color: rgb(.80, .82, .87), roughness: .24, metalness: 1 })
  };
  const glow = { lamp: rgb(1, .88, .72).multiplyScalar(7), sky: rgb(.86, .94, 1).multiplyScalar(2.6), cove: rgb(1, .78, .48).multiplyScalar(5), screen: rgb(0, 0, 0) };
  const cache = {}, zones = { stair: [], hall: [], room: [] };
  const material = (name, zone) => cache[zone + name] || (cache[zone + name] = (() => {
    if (glow[name]) return new THREE.MeshBasicMaterial({ color: glow[name] });
    const d = defs[name](zone), ns = d.normalScale; delete d.normalScale;
    const m = new THREE.MeshStandardMaterial(d); if (ns) m.normalScale.set(...ns);
    if (name !== 'brass') { m.lightMap = lms[zone]; m.lightMapIntensity = LM[zone] * Math.PI; }
    if (name === 'runner') m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { float bx = abs( vMapUv.x * .46 ); float e = smoothstep( .372, .375, bx ) * ( 1. - smoothstep( .402, .405, bx ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .72, .73, .76 ) * sampledDiffuseColor.rgb, e ); }`); };
    if (name === 'oak' && zone !== 'stair') m.onBeforeCompile = s => {   // polished boards mirror the hallway softly
      Object.assign(s.uniforms, { tRefl: refl.tex, mRefl: refl.mat, kRefl: refl.on });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mRefl; varying vec4 vRefl; varying float vUp;').replace('#include <project_vertex>', '#include <project_vertex>\nvRefl = mRefl * modelMatrix * vec4( transformed, 1. ); vUp = step( .9, normal.y ) * step( ( modelMatrix * vec4( transformed, 1. ) ).y, .02 );');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tRefl; uniform float kRefl; varying vec4 vRefl; varying float vUp;').replace('#include <opaque_fragment>', `
        if ( kRefl > 0. && vUp > .5 ) { vec2 ru = vRefl.xy / vRefl.w + ( normal.xy - nonPerturbedNormal.xy ) * .05; float f = .05 + .6 * pow( 1. - saturate( dot( normalize( vViewPosition ), nonPerturbedNormal ) ), 3.2 );
          vec3 rc = textureLod( tRefl, ru, 1.6 + roughnessFactor * 3. ).rgb; outgoingLight = outgoingLight * ( 1. - f * .5 ) + min( rc, vec3( 3. ) ) * f * kRefl; }
        #include <opaque_fragment>`);
    };
    m.userData.zone = zone; zones[zone].push(m); return m;
  })());

  // ---------- assemble ----------
  const nodes = {}; gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => { if (!o.isMesh) return; let r = o; while (r.parent !== gltf.scene) r = r.parent; (nodes[r.name] ||= []).push(o); });
  const take = (name, zone, parent) => { for (const o of nodes[name] || []) { const m = new THREE.Mesh(o.geometry, material(o.material.name, zone)); m.name = name + ':' + o.material.name; parent.add(m); } return parent; };
  take('stair', 'stair', scene); take('sky', 'stair', scene); take('hall', 'hall', scene);
  // carry the hallway floor and carpet back to the last stair, reusing the light at their near edge
  for (const o of nodes.hall) { const n = o.material.name, edge = n === 'oak' ? .6 : n === 'runner' ? .566 : 0; if (!edge) continue;
    const P = o.geometry.attributes.position, A = o.geometry.attributes.uv, B = o.geometry.attributes.uv1, hw = n === 'oak' ? W : .46, pick = x => { let b = 0, bd = 9; for (let i = 0; i < P.count; i++) { const d = Math.hypot(P.getX(i) - x, P.getY(i), P.getZ(i) - edge); if (d < bd) { bd = d; b = i; } } return b; };
    const l = pick(-hw), r = pick(hw), y = P.getY(l), len = .895 - edge, g = new THREE.BufferGeometry(), at = (q, i) => [q.getX(i), q.getY(i)], far = i => [A.getX(i), A.getY(i) - len];
    g.setAttribute('position', new THREE.Float32BufferAttribute([-hw, y, .895, hw, y, .895, hw, y, edge, -hw, y, edge], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([...far(l), ...far(r), ...at(A, r), ...at(A, l)], 2)); g.setAttribute('uv1', new THREE.Float32BufferAttribute([...at(B, l), ...at(B, r), ...at(B, r), ...at(B, l)], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); scene.add(new THREE.Mesh(g, material(n, 'hall'))); }
  const roomG = new THREE.Group(), roomIn = new THREE.Group(); roomIn.position.x = -OX; roomG.add(roomIn); take('room', 'room', roomIn); roomG.visible = false; scene.add(roomG);
  const label = (kind, t) => { const c = document.createElement('canvas'); c.width = 768; c.height = 300; const g = c.getContext('2d');
    g.fillStyle = '#f1f1f1'; g.fillRect(0, 0, 768, 300); g.strokeStyle = '#2b324c'; g.lineWidth = 8; g.strokeRect(14, 14, 740, 272); g.textAlign = 'center'; g.fillStyle = '#2b324c'; g.font = '600 38px Archivo, Arial, sans-serif'; g.fillText(kind, 384, 92);
    let z = 78; do g.font = `800 ${z}px Archivo, Arial, sans-serif`; while (g.measureText(t).width > 660 && --z > 30); g.fillStyle = '#2b324c'; g.fillText(t, 384, 205);
    const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; };
  const doors = stops.map((st, i) => {
    const s = sideOf(i), z = doorZ(i), hinge = new THREE.Group(); hinge.position.set(s * (W + .045), 0, z - s * (DW / 2 - .003)); scene.add(hinge);
    const inner = new THREE.Group(); inner.position.copy(hinge.position).negate(); hinge.add(inner); take('door' + String(i).padStart(2, '0'), 'hall', inner);
    for (const m of [...inner.children]) { const b = new THREE.Mesh(m.geometry, back); b.scale.set(1, 1, 1); inner.add(b); }
    const face = new THREE.Group(); face.position.set(s * (W + .03), 0, z); face.rotation.y = -s * Math.PI / 2; inner.add(face);
    const handle = take('handle', 'hall', new THREE.Group()); handle.position.set(DW / 2 - .068, 1.0, 0); face.add(handle);
    const kn = new THREE.Group(); kn.position.set(0, 1.47, -.014); face.add(kn); take('knockplate', 'hall', kn); const ring = take('knockring', 'hall', new THREE.Group()); kn.add(ring);
    const pl = new THREE.Mesh(new THREE.BoxGeometry(.50, .195, .012), [0, 1, 2, 3, 4, 5].map(k => k === 4 ? new THREE.MeshBasicMaterial({ map: label(st.kind, st.t), color: 0xcfcfcf }) : material('brass', 'hall'))); pl.position.set(0, 1.70, -.007); face.add(pl);
    return { st, s, z, hinge, handle, ring, i };
  });
  const screenBase = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ color: 0x050506, toneMapped: false })), media = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0, toneMapped: false }));
  const scr = new THREE.Group(); scr.position.set(0, SCREEN.y, SCREEN.z); scr.rotation.y = Math.PI; scr.add(screenBase, media); media.position.z = .001; roomG.add(scr);

  // ---------- reflections ----------
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cube = new THREE.CubeCamera(.05, 40, cubeRT), pm = new THREE.PMREMGenerator(gl);
  const placeRoom = d => { roomG.position.set(d.s * W, 0, d.z); roomG.rotation.y = d.s * Math.PI / 2; roomG.updateMatrixWorld(true); };
  const capture = (zone, p) => { cube.position.copy(p); cube.update(gl, scene); const e = pm.fromCubemap(cubeRT.texture).texture; for (const m of zones[zone]) { m.envMap = e; m.envMapIntensity = zone === 'room' ? .8 : 1; m.needsUpdate = true; } };
  capture('stair', new THREE.Vector3(0, 3.9, 4.6)); capture('hall', new THREE.Vector3(0, 1.5, -6.9));
  placeRoom(doors[0]); roomG.visible = true; screenBase.material.color.set(0xb8b8b8); capture('room', roomG.localToWorld(new THREE.Vector3(0, 1.5, 2.2))); screenBase.material.color.set(0x050506); roomG.visible = false;
  const rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 0 }); refl.tex.value = rt.texture;
  const vc = new THREE.PerspectiveCamera(), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), dir = new THREE.Vector3();
  const mirror = () => { cam.getWorldDirection(dir); vc.position.set(cam.position.x, -cam.position.y, cam.position.z); vc.up.set(0, -1, 0); vc.lookAt(vc.position.x + dir.x, vc.position.y - dir.y, vc.position.z + dir.z); vc.projectionMatrix.copy(cam.projectionMatrix); vc.projectionMatrixInverse.copy(cam.projectionMatrixInverse); vc.updateMatrixWorld(true);
    refl.mat.value.copy(bias).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse); const k = refl.on.value; refl.on.value = 0; refl.tex.value = null; gl.setRenderTarget(rt); gl.render(scene, vc); gl.setRenderTarget(null); refl.on.value = k; refl.tex.value = rt.texture; };

  // ---------- what plays on the screen ----------
  const cacheTex = {}; let show = null;
  const image = src => cacheTex[src] ||= new THREE.TextureLoader().loadAsync(src).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return t; });
  const board = async st => { const c = document.createElement('canvas'); c.width = 1600; c.height = 1000; const g = c.getContext('2d'); g.fillStyle = st.lines ? '#2b324c' : '#f1f1f1'; g.fillRect(0, 0, 1600, 1000);
    if (st.lines) { let y = 190; for (const [a, b] of st.lines) { g.fillStyle = '#fff'; g.font = '800 78px Archivo, Arial, sans-serif'; g.fillText(a, 120, y); g.fillStyle = '#dfe1e8'; g.font = '500 44px Archivo, Arial, sans-serif'; let l = ''; y += 66; for (const w of b.split(' ')) { if (g.measureText(l + w).width > 1340) { g.fillText(l, 120, y); y += 56; l = ''; } l += w + ' '; } g.fillText(l, 120, y); y += 128; } }
    else { const im = await Promise.all(st.collage.map(s => new Promise((r, j) => { const m = new Image; m.onload = () => r(m); m.onerror = j; m.src = s; }))), h = 520, ws = im.map(m => Math.min(400, h * m.width / m.height)), gap = 34; let x = (1600 - ws.reduce((a, b) => a + b) - gap * (im.length - 1)) / 2; im.forEach((m, k) => { const hh = ws[k] * m.height / m.width; g.shadowColor = '#0005'; g.shadowBlur = 30; g.shadowOffsetY = 12; g.drawImage(m, x, 500 - hh / 2, ws[k], hh); x += ws[k] + gap; }); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const prepare = d => d && (d.ready ||= (async () => { const st = d.st;
    if (st.video) { const v = document.createElement('video'); Object.assign(v, { src: st.video, muted: true, loop: true, playsInline: true, preload: 'auto' }); v.setAttribute('playsinline', ''); await new Promise(r => { v.onloadeddata = v.onerror = r; setTimeout(r, 6000); v.load(); }); if (!v.videoWidth && st.img) { const t = await image(st.img), a = t.image.width / t.image.height; return { t, a, long: a < 1.2 }; } const t = new THREE.VideoTexture(v); t.colorSpace = THREE.SRGBColorSpace; return { t, v, a: v.videoWidth / v.videoHeight || 16 / 9 }; }
    if (st.lines || st.collage) return { t: await board(st), a: 1.6 };
    const t = await image(st.img), a = t.image.width / t.image.height; return { t, a, long: a < 1.2 }; })().catch(() => null));
  const setScreen = async d => { const m = await prepare(d); show = null; if (!m) { media.visible = false; return; } media.visible = true; media.material.map = m.t; media.material.needsUpdate = true; const A = SCREEN.w / SCREEN.h;
    if (m.long) { media.scale.set(SCREEN.w, SCREEN.h, 1); m.t.repeat.set(1, m.a / A); m.t.offset.set(0, 1 - m.a / A); } else { const w = m.a > A ? SCREEN.w : SCREEN.h * m.a; media.scale.set(w, w / m.a, 1); }
    show = { ...m, t0: 0, lit: 0 }; media.material.color.set(0); };

  // ---------- sound ----------
  let ac = null, out = null, muted = false;
  const audio = () => { if (ac) return; try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = muted ? 0 : .9; const r = ac.createConvolver(), n = ac.sampleRate * .7, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4); } r.buffer = b; const w = ac.createGain(); w.gain.value = .22; out.connect(ac.destination); out.connect(r); r.connect(w); w.connect(ac.destination); } catch { ac = null; } };
  const hit = (f, dur, vol, noise = 0, cut = 1200, at = 0) => { if (!ac) return; const t = ac.currentTime + at, g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); g.connect(out);
    if (f) { const o = ac.createOscillator(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .6, t + dur); o.connect(g); o.start(t); o.stop(t + dur); }
    if (noise) { const n = Math.ceil(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(), l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; s.buffer = b; const q = ac.createGain(); q.gain.value = noise; s.connect(l); l.connect(q); q.connect(g); s.start(t); } };
  const sfx = { step: () => hit(72, .11, .16, .5, 420), knock: () => { hit(190, .10, .7, .5, 1500); hit(430, .05, .25); }, latch: () => { hit(900, .03, .12, .9, 3800); hit(520, .04, .16, .7, 2500, .09); }, shut: () => { hit(95, .22, .55, .6, 600); hit(700, .04, .12, .7, 2600, .03); } };

  // ---------- timeline ----------
  const jobs = new Set(); let paused = false, dead = false;
  const run = f => new Promise(done => { const j = dt => { if (f(dt)) { jobs.delete(j); done(); } }; jobs.add(j); });
  const wait = t => run(dt => (t -= dt) <= 0);
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, soft = t => t * t * (3 - 2 * t);
  const tween = (dur, f, e = soft) => { let t = 0; return run(dt => { t = Math.min(1, t + dt / dur); f(e(t)); return t >= 1; }); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const pos = V(0, TOP + 1.62, 7.35), rot = { y: 0, p: -.12 }; let bob = 0, stepAt = 0, amp = 0, tall = false;
  const fade = async f => { veil.style.opacity = 1; await wait(.35); await f(); await wait(.1); veil.style.opacity = 0; await wait(.25); };
  // walk along points while turning; keys = [[progress, yaw, pitch], ...]
  const walk = async (pts, keys, speed = 1.5, min = .6) => {
    const c = new THREE.CatmullRomCurve3([pos.clone(), ...pts], false, 'centripetal'), L = c.getLength(), dur = Math.max(min, L / speed + .5);
    const K = [[0, rot.y, rot.p]]; for (const [t, y, p] of keys) { const last = K[K.length - 1][1]; let d = (y - last) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; K.push([t, last + d, p]); }
    const at = t => { let i = 1; while (i < K.length - 1 && t > K[i][0]) i++; const a = K[i - 1], b = K[i], u = soft(Math.min(1, Math.max(0, (t - a[0]) / Math.max(.001, b[0] - a[0])))); rot.y = a[1] + (b[1] - a[1]) * u; rot.p = a[2] + (b[2] - a[2]) * u; };
    if (reduce) return fade(async () => { c.getPointAt(1, pos); at(1); });
    let prev = 0; await tween(dur, t => { c.getPointAt(Math.min(1, t), pos); at(t); const d = (t - prev) * L; prev = t; bob += d; amp = Math.min(1, d * 60 / 1.2); if (bob - stepAt > .72) { stepAt = bob; sfx.step(); } }, t => { const a = Math.min(.25, .9 / dur); return t < a ? t * t / (2 * a * (1 - a)) : t > 1 - a ? 1 - (1 - t) * (1 - t) / (2 * a * (1 - a)) : (t - a / 2) / (1 - a); }); amp = 0;
  };
  const yawFor = s => -s * Math.PI / 2;            // facing the door on side s
  const roomP = (d, x, z, y = EYE) => { placeRoom(d); return roomG.localToWorld(V(x, y, z)); };
  const viewZ = () => tall ? .55 : 1.5;

  // ---------- the film ----------
  let cur = -1, inside = null, knock = null, go = null, jump = null, stopped = false, playing = false;
  const doorstep = d => V(d.s * (tall ? -.82 : -.66), EYE, d.z);
  const openDoor = d => { sfx.latch(); return (async () => { await tween(.22, t => { d.handle.rotation.z = t * .55; }); roomG.visible = true; const a = tween(1.25, t => { d.hinge.rotation.y = t * 1.72; }, ease); await wait(.3); tween(.3, t => { d.handle.rotation.z = (1 - t) * .55; }); await wait(.35); return a; })(); };
  const shut = async d => { await tween(.8, t => { d.hinge.rotation.y = (1 - t) * 1.72; }, t => t * t * (3 - 2 * t)); sfx.shut(); if (!inside) roomG.visible = false; };
  const rap = async d => { for (let k = 0; k < 3; k++) { await tween(.1, t => { d.ring.rotation.x = -t * .75; }); await tween(.07, t => { d.ring.rotation.x = -(1 - t) * .75; }, t => t * t); sfx.knock(); await wait(.07); } };
  const visit = async (d, first) => {
    ui.moving(d.i); prepare(d); prepare(doors[d.i + 1]);
    const stp = doorstep(d), y = yawFor(d.s), across = Math.abs(pos.z - d.z) < .3;
    if (first) await walk([V(0, EYE, d.z + 1.5), stp], [[.55, 0, -.03], [1, y, -.05]], 1.55);
    else if (across) await walk([stp], [[1, y, -.05]], .9, .9);
    else await walk([V(pos.x * .3, EYE, pos.z - .7), V(0, EYE, d.z + 1.1), stp], [[.3, 0, -.03], [.62, 0, -.03], [1, y, -.05]], 1.6);
    placeRoom(d); cache.roomroom.color.setRGB(...d.st.tint); await setScreen(d);
    ui.door(d.i); let k = false; const tap = new Promise(r => { knock = r; }).then(() => { k = true; });
    let t = 0; await Promise.race([tap, run(dt => k || jump !== null || (t += dt) > 4)]); knock = null; if (jump !== null) return;
    ui.moving(d.i); await rap(d); await wait(.25); inside = d; const op = openDoor(d); await wait(.95);
    if (show && show.v) show.v.play().catch(() => {});
    const far = walk([roomP(d, 0, .1), roomP(d, 0, viewZ())], [[1, y, tall ? 0 : .012]], 1.25); await wait(.7); if (show) show.on = true; await Promise.all([op, far]);
    ui.inside(d.i); let g = false; go = () => { g = true; }; t = 0; const hold = show && show.v ? 11 : show && show.long ? 9 : 6.5;
    await run(dt => g || jump !== null || (t += dt) > hold); go = null; ui.moving(d.i);
  };
  const leave = async () => { const d = inside, back = yawFor(d.s) + Math.PI; await walk([roomP(d, .12, .75), V(d.s * .35, EYE, d.z)], [[.55, back, -.02], [1, back, -.03]], 1.35); if (show && show.v) show.v.pause(); inside = null; await shut(d); };
  const reset = () => { for (const d of doors) { d.hinge.rotation.y = 0; d.handle.rotation.z = 0; } if (show && show.v) show.v.pause(); roomG.visible = false; inside = null; amp = 0; rot.y = 0; rot.p = -.03; };
  const play = async (from = -1) => {
    if (playing) { jump = from < 0 ? 0 : from; veil.style.opacity = 1; return; } playing = true; audio(); let first = false;
    if (from < 0) { ui.moving(-1); prepare(doors[0]); await walk([V(0, TOP + 1.6, 5.1), V(0, TOP + 1.32, 4.15), V(0, 1.98, 1.35), V(0, EYE, .1), V(0, EYE, -.7)], [[.2, 0, -.30], [.55, 0, -.26], [.85, 0, -.05], [1, 0, -.03]], 1.35); from = 0; first = true; }
    else jump = from;
    let i = from;
    while (!stopped) {
      if (jump !== null) { i = jump; jump = null; await fade(() => { reset(); const z = i < stops.length ? doorZ(i) + 2.2 : END + 6; pos.set(0, EYE, z); }); first = true; }
      if (i >= stops.length) break;
      cur = i; await visit(doors[i], first); first = false; if (jump !== null) continue; await leave(); if (jump === null) i++;
    }
    if (stopped) return; ui.moving(stops.length); await walk([V(0, EYE, pos.z - 1), V(0, EYE, END + (tall ? 4.2 : 3.3))], [[.35, 0, -.03], [1, 0, .02]], 1.4); playing = false; cur = stops.length; ui.end();
  };

  // sign on the end wall
  { const c = document.createElement('canvas'); c.width = 1400; c.height = 900; const g = c.getContext('2d'), logo = await new Promise(r => { const m = new Image; m.onload = () => r(m); m.onerror = () => r(null); m.src = 'img/webdoc-white.png'; }); g.fillStyle = '#f1f1f1'; g.textAlign = 'center'; if (logo) g.drawImage(logo, 350, 90, 700, 700 * logo.height / logo.width); g.font = '800 128px Archivo, Arial, sans-serif'; g.fillText('Your project', 700, 500); g.fillText('could be next.', 700, 640); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.35), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.position.set(0, 1.72, END + .012); scene.add(m); }

  // ---------- loop ----------
  let q = 2, slow = 0, frames = 0, px = 0, py = 0, mx = 0, my = 0, clock = 0;
  const size = () => { const w = root.clientWidth, h = root.clientHeight; if (!w || !h) return; gl.setPixelRatio(Math.min(devicePixelRatio, q === 2 ? 1.75 : q === 1 ? 1.25 : 1)); gl.setSize(w, h, false); cam.aspect = w / h; tall = w / h < .8; cam.fov = tall ? 74 : w / h < 1.3 ? 66 : 58; cam.updateProjectionMatrix(); const s = q === 2 ? .5 : .35; rt.setSize(Math.max(2, w * s | 0), Math.max(2, h * s | 0)); if (inside && go) pos.copy(roomP(inside, 0, viewZ())); };
  root.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5; } });
  const tick = dt => { clock += dt; const jd = jump !== null && playing ? dt * 10 : dt; for (const j of [...jobs]) j(jd); const want = Math.abs(pos.x) > W + .3 ? EXP.room : EXP.hall + (EXP.stair - EXP.hall) * Math.min(1, Math.max(0, (pos.z + .5) / 4)); expo += (want - expo) * Math.min(1, dt * 2.5); gl.toneMappingExposure = expo; mx += (px - mx) * Math.min(1, dt * 3); my += (py - my) * Math.min(1, dt * 3);
    if (show) { if (show.on) show.lit = Math.min(1, show.lit + dt * 1.6); const l = show.lit * .92; media.material.color.setRGB(l, l, l); if (show.long && show.on) { show.t0 += dt; const f = show.t.repeat.y, p = soft(Math.min(1, Math.max(0, (show.t0 - 1.6) / Math.min(16, 5 / f)))); show.t.offset.y = (1 - f) * (1 - p); } } };
  const draw = () => { const b = reduce ? 0 : 1, ph = bob / .72 * Math.PI; bobA += ((amp > 0 ? 1 : 0) - bobA) * .08; cam.position.set(pos.x, pos.y + (Math.abs(Math.sin(ph)) * .026 - .012) * bobA * b + Math.sin(clock * .9) * .004 * b, pos.z); cam.rotation.set(rot.p - my * .05 + Math.sin(clock * .53) * .0022 * b, rot.y - mx * .09 + Math.sin(ph) * .0045 * bobA * b + Math.sin(clock * .41) * .003 * b, Math.sin(ph) * .0025 * bobA * b); cam.updateMatrixWorld();
    if (q > 0 && cam.position.z < 3.2) { refl.on.value = 1; mirror(); } else refl.on.value = 0; gl.render(scene, cam); };
  const EXP = { stair: .8, hall: 2.25, room: 2.0 }; let bobA = 0, last = 0, expo = EXP.stair;
  const loop = now => { if (dead) return; requestAnimationFrame(loop); const raw = (now - last) / 1000 || 0; last = now; if (document.hidden || root.hidden || root.dataset.hold) return;
    if (raw < .5) { frames++; slow += raw; if (frames === 50) { if (slow / 50 > .030 && q > 0) { q--; size(); } frames = 0; slow = 0; } }
    if (!paused) tick(Math.min(.05, raw)); draw(); };
  new ResizeObserver(size).observe(root); size(); gl.compile(scene, cam); requestAnimationFrame(loop); onProgress && onProgress(1);
  return { play, knock: () => knock && knock(), next: () => { if (knock) knock(); else if (go) go(); }, goTo: i => play(i), tick, draw, pos, rot,
    get cur() { return cur; }, get waiting() { return !!knock; }, get inside() { return !!go; }, set paused(v) { paused = v; if (show && show.v) v ? show.v.pause() : show.on && show.v.play().catch(() => {}); }, get paused() { return paused; },
    set muted(v) { muted = v; if (out) out.gain.value = v ? 0 : .9; }, get muted() { return muted; }, restart() { if (playing) return play(0); reset(); pos.set(0, TOP + 1.62, 7.35); rot.p = -.12; cur = -1; } };
}
const back = new THREE.MeshStandardMaterial({ color: 0x2b324c, roughness: .4, side: THREE.BackSide });
