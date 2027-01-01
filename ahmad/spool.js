/* Mesh exported from production/Spool.blend. Normals stay in world space for moving studio reflections. */
(()=>{
 const host=document.querySelector('#spool'),limit=matchMedia('(prefers-reduced-motion: reduce)');
 const swatches=all('.colors button'),tints=[[.87,.93,1],[.75,.46,1],[1,.65,.18],[.35,1,.8]];
 let degree=0,index=0,drag=null,redraw=()=>{
   host.style.setProperty('--turn',degree+'deg');
   host.style.filter=['grayscale(.7)','hue-rotate(54deg) saturate(2)','sepia(1) saturate(3)','hue-rotate(-62deg) saturate(2)'][index]
 };
 function turn(n){
   degree=(n%360+360)%360;host.setAttribute('aria-valuenow',Math.round(degree));redraw();
 }
 host.onpointerdown=e=>{
   host.setPointerCapture(e.pointerId);drag={x:e.clientX,angle:degree};
 };
 host.onpointermove=e=>{if(drag)turn(drag.angle+360*(e.clientX-drag.x)/host.offsetWidth)};
 host.onlostpointercapture=()=>drag=null;
 host.onkeydown=e=>{
   if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home'].includes(e.key)){
    e.preventDefault();turn(e.key==='Home'?0:degree+(/Left|Down/.test(e.key)?-15:15));
   }
 };
 swatches.forEach((b,i)=>b.onclick=()=>{
   index=i;swatches.forEach(btn=>btn.setAttribute('aria-pressed',btn===b));redraw()
 });
 const fallback=redraw;
 if(!reelModel.length||!window.THREE)return;
 const io=new IntersectionObserver(([entry])=>{
  if(!entry.isIntersecting)return;
  io.disconnect();
  const T=THREE,canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(!context)return;
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  const camera=new T.PerspectiveCamera(34,1,.1,10);camera.position.z=4;
  const scene=new T.Scene(),spin=new T.Group();scene.add(spin);
  const decode=(str,type)=>new type(Uint8Array.from(atob(str),c=>c.charCodeAt(0)).buffer);
  reelModel.forEach(([p,n,i],slot)=>{
    const geo=new T.BufferGeometry();
    const coords=Float32Array.from(decode(p,Int16Array),v=>v/12000);
    geo.setAttribute('position',new T.BufferAttribute(coords,3));
    geo.setAttribute('normal',new T.BufferAttribute(decode(n,Int8Array),3,true));
    geo.setIndex(new T.BufferAttribute(decode(i,Uint16Array),1));
    const mat=new T.ShaderMaterial({
      uniforms:{tint:{value:new T.Vector3(...[[.62,.74,.96],[.025,.032,.065],[.12,.38,1]][slot])}},
      vertexShader:`varying vec3 N;varying vec3 V;varying vec3 P;
      void main(){
       vec4 v=modelViewMatrix*vec4(position,1.);
       V=-v.xyz;P=position;N=normalMatrix*normal;
       gl_Position=projectionMatrix*v;
      }`,
      fragmentShader:`uniform vec3 tint;varying vec3 V;varying vec3 N;varying vec3 P;
      void main(){
        vec3 n=normalize(N),v=normalize(V),r=reflect(-v,n);
        float f=pow(1.-max(dot(n,v),0.),3.);
        float l=smoothstep(-.4,.95,r.y)*.64+.14;
        float a=atan(P.y,P.x);
        float streak=pow(abs(sin(a*1.5+r.x*.6)),7.);
        vec3 c=tint*(l+.34*streak+.15*cos(a*6.));
        c+=tint*pow(max(0.,1.-abs(r.x+.56*r.y-.3)),19.)*1.2;
        c+=vec3(.13,.46,.8)*f+.13*vec3(.15,.3,1.)*sin(a*3.+r.y);
        c+=vec3(.47,.32,1.)*smoothstep(.85,1.,r.x);
        gl_FragColor=vec4(c,1.);
      }`
    });
    spin.add(new T.Mesh(geo,mat));
  });
  host.append(canvas);host.classList.add('lit');
  canvas.addEventListener('webglcontextlost',()=>{host.classList.remove('lit');canvas.remove();redraw=fallback;redraw()},{once:true});
  const state={turn:0,x:0,y:0};
  function render(){
    if(!host.classList.contains('lit'))return;
    spin.children[0].material.uniforms.tint.value.set(...tints[index]);
    spin.rotation.set(.29+state.y,-.6+state.x,state.turn-degree*Math.PI/180);
    renderer.render(scene,camera);
  }
  redraw=render;host.style.filter='';host.style.transform='';
  function size(){const s=Math.min(800,host.offsetWidth*1.65);renderer.setSize(s,s,false);render()}
  new ResizeObserver(size).observe(host);size();
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)',()=>{
   gsap.to(state,{turn:4.5,ease:'none',onUpdate:()=>{if(!document.body.classList.contains('still'))render()},scrollTrigger:{trigger:'#spool',start:'top bottom',end:'bottom top',scrub:.22}})
  });
  const x=gsap.quickTo(state,'x',{duration:.5,onUpdate:render}),y=gsap.quickTo(state,'y',{duration:.5,onUpdate:render});
  host.parentNode.addEventListener('pointermove',e=>{
   if(drag||limit.matches||e.pointerType!=='mouse'||document.body.classList.contains('still'))return;
   const b=host.getBoundingClientRect();x(.32*((e.clientX-b.left)/b.width-.5));y(.41*((e.clientY-b.top)/b.height-.5));
  });
 },{rootMargin:'400px'});
 io.observe(host)
})();
