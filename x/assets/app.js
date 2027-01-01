(function () {
  'use strict';

  /* ---------- scroll progress ---------- */
  var progress = document.getElementById('progress');
  var ticking = false;
  function updateProgress() {
    var doc = document.documentElement;
    var max = doc.scrollHeight - window.innerHeight;
    var pct = max > 0 ? (window.scrollY / max) * 100 : 0;
    progress.style.width = Math.min(100, Math.max(0, pct)) + '%';
    ticking = false;
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(updateProgress); }
  }, { passive: true });
  updateProgress();

  /* ---------- reveal on scroll ---------- */
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach(function (el, i) {
      el.style.transitionDelay = (Math.min(i % 4, 3) * 70) + 'ms';
      io.observe(el);
    });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- long press on the title ---------- */
  var title = document.getElementById('heroTitle');
  var egg = document.getElementById('heroEgg');
  var eggText = '(انت عملت حاجة زي دي لمنعم. أنا عملتلك واحدة.)';
  var pressTimer = null;

  function startPress(e) {
    if (e.type === 'mousedown' && e.button !== 0) return;
    clearTimeout(pressTimer);
    pressTimer = setTimeout(function () {
      egg.textContent = eggText;
      egg.classList.add('is-on');
    }, 650);
  }
  function endPress() { clearTimeout(pressTimer); }

  if (title) {
    title.addEventListener('mousedown', startPress);
    title.addEventListener('touchstart', startPress, { passive: true });
    ['mouseup', 'mouseleave', 'touchend', 'touchcancel', 'touchmove'].forEach(function (ev) {
      title.addEventListener(ev, endPress, { passive: true });
    });
    title.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  /* ---------- candle ---------- */
  var scene = document.getElementById('scene');
  var blowBtn = document.getElementById('blowBtn');
  var finalBlock = document.getElementById('final');
  var canvas = document.getElementById('confetti');
  var ctx = canvas.getContext('2d');
  var particles = [];
  var animating = false;

  function sizeCanvas() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  sizeCanvas();
  window.addEventListener('resize', sizeCanvas);

  var colors = ['#2c4a34', '#3f6b4c', '#141412', '#c9c3b4', '#f0b464', '#ffffff'];

  function burst() {
    var cx = window.innerWidth / 2;
    var cy = window.innerHeight * 0.42;
    for (var i = 0; i < 140; i++) {
      var angle = Math.random() * Math.PI * 2;
      var speed = 3 + Math.random() * 9;
      particles.push({
        x: cx + (Math.random() - 0.5) * 40,
        y: cy + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.5,
        w: 4 + Math.random() * 6,
        h: 6 + Math.random() * 10,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.25,
        color: colors[(Math.random() * colors.length) | 0],
        life: 0,
        ttl: 150 + Math.random() * 120
      });
    }
    if (!animating) { animating = true; requestAnimationFrame(tick); }
  }

  function tick() {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    var alive = 0;
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      if (p.life > p.ttl) continue;
      alive++;
      p.life++;
      p.vy += 0.16;
      p.vx *= 0.992;
      p.vy *= 0.995;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      var alpha = Math.max(0, 1 - p.life / p.ttl);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (alive > 0) {
      requestAnimationFrame(tick);
    } else {
      animating = false;
      particles = [];
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }

  function blow() {
    if (scene.classList.contains('is-out')) return;
    scene.classList.add('is-out');
    blowBtn.hidden = true;
    burst();
    setTimeout(function () {
      finalBlock.hidden = false;
      finalBlock.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 900);
  }

  if (blowBtn) blowBtn.addEventListener('click', blow);
})();
