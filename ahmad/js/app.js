/* =========================================================
   Ahmad Hasan — portfolio interactions
   ========================================================= */
(function () {
  'use strict';

  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- theme ---------------- */
  var THEME_KEY = 'ah-theme';
  var savedTheme = null;
  try { savedTheme = localStorage.getItem(THEME_KEY); } catch (e) {}
  if (savedTheme) doc.setAttribute('data-theme', savedTheme);
  var themeToggle = document.getElementById('themeToggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var next = doc.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      doc.setAttribute('data-theme', next);
      try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    });
  }

  /* ---------------- intro ---------------- */
  var intro = document.getElementById('intro');
  var canvas = document.getElementById('globeCanvas');
  var gridEl = document.getElementById('introGrid');
  var tagEl = document.getElementById('introTag');
  var skipBtn = document.getElementById('skipIntro');
  var nav = document.getElementById('nav');
  var introDone = false;
  var timers = [];

  var PATTERN = [
    '..###..',
    '.#####.',
    '##...##',
    '##...##',
    '#######',
    '##...##',
    '##...##'
  ];
  var H = [
    '##...##',
    '##...##',
    '##...##',
    '#######',
    '##...##',
    '##...##',
    '##...##'
  ];

  function buildGrid() {
    if (!gridEl) return;
    var cols = 7 + 1 + 7, rows = 7;
    gridEl.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0,1fr))';
    gridEl.style.width = 'min(46vw, 420px)';
    gridEl.style.aspectRatio = cols + '/' + rows;
    var frag = document.createDocumentFragment();
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var s = document.createElement('span');
        var a = c < 7 ? PATTERN[r][c] : (c === 7 ? '.' : H[r][c - 8]);
        if (a === '#') {
          s.dataset.lit = '1';
          s.style.transitionDelay = (c * 46 + (r % 3) * 30) + 'ms';
        }
        frag.appendChild(s);
      }
    }
    gridEl.appendChild(frag);
  }

  function globe() {
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W, Hh;
    function size() {
      W = canvas.width = canvas.offsetWidth * dpr;
      Hh = canvas.height = canvas.offsetHeight * dpr;
    }
    size();
    var pts = [];
    var N = 720;
    for (var i = 0; i < N; i++) {
      var y = 1 - (i / (N - 1)) * 2;
      var rad = Math.sqrt(Math.max(0, 1 - y * y));
      var theta = i * 2.399963;
      pts.push({ x: Math.cos(theta) * rad, y: y, z: Math.sin(theta) * rad, bright: Math.random() < 0.16 });
    }
    var start = performance.now();
    var raf;
    function frame(t) {
      var el = (t - start) / 1000;
      var rot = el * 0.55;
      ctx.clearRect(0, 0, W, Hh);
      var cx = W / 2, cy = Hh / 2, R = Math.min(W, Hh) * 0.33;
      var g = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.5);
      g.addColorStop(0, 'rgba(124,58,237,.32)');
      g.addColorStop(1, 'rgba(124,58,237,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.5, 0, Math.PI * 2); ctx.fill();
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        var x = p.x * Math.cos(rot) - p.z * Math.sin(rot);
        var z = p.x * Math.sin(rot) + p.z * Math.cos(rot);
        if (z < -0.15) continue;
        var sx = cx + x * R, sy = cy + p.y * R;
        var depth = (z + 1) / 2;
        var a = 0.06 + depth * 0.5;
        var rr = (p.bright ? 1.9 : 1.1) * dpr * (0.5 + depth * 0.7);
        ctx.fillStyle = p.bright
          ? 'rgba(233,213,255,' + (a + 0.25) + ')'
          : 'rgba(180,150,255,' + a + ')';
        ctx.beginPath(); ctx.arc(sx, sy, rr, 0, Math.PI * 2); ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return function stop() { cancelAnimationFrame(raf); };
  }

  var stopGlobe = null;

  function endIntro(fast) {
    if (introDone) return;
    introDone = true;
    timers.forEach(clearTimeout); timers = [];
    if (stopGlobe) stopGlobe();
    if (intro) intro.classList.add('done');
    doc.classList.remove('no-intro-scroll');
    setTimeout(function () { if (intro) intro.style.display = 'none'; }, 1000);
    if (nav) nav.classList.add('on');
    setTimeout(function () { revealHero(); }, fast ? 80 : 260);
    setTimeout(function () { window.dispatchEvent(new Event('scroll')); }, 400);
  }

  function playIntro() {
    if (!intro) { if (nav) nav.classList.add('on'); revealHero(); return; }
    intro.style.display = '';
    intro.classList.remove('done');
    doc.classList.add('no-intro-scroll');
    introDone = false;
    gridEl.innerHTML = '';
    gridEl.classList.remove('on');
    tagEl.classList.remove('on');
    canvas.classList.remove('on');

    if (reduce) { endIntro(true); return; }

    stopGlobe = globe();
    requestAnimationFrame(function () { canvas.classList.add('on'); });

    timers.push(setTimeout(function () {
      if (introDone) return;
      if (stopGlobe) stopGlobe();
      canvas.classList.remove('on');
      buildGrid();
      gridEl.classList.add('on');
      var lit = gridEl.querySelectorAll('[data-lit]');
      for (var i = 0; i < lit.length; i++) {
        (function (n) { setTimeout(function () { n.classList.add('on'); }, 40); })(lit[i]);
      }
      timers.push(setTimeout(function () { tagEl.classList.add('on'); }, 700));
    }, 2100));

    timers.push(setTimeout(function () { endIntro(false); }, 4500));
  }

  if (skipBtn) skipBtn.addEventListener('click', function () { endIntro(true); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !introDone) endIntro(true);
  });

  var replayBtn = document.getElementById('replayIntro');
  if (replayBtn) replayBtn.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: 'auto' });
    playIntro();
  });

  /* ---------------- hero letters ---------------- */
  var heroName = document.querySelector('.hero-name');
  function splitWords() {
    document.querySelectorAll('.name-word').forEach(function (el) {
      var text = el.textContent.trim();
      el.textContent = '';
      text.split('').forEach(function (ch, i) {
        var s = document.createElement('span');
        s.className = 'ch';
        s.textContent = ch;
        s.style.transitionDelay = (i * 42) + 'ms';
        el.appendChild(s);
      });
    });
  }
  function revealHero() {
    if (!heroName) return;
    heroName.classList.add('in');

  }
  splitWords();

  /* ---------------- reveal on scroll ---------------- */
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) {
        en.target.classList.add('in');
        io.unobserve(en.target);
      }
    });
  }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('[data-reveal],[data-reveal-words]').forEach(function (el) { io.observe(el); });

  /* ---------------- nav state ---------------- */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-links a'));
  var sections = navLinks.map(function (a) { return document.querySelector(a.getAttribute('href')); });
  var navSections = Array.prototype.slice.call(document.querySelectorAll('section[data-nav],footer[data-nav]'));
  var progressBar = document.getElementById('progressBar');
  var workBig = document.getElementById('workBig');
  var cards = Array.prototype.slice.call(document.querySelectorAll('[data-card]'));
  var portrait = document.getElementById('portrait');
  var heroSection = document.getElementById('hero');

  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    var vh = window.innerHeight;

    var max = document.body.scrollHeight - vh;
    if (progressBar) progressBar.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';

    var current = -1;
    sections.forEach(function (sec, i) {
      if (!sec) return;
      var r = sec.getBoundingClientRect();
      if (r.top <= vh * 0.42 && r.bottom > vh * 0.42) current = i;
    });
    navLinks.forEach(function (a, i) { a.classList.toggle('active', i === current); });

    // nav contrast follows the section behind it
    var navMid = 46;
    var theme = 'light';
    navSections.forEach(function (sec) {
      var r = sec.getBoundingClientRect();
      if (r.top <= navMid && r.bottom > navMid) theme = sec.getAttribute('data-nav');
    });
    if (nav) nav.setAttribute('data-nav', theme);

    // work heading drift
    if (workBig) {
      var wr = workBig.getBoundingClientRect();
      var p = Math.min(1, Math.max(0, 1 - wr.top / vh));
      workBig.style.transform = 'translateX(' + (-p * 14) + '%)';
    }

    // sticky cards settle
    cards.forEach(function (c, i) {
      var r = c.getBoundingClientRect();
      var next = cards[i + 1];
      var scale = 1;
      if (next) {
        var nr = next.getBoundingClientRect();
        var overlap = Math.max(0, Math.min(1, (vh - nr.top) / (vh * 0.75)));
        scale = 1 - overlap * 0.06;
        c.style.transform = 'scale(' + scale.toFixed(4) + ')';
        c.style.filter = 'brightness(' + (1 - overlap * 0.12).toFixed(3) + ')';
      }
    });

    // hero parallax
    if (portrait && heroSection) {
      var hr = heroSection.getBoundingClientRect();
      if (hr.bottom > 0) {
        var t = Math.min(1, Math.max(0, -hr.top / vh));
        portrait.style.transform = 'translateY(' + (t * 40) + 'px) scale(' + (1 + t * 0.04) + ')';
      }
    }
  }
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(function () { onScroll(); ticking = false; });
    }
  }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* ---------------- smooth anchors ---------------- */
  document.querySelectorAll('[data-scroll]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (!id || id.charAt(0) !== '#') return;
      var el = document.querySelector(id);
      if (!el) return;
      e.preventDefault();
      var top = id === '#top' ? 0 : el.getBoundingClientRect().top + window.scrollY - 70;
      window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
    });
  });

  /* ---------------- skills deck ---------------- */
  var deck = document.getElementById('deck');
  var skills = Array.prototype.slice.call(document.querySelectorAll('.skill'));
  if (deck && skills.length) {
    var sio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          skills.forEach(function (s) { s.classList.remove('is-active'); });
          en.target.classList.add('is-active');
          deck.setAttribute('data-active', en.target.getAttribute('data-skill'));
        }
      });
    }, { threshold: 0.55 });
    skills.forEach(function (s) { sio.observe(s); });
  }

  /* ---------------- cursor ---------------- */
  var cursor = document.getElementById('cursor');
  if (cursor && window.matchMedia('(hover:hover) and (pointer:fine)').matches) {
    var dot = cursor.querySelector('.cursor-dot');
    var ring = cursor.querySelector('.cursor-ring');
    var mx = window.innerWidth / 2, my = window.innerHeight / 2, rx = mx, ry = my;
    document.body.classList.add('custom-cursor');
    window.addEventListener('mousemove', function (e) {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = 'translate3d(' + mx + 'px,' + my + 'px,0)';
    });
    (function loop() {
      rx += (mx - rx) * 0.16; ry += (my - ry) * 0.16;
      ring.style.transform = 'translate3d(' + rx + 'px,' + ry + 'px,0)';
      requestAnimationFrame(loop);
    })();
    document.addEventListener('mouseover', function (e) {
      var t = e.target.closest('a,button,.card,.studio-card,.radar,.compare,input,select,textarea');
      cursor.classList.toggle('hot', !!t);
    });
  }

  /* ---------------- magnetic buttons ---------------- */
  if (!reduce && window.matchMedia('(hover:hover)').matches) {
    document.querySelectorAll('.btn').forEach(function (b) {
      b.addEventListener('mousemove', function (e) {
        var r = b.getBoundingClientRect();
        var x = (e.clientX - r.left - r.width / 2) * 0.18;
        var y = (e.clientY - r.top - r.height / 2) * 0.3;
        b.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      });
      b.addEventListener('mouseleave', function () { b.style.transform = ''; });
    });
  }

  /* ---------------- compare slider ---------------- */
  var compare = document.getElementById('compare');
  if (compare) {
    var handle = document.getElementById('cmpHandle');
    var after = compare.querySelector('.cmp-after');
    var dragging = false;
    function setPos(clientX) {
      var r = compare.getBoundingClientRect();
      var p = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
      handle.style.left = (p * 100) + '%';
      after.style.clipPath = 'inset(0 0 0 ' + (p * 100) + '%)';
    }
    compare.addEventListener('pointerdown', function (e) { dragging = true; setPos(e.clientX); compare.setPointerCapture(e.pointerId); });
    compare.addEventListener('pointermove', function (e) { if (dragging) setPos(e.clientX); });
    compare.addEventListener('pointerup', function () { dragging = false; });
    compare.addEventListener('pointercancel', function () { dragging = false; });
    // gentle idle nudge
    if (!reduce) {
      var t0 = performance.now();
      (function nudge() {
        if (dragging) return;
        var el = (performance.now() - t0) / 1000;
        var p = 0.5 + Math.sin(el * 0.6) * 0.18;
        handle.style.left = (p * 100) + '%';
        after.style.clipPath = 'inset(0 0 0 ' + (p * 100) + '%)';
        requestAnimationFrame(nudge);
      })();
    }
  }

  /* ---------------- radar ---------------- */
  var radar = document.getElementById('radar');
  if (radar) {
    var rot = 0, spinning = false, lastX = 0, vel = 0;
    radar.addEventListener('pointerdown', function (e) { spinning = true; lastX = e.clientX; vel = 0; radar.setPointerCapture(e.pointerId); });
    radar.addEventListener('pointermove', function (e) {
      if (!spinning) return;
      var d = e.clientX - lastX; lastX = e.clientX; vel = d;
      rot += d;
      radar.style.transform = 'rotate(' + rot + 'deg)';
    });
    radar.addEventListener('pointerup', function () { spinning = false; });
    radar.addEventListener('pointercancel', function () { spinning = false; });
    (function spin() {
      if (!spinning) { rot += 0.25 + vel * 0.02; vel *= 0.94; radar.style.transform = 'rotate(' + rot + 'deg)'; }
      requestAnimationFrame(spin);
    })();
    var swatches = document.getElementById('swatches');
    if (swatches) {
      swatches.addEventListener('click', function (e) {
        var b = e.target.closest('.sw');
        if (!b) return;
        swatches.querySelectorAll('.sw').forEach(function (s) { s.classList.remove('is-active'); });
        b.classList.add('is-active');
        radar.style.setProperty('--fin', getComputedStyle(b).getPropertyValue('--c'));
        radar.querySelectorAll('.blip').forEach(function (bl) { bl.style.background = getComputedStyle(b).getPropertyValue('--c'); });
      });
    }
  }

  /* ---------------- player ---------------- */
  var player = document.getElementById('player');
  var reel = document.getElementById('reel');
  function openPlayer() {
    if (!player) return;
    player.classList.add('on');
    player.setAttribute('aria-hidden', 'false');
    if (reel) { reel.currentTime = 0; var p = reel.play(); if (p && p.catch) p.catch(function () {}); }
  }
  function closePlayer() {
    if (!player) return;
    player.classList.remove('on');
    player.setAttribute('aria-hidden', 'true');
    if (reel) reel.pause();
  }
  document.querySelectorAll('[data-reel]').forEach(function (b) { b.addEventListener('click', openPlayer); });
  var closeBtn = document.getElementById('playerClose');
  if (closeBtn) closeBtn.addEventListener('click', closePlayer);
  if (player) player.addEventListener('click', function (e) { if (e.target === player) closePlayer(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePlayer(); });

  /* ---------------- contact draft links ---------------- */
  var WA = '';           // WhatsApp number, digits only, e.g. 201234567890
  var MAIL = 'ahmad@example.com';
  var fName = document.getElementById('fName');
  var fService = document.getElementById('fService');
  var fWhen = document.getElementById('fWhen');
  var fDetails = document.getElementById('fDetails');
  var sendWa = document.getElementById('sendWa');
  var sendMail = document.getElementById('sendMail');

  function message() {
    var name = (fName && fName.value.trim()) || 'someone';
    var service = fService ? fService.value : 'a security review';
    var when = fWhen ? fWhen.value : 'Delivery is flexible';
    var details = (fDetails && fDetails.value.trim()) || '';
    var msg = 'Hi Ahmad, I\'m ' + name + '. I need ' + service + '. ' + when + '.';
    if (details) msg += '\n\n' + details;
    return msg;
  }
  function refresh() {
    var msg = message();
    if (sendWa) {
      sendWa.href = WA
        ? 'https://wa.me/' + WA + '?text=' + encodeURIComponent(msg)
        : 'https://wa.me/?text=' + encodeURIComponent(msg);
      sendWa.target = '_blank';
    }
    if (sendMail) sendMail.href = 'mailto:' + MAIL + '?subject=' + encodeURIComponent('Project — ' + (fService ? fService.value : 'security')) + '&body=' + encodeURIComponent(msg);
  }
  ['input', 'change'].forEach(function (ev) {
    [fName, fService, fWhen, fDetails].forEach(function (el) { if (el) el.addEventListener(ev, refresh); });
  });
  refresh();

  /* ---------------- boot ---------------- */
  var scrollTo = (location.search.match(/[?&]scroll=([^&]+)/) || [])[1];
  if (scrollTo) {
    setTimeout(function () {
      var el = document.querySelector(decodeURIComponent(scrollTo));
      if (el) { window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY); onScroll(); }
    }, 900);
  }

  window.addEventListener('load', function () {
    if (/[?&](nointro|static)\b/.test(location.search)) {
      if (intro) intro.style.display = 'none';
      if (nav) nav.classList.add('on');
      doc.classList.remove('no-intro-scroll');
      revealHero();
      return;
    }
    if (!sessionStorage.getItem('ah-intro-played')) {
      playIntro();
      try { sessionStorage.setItem('ah-intro-played', '1'); } catch (e) {}
    } else {
      if (intro) intro.style.display = 'none';
      if (nav) nav.classList.add('on');
      revealHero();
    }
  });
  // safety: if load never fires quickly
  setTimeout(function () {
    if (!introDone && nav && !nav.classList.contains('on') && intro && intro.style.display !== 'none') return;
  }, 6000);
})();
