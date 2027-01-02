(()=>{
 const root=document.documentElement,body=document.body,rail=$('#rail'),header=$('header'),theme=$('#theme');
 const motion=$('#motion'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
 portfolio.projects.forEach((item,i)=>{
   const card=$('#filmCard').content.firstElementChild.cloneNode(true);
   card.id='p'+i;
   card.querySelector('strong').textContent=item.title;
   card.querySelector('small').textContent=item.category;
   card.querySelector('.cardInfo p').textContent=item.text;
   card.querySelector('.cardInfo>span').textContent=item.tag+'   ·   '+item.time;
   const frame=card.querySelector('.frame');
   frame.setAttribute('aria-label','Play '+item.title);
   if(item.vertical)frame.classList.add('triptych');
   const images=item.vertical?[item.stills[0],item.file,item.stills[1]]:[item.file];
   for(const name of images){
      const img=new Image();img.alt='';img.src=filmURL(name);img.loading='lazy';frame.append(img)
   }
   frame.onclick=card.querySelector('.watch').onclick=()=>openReel(i);
   $('#projects').append(card);
 });
 const sections=all('main section[id],footer'),tabs=all('#links a'),cards=all('.project');
 const sheets=all('.sheet'),stack=$('.stack'),skills=all('.skill'),manifesto=$('#manifesto');
 const portal=$('#portal'),zoom=$('#portal h2'),work=$('#work');
 let still=reduce.matches,queued=false,last;
 function fit(){
   const mobile=innerWidth<=innerHeight;
   all('#home h1 span').forEach((el,i)=>{
    const target=innerWidth*(mobile?(i?.86:.60):(i?.342:.316));
    el.style.transform='scaleX('+target/el.offsetWidth+')';
   });
   positionTab();
 }
 function positionTab(){
   const tab=$('#links a.hot'),mark=$('.activeTab'),icon=$('.identity svg'),b=rail.getBoundingClientRect();
   const active=tab&&innerWidth>880,box=(active?tab:icon).getBoundingClientRect();
   const left=box.x-b.x-1;
   $('#bot').style.left=(left+box.width/2)+'px';
   mark.style.opacity=active?1:0;
   if(active){mark.style.left=left+'px';mark.style.width=box.width+'px'}
 }
 function render(){
   queued=false;
   const H=innerHeight,W=innerWidth;
   const lip=Math.min(1,Math.max(0,scrollY/H*3));
   if(scrollY<1.3*H)root.style.setProperty('--lip',still?'0px':(-1.2*lip)+'vw');
   const current=sections.filter(s=>s.getBoundingClientRect().top<H*.35).at(-1)||sections[0];
   const name=current.id==='portal'?'work':current.id;
   header.classList.toggle('dark',body.classList.contains('night')||!!sections.filter(s=>s.getBoundingClientRect().top<=70).at(-1)?.closest('.ink'));
   header.classList.toggle('pinned',scrollY>55);
   if(last!==name){
     tabs.forEach(a=>{const active=a.hash==='#'+name;a.classList.toggle('hot',active);if(active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
     last=name;positionTab();
   }
   const fg=manifesto.getBoundingClientRect();
   if(fg.top<1.3*H&&fg.bottom>-H){
     const words=all('#manifesto [lang='+lang+'] em'),len=words.length;
     const n=clamp((H*.91-fg.top)/(H*.50+fg.height*.36))*len;
     words.forEach((em,i)=>em.style.opacity=still?1:.29+.71*clamp(n-i+.3));
   }
   const grid=$('.skillGrid').getBoundingClientRect();
   if(grid.top<1.35*H&&grid.bottom>-.5*H){
     const mobile=W<=720,b=skills[0].getBoundingClientRect();
     const p=clamp((H*(mobile?.48:.50)-b.top)/b.height-.5,0,3.6);
     const gap=Math.min(W*(mobile?.119:.076),H*(mobile?.06:.129));
     const finish=still?0:clamp((p-3.05)*2.3);
     stack.style.transform='rotateX('+(55-48*finish)+'deg) rotateZ('+(-26+22*finish)+'deg) scale('+(1-finish*.09)+')';
     // Compact the preceding layers while making space for the active panel.
     const focus=Math.min(p,3);
     sheets.forEach((s,i)=>{
       const prior=clamp(focus-i),ahead=clamp(i-focus);
       const lift=clamp(focus+1-i);
       const dz=((1.5-i)*.47+prior*.96-ahead*.99+lift*.19)*gap;
       s.style.transform='translateZ('+(dz*(1-finish))+'px)';
       s.style.filter='brightness('+(1-.52*prior-.39*ahead)+')';
       s.style.opacity=1-finish*(i===3?0:1);
     });
   }
   const enter=portal.getBoundingClientRect();
   if(enter.top<1.4*H&&enter.bottom>0){
     const z=still?0:clamp(-enter.top/(H*.97));
     zoom.style.transform='scale('+(1+Math.pow(z,4)*40)+')';
     $('#portal>div').style.background='rgba(246,244,255,'+clamp((z-.68)*4)+')';
   }
   const currentCard=cards.filter(card=>card.getBoundingClientRect().top<=H*.58).length;
   work.style.setProperty('--wash',['#e3d5ff','#d0e7f8','#fce3cb','#e6d8e2','#d8dffa','#ead2c4'][Math.max(0,currentCard-1)]);
   cards.slice(0,-1).forEach((card,i)=>{
      const b=cards[i+1].getBoundingClientRect();
      const blend=still||getComputedStyle(card).position!=='sticky'?0:clamp((H*.95-b.top)/(.84*H));
      card.style.transform='translateY('+(-18*blend)+'px) scale('+(1-blend*.065)+')';
      card.style.filter=blend?'brightness('+(1-blend*.23)+')':'';
   })
 }
 function schedule(){if(!queued){queued=true;requestAnimationFrame(render)}}
 for(const el of all('#manifesto span')){
   const words=el.textContent.split(' ');el.textContent='';
   for(const word of words){const em=document.createElement('em');em.textContent=word;el.append(em,' ')}
 }
 new ResizeObserver(()=>{fit();schedule()}).observe(rail);
 window.addEventListener('resize',()=>{fit();schedule()});
 window.addEventListener('scroll',schedule,{passive:true});
 root.style.setProperty('--relief','url(assets/contours.png)');
 window.setPalette=()=>{
   const dark=body.classList.toggle('night');theme.setAttribute('aria-pressed',dark);
   theme.innerHTML=dark?'<svg viewBox="0 0 24 24"><path fill="currentColor" d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z"/></svg>':'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/></svg>';
   render()
 };
 for(const link of all('a[href^="#"]')){
   link.addEventListener('click',e=>{
      if(e.ctrlKey||e.metaKey||!link.hash)return;
      e.preventDefault();$(link.hash).scrollIntoView({behavior:still?'instant':'smooth'});
   });
 }
 function preferences(){
   body.classList.toggle('still',still);
   motion.setAttribute('aria-pressed',still);
   motion.textContent=lang==='en'?(still?'Resume motion':'Pause motion'):(still?'تشغيل الحركة':'إيقاف الحركة');
   theme.setAttribute('aria-label',lang==='ar'?'تغيير ألوان الموقع':'Switch color theme');
   $('#bot').setAttribute('aria-label',lang==='ar'?'إعادة المقدمة':'Replay intro');
   schedule();
 }
 motion.onclick=()=>{still=!still;preferences()};
 $('.comparison input').oninput=e=>$('.comparison').style.setProperty('--cut',e.target.value+'%');
 const needs=$('#need'),dates=$('#when'),wa=$('#wa'),contact=wa.href;
 function draft(){
   const who=$('#client').value.trim(),note=$('.notes textarea').value.trim();
   const greeting=lang==='ar'?'أهلًا أحمد'+(who?'، أنا '+who:'')+'.':'Hi Ahmad'+(who?', I’m '+who:'')+'.';
   const msg=encodeURIComponent([greeting,(lang==='ar'?'محتاج ':'I need ')+needs.value+'.',(lang==='ar'?'موعد التسليم المطلوب ':'Delivery ')+dates.value+'.',note].filter(Boolean).join('\n'));
   wa.href=contact+'?text='+msg;
   $('#send').href=$('#email').href+'?subject='+encodeURIComponent(needs.value)+'&body='+msg;
 }
 $('.brief').addEventListener('input',draft);
 function options(){
   const arabic=lang==='ar';
   for(const [field,names] of [[needs,arabic?['اختبار اختراق','اختبار فريق أحمر','مراجعة أمنية','مراجعة أمن السحابة','مراقبة وتتبّع التهديدات','استجابة حادث','تدريب توعية','تأمين موقع','الاستعداد للامتثال']:['a penetration test','a red team engagement','a security audit','a cloud security review','threat monitoring','incident response','awareness training','website hardening','compliance readiness']],[dates,arabic?['مرن','خلال ٤٨ ساعة','خلال أسبوع','خلال أسبوعين','خلال شهر']:['is flexible','within 48 hours','within one week','in two weeks','in a month']]]){
     const index=field.selectedIndex;field.replaceChildren(...names.map(s=>new Option(s,s)));field.selectedIndex=Math.max(0,index);
   }
   draft();preferences();fit();
 }

 options();render();
 for(const btn of all('[data-play]'))btn.onclick=()=>openReel(+btn.dataset.play);
 ready.then(()=>{
   fit();schedule();
   $('#motionExample').src=filmURL('clean-sunset');
   const mix=$('.mixing canvas').getContext('2d');
   mix.fillStyle='#0f1126';mix.fillRect(0,0,800,450);
   for(let j=0;j<5;j++){
     mix.fillStyle=['#9766fd','#4bd0ee','#ae8beb','#48d3b9','#357fb8'][j];
     for(let x=0;x<770;x+=3){
       const h=4+32*Math.abs(Math.sin(x*.2+j)*Math.cos(x*.033-j)*Math.cos(x*.007*j));
       mix.fillRect(x+15,j*85+55-h,2,h*2)
     }
   }
   mix.fillStyle='white';mix.fillRect(530,0,2,450);
 });
})();
