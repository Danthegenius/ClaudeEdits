// The vertical cut. window.seek(t) draws the frame at t seconds; render.js films it.
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], FPS = 25;
const cl = x => Math.max(0, Math.min(1, x)), out = x => 1 - (1 - cl(x)) ** 4;
const io = x => { x = cl(x); return x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2; };
let TL, PATHS;

function rise(els, t, t0) {
  els.forEach((w, i) => {
    const p = out((t - t0 - i * .055) / .5);
    w.style.opacity = cl(p * 1.6);
    w.style.transform = `translateY(${(1 - p) * 46}px)`;
  });
}

async function clip(e, t) {
  const g = $('canvas').getContext('2d'), P = PATHS[e.id], w = P.h * 1080 / 1130;
  const k = Math.min(P.x.length, 1 + Math.round((e.src + t) * FPS));
  const im = new Image();
  im.src = `../work/${e.id}/${String(k).padStart(4, '0')}.jpg`;
  await im.decode();
  g.imageSmoothingQuality = 'high';
  g.drawImage(im, P.x[k - 1], P.y, w, P.h, 0, 0, 1080, 1130);
  $('#clip').style.background = e.bg;
  $('.tag').textContent = e.title;
  const L = e.lines.filter(l => l[0] - e.src <= t + 1e-6).pop(), s = $('.say'), key = e.id + (L ? L[1] : '');
  if (s.dataset.k !== key) {
    s.dataset.k = key;
    s.innerHTML = L ? L[1].split(' ').map(w => `<span class="w">${w}</span>`).join(' ') : '';
  }
  if (L) rise([...s.children], t, L[0] - e.src);
}

function card(kind, u) {
  if (kind === 'ask') rise($$('#ask .w'), u, .15);
  if (kind === 'answer') { $('#answer p').style.opacity = cl((u - .1) / .4); rise($$('#answer .w'), u, 2.5); }
  if (kind === 'sign') $$('#sign .wr').forEach((w, j) => {
    const p = cl((u - [.7, 1.5, 3.5][j]) / [.6, 1.4, 1.5][j]);
    w.style.clipPath = `inset(-30% ${100 - p * 104}% -30% -4%)`;
  });
}

window.seek = async t => {
  let a = 0, i = 0;
  while (i < TL.length - 1 && t >= a + TL[i].d - 1e-6) a += TL[i++].d;
  const e = TL[i], u = t - a, nx = TL[i + 1], W = .55;
  $$('.s').forEach(s => { s.style.display = 'none'; s.style.clipPath = ''; s.style.zIndex = 0; });
  $('#' + e.kind).style.display = 'block';
  if (e.kind === 'clip') await clip(e, u); else card(e.kind, u);
  if (nx && nx.kind !== 'clip' && u > e.d - W) {
    const n = $('#' + nx.kind);
    n.style.display = 'block';
    n.style.zIndex = 2;
    n.style.clipPath = `circle(${io((u - e.d + W) / W) * 1500}px at 540px 1000px)`;
    card(nx.kind, 0);
  }
};

(async () => {
  TL = await (await fetch('reel.json')).json();
  PATHS = await (await fetch('reel-paths.json')).json();
  await Promise.all(['800 40px Archivo', '500 40px Archivo', '700 40px Archivo', '40px Hand'].map(f => document.fonts.load(f)));
  await window.seek(0);
  window.READY = true;
})();
