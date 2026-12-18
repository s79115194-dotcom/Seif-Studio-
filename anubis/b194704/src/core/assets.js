import * as THREE from 'three';
export const ASSETS = {};
const loader = new THREE.TextureLoader();
export function loadTexture(url, { srgb = true, repeat = 1, aniso = 4 } = {}) {
  return new Promise((res) => {
    loader.load(url, (t) => {
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeat, repeat);
      t.anisotropy = aniso;
      res(t);
    }, undefined, () => res(null));
  });
}
export async function loadAll(list) {
  const out = {};
  await Promise.all(Object.entries(list).map(async ([k, v]) => {
    out[k] = await loadTexture(v.url || v, v);
  }));
  Object.assign(ASSETS, out);
  return out;
}
