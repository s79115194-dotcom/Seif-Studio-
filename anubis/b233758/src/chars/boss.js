import * as THREE from 'three';
import { Rig } from './rig.js';
import { clamp, lerp, damp, angleDelta } from '../core/rng.js';

// The Seal Keeper: a mummified pharaonic warrior, three metres tall, gold jackal
// mask, gold breastplate over linen wrappings, a long bladed was-sceptre.
export class Boss {
  constructor(scene, view, opts = {}) {
    this.view = view;
    this.root = new THREE.Group();
    this.root.position.set(0, 0, -14);
    scene.add(this.root);

    this.rig = new Rig({
      height: 3.0, bulk: 1.34, skin: 0x9a8158, linen: 0xd8c9a4, leather: 0x4a3524,
      gold: 0xe0b862, steel: 0xc6ced4, eye: 0x1a0f08, hair: 0x120c08, headWrap: false, bare: true,
    });
    this.root.add(this.rig.root);
    // a soft key light that travels with him so he always reads against the tomb
    this.keyLight = new THREE.PointLight(0xffc07a, 34, 14, 1.7);
    this.keyLight.position.set(0, 2.8, 3.2);
    this.root.add(this.keyLight);
    this.rimLight = new THREE.PointLight(0x86c8ff, 18, 12, 1.8);
    this.rimLight.position.set(-0.8, 3.6, -2.2);
    this.root.add(this.rimLight);
    this.rig.mat.linen.emissive = new THREE.Color(0x241a0e);
    this.rig.mat.linen.emissiveIntensity = 0.35;
    this.rig.mat.gold.emissive = new THREE.Color(0x2a1c08);
    this.rig.mat.gold.emissiveIntensity = 0.45;
    this.rig.j.hips.position.y *= 0.98;
    this.buildMask();
    this.buildArmour();
    this.buildWeapon();

    this.maxHp = 900; this.hp = this.maxHp;
    this.phase = 1;
    this.state = 'idle'; this.stateT = 0;
    this.facing = 0;
    this.attack = null;         // {name, t, total, hitAt, done}
    this.cooldown = 1.6;
    this.speed = 1.75;
    this.radius = 0.9;
    this.stagger = 0;
    this.dmgWindow = null;
    this.onEvent = null;
    this.dead = false;
    this.riseT = 0;
    this.dormant = true;         // stays in the sarcophagus until the intro
    this.seed = 1234;
    this.eyeGlow = 0;
    this.lastMove = '';
    this.trailMeshes = [];
  }

  buildMask() {
    const rig = this.rig, h = rig.h;
    const gold = new THREE.MeshStandardMaterial({ color: 0xd9b463, roughness: 0.28, metalness: 0.95, envMapIntensity: 1.4 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x14100c, roughness: 0.5, metalness: 0.3 });
    const mask = new THREE.Group();
    // skull cap of the mask
    const cap = new THREE.Mesh(new THREE.SphereGeometry(h * 0.082, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), gold);
    cap.scale.set(0.95, 1.05, 1.0); cap.position.y = h * 0.038; mask.add(cap);
    // jackal snout
    const snout = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.022, h * 0.036, h * 0.20, 8), gold);
    snout.rotation.x = Math.PI / 2; snout.position.set(0, h * 0.006, h * 0.10); mask.add(snout);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(h * 0.044, h * 0.016, h * 0.15), gold);
    jaw.position.set(0, -h * 0.016, h * 0.09); mask.add(jaw);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(h * 0.036, h * 0.024, h * 0.032), dark);
    nose.position.set(0, h * 0.008, h * 0.172); mask.add(nose);
    // tall jackal ears
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(h * 0.026, h * 0.15, 5), gold);
      ear.position.set(s * h * 0.034, h * 0.122, -h * 0.008);
      ear.rotation.z = s * 0.13; mask.add(ear);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(h * 0.012, h * 0.08, 5), dark);
      inner.position.set(s * h * 0.033, h * 0.105, h * 0.004); inner.rotation.z = s * 0.13; mask.add(inner);
    }
    // glowing eyes
    this.eyeMat = new THREE.MeshStandardMaterial({ color: 0x110800, emissive: new THREE.Color(0xffa030), emissiveIntensity: 0.4, roughness: 0.3 });
    this.eyes = [];
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(h * 0.013, 8, 8), this.eyeMat);
      eye.position.set(s * h * 0.028, h * 0.042, h * 0.068);
      mask.add(eye); this.eyes.push(eye);
    }
    // nemes stripes at the sides
    for (const s of [-1, 1]) {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(h * 0.028, h * 0.10, h * 0.055), gold);
      flap.position.set(s * h * 0.078, h * 0.005, h * 0.005); mask.add(flap);
    }
    mask.scale.setScalar(1.16);
    mask.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    rig.get('head').add(mask);
    this.mask = mask;
  }

  buildArmour() {
    const rig = this.rig, h = rig.h;
    const gold = new THREE.MeshStandardMaterial({ color: 0xcaa458, roughness: 0.32, metalness: 0.92, envMapIntensity: 1.3 });
    const linen = new THREE.MeshStandardMaterial({ color: 0xb3a17c, roughness: 0.95 });
    // gold breastplate
    const plate = new THREE.Mesh(new THREE.SphereGeometry(h * 0.115, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), gold);
    plate.scale.set(1.0, 0.85, 0.72);
    plate.position.set(0, h * 0.06, h * 0.005);
    rig.get('chest').add(plate);
    // collar
    const collar = new THREE.Mesh(new THREE.TorusGeometry(h * 0.085, h * 0.016, 8, 20), gold);
    collar.rotation.x = Math.PI / 2; collar.position.y = h * 0.125; rig.get('chest').add(collar);
    // shoulder pauldrons
    for (const side of ['L', 'R']) {
      const pa = new THREE.Mesh(new THREE.SphereGeometry(h * 0.042, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), gold);
      pa.position.set(0, h * 0.012, 0); pa.scale.set(1, 0.75, 1.05);
      rig.get('shoulder' + side).add(pa);
    }
    // wrapped forearms and shins
    for (const side of ['L', 'R']) {
      const fa = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.036, h * 0.03, h * 0.15, 10), linen);
      fa.position.y = -h * 0.09; rig.get('foreArm' + side).add(fa);
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.05, h * 0.042, h * 0.17, 10), linen);
      sh.position.y = -h * 0.12; rig.get('shin' + side).add(sh);
    }
    // bandage wrapping: alternating rings down the limbs and around the torso
    const wrapA = new THREE.MeshStandardMaterial({ color: 0xd9cbaa, roughness: 0.95 });
    const wrapB = new THREE.MeshStandardMaterial({ color: 0xb5a582, roughness: 0.95 });
    const band = (parent, y, r, h2, mat) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.02, h2, 12, 1, true), mat);
      m.position.y = y; m.castShadow = true; parent.add(m); return m;
    };
    for (const side of ['L', 'R']) {
      const ua = rig.get('upperArm' + side), fa = rig.get('foreArm' + side), th = rig.get('thigh' + side), sn = rig.get('shin' + side);
      for (let i = 0; i < 9; i++) { const m = band(ua, -h * (0.015 + i * 0.023), h * (0.040 - i * 0.0012), h * 0.017, i % 2 ? wrapA : wrapB); m.rotation.z = (i % 3 - 1) * 0.05; }
      for (let i = 0; i < 9; i++) { const m = band(fa, -h * (0.01 + i * 0.021), h * (0.031 - i * 0.001), h * 0.016, i % 2 ? wrapB : wrapA); m.rotation.z = (i % 3 - 1) * 0.06; }
      for (let i = 0; i < 11; i++) { const m = band(th, -h * (0.015 + i * 0.023), h * (0.052 - i * 0.0012), h * 0.017, i % 2 ? wrapA : wrapB); m.rotation.z = (i % 3 - 1) * 0.04; }
      for (let i = 0; i < 11; i++) { const m = band(sn, -h * (0.015 + i * 0.023), h * (0.043 - i * 0.001), h * 0.016, i % 2 ? wrapB : wrapA); m.rotation.z = (i % 3 - 1) * 0.04; }
    }
    for (let i = 0; i < 9; i++) { const m = band(rig.get('chest'), h * (0.005 + i * 0.018), h * (0.104 - i * 0.0026), h * 0.013, i % 2 ? wrapB : wrapA); m.rotation.z = (i % 3 - 1) * 0.03; }
    // kilt
    const kilt = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.1, h * 0.13, h * 0.2, 14, 1, true), linen);
    kilt.position.y = -h * 0.07; rig.get('hips').add(kilt);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(h * 0.022, h * 0.15, h * 0.008), linen);
      strip.position.set(Math.cos(a) * h * 0.12, -h * 0.16, Math.sin(a) * h * 0.12);
      strip.rotation.y = -a; rig.get('hips').add(strip);
    }
  }

  buildWeapon() {
    const rig = this.rig, h = rig.h;
    const gold = new THREE.MeshStandardMaterial({ color: 0xd0a95c, roughness: 0.26, metalness: 0.95, envMapIntensity: 1.4 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xc8d0d6, roughness: 0.14, metalness: 1.0, envMapIntensity: 1.9 });
    const w = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, h * 0.62, 10), gold);
    shaft.position.y = h * 0.12; w.add(shaft);
    // forked was-sceptre base
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.05, 0.16, 8), gold);
    fork.position.y = -h * 0.2; w.add(fork);
    // bladed head: long angled blade
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.075, h * 0.34, 0.016), steel);
    blade.position.set(0.02, h * 0.55, 0); blade.rotation.z = -0.22; w.add(blade);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.26, 4), steel);
    tip.position.set(0.075, h * 0.72, 0); tip.rotation.z = -0.22; w.add(tip);
    const headBlock = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.05), gold);
    headBlock.position.set(0, h * 0.41, 0); w.add(headBlock);
    w.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    w.position.set(0, -h * 0.02, 0.02);
    w.rotation.set(-0.2, 0, 0.08);
    rig.get('handR').add(w);
    this.weapon = w;
    this.bladeTip = new THREE.Object3D(); this.bladeTip.position.set(0.08, h * 0.74, 0); w.add(this.bladeTip);
    this.bladeMid = new THREE.Object3D(); this.bladeMid.position.set(0.04, h * 0.5, 0); w.add(this.bladeMid);
  }

  // ===================== poses =====================
  poseBase() {
    return {
      hips: [0, 0, 0], spine: [0.05, 0, 0], chest: [0.03, 0, 0], neck: [0.06, 0, 0], head: [-0.06, 0, 0],
      shoulderL: [0, 0, 0.18], upperArmL: [0.12, 0, 0.2], foreArmL: [-0.34, 0, 0], handL: [0, 0, 0],
      shoulderR: [0, 0, -0.18], upperArmR: [0.16, 0, -0.22], foreArmR: [-0.4, 0, 0], handR: [0, 0, 0],
      thighL: [0.03, 0, 0.04], shinL: [-0.08, 0, 0], footL: [0.04, 0, 0],
      thighR: [0.03, 0, -0.04], shinR: [-0.08, 0, 0], footR: [0.04, 0, 0],
    };
  }
  poseIdle(t) {
    const p = this.poseBase();
    const br = Math.sin(t * 0.85) * 0.035;
    p.chest[0] += br; p.neck[0] -= br * 0.5; p.head[1] = Math.sin(t * 0.33) * 0.12;
    p.upperArmR[0] += br; p.upperArmL[0] -= br;
    p.hips[2] = Math.sin(t * 0.42) * 0.02;
    return p;
  }
  poseWalk(t, ph) {
    const p = this.poseBase();
    const s = Math.sin(ph), c = Math.cos(ph);
    p.hips[0] = 0.05; p.hips[1] = s * 0.08; p.hips[2] = -c * 0.05;
    p.spine[0] = 0.1; p.chest[1] = -s * 0.12;
    p.thighL[0] = s * 0.5; p.thighR[0] = -s * 0.5;
    p.shinL[0] = -Math.max(0, c) * 0.55 - 0.15; p.shinR[0] = -Math.max(0, -c) * 0.55 - 0.15;
    p.upperArmR[0] = 0.16 - s * 0.25; p.upperArmL[0] = 0.12 + s * 0.2;
    return p;
  }
  poseSweep(tn, mv) {
    const p = this.poseBase();
    const { wind, active, rec } = mv;
    if (tn < wind) {
      const k = Math.pow(tn / wind, 0.8);
      p.hips[1] = -0.7 * k; p.chest[1] = -0.85 * k; p.spine[0] = -0.12 * k;
      p.upperArmR[0] = 0.4 * k; p.upperArmR[2] = -1.9 * k; p.foreArmR[0] = -0.8 * k;
      p.upperArmL[0] = 0.2 * k; p.upperArmL[2] = 0.9 * k;
      p.head[1] = 0.5 * k;
    } else if (tn < wind + active) {
      const k = (tn - wind) / active;
      p.hips[1] = lerp(-0.7, 0.85, k); p.chest[1] = lerp(-0.85, 1.0, k);
      p.upperArmR[0] = lerp(0.4, 1.0, k); p.upperArmR[2] = lerp(-1.9, 0.55, k); p.foreArmR[0] = lerp(-0.8, -0.15, k);
      p.upperArmL[0] = 0.2 * (1 - k); p.upperArmL[2] = 0.9 * (1 - k);
      p.head[1] = lerp(0.5, -0.6, k); p.spine[0] = lerp(-0.12, 0.2, k);
    } else {
      const k = clamp((tn - wind - active) / rec, 0, 1);
      const e = 1 - Math.pow(1 - k, 2);
      p.hips[1] = lerp(0.85, 0, e); p.chest[1] = lerp(1.0, 0, e);
      p.upperArmR[0] = lerp(1.0, 0.16, e); p.upperArmR[2] = lerp(0.55, -0.22, e); p.foreArmR[0] = lerp(-0.15, -0.4, e);
      p.spine[0] = lerp(0.2, 0.05, e); p.head[1] = lerp(-0.6, 0, e);
    }
    p.thighL[0] = 0.2; p.thighR[0] = -0.18; p.shinL[0] = -0.3; p.shinR[0] = -0.25;
    return p;
  }
  poseSlam(tn, mv) {
    const p = this.poseBase();
    const { wind, active, rec } = mv;
    if (tn < wind) {
      const k = Math.pow(tn / wind, 0.75);
      p.upperArmR[0] = -2.7 * k; p.upperArmR[2] = -0.3 * k; p.foreArmR[0] = -0.9 * k;
      p.upperArmL[0] = -2.3 * k; p.upperArmL[2] = 0.4 * k; p.foreArmL[0] = -0.7 * k;
      p.spine[0] = -0.3 * k; p.chest[0] = -0.2 * k; p.head[0] = 0.35 * k;
      p.thighL[0] = -0.15 * k; p.thighR[0] = 0.2 * k; p.shinR[0] = -0.4 * k;
    } else if (tn < wind + active) {
      const k = (tn - wind) / active;
      p.upperArmR[0] = lerp(-2.7, 1.0, k); p.foreArmR[0] = lerp(-0.9, -0.1, k);
      p.upperArmL[0] = lerp(-2.3, 0.8, k); p.foreArmL[0] = lerp(-0.7, -0.3, k);
      p.spine[0] = lerp(-0.3, 0.55, k); p.chest[0] = lerp(-0.2, 0.25, k); p.head[0] = lerp(0.35, -0.2, k);
      p.thighL[0] = lerp(-0.15, 0.45, k); p.thighR[0] = lerp(0.2, -0.3, k); p.shinL[0] = -0.5 * k;
    } else {
      const k = clamp((tn - wind - active) / rec, 0, 1);
      const e = 1 - Math.pow(1 - k, 2);
      p.upperArmR[0] = lerp(1.0, 0.16, e); p.foreArmR[0] = lerp(-0.1, -0.4, e);
      p.upperArmL[0] = lerp(0.8, 0.12, e); p.foreArmL[0] = lerp(-0.3, -0.34, e);
      p.spine[0] = lerp(0.55, 0.05, e); p.chest[0] = lerp(0.25, 0.03, e); p.head[0] = lerp(-0.2, -0.06, e);
      p.thighL[0] = lerp(0.45, 0.03, e); p.thighR[0] = lerp(-0.3, 0.03, e); p.shinL[0] = lerp(-0.5, -0.08, e);
    }
    return p;
  }
  poseThrust(tn, mv) {
    const p = this.poseBase();
    const { wind, active, rec } = mv;
    if (tn < wind) {
      const k = Math.pow(tn / wind, 0.7);
      p.chest[1] = -0.55 * k; p.hips[1] = -0.3 * k;
      p.upperArmR[0] = 0.9 * k; p.upperArmR[2] = -0.7 * k; p.foreArmR[0] = -1.5 * k;
      p.spine[0] = -0.1 * k; p.thighR[0] = 0.3 * k; p.shinR[0] = -0.35 * k;
    } else if (tn < wind + active) {
      const k = (tn - wind) / active;
      p.chest[1] = lerp(-0.55, 0.5, k); p.hips[1] = lerp(-0.3, 0.25, k);
      p.upperArmR[0] = lerp(0.9, 1.55, k); p.upperArmR[2] = lerp(-0.7, -0.12, k); p.foreArmR[0] = lerp(-1.5, -0.12, k);
      p.spine[0] = lerp(-0.1, 0.28, k);
      p.thighL[0] = lerp(0, 0.5, k); p.thighR[0] = lerp(0.3, -0.35, k);
    } else {
      const k = clamp((tn - wind - active) / rec, 0, 1);
      const e = 1 - Math.pow(1 - k, 2);
      p.chest[1] = lerp(0.5, 0, e); p.hips[1] = lerp(0.25, 0, e);
      p.upperArmR[0] = lerp(1.55, 0.16, e); p.upperArmR[2] = lerp(-0.12, -0.22, e); p.foreArmR[0] = lerp(-0.12, -0.4, e);
      p.spine[0] = lerp(0.28, 0.05, e);
      p.thighL[0] = lerp(0.5, 0.03, e); p.thighR[0] = lerp(-0.35, 0.03, e);
    }
    return p;
  }
  poseShockwave(tn, mv) {
    const p = this.poseBase();
    const { wind, active, rec } = mv;
    if (tn < wind) {
      const k = Math.pow(tn / wind, 0.6);
      p.upperArmR[0] = -2.9 * k; p.upperArmL[0] = -2.9 * k;
      p.upperArmR[2] = -0.5 * k; p.upperArmL[2] = 0.5 * k;
      p.foreArmR[0] = -0.5 * k; p.foreArmL[0] = -0.5 * k;
      p.spine[0] = -0.42 * k; p.head[0] = 0.45 * k;
    } else if (tn < wind + active) {
      const k = (tn - wind) / active;
      p.upperArmR[0] = lerp(-2.9, 0.7, k); p.upperArmL[0] = lerp(-2.9, 0.7, k);
      p.spine[0] = lerp(-0.42, 0.6, k); p.head[0] = lerp(0.45, -0.3, k);
      p.thighL[0] = lerp(0, 0.6, k); p.thighR[0] = lerp(0, -0.4, k); p.shinL[0] = -0.7 * k;
    } else {
      const k = clamp((tn - wind - active) / rec, 0, 1);
      const e = 1 - Math.pow(1 - k, 2);
      p.upperArmR[0] = lerp(0.7, 0.16, e); p.upperArmL[0] = lerp(0.7, 0.12, e);
      p.spine[0] = lerp(0.6, 0.05, e); p.head[0] = lerp(-0.3, -0.06, e);
      p.thighL[0] = lerp(0.6, 0.03, e); p.thighR[0] = lerp(-0.4, 0.03, e);
    }
    return p;
  }
  poseLeap(tn, mv) {
    const p = this.poseBase();
    const { wind, active, rec } = mv;
    if (tn < wind) {
      const k = tn / wind;
      p.thighL[0] = 0.9 * k; p.thighR[0] = 0.9 * k; p.shinL[0] = -1.4 * k; p.shinR[0] = -1.4 * k;
      p.spine[0] = 0.35 * k; p.upperArmR[0] = 1.2 * k; p.upperArmL[0] = 1.0 * k;
    } else if (tn < wind + active) {
      const k = (tn - wind) / active;
      p.thighL[0] = lerp(0.9, -0.5, k); p.thighR[0] = lerp(0.9, -0.35, k);
      p.shinL[0] = lerp(-1.4, -0.15, k); p.shinR[0] = lerp(-1.4, -0.1, k);
      p.spine[0] = lerp(0.35, -0.2, k);
      p.upperArmR[0] = lerp(1.2, -2.4, k); p.upperArmL[0] = lerp(1.0, -2.0, k);
    } else {
      const k = clamp((tn - wind - active) / rec, 0, 1);
      const e = 1 - Math.pow(1 - k, 2);
      p.thighL[0] = lerp(-0.5, 0.03, e); p.thighR[0] = lerp(-0.35, 0.03, e);
      p.shinL[0] = lerp(-0.15, -0.08, e); p.shinR[0] = lerp(-0.1, -0.08, e);
      p.spine[0] = lerp(-0.2, 0.05, e);
      p.upperArmR[0] = lerp(-2.4, 0.16, e); p.upperArmL[0] = lerp(-2.0, 0.12, e);
    }
    return p;
  }
  poseScarabs(tn, mv) {
    const p = this.poseBase();
    const { wind, active, rec } = mv;
    if (tn < wind) {
      const k = tn / wind;
      p.chest[1] = -0.6 * k; p.upperArmL[0] = -1.6 * k; p.upperArmL[2] = 1.1 * k; p.foreArmL[0] = -1.2 * k;
    } else if (tn < wind + active) {
      const k = (tn - wind) / active;
      p.chest[1] = lerp(-0.6, 0.7, k);
      p.upperArmL[0] = lerp(-1.6, 1.5, k); p.upperArmL[2] = lerp(1.1, 0.1, k); p.foreArmL[0] = lerp(-1.2, -0.1, k);
    } else {
      const k = clamp((tn - wind - active) / rec, 0, 1);
      const e = 1 - Math.pow(1 - k, 2);
      p.chest[1] = lerp(0.7, 0, e); p.upperArmL[0] = lerp(1.5, 0.12, e); p.upperArmL[2] = lerp(0.1, 0.2, e);
    }
    return p;
  }
  poseStagger(tn) {
    const p = this.poseBase();
    const k = Math.sin(clamp(tn / 0.9, 0, 1) * Math.PI);
    p.spine[0] = -0.35 * k; p.chest[0] = -0.3 * k; p.head[0] = -0.4 * k;
    p.upperArmR[0] = -0.6 * k; p.upperArmL[0] = -0.7 * k;
    p.hips[0] = -0.15 * k; p.thighR[0] = 0.35 * k; p.shinR[0] = -0.5 * k;
    return p;
  }
  poseRoar(tn) {
    const p = this.poseBase();
    const k = Math.sin(clamp(tn / 1.6, 0, 1) * Math.PI);
    p.spine[0] = -0.35 * k; p.chest[0] = -0.3 * k; p.head[0] = 0.6 * k;
    p.upperArmR[0] = -1.3 * k; p.upperArmR[2] = -0.9 * k;
    p.upperArmL[0] = -1.3 * k; p.upperArmL[2] = 0.9 * k;
    p.foreArmR[0] = -0.7 * k; p.foreArmL[0] = -0.7 * k;
    p.thighL[0] = 0.25 * k; p.thighR[0] = -0.25 * k; p.shinL[0] = -0.35 * k;
    return p;
  }
  poseRise(tn) {
    const p = this.poseBase();
    const k = clamp(tn / 2.2, 0, 1);
    const e = Math.pow(k, 0.5);
    p.spine[0] = lerp(0.9, 0.05, e); p.chest[0] = lerp(0.6, 0.03, e); p.head[0] = lerp(0.9, -0.06, e);
    p.thighL[0] = lerp(1.4, 0.03, e); p.thighR[0] = lerp(1.2, 0.03, e);
    p.shinL[0] = lerp(-1.8, -0.08, e); p.shinR[0] = lerp(-1.6, -0.08, e);
    p.upperArmR[0] = lerp(0.9, 0.16, e); p.upperArmL[0] = lerp(0.8, 0.12, e);
    return p;
  }
  poseDeath(tn) {
    const p = this.poseBase();
    const k = clamp(tn / 2.2, 0, 1);
    const e = Math.pow(k, 0.7);
    p.spine[0] = 0.9 * e; p.chest[0] = 0.5 * e; p.head[0] = 0.7 * e;
    p.thighL[0] = 1.2 * e; p.thighR[0] = 0.9 * e; p.shinL[0] = -1.7 * e; p.shinR[0] = -1.4 * e;
    p.upperArmR[0] = 0.8 * e; p.upperArmL[0] = 0.7 * e;
    return p;
  }

  // ===================== moves =====================
  static MOVES = {
    sweep:     { wind: 0.85, active: 0.18, rec: 0.80, dmg: 24, range: 5.6, arc: 2.3, kind: 'melee' },
    slam:      { wind: 1.05, active: 0.20, rec: 0.95, dmg: 34, range: 4.6, arc: 2.6, kind: 'melee' },
    thrust:    { wind: 0.62, active: 0.22, rec: 0.72, dmg: 28, range: 6.8, arc: 0.7, kind: 'melee' },
    shockwave: { wind: 1.10, active: 0.26, rec: 1.00, dmg: 26, range: 9.5, arc: 6.3, kind: 'ring', p2: true },
    leap:      { wind: 0.75, active: 0.50, rec: 1.10, dmg: 36, range: 12.0, arc: 6.3, kind: 'leap', p2: true },
    scarabs:   { wind: 0.90, active: 0.32, rec: 0.90, dmg: 18, range: 15.0, arc: 1.4, kind: 'scarabs', p2: true },
  };

  pickMove(dist) {
    const pool = [];
    const add = (n, w) => { for (let i = 0; i < w; i++) pool.push(n); };
    add('sweep', 4);
    add('thrust', 3);
    if (dist < 4.6) add('slam', 4); else add('slam', 1);
    if (this.phase === 2) { add('shockwave', dist < 6 ? 4 : 2); add('leap', 3); add('scarabs', dist > 6 ? 4 : 1); }
    let pick = pool[Math.floor((Math.sin(this.seed++ * 12.9898) * 43758.5453 % 1 + 1) % 1 * pool.length)];
    if (!pick || pick === this.lastMove) pick = pool[Math.floor(pool.length / 2)];
    this.lastMove = pick;
    return pick;
  }

  startMove(name) {
    const mv = Boss.MOVES[name];
    this.attack = { name, mv, t: 0, struck: false, total: mv.wind + mv.active + mv.rec };
    this.state = 'attack'; this.stateT = 0;
    this.onEvent && this.onEvent('windup', { name });
  }

  // ===================== update =====================
  update(dt, t, hero) {
    this.stateT += dt;
    const heroPos = hero.root.position;
    const toHero = new THREE.Vector3().subVectors(heroPos, this.root.position);
    toHero.y = 0;
    const dist = toHero.length();
    const wantFacing = Math.atan2(toHero.x, toHero.z);

    if (this.dead) {
      this.rig.setTarget(this.poseDeath(this.stateT));
      this.rig.dampTo(4, dt);
      this.root.rotation.y = this.facing;
      return;
    }

    if (this.dormant) {
      const p = this.poseIdle(t);
      p.spine[0] = 0.5; p.chest[0] = 0.3; p.head[0] = 0.6;
      p.thighL[0] = 1.2; p.thighR[0] = 1.2; p.shinL[0] = -1.4; p.shinR[0] = -1.4;
      this.rig.setTarget(p); this.rig.dampTo(5, dt);
      return;
    }

    if (this.stagger > 0) {
      this.stagger -= dt;
      this.rig.setTarget(this.poseStagger(0.9 - this.stagger));
      this.rig.dampTo(9, dt);
      this.facing += angleDelta(this.facing, wantFacing) * Math.min(1, dt * 2);
      this.root.rotation.y = this.facing;
      if (this.stagger <= 0) { this.state = 'idle'; this.stateT = 0; this.cooldown = 0.5; }
      return;
    }

    // eyes glow in phase 2
    this.eyeGlow = damp(this.eyeGlow, this.phase === 2 ? 1 : 0.25, 3, dt);
    this.eyeMat.emissiveIntensity = 0.25 + this.eyeGlow * 4.5;
    this.eyeMat.emissive.setHex(this.phase === 2 ? 0x40fff0 : 0xffa030);
    if (this.keyLight) { this.keyLight.intensity = this.phase === 2 ? 16 : 26; this.keyLight.color.setHex(this.phase === 2 ? 0x6ff0e0 : 0xffb066); }

    let pose;
    if (this.state === 'attack' && this.attack) {
      const a = this.attack;
      a.t += dt;
      const mv = a.mv;
      const name = a.name;
      if (name === 'sweep') pose = this.poseSweep(a.t, mv);
      else if (name === 'slam') pose = this.poseSlam(a.t, mv);
      else if (name === 'thrust') pose = this.poseThrust(a.t, mv);
      else if (name === 'shockwave') pose = this.poseShockwave(a.t, mv);
      else if (name === 'leap') pose = this.poseLeap(a.t, mv);
      else pose = this.poseScarabs(a.t, mv);

      // face the hero during windup only (committed attacks)
      if (a.t < mv.wind * 0.7) this.facing += angleDelta(this.facing, wantFacing) * Math.min(1, dt * 3.2);

      // lunge forward on melee strikes
      if (a.t > mv.wind && a.t < mv.wind + mv.active) {
        const f = new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));
        if (name === 'leap') {
          this.root.position.addScaledVector(f, dt * 9);
          this.root.position.y = Math.sin(((a.t - mv.wind) / mv.active) * Math.PI) * 2.6;
        } else if (name === 'thrust') this.root.position.addScaledVector(f, dt * 6.5);
        else if (name === 'slam') this.root.position.addScaledVector(f, dt * 1.6);
      } else if (name === 'leap' && a.t >= mv.wind + mv.active) {
        this.root.position.y = 0;
      }

      // the moment the blow lands
      if (!a.struck && a.t >= mv.wind) {
        a.struck = true;
        this.dmgWindow = { until: a.t + mv.active, mv, name };
        this.onEvent && this.onEvent('strike', {
          name, mv, pos: this.root.position.clone(),
          dir: new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)),
        });
      }
      if (a.t >= a.total) { this.attack = null; this.state = 'idle'; this.stateT = 0; this.cooldown = this.phase === 2 ? 0.85 : 1.35; }
    } else if (dist > 5.0) {
      // approach
      const f = new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));
      this.facing += angleDelta(this.facing, wantFacing) * Math.min(1, dt * 2.6);
      this.root.position.addScaledVector(new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)), this.speed * dt);
      this.walkPhase = (this.walkPhase || 0) + dt * 3.4;
      pose = this.poseWalk(t, this.walkPhase);
      this.cooldown -= dt;
    } else {
      this.facing += angleDelta(this.facing, wantFacing) * Math.min(1, dt * 3.4);
      this.cooldown -= dt;
      // keep a weapon's distance instead of standing on top of the player
      if (dist < 3.4) this.root.position.addScaledVector(toHero.clone().normalize(), -this.speed * 0.55 * dt);
      pose = this.poseIdle(t);
      if (this.cooldown <= 0 && !hero.dead) this.startMove(this.pickMove(dist));
    }

    if (this.state === 'roar') pose = this.poseRoar(this.stateT);
    if (this.state === 'rise') pose = this.poseRise(this.stateT);
    this.rig.setTarget(pose);
    this.rig.dampTo(this.state === 'attack' ? 14 : 6, dt);
    this.root.rotation.y = this.facing;
    // keep him in the arena
    this.root.position.x = clamp(this.root.position.x, -13.5, 13.5);
    this.root.position.z = clamp(this.root.position.z, -19.5, 19.5);
  }

  getAttackInfo() {
    const a = this.attack;
    if (!a) return null;
    const mv = a.mv;
    if (a.t < mv.wind || a.t > mv.wind + mv.active) return null;
    const dir = new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));
    return {
      pos: this.root.position.clone().add(dir.clone().multiplyScalar(1.6)).setY(1.6),
      tip: this.bladeTip.getWorldPosition(new THREE.Vector3()),
      dir, radius: mv.range * 0.55, arc: mv.arc, damage: mv.dmg, type: mv.kind, name: a.name,
    };
  }

  takeDamage(dmg, hitPos, heavy) {
    if (this.dead || this.dormant) return false;
    this.hp = Math.max(0, this.hp - dmg);
    this.onEvent && this.onEvent('damaged', { dmg, hitPos });
    // heavy attacks can interrupt a windup
    if (heavy && this.attack && this.attack.t < this.attack.mv.wind * 0.6) {
      this.attack = null; this.state = 'idle'; this.stagger = 0.55;
      this.onEvent && this.onEvent('interrupted');
    }
    if (this.hp <= 0) { this.dead = true; this.state = 'dead'; this.stateT = 0; this.onEvent && this.onEvent('defeated'); }
    return true;
  }

  beginRise() { this.dormant = false; this.state = 'rise'; this.stateT = 0; }
  setPhase(p) {
    this.phase = p;
    if (p === 2) { this.cooldown = 0.3; this.speed = 2.15; }
  }
  get worldPos() { return this.root.position; }
}
