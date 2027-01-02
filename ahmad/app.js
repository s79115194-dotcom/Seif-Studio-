const $ = s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const ar={prev:'العمل السابق',next:'العمل التالي',freeze:'إيقاف الحركة التلقائية أو تشغيلها'},en={
 skip:'Skip to projects',home:'Home',work:'Work',services:'Services',about:'About',talk:'Get in touch',
 hello:'Hi, I’m',name:'AHMED Hassan',role:'Cybersecurity Specialist & Ethical Hacker',
 summary:'I find the way in before an attacker does, and close it behind me.',
 reel:'Play showreel',browse:'Explore work',selected:'Selected work',samples:'Concepts',
 film:'Perimeter sweep',sport:'Incident drill',pulse:'Threat identity',
 edit:'Penetration testing',editInfo:'I test web apps, networks and devices the way an attacker would, then write the report that says what to fix first.',
 motion:'Threat hunting',motionInfo:'I read logs, alerts and traffic to find what got past the tools, then trace how far it went.',
 ads:'Security awareness',adsInfo:'I turn the attacks I find into simulations and training your team actually remembers.',
 bio:'I’m Ahmed Hassan, a cybersecurity specialist and ethical hacker. I look for the one way in that nobody has closed yet, prove it without doing damage, then help you shut it.',
 discuss:'Tell me about your project',project:'Have a project?',wa:'Chat on WhatsApp',back:'Back to top'
};
Object.assign(ar,{menu:'القائمة',seek:'اختيار توقيت العرض التجريبي',mute:'كتم الصوت',open:'فتح العرض',copy:'نسخ البريد الإلكتروني',close:'إغلاق',expand:'ملء الشاشة',play:'تشغيل',pause:'إيقاف مؤقت',demo:'عرض تجريبي',copied:'تم نسخ البريد الإلكتروني',manual:'حدّد البريد الإلكتروني لنسخه',visual:'كسوف شمسي ثم إعلان رياضي وتصميم متحرك بنفسجي'});
Object.assign(en,{menu:'Menu',seek:'Seek through demo',mute:'Mute audio',open:'Open preview',copy:'Copy email address',close:'Close',expand:'Fullscreen',play:'Play',pause:'Pause',demo:'Concept reel',copied:'Email address copied',manual:'Select the address to copy it',visual:'A solar eclipse, a running campaign and a purple motion graphic'});
Object.assign(en,{by:'AHMED Hassan',job1:'Cybersecurity Specialist',job2:'& Ethical Hacker',scroll:'Scroll down',movement:'Motion',freeze:'Pause or resume ambient motion',prev:'Previous project',next:'Next project',behind:'Behind the report',try:'Drag the playhead or switch off a layer to see what changes.',music:'Hardening',musicInfo:'I close the gap, lock down the accounts and permissions behind it, and check the fix still holds a month later.',reset:'Restore layers',bioName:'I’m Ahmed Hassan.',bio:'I start with the way in that nobody closed. Then I prove it without breaking anything, write it down so it can be fixed, and check the fix still holds.',project:'Have a project?',talk:'Let’s talk',editInfo:'I test web apps, networks and cloud accounts the way an attacker would, from recon to the final report.',motionInfo:'I read logs, alerts and traffic to find what got past the tools, then trace it back to the account it came from.'});
Object.assign(en,{color:'Before & after grading',drag:'Slide to compare the same shot with and without the grade.',before:'Before',after:'After',scroll:'Enter the studio'});
en.hint='Play a clip or keep scrolling';ar.freeze='إيقاف أو استئناف الحركة';ar.unmute='تشغيل الصوت';en.unmute='Unmute';ar.color='مقارنة اللقطة قبل وبعد التلوين';
for(const node of all('[data-t]'))ar[node.dataset.t]=node.textContent;
let lang='en',tr=en;
const nav=$('nav'),menu=$('#menu'),dlg=$('dialog'),audio=$('#track'),screenCanvas=$('#screen'),progress=$('#progress'),scrub=$('#scrub'),toggle=$('#toggle');
const icon=(btn,key)=>btn.querySelector('use').setAttribute('href','#'+key);
function menuState(open){
 nav.classList.toggle('visible',open);
 menu.setAttribute('aria-expanded',String(open));icon(menu,open?'x':'bars');
}
menu.onclick=()=>menuState(!nav.classList.contains('visible'));
document.addEventListener('click',e=>{if(!menu.contains(e.target))menuState(false)});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&nav.classList.contains('visible')){menuState(false);menu.focus()}
 if(dlg.open&&custom.hidden&&e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();playPause()}
});
function translate(){
 document.documentElement.lang=lang;
 document.documentElement.dir=lang==='ar'?'rtl':'ltr';
 document.title=lang==='ar'?'أحمد حسن | أمن سيبراني واختبار اختراق':'AHMED Hassan | Cybersecurity Specialist & Ethical Hacker';
 for(const node of all('[data-t]'))node.textContent=tr[node.dataset.t];
 for(const node of all('[data-a]'))node.setAttribute('aria-label',tr[node.dataset.a]);


 $('#feedback').textContent='';document.querySelectorAll('.audio').forEach(btn=>btn.setAttribute('aria-label',audio.muted?tr.unmute:tr.mute));
}

translate();
$('#copyEmail').onclick=async()=>{
 const email=$('#email');let ok=false;
 try{await navigator.clipboard.writeText(email.textContent);ok=true}
 catch{const r=document.createRange();r.selectNodeContents(email);
 const sel=window.getSelection();sel.removeAllRanges();sel.addRange(r);
 try{ok=document.execCommand('copy')}catch{}
 if(ok)sel.removeAllRanges()}
 $('#feedback').textContent=ok?tr.copied:tr.manual;
};
const custom=$('#custom');
const pad=x=>String(Math.floor(x)).padStart(2,'0');
let lo=0,hi=15,frame=0;
function timer(t){return pad(t/60)+':'+pad(t%60)}
function meter(t){
 scrub.value=t;
 $('.ruler').style.setProperty('--pos',(t/Number(scrub.max)*100)+'%');
 $('#tc').textContent='00:'+timer(t)+':'+pad((t%1)*25+.00001);
}
function display(t){
 film.draw(screenCanvas,t);
 $('#now').textContent='00:'+pad(t-lo+.001);
 progress.value=t-lo;
}
function tick(){
 const t=audio.currentTime;
 if(t>=hi-.01){audio.pause();display(hi-.001);return}
 display(t);
 if(!audio.paused&&dlg.open)frame=requestAnimationFrame(tick);
}
function state(){
 let key=audio.paused?'play':'pause';
 toggle.setAttribute('aria-label',tr[key]);icon(toggle,key);
 cancelAnimationFrame(frame);if(!audio.paused)tick();
}
audio.addEventListener('play',state);audio.addEventListener('pause',state);
function play(){audio.play().catch(()=>state())}
function playPause(){
 if(!audio.paused)return audio.pause();
 if(audio.currentTime>=hi-.025||audio.currentTime<lo)audio.currentTime=lo;
 play()
}
let currentFilm=0,sequence=false;
function openReel(n=-1,t=0){
 window.haltDesk?.();
 const demo=n===-2;
 custom.hidden=$('#paging').hidden=demo;
 $('.controls').hidden=screenCanvas.hidden=!demo;
 if(!demo){
   sequence=n===-1;
   currentFilm=sequence?0:n;
   showFilm();return;
 }
 lo=0;hi=15;
 $('#caption').textContent='Security demo';
 screenCanvas.setAttribute('aria-label',tr.visual);
 progress.max=15;$('#length').textContent='00:15';
 const pos=lo+Math.min(t,hi-lo-.08);
 dlg.showModal();audio.currentTime=pos;display(pos);play();
}
function showFilm(){
 const item=portfolio.projects[currentFilm],file=filmURL(item.file,'mp4');
 $('#caption').textContent=item.title+'   ·   '+(currentFilm+1)+' / '+portfolio.projects.length;
 if(!dlg.open)dlg.showModal();
 dlg.classList.toggle('portraitFilm',!!item.vertical);
 custom.poster=filmURL(item.file);
 if(custom.getAttribute('src')!==file)custom.src=file;
 custom.currentTime=0;custom.muted=audio.muted;
 custom.play().catch(()=>{});
}
function advance(step){
 currentFilm=(currentFilm+step+portfolio.projects.length)%portfolio.projects.length;
 showFilm();
}
$('#previous').onclick=()=>advance(-1);
$('#next').onclick=()=>advance(1);
custom.onended=()=>{if(sequence&&dlg.open&&currentFilm<portfolio.projects.length-1)advance(1)};
function cleanup(){
 dlg.classList.remove('portraitFilm');
 custom.pause();audio.pause();cancelAnimationFrame(frame);$('.player').classList.remove('large');
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
}
dlg.addEventListener('close',cleanup);
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
$('#close').onclick=()=>dlg.close();

$('#big').onclick=()=>{openReel(-2,+scrub.value);$('#expandBtn').onclick()};
toggle.onclick=screenCanvas.onclick=playPause;
$('#expandBtn').onclick=async()=>{
 const box=$('.player');
 if(document.fullscreenElement){await document.exitFullscreen();return}
 try{await box.requestFullscreen()}catch{box.classList.toggle('large')}
};
progress.oninput=()=>{let t=Math.min(hi-.012,lo+Number(progress.value));audio.currentTime=t;display(t)};


for(const btn of all('.audio'))btn.onclick=()=>{
 audio.muted=!audio.muted;window.syncSound?.();
 for(const b of all('.audio')){b.setAttribute('aria-pressed',String(audio.muted));b.setAttribute('aria-label',audio.muted?tr.unmute:tr.mute);icon(b,audio.muted?'mute':'sound')}
};

const ready=Promise.all([document.fonts.ready,$('#runner').decode(),$('#eclipse').decode()]);const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
(()=>{ /* 03. In-browser editing desk with a separate audio clock. */
 const monitor=$('#monitor'),line=$('#timeline'),layers=all('.layer'),quick=$('#quick');
 const clock=audio.cloneNode(true);clock.preload='metadata';clock.volume=.64;
 const layer=i=>layers[i].getAttribute('aria-pressed')==='true';
 let position=2.68,loop=0;
 function preview(t){
   position=clamp(t,0,15);
   film.draw(monitor,position,layer(1));meter(position);
   line.value=position;$('.seekzone').style.setProperty('--cursor',(position/15*100)+'%');
 }
 function rewind(t){
   preview(t);clock.currentTime=position
 }
 function refresh(){
   monitor.style.filter=layer(0)?'none':'grayscale(.91) contrast(.73) brightness(1.15)';
   $('.clips').style.opacity=layer(0)?1:.26;
   $('.type').style.opacity=layer(1)?1:.26;
   $('.track').style.opacity=layer(2)?1:.26;
   clock.muted=audio.muted||!layer(2);preview(position)
 }
 window.syncSound=()=>{clock.muted=audio.muted||!layer(2)};
 function loopDesk(){
   preview(clock.currentTime);
   if(!clock.paused)loop=requestAnimationFrame(loopDesk)
 }
 function label(){
   const key=clock.paused?'play':'pause';
   icon(quick,key);quick.setAttribute('aria-label',tr[key])
 }
 clock.onpause=()=>{cancelAnimationFrame(loop);label()};
 clock.onplay=()=>{label();loopDesk()};
 clock.onended=()=>rewind(0);
 window.haltDesk=()=>clock.pause();
 quick.onclick=()=>{
   if(!clock.paused){clock.pause();return}
   if(position>14.96)position=0;
   clock.currentTime=position;clock.play().catch(()=>label())
 };
 layers.forEach((button,i)=>button.onclick=()=>{
   button.setAttribute('aria-pressed',String(!layer(i)));
   if(i===2&&layer(i)&&audio.muted)$('.transport .audio').click();
   refresh()
 });
 $('.restore').onclick=()=>{
   layers.forEach(b=>b.setAttribute('aria-pressed','true'));clock.pause();
   if(audio.muted)$('.transport .audio').click();rewind(2.68);refresh()
 };
 for(const input of [scrub,line])input.oninput=()=>rewind(+input.value);

 document.addEventListener('visibilitychange',()=>{if(document.hidden)clock.pause()});
 new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)clock.pause()}).observe($('.editor'));
 ready.then(()=>refresh());
 const wave=$('#waveform'),ctx=wave.getContext('2d');
 ctx.fillStyle='#60f6d3';
 for(let x=0;x<wave.width;x+=3){
   let y=2+Math.abs(Math.sin(.057*x)*Math.sin(.411*x)*Math.cos(.17*x))*25;
   ctx.fillRect(x,32-y,2,2*y)
 }
})();




