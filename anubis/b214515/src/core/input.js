// Keyboard + mouse + gamepad + on-screen touch all fold into one state object.
const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'roll', KeyJ: 'light', KeyK: 'heavy', KeyL: 'block', KeyF: 'flask',
  KeyQ: 'lock', ShiftLeft: 'run', ShiftRight: 'run', Escape: 'pause', F1: 'debug', KeyC: 'film',
};
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.move = { x: 0, y: 0 };            // -1..1, y forward
    this.look = { x: 0, y: 0 };            // mouse delta for this frame
    this.held = {};                         // named buttons
    this.hit = {};                          // pressed this frame
    this.touchMove = { x: 0, y: 0 };
    this.enabled = true;
    this.pointerLocked = false;
    this.usePointerLock = false;
    this.padIndex = null;
    this._keys = {};
    this._bind();
  }
  _bind() {
    addEventListener('keydown', (e) => {
      const n = KEYMAP[e.code];
      if (!n) return;
      if (e.code === 'F1' || e.code === 'Tab' || e.code === 'Space') e.preventDefault();
      if (!this._keys[e.code]) { this.hit[n] = true; }
      this._keys[e.code] = true;
    });
    addEventListener('keyup', (e) => {
      const n = KEYMAP[e.code]; if (!n) return;
      this._keys[e.code] = false;
    });
    addEventListener('blur', () => { this._keys = {}; this.held = {}; });

    const cv = this.canvas;
    cv.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (this.usePointerLock && !this.pointerLocked) { cv.requestPointerLock?.(); return; }
      if (e.button === 0) this.hit.light = true;
      if (e.button === 2) this.hit.heavy = true;
      if (e.button === 1) this.hit.lock = true;
    });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { this.pointerLocked = document.pointerLockElement === cv; });
    addEventListener('mousemove', (e) => {
      if (!this.pointerLocked) return;
      this.look.x += e.movementX * 0.0022;
      this.look.y += e.movementY * 0.0022;
    });
    // touch camera drag on the right half of the canvas
    let dragId = null, lx = 0, ly = 0;
    cv.addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) {
        if (t.clientX > innerWidth * 0.4 && dragId === null) { dragId = t.identifier; lx = t.clientX; ly = t.clientY; }
      }
    }, { passive: true });
    cv.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === dragId) {
          this.look.x += (t.clientX - lx) * 0.006;
          this.look.y += (t.clientY - ly) * 0.006;
          lx = t.clientX; ly = t.clientY;
        }
      }
    }, { passive: true });
    cv.addEventListener('touchend', (e) => {
      for (const t of e.changedTouches) if (t.identifier === dragId) dragId = null;
    }, { passive: true });
  }
  pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let pad = null;
    for (const p of pads) if (p && p.connected) { pad = p; break; }
    if (!pad) return;
    const dz = 0.22;
    const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    if (Math.abs(ax) > dz || Math.abs(ay) > dz) { this.touchMove.x = ax; this.touchMove.y = -ay; }
    const B = (i) => pad.buttons[i] && pad.buttons[i].pressed;
    if (B(0)) this.hit.light = true;        // A
    if (B(2)) this.hit.heavy = true;        // X
    if (B(1)) this.hit.roll = true;         // B
    this.held.block = B(4) || this.held.block;  // LB
    if (B(3)) this.hit.flask = true;        // Y
    if (B(5)) this.hit.lock = true;         // RB
    this.look.x += (pad.axes[2] || 0) * 0.055;
    this.look.y += (pad.axes[3] || 0) * 0.055;
  }
  update() {
    if (!this.enabled) { this.move.x = this.move.y = 0; return; }
    this.pollPad();
    let x = (this._keys.KeyD || this._keys.ArrowRight ? 1 : 0) - (this._keys.KeyA || this._keys.ArrowLeft ? 1 : 0);
    let y = (this._keys.KeyW || this._keys.ArrowUp ? 1 : 0) - (this._keys.KeyS || this._keys.ArrowDown ? 1 : 0);
    if (Math.abs(this.touchMove.x) > 0.02 || Math.abs(this.touchMove.y) > 0.02) { x = this.touchMove.x; y = this.touchMove.y; }
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    this.move.x = x; this.move.y = y;
    this.held.block = !!this._keys.KeyL;
    this.held.run = !!this._keys.ShiftLeft || !!this._keys.ShiftRight;
  }
  consume(name) { const v = !!this.hit[name]; this.hit[name] = false; return v; }
  clearFrame() { this.look.x = 0; this.look.y = 0; for (const k in this.hit) this.hit[k] = false; }
}
