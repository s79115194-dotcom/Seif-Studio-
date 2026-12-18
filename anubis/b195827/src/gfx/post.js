import * as THREE from 'three';

// A small hand-written post chain: bright-pass bloom, depth-of-field, colour grade,
// chromatic aberration, vignette and film grain. One scene render + 4 tiny full-screen passes.
const VERT = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const BRIGHT = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor; uniform float uThreshold; uniform float uKnee;
void main(){
  vec3 c = texture2D(tColor, vUv).rgb;
  float l = max(c.r, max(c.g, c.b));
  float soft = clamp(l - uThreshold + uKnee, 0.0, 2.0 * uKnee);
  soft = soft * soft / (4.0 * uKnee + 1e-4);
  float contrib = max(soft, l - uThreshold) / max(l, 1e-4);
  gl_FragColor = vec4(c * contrib, 1.0);
}`;

const BLUR = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc; uniform vec2 uDir;
void main(){
  vec3 s = texture2D(tSrc, vUv).rgb * 0.2270270270;
  s += texture2D(tSrc, vUv + uDir * 1.3846153846).rgb * 0.3162162162;
  s += texture2D(tSrc, vUv - uDir * 1.3846153846).rgb * 0.3162162162;
  s += texture2D(tSrc, vUv + uDir * 3.2307692308).rgb * 0.0702702703;
  s += texture2D(tSrc, vUv - uDir * 3.2307692308).rgb * 0.0702702703;
  gl_FragColor = vec4(s, 1.0);
}`;

const COMPOSITE = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tDepth; uniform sampler2D tBloom;
uniform vec2 uTexel; uniform float uNear, uFar;
uniform float uPhase, uFlash, uMono, uVignette, uGrain, uTime, uBloom;
uniform float uFocus, uAperture, uDof, uCA, uExposure, uFade;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float viewZ(vec2 uv){
  float d = texture2D(tDepth, uv).x;
  float z = d * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
}

void main(){
  vec2 uv = vUv;
  vec2 d = uv - 0.5;
  float r2 = dot(d, d);

  // chromatic aberration towards the edges
  float ca = uCA * (0.35 + r2 * 2.2);
  vec3 col;
  col.r = texture2D(tColor, uv + d * ca).r;
  col.g = texture2D(tColor, uv).g;
  col.b = texture2D(tColor, uv - d * ca).b;

  // depth of field (12-tap poisson disc)
  if (uDof > 0.5) {
    float z = viewZ(uv);
    float coc = clamp(abs(z - uFocus) / max(uFocus, 0.001) * uAperture, 0.0, 1.0);
    coc = pow(coc, 1.4);
    if (coc > 0.01) {
      vec2 px = uTexel * coc * 9.0;
      vec3 acc = col;
      const vec2 disc[12] = vec2[](
        vec2(-0.326,-0.406), vec2(-0.840,-0.074), vec2(-0.696, 0.457), vec2(-0.203, 0.621),
        vec2( 0.962,-0.195), vec2( 0.473,-0.480), vec2( 0.519, 0.767), vec2( 0.185,-0.893),
        vec2( 0.507, 0.064), vec2( 0.896, 0.412), vec2(-0.322,-0.933), vec2(-0.792,-0.598));
      for (int i = 0; i < 12; i++) acc += texture2D(tColor, uv + disc[i] * px).rgb;
      col = acc / 13.0;
    }
  }

  vec3 bloom = texture2D(tBloom, uv).rgb;
  col += bloom * uBloom;

  col *= uExposure;

  // ACES-ish filmic curve
  vec3 x = col;
  col = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);

  // grade: phase 0 warm gold tomb, phase 1 cold turquoise
  vec3 warm = vec3(1.06, 1.00, 0.90);
  vec3 cool = vec3(0.86, 1.02, 1.10);
  col *= mix(warm, cool, uPhase);
  vec3 lift = mix(vec3(0.035, 0.020, 0.012), vec3(0.008, 0.028, 0.036), uPhase);
  col = col * (1.0 - lift) + lift;
  // slight teal in shadows for phase 2
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, mix(vec3(lum), vec3(lum * 0.85, lum * 1.02, lum * 1.05), uPhase), 0.35);

  // monochrome (slow motion / finishing blow)
  col = mix(col, vec3(lum) * vec3(1.02, 0.98, 0.92), uMono);

  // vignette
  float vig = smoothstep(0.95, 0.25, length(d) * 1.28);
  col *= mix(1.0, vig, uVignette);

  // grain
  float g = hash(uv * vec2(1920.0, 1080.0) + uTime * 91.7) - 0.5;
  col += g * uGrain;

  // hit / cut flash
  col += uFlash;

  col *= uFade;
  gl_FragColor = vec4(col, 1.0);
}`;

function fsScene() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(geo, null);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { scene, cam, mesh };
}

export class Post {
  constructor(renderer, quality) {
    this.renderer = renderer;
    this.enabled = quality !== 'low';
    this.dof = quality === 'high' || quality === 'ultra';
    this._fs = fsScene();
    this.params = {
      phase: 0, flash: 0, mono: 0, vignette: 0.85, grain: 0.035,
      bloom: 0.9, focus: 8, aperture: 1.6, ca: 0.0022, exposure: 1.0, fade: 1,
    };
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: COMPOSITE, depthTest: false, depthWrite: false,
      uniforms: {
        tColor: { value: null }, tDepth: { value: null }, tBloom: { value: null },
        uTexel: { value: new THREE.Vector2(1 / 960, 1 / 540) },
        uNear: { value: 0.1 }, uFar: { value: 200 },
        uPhase: { value: 0 }, uFlash: { value: 0 }, uMono: { value: 0 },
        uVignette: { value: 0.85 }, uGrain: { value: 0.035 }, uTime: { value: 0 },
        uBloom: { value: 0.9 }, uFocus: { value: 8 }, uAperture: { value: 1.6 },
        uDof: { value: this.dof ? 1 : 0 }, uCA: { value: 0.0022 }, uExposure: { value: 1 }, uFade: { value: 1 },
      },
    });
    this.matBright = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: BRIGHT, depthTest: false, depthWrite: false,
      uniforms: { tColor: { value: null }, uThreshold: { value: 0.85 }, uKnee: { value: 0.4 } },
    });
    this.matBlur = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: BLUR, depthTest: false, depthWrite: false,
      uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } },
    });
    this.setSize(1, 1, 1);
  }
  setSize(w, h, dpr) {
    this.w = Math.max(2, Math.floor(w * dpr)); this.h = Math.max(2, Math.floor(h * dpr));
    const hw = Math.max(2, this.w >> 1), hh = Math.max(2, this.h >> 1);
    const dispose = (rt) => rt && rt.dispose();
    dispose(this.rtScene); dispose(this.rtA); dispose(this.rtB); dispose(this.rtC);
    const depth = new THREE.DepthTexture(this.w, this.h);
    depth.type = THREE.UnsignedIntType;
    this.rtScene = new THREE.WebGLRenderTarget(this.w, this.h, {
      type: THREE.HalfFloatType, depthTexture: depth, samples: this.dof ? 2 : 0,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    });
    const mk = (w2, h2) => new THREE.WebGLRenderTarget(w2, h2, {
      type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      depthBuffer: false,
    });
    this.rtA = mk(hw, hh); this.rtB = mk(hw, hh); this.rtC = mk(hw, hh);
    this.mat.uniforms.uTexel.value.set(1 / this.w, 1 / this.h);
  }
  _draw(mat, target) {
    this._fs.mesh.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.clear();
    this.renderer.render(this._fs.scene, this._fs.cam);
  }
  render(scene, camera, time) {
    const r = this.renderer, p = this.params;
    if (!this.enabled) {
      r.setRenderTarget(null); r.render(scene, camera); return;
    }
    r.setRenderTarget(this.rtScene);
    r.clear();
    r.render(scene, camera);

    this.matBright.uniforms.tColor.value = this.rtScene.texture;
    this._draw(this.matBright, this.rtA);

    const bw = this.rtA.width, bh = this.rtA.height;
    this.matBlur.uniforms.tSrc.value = this.rtA.texture;
    this.matBlur.uniforms.uDir.value.set(1 / bw, 0);
    this._draw(this.matBlur, this.rtB);
    this.matBlur.uniforms.tSrc.value = this.rtB.texture;
    this.matBlur.uniforms.uDir.value.set(0, 1 / bh);
    this._draw(this.matBlur, this.rtC);
    this.matBlur.uniforms.tSrc.value = this.rtC.texture;
    this.matBlur.uniforms.uDir.value.set(1.7 / bw, 0);
    this._draw(this.matBlur, this.rtB);
    this.matBlur.uniforms.tSrc.value = this.rtB.texture;
    this.matBlur.uniforms.uDir.value.set(0, 1.7 / bh);
    this._draw(this.matBlur, this.rtC);

    const u = this.mat.uniforms;
    u.tColor.value = this.rtScene.texture;
    u.tDepth.value = this.rtScene.depthTexture;
    u.tBloom.value = this.rtC.texture;
    u.uNear.value = camera.near; u.uFar.value = camera.far;
    u.uPhase.value = p.phase; u.uFlash.value = p.flash; u.uMono.value = p.mono;
    u.uVignette.value = p.vignette; u.uGrain.value = p.grain; u.uTime.value = time;
    u.uBloom.value = p.bloom; u.uFocus.value = p.focus; u.uAperture.value = p.aperture;
    u.uCA.value = p.ca; u.uExposure.value = p.exposure; u.uFade.value = p.fade;
    u.uDof.value = (this.dof && p.dof !== false) ? 1 : 0;
    this._draw(this.mat, null);
  }
}
