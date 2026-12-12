/* من الصفر — build 1: world you can walk in
   three.js (r152 UMD, offline) · single page · no network · localStorage save */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ utils */
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var HEX = function (h) { return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; };
  var RSEED = 20260126;
  function rnd() { RSEED = (RSEED * 1103515245 + 12345) & 0x7fffffff; return RSEED / 0x7fffffff; }
  function rr(a, b) { return a + rnd() * (b - a); }

  /* ---------------------------------------------------------------- palette */
  var C = {
    grass: HEX(0x74994f), grass2: HEX(0x678c46), paving: HEX(0xc9bfa9), paving2: HEX(0xb9ae97),
    road: HEX(0x4b4d53), roadEdge: HEX(0x565961), line: HEX(0xe9e3d0), curb: HEX(0xd6d0c2),
    wall: HEX(0xefe6d6), wall2: HEX(0xe6d9c1), trim: HEX(0xfaf5ea), plinth: HEX(0xcdbfa6),
    roof: HEX(0xc8b99e), roofEdge: HEX(0xb5a68b),
    wood: HEX(0xa2764a), woodDark: HEX(0x6a462b), woodLight: HEX(0xc39a63),
    metal: HEX(0x9096a0), metalDark: HEX(0x5d626b), steel: HEX(0xb9c0c9),
    glass: HEX(0xbcd9e8),
    sofa: HEX(0x3f4b5d), sofa2: HEX(0x4a586c), rug: HEX(0x8d4b3f), rug2: HEX(0xc9a06a),
    tv: HEX(0x16191e), tvStand: HEX(0x2c3038),
    plant: HEX(0x3f7a38), plant2: HEX(0x2f5c2a), pot: HEX(0xb5654a),
    palmTrunk: HEX(0x8d6d47), palmLeaf: HEX(0x4f8b3a), palmLeaf2: HEX(0x3f7230),
    carBody: HEX(0x9b1f2c), carBody2: HEX(0x7d1621), carDark: HEX(0x24262b), tire: HEX(0x1b1c1f),
    chrome: HEX(0xc8ccd2), hub: HEX(0x9aa0a8),
    shopWall: HEX(0xdadfe7), shopDark: HEX(0x2b4568), neon: HEX(0x7fd8ff),
    sand: HEX(0xe3d4b5), hazy: HEX(0xc7d5e0), brick: HEX(0xb98a6a), stone: HEX(0xd9d2c2),
    bed: HEX(0x6f7f96), sheet: HEX(0xf2efe6), pillow: HEX(0xfbf9f2),
    counter: HEX(0x8a8f98), fridge: HEX(0xeef0f2), cabinet: HEX(0x8d6b4b),
    night: HEX(0x2b3038), lampWarm: HEX(0xffdca8)
  };
  var SUN = [0.42, 0.80, 0.44];
  (function () { var l = Math.sqrt(SUN[0] * SUN[0] + SUN[1] * SUN[1] + SUN[2] * SUN[2]); SUN[0] /= l; SUN[1] /= l; SUN[2] /= l; })();
  function shadeOf(n, k) {
    if (typeof HIGHQ !== 'undefined' && HIGHQ) return (k || 1);   // real lighting does the shading
    var d = n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2];
    if (d < 0) d = 0;
    return (0.62 + 0.38 * d) * (k || 1);
  }
  function mul(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }

  /* ------------------------------------------------------- geometry builder */
  function Builder() { this.p = []; this.c = []; }
  Builder.prototype.tri = function (a, b, c, col) {
    var p = this.p, cl = this.c;
    p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (var i = 0; i < 3; i++) cl.push(col[0], col[1], col[2]);
  };
  Builder.prototype.quad = function (a, b, c, d, col) {
    var p = this.p, cl = this.c;
    p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2],
      a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (var i = 0; i < 6; i++) cl.push(col[0], col[1], col[2]);
  };
  // quad with normal computed from the geometry, then shaded
  Builder.prototype.qn = function (a, b, c, d, col, sh) {
    var e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    var n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    var l = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1;
    n[0] /= l; n[1] /= l; n[2] /= l;
    this.quad(a, b, c, d, mul(col, shadeOf(n, sh)));
  };
  Builder.prototype.geo = function () {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  };

  /* ---- names live here only: change these two lines to rename the game */
  var BRAND = { title: 'Console Tycoon', shop: 'Game Zone', tagline: 'لعبة محاكاة — ابدأ من صفر جنيه' };
  window.BRAND = BRAND;

  var W = new Builder();    // static opaque world
  var GL = new Builder();   // glass
  var EM = new Builder();   // emissive (lights, screens, neon)
  var SKY = new Builder();  // sky dome
  var CAR = new Builder();  // the car (own mesh, may move later)
  var CARG = new Builder(); // car glass

  /* ------------------------------------------------------------------ solids */
  // box: cx,cy,cz = centre, w,h,d = size, col = rgb array, o = {ry,sh,j,top,noBottom}
  function box(B, cx, cy, cz, w, h, d, col, o) {
    o = o || {};
    var ry = o.ry || 0, sh = o.sh || 1, cs = Math.cos(ry), sn = Math.sin(ry);
    var hw = w / 2, hh = h / 2, hd = d / 2;
    var jk = o.j === 0 ? 1 : 1 + (rnd() * 2 - 1) * (o.j === undefined ? 0.018 : o.j);
    var top = o.top ? mul(o.top, jk) : mul(col, jk);
    var body = mul(col, jk);
    function P(x, y, z) { return [cx + x * cs + z * sn, cy + y, cz - x * sn + z * cs]; }
    if (!o.noFront) B.qn(P(-hw, -hh, hd), P(hw, -hh, hd), P(hw, hh, hd), P(-hw, hh, hd), body, sh);
    if (!o.noBack) B.qn(P(hw, -hh, -hd), P(-hw, -hh, -hd), P(-hw, hh, -hd), P(hw, hh, -hd), body, sh);
    if (!o.noSide) {
      B.qn(P(hw, -hh, hd), P(hw, -hh, -hd), P(hw, hh, -hd), P(hw, hh, hd), body, sh);
      B.qn(P(-hw, -hh, -hd), P(-hw, -hh, hd), P(-hw, hh, hd), P(-hw, hh, -hd), body, sh);
    }
    if (!o.noTop) B.qn(P(-hw, hh, hd), P(hw, hh, hd), P(hw, hh, -hd), P(-hw, hh, -hd), top, sh);
    if (!o.noBottom) B.qn(P(-hw, -hh, -hd), P(hw, -hh, -hd), P(hw, -hh, hd), P(-hw, -hh, hd), mul(col, 0.6 * jk), sh);
  }
  // tapered box: bottom w0 x d0, top w1 x d1
  function taper(B, cx, cy, cz, w0, d0, w1, d1, h, col, o) {
    o = o || {};
    var sh = o.sh || 1, y0 = cy, y1 = cy + h;
    var a = [cx - w0 / 2, y0, cz + d0 / 2], b = [cx + w0 / 2, y0, cz + d0 / 2],
      c = [cx + w0 / 2, y0, cz - d0 / 2], d = [cx - w0 / 2, y0, cz - d0 / 2];
    var A = [cx - w1 / 2, y1, cz + d1 / 2], B2 = [cx + w1 / 2, y1, cz + d1 / 2],
      C2 = [cx + w1 / 2, y1, cz - d1 / 2], D2 = [cx - w1 / 2, y1, cz - d1 / 2];
    if (!o.noFront) B.qn(a, b, B2, A, col, sh);
    if (!o.noBack) B.qn(c, d, D2, C2, col, sh);
    if (!o.noSide) { B.qn(b, c, C2, B2, col, sh); B.qn(d, a, A, D2, col, sh); }
    if (!o.noTop) B.qn(A, B2, C2, D2, o.top || col, sh);
    if (!o.noBottom) B.qn(d, c, b, a, mul(col, 0.6), sh);
  }
  // vertical cylinder
  function cyl(B, cx, cy, cz, r, h, seg, col, o) {
    o = o || {};
    var sh = o.sh || 1, r2 = o.rTop === undefined ? r : o.rTop, i, a0, a1, k;
    for (i = 0; i < seg; i++) {
      a0 = i / seg * Math.PI * 2; a1 = (i + 1) / seg * Math.PI * 2;
      var x0 = cx + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r;
      var x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
      var x0b = cx + Math.cos(a0) * r2, z0b = cz + Math.sin(a0) * r2;
      var x1b = cx + Math.cos(a1) * r2, z1b = cz + Math.sin(a1) * r2;
      k = shadeOf([Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)], sh);
      B.quad([x0, cy, z0], [x1, cy, z1], [x1b, cy + h, z1b], [x0b, cy + h, z0b], mul(col, k));
    }
    if (!o.noCap) {
      k = shadeOf([0, 1, 0], sh);
      for (i = 0; i < seg; i++) {
        a0 = i / seg * Math.PI * 2; a1 = (i + 1) / seg * Math.PI * 2;
        B.tri([cx, cy + h, cz],
          [cx + Math.cos(a1) * r2, cy + h, cz + Math.sin(a1) * r2],
          [cx + Math.cos(a0) * r2, cy + h, cz + Math.sin(a0) * r2], mul(col, k));
      }
      if (!o.noBottom) {
        k = shadeOf([0, -1, 0], sh);
        for (i = 0; i < seg; i++) {
          a0 = i / seg * Math.PI * 2; a1 = (i + 1) / seg * Math.PI * 2;
          B.tri([cx, cy, cz],
            [cx + Math.cos(a0) * r, cy, cz + Math.sin(a0) * r],
            [cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r], mul(col, k));
        }
      }
    }
  }
  // cylinder lying along X (wheels, poles)
  function cylX(B, cx, cy, cz, r, len, seg, col, o) {
    o = o || {};
    var sh = o.sh || 1, i;
    for (i = 0; i < seg; i++) {
      var a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      var y0 = cy + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r;
      var y1 = cy + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
      var k = shadeOf([0, Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2)], sh);
      B.quad([cx - len / 2, y0, z0], [cx + len / 2, y0, z0], [cx + len / 2, y1, z1], [cx - len / 2, y1, z1], mul(col, k));
    }
    if (!o.noCap) {
      for (var s = -1; s <= 1; s += 2) {
        var kk = shadeOf([s, 0, 0], sh), xx = cx + s * len / 2;
        for (i = 0; i < seg; i++) {
          var b0 = i / seg * Math.PI * 2, b1 = (i + 1) / seg * Math.PI * 2;
          var p0 = [xx, cy + Math.cos(b0) * r, cz + Math.sin(b0) * r];
          var p1 = [xx, cy + Math.cos(b1) * r, cz + Math.sin(b1) * r];
          if (s > 0) B.tri([xx, cy, cz], p1, p0, mul(col, kk));
          else B.tri([xx, cy, cz], p0, p1, mul(col, kk));
        }
      }
    }
  }
  // flat ceiling quad (downward facing)
  function ceil(B, x1, z1, x2, z2, y, col, sh) {
    B.qn([x1, y, z1], [x2, y, z1], [x2, y, z2], [x1, y, z2], col, sh || 1);
  }
  // flat ground quad (upward)
  function ground(B, x1, z1, x2, z2, y, col, sh) {
    B.qn([x1, y, z2], [x2, y, z2], [x2, y, z1], [x1, y, z1], col, sh || 1);
  }

  /* --------------------------------------------------------------- colliders */
  var COL = [];
  function col(x1, z1, x2, z2) {
    COL.push({ x1: Math.min(x1, x2), z1: Math.min(z1, z2), x2: Math.max(x1, x2), z2: Math.max(z1, z2) });
  }
  // wall along X at z=zc with openings [{a,b,y0,y1,door}]
  function wallX(x1, x2, zc, t, y0, h, colr, openings, o) {
    var ops = (openings || []).slice().sort(function (p, q) { return p.a - q.a; }), cur = x1, i;
    for (i = 0; i < ops.length; i++) {
      var op = ops[i];
      if (op.a > cur + 0.001) { box(W, (cur + op.a) / 2, y0 + h / 2, zc, op.a - cur, h, t, colr, o); col(cur, zc - t / 2, op.a, zc + t / 2); }
      if (op.y0 > y0 + 0.001) { box(W, (op.a + op.b) / 2, (y0 + op.y0) / 2, zc, op.b - op.a, op.y0 - y0, t, colr, o); if (!op.door) col(op.a, zc - t / 2, op.b, zc + t / 2); }
      if (op.y1 < y0 + h - 0.001) { box(W, (op.a + op.b) / 2, (op.y1 + y0 + h) / 2, zc, op.b - op.a, y0 + h - op.y1, t, colr, o); if (!op.door) col(op.a, zc - t / 2, op.b, zc + t / 2); }
      cur = op.b;
    }
    if (cur < x2 - 0.001) { box(W, (cur + x2) / 2, y0 + h / 2, zc, x2 - cur, h, t, colr, o); col(cur, zc - t / 2, x2, zc + t / 2); }
  }
  // wall along Z at x=xc
  function wallZ(z1, z2, xc, t, y0, h, colr, openings, o) {
    var ops = (openings || []).slice().sort(function (p, q) { return p.a - q.a; }), cur = z1, i;
    for (i = 0; i < ops.length; i++) {
      var op = ops[i];
      if (op.a > cur + 0.001) { box(W, xc, y0 + h / 2, (cur + op.a) / 2, t, h, op.a - cur, colr, o); col(xc - t / 2, cur, xc + t / 2, op.a); }
      if (op.y0 > y0 + 0.001) { box(W, xc, (y0 + op.y0) / 2, (op.a + op.b) / 2, t, op.y0 - y0, op.b - op.a, colr, o); if (!op.door) col(xc - t / 2, op.a, xc + t / 2, op.b); }
      if (op.y1 < y0 + h - 0.001) { box(W, xc, (op.y1 + y0 + h) / 2, (op.a + op.b) / 2, t, y0 + h - op.y1, op.b - op.a, colr, o); if (!op.door) col(xc - t / 2, op.a, xc + t / 2, op.b); }
      cur = op.b;
    }
    if (cur < z2 - 0.001) { box(W, xc, y0 + h / 2, (cur + z2) / 2, t, h, z2 - cur, colr, o); col(xc - t / 2, cur, xc + t / 2, z2); }
  }
  // window pane in a wall
  function paneX(x1, x2, zc, y0, y1, o) { box(GL, (x1 + x2) / 2, (y0 + y1) / 2, zc, x2 - x1, y1 - y0, 0.05, C.glass, o || { j: 0 }); }
  function paneZ(z1, z2, xc, y0, y1, o) { box(GL, xc, (y0 + y1) / 2, (z1 + z2) / 2, 0.05, y1 - y0, z2 - z1, C.glass, o || { j: 0 }); }

  /* ------------------------------------------------------- renderer / scene */
  var canvas = document.getElementById('c');
  var renderer = null, GL_FAIL = false;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, alpha: false, powerPreference: 'default', stencil: false, depth: true });
  } catch (e) { renderer = null; }
  if (!renderer || !renderer.getContext || !renderer.getContext()) {
    GL_FAIL = true;
    window.__glFail = true;
    renderer = {
      domElement: canvas, shadowMap: {}, info: { render: { calls: 0, triangles: 0 } },
      outputColorSpace: 0,
      setPixelRatio: function () { }, setSize: function () { }, setClearColor: function () { },
      render: function () { }, getPixelRatio: function () { return 1; },
      getContext: function () { return null; }, dispose: function () { }
    };
  } else {
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = false;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  var scene = new THREE.Scene();
  var SKY_TOP = 0x2f6fb5, SKY_HOR = 0xcfe3f2;
  scene.background = new THREE.Color(SKY_HOR);
  scene.fog = new THREE.Fog(SKY_HOR, 55, 175);

  var camera = new THREE.PerspectiveCamera(80, 1, 0.08, 320);
  camera.rotation.order = 'YXZ';

  var VIEW_W = 1, VIEW_H = 1, renderScale = 1, qLowT = 0, lastDay = -1;
  function resize() {
    var w = window.innerWidth || 360, h = window.innerHeight || 640;
    VIEW_W = w; VIEW_H = h;
    renderer.setPixelRatio(1);
    renderer.setSize(Math.round(w * renderScale), Math.round(h * renderScale), false);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  /* --------------------------------------------------------------- sky + sun */
  (function sky() {
    var g = new THREE.SphereGeometry(280, 16, 10);
    var pos = g.attributes.position, colors = new Float32Array(pos.count * 3);
    var top = new THREE.Color(SKY_TOP), hor = new THREE.Color(SKY_HOR), c = new THREE.Color();
    for (var i = 0; i < pos.count; i++) {
      var y = pos.getY(i) / 280;
      var t = clamp((y + 0.06) / 0.75, 0, 1);
      t = Math.pow(t, 0.75);
      c.copy(hor).lerp(top, t);
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    var m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
    var dome = new THREE.Mesh(g, m);
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    scene.add(dome);
    window.__skyMat = m;
    // sun disc
    var sg = new THREE.CircleGeometry(9, 16);
    var sm = new THREE.MeshBasicMaterial({ color: 0xfff4d0, fog: false, depthWrite: false, transparent: true, opacity: 0.95 });
    var sun = new THREE.Mesh(sg, sm);
    sun.position.set(SUN[0] * 250, SUN[1] * 250, SUN[2] * 250);
    sun.lookAt(0, 0, 0);
    sun.renderOrder = -9;
    scene.add(sun);
    window.__sunDisc = sun;
  })();

  /* ------------------------------------------------------------------ ground */
  function buildGround() {
    // wide sand plain under everything
    ground(W, -140, -100, 160, 140, 0.0, C.sand, 1);
    // road (z 11.6 .. 19.6)
    ground(W, -52, 11.6, 82, 19.6, 0.03, C.road, 1);
    // lane dashes
    for (var x = -48; x < 80; x += 6) ground(W, x, 15.4, x + 3, 15.75, 0.045, C.line, 1);
    // side walks
    ground(W, -52, 9, 82, 11.6, 0.16, C.paving, 1);
    ground(W, -52, 19.6, 82, 22.2, 0.16, C.paving, 1);
    // curbs
    box(W, -52 + 134 / 2, 0.09, 11.5, 134, 0.18, 0.22, C.curb, { j: 0 });
    box(W, -52 + 134 / 2, 0.09, 19.7, 134, 0.18, 0.22, C.curb, { j: 0 });
    // villa plot ground
    ground(W, -14, -12, 14, 9, 0.16, C.grass, 1);
    ground(W, -1.8, 4, 1.8, 9, 0.175, C.paving2, 1);       // path to door
    ground(W, 7.4, -2, 12.6, 9, 0.175, C.paving2, 1);      // driveway
    // pavement in front of shop + museum
    ground(W, 20, 22.2, 46, 24.4, 0.16, C.paving, 1);
    ground(W, -34, 22.2, -10, 24.4, 0.16, C.paving, 1);
  }

  /* ------------------------------------------------------------------- villa */
  var VIL = { x1: -7, x2: 7, z1: -9, z2: 4, fl: 0.16, ch: 3.1, t: 0.35 };
  function buildVilla() {
    var t = VIL.t, fl = VIL.fl, h = VIL.ch - fl, wallC = C.wall, sh = 1;
    // ---- plinth
    box(W, 0, 0.1, (VIL.z1 + VIL.z2) / 2, 14.5, 0.2, 13.5, C.plinth, { j: 0 });
    // ---- ground floor floor slab
    ground(W, -6.65, -8.65, 6.65, 3.65, 0.2, C.trim, 0.92);
    // ---- exterior walls
    wallX(-7, 7, 3.825, t, fl, h, wallC, [
      { a: -0.95, b: 0.95, y0: fl, y1: 2.6, door: true },
      { a: -5.7, b: -3.1, y0: 1.1, y1: 2.5 },
      { a: 3.3, b: 5.7, y0: 1.25, y1: 2.45 }
    ]);
    wallX(-7, 7, -8.825, t, fl, h, wallC, [{ a: -0.9, b: 0.9, y0: 1.2, y1: 2.3 }]);
    wallZ(-9, 4, -6.825, t, fl, h, wallC, [
      { a: -0.4, b: 1.8, y0: 1.1, y1: 2.5 },
      { a: -7.6, b: -5.6, y0: 1.1, y1: 2.5 }
    ]);
    wallZ(-9, 4, 6.825, t, fl, h, wallC, [
      { a: -0.6, b: 1.4, y0: 1.25, y1: 2.45 },
      { a: -7.4, b: -6.2, y0: 1.9, y1: 2.6 }
    ]);
    // window glass + frames
    paneX(-5.7, -3.1, 3.825, 1.1, 2.5); paneX(3.3, 5.7, 3.825, 1.25, 2.45);
    paneX(-0.9, 0.9, -8.825, 1.2, 2.3);
    paneZ(-0.4, 1.8, -6.825, 1.1, 2.5); paneZ(-7.6, -5.6, -6.825, 1.1, 2.5);
    paneZ(-0.6, 1.4, 6.825, 1.25, 2.45); paneZ(-7.4, -6.2, 6.825, 1.9, 2.6);
    // frames (thin dark boxes around the openings)
    function frameX(x1, x2, z, y0, y1) {
      box(W, (x1 + x2) / 2, y0 - 0.04, z, x2 - x1 + 0.16, 0.08, 0.42, C.woodDark, { j: 0 });
      box(W, (x1 + x2) / 2, y1 + 0.04, z, x2 - x1 + 0.16, 0.08, 0.42, C.woodDark, { j: 0 });
      box(W, x1 - 0.04, (y0 + y1) / 2, z, 0.08, y1 - y0, 0.42, C.woodDark, { j: 0 });
      box(W, x2 + 0.04, (y0 + y1) / 2, z, 0.08, y1 - y0, 0.42, C.woodDark, { j: 0 });
      box(W, (x1 + x2) / 2, (y0 + y1) / 2, z, 0.06, y1 - y0, 0.06, C.woodDark, { j: 0 });
    }
    function frameZ(z1, z2, x, y0, y1) {
      box(W, x, y0 - 0.04, (z1 + z2) / 2, 0.42, 0.08, z2 - z1 + 0.16, C.woodDark, { j: 0 });
      box(W, x, y1 + 0.04, (z1 + z2) / 2, 0.42, 0.08, z2 - z1 + 0.16, C.woodDark, { j: 0 });
      box(W, x, (y0 + y1) / 2, z1 - 0.04, 0.42, y1 - y0, 0.08, C.woodDark, { j: 0 });
      box(W, x, (y0 + y1) / 2, z2 + 0.04, 0.42, y1 - y0, 0.08, C.woodDark, { j: 0 });
      box(W, x, (y0 + y1) / 2, (z1 + z2) / 2, 0.06, y1 - y0, 0.06, C.woodDark, { j: 0 });
    }
    frameX(-5.7, -3.1, 3.825, 1.1, 2.5); frameX(3.3, 5.7, 3.825, 1.25, 2.45);
    frameX(-0.9, 0.9, -8.825, 1.2, 2.3);
    frameZ(-0.4, 1.8, -6.825, 1.1, 2.5); frameZ(-7.6, -5.6, -6.825, 1.1, 2.5);
    frameZ(-0.6, 1.4, 6.825, 1.25, 2.45); frameZ(-7.4, -6.2, 6.825, 1.9, 2.6);
    // sills
    box(W, -4.4, 1.06, 3.7, 2.8, 0.1, 0.6, C.trim, { j: 0 });
    box(W, 4.5, 1.21, 3.7, 2.6, 0.1, 0.6, C.trim, { j: 0 });
    // entrance door frame + door (open, swung inside)
    box(W, 0, 2.62, 3.82, 2.3, 0.14, 0.5, C.woodDark, { j: 0 });
    box(W, -1.02, 1.4, 3.82, 0.14, 2.9, 0.5, C.woodDark, { j: 0 });
    box(W, 1.02, 1.4, 3.82, 0.14, 2.9, 0.5, C.woodDark, { j: 0 });
    var vd = addModel('door', -0.9, fl + 1.0, 3.42, 1.05, 0);
    if (vd) { vd.rotation.y = -1.3; vd.position.set(-0.9, fl + 1.0, 3.42); }
    else box(W, -1.5, 1.36, 3.45, 0.07, 2.3, 0.9, C.wood, { j: 0 });
    // plinth band
    box(W, -4.0, 0.5, 3.86, 6.0, 0.62, 0.42, C.plinth, { j: 0 });
    box(W, 4.0, 0.5, 3.86, 6.0, 0.62, 0.42, C.plinth, { j: 0 });
    box(W, -6.95, 0.5, 0.0, 0.42, 0.62, 13.0, C.plinth, { j: 0 });
    box(W, 6.95, 0.5, 0.0, 0.42, 0.62, 13.0, C.plinth, { j: 0 });
    // door canopy + brackets
    box(W, 0, 2.86, 2.95, 2.7, 0.12, 1.5, C.roofEdge, { j: 0 });
    box(W, -1.2, 2.6, 2.95, 0.1, 0.5, 0.1, C.woodDark, { j: 0 });
    box(W, 1.2, 2.6, 2.95, 0.1, 0.5, 0.1, C.woodDark, { j: 0 });
    // wall lamps beside the door
    [-1.45, 1.45].forEach(function (lx) {
      box(W, lx, 2.15, 4.06, 0.16, 0.3, 0.14, C.metalDark, { j: 0 });
      box(EM, lx, 2.1, 4.12, 0.12, 0.2, 0.04, C.lampWarm, { j: 0 });
    });
    // planters
    [-1.75, 1.75].forEach(function (lx) {
      cyl(W, lx, 0.16, 3.2, 0.22, 0.42, 7, C.pot, { j: 0, rTop: 0.26 });
      bush(lx, 3.2, 0.5);
    });
    // nameplate
    var plate = makeSign('فيلا رقم ٧', 1.9, 0.44, { bg: '#f7f2e7', fg: '#6a462b', border: '#a2764a', size: 0.66 });
    plate.position.set(2.15, 2.0, 4.06);
    // ---- interior partitions
    var pt = 0.18, ph = VIL.ch - fl;
    wallZ(-8.65, 3.65, -1.7, pt, fl, ph, C.wall2, [
      { a: 0.7, b: 1.9, y0: fl, y1: 2.4, door: true },
      { a: -6.4, b: -5.2, y0: fl, y1: 2.4, door: true }
    ], { sh: 1.14 });
    wallZ(-8.65, 3.65, 1.7, pt, fl, ph, C.wall2, [
      { a: 0.7, b: 1.9, y0: fl, y1: 2.4, door: true },
      { a: -6.4, b: -5.2, y0: fl, y1: 2.4, door: true }
    ], { sh: 1.14 });
    wallX(-6.65, -1.7, -3.5, pt, fl, ph, C.wall2, [], { sh: 1.14 });
    wallX(1.7, 6.65, -1.5, pt, fl, ph, C.wall2, [], { sh: 1.14 });
    // door frames
    [[-1.7, 0.7, 1.9], [-1.7, -6.4, -5.2], [1.7, 0.7, 1.9], [1.7, -6.4, -5.2]].forEach(function (d) {
      box(W, d[0], 2.45, (d[1] + d[2]) / 2, 0.26, 0.12, d[2] - d[1] + 0.24, C.woodDark, { j: 0 });
      box(W, d[0], 1.28, d[1] - 0.06, 0.26, 2.4, 0.12, C.woodDark, { j: 0 });
      box(W, d[0], 1.28, d[2] + 0.06, 0.26, 2.4, 0.12, C.woodDark, { j: 0 });
    });
    // ---- ground-floor ceiling slab + first-floor block
    box(W, 0, 3.28, (VIL.z1 + VIL.z2) / 2, 14.6, 0.36, 13.6, C.roofEdge, { j: 0 });
    // ceiling (interior, seen from below)
    ceil(W, -6.8, -8.8, 6.8, 3.8, 3.07, C.trim, 1.0);
    // second floor
    var s2 = { x1: -6, x2: 6, z1: -8, z2: 0, y: 3.46, h: 3.0 };
    box(W, 0, s2.y + s2.h / 2, (s2.z1 + s2.z2) / 2, 12.3, s2.h, 8.3, C.wall, { j: 0.01 });
    // second-floor windows (front face z=0)
    var wx = [-4.2, -1.4, 1.4, 4.2];
    for (var i = 0; i < wx.length; i++) {
      box(W, wx[i], s2.y + 1.55, 0.06, 1.5, 1.5, 0.16, C.woodDark, { j: 0 });
      box(GL, wx[i], s2.y + 1.55, 0.02, 1.34, 1.34, 0.05, C.glass, { j: 0 });
      box(W, wx[i], s2.y + 1.55, 0.0, 0.06, 1.34, 0.12, C.woodDark, { j: 0 });
    }
    // side windows second floor
    box(W, -6.12, s2.y + 1.5, -2.2, 0.18, 1.3, 1.4, C.woodDark, { j: 0 });
    box(GL, -6.06, s2.y + 1.5, -2.2, 0.05, 1.14, 1.24, C.glass, { j: 0 });
    box(W, 6.12, s2.y + 1.5, -5.4, 0.18, 1.3, 1.4, C.woodDark, { j: 0 });
    box(GL, 6.06, s2.y + 1.5, -5.4, 0.05, 1.14, 1.24, C.glass, { j: 0 });
    // terrace floor + railing over the ground-floor front
    ground(W, -6.9, 0.05, 6.9, 3.9, 3.48, C.plinth, 1);
    for (var bx = -6.8; bx <= 6.8; bx += 0.9) {
      box(W, bx, 3.95, 3.86, 0.06, 0.9, 0.06, C.metalDark, { j: 0 });
    }
    box(W, 0, 4.42, 3.86, 13.7, 0.08, 0.14, C.metalDark, { j: 0 });
    // roof + parapet
    box(W, 0, s2.y + s2.h + 0.12, (s2.z1 + s2.z2) / 2, 12.6, 0.24, 8.6, C.roof, { j: 0 });
    box(W, 0, s2.y + s2.h + 0.42, -8.2, 12.6, 0.36, 0.2, C.roofEdge, { j: 0 });
    box(W, 0, s2.y + s2.h + 0.42, 0.2, 12.6, 0.36, 0.2, C.roofEdge, { j: 0 });
    box(W, -6.2, s2.y + s2.h + 0.42, (s2.z1 + s2.z2) / 2, 0.2, 0.36, 8.6, C.roofEdge, { j: 0 });
    box(W, 6.2, s2.y + s2.h + 0.42, (s2.z1 + s2.z2) / 2, 0.2, 0.36, 8.6, C.roofEdge, { j: 0 });
    // AC units on the facade
    box(W, -5.2, 2.9, 4.05, 0.9, 0.6, 0.42, C.metal, { j: 0 });
    box(W, 5.2, 3.0, 4.05, 0.9, 0.6, 0.42, C.metal, { j: 0 });
    // house number plate by the door
    box(W, 1.5, 2.0, 4.02, 0.34, 0.24, 0.06, C.trim, { j: 0 });
    // ---- recessed window openings (dark reveal behind the glass)
    function reveal(x1, x2, zc, y0, y1) { box(W, (x1 + x2) / 2, (y0 + y1) / 2, zc, x2 - x1, y1 - y0, 0.02, HEX(0x4e4a42), { j: 0 }); }
    function revealZ(z1, z2, xc, y0, y1) { box(W, xc, (y0 + y1) / 2, (z1 + z2) / 2, 0.02, y1 - y0, z2 - z1, HEX(0x4e4a42), { j: 0 }); }
    reveal(-5.7, -3.1, 3.66, 1.1, 2.5); reveal(3.3, 5.7, 3.66, 1.25, 2.45);
    reveal(-0.9, 0.9, -8.66, 1.2, 2.3);
    revealZ(-0.4, 1.8, -6.66, 1.1, 2.5); revealZ(-7.6, -5.6, -6.66, 1.1, 2.5);
    revealZ(-0.6, 1.4, 6.66, 1.25, 2.45); revealZ(-7.4, -6.2, 6.66, 1.9, 2.6);
    // ---- cornice band above the ground floor
    box(W, 0, 3.02, 3.92, 14.4, 0.18, 0.5, C.trim, { j: 0 });
    box(W, -6.92, 3.02, 0, 0.5, 0.18, 13.4, C.trim, { j: 0 });
    box(W, 6.92, 3.02, 0, 0.5, 0.18, 13.4, C.trim, { j: 0 });
    box(W, 0, 3.02, -8.92, 14.4, 0.18, 0.5, C.trim, { j: 0 });
    // ---- corner quoins
    for (var q = 0; q < 5; q++) {
      var qy = 0.28 + q * 0.56, qw = (q % 2 ? 0.5 : 0.34);
      box(W, -6.78, qy, 3.98, qw, 0.5, 0.22, C.trim, { j: 0 });
      box(W, 6.78, qy, 3.98, qw, 0.5, 0.22, C.trim, { j: 0 });
    }
    // ---- porch columns under the canopy
    [-1.15, 1.15].forEach(function (px) {
      cyl(W, px, 0.16, 2.35, 0.11, 2.62, 8, C.trim, { j: 0, noCap: true });
      box(W, px, 0.24, 2.35, 0.32, 0.16, 0.32, C.plinth, { j: 0 });
      box(W, px, 2.82, 2.35, 0.3, 0.12, 0.3, C.trim, { j: 0 });
      col(px - 0.18, 2.17, px + 0.18, 2.53);
    });
    // interior colliders for furniture are added where furniture is built
  }

  /* ------------------------------------------------------------------ garden */
  function buildGarden() {
    var h = 1.75, t = 0.28;
    // boundary wall with two gates
    wallX(-14, 14, 9, t, 0.16, h, C.wall2, [
      { a: -2.2, b: 2.2, y0: 0.16, y1: 2.3, door: true },
      { a: 7.4, b: 12.6, y0: 0.16, y1: 2.3, door: true }
    ]);
    wallZ(-12, 9, -14, t, 0.16, h, C.wall2, []);
    wallZ(-12, 9, 14, t, 0.16, h, C.wall2, []);
    wallX(-14, 14, -12, t, 0.16, h, C.wall2, []);
    // gate posts
    [-2.2, 2.2, 7.4, 12.6].forEach(function (x) {
      box(W, x, 1.2, 9, 0.42, 2.4, 0.42, C.trim, { j: 0 });
      box(W, x, 2.46, 9, 0.52, 0.14, 0.52, C.plinth, { j: 0 });
    });
    // metal gate leaves (open, folded back)
    box(W, -2.2, 1.2, 8.2, 0.06, 1.9, 1.5, C.metalDark, { j: 0, ry: 0.35 });
    box(W, 2.2, 1.2, 8.2, 0.06, 1.9, 1.5, C.metalDark, { j: 0, ry: -0.35 });
    // driveway gate: slid open to the side
    box(W, 13.0, 1.2, 8.9, 0.08, 1.8, 1.2, C.metalDark, { j: 0 });
    // palms
    palm(-9.5, 5.2, 6.2); palm(-11.6, -1.4, 5.0); palm(11.6, -6.4, 5.6); palm(-4.6, -10.6, 4.4);
    // bushes
    for (var i = 0; i < 14; i++) {
      var bx = rr(-13, 13), bz = rr(-11, 8);
      if (Math.abs(bx) < 3 && bz > 2) continue;
      if (bx > 6.5 && bz > -3) continue;
      if (Math.abs(bx) < 7.6 && bz > -9.4 && bz < 4.4) continue;
      if (bx > -1.5 && bx < 7.5 && bz > 3.5 && bz < 8.2) continue;
      if (bz > 3 && bz < 9 && bx > -2.5 && bx < 2.5) continue;
      bush(bx, bz, rr(0.5, 0.95));
    }
    // garden lamp
    lampPost(-12.2, 7.2);
    // lawn shadow blobs
    ground(W, -13.6, -11.6, 13.6, 8.6, 0.155, C.grass2, 1);
    ground(W, -13.6, -11.6, 13.6, 8.6, 0.158, C.grass, 1);
  }
  function palmLeaf(a, b, w, nx, nz) {
    W.qn([a[0] + nx * w, a[1], a[2] + nz * w], [b[0] + nx * w * 0.65, b[1], b[2] + nz * w * 0.65],
      [b[0] - nx * w * 0.65, b[1], b[2] - nz * w * 0.65], [a[0] - nx * w, a[1], a[2] - nz * w], C.palmLeaf, 1);
    W.qn([a[0] - nx * w, a[1], a[2] - nz * w], [b[0] - nx * w * 0.65, b[1], b[2] - nz * w * 0.65],
      [b[0] + nx * w * 0.65, b[1], b[2] + nz * w * 0.65], [a[0] + nx * w, a[1], a[2] + nz * w], C.palmLeaf2, 1);
  }
  function palm(x, z, h) {
    var seg = 5, y = 0.16, lean = 0.55, i;
    for (i = 0; i < seg; i++) {
      var t0 = i / seg, t1 = (i + 1) / seg;
      var px = x + Math.sin(t0 * 1.1) * lean * t0, px2 = x + Math.sin(t1 * 1.1) * lean * t1;
      cyl(W, (px + px2) / 2, y + h * t0, z, 0.25 - t0 * 0.1, h / seg + 0.02, 6, C.palmTrunk, { j: 0.09, noCap: true });
    }
    var tx = x + Math.sin(1.1) * lean, ty = y + h;
    cyl(W, tx, ty - 0.22, z, 0.26, 0.34, 6, C.palmLeaf2, { j: 0, noCap: true, rTop: 0.12 });
    for (var f = 0; f < 9; f++) {
      var a = f / 9 * Math.PI * 2 + 0.4;
      var len = 1.45 + (f % 3) * 0.3, dx = Math.cos(a), dz = Math.sin(a), nx = -dz, nz = dx;
      var p0 = [tx, ty + 0.05, z];
      var p1 = [tx + dx * len * 0.38, ty + 0.5, z + dz * len * 0.38];
      var p2 = [tx + dx * len * 0.8, ty + 0.32, z + dz * len * 0.8];
      var p3 = [tx + dx * len * 1.22, ty - 0.42, z + dz * len * 1.22];
      palmLeaf(p0, p1, 0.4, nx, nz);
      palmLeaf(p1, p2, 0.36, nx, nz);
      palmLeaf(p2, p3, 0.2, nx, nz);
    }
    ground(W, x - 1.3, z - 1.3, x + 1.3, z + 1.3, 0.163, C.grass2, 1);
    ground(W, x - 0.75, z - 0.75, x + 0.75, z + 0.75, 0.166, HEX(0x5d7f42), 1);
  }
  function bush(x, z, s) {
    cyl(W, x, 0.16, z, s * 0.55, s * 0.5, 6, C.plant2, { j: 0.06, rTop: s * 0.7 });
    cyl(W, x, 0.16 + s * 0.42, z, s * 0.7, s * 0.42, 6, C.plant, { j: 0.06, rTop: s * 0.18 });
  }
  function lampPost(x, z) {
    cyl(W, x, 0.16, z, 0.09, 3.2, 6, C.metalDark, { j: 0, noCap: true });
    box(W, x, 3.4, z, 0.36, 0.14, 0.36, C.metalDark, { j: 0 });
    box(EM, x, 3.32, z, 0.3, 0.06, 0.3, C.lampWarm, { j: 0 });
  }

  /* -------------------------------------------------------- interior furniture */
  function sofa(x, z, ry) {
    var o = { j: 0.02, ry: ry || 0 };
    var cs = Math.cos(ry || 0), sn = Math.sin(ry || 0);
    function B(lx, ly, lz, w, h, d, c) {
      box(W, x + lx * cs + lz * sn, ly, z - lx * sn + lz * cs, w, h, d, c, o);
    }
    B(0, 0.29, 0, 0.98, 0.26, 2.5, C.sofa);
    B(-0.31, 0.72, 0, 0.36, 0.6, 2.5, C.sofa2);
    B(0.06, 0.49, 0.86, 0.86, 0.16, 0.74, C.sofa2);
    B(0.06, 0.49, 0.0, 0.86, 0.16, 0.74, C.sofa2);
    B(0.06, 0.49, -0.86, 0.86, 0.16, 0.74, C.sofa2);
    B(0.02, 0.56, 1.18, 0.92, 0.3, 0.16, C.sofa);
    B(0.02, 0.56, -1.18, 0.92, 0.3, 0.16, C.sofa);
    B(-0.16, 0.84, 0.6, 0.2, 0.3, 0.34, C.rug2);
    B(-0.16, 0.84, -0.6, 0.2, 0.3, 0.34, C.trim);
    [[0.34, 1.02], [0.34, -1.02], [-0.34, 1.02], [-0.34, -1.02]].forEach(function (l) { B(l[0], 0.08, l[1], 0.09, 0.16, 0.09, C.woodDark); });
  }
  function table(x, z, w, d, h, ry) {
    box(W, x, h - 0.04, z, w, 0.08, d, C.wood, { ry: ry || 0, j: 0 });
    box(W, x, h - 0.12, z, w - 0.1, 0.1, d - 0.1, C.woodDark, { ry: ry || 0, j: 0 });
    var cs = Math.cos(ry || 0), sn = Math.sin(ry || 0);
    [[w / 2 - 0.1, d / 2 - 0.1], [-(w / 2 - 0.1), d / 2 - 0.1], [w / 2 - 0.1, -(d / 2 - 0.1)], [-(w / 2 - 0.1), -(d / 2 - 0.1)]].forEach(function (l) {
      box(W, x + l[0] * cs + l[1] * sn, (h - 0.12) / 2 + 0.16, z - l[0] * sn + l[1] * cs, 0.08, h - 0.2, 0.08, C.woodDark, { j: 0 });
    });
  }
  function rug(x, z, w, d, c1, c2) {
    ground(W, x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0.206, c1, 1);
    ground(W, x - w / 2 + 0.18, z - d / 2 + 0.18, x + w / 2 - 0.18, z + d / 2 - 0.18, 0.209, c2, 1);
  }
  function plant(x, z, s) {
    s = s || 1;
    cyl(W, x, 0.2, z, 0.24 * s, 0.42 * s, 7, C.pot, { j: 0.04, rTop: 0.3 * s });
    cyl(W, x, 0.2 + 0.42 * s, z, 0.05, 0.5 * s, 5, C.plant2, { j: 0, noCap: true });
    for (var i = 0; i < 6; i++) {
      var a = i / 6 * Math.PI * 2, l = rr(0.45, 0.75) * s;
      W.qn([x, 0.62 * s + 0.5, z], [x + Math.cos(a) * l, 0.5 + rr(0.7, 1.1) * s, z + Math.sin(a) * l],
        [x + Math.cos(a) * l * 0.7, 0.5 + rr(0.4, 0.7) * s, z + Math.sin(a) * l * 0.7], [x, 0.55, z], C.plant, 1);
    }
    col(x - 0.3, z - 0.3, x + 0.3, z + 0.3);
  }
  function tvUnit(x, z, ry) {
    box(W, x, 0.45, z, 1.9, 0.5, 0.45, C.tvStand, { ry: ry || 0, j: 0 });
    box(W, x, 0.72, z - 0.02, 1.5, 0.06, 0.4, C.metalDark, { ry: ry || 0, j: 0 });
    box(W, x, 1.55, z - 0.1, 1.62, 0.94, 0.09, C.tv, { ry: ry || 0, j: 0 });
    box(EM, x, 1.55, z - 0.055, 1.48, 0.8, 0.02, HEX(0x2a3f52), { ry: ry || 0, j: 0 });
    box(W, x, 0.98, z - 0.1, 0.5, 0.1, 0.3, C.metalDark, { ry: ry || 0, j: 0 });
  }
  function picture(x, y, z, w, h, ry, c) {
    box(W, x, y, z, w, h, 0.05, C.woodDark, { ry: ry || 0, j: 0 });
    box(W, x, y, z, w - 0.12, h - 0.12, 0.03, c, { ry: ry || 0, j: 0 });
  }
  function ceilingLamp(x, z) {
    box(W, x, 3.02, z, 0.05, 0.12, 0.05, C.metalDark, { j: 0 });
    cyl(W, x, 2.88, z, 0.2, 0.1, 8, C.metalDark, { j: 0, rTop: 0.28, noCap: true });
    box(EM, x, 2.87, z, 0.26, 0.02, 0.26, C.lampWarm, { j: 0 });
  }
  function bed(x, z) {
    box(W, x, 0.42, z, 2.0, 0.34, 2.2, C.woodDark, { j: 0 });
    box(W, x, 0.66, z, 1.94, 0.24, 2.1, C.sheet, { j: 0 });
    box(W, x, 0.8, z + 0.35, 1.98, 0.1, 1.4, C.bed, { j: 0 });
    box(W, x, 0.86, z - 0.86, 1.5, 0.14, 0.42, C.pillow, { j: 0 });
    box(W, x, 0.6, z - 1.18, 2.1, 1.0, 0.16, C.wood, { j: 0 });
    col(x - 1.05, z - 1.3, x + 1.05, z + 1.15);
  }
  function wardrobe(x, z, w, d) {
    box(W, x, 1.3, z, w, 2.3, d, C.cabinet, { j: 0 });
    box(W, x, 1.3, z + d / 2 + 0.01, 0.04, 2.2, 0.03, C.woodDark, { j: 0 });
    box(W, x - 0.12, 1.3, z + d / 2 + 0.04, 0.06, 0.4, 0.05, C.metal, { j: 0 });
    box(W, x + 0.12, 1.3, z + d / 2 + 0.04, 0.06, 0.4, 0.05, C.metal, { j: 0 });
    col(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
  }
  function kitchen() {
    // counter along east wall of kitchen (x 6.65), z -1.3..3.4
    box(W, 6.3, 0.6, 1.0, 0.66, 0.8, 4.5, C.cabinet, { j: 0 });
    box(W, 6.3, 1.02, 1.0, 0.72, 0.08, 4.6, C.counter, { j: 0 });
    box(W, 6.3, 1.9, 1.0, 0.5, 0.7, 4.4, C.cabinet, { j: 0 });
    box(W, 6.3, 0.86, 2.3, 0.6, 0.06, 0.5, C.steel, { j: 0 });   // sink
    box(W, 6.28, 0.9, 0.2, 0.56, 0.05, 0.56, C.tv, { j: 0 });   // hob
    col(6.0, -1.3, 6.65, 3.35);
    // fridge
    box(W, 5.75, 1.1, 3.0, 0.8, 1.9, 0.8, C.fridge, { j: 0 });
    box(W, 5.75, 1.12, 3.42, 0.6, 0.05, 0.04, C.metalDark, { j: 0 });
    col(5.3, 2.55, 6.2, 3.45);
    // table + chairs
    table(3.5, 0.6, 1.3, 0.85, 0.78);
    box(W, 3.5, 0.42, 0.0, 0.42, 0.08, 0.42, C.wood, { j: 0 });
    box(W, 3.5, 0.66, -0.16, 0.42, 0.5, 0.06, C.wood, { j: 0 });
    box(W, 3.5, 0.42, 1.2, 0.42, 0.08, 0.42, C.wood, { j: 0 });
    box(W, 3.5, 0.66, 1.36, 0.42, 0.5, 0.06, C.wood, { j: 0 });
    col(3.1, 0.1, 3.9, 1.1);
  }
  function bathroom() {
    box(W, 2.6, 0.5, -8.1, 0.5, 0.4, 0.66, C.trim, { j: 0 });   // toilet
    box(W, 2.6, 0.85, -8.36, 0.5, 0.5, 0.22, C.trim, { j: 0 });
    box(W, 5.9, 0.85, -8.3, 1.0, 0.14, 0.5, C.trim, { j: 0 });   // sink counter
    box(W, 5.9, 0.5, -8.3, 0.9, 0.6, 0.44, C.cabinet, { j: 0 });
    box(W, 5.9, 1.6, -8.55, 0.9, 0.8, 0.05, C.glass, { j: 0 });  // mirror
    // shower
    ground(W, 3.6, -3.1, 5.4, -1.6, 0.22, C.trim, 0.9);
    box(GL, 3.55, 1.0, -2.35, 0.04, 1.8, 1.5, C.glass, { j: 0 });
    box(GL, 4.5, 1.0, -1.58, 1.9, 1.8, 0.04, C.glass, { j: 0 });
    box(W, 5.45, 2.2, -1.7, 0.12, 0.12, 0.3, C.steel, { j: 0 });
    col(3.5, -3.2, 5.5, -1.5);
    col(2.3, -8.5, 2.9, -7.7);
    col(5.35, -8.6, 6.45, -8.0);
  }
  function buildInterior() {
    // ---- living room (x -6.65..-1.79, z -3.5..3.65)
    rug(-4.3, 0.9, 3.2, 2.8, C.rug, C.rug2);
    var vc = addModel('couch', -6.0, 0.2, 0.9, 0.36, Math.PI / 2);
    if (!vc) sofa(-6.05, 0.9, 0);
    else col(-6.6, 0.1, -5.4, 1.7);
    var vt = addModel('tv', -2.35, 0.82, 0.9, 0.42, -Math.PI / 2);
    if (!vt) tvUnit(-2.15, 0.9, Math.PI / 2);
    table(-4.35, 0.9, 0.9, 1.5, 0.62, 0);
    picture(-6.58, 1.95, -1.7, 0.9, 0.62, Math.PI / 2, C.rug2);
    picture(-6.58, 2.1, 2.6, 0.7, 0.5, Math.PI / 2, C.trim);
    picture(-4.4, 1.9, -3.38, 0.7, 0.5, 0, C.plant2);
    // clock on the north wall
    box(W, -3.9, 2.4, -3.4, 0.36, 0.36, 0.06, C.trim, { j: 0 });
    box(W, -3.9, 2.4, -3.36, 0.26, 0.26, 0.02, C.tv, { j: 0 });
    plant(-6.1, -2.9, 1.1);
    ceilingLamp(-4.2, 0.6);
    // warm trim: skirting, cornice, floor lamp, side table, curtains
    box(W, -6.62, 0.34, 1.1, 0.05, 0.3, 4.6, C.woodDark, { j: 0 });
    box(W, -4.2, 0.34, -3.42, 4.7, 0.3, 0.05, C.woodDark, { j: 0 });
    box(W, -6.62, 2.5, 1.1, 0.05, 0.14, 4.6, C.trim, { j: 0 });
    cyl(W, -5.9, 0.2, -1.95, 0.15, 0.04, 10, C.metalDark, { j: 0 });
    cyl(W, -5.9, 0.2, -1.95, 0.03, 1.6, 6, C.metalDark, { j: 0, noCap: true });
    cyl(W, -5.9, 1.62, -1.95, 0.24, 0.32, 10, C.lampWarm, { j: 0, rTop: 0.15 });
    box(W, -5.85, 0.44, 2.35, 0.55, 0.06, 0.55, C.wood, { j: 0 });
    cyl(W, -5.85, 0.2, 2.35, 0.04, 0.24, 6, C.wood, { j: 0, noCap: true });
    box(W, -5.85, 0.53, 2.35, 0.3, 0.12, 0.22, C.rug2, { j: 0 });
    box(W, -6.55, 1.85, 3.0, 0.06, 1.5, 0.9, C.sheet, { j: 0, ry: 0 });
    box(W, -6.5, 1.85, 3.0, 0.06, 1.5, 0.9, C.rug, { j: 0, ry: 0 });
    col(-6.65, -3.4, -1.85, -3.35);  // (wall already there)
    // ---- bedroom (x -6.65..-1.79, z -8.65..-3.5)
    bed(-4.6, -7.3);
    var vdsk = addModel('desk_b', -2.55, 0.2, -6.1, 0.9, -Math.PI / 2);
    if (vdsk) col(-2.95, -6.85, -2.15, -5.35);
    var vsh = addModel('shelf_a', -6.2, 0.2, -7.1, 0.72, Math.PI / 2);
    if (vsh) col(-6.6, -7.85, -5.8, -6.35);
    box(W, -3.1, 0.42, -8.25, 0.5, 0.5, 0.45, C.wood, { j: 0 });
    box(EM, -3.1, 0.78, -8.25, 0.2, 0.16, 0.2, C.lampWarm, { j: 0 });
    wardrobe(-6.35, -5.3, 0.6, 1.7);
    rug(-4.6, -5.2, 2.2, 1.4, C.bed, C.sheet);
    ceilingLamp(-4.2, -6.2);
    // ---- kitchen + bath
    kitchen();
    bathroom();
    ceilingLamp(4.2, 0.6); ceilingLamp(4.2, -5.2);
    // ---- hall
    box(W, 1.35, 0.5, 2.9, 0.5, 0.7, 0.9, C.woodDark, { j: 0 });   // shoe rack
    box(W, -1.55, 1.6, 2.0, 0.05, 1.1, 0.8, C.glass, { j: 0 });     // mirror
    box(W, -1.56, 1.6, 2.0, 0.04, 1.18, 0.88, C.woodDark, { j: 0 });
    rug(0, 2.2, 1.4, 1.0, C.rug2, C.trim);
    ceilingLamp(0, 1.6);
    ceilingLamp(0, -5.5);
  }

  /* ---------------------------------------------------------------------- car */
  function buildCar(cx, cz) {
    var y0 = 0.16, bw = 1.72, GLS = HEX(0x2b3742);
    [[-0.84, 1.32], [0.84, 1.32], [-0.84, -1.32], [0.84, -1.32]].forEach(function (w) {
      cylX(CAR, cx + w[0], y0 + 0.34, cz + w[1], 0.34, 0.26, 10, C.tire, { j: 0 });
      cylX(CAR, cx + w[0] * 1.12, y0 + 0.34, cz + w[1], 0.19, 0.05, 8, C.hub, { j: 0 });
    });
    box(CAR, cx, y0 + 0.62, cz, bw, 0.44, 4.4, C.carBody, { j: 0 });
    box(CAR, cx, y0 + 0.35, cz, bw + 0.04, 0.14, 4.2, C.carDark, { j: 0 });
    taper(CAR, cx, y0 + 0.84, cz + 1.52, bw - 0.02, 1.36, bw - 0.18, 1.2, 0.09, C.carBody, { j: 0, noBottom: true });
    taper(CAR, cx, y0 + 0.84, cz - 1.6, bw - 0.02, 1.2, bw - 0.14, 1.1, 0.08, C.carBody, { j: 0, noBottom: true });
    taper(CAR, cx, y0 + 0.84, cz - 0.12, bw - 0.08, 2.6, bw - 0.3, 1.55, 0.54, GLS, { j: 0, noBottom: true });
    box(CAR, cx, y0 + 1.38, cz - 0.12, bw - 0.42, 0.07, 1.52, C.carBody, { j: 0 });
    box(CAR, cx, y0 + 0.85, cz, bw + 0.03, 0.05, 4.34, C.carDark, { j: 0 });
    box(EM, cx - 0.58, y0 + 0.68, cz + 2.19, 0.44, 0.15, 0.06, HEX(0xfff2d2), { j: 0 });
    box(EM, cx + 0.58, y0 + 0.68, cz + 2.19, 0.44, 0.15, 0.06, HEX(0xfff2d2), { j: 0 });
    box(EM, cx - 0.6, y0 + 0.72, cz - 2.2, 0.4, 0.13, 0.06, HEX(0xd8342f), { j: 0 });
    box(EM, cx + 0.6, y0 + 0.72, cz - 2.2, 0.4, 0.13, 0.06, HEX(0xd8342f), { j: 0 });
    box(CAR, cx, y0 + 0.62, cz + 2.22, 1.0, 0.2, 0.08, C.carDark, { j: 0 });
    box(CAR, cx, y0 + 0.42, cz + 2.2, bw - 0.1, 0.2, 0.14, C.carDark, { j: 0 });
    box(CAR, cx, y0 + 0.42, cz - 2.2, bw - 0.1, 0.2, 0.14, C.carDark, { j: 0 });
    box(CAR, cx, y0 + 0.86, cz + 2.14, bw - 0.2, 0.05, 0.08, C.chrome, { j: 0 });
    box(CAR, cx - 0.86, y0 + 0.9, cz + 0.72, 0.1, 0.06, 0.1, C.carDark, { j: 0 });
    box(CAR, cx + 0.86, y0 + 0.9, cz + 0.72, 0.1, 0.06, 0.1, C.carDark, { j: 0 });
    box(CAR, cx - 0.94, y0 + 0.94, cz + 0.72, 0.13, 0.09, 0.11, C.carBody2, { j: 0 });
    box(CAR, cx + 0.94, y0 + 0.94, cz + 0.72, 0.13, 0.09, 0.11, C.carBody2, { j: 0 });
    box(CAR, cx, y0 + 0.5, cz - 2.27, 0.5, 0.14, 0.03, C.trim, { j: 0 });
    ground(W, cx - 1.05, cz - 2.35, cx + 1.05, cz + 2.35, 0.181, HEX(0x9c9384), 1);
    col(cx - 0.95, cz - 2.3, cx + 0.95, cz + 2.3);
  }

  /* ---------------------------------------------------------- baked model props */
  var modelMat = (typeof HIGHQ !== 'undefined' && HIGHQ) ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshBasicMaterial({ vertexColors: true });
  function modelGeo(m) {
    var bin = atob(m.p), n = bin.length, u = new Uint8Array(n), i;
    for (i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(u.buffer), 3));
    var b2 = atob(m.n), n2 = b2.length, u2 = new Uint8Array(n2);
    for (i = 0; i < n2; i++) u2[i] = b2.charCodeAt(i);
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(u2.buffer), 3));
    var b3 = atob(m.c), n3 = b3.length, u3 = new Uint8Array(n3);
    for (i = 0; i < n3; i++) u3[i] = b3.charCodeAt(i);
    g.setAttribute('color', new THREE.BufferAttribute(u3, 3, true));
    var b4 = atob(m.i), n4 = b4.length, u4 = new Uint8Array(n4);
    for (i = 0; i < n4; i++) u4[i] = b4.charCodeAt(i);
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(u4.buffer), 1));
    g.computeBoundingSphere();
    return g;
  }
  function addModel(key, x, y, z, sx, ry, rz) {
    if (!window.MODELS || !window.MODELS[key]) return null;
    var mesh = new THREE.Mesh(modelGeo(window.MODELS[key]), modelMat);
    mesh.scale.setScalar(sx);
    mesh.position.set(x, y, z);
    if (typeof HIGHQ !== 'undefined' && HIGHQ) { mesh.castShadow = true; mesh.receiveShadow = true; }
    mesh.rotation.y = ry || 0;
    if (rz) mesh.rotation.z = rz;
    scene.add(mesh);
    return mesh;
  }

  /* ------------------------------------------------------- signs (canvas text) */
  var signMeshes = [];
  function makeSign(text, w, h, opt) {
    opt = opt || {};
    var cw = 1024, ch = Math.max(64, Math.round(1024 * h / w));
    var cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    var g = cv.getContext('2d');
    g.fillStyle = opt.bg || '#12203a';
    g.fillRect(0, 0, cw, ch);
    if (opt.border) { g.strokeStyle = opt.border; g.lineWidth = 10; g.strokeRect(6, 6, cw - 12, ch - 12); }
    g.fillStyle = opt.fg || '#f3f7ff';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.direction = 'rtl';
    var size = Math.round(ch * (opt.size || 0.62));
    g.font = '700 ' + size + 'px "Noto Sans Arabic","Segoe UI",sans-serif';
    g.fillText(text, cw / 2, ch * 0.53);
    var tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 1;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    var m = new THREE.MeshBasicMaterial({ map: tex, fog: true });
    var mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    signMeshes.push(mesh);
    scene.add(mesh);
    return mesh;
  }

  /* --------------------------------------------------------------------- shop */
  var SHOP = { x1: 26, x2: 41, z1: 22, z2: 36, h: 4.5, fl: 0.2 };
  function buildShop() {
    var x1 = SHOP.x1, x2 = SHOP.x2, z1 = SHOP.z1, z2 = SHOP.z2, h = SHOP.h, fl = SHOP.fl;
    ground(W, x1, z1, x2, z2, fl, C.trim, 0.9);
    // tiled floor: two greys in a checker so the shop doesn't read as one flat slab
    for (var tz = z1 + 3; tz < z2 - 0.4; tz += 1.2) {
      for (var tx = x1 + 0.5; tx < x2 - 0.5; tx += 1.2) {
        var odd = (Math.round((tx - x1) / 1.2) + Math.round((tz - z1) / 1.2)) % 2;
        ground(W, tx, tz, Math.min(tx + 1.15, x2 - 0.4), Math.min(tz + 1.15, z2 - 0.4), fl + 0.005,
          odd ? HEX(0xa8845a) : HEX(0xb9946a), 0.95);
      }
    }
    // dark wainscot + accent stripe + pilasters on the side walls
    box(W, x1 + 0.33, fl + 0.55, (z1 + z2) / 2, 0.1, 1.1, z2 - z1 - 0.6, HEX(0x2f3a4a), { j: 0 });
    box(W, x2 - 0.33, fl + 0.55, (z1 + z2) / 2, 0.1, 1.1, z2 - z1 - 0.6, HEX(0x2f3a4a), { j: 0 });
    box(W, x1 + 0.33, fl + 2.55, (z1 + z2) / 2, 0.08, 0.26, z2 - z1 - 0.6, HEX(0x2b4568), { j: 0 });
    box(W, x2 - 0.33, fl + 2.55, (z1 + z2) / 2, 0.08, 0.26, z2 - z1 - 0.6, HEX(0x2b4568), { j: 0 });
    for (var pz = z1 + 4.2; pz < z2 - 1.2; pz += 2.4) {
      box(W, x1 + 0.34, fl + 1.75, pz, 0.12, 3.1, 0.22, HEX(0xe4e8ee), { j: 0 });
      box(W, x2 - 0.34, fl + 1.75, pz, 0.12, 3.1, 0.22, HEX(0xe4e8ee), { j: 0 });
    }
    // display wall behind the sales shelves + neon strip over it
    box(W, 36.55, fl + 1.6, z2 - 0.42, 7.2, 3.0, 0.1, HEX(0x2c3a4c), { j: 0 });
    box(W, 29.6, fl + 1.6, z2 - 0.42, 6.6, 3.0, 0.1, HEX(0x34445a), { j: 0 });
    box(W, 29.6, fl + 2.62, z2 - 0.36, 6.6, 0.1, 0.12, HEX(0xc9a227), { j: 0 });
    box(W, 29.6, fl + 0.32, z2 - 0.34, 6.6, 0.2, 0.12, HEX(0x8f2f2a), { j: 0 });
    for (var bw = 26.8; bw < 32.6; bw += 0.42) box(W, bw, fl + 1.6, z2 - 0.35, 0.16, 2.9, 0.06, HEX(0x2b3846), { j: 0 });
    for (var slx = 33.1; slx < 40.0; slx += 0.42) box(W, slx, fl + 1.6, z2 - 0.35, 0.16, 2.9, 0.06, HEX(0x2b3846), { j: 0 });
    box(W, 36.55, fl + 0.32, z2 - 0.32, 7.2, 0.22, 0.12, HEX(0x8f2f2a), { j: 0 });
    box(W, 36.55, fl + 2.96, z2 - 0.32, 7.2, 0.1, 0.14, HEX(0xc9a227), { j: 0 });
    box(W, 36.55, fl + 3.16, z2 - 0.5, 7.4, 0.16, 0.12, C.neon, { j: 0 });
    box(EM, 36.55, fl + 3.16, z2 - 0.56, 7.2, 0.1, 0.06, HEX(0x8fe3ff), { j: 0 });
    // door mat + a plant in the corner
    ground(W, 32.4, z1 + 1.2, 34.2, z1 + 2.6, fl + 0.008, HEX(0x39424f), 1);
    box(W, x2 - 1.0, fl + 0.28, z2 - 1.5, 0.55, 0.56, 0.55, C.pot, { j: 0 });
    box(W, x2 - 1.0, fl + 0.95, z2 - 1.5, 0.7, 0.85, 0.7, C.plant, { j: 0 });
    box(W, x2 - 1.0, fl + 1.45, z2 - 1.5, 0.44, 0.5, 0.44, C.plant2, { j: 0 });
    // side + back walls
    wallZ(z1, z2, x1 + 0.15, 0.3, fl, h, C.shopWall, []);
    wallZ(z1, z2, x2 - 0.15, 0.3, fl, h, C.shopWall, []);
    wallX(x1, x2, z2 - 0.15, 0.3, fl, h, C.shopWall, []);
    // roof slab + parapet
    box(W, (x1 + x2) / 2, fl + h + 0.15, (z1 + z2) / 2, x2 - x1 + 0.6, 0.3, z2 - z1 + 0.6, C.roof, { j: 0 });
    box(W, (x1 + x2) / 2, fl + h + 0.55, z1 - 0.15, x2 - x1 + 0.6, 0.5, 0.3, C.shopDark, { j: 0 });
    // ---- storefront (front wall at z1)
    var zf = z1 + 0.05;
    box(W, x1 + 0.5, fl + h / 2, zf, 1.0, h, 0.3, C.shopWall, { j: 0 });
    box(W, x2 - 0.5, fl + h / 2, zf, 1.0, h, 0.3, C.shopWall, { j: 0 });
    col(x1, zf - 0.15, x1 + 1.0, zf + 0.15); col(x2 - 1.0, zf - 0.15, x2, zf + 0.15);
    box(W, (x1 + x2) / 2, fl + 0.3, zf, x2 - x1 - 2, 0.6, 0.34, C.shopDark, { j: 0 });
    box(W, (x1 + x2) / 2, fl + h - 0.35, zf, x2 - x1 - 2, 0.7, 0.34, C.shopDark, { j: 0 });
    // glass panes between mullions (door gap 32.2..34.4 left open)
    var segs = [[27.2, 29.4], [29.4, 31.6], [31.6, 32.2], [34.4, 36.6], [36.6, 38.8], [38.8, 39.8]];
    segs.forEach(function (s) {
      box(GL, (s[0] + s[1]) / 2, fl + 2.0, zf + 0.02, s[1] - s[0] - 0.08, 2.6, 0.06, C.glass, { j: 0 });
      col(s[0], zf - 0.12, s[1], zf + 0.12);
    });
    for (var mx = 27.2; mx <= 39.8; mx += 2.2) {
      box(W, mx, fl + 2.0, zf, 0.1, 2.7, 0.16, C.shopDark, { j: 0 });
    }
    // door frame
    box(W, 32.2, fl + 2.1, zf, 0.14, 2.9, 0.26, C.shopDark, { j: 0 });
    box(W, 34.4, fl + 2.1, zf, 0.14, 2.9, 0.26, C.shopDark, { j: 0 });
    box(W, 33.3, fl + 3.0, zf, 2.4, 0.16, 0.26, C.shopDark, { j: 0 });
    box(W, 33.3, fl + 2.86, zf, 2.2, 0.06, 0.2, HEX(0x8fe3ff), { j: 0 });   // lit threshold strip
    /* open door leaf, hinged on the left jamb and swung into the shop */
    var leaf = addModel('door', 32.34, fl + 1.1, zf + 0.06, 1.0, 0);
    if (leaf) {
      leaf.rotation.y = -1.28;
      leaf.position.set(32.36, fl + 1.1, zf + 0.1);
      box(W, 32.34, fl + 0.99, zf + 0.12, 0.1, 1.98, 0.12, HEX(0x4a3320), { j: 0 });  // hinge post
    }
    // step
    box(W, 33.3, 0.1, z1 - 0.45, 3.0, 0.2, 0.9, C.paving2, { j: 0 });
    // ---- sign
    var sign = makeSign(BRAND.shop, 13.0, 1.25, { bg: '#14243d', fg: '#8fe3ff', border: '#3d6f9e' });
    sign.position.set((x1 + x2) / 2, fl + h - 0.35, z1 - 0.16);
    sign.rotation.y = Math.PI;
    // awning strip light under the sign
    box(EM, (x1 + x2) / 2, fl + h - 1.02, z1 - 0.12, 12.4, 0.1, 0.08, C.neon, { j: 0 });
    // ---- interior: real cashier counter, retail floor (no play area)
    var cw = { x1: 27.5, x2: 31.7, z1: 30.8, z2: 31.9 };
    var ctTop = fl + 1.22;
    box(W, (cw.x1 + cw.x2) / 2, fl + 0.52, (cw.z1 + cw.z2) / 2, cw.x2 - cw.x1, 1.04, cw.z2 - cw.z1, HEX(0x33404f), { j: 0 });
    box(W, (cw.x1 + cw.x2) / 2, ctTop + 0.04, (cw.z1 + cw.z2) / 2, cw.x2 - cw.x1 + 0.18, 0.09, cw.z2 - cw.z1 + 0.18, HEX(0x8a6a44), { j: 0 });
    box(W, (cw.x1 + cw.x2) / 2, fl + 0.13, cw.z1 - 0.03, cw.x2 - cw.x1 - 0.1, 0.26, 0.06, HEX(0x1e2733), { j: 0 });
    for (var sx2 = cw.x1 + 0.22; sx2 < cw.x2 - 0.1; sx2 += 0.42)
      box(W, sx2, fl + 0.66, cw.z1 - 0.04, 0.1, 0.6, 0.05, HEX(0x3f4d5e), { j: 0 });
    // raised lip so products can't roll off the counter
    box(W, (cw.x1 + cw.x2) / 2, ctTop + 0.09, cw.z2 - 0.04, cw.x2 - cw.x1, 0.04, 0.05, HEX(0x6f5533), { j: 0 });
    col(cw.x1 - 0.1, cw.z1 - 0.1, cw.x2 + 0.1, cw.z2 + 0.1);
    // monitor + keyboard facing the player
    var monZ = cw.z2 - 0.26;
    box(W, 29.1, ctTop + 0.2, monZ, 0.1, 0.4, 0.1, HEX(0x22262c), { j: 0 });
    box(W, 29.1, ctTop + 0.48, monZ + 0.03, 0.74, 0.46, 0.05, HEX(0x15181d), { j: 0 });
    box(EM, 29.1, ctTop + 0.48, monZ + 0.07, 0.66, 0.38, 0.02, HEX(0x2f6fb5), { j: 0 });
    box(W, 29.1, ctTop + 0.11, cw.z2 - 0.66, 0.52, 0.04, 0.18, HEX(0x22262c), { j: 0 });
    // PC tower on the floor behind the counter
    box(W, 27.95, fl + 0.35, cw.z2 + 0.45, 0.34, 0.68, 0.48, HEX(0x1b1f25), { j: 0 });
    box(EM, 27.76, fl + 0.52, cw.z2 + 0.45, 0.03, 0.1, 0.06, HEX(0x8fe3ff), { j: 0 });
    box(EM, 27.76, fl + 0.36, cw.z2 + 0.45, 0.03, 0.05, 0.3, HEX(0x2b4568), { j: 0 });
    box(W, 27.95, fl + 0.72, cw.z2 + 0.45, 0.3, 0.04, 0.42, HEX(0x262b31), { j: 0 });
    col(27.7, cw.z2 + 0.18, 28.2, cw.z2 + 0.72);
    // stool behind the counter + a display pedestal with a console on it
    box(W, 30.6, fl + 0.24, cw.z2 + 0.75, 0.5, 0.48, 0.5, C.woodDark, { j: 0 });
    box(W, 35.4, fl + 0.42, 27.6, 0.9, 0.84, 0.9, HEX(0x24303d), { j: 0 });
    box(EM, 35.4, fl + 0.9, 27.6, 0.7, 0.1, 0.7, HEX(0x8fe3ff), { j: 0 });
    box(W, 35.4, fl + 1.02, 27.6, 0.5, 0.16, 0.34, HEX(0xf2f4f7), { j: 0 });
    box(W, 35.4, fl + 1.19, 27.6, 0.5, 0.18, 0.06, HEX(0x1d1f24), { j: 0 });
    col(34.9, 27.1, 35.9, 28.1);
    // posters
    box(W, 27.0, fl + 2.6, z2 - 0.2, 1.4, 1.0, 0.06, C.rug2, { j: 0 });
    box(W, 40.2, fl + 2.6, z2 - 0.2, 1.2, 0.9, 0.06, C.plant2, { j: 0 });
    box(W, 30.0, fl + 2.7, z2 - 0.3, 2.6, 1.2, 0.06, HEX(0x2b4568), { j: 0 });
    box(EM, 30.0, fl + 2.7, z2 - 0.34, 2.3, 0.95, 0.04, HEX(0x3f6fa8), { j: 0 });
    // ceiling lights
    for (var lx = 28.5; lx < 40; lx += 3.2) box(EM, lx, fl + h - 0.06, (z1 + z2) / 2, 2.4, 0.08, 0.5, C.lampWarm, { j: 0 });
    // side windows
    box(GL, x1 + 0.18, fl + 2.2, 29.0, 0.06, 1.8, 3.0, C.glass, { j: 0 });
    // AC + small details outside
    box(W, x2 - 1.2, fl + h - 0.9, z1 - 0.4, 0.9, 0.6, 0.5, C.metal, { j: 0 });
    box(W, x1 + 1.2, 0.5, z1 - 1.4, 0.5, 0.7, 0.5, C.metalDark, { j: 0 });  // bin
  }

  /* ------------------------------------------------------------------- museum */
  function buildMuseum() {
    var x1 = -34, x2 = -18, z1 = 22.5, z2 = 35, h = 7.0, fl = 0.2, mid = (x1 + x2) / 2;
    // ---- shell
    ground(W, x1 + 0.4, z1 + 0.4, x2 - 0.4, z2 - 0.4, fl, HEX(0xa89b85), 0.95);
    for (var cx2 = x1 + 1.5; cx2 < x2 - 0.6; cx2 += 3) ground(W, cx2, z1 + 0.6, cx2 + 1.4, z2 - 0.6, fl + 0.004, HEX(0x8b806c), 0.95);
    wallX(x1, x2, z1 + 0.25, 0.5, fl, h, HEX(0x6e6252), [{ a: mid - 2.2, b: mid + 2.2, y0: fl, y1: 4.3, door: true }]);
    wallX(x1, x2, z2 - 0.25, 0.5, fl, h, HEX(0x6e6252), []);
    wallZ(z1, z2, x1 + 0.25, 0.5, fl, h, HEX(0x6e6252), []);
    wallZ(z1, z2, x2 - 0.25, 0.5, fl, h, HEX(0x6e6252), []);
    ceil(W, x1 + 0.5, z1 + 0.5, x2 - 0.5, z2 - 0.5, fl + h - 0.12, HEX(0x453d34), 1.0);
    box(W, mid, fl + h + 0.2, (z1 + z2) / 2, x2 - x1 + 1.0, 0.4, z2 - z1 + 1.0, C.roofEdge, { j: 0 });
    // ---- interior hall
    for (var lz = z1 + 4; lz < z2 - 2; lz += 4) {
      box(EM, mid, fl + h - 0.2, lz, 6.4, 0.14, 1.4, HEX(0xfff1d2), { j: 0 });
      ground(W, mid - 3.4, lz - 2.1, mid + 3.4, lz + 2.1, fl + 0.008, HEX(0xffe2ae), 1);
    }
    ground(W, mid - 1.1, z1 + 1.0, mid + 1.1, z2 - 3.5, fl + 0.012, HEX(0x8f2f2a), 1);
    ground(W, mid - 0.95, z1 + 1.1, mid + 0.95, z2 - 3.6, fl + 0.014, HEX(0xa03a33), 1);
    // pedestals + exhibits, two rows
    var ex = [x1 + 3.2, x1 + 6.6, x2 - 6.6, x2 - 3.2];
    for (var r = 0; r < 3; r++) {
      for (var c = 0; c < 4; c++) {
        var px = ex[c], pz = z1 + 4.6 + r * 3.4;
        box(W, px, fl + 0.55, pz, 1.0, 1.1, 1.0, HEX(0xd8cdb2), { j: 0 });
        box(W, px, fl + 1.14, pz, 1.16, 0.12, 1.16, HEX(0x9b8f72), { j: 0 });
        var kind = (r * 4 + c) % 5;
        if (kind === 0) { cyl(W, px, fl + 1.2, pz, 0.3, 0.72, 10, HEX(0xb9743f), { j: 0.04, rTop: 0.19 }); cyl(W, px, fl + 1.94, pz, 0.19, 0.12, 10, HEX(0x8e5528), { j: 0.02 }); }
        else if (kind === 1) { taper(W, px, fl + 1.2, pz, 0.5, 0.5, 0.26, 0.26, 0.9, HEX(0xe8dcb8), { j: 0 }); box(W, px, fl + 2.26, pz, 0.42, 0.32, 0.42, HEX(0xe8dcb8), { j: 0 }); box(W, px, fl + 2.46, pz, 0.16, 0.1, 0.16, HEX(0xd8b34a), { j: 0 }); }
        else if (kind === 2) { box(W, px, fl + 1.16, pz, 0.32, 0.1, 0.32, HEX(0x7a6a48), { j: 0 }); box(W, px, fl + 1.56, pz, 0.64, 0.62, 0.14, HEX(0xd8b34a), { j: 0 }); box(W, px - 0.16, fl + 1.68, pz, 0.1, 0.14, 0.18, HEX(0x2a2418), { j: 0 }); }
        else if (kind === 3) { box(W, px, fl + 1.42, pz, 0.58, 0.4, 0.58, HEX(0x6f6455), { j: 0 }); cyl(W, px, fl + 1.62, pz, 0.16, 0.4, 6, HEX(0xc9b98a), { j: 0, rTop: 0.22 }); box(W, px, fl + 2.04, pz, 0.2, 0.14, 0.2, HEX(0xc9b98a), { j: 0 }); }
        else { box(W, px, fl + 1.32, pz, 0.2, 0.88, 0.46, HEX(0x9c7a52), { j: 0 }); box(W, px, fl + 1.8, pz, 0.26, 0.1, 0.5, HEX(0x7d5c3a), { j: 0 }); }
        col(px - 0.55, pz - 0.55, px + 0.55, pz + 0.55);
      }
    }
    // wall niches with art
    for (var wz = z1 + 3.5; wz < z2 - 2; wz += 3.2) {
      box(W, x1 + 0.62, fl + 2.6, wz, 0.16, 1.6, 1.5, HEX(0xbfb6a2), { j: 0 });
      box(W, x1 + 0.72, fl + 2.6, wz, 0.05, 1.3, 1.2, HEX(0x7d6a4a), { j: 0 });
      box(W, x2 - 0.62, fl + 2.6, wz, 0.16, 1.6, 1.5, HEX(0xbfb6a2), { j: 0 });
      box(W, x2 - 0.72, fl + 2.6, wz, 0.05, 1.3, 1.2, HEX(0x6a7d5a), { j: 0 });
    }
    // dark baseboard + framed mural so the hall doesn't read as empty plaster
    box(W, mid, fl + 0.45, z1 + 0.62, x2 - x1 - 1.2, 0.9, 0.12, HEX(0x3c342a), { j: 0 });
    box(W, mid, fl + 0.45, z2 - 0.62, x2 - x1 - 1.2, 0.9, 0.12, HEX(0x3c342a), { j: 0 });
    box(W, x1 + 0.62, fl + 0.45, (z1 + z2) / 2, 0.12, 0.9, z2 - z1 - 1.2, HEX(0x3c342a), { j: 0 });
    box(W, x2 - 0.62, fl + 0.45, (z1 + z2) / 2, 0.12, 0.9, z2 - z1 - 1.2, HEX(0x3c342a), { j: 0 });
    box(W, mid, 3.7, z2 - 0.55, 7.8, 3.1, 0.1, HEX(0x8a7645), { j: 0 });
    box(W, mid, 4.15, z2 - 0.64, 7.0, 1.55, 0.06, HEX(0x9db9cc), { j: 0 });
    box(W, mid, 2.9, z2 - 0.64, 7.0, 0.95, 0.06, HEX(0xd8c391), { j: 0 });
    cyl(W, mid + 2.3, 4.45, z2 - 0.69, 0.3, 0.05, 10, HEX(0xf2d27a), { j: 0 });
    W.tri([mid - 2.4, 3.38, z2 - 0.69], [mid - 0.4, 3.38, z2 - 0.69], [mid - 1.4, 4.3, z2 - 0.69], HEX(0xb99a5e));
    W.tri([mid - 0.4, 3.38, z2 - 0.69], [mid - 2.4, 3.38, z2 - 0.69], [mid - 1.4, 4.3, z2 - 0.69], HEX(0xb99a5e));
    W.tri([mid + 0.2, 3.38, z2 - 0.69], [mid + 1.6, 3.38, z2 - 0.69], [mid + 0.9, 4.0, z2 - 0.69], HEX(0xc4a468));
    W.tri([mid + 1.6, 3.38, z2 - 0.69], [mid + 0.2, 3.38, z2 - 0.69], [mid + 0.9, 4.0, z2 - 0.69], HEX(0xc4a468));
    // a big centre piece
    box(W, mid, fl + 0.3, z2 - 4.5, 3.0, 0.6, 3.0, HEX(0xc6bda8), { j: 0 });
    box(W, mid, fl + 0.62, z2 - 4.5, 2.4, 0.1, 2.4, HEX(0x9c8f74), { j: 0 });
    col(mid - 1.5, z2 - 6, mid + 1.5, z2 - 3);
    // ---- entrance: steps, frame, open doors
    for (var st = 0; st < 3; st++) box(W, mid, 0.16 + st * 0.09, z1 - 0.55 - st * 0.5, 6.0, 0.18 + st * 0.09, 1.1, C.trim, { j: 0 });
    box(W, mid, 4.42, z1 - 0.05, 4.9, 0.28, 0.7, C.trim, { j: 0 });
    box(W, mid - 2.35, 2.2, z1 - 0.05, 0.3, 4.4, 0.7, C.trim, { j: 0 });
    box(W, mid + 2.35, 2.2, z1 - 0.05, 0.3, 4.4, 0.7, C.trim, { j: 0 });
    var md1 = addModel('door', mid - 2.1, fl + 2.05, z1 + 0.95, 2.1, 0);
    if (md1) { md1.rotation.y = 1.42; md1.position.set(mid - 2.1, fl + 2.05, z1 + 0.95); }
    else box(W, mid - 2.1, 2.15, z1 + 0.75, 0.1, 4.0, 1.9, HEX(0x6d4a2c), { j: 0 });
    var md2 = addModel('door', mid + 2.1, fl + 2.05, z1 + 0.95, 2.1, 0);
    if (md2) { md2.rotation.y = -1.42; md2.position.set(mid + 2.1, fl + 2.05, z1 + 0.95); }
    else box(W, mid + 2.1, 2.15, z1 + 0.75, 0.1, 4.0, 1.9, HEX(0x6d4a2c), { j: 0 });
    // velvet rope stanchions down the aisle
    for (var rp = 0; rp < 4; rp++) {
      var rz2 = z1 + 6.4 + rp * 2.6;
      [-1.9, 1.9].forEach(function (rx) {
        cyl(W, mid + rx, fl, rz2, 0.05, 0.95, 8, HEX(0xc8a24a), { j: 0, noCap: true });
        cyl(W, mid + rx, fl + 0.95, rz2, 0.09, 0.1, 8, HEX(0xc8a24a), { j: 0 });
      });
      box(W, mid, fl + 0.78, rz2, 3.8, 0.05, 0.05, HEX(0x7d2230), { j: 0 });
    }
    // chandeliers + wall plaques
    for (var ch = 0; ch < 3; ch++) {
      var cz2 = z1 + 4.5 + ch * 4.6;
      cyl(W, mid, fl + h - 1.0, cz2, 0.05, 0.9, 6, HEX(0x8a7645), { j: 0, noCap: true });
      cyl(W, mid, fl + h - 1.12, cz2, 0.55, 0.14, 10, HEX(0xffe9bd), { j: 0 });
      box(EM, mid, fl + h - 1.2, cz2, 0.9, 0.1, 0.9, HEX(0xfff1d2), { j: 0 });
    }
    // ---- colonnade
    for (var i = 0; i < 6; i++) {
      var ccx = x1 + 1.6 + i * 2.56;
      cyl(W, ccx, 0.36, z1 - 0.9, 0.42, 6.0, 10, C.trim, { j: 0.02, noCap: true });
      cyl(W, ccx, 5.9, z1 - 0.9, 0.5, 0.35, 10, C.trim, { j: 0, rTop: 0.62 });
      box(W, ccx, 6.45, z1 - 0.9, 1.1, 0.35, 1.1, C.trim, { j: 0 });
      box(W, ccx, 0.32, z1 - 0.9, 1.1, 0.35, 1.1, C.trim, { j: 0 });
      col(ccx - 0.45, z1 - 1.35, ccx + 0.45, z1 - 0.45);
    }
    box(W, mid, 6.95, z1 - 0.9, x2 - x1, 0.7, 1.4, C.trim, { j: 0 });
    W.tri([x1, 7.3, z1 - 0.9], [x2, 7.3, z1 - 0.9], [mid, 8.6, z1 - 0.9], C.trim);
    W.tri([x2, 7.3, z1 - 0.9], [x1, 7.3, z1 - 0.9], [mid, 8.6, z1 - 0.9], C.trim);
    box(W, mid, 8.15, z1 - 1.2, 3.0, 0.9, 0.1, C.plinth, { j: 0 });
    var sign = makeSign('متحف الآثار', 8.0, 0.9, { bg: '#2b2a26', fg: '#e9d9a8', border: '#8a7645' });
    sign.position.set(mid, 5.9, z1 - 1.62);
    sign.rotation.y = Math.PI;
    box(EM, mid, 5.9, z1 - 1.58, 8.2, 1.0, 0.05, HEX(0x0d0d0c), { j: 0 });
  }

  /* -------------------------------------------------------- neighbours + props */
  function facadeWindows(x1, x2, z, y0, y1, rows, cols, ry, litChance) {
    var w = (x2 - x1) / cols;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var wx = x1 + w * (c + 0.5);
        var wy = y0 + (y1 - y0) * (r + 0.5) / rows;
        var lit = rnd() < (litChance || 0.35);
        var c1 = lit ? HEX(0xf6d79a) : HEX(0x4a5a6b);
        if (lit) box(EM, wx, wy, z, w * 0.52, (y1 - y0) / rows * 0.52, 0.04, c1, { j: 0 });
        else box(W, wx, wy, z, w * 0.52, (y1 - y0) / rows * 0.52, 0.04, c1, { j: 0 });
      }
    }
  }
  function block(x1, x2, z1, z2, h, colr, o) {
    o = o || {};
    box(W, (x1 + x2) / 2, 0.16 + h / 2, (z1 + z2) / 2, x2 - x1, h, z2 - z1, colr, { j: 0.012 });
    box(W, (x1 + x2) / 2, 0.16 + h + 0.2, (z1 + z2) / 2, x2 - x1 + 0.5, 0.4, z2 - z1 + 0.5, C.roofEdge, { j: 0 });
    col(x1, z1, x2, z2);
    return { x1: x1, x2: x2, z1: z1, z2: z2, h: h };
  }
  function buildBlocks() {
    // south side, east of the villa plot
    var b1 = block(19, 31, -12, 3.5, 7.5, C.brick);
    facadeWindows(19, 31, 3.6, 1.2, 7.0, 2, 5, 0, 0.4);
    var b2 = block(31.5, 44, -10, 6.5, 7.0, C.sand);
    facadeWindows(31.5, 44, 6.6, 1.2, 6.6, 2, 5, 0, 0.3);
    // south side, west
    var b3 = block(-30, -17, -10, 6.5, 8.0, C.wall2);
    facadeWindows(-30, -17, 6.6, 1.2, 7.6, 2, 5, 0, 0.35);
    // behind the villa
    block(-30, 12, -24, -14, 7.5, C.brick);
    facadeWindows(-30, 12, -14, 1.2, 7.1, 2, 10, 0, 0.28);
    block(14, 40, -24, -14, 6.5, C.sand);
    // north side
    var b4 = block(44, 60, 22.5, 40, 10.0, C.brick);
    facadeWindows(44, 60, 22.4, 1.2, 9.6, 3, 6, 0, 0.35);
    block(-46, -36, 22.5, 40, 6.5, C.wall2);
    facadeWindows(-46, -36, 22.4, 1.2, 6.0, 2, 4, 0, 0.3);
    // distant skyline (hazy)
    for (var i = 0; i < 16; i++) {
      var bx = rr(-90, 120), bz = i < 8 ? rr(-80, -46) : rr(46, 90);
      var bh = rr(6, 22);
      box(W, bx, 0.16 + bh / 2, bz, rr(8, 18), bh, rr(8, 16), C.hazy, { j: 0.02 });
    }
    // a far horizon wall of low blocks to fill the gap
    box(W, 20, 3, -60, 200, 6, 8, C.hazy, { j: 0 });
  }
  function buildStreetProps() {
    // palms along both sidewalks
    var xs = [-38, -28, -8, 12, 22, 34, 48, 60];
    var xsN = [-38, -28, -8, 12, 22, 37.5, 48, 60];
    xs.forEach(function (x, i) {
      palm(x + (i % 2 ? 1.4 : -1.4), 10.2, rr(4.6, 6.0));
      palm(xsN[i] + (i % 2 ? -1.6 : 1.6), 20.8, rr(4.2, 5.8));
    });
    palm(-30, 20.8, 5.2); palm(-18, 20.6, 4.8); palm(-6, 20.8, 5.4); palm(4, 20.6, 5.0);
    // real tree models along both sidewalks
    // street lamps
    [[-24, 10.4], [7.5, 10.4], [30, 10.4], [-12, 20.9], [16, 20.9], [40, 20.9]].forEach(function (p) {
      cyl(W, p[0], 0.16, p[1], 0.1, 4.6, 6, C.metalDark, { j: 0, noCap: true });
      box(W, p[0], 4.85, p[1], 0.12, 0.12, 1.1, C.metalDark, { j: 0 });
      box(EM, p[0], 4.74, p[1] + (p[1] < 15 ? 0.5 : -0.5), 0.34, 0.14, 0.5, C.lampWarm, { j: 0 });
      col(p[0] - 0.2, p[1] - 0.2, p[0] + 0.2, p[1] + 0.2);
    });
    // kiosk across from the villa
    box(W, -4, 1.2, 21.0, 2.2, 2.0, 1.4, C.trim, { j: 0 });
    box(W, -4, 2.4, 20.9, 2.5, 0.4, 1.7, C.shopDark, { j: 0 });
    box(EM, -4, 1.7, 20.28, 1.8, 0.7, 0.06, HEX(0xf6d79a), { j: 0 });
    col(-5.2, 20.2, -2.8, 21.8);
    // bench
    box(W, 8, 0.5, 20.4, 1.6, 0.1, 0.5, C.wood, { j: 0 });
    box(W, 8, 0.75, 20.6, 1.6, 0.4, 0.1, C.wood, { j: 0 });
    // garden lot between the museum and the shop
    ground(W, -17.5, 23, 25.5, 40, 0.16, C.grass, 1);
    wallX(-17.5, 25.5, 23.2, 0.25, 0.16, 1.1, C.wall2, [{ a: 3, b: 6, y0: 0.16, y1: 1.3, door: true }]);
    palm(-12, 30, 5.4); palm(-1, 33, 4.8); palm(9, 29, 5.0); palm(18, 34, 5.6); palm(-15, 36, 4.6);
    for (var bi = 0; bi < 9; bi++) bush(rr(-16, 24), rr(26, 38), rr(0.5, 0.9));
    box(W, 2, 0.5, 30, 1.6, 0.1, 0.5, C.wood, { j: 0 });
    box(W, 2, 0.75, 30.2, 1.6, 0.4, 0.1, C.wood, { j: 0 });
    // bins
    [[2.4, 10.2], [26, 20.6], [-20, 20.6]].forEach(function (p) { cyl(W, p[0], 0.16, p[1], 0.24, 0.8, 6, C.metalDark, { j: 0, noCap: true }); });
  }

  /* ------------------------------------------------------------- build scene */
  buildGround();
  buildCar(10.2, 2.4);
  buildShop();
  buildBlocks();
  buildStreetProps();

  // world boundary
  col(-60, -40, -56, 70); col(88, -40, 92, 70);
  col(-60, -42, 92, -38); col(-60, 68, 92, 72);

  /* ---- day clock: 08:00 open, 21:00 close */
  var CLOCK = { day: 1, h: 9.0, open: false, hps: 0.036, last: 0 };
  window.CLOCK = CLOCK;
  function clockLabel() {
    var hh = Math.floor(CLOCK.h), mm = Math.floor((CLOCK.h - hh) * 60);
    var am = hh < 12;
    var h12 = hh % 12; if (h12 === 0) h12 = 12;
    return 'يوم ' + CLOCK.day + ' · ' + h12 + ':' + (mm < 10 ? '0' + mm : mm) + (am ? ' ص' : ' م') + (CLOCK.open ? '' : ' · مقفول');
  }
  var SKY_D = { bg: 0xcfe3f2, sun: 0.95, hemi: 1.45, amb: 0.55 };
  var SKY_N = { bg: 0x0d1524, sun: 0.03, hemi: 0.30, amb: 0.20 };
  function daylight(h) {
    if (h < 6 || h >= 20) return 0;
    if (h < 8) return (h - 6) / 2;
    if (h < 17) return 1;
    return 1 - (h - 17) / 3;
  }

  /* ---- quality tier: 'high' uses real lighting + shadows, 'low' is the flat fast path */
  var QUAL = 'high';
  try { QUAL = localStorage.getItem('seif_city_q') || 'high'; } catch (e) { QUAL = 'high'; }
  var HIGHQ = QUAL !== 'low';
  var worldMat = HIGHQ ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshBasicMaterial({ vertexColors: true });
  var glassMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.30, depthWrite: false, side: THREE.DoubleSide });
  var emisMat = new THREE.MeshBasicMaterial({ vertexColors: true });

  if (HIGHQ) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    var hemi = new THREE.HemisphereLight(0xeaf6ff, 0x8b7a5f, 1.45);
    scene.add(hemi);
    window.__hemi = hemi;
    var amb = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(amb);
    window.__amb = amb;
    var sun = new THREE.DirectionalLight(0xfff1cf, 0.95);
    sun.position.set(-34, 46, 22);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.left = -26; sun.shadow.camera.right = 26;
    sun.shadow.camera.top = 26; sun.shadow.camera.bottom = -26;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 140;
    sun.shadow.bias = -0.0012;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);
    scene.add(sun.target);
    window.__sun = sun;
  }
  var worldMesh = new THREE.Mesh(W.geo(), worldMat);
  var glassMesh = new THREE.Mesh(GL.geo(), glassMat);
  var emisMesh = new THREE.Mesh(EM.geo(), emisMat);
  var carMesh = new THREE.Mesh(CAR.geo(), worldMat);
  var carGlassMesh = new THREE.Mesh(CARG.geo(), glassMat);
  glassMesh.renderOrder = 2; carGlassMesh.renderOrder = 2;
  scene.add(worldMesh); scene.add(glassMesh); scene.add(emisMesh); scene.add(carMesh); scene.add(carGlassMesh);
  if (HIGHQ) {
    worldMesh.geometry.computeVertexNormals();
    carMesh.geometry.computeVertexNormals();
    worldMesh.castShadow = true; worldMesh.receiveShadow = true;
    carMesh.castShadow = true; carMesh.receiveShadow = true;
  }

  /* ------------------------------------------------------------------ player */
  scene.add(camera);

  var START = { x: 0, z: 11.4, yaw: 0.06, pitch: -0.02 };
  var P = { x: START.x, z: START.z, yaw: START.yaw, pitch: START.pitch, vx: 0, vz: 0, bob: 0, moving: 0 };
  var EYE = 1.74, RAD = 0.34;
  var WALK = 3.4;
  var KEY = {}, stick = { x: 0, y: 0 }, stickId = null, lookId = null, lookPX = 0, lookPY = 0;

  function resolveCollisions() {
    for (var it = 0; it < 2; it++) {
      for (var i = 0; i < COL.length; i++) {
        var c = COL[i];
        var cx = clamp(P.x, c.x1, c.x2), cz = clamp(P.z, c.z1, c.z2);
        var dx = P.x - cx, dz = P.z - cz, d2 = dx * dx + dz * dz;
        if (d2 < RAD * RAD) {
          if (d2 > 1e-7) {
            var d = Math.sqrt(d2);
            P.x = cx + dx / d * RAD; P.z = cz + dz / d * RAD;
          } else {
            var l = P.x - c.x1, r = c.x2 - P.x, t2 = P.z - c.z1, b = c.z2 - P.z;
            var m = Math.min(l, r, t2, b);
            if (m === l) P.x = c.x1 - RAD; else if (m === r) P.x = c.x2 + RAD;
            else if (m === t2) P.z = c.z1 - RAD; else P.z = c.z2 + RAD;
          }
        }
      }
    }
  }

  var DEMO_MODE = /[?&](demo|record)=1/.test(location.search);
  var FREE = false;

  function update(dt) {
    var mx = 0, mz = 0;
    if (DEMO_MODE && DEMO.active) { mx = DEMO.mx; mz = DEMO.mz; }
    else {
      mx = (KEY.a || KEY.arrowleft ? -1 : 0) + (KEY.d || KEY.arrowright ? 1 : 0);
      mz = (KEY.w || KEY.arrowup ? 1 : 0) + (KEY.s || KEY.arrowdown ? -1 : 0);
      mx += stick.x; mz += -stick.y;
    }
    var len = Math.sqrt(mx * mx + mz * mz);
    if (len > 1) { mx /= len; mz /= len; }
    var fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    var rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    var tvx = (fx * mz + rx * mx) * WALK, tvz = (fz * mz + rz * mx) * WALK;
    var k = 1 - Math.exp(-dt * 12);
    P.vx += (tvx - P.vx) * k; P.vz += (tvz - P.vz) * k;
    P.x += P.vx * dt; P.z += P.vz * dt;
    resolveCollisions();
    var sp = Math.sqrt(P.vx * P.vx + P.vz * P.vz);
    P.moving = sp;
    P.bob += sp * dt * 2.1;
    if (DEMO_MODE && DEMO.active) DEMO.step(dt);
    ECON.update(dt);
  }

  function applyCamera() {
    var bobY = Math.sin(P.bob) * 0.026 * clamp(P.moving / WALK, 0, 1);
    var roll = Math.cos(P.bob * 0.5) * 0.004 * clamp(P.moving / WALK, 0, 1);
    camera.position.set(P.x, EYE + bobY, P.z);
    camera.rotation.set(P.pitch, P.yaw, roll);
  }

  /* ------------------------------------------------------------------- input */
  var started = false;
  var stickEl = document.getElementById('stick'), knobEl = document.getElementById('stickKnob');
  var padEl = document.getElementById('lookPad'), hintEl = document.getElementById('hint');
  function setKnob(dx, dy) { knobEl.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; }
  function stickStart(e) {
    if (!started) return;
    stickId = e.pointerId;
    stickMove(e);
    e.preventDefault();
  }
  function stickMove(e) {
    if (e.pointerId !== stickId) return;
    var r = stickEl.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var dx = e.clientX - cx, dy = e.clientY - cy;
    var d = Math.sqrt(dx * dx + dy * dy), max = r.width * 0.36;
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    stick.x = dx / max; stick.y = dy / max;
    setKnob(dx, dy);
    e.preventDefault();
  }
  function stickEnd(e) {
    if (e.pointerId !== stickId) return;
    stickId = null; stick.x = 0; stick.y = 0; setKnob(0, 0);
  }
  stickEl.addEventListener('pointerdown', stickStart);
  window.addEventListener('pointermove', function (e) {
    if (e.pointerId === stickId) stickMove(e);
  }, { passive: false });
  window.addEventListener('pointerup', stickEnd);
  window.addEventListener('pointercancel', stickEnd);

  var LOOK_SENS = 0.0032;
  var tapX = 0, tapY = 0, tapT = 0, tapMove = 0;
  padEl.addEventListener('pointerdown', function (e) {
    if (!started) return;
    lookId = e.pointerId; lookPX = e.clientX; lookPY = e.clientY;
    tapX = e.clientX; tapY = e.clientY; tapT = performance.now(); tapMove = 0;
    if (hintEl && !hintEl.classList.contains('gone')) hintEl.classList.add('gone');
    e.preventDefault();
  });
  window.addEventListener('pointermove', function (e) {
    if (e.pointerId !== lookId) return;
    var dx = e.clientX - lookPX, dy = e.clientY - lookPY;
    tapMove += Math.abs(dx) + Math.abs(dy);
    lookPX = e.clientX; lookPY = e.clientY;
    P.yaw -= dx * LOOK_SENS;
    P.pitch = clamp(P.pitch - dy * LOOK_SENS * 0.9, -1.45, 1.45);
    if (P.yaw > Math.PI) P.yaw -= Math.PI * 2;
    if (P.yaw < -Math.PI) P.yaw += Math.PI * 2;
    e.preventDefault();
  }, { passive: false });
  window.addEventListener('pointerup', function (e) {
    if (e.pointerId !== lookId) return;
    lookId = null;
    /* a short touch that did not drag the camera is a tap on the world */
    if (tapMove < 16 && performance.now() - tapT < 480 && window.__onTap) {
      try { window.__onTap(e.clientX, e.clientY); } catch (err) { }
    }
  });
  window.addEventListener('pointercancel', function (e) { if (e.pointerId === lookId) lookId = null; });

  window.addEventListener('keydown', function (e) { KEY[e.key.toLowerCase()] = true; });
  window.addEventListener('keyup', function (e) { KEY[e.key.toLowerCase()] = false; });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  window.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ---------------------------------------------------------------- save/HUD */
  var SAVE_KEY = 'seif_city_v1';
  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ x: +P.x.toFixed(2), z: +P.z.toFixed(2), yaw: +P.yaw.toFixed(3), pitch: +P.pitch.toFixed(3), econ: ECON.snap() }));
    } catch (err) { }
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (s && typeof s.x === 'number' && isFinite(s.x) && isFinite(s.z)) {
        P.x = s.x; P.z = s.z; P.yaw = s.yaw || 0; P.pitch = s.pitch || 0;
      }
      if (s && s.econ) ECON.restore(s.econ);
    } catch (err) { }
  }

  var fpsEl = document.getElementById('fps'), perfMore = document.getElementById('perfmore'), zoneEl = document.getElementById('zone'), clockEl = document.getElementById('clock');
  // perf counter is hidden unless asked for: add ?perf=1 to the url, or call __perf(true) in the console
  var perfEl = document.getElementById('perf');
  var PERF_ON = /[?&]perf=1/.test(location.search);
  if (perfEl && !PERF_ON) perfEl.style.display = 'none';
  window.__perf = function (on) { if (perfEl) perfEl.style.display = on ? 'block' : 'none'; return !!on; };
  var ZONES = [
    { n: 'محل البلايستيشن', x1: 25, z1: 21, x2: 41.5, z2: 36.5 },
    { n: 'البيت', x1: -7.2, z1: -9.2, x2: 7.2, z2: 4.2 },
    { n: 'جنينة الفيلا', x1: -14, z1: -12, x2: 14, z2: 9 },
    { n: 'المتحف', x1: -34, z1: 21, x2: -18, z2: 36 },
    { n: 'الشارع', x1: -60, z1: 9, x2: 90, z2: 22 }
  ];
  function zoneName() {
    for (var i = 0; i < ZONES.length; i++) {
      var z = ZONES[i];
      if (P.x >= z.x1 && P.x <= z.x2 && P.z >= z.z1 && P.z <= z.z2) return z.n;
    }
    return 'الشارع';
  }

  /* -------------------------------------------------------------------- loop */
  var lastT = 0, frames = 0, fpsT = 0, fpsNow = 0, cpuAcc = 0, cpuN = 0, cpuAvg = 0, hudT = 0;
  var adaptT = 0, adaptN = 0, lowT = 0;

  function frame(t) {
    requestAnimationFrame(frame);
    var dt = lastT ? (t - lastT) / 1000 : 0.016;
    lastT = t;
    if (dt > 0.1) dt = 0.1;
    var simDt = (DEMO_MODE && DEMO.active) ? (1 / 30) : dt;
    var c0 = performance.now();
    update(simDt);
    if (!FREE) applyCamera();
    if (HIGHQ && window.__sun) { window.__sun.position.set(P.x - 34, 46, P.z + 22); window.__sun.target.position.set(P.x, 0, P.z); }
    // sky + light follow the clock
    var nowMs = performance.now();
    if (!CLOCK.last) CLOCK.last = nowMs;
    var realDt = Math.min(1.0, (nowMs - CLOCK.last) / 1000);
    CLOCK.last = nowMs;
    if (CLOCK.open) { CLOCK.h += realDt * CLOCK.hps; if (CLOCK.h >= 21) { CLOCK.h = 21; CLOCK.open = false; if (window.__onClose) window.__onClose(); } }
    var d = daylight(CLOCK.h);
    if (Math.abs(d - lastDay) > 0.004) {
      lastDay = d;
      var bg = new THREE.Color(SKY_N.bg).lerp(new THREE.Color(SKY_D.bg), d);
      scene.background.copy(bg);
      scene.fog.color.copy(bg);
      if (HIGHQ && window.__sun) {
        window.__sun.intensity = SKY_N.sun + (SKY_D.sun - SKY_N.sun) * d;
        window.__hemi.intensity = SKY_N.hemi + (SKY_D.hemi - SKY_N.hemi) * d;
        window.__amb.intensity = SKY_N.amb + (SKY_D.amb - SKY_N.amb) * d;
      }
      if (window.__skyMat) window.__skyMat.color.setRGB(0.14 + 0.86 * d, 0.16 + 0.84 * d, 0.26 + 0.74 * d);
      if (window.__sunDisc) window.__sunDisc.visible = d > 0.15;
      var tk = 0.28 + 0.72 * d;
      if (!HIGHQ) { worldMat.color.setRGB(tk, tk, tk * 1.05); modelMat.color.setRGB(tk, tk, tk * 1.05); }
    }
    renderer.render(scene, camera);
    var c1 = performance.now();
    LAST.dt = dt * 1000; LAST.cpu = c1 - c0;
    if (BENCHARR) BENCHARR.push([LAST.dt, LAST.cpu]);
    cpuAcc += c1 - c0; cpuN++;
    frames++;
    if (t - fpsT > 260) {
      fpsNow = frames * 1000 / (t - fpsT);
      cpuAvg = cpuN ? cpuAcc / cpuN : 0;
      frames = 0; fpsT = t; cpuAcc = 0; cpuN = 0;
      if (fpsEl) {
        fpsEl.textContent = fpsNow.toFixed(0);
        if (perfMore) perfMore.textContent = ' · ' + cpuAvg.toFixed(1) + 'ms · ' + renderer.info.render.calls + 'dc · ' + (renderer.info.render.triangles / 1000).toFixed(1) + 'k';
      }
      if (hudT) { zoneEl.textContent = zoneName(); if (clockEl) clockEl.textContent = clockLabel(); }
      hudT = 1;
      // if the high tier can't hold a playable rate, drop to the fast tier once
      if (HIGHQ && !DEMO_MODE && !window.__noDrop) {
        if (fpsNow < 20) { qLowT++; if (qLowT > 14) { try { localStorage.setItem('seif_city_q', 'low'); } catch (e) { } location.reload(); } }
        else qLowT = 0;
      }
      // adaptive resolution (off in demo capture so the video stays consistent)
      if (!DEMO_MODE) {
        if (fpsNow < 26 && renderScale > 0.7) { lowT++; if (lowT >= 3) { renderScale = Math.max(0.7, renderScale - 0.15); resize(); lowT = 0; } }
        else lowT = 0;
      }
    }
  }
  /* ============================================================ shop & economy
     the five verbs: open · sell · order · stock · price
     catalogue ladder: PlayStation -> PC -> Xbox, each one behind a licence. */
  var ECON = (function () {
    var FAM = [
      { id: 'ps', name: 'بلايستيشن', lic: 0, tone: 0x2b6fc4 },
      { id: 'pc', name: 'كمبيوتر', lic: 3000, tone: 0x2f8a5b },
      { id: 'xb', name: 'إكس بوكس', lic: 9000, tone: 0x3f9a4a }
    ];
    var PROD = [
      { n: 'بلايستيشن ٥', fam: 0, cost: 120, mkt: 190, face: 0x2b6fc4, ic: 'console' },
      { n: 'دراع ديوال سنس', fam: 0, cost: 25, mkt: 48, face: 0x3f6fa8, ic: 'pad' },
      { n: 'لعبة', fam: 0, cost: 18, mkt: 34, face: 0x8fe3ff, ic: 'disc' },
      { n: 'سماعة', fam: 0, cost: 30, mkt: 56, face: 0x7a4b8a, ic: 'headset' },
      { n: 'كيسة جيمنج', fam: 1, cost: 300, mkt: 470, face: 0x2f8a5b, ic: 'tower' },
      { n: 'شاشة ١٤٤', fam: 1, cost: 90, mkt: 150, face: 0x3a4a5a, ic: 'screen' },
      { n: 'كيبورد ميكانيكي', fam: 1, cost: 40, mkt: 70, face: 0x8a6a44, ic: 'keys' },
      { n: 'ماوس', fam: 1, cost: 22, mkt: 40, face: 0x5a6a7a, ic: 'mouse' },
      { n: 'إكس بوكس سيريس', fam: 2, cost: 110, mkt: 175, face: 0x2f7a3a, ic: 'console' },
      { n: 'دراع إكس بوكس', fam: 2, cost: 22, mkt: 42, face: 0x3f9a4a, ic: 'pad' },
      { n: 'جيم باس', fam: 2, cost: 30, mkt: 55, face: 0x6a9a2f, ic: 'disc' },
      { n: 'هيدست', fam: 2, cost: 28, mkt: 52, face: 0x4a7a6a, ic: 'headset' }
    ];
    var SH = {
      console: [0.2, 0.4, 0.14], pad: [0.18, 0.17, 0.1], disc: [0.14, 0.19, 0.03], headset: [0.22, 0.24, 0.12],
      tower: [0.24, 0.46, 0.24], screen: [0.34, 0.24, 0.08], keys: [0.36, 0.07, 0.14], mouse: [0.1, 0.1, 0.14]
    };
    var NP = PROD.length, PER = 4, WALLU = 3, ISLN = 2, NSLOT = PER * (WALLU + ISLN);
    var ISLZ = [27.4, 24.2], ISLX = 28.6;

    var E = {
      cash: 1200, sold: 0, lic: [1, 0, 0], units: 1, islands: 0,
      slots: [], slotPrice: [], stock: [], pending: [], cart: {},
      staff: { cleaner: 0, stocker: 0 },
      day: { n: 0, happy: 0, angry: 0, income: 0, expense: 0 }
    };
    var SALARY = { cleaner: 100, stocker: 140 };
    var ROLES = [
      { id: 'cleaner', name: 'عامل نظافة', cost: 1500, desc: 'بيمسح الأرض ويلم الزبالة' },
      { id: 'stocker', name: 'عامل مخزن', cost: 2200, desc: 'بيشيل الكراتين ويحطها على الرفوف' }
    ];
    var q0;
    for (q0 = 0; q0 < NSLOT; q0++) { E.slots.push(0); E.slotPrice.push(0); }
    for (q0 = 0; q0 < NP; q0++) { E.stock.push(0); E.pending.push(0); }

    function unitX(u) { return 33.7 + u * 1.95; }
    function rackOf(i) { return Math.floor(i / PER); }
    function rackBuilt(r) { return r < E.units || (r >= WALLU && r - WALLU < E.islands); }
    function rackFam(r) { return r < WALLU ? r : -1; }
    function rackCenter(r) { return r < WALLU ? { x: unitX(r) + 0.9, z: 34.9 } : { x: ISLX, z: ISLZ[r - WALLU] }; }
    function slotPos(i) {
      var r = rackOf(i), j = i % PER;
      /* four tiers, one facing each, so the rack never looks half empty */
      if (r < WALLU) return { x: unitX(r) + 0.9, y: 0.47 + j * 0.52, z: 35.14, dir: -1 };
      var side = j < 2 ? 1 : -1, tier = j % 2;
      return { x: ISLX, y: 0.86 + tier * 0.5, z: ISLZ[r - WALLU] + side * 0.34, dir: side };
    }
    function freeIn(r) {
      if (!rackBuilt(r)) return -1;
      for (var j = 0; j < PER; j++) { var i = r * PER + j; if (!E.slots[i]) return i; }
      return -1;
    }
    function filled() { var n = 0; for (var i = 0; i < NSLOT; i++) if (E.slots[i]) n++; return n; }
    function stockTotal() { var n = 0; for (var i = 0; i < NP; i++) n += E.stock[i]; return n; }
    function pendingTotal() { var n = 0; for (var i = 0; i < NP; i++) n += E.pending[i]; return n; }
    function cartUnits() { var n = 0; for (var k in E.cart) if (E.cart.hasOwnProperty(k)) n += E.cart[k]; return n; }
    function cartTotal() { var n = 0; for (var k in E.cart) if (E.cart.hasOwnProperty(k)) n += E.cart[k] * PROD[k].cost; return n; }
    function fmt(v) { return Math.round(v) + '£'; }

    /* ---- shared bits used by the people code ---- */
    var PAY = { x: 30.2, z: 30.15 };
    var QSPOTS = [[30.2, 30.15], [30.2, 28.85], [30.2, 27.6]];
    var qCounter = 0;
    function queueSpot(rank) { return QSPOTS[Math.min(rank, QSPOTS.length - 1)]; }
    function queueRank(n) {
      var r = 0;
      for (var i = 0; i < npcs.length; i++) {
        var o = npcs[i];
        if (o === n || o.dead || o.kind !== 'shop') continue;
        if (o.served || o.qnum === undefined || n.qnum === undefined) continue;
        if (o.qnum < n.qnum) r++;
      }
      return r;
    }

    var npcs = [], staff = [], dust = [], dustT = 0, crates = [], held = null, heldMesh = null;
    var shelfMesh = null, stockMesh = null, tagMesh = null, ghostMesh = null, boxMesh = null;
    var actEl = null, panelEl = null, tillEl = null, priceEl = null, rackEl = null, sumEl = null, toastEl = null, toastT = 0;
    var tillNpc = null, tillStep = '', tillNote = 0, tillGive = 0, tillTyped = '';
    var drawerMesh = null, drawerHome = 0, drawerOpen = 0, termScreen = null, termMat = null;
    var open = false, tab = 'prod', priceSlot = -1, rackSlots = -1;

    function drop(m) {
      if (!m) return;
      if (m.parent) m.parent.remove(m); else scene.remove(m);
      if (m.geometry) m.geometry.dispose();
    }
    /* meshes built after the world need their own normals or Lambert lights them black */
    function mkMesh(B, mat) {
      var g = B.geo();
      if (typeof HIGHQ !== 'undefined' && HIGHQ) g.computeVertexNormals();
      return new THREE.Mesh(g, mat || worldMat);
    }
    function famName(f) { return FAM[f] ? FAM[f].name : ''; }
    function famTone(f) { return FAM[f] ? FAM[f].tone : 0x8fa2b8; }

    /* ---- racks ---- */
    var rackModels = [], rackMesh = null, rackSigns = [];
    function buildRacks() {
      var q;
      for (q = 0; q < rackModels.length; q++) drop(rackModels[q]);
      rackModels.length = 0;
      for (q = 0; q < rackSigns.length; q++) drop(rackSigns[q]);
      rackSigns.length = 0;
      for (q = 0; q < E.units; q++) {
        var sg = makeSign(famName(q), 1.7, 0.28, { bg: '#d8b02f', fg: '#1c1508', border: '#f6e3a0', size: 0.66 });
        sg.position.set(unitX(q) + 0.9, 2.42, 35.44);
        sg.rotation.y = Math.PI;
        sg.scale.x = -1;   /* a PI-turned plane renders its texture mirrored */
        rackSigns.push(sg);
      }
      for (q = 0; q < E.islands; q++) {
        var sg2 = makeSign('عرض', 1.0, 0.24, { bg: '#d8b02f', fg: '#1c1508', border: '#f6e3a0', size: 0.62 });
        sg2.position.set(ISLX, 1.62, ISLZ[q] + 0.52);
        rackSigns.push(sg2);
        var sg3 = makeSign('عرض', 1.0, 0.24, { bg: '#d8b02f', fg: '#1c1508', border: '#f6e3a0', size: 0.62 });
        sg3.position.set(ISLX, 1.62, ISLZ[q] - 0.52);
        sg3.rotation.y = Math.PI;
        sg3.scale.x = -1;
        rackSigns.push(sg3);
      }
      drop(rackMesh); rackMesh = null;
      for (var u = 0; u < E.units; u++) {
        var m = addModel('shelf_a', unitX(u) + 0.9, 0.2, 35.2, 0.849, Math.PI / 2);
        if (m) { m.material = modelMat.clone(); m.material.color.setHex(0xcbb79c); rackModels.push(m); }
      }
      if (E.islands) {
        var B = new Builder();
        for (var k = 0; k < E.islands; k++) {
          var zz = ISLZ[k];
          box(B, ISLX, 0.3, zz, 1.4, 0.6, 0.8, C.woodDark, { j: 0 });
          box(B, ISLX, 0.64, zz, 1.6, 0.09, 0.95, HEX(0xa2764a), { j: 0 });
          box(B, ISLX, 0.78, zz, 1.5, 0.2, 0.7, HEX(0x8d6b4b), { j: 0 });
          box(B, ISLX, 1.2, zz, 1.62, 0.07, 0.98, HEX(0xc39a63), { j: 0 });
          box(B, ISLX, 1.36, zz, 1.0, 0.24, 0.06, HEX(0xc9a227), { j: 0 });
        }
        rackMesh = mkMesh(B);
        scene.add(rackMesh);
      }
    }
    var colDone = [];
    function rackColliders() {
      for (var u = 0; u < E.units; u++) {
        if (colDone[u]) continue; colDone[u] = 1;
        var x0 = unitX(u); col(x0, 35.2, x0 + 1.8, 35.72);
      }
      for (var k = 0; k < E.islands; k++) {
        var ci = WALLU + k;
        if (colDone[ci]) continue; colDone[ci] = 1;
        col(ISLX - 0.85, ISLZ[k] - 0.52, ISLX + 0.85, ISLZ[k] + 0.52);
      }
    }

    /* ---- product boxes standing on the shelf, face out ---- */
    function rebuildStock() {
      drop(stockMesh); stockMesh = null;
      var B = new Builder(), n = 0, i, u;
      for (i = 0; i < NSLOT; i++) {
        var k = E.slots[i];
        if (!k) continue;
        var p = slotPos(i), t = PROD[k - 1], s = SH[t.ic] || SH.console;
        var w = s[0], h = s[1], d = s[2];
        /* a facing is not one lonely box: stock it across the shelf */
        var fit = Math.max(1, Math.min(4, Math.floor(0.95 / (w + 0.03))));
        var gap = w + 0.03;
        for (u = 0; u < fit; u++) {
          var bx = p.x + (u - (fit - 1) / 2) * gap;
          box(B, bx, p.y + h / 2, p.z, w, h, d, HEX(0xf4f6f8), { j: 0 });
          var fz = p.z + p.dir * (d / 2 + 0.008);
          box(B, bx, p.y + h * 0.62, fz, w * 0.82, h * 0.56, 0.012, HEX(t.face), { j: 0 });
          box(B, bx, p.y + h * 0.68, fz + p.dir * 0.006, w * 0.34, h * 0.26, 0.008, HEX(0x0d1622), { j: 0 });
          box(B, bx, p.y + h * 0.40, fz + p.dir * 0.006, w * 0.7, h * 0.05, 0.008, HEX(0xf4f6f8), { j: 0 });
          box(B, bx, p.y + h * 0.14, fz, w * 0.74, h * 0.16, 0.012, HEX(0x1b2430), { j: 0 });
          box(B, bx, p.y + h * 0.14, fz + p.dir * 0.006, w * 0.3, h * 0.06, 0.008, HEX(0xdfe4ea), { j: 0 });
          box(B, bx, p.y + h + 0.004, p.z, w * 0.9, 0.012, d * 0.9, HEX(0xdfe4ea), { j: 0 });
        }
        n++;
      }
      if (n) { stockMesh = mkMesh(B); scene.add(stockMesh); }
    }

    /* ---- yellow price tags: one mesh, one atlas, redrawn when a price moves ---- */
    var tagTex = null, tagCv = null, tagCtx = null;
    function buildTagMesh() {
      drop(tagMesh); tagMesh = null;
      tagCv = document.createElement('canvas');
      tagCv.width = 1024; tagCv.height = 640;
      tagCtx = tagCv.getContext('2d');
      tagTex = new THREE.CanvasTexture(tagCv);
      tagTex.colorSpace = THREE.SRGBColorSpace;
      tagTex.minFilter = THREE.LinearFilter;
      tagTex.generateMipmaps = false;
      var pos = [], uv = [], idx = [], v = 0, i;
      for (i = 0; i < NSLOT; i++) {
        var p = slotPos(i), w = 0.3, h = 0.15;
        var zz = p.z + p.dir * 0.36, y = p.y - 0.075;
        pos.push(p.x - w / 2, y - h / 2, zz, p.x + w / 2, y - h / 2, zz, p.x + w / 2, y + h / 2, zz, p.x - w / 2, y + h / 2, zz);
        var cw = 1 / 4, chh = 1 / 5, u0 = (i % 4) * cw, v1 = 1 - Math.floor(i / 4) * chh, v0 = v1 - chh;
        var uL = u0, uR = u0 + cw;
        if (p.dir < 0) { uL = u0 + cw; uR = u0; }   /* seen from -z, world +x is on the viewer's left */
        uv.push(uL, v0, uR, v0, uR, v1, uL, v1);
        idx.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4;
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeBoundingSphere();
      tagMesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tagTex, side: THREE.DoubleSide }));
      scene.add(tagMesh);
      drawTags();
    }
    function drawTags() {
      if (!tagCtx) return;
      var g = tagCtx, i, cw = 256, chh = 128;
      g.clearRect(0, 0, 512, 640);
      for (i = 0; i < NSLOT; i++) {
        if (!rackBuilt(rackOf(i))) continue;
        var x0 = (i % 4) * cw, y0 = Math.floor(i / 4) * chh;
        var k = E.slots[i], pr = E.slotPrice[i];
        g.fillStyle = '#e9c24b';
        g.fillRect(x0 + 2, y0 + 2, cw - 4, chh - 4);
        g.strokeStyle = '#b8912c'; g.lineWidth = 3;
        g.strokeRect(x0 + 4, y0 + 4, cw - 8, chh - 8);
        g.fillStyle = '#2a2418';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        if (k) {
          g.font = '800 74px ui-monospace,monospace';
          g.fillText(Math.round(pr) + '£', x0 + cw / 2, y0 + 50);
          g.font = '700 30px "Noto Sans Arabic",system-ui,sans-serif';
          g.direction = 'rtl';
          var nm = PROD[k - 1].n;
          if (nm.length > 14) nm = nm.slice(0, 14);
          g.fillText(nm, x0 + cw / 2, y0 + 100);
        } else {
          g.font = '700 26px "Noto Sans Arabic",system-ui,sans-serif';
          g.direction = 'rtl';
          g.fillText('فاضي', x0 + cw / 2, y0 + chh / 2);
        }
      }
      tagTex.needsUpdate = true;
    }

    /* ---- delivery crates on the street ---- */
    function crateSpot(i) { return { x: 31.3 + (i % 3) * 1.2, z: 20.4 - Math.floor(i / 3) * 1.15 }; }
    function rebuildCrates() {
      var i;
      for (i = 0; i < crates.length; i++) drop(crates[i].mesh);
      crates.length = 0;
      var lines = [];
      for (i = 0; i < NP; i++) if (E.pending[i] > 0) lines.push(i);
      for (i = 0; i < lines.length && i < 6; i++) {
        var t = lines[i], sp = crateSpot(i), B = new Builder();
        box(B, sp.x, 0.26, sp.z, 0.74, 0.5, 0.6, HEX(0xb08a5c), { j: 0 });
        box(B, sp.x, 0.52, sp.z, 0.76, 0.03, 0.62, HEX(0x9c7847), { j: 0 });
        box(B, sp.x, 0.26, sp.z, 0.1, 0.52, 0.64, HEX(0x8f6f45), { j: 0 });
        box(B, sp.x, 0.4, sp.z - 0.31, 0.34, 0.16, 0.02, HEX(famTone(PROD[t].fam)), { j: 0 });
        var m = mkMesh(B);
        scene.add(m);
        crates.push({ t: t, x: sp.x, z: sp.z, mesh: m });
      }
    }
    function crateNear() {
      for (var i = 0; i < crates.length; i++) {
        var c = crates[i], dx = P.x - c.x, dz = P.z - c.z;
        if (dx * dx + dz * dz < 2.2) return c;
      }
      return null;
    }
    function crateCount() {
      var n = 0;
      for (var i = 0; i < NP; i++) n += E.pending[i];
      return n;
    }
    /* one box at a time: take a single unit off the crate in front of you */
    function pickCrate() {
      var c = crateNear();
      if (!c || held) return;
      held = { t: c.t, n: 1 };
      E.pending[c.t] = Math.max(0, E.pending[c.t] - 1);
      buildHeldMesh();
      rebuildCrates();
      toast('شلت ' + PROD[c.t].n + ' — ودّيه الرف بتاعه');
      refresh();
    }
    function buildHeldMesh() {
      drop(heldMesh); heldMesh = null;
      if (!held) return;
      var t = PROD[held.t], s = SH[t.ic] || SH.console;
      var B = new Builder();
      box(B, 0, 0, 0, s[0] * 1.05, s[1] * 1.05, s[2] * 1.05, HEX(0xf4f6f8), { j: 0 });
      box(B, 0, s[1] * 0.12, -s[2] * 0.55, s[0] * 0.8, s[1] * 0.6, 0.012, HEX(t.face), { j: 0 });
      heldMesh = mkMesh(B);
      heldMesh.scale.setScalar(0.8);
      camera.add(heldMesh);
      heldMesh.position.set(0.27, -0.40, -0.95);
      heldMesh.rotation.set(0.15, -0.3, 0.08);
    }
    function rackNear() {
      var best = -1, bd = 2.9, r;
      for (r = 0; r < WALLU + ISLN; r++) {
        if (!rackBuilt(r)) continue;
        var c = rackCenter(r), dx = P.x - c.x, dz = P.z - c.z, d = Math.sqrt(dx * dx + dz * dz);
        if (d < bd) { bd = d; best = r; }
      }
      return best;
    }
    function canPlace(r) {
      if (!held || r < 0 || !rackBuilt(r)) return false;
      var f = rackFam(r);
      if (f >= 0 && PROD[held.t].fam !== f) return false;
      return freeIn(r) >= 0;
    }
    function placeHeld() {
      var r = rackNear();
      if (!canPlace(r)) { toast('الرف ده مش بتاع ' + famName(PROD[held.t].fam)); return; }
      var s = freeIn(r);
      E.slots[s] = held.t + 1;
      E.slotPrice[s] = PROD[held.t].mkt;
      held = null;
      buildHeldMesh();
      rebuildStock(); drawTags(); refresh();
      toast('المنتج اتحط على الرف — اضبط سعره من اللوحة الصفراء');
    }
    function updateGhost() {
      var show = false;
      if (held) {
        var r = rackNear();
        if (r >= 0 && rackBuilt(r)) {
          var s = freeIn(r);
          if (s >= 0) {
            var p = slotPos(s), ok = canPlace(r);
            if (!ghostMesh) {
              ghostMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.16),
                new THREE.MeshBasicMaterial({ color: 0x5ef08a, transparent: true, opacity: 0.5, depthWrite: false }));
              scene.add(ghostMesh);
            }
            ghostMesh.material.color.setHex(ok ? 0x5ef08a : 0xe0574f);
            ghostMesh.position.set(p.x, p.y + 0.18, p.z);
            ghostMesh.visible = true;
            show = true;
          }
        }
      }
      if (ghostMesh && !show) ghostMesh.visible = false;
    }

    /* ---- model characters (baked from CC0 GLB: real face, walk cycle) */
    var CH = null;
    function b64b(s) { var bin = atob(s), n = bin.length, u = new Uint8Array(n); for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
    function charGeo(M, fi) {
      var fr = M.f[fi], g = new THREE.BufferGeometry();
      var q = new Int16Array(b64b(fr.p)), p = new Float32Array(q.length), i, k;
      for (i = 0; i < q.length; i += 3) for (k = 0; k < 3; k++) p[i + k] = (q[i + k] + 32767) * M.s[k] + M.o[k];
      var n8 = new Int8Array(b64b(fr.n)), nn = new Float32Array(n8.length);
      for (i = 0; i < n8.length; i++) nn[i] = n8[i] / 127;
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(b64b(M.c)), 3, true));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(b64b(M.i)), 1));
      g.computeBoundingSphere();
      return g;
    }
    function initChar() {
      if (CH || !window.MCHAR) return CH;
      CH = { walk: [], idle: [], mat: (typeof HIGHQ !== 'undefined' && HIGHQ) ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshBasicMaterial({ vertexColors: true }), s: 0.34 };
      var k;
      for (k = 0; k < MCHAR.man_walk.f.length; k++) CH.walk.push(charGeo(MCHAR.man_walk, k));
      for (k = 0; k < MCHAR.man_idle.f.length; k++) CH.idle.push(charGeo(MCHAR.man_idle, k));
      return CH;
    }

    /* ---- people look different: 6 looks with own clothes colour, hair, height and build */
    var VARIANTS = [
      { s: 0.335, w: 1.06, shirt: [0.86, 0.32, 0.30], hair: [0.20, 0.12, 0.07] },
      { s: 0.368, w: 0.94, shirt: [0.24, 0.44, 0.74], hair: [0.08, 0.07, 0.06] },
      { s: 0.312, w: 1.12, shirt: [0.94, 0.86, 0.42], hair: [0.34, 0.22, 0.10] },
      { s: 0.346, w: 0.90, shirt: [0.38, 0.64, 0.40], hair: [0.11, 0.08, 0.06] },
      { s: 0.356, w: 0.96, shirt: [0.58, 0.36, 0.66], hair: [0.40, 0.27, 0.14] },
      { s: 0.322, w: 1.02, shirt: [0.95, 0.95, 0.97], hair: [0.05, 0.05, 0.05] }
    ];
    var VARGEOS = null;
    function recolor(geo, set) {
      var g = geo.clone();
      var c = g.getAttribute('color');
      var arr = new Uint8Array(c.array.length);
      arr.set(c.array);
      for (var i = 0; i < arr.length; i += 3) {
        var r = arr[i] / 255, gg = arr[i + 1] / 255, b = arr[i + 2] / 255;
        var lum = 0.3 * r + 0.59 * gg + 0.11 * b;
        var skin = (r > 0.40 && r > b * 1.2 && gg > b * 1.02 && lum > 0.20);
        var hair = (lum < 0.19);
        var t = skin ? null : (hair ? set.hair : set.shirt);
        if (!t) continue;
        var k = Math.min(1.35, lum / 0.42);
        arr[i] = Math.max(0, Math.min(255, t[0] * k * 255));
        arr[i + 1] = Math.max(0, Math.min(255, t[1] * k * 255));
        arr[i + 2] = Math.max(0, Math.min(255, t[2] * k * 255));
      }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3, true));
      return g;
    }
    function buildVariants() {
      var C = initChar();
      if (!C || VARGEOS) return VARGEOS;
      VARGEOS = [];
      for (var v = 0; v < VARIANTS.length; v++) {
        var set = VARIANTS[v], walk = [], idle = [], i;
        for (i = 0; i < C.walk.length; i++) walk.push(recolor(C.walk[i], set));
        for (i = 0; i < C.idle.length; i++) idle.push(recolor(C.idle[i], set));
        VARGEOS.push({ walk: walk, idle: idle, s: set.s, w: set.w });
      }
      return VARGEOS;
    }

    function spawnNPC(kind) {
      var C = initChar(), m, V = null;
      if (!clearAt(kind === 'shop' ? 33.3 : -26, kind === 'shop' ? 21.4 : 18.2, 1.5)) return null;
      if (C) {
        var all = buildVariants();
        V = all ? all[Math.floor(rnd() * all.length)] : null;
        m = new THREE.Mesh(V ? V.walk[0] : C.walk[0], C.mat.clone());
        if (V) { m.scale.set(C.s * 0 + V.s * V.w, V.s, V.s); } else m.scale.setScalar(C.s);
        if (typeof HIGHQ !== 'undefined' && HIGHQ) { m.castShadow = true; m.receiveShadow = true; }
      } else {
        var B = new Builder();
        box(B, 0, 0.9, 0, 0.44, 1.8, 0.26, HEX(0x3f5a7a), { j: 0 });
        m = new THREE.Mesh(B.geo(), worldMat);
      }
      var n = { mesh: m, kind: kind, x: 0, z: 0, i: 0, wp: [], wait: 0, paid: 0, dead: false, slot: -1, budget: 0, fi: 0, ft: 0, V: V };
      if (kind === 'shop') {
        var list = [], s;
        for (s = 0; s < E.slots.length; s++) if (E.slots[s]) list.push(s);
        var tgt = list[Math.floor(rnd() * list.length)];
        var p = slotPos(tgt);
        n.slot = tgt;
        n.budget = 0;
        n.x = 33.3; n.z = 21.4;
        n.wp = [[33.3, 23.6], [34.6, 26.0], [36.2, 29.4], [36.2, 33.3], [p.x, 34.15],
                [36.2, 33.3], [33.6, 30.6], [PAY.x, PAY.z],
                [32.6, 27.4], [33.3, 24.8], [33.3, 21.2], [33.3, 15.4], [31.4, 12.6]];
        n.browseAt = 4;
        n.payAt = 7;
      } else {
        n.x = -26; n.z = 18.2;
        n.wp = [[-26, 21.2], [-26, 24.4], [-26, 29.5], [-26, 24.4], [-26, 18.2], [-26, 14.2], [-27.6, 11.6]];
        n.browseAt = 2;
      }
      m.position.set(n.x, 0.18, n.z);
      scene.add(m);
      npcs.push(n);
      return n;
    }
    function killNPC(n) {
      scene.remove(n.mesh);
      if (n.mesh.material && n.mesh.material !== CH.mat) n.mesh.material.dispose();
      n.dead = true;
    }
    /* people must not walk through each other - push both apart */
    function separateAll() {
      var R = 0.66;
      for (var a = 0; a < npcs.length; a++) {
        var A = npcs[a];
        if (A.dead) continue;
        for (var b = a + 1; b < npcs.length; b++) {
          var B = npcs[b];
          if (B.dead) continue;
          var dx = B.x - A.x, dz = B.z - A.z, d2 = dx * dx + dz * dz;
          if (d2 > R * R) continue;
          if (d2 < 1e-6) { A.x -= 0.14; B.x += 0.14; place(A); place(B); continue; }
          var d = Math.sqrt(d2), push = (R - d) * 0.5;
          A.x -= dx / d * push; A.z -= dz / d * push;
          B.x += dx / d * push; B.z += dz / d * push;
          place(A); place(B);
        }
      }
    }
    function place(n) {
      n.mesh.position.set(n.x, floorAt(n.x, n.z), n.z);
    }
    function floorAt(x, z) {
      if (x > SHOP.x1 && x < SHOP.x2 && z > SHOP.z1 && z < SHOP.z2) return SHOP.fl + 0.006;
      if (x > -34 && x < -18 && z > 22.5 && z < 35) return 0.206;
      if (x > -7 && x < 7 && z > -9 && z < 4) return 0.206;
      return 0.166;
    }
    function clearAt(x, z, r) {
      for (var i = 0; i < npcs.length; i++) {
        var n = npcs[i];
        if (n.dead) continue;
        var dx = n.x - x, dz = n.z - z;
        if (dx * dx + dz * dz < r * r) return false;
      }
      return true;
    }
    function holdItem(n) {
      if (n.held || n.slot < 0 || !E.slots[n.slot]) return;
      var t = E.slots[n.slot] - 1;
      var m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.06),
        new THREE.MeshBasicMaterial({ color: PROD[t].face }));
      m.position.set(0, 2.35, 0.42);
      n.mesh.add(m);
      n.held = m;
    }
    function dropHeld(n) {
      if (n.held) { n.mesh.remove(n.held); n.held.geometry.dispose(); n.held.material.dispose(); n.held = null; }
    }
    var NR = 0.28;
    function npcResolve(n) {
      for (var it = 0; it < 2; it++) {
        for (var i = 0; i < COL.length; i++) {
          var c = COL[i];
          var cx = clamp(n.x, c.x1, c.x2), cz = clamp(n.z, c.z1, c.z2);
          var dx = n.x - cx, dz = n.z - cz, d2 = dx * dx + dz * dz;
          if (d2 < NR * NR) {
            if (d2 > 1e-7) {
              var d = Math.sqrt(d2);
              n.x = cx + dx / d * NR; n.z = cz + dz / d * NR;
            } else { n.x += 0.35; }
          }
        }
      }
    }
    function countKind(k) { var c = 0; for (var i = 0; i < npcs.length; i++) if (npcs[i].kind === k && !npcs[i].dead) c++; return c; }

    function npcStep(n, dt) {
      var wp = n.wp[n.i];
      if (n.kind === 'shop' && n.i === n.payAt) { n.rank = queueRank(n); wp = queueSpot(n.rank); }
      var dx = wp ? wp[0] - n.x : 0, dz = wp ? wp[1] - n.z : 0;
      var d = wp ? Math.sqrt(dx * dx + dz * dz) : 0;
      var atTill = n.kind === 'shop' && n.i === n.payAt && !n.served && n.rank === 0 && d < 0.4;
      if (n.wait > 0 || atTill) {
        var ID = n.V ? n.V.idle : (CH ? CH.idle : null);
        if (ID) {
          if (n.mesh.geometry !== ID[0]) { n.mesh.geometry = ID[0]; n.ft = 0; }
          n.ft += dt;
          if (n.ft > 0.9) { n.ft = 0; n.mesh.geometry = (n.mesh.geometry === ID[0]) ? ID[1] : ID[0]; }
        }
        if (atTill) n.mesh.rotation.y = 0;
        if (n.wait > 0) {
          n.wait -= dt;
          if (n.wait <= 0) {
            n.i++;
            if (n.kind === 'shop') {
              if (!n.willBuy) n.i = n.wp.length - 5;
              else n.qnum = ++qCounter;
            }
          }
        }
        return;
      }
      if (!wp) { killNPC(n); return; }
      if (n.i >= n.wp.length - 1) {
        n.fade = (n.fade === undefined ? 1 : n.fade) - dt * 0.9;
        if (n.mesh.material) { n.mesh.material.transparent = true; n.mesh.material.opacity = Math.max(0, n.fade); }
        if (n.fade <= 0) { killNPC(n); return; }
      }
      if (d < 0.22) {
        n.lastD = undefined; n.stuck = 0;
        if (n.i === n.browseAt) {
          n.wait = 1.7;
          if (n.kind === 'shop') decideBuy(n);
          return;
        }
        n.i++;
        return;
      }
      var sp = 1.9;
      n.x += dx / d * sp * dt; n.z += dz / d * sp * dt;
      var WK = n.V ? n.V.walk : (CH ? CH.walk : null);
      if (WK) { n.ft += dt; if (n.ft > 0.1) { n.ft = 0; n.fi = (n.fi + 1) % WK.length; n.mesh.geometry = WK[n.fi]; } }
      npcResolve(n);
      place(n);
      n.mesh.rotation.y = Math.atan2(dx, dz);
      if (n.lastD !== undefined && d > n.lastD - 0.004) n.stuck = (n.stuck || 0) + dt;
      else n.stuck = 0;
      n.lastD = d;
      if (n.stuck > 1.4) { n.stuck = 0; n.lastD = undefined; n.i++; return; }

    }

    function buildDust() {
      for (var i = 0; i < 5; i++) {
        var g = new THREE.PlaneGeometry(0.9, 0.9);
        var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x6b5a44, transparent: true, opacity: 0.32, depthWrite: false }));
        m.rotation.x = -Math.PI / 2;
        m.position.set(rr(28.0, 39.0), SHOP.fl + 0.011, rr(24.0, 34.6));
        m.visible = false;
        scene.add(m);
        dust.push(m);
      }
    }
    function newDust() {
      for (var i = 0; i < dust.length; i++) {
        if (!dust[i].visible) {
          dust[i].position.set(rr(28.0, 39.0), SHOP.fl + 0.011, rr(24.0, 34.6));
          dust[i].visible = true;
          return true;
        }
      }
      return false;
    }
    function spawnStaff(roleId, silent) {
      var C = initChar();
      if (!C) return null;
      var all = buildVariants();
      var V = all ? all[Math.floor(rnd() * all.length)] : null;
      var m = new THREE.Mesh(V ? V.idle[0] : C.idle[0], C.mat.clone());
      if (V) m.scale.set(V.s * V.w, V.s, V.s); else m.scale.setScalar(C.s);
      if (typeof HIGHQ !== 'undefined' && HIGHQ) { m.castShadow = true; m.receiveShadow = true; }
      var n = { mesh: m, kind: 'staff', role: roleId, x: 30.0 + rr(-1, 1), z: 33.6 + rr(-0.4, 0.4),
        tx: 31.0, tz: 29.0, wait: 0, ft: 0, fi: 0, V: V, dead: false, i: 0, wp: [] };
      if (roleId === 'cleaner') {
        var br = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, 0.05), new THREE.MeshBasicMaterial({ color: 0x8a6a3a }));
        br.position.set(0.28, 1.4, 0.2); br.rotation.z = 0.5;
        m.add(br);
      }
      place(n);
      scene.add(m);
      npcs.push(n);
      staff.push(n);
      if (!silent) toast(roleId === 'cleaner' ? 'اتوظّف عامل نظافة' : 'اتوظّف عامل مخزن');
      return n;
    }
    function moveStaff(n, dt, speed) {
      var dx = n.tx - n.x, dz = n.tz - n.z, d = Math.sqrt(dx * dx + dz * dz);
      if (d > 0.25) {
        n.x += dx / d * speed * dt; n.z += dz / d * speed * dt;
        npcResolve(n); place(n);
        n.mesh.rotation.y = Math.atan2(dx, dz);
        var WK = n.V ? n.V.walk : (CH ? CH.walk : null);
        if (WK) { n.ft += dt; if (n.ft > 0.11) { n.ft = 0; n.fi = (n.fi + 1) % WK.length; n.mesh.geometry = WK[n.fi]; } }
      } else {
        var ID = n.V ? n.V.idle : (CH ? CH.idle : null);
        if (ID && n.mesh.geometry !== ID[0]) n.mesh.geometry = ID[0];
      }
      return d;
    }

    /* ---- cashier desk: CRT till, card terminal, sliding drawer, laptop ---- */
    var CT_TOP = 1.42;
    function buildCashier() {
      var B = new Builder();
      box(B, 0, 0.08, 0, 0.6, 0.16, 0.46, HEX(0x2b333c), { j: 0 });
      box(B, 0, 0.17, 0, 0.52, 0.04, 0.4, HEX(0x3d4855), { j: 0 });
      box(B, 0, 0.21, -0.16, 0.3, 0.04, 0.08, HEX(0x1b2129), { j: 0 });
      var body = mkMesh(B);
      body.position.set(30.35, CT_TOP, 31.35);
      scene.add(body);

      var D = new Builder();
      box(D, 0, 0, 0, 0.56, 0.13, 0.42, HEX(0x4b3a28), { j: 0 });
      box(D, 0, 0.055, 0, 0.5, 0.02, 0.36, HEX(0x2a2118), { j: 0 });
      box(D, -0.15, 0.075, 0.02, 0.14, 0.02, 0.26, HEX(0x3f7a4a), { j: 0 });
      box(D, 0.02, 0.075, 0.02, 0.14, 0.02, 0.26, HEX(0x8a3f3f), { j: 0 });
      box(D, 0.19, 0.075, 0.02, 0.12, 0.02, 0.24, HEX(0x3f5a8a), { j: 0 });
      box(D, 0, 0.05, -0.21, 0.34, 0.05, 0.03, HEX(0xc9a227), { j: 0 });
      drawerMesh = mkMesh(D);
      drawerHome = 31.13;
      drawerMesh.position.set(30.35, CT_TOP + 0.02, drawerHome);
      scene.add(drawerMesh);

      var T = new Builder();
      box(T, 0, 0.06, 0, 0.22, 0.12, 0.3, HEX(0x23282e), { j: 0 });
      box(T, 0, 0.13, -0.04, 0.19, 0.03, 0.2, HEX(0x161b20), { j: 0 });
      for (var r2 = 0; r2 < 3; r2++) for (var c2 = 0; c2 < 3; c2++)
        box(T, -0.06 + c2 * 0.06, 0.135, -0.1 + r2 * 0.06, 0.04, 0.012, 0.04, HEX(0x39424d), { j: 0 });
      box(T, 0, 0.02, 0.14, 0.18, 0.03, 0.06, HEX(0x2b333c), { j: 0 });
      var term = mkMesh(T);
      term.position.set(31.15, CT_TOP, 31.3);
      scene.add(term);

      termMat = new THREE.MeshBasicMaterial({ color: 0x1d4f7a });
      termScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.09), termMat);
      termScreen.position.set(31.15, CT_TOP + 0.16, 31.27);
      termScreen.rotation.x = -0.55;
      scene.add(termScreen);

      /* laptop on the counter — this is where you order stock and buy things */
      var L = new Builder();
      box(L, 0, 0.012, 0, 0.42, 0.025, 0.3, HEX(0xb9c0c9), { j: 0 });
      box(L, 0, 0.03, 0.1, 0.42, 0.008, 0.12, HEX(0x2b333c), { j: 0 });
      for (var ky = 0; ky < 4; ky++) for (var kx = 0; kx < 11; kx++)
        box(L, -0.17 + kx * 0.034, 0.028, 0.05 + ky * 0.026, 0.028, 0.006, 0.02, HEX(0x39424d), { j: 0 });
      box(L, 0, 0.16, -0.14, 0.42, 0.27, 0.02, HEX(0x2b333c), { j: 0 });
      laptopMesh = mkMesh(L);
      laptopMesh.position.set(28.35, CT_TOP + 0.06, 31.45);
      laptopMesh.rotation.y = -0.12;
      scene.add(laptopMesh);

      laptopScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.23), new THREE.MeshBasicMaterial({ color: 0x2f6fb5 }));
      laptopScreen.position.set(28.35, CT_TOP + 0.24, 31.575);
      laptopScreen.rotation.set(-0.18, -0.12, 0);
      scene.add(laptopScreen);
    }
    function setTermScreen(c) { if (termMat) termMat.color.setHex(c); }

    /* ---- the till ---- */
    function tillInfo() {
      var n = tillNpc, lines = [], total = 0, k, cart = (n && n.cart) ? n.cart : [];
      for (k = 0; k < cart.length; k++) {
        var i = cart[k];
        if (i < 0 || !E.slots[i]) continue;
        var t = E.slots[i] - 1;
        lines.push({ name: PROD[t].n, price: E.slotPrice[i] || PROD[t].mkt });
        total += E.slotPrice[i] || PROD[t].mkt;
      }
      if (!lines.length && n && n.slot >= 0 && E.slots[n.slot]) {
        var t2 = E.slots[n.slot] - 1, pr = E.slotPrice[n.slot] || PROD[t2].mkt;
        lines.push({ name: PROD[t2].n, price: pr }); total = pr;
      }
      return { lines: lines, total: total };
    }
    var NOTES = [5, 10, 20, 50, 100, 200, 500];
    function noteFor(total) {
      for (var i = 0; i < NOTES.length; i++) if (NOTES[i] >= total) return NOTES[i];
      return Math.ceil(total / 500) * 500;
    }
    function openTill(n) {
      if (!n) return;
      tillNpc = n; tillStep = 'choose'; tillGive = 0; tillTyped = ''; tillNote = 0;
      if (actEl) actEl.style.display = 'none';
      renderTill();
    }
    function closeTill() {
      tillNpc = null; tillStep = '';
      if (tillEl) tillEl.style.display = 'none';
      setTermScreen(0x1d4f7a);
    }
    function crtRow(label, val, cls) {
      return '<div class="cr ' + (cls || '') + '"><span>' + label + '</span><b>' + val + '</b></div>';
    }
    function renderTill() {
      if (!tillEl) return;
      if (!tillNpc) { tillEl.style.display = 'none'; return; }
      var info = tillInfo(), h = '', i;
      h += '<div class="ph"><b>شاشة الكاشير</b><span>يوم ' + CLOCK.day + '</span></div>';
      h += '<div class="belt">';
      for (i = 0; i < info.lines.length; i++)
        h += '<div class="bl"><span>' + info.lines[i].name + '</span><b>' + fmt(info.lines[i].price) + '</b></div>';
      h += '<div class="bt"><span>TOTAL</span><b>' + fmt(info.total) + '</b></div></div>';
      if (tillStep === 'choose') {
        h += '<div class="prow"><button class="big" data-a="cash">الزبون هيدفع كاش · CASH</button></div>';
        h += '<div class="prow"><button class="big" data-a="card">الدفع بالفيزا · CARD</button></div>';
      } else if (tillStep === 'cash') {
        var chg = tillNote - info.total;
        h += '<div class="crt">';
        h += '<div class="ctitle">CASH PAYMENT</div>';
        h += crtRow('RECEIVED', fmt(tillNote), '');
        h += crtRow('TOTAL', fmt(info.total), '');
        h += crtRow('CHANGE', fmt(chg), 'chg');
        h += crtRow('GIVING', fmt(tillGive), 'giv');
        h += '</div>';
        h += '<div class="den">';
        var DN = [200, 100, 50, 20, 10, 5, 1];
        for (i = 0; i < DN.length; i++) h += '<button data-a="give" data-v="' + DN[i] + '">' + DN[i] + '</button>';
        h += '</div>';
        h += '<div class="prow"><button class="chipbtn" data-a="undo">⌫</button><button class="chipbtn" data-a="clear">C</button></div>';
        h += '<div class="prow"><button class="big" data-a="done"' + (tillGive === chg ? '' : ' disabled') + '>سلّم الباقي واقفل الدرج</button></div>';
      } else if (tillStep === 'card') {
        h += '<div class="crt">';
        h += '<div class="ctitle">CARD PAYMENT</div>';
        h += crtRow('TOTAL', fmt(info.total), '');
        h += '<div class="cnote">INPUT THE TOTAL VALUE ON THE TERMINAL</div>';
        h += '<div class="cinput">' + (tillTyped ? tillTyped : '—') + '</div>';
        h += '</div>';
        h += '<div class="keys">';
        for (i = 1; i <= 9; i++) h += '<button data-a="key" data-v="' + i + '">' + i + '</button>';
        h += '<button data-a="clear">C</button><button data-a="key" data-v="0">0</button><button data-a="ok">OK</button>';
        h += '</div>';
      }
      h += '<div class="prow"><button class="ghost" data-a="close">سيب الكاشير · LEAVE</button></div>';
      tillEl.innerHTML = h;
      tillEl.style.display = 'block';
    }
    function tillTap(a, v) {
      if (a === 'close') { closeTill(); return; }
      if (!tillNpc) return;
      var info = tillInfo(), chg = tillNote - info.total;
      if (a === 'cash') {
        tillStep = 'cash'; tillNote = noteFor(info.total); tillGive = 0;
        tillGiveList = []; drawerOpen = 0.9; setTermScreen(0x1d4f7a);
      } else if (a === 'card') {
        tillStep = 'card'; tillTyped = ''; drawerOpen = 0; setTermScreen(0x2f6fb5);
      } else if (a === 'give') {
        if (tillGive + v <= chg) { tillGive += v; tillGiveList.push(v); }
        else toast('ده أكبر من الباقي');
      } else if (a === 'undo') {
        if (tillGiveList.length) tillGive -= tillGiveList.pop();
      } else if (a === 'clear') {
        tillGive = 0; tillGiveList = []; tillTyped = '';
      } else if (a === 'done') {
        if (tillGive === chg) { serveCustomer('cash'); return; }
        toast('الباقي مش مظبوط — الزبون مستني ' + fmt(chg));
        tillGive = 0; tillGiveList = [];
      } else if (a === 'key') {
        if (tillTyped.length < 5) tillTyped += String(v);
      } else if (a === 'ok') {
        if (Number(tillTyped) !== info.total) { toast('الرقم مش زي المجموع'); tillTyped = ''; }
        else { setTermScreen(0x3fa06a); serveCustomer('card'); return; }
      }
      renderTill();
    }
    var tillGiveList = [];

    /* ---- panels ---- */
    function injectCSS() {
      var css = '' +
        '.actbtn{position:fixed;right:16px;bottom:196px;z-index:30;padding:14px 18px;border-radius:16px;' +
        'background:linear-gradient(180deg,#3fa9f5,#1f6fd0);color:#fff;font:700 16px/1.25 "Noto Sans Arabic",system-ui,sans-serif;' +
        'box-shadow:0 8px 22px rgba(0,0,0,.45);border:0;text-align:center;max-width:58vw;direction:rtl}' +
        '.actbtn:active{transform:scale(.97)}' +
        '.panel{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:40;width:min(94vw,460px);' +
        'max-height:88vh;overflow:auto;background:linear-gradient(180deg,#101a28,#0a121b);border:1px solid #2b4462;border-radius:20px;' +
        'padding:14px;direction:rtl;font-family:"Noto Sans Arabic",system-ui,sans-serif;color:#e8eef7;box-shadow:0 20px 60px rgba(0,0,0,.65)}' +
        '.panel h3{margin:0 0 10px;font-size:18px;color:#8fe3ff}' +
        '.panel .ph{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:8px 0 8px;font:700 16px "Noto Sans Arabic",system-ui;color:#8fe3ff}' +
        '.panel .ph span{color:#ffd479;font-size:13px}' +
        '.stats{display:flex;gap:6px;margin-bottom:8px}' +
        '.stats div{flex:1;background:#16212f;border:1px solid #26384c;border-radius:11px;padding:6px 4px;text-align:center}' +
        '.stats span{display:block;font-size:10px;color:#8fa2b8}' +
        '.stats b{font-size:13px;color:#eaf2fb}' +
        '.tabs{display:flex;gap:6px;margin-bottom:10px}' +
        '.tabs button{flex:1;padding:9px 4px;border-radius:11px;border:1px solid #26384c;background:#16212f;color:#a9b8c9;font:700 13px "Noto Sans Arabic",system-ui}' +
        '.tabs button.on{background:linear-gradient(180deg,#2a6fd4,#1d5199);border-color:#3f8ae0;color:#fff}' +
        '.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
        '.card{background:#16212f;border:1px solid #26384c;border-radius:14px;padding:8px}' +
        '.card .ic{height:54px;border-radius:10px;background:linear-gradient(180deg,#233345,#182230);display:flex;align-items:center;justify-content:center}' +
        '.card .nm{font-size:12.5px;font-weight:700;margin-top:5px;color:#eaf2fb;min-height:32px;line-height:1.25}' +
        '.card .cost{font-size:11px;color:#8fa2b8;margin-top:2px}' +
        '.card .qty{display:flex;align-items:center;justify-content:space-between;margin-top:6px}' +
        '.card .qty b{color:#ffd479;font-size:14px;min-width:26px;text-align:center}' +
        '.card .qty button{width:32px;height:30px;border-radius:9px;border:0;background:#24384f;color:#dce8f6;font:700 17px system-ui}' +
        '.card .qty button:disabled{background:#1b2430;color:#4d5c6e}' +
        '.cart{background:#0b1018;border:1px solid #24303f;border-radius:12px;padding:9px 11px;margin-top:10px}' +
        '.ctline{display:flex;justify-content:space-between;font:600 13px "Noto Sans Arabic",system-ui;color:#c6d2e2;padding:3px 0}' +
        '.ctotal{display:flex;justify-content:space-between;margin-top:7px;padding-top:7px;border-top:1px dashed #33465c;font:800 17px "Noto Sans Arabic",system-ui;color:#8fe3ff}' +
        '.panel button.big{display:block;width:100%;margin-top:9px;padding:13px;border-radius:13px;border:0;' +
        'background:linear-gradient(180deg,#38a169,#2a7d4f);color:#fff;font:700 16px "Noto Sans Arabic",system-ui}' +
        '.panel button.big:disabled{background:#222d3b;color:#66768a}' +
        '.panel button.ghost{display:block;width:100%;margin-top:8px;padding:11px;border-radius:13px;border:0;background:#1b2735;color:#b9c9dc;font:700 15px "Noto Sans Arabic",system-ui}' +
        '.panel .prow{display:flex;gap:8px;align-items:center;margin-top:8px}' +
        '.panel button.chipbtn{flex:1;padding:12px 6px;border-radius:12px;border:1px solid #34465c;background:#1d2836;color:#e8eef7;font:700 16px system-ui}' +
        '.belt{background:#0b1018;border:1px solid #24303f;border-radius:12px;padding:9px 11px}' +
        '.bl{display:flex;justify-content:space-between;font:600 13.5px "Noto Sans Arabic",system-ui;color:#c6d2e2;padding:3px 0}' +
        '.bt{display:flex;justify-content:space-between;margin-top:7px;padding-top:7px;border-top:1px dashed #33465c;font:800 18px ui-monospace,monospace;color:#8fe3ff;direction:ltr}' +
        '.crt{background:#04120a;border:2px solid #1d3a25;border-radius:12px;padding:10px 12px;margin-top:9px;direction:ltr;' +
        'box-shadow:inset 0 0 24px rgba(80,240,150,.10)}' +
        '.ctitle{font:700 13px ui-monospace,monospace;color:#4f8a68;letter-spacing:2px;margin-bottom:6px}' +
        '.cr{display:flex;justify-content:space-between;align-items:baseline;font:700 16px ui-monospace,monospace;color:#8ef5b6;padding:3px 0}' +
        '.cr span{font-size:12.5px;color:#4f8a68;letter-spacing:1px}' +
        '.cr.chg b{color:#ffd44d;font-size:20px}' +
        '.cr.giv b{color:#5ef08a;font-size:20px}' +
        '.cnote{font:700 10.5px ui-monospace,monospace;color:#4f8a68;letter-spacing:.5px;margin-top:6px}' +
        '.cinput{font:800 24px ui-monospace,monospace;color:#ffd44d;text-align:right;margin-top:4px;min-height:30px}' +
        '.den{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:9px}' +
        '.den button{padding:12px 0;border-radius:10px;border:1px solid #34465c;background:#1d2836;color:#e8eef7;font:700 14px ui-monospace,monospace}' +
        '.den button:active{background:#2a3d55}' +
        '.keys{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:9px}' +
        '.keys button{padding:13px 0;border-radius:10px;border:1px solid #34465c;background:#1d2836;color:#e8eef7;font:700 17px ui-monospace,monospace}' +
        '.pdrow{display:flex;justify-content:space-between;font:600 14.5px "Noto Sans Arabic",system-ui;color:#b9c6d6;padding:4px 0}' +
        '.pdrow b{color:#fff}' +
        '.pdrow b.good{color:#5ef08a}.pdrow b.bad{color:#e0574f}' +
        '.pstep{display:flex;align-items:center;justify-content:center;gap:14px;margin:10px 0}' +
        '.pstep button{width:52px;height:44px;border-radius:12px;border:0;background:#24384f;color:#dce8f6;font:700 22px system-ui}' +
        '.pstep b{font:800 26px ui-monospace,monospace;color:#ffd479;min-width:96px;text-align:center}' +
        '.rkrow{display:flex;justify-content:space-between;align-items:center;gap:8px;background:#16212f;border:1px solid #26384c;border-radius:11px;padding:8px 10px;margin-top:7px;font:600 13.5px "Noto Sans Arabic",system-ui;color:#c6d2e2}' +
        '.rkrow b{color:#ffd479}' +
        '.rkrow button{padding:9px 12px;border-radius:10px;border:0;background:#2a6fd4;color:#fff;font:700 13px "Noto Sans Arabic",system-ui}' +
        '#toast{position:fixed;left:50%;bottom:280px;transform:translateX(-50%);z-index:35;background:#0e2a1c;' +
        'border:1px solid #2f7d55;color:#b6f0cd;padding:11px 18px;border-radius:14px;font:700 15px "Noto Sans Arabic",system-ui;' +
        'direction:rtl;box-shadow:0 10px 26px rgba(0,0,0,.5);max-width:82vw;text-align:center}';
      var st = document.createElement('style');
      st.textContent = css;
      document.head.appendChild(st);
    }

    function icon(sh, col) {
      var c = '#' + ('000000' + col.toString(16)).slice(-6);
      var S = {
        console: '<rect x="13" y="7" width="20" height="32" rx="3" fill="#f4f6f8"/><rect x="16" y="10" width="14" height="24" rx="2" fill="' + c + '"/><rect x="19" y="13" width="8" height="10" rx="1" fill="#0f1a2a"/>',
        pad: '<rect x="6" y="16" width="34" height="14" rx="7" fill="' + c + '"/><circle cx="16" cy="23" r="3.4" fill="#f4f6f8"/><circle cx="30" cy="23" r="3.4" fill="#f4f6f8"/>',
        disc: '<rect x="11" y="6" width="24" height="34" rx="2" fill="' + c + '"/><rect x="14" y="10" width="18" height="20" fill="#f4f6f8"/><rect x="14" y="33" width="18" height="3" fill="#0f1a2a"/>',
        headset: '<path d="M9 27a14 14 0 0 1 28 0" stroke="' + c + '" stroke-width="4.5" fill="none"/><rect x="5" y="24" width="9" height="13" rx="4" fill="' + c + '"/><rect x="32" y="24" width="9" height="13" rx="4" fill="' + c + '"/>',
        tower: '<rect x="13" y="5" width="20" height="36" rx="2" fill="' + c + '"/><rect x="16" y="9" width="14" height="6" fill="#0f1a2a"/><circle cx="23" cy="26" r="5" fill="#0f1a2a"/><rect x="17" y="35" width="12" height="2.4" fill="#f4f6f8"/>',
        screen: '<rect x="5" y="9" width="36" height="22" rx="2" fill="' + c + '"/><rect x="8" y="12" width="30" height="16" fill="#0f1a2a"/><rect x="19" y="31" width="8" height="6" fill="' + c + '"/><rect x="13" y="37" width="20" height="3" rx="1.5" fill="' + c + '"/>',
        keys: '<rect x="4" y="16" width="38" height="16" rx="3" fill="' + c + '"/><rect x="8" y="20" width="6" height="4" fill="#0f1a2a"/><rect x="17" y="20" width="6" height="4" fill="#0f1a2a"/><rect x="26" y="20" width="6" height="4" fill="#0f1a2a"/><rect x="13" y="26" width="20" height="3" fill="#0f1a2a"/>',
        mouse: '<rect x="15" y="10" width="16" height="26" rx="8" fill="' + c + '"/><rect x="22" y="14" width="2" height="7" fill="#f4f6f8"/>'
      };
      return '<svg width="42" height="42" viewBox="0 0 46 46">' + (S[sh] || S.console) + '</svg>';
    }

    function toast(msg) {
      if (!toastEl) return;
      toastEl.textContent = msg;
      toastEl.style.display = 'block';
      toastT = 2.4;
    }
    function refresh() {
      var c = document.getElementById('cash');
      if (c) c.textContent = String(Math.round(E.cash));
      if (open) renderPanel();
      if (priceSlot >= 0) renderPrice();
      if (rackSlots >= 0) renderRackList();
    }

    /* ---- laptop market ---- */
    function renderPanel() {
      if (!panelEl) return;
      var h = '<h3>لابتوب المحل · MARKET</h3>' +
        '<div class="stats">' +
        '<div><span>فلوسك</span><b>' + fmt(E.cash) + '</b></div>' +
        '<div><span>السلة</span><b>' + cartUnits() + '/20</b></div>' +
        '<div><span>على الرفوف</span><b>' + filled() + '</b></div>' +
        '<div><span>مبيعات</span><b>' + E.sold + '</b></div>' +
        '</div>' +
        '<div class="tabs">' +
        '<button data-a="tab" data-v="prod" class="' + (tab === 'prod' ? 'on' : '') + '">بضاعة</button>' +
        '<button data-a="tab" data-v="furn" class="' + (tab === 'furn' ? 'on' : '') + '">أثاث ومساحة</button>' +
        '<button data-a="tab" data-v="lic" class="' + (tab === 'lic' ? 'on' : '') + '">رخص</button>' +
        '</div>';
      if (tab === 'prod') {
        h += '<div class="grid">';
        for (var i = 0; i < NP; i++) {
          var p = PROD[i], owned = E.lic[p.fam], q = E.cart[i] || 0;
          if (!owned) continue;
          h += '<div class="card"><div class="ic">' + icon(p.ic, p.face) + '</div>' +
            '<div class="nm">' + p.n + '</div>' +
            '<div class="cost">' + famName(p.fam) + ' · ' + p.cost + '£ · سوق ' + p.mkt + '£</div>' +
            '<div class="qty"><button data-a="minus" data-i="' + i + '"' + (q ? '' : ' disabled') + '>−</button>' +
            '<b>' + q + '</b>' +
            '<button data-a="plus" data-i="' + i + '"' + (cartUnits() < 20 ? '' : ' disabled') + '>+</button></div></div>';
        }
        h += '</div>';
        if (!E.lic[1] || !E.lic[2]) h += '<div class="pdrow"><span>عائلات تانية مقفولة — افتح الرخصة من تبويب «رخص»</span></div>';
        var ct = cartTotal();
        h += '<div class="cart">';
        var any = false;
        for (var k in E.cart) {
          if (!E.cart.hasOwnProperty(k) || !E.cart[k]) continue;
          any = true;
          h += '<div class="ctline"><span>' + PROD[k].n + ' ×' + E.cart[k] + '</span><b>' + fmt(E.cart[k] * PROD[k].cost) + '</b></div>';
        }
        if (!any) h += '<div class="ctline"><span>السلة فاضية</span><b>0£</b></div>';
        h += '<div class="ctotal"><span>TOTAL</span><b>' + fmt(ct) + '</b></div></div>';
        h += '<button class="big" data-a="buy"' + (ct > 0 && E.cash >= ct ? '' : ' disabled') + '>اشتري — ' + fmt(ct) + '</button>';
        h += '<button class="ghost" data-a="clear">فضّي السلة</button>';
      } else if (tab === 'furn') {
        h += '<div class="pdrow"><span>الرفوف بتزود أماكن للعرض. كل رف بياخد ٤ منتجات.</span></div>';
        for (var u = 0; u < WALLU; u++) {
          var built = u < E.units, lic = E.lic[u];
          h += '<div class="rkrow"><span>رف ' + famName(u) + (built ? ' · موجود' : (lic ? ' · جاهز للتركيب' : ' · محتاج رخصة')) + '</span>' +
            (built ? '<b>✓</b>' : '<button data-a="rack" data-v="' + u + '"' + (lic && E.cash >= 250 ? '' : ' disabled') + '>250£</button>') + '</div>';
        }
        for (var k2 = 0; k2 < ISLN; k2++) {
          var has = k2 < E.islands, cost = k2 === 0 ? 1500 : 2500;
          h += '<div class="rkrow"><span>جزيرة عرض ' + (k2 + 1) + (has ? ' · موجودة' : ' · ٤ أماكن زيادة في نص المحل') + '</span>' +
            (has ? '<b>✓</b>' : '<button data-a="island" data-v="' + k2 + '"' + (E.cash >= cost ? '' : ' disabled') + '>' + cost + '£</button>') + '</div>';
        }
        h += '<div class="ph"><b>الموظفين</b><span>الكاشير انت بتشغله بنفسك</span></div>';
        for (var r = 0; r < ROLES.length; r++) {
          var R = ROLES[r], got = E.staff[R.id] || 0;
          h += '<div class="rkrow"><span>' + R.name + ' · ' + R.desc + '<br>' + R.cost + '£ · ' + (R.id === 'cleaner' ? SALARY.cleaner : SALARY.stocker) + '£/يوم' + (got ? ' · عندك ' + got : '') + '</span>' +
            '<button data-a="hire" data-r="' + R.id + '"' + (E.cash >= R.cost ? '' : ' disabled') + '>وظّف</button></div>';
        }
      } else {
        for (var f = 0; f < 3; f++) {
          var F = FAM[f], own = E.lic[f];
          h += '<div class="rkrow"><span><b>' + F.name + '</b><br>' + (own ? 'مفتوحة — تقدر تطلب بضاعتها' : 'تفتح ٤ منتجات جديدة + رف بكابينة') + '</span>' +
            (own ? '<b>✓</b>' : '<button data-a="lic" data-v="' + f + '"' + (E.cash >= F.lic ? '' : ' disabled') + '>' + F.lic + '£</button>') + '</div>';
        }
        h += '<div class="pdrow"><span>الرخصة بتفتح العائلة، وبعدها بتركّب رفها من «أثاث ومساحة».</span></div>';
      }
      h += '<button class="ghost" data-a="dayend">اقفل اليوم — ملخص يوم ' + CLOCK.day + '</button>';
      h += '<button class="ghost" data-a="close">اقفل اللابتوب</button>';
      panelEl.innerHTML = h;
    }
    function openPanel() {
      open = true;
      if (panelEl) panelEl.style.display = 'block';
      if (actEl) actEl.style.display = 'none';
      renderPanel();
    }
    function closePanel() {
      open = false;
      if (panelEl) panelEl.style.display = 'none';
    }

    /* ---- price dialog for one facing ---- */
    function openPrice(slot) {
      if (slot < 0 || !E.slots[slot]) { toast('الحرف ده فاضي — حط عليه منتج الأول'); return; }
      priceSlot = slot;
      if (actEl) actEl.style.display = 'none';
      renderPrice();
    }
    function closePrice() {
      priceSlot = -1;
      if (priceEl) priceEl.style.display = 'none';
    }
    function renderPrice() {
      if (!priceEl) return;
      if (priceSlot < 0 || !E.slots[priceSlot]) { priceEl.style.display = 'none'; return; }
      var t = E.slots[priceSlot] - 1, p = PROD[t], pr = E.slotPrice[priceSlot], profit = pr - p.cost;
      var h = '<h3>' + p.n + '</h3>' +
        '<div class="pdrow"><span>COST · التكلفة</span><b>' + fmt(p.cost) + '</b></div>' +
        '<div class="pdrow"><span>MARKET PRICE · سعر السوق</span><b>' + fmt(p.mkt) + '</b></div>' +
        '<div class="pdrow"><span>PROFIT · ربحك للوحدة</span><b class="' + (profit > 0 ? 'good' : 'bad') + '">' + fmt(profit) + '</b></div>' +
        '<div class="pstep"><button data-a="pm" data-v="-1">−</button><b>' + fmt(pr) + '</b><button data-a="pm" data-v="1">+</button></div>' +
        '<div class="pdrow"><span>لو السعر أعلى من السوق بكتير، الزبون بيسيبها ويمشي.</span></div>' +
        '<button class="big" data-a="ok">تمام</button>';
      priceEl.innerHTML = h;
      priceEl.style.display = 'block';
    }
    function priceStep(d) {
      if (priceSlot < 0) return;
      var t = E.slots[priceSlot] - 1, p = PROD[t];
      var step = E.slotPrice[priceSlot] < 100 ? 5 : 10;
      E.slotPrice[priceSlot] = clamp(E.slotPrice[priceSlot] + d * step, Math.round(p.cost * 0.6), p.mkt * 2);
      drawTags(); renderPrice(); refresh();
    }

    /* ---- all the prices of one rack, so it works with taps or the button ---- */
    function openRackList(r) {
      rackSlots = r;
      if (actEl) actEl.style.display = 'none';
      renderRackList();
    }
    function closeRackList() {
      rackSlots = -1;
      if (rackEl) rackEl.style.display = 'none';
    }
    function renderRackList() {
      if (!rackEl) return;
      if (rackSlots < 0) { rackEl.style.display = 'none'; return; }
      var r = rackSlots, h = '<h3>أسعار رف ' + (r < WALLU ? famName(r) : 'جزيرة') + '</h3>';
      for (var j = 0; j < PER; j++) {
        var i = r * PER + j, k = E.slots[i];
        h += '<div class="rkrow"><span>' + (k ? PROD[k - 1].n : 'فاضي') + '</span>' +
          (k ? '<button data-a="price" data-v="' + i + '">' + fmt(E.slotPrice[i]) + '</button>' : '<b>—</b>') + '</div>';
      }
      h += '<button class="ghost" data-a="close">اقفل</button>';
      rackEl.innerHTML = h;
      rackEl.style.display = 'block';
    }

    function syncShopBtns() {
      if (!shopBtn) return;
      if (CLOCK.open) { shopBtn.textContent = CLOCK.h >= 21 ? 'اقفل اليوم' : 'المحل فاتح · اقفل'; shopBtn.className = 'shopbtn on'; }
      else { shopBtn.textContent = CLOCK.h >= 21 ? 'اقفل اليوم' : 'افتح المحل'; shopBtn.className = 'shopbtn off'; }
    }
    var shopBtn = null;

    var laptopMesh = null, laptopScreen = null, actMode = '';

    /* ---- wiring ---- */
    function buildUI() {
      injectCSS();
      actEl = document.createElement('button');
      actEl.className = 'actbtn';
      actEl.style.display = 'none';
      actEl.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation();
        doAct();
      });
      document.getElementById('app').appendChild(actEl);

      panelEl = document.createElement('div');
      panelEl.className = 'panel';
      panelEl.style.display = 'none';
      panelEl.addEventListener('pointerdown', function (e) {
        var el = e.target, a = el && el.getAttribute && el.getAttribute('data-a');
        if (!a) return;
        e.preventDefault(); e.stopPropagation();
        var i = parseInt(el.getAttribute('data-i') || '0', 10), v = parseInt(el.getAttribute('data-v') || '0', 10);
        if (a === 'tab') { tab = el.getAttribute('data-v'); renderPanel(); }
        else if (a === 'plus') cartPlus(i, 1);
        else if (a === 'minus') cartPlus(i, -1);
        else if (a === 'buy') cartBuy();
        else if (a === 'clear') cartClear();
        else if (a === 'rack') buyRack(v);
        else if (a === 'island') buyIsland(v);
        else if (a === 'lic') buyLic(v);
        else if (a === 'hire') hire(el.getAttribute('data-r'));
        else if (a === 'dayend') endDay();
        else if (a === 'close') closePanel();
      });
      document.getElementById('app').appendChild(panelEl);

      tillEl = document.createElement('div');
      tillEl.className = 'panel';
      tillEl.style.display = 'none';
      tillEl.addEventListener('pointerdown', function (e) {
        var el = e.target, a = el && el.getAttribute && el.getAttribute('data-a');
        if (!a) return;
        e.preventDefault(); e.stopPropagation();
        tillTap(a, parseInt(el.getAttribute('data-v') || '0', 10));
      });
      document.getElementById('app').appendChild(tillEl);

      priceEl = document.createElement('div');
      priceEl.className = 'panel';
      priceEl.style.display = 'none';
      priceEl.addEventListener('pointerdown', function (e) {
        var el = e.target, a = el && el.getAttribute && el.getAttribute('data-a');
        if (!a) return;
        e.preventDefault(); e.stopPropagation();
        if (a === 'pm') priceStep(parseInt(el.getAttribute('data-v') || '0', 10));
        else if (a === 'ok') closePrice();
      });
      document.getElementById('app').appendChild(priceEl);

      rackEl = document.createElement('div');
      rackEl.className = 'panel';
      rackEl.style.display = 'none';
      rackEl.addEventListener('pointerdown', function (e) {
        var el = e.target, a = el && el.getAttribute && el.getAttribute('data-a');
        if (!a) return;
        e.preventDefault(); e.stopPropagation();
        if (a === 'price') { closeRackList(); openPrice(parseInt(el.getAttribute('data-v') || '0', 10)); }
        else if (a === 'close') closeRackList();
      });
      document.getElementById('app').appendChild(rackEl);

      sumEl = document.createElement('div');
      sumEl.className = 'panel';
      sumEl.style.display = 'none';
      sumEl.addEventListener('pointerdown', function (e) {
        var a = e.target && e.target.getAttribute && e.target.getAttribute('data-a');
        if (!a) return;
        e.preventDefault(); e.stopPropagation();
        if (a === 'newday') { sumEl.style.display = 'none'; syncShopBtns(); toast('يوم جديد — افتح المحل'); }
      });
      document.getElementById('app').appendChild(sumEl);

      shopBtn = document.getElementById('openbtn');
      if (shopBtn) shopBtn.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (!CLOCK.open) setOpen(true);
        else if (CLOCK.h >= 21 || insideCount() === 0) endDay();
        else setOpen(false);
      });

      toastEl = document.createElement('div');
      toastEl.id = 'toast';
      toastEl.style.display = 'none';
      document.getElementById('app').appendChild(toastEl);
    }

    function doAct() {
      if (held) { placeHeld(); return; }
      var c = crateNear();
      if (c) { pickCrate(); return; }
      if (nearCounter()) {
        var n = waitingCustomer();
        if (n) { openTill(n); return; }
        openPanel(); return;
      }
      var r = rackNear();
      if (r >= 0) openRackList(r);
    }

    /* ---- buying ---- */
    function cartPlus(i, d) {
      var q = E.cart[i] || 0;
      if (d > 0) { if (cartUnits() >= 20) { toast('السلة مليانة — ٢٠ قطعة'); return; } E.cart[i] = q + 1; }
      else { if (q <= 1) delete E.cart[i]; else E.cart[i] = q - 1; }
      renderPanel();
    }
    function cartClear() { E.cart = {}; renderPanel(); }
    function cartBuy() {
      var tot = cartTotal(), u = cartUnits(), k;
      if (!u) return;
      if (E.cash < tot) { toast('مش كفاية — السلة بـ' + fmt(tot)); return; }
      E.cash -= tot; E.day.expense += tot;
      for (k in E.cart) if (E.cart.hasOwnProperty(k)) E.pending[k] += E.cart[k];
      E.cart = {};
      rebuildCrates();
      toast('الطلب وصل — كراتين بره المحل، شيلها وطلّعها الرفوف');
      renderPanel(); refresh();
    }
    function buyRack(u) {
      if (u !== E.units) return;
      if (!E.lic[u]) { toast('محتاج رخصة ' + famName(u) + ' الأول'); return; }
      if (E.cash < 250) { toast('الرف بـ٢٥٠£'); return; }
      E.cash -= 250; E.day.expense += 250; E.units++;
      buildRacks(); rackColliders(); drawTags(); rebuildStock();
      toast('اتركّب رف ' + famName(u));
      renderPanel(); refresh();
    }
    function buyIsland(k) {
      var cost = k === 0 ? 1500 : 2500;
      if (k !== E.islands) return;
      if (E.cash < cost) { toast('جزيرة العرض بـ' + fmt(cost)); return; }
      E.cash -= cost; E.day.expense += cost; E.islands++;
      buildRacks(); rackColliders(); drawTags(); rebuildStock();
      toast('مساحة عرض زيادة — ٤ أماكن في نص المحل');
      renderPanel(); refresh();
    }
    function buyLic(f) {
      var F = FAM[f];
      if (E.lic[f]) return;
      if (E.cash < F.lic) { toast('الرخصة بـ' + fmt(F.lic)); return; }
      E.cash -= F.lic; E.day.expense += F.lic; E.lic[f] = 1;
      toast('اتفتحت رخصة ' + F.name + ' — تقدر تطلب بضاعتها');
      renderPanel(); refresh();
    }
    function hire(roleId) {
      var role = null, i;
      for (i = 0; i < ROLES.length; i++) if (ROLES[i].id === roleId) role = ROLES[i];
      if (!role) return;
      if (E.cash < role.cost) { toast(role.name + ' ب' + fmt(role.cost)); return; }
      E.cash -= role.cost;
      E.staff[roleId] = (E.staff[roleId] || 0) + 1;
      spawnStaff(roleId);
      renderPanel(); refresh();
    }
    /* put loose warehouse stock onto the racks (staff + tests) */
    function placeStock() {
      var t, s, done = 0;
      for (t = 0; t < NP; t++) {
        while (E.stock[t] > 0) {
          s = -1;
          for (var r = 0; r < WALLU + ISLN; r++) {
            if (!rackBuilt(r)) continue;
            if (rackFam(r) >= 0 && rackFam(r) !== PROD[t].fam) continue;
            if (freeIn(r) >= 0) { s = freeIn(r); break; }
          }
          if (s < 0) break;
          E.stock[t]--; E.slots[s] = t + 1; E.slotPrice[s] = PROD[t].mkt; done++;
        }
      }
      rebuildStock(); drawTags();
      if (done) toast('اتحط ' + done + ' على الرفوف');
      refresh();
    }

    /* ---- customers ---- */
    function decideBuy(n) {
      var i = n.slot, k;
      if (i < 0 || !E.slots[i]) { for (k = 0; k < NSLOT; k++) if (E.slots[k]) { i = k; break; } }
      if (i < 0 || !E.slots[i]) { n.willBuy = false; return; }
      n.slot = i;
      var t = E.slots[i] - 1, p = PROD[t], price = E.slotPrice[i] || p.mkt;
      if (!n.budget) n.budget = Math.round(p.mkt * rr(0.92, 1.3));
      if (price > n.budget) { n.willBuy = false; E.day.n++; E.day.angry++; toast('زبون شاف ' + p.n + ' وقال غالي ومشي'); return; }
      n.cart = [i];
      if (rnd() < 0.45) {
        for (k = 0; k < NSLOT; k++) {
          if (!E.slots[k] || k === i) continue;
          var t2 = E.slots[k] - 1;
          if ((E.slotPrice[k] || PROD[t2].mkt) <= n.budget) { n.cart.push(k); break; }
        }
      }
      n.willBuy = true;
      holdItem(n);
      toast('زبون جاي الكاشير بـ' + p.n);
    }
    function serveCustomer(method) {
      var n = tillNpc;
      if (!n || n.served) return;
      var cart = n.cart || (n.slot >= 0 ? [n.slot] : []), price = 0, k;
      for (k = 0; k < cart.length; k++) {
        var ii = cart[k];
        if (ii >= 0 && E.slots[ii]) {
          var t = E.slots[ii] - 1;
          price += E.slotPrice[ii] || PROD[t].mkt;
          E.slots[ii] = 0; E.slotPrice[ii] = 0; E.sold++;
        }
      }
      E.cash += price; E.day.income += price; E.day.n++; E.day.happy++;
      rebuildStock(); drawTags(); refresh();
      n.served = true;
      dropHeld(n);
      toast(method === 'card'
        ? 'الزبون دفع ' + fmt(price) + ' بالفيزا ومشي'
        : 'استلمت ' + fmt(price) + ' ورجّعت ' + fmt(tillNote - price) + ' باقي');
      closeTill();
      drawerOpen = 1.6;
    }

    /* ---- staff: cleaner + stock worker (never the cashier) ---- */
    function staffStep(n, dt) {
      if (n.wait > 0) { n.wait -= dt; return; }
      if (n.role === 'cleaner') {
        var best = null, bd = 1e9, i;
        for (i = 0; i < dust.length; i++) {
          if (!dust[i].visible) continue;
          var dd = Math.abs(dust[i].position.x - n.x) + Math.abs(dust[i].position.z - n.z);
          if (dd < bd) { bd = dd; best = dust[i]; }
        }
        if (best) {
          n.tx = best.position.x; n.tz = best.position.z;
          if (moveStaff(n, dt, 1.25) < 0.55) {
            best.visible = false; n.wait = 0.9;
            if (!dust.some(function (m) { return m.visible; })) toast('المحل نضيف');
          }
        } else {
          if (moveStaff(n, dt, 1.1) < 0.4) { n.tx = rr(27.8, 39.2); n.tz = rr(24.2, 34.2); n.wait = rr(0.6, 1.6); }
        }
        return;
      }
      /* stock worker: crate -> the right rack */
      if (n.carry === undefined || n.carry === null) n.carry = -1;
      if (n.carry < 0) {
        var c = null, cd = 1e9, j;
        for (j = 0; j < crates.length; j++) {
          var d2 = Math.abs(crates[j].x - n.x) + Math.abs(crates[j].z - n.z);
          if (d2 < cd) { cd = d2; c = crates[j]; }
        }
        if (c) {
          n.tx = c.x + 0.8; n.tz = c.z;
          if (moveStaff(n, dt, 1.4) < 0.85) {
            n.carry = c.t;
            E.pending[c.t] = Math.max(0, E.pending[c.t] - 1);
            rebuildCrates(); n.wait = 0.25;
          }
          return;
        }
        n.tx = 34.6; n.tz = 28.5; moveStaff(n, dt, 1.0); return;
      }
      var fam = PROD[n.carry].fam, target = -1, r;
      for (r = 0; r < WALLU + ISLN; r++) {
        if (!rackBuilt(r)) continue;
        if (rackFam(r) >= 0 && rackFam(r) !== fam) continue;
        if (freeIn(r) >= 0) { target = r; break; }
      }
      if (target < 0) { n.carry = -1; return; }
      var ctr = rackCenter(target);
      n.tx = ctr.x; n.tz = ctr.z + (target < WALLU ? -0.95 : 1.05);
      if (moveStaff(n, dt, 1.35) < 0.85) {
        var s = freeIn(target);
        if (s >= 0) { E.slots[s] = n.carry + 1; E.slotPrice[s] = PROD[n.carry].mkt; rebuildStock(); drawTags(); refresh(); }
        n.carry = -1; n.wait = 0.4;
      }
    }

    function insideCount() {
      var c = 0;
      for (var i = 0; i < npcs.length; i++) if (!npcs[i].dead && npcs[i].kind === 'shop') c++;
      return c;
    }
    function setOpen(on) {
      if (on && CLOCK.h >= 21) { toast('اليوم خلص — اقفل اليوم وابدأ يوم جديد'); return; }
      if (!on && insideCount() > 0) { toast('مش هينفع تقفل — في ' + insideCount() + ' زبون جوه المحل'); return; }
      CLOCK.open = on;
      syncShopBtns();
      toast(on ? 'المحل فتح — الزباين جايين' : 'المحل قفل');
    }
    function endDay() {
      if (insideCount() > 0) { toast('لسه في ' + insideCount() + ' زبون جوه — استناهم يمشوا'); return; }
      var wages = (E.staff.cleaner || 0) * SALARY.cleaner + (E.staff.stocker || 0) * SALARY.stocker;
      E.day.expense += wages;
      var d = E.day, profit = d.income - d.expense;
      E.cash -= wages;
      E.day = { n: 0, happy: 0, angry: 0, income: 0, expense: 0 };
      CLOCK.day++; CLOCK.h = 9; CLOCK.open = false;
      showSummary(d, wages, profit);
      syncShopBtns();
      refresh();
    }
    function showSummary(d, wages, profit) {
      if (!sumEl) return;
      closePanel(); closeTill(); closePrice(); closeRackList();
      sumEl.innerHTML =
        '<div class="ph"><b>ملخص يوم ' + (CLOCK.day - 1) + '</b><span>' + (profit >= 0 ? 'مكسب' : 'خسارة') + '</span></div>' +
        '<div class="belt">' +
        '<div class="bl"><span>زباين</span><b>' + d.n + '</b></div>' +
        '<div class="bl"><span>راضيين</span><b>' + d.happy + '</b></div>' +
        '<div class="bl"><span>مش راضيين (غالي)</span><b>' + d.angry + '</b></div>' +
        '<div class="bl"><span>الدخل</span><b>' + fmt(d.income) + '</b></div>' +
        '<div class="bl"><span>المصاريف (بضاعة + مرتبات)</span><b>' + fmt(d.expense) + '</b></div>' +
        '<div class="bl"><span>منها مرتبات</span><b>' + fmt(wages) + '</b></div>' +
        '<div class="bt"><span>' + (profit >= 0 ? 'PROFIT' : 'LOSS') + '</span><b>' + fmt(profit) + '</b></div>' +
        '</div>' +
        '<button class="big" data-a="newday">ابدأ يوم ' + CLOCK.day + '</button>';
      sumEl.style.display = 'block';
    }

    /* ---- reach checks ---- */
    function nearCounter() { return P.x > 27.0 && P.x < 32.4 && P.z > 32.0 && P.z < 34.2; }
    function waitingCustomer() {
      for (var i = 0; i < npcs.length; i++) {
        var n = npcs[i];
        if (!n.dead && n.kind === 'shop' && n.i === n.payAt && !n.served) return n;
      }
      return null;
    }

    /* ---- frame hook ---- */
    function update(dt) {
      if (CLOCK.open) {
        tShop -= dt;
        if (tShop <= 0) {
          tShop = rr(7, 12);
          if (countKind('shop') < 2 && filled() > 0 && clearAt(33.3, 21.4, 1.9)) spawnNPC('shop');
        }
      }
      for (var i = npcs.length - 1; i >= 0; i--) {
        npcStep(npcs[i], dt);
        if (npcs[i].dead) { dropHeld(npcs[i]); npcs.splice(i, 1); }
      }
      for (var si = 0; si < staff.length; si++) staffStep(staff[si], dt);
      separateAll();
      dustT -= dt;
      if (dustT <= 0) {
        dustT = rr(14, 26);
        if ((E.staff.cleaner || 0) === 0 || dust.filter(function (m) { return m.visible; }).length < 2) newDust();
      }
      if (drawerOpen > 0) drawerOpen -= dt;
      var want = drawerOpen > 0 ? 0.34 : 0;
      if (drawerMesh) {
        var cur = drawerMesh.position.z - drawerHome;
        drawerMesh.position.z = drawerHome + cur + (want - cur) * Math.min(1, dt * 8);
      }
      if (toastT > 0) { toastT -= dt; if (toastT <= 0 && toastEl) toastEl.style.display = 'none'; }
      if (tillNpc && (tillNpc.dead || tillNpc.served)) closeTill();
      updateGhost();
      if (heldMesh) heldMesh.visible = !!held;

      var nearC = nearCounter(), cr = crateNear(), rk = rackNear();
      var payer = waitingCustomer();
      var mode = '';
      if (held) mode = canPlace(rk) ? 'drop' : 'carry';
      else if (cr) mode = 'crate';
      else if (nearC && payer) mode = 'serve';
      else if (nearC) mode = 'pc';
      else if (rk >= 0) mode = 'rack';
      if (mode !== actMode && actEl) {
        actMode = mode;
        if (!mode) actEl.style.display = 'none';
        else {
          actEl.textContent = mode === 'drop' ? 'حط المنتج على الرف'
            : mode === 'carry' ? 'امشي للرف بتاع ' + famName(PROD[held.t].fam)
              : mode === 'crate' ? 'شيل الكرتونة'
                : mode === 'serve' ? 'خدمة الزبون — خد الفلوس'
                  : mode === 'pc' ? 'لابتوب المحل · MARKET'
                    : 'أسعار الرف';
          actEl.style.display = (open || tillNpc || priceSlot >= 0 || rackSlots >= 0 || sumEl.style.display === 'block') ? 'none' : 'block';
        }
      }
      if (open && !nearC) closePanel();
      if (tillNpc && !nearC) closeTill();
    }

    /* ---- save ---- */
    function snap() {
      return {
        c: +E.cash.toFixed(2), un: E.units, il: E.islands, lic: E.lic.slice(0),
        sl: E.slots.slice(0), sp: E.slotPrice.slice(0), st: E.stock.slice(0), pd: E.pending.slice(0),
        sold: E.sold, sf: [E.staff.cleaner || 0, E.staff.stocker || 0]
      };
    }
    function restore(s) {
      if (!s) return;
      if (typeof s.c === 'number' && isFinite(s.c)) E.cash = s.c;
      if (typeof s.un === 'number') E.units = clamp(s.un, 1, WALLU);
      if (typeof s.il === 'number') E.islands = clamp(s.il, 0, ISLN);
      if (s.lic && s.lic.length === 3) E.lic = s.lic.slice(0);
      if (s.sl && s.sl.length === NSLOT) E.slots = s.sl.slice(0);
      if (s.sp && s.sp.length === NSLOT) E.slotPrice = s.sp.slice(0);
      if (s.st && s.st.length === NP) E.stock = s.st.slice(0);
      if (s.pd && s.pd.length === NP) E.pending = s.pd.slice(0);
      if (typeof s.sold === 'number') E.sold = s.sold;
      if (s.sf && s.sf.length === 2) { E.staff.cleaner = s.sf[0]; E.staff.stocker = s.sf[1]; }
      buildRacks(); rackColliders(); rebuildStock(); drawTags(); rebuildCrates();
      for (var q1 = 0; q1 < (E.staff.cleaner || 0); q1++) spawnStaff('cleaner', true);
      for (var q2 = 0; q2 < (E.staff.stocker || 0); q2++) spawnStaff('stocker', true);
      refresh();
    }

    function init() {
      buildUI();
      syncShopBtns();
      buildCashier();
      buildDust();
      buildRacks();
      rackColliders();
      buildTagMesh();
      rebuildStock();
      rebuildCrates();
      refresh();
    }

    /* ---- taps in the 3D view ---- */
    function onTap(cx, cy) {
      var r = canvas.getBoundingClientRect();
      var nx = ((cx - r.left) / r.width) * 2 - 1, ny = -((cy - r.top) / r.height) * 2 + 1;
      var rc = new THREE.Raycaster(), objs = [], i;
      if (tagMesh) objs.push(tagMesh);
      if (laptopMesh) objs.push(laptopMesh);
      for (i = 0; i < crates.length; i++) objs.push(crates[i].mesh);
      if (!objs.length) return false;
      rc.setFromCamera(new THREE.Vector2(nx, ny), camera);
      var hits = rc.intersectObjects(objs, false);
      if (!hits.length) return false;
      var h = hits[0], o = h.object;
      if (o === tagMesh) {
        if (h.distance > 4.6) return false;
        openPrice(Math.floor(h.faceIndex / 2));
        return true;
      }
      if (o === laptopMesh) {
        if (h.distance > 4.6) return false;
        openPanel();
        return true;
      }
      for (i = 0; i < crates.length; i++) {
        if (o !== crates[i].mesh) continue;
        var dx = P.x - crates[i].x, dz = P.z - crates[i].z;
        if (dx * dx + dz * dz > 6.5) return false;
        pickCrate();
        return true;
      }
      return false;
    }
    window.__onTap = onTap;

    return {
      E: E, init: init, update: update, snap: snap, restore: restore, refresh: refresh,
      spawn: spawnNPC, filled: filled, hire: hire, place: placeStock, panel: function (on) { if (on) openPanel(); else closePanel(); return open; },
      addStock: function (t, q) { E.stock[t] += q; refresh(); return E.stock.slice(0); },
      setPrice: function (slot, v) { if (E.slots[slot]) { E.slotPrice[slot] = v; drawTags(); refresh(); } return E.slotPrice.slice(0); },
      dustCount: function () { var n = 0; for (var i = 0; i < dust.length; i++) if (dust[i].visible) n++; return n; },
      npcs: npcs,
      openTill: function () { var n = waitingCustomer(); if (n) openTill(n); return !!n; },
      tap: onTap, pick: pickCrate, drop: placeHeld, price: openPrice, market: openPanel,
      dbg: function () { return { held: held ? { t: held.t, n: held.n } : null, rack: rackNear(), built: [rackBuilt(0), rackBuilt(1), rackBuilt(2)], free: freeIn(0), can: canPlace(rackNear()), toast: toastEl ? toastEl.textContent : '' }; },
      buy: function (t, q) { E.cart[t] = (E.cart[t] || 0) + q; cartBuy(); return E.pending.slice(0); },
      crateCount: crateCount
    };
  })();

  window.__econ = function () {
    var E = ECON.E;
    return {
      cash: E.cash, units: E.units, islands: E.islands, lic: E.lic.join(','),
      stock: E.stock.join(','), pending: E.pending.join(','), slots: E.slots.join(''),
      price: E.slotPrice.join(','), sold: E.sold, npcs: ECON.npcs.length, crates: ECON.crateCount(),
      draws: renderer.info.render.calls, tris: renderer.info.render.triangles
    };
  };
  window.__shop = {
    pick: ECON.pick, drop: ECON.drop, price: ECON.price, market: ECON.market,
    till: ECON.openTill, tap: ECON.tap, filled: ECON.filled, crates: ECON.crateCount, dbg: ECON.dbg, sign: makeSign
  };
  window.__econGive = function (v) { ECON.E.cash = v; ECON.refresh(); return window.__econ(); };
  window.__econStep = function (n, dt) { for (var i = 0; i < n; i++) ECON.update(dt || 0.1); return window.__econ(); };
  window.__econSpawn = function (k) { ECON.spawn(k || 'shop'); return window.__econ(); };
  window.__econBuy = function (t, q) { ECON.buy(t || 0, q || 1); return window.__econ(); };
  window.__econPanel = function (on) { return ECON.panel(on); };
  window.__npcCheck = function () {
    var out = [];
    for (var i = 0; i < ECON.npcs.length; i++) {
      var n = ECON.npcs[i], bad = 0;
      for (var j = 0; j < COL.length; j++) {
        var c = COL[j];
        if (n.x > c.x1 && n.x < c.x2 && n.z > c.z1 && n.z < c.z2) bad++;
      }
      out.push({ k: n.kind, x: +n.x.toFixed(2), z: +n.z.toFixed(2), wp: n.i, inside: bad });
    }
    return out;
  };

  ECON.init();

  /* -------------------------------------------------------------- demo / bench */
  var LAST = { dt: 16, cpu: 0 };
  var BENCHARR = null;

  var DEMO_SCALE = 0.78;
  var RAW = [
    { t: 0.0, x: 0, z: 11.0, look: [0, 8.5], p: -0.02 },
    { t: 1.7, x: 0, z: 11.0, look: [24, 13], p: -0.02 },
    { t: 2.6, x: 0, z: 11.0, p: 0.50 },
    { t: 3.5, x: 0, z: 11.0, p: -0.30 },
    { t: 4.3, x: 0, z: 11.0, look: [0, 8.5], p: 0.0 },
    { t: 6.4, x: 0, z: 4.9, look: [0, 3.6], p: 0.0 },
    { t: 7.3, x: -0.6, z: 2.2, look: [-3.5, 1.3], p: 0.0 },
    { t: 8.6, x: -3.4, z: 2.6, look: [-4.6, -2.0], p: 0.0 },
    { t: 9.8, x: -3.6, z: 2.4, look: [-6.5, 1.4], p: 0.02 },
    { t: 10.9, x: -3.6, z: 2.4, look: [-2.2, 0.4], p: 0.02 },
    { t: 11.6, x: -2.4, z: 1.2, look: [0.5, 2.6], p: 0.0 },
    { t: 12.8, x: -0.4, z: 2.7, look: [0.5, 6.5], p: 0.0 },
    { t: 14.4, x: 0.3, z: 7.0, look: [4, 8.5], p: 0.0 },
    { t: 16.2, x: 6.4, z: 6.4, look: [10.2, 2.4], p: 0.0 },
    { t: 17.4, x: 7.6, z: 6.0, look: [10.2, 2.4], p: -0.02 },
    { t: 18.8, x: 7.8, z: 6.2, look: [11.0, 8.6], p: 0.0 },
    { t: 20.2, x: 10.6, z: 8.2, look: [10.6, 10.5], p: 0.0 },
    { t: 21.6, x: 13, z: 11.2, look: [34, 12], p: 0.02 },
    { t: 24.4, x: 31, z: 11.3, look: [33, 22], p: 0.16 },
    { t: 26.0, x: 33, z: 15.2, look: [33, 22], p: 0.30 }
  ];
  var DEMO = {
    active: false, t: 0, mx: 0, mz: 0, keys: [], dur: 0,
    build: function () {
      var out = [], prevYaw = 0;
      for (var i = 0; i < RAW.length; i++) {
        var k = RAW[i], yaw = prevYaw;
        if (k.look) {
          var fx = k.look[0] - k.x, fz = k.look[1] - k.z;
          var l = Math.sqrt(fx * fx + fz * fz) || 1;
          yaw = Math.atan2(-fx / l, -fz / l);
          while (yaw - prevYaw > Math.PI) yaw -= Math.PI * 2;
          while (yaw - prevYaw < -Math.PI) yaw += Math.PI * 2;
        }
        out.push({ t: k.t * DEMO_SCALE, x: k.x, z: k.z, yaw: yaw, p: k.p === undefined ? 0 : k.p });
        prevYaw = yaw;
      }
      this.keys = out;
      this.dur = out[out.length - 1].t;
    },
    start: function () { this.build(); this.active = true; this.t = 0; P.vx = P.vz = 0; this.apply(0, 0); },
    step: function (dt) {
      if (!this.active) return;
      this.t += dt;
      if (this.t >= this.dur) { this.t = this.dur; this.active = false; }
      this.apply(this.t, dt);
    },
    apply: function (t, dt) {
      var k = this.keys, i = 0;
      while (i < k.length - 2 && t > k[i + 1].t) i++;
      var a = k[i], b = k[Math.min(i + 1, k.length - 1)];
      var span = b.t - a.t, u = span > 0.0001 ? clamp((t - a.t) / span, 0, 1) : 1;
      var e = u * u * (3 - 2 * u);
      var nx = lerp(a.x, b.x, e), nz = lerp(a.z, b.z, e);
      var sp = dt > 0 ? Math.sqrt((nx - P.x) * (nx - P.x) + (nz - P.z) * (nz - P.z)) / dt : 0;
      P.x = nx; P.z = nz;
      P.yaw = lerp(a.yaw, b.yaw, e);
      P.pitch = lerp(a.p, b.p, e);
      P.moving = sp;
      P.bob += Math.min(sp, 6) * dt * 2.1;
    }
  };

  function stats(arr) {
    var iv = [], cp = [], i;
    for (i = 8; i < arr.length; i++) { if (arr[i][0] > 0 && arr[i][0] < 500) iv.push(arr[i][0]); cp.push(arr[i][1]); }
    iv.sort(function (a, b) { return a - b; }); cp.sort(function (a, b) { return a - b; });
    var sum = 0; for (i = 0; i < iv.length; i++) sum += iv[i];
    var avg = sum / (iv.length || 1);
    var csum = 0; for (i = 0; i < cp.length; i++) csum += cp[i];
    return {
      frames: iv.length,
      fps: +(1000 / avg).toFixed(1),
      frameMs: +avg.toFixed(1),
      p95FrameMs: +(iv[Math.floor(iv.length * 0.95)] || 0).toFixed(1),
      cpuMs: +(csum / (cp.length || 1)).toFixed(2),
      cpuP95Ms: +(cp[Math.floor(cp.length * 0.95)] || 0).toFixed(2),
      draws: renderer.info.render.calls,
      tris: renderer.info.render.triangles,
      scale: renderScale
    };
  }
  window.__bench = function (ms) {
    return new Promise(function (res) {
      BENCHARR = [];
      DEMO.start();
      var t0 = performance.now();
      var iv = setInterval(function () {
        if (performance.now() - t0 >= ms) {
          clearInterval(iv);
          var arr = BENCHARR; BENCHARR = null;
          res(stats(arr));
        }
      }, 120);
    });
  };
  window.__demo = function () { DEMO.start(); return { ok: true, duration: DEMO.dur }; };
  window.__demoSeek = function (t) {
    DEMO.build(); DEMO.t = t; DEMO.active = true; DEMO.apply(t, 0);
    P.vx = 0; P.vz = 0; P.moving = 0;
    return DEMO.dur;
  };
  window.__demoStep = function () { if (DEMO.active) DEMO.step(1 / 30); };
  window.__stats = function () {
    return { x: +P.x.toFixed(2), z: +P.z.toFixed(2), yaw: +P.yaw.toFixed(3), pitch: +P.pitch.toFixed(3), moving: +P.moving.toFixed(2), demo: DEMO.active, t: +DEMO.t.toFixed(2), draws: renderer.info.render.calls, tris: renderer.info.render.triangles };
  };
  window.__freeCam = function (px, py, pz, tx, ty, tz) {
    FREE = true;
    camera.position.set(px, py, pz);
    camera.lookAt(tx, ty, tz);
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
    return true;
  };
  window.__unfree = function () { FREE = false; return true; };
  window.__zscan = function (z0, z1) {
    var g = worldMesh.geometry.attributes.position, res = [], n = g.count;
    for (var f = 0; f < n; f += 3) {
      var zs = [g.getZ(f), g.getZ(f + 1), g.getZ(f + 2)];
      if (Math.abs(zs[0] - z0) < 0.02 && Math.abs(zs[1] - z0) < 0.02 && Math.abs(zs[2] - z0) < 0.02) {
        res.push([+(f / 3), +Math.min(g.getX(f), g.getX(f + 1), g.getX(f + 2)).toFixed(2), +Math.max(g.getX(f), g.getX(f + 1), g.getX(f + 2)).toFixed(2), +Math.min(g.getY(f), g.getY(f + 1), g.getY(f + 2)).toFixed(2), +Math.max(g.getY(f), g.getY(f + 1), g.getY(f + 2)).toFixed(2)]);
        if (res.length > 14) return res;
      }
    }
    return res;
  };
  window.__geoCheck = function () {
    var g = worldMesh.geometry.attributes.position.array, bad = [], big = [];
    for (var i = 0; i < g.length; i += 3) {
      if (!isFinite(g[i]) || !isFinite(g[i + 1]) || !isFinite(g[i + 2])) { if (bad.length < 6) bad.push(i / 3); }
      else if (Math.abs(g[i]) > 90 || Math.abs(g[i + 1]) > 40 || Math.abs(g[i + 2]) > 95) { if (big.length < 8) big.push([i / 3, +g[i].toFixed(1), +g[i + 1].toFixed(1), +g[i + 2].toFixed(1)]); }
    }
    return { verts: g.length / 3, nanVerts: bad, farVerts: big };
  };
  window.__pick = function (nx, ny) {
    var rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(nx, ny), camera);
    var hits = rc.intersectObjects(scene.children, true);
    return hits.slice(0, 4).map(function (h) {
      var g = h.object.geometry && h.object.geometry.attributes.position, tri = null;
      if (g && h.faceIndex !== undefined && h.faceIndex !== null) {
        var f = h.faceIndex * 3;
        tri = [[+g.getX(f).toFixed(2), +g.getY(f).toFixed(2), +g.getZ(f).toFixed(2)], [+g.getX(f + 1).toFixed(2), +g.getY(f + 1).toFixed(2), +g.getZ(f + 1).toFixed(2)], [+g.getX(f + 2).toFixed(2), +g.getY(f + 2).toFixed(2), +g.getZ(f + 2).toFixed(2)]];
      }
      return { p: [+h.point.x.toFixed(2), +h.point.y.toFixed(2), +h.point.z.toFixed(2)], d: +h.distance.toFixed(2), id: h.object.id, face: h.faceIndex, tri: tri };
    });
  };
  window.__setPose = function (x, z, yaw, pitch) { FREE = false; P.x = x; P.z = z; P.yaw = yaw; P.pitch = pitch || 0; P.vx = P.vz = 0; applyCamera(); };
  window.__probe = function (x, z, yaw, pitch) {
    // walk forward from a pose for n steps, return where it stops (collision test)
    var out = [];
    P.x = x; P.z = z; P.yaw = yaw; P.pitch = pitch || 0; P.vx = P.vz = 0;
    for (var i = 0; i < 90; i++) {
      var fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
      P.x += fx * WALK * (1 / 30); P.z += fz * WALK * (1 / 30);
      resolveCollisions();
      if (i % 30 === 29) out.push([+P.x.toFixed(2), +P.z.toFixed(2)]);
    }
    return out;
  };

  /* -------------------------------------------------------------------- boot */
  function showFatal(msg) {
    var startEl = document.getElementById('start');
    var goBtn = document.getElementById('go');
    if (startEl) startEl.classList.remove('hide');
    if (goBtn) { goBtn.disabled = true; goBtn.textContent = 'مش هتفتح دلوقتي'; }
    var box = document.getElementById('fatal');
    if (!box) {
      box = document.createElement('div');
      box.id = 'fatal';
      box.className = 'fatal';
      var card = startEl && startEl.querySelector('.card');
      if (card) card.appendChild(box); else document.body.appendChild(box);
    }
    box.textContent = msg;
  }
  window.__fatal = showFatal;
  window.__npctrace = function () {
    var out = [];
    var a = ECON.npcs;
    for (var i = 0; i < a.length; i++) out.push([a[i].kind, +a[i].x.toFixed(1), +a[i].z.toFixed(1), a[i].i, a[i].served ? 1 : 0, a[i].wait > 0 ? 1 : 0]);
    return out;
  };
  /* test hooks (used to drive the shop loop from a test harness) */
  window.__test = {
    grant: function (n) { ECON.E.cash += n; ECON.refresh(); return ECON.E.cash; },
    stock: function (t, q) { ECON.E.stock[t] = (ECON.E.stock[t] || 0) + (q || 1); ECON.place(); return window.__econ(); },
    spawn: function (k) { return !!ECON.spawn(k || 'shop'); },
    hire: function (r) { ECON.hire(r); return window.__econ(); },
    addStock: function (t, q) { return ECON.addStock(t, q); },
    price: function (t, v) { return ECON.setPrice(t, v); },
    dust: function () { return ECON.dustCount(); },
    state: function () { return window.__econ(); }
  };

  function boot() {
    var startEl = document.getElementById('start');
    var goBtn = document.getElementById('go');
    if (GL_FAIL) {
      showFatal('المتصفح ده مش مشغّل الرسوميات (WebGL) فاللعبة مش هتقدر ترسم. افتحها في كروم أو سفاري على الموبايل.');
      return;
    }
    resize();
    if (DEMO_MODE) {
      startEl.classList.add('hide');
      started = true;
      DEMO.build();
      DEMO.apply(0, 0);
      applyCamera();
    } else {
      /* quality toggle on the card */
      var qh = document.getElementById('qhigh'), ql = document.getElementById('qlow');
      var curQ = 'high';
      try { curQ = localStorage.getItem('seif_city_q') || 'high'; } catch (e) { }
      if (qh) qh.className = 'qbtn' + (curQ !== 'low' ? ' on' : '');
      if (ql) ql.className = 'qbtn' + (curQ === 'low' ? ' on' : '');
      if (qh) qh.addEventListener('click', function () { try { localStorage.setItem('seif_city_q', 'high'); } catch (e) { } location.reload(); });
      if (ql) ql.addEventListener('click', function () { try { localStorage.setItem('seif_city_q', 'low'); } catch (e) { } location.reload(); });
      /* the card is live from the first paint: wire the button now, build later */
      goBtn.disabled = true;
      goBtn.textContent = 'بيتحمّل…';
      var ready = false;
      goBtn.addEventListener('click', function () {
        if (!ready) return;
        started = true;
        startEl.classList.add('hide');
        try {
          if (document.documentElement.requestFullscreen) {
            var fp = document.documentElement.requestFullscreen();
            if (fp && fp.catch) fp.catch(function () { });
          }
        } catch (e) { }
        setTimeout(function () { if (hintEl) hintEl.classList.add('gone'); }, 7000);
      });
      requestAnimationFrame(function () {
        setTimeout(function () {
          try {
            load();
            applyCamera();
          } catch (e) {
            showFatal('حصل خطأ وانا بجهّز العالم. اعمل ريفريش ولو اتكرر ابعتلي صورة الشاشة.');
            return;
          }
          ready = true;
          goBtn.disabled = false;
          goBtn.textContent = 'يلا نبدأ';
          setTimeout(function () { if (hintEl) hintEl.classList.add('gone'); }, 12000);
          requestAnimationFrame(frame);
        }, 40);
      });
    }
    window.addEventListener('resize', function () { resize(); });
    window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });
    window.addEventListener('pagehide', save);
    setInterval(function () { if (started && !DEMO_MODE) save(); }, 5000);
    if (DEMO_MODE) requestAnimationFrame(frame);
  }
  boot();
})();
