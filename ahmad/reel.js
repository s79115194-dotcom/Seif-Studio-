/* Time is in seconds. Each scene is seekable and also supplies its gallery poster. */
const film = (() => {
  const pi=Math.PI, tau=2*pi, cos=Math.cos, sin=Math.sin;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>1-Math.pow(1-clamp(x),4);
  const cut=[0,4.5,9.08,13.54,15];
  const sky=document.getElementById('eclipse'), runner=document.getElementById('runner');
  const amber='#ff632a',lime='#dbfc03',black='#080808',white='#fff8f1';
  function fill(c,col,x=0,y=0,w=1600,h=900){c.fillStyle=col;c.fillRect(x,y,w,h)}
  let titles=true;
  function word(c,text,x,y,size,color,weight=800,space=0){
    if(!titles)return;
    c.save();c.font=weight+' '+size+'px Alexandria, sans-serif';c.fillStyle=color;
    c.textAlign='center';c.direction='ltr';c.textBaseline='middle';c.letterSpacing=space+'px';
    c.fillText(text,x+space/2,y);c.restore();
  }
  function flare(c,x,y,r,color){
    let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');
    fill(c,g,x-r,y-r,r*2,r*2);
  }
  function eclipse(c,t){
    const start=ease(t/.84), end=ease((t-4.05)/.48),a=1.16-start*.16+end*.17;
    c.save();c.translate(800,450);c.scale(a,a);c.translate(-800,-450);
    if(sky.naturalWidth)c.drawImage(sky,-29,0,1800,900);
    c.restore();
    fill(c,'rgba(6,5,4,'+(.12+.82*(1-start))+')');
    c.globalCompositeOperation='lighter';
    for(let i=0;i<165;i++){
      const x=(i*193+75*t*(1+i%4/5))%1700-70,y=900-(i*67+50*t+18*sin(i+t))%945;
      const r=.6+(i%8)/5;
      fill(c,'rgba(255,104,28,'+(.27+.22*sin(i+4*t))+')',x,y,1.5*r,r);
    }
    flare(c,442+195*cos(2.2+t*.76),355+195*sin(2.2+t*.76),148,'#ee5219bb');
    c.globalCompositeOperation='source-over';
    let tx=1142;
    c.save();c.translate(tx,450);
    c.scale(1-end*.25,1-end*.25);
    const length=titles?ease(t/.85)*296*(1-end):0;
    fill(c,amber,-length,-86,length*2,2);
    fill(c,amber,-length,86,length*2,2);
    c.beginPath();c.rect(-355,-86,710,172);c.clip();
    for(let i=0;i<7;i++){
      let p=ease((t-.42-.084*i)/.65);
      word(c,'ECLIPSE'[i],(i-3)*(83+t*1.5),145-145*p-150*end,93,white,450);
    }
    c.restore();
    c.globalAlpha=ease((t-1.18)/.54)*(1-end);
    word(c,'A   F I L M   I N   S H A D O W',tx,602,18,'#ffab79',500,3);
    c.globalAlpha=1;
  }
  function move(c,t){
    const beat=t/.57, part=Math.floor(beat), f=beat-part;
    const push=ease(f),offset=350*(1-push);
    fill(c,lime);
    if(titles&&[0,3,6].includes(part)){
      const text=part===3?'FASTER':'MOVE';
      c.save();c.transform(1,0,-.18,1,78,0);
      for(let i=-1;i<4;i++){
        let y=i*311+134+f*45;
        word(c,text,790+(i%2?-1:1)*offset,y,part===3?355:436,black,900,-23)
      }
      c.restore();
    }else{
      const close=part===2||part===5;
      c.save();
      if(runner.naturalWidth){
        if(close)c.drawImage(runner,-1230+offset*.72,-124,3280,1844);
        else c.drawImage(runner,0,0,1600,900);
      }
      c.restore();
      if(close){
        fill(c,black,0,720,1600,180);
        for(let i=0;i<5;i++) word(c,'→',i*370-95+push*235,799,193,lime,800);
      }else{
        c.save();c.transform(1,0,-.16,1,95,0);
        word(c,part===4?'FASTER':'MOVE',800-offset,648,part===4?281:357,white,900,-10);c.restore()
      }
    }
    if(t<.13 || (part===7 && f>.73)){
      fill(c,black,0,0,1600,t<.13?900*(1-ease(t/.13)):900*ease((f-.73)/.3));
    }
  }
  function pulse(c,t){
    fill(c,'#090521');
    flare(c,800,460,860,'#4f19ce');
    const u=t*1.36,drop=1-ease(t/.65),finish=ease((t-3.87)/.59);
    const amp=.85+.1*cos(t*11)+.8*drop+1.9*finish;
    c.save();c.translate(800,450);c.scale(amp,amp);c.rotate(-.4);
    const ring=[];
    for(let i=0;i<156;i++){
      let v=i*tau/156, q=2*v+u, z=190*sin(q), r=381+61*cos(3*v+u);
      ring.push({v,q,z,r});
    }
    ring.sort((a,b)=>a.z-b.z);
    for(const {v,q,z,r} of ring){
      const d=1400/(1400-z),x=r*cos(v)*d,y=r*sin(v)*d*.81;
      c.lineWidth=2+d*2.3;
      c.beginPath();
      c.ellipse(x,y,(175+72*sin(q))*d,(72+40*cos(q))*d,v+sin(q)*.8,0,tau);
      const g=c.createLinearGradient(x-115,y-100,x+155,y+115);
      g.addColorStop(0,'#34149a');g.addColorStop(.2,'#83c3ff');g.addColorStop(.4,'#4823d5');g.addColorStop(.65,'#d7baff');g.addColorStop(.87,'#9e5aff');g.addColorStop(1,'#3116ab');
      c.strokeStyle=g;c.stroke();
    }
    c.restore();
    c.save();c.translate(800,450);
    const open=ease((t-.25)/.56)*(1-finish);
    c.scale(1,open+.001);c.shadowColor='#1b084b';c.shadowBlur=26;
    word(c,'PULSE',0,0,174,white,850,-10+finish*135);c.restore();
  }
  const outro=new Image();outro.src='assets/exit.webp';
  function mark(c,t){
    if(titles&&outro.naturalWidth){
      const i=Math.min(35,Math.floor(t*25));
      c.drawImage(outro,(i%6)*800,Math.floor(i/6)*450,800,450,0,0,1600,900);
      return;
    }
    fill(c,black);
    if(!titles){pulse(c,t+2);return}
    let p=ease(t/.35);
    c.save();c.translate(800,450);c.scale(1+(.5-.5*p),1+(.5-.5*p));
    c.beginPath();c.rect(-700,-90,1400,180);c.clip();
    c.font='850 106px Alexandria, sans-serif';c.letterSpacing='-3px';const left=c.measureText('AHMED').width,right=c.measureText('HASSAN').width;
    word(c,'AHMED',-(right+42)/2,164*(1-p),106,white,850,-3);
    word(c,'HASSAN',(left+42)/2,-164*(1-p),106,'#67dfff',850,-3);c.restore();
  }
  function draw(canvas,time,show=true){
    titles=show;
    const c=canvas.getContext('2d',{alpha:false});
    c.save();c.scale(canvas.width/1600,canvas.height/900);
    const n=time<cut[1]?0:time<cut[2]?1:time<cut[3]?2:3;
    [eclipse,move,pulse,mark][n](c,time-cut[n]);
    c.restore();
  }
  return {cut,draw};
})();

