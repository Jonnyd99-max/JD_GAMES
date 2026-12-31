// Street Hoops: deterministic flight and career state. World units are metres.
export const SAVE_KEY='jd-hoops-v1',RIM_Y=3.05,RIM_R=.229,BALL_R=.12,GRAVITY=9.81;
export const COURTS=[
 {name:'The Block',rival:'Mason “Buckets” Hall',subtitle:'Rooftop cage · rookie',skill:.48,accent:'#ff8940',venue:0},
 {name:'Midnight District',rival:'Kai “Switch” Reynolds',subtitle:'City lights · street league',skill:.58,accent:'#41d3f6',venue:1},
 {name:'The City Finals',rival:'Rico “Ice” Santos',subtitle:'Original city final',skill:.68,accent:'#c1a5ff',venue:2},
 {name:'The Foundry',rival:'Dex “Ankle Breaker” Shaw',subtitle:'Converted warehouse · pro circuit',skill:.72,accent:'#ffb373',venue:2},
 {name:'Skyline Invitational',rival:'Alex “Jet” Porter',subtitle:'Rooftop elite · fast defender',skill:.76,accent:'#ffc369',venue:0},
 {name:'Midnight League',rival:'Zion “Lockdown” King',subtitle:'Night court · defensive specialist',skill:.82,accent:'#52d9ff',venue:1},
 {name:'Arena Semifinal',rival:'Jude “Skywalker” Cross',subtitle:'Championship arena · semi-final',skill:.88,accent:'#b8a1ff',venue:3},
 {name:'World Street Finals',rival:'Malik “The Machine” Grant',subtitle:'Championship arena · world title',skill:.94,accent:'#ffcd78',venue:3}
];
export const TOURNAMENT_BONUS=180;
export function regulationRounds(court){return court<=2?7:court<=4?8:court<=6?9:10}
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
 {id:'trainer-blue',name:'Aqua Flight',type:'shoes',colour:'#22c8d8',cost:170},
 {id:'ball-lime',name:'Neon Court',type:'ball',colour:'#a9e847',cost:310,rank:2},
 {id:'ball-coral',name:'Solar Flare',type:'ball',colour:'#ff6154',cost:470,rank:3},
 {id:'ball-royal',name:'Royal Grip',type:'ball',colour:'#7466ff',cost:650,rank:4},
 {id:'ball-mint',name:'Jade Signature',type:'ball',colour:'#0ebf88',cost:850,rank:5},
 {id:'ball-pearl',name:'Pearl Finals',type:'ball',colour:'#e7e1ce',cost:1250,rank:6},
 {id:'ball-gold',name:'Golden Dynasty',type:'ball',colour:'#eeb53f',cost:2000,champion:true},
 {id:'kit-green',name:'Emerald City',type:'kit',colour:'#12a263',cost:280,rank:2},
 {id:'kit-red',name:'Crimson Away',type:'kit',colour:'#bd263b',cost:430,rank:3},
 {id:'kit-blue',name:'Skyline Blue',type:'kit',colour:'#277bc8',cost:600,rank:4},
 {id:'kit-black',name:'Blackout Pro',type:'kit',colour:'#252935',cost:800,rank:5},
 {id:'kit-gold',name:'Championship Gold',type:'kit',colour:'#c99a35',cost:1150,rank:6},
 {id:'kit-cup',name:'Cup Champion',type:'kit',colour:'#c0a3ee',cost:1750,titles:1},
 {id:'trainer-green',name:'Volt Jump',type:'shoes',colour:'#8cde35',cost:320,rank:2},
 {id:'trainer-orange',name:'Sunset Air',type:'shoes',colour:'#f29b36',cost:460,rank:3},
 {id:'trainer-purple',name:'Violet Storm',type:'shoes',colour:'#a05bea',cost:640,rank:4},
 {id:'trainer-black',name:'Midnight Flight',type:'shoes',colour:'#292f3c',cost:850,rank:5},
 {id:'trainer-gold',name:'Finals Edition',type:'shoes',colour:'#e6b440',cost:1250,rank:6},
 {id:'trainer-ice',name:'Perfect Twenty',type:'shoes',colour:'#9adeff',cost:1800,best:20}
];
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const count=(v,def=0)=>Number.isFinite(v)?clamp(Math.floor(v),0,1e8):def;
export function normaliseSave(raw){
 const r=raw&&typeof raw==='object'?raw:{};
 const owned=COSMETICS.filter(c=>!c.cost||Array.isArray(r.owned)&&r.owned.includes(c.id)).map(c=>c.id);
 const equipped=Object.fromEntries(['ball','kit','shoes'].map(t=>[t,COSMETICS.find(c=>c.type===t&&owned.includes(c.id)&&r.equipped?.[t]===c.id)?.id??COSMETICS.find(c=>c.type===t&&!c.cost).id]));
 const legacyChampion=r.version===2?!!r.cityChampion:!!r.champion;
 return {version:2,coins:count(r.coins,100),unlocked:clamp(Math.max(count(r.unlocked),legacyChampion?3:0),0,COURTS.length-1),cityChampion:legacyChampion,champion:r.version===2&&!!r.champion,titles:count(r.titles),
  wins:count(r.wins),matches:count(r.matches),shots:count(r.shots),baskets:Math.min(count(r.baskets),count(r.shots)),best:clamp(count(r.best),0,20),owned,equipped};
}
export function equipmentUnlocked(s,item){
 return s.owned.includes(item.id)||((item.rank==null||s.unlocked>=item.rank)&&(item.titles==null||s.titles>=item.titles)&&(!item.champion||s.champion)&&(item.best==null||s.best>=item.best));
}
export function equipmentRequirement(item){
 return item.champion?'Win the world title':item.titles?'Win the Street Cup':item.best?'Score 20 in 3PT contest':item.rank!=null?'Unlock rival '+(item.rank+1):'Available now';
}
export function buyOrEquip(raw,id){
 const s=normaliseSave(raw),item=COSMETICS.find(c=>c.id===id);if(!item)return {save:s,ok:false};
 if(!s.owned.includes(id)){if(!equipmentUnlocked(s,item)||s.coins<item.cost)return {save:s,ok:false};s.coins-=item.cost;s.owned.push(id)}
 s.equipped[item.type]=id;return {save:s,ok:true};
}
export const pointsFor=spot=>Math.hypot(spot.x,spot.z)>=6.2?3:2;
export function shotType(spot){const d=Math.hypot(spot.x,spot.z);return d<=1.82?'dunk':d<=3.10?'layup':'jump'}
export function newPossession(spot={x:0,z:6.6},court=0){const d=Math.max(.01,Math.hypot(spot.x,spot.z)),gap=1.50-(COURTS[court]?.skill??.5)*.72,scale=Math.max(.2,(d-gap)/d);return {player:{...spot},defender:{x:spot.x*scale,z:Math.max(.65,spot.z*scale)},time:12,travel:0}}
export function pressure(state){
 const p=state.player,d=state.defender,dist=Math.hypot(p.x-d.x,p.z-d.z);
 const front=d.z<=p.z+.18?1:.40;
 return clamp((1.9-dist)/1.38,0,1)*front;
}
const moveTowards=(a,b,step)=>{const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);return d<=step?{...b}:{x:a.x+dx/d*step,z:a.z+dz/d*step}};
export function advancePossession(state,input,seconds,court){
 const dt=clamp(seconds,0,.06),skill=COURTS[court]?.skill??.5,p={...state.player},d={...state.defender};
 let x=clamp(Number(input?.x)||0,-1,1),z=clamp(Number(input?.z)||0,-1,1);
 const length=Math.hypot(x,z);if(length>1){x/=length;z/=length}
 const speed=3.55+(input?.drive?.45:0),next={x:clamp(p.x+x*speed*dt,-6.1,6.1),z:clamp(p.z+z*speed*dt,1.02,8.0)};
 // Physical body collision: a direct drive into a defender stops against their
 // shoulder; moving sideways/downcourt around them creates space.
 let dx=next.x-d.x,dz=next.z-d.z,dist=Math.hypot(dx,dz),separation=.59;
 if(dist<separation){if(dist<.001){dx=p.x-d.x||1;dz=p.z-d.z;dist=Math.hypot(dx,dz)}next.x=clamp(d.x+dx/dist*separation,-6.1,6.1);next.z=clamp(d.z+dz/dist*separation,1.02,8)}
 const target={x:next.x*.77,z:Math.max(.60,next.z-.78)};
 const defender=moveTowards(d,target,(1.24+skill*1.28)*dt);
 const gap=Math.hypot(next.x-defender.x,next.z-defender.z);
 if(gap<separation&&gap>0){defender.x=next.x+(defender.x-next.x)*separation/gap;defender.z=next.z+(defender.z-next.z)*separation/gap}
 return {player:next,defender,time:Math.max(0,state.time-dt),travel:state.travel+Math.hypot(next.x-p.x,next.z-p.z)};
}
// Every rival varies the lane on each possession. The dribble route is
// continuous in world coordinates, independent of frame rate. A stationary
// defender is left behind; the user must track the ball and stay goal-side.
export const DEFENCE_SECONDS=2.75;
export function newDefence(spot,court,round=0){
 const side=spot.x>2?-1:spot.x<-2?1:((court+round)%2?1:-1);
 return {rival:{...spot},origin:{...spot},guard:{x:spot.x,z:Math.max(.65,spot.z-1.02)},elapsed:0,court,round,side};
}
export function blockWindow(state){
 const skill=COURTS[state.court]?.skill??.5;
 return {start:.77+skill*.025,end:.93-skill*.045};
}
const smooth=f=>{f=clamp(f,0,1);return f*f*(3-2*f)};
export function advanceDefence(state,input,seconds){
 const dt=clamp(seconds,0,.06),skill=COURTS[state.court]?.skill??.5,elapsed=Math.min(DEFENCE_SECONDS,state.elapsed+dt);
 const f=elapsed/DEFENCE_SECONDS,side=state.side,o=state.origin;
 // Readable short hesitation then decisive lateral crossover. The final
 // gather is held still during the release so a valid block cannot teleport.
 const sway=-side*(.28+skill*.24)*smooth(f/.20)*(1-smooth((f-.20)/.23));
 const cross=side*(2.05+skill*.72)*smooth((f-.22)/.53);
 const drive=(.77+skill*.42)*smooth((f-.26)/.49);
 const rival={x:clamp(o.x+sway+cross,-5.8,5.8),z:Math.max(1.5,o.z-drive)};
 let x=clamp(Number(input?.x)||0,-1,1),z=clamp(Number(input?.z)||0,-1,1);
 const length=Math.hypot(x,z);if(length>1){x/=length;z/=length}
 let guard={x:clamp(state.guard.x+x*3.7*dt,-6.1,6.1),z:clamp(state.guard.z+z*3.7*dt,.6,8)};
 // Bodies cannot overlap, so chasing straight at the shooter is not enough.
 let dx=guard.x-rival.x,dz=guard.z-rival.z,d=Math.hypot(dx,dz);
 if(d<.56){if(d<.001){dx=0;dz=-1;d=1}guard={x:rival.x+dx*.56/d,z:rival.z+dz*.56/d}}
 return {...state,rival,guard,elapsed};
}
export function blockPosition(state){
 const g=state.guard,r=state.rival,dx=g.x-r.x,dz=g.z-r.z,distance=Math.hypot(dx,dz);
 const hoopDist=Math.max(.01,Math.hypot(r.x,r.z)),front=-(dx*r.x+dz*r.z)/hoopDist;
 return {distance,front,inRange:distance<=1.08&&front>=.18};
}
export function timedContest(state,f){
 const w=blockWindow(state);return f>=w.start&&f<=w.end&&blockPosition(state).inRange;
}

export function shotTarget(spot,contest=0){
 const dist=Math.hypot(spot.x,spot.z);
 const type=shotType(spot);
 return {centre:type==='dunk'?.58:type==='layup'?.60:clamp(.37+dist*.052,.53,.79),half:clamp((type==='dunk'?.085:type==='layup'?.080:.073)-contest*.045,.028,.085)};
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
 const type=shotType(spot),dist=Math.hypot(spot.x,spot.z)||1;
 if(type==='dunk'){
  const initial={x:spot.x/dist*.38,y:3.54,z:spot.z/dist*.38},time=.34;
  const vy=(RIM_Y-initial.y+.5*GRAVITY*time*time)/time;
  endpoint.x+=Math.sign(aim)*Math.max(0,Math.abs(aim)-.10)*.15;
  return {initial,velocity:{x:(endpoint.x-initial.x)/time,y:vy,z:(endpoint.z-initial.z)/time},quality,green,error,type};
 }
 const initial={x:spot.x,y:type==='layup'?2.24:2.05,z:spot.z};
 const apex=(type==='layup'?3.93:4.48)+dist*.10;
 const vy=Math.sqrt(2*GRAVITY*(apex-initial.y));
 const time=(vy+Math.sqrt(Math.max(0,vy*vy-2*GRAVITY*(RIM_Y-initial.y))))/GRAVITY;
 return {initial,velocity:{x:(endpoint.x-initial.x)/time,y:vy,z:(endpoint.z-initial.z)/time},quality,green,error,type};
}
export function simulateShot(shot){
 const p={...shot.initial},v={...shot.velocity},frames=[],events=shot.blocked?[{type:'block',time:0}]:[];let made=false,hitRim=false,hitBoard=false,scoreAt=null;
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
 return {frames,made,hitRim,hitBoard,scoreAt,events,quality:shot.quality,green:shot.green,type:shot.type,blocked:!!shot.blocked};
}
export function newRun(mode='duel',court=0,tournament=false){return {mode:mode==='contest'?'contest':'duel',court:clamp(count(court),0,COURTS.length-1),tournament:!!tournament,round:0,you:0,rival:0,attempts:0,makes:0,finished:false,settled:false}}
export const contestSpot=run=>SPOTS[Math.min(4,Math.floor(run.round/3))];
export function roundScore(run,made,spot,opponentMade=false,opponentSpot=spot){
 if(run.finished)return run;
 const contest=run.mode==='contest',round=run.round+1;
 const you=run.you+(made?(contest?(run.round%3===2?2:1):pointsFor(spot)):0);
 const rival=run.rival+(!contest&&opponentMade?pointsFor(opponentSpot):0);
 const limit=regulationRounds(run.court);const finished=contest?round>=15:round>=limit&&(you!==rival||round>=limit+3);
 return {...run,round,you,rival,attempts:run.attempts+1,makes:run.makes+Number(made),finished};
}
export function settle(raw,run){
 const save=normaliseSave(raw);
 if(!run.finished||run.settled)return {save,run,reward:0};
 const duel=run.mode==='duel',won=duel&&run.you>run.rival;
 const reward=duel?25+run.makes*7+(won?70+run.court*25:0):15+run.you*5;
 save.coins+=reward;save.shots+=run.attempts;save.baskets+=run.makes;
 if(duel){save.matches++;if(won){save.wins++;if(!run.tournament){save.unlocked=Math.max(save.unlocked,Math.min(COURTS.length-1,run.court+1));if(run.court===2)save.cityChampion=true;if(run.court===COURTS.length-1)save.champion=true}}}
 else save.best=Math.max(save.best,run.you);
 return {save,run:{...run,settled:true},reward};
}
export function rivalRelease(court,spot,random,blocked,coverage=0){
 const skill=COURTS[court].skill,target=shotTarget(spot);
 const error=(random()-.5)*(.63-skill*.43+coverage*.12)+(blocked?.19:0);
 const aim=(random()-.5)*(.90-skill*.60+coverage*.12)+(blocked?.28:0);
 const shot=releaseShot(spot,clamp(target.centre+error,0,1),aim,0);
 if(blocked){
  // A well-timed defender actually knocks the released ball off its path.
  // The same collision/flight engine determines the outcome.
  shot.velocity={x:shot.velocity.x*.25+(spot.x<0?-2.8:2.8),y:Math.min(.85,shot.velocity.y*.24),z:shot.velocity.z*.42};
  shot.blocked=true;shot.green=false;shot.quality='SHOT BLOCKED';
 }
 return shot;
}

export function newTournament(unlocked){
 const end=clamp(count(unlocked)+1,2,COURTS.length-1);
 return {opponents:[end-2,end-1,end],stage:0,finished:false,won:false,credited:false};
}
export function advanceTournament(raw,bracket,run){
 const save=normaliseSave(raw);
 if(bracket.finished||!run.finished||!run.settled||run.court!==bracket.opponents[bracket.stage]||!run.tournament)return {save,bracket,reward:0};
 if(run.you<=run.rival)return {save,bracket:{...bracket,finished:true,won:false},reward:0};
 if(bracket.stage<2)return {save,bracket:{...bracket,stage:bracket.stage+1},reward:0};
 if(bracket.credited)return {save,bracket,reward:0};
 save.titles++;save.coins+=TOURNAMENT_BONUS;
 return {save,bracket:{...bracket,finished:true,won:true,credited:true},reward:TOURNAMENT_BONUS};
}

// Full-player camera stays above the ground, framed around both hoop and feet.
export function fullBodyCamera(spot,aspect=1){
 const dist=Math.max(.01,Math.hypot(spot.x,spot.z)),nx=spot.x/dist,nz=spot.z/dist;
 const narrow=aspect<.85,back=narrow?4.6:4.9,side=narrow?.65:1.05;
 return {position:[spot.x+nx*back+nz*side,2.75,spot.z+nz*back-nx*side],
  target:[spot.x*.43,1.25+.38*clamp((3.5-dist)/2.5,0,1),spot.z*.43],fov:narrow?58:50};
}
