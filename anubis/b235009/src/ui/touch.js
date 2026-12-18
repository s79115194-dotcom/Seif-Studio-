// On-screen stick and buttons; writes into the same Input the keyboard uses.
export class TouchControls {
  constructor(input, i18n) {
    this.input = input; this.i18n = i18n;
    this.el = document.getElementById('touch');
    this.stick = document.getElementById('stick');
    this.knob = document.getElementById('stick-knob');
    this.active = false;
    this.id = null; this.cx = 0; this.cy = 0;
    this.bind();
    i18n.onChange(() => this.relabel());
    this.relabel();
  }
  relabel() {
    const map = { 'tb-light': 'light', 'tb-heavy': 'heavy', 'tb-roll': 'roll', 'tb-block': 'block', 'tb-flask': 'flask', 'tb-lock': 'lock' };
    const names = { light: 'c_light', heavy: 'c_heavy', roll: 'c_roll', block: 'c_block', flask: 'c_flask', lock: 'c_lock' };
    for (const [id, key] of Object.entries(map)) {
      const b = document.getElementById(id);
      if (b) b.querySelector('span').textContent = this.i18n.t(names[key]).split(' ')[0];
    }
  }
  setVisible(on) {
    this.active = on;
    this.el.classList.toggle('hidden', !on);
    document.body.classList.toggle('touch-on', on);
  }
  bind() {
    const start = (e) => {
      const t = e.changedTouches ? e.changedTouches[0] : e;
      this.id = t.identifier !== undefined ? t.identifier : 'mouse';
      const r = this.stick.getBoundingClientRect();
      this.cx = r.left + r.width / 2; this.cy = r.top + r.height / 2;
      this.moveTo(t.clientX, t.clientY);
      e.preventDefault();
    };
    const move = (e) => {
      if (this.id === null) return;
      const list = e.changedTouches || [e];
      for (const t of list) {
        if ((t.identifier !== undefined ? t.identifier : 'mouse') === this.id) this.moveTo(t.clientX, t.clientY);
      }
      e.preventDefault();
    };
    const end = (e) => {
      if (this.id === null) return;
      this.id = null;
      this.input.touchMove.x = 0; this.input.touchMove.y = 0;
      this.knob.style.transform = 'translate(0,0)';
      e.preventDefault();
    };
    this.stick.addEventListener('touchstart', start, { passive: false });
    this.stick.addEventListener('touchmove', move, { passive: false });
    this.stick.addEventListener('touchend', end, { passive: false });
    this.stick.addEventListener('touchcancel', end, { passive: false });
    this.stick.addEventListener('mousedown', start);
    addEventListener('mousemove', move);
    addEventListener('mouseup', end);

    const btns = this.el.querySelectorAll('.tb');
    for (const b of btns) {
      const name = b.dataset.btn;
      const down = (e) => {
        e.preventDefault(); e.stopPropagation();
        if (name === 'block') this.input.held.block = true;
        else this.input.hit[name] = true;
        b.classList.add('down');
      };
      const up = (e) => {
        e.preventDefault(); e.stopPropagation();
        if (name === 'block') this.input.held.block = false;
        b.classList.remove('down');
      };
      b.addEventListener('touchstart', down, { passive: false });
      b.addEventListener('touchend', up, { passive: false });
      b.addEventListener('touchcancel', up, { passive: false });
      b.addEventListener('mousedown', down);
      b.addEventListener('mouseup', up);
    }
  }
  moveTo(x, y) {
    const dx = x - this.cx, dy = y - this.cy;
    const max = 46;
    const d = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, max / d);
    const nx = dx * k, ny = dy * k;
    this.knob.style.transform = `translate(${nx}px,${ny}px)`;
    this.input.touchMove.x = (nx / max);
    this.input.touchMove.y = (-ny / max);
  }
}
