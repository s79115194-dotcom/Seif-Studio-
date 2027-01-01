// A height field with thin contour lines, soft relief and a movable light.
(()=>{
 const home=$('#home'),canvas=document.createElement('canvas');
 const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:false,antialias:false,depth:false,powerPreference:'low-power'});
 if(!gl)return;
 function shader(type,src){
   const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
   return s;
 }
 const program=gl.createProgram();
 gl.attachShader(program,shader(gl.VERTEX_SHADER,`#version 300 es
 void main(){
   vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
   gl_Position=vec4(p*2.-1.,0.,1.);
 }`));
 gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 uniform vec2 res,mouse;
 uniform float time,force,night,wave;
 out vec4 outputColor;
 void main(){
   vec2 uv=gl_FragCoord.xy/res;
   float unit=max(res.y,res.x*.57);
   vec2 point=(uv-.5)*res/unit;
   vec2 diff=(uv-mouse)*res/unit;
   float d=length(diff);
   float halo=exp(-d*d*12.)*force;
   float pulse=exp(-250.*pow(abs(d-wave),2.))*max(0.,1.-wave*1.3);
   point+=diff*halo*(.32+.043*sin(d*24.-time*2.7));
   point+=.027*vec2(sin(time*.35+point.y*4.),cos(time*.29+point.x*3.));
   point+=force*.045*(mouse-.5);
   vec2 q=point*5.35;
   float a=q.x+.24*sin(q.x+q.y*1.84)+.125*cos(q.y*2.4-q.x*2.9+time*.16);
   float b=q.y+.39*cos(q.x*.91-q.y)+.16*sin(q.x*2.45+q.y*1.7+time*.21);
   float z=21.+2.9*cos(a*1.96+b)+2.6*sin(2.*b-1.5*a)+1.36*sin(a*3.4-2.55*b)+.68*sin(3.7*b+3.83*a)+.23*cos(6.*q.x-1.9*q.y)+pulse*.72;
   float slope=max(.003,length(vec2(dFdx(z),dFdy(z))));
   float line=abs(fract(z+.5)-.5)/slope;
   float ridge=abs(fract(z*.2+.5)-.5)*5./slope;
   float shade=fract(z*.2)*5./slope;
   float arc=1.-smoothstep(.12,1.05,ridge);
   float hair=1.-smoothstep(.02,.8,line);
   float luminosity=halo+.3*pulse;
   float alpha=.009*floor((z-8.)/5.)+.068*exp(-shade/10.)+.02*exp(-shade/22.);
   alpha+=arc*(.12+luminosity*.42)+hair*(.037+luminosity*.15);
   vec3 ink=mix(vec3(.19,.12,.34),vec3(.31,.09,.72),min(1.,luminosity*1.6));
   if(night>.5){
     ink=mix(vec3(.6,.49,.92),vec3(.75,.63,1.),luminosity);
     alpha=alpha*.76+.052*halo;
   }
   outputColor=vec4(ink,clamp(alpha,0.,.96));
 }`));
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
 gl.useProgram(program);
 const loc=name=>gl.getUniformLocation(program,name);
 const res=loc('res'),mouse=loc('mouse'),time=loc('time'),force=loc('force'),night=loc('night'),wave=loc('wave');
 let w,h,tx=.5,ty=.5,x=.5,y=.5,strength=0,on=0,last=0,tap=-3000,id=0,visible=true;
 function resize(){
   w=home.clientWidth;h=home.clientHeight;
   const scale=Math.min(devicePixelRatio,1.6,1750/w,1300/h);
   canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
   gl.viewport(0,0,canvas.width,canvas.height);
   gl.uniform2f(res,canvas.width,canvas.height);draw(performance.now(),true)
 }
 function draw(now,reset=false){
   const paused=document.body.classList.contains('still');
   if(!reset&&now-last<(strength>.01?26:53))return;
   last=now;
   const factor=paused?1:.205;
   x+=(tx-x)*factor;y+=(ty-y)*factor;strength+=(on-strength)*factor;
   gl.uniform2f(mouse,x,1-y);
   gl.uniform1f(time,paused?0:now*.001);
   gl.uniform1f(force,paused?0:strength);
   gl.uniform1f(night,+document.body.classList.contains('night'));
   gl.uniform1f(wave,paused?2:Math.min(2,(now-tap)/1030));
   gl.drawArrays(gl.TRIANGLES,0,3);
 }
 function loop(t){
   id=0;if(!visible||document.body.classList.contains('still')||gl.isContextLost())return;
   draw(t);id=requestAnimationFrame(loop)
 }
 function restart(){if(!id&&visible)id=requestAnimationFrame(loop)}
 function follow(e){
    if(!visible)return;
    tx=e.clientX/w;ty=(e.clientY+scrollY)/h;on=1;
    if(e.type==='pointerdown')tap=performance.now();
 }
 canvas.className='livingMap';canvas.setAttribute('aria-hidden','true');
 home.prepend(canvas);home.classList.add('live');
 canvas.addEventListener('webglcontextlost',()=>{cancelAnimationFrame(id);home.classList.remove('live');canvas.remove()});
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;restart()}).observe(home);
 new ResizeObserver(resize).observe(home);
 new MutationObserver(()=>{draw(performance.now(),true);restart()}).observe(document.body,{attributes:true,attributeFilter:['class']});
 document.addEventListener('pointermove',follow,{passive:true});
 document.addEventListener('pointerdown',follow,{passive:true});
 document.addEventListener('pointerleave',()=>on=0);
 document.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')on=0});
 window.addEventListener('blur',()=>on=0);
 resize();restart()
})();
