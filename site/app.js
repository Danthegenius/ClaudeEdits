(function () {
  'use strict';
  var D = window.WEDDING || { chapters: [], videos: [], guests: [] };
  var FIRST = 12; // photos shown per chapter before "view all"
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- hearts on photos and videos (saved by the site's /api/likes function) ---------- */
  var API = '/api';
  function getJSON(url, opts) {
    return fetch(url, opts).then(function (r) {
      var ok = r.ok || r.status === 429 || r.status === 400;
      if (!ok || !/json/.test(r.headers.get('content-type') || '')) throw new Error('no api');
      return r.json().then(function (j) { j._status = r.status; return j; });
    });
  }
  var liked = {}; try { liked = JSON.parse(localStorage.getItem('fe-liked') || '{}'); } catch (e) {}
  var counts = {}, hearts = [];
  var HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.6s-7.3-4.4-9.3-8.9C1.3 8.4 3.3 4.6 6.9 4.6c2 0 3.5 1.1 4.2 2.4h1.8c.7-1.3 2.2-2.4 4.2-2.4 3.6 0 5.6 3.8 4.2 7.1-2 4.5-9.3 8.9-9.3 8.9z"/></svg>';
  function paintHeart(b) {
    var id = b.dataset.id, on = !!liked[id], n = counts[id] || 0;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.lastChild.textContent = n ? n : '';
    b.setAttribute('aria-label', (on ? 'Take back your heart' : 'Send a heart') + (n ? ', ' + n + (n === 1 ? ' heart' : ' hearts') : ''));
  }
  function heartBtn(id, cls) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'heart' + (cls ? ' ' + cls : '');
    b.innerHTML = HEART + '<span class="hn"></span>';
    b.dataset.id = id; hearts.push(b); paintHeart(b);
    b.addEventListener('click', function (e) { e.stopPropagation(); toggleHeart(b.dataset.id); });
    return b;
  }
  function repaint(id) { hearts.forEach(function (b) { if (!id || b.dataset.id === id) paintHeart(b); }); }
  function setHeart(id, on) {
    if (!!liked[id] === on) return;
    if (on) liked[id] = 1; else delete liked[id];
    counts[id] = Math.max(0, (counts[id] || 0) + (on ? 1 : -1));
    try { localStorage.setItem('fe-liked', JSON.stringify(liked)); } catch (e) {}
    repaint(id);
    hearts.forEach(function (b) { if (b.dataset.id === id && on) { b.classList.remove('beat'); void b.offsetWidth; b.classList.add('beat'); } });
    queueSend(id);
  }
  // wait until the guest stops tapping, then send only the change that's left
  var sent = {}, timers = {};
  Object.keys(liked).forEach(function (k) { sent[k] = 1; });
  function queueSend(id, wait) {
    clearTimeout(timers[id]);
    timers[id] = setTimeout(function () {
      var want = liked[id] ? 1 : 0, have = sent[id] ? 1 : 0;
      if (want === have) return;
      getJSON(API + '/likes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: id, d: want ? 1 : -1 }) })
        .then(function (j) { if (j._status === 429) queueSend(id, 1500); else if (j.ok) { if (want) sent[id] = 1; else delete sent[id]; } })
        .catch(function () {});
    }, wait || 900);
  }
  function toggleHeart(id) { setHeart(id, !liked[id]); }
  getJSON(API + '/likes').then(function (j) { counts = j.counts || {}; repaint(); }).catch(function () {});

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
    var wrap = document.createElement('div'); wrap.className = 'tile-wrap';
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
    wrap.appendChild(b);
    wrap.appendChild(heartBtn(list[i].id, 'on-tile'));
    return wrap;
  }

  function fillGrid(grid, photos, base, label, moreHost, key) {
    var list = photos.map(function (p) { return { src: base + p.l, c: p.c || '', id: 'p:' + key + '/' + p.id }; });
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
    fillGrid(g, c.photos, 'img/' + c.key + '/', c.title, s, c.key);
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
      w.appendChild(el); w.appendChild(btn); w.appendChild(heartBtn('v:' + v.id, 'on-video'));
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
    fillGrid($('guestGrid'), D.guests, 'img/guests/', 'guest', gs, 'guests');
  }

  /* ---------- wishes for the couple (saved by the site's /api/wishes function) ---------- */
  (function () {
    var sec = $('wishes'); if (!sec) return;
    n++; $('wishesNum').textContent = pad(n);
    var form = $('wishForm'), list = $('wishList'), more = $('wishMore'), status = $('wStatus');
    var nameIn = $('wName'), msgIn = $('wMsg'), left = $('wLeft'), send = form.querySelector('.wish-send');
    var admin = ''; try {
      var m = location.search.match(/[?&]admin=([^&]+)/);
      if (m) { admin = decodeURIComponent(m[1]); localStorage.setItem('fe-admin', admin); history.replaceState(null, '', location.pathname + location.hash); }
      else admin = localStorage.getItem('fe-admin') || '';
      nameIn.value = localStorage.getItem('fe-name') || '';
    } catch (e) {}
    var all = [], shown = 0, PAGE = 10;
    function ago(t) {
      var s = (Date.now() - t) / 1000;
      if (s < 60) return 'just now';
      if (s < 3600) return Math.floor(s / 60) + ' min ago';
      if (s < 86400) return Math.floor(s / 3600) + (s < 7200 ? ' hour ago' : ' hours ago');
      if (s < 86400 * 7) return Math.floor(s / 86400) + (s < 172800 ? ' day ago' : ' days ago');
      return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
    }
    function card(w, fresh) {
      var li = document.createElement('li'); li.className = 'wish' + (fresh ? ' fresh' : '');
      var q = document.createElement('p'); q.className = 'wish-msg'; q.textContent = w.msg;
      var by = document.createElement('p'); by.className = 'wish-by';
      var nm = document.createElement('span'); nm.textContent = w.name;
      var tm = document.createElement('time'); tm.textContent = ago(w.at); tm.dateTime = new Date(w.at).toISOString();
      by.appendChild(nm); by.appendChild(tm);
      li.appendChild(q); li.appendChild(by);
      if (admin) {
        var x = document.createElement('button'); x.type = 'button'; x.className = 'wish-x'; x.textContent = 'Remove';
        x.addEventListener('click', function () {
          if (!confirm('Remove this wish from the page?')) return;
          getJSON(API + '/wishes?id=' + encodeURIComponent(w.id), { method: 'DELETE', headers: { 'x-admin-key': admin } })
            .then(function (j) { if (j.ok) li.remove(); else alert(j.error || 'Could not remove it.'); })
            .catch(function () { alert('Could not remove it.'); });
        });
        li.appendChild(x);
      }
      return li;
    }
    function showMore() {
      var end = Math.min(all.length, shown + PAGE);
      for (; shown < end; shown++) list.appendChild(card(all[shown]));
      more.hidden = shown >= all.length;
    }
    function empty() { if (!all.length) { list.innerHTML = '<li class="wish-empty">Be the first to leave a wish ♡</li>'; } }
    more.addEventListener('click', showMore);
    msgIn.addEventListener('input', function () { left.textContent = 600 - msgIn.value.length; });
    var live = true;
    getJSON(API + '/wishes').then(function (j) { all = j.wishes || []; empty(); showMore(); })
      .catch(function () {
        live = false;
        list.innerHTML = '<li class="wish-empty">Wishes open once the page is live on its own web address.</li>';
      });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = nameIn.value.trim(), msg = msgIn.value.trim();
      if (!name) { status.textContent = 'Please add your name.'; nameIn.focus(); return; }
      if (!msg) { status.textContent = 'Please write your wish.'; msgIn.focus(); return; }
      if (!live) { status.textContent = 'Wishes open once the page is live on its own web address.'; return; }
      send.disabled = true; status.textContent = 'Sending…';
      getJSON(API + '/wishes', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: name, msg: msg, website: form.website.value }) })
        .then(function (j) {
          if (j.error) { status.textContent = j.error; return; }
          try { localStorage.setItem('fe-name', name); } catch (e2) {}
          msgIn.value = ''; left.textContent = '600';
          status.textContent = 'Thank you — your wish has been added ♡';
          if (j.wish) {
            if (!all.length) list.innerHTML = '';
            all.unshift(j.wish); shown++;
            list.insertBefore(card(j.wish, true), list.firstChild);
          }
        })
        .catch(function () { status.textContent = 'That didn’t go through. Please check your connection and try again.'; })
        .then(function () { send.disabled = false; });
    });
  })();

  rv(document.querySelector('.note'));
  if ($('book')) rv($('book'));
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
  var lbHeart = heartBtn('', 'in-lb'); $('lbHeartSlot').appendChild(lbHeart);
  var burst = document.createElement('div'); burst.className = 'burst'; burst.innerHTML = HEART; lb.appendChild(burst);
  function likeHere() {
    setHeart(cur.list[cur.i].id, true);
    burst.classList.remove('go'); void burst.offsetWidth; burst.classList.add('go');
  }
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
    lbHeart.dataset.id = L[i].id; paintHeart(lbHeart);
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
  var lastTap = 0;
  lb.addEventListener('dblclick', function (e) { if (e.target === slides[1]) likeHere(); });
  lb.addEventListener('touchend', function (e) {
    if (!drag) return; drag = false;
    var dy = (e.changedTouches[0].clientY - sy);
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && e.target === slides[1]) {
      var now = Date.now();
      if (now - lastTap < 320) { lastTap = 0; likeHere(); e.preventDefault(); snap(); return; }
      lastTap = now;
    }
    if (axis === 'x' && Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
    else if (axis === 'y' && dy > 110) closeLb();
    else snap();
  });
  lb.addEventListener('click', function (e) { if (e.target.classList.contains('lb-slide')) closeLb(); });
})();
