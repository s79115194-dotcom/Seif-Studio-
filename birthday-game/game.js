(function(){
'use strict';

/* ================= أدوات ================= */
var $ = function(id){ return document.getElementById(id); };
var clamp = function(v,a,b){ return v<a?a:(v>b?b:v); };
var lerp = function(a,b,t){ return a+(b-a)*t; };
var rnd = function(a,b){ return a+Math.random()*(b-a); };
var rndi = function(a,b){ return Math.floor(a+Math.random()*(b-a+1)); };
var pick = function(a){ return a[Math.floor(Math.random()*a.length)]; };
var TAU = Math.PI*2;
function angTo(a,b){ return ((b-a+Math.PI)%TAU+TAU)%TAU-Math.PI; }

/* ================= الحفظ ================= */
var SAVE_KEY = 'seif_desert_v1';
var DEF = {coins:0,best:0,tool:0,radar:false,rope:false,digs:0,
  layer:0,ach:[],build:0,lastGift:'',chDate:'',chCount:0,chDone:false,plays:0,
  muted:false,made:0,city:0,silver:0,gold:0,gem:0,
  museum:{},pyramid:0,spring:0,maps:0,bones:0,oil:null,ship:0,deaths:0};
var save = Object.assign({}, DEF);
try{
  var raw = localStorage.getItem(SAVE_KEY);
  if(raw){ var o = JSON.parse(raw); if(o && typeof o==='object') save = Object.assign(save,o); }
}catch(e){}
save.plays = (save.plays||0)+1;
var saveTimer = 0;
function persist(){ try{ localStorage.setItem(SAVE_KEY, JSON.stringify(save)); }catch(e){} }
persist();

/* ================= صوت ================= */
var actx=null, noiseBuf=null;
function AC(){
  if(!actx){ try{ actx = new (window.AudioContext||window.webkitAudioContext)(); }catch(e){ return null; } }
  if(actx.state==='suspended') actx.resume();
  return actx;
}
function getNoise(){
  var c=AC(); if(!c) return null;
  if(noiseBuf) return noiseBuf;
  var len = Math.floor(c.sampleRate*0.35);
  var b = c.createBuffer(1,len,c.sampleRate);
  var d = b.getChannelData(0);
  for(var i=0;i<len;i++){ d[i] = (Math.random()*2-1)*(1-i/len); }
  noiseBuf=b; return b;
}
function sfx(kind){
  if(save.muted) return;
  var c=AC(); if(!c) return;
  var t=c.currentTime;
  if(kind==='dig'){
    var n=c.createBufferSource(); n.buffer=getNoise();
    var f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=900+Math.random()*500;
    var g=c.createGain(); g.gain.setValueAtTime(0.16,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.13);
    n.connect(f); f.connect(g); g.connect(c.destination); n.start(t); n.stop(t+0.14);
  } else if(kind==='coin'){
    var o1=c.createOscillator(), g1=c.createGain();
    o1.type='triangle'; o1.frequency.setValueAtTime(880,t); o1.frequency.exponentialRampToValueAtTime(1500,t+0.09);
    g1.gain.setValueAtTime(0.10,t); g1.gain.exponentialRampToValueAtTime(0.001,t+0.16);
    o1.connect(g1); g1.connect(c.destination); o1.start(t); o1.stop(t+0.17);
  } else if(kind==='treasure'){
    [523,659,784,1047].forEach(function(fr,i){
      var o=c.createOscillator(), g=c.createGain();
      o.type='triangle'; o.frequency.value=fr;
      g.gain.setValueAtTime(0.0001,t+i*0.075); g.gain.linearRampToValueAtTime(0.11,t+i*0.075+0.02);
      g.gain.exponentialRampToValueAtTime(0.001,t+i*0.075+0.3);
      o.connect(g); g.connect(c.destination); o.start(t+i*0.075); o.stop(t+i*0.075+0.32);
    });
  } else if(kind==='bad'){
    var o2=c.createOscillator(), g2=c.createGain();
    o2.type='sawtooth'; o2.frequency.setValueAtTime(220,t); o2.frequency.exponentialRampToValueAtTime(55,t+0.55);
    g2.gain.setValueAtTime(0.13,t); g2.gain.exponentialRampToValueAtTime(0.001,t+0.6);
    o2.connect(g2); g2.connect(c.destination); o2.start(t); o2.stop(t+0.62);
  } else if(kind==='buy'){
    var o3=c.createOscillator(), g3=c.createGain();
    o3.type='square'; o3.frequency.setValueAtTime(330,t); o3.frequency.setValueAtTime(660,t+0.08);
    g3.gain.setValueAtTime(0.09,t); g3.gain.exponentialRampToValueAtTime(0.001,t+0.2);
    o3.connect(g3); g3.connect(c.destination); o3.start(t); o3.stop(t+0.22);
  } else if(kind==='win'){
    [392,523,659,784,1047,1319].forEach(function(fr,i){
      var o=c.createOscillator(), g=c.createGain();
      o.type='sine'; o.frequency.value=fr;
      g.gain.setValueAtTime(0.0001,t+i*0.09); g.gain.linearRampToValueAtTime(0.12,t+i*0.09+0.02);
      g.gain.exponentialRampToValueAtTime(0.001,t+i*0.09+0.45);
      o.connect(g); g.connect(c.destination); o.start(t+i*0.09); o.stop(t+i*0.09+0.5);
    });
  }
}

/* ================= الرسم ================= */
var canvas = $('c');
var renderer = null;
try{
  renderer = new THREE.WebGLRenderer({canvas:canvas, antialias:false, alpha:true, powerPreference:'high-performance'});
}catch(e){ renderer=null; }
if(!renderer){
  $('intro').classList.add('hidden');
  $('noWebgl').classList.remove('hidden');
  return;
}
var DPR = Math.min(window.devicePixelRatio||1, 1.5);
renderer.setPixelRatio(DPR);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.setClearAlpha(0);
if('outputColorSpace' in renderer && THREE.SRGBColorSpace){ renderer.outputColorSpace = THREE.SRGBColorSpace; }
else if(THREE.sRGBEncoding!==undefined){ renderer.outputEncoding = THREE.sRGBEncoding; }
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

// مادة قياسية (PBR) بدل اللامبرت المسطح
function stdM(o){
  o = o || {};
  var m = new THREE.MeshStandardMaterial(o);
  if(o.roughness===undefined) m.roughness = 0.85;
  if(o.metalness===undefined) m.metalness = 0.04;
  return m;
}

var scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xe8c79a, 46, 235);

var camera = new THREE.PerspectiveCamera(62, window.innerWidth/window.innerHeight, 0.1, 420);
camera.position.set(0, 6, 9);

// سما متدرجة + شمس
var SUN_DIR = new THREE.Vector3(-21, 15.5, -45).normalize();
var sunSprRef = null, haloRef = null, cloudRefs = [], skyUniformsRef = null;
function setSkyFrame(baseY, dir, disc){
  var d = dir || SUN_DIR;
  if(sunSprRef) sunSprRef.position.set(d.x*300, baseY + d.y*300, d.z*300);
  if(haloRef) haloRef.position.copy(sunSprRef.position);
  for(var i=0;i<cloudRefs.length;i++){ var c = cloudRefs[i]; c.position.y = baseY + c.userData.by; }
  if(skyUniformsRef){
    skyUniformsRef.uCenter.value.set(0, baseY, 0);
    skyUniformsRef.uSun.value.copy(d);
    skyUniformsRef.uDisc.value = (disc === 1) ? 1 : 0;
  }
  if(sunSprRef) sunSprRef.visible = (disc !== 1);
  if(haloRef) haloRef.visible = (disc !== 1);
}
(function(){
  var skyGeo = new THREE.SphereGeometry(320, 24, 18);
  // تدرّج السما: شبكة الكرة بتوزّع UV على الزاوية الرأسية، فـ f = 0.5 + الارتفاع/180
  var skc = document.createElement('canvas'); skc.width = 4; skc.height = 512;
  var skx = skc.getContext('2d');
  var skg = skx.createLinearGradient(0,0,0,512);
  skg.addColorStop(0.000,'#3E74D4');
  skg.addColorStop(0.415,'#4780DC');
  skg.addColorStop(0.425,'#4F85E1');
  skg.addColorStop(0.435,'#5C90E4');
  skg.addColorStop(0.446,'#709DE5');
  skg.addColorStop(0.490,'#7BA6E6');
  skg.addColorStop(0.496,'#E0A97E');
  skg.addColorStop(0.500,'#F7C088');
  skg.addColorStop(1.000,'#EFB078');
  skx.fillStyle = skg; skx.fillRect(0,0,4,512);
  var skyTex = new THREE.CanvasTexture(skc);
  if('colorSpace' in skyTex && THREE.SRGBColorSpace) skyTex.colorSpace = THREE.SRGBColorSpace;
  var sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({map:skyTex, side:THREE.BackSide, fog:false, depthWrite:false}));
  scene.add(sky);
  // شمس
  var cv = document.createElement('canvas'); cv.width = cv.height = 128;
  var cx = cv.getContext('2d');
  var gr = cx.createRadialGradient(64,64,2,64,64,64);
  gr.addColorStop(0.00,'rgba(255,241,199,1)');
  gr.addColorStop(0.16,'rgba(255,232,168,1)');
  gr.addColorStop(0.30,'rgba(255,214,132,0.72)');
  gr.addColorStop(0.55,'rgba(255,196,112,0.26)');
  gr.addColorStop(0.78,'rgba(250,180,110,0.08)');
  gr.addColorStop(1.00,'rgba(245,170,100,0)');
  cx.fillStyle = gr; cx.fillRect(0,0,128,128);
  var sunTex = new THREE.CanvasTexture(cv);
  if('colorSpace' in sunTex && THREE.SRGBColorSpace) sunTex.colorSpace = THREE.SRGBColorSpace;
  var sunSpr = new THREE.Sprite(new THREE.SpriteMaterial({map:sunTex, transparent:true, depthWrite:false, fog:false}));
  sunSpr.scale.set(9.5,9.5,1);
  sunSpr.material.color.setHex(0xFFF4C8);
  sunSpr.position.set(SUN_DIR.x*300, SUN_DIR.y*300, SUN_DIR.z*300);
  sunSpr.userData.sky = true; sunSprRef = sunSpr;
  scene.add(sunSpr);
  // هالة الشمس: كواد إضافي واحد، التدرّج يوصل صفر جوه الكواد فمفيش أي حافة
  var hc = document.createElement('canvas'); hc.width = hc.height = 256;
  var hx = hc.getContext('2d');
  var hg = hx.createRadialGradient(128,128,0,128,128,128);
  hg.addColorStop(0.000,'rgba(255,251,208,0.80)');
  hg.addColorStop(0.016,'rgba(255,238,120,0.85)');
  hg.addColorStop(0.050,'rgba(255,205,40,0.90)');
  hg.addColorStop(0.100,'rgba(240,150,40,0.86)');
  hg.addColorStop(0.200,'rgba(216,138,58,0.66)');
  hg.addColorStop(0.340,'rgba(198,122,50,0.42)');
  hg.addColorStop(0.550,'rgba(190,116,52,0.16)');
  hg.addColorStop(0.780,'rgba(184,112,52,0.03)');
  hg.addColorStop(0.880,'rgba(178,128,84,0.00)');
  hg.addColorStop(1.000,'rgba(178,128,84,0.00)');
  hx.fillStyle = hg; hx.fillRect(0,0,256,256);
  var hTex = new THREE.CanvasTexture(hc);
  if('colorSpace' in hTex && THREE.SRGBColorSpace) hTex.colorSpace = THREE.SRGBColorSpace;
  var halo = new THREE.Sprite(new THREE.SpriteMaterial({map:hTex, transparent:true, depthWrite:false, fog:false, blending:THREE.AdditiveBlending}));
  halo.scale.set(58,58,1);
  halo.position.copy(sunSpr.position);
  halo.userData.sky = true; haloRef = halo;
  scene.add(halo);
})();
(function(){
  // سحاب ناعم (سبرايت) بدل الكتل الحادة
  var cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
  var cx = cv.getContext('2d');
  function puff(x,y,r,a){
    var gr = cx.createRadialGradient(x,y,1,x,y,r);
    gr.addColorStop(0,'rgba(255,255,255,'+a+')');
    gr.addColorStop(1,'rgba(255,255,255,0)');
    cx.fillStyle = gr; cx.beginPath(); cx.arc(x,y,r,0,7); cx.fill();
  }
  puff(26,42,26,0.9); puff(50,34,30,0.95); puff(74,32,28,0.9); puff(98,40,24,0.8);
  puff(62,46,26,0.75); puff(88,48,20,0.6); puff(38,48,20,0.55);
  cx.globalCompositeOperation = 'destination-in';
  var mask = cx.createLinearGradient(0,0,128,0);
  mask.addColorStop(0.00,'rgba(0,0,0,0)');
  mask.addColorStop(0.16,'rgba(0,0,0,1)');
  mask.addColorStop(0.84,'rgba(0,0,0,1)');
  mask.addColorStop(1.00,'rgba(0,0,0,0)');
  cx.fillStyle = mask; cx.fillRect(0,0,128,64);
  var mask2 = cx.createLinearGradient(0,0,0,64);
  mask2.addColorStop(0.00,'rgba(0,0,0,0)');
  mask2.addColorStop(0.18,'rgba(0,0,0,1)');
  mask2.addColorStop(0.82,'rgba(0,0,0,1)');
  mask2.addColorStop(1.00,'rgba(0,0,0,0)');
  cx.fillStyle = mask2; cx.fillRect(0,0,128,64);
  cx.globalCompositeOperation = 'source-over';
  var cTex = new THREE.CanvasTexture(cv);
  if('colorSpace' in cTex && THREE.SRGBColorSpace) cTex.colorSpace = THREE.SRGBColorSpace;
  var cMat  = new THREE.SpriteMaterial({map:cTex, transparent:true, depthWrite:false, fog:false, opacity:0.85, color:0xFFB466});
  var cMat2 = new THREE.SpriteMaterial({map:cTex, transparent:true, depthWrite:false, fog:false, opacity:0.55, color:0xE2AF8D});
  var cMat3 = new THREE.SpriteMaterial({map:cTex, transparent:true, depthWrite:false, fog:false, opacity:0.45, color:0x9AA6D2});
  for(var i=0;i<9;i++){
    var sp = new THREE.Sprite(i%3===0 ? cMat : (i%3===1 ? cMat2 : cMat3));
    var sc = rnd(85,165);
    sp.scale.set(sc, sc*0.16, 1);
    var ahead = (i % 4 !== 3);
    var cx3 = ahead ? rnd(-170,170) : rnd(-260,260);
    var cz3 = ahead ? -rnd(170,300) : rnd(150,290);
    sp.position.set(cx3, rnd(105,215), cz3);
    sp.userData.by = sp.position.y;
    cloudRefs.push(sp);
    scene.add(sp);
  }
})();
var hemi = new THREE.HemisphereLight(0xa9c8ff, 0xc07a34, 0.28);
scene.add(hemi);
var fill = new THREE.DirectionalLight(0x8fb3d9, 0.0);
fill.castShadow = false;
scene.add(fill);
scene.add(fill.target);
var sun = new THREE.DirectionalLight(0xffe6b4, 3.6);
sun.position.set(-21, 15.5, -45);
sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left = -18; sun.shadow.camera.right = 18;
sun.shadow.camera.top = 18; sun.shadow.camera.bottom = -18;
sun.shadow.camera.near = 8; sun.shadow.camera.far = 190;
sun.shadow.bias = -0.0007;
sun.shadow.normalBias = 0.16;
sun.shadow.normalBias = 0.16;
scene.add(sun);
scene.add(sun.target);
// فيلتر خفيف: ضوء أرضي دافي عشان الرمل مايبقاش رمادي
var bounce = new THREE.DirectionalLight(0xffb066, 0.26);
bounce.position.set(-30, 8, -24);
scene.add(bounce);
var torch = new THREE.PointLight(0xffd28a, 0, 26, 2);
torch.position.set(0, 2, 0);
scene.add(torch);

/* ================= الأرض ================= */
var T_SIZE = 104, T_SEG = 104, CELL = T_SIZE/T_SEG, N = T_SEG+1;
var H = new Float32Array(N*N);
var BASE = new Float32Array(N*N);
var vertOf = new Int32Array(N*N);

var geo = new THREE.PlaneGeometry(T_SIZE, T_SIZE, T_SEG, T_SEG);
geo.rotateX(-Math.PI/2);
var posAttr = geo.attributes.position;
for(var v=0; v<posAttr.count; v++){
  var vx = posAttr.getX(v), vz = posAttr.getZ(v);
  var gi = Math.round((vx + T_SIZE/2)/CELL), gj = Math.round((vz + T_SIZE/2)/CELL);
  var gidx = gj*N + gi;
  if(gidx>=0 && gidx<N*N){ vertOf[gidx] = v; }
}

var SAND_SIZE = 256;
var SAND_TAU = Math.PI*2;
function sandHeight(x,y){
  // دوري على مقاس التكستشر بالظبط عشان مايبقاش في خطوط تكرار
  var k = SAND_TAU/SAND_SIZE;
  var r = Math.sin(x*k*3 + Math.sin(y*k*1)*1.9)*1.0
        + Math.sin((x+y)*k*2)*0.5
        + Math.sin((x-y)*k*5)*0.16;
  var grain = (Math.sin(x*k*23+y*k*11)+Math.sin(x*k*37-y*k*29))*0.10;
  return r + grain;
}
function makeSandTexture(){
  var s = SAND_SIZE, cv = document.createElement('canvas');
  cv.width = cv.height = s;
  var ctx = cv.getContext('2d');
  var img = ctx.createImageData(s,s);
  for(var y=0;y<s;y++){
    for(var x=0;x<s;x++){
      var i = y*s+x;
      var h = sandHeight(x,y);
      var grain = Math.random();
      var n = 220 + h*9 + (grain-0.5)*13;
      // تنويع لوني: دافي في القمم، أغمق وأحمر في الوهاد
      img.data[i*4]   = clamp(n*1.03,0,255);
      img.data[i*4+1] = clamp(n*0.85 - h*3,0,255);
      img.data[i*4+2] = clamp(n*0.55 - h*6,0,255);
      img.data[i*4+3] = 255;
    }
  }
  ctx.putImageData(img,0,0);
  var tex = new THREE.CanvasTexture(cv);
  if('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16,16);
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return tex;
}
function makeSandNormal(){
  var s = SAND_SIZE, cv = document.createElement('canvas');
  cv.width = cv.height = s;
  var ctx = cv.getContext('2d');
  var img = ctx.createImageData(s,s);
  var st = 0.85;
  for(var y=0;y<s;y++){
    for(var x=0;x<s;x++){
      var i = y*s+x;
      var dx = sandHeight((x+1)%s,y) - sandHeight((x-1+s)%s,y);
      var dy = sandHeight(x,(y+1)%s) - sandHeight(x,(y-1+s)%s);
      var nx = -dx*st, ny = -dy*st, nz = 1.0;
      var len = Math.sqrt(nx*nx+ny*ny+nz*nz);
      img.data[i*4]   = (nx/len*0.5+0.5)*255;
      img.data[i*4+1] = (ny/len*0.5+0.5)*255;
      img.data[i*4+2] = (nz/len*0.5+0.5)*255;
      img.data[i*4+3] = 255;
    }
  }
  ctx.putImageData(img,0,0);
  var tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16,16);
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

var colAttr = new THREE.BufferAttribute(new Float32Array(posAttr.count*3), 3);
geo.setAttribute('color', colAttr);

var STRATA = [
  [0.00, 0.91, 0.61, 0.34],
  [2.50, 0.87, 0.60, 0.36],
  [6.00, 0.82, 0.58, 0.37],
  [11.0, 0.78, 0.56, 0.37],
  [17.0, 0.72, 0.53, 0.36],
  [25.0, 0.63, 0.46, 0.32],
  [34.0, 0.52, 0.38, 0.27]
];
function strataColor(depth){
  var a=STRATA[0], b=STRATA[STRATA.length-1];
  for(var i=0;i<STRATA.length-1;i++){
    if(depth>=STRATA[i][0] && depth<=STRATA[i+1][0]){ a=STRATA[i]; b=STRATA[i+1]; break; }
    if(depth>STRATA[STRATA.length-1][0]){ a=STRATA[STRATA.length-1]; b=a; }
  }
  var t = (b[0]===a[0]) ? 0 : (depth-a[0])/(b[0]-a[0]);
  t = clamp(t,0,1);
  return [lerp(a[1],b[1],t), lerp(a[2],b[2],t), lerp(a[3],b[3],t)];
}

var terrainMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
  vertexColors:true, map:makeSandTexture(), normalMap:makeSandNormal(),
  normalScale:new THREE.Vector2(0.16,0.16), roughness:0.97, metalness:0.0, flatShading:true
}));
terrainMesh.frustumCulled = false;
terrainMesh.receiveShadow = true;
scene.add(terrainMesh);

// حلقة رمل بعيدة عشان الأفق
var ringGeo = new THREE.RingGeometry(44, 235, 72, 12);
ringGeo.rotateX(-Math.PI/2);
function terrainH(x,z){
  return 2.1*Math.sin(x*0.024+0.6)*Math.cos(z*0.021-0.3)
       + 1.15*Math.sin(x*0.085)*Math.cos(z*0.075)
       + 0.75*Math.sin((x+z)*0.045+1.7)
       + 0.28*Math.sin(x*0.19+z*0.13)
       + 0.16*Math.sin(x*0.33+z*0.19);
}
(function(){
  var rp = ringGeo.attributes.position;
  for(var i=0;i<rp.count;i++){
    var x = rp.getX(i), z = rp.getZ(i);
    var r = Math.sqrt(x*x+z*z);
    var t = clamp((r-52)/120, 0, 1);
    var h = Math.sin(x*0.028+0.5)*Math.cos(z*0.024-0.2)*6.5
          + Math.sin((x*0.8+z*0.6)*0.019)*4.5
          + Math.sin(x*0.09+z*0.06)*0.8;
    var far = -0.6 + t*1.6 + h*(0.22+0.95*t);
    var k = clamp((r-50)/26, 0, 1);          // يبدأ من نفس منسوب الأرض
    rp.setY(i, lerp(terrainH(x,z), far, k));
  }
  rp.needsUpdate = true;
  ringGeo.computeVertexNormals();
})();
var horizonRing = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({color:0xd7bd93, roughness:1.0, metalness:0.0}));
horizonRing.position.y = -0.02;
horizonRing.receiveShadow = false;
// أرضية سفلية عشان مايبانش السما من تحت الرمل
var floorGeo = new THREE.PlaneGeometry(600,600);
floorGeo.rotateX(-Math.PI/2);
var floorMesh = new THREE.Mesh(floorGeo, stdM({color:0x6b4a24}));
floorMesh.position.y = -47.5;
scene.add(floorMesh);
scene.add(horizonRing);

function paintVertex(gidx, h){
  var vi = vertOf[gidx];
  if(!vi && vi!==0) return;
  var c = strataColor(-h);
  var n = (Math.sin(gidx*12.9898)*43758.5453)%1;
  n = (n<0?-n:n)*0.09 - 0.045;
  var wr = Math.floor(gidx/N), wc = gidx%N;
  var wx = gx(wc), wz = gx(wr);
  var patch = Math.sin(wx*0.13)*Math.cos(wz*0.11)*0.045 + Math.sin((wx+wz)*0.37)*0.022;
  n += patch;
  // حصى متناثر على المدرجات
  if(h < -1.2){
    var gs = Math.sin(wx*3.7+wz*2.9)*Math.cos(wx*2.3-wz*4.1);
    if(gs > 0.55) n -= (gs-0.55)*0.16;
    else if(gs < -0.62) n += (-gs-0.62)*0.10;
  }
  // تظليل المنحدرات: الحفر بتبان أغمق
  var row = Math.floor(gidx/N), col = gidx%N;
  var hl = H[row*N + Math.max(0,col-1)], hr = H[row*N + Math.min(N-1,col+1)];
  var hu = H[Math.max(0,row-1)*N + col], hd = H[Math.min(N-1,row+1)*N + col];
  var slope = Math.sqrt((hr-hl)*(hr-hl) + (hd-hu)*(hd-hu)) * 0.5;
  var ao = clamp(1 - slope*0.55, 0.55, 1);
  var dk = clamp(-h/26, 0, 1)*0.13;
  colAttr.setXYZ(vi, clamp(c[0]*ao*(1-dk)+n,0,1), clamp(c[1]*ao*(1-dk)+n,0,1), clamp(c[2]*ao*(1-dk)+n,0,1));
}
function paintAll(){
  for(var k=0;k<N*N;k++){ paintVertex(k,H[k]); }
  colAttr.needsUpdate = true;
}
function syncY(gidx){
  var vi = vertOf[gidx];
  if(vi||vi===0) posAttr.setY(vi, H[gidx]);
}
function gx(i){ return -T_SIZE/2 + i*CELL; }

function heightAt(x,z){
  var fx = (x + T_SIZE/2)/CELL, fz = (z + T_SIZE/2)/CELL;
  fx = clamp(fx, 0, N-1.001); fz = clamp(fz, 0, N-1.001);
  var i0 = Math.floor(fx), j0 = Math.floor(fz);
  var tx = fx-i0, tz = fz-j0;
  var h00 = H[j0*N+i0], h10 = H[j0*N+i0+1], h01 = H[(j0+1)*N+i0], h11 = H[(j0+1)*N+i0+1];
  return lerp(lerp(h00,h10,tx), lerp(h01,h11,tx), tz);
}

var normalsDirty = 0;

/* ================= الحفرة المدرجة ================= */
var PITS = [];
var DECOR = [];
var PIT_STEP = 1.30;
var PIT_LEDGE = 1.60;
function pitNearest(x,z){
  var best = null, bd = 1e9;
  for(var i=0;i<PITS.length;i++){
    var d = Math.hypot(PITS[i].x-x, PITS[i].z-z);
    if(d < bd){ bd = d; best = PITS[i]; }
  }
  return (best && bd < 2.6) ? best : null;
}
function pitRadius(pit){ return 1.5 + pit.D * (PIT_LEDGE/PIT_STEP); }
function carvePit(px, pz, grow){
  var pit = pitNearest(px, pz);
  if(!pit){ pit = {x:px, z:pz, D:0}; PITS.push(pit); }
  else { pit.x += (px - pit.x)*0.25; pit.z += (pz - pit.z)*0.25; }
  pit.D = Math.min(26, pit.D + grow);
  var R = pitRadius(pit);
  var rings = Math.floor((R - 1.5)/PIT_LEDGE);
  var cI = clamp(Math.round((pit.x + T_SIZE/2)/CELL), 0, N-1);
  var cJ = clamp(Math.round((pit.z + T_SIZE/2)/CELL), 0, N-1);
  var pitBase = BASE[cJ*N + cI];
  var i0 = clamp(Math.floor((pit.x + T_SIZE/2)/CELL - R - 1), 0, N-1);
  var i1 = clamp(Math.ceil((pit.x + T_SIZE/2)/CELL + R + 1), 0, N-1);
  var j0 = clamp(Math.floor((pit.z + T_SIZE/2)/CELL - R - 1), 0, N-1);
  var j1 = clamp(Math.ceil((pit.z + T_SIZE/2)/CELL + R + 1), 0, N-1);
  var touched = 0;
  for(var j=j0;j<=j1;j++){
    var wz = gx(j), dz = wz - pit.z;
    for(var i=i0;i<=i1;i++){
      var wx = gx(i), dx = wx - pit.x;
      var d = Math.sqrt(dx*dx + dz*dz);
      if(d > R) continue;
      var tt = (R - d)/PIT_LEDGE;
      var k0 = Math.floor(tt), fr = tt - k0;
      var uu = clamp((fr - 0.45)/0.55, 0, 1);
      var ringS = Math.min(rings, k0 + uu*uu*(3-2*uu));
      if(ringS < 0.3) continue;
      var raw = pitBase - ringS*PIT_STEP;
      var kb = clamp(tt/1.35, 0, 1); kb = kb*kb*(3-2*kb);
      var target = lerp(BASE[j*N+i], raw, kb);
      if(target < -44) target = -44;
      var gidx = j*N+i;
      if(H[gidx] <= target + 0.001) continue;
      H[gidx] = target;
      syncY(gidx); paintVertex(gidx, H[gidx]);
      touched++;
    }
  }
  for(var di=0; di<DECOR.length; di++){
    var dd = DECOR[di];
    if(!dd.o.visible) continue;
    if(Math.hypot(dd.x-pit.x, dd.z-pit.z) < R + 0.4) dd.o.visible = false;
  }
  if(touched){ posAttr.needsUpdate = true; colAttr.needsUpdate = true; normalsDirty = 1; }
  return touched;
}

function digAt(x, z, radius, strength, noColor){
  if(radius === undefined){
    return carvePit(x, z, (strength||0.42)*0.55);
  }
  var i0 = clamp(Math.floor((x + T_SIZE/2)/CELL - radius/CELL - 1), 0, N-1);
  var i1 = clamp(Math.ceil((x + T_SIZE/2)/CELL + radius/CELL + 1), 0, N-1);
  var j0 = clamp(Math.floor((z + T_SIZE/2)/CELL - radius/CELL - 1), 0, N-1);
  var j1 = clamp(Math.ceil((z + T_SIZE/2)/CELL + radius/CELL + 1), 0, N-1);
  var hit = 0, r2 = radius*radius;
  for(var j=j0;j<=j1;j++){
    var wz = gx(j);
    for(var i=i0;i<=i1;i++){
      var wx = gx(i);
      var dx = wx-x, dz = wz-z, d2 = dx*dx+dz*dz;
      if(d2 > r2) continue;
      var f = 1 - Math.sqrt(d2)/radius;
      var amt = strength*(0.30 + 0.70*f*f);
      var gidx = j*N+i;
      H[gidx] = Math.max(-46, H[gidx]-amt);
      // مدرجات واضحة: سطح مستوي + حيطة قايمة
      var ST = 0.95;
      var shelf = Math.floor(H[gidx]/ST)*ST + 0.10;
      if(H[gidx] - shelf < 0.58) H[gidx] = shelf;
      syncY(gidx);
      if(!noColor) paintVertex(gidx,H[gidx]);
      hit++;
    }
  }
  if(hit){
    posAttr.needsUpdate = true;
    if(!noColor) colAttr.needsUpdate = true;
    normalsDirty = 1;
  }
  return hit;
}

function raiseAt(x, z, radius, strength){
  var i0 = clamp(Math.floor((x + T_SIZE/2)/CELL - radius/CELL - 1), 0, N-1);
  var i1 = clamp(Math.ceil((x + T_SIZE/2)/CELL + radius/CELL + 1), 0, N-1);
  var j0 = clamp(Math.floor((z + T_SIZE/2)/CELL - radius/CELL - 1), 0, N-1);
  var j1 = clamp(Math.ceil((z + T_SIZE/2)/CELL + radius/CELL + 1), 0, N-1);
  var r2 = radius*radius;
  for(var j=j0;j<=j1;j++){
    var wz = gx(j);
    for(var i=i0;i<=i1;i++){
      var wx = gx(i);
      var dx = wx-x, dz = wz-z, d2 = dx*dx+dz*dz;
      if(d2 > r2) continue;
      var f = 1 - Math.sqrt(d2)/radius;
      var gidx = j*N+i;
      if(H[gidx] >= BASE[gidx]) continue;
      H[gidx] = Math.min(BASE[gidx], H[gidx] + strength*(0.3+0.7*f));
      syncY(gidx); paintVertex(gidx,H[gidx]);
    }
  }
  posAttr.needsUpdate = true; colAttr.needsUpdate = true; normalsDirty = 1;
}
// تلال الرمل
for(var _j=0;_j<N;_j++){
  for(var _i=0;_i<N;_i++){
    var _x = gx(_i), _z = gx(_j);
    var _h = 2.1*Math.sin(_x*0.024+0.6)*Math.cos(_z*0.021-0.3)
           + 1.15*Math.sin(_x*0.085)*Math.cos(_z*0.075)
           + 0.75*Math.sin((_x+_z)*0.045+1.7)
           + 0.28*Math.sin(_x*0.19+_z*0.13)
           + 0.16*Math.sin(_x*0.33+_z*0.19);
    BASE[_j*N+_i] = _h; H[_j*N+_i] = _h; syncY(_j*N+_i);
  }
}
posAttr.needsUpdate = true;

function baseAt(x,z){
  var fx = clamp((x + T_SIZE/2)/CELL, 0, N-1.001);
  var fz = clamp((z + T_SIZE/2)/CELL, 0, N-1.001);
  var i0 = Math.floor(fx), j0 = Math.floor(fz), tx = fx-i0, tz = fz-j0;
  return lerp(lerp(BASE[j0*N+i0],BASE[j0*N+i0+1],tx), lerp(BASE[(j0+1)*N+i0],BASE[(j0+1)*N+i0+1],tx), tz);
}
paintAll();

var SCENERY_MAX_Y = 20;
/* ================= صخور الصحرا ================= */
(function(){
  var rm1 = stdM({color:0xb08a62, roughness:0.95, flatShading:true});
  var rm2 = stdM({color:0x94714c, roughness:0.95, flatShading:true});
  var rm3 = stdM({color:0xc39c74, roughness:0.95, flatShading:true});
  for(var i=0;i<30;i++){
    var a = rnd(0,TAU), r = rnd(14,62);
    var x = Math.cos(a)*r, z = Math.sin(a)*r;
    if(Math.hypot(x,z) < 14) continue;
    if(Math.hypot(x-18, z+16) < 13) continue;
    var sc = rnd(0.35,1.7);
    var rock = new THREE.Mesh(new THREE.DodecahedronGeometry(sc,0), [rm1,rm2,rm3][i%3]);
    rock.position.set(x, baseAt(x,z) + sc*0.42, z);
    if(rock.position.y > SCENERY_MAX_Y) rock.position.y = baseAt(x,z) + sc*0.42;
    rock.rotation.set(rnd(0,TAU), rnd(0,TAU), rnd(0,TAU));
    rock.scale.set(1, rnd(0.55,1.0), rnd(0.8,1.3));
    rock.castShadow = true; rock.receiveShadow = true;
    rock.userData.alwaysCast = true;
    scene.add(rock);
    DECOR.push({o:rock, x:x, z:z});
  }
})();

/* ================= ديكور الصحرا ================= */
(function(){
  var rockM = stdM({color:0x9a8161});
  var rockM2 = stdM({color:0x7d6647});
  var bushM = stdM({color:0x6b7a3a});
  var bushM2 = stdM({color:0x55632c});
  var boneM = stdM({color:0xe8e0cc});
  var colM = stdM({color:0xd9c49c});
  function place(mesh, x, z, sc, rot){
    mesh.position.set(x, baseAt(x,z), z);
    if(mesh.position.y > SCENERY_MAX_Y) mesh.position.y = baseAt(x,z);
    mesh.scale.setScalar(sc||1);
    mesh.rotation.y = rot||0;
    scene.add(mesh);
    DECOR.push({o:mesh, x:x, z:z});
  }
  for(var i=0;i<26;i++){
    var ang = rnd(0,TAU), r = rnd(12,64);
    var x = Math.cos(ang)*r, z = Math.sin(ang)*r;
    if(Math.abs(x) < 12 && z > 18 && z < 40) continue;
    var k = i%4;
    if(k===0){
      var rock = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(0.6,1.4),0), i%8?rockM:rockM2);
      place(rock, x, z, rnd(0.8,1.5), rnd(0,TAU));
    } else if(k===1){
      var bg = new THREE.Group();
      for(var b=0;b<3;b++){
        var c = new THREE.Mesh(new THREE.ConeGeometry(rnd(0.30,0.46), rnd(0.7,1.15), 6), b%2?bushM:bushM2);
        c.position.set(rnd(-0.26,0.26), rnd(0.18,0.5), rnd(-0.26,0.26));
        c.rotation.z = rnd(-0.16,0.16);
        bg.add(c);
      }
      place(bg, x, z, 1, rnd(0,TAU));
    } else if(k===2){
      var col = new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.45,rnd(1.2,2.6),7), colM);
      place(col, x, z, 1, rnd(0,TAU));
      col.rotation.z = rnd(-0.2,0.2);
    } else {
      var rib = new THREE.Mesh(new THREE.TorusGeometry(rnd(0.5,0.9), 0.07, 4, 8, Math.PI), boneM);
      rib.rotation.z = Math.PI;
      place(rib, x, z, 1, rnd(0,TAU));
    }
  }
  var MB = [
    {n:6, r0:80,  r1:110, h0:9,  h1:16, w0:9,  w1:15, col:0xa17b51},
    {n:7, r0:118, r1:148, h0:14, h1:24, w0:13, w1:22, col:0xb28e65},
    {n:7, r0:155, r1:186, h0:20, h1:32, w0:18, w1:30, col:0xc2a179}
  ];
  MB.forEach(function(band){
    var mm = stdM({color:band.col, roughness:0.96, flatShading:true});
    for(var mi=0; mi<band.n; mi++){
      var ma = (mi/band.n)*TAU + rnd(-0.32,0.32) + band.r0*0.013;
      var mr = rnd(band.r0, band.r1);
      var mh = rnd(band.h0, band.h1);
      var mw = rnd(band.w0, band.w1);
      var mesa = new THREE.Mesh(new THREE.CylinderGeometry(mw*0.68, mw, mh, 7), mm);
      mesa.position.set(Math.cos(ma)*mr, mh/2 - 3.6, Math.sin(ma)*mr);
      mesa.rotation.y = rnd(0,TAU);
      mesa.scale.z = rnd(0.7,1.3);
      mesa.userData.sky = true;
      scene.add(mesa);
      var cap = new THREE.Mesh(new THREE.CylinderGeometry(mw*0.6, mw*0.72, mh*0.28, 7), mm);
      cap.position.set(mesa.position.x, mesa.position.y + mh*0.4, mesa.position.z);
      cap.rotation.y = mesa.rotation.y; cap.scale.z = mesa.scale.z;
      cap.userData.sky = true;
      scene.add(cap);
    }
  });
  var far = new THREE.Mesh(new THREE.ConeGeometry(34, 26, 4), stdM({color:0xc9b48a}));
  far.rotation.y = Math.PI/4;
  far.position.set(-150, -2, -196); far.userData.sky = true;
  scene.add(far);
  var far2 = new THREE.Mesh(new THREE.ConeGeometry(24, 18, 4), stdM({color:0xbfa87e}));
  far2.rotation.y = Math.PI/4;
  far2.position.set(60, -2, -236); far2.userData.sky = true;
  scene.add(far2);
})();

/* ================= اللاعب ================= */
var player = {pos:new THREE.Vector3(0,0,7), facing:Math.PI, speed:4.7, walkT:0, moving:false, digAnim:0, vy:0, air:false};
function doJump(){
  if(player.air) return;
  player.air = true;
  player.vy = 6.4;
  sfx('coin');
}
var P = {armL:null, armR:null, legL:null, legR:null, head:null, group:null};

function buildPlayer(){
  var g = new THREE.Group();
  var skin  = stdM({color:0xd39a68, roughness:0.72});
  var shirt = stdM({color:0x3f6fd0, roughness:0.9});
  var short = stdM({color:0x8d7c5c, roughness:0.94});
  var capM  = stdM({color:0xd6b184, roughness:0.88});
  var bootM = stdM({color:0x3a2b20, roughness:0.72});
  var hairM = stdM({color:0x241a12, roughness:0.85});
  var metal = stdM({color:0xc2c8ce, metalness:0.9, roughness:0.3});
  var wood  = stdM({color:0x8a5a2b, roughness:0.8});
  var eyeM  = stdM({color:0x160f0a, roughness:0.45});
  function add(parent, geo, mat, x, y, z){
    var m = new THREE.Mesh(geo, mat);
    m.position.set(x||0, y||0, z||0);
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  function leg(side){
    var grp = new THREE.Group(); grp.position.set(side*0.105, 0.60, 0);
    add(grp, new THREE.CylinderGeometry(0.088,0.078,0.24,7), short, 0,-0.09,0);
    add(grp, new THREE.CylinderGeometry(0.062,0.052,0.28,7), skin, 0,-0.34,0);
    add(grp, new THREE.BoxGeometry(0.145,0.10,0.24), bootM, 0,-0.50,0.03);
    return grp;
  }
  P.legL = leg(-1); P.legR = leg(1);
  g.add(P.legL); g.add(P.legR);
  add(g, new THREE.CylinderGeometry(0.155,0.165,0.20,9), short, 0,0.68,0);
  var torso = add(g, new THREE.CylinderGeometry(0.19,0.155,0.52,10), shirt, 0,1.00,0);
  torso.scale.z = 0.76;
  var shoulders = add(g, new THREE.SphereGeometry(0.195,10,8), shirt, 0,1.235,0);
  shoulders.scale.set(1,0.5,0.8);
  add(g, new THREE.CylinderGeometry(0.052,0.058,0.09,7), skin, 0,1.30,0);
  // الراس
  P.head = new THREE.Group(); P.head.position.y = 1.415; g.add(P.head);
  var skull = add(P.head, new THREE.SphereGeometry(0.152,12,10), skin, 0,0,0);
  skull.scale.set(1,1.1,0.97);
  var hair = add(P.head, new THREE.SphereGeometry(0.157,12,8,0,TAU,0,Math.PI*0.62), hairM, 0,0.006,-0.012);
  hair.scale.set(1,1.02,1);
  add(P.head, new THREE.SphereGeometry(0.023,6,6), eyeM, 0.056,0.012,0.137);
  add(P.head, new THREE.SphereGeometry(0.023,6,6), eyeM, -0.056,0.012,0.137);
  add(P.head, new THREE.BoxGeometry(0.052,0.012,0.018), hairM, 0.056,0.058,0.145);
  add(P.head, new THREE.BoxGeometry(0.052,0.012,0.018), hairM, -0.056,0.058,0.145);
  add(P.head, new THREE.BoxGeometry(0.028,0.04,0.032), skin, 0,-0.028,0.148);
  add(P.head, new THREE.BoxGeometry(0.062,0.012,0.016), stdM({color:0x8a4a3a, roughness:0.6}), 0,-0.078,0.142);
  // كاب
  // قبعة بحرف عريض
  add(P.head, new THREE.CylinderGeometry(0.305,0.315,0.022,16), capM, 0,0.062,0);
  add(P.head, new THREE.CylinderGeometry(0.146,0.168,0.125,14), capM, 0,0.132,0);
  add(P.head, new THREE.CylinderGeometry(0.152,0.152,0.022,14), stdM({color:0x8a6a42, roughness:0.9}), 0,0.078,0);
  // دراعات
  function arm(side){
    var grp = new THREE.Group(); grp.position.set(side*0.215, 1.215, 0); grp.rotation.z = side*0.11;
    add(grp, new THREE.SphereGeometry(0.077,8,7), shirt, 0,0,0);
    add(grp, new THREE.CylinderGeometry(0.058,0.05,0.33,7), skin, 0,-0.205,0);
    add(grp, new THREE.SphereGeometry(0.062,7,6), skin, 0,-0.385,0);
    return grp;
  }
  P.armL = arm(-1); P.armR = arm(1);
  g.add(P.armL); g.add(P.armR);
  // كوريك حقيقي
  var shovel = new THREE.Group();
  add(shovel, new THREE.CylinderGeometry(0.021,0.021,0.95,6), wood, 0,0,0);
  add(shovel, new THREE.BoxGeometry(0.07,0.055,0.05), metal, 0,0.455,0);
  add(shovel, new THREE.CylinderGeometry(0.022,0.085,0.09,6), metal, 0,-0.40,0);
  var blade = add(shovel, new THREE.BoxGeometry(0.185,0.24,0.03), metal, 0,-0.55,0);
  blade.rotation.x = 0.02;
  shovel.position.set(0.02,-0.40,0.03);
  shovel.rotation.set(0.42,0,0.22);
  P.armR.add(shovel);
  P.shovel = shovel;
  // شنطة ظهر
  var bag = add(g, new THREE.BoxGeometry(0.30,0.34,0.17), stdM({color:0x4a4034, roughness:0.9}), 0,1.04,-0.20);
  add(g, new THREE.BoxGeometry(0.22,0.05,0.19), stdM({color:0x3a322a, roughness:0.9}), 0,1.24,-0.20);
  add(g, new THREE.BoxGeometry(0.05,0.30,0.02), stdM({color:0x2e2a24, roughness:0.9}), 0.09,1.06,-0.115);
  add(g, new THREE.BoxGeometry(0.05,0.30,0.02), stdM({color:0x2e2a24, roughness:0.9}), -0.09,1.06,-0.115);
  g.traverse(function(o){ o.userData.alwaysCast = true; o.castShadow = true; });
  P.group = g;
  scene.add(g);
  return g;
}
buildPlayer();

/* ================= منظور الشخص الأول ================= */
var FP = true;              // المنظور الأول هو الأساس — الثالث لسه موجود ورا الفلاج
var fpRig = null, fpBlade = null;
function buildFP(){
  var g = new THREE.Group();
  var skin   = stdM({color:0xd39a68, roughness:0.72});
  var sleeve = stdM({color:0x5a6b3f, roughness:0.92});
  var wood   = stdM({color:0x8a5a2b, roughness:0.8});
  var metal  = stdM({color:0x555b63, metalness:0.7, roughness:0.45});
  var rim    = stdM({color:0xc08a58, metalness:0.4, roughness:0.5});
  function put(geo, mat, x,y,z, rx,ry,rz){
    var m = new THREE.Mesh(geo, mat);
    m.position.set(x,y,z);
    m.rotation.set(rx||0, ry||0, rz||0);
    m.frustumCulled = false;
    g.add(m); return m;
  }
  var RZ = -0.345;   // ميل العمود
  // العمود: بيطلع من تحت عند 0.65 من العرض ويخرج من اليمين عند 0.55 من الارتفاع
  put(new THREE.CylinderGeometry(0.016,0.019,0.80,7), wood, 0.222,-0.440,-1.00, 0,0,RZ);
  put(new THREE.CylinderGeometry(0.024,0.024,0.05,7), metal, 0.300,-0.230,-1.00, 0,0,RZ);
  // النصل: نصه بره الكادر تحت يمين، معدن غامق وحرف دافي
  var shp = new THREE.Shape();
  shp.moveTo(-0.145, 0.155);
  shp.quadraticCurveTo(0, 0.185, 0.145, 0.155);
  shp.lineTo(0.055, -0.115);
  shp.quadraticCurveTo(0, -0.20, -0.055, -0.115);
  shp.lineTo(-0.145, 0.155);
  var bladeGeo = new THREE.ShapeGeometry(shp, 6);
  fpBlade = new THREE.Group();
  var b1 = new THREE.Mesh(bladeGeo, metal); b1.frustumCulled = false;
  var b2 = new THREE.Mesh(bladeGeo.clone().scale(1.09,1.07,1), rim);
  b2.position.z = -0.012; b2.frustumCulled = false;
  fpBlade.add(b1); fpBlade.add(b2);
  fpBlade.position.set(0.352,-0.150,-1.00);
  fpBlade.rotation.z = RZ;
  fpBlade.visible = false;
  g.add(fpBlade);
  // الكف: ميتن تقيل على العمود، نص الطريق
  put(new THREE.SphereGeometry(0.048,8,7), skin, 0.202,-0.483,-0.985);
  put(new THREE.SphereGeometry(0.034,7,6), skin, 0.172,-0.456,-0.975);
  // ساعد واحد من ركن تحت يمين
  put(new THREE.CylinderGeometry(0.044,0.050,0.34,7), skin, 0.300,-0.610,-0.985, 0.10,0,0.535);
  put(new THREE.CylinderGeometry(0.066,0.080,0.34,8), sleeve, 0.400,-0.830,-0.960, 0.12,0,0.535);
  g.position.set(-0.02,-0.11,0);
  camera.add(g);
  scene.add(camera);
  fpRig = g;
  return g;
}
buildFP();

function shadowTex(){
  var s=64, cv=document.createElement('canvas'); cv.width=cv.height=s;
  var x=cv.getContext('2d');
  var gr=x.createRadialGradient(s/2,s/2,2,s/2,s/2,s/2);
  gr.addColorStop(0,'rgba(60,40,15,0.55)'); gr.addColorStop(1,'rgba(60,40,15,0)');
  x.fillStyle=gr; x.fillRect(0,0,s,s);
  return new THREE.CanvasTexture(cv);
}
var GLOW_TEX = (function(){
  var s2=64, cv=document.createElement('canvas'); cv.width=cv.height=s2;
  var x=cv.getContext('2d');
  var gr=x.createRadialGradient(s2/2,s2/2,1,s2/2,s2/2,s2/2);
  gr.addColorStop(0,'rgba(255,255,255,0.95)');
  gr.addColorStop(0.35,'rgba(255,230,150,0.45)');
  gr.addColorStop(1,'rgba(255,200,80,0)');
  x.fillStyle=gr; x.fillRect(0,0,s2,s2);
  return new THREE.CanvasTexture(cv);
})();
var blobShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.6,1.6),
  new THREE.MeshBasicMaterial({map:shadowTex(), transparent:true, depthWrite:false}));
blobShadow.rotation.x = -Math.PI/2;
scene.add(blobShadow);

/* ================= جزيئات الرمل ================= */
var PART_N = 140;
var partPos = new Float32Array(PART_N*3);
var partVel = new Float32Array(PART_N*3);
var partLife = new Float32Array(PART_N);
var partGeo = new THREE.BufferGeometry();
partGeo.setAttribute('position', new THREE.BufferAttribute(partPos,3));
var partMat = new THREE.PointsMaterial({color:0xd9b478, size:0.13, transparent:true, opacity:0.85, depthWrite:false, map:(function(){
  var s2=32, cv=document.createElement('canvas'); cv.width=cv.height=s2;
  var x=cv.getContext('2d');
  var gr=x.createRadialGradient(s2/2,s2/2,1,s2/2,s2/2,s2/2);
  gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(0.55,'rgba(255,255,255,0.75)'); gr.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=gr; x.fillRect(0,0,s2,s2);
  return new THREE.CanvasTexture(cv);
})(), alphaTest:0.05});
var particles = new THREE.Points(partGeo, partMat);
particles.frustumCulled = false;
scene.add(particles);
var partCursor = 0;
function burst(x,y,z,n,pow){
  for(var i=0;i<n;i++){
    var k = partCursor % PART_N; partCursor++;
    partPos[k*3] = x+rnd(-0.3,0.3);
    partPos[k*3+1] = y+rnd(0,0.25);
    partPos[k*3+2] = z+rnd(-0.3,0.3);
    partVel[k*3] = rnd(-1,1)*pow;
    partVel[k*3+1] = rnd(1.2,3.4)*pow;
    partVel[k*3+2] = rnd(-1,1)*pow;
    partLife[k] = rnd(0.28,0.55);
  }
  partGeo.attributes.position.needsUpdate = true;
}
function updateParticles(dt){
  var any=false;
  for(var k=0;k<PART_N;k++){
    if(partLife[k]<=0) continue;
    any=true;
    partLife[k]-=dt;
    partVel[k*3+1]-=9.5*dt;
    partPos[k*3]+=partVel[k*3]*dt;
    partPos[k*3+1]+=partVel[k*3+1]*dt;
    partPos[k*3+2]+=partVel[k*3+2]*dt;
    if(partLife[k]<=0){ partPos[k*3+1]=-999; }
  }
  if(any) partGeo.attributes.position.needsUpdate = true;
}

/* ================= التحكم ================= */
var joy = {active:false, dx:0, dy:0, id:null};
var joyEl = $('joy'), knobEl = $('joyKnob');
var JOY_R = 40;
function joyStart(e){
  joy.active = true; joy.id = e.pointerId;
  try{ joyEl.setPointerCapture(e.pointerId); }catch(err){}
  joyMove(e);
}
function joyMove(e){
  if(!joy.active || e.pointerId!==joy.id) return;
  var r = joyEl.getBoundingClientRect();
  var cx = r.left + r.width/2, cy = r.top + r.height/2;
  var dx = e.clientX - cx, dy = e.clientY - cy;
  var d = Math.hypot(dx,dy) || 1;
  var m = Math.min(d, JOY_R);
  joy.dx = (dx/d)*(m/JOY_R);
  joy.dy = (dy/d)*(m/JOY_R);
  knobEl.style.transform = 'translate('+(joy.dx*JOY_R)+'px,'+(joy.dy*JOY_R)+'px)';
}
function joyEnd(e){
  if(e.pointerId!==joy.id) return;
  joy.active=false; joy.dx=0; joy.dy=0; joy.id=null;
  knobEl.style.transform='translate(0,0)';
}
joyEl.addEventListener('pointerdown', joyStart);
joyEl.addEventListener('pointermove', joyMove);
joyEl.addEventListener('pointerup', joyEnd);
joyEl.addEventListener('pointercancel', joyEnd);

var digHeld = false, digTimer = 0;
var digBtn = $('digBtn');
digBtn.addEventListener('pointerdown', function(e){ e.preventDefault(); if(mode==='city'){ toast('انت في المدينة — ارجع الصحرا عشان تحفر'); return; } digHeld=true; digBtn.classList.add('hit'); AC(); });
digBtn.addEventListener('pointerup', function(){ digHeld=false; digBtn.classList.remove('hit'); });
digBtn.addEventListener('pointercancel', function(){ digHeld=false; digBtn.classList.remove('hit'); });
digBtn.addEventListener('pointerleave', function(){ digHeld=false; digBtn.classList.remove('hit'); });

var keys = {};
window.addEventListener('keydown', function(e){
  keys[e.key.toLowerCase()]=true;
  if(e.key===' '){ digHeld=true; e.preventDefault(); }
});
window.addEventListener('keyup', function(e){
  keys[e.key.toLowerCase()]=false;
  if(e.key===' ') digHeld=false;
});

function inputVec(){
  var x = joy.dx, y = joy.dy;
  if(keys['w']||keys['arrowup']) y=-1;
  if(keys['s']||keys['arrowdown']) y=1;
  if(keys['a']||keys['arrowleft']) x=-1;
  if(keys['d']||keys['arrowright']) x=1;
  var m = Math.hypot(x,y);
  if(m>1){ x/=m; y/=m; m=1; }
  return {x:x, y:y, m:m};
}

/* ================= الأدوات والطبقات ================= */
var TOOLS = [
  {name:'إيديك',     icon:'✋', radius:1.75, strength:0.30, interval:0.28, price:0},
  {name:'كوريك',     icon:'🪏', radius:1.95, strength:0.46, interval:0.23, price:110},
  {name:'فأس',       icon:'⛏️', radius:2.15, strength:0.64, interval:0.19, price:320},
  {name:'دريل',      icon:'🔩', radius:2.45, strength:0.98, interval:0.145, price:820},
  {name:'ماكينة حفر', icon:'🚜', radius:3.05, strength:1.55, interval:0.115, price:2100},
  {name:'حفارة كاملة', icon:'🏗️', radius:3.7, strength:2.1, interval:0.09, price:5200}
];
var LIGHTS = [
  {name:'مشعل',  dist:9,  price:240},
  {name:'فانوس', dist:16, price:760},
  {name:'كشاف',  dist:27, price:1900}
];
var LAYERS = [
  {d:0,  name:'رمل',          icon:'🏜️'},
  {d:3,  name:'طين',          icon:'🟤'},
  {d:7,  name:'حصى',          icon:'⚪'},
  {d:12, name:'صخر',          icon:'🪨'},
  {d:18, name:'آثار',         icon:'🏛️'},
  {d:26, name:'مدينة مدفونة',  icon:'🏙️'},
  {d:36, name:'مقبرة فرعونية', icon:'👑'}
];
function tool(){ return TOOLS[clamp(save.tool,0,TOOLS.length-1)]; }
function layerOf(depth){
  var L = LAYERS[0];
  for(var i=0;i<LAYERS.length;i++){ if(depth >= LAYERS[i].d) L = LAYERS[i]; }
  return L;
}

/* ================= الكاميرا ================= */
var camYaw = player.facing;
function updateCamera(dt){
  if(window.__G && __G.freeze) return;
  camYaw += angTo(camYaw, player.facing)*Math.min(1, dt*1.6);
  var dk = clamp(depthNow/12, 0, 1);
  var dist = lerp(8.2, 10.4, dk);
  var hgt = lerp(3.7, 5.1, dk);
  var inMuseum = (Math.abs(player.pos.x - MUSEUM_CX) < 8.4 && Math.abs(player.pos.z - MUSEUM_CZ) < 6.6);
  var inShop = (Math.abs(player.pos.x - SHOP_CX) < 5.4 && Math.abs(player.pos.z - SHOP_CZ) < 5.0);
  var inShow = (Math.abs(player.pos.x - SHOW_CX) < 6.6 && Math.abs(player.pos.z - SHOW_CZ) < 5.0);
  var indoors = inMuseum || inShop || inShow;
  if(inShow){
    if(camera.fov !== 70){ camera.fov = 70; camera.updateProjectionMatrix(); }
    var ks = 1 - Math.pow(0.002, dt);
    camera.position.x = lerp(camera.position.x, SHOW_CX + 1.05, ks);
    camera.position.y = lerp(camera.position.y, SHOW_Y + 2.35, ks);
    camera.position.z = lerp(camera.position.z, SHOW_CZ - 7.9, ks);
    camera.lookAt(SHOW_CX + 0.12, SHOW_Y + 1.3, SHOW_CZ + 2.6);
    return;
  }
  if(inMuseum){ dist = 6.2; hgt = 2.85; }
  if(inShop){
    // كاميرا المحل ثابتة من عند الباب: الرف كله والأسعار في الكادر، واللاعب بيتحرك جواها
    if(camera.fov !== 62){ camera.fov = 62; camera.updateProjectionMatrix(); }
    var kk = 1 - Math.pow(0.002, dt);
    camera.position.x = lerp(camera.position.x, SHOP_CX + 1.1, kk);
    camera.position.y = lerp(camera.position.y, SHOP_Y + 2.45, kk);
    camera.position.z = lerp(camera.position.z, SHOP_CZ - 5.2, kk);
    camera.lookAt(SHOP_CX + 0.25, SHOP_Y + 1.6, SHOP_CZ + 4.2);
    return;
  }
  if(FP){
    if(camera.fov !== 74){ camera.fov = 74; camera.updateProjectionMatrix(); }
    var eyeY = player.pos.y + 1.62;
    camera.position.set(
      player.pos.x + Math.sin(player.facing)*0.14,
      eyeY,
      player.pos.z + Math.cos(player.facing)*0.14);
    camera.lookAt(
      camera.position.x + Math.sin(player.facing)*10,
      eyeY - 1.05,
      camera.position.z + Math.cos(player.facing)*10);
    return;
  }
  var wantFov = (mode === 'flat') ? 76 : 62;
  if(camera.fov !== wantFov){ camera.fov = wantFov; camera.updateProjectionMatrix(); }
  if(mode === 'flat'){
    if(FP){
      if(camera.fov !== 76){ camera.fov = 76; camera.updateProjectionMatrix(); }
      var fey = player.pos.y + 1.62;
      camera.position.set(player.pos.x + Math.sin(player.facing)*0.12, fey, player.pos.z + Math.cos(player.facing)*0.12);
      camera.lookAt(camera.position.x + Math.sin(player.facing)*10, fey - 4.0, camera.position.z + Math.cos(player.facing)*10);
      return;
    }
    var kf = 1 - Math.pow(0.002, dt);
    var onBalcony = player.pos.x < FLAT_CX - 2.3;
    if(onBalcony){
      camera.position.x = lerp(camera.position.x, FLAT_CX - 2.55, kf);
      camera.position.y = lerp(camera.position.y, FLAT_Y + 1.92, kf);
      camera.position.z = lerp(camera.position.z, FLAT_CZ - 1.85, kf);
      camera.lookAt(FLAT_CX - 9.6, FLAT_Y - 3.1, FLAT_CZ + 18);
    } else {
      camera.position.x = lerp(camera.position.x, FLAT_CX + 1.85, kf);
      camera.position.y = lerp(camera.position.y, FLAT_Y + 1.85, kf);
      camera.position.z = lerp(camera.position.z, FLAT_CZ + 2.55, kf);
      camera.lookAt(FLAT_CX - 2.0, FLAT_Y + 1.15, FLAT_CZ - 1.5);
    }
    return;
  }
  var camY = player.pos.y + hgt;
  var useD = dist, ty = camY;
  if(mode !== 'city'){
    // لو الحيطة ورا اللاعب عالية، نرفع الكاميرا شوية؛ لو لسه هتقطعها، نسحبها لجوه
    for(var step=0; step<5; step++){
      var cx2 = player.pos.x - Math.sin(camYaw)*useD;
      var cz2 = player.pos.z - Math.cos(camYaw)*useD;
      var need = Math.max(camY, heightAt(cx2,cz2) + 1.15);
      if(need - player.pos.y <= 8.5){ ty = need; break; }
      ty = player.pos.y + 8.5;
      useD *= 0.82;
      if(useD <= 5.0){
        useD = 5.0;
        var fx2 = player.pos.x - Math.sin(camYaw)*useD, fz2 = player.pos.z - Math.cos(camYaw)*useD;
        ty = Math.max(camY, heightAt(fx2,fz2) + 1.15);
        break;
      }
    }
  }
  var tx = player.pos.x - Math.sin(camYaw)*useD;
  var tz = player.pos.z - Math.cos(camYaw)*useD;
  var gy = ((mode === 'city') ? CITY_Y : heightAt(tx,tz)) + 1.15;
  if(ty < gy) ty = gy;
  if(ty < player.pos.y + 2.4) ty = player.pos.y + 2.4;
  var k = 1 - Math.pow(0.0015, dt);
  camera.position.x = lerp(camera.position.x, tx, k);
  camera.position.y = lerp(camera.position.y, ty, k);
  camera.position.z = lerp(camera.position.z, tz, k);
  camera.lookAt(player.pos.x, player.pos.y + (inShop ? 1.55 : (inMuseum ? 1.35 : 1.05)), player.pos.z);
}

/* ================= حركة اللاعب ================= */
var depthNow = 0, depthSmooth = 0;
function updatePlayer(dt){
  var inp = inputVec();
  var fwdX = Math.sin(camYaw), fwdZ = Math.cos(camYaw);
  var rgtX = Math.cos(camYaw), rgtZ = -Math.sin(camYaw);
  var mvX = fwdX*(-inp.y) + rgtX*inp.x;
  var mvZ = fwdZ*(-inp.y) + rgtZ*inp.x;
  var mvLen = Math.hypot(mvX,mvZ);
  player.moving = mvLen > 0.12;

  if(player.moving){
    mvX/=mvLen; mvZ/=mvLen;
    var sp = player.speed*(1 - clamp(depthNow/45,0,0.22));
    player.pos.x += mvX*sp*dt;
    player.pos.z += mvZ*sp*dt;
    player.facing += angTo(player.facing, Math.atan2(mvX,mvZ))*Math.min(1,dt*12);
    player.walkT += dt*10;
  }
  var lim = (mode === 'city') ? 70 : (T_SIZE/2-4);
  if(mode === 'flat'){
    player.pos.x = clamp(player.pos.x, FLAT_CX-4.1, FLAT_CX+1.9);
    player.pos.z = clamp(player.pos.z, FLAT_CZ-2.9, FLAT_CZ+2.9);
  } else {
    player.pos.x = clamp(player.pos.x, -lim, lim);
    player.pos.z = clamp(player.pos.z, -lim, lim);
  }

  var gh = (mode === 'flat') ? FLAT_Y : ((mode === 'city') ? CITY_Y : heightAt(player.pos.x, player.pos.z));
  if(player.air){
    player.vy -= 24*dt;
    player.pos.y += player.vy*dt;
    if(player.pos.y <= gh){ player.pos.y = gh; player.vy = 0; player.air = false; }
  } else if(gh < player.pos.y - 0.4){
    player.air = true; player.vy = 0;
  } else {
    player.pos.y += (gh - player.pos.y) * Math.min(1, dt*12);
  }
  depthNow = (mode === 'city') ? 0 : Math.max(0, baseAt(player.pos.x, player.pos.z) - player.pos.y);
  depthSmooth = lerp(depthSmooth, depthNow, Math.min(1,dt*4));

  var g = P.group;
  g.visible = !FP;
  blobShadow.visible = !FP;
  g.position.copy(player.pos);
  g.rotation.y = player.facing;
  var swing = player.moving ? Math.sin(player.walkT)*0.6 : 0;
  P.legL.rotation.x = swing;
  P.legR.rotation.x = -swing;
  if(player.digAnim > 0){
    player.digAnim -= dt*3.6;
    var d = Math.max(0, player.digAnim);
    var a = Math.sin(d*Math.PI*1.4)*1.5;
    P.armL.rotation.x = -0.4 - a;
    P.armR.rotation.x = -0.4 - a;
    g.position.y += Math.sin(d*8)*0.03;
  } else {
    P.armL.rotation.x = lerp(P.armL.rotation.x, -swing*0.8, Math.min(1,dt*10));
    P.armR.rotation.x = lerp(P.armR.rotation.x, swing*0.8, Math.min(1,dt*10));
  }
  if(fpRig){
    fpRig.visible = (mode !== 'flat');
    var bobY = player.moving ? Math.sin(player.walkT)*0.014 : 0;
    var digK = player.digAnim > 0 ? Math.sin(Math.max(0,player.digAnim)*Math.PI*1.25) : 0;
    fpRig.position.set(0, bobY - digK*0.07, -digK*0.10);
    fpRig.rotation.x = -digK*0.34;
    if(fpBlade) fpBlade.visible = player.digAnim > 0;
  }
  blobShadow.position.set(player.pos.x, heightAt(player.pos.x,player.pos.z)+0.06, player.pos.z);
  var sh = clamp(1 - depthNow*0.02, 0.35, 1);
  blobShadow.scale.setScalar(sh);
  blobShadow.material.opacity = 0.5*sh;
  torch.position.set(player.pos.x, player.pos.y+1.2, player.pos.z);
}

/* ================= ضربة الحفر ================= */
var dugThisRun = 0;
function doDigPulse(){
  if(mode === 'city') return;
  var t = tool();
  var fx = Math.sin(player.facing), fz = Math.cos(player.facing);
  var tx = player.pos.x + fx*0.85;
  var tz = player.pos.z + fz*0.85;
  carvePit(player.pos.x, player.pos.z, t.strength*0.55);
  burst(tx, player.pos.y+0.15, tz, 7, 1);
  player.digAnim = 1;
  save.digs++; dugThisRun++;
  sfx('dig');
  var depth = depthNow;
  if(!spring.found && depth > 8 && Math.random() < 0.012){ triggerSpring(); }
  if(!oil.found && depth > 5 && Math.random() < 0.008){ triggerOil(); }
  if(Math.random() < 0.42){
    spawnCoin(tx+rnd(-0.6,0.6), player.pos.y+0.4, tz+rnd(-0.6,0.6), Math.round(1 + depth*0.35 + rnd(0,2)));
  }
  // كنوز الحيطة: ثبّتها على سطح الرملة كل ما الحفرة تتعمّق
  for(var wi=0; wi<items.length; wi++){
    var wt = items[wi];
    if(wt.found && wt.mesh && wt.mesh.visible){
      wt.mesh.position.y = heightAt(wt.x, wt.z) + 0.10;
      if(wt.ring) wt.ring.position.y = wt.mesh.position.y + 0.02;
    }
  }
  // كنوز بتظهر في حيطة الحفرة على المدرجات
  if(depth > 1.4 && Math.random() < 0.13){
    var pit = pitNearest(player.pos.x, player.pos.z);
    if(pit){
    var RR = pitRadius(pit);
    var rings = Math.max(1, Math.floor((RR - 1.5)/PIT_LEDGE));
    var k = 1 + Math.floor(Math.random()*(rings));
    var ang = Math.random()*TAU;
    var rr = RR - (k-0.5)*PIT_LEDGE;
    var ix = pit.x + Math.cos(ang)*rr, iz = pit.z + Math.sin(ang)*rr;
    var iy = heightAt(ix,iz) + 0.10;
    spawnItem(ix, iz, -iy, null);
    var it = items[items.length-1];
    it.found = true; it.onWall = true; it.mesh.visible = true; if(it.ring) it.ring.visible = true;
    it.mesh.position.y = iy; it.ring.position.y = iy + 0.02;
    window.__lootN = (window.__lootN||0)+1;
    }
  }
}

/* ================= الكنوز المدفونة ================= */
var M = {
  gold: stdM({color:0xffc94a, emissive:0x6b4400, emissiveIntensity:0.55, metalness:0.55, roughness:0.34}),
  goldD: stdM({color:0xc98f24, emissive:0x2a1800, metalness:0.78, roughness:0.38}),
  gem: stdM({color:0x2fd9c0, emissive:0x0a5a4c, metalness:0.15, roughness:0.12}),
  clay: stdM({color:0xb5643c, roughness:0.82}),
  stone: stdM({color:0xcbb089, roughness:0.9, metalness:0.0}),
  dark: stdM({color:0x6b4a2a, roughness:0.9}),
  green: stdM({color:0x35b06a, emissive:0x083a1c, roughness:0.7}),
  white: stdM({color:0xf2e6c8, roughness:0.8})
};
var ITEM_TYPES = {
  coinbag:{name:'كيس فلوس', base:9},
  gem:    {name:'جوهرة',     base:24},
  pot:    {name:'إناء أثري', base:34},
  chest:  {name:'صندوق كنز', base:80},
  locked: {name:'صندوق مقفول', base:190, locked:true},
  scarab: {name:'جعران',     base:70},
  mask:   {name:'قناع ذهبي', base:210},
  sarc:   {name:'تابوت ذهبي', base:520},
  tablet: {name:'لوح هيروغليفي', base:150},
  crystal:{name:'بلورة',     base:120},
  map:    {name:'خريطة كنز',  base:40},
  bone:   {name:'عظمة ديناصور', base:55},
  coffin: {name:'تابوت',      base:60}
};
var ITEM_MATS = {
  coinbag:{s:1}, gem:{g:1}, pot:{s:2}, chest:{s:3,gold:1}, locked:{s:4,gold:2},
  scarab:{gold:1,g:1}, mask:{gold:2,g:2}, sarc:{gold:3,g:4}, tablet:{gold:2},
  crystal:{g:2}, map:{}, bone:{}, coffin:{}
};
var RARE = {mask:1,sarc:1,tablet:1,scarab:1,crystal:1};
function giveMats(type){
  var m = ITEM_MATS[type]; if(!m) return;
  if(m.s){ save.silver = (save.silver||0)+m.s; }
  if(m.gold){ save.gold = (save.gold||0)+m.gold; }
  if(m.g){ save.gem = (save.gem||0)+m.g; }
  hudDirty = true; saveTimer = 0;
}
function museumAdd(type){
  if(!save.museum) save.museum = {};
  save.museum[type] = (save.museum[type]||0)+1;
  refreshMuseum();
  toast('🏛️ ' + ITEM_TYPES[type].name + ' اتحط في متحفك!');
}
function typeForDepth(d){
  var r = Math.random();
  if(r < 0.018) return 'map';
  if(r < 0.030) return 'bone';
  if(r < 0.042) return 'coffin';
  if(d < 3)  return r<0.65?'coinbag':'gem';
  if(d < 8)  return r<0.45?'coinbag':(r<0.8?'gem':'pot');
  if(d < 14) return r<0.25?'gem':(r<0.5?'pot':(r<0.7?'crystal':(r<0.88?'chest':'locked')));
  if(d < 22) return r<0.22?'pot':(r<0.5?'chest':(r<0.75?'locked':(r<0.92?'scarab':'mask')));
  if(d < 30) return r<0.2?'chest':(r<0.45?'locked':(r<0.7?'mask':(r<0.88?'tablet':'sarc')));
  return r<0.25?'locked':(r<0.5?'mask':(r<0.75?'sarc':'tablet'));
}
function itemValue(type, depth){
  return Math.round(ITEM_TYPES[type].base * (1 + depth*0.075));
}
function makeItemMesh(type){
  var g = new THREE.Group();
  if(type==='coinbag'){
    var b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34,0), M.goldD); b.position.y=0.3; g.add(b);
    var t = new THREE.Mesh(new THREE.ConeGeometry(0.16,0.2,6), M.goldD); t.position.y=0.62; g.add(t);
  } else if(type==='gem'){
    var gm = new THREE.Mesh(new THREE.OctahedronGeometry(0.36,0), M.gem); gm.position.y=0.4; g.add(gm);
  } else if(type==='pot'){
    var p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.3,0.5,7), M.clay); p1.position.y=0.25; g.add(p1);
    var p2 = new THREE.Mesh(new THREE.TorusGeometry(0.19,0.05,4,8), M.clay); p2.position.y=0.5; p2.rotation.x=Math.PI/2; g.add(p2);
  } else if(type==='chest' || type==='locked'){
    var c1 = new THREE.Mesh(new THREE.BoxGeometry(0.8,0.5,0.55), type==='locked'?M.dark:M.goldD); c1.position.y=0.25; g.add(c1);
    var c2 = new THREE.Mesh(new THREE.BoxGeometry(0.84,0.18,0.59), M.gold); c2.position.y=0.56; g.add(c2);
    var lk = new THREE.Mesh(new THREE.BoxGeometry(0.16,0.18,0.08), type==='locked'?M.gold:M.dark); lk.position.set(0,0.4,0.3); g.add(lk);
  } else if(type==='scarab'){
    var s1 = new THREE.Mesh(new THREE.SphereGeometry(0.26,8,6), M.green); s1.scale.set(1,0.7,1.3); s1.position.y=0.3; g.add(s1);
    var s2 = new THREE.Mesh(new THREE.BoxGeometry(0.1,0.1,0.4), M.gold); s2.position.y=0.52; g.add(s2);
  } else if(type==='mask'){
    var m1 = new THREE.Mesh(new THREE.BoxGeometry(0.5,0.62,0.22), M.gold); m1.position.y=0.4; g.add(m1);
    var m2 = new THREE.Mesh(new THREE.BoxGeometry(0.1,0.3,0.1), M.gold); m2.position.set(0,0.16,0.16); g.add(m2);
  } else if(type==='sarc'){
    var q1 = new THREE.Mesh(new THREE.BoxGeometry(1.1,0.7,0.6), M.gold); q1.position.y=0.35; g.add(q1);
    var q2 = new THREE.Mesh(new THREE.SphereGeometry(0.28,8,6), M.gold); q2.position.set(0,0.82,0.1); g.add(q2);
    var q3 = new THREE.Mesh(new THREE.BoxGeometry(1.16,0.1,0.66), M.white); q3.position.y=0.7; g.add(q3);
  } else if(type==='crystal'){
    var cr = new THREE.Mesh(new THREE.ConeGeometry(0.28,0.9,6), stdM({color:0x8fd8ff, emissive:0x2a6a8a}));
    cr.position.y=0.45; g.add(cr);
    var cr2 = new THREE.Mesh(new THREE.ConeGeometry(0.16,0.5,6), stdM({color:0xd0f0ff, emissive:0x3a8aaa}));
    cr2.position.set(0.26,0.25,0.1); cr2.rotation.z=-0.3; g.add(cr2);
  } else if(type==='bone'){
    var b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,0.7,6), M.white);
    b1.rotation.z = 0.5; b1.position.y=0.35; g.add(b1);
    var e1 = new THREE.Mesh(new THREE.SphereGeometry(0.14,6,5), M.white); e1.position.set(0.18,0.65,0); g.add(e1);
    var e2 = new THREE.Mesh(new THREE.SphereGeometry(0.14,6,5), M.white); e2.position.set(-0.18,0.08,0); g.add(e2);
  } else if(type==='coffin'){
    var cf = new THREE.Mesh(new THREE.BoxGeometry(0.62,0.42,1.35), M.dark); cf.position.y=0.22; g.add(cf);
    var cl = new THREE.Mesh(new THREE.BoxGeometry(0.66,0.12,1.4), M.gold); cl.position.y=0.48; g.add(cl);
    var cg = new THREE.Mesh(new THREE.BoxGeometry(0.3,0.1,0.4), M.gold); cg.position.set(0,0.56,0.2); g.add(cg);
  } else if(type==='map'){
    var mp = new THREE.Mesh(new THREE.BoxGeometry(0.7,0.05,0.55), M.white); mp.position.y=0.2; mp.rotation.z=0.05; g.add(mp);
    var mp2 = new THREE.Mesh(new THREE.BoxGeometry(0.1,0.06,0.5), M.dark); mp2.position.set(0.1,0.23,0); g.add(mp2);
  } else {
    var t1 = new THREE.Mesh(new THREE.BoxGeometry(0.52,0.66,0.14), M.stone); t1.position.y=0.4; g.add(t1);
    var t2 = new THREE.Mesh(new THREE.BoxGeometry(0.4,0.5,0.16), M.gold); t2.position.y=0.4; g.add(t2);
  }
  return g;
}
function makeRing(color){
  var rg = new THREE.RingGeometry(0.45,0.62,16);
  rg.rotateX(-Math.PI/2);
  var m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({color:color, transparent:true, opacity:0.75, depthWrite:false}));
  return m;
}

var items = [];
var MAX_ITEMS = 105;
function spawnItem(x, z, depth, forced){
  var type = forced || typeForDepth(depth);
  var mesh = makeItemMesh(type);
  var gm = ITEM_MATS[type];
  if(gm && (gm.gold || gm.g)){
    var gl = new THREE.Sprite(new THREE.SpriteMaterial({
      map:GLOW_TEX, color:(gm.gold?0xffd24a:0x5ff2dc), transparent:true, opacity:0.55,
      depthWrite:false, blending:THREE.AdditiveBlending, fog:false
    }));
    gl.scale.set(1.7,1.7,1); gl.position.y = 0.12;
    mesh.add(gl);
  }
  mesh.position.set(x, -depth, z);
  mesh.visible = false;
  var ring = makeRing(type==='locked'?0xff9a3c:0xffe066);
  ring.position.set(x, -depth, z);
  ring.visible = false;
  scene.add(mesh); scene.add(ring);
  items.push({mesh:mesh, ring:ring, x:x, z:z, depth:depth, type:type,
    value:itemValue(type,depth), found:false, rise:0, collected:false, ph:Math.random()*TAU});
}
function seedItems(){
  for(var i=0;i<MAX_ITEMS;i++){
    var a = Math.random()*TAU, r = 6 + Math.random()*44;
    var d = 0.5 + Math.pow(Math.random(),1.7)*(Math.max(8, save.best+9));
    spawnItem(Math.cos(a)*r, Math.sin(a)*r, Math.min(34,d));
  }
}
function respawnOne(){
  var a = Math.random()*TAU, r = 12 + Math.random()*26;
  var d = 0.6 + Math.pow(Math.random(),1.5)*Math.max(6, save.best+7);
  spawnItem(player.pos.x+Math.cos(a)*r, player.pos.z+Math.sin(a)*r, Math.min(34,d));
}

/* ================= فلوس ومفاتيح طايرة ================= */
var drops = [];
var dropGeo = new THREE.CylinderGeometry(0.17,0.17,0.06,8);
var keyGeo = new THREE.Group();
(function(){
  var b = new THREE.Mesh(new THREE.TorusGeometry(0.13,0.045,4,8), M.gold);
  var s = new THREE.Mesh(new THREE.BoxGeometry(0.06,0.34,0.06), M.gold); s.position.y=-0.24;
  var t1 = new THREE.Mesh(new THREE.BoxGeometry(0.16,0.06,0.06), M.gold); t1.position.y=-0.4;
  keyGeo.add(b); keyGeo.add(s); keyGeo.add(t1);
})();
function spawnCoin(x,y,z,val){
  if(drops.length > 90) return;
  var m = new THREE.Mesh(dropGeo, M.gold);
  m.position.set(x,y,z); m.rotation.x = Math.PI/2;
  scene.add(m);
  drops.push({mesh:m, x:x, y:y, z:z, val:val||1, vy:rnd(1,3), t:0, kind:'coin'});
}
function spawnKey(x,y,z){
  var m = keyGeo.clone();
  m.position.set(x,y,z);
  scene.add(m);
  drops.push({mesh:m, x:x, y:y, z:z, val:1, vy:2, t:0, kind:'key'});
}
function updateDrops(dt){
  for(var i=drops.length-1;i>=0;i--){
    var d = drops[i];
    d.t += dt;
    var gh = heightAt(d.x,d.z);
    if(d.y > gh+0.3){ d.vy -= 12*dt; d.y += d.vy*dt; if(d.y<gh+0.3){ d.y=gh+0.3; d.vy=0; } }
    d.mesh.position.y = d.y + Math.sin(d.t*4)*0.07;
    d.mesh.rotation.y += dt*4;
    var dist = Math.hypot(player.pos.x-d.x, player.pos.z-d.z);
    var dy = Math.abs(player.pos.y+0.5-d.y);
    if(dist < 2.2 && dy < 2.5){
      // مغناطيس
      var k = Math.min(1, dt*7);
      d.x = lerp(d.x, player.pos.x, k); d.z = lerp(d.z, player.pos.z, k);
      d.y = lerp(d.y, player.pos.y+0.8, k);
      d.mesh.position.set(d.x,d.y,d.z);
    }
    if(dist < 0.95 && dy < 1.6){
      if(d.kind==='key'){ save.keys++; sfx('buy'); floatText('🔑 +1', d.x, d.y, d.z); }
      else { addCoins(d.val); sfx('coin'); }
      scene.remove(d.mesh);
      drops.splice(i,1);
    }
  }
}
function addCoins(n){
  save.coins += n;
  saveTimer = 0;
  hudDirty = true;
}

/* ================= تحديث الكنوز ================= */
var revealTimer = 0;
function updateItems(dt){
  revealTimer -= dt;
  var doReveal = revealTimer <= 0;
  if(doReveal) revealTimer = 0.22;
  for(var i=items.length-1;i>=0;i--){
    var it = items[i];
    if(it.collected) continue;
    if(!it.found){
      if(doReveal){
        var h = heightAt(it.x, it.z);
        if(h <= baseAt(it.x, it.z) - it.depth + 0.15){ revealItem(it); }
      }
      continue;
    }
    // طلوع من الرمل
    var target = heightAt(it.x,it.z) + 0.05;
    it.mesh.position.y = lerp(it.mesh.position.y, target, Math.min(1, dt*6));
    it.ring.position.y = heightAt(it.x,it.z) + 0.07;
    it.mesh.rotation.y += dt*0.8;
    it.mesh.position.y += Math.sin(performance.now()*0.003 + it.ph)*0.002;
    var s = 1 + Math.sin(performance.now()*0.005 + it.ph)*0.12;
    it.ring.scale.setScalar(s);
    it.ring.material.opacity = 0.35 + Math.sin(performance.now()*0.005+it.ph)*0.25;
    // التقاط
    var dist = Math.hypot(player.pos.x-it.x, player.pos.z-it.z);
    if(dist < 1.5 && Math.abs(player.pos.y-it.mesh.position.y) < 3){
      var tt = ITEM_TYPES[it.type];
      collectItem(it);
    }
  }
}
function revealItem(it){
  it.found = true;
  it.mesh.visible = true;
  it.ring.visible = true;
  it.mesh.position.y = -it.depth + 0.2;
  it.ring.position.y = heightAt(it.x,it.z)+0.07;
  burst(it.x, heightAt(it.x,it.z)+0.2, it.z, 8, 0.8);
  var t = it.type;
  if(t==='chest'||t==='locked'||t==='mask'||t==='sarc'||t==='tablet'){ sfx('treasure'); toast('لقيت ' + ITEM_TYPES[t].name + '!'); }
}
function collectItem(it){
  it.collected = true;
  scene.remove(it.mesh); scene.remove(it.ring);
  if(it.type === 'coffin'){ coffinRoll(it); return; }
  if(it.type === 'bone'){ boneFound(it); return; }
  addCoins(it.value);
  giveMats(it.type);
  if(RARE[it.type]) museumAdd(it.type);
  if(it.type==='map') startMap();
  chProgress();
  save.made = (save.made||0)+1;
  sfx('treasure');
  floatText('+'+it.value+' 🪙', it.x, it.mesh.position.y+0.6, it.z);
  checkAch();
  // كنز جديد بعد شوية
  setTimeout(function(){
    var idx = items.indexOf(it);
    if(idx>=0) items.splice(idx,1);
    respawnOne();
  }, 6000);
}
function openChest(it){
  it.collected = true;
  scene.remove(it.mesh); scene.remove(it.ring);
  var bonus = it.value + 60;
  addCoins(bonus);
  giveMats(it.type);
  chProgress();
  save.made = (save.made||0)+1;
  sfx('win');
  floatText('🔑 فتحته! +'+bonus, it.x, it.mesh.position.y+0.8, it.z);
  for(var i=0;i<3;i++){
    var a = Math.random()*TAU;
    spawnCoin(it.x+Math.cos(a)*0.9, it.mesh.position.y+0.6, it.z+Math.sin(a)*0.9, rndi(3,9));
  }
  toast('فتحت الصندوق المقفول! 🎉');
  checkAch();
  setTimeout(function(){
    var idx = items.indexOf(it);
    if(idx>=0) items.splice(idx,1);
    respawnOne();
  }, 6000);
}

/* ================= المدينة المدفونة ================= */
var citySites = [];
function makeBuilding(kind){
  var g = new THREE.Group();
  var stone = stdM({color:0xd8c19a});
  var stone2 = stdM({color:0xc0a77e});
  var gold = M.gold;
  if(kind===0){ // هرم
    var p = new THREE.Mesh(new THREE.ConeGeometry(3.2,3.0,4), stone); p.position.y=1.5; p.rotation.y=Math.PI/4; g.add(p);
    var tip = new THREE.Mesh(new THREE.ConeGeometry(0.7,0.7,4), gold); tip.position.y=3.15; tip.rotation.y=Math.PI/4; g.add(tip);
  } else if(kind===1){ // أعمدة
    for(var i=0;i<4;i++){
      var c = new THREE.Mesh(new THREE.CylinderGeometry(0.32,0.36,3.0,7), stone);
      c.position.set((i%2?1:-1)*1.3, 1.5, (i<2?-1:1)*1.3); g.add(c);
    }
    var top = new THREE.Mesh(new THREE.BoxGeometry(3.4,0.35,3.4), stone2); top.position.y=3.1; g.add(top);
  } else if(kind===2){ // سور
    for(var j=0;j<5;j++){
      var b = new THREE.Mesh(new THREE.BoxGeometry(0.9,1.6+Math.random()*1.4,0.8), stone);
      b.position.set(-2.2+j*1.1, b.geometry.parameters.height/2, 0); g.add(b);
    }
  } else if(kind===3){ // قبة
    var base = new THREE.Mesh(new THREE.CylinderGeometry(1.9,2.1,1.6,10), stone); base.position.y=0.8; g.add(base);
    var dome = new THREE.Mesh(new THREE.SphereGeometry(1.9,12,8,0,TAU,0,Math.PI/2), stone2); dome.position.y=1.6; g.add(dome);
    var spire = new THREE.Mesh(new THREE.ConeGeometry(0.22,0.9,6), gold); spire.position.y=3.6; g.add(spire);
  } else { // مسلة
    var ob = new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.55,3.6,4), stone); ob.position.y=1.8; g.add(ob);
    var cap = new THREE.Mesh(new THREE.ConeGeometry(0.3,0.5,4), gold); cap.position.y=3.8; g.add(cap);
  }
  return g;
}
function buildBuriedCity(){   // مش مستخدمة دلوقتي: بتبني مدينة بدر المدفونة القديمة
  for(var i=0;i<8;i++){
    var a = Math.random()*TAU, r = 10 + Math.random()*36;
    var x = Math.cos(a)*r, z = Math.sin(a)*r;
    var depth = 13 + Math.random()*11;
    var g = makeBuilding(i%5);
    g.position.set(x, -depth, z);
    g.rotation.y = Math.random()*TAU;
    scene.add(g);
    // باب مقفول
    var door = new THREE.Group();
    var frame = new THREE.Mesh(new THREE.BoxGeometry(1.3,2.0,0.3), stdM({color:0x8a6a44}));
    frame.position.y = 1.0; door.add(frame);
    var panel = new THREE.Mesh(new THREE.BoxGeometry(1.0,1.7,0.16), stdM({color:0xffc94a, emissive:0x5a3a00}));
    panel.position.set(0,0.95,0.1); door.add(panel);
    door.position.set(x + Math.cos(a)*2.6, -depth, z + Math.sin(a)*2.6);
    door.rotation.y = Math.atan2(x,z);
    scene.add(door);
    citySites.push({x:x, z:z, depth:depth, group:g, door:door, panel:panel, opened:false, exposed:false});
  }
}
function updateCity(dt){
  for(var i=0;i<citySites.length;i++){
    var s = citySites[i];
    var h = heightAt(s.x, s.z);
    if(!s.exposed && h <= -s.depth + 0.6){
      s.exposed = true;
      toast('لقيت مبنى مدفون! 🏛️');
      sfx('treasure');
    }
    if(!s.exposed || s.opened) continue;
    var dh = Math.hypot(player.pos.x - s.door.position.x, player.pos.z - s.door.position.z);
    if(dh > 4.5){ s.asking = false; continue; }
    if(dh < 2.2 && !s.asking){
      s.asking = true;
      toast('باب المدينة مقفول — افتحه باللغز 🧩');
      openPuzzle(function(){
        s.opened = true;
        s.panel.material = stdM({color:0x2b2b2b});
        s.door.rotation.z = 0.9;
        save.city = (save.city||0)+1;
        var loot = [rndi(120,260), rndi(80,200), rndi(60,140)];
        for(var k=0;k<3;k++){
          var aa = Math.random()*TAU;
          spawnCoin(s.door.position.x+Math.cos(aa)*1.2, s.door.position.y+0.8, s.door.position.z+Math.sin(aa)*1.2, loot[k]);
        }
        spawnItem(s.door.position.x, s.door.position.z, s.depth+0.4, 'sarc');
        sfx('win');
        toast('فتحت باب المدينة! 🏛️');
        checkAch();
      }, 3);
    }
  }
}

/* ================= الرادار ================= */
var radarEl = $('radar'), radarArrow = $('radarArrow');
function updateRadar(){
  if(!save.radar){ radarEl.classList.add('hidden'); return; }
  radarEl.classList.remove('hidden');
  var best = null, bd = 1e9;
  for(var i=0;i<items.length;i++){
    var it = items[i];
    if(it.collected) continue;
    var d = Math.hypot(it.x-player.pos.x, it.z-player.pos.z);
    if(d < bd){ bd = d; best = it; }
  }
  if(!best){ radarArrow.style.transform='rotate(0deg)'; return; }
  var ang = Math.atan2(best.x-player.pos.x, best.z-player.pos.z);
  var rel = angTo(player.facing, ang);
  radarArrow.style.transform = 'rotate(' + (rel*180/Math.PI).toFixed(0) + 'deg)';
  radarArrow.textContent = bd < 6 ? '🔴' : (best.found ? '🟡' : '➤');
}

/* ================= الرمل بيرجع تاني ================= */
var refillTimer = 0;
function sandRefill(dt, strong){
  refillTimer -= dt;
  if(refillTimer > 0) return;
  refillTimer = 0.4;
  var rate = (strong ? 0.16 : 0.028);
  var cx = player.pos.x, cz = player.pos.z;
  for(var n=0;n<170;n++){
    var i = rndi(0,N-1), j = rndi(0,N-1);
    var wx = gx(i), wz = gx(j);
    if(Math.hypot(wx-cx, wz-cz) > 26) continue;
    var gidx = j*N+i;
    if(H[gidx] >= BASE[gidx]-0.02) continue;
    H[gidx] = Math.min(BASE[gidx], H[gidx] + rate);
    syncY(gidx); paintVertex(gidx, H[gidx]);
    posAttr.needsUpdate = true; colAttr.needsUpdate = true; normalsDirty = 1;
  }
}

/* ================= حفرة الرمل اللي بتبلع ================= */
var pit = {active:false, x:0, z:0, r:0, t:0, mesh:null, inT:0, next:26};
function buildPitMesh(){
  var g = new THREE.Group();
  var cone = new THREE.Mesh(new THREE.ConeGeometry(1,1.6,14,1,true), stdM({color:0x6b4a22, side:THREE.DoubleSide}));
  cone.rotation.x = Math.PI; cone.position.y = -0.8;
  g.add(cone);
  var rg = new THREE.RingGeometry(0.95,1.25,18); rg.rotateX(-Math.PI/2);
  var ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({color:0xd8a24a, transparent:true, opacity:0.8, side:THREE.DoubleSide}));
  ring.position.y = 0.05; g.add(ring);
  g.visible = false;
  scene.add(g);
  return {group:g, cone:cone, ring:ring};
}
var pitMesh = buildPitMesh();
function spawnPit(){
  var a = Math.random()*TAU, r = rnd(6,11);
  pit.active = true; pit.t = 0;
  pit.x = clamp(player.pos.x + Math.cos(a)*r, -40, 40);
  pit.z = clamp(player.pos.z + Math.sin(a)*r, -40, 40);
  pit.r = 2.4; pit.inT = 0;
  pitMesh.group.visible = true;
  sfx('bad');
  toast('⚠️ الرمل بيفتح حفرة! اهرب');
}
function updatePit(dt){
  if(!pit.active){
    pit.next -= dt;
    if(pit.next <= 0 && depthNow > 1.2){ pit.next = rnd(34,58); spawnPit(); }
    return;
  }
  pit.t += dt;
  var gy = heightAt(pit.x, pit.z);
  pitMesh.group.position.set(pit.x, gy+0.05, pit.z);
  pitMesh.ring.rotation.y += dt*2.2;
  pitMesh.ring.scale.setScalar(pit.r/2.4);
  pitMesh.cone.scale.set(pit.r, Math.min(2.6, pit.t*0.9), pit.r);
  if(pit.t < 3){
    pit.r = lerp(2.4, 4.4, pit.t/3);
    digAt(pit.x, pit.z, pit.r, 0.055);
  } else if(pit.t < 13){
    digAt(pit.x, pit.z, pit.r*0.7, 0.02);
    var d = Math.hypot(player.pos.x-pit.x, player.pos.z-pit.z);
    if(d < pit.r+0.6){
      var pull = (1 - d/(pit.r+0.6))*7.5;
      player.pos.x -= (player.pos.x-pit.x)/Math.max(d,0.001)*pull*dt;
      player.pos.z -= (player.pos.z-pit.z)/Math.max(d,0.001)*pull*dt;
      dangerOn(true);
      if(d < 1.1){
        pit.inT += dt;
        if(pit.inT > 1.2) swallowed();
      } else pit.inT = Math.max(0, pit.inT-dt*0.6);
    } else { dangerOn(false); pit.inT = 0; }
  } else {
    raiseAt(pit.x, pit.z, pit.r+1.5, 0.35);
    dangerOn(false);
    if(pit.t > 15){ pit.active = false; pitMesh.group.visible = false; pit.next = rnd(30,55); }
  }
}
function swallowed(){
  pit.active = false; pitMesh.group.visible = false; pit.next = rnd(34,60);
  dangerOn(false);
  if(save.rope && !ropeUsed){
    ropeUsed = true;
    player.pos.x += 6; player.pos.z += 4;
    player.pos.y = heightAt(player.pos.x, player.pos.z);
    toast('الحبل سحبك! نجوت 🪢');
    sfx('buy');
    return;
  }
  var lost = Math.round(save.coins*0.2);
  save.coins -= lost;
  hudDirty = true;
  sfx('bad');
  flashDanger();
  player.pos.x = clamp(pit.x + rnd(-9,9), -40, 40);
  player.pos.z = clamp(pit.z + rnd(-9,9), -40, 40);
  player.pos.y = heightAt(player.pos.x, player.pos.z);
  toast(lost>0 ? ('الرمل بلعك! راح ' + lost + ' 🪙') : 'الرمل بلعك! 🌀');
}
var ropeUsed = false;

/* ================= عاصفة الرمل ================= */
var storm = {active:false, t:0, next:rnd(80,130), dirX:1, dirZ:0};
function updateStorm(dt){
  if(!storm.active){
    storm.next -= dt;
    if(storm.next <= 0){
      storm.active = true; storm.t = 0;
      storm.next = rnd(150,240);
      var a = Math.random()*TAU; storm.dirX = Math.cos(a); storm.dirZ = Math.sin(a);
      toast('🌪️ عاصفة رمل! احفر واستخبى تحت');
      sfx('bad');
    }
    return;
  }
  storm.t += dt;
  var p = Math.min(1, storm.t/2.5);
  var end = storm.t > 17 ? Math.max(0, 1-(storm.t-17)/3) : 1;
  var k = p*end;
  scene.fog.near = lerp(70, 9, k);
  scene.fog.far = lerp(165, 34, k);
  scene.fog.color.setRGB(lerp(0.94,0.80,k), lerp(0.87,0.66,k), lerp(0.73,0.45,k));
  var sheltered = depthNow > 1.3;
  if(!sheltered){
    player.pos.x += storm.dirX*1.5*dt;
    player.pos.z += storm.dirZ*1.5*dt;
    if(Math.random()<dt*8) burst(player.pos.x+rnd(-3,3), player.pos.y+rnd(0,2), player.pos.z+rnd(-3,3), 3, 0.7);
  }
  sandRefill(dt*2.2, true);
  if(storm.t > 20){
    storm.active = false;
    scene.fog.near = 46; scene.fog.far = 235;
    scene.fog.color.setRGB(0.94,0.87,0.73);
    for(var n=0;n<40;n++){
      var i = rndi(0,N-1), j = rndi(0,N-1);
      var gidx = j*N+i;
      if(H[gidx] > -0.4){ H[gidx] = Math.max(-2.5, H[gidx]-rnd(0.4,1.2)); syncY(gidx); paintVertex(gidx,H[gidx]); }
    }
    posAttr.needsUpdate = true; colAttr.needsUpdate = true; normalsDirty = 1;
    toast('خلصت العاصفة — الرمل كشف حاجات مدفونة! 🏺');
  }
}

/* ================= الماكينة اللي بتاكل الرمل ================= */
var machine = {active:false, t:0, next:rnd(70,110), x:0, z:0, dx:1, dz:0, group:null, drum:null, dropT:0};
function buildMachine(){
  var g = new THREE.Group();
  var yellow = stdM({color:0xe8b32a});
  var dark = stdM({color:0x3b3b3b});
  var body = new THREE.Mesh(new THREE.BoxGeometry(3.2,1.5,2.2), yellow); body.position.y=1.9; g.add(body);
  var cab = new THREE.Mesh(new THREE.BoxGeometry(1.3,1.2,1.6), stdM({color:0x8ecae6})); cab.position.set(0.6,3.0,0); g.add(cab);
  var tr1 = new THREE.Mesh(new THREE.BoxGeometry(3.6,0.9,0.7), dark); tr1.position.set(0,0.45,-1.0); g.add(tr1);
  var tr2 = tr1.clone(); tr2.position.z = 1.0; g.add(tr2);
  var arm = new THREE.Mesh(new THREE.BoxGeometry(0.5,0.5,3.4), yellow); arm.position.set(0,1.9,-2.2); g.add(arm);
  var drum = new THREE.Mesh(new THREE.CylinderGeometry(1.5,1.5,2.4,10), dark);
  drum.rotation.z = Math.PI/2; drum.position.set(0,0.9,-3.4); g.add(drum);
  var teeth = new THREE.Mesh(new THREE.TorusGeometry(1.5,0.16,4,10), yellow);
  teeth.rotation.y = Math.PI/2; teeth.position.copy(drum.position); g.add(teeth);
  g.visible = false;
  scene.add(g);
  return {group:g, drum:drum};
}
var machMesh = buildMachine();
function spawnMachine(){
  var a = Math.random()*TAU;
  machine.active = true; machine.t = 0;
  machine.x = clamp(player.pos.x - Math.cos(a)*26, -40, 40);
  machine.z = clamp(player.pos.z - Math.sin(a)*26, -40, 40);
  machine.dx = Math.cos(a); machine.dz = Math.sin(a);
  machine.group = machMesh.group; machine.drum = machMesh.drum;
  machMesh.group.visible = true;
  machMesh.group.position.set(machine.x, heightAt(machine.x,machine.z), machine.z);
  toast('🚜 ماكينة كبيرة جاية تاكل الرمل!');
  sfx('bad');
}
function updateMachine(dt){
  if(!machine.active){
    machine.next -= dt;
    if(machine.next <= 0){ machine.next = rnd(120,190); spawnMachine(); }
    return;
  }
  machine.t += dt;
  machine.x += machine.dx*2.4*dt;
  machine.z += machine.dz*2.4*dt;
  var fx = machine.x + machine.dx*3.4, fz = machine.z + machine.dz*3.4;
  machMesh.group.position.set(machine.x, heightAt(machine.x,machine.z), machine.z);
  machMesh.group.rotation.y = Math.atan2(machine.dx, machine.dz);
  machine.drum.rotation.x += dt*3;
  digAt(fx, fz, 3.4, 0.22);
  if(Math.random() < dt*14) burst(fx, heightAt(fx,fz)+0.4, fz, 4, 1.2);
  machine.dropT -= dt;
  if(machine.dropT <= 0){
    machine.dropT = 0.42;
    spawnCoin(fx+rnd(-1,1), heightAt(fx,fz)+0.6, fz+rnd(-1,1), rndi(2,6));
  }
  var d = Math.hypot(player.pos.x-fx, player.pos.z-fz);
  if(d < 2.6){
    player.pos.x += (player.pos.x-fx)/Math.max(d,0.01)*3*dt;
    player.pos.z += (player.pos.z-fz)/Math.max(d,0.01)*3*dt;
  }
  if(machine.t > 24 || Math.abs(machine.x)>46 || Math.abs(machine.z)>46){
    machine.active = false; machMesh.group.visible = false; machine.next = rnd(110,170);
  }
}

/* ================= دود الرمل ================= */
var worm = {active:false, x:0, z:0, y:0, t:0, noise:0};
function buildWorm(){
  var g = new THREE.Group();
  var mat = stdM({color:0x9c6b3f});
  for(var i=0;i<5;i++){
    var s = new THREE.Mesh(new THREE.SphereGeometry(0.55-i*0.06,8,6), mat);
    s.position.y = i*0.42; g.add(s);
  }
  var mouth = new THREE.Mesh(new THREE.TorusGeometry(0.3,0.12,4,10), stdM({color:0x5a2a1a}));
  mouth.position.y = 0.15; mouth.rotation.x = Math.PI/2; g.add(mouth);
  g.visible = false; scene.add(g); return g;
}
var wormMesh = buildWorm();
function noiseEvent(depth){
  if(depth < 2.5) return;
  worm.noise += 1;
  if(!worm.active && worm.noise > 45){
    worm.noise = 0;
    var a = Math.random()*TAU, r = rnd(11,17);
    worm.active = true; worm.t = 0;
    worm.x = player.pos.x + Math.cos(a)*r;
    worm.z = player.pos.z + Math.sin(a)*r;
    wormMesh.visible = true;
    toast('🐛 دود الرمل سمع الحفر وجاي!');
    sfx('bad');
  }
}
function updateWorm(dt){
  if(!worm.active) return;
  worm.t += dt;
  var dx = player.pos.x-worm.x, dz = player.pos.z-worm.z;
  var d = Math.hypot(dx,dz) || 1;
  worm.x += dx/d*2.6*dt;
  worm.z += dz/d*2.6*dt;
  var gy = heightAt(worm.x, worm.z);
  worm.y = lerp(worm.y, gy, Math.min(1,dt*5));
  wormMesh.position.set(worm.x, worm.y+Math.sin(worm.t*6)*0.15, worm.z);
  wormMesh.rotation.y = Math.atan2(dx,dz);
  if(Math.random()<dt*6) burst(worm.x, worm.y+0.2, worm.z, 2, 0.6);
  if(d < 1.5){
    var steal = Math.round(save.coins*0.12);
    save.coins -= steal; hudDirty = true;
    sfx('bad'); flashDanger();
    toast(steal>0 ? ('الدودة سرقت ' + steal + ' 🪙! اجرى') : 'الدودة خدشتك! اجرى');
    worm.active = false; wormMesh.visible = false; worm.noise = 0;
    return;
  }
  if(worm.t > 14){ worm.active = false; wormMesh.visible = false; }
}

/* ================= الضلمة تحت الأرض ================= */
function updateLighting(dt){
  var d = depthSmooth;
  var dark = (mode === 'desert') ? clamp((d-14)/22, 0, 1)*0.45 : 0;
  if(mode === 'city' || mode === 'flat'){
    $('vignette').style.opacity = '0';
    return;
  }
  hemi.intensity = lerp(1.05, 0.72, dark);
  sun.intensity = lerp(0.95, 0.55, dark);
  torch.intensity = lerp(0, 0.9, dark);
  torch.distance = 14;
  $('vignette').style.opacity = (dark*0.5).toFixed(2);
}

/* ================= واجهة اللاعب ================= */
var hudDirty = true;
var coinShown = save.coins;
var toastT = null;
function toast(msg, ms){
  var el = $('toast');
  el.textContent = cleanTxt(msg);
  el.classList.add('on');
  if(toastT) clearTimeout(toastT);
  toastT = setTimeout(function(){ el.classList.remove('on'); }, ms||2200);
}
var EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/gu;
function cleanTxt(t){ return String(t).replace(EMOJI_RE,'').replace(/\s+/g,' ').trim(); }
var tmpV = new THREE.Vector3();
function floatText(txt, x, y, z){
  tmpV.set(x,y,z).project(camera);
  if(tmpV.z > 1) return;
  var sx = (tmpV.x*0.5+0.5)*window.innerWidth;
  var sy = (-tmpV.y*0.5+0.5)*window.innerHeight;
  var d = document.createElement('div');
  d.className = 'float';
  d.textContent = txt;
  d.style.left = sx.toFixed(0)+'px';
  d.style.top = sy.toFixed(0)+'px';
  $('floats').appendChild(d);
  setTimeout(function(){ if(d.parentNode) d.parentNode.removeChild(d); }, 1050);
}
function dangerOn(on){
  $('danger').style.opacity = on ? '1' : '0';
}
var flashEl = null;
function flashDanger(){
  document.body.style.transition = 'background .12s';
  var old = document.body.style.background;
  document.body.style.background = '#7a1f14';
  setTimeout(function(){ document.body.style.background = old || ''; }, 160);
}

/* ================= الإنجازات ================= */
var ACH = [
  {id:'first',  n:'أول حفرة',        ok:function(){ return save.digs > 5; }},
  {id:'d5',     n:'وصلت 5 متر',       ok:function(){ return save.best >= 5; }},
  {id:'d12',    n:'وصلت 12 متر',      ok:function(){ return save.best >= 12; }},
  {id:'d20',    n:'وصلت 20 متر',      ok:function(){ return save.best >= 20; }},
  {id:'d30',    n:'وصلت 30 متر',      ok:function(){ return save.best >= 30; }},
  {id:'t10',    n:'10 كنوز',          ok:function(){ return (save.made||0) >= 10; }},
  {id:'t40',    n:'40 كنز',           ok:function(){ return (save.made||0) >= 40; }},
  {id:'city1',  n:'فتحت مدينة',        ok:function(){ return (save.city||0) >= 1; }},
  {id:'rich',   n:'1000 جنيه',        ok:function(){ return save.coins >= 1000; }},
  {id:'rich2',  n:'5000 جنيه',        ok:function(){ return save.coins >= 5000; }},
  {id:'tool4',  n:'معاك دريل',        ok:function(){ return save.tool >= 3; }},
  {id:'bones',  n:'هيكل ديناصور كامل', ok:function(){ return !!save.skeleton; }},
  {id:'build3', n:'بنيت 3 حاجات',      ok:function(){ return (save.build||0) >= 3; }}
];
function checkAch(){
  if(!save.ach) save.ach = [];
  for(var i=0;i<ACH.length;i++){
    var a = ACH[i];
    if(save.ach.indexOf(a.id) >= 0) continue;
    if(a.ok()){
      save.ach.push(a.id);
      saveTimer = 0;
      toast('🏆 إنجاز: ' + a.n, 2600);
      sfx('win');
    }
  }
}

/* ================= البناء فوق الأرض ================= */
var BUILD = [
  {n:'خيمة',       p:250,  at:[-5,12]},
  {n:'نخلة',       p:420,  at:[5,12]},
  {n:'بركة مياه',   p:780,  at:[-9,17]},
  {n:'بيت طوب',    p:1400, at:[9,17]},
  {n:'قصر صغير',   p:2600, at:[0,23]}
];
var campGroup = new THREE.Group();
scene.add(campGroup);
function makeCamp(i){
  var g = new THREE.Group();
  if(i===0){
    var t = new THREE.Mesh(new THREE.ConeGeometry(1.8,2.2,6), stdM({color:0xd8b48a}));
    t.position.y=1.1; g.add(t);
    var p = new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,2.6,4), stdM({color:0x6b4a2a}));
    p.position.y=1.3; g.add(p);
  } else if(i===1){
    var tr = new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.34,4.2,6), stdM({color:0x8a6a3a}));
    tr.position.y=2.1; g.add(tr);
    for(var k=0;k<5;k++){
      var l = new THREE.Mesh(new THREE.ConeGeometry(0.7,1.6,4), stdM({color:0x3f8a3a}));
      l.position.set(Math.cos(k/5*TAU)*0.8, 4.2, Math.sin(k/5*TAU)*0.8);
      l.rotation.z = Math.cos(k/5*TAU)*0.9; l.rotation.x = -Math.sin(k/5*TAU)*0.9;
      g.add(l);
    }
  } else if(i===2){
    var w = new THREE.Mesh(new THREE.CircleGeometry(2.0,14), stdM({color:0x3aa8d8}));
    w.rotation.x = -Math.PI/2; w.position.y = 0.06; g.add(w);
    var rim = new THREE.Mesh(new THREE.TorusGeometry(2.0,0.16,4,16), stdM({color:0xb0a08a}));
    rim.rotation.x = -Math.PI/2; rim.position.y = 0.1; g.add(rim);
  } else if(i===3){
    var b1 = new THREE.Mesh(new THREE.BoxGeometry(3.4,2.4,3.4), stdM({color:0xd9b98a}));
    b1.position.y = 1.2; g.add(b1);
    var roof = new THREE.Mesh(new THREE.BoxGeometry(3.8,0.25,3.8), stdM({color:0xa97b4a}));
    roof.position.y = 2.5; g.add(roof);
    var dr = new THREE.Mesh(new THREE.BoxGeometry(0.9,1.5,0.15), stdM({color:0x6b4a2a}));
    dr.position.set(0,0.75,1.75); g.add(dr);
  } else {
    var base = new THREE.Mesh(new THREE.BoxGeometry(5,3,5), stdM({color:0xf0dcc0}));
    base.position.y=1.5; g.add(base);
    var dome = new THREE.Mesh(new THREE.SphereGeometry(2.4,14,8,0,TAU,0,Math.PI/2), M.gold);
    dome.position.y=3.0; g.add(dome);
    var sp = new THREE.Mesh(new THREE.ConeGeometry(0.25,1.2,6), M.gold); sp.position.y=5.5; g.add(sp);
    for(var c=0;c<4;c++){
      var col = new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.3,3,7), stdM({color:0xf7ead4}));
      col.position.set((c%2?1:-1)*2.4, 1.5, (c<2?-1:1)*2.4); g.add(col);
    }
  }
  return g;
}
function refreshCamp(){
  while(campGroup.children.length) campGroup.remove(campGroup.children[0]);
  for(var i=0;i<(save.build||0);i++){
    var m = makeCamp(i);
    m.position.set(BUILD[i].at[0], 0, BUILD[i].at[1]);
    campGroup.add(m);
  }
}

/* ================= المتجر ================= */
function dayKey(){
  var d = new Date();
  return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();
}
function card(icon, name, desc, btnText, cls, onClick){
  var c = document.createElement('div');
  c.className = 'card' + (cls==='owned'?' done':'');
  c.innerHTML = '<div class="ico">'+icon+'</div><div class="txt"><div class="nm">'+name+'</div><div class="ds">'+desc+'</div></div>';
  var b = document.createElement('button');
  b.className = 'buy' + (cls==='no'?' no':(cls==='owned'?' owned':''));
  b.textContent = btnText;
  b.onclick = onClick;
  c.appendChild(b);
  return c;
}
function shopCard(icon, name, desc, btnText, cls, onClick){
  var c = document.createElement('div');
  c.className = 'card' + (cls==='owned'?' done':'');
  c.innerHTML = '<div class="ico">'+icon+'</div><div class="txt"><div class="nm">'+name+'</div><div class="ds">'+desc+'</div></div>';
  var b = document.createElement('button');
  b.className = 'buy' + (cls==='no'?' no':(cls==='owned'?' owned':''));
  b.textContent = btnText;
  b.onclick = onClick;
  c.appendChild(b);
  return c;
}
function priceBtn(price){ return save.coins >= price ? ('🪙 '+price) : ('ناقص '+(price-save.coins)); }
function buyIf(price, fn){
  if(save.coins < price){ toast('معاكش فلوس كفاية 🪙'); return; }
  save.coins -= price; fn(); persist(); sfx('buy'); refreshShop(); hudDirty = true; saveTimer = 0;
}

function refreshShop(){
  var list = $('shopList');
  list.innerHTML = '';
  $('shopCoins').textContent = save.coins.toLocaleString('en-US');

  var nt = TOOLS[save.tool+1];
  if(nt){
    list.appendChild(shopCard(nt.icon, 'طوّر أداة الحفر: ' + nt.name,
      (save.tool>=4?'حفارة بتحفر بسرعة رهيبة':'أسرع وأعمق في كل ضربة'), priceBtn(nt.price), save.coins>=nt.price?'':'no',
      function(){ buyIf(nt.price, function(){ save.tool++; refreshDigger(); toast('جبت '+nt.name+' 💪'); }); }));
  } else {
    list.appendChild(shopCard('🏆','أقوى أداة معاك','حفارة كاملة — مفيش أحسن','تم','owned',function(){}));
  }

  if(!save.radar){ radarEl.classList.add('hidden'); return; }
  radarEl.classList.remove('hidden');
  var best = null, bd = 1e9;
  for(var i=0;i<items.length;i++){
    var it = items[i];
    if(it.collected) continue;
    var d = Math.hypot(it.x-player.pos.x, it.z-player.pos.z);
    if(d < bd){ bd = d; best = it; }
  }
  if(!best){ radarArrow.style.transform='rotate(0deg)'; return; }
  var ang = Math.atan2(best.x-player.pos.x, best.z-player.pos.z);
  var rel = angTo(player.facing, ang);
  radarArrow.style.transform = 'rotate(' + (rel*180/Math.PI).toFixed(0) + 'deg)';
  radarArrow.textContent = bd < 6 ? '🔴' : (best.found ? '🟡' : '➤');
}

/* ================= الرمل بيرجع تاني ================= */
var refillTimer = 0;

/* ================= حفرة الرمل اللي بتبلع ================= */
var pit = {active:false, x:0, z:0, r:0, t:0, mesh:null, inT:0, next:26};
var pitMesh = buildPitMesh();
var ropeUsed = false;

/* ================= عاصفة الرمل ================= */
var storm = {active:false, t:0, next:rnd(80,130), dirX:1, dirZ:0};

/* ================= الماكينة اللي بتاكل الرمل ================= */
var machine = {active:false, t:0, next:rnd(70,110), x:0, z:0, dx:1, dz:0, group:null, drum:null, dropT:0};
var machMesh = buildMachine();

/* ================= دود الرمل ================= */
var worm = {active:false, x:0, z:0, y:0, t:0, noise:0};
var wormMesh = buildWorm();

/* ================= الضلمة تحت الأرض ================= */

/* ================= واجهة اللاعب ================= */
var hudDirty = true;
var coinShown = save.coins;
var toastT = null;
var tmpV = new THREE.Vector3();
var flashEl = null;

var layerShown = -1;
function updateHud(dt){
  coinShown = lerp(coinShown, save.coins, Math.min(1, dt*8));
  if(Math.abs(coinShown - save.coins) < 0.6) coinShown = save.coins;
  $('depthTxt').textContent = (mode==='city') ? '🏙️' : (depthSmooth.toFixed(1) + ' م');
  if(mode === 'city'){
    var dx = player.pos.x, dz = player.pos.z;
    if(Math.hypot(dx-0, dz-26) < 4.5) showAct('اطلع للصحرا 🏜️', function(){ leaveCity(); });
    else if(Math.hypot(dx-26, dz+18) < 8) showAct('محل بلايستيشن 🎮', function(){ openPsShop(); });
    else if(Math.hypot(dx-26, dz+42) < 9) showAct('متحفك 🏛️', function(){ openShop(); });
    else if(Math.hypot(dx-13.5, dz-11.4) < 4.0) showAct('اطلع شقتك 🏠', function(){ enterFlat(); });
    else hideAct();
  } else if(mode === 'flat'){
    if(player.pos.x > FLAT_CX + 1.2) showAct('انزل الشارع 🚪', function(){ leaveFlat(); });
    else hideAct();
  }
  if(hudDirty || Math.abs(coinShown - save.coins) > 0.6){
    $('coinTxt').textContent = Math.round(coinShown).toLocaleString('en-US');
    $('digIcon').textContent = 'احفر';
    $('silverTxt').textContent = save.silver||0;
    $('goldTxt').textContent = save.gold||0;
    $('gemTxt').textContent = save.gem||0;
    $('recTxt').textContent = (save.best||0).toFixed(0)+' م';
    hudDirty = false;
  }
  var idx = 0;
  for(var li=0;li<LAYERS.length;li++){ if(depthNow >= LAYERS[li].d) idx = li; }
  if(idx > (save.layer||0)){ save.layer = idx; }
  if(depthNow > (save.best||0)){
    var oldBest = Math.floor(save.best||0);
    save.best = depthNow;
    if(Math.floor(depthNow) > oldBest && Math.floor(depthNow) % 5 === 0 && Math.floor(depthNow) > 4){
      toast('📏 رقم قياسي جديد: ' + Math.floor(depthNow) + ' متر!', 2400);
      sfx('win');
    }
  }
  if(save.radar) updateRadar();
}

/* ================= الإنجازات ================= */
var ACH = [
  {id:'first',  n:'أول حفرة',        ok:function(){ return save.digs > 5; }},
  {id:'d5',     n:'وصلت ٥ متر',       ok:function(){ return save.best >= 5; }},
  {id:'d12',    n:'وصلت ١٢ متر',      ok:function(){ return save.best >= 12; }},
  {id:'d20',    n:'وصلت ٢٠ متر',      ok:function(){ return save.best >= 20; }},
  {id:'d30',    n:'وصلت ٣٠ متر',      ok:function(){ return save.best >= 30; }},
  {id:'t10',    n:'١٠ كنوز',          ok:function(){ return (save.made||0) >= 10; }},
  {id:'t40',    n:'٤٠ كنز',           ok:function(){ return (save.made||0) >= 40; }},
  {id:'city1',  n:'فتحت مدينة',        ok:function(){ return (save.city||0) >= 1; }},
  {id:'rich',   n:'١٠٠٠ جنيه',        ok:function(){ return save.coins >= 1000; }},
  {id:'rich2',  n:'٥٠٠٠ جنيه',        ok:function(){ return save.coins >= 5000; }},
  {id:'tool4',  n:'معاك دريل',        ok:function(){ return save.tool >= 3; }},
  {id:'build3', n:'بنيت ٣ حاجات',      ok:function(){ return (save.build||0) >= 3; }}
];

/* ================= البناء فوق الأرض ================= */
var BUILD = [
  {n:'خيمة',       p:250,  at:[-5,12]},
  {n:'نخلة',       p:420,  at:[5,12]},
  {n:'بركة مياه',   p:780,  at:[-9,17]},
  {n:'بيت طوب',    p:1400, at:[9,17]},
  {n:'قصر صغير',   p:2600, at:[0,23]}
];
var campGroup = new THREE.Group();
scene.add(campGroup);

/* ================= المتجر ================= */
function chProgress(){
  var dk = dayKey();
  if(save.chDate !== dk){ save.chDate = dk; save.chCount = 0; save.chDone = false; }
  save.chCount = (save.chCount||0)+1;
  if(!save.chDone && save.chCount >= 5){
    save.chDone = true; save.coins += 500; hudDirty = true; saveTimer = 0;
    toast('🎯 خلصت تحدي النهاردة! +500 🪙', 3000);
    sfx('win');
  }
}
$('shopBtn').addEventListener('click', function(){ refreshShop(); $('shop').classList.remove('hidden'); });
$('closeShop').addEventListener('click', function(){ $('shop').classList.add('hidden'); });
$('muteBtn').addEventListener('click', function(){
  save.muted = !save.muted; persist();
  $('muteBtn').textContent = 'صوت'; $('muteBtn').classList.toggle('off', !!save.muted);
});
$('resetBtn').addEventListener('click', function(){
  if(confirm('هتمسح كل حاجة وتبدأ من الأول؟')){
    save = Object.assign({}, DEF); persist(); location.reload();
  }
});

/* ================= هدية كل يوم ================= */
var giftBtn = $('giftBtn');
giftBtn.style.display = 'none';
var topbar = document.querySelector('.topbar');
topbar.insertBefore(giftBtn, $('shopBtn'));
function giftReady(){ return save.lastGift !== dayKey(); }
function refreshGift(){
  if(giftReady()){ giftBtn.style.display=''; giftBtn.style.animation='bob 1.6s ease-in-out infinite'; }
  else { giftBtn.style.display='none'; }
}
giftBtn.addEventListener('click', function(){
  if(!giftReady()) return;
  save.lastGift = dayKey();
  var gift = 120 + Math.round((save.best||0)*6);
  save.coins += gift; save.keys += 1; hudDirty = true; saveTimer = 0;
  persist(); refreshGift();
  toast('🎁 هدية النهاردة: +' + gift + ' 🪙 ومفتاح 🔑', 3200);
  sfx('win');
  burst(player.pos.x, player.pos.y+1.5, player.pos.z, 26, 1.6);
});

/* ================= الاحتفال والعداد ================= */
var TARGET = new Date('2027-01-26T00:00:00+02:00').getTime();
var cdTimer = null;
function tickCountdown(){
  var ms = TARGET - Date.now();
  var dEl=$('cdD'), hEl=$('cdH'), mEl=$('cdM'), sEl=$('cdS');
  if(ms <= 0){
    $('cdLabel').textContent = 'النهاردة عيد ميلادك! 🎉';
    dEl.textContent='🎉'; hEl.textContent='🎂'; mEl.textContent='🎁'; sEl.textContent='❤️';
    return;
  }
  var s = Math.floor(ms/1000);
  dEl.textContent = Math.floor(s/86400);
  hEl.textContent = Math.floor((s%86400)/3600);
  mEl.textContent = Math.floor((s%3600)/60);
  sEl.textContent = s%60;
}
tickCountdown();
cdTimer = setInterval(tickCountdown, 1000);

var confettiOn = true;
(function confetti(){
  var cv = $('confetti');
  var ctx = cv.getContext('2d');
  var W = cv.width = window.innerWidth, Hh = cv.height = window.innerHeight;
  var cols = ['#ff6b6b','#ffd93d','#6bcB77','#4d96ff','#ff9f45','#c780fa'];
  var ps = [];
  for(var i=0;i<90;i++){
    ps.push({x:Math.random()*W, y:Math.random()*-Hh, r:4+Math.random()*6,
      vy:60+Math.random()*140, vx:-40+Math.random()*80, rot:Math.random()*TAU,
      vr:-4+Math.random()*8, c:cols[i%cols.length]});
  }
  var t0 = performance.now(), lastT = t0;
  function draw(now){
    if(!confettiOn) return;
    var dt = Math.min(0.05,(now-lastT)/1000); lastT = now;
    ctx.clearRect(0,0,W,Hh);
    for(var i=0;i<ps.length;i++){
      var p = ps[i];
      p.x += p.vx*dt; p.y += p.vy*dt; p.rot += p.vr*dt;
      if(p.y > Hh+20){ p.y = -20; p.x = Math.random()*W; }
      ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.c; ctx.fillRect(-p.r/2,-p.r/2,p.r,p.r*0.6); ctx.restore();
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
  window.__confettiRestart = function(){ confettiOn = true; requestAnimationFrame(draw); };
})();
window.addEventListener('resize', function(){
  if(confettiOn){
    var cv = $('confetti');
    cv.width = window.innerWidth; cv.height = window.innerHeight;
  }
});

/* ================= بدء اللعب ================= */
var started = false;
function startGame(){
  if(started) return;
  started = true;
  confettiOn = false;
  $('intro').classList.add('hidden');
  $('hud').classList.remove('hidden');
  AC();
  sfx('win');
  refreshGift();
  refreshCamp();
  payOil();
  payCity();
  payMuseumOffline();
  seedItems();
  buildCity();
  hudDirty = true;
  setTimeout(function(){ toast('اقعد على الرملة واضغط "احفر" ✋', 3200); }, 700);
  if(!save.seenTut){ save.seenTut = 1; persist(); }
}
/* ===== الاحتفال بيتكرر كل مرة يفتح اللعبة ===== */
var celebrating = false;
function showCelebration(){
  if(!started || celebrating) return;
  celebrating = true;
  $('startBtn').textContent = 'كمّل الحفر';
  $('intro').classList.remove('hidden');
  $('hud').classList.add('hidden');
  if(window.__confettiRestart) window.__confettiRestart();
  try{ AC(); }catch(e){}
}
function hideCelebration(){
  celebrating = false;
  confettiOn = false;
  $('intro').classList.add('hidden');
  $('hud').classList.remove('hidden');
  hudDirty = true;
}
$('startBtn').addEventListener('click', function(){
  if(celebrating){ hideCelebration(); return; }
  startGame();
});
document.addEventListener('visibilitychange', function(){
  if(document.hidden){ try{ persist(); }catch(e){} return; }
  if(started) showCelebration();
});
window.addEventListener('focus', function(){ if(started && !celebrating) showCelebration(); });
try{ __G.showCelebration = showCelebration; __G.hideCelebration = hideCelebration; }catch(e){}

$('jumpBtn').addEventListener('pointerdown', function(e){ e.preventDefault(); if(started) doJump(); });
var actFn = null;
function showAct(label, fn){ var b=$('actBtn'); b.textContent = cleanTxt(label); b.classList.remove('hidden'); actFn = fn; }
function hideAct(){ $('actBtn').classList.add('hidden'); actFn = null; }
$('actBtn').addEventListener('click', function(){ if(actFn) actFn(); });

/* ================= الحلقة الرئيسية ================= */
function resize(){
  var w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w/h;
  camera.updateProjectionMatrix();
  renderer.setSize(w,h,false);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', function(){ setTimeout(resize, 250); });

var lastT = performance.now();
var normTimer = 0, achTimer = 0;
function tick(dt){
  updatePlayer(dt);
  updateCamera(dt);

  if(started && digHeld){
    digTimer -= dt;
    if(digTimer <= 0){ doDigPulse(); digTimer = tool().interval; }
  } else {
    digTimer = 0;
  }

  updateParticles(dt);
  updateDrops(dt);
  if(started){
    updateItems(dt);
    updateCity(dt);
    if(mode === 'desert') updatePyramid(dt);
    updateSpring(dt);
    updateShip(dt);
    updateMuseumWalkers(dt);
    updateMapTarget(dt);
    updatePit(dt);
    updateMachine(dt);
    sandRefill(dt, false);
  }
  updateLighting(dt);
  updateHud(dt);

  if(normalsDirty){
    normTimer -= dt;
    if(normTimer <= 0){ geo.computeVertexNormals(); normalsDirty = 0; normTimer = 0.16; }
  }
  achTimer += dt;
  if(achTimer > 2){ achTimer = 0; if(started) checkAch(); }

  saveTimer += dt;
  if(saveTimer > 3){ saveTimer = 0; persist(); }
}

var slowFrames = 0, dprDropped = false;
function frame(now){
  requestAnimationFrame(frame);
  var rawDt = (now-lastT)/1000;
  if(!dprDropped && rawDt > 0.055){ slowFrames++; if(slowFrames > 45){ dprDropped = true; renderer.setPixelRatio(1); resize(); } }
  else if(!dprDropped) slowFrames = Math.max(0, slowFrames-1);
  var dt = Math.min(0.05, rawDt);
  if(dt < 0) dt = 0;
  lastT = now;
  tick(dt);
  renderer.render(scene, camera);
}

/* ================= إقلاع ================= */
$('muteBtn').textContent = 'صوت'; $('muteBtn').classList.toggle('off', !!save.muted);
camera.position.set(0, 6, 14);
camera.lookAt(0,1,7);
resize();
persist();
requestAnimationFrame(frame);

document.addEventListener('visibilitychange', function(){
  if(document.hidden) persist();
});
window.addEventListener('pagehide', persist);

/* أدوات اختبار */
window.__G = {
  player: player, save: save, items: items, pit: pit, storm: storm, machine: machine,
  start: startGame, digAt: digAt, heightAt: heightAt, addCoins: addCoins,
  teleport: function(x,z){ player.pos.x=x; player.pos.z=z; player.pos.y=heightAt(x,z); },
  hole: function(r, s){ digAt(player.pos.x, player.pos.z, r, s); },
  spawnPit: spawnPit, spawnMachine: spawnMachine,
  spring: spring, mapT: mapT, pyr: pyr, triggerSpring: triggerSpring, startMap: startMap,
  openPuzzle: openPuzzle, refreshMuseum: refreshMuseum, refreshShop: refreshShop,
  refreshDigger: refreshDigger,
  give: function(type,n){ for(var i=0;i<(n||1);i++){ save.museum[type]=(save.museum[type]||0)+1; } refreshMuseum(); },
  toast: toast,
  dig: function(){ doDigPulse(); }, pits: PITS,
  revealAll: function(){
    for(var i=0;i<items.length;i++){
      var it = items[i];
      if(!it.found){ it.found=true; it.mesh.visible=true; it.ring.visible=true; it.mesh.position.y = heightAt(it.x,it.z)+0.1; }
    }
  }
};

/* ================= الهرم المدفون ================= */
var pyr = {x:18, z:-16, top:-9, base:-19, group:null, doors:[], exposed:false, near:null, opened:{a:false,b:false,main:false}};
function makeStoneTex(){
  var cv = document.createElement('canvas'); cv.width = cv.height = 256;
  var c = cv.getContext('2d');
  c.fillStyle = '#dcc9a8'; c.fillRect(0,0,256,256);
  var rows = 10, rh = 256/rows;
  for(var r=0;r<rows;r++){
    var y = r*rh;
    var off = (r%2)*32;
    for(var b=0;b<4;b++){
      var x = b*64 + off;
      var g2 = 0.94 + Math.random()*0.10;
      c.fillStyle = 'rgba(' + Math.round(214*g2) + ',' + Math.round(200*g2) + ',' + Math.round(176*g2) + ',1)';
      c.fillRect(x+1, y+1, 62, rh-2);
      c.fillRect(x+1-256, y+1, 62, rh-2);
    }
    c.fillStyle = 'rgba(122,118,110,0.55)';
    c.fillRect(0, y+rh-1.4, 256, 1.4);
  }
  var t = new THREE.CanvasTexture(cv);
  if('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2,2);
  return t;
}
function buildPyramid(){
  var g = new THREE.Group();
  var stone2 = stdM({color:0xc9ab7d, roughness:0.95, flatShading:true});
  var stone3 = stdM({color:0xe4cba4, roughness:0.95, flatShading:true});
  var entTex = makeStoneTex(); entTex.repeat.set(1.2, 2.4);
  var entM = stdM({color:0xdcbe8e, roughness:0.96, map:entTex, emissive:0x3a2a14, emissiveIntensity:0.75});
  var bodyTex = makeStoneTex(); bodyTex.repeat.set(5,5);
  var bodyM = stdM({color:0xdcbe8e, roughness:0.96, map:bodyTex, emissive:0x3a2a14, emissiveIntensity:0.75});
  var cone = new THREE.Mesh(new THREE.ConeGeometry(11, 10, 4), bodyM);
  cone.rotation.y = Math.PI/4;
  cone.position.y = 5;
  cone.castShadow = true; cone.receiveShadow = true;
  g.add(cone);
  // وش الهرم (شريط دهبي)
  var band = new THREE.Mesh(new THREE.ConeGeometry(2.53, 2.30, 4), M.gold);
  band.rotation.y = Math.PI/4; band.position.y = 8.85; g.add(band);

  // ===== بوابة المدخل (بارزة من الوش عشان الفتحة تبان بعمق) =====
  var entG = new THREE.Group();
  var wallM = stdM({color:0x5c472f, roughness:0.95, emissive:0x1c1409});
  var floorM = stdM({color:0x9c7a4e, roughness:0.95, emissive:0x3a2610});
  var OW = 1.35, TOP = 3.8, Z0 = 6.25, Z1 = 8.85;
  // دعامتين + عتبة، بيسيبوا فتحة ٢.٧ × ٣.٨
  [-1,1].forEach(function(sd){
    var pier = new THREE.Mesh(new THREE.BoxGeometry(1.7, 10.6, Z1-Z0), entM);
    pier.position.set(sd*2.2, -1.3, (Z0+Z1)/2); pier.castShadow = true; pier.receiveShadow = true; entG.add(pier);
    // دعامة مايلة بتوصل الحيطة بسطح الهرم
    var wing = new THREE.Mesh(new THREE.BoxGeometry(1.5, 7.4, 0.9), entM);
    wing.position.set(sd*3.5, 1.1, Z1 - 1.55);
    wing.rotation.x = -0.42; wing.rotation.y = sd*0.16;
    wing.castShadow = true; entG.add(wing);
  });
  var lintel = new THREE.Mesh(new THREE.BoxGeometry(6.1, 1.9, Z1-Z0), entM);
  lintel.position.set(0, 4.9, (Z0+Z1)/2); lintel.castShadow = true; entG.add(lintel);
  // جوه الفتحة: أرضية + سقف + حيطة يمين وشمال + حيطة ورا مضيئة
  var corrFloor = new THREE.Mesh(new THREE.PlaneGeometry(OW*2, Z1-Z0), floorM);
  corrFloor.rotation.x = -Math.PI/2; corrFloor.position.set(0, 0.02, (Z0+Z1)/2); entG.add(corrFloor);
  var corrCeil = new THREE.Mesh(new THREE.PlaneGeometry(OW*2, Z1-Z0), wallM);
  corrCeil.rotation.x = Math.PI/2; corrCeil.position.set(0, TOP, (Z0+Z1)/2); entG.add(corrCeil);
  [-1,1].forEach(function(sd){
    var w = new THREE.Mesh(new THREE.PlaneGeometry(Z1-Z0, TOP), wallM);
    w.rotation.y = sd*Math.PI/2; w.position.set(sd*OW, TOP/2, (Z0+Z1)/2); entG.add(w);
  });
  var corrBack = new THREE.Mesh(new THREE.PlaneGeometry(OW*2, TOP),
    stdM({color:0x3a2b1b, roughness:0.97, emissive:0x0e0904, emissiveIntensity:0.5}));
  corrBack.position.set(0, TOP/2, Z0+0.02); entG.add(corrBack);
  var deep = new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW_TEX, color:0xffb04a,
    transparent:true, opacity:0.5, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  deep.scale.set(1.15,1.15,1); deep.position.set(0, 0.62, Z0+0.34); entG.add(deep);
  var deepCore = new THREE.Mesh(new THREE.PlaneGeometry(0.42,0.26),
    new THREE.MeshBasicMaterial({color:0xffcb84, fog:false}));
  deepCore.position.set(0, 0.55, Z0+0.05); entG.add(deepCore);
  var spill = new THREE.Mesh(new THREE.PlaneGeometry(2.3, Z1-Z0+0.6),
    new THREE.MeshBasicMaterial({map:GLOW_TEX, color:0xffb867, transparent:true, opacity:0.30,
      depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  spill.rotation.x = -Math.PI/2; spill.position.set(0, 0.06, (Z0+Z1)/2); entG.add(spill);
  // شريط دهبي على وش العتبة
  var goldBand = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.26, 0.12), M.gold);
  goldBand.position.set(0, 4.4, Z1+0.02); entG.add(goldBand);
  // سلم قدام البوابة
  for(var st=0; st<4; st++){
    var step = new THREE.Mesh(new THREE.BoxGeometry(5.4 - st*0.12, 0.32, 0.7), st%2?stone2:stone3);
    step.position.set(0, 0.16 + st*0.32, Z1 + 0.5 + (3-st)*0.64);
    step.receiveShadow = true; entG.add(step);
  }
  // مشاعل
  [-1,1].forEach(function(sd){
    var post = new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.11,1.6,6), stdM({color:0x6b4a2a}));
    post.position.set(sd*3.35, 1.45, Z1-0.3); entG.add(post);
    var fl = new THREE.Mesh(new THREE.SphereGeometry(0.17,8,6), new THREE.MeshBasicMaterial({color:0xffb347, fog:false}));
    fl.position.set(sd*3.35, 2.3, Z1-0.3); entG.add(fl);
    var gl = new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW_TEX, color:0xffa53c,
      transparent:true, opacity:0.55, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
    gl.scale.set(1.4,1.4,1); gl.position.set(sd*3.35, 2.35, Z1-0.3); entG.add(gl);
  });
  entG.position.y = 2.6;
  g.add(entG);
  g.position.set(pyr.x, pyr.base, pyr.z);
  g.rotation.y = 0;
  g.visible = true;
  scene.add(g);
  pyr.group = g;

  // ===== ٣ أبواب أحجية، بعيد عن السلم، وكل واحد ليه شخصية =====
  var labels = ['a','b','main'];
  for(var i=0;i<3;i++){
    var d = new THREE.Group();
    var frame = new THREE.Mesh(new THREE.BoxGeometry(1.25,2.1,0.3), stone2);
    frame.position.y = 1.05; frame.castShadow = true; d.add(frame);
    var panel = new THREE.Mesh(new THREE.BoxGeometry(0.95,1.8,0.14),
      stdM({color: i===2?0xe0b94a:0xa9855a, emissive: i===2?0x3a2a00:0x1a1208}));
    panel.position.set(0,1.0,0.16); d.add(panel);
    if(i===0){
      var ring = new THREE.Mesh(new THREE.TorusGeometry(0.26,0.07,6,14), M.gold);
      ring.position.set(0,1.0,0.26); d.add(ring);
    } else if(i===1){
      var gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24,0), M.gem);
      gem.position.set(0,1.0,0.26); d.add(gem);
    } else {
      var sun = new THREE.Mesh(new THREE.CircleGeometry(0.22,12), M.gold);
      sun.position.set(0,1.15,0.26); d.add(sun);
      for(var ra=0; ra<8; ra++){
        var ray = new THREE.Mesh(new THREE.BoxGeometry(0.05,0.16,0.04), M.gold);
        ray.position.set(Math.cos(ra*Math.PI/4)*0.34, 1.15+Math.sin(ra*Math.PI/4)*0.34, 0.26);
        ray.rotation.z = ra*Math.PI/4 - Math.PI/2; d.add(ray);
      }
    }
    d.position.set(pyr.x + (i-1)*2.8, pyr.base, pyr.z + 13.4);
    scene.add(d);
    pyr.doors.push({key:labels[i], obj:d, panel:panel, opened:false});
  }
}
buildPyramid();

function nearestDoor(){
  var best=null, bd=4.2;
  for(var i=0;i<pyr.doors.length;i++){
    var d = pyr.doors[i];
    if(d.opened) continue;
    var dist = Math.hypot(player.pos.x-d.obj.position.x, player.pos.z-d.obj.position.z);
    if(dist < bd){ bd = dist; best = d; }
  }
  return best;
}
function openPyrDoor(d){
  if(d.key === 'main'){
    openPuzzle(function(){
      d.opened = true; d.panel.material = stdM({color:0x2b1b0a});
      var bx = d.obj.position.x, bz = d.obj.position.z;
      for(var i=0;i<4;i++){
        var a = rnd(0,TAU);
        spawnCoin(bx+Math.cos(a)*1.4, pyr.base+0.6, bz+Math.sin(a)*1.4, rndi(150,320));
      }
      spawnItem(bx+1.2, bz+1.2, -(pyr.base-0.4), 'sarc');
      spawnItem(bx-1.2, bz+1.4, -(pyr.base-0.4), 'mask');
      save.pyramid = (save.pyramid||0)+1;
      sfx('win');
      toast('فتحت المقبرة! شوف الكنز 👑', 3000);
      persist();
    });
    return;
  }
  d.opened = true;
  d.panel.material = stdM({color:0x2b1b0a});
  var bx2 = d.obj.position.x, bz2 = d.obj.position.z;
  for(var k=0;k<3;k++){
    var aa = rnd(0,TAU);
    spawnCoin(bx2+Math.cos(aa)*1.1, pyr.base+0.6, bz2+Math.sin(aa)*1.1, rndi(60,150));
  }
  spawnItem(bx2, bz2+0.8, -(pyr.base-0.4), 'chest');
  sfx('treasure');
  toast('باب اتفتح! 💰');
  checkAch();
}
function updatePyramid(dt){
  if(!pyr.exposed){
    if(heightAt(pyr.doors[2].obj.position.x, pyr.doors[2].obj.position.z) <= pyr.base + 0.6){
      pyr.exposed = true;
      toast('🏛️ لقيت هرم مدفون! فيه أبواب مقفولة', 3200);
      sfx('treasure');
    }
  }
  var d = nearestDoor();
  if(d){
    if(d.key === 'main') showAct('حل لغز الباب 🧩', function(){ openPyrDoor(d); });
    else showAct('افتح الباب 🔑', function(){ openPyrDoor(d); });
  } else if(mode === 'desert' && depthNow > 34 && !actShown){
    showAct('انزل المدينة 🏙️', function(){ enterCity(); });
  } else {
    hideAct();
  }
}
var actShown = false;

/* ================= لغز الرموز ================= */
var GLYPHS = ['circle','square','triangle','diamond','star','ring'];
var GLYPH_ICON = {circle:'●', square:'■', triangle:'▲', diamond:'◆', star:'★', ring:'◎'};
var GLYPH_COL = {circle:'#e05a4a', square:'#3a7ec0', triangle:'#3f9a4a', diamond:'#8a5ac0', star:'#e09a2a', ring:'#2a9a8a'};
var puz = {seq:[], idx:0, ready:false, done:null, timers:[]};
function openPuzzle(onDone, len){
  var LEN = len || 4;
  puz.len = LEN;
  puz.seq = []; puz.idx = 0; puz.ready = false; puz.done = onDone;
  var pool = GLYPHS.slice();
  for(var i=0;i<LEN;i++){ puz.seq.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]); }
  $('puzzle').classList.remove('hidden');
  $('puzMsg').textContent = '';
  $('puzHint').textContent = 'بص على الرموز… وبعدها دوس عليها بنفس الترتيب';
  var show = $('puzShow'); show.innerHTML = '';
  var pad = $('puzPad'); pad.innerHTML = '';
  puz.seq.forEach(function(g,i){
    var d = document.createElement('div');
    d.className = 'glyph big'; d.id = 'sh'+i;
    d.style.color = GLYPH_COL[g];
    d.textContent = GLYPH_ICON[g];
    show.appendChild(d);
  });
  GLYPHS.forEach(function(g){
    var b = document.createElement('div');
    b.className = 'glyph';
    b.style.color = GLYPH_COL[g];
    b.textContent = GLYPH_ICON[g];
    b.onclick = function(){ puzzleTap(g, b); };
    pad.appendChild(b);
  });
  // تسلسل العرض
  var t = 0;
  puz.seq.forEach(function(g,i){
    puz.timers.push(setTimeout(function(){
      var el = $('sh'+i); if(el) el.classList.add('on');
    }, 500 + i*650));
    puz.timers.push(setTimeout(function(){
      var el = $('sh'+i); if(el) el.classList.remove('on');
    }, 950 + i*650));
  });
  puz.timers.push(setTimeout(function(){
    show.style.opacity = '0.15';
    $('puzHint').textContent = 'دلوقتي دوس عليهم بالترتيب';
    puz.ready = true;
  }, 500 + LEN*650));
}
function puzzleTap(g, el){
  if(!puz.ready) return;
  if(g === puz.seq[puz.idx]){
    puz.idx++;
    el.classList.add('good');
    setTimeout(function(){ el.classList.remove('good'); }, 250);
    sfx('coin');
    if(puz.idx >= puz.seq.length){
      $('puzMsg').textContent = 'صح! الباب بيفتح 🎉';
      sfx('win');
      setTimeout(function(){ closePuzzle(true); }, 700);
    }
  } else {
    el.classList.add('bad');
    sfx('bad');
    $('puzMsg').textContent = 'غلط… بص تاني وجرب من الأول';
    puz.ready = false;
    puz.idx = 0;
    puz.timers.forEach(clearTimeout); puz.timers = [];
    setTimeout(function(){
      $('puzShow').style.opacity = '1';
      puz.seq = []; puz.idx = 0;
      var pool = GLYPHS.slice();
      for(var i=0;i<puz.len;i++){ puz.seq.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]); }
      var show = $('puzShow'); show.innerHTML = '';
      puz.seq.forEach(function(g2,i){
        var d = document.createElement('div');
        d.className = 'glyph big'; d.id='sh'+i; d.style.color = GLYPH_COL[g2]; d.textContent = GLYPH_ICON[g2];
        show.appendChild(d);
      });
      puz.seq.forEach(function(g2,i){
        puz.timers.push(setTimeout(function(){ var e2=$('sh'+i); if(e2) e2.classList.add('on'); }, 500+i*650));
        puz.timers.push(setTimeout(function(){ var e2=$('sh'+i); if(e2) e2.classList.remove('on'); }, 950+i*650));
      });
      puz.timers.push(setTimeout(function(){ show.style.opacity='0.15'; $('puzMsg').textContent=''; puz.ready = true; }, 500+puz.len*650));
    }, 900);
  }
}
function closePuzzle(ok){
  puz.timers.forEach(clearTimeout); puz.timers = [];
  $('puzzle').classList.add('hidden');
  $('puzShow').style.opacity = '1';
  var cb = puz.done; puz.done = null;
  if(ok && cb) cb();
}

/* ================= عين المية والكهف ================= */
var spring = {found:false, x:0, z:0, y:0, water:null, t:0, active:false};
function triggerSpring(){
  spring.found = true; spring.active = true;
  save.spring = (save.spring||0)+1;
  spring.x = player.pos.x; spring.z = player.pos.z;
  spring.y = baseAt(spring.x, spring.z) - 7.5;
  for(var i=0;i<26;i++) digAt(spring.x + rnd(-4,4), spring.z + rnd(-4,4), 5.2, 0.9);
  var wg = new THREE.CircleGeometry(10, 20);
  wg.rotateX(-Math.PI/2);
  var water = new THREE.Mesh(wg, stdM({
    color:0x2fa8d8, transparent:true, opacity:0.72, emissive:0x0a3a4a
  }));
  water.position.set(spring.x, spring.y, spring.z);
  scene.add(water);
  spring.water = water;
  var kinds = ['crystal','crystal','gem','chest','sarc'];
  for(var k=0;k<5;k++){
    var a = rnd(0,TAU), r = rnd(2,7);
    spawnItem(spring.x+Math.cos(a)*r, spring.z+Math.sin(a)*r, -(spring.y - baseAt(spring.x,spring.z)) + 0.3, kinds[k]);
  }
  sfx('win');
  toast('💧 لاقيت عين مية! المية فتحت كهف تحتها', 3200);
  burst(spring.x, spring.y+1, spring.z, 40, 2);
  persist();
}
function updateSpring(dt){
  if(!spring.active) return;
  spring.t += dt;
  if(spring.water){
    spring.water.position.y = spring.y + Math.sin(spring.t*1.4)*0.12;
    spring.water.material.opacity = 0.62 + Math.sin(spring.t*2)*0.08;
  }
}

/* ================= خريطة الكنز ================= */
var mapT = {active:false, x:0, z:0, depth:0, pillar:null, ring:null, t:0};
function startMap(){
  var a = rnd(0,TAU), r = rnd(11,22);
  mapT.x = clamp(player.pos.x + Math.cos(a)*r, -42, 42);
  mapT.z = clamp(player.pos.z + Math.sin(a)*r, -42, 42);
  mapT.depth = 4.5 + Math.random()*4;
  mapT.active = true; mapT.t = 0;
  if(mapT.pillar){ scene.remove(mapT.pillar); scene.remove(mapT.ring); }
  var pg = new THREE.CylinderGeometry(0.9, 0.9, 46, 8, 1, true);
  var pillar = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({
    color:0xffd24a, transparent:true, opacity:0.28, side:THREE.DoubleSide, depthWrite:false
  }));
  pillar.position.set(mapT.x, baseAt(mapT.x,mapT.z)+20, mapT.z);
  scene.add(pillar);
  var rg = new THREE.RingGeometry(1.1, 1.7, 20); rg.rotateX(-Math.PI/2);
  var ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({color:0xffd24a, transparent:true, opacity:0.85, depthWrite:false}));
  ring.position.set(mapT.x, baseAt(mapT.x,mapT.z)+0.2, mapT.z);
  scene.add(ring);
  mapT.pillar = pillar; mapT.ring = ring;
  save.maps = (save.maps||0)+1;
  toast('🗺️ الخريطة بتشاور على مكان — اتبع النور الدهبي', 3200);
  sfx('win');
}
function updateMapTarget(dt){
  if(!mapT.active) return;
  mapT.t += dt;
  if(mapT.ring) mapT.ring.rotation.y += dt*1.6;
  if(mapT.pillar) mapT.pillar.material.opacity = 0.18 + Math.sin(mapT.t*3)*0.1;
  if(heightAt(mapT.x, mapT.z) <= baseAt(mapT.x,mapT.z) - mapT.depth){
    mapT.active = false;
    if(mapT.pillar){ scene.remove(mapT.pillar); mapT.pillar = null; }
    if(mapT.ring){ scene.remove(mapT.ring); mapT.ring = null; }
    spawnItem(mapT.x, mapT.z, mapT.depth - 0.2, 'sarc');
    for(var i=0;i<5;i++){
      var a = rnd(0,TAU);
      spawnCoin(mapT.x+Math.cos(a)*1.5, baseAt(mapT.x,mapT.z)-mapT.depth+0.8, mapT.z+Math.sin(a)*1.5, rndi(60,160));
    }
    sfx('win');
    toast('🗺️ وصلت لمكان الخريطة! الكنز الكبير هنا', 3200);
  }
}

/* ================= محل البلايستيشن ================= */
// كل الأسماء التجارية هنا. غيّر BRAND.real لـ false فيتحول المحل كله لأسماء مخترعة.
var BRAND = { real: true };
var GOODS = [
  {id:'ps5',    real:'بلايستيشن',        fake:'جهاز ألعاب برو',  price:6000, kind:'console'},
  {id:'pad',    real:'دراع إضافي',       fake:'دراع إضافي',       price:1100, kind:'pad'},
  {id:'game1',  real:'لعبة سباق',        fake:'لعبة سباق',        price:900,  kind:'game', col:0x3a6ea8},
  {id:'game2',  real:'لعبة مغامرات',     fake:'لعبة مغامرات',     price:900,  kind:'game', col:0x9a5a2a},
  {id:'game3',  real:'لعبة كرة',         fake:'لعبة كرة',         price:750,  kind:'game', col:0x3f8a4a},
  {id:'tv',     real:'تلفزيون',          fake:'شاشة كبيرة',       price:3200, kind:'tv'}
];
function goodName(g){ return BRAND.real ? g.real : g.fake; }
var shopGroup = new THREE.Group();
scene.add(shopGroup);
var SHOP_CX = 24, SHOP_CZ = 38, SHOP_Y = 0;
var SHOP_SLOTS = [];
var shopRoomBuilt = false;

function makeConsoleMesh(){
  var g = new THREE.Group();
  var white = stdM({color:0xf6f5f1, roughness:0.45});
  var dark  = stdM({color:0x22252b, roughness:0.5});
  // قاعدة صغيرة
  var base = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.42), dark);
  base.position.y = 0.03; g.add(base);
  // الجسم: شريحة عريضة واقفة
  var body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.22), white);
  body.position.y = 0.52; g.add(body);
  // الفتحة الداكنة في النص
  var slot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.23), dark);
  slot.position.set(0, 0.52, 0.005); g.add(slot);
  // شريط الإضاءة على الوشين والجنب عشان يبان من أي زاوية
  [-1, 1].forEach(function(sg){
    var strip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.84, 0.022),
      stdM({color:0x8fd8ff, emissive:0x4fb8ff, emissiveIntensity:1.5, roughness:0.3}));
    strip.position.set(0, 0.52, sg*0.08); g.add(strip);
    var edge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.84, 0.03),
      stdM({color:0x8fd8ff, emissive:0x4fb8ff, emissiveIntensity:1.3, roughness:0.3}));
    edge.position.set(sg*0.29, 0.52, 0.06); g.add(edge);
  });
  return g;
}
function makePadMesh(){
  var g = new THREE.Group();
  var white = stdM({color:0xf4f3ee, roughness:0.5});
  var dark  = stdM({color:0x2a2d33, roughness:0.55});
  var body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.2), white);
  body.position.y = 0.09; g.add(body);
  // المقبضين
  [-1, 1].forEach(function(sg){
    var grip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.26, 0.17), white);
    grip.position.set(sg*0.21, 0.02, 0.0);
    grip.rotation.z = sg*0.42; g.add(grip);
    var tip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.15), dark);
    tip.position.set(sg*0.26, -0.08, 0.0);
    tip.rotation.z = sg*0.42; g.add(tip);
  });
  // التاتش باد + الأنالوج
  var touch = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.11), dark);
  touch.position.set(0, 0.145, -0.01); g.add(touch);
  [-1, 1].forEach(function(sg){
    var st = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 8), dark);
    st.position.set(sg*0.11, 0.145, 0.05); g.add(st);
  });
  return g;
}
function makeGameMesh(col){
  var g = new THREE.Group();
  var dark  = stdM({color:0x24262b, roughness:0.8});
  var cream = stdM({color:0xf2ecdd, roughness:0.75});
  // العلبة الرقيقة واقفة
  var cs = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 0.1), dark);
  cs.position.y = 0.26; g.add(cs);
  // وش الغلاف الفاتح
  [-1, 1].forEach(function(sg){
    var face = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.012), cream);
    face.position.set(0, 0.27, sg*0.028); g.add(face);
    var art = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.008),
      stdM({color:col, emissive:col, emissiveIntensity:0.35, roughness:0.7}));
    art.position.set(0, 0.3, sg*0.036); g.add(art);
  });
  // الكعب الملوّن
  var spine = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.48, 0.05), stdM({color:col, roughness:0.75}));
  spine.position.set(-0.15, 0.26, 0); g.add(spine);
  return g;
}
function makeTvMesh(){
  var g = new THREE.Group();
  var b = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 0.12), stdM({color:0x23262b, roughness:0.5}));
  b.position.y = 0.7; g.add(b);
  var scr = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.52, 0.02), stdM({color:0x18324a, emissive:0x0d2233, emissiveIntensity:0.9, roughness:0.3}));
  scr.position.set(0, 0.7, 0.04); g.add(scr);
  var st = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.2), stdM({color:0x1e2126}));
  st.position.y = 0.05; g.add(st);
  return g;
}
function makeGoodMesh(g){
  if(g.kind === 'console') return makeConsoleMesh();
  if(g.kind === 'pad') return makePadMesh();
  if(g.kind === 'tv') return makeTvMesh();
  return makeGameMesh(g.col || 0x3a6ea8);
}

// لوحة السعر: اسم الحاجة وسعرها، ولما يشتريها تتحول لحالتها المملوكة مع العدد
function makePlateTex(name, price, n){
  var cv = document.createElement('canvas');
  cv.width = 384; cv.height = 168;
  var x = cv.getContext('2d');
  var owned = n > 0;
  x.fillStyle = owned ? '#4a3418' : '#f9f1de';
  x.fillRect(0,0,384,168);
  x.strokeStyle = owned ? '#e0b45c' : '#9a7b4a';
  x.lineWidth = 7; x.strokeRect(4,4,376,160);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.direction = 'rtl';
  // اسم الحاجة: نص عربي بس، ونصغّر الخط لحد ما الكلمة تبان كاملة
  var fs = 46;
  do {
    x.font = 'bold ' + fs + 'px system-ui, sans-serif';
    if(x.measureText(name).width <= 330) break;
    fs -= 3;
  } while(fs > 20);
  x.fillStyle = owned ? '#f7e2a8' : '#2f2314';
  x.fillText(name, 192, 50);
  if(owned){
    x.fillStyle = '#ffd977';
    x.font = 'bold 54px system-ui, sans-serif';
    x.fillText('عندك ×' + n, 192, 120);
  } else {
    x.fillStyle = '#a5761f';
    x.beginPath(); x.arc(150, 120, 20, 0, Math.PI*2); x.fill();
    x.fillStyle = '#f9f1de';
    x.font = 'bold 26px system-ui, sans-serif';
    x.fillText('$', 150, 122);
    x.fillStyle = '#2f2314';
    x.font = 'bold 58px system-ui, sans-serif';
    x.fillText(String(price), 200, 120);
  }
  var t = new THREE.CanvasTexture(cv);
  if('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeShopLabelTex(g, n){ return makePlateTex(goodName(g), g.price, n); }

function makeShopSignTex(){
  var cv = document.createElement('canvas'); cv.width = 640; cv.height = 128;
  var x = cv.getContext('2d');
  x.fillStyle = '#4a3418'; x.fillRect(0,0,640,128);
  x.strokeStyle = '#e0b45c'; x.lineWidth = 8; x.strokeRect(5,5,630,118);
  x.fillStyle = '#ffd977'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.direction = 'rtl';
  x.font = 'bold 74px system-ui, sans-serif';
  x.fillText('محل الألعاب', 320, 68);
  var t = new THREE.CanvasTexture(cv);
  if('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeAwningTex(){
  var cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
  var x = cv.getContext('2d');
  for(var i=0;i<8;i++){ x.fillStyle = (i%2) ? '#f4ead2' : '#b8603a'; x.fillRect(i*16,0,16,128); }
  var t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6,1);
  if('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function buildShopRoom(){
  var g = new THREE.Group();
  var wallM  = stdM({color:0xe4d0aa, roughness:0.95});
  var wallM2 = stdM({color:0xcdb488, roughness:0.95});
  var floorM = stdM({color:0xbfa885, roughness:0.85});
  var boardM = stdM({color:0x6a4a2b, roughness:0.9});
  var lipM   = stdM({color:0x3f2c19, roughness:0.9});
  var cntM   = stdM({color:0x8a6a3c, roughness:0.85});
  var W = 5.2, D = 4.6, H = 4.2;
  var plat = new THREE.Mesh(new THREE.BoxGeometry(W*2+1.2, 0.6, D*2+1.2), wallM2);
  plat.position.y = -0.3; plat.receiveShadow = true; g.add(plat);
  var fl = new THREE.Mesh(new THREE.BoxGeometry(W*2, 0.1, D*2), floorM);
  fl.position.y = 0.05; fl.receiveShadow = true; g.add(fl);
  function wall(w,h,d,x,y,z,mat){
    var m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat||wallM);
    m.position.set(x,y,z); m.receiveShadow = true; g.add(m); return m;
  }
  // واجهة المحل مفتوحة (من غير حيطة قدام) عشان الكاميرا تشوف الرفوف من بره
  wall(W*2+0.6, 8.0, 0.35, 0, 4.0, D);   // حيطة الرفوف عالية عشان تقفل السما في كادر المحل
  wall(0.35, H, D*2+0.3, -W, H/2, 0);
  wall(0.35, H, D*2+0.3, W, H/2, 0);
  wall(0.35, H, 1.5, -W+0.18, H/2, -D+0.6);
  wall(0.35, H, 1.5, W-0.18, H/2, -D+0.6);
  var l1 = new THREE.PointLight(0xffe0b0, 1.05, 22, 2);
  l1.position.set(0, H-0.6, 0.4); g.add(l1);
  // لافتة المحل فوق الواجهة
  var sign = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.5, 0.16), M.gold);
  sign.position.set(0, H-1.05, -D-0.22); g.add(sign);
  var signFace = new THREE.Mesh(new THREE.PlaneGeometry(2.72, 0.44),
    new THREE.MeshBasicMaterial({map: makeShopSignTex()}));
  signFace.position.set(0, H-1.05, -D-0.31); signFace.rotation.y = Math.PI; g.add(signFace);
  var beam = new THREE.Mesh(new THREE.BoxGeometry(W*2+0.9, 0.22, 0.3), wallM2);
  beam.position.set(0, H+0.02, -D-0.1); g.add(beam);
  // مظلة مخططة فوق الباب
  var awn = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.1, 1.0),
    new THREE.MeshStandardMaterial({map: makeAwningTex(), roughness:0.9}));
  awn.position.set(0, H-0.55, -D-0.55); awn.rotation.x = -0.35; g.add(awn);
  var awnEdge = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.22, 0.1), stdM({color:0xb8603a, roughness:0.9}));
  awnEdge.position.set(0, H-0.78, -D-1.05); g.add(awnEdge);
  // دعامتين للباب
  [-1, 1].forEach(function(sg){
    var post = new THREE.Mesh(new THREE.BoxGeometry(0.28, H-0.4, 0.3), wallM2);
    post.position.set(sg*3.1, (H-0.4)/2, -D-0.15); post.castShadow = true; g.add(post);
  });
  // شباك على الحيطة الجنب
  var win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 1.8),
    stdM({color:0x8fc0d8, emissive:0x2a5568, emissiveIntensity:0.5, roughness:0.3}));
  win.position.set(-W-0.02, 1.9, 0.6); g.add(win);
  var winFr = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.35, 2.05), wallM2);
  winFr.position.set(-W+0.06, 1.9, 0.6); g.add(winFr);
  // الرفوف: درجتين، ٣ منتجات في كل درجة، كلها معروضة دايمًا
  SHOP_SLOTS.length = 0;
  var rowY = [1.2, 2.6];
  for(var r=0; r<2; r++){
    var shelfY = rowY[r];
    var board = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.14, 0.9), boardM);
    board.position.set(0, shelfY, D-0.65); board.receiveShadow = true; g.add(board);
    var lip = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.2, 0.08), lipM);
    lip.position.set(0, shelfY-0.06, D-1.1); g.add(lip);
    for(var c=0; c<3; c++){
      var sx = -1.65 + c*1.65;
      SHOP_SLOTS.push({x:sx, y:shelfY+0.07, z:D-0.7, row:r, col:c});
    }
  }
  // إضاءة رف + بوستر على الحيطة فوق الرفوف
  var strip = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.07, 0.1),
    stdM({color:0xfff0c0, emissive:0xffe4a0, emissiveIntensity:1.1, roughness:0.4}));
  strip.position.set(0, 3.35, D-0.95); g.add(strip);
  var pfr = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 0.08), stdM({color:0x5c472f, roughness:0.8}));
  pfr.position.set(0, 4.35, D-0.24); g.add(pfr);
  var pimg = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.3),
    new THREE.MeshBasicMaterial({map: makeMuseumArt()[0]}));
  pimg.position.set(0, 4.35, D-0.3); pimg.rotation.y = Math.PI; g.add(pimg);
  var counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 0.85), cntM);
  counter.position.set(-W+1.7, 0.58, -D+1.5); counter.castShadow = true; g.add(counter);
  var ctop = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 1.0), stdM({color:0xf2e4c6, roughness:0.8}));
  ctop.position.set(-W+1.7, 1.17, -D+1.5); g.add(ctop);
  var tbl = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 1.1), cntM);
  tbl.position.set(1.6, 0.48, -D+1.7); g.add(tbl);
  var tblTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 1.25), stdM({color:0xf2e4c6, roughness:0.8}));
  tblTop.position.set(1.6, 0.95, -D+1.7); g.add(tblTop);
  return g;
}

// كل منتج على الرف دايماً + لوحة سعره تحته. لما يشتريه اللوحة تبقى حالة مملوكة بالعدد.
var shadowFlatM = new THREE.MeshBasicMaterial({color:0x2a1f12, transparent:true, opacity:0.3, depthWrite:false});
function refreshShopRoom(){
  if(!shopRoomBuilt){
    SHOP_Y = heightAt(SHOP_CX, SHOP_CZ) + 0.45;
    var room = buildShopRoom();
    room.position.set(SHOP_CX, SHOP_Y, SHOP_CZ);
    shopGroup.add(room);
    shopRoomBuilt = true;
  }
  for(var i=shopGroup.children.length-1; i>=0; i--){
    var ch = shopGroup.children[i];
    if(ch.userData.goods || ch.userData.shopLabel){ shopGroup.remove(ch); }
  }
  for(var gi=0; gi<GOODS.length && gi<SHOP_SLOTS.length; gi++){
    var g = GOODS[gi], sl = SHOP_SLOTS[gi];
    var n = (save.goods && save.goods[g.id]) || 0;
    var m = makeGoodMesh(g);
    var sc = (g.kind === 'console') ? 1.15 : (g.kind === 'tv' ? 0.95 : 1.45);
    m.scale.setScalar(sc);
    m.rotation.y = Math.PI + (gi % 2 ? 0.22 : -0.18);
    m.position.set(SHOP_CX + sl.x, SHOP_Y + sl.y, SHOP_CZ + sl.z);
    m.traverse(function(o){ if(o.isMesh){ o.castShadow = false; o.receiveShadow = false; } });
    m.userData.goods = true;
    shopGroup.add(m);
    // ظل تلامس ناعم تحت الحاجة على الرف
    var csh = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.5), shadowFlatM);
    csh.rotation.x = -Math.PI/2;
    csh.position.set(SHOP_CX + sl.x, SHOP_Y + sl.y + 0.012, SHOP_CZ + sl.z + 0.02);
    csh.userData.goods = true;
    shopGroup.add(csh);
    var lab = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.5),
      new THREE.MeshBasicMaterial({map: makeShopLabelTex(g, n), transparent:false}));
    lab.position.set(SHOP_CX + sl.x, SHOP_Y + sl.y - 0.34, SHOP_CZ + sl.z - 0.55);
    lab.rotation.y = Math.PI;
    lab.userData.shopLabel = true;
    shopGroup.add(lab);
  }
}


/* ================= معرض العربية ================= */
var CARS = [
  {id:'car1', name:'عربية صغيرة',  price:25000, col:0xd6dbe0},
  {id:'car2', name:'عربية عائلية', price:45000, col:0x2f4a6b},
  {id:'car3', name:'عربية رياضية', price:90000, col:0xa8322a}
];
function carName(c){ return c.name; }
var showGroup = new THREE.Group();
scene.add(showGroup);
var SHOW_CX = 48, SHOW_CZ = 38, SHOW_Y = 0;
var showBuilt = false;

function makeCarMesh(col){
  var g = new THREE.Group();
  var paint = stdM({color:col, roughness:0.35, metalness:0.15});
  var glass = stdM({color:0x1d2c3a, roughness:0.2, emissive:0x101c26, emissiveIntensity:0.4});
  var tyre  = stdM({color:0x1b1d21, roughness:0.9});
  var body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.44, 1.0), paint);
  body.position.y = 0.64; g.add(body);
  var nose = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.94), paint);
  nose.position.set(1.15, 0.58, 0); g.add(nose);
  var skirt = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.2, 0.92), stdM({color:0x2b2f34, roughness:0.8}));
  skirt.position.y = 0.4; g.add(skirt);
  var cabin = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.46, 0.9), paint);
  cabin.position.set(-0.12, 1.05, 0); g.add(cabin);
  var win = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.32, 0.92), glass);
  win.position.set(-0.12, 1.1, 0); g.add(win);
  var wind = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.86), glass);
  wind.position.set(0.5, 1.0, 0); g.add(wind);
  [[0.72,0.52],[0.72,-0.52],[-0.72,0.52],[-0.72,-0.52]].forEach(function(w){
    var t = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.2, 10), tyre);
    t.rotation.x = Math.PI/2; t.position.set(w[0], 0.31, w[1]); g.add(t);
    var hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 8), stdM({color:0xc9cdd2, roughness:0.4}));
    hub.rotation.x = Math.PI/2; hub.position.set(w[0], 0.31, w[1]); g.add(hub);
  });
  [-1,1].forEach(function(sg){
    var lamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.2),
      stdM({color:0xfff0c8, emissive:0xffd98a, emissiveIntensity:0.9, roughness:0.3}));
    lamp.position.set(1.4, 0.62, sg*0.32); g.add(lamp);
    var tail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.18),
      stdM({color:0xd8433a, emissive:0xa32a24, emissiveIntensity:0.8, roughness:0.4}));
    tail.position.set(-1.06, 0.66, sg*0.34); g.add(tail);
  });
  return g;
}

function makeShowSignTex(){
  var cv = document.createElement('canvas'); cv.width = 640; cv.height = 128;
  var x = cv.getContext('2d');
  x.fillStyle = '#3c2c14'; x.fillRect(0,0,640,128);
  x.strokeStyle = '#e0b45c'; x.lineWidth = 8; x.strokeRect(5,5,630,118);
  x.fillStyle = '#ffd977'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.direction = 'rtl'; x.font = 'bold 72px system-ui, sans-serif';
  x.fillText('معرض العربية', 320, 68);
  var t = new THREE.CanvasTexture(cv);
  if('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildShowroom(){
  var g = new THREE.Group();
  var wallM  = stdM({color:0xe8dcc2, roughness:0.95});
  var wallM2 = stdM({color:0xcfbf9d, roughness:0.95});
  var floorM = stdM({color:0x9aa2a8, roughness:0.45});
  var W = 6.4, D = 4.6, H = 4.4;
  var plat = new THREE.Mesh(new THREE.BoxGeometry(W*2+1.4, 0.6, D*2+1.4), wallM2);
  plat.position.y = -0.3; plat.receiveShadow = true; g.add(plat);
  var fl = new THREE.Mesh(new THREE.BoxGeometry(W*2, 0.1, D*2), floorM);
  fl.position.y = 0.05; fl.receiveShadow = true; g.add(fl);
  function wall(w,h,d,x,y,z){
    var m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), wallM);
    m.position.set(x,y,z); m.receiveShadow = true; g.add(m); return m;
  }
  wall(W*2+0.6, 9.0, 0.35, 0, 4.5, D);
  var bnd = new THREE.Mesh(new THREE.BoxGeometry(W*2, 0.55, 0.1), stdM({color:0x4a5a66, roughness:0.7}));
  bnd.position.set(0, 0.3, D-0.2); g.add(bnd);
  var arts = makeMuseumArt();
  [-2.45, 0, 2.45].forEach(function(px2, ai){
    var fr = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.65, 0.08), stdM({color:0x4a5a66, roughness:0.8}));
    fr.position.set(px2, 2.15, D-0.24); g.add(fr);
    var pst = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.45),
      new THREE.MeshBasicMaterial({map: arts[ai % arts.length]}));
    pst.position.set(px2, 2.15, D-0.3); pst.rotation.y = Math.PI; g.add(pst);
  });
  wall(0.35, H, D*2+0.3, -W, H/2, 0);
  wall(0.35, H, D*2+0.3, W, H/2, 0);
  var l1 = new THREE.PointLight(0xfff2da, 1.15, 26, 2);
  l1.position.set(0, H-0.8, -1.0); g.add(l1);
  var l2 = new THREE.PointLight(0xfff2da, 0.75, 22, 2);
  l2.position.set(0, H-0.8, D-1.4); g.add(l2);
  var beam = new THREE.Mesh(new THREE.BoxGeometry(W*2+0.9, 0.26, 0.34), wallM2);
  beam.position.set(0, H+0.05, -D-0.1); g.add(beam);
  var sign = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.56, 0.16), M.gold);
  sign.position.set(0, H-0.55, -D-0.22); g.add(sign);
  var sf = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.48),
    new THREE.MeshBasicMaterial({map: makeShowSignTex()}));
  sf.position.set(0, H-0.55, -D-0.31); sf.rotation.y = Math.PI; g.add(sf);
  // منصات العربيات
  for(var i=0;i<3;i++){
    var px = -2.1 + i*2.1;
    var pl = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 2.0), stdM({color:0x8d949b, roughness:0.5}));
    pl.position.set(px, 0.13, D-2.1); pl.receiveShadow = true; g.add(pl);
  }
  return g;
}

function refreshShowroom(){
  if(!showBuilt){
    SHOW_Y = heightAt(SHOW_CX, SHOW_CZ) + 0.45;
    var room = buildShowroom();
    room.position.set(SHOW_CX, SHOW_Y, SHOW_CZ);
    showGroup.add(room);
    showBuilt = true;
  }
  for(var i=showGroup.children.length-1; i>=0; i--){
    var ch = showGroup.children[i];
    if(ch.userData.car || ch.userData.carLabel) showGroup.remove(ch);
  }
  for(var ci=0; ci<CARS.length; ci++){
    var c = CARS[ci];
    var n = (save.cars && save.cars[c.id]) || 0;
    var px = -2.1 + ci*2.1;
    var m = makeCarMesh(c.col);
    m.scale.setScalar(0.82);
    m.rotation.y = 0.42;
    m.position.set(SHOW_CX + px, SHOW_Y + 0.21, SHOW_CZ + 2.5);
    m.userData.car = true;
    showGroup.add(m);
    var lab = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.53),
      new THREE.MeshBasicMaterial({map: makePlateTex(carName(c), c.price, n)}));
    lab.position.set(SHOW_CX + px, SHOW_Y + 0.38, SHOW_CZ + 1.35);
    lab.rotation.y = Math.PI;
    lab.userData.carLabel = true;
    showGroup.add(lab);
  }
}

/* ================= المتحف فوق الأرض ================= */
var museumGroup = new THREE.Group();
scene.add(museumGroup);
var museumBuilt = -1;
var MUSEUM_SLOTS = [];
var MUSEUM_CX = 0, MUSEUM_CZ = 38;
var museumWalkers = [];
var MUSEUM_Y = 0;

function exhibitValue(t){
  var it = ITEM_TYPES[t] || {};
  return it.base || (RARE[t] ? 190 : 20);
}

/* لوحات المتحف: مشاهد مرسومة بأشكال مسطحة */
var MUSEUM_ART = null;
function makeMuseumArt(){
  var out = [];
  function mk(){ var c=document.createElement('canvas'); c.width=c.height=128; return c; }
  function tx(c){ var t=new THREE.CanvasTexture(c); if('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace=THREE.SRGBColorSpace; return t; }
  // ١: هرم وقت الغروب
  var a=mk(), x=a.getContext('2d');
  var g=x.createLinearGradient(0,0,0,128); g.addColorStop(0,'#ef9a54'); g.addColorStop(0.6,'#f8d3a0'); g.addColorStop(1,'#e3ae6e');
  x.fillStyle=g; x.fillRect(0,0,128,128);
  x.fillStyle='#ffe1a0'; x.beginPath(); x.arc(94,50,13,0,7); x.fill();
  x.fillStyle='#d9a35e'; x.fillRect(0,94,128,34);
  x.fillStyle='#cf9450'; x.beginPath(); x.moveTo(60,40); x.lineTo(106,96); x.lineTo(14,96); x.closePath(); x.fill();
  x.fillStyle='#a46f3c'; x.beginPath(); x.moveTo(60,40); x.lineTo(106,96); x.lineTo(60,96); x.closePath(); x.fill();
  out.push(tx(a));
  // ٢: كثبان
  var b=mk(), y=b.getContext('2d');
  y.fillStyle='#8ec6e8'; y.fillRect(0,0,128,72);
  y.fillStyle='#f2e2c0'; y.beginPath(); y.moveTo(0,78); y.quadraticCurveTo(46,52,128,84); y.lineTo(128,128); y.lineTo(0,128); y.fill();
  y.fillStyle='#e0c48f'; y.beginPath(); y.moveTo(0,96); y.quadraticCurveTo(70,74,128,104); y.lineTo(128,128); y.lineTo(0,128); y.fill();
  y.fillStyle='#4f7a3a'; y.fillRect(24,66,4,26);
  y.fillStyle='#3f6a2e'; y.beginPath(); y.arc(26,64,9,0,7); y.fill();
  out.push(tx(b));
  // ٣: واحة
  var c=mk(), z=c.getContext('2d');
  z.fillStyle='#f6d9a0'; z.fillRect(0,0,128,128);
  z.fillStyle='#4f9ad0'; z.beginPath(); z.ellipse(64,86,40,16,0,0,7); z.fill();
  z.fillStyle='#3c7fb5'; z.beginPath(); z.ellipse(64,90,26,9,0,0,7); z.fill();
  z.fillStyle='#6b4a2a'; z.fillRect(28,40,4,40); z.fillRect(96,44,4,38);
  z.fillStyle='#3f7a3a'; z.beginPath(); z.arc(30,40,14,0,7); z.fill(); z.beginPath(); z.arc(98,44,13,0,7); z.fill();
  out.push(tx(c));
  // ٤: حفار بفأس
  var d=mk(), w=d.getContext('2d');
  w.fillStyle='#f3dcaa'; w.fillRect(0,0,128,128);
  w.fillStyle='#dcbb85'; w.fillRect(0,92,128,36);
  w.fillStyle='#2f6ea8'; w.fillRect(56,64,20,30);
  w.fillStyle='#c9a26a'; w.fillRect(56,94,8,18); w.fillRect(68,94,8,18);
  w.fillStyle='#e8b98e'; w.beginPath(); w.arc(66,56,9,0,7); w.fill();
  w.fillStyle='#d8b06a'; w.beginPath(); w.ellipse(66,50,14,5,0,0,7); w.fill();
  w.fillStyle='#8a5a2a'; w.fillRect(84,44,3,44);
  w.fillStyle='#b9b3a8'; w.beginPath(); w.moveTo(84,44); w.lineTo(104,38); w.lineTo(106,46); w.lineTo(84,52); w.closePath(); w.fill();
  out.push(tx(d));
  return out;
}

function buildMuseumHall(){
  var g = new THREE.Group();
  var sand = stdM({color:0xe8d2a8, roughness:0.95});
  var sand2 = stdM({color:0xd6bd93, roughness:0.95});
  var dark = stdM({color:0x8a6a44, roughness:0.9});
  var floorM = stdM({color:0xefe2c8, roughness:0.72, metalness:0.02});
  var W = 8.4, D = 6.6, H = 5.2;
  var plat = new THREE.Mesh(new THREE.BoxGeometry(W*2+1.6, 0.7, D*2+1.6), sand2);
  plat.position.y = -0.35; plat.receiveShadow = true; g.add(plat);
  var fl = new THREE.Mesh(new THREE.BoxGeometry(W*2, 0.12, D*2), floorM);
  fl.position.y = 0.06; fl.receiveShadow = true; g.add(fl);
  var rug = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, D*1.5), stdM({color:0x8d3b2c, roughness:0.95}));
  rug.position.set(0, 0.13, 0.4); g.add(rug);
  function wall(w,h,d,x,y,z){
    var m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), sand);
    m.position.set(x,y,z); m.receiveShadow = true; g.add(m); return m;
  }
  wall(W*2+0.8, H, 0.4, 0, H/2, D);
  wall(0.4, H, D*2+0.4, -W, H/2, 0);
  wall(0.4, H, D*2+0.4, W, H/2, 0);
  wall(W-2.2, H, 0.4, -W/2-1.1, H/2, -D);
  wall(W-2.2, H, 0.4, W/2+1.1, H/2, -D);
  wall(4.4, 1.3, 0.4, 0, H-0.65, -D);
  [[W*2, 0.5, 0.12, 0, 0.25, D-0.2], [0.12, 0.5, D*2, -W+0.2, 0.25, 0], [0.12, 0.5, D*2, W-0.2, 0.25, 0]].forEach(function(b){
    var m = new THREE.Mesh(new THREE.BoxGeometry(b[0],b[1],b[2]), dark);
    m.position.set(b[3],b[4],b[5]); g.add(m);
  });
  var rf1 = new THREE.Mesh(new THREE.BoxGeometry(W*2+1.0, 0.3, D*0.9), sand2);
  rf1.position.set(0, H+0.15, -D+D*0.45); g.add(rf1);
  var rf2 = new THREE.Mesh(new THREE.BoxGeometry(W*2+1.0, 0.3, D*0.9), sand2);
  rf2.position.set(0, H+0.15, D-D*0.45); g.add(rf2);
  for(var bi=0; bi<5; bi++){
    var beam = new THREE.Mesh(new THREE.BoxGeometry(W*2+1.0, 0.34, 0.34), sand);
    beam.position.set(0, H+0.1, -D+1.4+bi*(D*2-2.8)/4); g.add(beam);
  }
  var l1 = new THREE.PointLight(0xffd9a0, 1.05, 26, 2);
  l1.position.set(0, H-0.7, -2.2); g.add(l1);
  var l2 = new THREE.PointLight(0xffd9a0, 0.95, 26, 2);
  l2.position.set(0, H-0.7, 3.6); g.add(l2);
  if(!MUSEUM_ART) MUSEUM_ART = makeMuseumArt();
  var artIdx = 0;
  function panel(x,z,ry){
    var fr = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.6, 0.16), dark);
    fr.position.set(x, 3.0, z); fr.rotation.y = ry; g.add(fr);
    var artM = stdM({map: MUSEUM_ART[artIdx % MUSEUM_ART.length], roughness:0.9});
    artIdx++;
    var cv = new THREE.Mesh(new THREE.BoxGeometry(1.24, 1.34, 0.22), artM);
    cv.position.set(x, 3.0, z); cv.rotation.y = ry; g.add(cv);
  }
  panel(-(W-0.55), -3.2, Math.PI/2);
  panel(-(W-0.55),  2.4, Math.PI/2);
  panel( (W-0.55), -3.2, -Math.PI/2);
  panel( (W-0.55),  2.4, -Math.PI/2);
  panel(-3.2, D-0.55, 0);
  panel( 0.0, D-0.55, 0);
  panel( 3.2, D-0.55, 0);
  var desk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 0.8), dark);
  desk.position.set(-4.6, 0.5, -D+1.2); g.add(desk);
  var deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.14, 1.0), sand2);
  deskTop.position.set(-4.6, 1.07, -D+1.2); g.add(deskTop);
  var sign = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 0.08), M.gold);
  sign.position.set(-4.6, 1.5, -D+0.9); g.add(sign);
  var stp = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.36, 0.9), sand2);
  stp.position.set(0, 0.02, -D-0.7); g.add(stp);
  return g;
}

function makeVisitor(col){
  var g = new THREE.Group();
  var body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.52, 0.22), stdM({color:col, roughness:0.9}));
  body.position.y = 0.63; g.add(body);
  var legs = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.36, 0.2), stdM({color:0x4a4038, roughness:0.9}));
  legs.position.y = 0.18; g.add(legs);
  var head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), stdM({color:0xe8b98e, roughness:0.9}));
  head.position.y = 0.98; g.add(head);
  return g;
}

function buildMuseumWalkers(n){
  for(var i=0;i<museumWalkers.length;i++) museumGroup.remove(museumWalkers[i].g);
  museumWalkers = [];
  var cols = [0x4a7fb5, 0x8d3b2c, 0x3f7a52, 0x7a5aa0];
  for(var j=0;j<n;j++){
    var g2 = makeVisitor(cols[j%cols.length]);
    var aisle = [-5.1, -0.1, 5.1][j%3];
    var w = {g:g2, tx:0, tz:0, t:0, sp:0.55+rnd(0,0.3), aisle:aisle};
    museumGroup.add(g2);
    w.tx = MUSEUM_CX + rnd(-6.4,6.4); w.tz = MUSEUM_CZ + aisle + rnd(-0.3,0.3);
    g2.position.set(w.tx, MUSEUM_Y, w.tz);
    museumWalkers.push(w);
  }
}

function updateMuseumWalkers(dt){
  // المتحف بعيد؟ اقفله بالكامل (ولا نور ولا مشاهدين) عشان الفون الضعيف
  var mdist = Math.hypot(player.pos.x - MUSEUM_CX, player.pos.z - MUSEUM_CZ);
  var near = mdist < 52;
  if(museumGroup.visible !== near) museumGroup.visible = near;
  if(!near) return;
  for(var i=0;i<museumWalkers.length;i++){
    var w = museumWalkers[i];
    var dx = w.tx - w.g.position.x, dz = w.tz - w.g.position.z;
    var d = Math.hypot(dx,dz);
    if(d < 0.25){
      w.t += dt;
      if(w.t > 1.6+rnd(0,2)){
        w.t = 0;
        w.tx = MUSEUM_CX + rnd(-6.4,6.4);
        w.tz = MUSEUM_CZ + w.aisle + rnd(-0.3,0.3);
      }
      continue;
    }
    var sp = w.sp*dt;
    w.g.position.x += dx/d*sp;
    w.g.position.z += dz/d*sp;
    w.g.rotation.y = Math.atan2(dx,dz);
    w.g.position.y = MUSEUM_Y + Math.abs(Math.sin(performance.now()*0.006+i))*0.03;
  }
}

function refreshMuseum(){
  var count = 0;
  for(var k in save.museum){ if(save.museum[k]) count += save.museum[k]; }
  if(save.skeleton) count += 1;
  if(count === museumBuilt) return;
  museumBuilt = count;
  while(museumGroup.children.length) museumGroup.remove(museumGroup.children[0]);
  MUSEUM_SLOTS = []; museumWalkers = [];
  MUSEUM_Y = heightAt(MUSEUM_CX, MUSEUM_CZ) + 0.45;
  var hall = buildMuseumHall();
  hall.position.set(MUSEUM_CX, MUSEUM_Y, MUSEUM_CZ);
  museumGroup.add(hall);
  var plinthM = stdM({color:0xe9dcc0, roughness:0.9});
  var capM = stdM({color:0xf6ecd6, roughness:0.85});
  var lblM = stdM({color:0x6b5a3e, roughness:0.9});
  for(var r=0; r<2; r++){
    for(var c=0; c<6; c++){
      var px = -6.0 + c*2.4;
      var pz = MUSEUM_CZ + (r===0 ? -2.6 : 2.8);
      var pl = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.05, 0.86), plinthM);
      pl.position.set(px, MUSEUM_Y+0.72, pz); pl.receiveShadow = true; museumGroup.add(pl);
      var cap = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 1.0), capM);
      cap.position.set(px, MUSEUM_Y+1.31, pz); museumGroup.add(cap);
      var lbl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.03), lblM);
      lbl.position.set(px, MUSEUM_Y+1.05, pz - 0.44); museumGroup.add(lbl);
      MUSEUM_SLOTS.push({x:px, y:MUSEUM_Y+1.4, z:pz, front:r===0});
    }
  }
  var types = [];
  for(var t in save.museum){
    for(var i=0;i<Math.min(save.museum[t],6);i++) types.push(t);
  }
  types.sort(function(a,b){ return exhibitValue(b) - exhibitValue(a); });
  var order = MUSEUM_SLOTS.slice().sort(function(a,b){ return (b.front?1:0)-(a.front?1:0); });
  var n = Math.min(types.length, order.length);
  for(var j=0;j<n;j++){
    var sl = order[j];
    var it = makeItemMesh(types[j]);
    it.scale.setScalar(0.8);
    var bb = new THREE.Box3().setFromObject(it);
    it.position.set(sl.x, sl.y - bb.min.y, sl.z);
    museumGroup.add(it);
  }
  if(save.skeleton){
    var sk = buildSkeleton();
    sk.position.set(MUSEUM_CX + 6.4, MUSEUM_Y, MUSEUM_CZ + 4.4);
    sk.rotation.y = -0.6;
    museumGroup.add(sk);
  }
  var e = museumEcon();
  buildMuseumWalkers(clamp(Math.round(e.visitors/7), 0, 4));
}

/* ================= الحفارة ================= */
var diggerMesh = null;
function refreshDigger(){
  if(save.tool >= 5 && !diggerMesh){
    var g = new THREE.Group();
    var yellow = stdM({color:0xe8b32a});
    var dark = stdM({color:0x3b3b3b});
    var body = new THREE.Mesh(new THREE.BoxGeometry(1.0,0.55,0.9), yellow); body.position.y=0.45; g.add(body);
    var cab = new THREE.Mesh(new THREE.BoxGeometry(0.45,0.45,0.55), stdM({color:0x8ecae6}));
    cab.position.set(0,0.95,0.05); g.add(cab);
    var arm = new THREE.Mesh(new THREE.BoxGeometry(0.18,0.18,1.1), yellow); arm.position.set(0,0.5,-0.8); g.add(arm);
    var bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.35,0.7,8), dark);
    bucket.rotation.z = Math.PI/2; bucket.position.set(0,0.2,-1.35); g.add(bucket);
    for(var i=0;i<4;i++){
      var w = new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.22,0.14,8), dark);
      w.rotation.z = Math.PI/2; w.position.set((i%2?1:-1)*0.5, 0.22, (i<2?-0.3:0.3)); g.add(w);
    }
    g.position.set(0.95, 0, -0.2);
    g.scale.setScalar(0.9);
    P.group.add(g);
    diggerMesh = g;
  } else if(save.tool < 5 && diggerMesh){
    P.group.remove(diggerMesh); diggerMesh = null;
  }
}
refreshMuseum();
refreshShopRoom();
refreshDigger();
__G.modeNow = function(){ return mode; };
__G.fovNow = function(v){ camera.fov = v; camera.updateProjectionMatrix(); };
__G.camNow = function(){ return [camera.position.x,camera.position.y,camera.position.z,camera.fov]; };
__G.pyr = pyr; __G.spring = spring; __G.mapT = mapT; __G.puz = puz;
__G.ship = ship; __G.oil = oil; __G.triggerOil = triggerOil;
__G.openAct = function(){ if(actFn) actFn(); };
__G.hasAct = function(){ return !$('actBtn').classList.contains('hidden'); };
__G.triggerSpring = triggerSpring; __G.startMap = startMap; __G.openPuzzle = openPuzzle;
__G.refreshMuseum = refreshMuseum; __G.refreshShop = refreshShop; __G.refreshDigger = refreshDigger;

/* ================= عضم الديناصور ================= */
function removeAndRespawn(it){
  setTimeout(function(){
    var idx = items.indexOf(it);
    if(idx>=0) items.splice(idx,1);
    respawnOne();
  }, 6000);
}
function boneFound(it){
  save.bones = (save.bones||0)+1;
  addCoins(it.value);
  hudDirty = true; saveTimer = 0;
  sfx('treasure');
  floatText('عظمة ' + Math.min(save.bones,6) + '/6', it.x, it.mesh.position.y+0.7, it.z);
  if(save.bones >= 6 && !save.skeleton){
    save.skeleton = 1;
    refreshMuseum();
    toast('🦴 كمّلت هيكل الديناصور! اتحط في المتحف', 3600);
    sfx('win');
    addCoins(500);
  } else {
    toast('🦴 عظمة ديناصور! (' + Math.min(save.bones,6) + '/6)', 2400);
  }
  chProgress();
  removeAndRespawn(it);
}
function buildSkeleton(){
  var g = new THREE.Group();
  var bone = stdM({color:0xf2ecd8});
  // عمود فقري أفقي
  var spine = new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.13,2.8,6), bone);
  spine.rotation.x = Math.PI/2; spine.position.set(0,1.9,0); g.add(spine);
  // ضلوع
  for(var i=0;i<6;i++){
    var rib = new THREE.Mesh(new THREE.TorusGeometry(0.5-i*0.03, 0.06, 4, 10, Math.PI), bone);
    rib.rotation.z = Math.PI;
    rib.position.set(0, 1.9, -1.0+i*0.38);
    g.add(rib);
  }
  // رقبة + جمجمة
  var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.1,1.2,6), bone);
  neck.position.set(0,2.4,-1.8); neck.rotation.x = 0.7; g.add(neck);
  var skull = new THREE.Mesh(new THREE.BoxGeometry(0.4,0.36,0.75), bone);
  skull.position.set(0,2.9,-2.5); g.add(skull);
  var jaw = new THREE.Mesh(new THREE.BoxGeometry(0.3,0.12,0.55), bone);
  jaw.position.set(0,2.68,-2.6); g.add(jaw);
  // ديل
  var tail = new THREE.Mesh(new THREE.CylinderGeometry(0.11,0.04,2.4,6), bone);
  tail.position.set(0,1.7,1.9); tail.rotation.x = -0.55; g.add(tail);
  // رجلين
  for(var l=0;l<4;l++){
    var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.09,1.8,6), bone);
    leg.position.set((l%2?1:-1)*0.6, 0.9, (l<2?-0.7:0.7));
    g.add(leg);
    var foot = new THREE.Mesh(new THREE.BoxGeometry(0.24,0.14,0.4), bone);
    foot.position.set((l%2?1:-1)*0.6, 0.07, (l<2?-0.7:0.7)); g.add(foot);
  }
  return g;
}

/* ================= التابوت والمومياء ================= */
function spawnMummy(x,z){
  var g = new THREE.Group();
  var band = stdM({color:0xd9d2bc});
  var body = new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.32,1.5,7), band); body.position.y=0.75; g.add(body);
  var head = new THREE.Mesh(new THREE.SphereGeometry(0.22,7,6), band); head.position.y=1.65; g.add(head);
  var eye1 = new THREE.Mesh(new THREE.BoxGeometry(0.07,0.07,0.05), new THREE.MeshBasicMaterial({color:0x101010}));
  eye1.position.set(0.08,1.7,0.2); g.add(eye1);
  var eye2 = eye1.clone(); eye2.position.x = -0.08; g.add(eye2);
  g.position.set(x, heightAt(x,z), z);
  g.scale.setScalar(0.01);
  scene.add(g);
  var t0 = performance.now();
  var anim = setInterval(function(){
    var k = (performance.now()-t0)/2400;
    if(k > 1){ clearInterval(anim); scene.remove(g); return; }
    var sc = k < 0.25 ? k/0.25 : (k > 0.7 ? Math.max(0,(1-k)/0.3) : 1);
    g.scale.setScalar(Math.max(0.01,sc));
    g.position.y = heightAt(x,z) + Math.sin(k*10)*0.1;
  }, 40);
}
function coffinRoll(it){
  var r = Math.random();
  var px = it.x, py = it.mesh.position.y, pz = it.z;
  if(r < 0.45){
    var g = rndi(220,480);
    addCoins(g);
    floatText('+'+g+' 🪙', px, py+0.7, pz);
    toast('التابوت مليان دهب! +'+g+' 🪙', 2600);
    sfx('win');
  } else if(r < 0.72){
    save.gem = (save.gem||0)+3;
    toast('جواهر جوه التابوت! +3 💎', 2600);
    sfx('win');
  } else if(r < 0.9){
    toast('التابوت فاضي… مفيش غير تراب', 2400);
    sfx('bad');
  } else {
    var lost = Math.round(save.coins*0.1);
    save.coins -= lost;
    hudDirty = true;
    spawnMummy(px, pz);
    toast(lost>0 ? ('مومياء طلعت! خدت '+lost+' 🪙') : 'مومياء طلعت! اجرى', 2800);
    sfx('bad');
    flashDanger();
  }
  chProgress();
  removeAndRespawn(it);
}

/* ================= السفينة الغرقانة ================= */
var ship = {x:0,z:0,depth:14, group:null, exposed:false, opened:false, hatch:null};
function buildShip(){
  for(var tryI=0; tryI<12; tryI++){
    var a = rnd(0,TAU), r = rnd(22,36);
    ship.x = clamp(Math.cos(a)*r, -38, 38);
    ship.z = clamp(Math.sin(a)*r, -38, 38);
    if(Math.hypot(ship.x-18, ship.z+16) > 20) break;
  }
  ship.depth = 13 + Math.random()*3;
  var g = new THREE.Group();
  var wood = stdM({color:0x8a5f34});
  var wood2 = stdM({color:0x6b4523});
  var hull = new THREE.Mesh(new THREE.BoxGeometry(3.2,1.6,7.0), wood);
  hull.position.y = 0.8; g.add(hull);
  var bow = new THREE.Mesh(new THREE.ConeGeometry(1.7,2.4,4), wood2);
  bow.rotation.x = -Math.PI/2; bow.rotation.y = Math.PI/4; bow.position.set(0,0.8,-4.4); g.add(bow);
  var deck = new THREE.Mesh(new THREE.BoxGeometry(3.0,0.2,6.6), wood2);
  deck.position.y = 1.65; g.add(deck);
  var mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.16,5.2,6), wood2);
  mast.position.set(0,4.0,0.6); mast.rotation.z = 0.12; g.add(mast);
  var sg = new THREE.Shape();
  sg.moveTo(0,0); sg.lineTo(0,3.3); sg.lineTo(1.85,0.55); sg.lineTo(0,0);
  var sail = new THREE.Mesh(new THREE.ShapeGeometry(sg),
    stdM({color:0xe8e0c8, side:THREE.DoubleSide, roughness:0.92}));
  sail.position.set(0.04, 2.35, 0.62); sail.rotation.y = 0.06; g.add(sail);
  // رملة حوالين البدن عشان تبان مدفونة مش طايرة
  var bed = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 6.4, 1.5, 9),
    stdM({color:0xd9b184, roughness:1, flatShading:true}));
  bed.position.y = -0.5; g.add(bed);
  var hatch = new THREE.Mesh(new THREE.BoxGeometry(1.1,0.16,1.1), M.gold);
  hatch.position.set(0,1.8,1.6); g.add(hatch);
  g.position.set(ship.x, -ship.depth, ship.z);
  g.rotation.y = Math.random()*TAU;
  scene.add(g);
  ship.group = g;
  ship.hatch = hatch;
}
buildShip();
function updateShip(dt){
  if(!ship.exposed){
    if(heightAt(ship.x, ship.z) <= -ship.depth + 1.6){
      ship.exposed = true;
      toast('⛵ لقيت سفينة غرقانة في الرمل!', 3000);
      sfx('treasure');
    }
    return;
  }
  var sy = heightAt(ship.x, ship.z) - 1.35;
  ship.group.position.y += (sy - ship.group.position.y) * Math.min(1, dt*4);
  if(ship.opened) return;
  var d = Math.hypot(player.pos.x-ship.x, player.pos.z-ship.z);
  if(d < 5.5){
    showAct('افتح صندوق السفينة ⛵', function(){
      ship.opened = true;
      save.ship = (save.ship||0)+1;
      ship.hatch.material = stdM({color:0x2b1b0a});
      var bx = ship.x, bz = ship.z;
      for(var i=0;i<6;i++){
        var aa = rnd(0,TAU);
        spawnCoin(bx+Math.cos(aa)*1.6, -ship.depth+2.2, bz+Math.sin(aa)*1.6, rndi(80,220));
      }
      spawnItem(bx+1.2, bz+1.2, ship.depth-2, 'map');
      spawnItem(bx-1.4, bz+0.8, ship.depth-2, 'tablet');
      sfx('win');
      toast('⛵ جوه السفينة كنز وسر… خدت خريطة!', 3400);
      persist();
    });
  }
}

/* ================= بئر البترول ================= */
var oil = {found:false, x:0, z:0, group:null};
function triggerOil(){
  oil.found = true;
  oil.x = player.pos.x; oil.z = player.pos.z;
  save.oil = {found:true, lastDay: dayKey()};
  var g = new THREE.Group();
  var steel = stdM({color:0x6b6b6b});
  for(var i=0;i<4;i++){
    var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,5.2,5), steel);
    leg.position.set((i%2?1:-1)*0.8, 2.6, (i<2?-1:1)*0.8);
    leg.rotation.z = (i%2?1:-1)*0.16; leg.rotation.x = (i<2?1:-1)*0.16;
    g.add(leg);
  }
  var top = new THREE.Mesh(new THREE.BoxGeometry(1.5,0.25,1.5), steel); top.position.y=5.2; g.add(top);
  var pump = new THREE.Mesh(new THREE.BoxGeometry(0.5,0.5,1.4), stdM({color:0x3b3b3b}));
  pump.position.set(0,5.6,0.3); g.add(pump);
  var barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45,0.45,0.9,10), stdM({color:0x2a2a2a}));
  barrel.position.set(1.6,0.45,1.2); g.add(barrel);
  g.position.set(oil.x, baseAt(oil.x,oil.z), oil.z);
  scene.add(g);
  oil.group = g;
  sfx('win');
  toast('🛢️ لاقيت بئر بترول! هيدفعلك فلوس كل يوم', 3600);
  persist();
}
function payOil(){
  if(!save.oil || !save.oil.found) return;
  var today = dayKey();
  if(save.oil.lastDay === today) return;
  var d1 = new Date(save.oil.lastDay + 'T00:00:00'), d2 = new Date(today + 'T00:00:00');
  var days = Math.max(1, Math.min(7, Math.round((d2-d1)/86400000) || 1));
  var money = 300*days;
  addCoins(money);
  save.oil.lastDay = today;
  hudDirty = true; saveTimer = 0;
  setTimeout(function(){ toast('🛢️ بئر البترول دفعلك ' + money + ' 🪙', 3400); sfx('win'); }, 2600);
}
__G.ship = ship; __G.oil = oil; __G.triggerOil = triggerOil; __G.coffinRoll = coffinRoll; __G.spawnItem = spawnItem;
__G.cam = function(px,py,pz,tx,ty,tz){ __G.freeze = true; camera.position.set(px,py,pz); camera.lookAt(tx,ty,tz); };
__G.museumGroup = museumGroup; __G.scene = scene;

/* ================= المرحلة 2: المدينة ================= */
var mode = 'desert';
var CITY_Y = -320;
var cityGroup = new THREE.Group();
cityGroup.visible = false;
scene.add(cityGroup);
var cityBuilt = false;
var skyDomeRef = null;
var cityRef = {};

function snapCam(){
  var gy = (mode === 'city') ? CITY_Y : heightAt(player.pos.x, player.pos.z);
  camera.position.set(player.pos.x - Math.sin(player.facing)*7.2, gy + 5.2, player.pos.z - Math.cos(player.facing)*7.2);
  camera.lookAt(player.pos.x, gy + 1.05, player.pos.z);
}
function cityBox(w,h,d,color,x,y,z,parent){
  var m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), stdM({color:color}));
  m.position.set(x,y,z);
  (parent||cityGroup).add(m);
  return m;
}
function makeFacadeTex(floors, cols, wallCol, bandCol, seed){
  var cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
  var x = cv.getContext('2d');
  var ev = document.createElement('canvas'); ev.width = 256; ev.height = 256;
  var e = ev.getContext('2d');
  e.fillStyle = '#000000'; e.fillRect(0,0,256,256);
  x.fillStyle = wallCol; x.fillRect(0,0,256,256);
  var sd = seed || 7;
  function nr(){ sd = (sd*1103515245 + 12345) & 0x7fffffff; return sd/0x7fffffff; }
  var fh = 256/floors;
  for(var f=0; f<floors; f++){
    var y0 = 256 - (f+1)*fh;
    x.fillStyle = bandCol; x.fillRect(0, y0 + fh*0.78, 256, fh*0.22);
    for(var c=0; c<cols; c++){
      var w = 256/cols, x0 = c*w + w*0.22;
      var ww = w*0.46, wh = fh*0.36, wy = y0 + fh*0.19;
      // إطار الشباك
      x.fillStyle = 'rgba(252,244,226,0.92)';
      x.fillRect(x0-4, wy-4, ww+8, wh+8);
      var lit = nr() < 0.13;
      x.fillStyle = lit ? '#f3cf92' : '#3d4a55';
      x.fillRect(x0, wy, ww, wh);
      if(lit){
        e.fillStyle = '#ffc27a';
        e.fillRect(x0+1, wy+1, ww-2, wh-2);
      }
      x.fillStyle = 'rgba(255,255,255,0.16)';
      x.fillRect(x0, wy, ww, wh*0.16);
      x.fillStyle = 'rgba(240,232,214,0.5)';
      x.fillRect(x0, wy + wh*0.5, ww, 1.6);
      x.fillRect(x0 + ww*0.5 - 0.8, wy, 1.6, wh);
      x.fillStyle = 'rgba(236,226,206,0.95)';
      x.fillRect(x0-6, wy+wh+3, ww+12, 4.0);
      x.fillStyle = bandCol;
      x.fillRect(x0 - w*0.06, y0 + fh*0.6, w*0.68, fh*0.05);
    }
  }
  var t = new THREE.CanvasTexture(cv);
  if('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  var et = new THREE.CanvasTexture(ev);
  if('colorSpace' in et && THREE.SRGBColorSpace) et.colorSpace = THREE.SRGBColorSpace;
  return {map: t, emi: et};
}
function makeShopBandTex(open){
  var cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  var x = cv.getContext('2d');
  x.fillStyle = open ? '#D9A83E' : '#C79A35'; x.fillRect(0,0,512,128);
  x.fillStyle = '#8C4A32'; x.fillRect(0,108,512,20);
  for(var i=0;i<3;i++){
    var bx = 10 + i*168;
    x.fillStyle = open ? '#5C5852' : '#4C4843';
    x.fillRect(bx, 40, 150, 80);
    if(open){
      x.fillStyle = '#ffe0a0'; x.fillRect(bx+8, 46, 134, 68);
      x.fillStyle = '#b07a3a';
      x.fillRect(bx+18, 62, 40, 50); x.fillRect(bx+92, 62, 40, 50);
    } else {
      for(var l=0;l<9;l++){ x.fillStyle = 'rgba(0,0,0,0.16)'; x.fillRect(bx+4, 44+l*9, 142, 3); }
    }
    x.fillStyle = '#8a4a24'; x.fillRect(bx-4, 8, 158, 30);
    x.fillStyle = '#ffe6b0'; x.font = 'bold 20px system-ui, sans-serif';
    x.textAlign = 'center'; x.direction = 'rtl';
    x.fillText(open ? 'مفتوح' : 'محل', bx+75, 30);
  }
  var t = new THREE.CanvasTexture(cv);
  if('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function mergeGeos(list){
  var vc = 0, ic = 0;
  for(var i=0;i<list.length;i++){ vc += list[i].attributes.position.count; ic += list[i].index ? list[i].index.count : list[i].attributes.position.count; }
  var pos = new Float32Array(vc*3), nor = new Float32Array(vc*3), idx = new Uint16Array(ic);
  var anyCol = false;
  for(var q=0;q<list.length;q++){ if(list[q].attributes.color){ anyCol = true; break; } }
  var col = anyCol ? new Float32Array(vc*3) : null;
  var vo = 0, io = 0;
  for(var j=0;j<list.length;j++){
    var g = list[j], p = g.attributes.position, n = g.attributes.normal;
    pos.set(p.array, vo*3);
    if(n) nor.set(n.array, vo*3);
    if(col){
      var ca = g.attributes.color;
      if(ca){ col.set(ca.array, vo*3); }
      else { for(var cf=0; cf<p.count*3; cf++) col[vo*3+cf] = 1; }
    }
    var ind = g.index ? g.index.array : null;
    if(ind){ for(var k=0;k<ind.length;k++) idx[io++] = ind[k] + vo; }
    else { for(var k2=0;k2<p.count;k2++) idx[io++] = k2 + vo; }
    vo += p.count;
  }
  var out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos,3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor,3));
  out.setIndex(new THREE.BufferAttribute(idx,1));
  if(col) out.setAttribute('color', new THREE.BufferAttribute(col,3));
  return out;
}
function setGeoColor(g, hex){
  var c = new THREE.Color(hex);
  var n = g.attributes.position.count, arr = new Float32Array(n*3);
  for(var i=0;i<n;i++){ arr[i*3]=c.r; arr[i*3+1]=c.g; arr[i*3+2]=c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr,3));
  return g;
}
function frondGeo(len, wid){
  var g = new THREE.PlaneGeometry(wid, len, 2, 8);
  g.rotateX(-Math.PI/2);
  g.translate(0, 0, len/2);
  var p = g.attributes.position;
  for(var i=0;i<p.count;i++){
    var t = p.getZ(i)/len;
    var x = p.getX(i);
    p.setX(i, x*(1 - 0.34*Math.pow(t,2.0)));
    var fold = 0.24*(1 - Math.min(1, Math.abs(x)/(wid*0.5)));
    p.setY(i, fold + 0.62*Math.sin(t*1.30) - 1.35*Math.pow(t,2.35));
  }
  var cBase = new THREE.Color(0x5E8A34), cTip = new THREE.Color(0x9DBE4A);
  var cols = new Float32Array(p.count*3);
  for(var k=0;k<p.count;k++){
    var tt = Math.min(1, Math.max(0, p.getZ(k)/len));
    var f = 0.25 + 0.75*Math.pow(tt,0.7);
    cols[k*3]   = cBase.r + (cTip.r-cBase.r)*f;
    cols[k*3+1] = cBase.g + (cTip.g-cBase.g)*f;
    cols[k*3+2] = cBase.b + (cTip.b-cBase.b)*f;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols,3));
  g.computeVertexNormals();
  return g;
}
var palmTrunkGeo = null, palmCrownGeo = null;
function palmGeos(){
  if(palmTrunkGeo) return;
  var trunk = new THREE.CylinderGeometry(0.34, 0.62, 7.6, 8, 1);
  trunk.translate(0, 3.8, 0);
  setGeoColor(trunk, 0x8A6A45);
  var rings = [];
  for(var r=0;r<6;r++){
    var ring = new THREE.CylinderGeometry(0.40 - r*0.012, 0.46 - r*0.012, 0.20, 8, 1, true);
    ring.translate(0, 0.9 + r*1.24, 0);
    setGeoColor(ring, 0x6E5334);
    rings.push(ring);
  }
  palmTrunkGeo = mergeGeos([trunk].concat(rings));
  var fronds = [];
  // حلقة سفلى شبه أفقية
  var NB = 11;
  for(var i=0;i<NB;i++){
    var lo = frondGeo(3.35 + (i%3)*0.18, 1.42);
    lo.rotateX(-0.52 - (i%2)*0.10);
    lo.rotateY(i * Math.PI*2/NB);
    lo.translate(0, 7.42, 0);
    fronds.push(lo);
  }
  // حلقة وسطى
  var NM = 10;
  for(var j=0;j<NM;j++){
    var mid = frondGeo(3.0 + (j%2)*0.2, 1.30);
    mid.rotateX(-0.88 - (j%2)*0.10);
    mid.rotateY((j + 0.4) * Math.PI*2/NM);
    mid.translate(0, 7.56, 0);
    fronds.push(mid);
  }
  // حلقة عليا شديدة الانحدار
  var NU = 7;
  for(var u=0;u<NU;u++){
    var up = frondGeo(2.5 + (u%3)*0.18, 1.15);
    up.rotateX(-1.18 - (u%2)*0.08);
    up.rotateY((u + 0.2) * Math.PI*2/NU);
    up.translate(0, 7.66, 0);
    fronds.push(up);
  }
  // قلب التاج: سعف قصير واقف يسدّ الفراغ
  for(var v2=0;v2<4;v2++){
    var c2 = frondGeo(1.5, 1.0);
    c2.rotateX(-1.32 + (v2%2)*0.10);
    c2.rotateY(v2 * Math.PI/2);
    c2.translate(0, 7.7, 0);
    fronds.push(c2);
  }
  for(var sk2=0; sk2<10; sk2++){
    var sk = new THREE.PlaneGeometry(0.34, 1.75, 1, 2);
    sk.rotateX(-Math.PI/2);
    sk.translate(0, 0, 0.85);
    var sp2 = sk.attributes.position;
    for(var q2=0; q2<sp2.count; q2++){
      var tq = sp2.getZ(q2)/1.75;
      sp2.setY(q2, -1.55*tq);
      sp2.setX(q2, sp2.getX(q2)*(1-0.35*tq));
    }
    sk.rotateX(-1.15 + (sk2%2)*0.06);
    sk.rotateY(sk2 * Math.PI*2/10);
    sk.translate(0, 7.35, 0);
    sk.computeVertexNormals();
    setGeoColor(sk, 0x6E5334);
    fronds.push(sk);
  }
  var core = new THREE.IcosahedronGeometry(0.62, 0);
  core.scale(1, 0.7, 1); core.translate(0, 7.35, 0);
  setGeoColor(core, 0x4A3A22);
  fronds.push(core);
  palmCrownGeo = mergeGeos(fronds);
}
function makePalm(px, pz, seed){
  // نخلة: جذع سميك بحلقات + 9 سعف عريض مايل
  palmGeos();
  var g = new THREE.Group();
  var sd = seed || 0;
  var lean = ((sd%5) - 2) * 0.02;
  var trunk = new THREE.Mesh(palmTrunkGeo, stdM({color:0xffffff, vertexColors:true, roughness:0.95}));
  trunk.rotation.z = lean;
  g.add(trunk);
  var crown = new THREE.Mesh(palmCrownGeo, stdM({color:0xffffff, vertexColors:true, roughness:0.82, side:THREE.DoubleSide, emissive:0x2f4a1a, emissiveIntensity:0.22}));
  crown.position.x = -lean * 7.6;
  crown.rotation.y = sd * 0.9;
  g.add(crown);
  var sc = 1.30 + (sd%6)*0.15;
  g.scale.set(sc, sc, sc);
  g.position.set(px, 0, pz);
  cityGroup.add(g);
  return g;
}
function buildCity(){
  if(cityBuilt) return;
  cityBuilt = true;
  var SAND = 0xbfae95, ROAD = 0x73777B, KERB = 0xC9B596, BAND = 0xC4713F;
  var g = new THREE.PlaneGeometry(600,600); g.rotateX(-Math.PI/2);
  cityGroup.add(new THREE.Mesh(g, stdM({color:SAND})));
  // شارع ضيق بين رصيفين، من غير جزيرة خضراء
  cityBox(9.6, 0.08, 300, ROAD, 0, 0.04, -30);
  cityBox(0.5, 0.2, 300, KERB, 0, 0.1, -30);
  [-6.45, 6.45].forEach(function(px){
    cityBox(4.4, 0.26, 300, KERB, px + (px<0?-0.7:0.7), 0.13, -30);
    cityBox(0.16, 0.30, 300, 0xE3D2B4, px + (px<0?1.5:-1.5), 0.15, -30);
  });
  for(var i=0;i<40;i++){
    cityBox(0.18, 0.02, 2.2, 0xe8e4d8, -2.4, 0.09, -70 + i*5.2);
    cityBox(0.18, 0.02, 2.2, 0xe8e4d8,  2.4, 0.09, -70 + i*5.2);
  }
  var facA = makeFacadeTex(5, 4, '#E8DCC8', '#C4713F', 91);
  var facB = makeFacadeTex(5, 4, '#DFD2BC', '#B85F33', 37);
  var bandOpen = makeShopBandTex(true), bandShut = makeShopBandTex(false);
  var bandMats = [new THREE.MeshStandardMaterial({map: bandOpen, roughness:0.9}),
                  new THREE.MeshStandardMaterial({map: bandShut, roughness:0.9})];
  var SHOP_OCHRE = 0xD9A83E, SHOP_BASE = 0x8C4A32, SHUT = 0x5C5852, AWN = 0xB4482F;
  var shopMat = stdM({color:0xffffff, vertexColors:true, roughness:0.9});
  function shopRow(px, pz, w, d, faceDir){
    var xf = px + faceDir*(w/2 + 0.07);
    var z0 = pz - d/2 + 0.4;
    var n = Math.max(1, Math.round(d/4.2));
    var uz = (d - 0.8)/n;
    var parts = [];
    function pbox(bw,bh,bd, col, bx,by,bz, rz){
      var b = new THREE.BoxGeometry(bw,bh,bd);
      if(rz) b.rotateZ(rz);
      b.translate(bx,by,bz);
      setGeoColor(b, col);
      parts.push(b);
    }
    for(var i2=0;i2<n;i2++){
      var cz2 = z0 + uz*(i2+0.5);
      pbox(0.10, 3.1, uz-0.14, SHOP_OCHRE, xf, 1.55, cz2, 0);
      pbox(0.12, 0.55, uz-0.14, SHOP_BASE, xf + faceDir*0.02, 0.28, cz2, 0);
      pbox(0.14, 2.0, uz-0.95, SHUT, xf + faceDir*0.06, 1.20, cz2, 0);
      pbox(0.62, 0.20, uz-0.28, AWN, xf + faceDir*0.34, 2.52, cz2, -faceDir*0.34);
      pbox(0.60, 0.06, uz-0.30, 0x8C3524, xf + faceDir*0.36, 2.40, cz2, -faceDir*0.34);
      pbox(0.09, 0.46, uz-0.55, 0xE8DCC8, xf + faceDir*0.05, 2.92, cz2, 0);
    }
    var merged = mergeGeos(parts);
    var mm = new THREE.Mesh(merged, shopMat);
    mm.castShadow = true; mm.receiveShadow = true;
    cityGroup.add(mm);
  }
  var balcMat = stdM({color:0xffffff, vertexColors:true, roughness:0.9});
  var detailParts = [];
  function dbox(bw,bh,bd, col, bx,by,bz){
    var b = new THREE.BoxGeometry(bw,bh,bd);
    b.translate(bx,by,bz); setGeoColor(b, col); detailParts.push(b);
  }
  function balconyRow(px, pz, w, d, h, faceDir){
    var fx = px + faceDir*(w/2 + 0.02);
    var parts = detailParts;
    var pb = dbox;
    var floors = Math.max(2, Math.round(h/3.1));
    for(var f=1; f<floors; f++){
      var y = 1.0 + f*(h/floors)*0.92;
      for(var k=0;k<2;k++){
        var z = pz - d*0.24 + k*d*0.48;
        var ow = 2.35, oh = 2.25;
        pb(0.06, oh, ow, 0x3A2E24, fx - faceDir*0.02, y, z);
        pb(0.40, oh, 0.12, 0xB9AA90, fx - faceDir*0.22, y, z - ow/2);
        pb(0.40, oh, 0.12, 0xB9AA90, fx - faceDir*0.22, y, z + ow/2);
        pb(0.40, 0.10, ow, 0xE4D6BC, fx - faceDir*0.22, y - oh/2 + 0.06, z);
        pb(0.40, 0.10, ow, 0xC2B49A, fx - faceDir*0.22, y + oh/2 - 0.05, z);
        pb(0.07, 0.08, ow-0.10, 0x8C8C86, fx + faceDir*0.02, y - 0.30, z);
        pb(0.07, 0.06, ow-0.10, 0x8C8C86, fx + faceDir*0.02, y - oh/2 + 0.14, z);
        for(var bb=0; bb<6; bb++){
          pb(0.05, 0.80, 0.045, 0x9A9A93, fx + faceDir*0.02, y - 0.70, z - (ow-0.20)*0.42 + bb*((ow-0.20)*0.84/5));
        }
      }
    }
  }
  function block(px, pz, w, d, h, tex, bandIdx){
    var tm = tex.map.clone(), te = tex.emi.clone();
    tm.needsUpdate = true; te.needsUpdate = true;
    tm.wrapS = tm.wrapT = THREE.RepeatWrapping;
    te.wrapS = te.wrapT = THREE.RepeatWrapping;
    tm.repeat.set(Math.max(1, Math.round(w/12)), Math.max(1, Math.round(h/16)));
    te.repeat.copy(tm.repeat);
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({map: tm, emissiveMap: te,
        emissive: 0xffffff, emissiveIntensity: 0.9, roughness:0.9}));
    m.position.set(px, h/2, pz); cityGroup.add(m);
    // الدور الأرضي: محلات بشيش وسندرة
    shopRow(px, pz, w, d, px < 0 ? 1 : -1);
    balconyRow(px, pz, w, d, h, px < 0 ? 1 : -1);
    dbox(w+1.0, 0.24, d+1.0, 0xE8DCC8, px, h+0.10, pz);
    dbox(w+0.6, 0.55, d+0.6, 0xDFD2BC, px, h+0.50, pz);
    dbox(w+0.62, 0.16, d+0.62, BAND, px, h+0.80, pz);
    dbox(w+0.6, 0.7, 0.35, BAND, px, h+0.30, pz + d/2);
    return m;
  }
  for(var b=0;b<9;b++){
    block(-13.5, -90 + b*30, 12, 14, 16, facA, b);
    block( 13.5, -90 + b*30, 12, 14, 14, facB, b+1);
  }
  var mine = block(13.5, 4, 13, 15, 17, facA, 0);
  cityRef.mine = mine;
  // باب العمارة: إطار + ضلفة بمقاس باب حقيقي + أكرة + رقم
  cityBox(1.9, 2.9, 0.5, 0xb9a98c, 13.5, 1.45, 11.55);      // إطار حجرى
  cityBox(1.3, 2.25, 0.34, 0x6d4726, 13.5, 1.13, 11.72);    // الضلفة
  cityBox(0.07, 1.9, 0.06, 0x8a6440, 13.0, 1.15, 11.9);     // عصب الضلفة
  cityBox(0.26, 0.05, 0.05, 0xc8a44a, 14.02, 1.08, 11.92);  // أكرة
  cityBox(0.34, 0.3, 0.05, 0xf1e9d6, 13.5, 2.62, 11.86);    // لوحة الرقم
  var numCv = document.createElement('canvas'); numCv.width = numCv.height = 64;
  var nc = numCv.getContext('2d');
  nc.fillStyle = '#f1e9d6'; nc.fillRect(0,0,64,64);
  nc.fillStyle = '#3a2a12'; nc.font = 'bold 38px sans-serif';
  nc.textAlign = 'center'; nc.textBaseline = 'middle';
  nc.fillText('١٢', 32, 35);
  var numT = new THREE.CanvasTexture(numCv);
  var numM = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.26),
    new THREE.MeshBasicMaterial({map: numT}));
  numM.position.set(13.5, 2.62, 11.895);
  cityGroup.add(numM);
  cityBox(0.9, 0.16, 0.5, 0xd8c7a4, 13.5, 2.78, 11.7);      // عتب
  cityBox(3.0, 0.5, 1.4, BAND, 13.5, 3.1, 11.7);
  if(detailParts.length){
    var dm = new THREE.Mesh(mergeGeos(detailParts), balcMat);
    dm.castShadow = true; dm.receiveShadow = true;
    cityGroup.add(dm);
  }
  for(var t2=0;t2<9;t2++){
    var pzl = -60 + t2*15;
    if(Math.abs(pzl - 24) < 12) continue;
    if(Math.abs(pzl + 1.6) > 9) makePalm(-6.9, pzl, t2*3 + 1);
    var pz2 = -52 + t2*15;
    if((pz2 < -26 || pz2 > 22) && Math.abs(pz2 + 1.6) > 12) makePalm(6.9, pz2, t2*5 + 2);
  }
  var planterParts = [];
  for(var pi=0; pi<11; pi++){
    var pz3 = 18 - pi*8.5;
    [-5.9, 5.9].forEach(function(px3){
      var pb = new THREE.BoxGeometry(0.85, 0.46, 0.85);
      pb.translate(px3, 0.23, pz3); setGeoColor(pb, 0xC9B596); planterParts.push(pb);
      for(var fq=0; fq<3; fq++){
        var s2 = new THREE.SphereGeometry(0.30 + fq*0.05, 6, 5);
        s2.translate(px3 + (fq-1)*0.20, 0.62 + fq*0.07, pz3 + ((fq%2)?0.15:-0.15));
        setGeoColor(s2, fq%2 ? 0x5E8A34 : 0x6F9E3E); planterParts.push(s2);
      }
    });
  }
  var pm = new THREE.Mesh(mergeGeos(planterParts), stdM({color:0xffffff, vertexColors:true, roughness:0.9}));
  pm.castShadow = true; pm.receiveShadow = true;
  cityGroup.add(pm);
  var carCols = [0x9E4A42, 0x6F8EA8, 0xD8CBB0, 0x47604C];
  for(var ci=0; ci<4; ci++){
    var cg = new THREE.Group();
    var cc = carCols[ci];
    var glass = stdM({color:0x2A3138, roughness:0.35, metalness:0.2});
    var bodyM = stdM({color:cc, roughness:0.55});
    var bd = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.56, 4.05), bodyM);
    bd.position.set(0, 0.60, 0); cg.add(bd);
    var nose = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.40, 0.75), bodyM);
    nose.position.set(0, 0.60, 2.12); cg.add(nose);
    var skirt = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.22, 3.6), stdM({color:0x2a2a2a, roughness:0.9}));
    skirt.position.set(0, 0.34, 0); cg.add(skirt);
    var cab = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.52, 2.05), bodyM);
    cab.position.set(0, 1.05, -0.12); cg.add(cab);
    var roof = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.08, 1.85), bodyM);
    roof.position.set(0, 1.33, -0.12); cg.add(roof);
    var gw = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.34, 1.72), glass);
    gw.position.set(0, 1.09, -0.12); cg.add(gw);
    var fw = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.30, 0.10), glass);
    fw.position.set(0, 1.07, 0.92); fw.rotation.x = -0.28; cg.add(fw);
    var rw = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.30, 0.10), glass);
    rw.position.set(0, 1.07, -1.12); rw.rotation.x = 0.24; cg.add(rw);
    var hubM = stdM({color:0xA8AEB4, roughness:0.4, metalness:0.5});
    for(var wi=0; wi<4; wi++){
      var wx = (wi%2?0.90:-0.90), wz = (wi<2?1.32:-1.32);
      var wh2 = new THREE.Mesh(new THREE.CylinderGeometry(0.33,0.33,0.24,12), stdM({color:0x1b1b1b, roughness:0.9}));
      wh2.rotation.z = Math.PI/2; wh2.position.set(wx, 0.33, wz); cg.add(wh2);
      var hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.14,0.26,8), hubM);
      hub.rotation.z = Math.PI/2; hub.position.set(wx, 0.33, wz); cg.add(hub);
    }
    cg.position.set(4.75, 0, 6 - ci*13.5);
    cg.rotation.y = (ci%2) ? Math.PI : 0;
    cityGroup.add(cg);
  }
  var lampM = stdM({color:0xfff0c8, emissive:0xffd98a, emissiveIntensity:0.9, roughness:0.4});
  for(var l=0;l<8;l++){
    [-7.2, 7.2].forEach(function(sg){
      var lz = -56 + l*18;
      var sx = sg>0 ? 5.5 : -5.5;
      cityBox(0.16, 5.4, 0.16, 0x8c8c86, sx, 2.7, lz);
      cityBox(1.0, 0.14, 0.28, 0xd8d2c2, sx + (sg>0?-0.45:0.45), 5.4, lz);
      var lm = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.26), lampM);
      lm.position.set(sx + (sg>0?-0.92:0.92), 5.32, lz);
      cityGroup.add(lm);
    });
  }
  var shop = new THREE.Group();
  cityBox(10,5,8, 0x2b4a8a, 0,2.5,0, shop);
  cityBox(10.6,1.0,8.6, 0x1a2f5a, 0,5.2,0, shop);
  cityBox(4.4,1.4,0.3, 0xffd24a, 0,3.9,4.1, shop);
  shop.position.set(26, 0, -18); cityGroup.add(shop); cityRef.shop = shop;
  var mus = new THREE.Group();
  cityBox(12,4.5,9, 0xf5ecd8, 0,2.25,0, mus);
  cityBox(13,0.6,10, 0xd8c5a0, 0,4.8,0, mus);
  mus.position.set(26, 0, -42); cityGroup.add(mus); cityRef.museum = mus;
  var car = new THREE.Group();
  cityBox(1.9,0.65,4.0, 0xc0392b, 0,0.72,0, car);
  cityBox(1.7,0.55,1.9, 0x8a1a10, 0,1.28,-0.2, car);
  for(var w=0;w<4;w++){
    var wh = new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.32,10), stdM({color:0x1a1a1a}));
    wh.rotation.z = Math.PI/2;
    wh.position.set((w%2?1:-1)*0.95, 0.42, (w<2?-1.25:1.25));
    car.add(wh);
  }
  var csh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4.4),
    new THREE.MeshBasicMaterial({color:0x3a2f22, transparent:true, opacity:0.32, depthWrite:false}));
  csh.rotation.x = -Math.PI/2; csh.position.y = 0.09;
  car.add(csh);
  car.position.set(8.2, 0.26, 4.5);
  car.rotation.y = 0.06;
  cityGroup.add(car); cityRef.car = car;
  cityRef.exit = cityBox(4,0.15,4, 0xffd24a, 0, 0.08, 26);
  cityGroup.position.y = CITY_Y;
}

/* ================= شقة سيف (الدور الثالث) ================= */
var FLAT_Y = CITY_Y + 6.8;
var flatBuilt = false;
var flatGroup = new THREE.Group();
flatGroup.visible = false;
scene.add(flatGroup);
var FLAT_CX = 11.4, FLAT_CZ = -3.8;   // edge of the balcony on the facade at x=7.0

function buildFlat(){
  if(flatBuilt) return;
  flatBuilt = true;
  var wallM = stdM({color:0xefe3c8, roughness:0.95});
  var floorM = stdM({color:0xd6c7ac, roughness:0.7});
  var woodM = stdM({color:0x8a6440, roughness:0.85});
  var darkM = stdM({color:0x5c4530, roughness:0.85});
  var clothM = stdM({color:0xb8b0a0, roughness:0.95});
  var railM = stdM({color:0x4a4a46, roughness:0.6});
  function bx(w,h,d,mat,x,y,z){
    var m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);
    m.position.set(x,y,z); flatGroup.add(m); return m;
  }
  // أرضية وسقف: الشقة 4.4 في عمق الشارع × 6.4 بطول الشارع
  bx(4.4, 0.14, 9.6, floorM, 0, -0.07, 1.6);
  bx(4.4, 0.14, 9.6, stdM({color:0xf4eee0, roughness:0.95, emissive:0xf0e2c6, emissiveIntensity:0.28}), 0, 2.86, 1.6);
  // حيطة ورا (ناحية جوه العمارة) وحيطتين على الجانبين
  bx(0.2, 2.9, 6.6, wallM,  2.2, 1.45, 0);
  // حيطة بين الصالة والأوضة، فيها فتحة باب
  bx(1.5, 2.9, 0.2, wallM, -1.65, 1.45, 3.2);
  bx(2.4, 2.9, 0.2, wallM,  1.20, 1.45, 3.2);
  bx(1.3, 0.72, 0.2, wallM, -0.35, 2.54, 3.2);
  // إطار الباب الخشب
  bx(0.10, 2.20, 0.26, woodM, -0.92, 1.10, 3.2);
  bx(0.10, 2.20, 0.26, woodM,  0.32, 1.10, 3.2);
  bx(1.34, 0.12, 0.26, woodM, -0.30, 2.26, 3.2);
  // أوضة تانية: حيطان + نور دافي
  bx(0.2, 2.9, 3.2, wallM,  2.2, 1.45, 4.8);
  bx(0.2, 2.9, 3.2, wallM, -2.2, 1.45, 4.8);
  bx(4.6, 2.9, 0.2, wallM, 0, 1.45, 6.4);
  var backLamp = new THREE.PointLight(0xffdcae, 0.55, 12, 2);
  backLamp.position.set(-0.4, 2.45, 5.2); flatGroup.add(backLamp);
  // سرير صغير + كومودينو، عشان يبان إن فيه أوضة
  bx(1.7, 0.34, 2.0, stdM({color:0x6E5A46, roughness:0.9}), 1.05, 0.24, 5.1);
  bx(1.6, 0.20, 1.9, stdM({color:0xE4DAC6, roughness:0.95}), 1.05, 0.50, 5.1);
  bx(1.5, 0.14, 0.6, stdM({color:0xC9B79A, roughness:0.95}), 1.05, 0.64, 4.45);
  bx(0.44, 0.50, 0.40, woodM, -1.85, 0.25, 5.9);
  bx(0.10, 0.24, 0.10, stdM({color:0xE8DCC8, emissive:0xFFC98A, emissiveIntensity:0.6, roughness:0.6}), -1.85, 0.66, 5.9);
  bx(4.6, 2.9, 0.2, wallM, 0, 1.45, -3.2);
  // حيطة الشرفة فيها فتحة باب 3.4 متر
  bx(0.2, 2.9, 1.5, wallM, -2.2, 1.45,  2.45);
  bx(0.2, 2.9, 1.5, wallM, -2.2, 1.45, -2.45);
  bx(0.2, 0.9, 3.4, wallM, -2.2, 2.45, 0);
  // الشرفة: أرضية بلاط + درابزين كامل (علوي وسفلي وبلاطة قدم)
  var tcv = document.createElement('canvas'); tcv.width = tcv.height = 128;
  var tx2 = tcv.getContext('2d');
  tx2.fillStyle = '#CFC6B4'; tx2.fillRect(0,0,128,128);
  tx2.strokeStyle = 'rgba(150,140,124,0.85)'; tx2.lineWidth = 3;
  for(var ti=0; ti<=4; ti++){
    tx2.beginPath(); tx2.moveTo(ti*32,0); tx2.lineTo(ti*32,128); tx2.stroke();
    tx2.beginPath(); tx2.moveTo(0,ti*32); tx2.lineTo(128,ti*32); tx2.stroke();
  }
  var tileT = new THREE.CanvasTexture(tcv);
  tileT.wrapS = tileT.wrapT = THREE.RepeatWrapping; tileT.repeat.set(2,3);
  if('colorSpace' in tileT && THREE.SRGBColorSpace) tileT.colorSpace = THREE.SRGBColorSpace;
  var tileM = stdM({color:0xffffff, map:tileT, roughness:0.7});
  bx(2.2, 0.14, 4.9, tileM, -3.3, -0.07, -0.75);
  // السور: بلاطة قدم + قضيب سفلي + قضيب علوي + شرائح
  bx(0.10, 0.14, 4.9, railM, -4.4, 0.07, -0.75);
  bx(0.06, 0.05, 4.9, railM, -4.4, 0.32, -0.75);
  bx(0.10, 0.08, 4.96, railM, -4.4, 1.06, -0.75);
  for(var i=0;i<17;i++) bx(0.035, 0.72, 0.035, railM, -4.4, 0.70, -3.12 + i*0.29);
  bx(2.2, 1.06, 0.12, wallM, -3.3, 0.53, 1.66);
  bx(2.26, 0.10, 0.22, stdM({color:0xE9DCC0, roughness:0.9}), -3.3, 1.11, 1.66);
  bx(2.2, 0.10, 0.14, railM, -3.3, 0.07, -3.2);
  bx(2.2, 0.05, 0.06, railM, -3.3, 0.32, -3.2);
  bx(2.2, 0.08, 0.10, railM, -3.3, 1.06, -3.2);
  for(var j3=0;j3<7;j3++) bx(0.035, 0.72, 0.035, railM, -4.25 + j3*0.33, 0.70, -3.2);
  [[-2.62, 1.18], [-4.10, 1.18]].forEach(function(pp){
    bx(0.32, 0.38, 0.32, stdM({color:0xB4633C, roughness:0.9}), pp[0], 0.19, pp[1]);
    bx(0.38, 0.06, 0.38, stdM({color:0xA25732, roughness:0.9}), pp[0], 0.39, pp[1]);
    var fol = [[0, 0.68, 0, 0.20], [-0.11, 0.80, 0.07, 0.15], [0.12, 0.82, -0.06, 0.14], [0.02, 0.94, 0.05, 0.11]];
    for(var fi=0; fi<fol.length; fi++){
      var sh = new THREE.Mesh(new THREE.IcosahedronGeometry(fol[fi][3], 0),
        stdM({color: fi%2 ? 0x5F8C3E : 0x4C7532, roughness:0.95}));
      sh.position.set(pp[0] + fol[fi][0], fol[fi][1], pp[1] + fol[fi][2]);
      sh.rotation.set(fi*0.7, fi*1.3, 0);
      flatGroup.add(sh);
    }
  });
  // إطار الباب اللي بيرجع للشقة + نور دافي من جوه
  bx(0.16, 2.5, 0.12, woodM, -2.2, 1.25,  1.72);
  bx(0.16, 2.5, 0.12, woodM, -2.2, 1.25, -1.72);
  bx(0.16, 0.18, 3.56, woodM, -2.2, 2.44, 0);
  bx(0.09, 2.2, 0.95, woodM, -2.06, 1.10, 1.15);
  var doorLamp = new THREE.PointLight(0xffc98a, 0.75, 9, 2);
  doorLamp.position.set(-1.2, 2.05, 0.2); flatGroup.add(doorLamp);
  var outLamp = new THREE.PointLight(0xffbe7c, 1.35, 8, 2);
  outLamp.position.set(-2.9, 1.85, 0.1); flatGroup.add(outLamp);
  // صالة صغيرة: كنبة + طربيزة + تليفزيون + سجادة
  var sofaM = stdM({color:0x6C7A86, roughness:0.95});
  bx(1.95, 0.36, 0.80, sofaM, 0.55, 0.30, -2.45);
  bx(1.95, 0.52, 0.20, sofaM, 0.55, 0.66, -2.85);
  bx(0.20, 0.48, 0.80, sofaM, -0.42, 0.46, -2.45);
  bx(0.20, 0.48, 0.80, sofaM, 1.52, 0.46, -2.45);
  bx(0.42, 0.16, 0.42, stdM({color:0xC7B58E, roughness:0.95}), 0.10, 0.55, -2.62);
  bx(0.42, 0.16, 0.42, stdM({color:0xB9A277, roughness:0.95}), 1.00, 0.55, -2.62);
  // طربيزة واطية
  bx(1.05, 0.09, 0.58, woodM, 0.55, 0.40, -1.35);
  bx(0.08, 0.36, 0.08, darkM, 0.10, 0.18, -1.10);
  bx(0.08, 0.36, 0.08, darkM, 1.00, 0.18, -1.10);
  bx(0.08, 0.36, 0.08, darkM, 0.10, 0.18, -1.60);
  bx(0.08, 0.36, 0.08, darkM, 1.00, 0.18, -1.60);
  // تليفزيون على استاند
  bx(1.35, 0.42, 0.42, darkM, 0.55, 0.21, 2.90);
  bx(1.15, 0.66, 0.07, stdM({color:0x14181C, roughness:0.35}), 0.55, 0.86, 2.86);
  bx(1.15, 0.06, 0.09, stdM({color:0x2A2F36, roughness:0.5}), 0.55, 0.53, 2.88);
  // سجادة
  bx(2.5, 0.03, 1.9, stdM({color:0x8A5A4A, roughness:1}), 0.55, 0.02, -0.9);
  // شباك على الحيطة الجانبية بنور الشارع الداخل منه
  bx(0.09, 1.46, 1.86, stdM({color:0x6B4A2E, roughness:0.85}), 2.06, 1.45, 0.9);
  bx(0.05, 1.20, 1.60, stdM({color:0xFFE6BC, emissive:0xFFD08A, emissiveIntensity:0.55, roughness:0.35}), 1.99, 1.45, 0.9);
  bx(0.07, 1.24, 0.07, stdM({color:0x5C4530, roughness:0.8}), 1.96, 1.45, 0.9);
  bx(0.07, 0.07, 1.64, stdM({color:0x5C4530, roughness:0.8}), 1.96, 1.45, 0.9);
  bx(0.30, 0.06, 1.90, stdM({color:0xE4D6BC, roughness:0.9}), 1.95, 0.74, 0.9);
  var winL = new THREE.PointLight(0xFFD9A8, 0.40, 10, 2);
  winL.position.set(1.55, 1.5, 0.9); flatGroup.add(winL);
  // تكييف
  bx(0.7, 0.34, 0.2, stdM({color:0xf2f0ea, roughness:0.6}), 0.9, 2.35, 3.05);
  var lamp = new THREE.PointLight(0xffe9c4, 0.60, 16, 2);
  lamp.position.set(0, 2.6, 0.2); flatGroup.add(lamp);
  var blamp = new THREE.PointLight(0xfff2d8, 0.30, 12, 2);
  blamp.position.set(-1.6, 2.2, 0); flatGroup.add(blamp);
  flatGroup.position.set(FLAT_CX, FLAT_Y, FLAT_CZ);
}
function enterFlat(){
  buildFlat();
  mode = 'flat';
  flatGroup.visible = true;
  player.pos.set(FLAT_CX - 1.2, FLAT_Y, FLAT_CZ + 0.2);
  player.facing = Math.PI/2; camYaw = Math.PI/2;
  player.vy = 0; player.air = false;
  if(cityRef.mine) cityRef.mine.visible = false;
  camera.position.set(FLAT_CX + 1.85, FLAT_Y + 1.85, FLAT_CZ + 2.55);
  camera.lookAt(FLAT_CX - 2.0, FLAT_Y + 1.15, FLAT_CZ - 1.5);
  hideAct();
  toast('🏠 دي شقتك في الدور الثالث', 2600);
}
function leaveFlat(){
  mode = 'city';
  if(cityRef.mine) cityRef.mine.visible = true;
  flatGroup.visible = false;
  player.pos.set(FLAT_CX, CITY_Y, 12.6);
  player.facing = Math.PI; camYaw = Math.PI;
  hideAct();
}

function enterCity(){
  if(!save.cityUnlocked){
    save.cityUnlocked = 1;
    toast('🏙️ كسرت آخر طبقة رمل… المدينة ظهرت!', 4000);
    sfx('win');
  }
  buildCity();
  mode = 'city';
  cityGroup.visible = true;
  terrainMesh.visible = false;
  horizonRing.visible = false;
  floorMesh.visible = false;
  museumGroup.visible = false;
  campGroup.visible = false;
  scene.fog.near = 130; scene.fog.far = 330;
  scene.fog.color.setHex(0xe8c9a2);
  scene.fog.color.setHex(0xD9A870);
  scene.traverse(function(o){
    if(o.isMesh && o.material && o.material.side === THREE.BackSide && o.geometry &&
       o.geometry.type === 'SphereGeometry'){ skyDomeRef = o; o.position.y = CITY_Y; }
  });
  setSkyFrame(CITY_Y, new THREE.Vector3(-4.0, 22, -85).normalize());
  // شمس المدينة: ضوء واحد دافي بزاوية واطية + ظل واحد صغير
  hemi.intensity = 0.72; hemi.color.setHex(0xe6d3b6); hemi.groundColor.setHex(0xa9784a);
  sun.color.setHex(0xffd0a0); sun.intensity = 2.95;
  fill.color.setHex(0xe0b489); fill.intensity = 0.55;
  renderer.toneMapping = THREE.LinearToneMapping;
  renderer.toneMappingExposure = 0.60;
  scene.traverse(function(o){
    if(!o.material) return;
    if(o.material.length){ for(var mi2=0; mi2<o.material.length; mi2++) o.material[mi2].needsUpdate = true; }
    else o.material.needsUpdate = true;
    var skyish = o.userData.sky || o.isSprite ||
      (o.geometry && o.geometry.type === 'SphereGeometry' && o.material.side === THREE.BackSide);
    if(skyish){
      if(o.material.length){ for(var ms=0; ms<o.material.length; ms++) o.material[ms].toneMapped = false; }
      else o.material.toneMapped = false;
    }
  });
  sun.position.set(-4.0, CITY_Y + 22, -85);
  sun.target.position.set(0, CITY_Y, 0);
  sun.target.updateMatrixWorld();
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -62; sun.shadow.camera.right = 62;
  sun.shadow.camera.top = 62; sun.shadow.camera.bottom = -62;
  sun.shadow.camera.near = 30; sun.shadow.camera.far = 150;
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0015;
  sun.shadow.normalBias = 0.35;
  if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map = null; }
  cityGroup.traverse(function(o){ if(o.isMesh){ o.castShadow = true; o.receiveShadow = true; } });
  player.pos.set(3.4, CITY_Y, 12);
  player.facing = Math.PI - 0.15;
  camYaw = player.facing;
  hideAct();
  snapCam();
  toast('🏙️ وصلت المدينة! بيتك وعربيتك ومحل البلايستيشن هنا', 3600);
  persist();
}
function leaveCity(){
  mode = 'desert';
  cityGroup.visible = false;
  terrainMesh.visible = true;
  horizonRing.visible = true;
  floorMesh.visible = true;
  museumGroup.visible = true;
  campGroup.visible = true;
  scene.fog.near = 70; scene.fog.far = 165;
  scene.fog.color.setRGB(0.94,0.87,0.73);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  scene.traverse(function(o){
    if(!o.material) return;
    if(o.material.length){ for(var mj=0; mj<o.material.length; mj++){ o.material[mj].needsUpdate = true; o.material[mj].toneMapped = true; } }
    else { o.material.needsUpdate = true; o.material.toneMapped = true; }
  });
  hemi.intensity = 0.78; hemi.color.setHex(0xa9c8ff); hemi.groundColor.setHex(0xc07a34);
  sun.color.setHex(0xffe6b4); sun.intensity = 2.15;
  fill.intensity = 0.0;
  sun.position.set(-21, 15.5, -45);
  sun.target.position.set(0, 0, 0);
  sun.target.updateMatrixWorld();
  sun.shadow.camera.left = -18; sun.shadow.camera.right = 18;
  sun.shadow.camera.top = 18; sun.shadow.camera.bottom = -18;
  sun.shadow.camera.far = 190;
  sun.shadow.camera.updateProjectionMatrix();
  if(skyDomeRef) skyDomeRef.position.y = 0;
  setSkyFrame(0, SUN_DIR);
  player.pos.set(0, heightAt(0,7), 7);
  player.facing = Math.PI;
  camYaw = Math.PI;
  hideAct();
  snapCam();
  toast('رجعت للصحرا 🏜️');
}
function payCity(){
  if(!save.cityUnlocked) return;
  var today = dayKey();
  if(save.cityDay === today) return;
  var inc = cityIncome();
  if(inc.total > 0){
    addCoins(inc.total);
    setTimeout(function(){ toast('🏙️ دخل المدينة النهاردة: +' + inc.total + ' 🪙', 3200); }, 4200);
  }
  save.cityDay = today;
  saveTimer = 0;
}
function cityIncome(){
  var pieces = 0;
  for(var k in save.museum){ pieces += save.museum[k]||0; }
  var mus = pieces * 40;
  var shopIncome = (save.psLevel||0) * 120;
  return {museum: mus, shop: shopIncome, total: mus + shopIncome};
}

/* محل البلايستيشن (بداية المرحلة 2) */
function openPsShop(){
  var cost = 600 + (save.psLevel||0)*700;
  var lvl = save.psLevel||0;
  var msg = 'محل بلايستيشن — مستوى ' + lvl + '\n' +
    'كل مستوى بيجيب دخل يومي أكتر.\n' +
    'الدخل الحالي: ' + (lvl*120) + ' 🪙/يوم\n\n' +
    'تطوير المحل بـ ' + cost + ' 🪙؟';
  if(lvl >= 4){ toast('المحل كبر أوي! 🎮', 2400); return; }
  if(save.coins >= cost && confirm(msg)){
    save.coins -= cost;
    save.psLevel = lvl + 1;
    addCoins(0);
    hudDirty = true; saveTimer = 0; persist();
    sfx('win');
    toast('المحل اتوسّع! مستوى ' + save.psLevel + ' 🎮', 3000);
  } else if(save.coins < cost){
    toast('محتاج ' + cost + ' 🪙 لتطوير المحل', 2600);
  }
}
/* ===== اقتصاد المتحف ===== */
var RARITY = {pot:20, crystal:20, gem:60, scarab:60, bone:60, mask:200, tablet:200, sarc:800, coffin:200, map:60, coinbag:20, chest:60, locked:200};
function museumAppeal(){
  var A = 0;
  for(var k in save.museum){ A += (RARITY[k]||20) * (save.museum[k]||0); }
  return A;
}
function museumEcon(){
  var A = museumAppeal();
  var preset = save.ticket || 'fair';
  var T = preset==='cheap' ? Math.max(1,Math.round(A/20)) : preset==='greedy' ? Math.max(2,Math.round(A/6)) : Math.max(1,Math.round(A/12));
  var visitors = A>0 ? Math.min(40, Math.round(2*A/(T+5))) : 0;
  var donations = (T <= A/12) ? Math.round(visitors*0.3*1.5*T) : 0;
  return {A:A, T:T, visitors:visitors, donations:donations, total: visitors*T + donations, preset:preset};
}
function collectMuseum(offline){
  var e = museumEcon();
  if(e.total <= 0) return 0;
  var gain = offline ? Math.round(e.total*0.5) : e.total;
  addCoins(gain);
  save.museumDay = dayKey();
  saveTimer = 0;
  persist();
  return gain;
}
function payMuseumOffline(){
  if(museumAppeal() <= 0) return;
  if(save.museumDay === dayKey()) return;
  var gain = collectMuseum(true);
  if(gain > 0){
    setTimeout(function(){ toast('🏛️ متحفك كسب ' + gain + ' 🪙 وانت مش موجود', 3400); sfx('win'); }, 3400);
  }
}
function openMuseum(){
  refreshShop();
  $('shop').classList.remove('hidden');
  var list = $('shopList');
  list.innerHTML = '';
  var e = museumEcon();
  var h = document.createElement('div');
  h.className = 'secTitle';
  h.textContent = '🏛️ متحفك — ' + e.A + ' قيمة المعروضات';
  list.appendChild(h);
  var info = document.createElement('div');
  info.className = 'card';
  info.innerHTML = '<div class="ico">🎟️</div><div class="txt"><div class="nm">تذكرة ' +
    (e.preset==='cheap'?'رخيصة':(e.preset==='greedy'?'غالية':'عادلة')) + ' — ' + e.T + ' 🪙</div>' +
    '<div class="ds">' + e.visitors + ' زائر النهاردة • تبرعات ' + e.donations + ' • إجمالي ' + e.total + ' 🪙</div></div>';
  list.appendChild(info);
  var row = document.createElement('div');
  row.className = 'matRow';
  [['cheap','رخيصة'],['fair','عادلة'],['greedy','غالية']].forEach(function(pp){
    var b = document.createElement('button');
    b.className = 'buy' + ((save.ticket||'fair')===pp[0]?'':' no');
    b.textContent = pp[1];
    b.onclick = function(){ save.ticket = pp[0]; persist(); openMuseum(); };
    row.appendChild(b);
  });
  list.appendChild(row);
  var can = save.museumDay !== dayKey();
  var btn = document.createElement('button');
  btn.className = 'buy' + (can?'':' no');
  btn.style.width = '100%';
  btn.textContent = can ? ('اجمع دخل النهاردة (' + e.total + ' 🪙)') : 'استلمت دخل النهاردة';
  btn.onclick = function(){
    if(!can) return;
    var g = collectMuseum(false);
    sfx('win'); toast('🏛️ المتحف دفعلك ' + g + ' 🪙', 2800);
    openMuseum();
  };
  list.appendChild(btn);
}
__G.museumEcon = museumEcon; __G.openMuseum = openMuseum;
__G.enterCity = enterCity; __G.enterFlat = enterFlat; __G.leaveCity = leaveCity; __G.mode = function(){ return mode; };


/* ================= جودة تلقائية ================= */
var QCFG = [
  {pr:0.85, fog:86,  sh:512,  every:8},
  {pr:1.00, fog:100, sh:512,  every:4},
  {pr:1.25, fog:112, sh:768,  every:3},
  {pr:1.50, fog:122, sh:1024, every:2}
];
var qlevel = 3, qStable = 0, qFrame = 0, qChanged = -99;
var shadowCasters = [];
function collectShadowCasters(){
  shadowCasters.length = 0;
  scene.traverse(function(o){
    if(!o.isMesh) return;
    if(o === terrainMesh || o === horizonRing || o === floorMesh || o === blobShadow) return;
    var m = o.material;
    if(!m || m.fog === false || m.transparent === true) return;
    if(m.type === 'MeshBasicMaterial' || m.type === 'SpriteMaterial') return;
    shadowCasters.push(o);
    o.castShadow = true;
  });
}
function applyQuality(){
  var c = QCFG[qlevel];
  renderer.setPixelRatio(Math.min(DPR, c.pr));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  if(sun.shadow.mapSize.x !== c.sh){
    sun.shadow.mapSize.set(c.sh, c.sh);
    if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
  scene.fog.far = c.fog;
  if(blobShadow) blobShadow.material.opacity = 0.22;
  __G.qlevel = qlevel;
  qChanged = qFrame;
}
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
var _qLast = 0, _qAcc = 0, _qN = 0;
function qTick(now){
  requestAnimationFrame(qTick);
  qFrame++;
  if(_qLast){
    var dt = now - _qLast;
    if(dt > 0 && dt < 300){ _qAcc += dt; _qN++; }
  }
  _qLast = now;
  // الشمس بتلف مع اللاعب عشان خريطة الظل تفضل حواليه
  if(player && player.pos){
    var cityLike = (mode === 'city' || mode === 'flat');
    var rigX = player.pos.x, rigZ = player.pos.z;
    if(__G.freeze && camera){ rigX = camera.position.x; rigZ = camera.position.z; }
    var sx = cityLike ? -10 : -21, sy = cityLike ? (CITY_Y + 26) : 15.5, sz = cityLike ? -64 : -45;
    sun.position.set(rigX + sx, sy, rigZ + sz);
    sun.target.position.set(rigX, cityLike ? CITY_Y : 0, rigZ);
    sun.target.updateMatrixWorld();
    if(cityLike){
      fill.position.set(rigX - sx, CITY_Y + 20, rigZ - sz);
      fill.target.position.set(rigX, CITY_Y, rigZ);
      fill.target.updateMatrixWorld();
    }
  }
  // الظل بيتحدث كل كام فريم بدل كل فريم
  if(qFrame % QCFG[qlevel].every === 0) renderer.shadowMap.needsUpdate = true;
  // بس اللي حوالين اللاعب هو اللي بيرمي ظل
  if(player && player.pos && qFrame % 10 === 0){
    var _wp = _wp || new THREE.Vector3();
    var px = player.pos.x, pz = player.pos.z;
    for(var i=0;i<shadowCasters.length;i++){
      var o = shadowCasters[i];
      o.getWorldPosition(_wp);
    var dx = _wp.x - px, dz = _wp.z - pz;
      var want = (dx*dx + dz*dz) < 900;
      if(o.userData.alwaysCast){ if(!o.castShadow) o.castShadow = true; continue; }
      if(o.castShadow !== want) o.castShadow = want;
    }
  }
  if(qFrame % 300 === 0) collectShadowCasters();
  if(_qN >= 60){
    var avg = _qAcc/_qN; _qAcc = 0; _qN = 0;
    // ننزل درجة بس لو الحال وحش فترتين ورا بعض، ومش في أول ثانية
    if(avg > 34 && qlevel > 0 && qFrame - qChanged > 90){ qlevel--; qStable = 0; applyQuality(); }
    else if(avg < 17 && qlevel < 3){ qStable++; if(qStable > 4){ qlevel++; qStable = 0; applyQuality(); } }
    else qStable = 0;
  }
}
collectShadowCasters();
applyQuality();
requestAnimationFrame(qTick);
__G.setQ = function(n){ qlevel = Math.max(0, Math.min(3, n)); applyQuality(); return qlevel; };
__G.buyCars = function(ids){
  save.cars = save.cars || {};
  (ids||['car1','car2','car3']).forEach(function(id){ save.cars[id] = (save.cars[id]||0)+1; });
  refreshShowroom(); refreshShop();
};
__G.buyGoods = function(ids){
  save.goods = save.goods || {};
  (ids||['ps5','pad','game1','game2','tv']).forEach(function(id){ save.goods[id] = (save.goods[id]||0)+1; });
  refreshShopRoom();
};
__G.auditSky = function(){
  var bad = [], v = new THREE.Vector3();
  scene.traverse(function(o){
    if(!o.isMesh || o.isSprite || !o.visible) return;
    if(o.userData.sky) return;
    o.getWorldPosition(v);
    if(v.y > 22) bad.push({type:(o.geometry && o.geometry.type) || 'mesh', y:Math.round(v.y*10)/10});
  });
  return bad;
};
__G.qinfo = function(){ return {level:qlevel, shadows:renderer.shadowMap.enabled, pr:renderer.getPixelRatio(), fog:scene.fog.far, casters:shadowCasters.length, calls:renderer.info.render.calls, tris:renderer.info.render.triangles, geos:renderer.info.memory.geometries, texs:renderer.info.memory.textures}; };

// فينييت خفيف فوق الكانفس
(function(){
  var d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:3;background:radial-gradient(ellipse at 50% 34%, rgba(255,214,150,0.14) 0%, rgba(255,186,110,0.09) 42%, rgba(52,28,6,0.20) 100%)';
  document.body.appendChild(d);
})();
})();
