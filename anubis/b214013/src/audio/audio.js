import { clamp } from '../core/rng.js';

// Everything you hear is synthesised in WebAudio: a Hijaz-mode score for the tomb,
// a colder second movement, and all the impact sounds. No audio files.
const HIJAZ = [0, 1, 4, 5, 7, 8, 11, 12];   // semitones over the root
const root = 146.83;                          // D3

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.musicVol = 0.7; this.sfxVol = 0.85;
    this.phase = 1;
    this.playing = false;
    this.nextBeat = 0;
    this.beat = 0;
    this.tempo = 66;
    this.droneNodes = [];
    this.melodyIndex = 0;
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.9;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.ratio.value = 4; this.comp.attack.value = 0.004; this.comp.release.value = 0.25;
    this.master.connect(this.comp); this.comp.connect(c.destination);
    this.musicBus = c.createGain(); this.musicBus.gain.value = this.musicVol * 0.5; this.musicBus.connect(this.master);
    this.sfxBus = c.createGain(); this.sfxBus.gain.value = this.sfxVol * 0.8; this.sfxBus.connect(this.master);
    this.verb = this.makeVerb(2.6, 2.2);
    this.verb.connect(this.master);
    // noise buffer reused by percussion and whooshes
    const len = c.sampleRate * 2;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.ready = true;
    this.resume();
  }
  makeVerb(seconds = 2.4, decay = 2.0) {
    const c = this.ctx;
    const conv = c.createConvolver();
    const len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    conv.buffer = buf;
    const g = c.createGain(); g.gain.value = 0.28;
    const out = c.createGain();
    conv.connect(g); g.connect(out);
    out.conv = conv;
    return out;
  }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
  setVolumes(music, sfx) {
    this.musicVol = music; this.sfxVol = sfx;
    if (this.musicBus) this.musicBus.gain.value = music * 0.5;
    if (this.sfxBus) this.sfxBus.gain.value = sfx * 0.8;
  }

  // ---------- instruments ----------
  noiseBurst({ dur = 0.3, freq = 900, q = 1.2, gain = 0.4, type = 'bandpass', bus = null, verb = 0.2, sweep = 0 }) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime;
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    if (sweep) { f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, freq + sweep), t + dur); }
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(bus || this.sfxBus);
    if (verb > 0 && this.verb) { const vg = c.createGain(); vg.gain.value = verb; g.connect(vg); vg.connect(this.verb); }
    src.start(t); src.stop(t + dur + 0.05);
  }
  tone({ freq = 220, type = 'sine', dur = 0.4, gain = 0.3, at = 0, glide = 0, bus = null, verb = 0.25, detune = 0 }) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime + at;
    const o = c.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = detune;
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * glide), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || this.sfxBus);
    if (verb > 0 && this.verb) { const vg = c.createGain(); vg.gain.value = verb; g.connect(vg); vg.connect(this.verb); }
    o.start(t); o.stop(t + dur + 0.05);
  }
  drum({ gain = 0.5, pitch = 70, dur = 0.5, verb = 0.35 }) {
    if (!this.ready) return;
    this.tone({ freq: pitch, type: 'sine', dur, gain, glide: 0.45, verb, bus: this.musicBus });
    this.noiseBurst({ dur: dur * 0.5, freq: 180, q: 0.8, gain: gain * 0.35, type: 'lowpass', bus: this.musicBus, verb });
  }
  frameDrum(gain = 0.28) {
    if (!this.ready) return;
    this.noiseBurst({ dur: 0.12, freq: 1500, q: 2.2, gain, bus: this.musicBus, verb: 0.3 });
    this.tone({ freq: 240, type: 'triangle', dur: 0.12, gain: gain * 0.5, glide: 0.7, verb: 0.2, bus: this.musicBus });
  }
  ney(freq, dur = 0.9, gain = 0.16) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = freq;
    const lfo = c.createOscillator(); lfo.frequency.value = 5.2;
    const lg = c.createGain(); lg.gain.value = freq * 0.008;
    lfo.connect(lg); lg.connect(o.frequency);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.09);
    g.gain.setValueAtTime(gain, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400;
    o.connect(f); f.connect(g); g.connect(this.musicBus);
    const vg = c.createGain(); vg.gain.value = 0.5; g.connect(vg); vg.connect(this.verb);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }

  // ---------- music ----------
  startMusic(phase = 1) {
    if (!this.ready) return;
    this.phase = phase; this.playing = true; this.beat = 0;
    this.nextBeat = this.ctx.currentTime + 0.1;
    this.tempo = phase === 1 ? 66 : 88;
    this.buildDrone(phase);
  }
  buildDrone(phase) {
    if (!this.ready) return;
    for (const n of this.droneNodes) { try { n.stop(); } catch (e) {} }
    this.droneNodes = [];
    const c = this.ctx, t = c.currentTime;
    const freqs = phase === 1 ? [root / 2, root / 2 * 1.5] : [root / 2, root / 2 * 1.0595, root / 4];
    for (const f of freqs) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 12;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = phase === 1 ? 320 : 520; lp.Q.value = 1.4;
      const g = c.createGain(); g.gain.value = 0;
      g.gain.linearRampToValueAtTime(phase === 1 ? 0.10 : 0.075, t + 3.5);
      o.connect(lp); lp.connect(g); g.connect(this.musicBus);
      const vg = c.createGain(); vg.gain.value = 0.4; g.connect(vg); vg.connect(this.verb);
      o.start(t); this.droneNodes.push(o);
      // slow filter sweep
      const lfo = c.createOscillator(); lfo.frequency.value = 0.06 + Math.random() * 0.05;
      const lg = c.createGain(); lg.gain.value = phase === 1 ? 130 : 260;
      lfo.connect(lg); lg.connect(lp.frequency); lfo.start(t); this.droneNodes.push(lfo);
    }
  }
  setPhase(phase) {
    if (!this.ready || !this.playing) return;
    this.phase = phase; this.tempo = phase === 1 ? 66 : 88;
    this.buildDrone(phase);
  }
  stopMusic() {
    this.playing = false;
    for (const n of this.droneNodes) { try { n.stop(); } catch (e) {} }
    this.droneNodes = [];
  }
  update() {
    if (!this.ready || !this.playing) return;
    const c = this.ctx;
    const spb = 60 / this.tempo;
    while (this.nextBeat < c.currentTime + 0.25) {
      this.scheduleBeat(this.beat, this.nextBeat - c.currentTime);
      this.beat++;
      this.nextBeat += spb / 2;   // eighth-note grid
    }
  }
  scheduleBeat(beat, at) {
    const p = this.phase;
    const eighth = beat % 8;
    if (p === 1) {
      if (eighth === 0) this.drum({ gain: 0.42, pitch: 62, dur: 0.7 });
      if (eighth === 4) this.drum({ gain: 0.3, pitch: 74, dur: 0.5 });
      if (eighth === 3 || eighth === 7) this.frameDrum(0.16);
      if (beat % 16 === 0) {
        const phrase = [0, 1, 3, 2, 4, 3, 2, 1];
        const n = phrase[(this.melodyIndex++) % phrase.length];
        const f = root * 2 * Math.pow(2, HIJAZ[n] / 12);
        this.ney(f, 1.5, 0.13);
      }
      if (beat % 32 === 8) this.ney(root * 2 * Math.pow(2, HIJAZ[5] / 12), 1.8, 0.1);
    } else {
      if (eighth % 2 === 0) this.drum({ gain: 0.3, pitch: 58 + (eighth === 4 ? 12 : 0), dur: 0.35 });
      if (eighth === 2 || eighth === 6) this.noiseBurst({ dur: 0.1, freq: 2600, q: 3, gain: 0.12, bus: this.musicBus, verb: 0.3 });
      if (beat % 8 === 0) this.tone({ freq: root * 4 * Math.pow(2, 1 / 12), type: 'sawtooth', dur: 0.5, gain: 0.05, bus: this.musicBus, verb: 0.5 });
      if (beat % 12 === 0) {
        const phrase = [0, 3, 1, 4];
        const n = phrase[(this.melodyIndex++) % phrase.length];
        this.ney(root * 2 * Math.pow(2, HIJAZ[n] / 12) * 1.0, 1.0, 0.09);
      }
    }
  }

  // ---------- sfx ----------
  swing(heavy) {
    this.noiseBurst({ dur: heavy ? 0.34 : 0.2, freq: heavy ? 500 : 1200, q: 0.8, gain: heavy ? 0.32 : 0.2, sweep: -400, type: 'bandpass' });
  }
  hit(heavy) {
    this.noiseBurst({ dur: heavy ? 0.22 : 0.12, freq: heavy ? 900 : 1600, q: 1.4, gain: heavy ? 0.5 : 0.34, verb: 0.5 });
    this.tone({ freq: heavy ? 130 : 200, type: 'square', dur: heavy ? 0.24 : 0.12, gain: heavy ? 0.3 : 0.16, glide: 0.4, verb: 0.3 });
    this.tone({ freq: heavy ? 1900 : 2600, type: 'triangle', dur: 0.09, gain: 0.1, verb: 0.6 });
  }
  block() {
    this.noiseBurst({ dur: 0.14, freq: 3200, q: 4, gain: 0.4, verb: 0.5 });
    this.tone({ freq: 1400, type: 'triangle', dur: 0.18, gain: 0.16, glide: 0.6, verb: 0.6 });
  }
  hurt() {
    this.tone({ freq: 180, type: 'sawtooth', dur: 0.3, gain: 0.24, glide: 0.5, verb: 0.3 });
    this.noiseBurst({ dur: 0.2, freq: 700, q: 1, gain: 0.28 });
  }
  perfectDodge() {
    this.tone({ freq: 1200, type: 'sine', dur: 0.5, gain: 0.18, glide: 2.2, verb: 0.8 });
    this.noiseBurst({ dur: 0.5, freq: 4200, q: 2, gain: 0.14, verb: 0.8 });
  }
  slam(big) {
    this.tone({ freq: big ? 48 : 62, type: 'sine', dur: big ? 0.9 : 0.5, gain: big ? 0.6 : 0.4, glide: 0.5, verb: 0.6 });
    this.noiseBurst({ dur: 0.6, freq: 220, q: 0.6, gain: 0.4, type: 'lowpass', verb: 0.7 });
  }
  shatter() {
    for (let i = 0; i < 5; i++) this.noiseBurst({ dur: 0.08 + Math.random() * 0.1, freq: 2400 + Math.random() * 2400, q: 5, gain: 0.12, verb: 0.4 });
  }
  scarabBurst() {
    this.noiseBurst({ dur: 0.6, freq: 3800, q: 1.2, gain: 0.16, verb: 0.3 });
    this.tone({ freq: 320, type: 'sawtooth', dur: 0.4, gain: 0.05, glide: 1.4 });
  }
  flask() {
    this.tone({ freq: 520, type: 'sine', dur: 0.5, gain: 0.14, glide: 1.8, verb: 0.7 });
    this.noiseBurst({ dur: 0.25, freq: 1800, q: 1.5, gain: 0.1, verb: 0.5 });
  }
  step() { this.noiseBurst({ dur: 0.07, freq: 260, q: 1.2, gain: 0.09, type: 'lowpass' }); }
  ignite() {
    this.noiseBurst({ dur: 0.7, freq: 700, q: 0.7, gain: 0.22, sweep: 1200, verb: 0.4 });
    this.tone({ freq: 120, type: 'sine', dur: 0.5, gain: 0.16, glide: 1.6 });
  }
  grind(dur = 2.4) {
    this.noiseBurst({ dur, freq: 160, q: 0.7, gain: 0.24, type: 'lowpass', verb: 0.5 });
    this.tone({ freq: 42, type: 'sawtooth', dur, gain: 0.12, glide: 1.02 });
  }
  roar() {
    const c = this.ctx; if (!c) return;
    this.tone({ freq: 90, type: 'sawtooth', dur: 1.6, gain: 0.26, glide: 0.7, verb: 0.9 });
    this.tone({ freq: 137, type: 'square', dur: 1.4, gain: 0.12, glide: 0.8, verb: 0.9 });
    this.noiseBurst({ dur: 1.5, freq: 420, q: 0.8, gain: 0.2, verb: 0.8 });
  }
  ankh() {
    [880, 1320, 1760].forEach((f, i) => this.tone({ freq: f, type: 'sine', dur: 1.8 - i * 0.3, gain: 0.1, at: i * 0.08, verb: 1.2 }));
  }
  heartbeat() {
    this.tone({ freq: 60, type: 'sine', dur: 0.3, gain: 0.4, glide: 0.6, verb: 0.2 });
    this.tone({ freq: 52, type: 'sine', dur: 0.3, gain: 0.3, at: 0.22, glide: 0.6, verb: 0.2 });
  }
  whoosh() { this.noiseBurst({ dur: 0.9, freq: 900, q: 0.6, gain: 0.18, sweep: -600, verb: 0.7 }); }
}
