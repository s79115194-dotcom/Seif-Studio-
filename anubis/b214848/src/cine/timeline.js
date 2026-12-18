import * as THREE from 'three';
import { clamp, lerp, easeInOut } from '../core/rng.js';

// A tiny cutscene runner: timed cues, camera keys with eased interpolation,
// subtitles and title cards. Deterministic — the same cues every run.
export class Timeline {
  constructor(ctx) {
    this.ctx = ctx;              // {camera, hud, audio, chamber, hero, boss, post, view, vfx}
    this.t = 0;
    this.cues = [];
    this.camKeys = [];
    this.done = false;
    this.duration = 0;
    this.paused = false;
  }
  at(t, fn) { this.cues.push({ t, fn, fired: false }); this.duration = Math.max(this.duration, t); return this; }
  cam(t, pos, look, fov = 46, speed = 2.2) {
    this.camKeys.push({ t, pos: new THREE.Vector3(...pos), look: new THREE.Vector3(...look), fov, speed });
    this.duration = Math.max(this.duration, t);
    return this;
  }
  end(t) { this.duration = Math.max(this.duration, t); return this; }
  update(dt) {
    if (this.paused || this.done) return;
    this.t += dt;
    for (const c of this.cues) {
      if (!c.fired && this.t >= c.t) { c.fired = true; try { c.fn(this.t); } catch (e) { console.error('cue error', e); } }
    }
    // camera: interpolate between the surrounding keys
    let prev = null, next = null;
    for (const k of this.camKeys) {
      if (k.t <= this.t) prev = k;
      if (k.t > this.t && !next) next = k;
    }
    if (prev) {
      const cam = this.ctx.camera;
      if (next) {
        const span = Math.max(0.001, next.t - prev.t);
        const k = easeInOut(clamp((this.t - prev.t) / span, 0, 1));
        const p = prev.pos.clone().lerp(next.pos, k);
        const l = prev.look.clone().lerp(next.look, k);
        const f = lerp(prev.fov, next.fov, k);
        cam.lerpSpeed = lerp(prev.speed, next.speed, k);
        cam.setCine(p, l, f);
      } else {
        cam.setCine(prev.pos, prev.look, prev.fov);
      }
    }
    if (this.onUpdate) this.onUpdate(this.t, dt);
    if (this.t >= this.duration) this.done = true;
  }
}
