// MP4 paths are resolved only when a film is requested.
const portfolio = {
 projects:[
  {title:'Attack Surface',file:'maps',category:'Network mapping',time:'00:27',text:'Every exposed host, port and service on one map, ranked by what an attacker would try first.',tag:'Reconnaissance'},
  {title:'Phish Kit',file:'airpods',category:'Awareness campaign',time:'00:15',text:'A live phishing simulation that shows the team exactly which link they would have clicked.',tag:'Social engineering',vertical:true,stills:['airpods-1','airpods-2']},
  {title:'Breach Report',file:'clean-sunset',category:'Incident write-up',time:'00:22',text:'From the first alert to the final report: how they got in, what they touched, what it cost.',tag:'Incident response'},
  {title:'Red Team',file:'air-car',category:'Full-scope test',time:'01:23',text:'Two weeks inside the network, from one exposed login to the admin panel.',tag:'Offensive security',vertical:true,stills:['air-car-1','air-car-2']},
  {title:'Zero Trust',file:'clean-blue',category:'Architecture review',time:'00:19',text:'Every request authenticated, every path logged, nothing trusted just because it is inside.',tag:'Hardening'},
  {title:'Dark Web Watch',file:'hikaya',category:'Threat monitoring',time:'00:32',text:'Leaked credentials and stolen sessions tracked back to the account they belong to.',tag:'Threat intel',vertical:true,stills:['hikaya-1','hikaya-2']},
  {title:'Cloud Posture',file:'clean-blue',category:'Cloud security review',time:'00:24',text:'A public bucket, an over-privileged role and a key that never expired: one cloud account opened up in a morning.',tag:'Cloud security'},
  {title:'Threat Hunt',file:'maps',category:'Detection engineering',time:'00:18',text:'A quiet beacon that fired twice a day, found by hand, then turned into a rule that catches it the first time.',tag:'Threat hunting',vertical:true,stills:['hikaya-2','clean-blue']}
 ]
};
const filmURL=(name,ext='webp')=>{
 const node=document.getElementById('media-'+name+'-'+ext);
 if(!node)return 'films/'+name+'.'+ext;
 if(!node.localURL){
   const raw=atob(node.textContent);
   const data=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i);
   node.localURL=URL.createObjectURL(new Blob([data],{type:ext==='mp4'?'video/mp4':'image/webp'}));
   node.textContent='';
 }
 return node.localURL;
};
