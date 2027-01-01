(()=>{
 const overlay=$('#prologue'),wall=$('#cubes'),face=$('.face'),metal=$('#android'),human=$('#human'),burn=$('#burn');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const w=burn.width=900,h=burn.height=Math.round(900*1402/1122),c=burn.getContext('2d');
 let started=0,phase=0,raf=0,pointer=0,r=0,x=450,y=220,tx=x,ty=y,hover=false,vx=0,vy=0;
 function noise(s,t){
   return 14*Math.sin(s*.036+t*3)+8*Math.sin(s*.072-t*4)+4*Math.cos(s*.18+t*8)+3*Math.sin(s*.33-t*12)+2*Math.sin(s*.53+t*16);
 }
 // A noisy ring expands from between the eyes. Outside it the chrome is still visible.
 function composite(now){
   const t=now/1000,sweep=phase>0,path=new Path2D();
   const cx=sweep?w*.5:x,cy=sweep?h*.228:y;
   const radius=sweep?Math.pow(phase,1.43)*h*.96:r;
   const n=sweep?680:260;
   for(let i=0;i<=n;i++){
     const a=2*Math.PI*i/n;
     const u=radius*Math.cos(a),v=radius*Math.sin(a);
     const ripple=(noise(u*.8+v*.55,t)+noise(v*.91-u*.44,t*.85)*.68)*Math.min(1,radius/85);
     const d=radius+ripple*(sweep?.82:.64);
     const trail=sweep?0:Math.max(0,-(vx*Math.cos(a)+vy*Math.sin(a)))/(Math.hypot(vx,vy)+.01);
     const px=cx+Math.cos(a)*d-vx*trail,py=cy+Math.sin(a)*d*(sweep?1:.96)-vy*trail;
     if(!i)path.moveTo(px,py);else path.lineTo(px,py);
   }
   path.closePath();
   const mask=new Path2D(path);
   if(sweep)mask.rect(0,0,w,h);
   c.clearRect(0,0,w,h);
   c.save();c.clip(mask,'evenodd');c.drawImage(metal,0,0,w,h);c.restore();
   c.save();c.globalCompositeOperation='lighter';c.lineJoin='round';
   for(const [size,color] of [[54,'#5f0bec23'],[32,'#5f1ff537'],[17,'#9438ff72'],[8,'#ae79ffac'],[3,'#ffefff']]){
    c.lineWidth=size;c.strokeStyle=color;c.stroke(path)
   }
   c.globalCompositeOperation='destination-in';c.drawImage(metal,0,0,w,h);c.restore();
 }
 function aim(e){
   if(!overlay.hidden||started||!metal.naturalWidth)return;
   const b=face.getBoundingClientRect();tx=(e.clientX-b.x)*w/b.width;ty=(e.clientY-b.y)*h/b.height;
   if(!hover&&(tx<0||ty<0||tx>w||ty>h))return;
   if(!hover){x=tx;y=ty;vx=vy=0}
   hover=true;if(!pointer)pointer=requestAnimationFrame(track)
 }
 function track(now){
   const still=reduced.matches||document.body.classList.contains('still');
   const dt=still?1:.39;
   const speed=Math.hypot(tx-x,ty-y),gain=Math.min(.74,146/(speed+1));
   vx+=((tx-x)*gain-vx)*.47;vy+=((ty-y)*gain-vy)*.47;
   x+=(tx-x)*dt;y+=(ty-y)*dt;r+=((hover?144:0)-r)*dt;
   if(r>2&&scrollY<innerHeight&&x>-185&&x<w+185&&y>-185&&y<h+185){
     composite(now);pointer=still?0:requestAnimationFrame(track)
   }else{pointer=0;hover=false;r=0;c.clearRect(0,0,w,h)}
 }
 const area=$('#home');
 area.addEventListener('pointermove',aim);area.addEventListener('pointerdown',aim);
 area.onpointercancel=area.onpointerleave=()=>{hover=false;if(!pointer&&!started)track(performance.now())};
 area.onpointerup=e=>{if(e.pointerType!=='mouse')area.onpointerleave()};
 // GPU instancing keeps the thousands of individual blocks in one draw call.
 let paint;
 function makeWall(){
   const gl=wall.getContext('webgl2',{alpha:true,antialias:true});
   const aspect=innerWidth/innerHeight,unit=Math.min(innerHeight/37,innerWidth/65);
   const nx=Math.ceil(innerWidth/unit*.69),ny=Math.ceil(innerHeight/unit*.67);
   const path=new Path2D($('#am path').getAttribute('d'));
   const hit=(u,v)=>c.isPointInPath(path,u*2+42,22-v*2);
   const points=[];
   for(let j=-ny;j<=ny;j++)for(let i=-nx;i<=nx;i++){
    points.push({i,j,logo:+hit(i,j),shadow:+hit(i-2,j+3),seed:Math.random()})
   }
   if(!gl||!window.THREE){
     const ctx=wall.getContext('2d');if(!ctx)return ()=>{};
     wall.width=innerWidth;wall.height=innerHeight;
     return p=>{
       ctx.setTransform(1,0,0,1,innerWidth/2,innerHeight/2);ctx.clearRect(-innerWidth,-innerHeight,innerWidth*2,innerHeight*2);
       ctx.rotate(.08*(1-p));
       for(const {i,j,logo,seed,shadow} of points){
        const k=clamp((p*80-i-22-seed*4)/7)*logo;
        const l=Math.round(19+seed*6+185*k-12*shadow*(1-logo));
        const u=i*unit,v=(-j-1.5*k)*unit;
        if(k){ctx.fillStyle='#4d1d97';ctx.fillRect(u,v+unit*1.7,unit-1,unit)}
        ctx.fillStyle='rgb('+l+','+l+','+(l+10)+')';ctx.fillRect(u,v,unit-.9,unit-.9);
       }
     };
   }
   const T=THREE,renderer=new T.WebGLRenderer({canvas:wall,context:gl,alpha:true,antialias:true});
   const scale=Math.min(1,1550/innerWidth,1150/innerHeight);
   renderer.setSize(innerWidth*scale,innerHeight*scale,false);
   const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,aspect,.1,500);
   const geo=new T.BoxGeometry(.97,.97,5);
   geo.setAttribute('info',new T.InstancedBufferAttribute(Float32Array.from(points.flatMap(b=>[b.i,b.j,b.logo,b.seed])),4));
   geo.setAttribute('ao',new T.InstancedBufferAttribute(Float32Array.from(points.map(b=>b.shadow)),1));
   const mat=new T.ShaderMaterial({uniforms:{p:{value:0}},vertexShader:`
     attribute vec4 info;
     attribute float ao;
     uniform float p;
     varying vec3 color;
     varying vec3 local;
     void main(){
       vec2 xy=info.xy;
       float t=smoothstep(0.,1.,(81.*p-xy.x-21.-info.w*4.)/8.);
       float k=t*info.z;
       float wave=sin(length(xy)*.6-p*11.)*.16;
       float pop=smoothstep(.73,1.,p)*(46.+info.w*15.)-length(xy)*.65;
       vec3 pos=position+vec3(xy,3.6*k+(wave+info.w*.2)*(1.-k)+max(0.,pop)*1.65);
       vec3 n=normalMatrix*normal;
       float lamp=.48+.54*max(0.,dot(n,normalize(vec3(-.33,.47,.82))));
       float glow=exp(-length(xy+vec2(23.,-12.))*.055);
       float base=.108+info.w*.043+.26*glow+.035*sin(xy.x*.16+xy.y*.08+2.*p);
       color=mix(vec3(base,base*.98,base+.044)*(1.-.67*ao*t),vec3(.8,.795,.87)+info.w*.085-.003*xy.x,k)*lamp;
       if(normal.z<.5)color*=.42;
       local=position;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
     }`,fragmentShader:`
      varying vec3 color;
      varying vec3 local;
      void main(){
       float edge=max(abs(local.x),abs(local.y));
       vec3 col=color*(1.-.50*smoothstep(.447,.485,edge));
       if(local.z<2.49)col+=vec3(.36,.04,.97)*exp(-7.*abs(local.z+.18));
       gl_FragColor=vec4(col,1.);
      }`});
   const mesh=new T.InstancedMesh(geo,mat,points.length);mesh.frustumCulled=false;scene.add(mesh);
   camera.position.z=innerHeight/unit/(2*Math.tan(16*Math.PI/180));
   return p=>{
     mat.uniforms.p.value=p;
     mesh.rotation.set(-.32+.19*p,-.22+.25*p,-.13+.12*p);
     mesh.position.set(6*Math.pow(1-p,4),.7,4-6*p);
     renderer.render(scene,camera);
   }
 }
 function hide(){
   overlay.hidden=true;human.style.opacity='';started=0;phase=0;$('#home').classList.remove('entering');
   cancelAnimationFrame(raf);c.clearRect(0,0,w,h);
   for(const el of all('header,main,footer'))el.inert=false;
 }
 function show(now){
   if(started===-1)started=now;
   const elapsed=now-started;
   if(elapsed<2700){
     paint(elapsed/2700);
     overlay.style.opacity=String(clamp((2700-elapsed)/390));
     overlay.style.filter=elapsed>2310?'brightness('+(1+(elapsed-2310)/99)+')':'';
   }else if(elapsed<4050&&metal.naturalWidth){
     if(!overlay.hidden){
       overlay.hidden=true;human.style.opacity='';$('#home').classList.remove('entering');
       for(const el of all('header,main,footer'))el.inert=false;
     }
     if(elapsed>3000){
       phase=clamp((elapsed-3000)/1050,.00001,1);
       composite(now);
     }
   }else{return hide()}
   raf=requestAnimationFrame(show)
 }
 function begin(){
   hide();cancelAnimationFrame(pointer);pointer=0;hover=false;r=0;
   $('#home').classList.add('entering');overlay.hidden=false;overlay.style.opacity=1;overlay.style.filter='';
   for(const el of all('header,main,footer'))el.inert=true;
   try{
     if(!paint)paint=makeWall();
     function prime(){
       if(started&&phase===0&&metal.naturalWidth){c.drawImage(metal,0,0,w,h);human.style.opacity=0}
     }
     metal.decode().then(prime).catch(()=>{});
     started=-1;raf=requestAnimationFrame(show);
   }catch(err){hide();console.warn(err)}
 }
 $('#skipintro').onclick=hide;
 document.addEventListener('keydown',e=>{if(started&&e.key==='Escape')hide()});
 window.addEventListener('scroll',()=>{if(started&&scrollY>8)hide()},{passive:true});
 function startSequence(){ if(window.__earthIntro) window.__earthIntro(begin); else begin(); }
 $('#bot').onclick=$('#replay').onclick=()=>{scrollTo({top:0,behavior:'instant'});startSequence()};
 if(reduced.matches||location.hash||scrollY>5)hide();else startSequence();
})();
