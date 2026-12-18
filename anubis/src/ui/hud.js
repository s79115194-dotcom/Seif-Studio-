import { clamp, lerp } from '../core/rng.js';

export class HUD {
  constructor(i18n) {
    this.i18n = i18n;
    this.el = {
      hud: document.getElementById('hud'),
      hp: document.getElementById('hp-fill'), hpGhost: document.getElementById('hp-ghost'),
      st: document.getElementById('st-fill'), flasks: document.getElementById('flasks'),
      boss: document.getElementById('boss-bar'), bossName: document.getElementById('boss-name'),
      bossFill: document.getElementById('boss-fill'), bossGhost: document.getElementById('boss-ghost'),
      lock: document.getElementById('lock-mark'), hint: document.getElementById('hint'),
      sub: document.getElementById('subtitle'), fade: document.getElementById('fade'),
      flash: document.getElementById('flash'), lbT: document.getElementById('lb-top'), lbB: document.getElementById('lb-bottom'),
    };
    this.ghostHp = 1; this.ghostBoss = 1;
    this.hintTimer = 0;
    this.buildFlasks(4);
    i18n.onChange(() => this.relabel());
    this.relabel();
  }
  relabel() {
    this.el.bossName.textContent = this.i18n.t('bossName');
    document.getElementById('pause-title').textContent = this.i18n.t('pauseTitle');
    document.getElementById('loading-text').textContent = this.i18n.t('loading');
  }
  buildFlasks(n) {
    this.el.flasks.innerHTML = '';
    this.flaskEls = [];
    for (let i = 0; i < n; i++) {
      const d = document.createElement('div');
      d.className = 'flask full';
      this.el.flasks.appendChild(d); this.flaskEls.push(d);
    }
  }
  show(on = true) { this.el.hud.classList.toggle('on', on); this.el.hud.classList.toggle('hidden', !on); }
  update(dt, hero, boss, lockedTarget) {
    const hp = clamp(hero.hp / hero.maxHp, 0, 1);
    this.el.hp.style.transform = `scaleX(${hp})`;
    this.ghostHp = lerp(this.ghostHp, hp, 1 - Math.exp(-2.2 * dt));
    this.el.hpGhost.style.transform = `scaleX(${Math.max(hp, this.ghostHp)})`;
    const st = clamp(hero.stamina / hero.maxStamina, 0, 1);
    this.el.st.style.transform = `scaleX(${st})`;
    for (let i = 0; i < this.flaskEls.length; i++) {
      this.flaskEls[i].classList.toggle('full', i < hero.flasks);
    }
    if (boss) {
      const bp = clamp(boss.hp / boss.maxHp, 0, 1);
      this.el.bossFill.style.transform = `scaleX(${bp})`;
      this.ghostBoss = lerp(this.ghostBoss, bp, 1 - Math.exp(-2.4 * dt));
      this.el.bossGhost.style.transform = `scaleX(${Math.max(bp, this.ghostBoss)})`;
      this.el.boss.classList.toggle('p2', boss.phase === 2);
    }
    if (lockedTarget && this.el.lock) {
      this.el.lock.classList.remove('hidden');
    } else if (this.el.lock) this.el.lock.classList.add('hidden');
    if (this.hintTimer > 0) { this.hintTimer -= dt; if (this.hintTimer <= 0) this.el.hint.classList.remove('on'); }
  }
  showBoss(on = true) { this.el.boss.classList.toggle('on', on); }
  setLockScreen(pos, camera) {
    if (!pos || !this.el.lock) return;
    const v = pos.clone().project(camera);
    if (v.z > 1) { this.el.lock.style.opacity = 0; return; }
    this.el.lock.style.opacity = 1;
    this.el.lock.style.left = `${(v.x * 0.5 + 0.5) * innerWidth}px`;
    this.el.lock.style.top = `${(-v.y * 0.5 + 0.5) * innerHeight}px`;
  }
  hint(text, dur = 4) {
    this.el.hint.textContent = text;
    this.el.hint.classList.add('on');
    this.hintTimer = dur;
  }
  subtitle(text, dur = 3.5) {
    if (!text) { this.el.sub.classList.remove('on'); return; }
    this.el.sub.textContent = text;
    this.el.sub.classList.add('on');
    clearTimeout(this._subT);
    this._subT = setTimeout(() => this.el.sub.classList.remove('on'), dur * 1000);
  }
  fadeTo(v, ms = 900) {
    this.el.fade.style.transition = `opacity ${ms}ms`;
    this.el.fade.style.opacity = v;
  }
  flash(v = 0.8, ms = 120) {
    this.el.flash.style.transition = `opacity ${ms}ms`;
    this.el.flash.style.opacity = v;
    setTimeout(() => { this.el.flash.style.opacity = 0; }, ms + 20);
  }
  letterbox(on) { document.body.classList.toggle('cine', on); }
}
