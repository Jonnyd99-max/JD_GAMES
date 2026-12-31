// Street Hoops: deterministic flight and career state. World units are metres.
export const SAVE_KEY='jd-hoops-v1',RIM_Y=3.05,RIM_R=.229,BALL_R=.12,GRAVITY=9.81;
export const COURTS=[
 {name:'The Block',rival:'Mason “Buckets” Hall',subtitle:'Rooftop cage · sunset',skill:.52,accent:'#ff8940',price:0},
 {name:'Midnight District',rival:'Kai “Switch” Reynolds',subtitle:'City lights · street championship',skill:.68,accent:'#41d3f6',price:0},
 {name:'The Finals',rival:'Rico “Ice” Santos',subtitle:'Indoor arena · title night',skill:.82,accent:'#c1a5ff',price:0}
];
export const SPOTS=[{x:-5.4,z:3.55,label:'Left corner'},{x:-3.7,z:5.55,label:'Left wing'},{x:0,z:6.6,label:'Top of key'},{x:3.7,z:5.55,label:'Right wing'},{x:5.4,z:3.55,label:'Right corner'}];
export const DUEL_SPOTS=[{x:-3.35,z:4.4,label:'Left drive'},{x:0,z:6.6,label:'Deep shot'},{x:3.35,z:4.4,label:'Right drive'}];
export const COSMETICS=[
 {id:'classic',name:'Heritage leather',type:'ball',colour:'#e17b30',cost:0},
 {id:'ice',name:'Glacier Pro',type:'ball',colour:'#64bfed',cost:180},
 {id:'onyx',name:'Blacktop Elite',type:'ball',colour:'#343943',cost:260},
 {id:'white',name:'Home whites',type:'kit',colour:'#e3e8ea',cost:0},
 {id:'orange',name:'Heat jersey',type:'kit',colour:'#e36d30',cost:150},
 {id:'purple',name:'Night violet',type:'kit',colour:'#9259ed',cost:220},
 {id:'trainer-white',name:'Court Classics',type:'shoes',colour:'#eef2f6',cost:0},
 {id:'trainer-red',name:'Crimson Highs',type:'shoes',colour:'#d53b4b',cost:110},
 {id:'trainer-blue',name:'Aqua Flight',type:'shoes',colour:'#22c8d8',cost:170}
];
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const count=(v,def=0)=>Number.isFinite(v)?clamp(Math.floor(v),0,1e8):def;
export function normaliseSave(raw){
 const r=raw&&typeof raw==='object'?raw:{};
 const owned=COSMETICS.filter(c=>!c.cost||Array.isArray(r.owned)&&r.owned.includes(c.id)).map(c=>c.id);
 const equipped=Object.fromEntries(['ball','kit','shoes'].map(t=>[t,COSMETICS.find(c=>c.type===t&&owned.includes(c.id)&&r.equipped?.[t]===c.id)?.id??COSMETICS.find(c=>c.type===t&&!c.cost).id]));
 return {coins:count(r.coins,100),unlocked:clamp(count(r.unlocked),0,COURTS.length-1),champion:!!r.champion,
  wins:count(r.wins),matches:count(r.matches),shots:count(r.shots),baskets:Math.min(count(r.baskets),count(r.shots)),best:clamp(count(r.best),0,20),owned,equipped};
}
export function buyOrEquip(raw,id){
 const s=normaliseSave(raw),item=COSMETICS.find(c=>c.id===id);if(!item)return {save:s,ok:false};
 if(!s.owned.includes(id)){if(s.coins<item.cost)return {save:s,ok:false};s.coins-=item.cost;s.owned.push(id)}
 s.equipped[item.type]=id;return {save:s,ok:true};
}
export const pointsFor=spot=>Math.hypot(spot.x,spot.z)>=6.2?3:2;
export function shotTarget(spot,contest=0){
 const dist=Math.hypot(spot.x,spot.z);
 return {centre:clamp(.37+dist*.052,.53,.79),half:clamp(.073-contest*.042,.029,.073)};
}
// Hold rises to full charge in 1.3 seconds, then drops for a second chance.
export function meter(ms){const t=Math.max(0,ms)/1300%2;return t<=1?t:2-t}
export function releaseShot(spot,charge,aim=0,contest=0){
 const target=shotTarget(spot,contest),error=charge-target.centre;
 const green=Math.abs(error)<=target.half&&Math.abs(aim)<=.10;
 const quality=green?'GREEN RELEASE':Math.abs(aim)>.10?'OFF LINE':error<0?'SHORT': 'LONG';
 // Launch solved against a physically meaningful apex and landing plane;
 // release error sets long/short displacement, swipe sets horizontal error.
 // Green still requires actual hoop entry; no forced make flag.
 const normalized=error/target.half;
 const depthError=Math.sign(error)*(.020*Math.min(1,Math.abs(normalized))+Math.max(0,Math.abs(error)-target.half)*4.0);
 const endpoint={x:Math.sign(aim)*(.025*Math.min(1,Math.abs(aim)/.10)+Math.max(0,Math.abs(aim)-.10)*.75),y:RIM_Y,z:-depthError};
 const fade=contest*.006*Math.sign(spot.x||1);
 endpoint.x+=fade;
 const initial={x:spot.x,y:2.05,z:spot.z};
 const apex=4.48+Math.hypot(spot.x,spot.z)*.10;
 const vy=Math.sqrt(2*GRAVITY*(apex-initial.y));
 const time=(vy+Math.sqrt(Math.max(0,vy*vy-2*GRAVITY*(RIM_Y-initial.y))))/GRAVITY;
 return {initial,velocity:{x:(endpoint.x-initial.x)/time,y:vy,z:(endpoint.z-initial.z)/time},quality,green,error};
}
export function simulateShot(shot){
 const p={...shot.initial},v={...shot.velocity},frames=[],events=[];let made=false,hitRim=false,hitBoard=false,scoreAt=null;
 const dt=1/240;
 for(let step=0;step<840;step++){
  const prev={...p};v.y-=GRAVITY*dt;p.x+=v.x*dt;p.y+=v.y*dt;p.z+=v.z*dt;
  // Backboard is a rectangle centred behind the hoop.
  if(prev.z>-.43+BALL_R&&p.z<=-.43+BALL_R&&Math.abs(p.x)<.92+BALL_R&&p.y>2.88-BALL_R&&p.y<3.99+BALL_R){
   p.z=-.43+BALL_R;v.z=Math.abs(v.z)*.71;v.x*=.88;v.y*=.88;hitBoard=true;events.push({type:'board',time:step*dt});
  }
  // Closest point on a torus rim centreline, using the combined sphere/tube radii.
  const radial=Math.hypot(p.x,p.z);
  if(!made&&radial>.00001&&Math.abs(p.y-RIM_Y)<.15&&Math.abs(radial-RIM_R)<.145){
   const qx=p.x*RIM_R/radial,qz=p.z*RIM_R/radial;
   const dx=p.x-qx,dy=p.y-RIM_Y,dz=p.z-qz,d=Math.hypot(dx,dy,dz),min=BALL_R+.018;
   if(d<min&&d>.00001){const nx=dx/d,ny=dy/d,nz=dz/d,dot=v.x*nx+v.y*ny+v.z*nz;
    p.x=qx+nx*min;p.y=RIM_Y+ny*min;p.z=qz+nz*min;
    if(dot<0){v.x-=1.58*dot*nx;v.y-=1.58*dot*ny;v.z-=1.58*dot*nz;v.x*=.91;v.z*=.91;hitRim=true;events.push({type:'rim',time:step*dt});}
   }
  }
  if(!made&&prev.y>=RIM_Y&&p.y<RIM_Y&&v.y<0&&Math.hypot(p.x,p.z)<=RIM_R-BALL_R+.012){
   made=true;scoreAt=step*dt;events.push({type:'swish',time:scoreAt});v.x*=.31;v.z*=.31;v.y*=.67;
  }
  if(p.y<BALL_R){p.y=BALL_R;if(v.y<-.5){v.y=-v.y*.47;v.x*=.77;v.z*=.77;events.push({type:'bounce',time:step*dt})}else v.y=0}
  if(step%4===0)frames.push({...p});
  if(step>170&&p.y===BALL_R&&Math.abs(v.y)<.1)break;
  if(Math.abs(p.x)>18||Math.abs(p.z)>18)break;
 }
 return {frames,made,hitRim,hitBoard,scoreAt,events,quality:shot.quality,green:shot.green};
}
export function newRun(mode='duel',court=0){return {mode:mode==='contest'?'contest':'duel',court:clamp(count(court),0,2),round:0,you:0,rival:0,attempts:0,makes:0,finished:false,settled:false}}
export const contestSpot=run=>SPOTS[Math.min(4,Math.floor(run.round/3))];
export function roundScore(run,made,spot,opponentMade=false,opponentSpot=spot){
 if(run.finished)return run;
 const contest=run.mode==='contest',round=run.round+1;
 const you=run.you+(made?(contest?(run.round%3===2?2:1):pointsFor(spot)):0);
 const rival=run.rival+(!contest&&opponentMade?pointsFor(opponentSpot):0);
 const finished=contest?round>=15:round>=7&&(you!==rival||round>=10);
 return {...run,round,you,rival,attempts:run.attempts+1,makes:run.makes+Number(made),finished};
}
export function settle(raw,run){
 const save=normaliseSave(raw);
 if(!run.finished||run.settled)return {save,run,reward:0};
 const duel=run.mode==='duel',won=duel&&run.you>run.rival;
 const reward=duel?25+run.makes*7+(won?70+run.court*25:0):15+run.you*5;
 save.coins+=reward;save.shots+=run.attempts;save.baskets+=run.makes;
 if(duel){save.matches++;if(won){save.wins++;save.unlocked=Math.max(save.unlocked,Math.min(2,run.court+1));if(run.court===2)save.champion=true}}
 else save.best=Math.max(save.best,run.you);
 return {save,run:{...run,settled:true},reward};
}
export function rivalRelease(court,spot,random,blocked){
 const skill=COURTS[court].skill,target=shotTarget(spot);
 const error=(random()-.5)*(.63-skill*.43)+(blocked?.19:0);
 const aim=(random()-.5)*(.90-skill*.60)+(blocked?.28:0);
 return releaseShot(spot,clamp(target.centre+error,0,1),aim,0);
}
