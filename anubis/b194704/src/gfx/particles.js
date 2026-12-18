import * as THREE from 'three';
import { Rng } from '../core/rng.js';

// One pooled point-sprite system used for dust, embers, sparks, sand and scarabs.
export class ParticleSystem {
  constructor({ capacity = 1000, texture, size = 0.12, color = 0xffffff, blending = THREE.AdditiveBlending, opacity = 1 }) {
    this.capacity = capacity;
    this.alive = 0;
    this.pos = new Float32Array(capacity * 3);
    this.col = new Float32Array(capacity * 3);
    this.siz = new Float32Array(capacity);
    this.alp = new Float32Array(capacity);
    this.vel = new Float32Array(capacity * 3);
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.grav = new Float32Array(capacity);
    this.drag = new Float32Array(capacity);
    this.grow = new Float32Array(capacity);
    this.baseSize = new Float32Array(capacity);
    this.rng = new Rng(1337);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    this.geo.setAttribute('aSize', new THREE.BufferAttribute(this.siz, 1));
    this.geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alp, 1));
    this.geo.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: texture }, uPixel: { value: 1 }, uOpacity: { value: opacity } },
      transparent: true, depthWrite: false, blending,
      vertexShader: /* glsl */`
        attribute vec3 aColor; attribute float aSize; attribute float aAlpha;
        varying vec3 vColor; varying float vAlpha;
        uniform float uPixel;
        void main(){
          vColor = aColor; vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixel * (300.0 / max(-mv.z, 0.1));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uMap; uniform float uOpacity;
        varying vec3 vColor; varying float vAlpha;
        void main(){
          vec4 t = texture2D(uMap, gl_PointCoord);
          if (t.a < 0.01) discard;
          gl_FragColor = vec4(vColor * t.rgb, t.a * vAlpha * uOpacity);
        }`,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    this.color = new THREE.Color(color);
    this._tmp = new THREE.Color();
  }
  spawn(o) {
    if (this.alive >= this.capacity) return null;
    const i = this.alive++;
    const r = o.rng || this.rng;
    this.pos[i * 3] = o.x; this.pos[i * 3 + 1] = o.y; this.pos[i * 3 + 2] = o.z;
    this.vel[i * 3] = o.vx || 0; this.vel[i * 3 + 1] = o.vy || 0; this.vel[i * 3 + 2] = o.vz || 0;
    const c = this._tmp.set(o.color !== undefined ? o.color : this.color);
    this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
    this.baseSize[i] = o.size !== undefined ? o.size : 0.12;
    this.siz[i] = this.baseSize[i];
    this.alp[i] = o.alpha !== undefined ? o.alpha : 1;
    this.life[i] = 0;
    this.maxLife[i] = o.life || 1;
    this.grav[i] = o.gravity !== undefined ? o.gravity : 0;
    this.drag[i] = o.drag !== undefined ? o.drag : 0.6;
    this.grow[i] = o.grow || 0;
    return i;
  }
  burst(n, o) { for (let k = 0; k < n; k++) this.spawn(typeof o === 'function' ? o(k) : o); }
  update(dt) {
    let i = 0;
    while (i < this.alive) {
      this.life[i] += dt;
      const t = this.life[i] / this.maxLife[i];
      if (t >= 1) { this._kill(i); continue; }
      const d = Math.exp(-this.drag[i] * dt);
      this.vel[i * 3] *= d; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d - this.grav[i] * dt; this.vel[i * 3 + 2] *= d;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.siz[i] = this.baseSize[i] * (1 + this.grow[i] * t);
      this.alp[i] = Math.sin(Math.min(1, t * 1.0) * Math.PI) * (1 - t * 0.25);
      i++;
    }
    this.geo.setDrawRange(0, this.alive);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
  }
  _kill(i) {
    const last = --this.alive;
    if (i === last) return;
    const copy3 = (arr) => { arr[i * 3] = arr[last * 3]; arr[i * 3 + 1] = arr[last * 3 + 1]; arr[i * 3 + 2] = arr[last * 3 + 2]; };
    copy3(this.pos); copy3(this.vel); copy3(this.col);
    this.siz[i] = this.siz[last]; this.alp[i] = this.alp[last]; this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last]; this.grav[i] = this.grav[last]; this.drag[i] = this.drag[last];
    this.grow[i] = this.grow[last]; this.baseSize[i] = this.baseSize[last];
  }
  clear() { this.alive = 0; this.geo.setDrawRange(0, 0); }
}
