import * as THREE from 'three';
import { Rig } from './rig.js';
import { ClothStrip } from './cloth.js';
import { clamp, lerp, damp, angleDelta } from '../core/rng.js';
import { flameSprite, glowSprite } from '../gfx/textures.js';

const D = Math.PI / 180;

// The explorer: leather, linen, warm skin, a head wrap that stays off the shoulders.
export class Hero {
  constructor(scene, view, opts = {}) {
    this.view = view;
    this.root = new THREE.Group();
    this.root.position.set(0, 0, 10);
    scene.add(this.root);

    this.rig = new Rig({
      height: 1.84, bulk: 1.0, skin: 0xb07a52, linen: 0xd9cdb2, leather: 0x4a3323,
      gold: 0xc9a25c, steel: 0xc3cad0, eye: 0x241608, hair: 0x2a1e16, headWrap: true, bare: false,
    });
    this.root.add(this.rig.root);

    this.buildGear();

    this.maxHp = 100; this.hp = 100; this.maxStamina = 100; this.stamina = 100;
    this.flasks = 4; this.maxFlasks = 4;
    this.state = 'idle'; this.stateT = 0;
    this.vel = new THREE.Vector3();
    this.facing = Math.PI;         // looking toward -Z (the sarcophagus)
    this.speed = 0;
    this.iframes = 0;
    this.blocking = false;
    this.staminaDelay = 0;
    this.comboIndex = 0; this.comboWindow = 0;
    this.attackDone = false;
    this.hitFlinch = 0;
    this.torchLight = null;
    this.rollDir = new THREE.Vector3();
    this.dodgePerfect = false;
    this.dead = false;
    this.bob = 0;
    this.stepAcc = 0;
    this.onEvent = null;           // (name, data) => void
    this.groundY = 0;
    this.radius = 0.42;
    this.lastAttack = null;
  }

  buildGear() {
    const rig = this.rig;
    // ---- straight double-edged sword, right hand ----
    const sword = new THREE.Group();
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xd7dde2, roughness: 0.16, metalness: 1.0, envMapIntensity: 1.8 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.98, 0.016), bladeMat);
    blade.position.y = 0.56;
    // taper the tip
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.14, 4), bladeMat);
    tip.position.y = 1.09; tip.rotation.y = Math.PI / 4; tip.scale.z = 0.5;
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.9, 0.02), new THREE.MeshStandardMaterial({ color: 0x9aa2a8, roughness: 0.35, metalness: 1 }));
    fuller.position.y = 0.55;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.045), rig.mat.gold);
    guard.position.y = 0.06;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.024, 0.19, 8), rig.mat.leather);
    grip.position.y = -0.055;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.033, 10, 8), rig.mat.gold);
    pommel.position.y = -0.16;
    sword.add(blade, tip, fuller, guard, grip, pommel);
    sword.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    sword.position.set(0, -0.02, 0.02);
    sword.rotation.set(-0.15, 0, 0);
    rig.get('handR').add(sword);
    this.sword = sword;
    this.bladeTip = new THREE.Object3D(); this.bladeTip.position.set(0, 1.1, 0);
    sword.add(this.bladeTip);
    this.bladeMid = new THREE.Object3D(); this.bladeMid.position.set(0, 0.55, 0);
    sword.add(this.bladeMid);

    // ---- torch, left hand ----
    const torch = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.52, 8), rig.mat.leather);
    stick.position.y = 0.16;
    const wrapTop = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.03, 0.12, 8), new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.9 }));
    wrapTop.position.y = 0.42;
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({
      map: flameSprite(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    flame.scale.set(0.42, 0.62, 1); flame.position.y = 0.62;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowSprite(), color: 0xffa855, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6,
    }));
    glow.scale.set(1.5, 1.5, 1); glow.position.y = 0.6;
    torch.add(stick, wrapTop, flame, glow);
    torch.position.set(0, -0.03, 0.03);
    torch.rotation.set(-0.35, 0, 0.1);
    rig.get('handL').add(torch);
    this.torch = torch; this.flame = flame; this.glow = glow;
    const q = this.view.q;
    const light = new THREE.PointLight(0xffa855, 26, 17, 1.8);
    light.position.y = 0.62;
    if (q.shadows > 0) {
      light.castShadow = true;
      light.shadow.mapSize.set(512, 512);
      light.shadow.bias = -0.005;
      light.shadow.camera.near = 0.25;
      light.shadow.camera.far = 17;
    }
    torch.add(light);
    this.torchLight = light;

    // ---- scarf: verlet cloth so it swings when he moves ----
    this.scarf = new ClothStrip({
      segments: 7, width: 0.13, length: 0.62, anchor: rig.get('neck'),
      mat: new THREE.MeshStandardMaterial({ color: 0x8c3a2a, roughness: 0.92, side: THREE.DoubleSide }),
      gravity: -5.5, wind: 1.4,
    });
    this.root.add(this.scarf.mesh);
  }

  // ===================== poses =====================
  // Every pose is a plain map of joint -> [x,y,z] radians. The rig damps toward
  // whichever pose the state machine asks for, which is what gives the weight.
  poseBase() {
    return {
      hips: [0, 0, 0], spine: [0.04, 0, 0], chest: [0.02, 0, 0], neck: [0.02, 0, 0], head: [-0.04, 0, 0],
      shoulderL: [0, 0, 0.12], upperArmL: [0.08, 0, 0.16], foreArmL: [-0.28, 0, 0], handL: [0, 0, 0],
      shoulderR: [0, 0, -0.12], upperArmR: [0.1, 0, -0.16], foreArmR: [-0.3, 0, 0], handR: [0, 0, 0],
      thighL: [0.02, 0, 0.03], shinL: [-0.05, 0, 0], footL: [0.03, 0, 0],
      thighR: [0.02, 0, -0.03], shinR: [-0.05, 0, 0], footR: [0.03, 0, 0],
    };
  }

  poseIdle(t) {
    const p = this.poseBase();
    const br = Math.sin(t * 1.5) * 0.02;
    p.chest[0] += br; p.neck[0] -= br * 0.6;
    p.hips[1] = Math.sin(t * 0.7) * 0.02;
    p.head[1] = Math.sin(t * 0.45) * 0.08;
    p.upperArmR[0] = 0.14 + br; p.upperArmL[0] = 0.1 - br;
    p.foreArmR[0] = -0.42; p.foreArmL[0] = -0.34;
    return p;
  }

  poseWalk(t, sp) {
    const p = this.poseBase();
    const ph = this.stepAcc;
    const s = Math.sin(ph), c = Math.cos(ph);
    p.hips[0] = 0.03; p.hips[1] = s * 0.07; p.hips[2] = -c * 0.03;
    p.spine[0] = 0.06; p.chest[1] = -s * 0.1;
    p.thighL[0] = s * 0.62; p.thighR[0] = -s * 0.62;
    p.shinL[0] = -Math.max(0, c) * 0.7 - 0.1; p.shinR[0] = -Math.max(0, -c) * 0.7 - 0.1;
    p.footL[0] = Math.max(0, -s) * 0.3; p.footR[0] = Math.max(0, s) * 0.3;
    p.upperArmR[0] = 0.15 - s * 0.42; p.upperArmL[0] = 0.1 + s * 0.3;
    p.foreArmR[0] = -0.45 - Math.abs(s) * 0.2; p.foreArmL[0] = -0.38;
    p.head[1] = Math.sin(t * 0.6) * 0.05;
    return p;
  }

  poseRun(t, sp) {
    const p = this.poseBase();
    const ph = this.stepAcc;
    const s = Math.sin(ph), c = Math.cos(ph);
    p.hips[0] = 0.12; p.hips[1] = s * 0.12; p.hips[2] = -c * 0.05;
    p.spine[0] = 0.16; p.chest[1] = -s * 0.16; p.neck[0] = -0.12;
    p.thighL[0] = s * 0.95 + 0.1; p.thighR[0] = -s * 0.95 + 0.1;
    p.shinL[0] = -Math.max(0, c) * 1.25 - 0.2; p.shinR[0] = -Math.max(0, -c) * 1.25 - 0.2;
    p.footL[0] = Math.max(0, -s) * 0.4; p.footR[0] = Math.max(0, s) * 0.4;
    p.upperArmR[0] = 0.2 - s * 0.75; p.upperArmL[0] = 0.15 + s * 0.55;
    p.foreArmR[0] = -0.85; p.foreArmL[0] = -0.7;
    return p;
  }

  // Light attack: two-hit combo, each a diagonal slash.
  poseLight(tn, second) {
    const p = this.poseBase();
    const wind = 0.22, strike = 0.14, rec = 0.34;
    if (tn < wind) {
      const k = tn / wind;
      p.chest[1] = (second ? 1 : -1) * 0.55 * k;
      p.hips[1] = (second ? 0.3 : -0.3) * k;
      p.upperArmR[2] = (second ? -1.5 : -2.1) * k;
      p.upperArmR[0] = (second ? 0.5 : 1.1) * k;
      p.foreArmR[0] = -1.0 * k;
      p.upperArmL[0] = 0.4 * k; p.upperArmL[2] = 0.5 * k;
      p.spine[0] = -0.06 * k;
    } else if (tn < wind + strike) {
      const k = (tn - wind) / strike;
      p.chest[1] = lerp((second ? 0.55 : -0.55), (second ? -0.7 : 0.7), k);
      p.hips[1] = lerp((second ? 0.3 : -0.3), (second ? -0.35 : 0.35), k);
      p.upperArmR[2] = lerp((second ? -1.5 : -2.1), (second ? 0.35 : 0.5), k);
      p.upperArmR[0] = lerp((second ? 0.5 : 1.1), (second ? 1.0 : 1.5), k);
      p.foreArmR[0] = lerp(-1.0, -0.25, k);
      p.spine[0] = lerp(-0.06, 0.22, k);
      p.upperArmL[0] = 0.4 * (1 - k); p.upperArmL[2] = 0.5 * (1 - k);
    } else {
      const k = clamp((tn - wind - strike) / rec, 0, 1);
      const e = 1 - Math.pow(1 - k, 2);
      p.chest[1] = lerp((second ? -0.7 : 0.7), 0, e);
      p.hips[1] = lerp((second ? -0.35 : 0.35), 0, e);
      p.upperArmR[2] = lerp((second ? 0.35 : 0.5), 0.16, e);
      p.upperArmR[0] = lerp((second ? 1.0 : 1.5), 0.14, e);
      p.foreArmR[0] = lerp(-0.25, -0.42, e);
      p.spine[0] = lerp(0.22, 0.04, e);
    }
    p.thighL[0] = 0.12; p.thighR[0] = -0.1; p.shinL[0] = -0.15; p.shinR[0] = -0.2;
    return p;
  }

  // Heavy attack: overhead two-handed slam.
  poseHeavy(tn) {
    const p = this.poseBase();
    const wind = 0.46, strike = 0.16, rec = 0.52;
    if (tn < wind) {
      const k = Math.pow(tn / wind, 0.7);
      p.upperArmR[0] = -2.5 * k; p.upperArmR[2] = -0.35 * k;
      p.foreArmR[0] = -0.9 * k;
      p.upperArmL[0] = -2.2 * k; p.upperArmL[2] = 0.3 * k; p.foreArmL[0] = -0.8 * k;
      p.spine[0] = -0.22 * k; p.chest[0] = -0.16 * k; p.head[0] = 0.2 * k;
      p.thighL[0] = -0.1 * k; p.thighR[0] = 0.16 * k; p.shinR[0] = -0.35 * k;
    } else if (tn < wind + strike) {
      const k = (tn - wind) / strike;
      p.upperArmR[0] = lerp(-2.5, 0.9, k); p.upperArmR[2] = lerp(-0.35, -0.05, k);
      p.foreArmR[0] = lerp(-0.9, -0.15, k);
      p.upperArmL[0] = lerp(-2.2, 0.7, k); p.upperArmL[2] = lerp(0.3, 0.1, k); p.foreArmL[0] = lerp(-0.8, -0.3, k);
      p.spine[0] = lerp(-0.22, 0.42, k); p.chest[0] = lerp(-0.16, 0.2, k); p.head[0] = lerp(0.2, -0.15, k);
      p.thighL[0] = lerp(-0.1, 0.35, k); p.thighR[0] = lerp(0.16, -0.2, k); p.shinL[0] = -0.4 * k;
    } else {
      const k = clamp((tn - wind - strike) / rec, 0, 1);
      const e = 1 - Math.pow(1 - k, 2);
      p.upperArmR[0] = lerp(0.9, 0.14, e); p.foreArmR[0] = lerp(-0.15, -0.42, e);
      p.upperArmL[0] = lerp(0.7, 0.1, e); p.foreArmL[0] = lerp(-0.3, -0.34, e);
      p.spine[0] = lerp(0.42, 0.04, e); p.chest[0] = lerp(0.2, 0.02, e); p.head[0] = lerp(-0.15, -0.04, e);
      p.thighL[0] = lerp(0.35, 0.02, e); p.thighR[0] = lerp(-0.2, 0.02, e); p.shinL[0] = lerp(-0.4, -0.05, e);
    }
    return p;
  }

  poseRoll(tn, total) {
    const p = this.poseBase();
    const k = clamp(tn / total, 0, 1);
    const tuck = Math.sin(Math.min(1, k * 1.15) * Math.PI);
    p.spine[0] = 0.9 * tuck; p.chest[0] = 0.7 * tuck; p.neck[0] = 0.5 * tuck;
    p.thighL[0] = 1.7 * tuck; p.thighR[0] = 1.5 * tuck;
    p.shinL[0] = -2.0 * tuck; p.shinR[0] = -2.1 * tuck;
    p.upperArmR[0] = 1.4 * tuck; p.foreArmR[0] = -1.6 * tuck;
    p.upperArmL[0] = 1.2 * tuck; p.foreArmL[0] = -1.4 * tuck;
    return p;
  }

  poseBlock(t) {
    const p = this.poseBase();
    const s = Math.sin(t * 3) * 0.012;
    p.hips[1] = 0.16; p.chest[1] = 0.3; p.spine[0] = 0.1;
    p.upperArmR[0] = 0.85; p.upperArmR[2] = -0.55; p.foreArmR[0] = -1.75; p.handR[0] = -0.4;
    p.upperArmL[0] = 0.35; p.upperArmL[2] = 0.45; p.foreArmL[0] = -1.1;
    p.thighL[0] = -0.12; p.thighR[0] = 0.2; p.shinL[0] = -0.3; p.shinR[0] = -0.45;
    p.head[0] = 0.1 + s;
    return p;
  }

  poseHeal(tn, total) {
    const p = this.poseBase();
    const k = Math.sin(clamp(tn / total, 0, 1) * Math.PI);
    p.spine[0] = 0.24 * k; p.head[0] = 0.28 * k;
    p.upperArmL[0] = 1.0 * k; p.foreArmL[0] = -1.7 * k; p.upperArmL[2] = 0.5 * k;
    p.thighL[0] = -0.2 * k; p.shinL[0] = -0.5 * k; p.thighR[0] = 0.1 * k; p.shinR[0] = -0.3 * k;
    return p;
  }

  poseHurt(tn, total) {
    const p = this.poseBase();
    const k = Math.sin(clamp(tn / total, 0, 1) * Math.PI);
    p.spine[0] = -0.3 * k; p.chest[0] = -0.22 * k; p.head[0] = -0.35 * k;
    p.upperArmR[0] = -0.5 * k; p.upperArmL[0] = -0.6 * k; p.upperArmL[2] = 0.6 * k;
    p.hips[0] = -0.12 * k; p.thighR[0] = 0.3 * k; p.shinR[0] = -0.4 * k;
    return p;
  }

  poseFall(tn) {
    const p = this.poseBase();
    const k = clamp(tn / 1.1, 0, 1);
    const e = 1 - Math.pow(1 - k, 2);
    p.hips[0] = -0.4 * e; p.spine[0] = -0.3 * e; p.head[0] = 0.5 * e;
    p.thighL[0] = 1.2 * e; p.thighR[0] = 0.9 * e; p.shinL[0] = -1.6 * e; p.shinR[0] = -1.2 * e;
    p.upperArmR[0] = -0.8 * e; p.upperArmL[0] = -0.9 * e;
    return p;
  }

  poseRise(tn) {
    const p = this.poseBase();
    const k = clamp(tn / 1.6, 0, 1);
    const e = Math.pow(k, 0.6);
    p.hips[0] = -0.35 * (1 - e); p.spine[0] = lerp(-0.4, 0.04, e); p.head[0] = lerp(0.5, -0.1, e);
    p.thighL[0] = lerp(1.0, 0.02, e); p.thighR[0] = lerp(0.8, 0.02, e);
    p.shinL[0] = lerp(-1.4, -0.05, e); p.shinR[0] = lerp(-1.1, -0.05, e);
    p.upperArmR[0] = lerp(-0.6, 0.14, e); p.upperArmL[0] = lerp(-0.7, 0.1, e);
    p.chest[0] = lerp(-0.3, 0.02, e);
    return p;
  }

  poseVictory(t) {
    const p = this.poseBase();
    const s = Math.sin(t * 1.4);
    p.spine[0] = -0.08; p.head[0] = -0.22;
    p.upperArmR[0] = 2.3 + s * 0.04; p.foreArmR[0] = -0.5;
    p.upperArmL[0] = 0.5; p.foreArmL[0] = -0.9;
    return p;
  }

  // ===================== state machine =====================
  get busy() {
    return ['attack', 'heavy', 'roll', 'hurt', 'heal', 'fall', 'rise', 'down', 'victory'].includes(this.state);
  }

  startAttack(heavy = false) {
    if (this.stamina < (heavy ? 32 : 16)) { this.onEvent && this.onEvent('exhausted'); return; }
    this.stamina -= heavy ? 32 : 16; this.staminaDelay = 0.65;
    this.state = heavy ? 'heavy' : 'attack';
    this.stateT = 0;
    this.attackDone = false;
    this.comboIndex = heavy ? 0 : (this.comboIndex + 1) % 2;
    this.lastAttack = heavy ? 'heavy' : 'light' + (this.comboIndex + 1);
    this.onEvent && this.onEvent('swing', { heavy });
  }

  startRoll(dir) {
    if (this.stamina < 22) { this.onEvent && this.onEvent('exhausted'); return; }
    this.stamina -= 22; this.staminaDelay = 0.7;
    this.state = 'roll'; this.stateT = 0;
    this.rollDir.copy(dir.lengthSq() > 0.01 ? dir : new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)));
    this.rollDir.y = 0; this.rollDir.normalize();
    this.iframes = 0.42;
    this.dodgePerfect = false;
    this.onEvent && this.onEvent('roll');
  }

  takeHit(dmg, fromPos, wasBlocking) {
    if (this.iframes > 0 || this.dead) return { blocked: false, ignored: true };
    let blocked = false;
    if (wasBlocking) {
      const toAttacker = Math.atan2(fromPos.x - this.root.position.x, fromPos.z - this.root.position.z);
      const facingAttacker = Math.abs(angleDelta(this.facing, toAttacker)) < 1.1;
      if (facingAttacker && this.stamina > 0) {
        blocked = true;
        this.stamina = Math.max(0, this.stamina - dmg * 1.4);
        this.staminaDelay = 0.9;
        dmg *= 0.12;
      }
    }
    this.hp = Math.max(0, this.hp - dmg);
    this.hitFlinch = 1;
    if (!blocked) {
      this.state = 'hurt'; this.stateT = 0; this.iframes = 0.35;
      this.onEvent && this.onEvent('hurt', { dmg });
    } else {
      this.onEvent && this.onEvent('blocked', { dmg });
    }
    if (this.hp <= 0 && !this.dead) { this.dead = true; this.state = 'fall'; this.stateT = 0; this.onEvent && this.onEvent('downed'); }
    return { blocked };
  }

  useFlask() {
    if (this.flasks <= 0 || this.hp >= this.maxHp) { this.onEvent && this.onEvent('flaskEmpty'); return false; }
    this.flasks--;
    this.state = 'heal'; this.stateT = 0; this.healAmount = 46;
    this.onEvent && this.onEvent('flask');
    return true;
  }

  update(dt, t, input, camYaw, world) {
    this.stateT += dt;
    if (this.iframes > 0) this.iframes = Math.max(0, this.iframes - dt);
    if (this.hitFlinch > 0) this.hitFlinch = Math.max(0, this.hitFlinch - dt * 3);

    // stamina
    if (this.staminaDelay > 0) this.staminaDelay -= dt;
    else if (!this.blocking) this.stamina = Math.min(this.maxStamina, this.stamina + 26 * dt);
    if (this.stamina <= 0.5 && this.blocking) this.blocking = false;

    // --- input intents ---
    const mv = new THREE.Vector3(input.move.x, 0, input.move.y);
    if (mv.lengthSq() > 1) mv.normalize();
    const yaw = camYaw;
    const worldMove = new THREE.Vector3(
      mv.x * Math.cos(yaw) - mv.y * Math.sin(yaw), 0,
      -mv.x * Math.sin(yaw) - mv.y * Math.cos(yaw),
    );
    if (worldMove.lengthSq() > 1) worldMove.normalize();

    const wantBlock = input.held.block && !this.busy && this.stamina > 4;
    this.blocking = wantBlock;

    if (input.consume('roll') && !this.busy) this.startRoll(worldMove);
    else if (input.consume('heavy') && !this.busy) this.startAttack(true);
    else if (input.consume('light') && !this.busy) this.startAttack(false);
    else if (input.consume('light') && this.state === 'attack' && this.stateT > 0.36 && this.stateT < 0.62) {
      this.startAttack(false);   // chain the second slash
    }
    if (input.consume('flask') && !this.busy) this.useFlask();

    // --- per-state ---
    let pose;
    let moveSpeed = 0;
    switch (this.state) {
      case 'attack': {
        const total = 0.72;
        pose = this.poseLight(this.stateT, this.comboIndex === 1);
        if (!this.attackDone && this.stateT > 0.22 && this.stateT < 0.40) { this.attackDone = true; this.onEvent && this.onEvent('attackActive', { type: this.lastAttack, damage: 34 }); }
        if (this.stateT > 0.22 && this.stateT < 0.42) moveSpeed = 3.2;
        if (this.stateT >= total) { this.state = 'idle'; this.stateT = 0; }
        break;
      }
      case 'heavy': {
        const total = 1.16;
        pose = this.poseHeavy(this.stateT);
        if (!this.attackDone && this.stateT > 0.46 && this.stateT < 0.66) { this.attackDone = true; this.onEvent && this.onEvent('attackActive', { type: 'heavy', damage: 82 }); }
        if (this.stateT > 0.42 && this.stateT < 0.68) moveSpeed = 2.2;
        if (this.stateT >= total) { this.state = 'idle'; this.stateT = 0; }
        break;
      }
      case 'roll': {
        const total = 0.62;
        pose = this.poseRoll(this.stateT, total);
        moveSpeed = 7.2 * Math.pow(1 - clamp(this.stateT / total, 0, 1), 1.6) + 0.6;
        this.root.position.addScaledVector(this.rollDir, moveSpeed * dt);
        this.facing = Math.atan2(this.rollDir.x, this.rollDir.z);
        if (this.stateT >= total) { this.state = 'idle'; this.stateT = 0; }
        break;
      }
      case 'hurt':
        pose = this.poseHurt(this.stateT, 0.42);
        if (this.stateT > 0.42) { this.state = 'idle'; this.stateT = 0; }
        break;
      case 'heal':
        pose = this.poseHeal(this.stateT, 1.1);
        if (this.stateT > 0.45 && !this.healed) { this.healed = true; this.hp = Math.min(this.maxHp, this.hp + this.healAmount); this.onEvent && this.onEvent('healed'); }
        if (this.stateT > 1.1) { this.healed = false; this.state = 'idle'; this.stateT = 0; }
        break;
      case 'fall':
        pose = this.poseFall(this.stateT);
        if (this.stateT > 1.1) { this.state = 'down'; this.stateT = 0; }
        break;
      case 'down':
        pose = this.poseFall(1.1);
        break;
      case 'rise':
        pose = this.poseRise(this.stateT);
        if (this.stateT > 1.6) { this.state = 'idle'; this.stateT = 0; }
        break;
      case 'victory':
        pose = this.poseVictory(t);
        break;
      default: {
        const running = input.held.run && worldMove.lengthSq() > 0.01;
        const moving = worldMove.lengthSq() > 0.01;
        if (this.blocking) { pose = this.poseBlock(t); moveSpeed = 1.1; }
        else if (moving) { pose = running ? this.poseRun(t) : this.poseWalk(t); moveSpeed = running ? 6.2 : 4.1; }
        else pose = this.poseIdle(t);
        this.state = this.blocking ? 'block' : 'idle';
        break;
      }
    }

    // --- movement ---
    if (moveSpeed > 0) {
      const dir = this.state === 'roll' ? this.rollDir : worldMove;
      if (dir.lengthSq() > 0.001) {
        const step = moveSpeed * dt;
        this.root.position.addScaledVector(dir, step);
        this.stepAcc += step * (this.state === 'roll' ? 0 : 4.6);
        if (this.state !== 'roll') {
          const target = Math.atan2(dir.x, dir.z);
          if (!this.lockedOn) this.facing += angleDelta(this.facing, target) * Math.min(1, dt * 12);
        }
      }
    }
    if (this.lockedOn && this.lockTarget && !this.busy) {
      const tp = this.lockTarget;
      const target = Math.atan2(tp.x - this.root.position.x, tp.z - this.root.position.z);
      this.facing += angleDelta(this.facing, target) * Math.min(1, dt * 9);
    }
    this.root.rotation.y = this.facing;
    // clamp to arena
    const lim = 14.6;
    this.root.position.x = clamp(this.root.position.x, -lim, lim);
    this.root.position.z = clamp(this.root.position.z, -20.2, 20.2);

    // --- apply pose ---
    this.rig.setTarget(pose);
    const lam = this.state === 'attack' || this.state === 'heavy' ? 26 : this.state === 'roll' ? 20 : 11;
    this.rig.dampTo(lam, dt);
    // subtle breathing / weight shift on top
    const breath = Math.sin(t * 1.6) * 0.012;
    this.rig.j.chest.rotation.x += breath;

    // torch flame
    const fl = 0.85 + 0.15 * Math.sin(t * 17) + 0.08 * Math.sin(t * 41);
    this.flame.scale.set(0.42 * fl, 0.62 * (0.9 + 0.2 * fl), 1);
    this.glow.material.opacity = 0.5 * fl;
    this.torchLight.intensity = 24 * fl;

    // scarf
    const wind = new THREE.Vector3(Math.sin(t * 0.6) * 0.6, 0, Math.cos(t * 0.5) * 0.6).multiplyScalar(1.2);
    this.scarf.update(dt, wind, [
      { p: this.rig.worldPos('chest'), r: 0.26 },
      { p: this.rig.worldPos('hips'), r: 0.22 },
    ]);
    return pose;
  }

  getAttackInfo() {
    // called by the combat system while the active window is open
    const active = (this.state === 'attack' && this.stateT > 0.22 && this.stateT < 0.40)
      || (this.state === 'heavy' && this.stateT > 0.46 && this.stateT < 0.68);
    if (!active) return null;
    const dir = new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));
    const tip = this.bladeTip.getWorldPosition(new THREE.Vector3());
    return {
      pos: this.root.position.clone().add(dir.clone().multiplyScalar(1.0)).setY(1.0),
      tip, dir,
      radius: this.state === 'heavy' ? 2.3 : 1.85,
      arc: this.state === 'heavy' ? 1.5 : 1.2,
      damage: this.state === 'heavy' ? 82 : 34,
      type: this.state === 'heavy' ? 'heavy' : 'light',
    };
  }
  reviveAt(pos) {
    this.dead = false; this.hp = this.maxHp * 0.5; this.state = 'rise'; this.stateT = 0;
    this.root.position.copy(pos); this.iframes = 1.6;
  }
}
