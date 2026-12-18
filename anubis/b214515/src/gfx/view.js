import * as THREE from 'three';
import { Post } from './post.js';
import { buildEnvironment } from './textures.js';

export const QUALITY = {
  low:    { pr: 1.0, shadows: 0,    shadowSize: 512,  post: false, reflect: 0,    particles: 0.35, dust: 300 },
  medium: { pr: 1.0, shadows: 1024, shadowSize: 1024, post: true,  reflect: 0.35, particles: 0.6,  dust: 600 },
  high:   { pr: 1.5, shadows: 2048, shadowSize: 2048, post: true,  reflect: 0.5,  particles: 1.0,  dust: 1200 },
  ultra:  { pr: 2.0, shadows: 2048, shadowSize: 2048, post: true,  reflect: 0.65, particles: 1.4,  dust: 1800 },
};

export class View {
  constructor(canvas, quality = 'high') {
    this.canvas = canvas;
    this.qName = quality;
    this.q = QUALITY[quality] || QUALITY.high;
    this.renderer = new THREE.WebGLRenderer({
      canvas, antialias: this.q.pr > 1, powerPreference: 'high-performance', alpha: false, stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.q.pr));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = this.q.shadows > 0;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.localClippingEnabled = true;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0a0706, 0.021);
    this.scene.environment = buildEnvironment(this.renderer);
    this.scene.environmentIntensity = 0.55;
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 220);
    this.camera.position.set(0, 4, 12);
    this.post = new Post(this.renderer, quality);
    this.clock = 0;
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const dpr = Math.min(devicePixelRatio || 1, this.q.pr);
    this.post.setSize(w, h, dpr);
    if (this.reflection) this.reflection.setSize(Math.max(64, Math.floor(w * dpr * (this.q.reflect || 0.5))), Math.max(64, Math.floor(h * dpr * (this.q.reflect || 0.5))));
  }
  setQuality(name) {
    this.qName = name; this.q = QUALITY[name] || QUALITY.high;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.q.pr));
    this.renderer.shadowMap.enabled = this.q.shadows > 0;
    this.post.enabled = this.q.post;
    this.post.dof = name === 'high' || name === 'ultra';
    this.resize();
  }
  render(dt) {
    this.clock += dt;
    if (this.reflection) this.reflection.update(this.renderer, this.scene, this.camera, this.clock);
    this.post.render(this.scene, this.camera, this.clock);
  }
}

// Planar reflection for the polished granite floor: mirror camera into an RT,
// then a thin additive plane samples it with fresnel falloff and ripple distortion.
export class FloorReflection {
  constructor(planeY = 0.01, strength = 0.55) {
    this.planeY = planeY;
    this.strength = strength;
    this.rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, depthBuffer: true });
    this.mirror = new THREE.PerspectiveCamera();
    this.clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
    this.bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.texMatrix = new THREE.Matrix4();
    this.uniforms = {
      tReflect: { value: this.rt.texture },
      uTexMatrix: { value: this.texMatrix },
      uStrength: { value: strength },
      uTime: { value: 0 },
      uRipple: { value: 0 },
      uTint: { value: new THREE.Color(0.55, 0.5, 0.45) },
    };
    const geo = new THREE.PlaneGeometry(1, 1);
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        varying vec4 vProj; varying vec3 vWorld; varying vec2 vUv;
        uniform mat4 uTexMatrix;
        void main(){
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          vProj = uTexMatrix * wp;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */`
        varying vec4 vProj; varying vec3 vWorld; varying vec2 vUv;
        uniform sampler2D tReflect; uniform float uStrength, uTime, uRipple; uniform vec3 uTint;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        void main(){
          vec2 uv = vProj.xy / max(vProj.w, 0.0001);
          // ripple rings spreading from recent impacts
          float d = length(vWorld.xz);
          float wob = sin(d * 9.0 - uTime * 5.0) * 0.0016 * uRipple;
          uv += vec2(wob, wob * 0.7);
          uv += (vec2(hash(vWorld.xz * 8.0), hash(vWorld.zx * 8.0)) - 0.5) * 0.0012;
          vec3 refl = texture2D(tReflect, clamp(uv, vec2(0.001), vec2(0.999))).rgb;
          vec3 v = normalize(cameraPosition - vWorld);
          float fres = pow(1.0 - clamp(v.y, 0.0, 1.0), 2.4);
          float fade = smoothstep(0.0, 6.0, length(vWorld.xz) > 0.0 ? 1.0 : 1.0);
          float a = uStrength * (0.28 + fres * 0.9);
          gl_FragColor = vec4(refl * uTint * a, a);
        }`,
    }));
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.y = planeY;
    this.mesh.renderOrder = 3;
  }
  setSize(w, h) { this.rt.setSize(w, h); }
  update(renderer, scene, camera, t) {
    const m = this.mirror;
    m.copy(camera);
    const n = new THREE.Vector3(0, 1, 0);
    const p = new THREE.Vector3(0, this.planeY, 0);
    const pos = camera.position.clone().sub(p).reflect(n).add(p);
    m.position.copy(pos);
    const look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const target = camera.position.clone().add(look).sub(p).reflect(n).add(p);
    m.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(n);
    m.lookAt(target);
    m.updateMatrixWorld();
    m.matrixWorldInverse.copy(m.matrixWorld).invert();
    m.projectionMatrix.copy(camera.projectionMatrix);
    this.texMatrix.copy(this.bias).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    this.uniforms.uTime.value = t;
    this.mesh.visible = false;
    const oldPlanes = renderer.clippingPlanes;
    renderer.clippingPlanes = [this.clip];
    const oldTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(scene, m);
    renderer.setRenderTarget(oldTarget);
    renderer.clippingPlanes = oldPlanes;
    this.mesh.visible = true;
  }
}
