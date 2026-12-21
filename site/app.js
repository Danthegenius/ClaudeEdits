(function () {
  'use strict';
  var D = window.WEDDING || { chapters: [], videos: [], guests: [] };
  var FIRST = 12; // photos shown per chapter before "view all"
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- lazy image loading ---------- */
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      var img = e.target; io.unobserve(img);
      img.src = img.dataset.src;
    });
  }, { rootMargin: '600px 0px' }) : null;
  function lazy(img) { if (io) io.observe(img); else img.src = img.dataset.src; }

  var reveal = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); } });
  }, { threshold: 0.15 }) : null;
  function rv(el) { el.classList.add('reveal'); if (reveal) reveal.observe(el); else el.classList.add('in'); }

  /* ---------- build a grid ---------- */
  function tile(p, base, list, i, label) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'tile';
    b.setAttribute('aria-label', 'Open ' + label + ' photo ' + (i + 1));
    var img = document.createElement('img');
    img.alt = ''; img.decoding = 'async';
    img.width = 600; img.height = Math.round(600 * p.h / p.w);
    img.style.aspectRatio = p.w + '/' + p.h;
    img.dataset.src = base + p.t;
    img.onload = function () { img.classList.add('in'); };
    b.appendChild(img);
    b.addEventListener('click', function () { openLb(list, i); });
    lazy(img);
    return b;
  }

  function fillGrid(grid, photos, base, label, moreHost) {
    var list = photos.map(function (p) { return { src: base + p.l, c: p.c || '' }; });
    var shown = Math.min(FIRST, photos.length);
    for (var i = 0; i < shown; i++) grid.appendChild(tile(photos[i], base, list, i, label));
    if (photos.length > shown) {
      var more = document.createElement('button');
      more.type = 'button'; more.className = 'more';
      more.textContent = 'View all ' + photos.length + ' photos';
      more.addEventListener('click', function () {
        for (var j = shown; j < photos.length; j++) grid.appendChild(tile(photos[j], base, list, j, label));
        more.remove();
      });
      moreHost.appendChild(more);
    }
  }

  var n = 0;
  var pad = function (x) { return (x < 10 ? '0' : '') + x; };
  var host = $('chapters');
  D.chapters.forEach(function (c) {
    if (!c.photos.length) return;
    n++;
    var s = document.createElement('section');
    s.className = 'chapter'; s.id = c.key;
    s.innerHTML = '<div class="chapter-head"><span class="num">' + pad(n) + '</span><h2></h2>' +
      '<p class="intro"></p><p class="count">' + c.photos.length + (c.photos.length === 1 ? ' photo' : ' photos') + '</p></div>';
    s.querySelector('h2').textContent = c.title;
    s.querySelector('.intro').textContent = c.intro || '';
    var g = document.createElement('div'); g.className = 'grid';
    s.appendChild(g);
    host.appendChild(s);
    rv(s.querySelector('.chapter-head'));
    fillGrid(g, c.photos, 'img/' + c.key + '/', c.title, s);
  });

  /* ---------- videos: inline, muted until tapped ---------- */
  if (D.videos && D.videos.length) {
    n++; $('videosNum').textContent = pad(n);
    var vl = $('videoList');
    var vio = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; v.play().catch(function () {}); }
        else v.pause();
      });
    }, { threshold: 0.5 }) : null;
    D.videos.forEach(function (v) {
      var w = document.createElement('div'); w.className = 'vid';
      var el = document.createElement('video');
      el.muted = true; el.loop = true; el.playsInline = true;
      el.setAttribute('playsinline', ''); el.setAttribute('muted', '');
      el.preload = 'none'; el.poster = 'video/' + v.poster; el.dataset.src = 'video/' + v.src;
      if (v.w) { el.width = v.w; el.height = v.h; }
      var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'sound'; btn.textContent = 'Tap for sound';
      function toggle() {
        if (!el.src) el.src = el.dataset.src;
        el.muted = !el.muted;
        if (!el.muted) { pauseSong(); el.play().catch(function () {}); }
        btn.textContent = el.muted ? 'Tap for sound' : 'Mute';
      }
      el.addEventListener('click', toggle); btn.addEventListener('click', toggle);
      w.appendChild(el); w.appendChild(btn);
      if (v.w > v.h) w.classList.add('wide');
      var fig = document.createElement('figure'); fig.className = 'vfig'; if (v.w > v.h) fig.classList.add('wide');
      fig.appendChild(w);
      if (v.c) { var fc = document.createElement('figcaption'); fc.textContent = v.c; fig.appendChild(fc); }
      vl.appendChild(fig);
      if (vio) vio.observe(el); else el.src = el.dataset.src;
    });
    $('videos').hidden = false;
  }

  /* ---------- guest photos (filled in later) ---------- */
  if (D.guests && D.guests.length) {
    n++; $('guestsNum').textContent = pad(n);
    var gs = $('guests'); gs.hidden = false;
    fillGrid($('guestGrid'), D.guests, 'img/guests/', 'guest', gs);
  }

  rv(document.querySelector('.note'));
  rv(document.querySelector('.closing h2'));
  // the ad pops in as a whole when it scrolls into view
  var ad = document.querySelector('.ad');
  if (ad) {
    ad.classList.add('pop');
    if ('IntersectionObserver' in window) {
      var adIo = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { ad.classList.add('in'); adIo.disconnect(); } });
      }, { threshold: 0.25 });
      adIo.observe(ad);
    } else ad.classList.add('in');
  }

  /* ---------- welcome gate + music ---------- */
  var song = $('song'), mbtn = $('music'), hasSong = false, userPaused = false;
  // Only show the music button if a song file is actually there
  fetch('audio/song.mp3', { method: 'HEAD' }).then(function (r) {
    hasSong = r.ok && /audio|mpeg|octet/.test(r.headers.get('content-type') || 'audio');
  }).catch(function () {});
  function playSong() {
    if (!hasSong) return;
    song.volume = 0.6;
    song.play().then(function () { mbtn.hidden = false; mbtn.classList.remove('off'); mbtn.setAttribute('aria-label', 'Pause music'); })
      .catch(function () { mbtn.hidden = false; mbtn.classList.add('off'); });
  }
  function pauseSong() { if (!song.paused) { song.pause(); mbtn.classList.add('off'); mbtn.setAttribute('aria-label', 'Play music'); } }
  mbtn.addEventListener('click', function () {
    if (song.paused) { userPaused = false; playSong(); } else { userPaused = true; pauseSong(); }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (!song.paused) { song.pause(); song._auto = true; } }
    else if (song._auto && !userPaused) { song._auto = false; song.play().catch(function () {}); }
  });

  var gate = $('gate');
  document.body.classList.add('locked');
  function enter() {
    if (gate.classList.contains('gone')) return;
    gate.classList.add('gone');
    playSong();
    setTimeout(function () { gate.remove(); }, 1000);
    playIntro();
  }

  /* ---------- cinematic opening (three.js, loaded only after the tap) ---------- */
  function playIntro() {
    var cine = $('cine'), stop = null, over = false;
    function unlock() { document.body.classList.remove('locked'); }
    function finish() {
      if (over) return; over = true;
      unlock(); window.scrollTo(0, 0);
      cine.classList.add('out');
      setTimeout(function () { cine.remove(); }, 1100);
    }
    var gl = false;
    try { var c = document.createElement('canvas'); gl = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) {}
    if (!gl || matchMedia('(prefers-reduced-motion: reduce)').matches) { cine.remove(); unlock(); return; }
    cine.hidden = false;
    $('cineSkip').addEventListener('click', function () { if (stop) stop(); else finish(); });
    var s = document.createElement('script');
    s.src = 'intro.js';
    s.onload = function () {
      if (over) return;
      try { stop = window.FEIntro.run(cine, window.WEDDING, finish); } catch (e) { finish(); }
    };
    s.onerror = finish;
    document.head.appendChild(s);
  }
  gate.addEventListener('click', enter);
  $('gateBtn').focus({ preventScroll: true });

  /* ---------- lightbox with swipe ---------- */
  var lb = $('lb'), track = $('lbTrack'), count = $('lbCount'), cap = $('lbCap');
  var cur = { list: [], i: 0 }, slides = [];
  for (var k = 0; k < 3; k++) {
    var sl = document.createElement('div'); sl.className = 'lb-slide';
    var im = document.createElement('img'); im.alt = ''; im.decoding = 'async';
    sl.appendChild(im); track.appendChild(sl); slides.push(im);
  }
  var lastFocus = null;
  function setSrc(img, src) { if (src) { if (img.getAttribute('src') !== src) img.src = src; img.style.visibility = ''; } else { img.removeAttribute('src'); img.style.visibility = 'hidden'; } }
  function render() {
    var L = cur.list, i = cur.i;
    var u = function (k) { return L[k] ? L[k].src : null; };
    setSrc(slides[0], u(i - 1)); setSrc(slides[1], u(i)); setSrc(slides[2], u(i + 1));
    slides[1].alt = L[i].c || ('Photo ' + (i + 1) + ' of ' + L.length);
    cap.textContent = L[i].c;
    count.textContent = (i + 1) + ' / ' + L.length;
    track.style.transition = 'none';
    track.style.transform = 'translateX(-100%)';
    $('lbPrev').style.visibility = i > 0 ? '' : 'hidden';
    $('lbNext').style.visibility = i < L.length - 1 ? '' : 'hidden';
  }
  function openLb(list, i) {
    lastFocus = document.activeElement;
    cur.list = list; cur.i = i; render();
    lb.hidden = false; document.body.classList.add('locked');
    $('lbClose').focus({ preventScroll: true });
    try { history.pushState({ lb: 1 }, ''); } catch (e) {}
  }
  function closeLb(fromPop) {
    if (lb.hidden) return;
    lb.hidden = true; document.body.classList.remove('locked');
    slides.forEach(function (s) { s.removeAttribute('src'); });
    if (lastFocus) lastFocus.focus({ preventScroll: true });
    try { if (!fromPop && history.state && history.state.lb) history.back(); } catch (e) {}
  }
  window.addEventListener('popstate', function () { closeLb(true); });
  function go(d) {
    var j = cur.i + d;
    if (j < 0 || j >= cur.list.length) { snap(); return; }
    track.style.transition = 'transform .28s ease-out';
    track.style.transform = 'translateX(' + (-100 - d * 100) + '%)';
    setTimeout(function () { cur.i = j; render(); }, 280);
  }
  function snap() { track.style.transition = 'transform .25s ease-out'; track.style.transform = 'translateX(-100%)'; }
  $('lbClose').addEventListener('click', function () { closeLb(); });
  $('lbPrev').addEventListener('click', function () { go(-1); });
  $('lbNext').addEventListener('click', function () { go(1); });
  document.addEventListener('keydown', function (e) {
    if (lb.hidden) return;
    if (e.key === 'Escape') closeLb();
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'ArrowRight') go(1);
  });
  var sx = 0, sy = 0, dx = 0, drag = false, axis = null;
  lb.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) { drag = false; return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; drag = true; axis = null;
    track.style.transition = 'none';
  }, { passive: true });
  lb.addEventListener('touchmove', function (e) {
    if (!drag) return;
    dx = e.touches[0].clientX - sx; var dy = e.touches[0].clientY - sy;
    if (!axis) axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (axis === 'x') track.style.transform = 'translateX(calc(-100% + ' + dx + 'px))';
    else track.style.transform = 'translateX(-100%) translateY(' + Math.max(0, dy) + 'px)';
  }, { passive: true });
  lb.addEventListener('touchend', function (e) {
    if (!drag) return; drag = false;
    var dy = (e.changedTouches[0].clientY - sy);
    if (axis === 'x' && Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
    else if (axis === 'y' && dy > 110) closeLb();
    else snap();
  });
  lb.addEventListener('click', function (e) { if (e.target.classList.contains('lb-slide')) closeLb(); });
})();
