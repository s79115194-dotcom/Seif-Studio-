import * as THREE from 'three';
import { clamp, lerp, damp } from '../core/rng.js';

// A humanoid built from primitives, with named joints. The animation system only
// ever writes joint rotations, so the same rig drives the hero and the Keeper.
export const JOINTS = [
  'hips', 'spine', 'chest', 'neck', 'head',
  'shoulderL', 'upperArmL', 'foreArmL', 'handL',
  'shoulderR', 'upperArmR', 'foreArmR', 'handR',
  'thighL', 'shinL', 'footL',
  'thighR', 'shinR', 'footR',
];

function capsule(len, r1, r2, mat) {
  const g = new THREE.CapsuleGeometry((r1 + r2) * 0.5, Math.max(0.01, len - (r1 + r2)), 6, 10);
  const m = new THREE.Mesh(g, mat);
  return m;
}

export class Rig {
  constructor(spec = {}) {
    const s = Object.assign({
      height: 1.85, bulk: 1, skin: 0xb07a52, linen: 0xd8cbb0, leather: 0x4a3323,
      gold: 0xd8b46a, steel: 0xbfc6cc, eye: 0x2a1a10, hair: 0x241a14, bare: false,
    }, spec);
    this.spec = s;
    const h = s.height;
    this.h = h;
    this.root = new THREE.Group();
    this.j = {};
    this.meshes = [];

    const M = (o) => new THREE.MeshStandardMaterial(o);
    this.mat = {
      skin: M({ color: s.skin, roughness: 0.72, metalness: 0.0 }),
      linen: M({ color: s.linen, roughness: 0.9, metalness: 0.0 }),
      leather: M({ color: s.leather, roughness: 0.55, metalness: 0.08 }),
      gold: M({ color: s.gold, roughness: 0.26, metalness: 0.95, envMapIntensity: 1.3 }),
      steel: M({ color: s.steel, roughness: 0.22, metalness: 1.0, envMapIntensity: 1.5 }),
      hair: M({ color: s.hair, roughness: 0.8 }),
      eye: M({ color: s.eye, roughness: 0.3, emissive: new THREE.Color(0x000000) }),
      dark: M({ color: 0x1a1410, roughness: 0.7 }),
    };

    const J = (name, parent, x, y, z) => {
      const o = new THREE.Object3D();
      o.position.set(x, y, z);
      (parent ? parent : this.root).add(o);
      this.j[name] = o;
      o.rotation.order = 'XYZ';
      return o;
    };
    const add = (parent, mesh, y = 0, x = 0, z = 0) => {
      mesh.position.set(x, y, z);
      mesh.castShadow = true; mesh.receiveShadow = true;
      parent.add(mesh); this.meshes.push(mesh); return mesh;
    };

    const hipY = h * 0.52;
    const hips = J('hips', null, 0, hipY, 0);
    // pelvis
    const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(h * 0.085 * s.bulk, h * 0.06, 4, 10), this.mat.leather);
    pelvis.rotation.z = Math.PI / 2; add(hips, pelvis, 0, 0, 0);

    const spine = J('spine', hips, 0, h * 0.045, 0);
    const chest = J('chest', spine, 0, h * 0.11, 0);
    // torso: tapered box-ish capsule
    const torso = capsule(h * 0.29, h * 0.090 * s.bulk, h * 0.070 * s.bulk, this.mat.skin);
    torso.scale.z = 0.78;
    add(chest, torso, h * 0.02, 0, 0);
    if (!s.bare) {
      const vest = capsule(h * 0.25, h * 0.096 * s.bulk, h * 0.082 * s.bulk, this.mat.linen);
      vest.scale.z = 0.86; add(chest, vest, h * 0.025, 0, 0);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(h * 0.035, h * 0.32, h * 0.14), this.mat.leather);
      strap.rotation.z = 0.36; add(chest, strap, h * 0.03, h * 0.03, h * 0.02);
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.098 * s.bulk, h * 0.098 * s.bulk, h * 0.035, 12), this.mat.leather);
      belt.rotation.z = Math.PI / 2; add(hips, belt, h * 0.01, 0, 0);
    }
    const neck = J('neck', chest, 0, h * 0.145, 0);
    add(neck, capsule(h * 0.07, h * 0.032, h * 0.034, this.mat.skin), h * 0.02);
    const head = J('head', neck, 0, h * 0.075, 0);
    // skull
    const skull = new THREE.Mesh(new THREE.SphereGeometry(h * 0.065, 16, 14), this.mat.skin);
    skull.scale.set(0.92, 1.06, 1.0); add(head, skull, h * 0.035);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(h * 0.068, h * 0.042, h * 0.078), this.mat.skin);
    add(head, jaw, h * 0.008, 0, h * 0.004);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(h * 0.011, 8, 8), this.mat.eye);
      add(head, eye, h * 0.042, sx * h * 0.026, h * 0.062);
    }
    if (s.headWrap) {
      // linen head wrap, kept off the shoulders so it never fights the rig
      const wrap = new THREE.Mesh(new THREE.SphereGeometry(h * 0.079, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), this.mat.linen);
      wrap.scale.set(0.95, 1.02, 1.02); add(head, wrap, h * 0.038, 0, 0);
      const knot = new THREE.Mesh(new THREE.BoxGeometry(h * 0.05, h * 0.03, h * 0.02), this.mat.linen);
      add(head, knot, h * 0.03, -h * 0.075, -h * 0.03);
      const brow = new THREE.Mesh(new THREE.TorusGeometry(h * 0.068, h * 0.009, 6, 18), this.mat.leather);
      brow.rotation.x = Math.PI / 2 + 0.18; add(head, brow, h * 0.052, 0, h * 0.004);
      const chin = new THREE.Mesh(new THREE.BoxGeometry(h * 0.085, h * 0.028, h * 0.03), this.mat.leather);
      add(head, chin, -h * 0.012, 0, h * 0.045);
    }
    if (s.hair) {
      const hair = new THREE.Mesh(new THREE.SphereGeometry(h * 0.076, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), this.mat.hair);
      hair.scale.set(0.95, 1.0, 1.02); add(head, hair, h * 0.042, 0, -h * 0.004);
    }

    const arm = (side) => {
      const sx = side === 'L' ? -1 : 1;
      const sh = J('shoulder' + side, chest, sx * h * 0.105 * s.bulk, h * 0.105, 0);
      add(sh, new THREE.Mesh(new THREE.SphereGeometry(h * 0.045 * s.bulk, 10, 8), this.mat.skin), 0);
      const ua = J('upperArm' + side, sh, 0, 0, 0);
      add(ua, capsule(h * 0.22, h * 0.033, h * 0.028, this.mat.skin), -h * 0.11);
      if (!s.bare) add(ua, capsule(h * 0.14, h * 0.042, h * 0.038, this.mat.linen), -h * 0.09);
      const fa = J('foreArm' + side, ua, 0, -h * 0.22, 0);
      add(fa, capsule(h * 0.20, h * 0.028, h * 0.023, this.mat.skin), -h * 0.10);
      if (!s.bare) add(fa, capsule(h * 0.07, h * 0.034, h * 0.032, this.mat.leather), -h * 0.16);
      const hand = J('hand' + side, fa, 0, -h * 0.20, 0);
      // relaxed hand, fingers gently curled: one block plus a thumb nub
      const palm = new THREE.Mesh(new THREE.BoxGeometry(h * 0.045, h * 0.075, h * 0.062), this.mat.skin);
      palm.rotation.x = 0.28; add(hand, palm, -h * 0.03);
      const fingers = new THREE.Mesh(new THREE.BoxGeometry(h * 0.042, h * 0.035, h * 0.055), this.mat.skin);
      fingers.rotation.x = 0.85; add(hand, fingers, -h * 0.072, 0, h * 0.012);
      const thumb = new THREE.Mesh(new THREE.BoxGeometry(h * 0.022, h * 0.045, h * 0.024), this.mat.skin);
      thumb.rotation.z = sx * 0.7; add(hand, thumb, -h * 0.035, sx * h * 0.026, h * 0.02);
      return { sh, ua, fa, hand };
    };
    const leg = (side) => {
      const sx = side === 'L' ? -1 : 1;
      const th = J('thigh' + side, hips, sx * h * 0.055, -h * 0.02, 0);
      add(th, capsule(h * 0.26, h * 0.048, h * 0.040, this.mat.skin), -h * 0.13);
      if (!s.bare) add(th, capsule(h * 0.13, h * 0.06, h * 0.05, this.mat.linen), -h * 0.10);
      const sh2 = J('shin' + side, th, 0, -h * 0.26, 0);
      add(sh2, capsule(h * 0.26, h * 0.040, h * 0.028, this.mat.skin), -h * 0.13);
      if (!s.bare) add(sh2, capsule(h * 0.10, h * 0.048, h * 0.044, this.mat.leather), -h * 0.20);
      const ft = J('foot' + side, sh2, 0, -h * 0.26, 0);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(h * 0.062, h * 0.05, h * 0.15), this.mat.leather);
      add(ft, boot, h * 0.01, 0, h * 0.035);
      return { th, sh: sh2, ft };
    };
    this.arms = { L: arm('L'), R: arm('R') };
    this.legs = { L: leg('L'), R: leg('R') };

    // resting pose values, so damping starts somewhere sensible
    this.cur = {};
    for (const n of JOINTS) this.cur[n] = [0, 0, 0];
    this.target = {};
    for (const n of JOINTS) this.target[n] = [0, 0, 0];
    this.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  }

  setTarget(pose) {
    for (const n of JOINTS) {
      const p = pose[n];
      const t = this.target[n];
      if (p) { t[0] = p[0]; t[1] = p[1]; t[2] = p[2]; } else { t[0] = t[1] = t[2] = 0; }
    }
  }
  // Blend the live joints toward the target pose. Higher lambda = snappier.
  dampTo(lambda, dt) {
    for (const n of JOINTS) {
      const c = this.cur[n], t = this.target[n], j = this.j[n];
      c[0] = damp(c[0], t[0], lambda, dt);
      c[1] = damp(c[1], t[1], lambda, dt);
      c[2] = damp(c[2], t[2], lambda, dt);
      j.rotation.set(c[0], c[1], c[2]);
    }
  }
  snapTo(pose) {
    this.setTarget(pose);
    for (const n of JOINTS) { const t = this.target[n], c = this.cur[n]; c[0] = t[0]; c[1] = t[1]; c[2] = t[2]; this.j[n].rotation.set(t[0], t[1], t[2]); }
  }
  get(name) { return this.j[name]; }
  worldPos(name, out = new THREE.Vector3()) { return this.j[name].getWorldPosition(out); }
}
