(()=>{
 const theme=$('#theme'),home=$('#home'),names=all('h1 [data-name]');
 const quiet=()=>document.body.classList.contains('still')||matchMedia('(prefers-reduced-motion:reduce)').matches;
 let switching=false;
 theme.onclick=async()=>{
   if(switching)return;
   const b=theme.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
   if(quiet()||!document.startViewTransition)return setPalette();
   const radius=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
   switching=true;
   document.documentElement.classList.add('switching');
   const transition=document.startViewTransition(setPalette);
   try{
     await transition.ready;
     document.documentElement.animate({clipPath:['circle(0px at '+x+'px '+y+'px)','circle('+radius+'px at '+x+'px '+y+'px)']},
       {duration:840,easing:'cubic-bezier(.31,.02,.14,1)',pseudoElement:'::view-transition-new(root)'});
     await transition.finished;
   }catch{ /* Browser cancelled the transition after updating the palette. */ }
   finally{switching=false;document.documentElement.classList.remove('switching')}
 };
 const unlock=()=>names.forEach(n=>n.classList.remove('polished'));
 function shine(e){
   for(const n of names){
     const b=n.getBoundingClientRect();
     const dist=Math.hypot(Math.max(0,b.left-e.clientX,e.clientX-b.right),Math.max(0,b.top-e.clientY,e.clientY-b.bottom));
     const inside=dist<Math.min(156,innerWidth*.17);
     n.style.setProperty('--strength',String(clamp(1-dist/158)));
     if(inside){
       n.style.setProperty('--mx',100*(e.clientX-b.left)/b.width+'%');
       n.style.setProperty('--my',clamp(100*(e.clientY-b.top)/b.height,10,90)+'%');
     }
     n.classList.toggle('polished',inside)
   }
 }
 home.addEventListener('pointermove',shine);
 home.addEventListener('pointerdown',shine);
 home.addEventListener('pointerleave',unlock);
 home.addEventListener('pointercancel',unlock);
 home.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')unlock()});
 // Sample the same terrain used for contours.png on a small grid, with wrapping on Y.
 const W=480,H=270,field=new Float32Array((W+1)*(H+1)),{sin,cos,PI}=Math;
 function seed(){
   if(field[0])return;
   for(let j=0;j<=H;j++)for(let i=0;i<=W;i++){
     const x=i*9.7/W,y=j*2*PI/H;
     const a=x+.28*sin(x+2*y)+.14*cos(y*3-x*4),b=y+.5*cos(x*.83-y)+.2*sin(x*3+2*y);
     field[j*(W+1)+i]=16+3.7*cos(a*2.5+b)+3*sin(2*b-1.6*a)+1.6*sin(a*3.6-3*b)+.8*sin(4*b+4*a)+.44*cos(7*x-2*y);
   }
 }
 const lens=document.createElement('canvas'),ctx=lens.getContext('2d');
 lens.className='terrain';lens.setAttribute('aria-hidden','true');
 let host,dx,dy,px,py,frame,energy=0,pressure=0,pulse=0,last=0;
 function move(e){
   const next=e.target.closest('#home,.ink,#work,#lab');
   if(!next||next.classList.contains('live')||quiet()){pressure=0;return}
   if(next!==host){
     host=next;host.prepend(lens);px=e.clientX;py=e.clientY;
   }
   dx=e.clientX;dy=e.clientY;pressure=1;
   if(e.type==='pointerdown')pulse=performance.now();
   if(!frame)frame=requestAnimationFrame(tick);
 }
 function tick(now){
   frame=0;
   if(quiet()){lens.style.opacity=0;return}
   if(now-last<25){frame=requestAnimationFrame(tick);return}
   last=now;energy+=(pressure-energy)*.17;
   px+=(dx-px)*.32;py+=(dy-py)*.32;
   if(energy<.015){lens.style.opacity=0;return}
   const rect=host.getBoundingClientRect(),hero=host===home;
   const el=hero?$('.topo'):host,base=el.getBoundingClientRect();
   const size=innerWidth<721?290:448,R=size/2;
   if(lens.width!==size)lens.width=lens.height=size;
   const scale=innerWidth<=720?innerHeight/H:hero?Math.max(base.width/W,base.height/H):innerWidth/W;
   const ox=base.x+base.width/2-W*scale/2,oy=hero?base.y+(base.height-H*scale)/2:base.y;
   const dark=host.classList.contains('ink')||document.body.classList.contains('night');
   lens.style.transform='translate('+(px-rect.x-R)+'px,'+(py-rect.y-R)+'px)';
   lens.style.opacity=energy;
   ctx.clearRect(0,0,size,size);
   const gradient=ctx.createRadialGradient(R,R,0,R,R,R);
   gradient.addColorStop(0,dark?'#aa7aff2b':'#8362f41a');gradient.addColorStop(1,'transparent');
   ctx.fillStyle=gradient;ctx.fillRect(0,0,size,size);
   const step=4,m=size===290?74:113;
   const prev=new Float32Array(m);
   ctx.strokeStyle=dark?'#c5afff8a':'#62469493';
   ctx.lineWidth=.86;ctx.beginPath();
   for(let row=0;row<m;row++){
     let left,corner;
     for(let col=0;col<m;col++){
       const u=col*step,v=row*step,X=clamp((px+u-R-ox)/scale,0,W-.001),Y=(((py+v-R-oy)/scale)%H+H)%H;
       const i=X|0,j=Y|0,f=X-i,g=Y-j,n=j*(W+1)+i;
       const z=(field[n]*(1-f)+field[n+1]*f)*(1-g)+(field[n+W+1]*(1-f)+field[n+W+2]*f)*g;
       const d=Math.sqrt((u-R)**2+(v-R)**2)/R;
       const wave=1.55+.44*sin(d*12-now*.004)+1.7*Math.exp(-60*(d-(now-pulse)/780)**2);
       const h=z+wave*Math.max(0,1-d*d)**2;
       const top=prev[col];
       if(row&&col&&d<1.04){
         const bound=Math.floor(Math.max(corner,left,h,top));
         for(let level=Math.ceil(Math.min(corner,left,h,top));level<=bound;level++){
           let drawing=false;
           function edge(x,y){if(drawing)ctx.lineTo(x,y);else ctx.moveTo(x,y);drawing=!drawing}
           if((corner<level)!==(top<level))edge(u-step+step*(level-corner)/(top-corner),v-step);
           if((top<level)!==(h<level))edge(u,v-step+step*(level-top)/(h-top));
           if((h<level)!==(left<level))edge(u-step+step*(level-left)/(h-left),v);
           if((left<level)!==(corner<level))edge(u-step,v-step+step*(level-corner)/(left-corner));
         }
       }
       prev[col]=h;corner=top;left=h;
     }
   }
   ctx.stroke();frame=requestAnimationFrame(tick)
 }
 seed();
 document.addEventListener('pointermove',move,{passive:true});
 document.addEventListener('pointerdown',move,{passive:true});
 const release=()=>{pressure=0;unlock()};
 window.addEventListener('scroll',release,{passive:true});
 window.addEventListener('blur',release);
 document.addEventListener('pointerleave',release);
 document.addEventListener('pointercancel',release);
 document.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')release()});
})();
