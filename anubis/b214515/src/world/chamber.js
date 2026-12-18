import * as THREE from 'three';
import { Rng, lerp, clamp } from '../core/rng.js';
import { glowSprite, flameSprite, beamTexture, softDot } from '../gfx/textures.js';

const TURQ = new THREE.Color(0x2fd8c6);
const std = (map, o = {}) => new THREE.MeshStandardMaterial(Object.assign(
  { map: map || null, color: 0xffffff, roughness: 0.85, metalness: 0.02 }, o));

export class Chamber {
  constructor(scene, tex, view, seed = 7) {
    this.scene = scene; this.tex = tex; this.view = view; this.rng = new Rng(seed);
    this.group = new THREE.Group(); scene.add(this.group);
    this.colliders = []; this.braziers = []; this.glowPanels = [];
    this.jars = []; this.treasure = []; this.phase = 0; this.time = 0; this.ripple = 0;
    this.lights = {};
    this.W = 32; this.D = 44; this.H = 14;
    this.build();
  }

  build() {
    const T = this.tex, G = this.group, H = this.H;
    // ---------- floor ----------
    const ft = T.granite || T.sandstone;
    if (ft) { ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(8, 11); }
    this.floorMat = std(ft, { roughness: 0.28, metalness: 0.45, color: 0xc8c8cc, envMapIntensity: 1.2 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(this.W, this.D), this.floorMat);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; G.add(floor);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(this.W, this.D),
      std(T.sandstone, { color: 0x4a3f33, roughness: 0.95 }));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = H; G.add(ceil);

    // ---------- walls of painted hieroglyphs ----------
    const panelW = 4, panelH = H * 0.72;
    const mkWallMat = (rx, ry) => {
      const m = std(T.hieroglyph, { color: 0xc9b596, roughness: 0.92 });
      if (T.hieroglyph) {
        const t = T.hieroglyph.clone(); t.needsUpdate = true;
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
        m.map = t; m.emissiveMap = t; m.emissive = TURQ; m.emissiveIntensity = 0;
      }
      return m;
    };
    const run = (len, cx, cz, ry) => {
      const n = Math.round(len / panelW);
      for (let i = 0; i < n; i++) {
        const off = -len / 2 + panelW * (i + 0.5);
        const mat = mkWallMat(0.85, 0.85);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(panelW * 1.01, panelH), mat);
        m.position.set(cx + Math.cos(ry) * off, panelH * 0.5 + 0.6, cz - Math.sin(ry) * off);
        m.rotation.y = ry; m.receiveShadow = true; G.add(m);
        this.glowPanels.push({ mat, center: m.position.clone() });
        const up = new THREE.Mesh(new THREE.PlaneGeometry(panelW * 1.01, H - panelH - 0.6),
          std(T.sandstone, { color: 0x3a3026, roughness: 1 }));
        up.position.set(m.position.x, panelH + 0.6 + (H - panelH - 0.6) / 2, m.position.z);
        up.rotation.y = ry; G.add(up);
      }
      if (T.mural) {
        const mt = T.mural.clone(); mt.needsUpdate = true;
        mt.wrapS = mt.wrapT = THREE.RepeatWrapping; mt.repeat.set(len / 18, 1);
        const band = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.5), std(mt, { color: 0xcbb79a, roughness: 0.95 }));
        band.position.set(cx, panelH + 1.4, cz); band.rotation.y = ry; G.add(band);
      }
    };
    run(this.W, 0, -this.D / 2, 0);
    run(this.W, 0, this.D / 2, Math.PI);
    run(this.D, -this.W / 2, 0, Math.PI / 2);
    run(this.D, this.W / 2, 0, -Math.PI / 2);
    this._buildColumns();
    this._buildDais();
    this._buildProps();
    this._buildLights();
  }

  _buildColumns() {
    const T = this.tex, G = this.group, H = this.H;
    const colMat = std(T.sandstone, { color: 0xa08c6e, roughness: 0.9 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xc9a25c, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.1 });
    this.columns = [];
    const mk = (x, z) => {
      const g = new THREE.Group();
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, 2.2), colMat); plinth.position.y = 0.15; g.add(plinth);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.6, 16), colMat); base.position.y = 0.55; g.add(base);
      const shaftH = H - 3.4;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.8, shaftH, 18, 1), colMat);
      shaft.position.y = 0.85 + shaftH / 2; g.add(shaft);
      for (const y of [1.9, 0.85 + shaftH - 0.3]) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.14, 18), gold);
        band.position.y = y; g.add(band);
      }
      const pts = [];
      for (let i = 0; i <= 9; i++) { const t = i / 9; pts.push(new THREE.Vector2(0.62 + Math.sin(t * Math.PI * 0.9) * 0.6, t * 1.45)); }
      const cap = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), colMat);
      cap.position.y = 0.85 + shaftH; g.add(cap);
      const abacus = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 2.4), colMat);
      abacus.position.y = H - 1.3; g.add(abacus);
      if (T.hieroglyph) {
        const bt = T.hieroglyph.clone(); bt.needsUpdate = true;
        bt.wrapS = bt.wrapT = THREE.RepeatWrapping; bt.repeat.set(1.6, 2.4);
        const bm = std(bt, { color: 0x9d8a6d, roughness: 0.9, emissiveMap: bt, emissive: TURQ, emissiveIntensity: 0 });
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.795, 0.79, 3.0, 18, 1, true), bm);
        band.position.y = 3.8; g.add(band);
        this.glowPanels.push({ mat: bm, center: new THREE.Vector3(x, 3.8, z) });
      }
      g.position.set(x, 0, z);
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      G.add(g); this.colliders.push({ x, z, r: 1.2 });
      return g;
    };
    for (const z of [-12, -4, 4, 12]) this.columns.push(mk(-11, z), mk(11, z));
    for (const z of [-9, 0, 9]) this.columns.push(mk(-19, z), mk(19, z));
  }

  _buildDais() {
    const T = this.tex, G = this.group;
    const stepMat = std(T.sandstone, { color: 0x6f5f49, roughness: 0.85 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xd8b46a, roughness: 0.24, metalness: 0.95, envMapIntensity: 1.2 });
    const dais = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(9.5 - i * 1.3, 0.36, 7.5 - i * 1.1), stepMat);
      s.position.y = 0.18 + i * 0.36; s.receiveShadow = true; s.castShadow = true; dais.add(s);
    }
    dais.position.set(0, 0, -16.5); G.add(dais);
    this.colliders.push({ x: 0, z: -16.5, r: 3.6 });
    const sarc = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ map: T.sandstone, color: 0x24242a, roughness: 0.26, metalness: 0.55, envMapIntensity: 1.0 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 4.4), stone); body.position.y = 1.6; sarc.add(body);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.55, 4.8), stepMat); foot.position.y = 1.22; sarc.add(foot);
    for (const zz of [-2.2, 2.2]) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.12), gold); trim.position.set(0, 1.6, zz); sarc.add(trim);
    }
    const lid = new THREE.Group();
    lid.add(new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.5, 4.6), stone));
    const face = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 2.2), gold); face.position.set(0, 0.33, -0.6); lid.add(face);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.5, 1.25), gold); head.position.set(0, 0.5, -2.2); lid.add(head);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 4), gold);
      ear.position.set(s * 0.26, 0.95, -2.3); ear.rotation.z = s * 0.14; lid.add(ear);
    }
    lid.position.y = 2.3; sarc.add(lid);
    sarc.position.set(0, 0, -16.5);
    sarc.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    G.add(sarc);
    this.sarcophagus = { group: sarc, lid, open: 0 };

    // seal on the back wall
    this.sealMat = new THREE.MeshStandardMaterial({ color: 0x1a1410, emissive: new THREE.Color(0xffca6a), emissiveIntensity: 0.5, roughness: 0.45, metalness: 0.75 });
    const seal = new THREE.Group();
    seal.add(new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.18, 10, 44), this.sealMat));
    const av = new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.0, 0.2), this.sealMat); av.position.y = -0.15; seal.add(av);
    const ah = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.32, 0.2), this.sealMat); ah.position.y = 0.55; seal.add(ah);
    const at = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.17, 8, 24), this.sealMat); at.position.y = 1.5; seal.add(at);
    seal.position.set(0, 8.6, -21.6); G.add(seal);
    this.seal = seal;
  }

  _buildProps() {
    const T = this.tex, G = this.group;
    const stone = std(T.sandstone, { color: 0x8a7860, roughness: 0.92 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xd8b46a, roughness: 0.26, metalness: 0.95, envMapIntensity: 1.2 });
    // guardian statues
    const statue = (x, z, ry, sc = 1) => {
      const g = new THREE.Group();
      const add = (geo, px, py, pz, rz = 0) => {
        const m = new THREE.Mesh(geo, stone); m.position.set(px, py, pz); m.rotation.z = rz; g.add(m); return m;
      };
      add(new THREE.BoxGeometry(2.2, 0.9, 2.6), 0, 0.45, 0);
      add(new THREE.BoxGeometry(1.7, 1.6, 1.9), 0, 1.7, 0);
      add(new THREE.BoxGeometry(1.5, 1.1, 1.5), 0, 1.1, 0.35);
      add(new THREE.BoxGeometry(1.5, 2.1, 0.95), 0, 3.35, 0);
      add(new THREE.BoxGeometry(1.9, 0.55, 0.6), 0, 2.75, 0.35);
      add(new THREE.BoxGeometry(0.8, 1.0, 0.9), 0, 4.85, 0);
      add(new THREE.BoxGeometry(0.42, 0.4, 0.85), 0, 4.7, 0.78);
      for (const s of [-1, 1]) add(new THREE.ConeGeometry(0.17, 0.85, 4), s * 0.28, 5.6, -0.05, s * 0.16);
      const nemes = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.75, 1.05), gold);
      nemes.position.set(0, 4.9, -0.12); g.add(nemes);
      g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(sc);
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      G.add(g); this.colliders.push({ x, z, r: 1.45 * sc });
    };
    statue(-8.5, -19.5, 0.25, 1.05); statue(8.5, -19.5, -0.25, 1.05);
    statue(-13.5, 8.5, 1.2, 0.9); statue(13.5, 8.5, -1.2, 0.9);

    // canopic jars — destructible
    const jarMat = new THREE.MeshStandardMaterial({ color: 0x9c7b4a, roughness: 0.5, metalness: 0.3, envMapIntensity: 0.8 });
    for (const [x, z] of [[-12.5, -14], [12.5, -14], [-13.5, 14.5], [13.5, 14.5]]) {
      const g = new THREE.Group();
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 1.0, 12), stone);
      stand.position.y = 0.5; g.add(stand);
      for (let i = 0; i < 3; i++) {
        const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.55, 12), jarMat);
        jar.position.set((i - 1) * 0.42, 1.28, 0); jar.castShadow = true; g.add(jar);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), jarMat);
        cap.position.set((i - 1) * 0.42, 1.6, 0); g.add(cap);
        this.jars.push({ mesh: jar, cap, alive: true, pos: new THREE.Vector3(x + (i - 1) * 0.42, 1.28, z) });
      }
      g.position.set(x, 0, z); G.add(g);
      this.colliders.push({ x, z, r: 0.8 });
    }
    // treasure piles
    const coin = new THREE.MeshStandardMaterial({ color: 0xd8b46a, roughness: 0.26, metalness: 0.95, envMapIntensity: 1.3 });
    for (const [x, z] of [[-14, -19], [14, -19], [-14.5, 3], [14.5, -3]]) {
      const pile = new THREE.Group();
      for (let i = 0; i < 20; i++) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 8), coin);
        c.position.set(this.rng.range(-0.7, 0.7), this.rng.range(0.02, 0.2), this.rng.range(-0.7, 0.7));
        c.rotation.set(this.rng.range(-0.4, 0.4), this.rng.range(0, 3), this.rng.range(-0.4, 0.4));
        c.castShadow = true; pile.add(c); this.treasure.push({ mesh: c, home: c.position.clone() });
      }
      pile.position.set(x, 0, z); G.add(pile);
    }
    // braziers
    const bronze = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.45, metalness: 0.85, envMapIntensity: 1.0 });
    const flameTex = flameSprite(), glowTex = glowSprite();
    for (const [x, z] of [[-6.5, 6.5], [6.5, 6.5], [-6.5, -6.5], [6.5, -6.5], [-13.5, -10], [13.5, -10]]) {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 2.1, 8), bronze); pole.position.y = 1.05; g.add(pole);
      const bowl = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.05, 0), new THREE.Vector2(0.42, 0.16), new THREE.Vector2(0.5, 0.42), new THREE.Vector2(0.46, 0.44)], 14), bronze);
      bowl.position.y = 2.1; g.add(bowl);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, 0.1, 12), bronze); foot.position.y = 0.05; g.add(foot);
      g.position.set(x, 0, z); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); G.add(g);
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      flame.scale.set(1.6, 2.2, 1); flame.position.set(x, 2.55, z); G.add(flame);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffa04a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      glow.scale.set(5.5, 5.5, 1); glow.position.set(x, 2.5, z); G.add(glow);
      const light = new THREE.PointLight(0xff9440, 0, 10, 2.0); light.position.set(x, 2.8, z); G.add(light);
      this.braziers.push({ x, z, flame, glow, light, lit: 0, target: 0, seed: this.rng.next() * 10 });
      this.colliders.push({ x, z, r: 0.55 });
    }
  }

  _buildLights() {
    const G = this.group, H = this.H, q = this.view.q;
    // ceiling oculus + volumetric shaft
    const oculus = new THREE.Group();
    const hole = new THREE.Mesh(new THREE.CircleGeometry(2.2, 24), new THREE.MeshBasicMaterial({ color: 0x120e08 }));
    hole.rotation.x = Math.PI / 2; hole.position.y = H + 0.02; oculus.add(hole);
    this.shaftMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0.5 }, uColor: { value: new THREE.Color(0xffdda8) } },
      vertexShader: `varying vec3 vN; varying vec3 vView; varying float vY;
        void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0);
          vView = normalize(-mv.xyz); vY = uv.y; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform float uTime, uOpacity; uniform vec3 uColor;
        varying vec3 vN; varying vec3 vView; varying float vY;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        void main(){
          // soft edge: brightest when looking through the middle of the cone
          float rim = pow(abs(dot(normalize(vN), normalize(vView))), 1.6);
          float fall = smoothstep(0.0, 0.35, vY) * smoothstep(1.0, 0.55, vY);
          float flick = 0.9 + 0.1 * sin(uTime * 0.8 + vY * 9.0);
          float dust = 0.82 + 0.18 * hash(floor(vY * 60.0) + floor(uTime * 1.5));
          float a = rim * fall * uOpacity * flick * dust;
          gl_FragColor = vec4(uColor, a);
        }`,
    });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 5.4, H, 24, 1, true), this.shaftMat);
    shaft.position.y = H / 2; oculus.add(shaft);
    oculus.position.set(0, 0, -6); G.add(oculus);
    this.shaft = shaft;

    const spot = new THREE.SpotLight(0xffe0b0, 110, 46, 0.42, 0.55, 1.0);
    spot.position.set(0, H + 2, -6); spot.target.position.set(0, 0, -6);
    if (q.shadows > 0) {
      spot.castShadow = true;
      spot.shadow.mapSize.set(q.shadowSize, q.shadowSize);
      spot.shadow.bias = -0.0009;
      spot.shadow.camera.near = 1; spot.shadow.camera.far = 36;
    }
    G.add(spot); G.add(spot.target);
    this.lights.oculus = spot;
    this.lights.hemi = new THREE.HemisphereLight(0x2b3a48, 0x120e0a, 0.85); G.add(this.lights.hemi);
    this.lights.ambient = new THREE.AmbientLight(0x2a2118, 0.40); G.add(this.lights.ambient);

    // dust motes drifting in the shaft
    this.dustCount = q.dust;
    const dg = new THREE.BufferGeometry();
    const dp = new Float32Array(this.dustCount * 3);
    this.dustSeed = new Float32Array(this.dustCount);
    for (let i = 0; i < this.dustCount; i++) {
      const a = this.rng.range(0, Math.PI * 2), r = Math.sqrt(this.rng.next()) * 4.4;
      dp[i * 3] = Math.cos(a) * r; dp[i * 3 + 1] = this.rng.range(0, H); dp[i * 3 + 2] = -6 + Math.sin(a) * r;
      this.dustSeed[i] = this.rng.range(0, 100);
    }
    dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    this.dustGeo = dg;
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({
      map: softDot(32), color: 0xffe8c0, size: 0.075, transparent: true, opacity: 0.5,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    }));
    G.add(this.dust);

    // sand trickles from the ceiling
    this.sandSpots = [];
    for (let i = 0; i < 4; i++) this.sandSpots.push({ x: this.rng.range(-10, 10), z: this.rng.range(-14, 12), s: this.rng.range(0, 100) });
  }

  igniteBrazier(i, on = true) { if (this.braziers[i]) this.braziers[i].target = on ? 1 : 0; }
  igniteAll(on = true) { this.braziers.forEach((b) => (b.target = on ? 1 : 0)); }
  setPhase(p) { this.phase = p; }
  pulse(amount = 1) { this.ripple = Math.min(2.2, this.ripple + amount); }

  waveGlow(progress) {
    const o = new THREE.Vector3(0, 6, -16.5);
    for (const p of this.glowPanels) {
      const d = p.center.distanceTo(o);
      const local = clamp((progress * 55 - d) / 9, 0, 1);
      p.mat.emissiveIntensity = local * 2.4;
    }
  }

  update(dt, t) {
    this.time = t;
    for (const b of this.braziers) {
      b.lit = lerp(b.lit, b.target, 1 - Math.exp(-2.4 * dt));
      const flick = 0.82 + 0.18 * Math.sin(t * 9 + b.seed) + 0.1 * Math.sin(t * 23.3 + b.seed * 3);
      b.flame.material.opacity = b.lit * flick;
      b.glow.material.opacity = b.lit * 0.4 * flick;
      const s = 1 + 0.09 * Math.sin(t * 13 + b.seed);
      b.flame.scale.set(1.6 * s, 2.2 * (0.9 + 0.2 * flick), 1);
      b.light.intensity = b.lit * 6.0 * flick;
    }
    this.shaftMat.uniforms.uTime.value = t;
    this.ripple = Math.max(0, this.ripple - dt * 1.6);
    if (this.shaftMat) this.shaftMat.uniforms.uOpacity.value = lerp(this.shaftMat.uniforms.uOpacity.value, this.phase > 0.5 ? 0.12 : 0.42, dt * 0.8);
    // dust drift
    const pos = this.dustGeo.attributes.position;
    for (let i = 0; i < this.dustCount; i++) {
      const s = this.dustSeed[i];
      pos.array[i * 3] += Math.sin(t * 0.35 + s) * 0.0016;
      pos.array[i * 3 + 1] += (0.05 + Math.sin(s) * 0.02) * dt * 0.6;
      pos.array[i * 3 + 2] += Math.cos(t * 0.28 + s * 1.7) * 0.0016;
      if (pos.array[i * 3 + 1] > this.H) pos.array[i * 3 + 1] = 0.1;
    }
    pos.needsUpdate = true;
    // seal pulses slowly
    if (this.sealMat) this.sealMat.emissiveIntensity = 0.35 + 0.15 * Math.sin(t * 1.2) + this.phase * 1.6;
  }

  // Break a jar near a point; returns true if something broke.
  breakJars(pos, radius = 1.6, onShatter) {
    let hit = false;
    for (const j of this.jars) {
      if (!j.alive) continue;
      if (j.pos.distanceTo(pos) < radius) {
        j.alive = false; j.mesh.visible = false; if (j.cap) j.cap.visible = false;
        hit = true;
        onShatter && onShatter(j.pos.clone());
      }
    }
    return hit;
  }
  scatterTreasure(pos, radius = 2.2, onScatter) {
    for (const c of this.treasure) {
      if (c.scattered) continue;
      const p = c.mesh.getWorldPosition(new THREE.Vector3());
      if (p.distanceTo(pos) < radius) {
        c.scattered = true;
        onScatter && onScatter(c.mesh, p);
      }
    }
  }
  openSarcophagus(t) {
    const s = this.sarcophagus;
    s.open = clamp(t, 0, 1);
    s.lid.position.y = s.baseY !== undefined ? 2.3 + s.open * 1.2 : 2.3 + s.open * 1.2;
    s.lid.position.z = s.open * 0.9;
    s.lid.rotation.x = -s.open * 0.22;
  }
}
