// Fixed 60 Hz simulation, render on every animation frame.
export class Loop {
  constructor({ update, frame, hz = 60 }) {
    this.update = update; this.frame = frame;
    this.step = 1 / hz; this.acc = 0; this.last = 0; this.running = false;
    this.timeScale = 1; this.time = 0; this.frameCount = 0;
    this.maxSteps = 5;
    this._tick = this._tick.bind(this);
  }
  start() { if (this.running) return; this.running = true; this.last = performance.now(); requestAnimationFrame(this._tick); }
  stop() { this.running = false; }
  _tick(now) {
    if (!this.running) return;
    requestAnimationFrame(this._tick);
    let dt = (now - this.last) / 1000; this.last = now;
    if (dt > 0.25) dt = 0.25;              // tab was hidden
    this.acc += dt * this.timeScale;
    let steps = 0;
    while (this.acc >= this.step && steps < this.maxSteps) {
      this.time += this.step;
      this.update(this.step, this.time);
      this.acc -= this.step; steps++;
    }
    if (steps === this.maxSteps) this.acc = 0;
    this.frameCount++;
    this.frame(dt, this.acc / this.step);
  }
}
