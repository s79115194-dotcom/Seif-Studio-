import * as THREE from 'three';

// Tiny verlet strip used for the hero's scarf and the Keeper's kilt flaps.
// Points are pinned to a joint at the top and pushed away from body capsules.
export class ClothStrip {
  constructor({ segments = 8, width = 0.16, length = 0.7, anchor, mat, gravity = -6.5, stiffness = 0.9, wind = 0.6 }) {
    this.n = segments; this.width = width; this.length = length;
    this.anchor = anchor; this.gravity = gravity; this.stiffness = stiffness; this.wind = wind;
    this.p = []; this.prev = []; this.pinned = [];
    const seg = length / (segments - 1);
    for (let i = 0; i < segments; i++) {
      const v = new THREE.Vector3(0, -i * seg, 0);
      this.p.push(v.clone()); this.prev.push(v.clone());
      this.pinned.push(i === 0);
    }
    const geo = new THREE.BufferGeometry();
    const verts = new Float32Array(segments * 2 * 3);
    const idx = [];
    for (let i = 0; i < segments - 1; i++) {
      const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
      idx.push(a, c, b, b, c, d);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    this.geo = geo;
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this._side = new THREE.Vector3(1, 0, 0);
    this._tmp = new THREE.Vector3();
    this._seg = seg;
  }
  update(dt, windDir = new THREE.Vector3(0, 0, 0), colliders = []) {
    const g = this.gravity * dt * dt;
    const a = this.anchor.getWorldPosition(new THREE.Vector3());
    this.p[0].copy(a); this.prev[0].copy(a);
    for (let i = 1; i < this.n; i++) {
      const p = this.p[i], pr = this.prev[i];
      const vx = (p.x - pr.x) * 0.94, vy = (p.y - pr.y) * 0.94, vz = (p.z - pr.z) * 0.94;
      pr.copy(p);
      p.x += vx + windDir.x * this.wind * dt;
      p.y += vy + g;
      p.z += vz + windDir.z * this.wind * dt;
      // body capsule avoidance
      for (const c of colliders) {
        this._tmp.copy(p).sub(c.p);
        const d = this._tmp.length();
        if (d < c.r && d > 0.0001) {
          this._tmp.multiplyScalar(c.r / d);
          p.copy(c.p).add(this._tmp);
        }
      }
    }
    // distance constraints
    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < this.n - 1; i++) {
        const a1 = this.p[i], b1 = this.p[i + 1];
        this._tmp.copy(b1).sub(a1);
        const d = this._tmp.length() || 0.0001;
        const diff = (d - this._seg) / d * 0.5 * this.stiffness;
        if (i > 0) a1.addScaledVector(this._tmp, diff);
        b1.addScaledVector(this._tmp, -diff);
      }
    }
    // build the ribbon
    const pos = this.geo.attributes.position.array;
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i];
      const next = this.p[Math.min(i + 1, this.n - 1)];
      const dir = this._tmp.copy(next).sub(p).normalize();
      const side = this._side.copy(dir).cross(up);
      if (side.lengthSq() < 1e-5) side.set(1, 0, 0);
      side.normalize().multiplyScalar(this.width * (1 - i / this.n * 0.35));
      pos[i * 6] = p.x + side.x; pos[i * 6 + 1] = p.y + side.y; pos[i * 6 + 2] = p.z + side.z;
      pos[i * 6 + 3] = p.x - side.x; pos[i * 6 + 4] = p.y - side.y; pos[i * 6 + 5] = p.z - side.z;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}
