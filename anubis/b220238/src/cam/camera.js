import * as THREE from 'three';
import { clamp, lerp, damp, angleDelta } from '../core/rng.js';

// Third-person orbit camera with lock-on, trauma shake and a cinematic mode that
// cutscenes drive directly.
export class CameraRig {
  constructor(view, hero) {
    this.view = view;
    this.cam = view.camera;
    this.hero = hero;
    this.yaw = Math.PI;
    this.pitch = 0.18;
    this.dist = 6.4;
    this.targetDist = 6.4;
    this.height = 1.75;
    this.trauma = 0;
    this.cine = null;         // {pos, look, fov, damp}
    this.lerpSpeed = 6;
    this._pos = new THREE.Vector3(0, 3, 16);
    this._look = new THREE.Vector3(0, 1.6, 10);
    this.fovBase = 52;
    this.lockOn = null;
    this.offset = new THREE.Vector3();
    this.enabled = true;
    this.colliders = [];      // {x,z,r} from the chamber, set by main
    this.occluders = [];      // moving bodies the camera should not sit inside
    this.pull = 1;            // 0..1 smoothed occlusion factor
  }
  shake(amount) { this.trauma = Math.min(1.4, this.trauma + amount); }
  setCine(pos, look, fov = 46, snap = false) {
    this.cine = { pos: pos.clone(), look: look.clone(), fov };
    if (snap) { this._pos.copy(pos); this._look.copy(look); this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  }
  clearCine() { this.cine = null; }
  update(dt, input, lockedTarget) {
    this.lockOn = lockedTarget;
    if (this.cine) {
      this._pos.lerp(this.cine.pos, 1 - Math.exp(-this.lerpSpeed * dt));
      this._look.lerp(this.cine.look, 1 - Math.exp(-this.lerpSpeed * dt));
      this.cam.fov = damp(this.cam.fov, this.cine.fov, 4, dt);
      this.cam.updateProjectionMatrix();
      this.cam.position.copy(this._pos);
      this.cam.lookAt(this._look);
      this.applyShake(dt);
      return;
    }
    if (!this.enabled) return;
    // look input
    if (input) {
      this.yaw -= input.look.x * 1.0;
      this.pitch = clamp(this.pitch + input.look.y * 0.8, -0.35, 0.95);
    }
    if (lockedTarget) {
      const t = lockedTarget;
      const dx = t.x - this.hero.root.position.x;
      const dz = t.z - this.hero.root.position.z;
      const want = Math.atan2(dx, dz) + Math.PI;
      this.yaw += angleDelta(this.yaw, want) * Math.min(1, dt * 5);
      this.pitch = damp(this.pitch, 0.12, 3, dt);
      this.targetDist = 8.6;
    } else {
      this.targetDist = 6.2;
    }
    this.dist = damp(this.dist, this.targetDist, 3, dt);
    const h = this.hero.root.position;
    const focus = new THREE.Vector3(h.x, h.y + this.height, h.z);
    const back = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch),
    ).multiplyScalar(this.dist);
    const want = focus.clone().add(back);
    want.y = Math.max(want.y, 0.8);
    // keep the camera inside the chamber
    want.x = clamp(want.x, -15.4, 15.4);
    want.z = clamp(want.z, -21, 21);
    // --- keep the camera out of columns, statues and the boss ---
    const desired = want.clone().sub(focus);
    const len = Math.hypot(desired.x, desired.z);
    if (len > 0.001) {
      const dx = desired.x / len, dz = desired.z / len;
      let allowed = len;
      const test = (cx, cz, r) => {
        const rx = cx - focus.x, rz = cz - focus.z;
        const proj = rx * dx + rz * dz;
        if (proj < 0.4 || proj > len + r) return;
        const perp = Math.abs(rx * dz - rz * dx);
        if (perp >= r) return;
        const back = Math.sqrt(r * r - perp * perp);
        const enter = proj - back;
        if (enter > 0.4 && enter < allowed) allowed = Math.max(1.1, enter - 0.12);
      };
      for (const c of this.colliders) test(c.x, c.z, c.r + 0.3);
      for (const o of this.occluders) test(o.x, o.z, o.r);
      const k = allowed / len;
      this.pull = damp(this.pull, k < 1 ? k : 1, k < this.pull ? 22 : 3.5, dt);
      want.copy(focus).addScaledVector(desired, Math.min(1, this.pull));
      if (allowed < len) want.y = Math.max(focus.y - 0.4, Math.min(want.y, focus.y + 2.2));
    }
    this._pos.lerp(want, 1 - Math.exp(-9 * dt));
    this._look.lerp(focus, 1 - Math.exp(-14 * dt));
    this.cam.position.copy(this._pos);
    this.cam.lookAt(this._look);
    this.cam.fov = damp(this.cam.fov, this.fovBase, 5, dt);
    this.cam.updateProjectionMatrix();
    this.applyShake(dt);
  }
  applyShake(dt) {
    if (this.trauma <= 0.001) return;
    const t = this.trauma;
    const s = t * t;
    const time = performance.now() * 0.001;
    this.cam.position.x += Math.sin(time * 47.3) * s * 0.32;
    this.cam.position.y += Math.sin(time * 61.7) * s * 0.26;
    this.cam.position.z += Math.sin(time * 53.1) * s * 0.22;
    this.cam.rotateZ(Math.sin(time * 39.7) * s * 0.035);
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
  }
}
