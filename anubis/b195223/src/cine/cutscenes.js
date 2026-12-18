import * as THREE from 'three';
import { Timeline } from './timeline.js';
import { clamp, lerp } from '../core/rng.js';

function card(html, cls = '') {
  const d = document.createElement('div');
  d.className = 'cine-card ' + cls;
  d.innerHTML = html;
  d.style.cssText = `position:absolute;inset-inline:0;top:38%;text-align:center;z-index:7;
    font-family:var(--f-ar);color:#f4e2b0;pointer-events:none;opacity:0;transition:opacity 1.2s,transform 1.6s;
    text-shadow:0 0 30px rgba(216,180,106,.6),0 4px 20px #000;transform:translateY(10px)`;
  document.getElementById('ui').appendChild(d);
  requestAnimationFrame(() => { d.style.opacity = 1; d.style.transform = 'none'; });
  return d;
}
function goldText(text, size = 'clamp(30px,7vw,64px)') {
  return `<div style="font-size:${size};line-height:1.2;background:linear-gradient(178deg,#fff3cd,#e7c47c 30%,#a97f37 55%,#f6e4b2 72%,#8a6a30);
    -webkit-background-clip:text;background-clip:text;color:transparent">${text}</div>`;
}

export class Cutscene {
  constructor(name, ctx) {
    this.name = name; this.ctx = ctx;
    this.tl = new Timeline(ctx);
    this.cards = [];
    this.script = null;
    this.t = 0;
    this.walkInput = { move: { x: 0, y: 0 }, held: {}, look: { x: 0, y: 0 }, consume: () => false };
    this.finished = false;
    this.build();
    this.tl.onUpdate = (t, dt) => { this.t = t; if (this.script) this.script(t, dt); };
  }
  showCard(text, sub, at, dur) {
    this.tl.at(at, () => {
      const c = card(goldText(text) + (sub ? `<div style="font-size:13px;letter-spacing:.5em;color:rgba(216,180,106,.7);margin-top:8px;direction:ltr">${sub}</div>` : ''));
      this.cards.push(c);
      setTimeout(() => { c.style.opacity = 0; setTimeout(() => c.remove(), 1300); }, dur * 1000);
    });
  }
  build() {}
  update(dt) {
    this.tl.update(dt);
    if (this.tl.done && !this.finished) { this.finished = true; this.onDone && this.onDone(); }
  }
  cleanup() { this.cards.forEach((c) => c.remove()); this.cards = []; this.ctx.camera.clearCine(); }
}

// ---------------- INTRO ----------------
export class IntroCutscene extends Cutscene {
  build() {
    const { camera, hud, audio, chamber, hero, boss, vfx, post, i18n } = this.ctx;
    const T = this.tl;
    hud.letterbox(true);
    hud.fadeTo(1, 100);
    hero.root.position.set(0, 0, 17.5); hero.facing = Math.PI; hero.root.rotation.y = Math.PI;
    boss.dormant = true;
    chamber.igniteAll(false);
    post.params.phase = 0;

    T.at(0.1, () => { hud.fadeTo(0, 2600); audio.startMusic(1); });
    T.at(0.2, () => { hero.state = 'idle'; });
    T.cam(0.2, [0, 1.55, 20.5], [0, 1.5, 10], 44, 1.2);
    T.cam(6.0, [3.2, 2.2, 15.5], [0, 1.7, 8], 46, 2.0);
    T.at(2.0, () => { this.walkInput.move.y = 1; });
    T.at(9.0, () => { this.walkInput.move.y = 0; });
    T.at(9.2, () => hud.subtitle(i18n.t('sub_1'), 4.5));
    // braziers ignite one after another down the hall
    const order = [0, 1, 2, 3, 4, 5];
    order.forEach((idx, i) => {
      T.at(10 + i * 1.15, () => { chamber.igniteBrazier(idx, true); audio.ignite(); vfx.embers(new THREE.Vector3(chamber.braziers[idx].x, 2.7, chamber.braziers[idx].z), 20, 0.5); });
      T.at(10 + i * 1.15, () => camera.shake(0.12));
    });
    T.cam(11.0, [-6.5, 3.2, 8], [-2, 3.4, -14], 48, 1.6);
    T.cam(17.0, [-2.5, 1.2, -8], [0, 2.6, -16.5], 42, 1.4);
    // the lid grinds open
    T.at(18.5, () => { audio.grind(2.6); });
    T.at(18.5, () => { this.sarcT = 0; });
    T.at(21.5, () => { vfx.dustPuff(new THREE.Vector3(0, 2.4, -16.5), 40, 1.6, 0x9a8258); camera.shake(0.3); });
    T.at(22.0, () => { boss.beginRise(); audio.roar(); });
    T.cam(21.0, [0, 2.0, -9], [0, 3.2, -16.5], 40, 1.2);
    T.cam(27.0, [3.6, 1.4, -11.5], [0, 3.4, -16.5], 46, 1.0);
    T.at(27.5, () => hud.subtitle(i18n.t('sub_2'), 5));
    this.showCard(i18n.t('bossName'), 'THE SEAL KEEPER', 29.5, 3.4);
    T.at(33.0, () => { audio.slam(true); camera.shake(0.9); chamber.pulse(2); vfx.ring(new THREE.Vector3(0, 0.05, -15), { color: 0xffb060, maxR: 14, dur: 1.6 }); vfx.dustPuff(new THREE.Vector3(0, 0.3, -15), 60, 2.6); });
    T.cam(32.0, [0, 0.9, -11], [0, 2.6, -16], 50, 1.6);
    T.cam(37.0, [1.4, 2.4, 4], [0, 2.0, -12], 52, 1.6);
    T.at(38.0, () => { hud.letterbox(false); });
    T.at(39.0, () => hud.show(true));
    T.end(39.5);

    this.script = (t, dt) => {
      if (this.sarcT !== undefined) {
        this.sarcT = Math.min(1, this.sarcT + dt * 0.32);
        chamber.openSarcophagus(this.sarcT);
      }
    };
  }
  onDone() {}
}

// ---------------- PHASE 2 ----------------
export class Phase2Cutscene extends Cutscene {
  build() {
    const { camera, hud, audio, chamber, hero, boss, vfx, post, i18n } = this.ctx;
    const T = this.tl;
    hud.letterbox(true);
    T.at(0.1, () => { audio.stopMusic(); boss.attack = null; boss.state = 'idle'; });
    T.cam(0.1, [hero.root.position.x + 3.2, 2.2, hero.root.position.z + 3.6], [0, 2.4, -14], 46, 1.2);
    // every flame dies at once
    T.at(0.6, () => { chamber.igniteAll(false); audio.whoosh(); });
    T.cam(3.0, [0, 3.0, -6], [0, 4.0, -16.5], 42, 1.0);
    // turquoise wave across the walls
    T.at(4.0, () => { this.wave = 0; audio.tone({ freq: 70, type: 'sawtooth', dur: 3.5, gain: 0.18, glide: 1.6, verb: 0.8 }); });
    T.at(4.2, () => hud.subtitle(i18n.t('sub_3'), 5));
    // eyes ignite + scarab swarm pours from the walls
    T.at(6.4, () => { boss.setPhase(2); audio.roar(); camera.shake(0.6); });
    T.at(6.4, () => {
      for (let i = 0; i < 70; i++) {
        const side = i % 2 ? 1 : -1;
        vfx.scarabP.spawn({
          x: side * 15, y: 1.4 + Math.random() * 4, z: -18 + Math.random() * 34,
          vx: -side * (1 + Math.random() * 2), vy: (Math.random() - 0.5) * 0.8, vz: (Math.random() - 0.5) * 2,
          life: 2.6 + Math.random() * 2, size: 0.14 + Math.random() * 0.14,
          color: 0x8ff0e0, gravity: -0.2, drag: 0.4,
        });
      }
      audio.scarabBurst();
    });
    T.at(7.0, () => { post.params.phase = 1; });
    T.cam(7.4, [0, 1.4, -9], [0, 3.6, -16], 40, 1.4);
    T.at(9.0, () => { audio.startMusic(2); hud.letterbox(false); });
    T.end(9.6);
    this.script = (t, dt) => {
      if (this.wave !== undefined && this.wave < 1) {
        this.wave = Math.min(1, this.wave + dt * 0.28);
        chamber.waveGlow(this.wave);
        post.params.phase = Math.min(1, Math.max(0, (t - 4.2) * 0.5));
      }
    };
  }
}

// ---------------- RESCUE (he cannot lose) ----------------
export class RescueCutscene extends Cutscene {
  build() {
    const { camera, hud, audio, chamber, hero, vfx, i18n } = this.ctx;
    const T = this.tl;
    hud.letterbox(true);
    hud.fadeTo(0.55, 700);
    T.at(0.1, () => { audio.heartbeat(); });
    T.at(0.1, () => { hero.state = 'down'; hero.stateT = 0; });
    T.cam(0.2, [hero.root.position.x + 2.4, 1.0, hero.root.position.z + 2.6], [hero.root.position.x, 0.6, hero.root.position.z], 40, 1.6);
    T.at(1.6, () => { audio.ankh(); });
    T.at(1.6, () => {
      this.beam = this.makeBeam(hero.root.position);
      vfx.embers(hero.root.position.clone().setY(1.2), 26, 0.8);
    });
    T.cam(2.2, [hero.root.position.x + 1.6, 3.2, hero.root.position.z + 2.2], [hero.root.position.x, 1.0, hero.root.position.z], 44, 1.2);
    T.at(4.2, () => { hero.reviveAt(hero.root.position.clone()); audio.tone({ freq: 660, type: 'sine', dur: 1.4, gain: 0.16, glide: 1.5, verb: 1.0 }); });
    T.at(5.6, () => { hud.fadeTo(0, 900); });
    T.at(6.4, () => { hud.letterbox(false); });
    T.end(6.8);
    this.script = (t, dt) => {
      if (this.beam) {
        this.beam.rotation.y += dt * 0.6;
        this.beam.material.opacity = Math.max(0, 0.75 - t * 0.14);
      }
    };
  }
  makeBeam(pos) {
    const geo = new THREE.CylinderGeometry(0.35, 1.4, 9, 20, 1, true);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe3a0, transparent: true, opacity: 0.75, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos.x, 4.5, pos.z);
    this.ctx.view.scene.add(m);
    return m;
  }
  cleanup() { if (this.beam) this.ctx.view.scene.remove(this.beam); super.cleanup(); }
}

// ---------------- ENDING ----------------
export class EndingCutscene extends Cutscene {
  build() {
    const { camera, hud, audio, chamber, hero, boss, vfx, post, i18n, view } = this.ctx;
    const T = this.tl;
    hud.letterbox(true);
    hud.show(false);
    T.at(0.1, () => { chamber.igniteAll(false); audio.stopMusic(); });
    T.cam(0.1, [boss.root.position.x + 2.0, 2.4, boss.root.position.z + 3.2], [boss.root.position.x, 2.2, boss.root.position.z], 44, 1.0);
    T.at(0.2, () => { this.sand = vfx.sandShatter(boss.root, 3000); });
    T.at(0.2, () => { boss.root.visible = false; audio.whoosh(); camera.shake(0.5); });
    T.at(0.4, () => { this.maskFall(); });
    T.cam(3.0, [0, 2.0, -6], [0, 8.0, -21], 46, 0.9);
    T.at(4.0, () => { audio.tone({ freq: 220, type: 'sine', dur: 4, gain: 0.16, verb: 1.2 }); chamber.sealMat.emissiveIntensity = 3.2; });
    T.at(6.0, () => { hud.subtitle(i18n.t('sub_4'), 5); });
    // daylight floods in
    T.at(8.0, () => {
      this.day = 0;
      const l = new THREE.DirectionalLight(0xfff0d0, 0); l.position.set(0, 30, -6);
      l.target.position.set(0, 0, -6); view.scene.add(l); view.scene.add(l.target);
      this.dayLight = l;
      audio.tone({ freq: 330, type: 'sine', dur: 5, gain: 0.12, verb: 1.4 });
      audio.tone({ freq: 440, type: 'sine', dur: 5, gain: 0.1, at: 0.3, verb: 1.4 });
      audio.tone({ freq: 550, type: 'sine', dur: 5, gain: 0.09, at: 0.6, verb: 1.4 });
    });
    T.cam(10.0, [0, 1.4, 6], [0, 3.0, -14], 52, 0.8);
    this.showCard(i18n.t('victory'), 'SEAL OF ANUBIS', 13.0, 5);
    T.at(14.0, () => hud.fadeTo(1, 2400));
    T.end(16.0);
    this.script = (t, dt) => {
      if (this.dayLight) {
        this.day = Math.min(1, this.day + dt * 0.22);
        this.dayLight.intensity = this.day * 3.2;
        post.params.phase = Math.max(0, 1 - this.day * 1.4);
        post.params.exposure = 1 + this.day * 0.5;
      }
      if (this.maskMesh) {
        this.maskMesh.rotation.x += dt * 2.2;
        this.maskMesh.rotation.z += dt * 0.6;
        this.maskMesh.position.y = Math.max(0.42, this.maskMesh.position.y - dt * 0.6);
      }
    };
  }
  maskFall() {
    const { boss, view } = this.ctx;
    const mask = boss.mask.clone(true);
    mask.position.set(0, 0, 0);
    const holder = new THREE.Group();
    holder.add(mask);
    const wp = boss.rig.worldPos('head');
    holder.position.copy(wp);
    view.scene.add(holder);
    this.maskMesh = holder;
  }
  cleanup() {
    if (this.sand) this.ctx.view.scene.remove(this.sand.points);
    super.cleanup();
  }
}
