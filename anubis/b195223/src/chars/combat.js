import * as THREE from 'three';
import { clamp, angleDelta, lerp } from '../core/rng.js';

// Hit resolution for both fighters: arcs, i-frames, perfect dodges, hit-stop and
// the way the room reacts to heavy blows.
export class Combat {
  constructor({ hero, boss, vfx, camera, chamber, audio, hud, view, on }) {
    Object.assign(this, { hero, boss, vfx, camera, chamber, audio, hud, view });
    this.on = on || (() => {});
    this.swingId = 0;
    this.lastSwing = -1;
    this.pending = [];
    this.time = 0;
    this.hitStop = 0;
    this.perfect = 0;
    this.bossHitFlash = 0;
    this.trailL = null;
  }

  inArc(attacker, target, info) {
    const to = new THREE.Vector3().subVectors(target, info.pos); to.y = 0;
    const d = to.length();
    if (d > info.radius) return false;
    if (info.arc >= Math.PI * 1.9) return true;
    const ang = Math.abs(angleDelta(Math.atan2(info.dir.x, info.dir.z), Math.atan2(to.x, to.z)));
    return ang < info.arc * 0.5 || d < 1.1;
  }

  update(dt, t) {
    this.time = t;
    if (this.hitStop > 0) { this.hitStop = Math.max(0, this.hitStop - dt); }
    if (this.perfect > 0) this.perfect = Math.max(0, this.perfect - dt);

    // ---- hero swings at the boss ----
    const info = this.hero.getAttackInfo();
    if (info) {
      const id = Math.floor((this.hero.stateT * 60) / 12) + (this.hero.state === 'heavy' ? 100 : 0);
      const key = this.hero.state + (this.hero.comboIndex || 0) + Math.floor(this.hero.stateT * 60);
      if (!this._swung) this._swung = {};
      const swingKey = this.hero.state + ':' + (this.hero.comboIndex || 0) + ':' + Math.floor(this.hero.stateT / 0.18);
      if (!this._swung[swingKey]) {
        this._swung[swingKey] = true;
        const bossPos = this.boss.root.position.clone().setY(1.6);
        if (!this.boss.dormant && !this.boss.dead && this.inArc(this.hero, bossPos, info)) {
          const dmg = info.damage * (0.9 + Math.random() * 0.2);
          this.boss.takeDamage(dmg, info.tip, info.type === 'heavy');
          this.vfx.sparks(info.tip, info.dir, info.type === 'heavy' ? 46 : 26);
          this.vfx.embers(info.tip, 8, 0.3);
          this.camera.shake(info.type === 'heavy' ? 0.55 : 0.3);
          this.hitStop = info.type === 'heavy' ? 0.09 : 0.05;
          this.on('hit', { heavy: info.type === 'heavy', dmg, pos: info.tip });
          this.audio.hit(info.type === 'heavy');
          if (info.type === 'heavy') {
            this.chamber.pulse(1.2);
            this.vfx.dustPuff(info.tip, 16, 1.1);
            this.chamber.breakJars(info.tip, 2.2, (p) => {
              this.vfx.dustPuff(p, 22, 0.7, 0xb99a6a);
              this.audio.shatter();
              this.on('jarBroken', { pos: p });
            });
            this.chamber.scatterTreasure(info.tip, 2.6, (mesh) => {
              this.vfx.sparks(mesh.getWorldPosition(new THREE.Vector3()), new THREE.Vector3(0, 1, 0), 6, 0xffd070);
            });
          }
        }
      }
    } else {
      this._swung = {};
    }

    // ---- scheduled boss damage ----
    for (const p of this.pending) {
      p.t += dt;
      if (p.kind === 'ring') {
        p.r = lerp(1.5, p.maxR, clamp(p.t / p.dur, 0, 1));
        p.mesh && (p.mesh.scale.setScalar(p.r / 8));
        const d = Math.hypot(this.hero.root.position.x - p.pos.x, this.hero.root.position.z - p.pos.z);
        if (!p.hit && d < p.r && d > p.r - 1.6 && p.t > 0.12) { p.hit = true; this.hitHero(p.damage, p.pos, p.name); }
      }
      if (p.t >= p.dur) p.done = true;
    }
    this.pending = this.pending.filter((p) => !p.done);
  }

  bossStrike(ev) {
    const { name, mv, pos, dir } = ev;
    const heroPos = this.hero.root.position.clone().setY(1.6);
    if (name === 'shockwave' || name === 'leap') {
      const ring = this.vfx.ring(pos, { color: name === 'leap' ? 0xffc070 : 0xff8a40, maxR: mv.range, dur: 0.75, thickness: 0.6 });
      this.pending.push({ kind: 'ring', t: 0, dur: 0.75, maxR: mv.range, damage: mv.dmg, pos, name, mesh: ring.mesh, r: 1.5 });
      this.camera.shake(0.7);
      this.vfx.dustPuff(pos, 34, 1.6);
      this.chamber.pulse(1.6);
      this.audio.slam(true);
      return;
    }
    if (name === 'scarabs') {
      this.vfx.throwScarabs(pos.clone().setY(2.0), this.hero.root.position.clone(), (hitPos) => {
        this.hitHero(mv.dmg * 0.8, hitPos, name);
        this.vfx.dustPuff(hitPos, 14, 0.5, 0x2a3a38);
        this.audio.scarabBurst();
      });
      this.audio.scarabBurst();
      return;
    }
    // melee: an arc in front of him
    const info = { pos, dir, radius: mv.range * 0.8, arc: mv.arc, damage: mv.dmg };
    this.audio.swing(true);
    if (this.inArc(this.boss, heroPos, info)) this.hitHero(mv.dmg, pos, name);
    // weapon trail
    const tr = this.vfx.addTrail(this.boss.bladeTip, this.boss.bladeMid, 0xffd08a, 0.28);
  }

  hitHero(dmg, fromPos, name) {
    // perfect dodge: rolling through the blow
    if (this.hero.iframes > 0 && this.hero.state === 'roll') {
      this.perfect = 0.55;
      this.on('perfectDodge', { pos: this.hero.root.position.clone() });
      this.vfx.sparks(this.hero.root.position.clone().setY(1.1), new THREE.Vector3(0, 1, 0), 30, 0xffe9a8);
      this.camera.shake(0.25);
      this.audio.perfectDodge();
      return;
    }
    const res = this.hero.takeHit(dmg, fromPos, this.hero.blocking);
    if (res.ignored) return;
    if (res.blocked) {
      this.vfx.sparks(this.hero.root.position.clone().setY(1.2), new THREE.Vector3(0, 1, 0), 18, 0xbfe0ff);
      this.camera.shake(0.35);
      this.audio.block();
      this.hitStop = 0.05;
    } else {
      this.camera.shake(0.6);
      this.vfx.sparks(this.hero.root.position.clone().setY(1.2), new THREE.Vector3(0, 1, 0), 22, 0xff8a6a);
      this.audio.hurt();
      this.hitStop = 0.07;
      this.on('heroHit', { dmg });
    }
  }
}
