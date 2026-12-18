import * as THREE from 'three';
import { ParticleSystem } from './particles.js';
import { sparkSprite, glowSprite, ringTexture, softDot, scarabSprite } from './textures.js';
import { Rng, clamp, lerp } from '../core/rng.js';

export class VFX {
  constructor(scene, view, chamber) {
    this.scene = scene; this.view = view; this.chamber = chamber;
    this.rng = new Rng(99);
    const q = view.q.particles;
    this.sparkP = new ParticleSystem({ capacity: Math.round(900 * q) + 200, texture: sparkSprite(), size: 0.09, blending: THREE.AdditiveBlending });
    this.emberP = new ParticleSystem({ capacity: Math.round(700 * q) + 150, texture: glowSprite(), size: 0.12, blending: THREE.AdditiveBlending });
    this.sand = new ParticleSystem({ capacity: Math.round(1400 * q) + 300, texture: softDot(32), size: 0.09, color: 0xc9a86a, blending: THREE.NormalBlending, opacity: 0.9 });
    this.dust = new ParticleSystem({ capacity: Math.round(500 * q) + 100, texture: softDot(48), size: 0.5, color: 0x8a7350, blending: THREE.NormalBlending, opacity: 0.25 });
    this.scarabP = new ParticleSystem({ capacity: 220, texture: scarabSprite(), size: 0.22, color: 0xffffff, blending: THREE.NormalBlending });
    for (const p of [this.sparkP, this.emberP, this.sand, this.dust, this.scarabP]) scene.add(p.points);
    this.rings = [];
    this.trails = [];
    this.timers = [];
    this.scarabs = [];
    this.ringTex = ringTexture();
  }

  sparks(pos, dir, n = 26, color = 0xffd08a) {
    for (let i = 0; i < n; i++) {
      const d = dir ? dir.clone() : new THREE.Vector3(0, 1, 0);
      const v = d.clone().multiplyScalar(this.rng.range(2, 9))
        .add(new THREE.Vector3(this.rng.range(-3, 3), this.rng.range(0.5, 5), this.rng.range(-3, 3)));
      this.sparkP.spawn({
        x: pos.x, y: pos.y, z: pos.z, vx: v.x, vy: v.y, vz: v.z,
        life: this.rng.range(0.22, 0.6), size: this.rng.range(0.05, 0.14),
        color, gravity: 9, drag: 1.4, rng: this.rng,
      });
    }
  }
  embers(pos, n = 12, spread = 0.6) {
    for (let i = 0; i < n; i++) {
      this.emberP.spawn({
        x: pos.x + this.rng.range(-spread, spread), y: pos.y + this.rng.range(-0.2, 0.4), z: pos.z + this.rng.range(-spread, spread),
        vx: this.rng.range(-0.6, 0.6), vy: this.rng.range(0.5, 2.2), vz: this.rng.range(-0.6, 0.6),
        life: this.rng.range(0.8, 2.2), size: this.rng.range(0.04, 0.1),
        color: 0xffa040, gravity: -0.6, drag: 0.7, rng: this.rng,
      });
    }
  }
  dustPuff(pos, n = 18, spread = 0.8, color = 0x9a8058) {
    for (let i = 0; i < n; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const r = this.rng.range(0, spread);
      this.dust.spawn({
        x: pos.x + Math.cos(a) * r, y: pos.y + this.rng.range(0, 0.4), z: pos.z + Math.sin(a) * r,
        vx: Math.cos(a) * this.rng.range(0.6, 2.4), vy: this.rng.range(0.3, 1.4), vz: Math.sin(a) * this.rng.range(0.6, 2.4),
        life: this.rng.range(0.8, 1.8), size: this.rng.range(0.4, 1.1), color,
        gravity: -0.3, drag: 1.6, grow: 1.6, rng: this.rng,
      });
    }
  }
  // sand trickles + embers above braziers, called every frame
  ambient(dt, chamber) {
    for (const s of chamber.sandSpots) {
      if (this.rng.next() < 0.55) {
        this.sand.spawn({
          x: s.x + this.rng.range(-0.05, 0.05), y: chamber.H - 0.2, z: s.z + this.rng.range(-0.05, 0.05),
          vx: this.rng.range(-0.15, 0.15), vy: -0.4, vz: this.rng.range(-0.15, 0.15),
          life: 2.6, size: this.rng.range(0.04, 0.09), gravity: 1.6, drag: 0.2, rng: this.rng,
        });
      }
    }
    for (const b of chamber.braziers) {
      if (b.lit > 0.4 && this.rng.next() < 0.3) this.embers(new THREE.Vector3(b.x, 2.7, b.z), 1, 0.25);
    }
  }

  // ---- weapon trail ----
  addTrail(objA, objB, color = 0xffe0a0, life = 0.18) {
    const N = 10;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 2 * 3);
    const alpha = new Float32Array(N * 2);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
    const idx = [];
    for (let i = 0; i < N - 1; i++) {
      const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
      idx.push(a, c, b, b, c, d);
    }
    geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 } },
      vertexShader: 'attribute float aAlpha; varying float vA; void main(){ vA=aAlpha; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} ',
      fragmentShader: 'uniform vec3 uColor; uniform float uOpacity; varying float vA; void main(){ gl_FragColor=vec4(uColor, vA*uOpacity); }',
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    const trail = { mesh, geo, mat, a: objA, b: objB, N, life, t: 0, history: [], active: true, color: new THREE.Color(color) };
    this.trails.push(trail);
    return trail;
  }
  updateTrails(dt) {
    for (const tr of this.trails) {
      tr.t += dt;
      const pa = tr.a.getWorldPosition(new THREE.Vector3());
      const pb = tr.b.getWorldPosition(new THREE.Vector3());
      tr.history.unshift({ a: pa.clone(), b: pb.clone() });
      if (tr.history.length > tr.N) tr.history.pop();
      const pos = tr.geo.attributes.position.array;
      const al = tr.geo.attributes.aAlpha.array;
      for (let i = 0; i < tr.N; i++) {
        const h = tr.history[Math.min(i, tr.history.length - 1)] || { a: pa, b: pb };
        pos[i * 6] = h.a.x; pos[i * 6 + 1] = h.a.y; pos[i * 6 + 2] = h.a.z;
        pos[i * 6 + 3] = h.b.x; pos[i * 6 + 4] = h.b.y; pos[i * 6 + 5] = h.b.z;
        const f = 1 - i / tr.N;
        al[i * 2] = f * f; al[i * 2 + 1] = f * f;
      }
      tr.geo.attributes.position.needsUpdate = true;
      tr.geo.attributes.aAlpha.needsUpdate = true;
      const fade = tr.life > 0 ? clamp(1 - tr.t / tr.life, 0, 1) : 1;
      tr.mat.uniforms.uOpacity.value = fade;
      if (fade <= 0) { this.scene.remove(tr.mesh); tr.geo.dispose(); tr.mat.dispose(); tr.active = false; }
    }
    this.trails = this.trails.filter((t) => t.active);
  }

  // ---- expanding ground ring (shockwaves, dust from the sceptre slam) ----
  ring(pos, { color = 0xffb060, maxR = 8, dur = 1.2, y = 0.03, thickness = 0.5 } = {}) {
    const geo = new THREE.RingGeometry(0.9, 1.0, 64, 1);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2; m.position.set(pos.x, y, pos.z);
    this.scene.add(m);
    const r = { mesh: m, mat, geo, t: 0, dur, maxR };
    this.rings.push(r);
    return r;
  }
  updateRings(dt) {
    for (const r of this.rings) {
      r.t += dt;
      const k = clamp(r.t / r.dur, 0, 1);
      const s = lerp(0.6, r.maxR, Math.pow(k, 0.6));
      r.mesh.scale.set(s, s, s);
      r.mat.opacity = (1 - k) * 0.85;
      if (k >= 1) { this.scene.remove(r.mesh); r.geo.dispose(); r.mat.dispose(); r.dead = true; }
    }
    this.rings = this.rings.filter((r) => !r.dead);
  }
  // telegraphed warning decal for phase-2 ground attacks
  warning(pos, radius = 5, dur = 1.1) {
    const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
    const mat = new THREE.MeshBasicMaterial({ map: this.ringTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xff7040 });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2; m.position.set(pos.x, 0.04, pos.z);
    this.scene.add(m);
    const t0 = performance.now();
    const o = { mesh: m, mat, geo, t: 0, dur };
    this.rings.push(o);
    return o;
  }

  // ---- boss death: sand sampled from his own surface ----
  sandShatter(rootObj, count = 2600) {
    const pts = [];
    rootObj.updateMatrixWorld(true);
    rootObj.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      const g = o.geometry;
      const posAttr = g.attributes.position;
      if (!posAttr) return;
      const step = Math.max(1, Math.floor(posAttr.count / 60));
      for (let i = 0; i < posAttr.count; i += step) {
        const v = new THREE.Vector3().fromBufferAttribute(posAttr, i);
        v.applyMatrix4(o.matrixWorld);
        pts.push(v);
        if (pts.length > count) return;
      }
    });
    const ps = new ParticleSystem({ capacity: Math.min(count, pts.length), texture: softDot(32), size: 0.11, color: 0xcaa96c, blending: THREE.NormalBlending, opacity: 0.95 });
    this.scene.add(ps.points);
    for (const p of pts) {
      const dir = new THREE.Vector3(p.x, p.y - 1.4, p.z).normalize();
      ps.spawn({
        x: p.x, y: p.y, z: p.z,
        vx: dir.x * this.rng.range(0.4, 3.0) + this.rng.range(-1, 1),
        vy: this.rng.range(0.4, 3.4),
        vz: dir.z * this.rng.range(0.4, 3.0) + this.rng.range(-1, 1),
        life: this.rng.range(1.6, 3.6), size: this.rng.range(0.05, 0.16),
        color: this.rng.next() < 0.15 ? 0xe8d29a : 0xbfa070,
        gravity: 1.6, drag: 0.5, rng: this.rng,
      });
    }
    return ps;
  }

  // ---- scarab swarm thrown by the Keeper ----
  throwScarabs(from, to, onHit) {
    const n = 26;
    const swarm = { pts: [], t: 0, dur: 1.5, onHit, done: false };
    for (let i = 0; i < n; i++) {
      swarm.pts.push({
        p: from.clone().add(new THREE.Vector3(this.rng.range(-0.6, 0.6), this.rng.range(0, 1), this.rng.range(-0.6, 0.6))),
        v: new THREE.Vector3(), phase: this.rng.range(0, 6.28), speed: this.rng.range(0.85, 1.15),
      });
    }
    swarm.target = to.clone();
    this.scarabs.push(swarm);
    return swarm;
  }
  updateScarabs(dt) {
    for (const s of this.scarabs) {
      s.t += dt;
      const k = clamp(s.t / s.dur, 0, 1);
      for (const pt of s.pts) {
        const target = s.target.clone();
        target.y = 1.0;
        const dir = target.clone().sub(pt.p).normalize();
        const wobble = new THREE.Vector3(Math.sin(s.t * 9 + pt.phase), Math.cos(s.t * 7 + pt.phase), Math.sin(s.t * 11 + pt.phase)).multiplyScalar(1.6);
        pt.v.lerp(dir.multiplyScalar(11 * pt.speed).add(wobble), 0.14);
        pt.p.addScaledVector(pt.v, dt);
      }
      if (k >= 1 && !s.done) { s.done = true; s.onHit && s.onHit(s.target); }
    }
    this.scarabs = this.scarabs.filter((s) => !s.done);
  }

  update(dt) {
    this.sparkP.update(dt); this.emberP.update(dt); this.sand.update(dt); this.dust.update(dt); this.scarabP.update(dt);
    this.updateTrails(dt); this.updateRings(dt); this.updateScarabs(dt);
  }
}
