import * as THREE from 'three';
import { View, FloorReflection } from './gfx/view.js';
import { loadAll } from './core/assets.js';
import { proceduralStone, proceduralMural } from './gfx/textures.js';
import { Loop } from './core/loop.js';
import { Input } from './core/input.js';
import { Rng, clamp, lerp } from './core/rng.js';
import { Chamber } from './world/chamber.js';
import { Hero } from './chars/hero.js';
import { Boss } from './chars/boss.js';
import { Combat } from './chars/combat.js';
import { CameraRig } from './cam/camera.js';
import { VFX } from './gfx/vfx.js';
import { AudioEngine } from './audio/audio.js';
import { HUD } from './ui/hud.js';
import { I18n } from './ui/i18n.js';
import { TouchControls } from './ui/touch.js';
import { IntroCutscene, Phase2Cutscene, RescueCutscene, EndingCutscene } from './cine/cutscenes.js';

const params = new URLSearchParams(location.search);
const saved = (() => { try { return JSON.parse(localStorage.getItem('anubis-settings') || '{}'); } catch (e) { return {}; } })();
const isTouch = matchMedia('(pointer: coarse)').matches || innerWidth < 820;
const settings = Object.assign({
  quality: isTouch ? 'low' : 'high',
  music: 0.7, sfx: 0.85, lang: 'ar', shake: true,
  touch: isTouch ? 'auto' : 'auto',
}, saved);
const filmMode = params.has('film');
const seed = parseInt(params.get('seed') || '7', 10);

const canvas = document.getElementById('gl');
const view = new View(canvas, settings.quality);
const i18n = new I18n(settings.lang);
const hud = new HUD(i18n);
const input = new Input(canvas);
const touch = new TouchControls(input, i18n);
const audio = new AudioEngine();
const rng = new Rng(seed);

let chamber, hero, boss, camera, vfx, combat, reflection, combatState;

function fatal(msg) {
  const el = document.getElementById('fatal');
  el.classList.remove('hidden');
  el.textContent = String(msg && msg.stack || msg);
  console.error(msg);
}

let stage = 'start';
const mark = (s) => { stage = s; };

async function boot() {
  mark('assets');
  const tex = await loadAll({
    hieroglyph: 'assets/tex-hieroglyph.jpg',
    granite: 'assets/tex-granite.png',
    sandstone: 'assets/tex-sandstone.png',
    mural: 'assets/tex-mural.png',
  });
  if (!tex.hieroglyph) tex.hieroglyph = proceduralStone('sandstone');
  if (!tex.granite) tex.granite = proceduralStone('granite');
  if (!tex.sandstone) tex.sandstone = proceduralStone('sandstone');
  if (!tex.mural) tex.mural = proceduralMural();
  mark('chamber');
  chamber = new Chamber(view.scene, tex, view, seed);
  mark('hero');
  hero = new Hero(view.scene, view);
  mark('boss');
  boss = new Boss(view.scene, view);
  camera = new CameraRig(view, hero);
  camera.colliders = chamber.colliders;
  mark('vfx');
  vfx = new VFX(view.scene, view, chamber);

  if (view.q.reflect > 0) {
    reflection = new FloorReflection(0.012, view.qName === 'ultra' ? 0.6 : 0.45);
    reflection.mesh.scale.set(chamber.W * 0.98, chamber.D * 0.98, 1);
    reflection.mesh.position.z = 0;
    view.scene.add(reflection.mesh);
    view.reflection = reflection;
    view.resize();
  }

  mark('combat');
  combat = new Combat({
    hero, boss, vfx, camera, chamber, audio, hud, view,
    on: (name, data) => onCombatEvent(name, data),
  });

  hero.onEvent = (name, data) => onHeroEvent(name, data);
  boss.onEvent = (name, data) => onBossEvent(name, data);

  mark('ui');
  audio.setVolumes(settings.music, settings.sfx);
  applyQuality(settings.quality, true);
  setupUI();
  mark('ready');
  hud.show(false);
  document.getElementById('loading').classList.add('gone');

  if (filmMode) startFilm();
  else toTitle();
  mark('running');
  loop.start();
}

// ---------------------------------------------------------------- events
function onHeroEvent(name, data) {
  switch (name) {
    case 'swing': audio.swing(data && data.heavy); break;
    case 'attackActive': {
      const tr = vfx.addTrail(hero.bladeTip, hero.bladeMid, 0xffe6b0, 0.22);
      break;
    }
    case 'roll': audio.whoosh(); break;
    case 'hurt': hud.flash(0.12, 90); break;
    case 'blocked': hud.flash(0.06, 70); break;
    case 'flask': audio.flask(); vfx.embers(hero.root.position.clone().setY(1.2), 14, 0.4); break;
    case 'healed': vfx.embers(hero.root.position.clone().setY(1.3), 24, 0.6); break;
    case 'downed': startRescue(); break;
    case 'exhausted': hud.hint(i18n.t('exhausted'), 1.2); break;
    case 'flaskEmpty': hud.hint(i18n.t('noFlasks'), 1.4); break;
  }
}
function onBossEvent(name, data) {
  switch (name) {
    case 'strike': combat.bossStrike(data); break;
    case 'damaged': hud.flash(0.05, 60); break;
    case 'defeated': startEnding(); break;
    case 'windup': audio.swing(true); break;
  }
}
function onCombatEvent(name, data) {
  if (name === 'perfectDodge') { hud.flash(0.18, 120); hud.hint('Perfect dodge', 1.0); }
}

// ---------------------------------------------------------------- state machine
let mode = 'boot';         // title | intro | fight | cutscene | ending | film
let cutscene = null;
let timeScaleTarget = 1;
let finisherT = 0;
let lockOn = false;
let hintShown = false;

function toTitle() {
  mode = 'title';
  document.getElementById('title-screen').classList.remove('hidden');
  document.getElementById('options-screen').classList.add('hidden');
  document.getElementById('controls-screen').classList.add('hidden');
  document.getElementById('pause-screen').classList.add('hidden');
  hud.show(false);
  hud.fadeTo(0, 400);
  document.getElementById('title-text').textContent = i18n.t('title');
  document.getElementById('title-sub').textContent = i18n.t('subtitle');
  setMenuLabels();
  hero.root.position.set(0, 0, 12); hero.facing = Math.PI;
  boss.dormant = true; boss.hp = boss.maxHp;
  chamber.igniteAll(false);
  chamber.igniteBrazier(0, true); chamber.igniteBrazier(1, true);
  chamber.lights.ambient.intensity = 1.1; chamber.lights.hemi.intensity = 0.8;
  // one torch flickering, slow camera drift
  camera.cine = null;
  camera.yaw = Math.PI; camera.pitch = 0.2;
  if (!audio.playing) audio.startMusic(1);
}

function setMenuLabels() {
  const q = (s) => document.querySelector(s);
  q('[data-act="play"]').textContent = i18n.t('play');
  q('[data-act="options"]').textContent = i18n.t('options');
  q('[data-act="controls"]').textContent = i18n.t('controls');
  q('[data-act="film"]').textContent = i18n.t('film');
  document.querySelectorAll('#pause-screen .btn').forEach((b) => {
    const k = b.dataset.act;
    if (k === 'resume') b.textContent = i18n.t('resume');
    if (k === 'restart') b.textContent = i18n.t('restart');
    if (k === 'totitle') b.textContent = i18n.t('totitle');
    if (k === 'options') b.textContent = i18n.t('options');
  });
}

function startGame() {
  document.getElementById('title-screen').classList.add('hidden');
  document.getElementById('pause-screen').classList.add('hidden');
  audio.init(); audio.resume(); audio.setVolumes(settings.music, settings.sfx);
  hud.show(false);
  hud.fadeTo(1, 300);
  // reset the fight
  hero.hp = hero.maxHp; hero.stamina = hero.maxStamina; hero.flasks = hero.maxFlasks;
  hero.state = 'idle'; hero.dead = false; hero.root.position.set(0, 0, 17.5); hero.facing = Math.PI;
  boss.hp = boss.maxHp; boss.dead = false; boss.dormant = true; boss.phase = 1; boss.state = 'idle';
  boss.root.position.set(0, 0, -14); boss.root.position.y = 0; boss.root.visible = true;
  boss.eyeMat.emissiveIntensity = 0.4;
  boss.rig.snapTo(boss.poseBase());
  chamber.setPhase(0); chamber.openSarcophagus(0); chamber.igniteAll(false);
  chamber.glowPanels.forEach((p) => (p.mat.emissiveIntensity = 0));
  view.post.params.phase = 0; view.post.params.mono = 0; view.post.params.exposure = 1;
  lockOn = false; hintShown = false;
  mode = 'cutscene';
  cutscene = new IntroCutscene('intro', { camera, hud, audio, chamber, hero, boss, vfx, post: view.post, view, i18n });
  if (params.has('nointro')) cutscene.tl.t = 39.4;   // dev: jump straight into the fight
  cutscene.onDone = () => {
    cutscene.cleanup(); cutscene = null;
    mode = 'fight';
    hud.show(true); hud.showBoss(true);
    camera.clearCine();
    hud.hint(i18n.t('hintCombat'), 6);
    if (settings.touch !== 'off' && (isTouch || settings.touch === 'on')) touch.setVisible(true);
    input.enabled = true;
    input.usePointerLock = !isTouch;
  };
}

function startRescue() {
  if (mode !== 'fight') return;
  mode = 'cutscene';
  cutscene = new RescueCutscene('rescue', { camera, hud, audio, chamber, hero, boss, vfx, post: view.post, view, i18n });
  cutscene.onDone = () => {
    cutscene.cleanup(); cutscene = null;
    mode = 'fight';
    camera.clearCine();
  };
}
function startPhase2() {
  mode = 'cutscene';
  boss.attack = null;
  cutscene = new Phase2Cutscene('phase2', { camera, hud, audio, chamber, hero, boss, vfx, post: view.post, view, i18n });
  cutscene.onDone = () => {
    cutscene.cleanup(); cutscene = null;
    mode = 'fight'; camera.clearCine();
    hud.showBoss(true);
    hud.hint(i18n.t('bossName'), 2.5);
  };
}
function startEnding() {
  if (mode === 'ending') return;
  mode = 'ending';
  finisherT = 0;
  timeScaleTarget = 0.35;
  view.post.params.mono = 0.4;
  hud.show(false);
  camera.shake(0.8);
  setTimeout(() => {
    cutscene = new EndingCutscene('ending', { camera, hud, audio, chamber, hero, boss, vfx, post: view.post, view, i18n });
    cutscene.onDone = () => {
      cutscene.cleanup();
      mode = 'title';
      setTimeout(() => { hud.fadeTo(1, 400); setTimeout(() => toTitle(), 500); }, 600);
    };
  }, 900);
}

// ---------------------------------------------------------------- per-frame
let fpsAcc = 0, fpsFrames = 0, fps = 60;
let debugOn = false;
let filmBotState = null;
let cineShotT = 0, cineShot = 0;

function update(dt, t) {
  input.update();
  audio.update();

  if (input.consume('pause')) {
    if (mode === 'fight') setPaused(true);
    else if (mode === 'paused') setPaused(false);
  }
  if (input.consume('debug')) toggleDebug();

  // slow-motion bookkeeping
  let want = timeScaleTarget;
  if (combat && combat.perfect > 0) want = 0.32;
  if (mode === 'ending' && finisherT < 1.1) want = 0.3;
  loop.timeScale = lerp(loop.timeScale, want, 1 - Math.exp(-9 * dt));

  switch (mode) {
    case 'title': {
      chamber.update(dt, t);
      hero.rig.setTarget(hero.poseIdle(t)); hero.rig.dampTo(6, dt);
      boss.rig.setTarget(boss.poseIdle(t)); boss.rig.dampTo(4, dt);
      // slow drift through the dark chamber
      const a = t * 0.055;
      camera.setCine(
        new THREE.Vector3(Math.sin(a) * 9.5, 3.4 + Math.sin(t * 0.13) * 0.7, 6 + Math.cos(a) * 8.5),
        new THREE.Vector3(0, 3.0, -12), 50,
      );
      camera.update(dt, null, null);
      break;
    }
    case 'cutscene': {
      chamber.update(dt, t);
      const cs = cutscene;
      if (cs) {
        cs.update(dt);
        hero.update(dt, t, cs.walkInput, 0);
        boss.update(dt, t, hero);
      }
      camera.update(dt, null, null);
      break;
    }
    case 'fight': {
      chamber.update(dt, t);
      if (input.consume('lock')) lockOn = !lockOn;
      const target = lockOn && !boss.dead ? boss.root.position : null;
      hero.lockedOn = !!target;
      hero.lockTarget = target;
      hero.update(dt, t, input, camera.yaw);
      boss.update(dt, t, hero);
      combat.update(dt, t);
      vfx.ambient(dt, chamber);
      camera.occluders = boss.dead ? [] : [{ x: boss.root.position.x, z: boss.root.position.z, r: 1.25 }];
      camera.update(dt, input, target ? target.clone().setY(1.8) : null);
      if (lockOn && target) hud.setLockScreen(target.clone().setY(2.6), view.camera);
      // footsteps
      if (hero.state !== 'roll' && hero.speed !== 0 && Math.floor(hero.stepAcc / Math.PI) !== Math.floor((hero.stepAcc - 0.1) / Math.PI)) audio.step();
      // phase 2 at half health
      if (boss.phase === 1 && boss.hp <= boss.maxHp * 0.5 && !boss.dead) startPhase2();
      // finishing blow: a beat of slow motion before the ending
      if (mode === 'ending') break;
      break;
    }
    case 'ending': {
      chamber.update(dt, t);
      finisherT += dt;
      if (finisherT < 0.9) {
        const bp = boss.root.position;
        const d = new THREE.Vector3().subVectors(bp, hero.root.position).normalize();
        camera.setCine(
          new THREE.Vector3(bp.x + d.x * 3.2, 2.6, bp.z + d.z * 3.2),
          new THREE.Vector3(bp.x, 2.0, bp.z), 40, 0.6,
        );
      }
      hero.update(dt, t, input, camera.yaw);
      boss.update(dt, t, hero);
      camera.update(dt, null, null);
      if (cutscene) { const cs = cutscene; cs.update(dt); }
      break;
    }
    case 'film': {
      chamber.update(dt, t);
      filmBot(dt, t);
      hero.update(dt, t, input, camera.yaw);
      boss.update(dt, t, hero);
      combat.update(dt, t);
      vfx.ambient(dt, chamber);
      filmCamera(dt, t);
      if (boss.phase === 1 && boss.hp <= boss.maxHp * 0.5 && !boss.dead) startPhase2Film();
      break;
    }
    default: break;
  }

  vfx.update(dt);
  if (reflection) { reflection.uniforms.uRipple.value = chamber.ripple; }
  hud.update(dt, hero, boss, mode === 'fight' && lockOn ? boss.root.position : null);
  if (debugOn) drawDebug(dt);
  input.clearFrame();
}

function frame(dt, alpha) {
  fpsAcc += dt; fpsFrames++;
  if (fpsAcc > 0.5) { fps = fpsFrames / fpsAcc; fpsAcc = 0; fpsFrames = 0; }
  view.post.params.vignette = 0.85;
  view.post.params.grain = settings.quality === 'low' ? 0.02 : 0.035;
  view.render(dt);
}

// ---------------------------------------------------------------- pause / options
let pausedFrom = 'fight';
function setPaused(on) {
  if (on && (mode === 'fight' || mode === 'film')) {
    pausedFrom = mode; mode = 'paused';
    document.getElementById('pause-screen').classList.remove('hidden');
    input.enabled = false;
  } else if (!on && mode === 'paused') {
    mode = pausedFrom;
    document.getElementById('pause-screen').classList.add('hidden');
    input.enabled = true;
  }
}

function applyQuality(name, silent) {
  settings.quality = name;
  view.setQuality(name);
  if (reflection) {
    const on = view.q.reflect > 0;
    reflection.mesh.visible = on;
    if (on) view.resize();
  }
  saveSettings();
  document.querySelectorAll('#opt-quality button').forEach((b) => b.classList.toggle('on', b.dataset.v === name));
}
function saveSettings() { try { localStorage.setItem('anubis-settings', JSON.stringify(settings)); } catch (e) {} }

function setupUI() {
  const q = (s) => document.querySelector(s);
  q('[data-act="play"]').onclick = () => startGame();
  q('[data-act="options"]').onclick = () => { document.getElementById('options-screen').classList.remove('hidden'); };
  q('[data-act="controls"]').onclick = () => { buildControls(); document.getElementById('controls-screen').classList.remove('hidden'); };
  q('[data-act="film"]').onclick = () => startFilm();
  document.querySelectorAll('[data-act="back"]').forEach((b) => (b.onclick = () => {
    document.getElementById('options-screen').classList.add('hidden');
    document.getElementById('controls-screen').classList.add('hidden');
  }));
  document.querySelectorAll('#pause-screen .btn').forEach((b) => {
    b.onclick = () => {
      const a = b.dataset.act;
      if (a === 'resume') setPaused(false);
      if (a === 'restart') { setPaused(false); startGame(); }
      if (a === 'totitle') { setPaused(false); hud.show(false); hud.showBoss(false); toTitle(); }
      if (a === 'options') document.getElementById('options-screen').classList.remove('hidden');
    };
  });
  const seg = (id, fn) => {
    document.querySelectorAll(`#${id} button`).forEach((b) => {
      b.onclick = () => { document.querySelectorAll(`#${id} button`).forEach((x) => x.classList.remove('on')); b.classList.add('on'); fn(b.dataset.v); };
      if (b.dataset.v === settings[id.replace('opt-', '')]) b.classList.add('on');
    });
  };
  seg('opt-quality', (v) => applyQuality(v));
  seg('opt-lang', (v) => { settings.lang = v; i18n.set(v); saveSettings(); setMenuLabels(); hud.relabel(); });
  seg('opt-shake', (v) => { settings.shake = v === 'on'; saveSettings(); });
  seg('opt-touch', (v) => {
    settings.touch = v; saveSettings();
    const on = v === 'on' || (v === 'auto' && isTouch);
    touch.setVisible(on && (mode === 'fight' || mode === 'film'));
  });
  const mus = document.getElementById('opt-music');
  const sfx = document.getElementById('opt-sfx');
  mus.value = settings.music * 100; sfx.value = settings.sfx * 100;
  mus.oninput = () => { settings.music = mus.value / 100; audio.setVolumes(settings.music, settings.sfx); saveSettings(); };
  sfx.oninput = () => { settings.sfx = sfx.value / 100; audio.setVolumes(settings.music, settings.sfx); saveSettings(); };
  // mark current values
  document.querySelectorAll('#opt-lang button').forEach((b) => b.classList.toggle('on', b.dataset.v === settings.lang));
  document.querySelectorAll('#opt-shake button').forEach((b) => b.classList.toggle('on', (b.dataset.v === 'on') === settings.shake));
  document.querySelectorAll('#opt-touch button').forEach((b) => b.classList.toggle('on', b.dataset.v === settings.touch));
  i18n.onChange(() => setMenuLabels());
}

function buildControls() {
  const rows = [
    ['c_move', 'W A S D'], ['c_cam', 'Mouse / drag'], ['c_light', 'J / Left click'], ['c_heavy', 'K / Right click'],
    ['c_roll', 'Space'], ['c_block', 'L (hold)'], ['c_flask', 'F'], ['c_lock', 'Q'], ['c_pause', 'Esc'], ['c_debug', 'F1'],
  ];
  document.getElementById('controls-grid').innerHTML = rows.map(([k, v]) => `<div>${i18n.t(k)} <b>${v}</b></div>`).join('');
}

// ---------------------------------------------------------------- film mode (bot)
function startFilm() {
  document.getElementById('title-screen').classList.add('hidden');
  audio.init(); audio.resume();
  hero.hp = hero.maxHp; hero.stamina = hero.maxStamina; hero.flasks = hero.maxFlasks;
  hero.dead = false; hero.root.position.set(0, 0, 12); hero.facing = Math.PI;
  boss.hp = boss.maxHp; boss.dead = false; boss.dormant = false; boss.phase = 1;
  boss.root.position.set(0, 0, -10); boss.root.visible = true;
  chamber.igniteAll(true); chamber.openSarcophagus(1);
  hud.show(false); hud.showBoss(false);
  document.getElementById('film-hud').classList.remove('hidden');
  hud.letterbox(true);
  hud.fadeTo(0, 700);
  mode = 'film';
  filmBotState = { rng: new Rng(seed * 7 + 3), t: 0, nextAction: 0, blockUntil: 0 };
  camera.clearCine();
  audio.startMusic(1);
  view.post.params.phase = 0;
}
function startPhase2Film() {
  boss.attack = null;
  boss.setPhase(2);
  view.post.params.phase = 1;
  audio.setPhase(2);
  chamber.igniteAll(false);
  chamber.waveGlow(1);
  for (let i = 0; i < 60; i++) {
    const side = i % 2 ? 1 : -1;
    vfx.scarabP.spawn({ x: side * 15, y: 1.4 + Math.random() * 4, z: -18 + Math.random() * 34, vx: -side * 2, vy: 0, vz: 0, life: 3, size: 0.18, color: 0x8ff0e0, gravity: 0, drag: 0.4 });
  }
}
function filmBot(dt, t) {
  const b = filmBotState;
  b.t += dt;
  const bp = boss.root.position, hp = hero.root.position;
  const dist = hp.distanceTo(bp);
  const to = new THREE.Vector3().subVectors(bp, hp).setY(0).normalize();
  // steer
  input.move.x = to.x * 0.6 + Math.sin(t * 0.9) * 0.35;
  input.move.y = to.z * 0.6 + Math.cos(t * 1.1) * 0.35;
  // keep a duel distance
  if (dist < 2.4) { input.move.x *= -0.6; input.move.y *= -0.6; }
  if (b.t > b.nextAction) {
    b.nextAction = b.t + 0.45 + b.rng.range(0, 0.5);
    const r = b.rng.next();
    const bossWindingUp = boss.attack && boss.attack.t < boss.attack.mv.wind;
    if (bossWindingUp && dist < 6 && r < 0.5) { input.hit.roll = true; }
    else if (dist < 4.2) { if (r < 0.62) input.hit.light = true; else if (r < 0.82) input.hit.heavy = true; else input.held.block = true; }
    else if (hero.hp < 55 && hero.flasks > 0 && r < 0.3) input.hit.flask = true;
  }
  if (boss.attack && boss.attack.t > boss.attack.mv.wind * 0.8) input.held.block = false;
  input.held.run = dist > 6;
}
function filmCamera(dt, t) {
  cineShotT += dt;
  if (cineShotT > 7.5) { cineShotT = 0; cineShot = (cineShot + 1) % 4; }
  const mid = new THREE.Vector3().addVectors(hero.root.position, boss.root.position).multiplyScalar(0.5);
  const d = new THREE.Vector3().subVectors(boss.root.position, hero.root.position);
  const ang = Math.atan2(d.x, d.z);
  let pos, look, fov = 44;
  const orbit = t * 0.18;
  switch (cineShot) {
    case 0:
      pos = new THREE.Vector3(mid.x + Math.sin(ang + 1.6) * 8, 2.6, mid.z + Math.cos(ang + 1.6) * 8);
      look = mid.clone().setY(1.8); break;
    case 1:
      pos = new THREE.Vector3(hero.root.position.x + Math.sin(ang + Math.PI) * 2.2, 1.5, hero.root.position.z + Math.cos(ang + Math.PI) * 2.2);
      look = boss.root.position.clone().setY(2.2); fov = 40; break;
    case 2:
      pos = new THREE.Vector3(mid.x + Math.sin(orbit) * 6.5, 4.4, mid.z + Math.cos(orbit) * 6.5);
      look = mid.clone().setY(1.2); fov = 50; break;
    default:
      pos = new THREE.Vector3(boss.root.position.x + Math.sin(ang) * 3.4, 3.2, boss.root.position.z + Math.cos(ang) * 3.4);
      look = hero.root.position.clone().setY(1.4); fov = 46;
  }
  camera.setCine(pos, look, fov, cineShotT < 0.1);
  camera.update(dt, null, null);
  document.getElementById('film-state').textContent = `shot ${cineShot + 1} · boss ${Math.round(boss.hp)} · hero ${Math.round(hero.hp)}`;
}

// ---------------------------------------------------------------- debug overlay (F1)
function toggleDebug() {
  debugOn = !debugOn;
  document.getElementById('debug').classList.toggle('hidden', !debugOn);
  if (debugOn) {
    if (!debugHelpers) {
      debugHelpers = new THREE.Group();
      view.scene.add(debugHelpers);
      const mk = (r, c) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color: c, wireframe: true, transparent: true, opacity: 0.45 }));
        debugHelpers.add(m); return m;
      };
      debugHelpers.heroHit = mk(1.6, 0x66ff88);
      debugHelpers.bossHit = mk(2.4, 0xff5566);
      debugHelpers.heroBox = mk(0.45, 0x88ccff);
      debugHelpers.bossBox = mk(0.95, 0xffaa44);
      debugHelpers.heroHit.visible = debugHelpers.bossHit.visible = false;
    }
  }
}
let debugHelpers = null;
function drawDebug() {
  const el = document.getElementById('debug');
  const heroInfo = hero.getAttackInfo();
  debugHelpers.heroHit.visible = !!heroInfo;
  if (heroInfo) { debugHelpers.heroHit.position.copy(heroInfo.pos); debugHelpers.heroHit.scale.setScalar(heroInfo.radius / 1.6); }
  const bi = boss.getAttackInfo();
  debugHelpers.bossHit.visible = !!bi;
  if (bi) { debugHelpers.bossHit.position.copy(bi.pos); debugHelpers.bossHit.scale.setScalar(bi.radius / 2.4); }
  debugHelpers.heroBox.position.copy(hero.root.position).setY(1.0);
  debugHelpers.bossBox.position.copy(boss.root.position).setY(1.6);
  el.textContent = [
    `fps        ${fps.toFixed(0)}`,
    `mode       ${mode}`,
    `hero       ${hero.state} hp ${hero.hp.toFixed(0)} st ${hero.stamina.toFixed(0)} flasks ${hero.flasks}`,
    `hero pose  ${hero.rig.j.chest.rotation.x.toFixed(2)}`,
    `boss       ${boss.state} ${boss.attack ? boss.attack.name + ' t=' + boss.attack.t.toFixed(2) : ''} hp ${boss.hp.toFixed(0)}`,
    `boss ai    cooldown ${boss.cooldown.toFixed(2)} phase ${boss.phase}`,
    `particles  ${vfx.sparks.alive + vfx.embers.alive + vfx.sand.alive + vfx.dust.alive}`,
    `quality    ${view.qName}  post ${view.post.enabled ? 'on' : 'off'}  reflect ${reflection ? 'on' : 'off'}`,
    `timeScale  ${loop.timeScale.toFixed(2)}`,
  ].join('\n');
}

// ---------------------------------------------------------------- go
const loop = new Loop({ update, frame });
window.__G = {
  get stage() { return stage; },
  view, i18n, hud, input, audio, get hero() { return hero; }, get boss() { return boss; },
  get chamber() { return chamber; }, get camera() { return camera; }, get combat() { return combat; },
  get mode() { return mode; }, get fps() { return fps; }, get loop() { return loop; },
  startGame, startFilm, toTitle, setPaused,
};
boot().catch(fatal);
window.addEventListener('error', (e) => { console.error(e.error || e.message); });
window.addEventListener('unhandledrejection', (e) => console.error(e.reason));
