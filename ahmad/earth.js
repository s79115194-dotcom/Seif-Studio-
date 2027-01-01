/* Opening scene: the night side of the earth from space, then hands off to the cube wall. */
(()=>{
  const prologue=document.getElementById('prologue');
  if(!prologue||!window.THREE)return;
  const HOLD=2500,FADE=900;
  let renderer,scene,camera,earth,glow,stars,canvas,raf=0,start=0,handed=false,done=false,onDone=null;

  function stop(){
    done=true;
    if(raf)cancelAnimationFrame(raf);
    raf=0;
    if(canvas&&canvas.parentNode)canvas.remove();
    if(renderer)renderer.dispose();
    renderer=null;
  }
  function onResize(){
    if(!renderer)return;
    renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
  }
  function build(){
    canvas=document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;z-index:0;opacity:0;transition:opacity .7s ease';
    prologue.insertBefore(canvas,prologue.firstChild);

    renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
    renderer.setSize(innerWidth,innerHeight,false);
    renderer.setClearColor(0x04060c,1);

    scene=new THREE.Scene();
    camera=new THREE.PerspectiveCamera(40,innerWidth/innerHeight,.1,120);
    camera.position.set(0,.30,3.12);
    camera.lookAt(0,-.06,0);

    /* star field */
    const n=2600,pos=new Float32Array(n*3);
    for(let i=0;i<n;i++){
      const r=16+Math.random()*26,a=Math.random()*Math.PI*2,b=Math.acos(2*Math.random()-1);
      pos[i*3]=r*Math.sin(b)*Math.cos(a);
      pos[i*3+1]=r*Math.cos(b);
      pos[i*3+2]=r*Math.sin(b)*Math.sin(a);
    }
    const sg=new THREE.BufferGeometry();
    sg.setAttribute('position',new THREE.BufferAttribute(pos,3));
    stars=new THREE.Points(sg,new THREE.PointsMaterial({color:0xffffff,size:.05,sizeAttenuation:true,transparent:true,opacity:.8,depthWrite:false}));
    scene.add(stars);

    /* the earth, night side with city lights */
    const tex=new THREE.TextureLoader().load('assets/earth-night.jpg',()=>{if(canvas)canvas.style.opacity='1';},undefined,()=>{if(canvas)canvas.style.opacity='1';});
    if('colorSpace' in tex)tex.colorSpace=THREE.SRGBColorSpace;
    if(renderer.capabilities&&renderer.capabilities.getMaxAnisotropy)tex.anisotropy=renderer.capabilities.getMaxAnisotropy();
    earth=new THREE.Mesh(new THREE.SphereGeometry(1,128,96),new THREE.MeshBasicMaterial({map:tex}));
    earth.rotation.z=-.41;
    earth.rotation.y=2.35;
    scene.add(earth);

    /* thin blue atmosphere around the limb */
    const c=document.createElement('canvas');
    c.width=c.height=256;
    const x=c.getContext('2d');
    const rg=x.createRadialGradient(128,128,58,128,128,128);
    rg.addColorStop(0,'rgba(60,120,255,0)');
    rg.addColorStop(.66,'rgba(64,132,255,.16)');
    rg.addColorStop(.80,'rgba(96,168,255,.30)');
    rg.addColorStop(.88,'rgba(120,190,255,.16)');
    rg.addColorStop(1,'rgba(0,0,0,0)');
    x.fillStyle=rg;
    x.fillRect(0,0,256,256);
    glow=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
    glow.scale.set(2.85,2.85,1);
    scene.add(glow);

    addEventListener('resize',onResize,{passive:true});
  }

  function frame(now){
    if(done)return;
    if(!start)start=now;
    const t=now-start;
    if(earth){
      earth.rotation.y=2.35+t*.000115;
      const push=1+.045*(1-Math.min(1,t/HOLD));
      earth.scale.setScalar(push);
      glow.scale.set(2.85*push,2.85*push,1);
      if(stars)stars.rotation.y=t*.000012;
    }
    renderer.render(scene,camera);
    if(t>HOLD&&!handed){
      handed=true;
      if(canvas)canvas.style.opacity='0';
      try{if(onDone)onDone();}catch(err){console.warn(err);}
    }
    if(t>HOLD+FADE){stop();return;}
    raf=requestAnimationFrame(frame);
  }

  window.__earthIntro=function(callback){
    if(done)return;
    onDone=callback;
    try{build();}catch(err){console.warn('earth intro unavailable',err);if(callback)callback();return;}
    const skip=document.getElementById('skipintro');
    if(skip)skip.addEventListener('click',stop);
    addEventListener('keydown',e=>{if(e.key==='Escape')stop();});
    addEventListener('scroll',()=>{if(scrollY>8)stop();},{passive:true});
    raf=requestAnimationFrame(frame);
  };
})();
