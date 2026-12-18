import * as THREE from 'three';

// Everything that can be drawn in a canvas instead of downloaded is drawn here:
// sprites for dust, embers, sparks, glows, sand and the scarab swarm.
function canvas(size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}
function tex(c, { srgb = true, clamp = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (clamp) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}
export function softDot(size = 64, inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = canvas(size), g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, inner); grd.addColorStop(0.35, 'rgba(255,255,255,0.55)'); grd.addColorStop(1, outer);
  g.fillStyle = grd; g.fillRect(0, 0, size, size);
  return tex(c);
}
export function glowSprite(size = 128) {
  const c = canvas(size), g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, 'rgba(255,236,190,0.95)');
  grd.addColorStop(0.25, 'rgba(255,170,70,0.55)');
  grd.addColorStop(0.6, 'rgba(255,110,30,0.16)');
  grd.addColorStop(1, 'rgba(255,80,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, size, size);
  return tex(c);
}
export function flameSprite(size = 128) {
  const c = canvas(size), g = c.getContext('2d');
  g.clearRect(0, 0, size, size);
  const grd = g.createRadialGradient(size / 2, size * 0.68, 2, size / 2, size * 0.6, size * 0.46);
  grd.addColorStop(0, 'rgba(255,255,230,1)');
  grd.addColorStop(0.22, 'rgba(255,214,120,0.95)');
  grd.addColorStop(0.5, 'rgba(255,132,40,0.55)');
  grd.addColorStop(0.8, 'rgba(180,50,10,0.12)');
  grd.addColorStop(1, 'rgba(120,20,0,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.ellipse(size / 2, size * 0.58, size * 0.24, size * 0.42, 0, 0, Math.PI * 2);
  g.fill();
  return tex(c);
}
export function sparkSprite(size = 64) {
  const c = canvas(size), g = c.getContext('2d');
  g.clearRect(0, 0, size, size);
  g.strokeStyle = 'rgba(255,240,200,0.95)';
  g.lineWidth = size * 0.06;
  g.beginPath(); g.moveTo(size / 2, size * 0.08); g.lineTo(size / 2, size * 0.92); g.stroke();
  g.strokeStyle = 'rgba(255,180,80,0.55)';
  g.lineWidth = size * 0.14;
  g.beginPath(); g.moveTo(size * 0.12, size / 2); g.lineTo(size * 0.88, size / 2); g.stroke();
  return tex(c);
}
export function scarabSprite(size = 64) {
  const c = canvas(size), g = c.getContext('2d');
  g.clearRect(0, 0, size, size);
  g.fillStyle = 'rgba(14,26,26,0.95)';
  g.beginPath(); g.ellipse(size / 2, size * 0.55, size * 0.22, size * 0.3, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(63,224,207,0.55)';
  g.beginPath(); g.ellipse(size / 2, size * 0.46, size * 0.1, size * 0.12, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(10,20,20,0.9)'; g.lineWidth = 2;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    g.beginPath(); g.moveTo(size / 2 + s * size * 0.18, size * (0.4 + i * 0.12));
    g.lineTo(size / 2 + s * size * 0.44, size * (0.34 + i * 0.14)); g.stroke();
  }
  return tex(c);
}
export function noiseTexture(size = 256) {
  const c = canvas(size), g = c.getContext('2d');
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 120 + Math.random() * 135;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = tex(c, { srgb: false });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// A soft vertical gradient used for the light shaft and the ankh beam.
export function beamTexture() {
  const c = canvas(256), g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, 'rgba(255,255,255,0.0)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  grd.addColorStop(1, 'rgba(255,255,255,0.0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  return tex(c, { clamp: false });
}
// Radial "warning" decal for phase-2 ground attacks.
export function ringTexture(size = 256) {
  const c = canvas(size), g = c.getContext('2d');
  g.clearRect(0, 0, size, size);
  g.strokeStyle = 'rgba(255,120,60,0.95)'; g.lineWidth = 6;
  g.beginPath(); g.arc(size / 2, size / 2, size * 0.42, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 2;
  g.beginPath(); g.arc(size / 2, size / 2, size * 0.30, 0, Math.PI * 2); g.stroke();
  g.fillStyle = 'rgba(255,90,40,0.18)';
  g.beginPath(); g.arc(size / 2, size / 2, size * 0.42, 0, Math.PI * 2); g.fill();
  return tex(c);
}
// Simple procedural environment so metal has something to reflect.
export function buildEnvironment(renderer) {
  const s = new THREE.Scene();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const add = (color, intensity, pos, scale) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }));
    m.position.set(...pos); m.scale.set(...scale); s.add(m);
    const l = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(intensity) }));
    l.position.set(...pos); l.scale.set(...scale); s.add(l);
  };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: 0x0a0705, side: THREE.BackSide })));
  const ember = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.0, 1.6, 0.5) }));
  ember.position.set(4, 2, 6); s.add(ember);
  const ember2 = ember.clone(); ember2.position.set(-6, 3, -4); s.add(ember2);
  const cool = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2.2, 2.4) }));
  cool.position.set(0, 9, 0); s.add(cool);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(s, 0.06).texture;
  pmrem.dispose();
  return env;
}

// ---------- procedural fallbacks (used when a generated texture is missing) ----------
export function proceduralStone(kind = 'sandstone', size = 512) {
  const c = canvas(size), g = c.getContext('2d');
  if (kind === 'granite') {
    g.fillStyle = '#3a3a3f'; g.fillRect(0, 0, size, size);
    for (let i = 0; i < 9000; i++) {
      const v = Math.random();
      g.fillStyle = v > 0.85 ? 'rgba(205,195,165,0.55)' : v > 0.6 ? 'rgba(120,120,128,0.5)' : 'rgba(70,70,78,0.6)';
      const s = Math.random() * 2.2 + 0.4;
      g.fillRect(Math.random() * size, Math.random() * size, s, s);
    }
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = 'rgba(120,120,130,0.06)'; g.lineWidth = Math.random() * 2;
      g.beginPath(); g.moveTo(Math.random() * size, 0); g.lineTo(Math.random() * size, size); g.stroke();
    }
  } else {
    g.fillStyle = '#b09a76'; g.fillRect(0, 0, size, size);
    for (let i = 0; i < 12000; i++) {
      const v = Math.random();
      g.fillStyle = v > 0.5 ? 'rgba(255,240,210,0.05)' : 'rgba(90,70,45,0.06)';
      g.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 3, 1 + Math.random() * 3);
    }
    // ashlar joints
    const rows = 5, cols = 4;
    for (let r = 0; r < rows; r++) {
      const y = (r / rows) * size;
      g.strokeStyle = 'rgba(60,45,30,0.45)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, y); g.lineTo(size, y); g.stroke();
      const off = (r % 2) * (size / cols / 2);
      for (let k = 0; k < cols; k++) {
        const x = off + (k / cols) * size;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + size / rows); g.stroke();
      }
    }
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = 'rgba(50,38,25,0.18)'; g.lineWidth = 1;
      g.beginPath();
      let x = Math.random() * size, y = Math.random() * size;
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 60; y += (Math.random() - 0.5) * 60; g.lineTo(x, y); }
      g.stroke();
    }
  }
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
export function proceduralMural(w = 1024, h = 192) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#152a35'; g.fillRect(0, 0, w, h);
  // gold band
  g.fillStyle = '#a8823c'; g.fillRect(0, 6, w, 4); g.fillRect(0, h - 12, w, 4);
  const drawFigure = (x, y, s, col) => {
    g.fillStyle = col;
    g.beginPath(); g.arc(x, y - 22 * s, 6 * s, 0, 6.3); g.fill();
    g.fillRect(x - 5 * s, y - 16 * s, 10 * s, 18 * s);
    g.fillRect(x - 4 * s, y + 2 * s, 4 * s, 16 * s);
    g.fillRect(x + 1 * s, y + 2 * s, 4 * s, 16 * s);
    g.fillRect(x - 10 * s, y - 14 * s, 6 * s, 3 * s);
  };
  for (let i = 0; i < 14; i++) {
    const x = 30 + i * (w / 14);
    drawFigure(x, h * 0.68, 1.1, i % 3 === 0 ? '#b8923f' : '#8a5a3a');
    // hieroglyph column
    g.fillStyle = 'rgba(180,150,90,0.55)';
    for (let k = 0; k < 3; k++) g.fillRect(x + 18, 26 + k * 26, 8 + Math.random() * 10, 6);
  }
  const t = tex(c);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
