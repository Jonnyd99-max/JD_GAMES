// JD Golf — original 1v1 tour golf. Pure deterministic model: the guide
// preview and the played shot share simulateShot(), so what you see is what
// flies (timing error is the only thing added on release).
export const SAVE_KEY = 'jd-golf-v1';
export const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
export function mulberry(seed) { let t = seed >>> 0; return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ t >>> 15, 1 | t); r ^= r + Math.imul(r ^ r >>> 7, 61 | r); return ((r ^ r >>> 14) >>> 0) / 4294967296; }; }

export const CLUB_TYPES = [
  { id:'driver', name:'Driver', icon:'🏌️', carry:245, loft:.82, guide:.55 },
  { id:'wood', name:'Wood', icon:'🌲', carry:205, loft:.9, guide:.62 },
  { id:'iron', name:'Iron', icon:'⛳', carry:160, loft:1, guide:.72 },
  { id:'wedge', name:'Wedge', icon:'🎯', carry:105, loft:1.18, guide:.85 },
  { id:'putter', name:'Putter', icon:'🕳️', carry:32, loft:0, guide:.95 },
];
export const CLUB_TIERS = [
  { name:'Clubhouse', cost:0, power:0, accuracy:0, guide:0, spin:0 },
  { name:'Maple Tour', cost:100, power:4, accuracy:4, guide:6, spin:3 },
  { name:'Carbon Pro', cost:300, power:8, accuracy:8, guide:12, spin:7 },
  { name:'Emerald Elite', cost:750, power:13, accuracy:13, guide:19, spin:12 },
  { name:'Champion Gold', cost:1600, power:19, accuracy:19, guide:27, spin:18 },
];
export const EQUIPMENT = [
  { slot:'glove', icon:'🧤', name:'Glove', attr:'accuracy', tiers:[['Cotton Glove',0,0],['Leather Grip',100,4],['Tour Cabretta',300,8],['Champion Grip',750,13]] },
  { slot:'shoes', icon:'👟', name:'Shoes', attr:'power', tiers:[['Trainers',0,0],['Spiked Shoes',100,4],['Carbon Spikes',300,8],['Champion Spikes',750,13]] },
  { slot:'hat', icon:'🧢', name:'Hat', attr:'wind', tiers:[['Cap',0,0],['Visor Pro',90,5],['Aero Cap',280,10],['Champion Cap',700,16]] },
  { slot:'shirt', icon:'👕', name:'Shirt', attr:'spin', tiers:[['Polo',0,0],['Flex Polo',90,4],['Tour Stretch',280,8],['Champion Polo',700,13]] },
  { slot:'bag', icon:'🎒', name:'Bag', attr:'guide', tiers:[['Carry Bag',0,0],['Tour Bag',110,5],['Rangefinder Bag',320,10],['Champion Bag',800,16]] },
  { slot:'balls', icon:'⚪', name:'Balls', attr:'putting', tiers:[['Range Balls',0,0],['Soft Feel',100,5],['Tour Spin Balls',300,10],['Champion Balls',750,16]] },
];
export const TOURS = [
  { id:'lakes', name:'Lakes Tour', icon:'🏞️', entry:0, prize:120, trophies:10, unlock:0, skill:.48, wind:6 },
  { id:'links', name:'Links Tour', icon:'🌊', entry:100, prize:320, trophies:18, unlock:30, skill:.62, wind:10 },
  { id:'desert', name:'Desert Tour', icon:'🏜️', entry:300, prize:900, trophies:30, unlock:90, skill:.76, wind:8 },
  { id:'champions', name:'Champions Tour', icon:'🏆', entry:800, prize:2400, trophies:50, unlock:200, skill:.9, wind:13 },
];
export const RIVALS = ['Mia Fairway','Leo Links','Ada Approach','Sam Sandtrap','Nora Nine','Felix Fade','Ivy Iron','Max Mulligan'];
// Hole geometry in yards: tee (0,0), pin (length, bend). Fairway follows a
// gentle curve; hazards are ellipses {x,y,rx,ry,type}.
export const HOLES = [
  { name:'Hawkshead 1', par:4, length:342, bend:18, hazards:[{x:205,y:-24,rx:34,ry:15,type:'bunker'},{x:300,y:34,rx:30,ry:16,type:'water'}] },
  { name:'Lakeside Bend', par:4, length:388, bend:-42, hazards:[{x:180,y:28,rx:42,ry:18,type:'trees'},{x:330,y:-58,rx:28,ry:15,type:'bunker'}] },
  { name:'Short Shore', par:3, length:168, bend:8, hazards:[{x:112,y:-18,rx:38,ry:20,type:'water'},{x:154,y:24,rx:20,ry:11,type:'bunker'}] },
  { name:'Desert Carry', par:5, length:512, bend:34, hazards:[{x:245,y:-34,rx:48,ry:20,type:'bunker'},{x:405,y:48,rx:42,ry:18,type:'trees'}] },
  { name:'Links Gale', par:4, length:421, bend:-26, hazards:[{x:225,y:30,rx:44,ry:17,type:'rough'},{x:375,y:-42,rx:26,ry:14,type:'bunker'}] },
  { name:'Champion Finish', par:5, length:548, bend:-52, hazards:[{x:260,y:36,rx:46,ry:20,type:'water'},{x:455,y:-70,rx:34,ry:16,type:'bunker'}] },
];
export const pinOf = h => ({ x:h.length, y:h.bend });
export const fairwayY = (h,x) => h.bend * clamp(x/h.length,0,1) ** 1.4;
export function surfaceAt(hole,p) {
  const pin=pinOf(hole), d=Math.hypot(p.x-pin.x,p.y-pin.y);
  if (d<=14) return 'green';
  for (const z of hole.hazards) if (((p.x-z.x)/z.rx)**2+((p.y-z.y)/z.ry)**2<=1) return z.type;
  if (p.x<-8||p.x>hole.length+35||Math.abs(p.y-fairwayY(hole,p.x))>62) return 'rough';
  return Math.abs(p.y-fairwayY(hole,p.x))<=24 ? 'fairway' : 'rough';
}
export function defaultSave() {
  return { coins:500, trophies:0, tourWins:{}, clubs:Object.fromEntries(CLUB_TYPES.map(c=>[c.id,0])),
    equippedClubs:Object.fromEntries(CLUB_TYPES.map(c=>[c.id,0])),
    equipment:Object.fromEntries(EQUIPMENT.map(e=>[e.slot,0])),
    stats:{matches:0,wins:0,losses:0,birdies:0,eagles:0,holeInOnes:0,closest:0,best:null} };
}
const int=(v,a,b)=>Math.floor(clamp(Number(v)||0,a,b));
export function normaliseSave(raw) {
  const s=defaultSave(), r=raw&&typeof raw==='object'?raw:{};
  s.coins=int(r.coins??500,0,999999); s.trophies=int(r.trophies,0,99999);
  for (const t of TOURS) s.tourWins[t.id]=int(r.tourWins?.[t.id],0,9999);
  for (const c of CLUB_TYPES) { s.clubs[c.id]=int(r.clubs?.[c.id],0,CLUB_TIERS.length-1); s.equippedClubs[c.id]=Math.min(s.clubs[c.id],int(r.equippedClubs?.[c.id],0,CLUB_TIERS.length-1)); }
  for (const e of EQUIPMENT) s.equipment[e.slot]=int(r.equipment?.[e.slot],0,e.tiers.length-1);
  for (const k of ['matches','wins','losses','birdies','eagles','holeInOnes','closest']) s.stats[k]=int(r.stats?.[k],0,999999);
  s.stats.best=Number.isFinite(r.stats?.best)?clamp(r.stats.best,0,999):null;
  if (s.stats.wins>s.stats.matches) s.stats.matches=s.stats.wins;
  return s;
}
// Player attributes 0..~60 from equipment (+ equipped club contributes in-shot).
export function attributes(save) {
  const a={power:10,accuracy:10,spin:10,putting:10,wind:10,guide:10};
  for (const e of EQUIPMENT) a[e.attr]+=e.tiers[save.equipment[e.slot]||0][2];
  return a;
}
export function clubStats(save,typeId) {
  const base=CLUB_TYPES.find(c=>c.id===typeId)||CLUB_TYPES[2];
  const tier=CLUB_TIERS[save.equippedClubs[typeId]||0], a=attributes(save);
  return { ...base, tier:tier.name,
    carry:base.carry*(1+(tier.power+a.power-10)/220),
    accuracy:clamp(.35+(tier.accuracy+a.accuracy)/130,0,1),
    guide:clamp(base.guide+(tier.guide+a.guide-10)/160,0,1),
    spin:clamp(.3+(tier.spin+a.spin)/110,0,1) };
}
export function recommendClub(save,dist,onGreen=false) {
  if (onGreen||dist<=30) return 'putter';
  let best='wedge',bd=1e9;
  for (const c of CLUB_TYPES.slice(0,4)) { const d=Math.abs(clubStats(save,c.id).carry*.92-dist); if(d<bd){bd=d;best=c.id;} }
  return best;
}
// timing: -1..1 needle error (0 perfect). power 0..1.15 (>1 overpower).
export function timingGrade(timing,power) {
  const a=Math.abs(timing);
  if (power>1.02&&a>.28) return 'OVERPOWER SPRAY';
  return a<=.08?'PERFECT':a<=.22?'GREAT':a<=.45?'GOOD':'OFFLINE';
}
export function simulateShot({hole,from,aim=0,power=.85,timing=0,club='iron',save=defaultSave(),wind={x:0,y:0},spin={x:0,y:0},slope=0}) {
  const cs=clubStats(save,club), a=attributes(save), pin=pinOf(hole);
  const toPin=Math.atan2(pin.y-from.y,pin.x-from.x), dir=toPin+aim;
  const perfect=Math.abs(timing)<=.08;
  const spray=(timing*(1.15-cs.accuracy*.75))*(power>1?1+(power-1)*4:1);
  const angle=dir+spray*.16;
  const surface=surfaceAt(hole,from);
  const lie=surface==='bunker'?.72:surface==='rough'?.84:surface==='trees'?.62:1;
  let carry=cs.carry*clamp(power,0,1.15)*lie;
  if (club==='putter') carry=cs.carry*clamp(power,0,1.15)*(1+(a.putting-10)/180);
  // Wind: head/tail changes carry, crosswind drifts; hat attribute resists.
  const windResist=1-(a.wind-10)/90;
  const along=(wind.x*Math.cos(angle)+wind.y*Math.sin(angle))*windResist;
  const across=(-wind.x*Math.sin(angle)+wind.y*Math.cos(angle))*windResist;
  carry*=1+along/260;
  const spinPower=cs.spin;
  const sideDrift=spin.x*18*spinPower+across*carry/95;
  const land={x:from.x+Math.cos(angle)*carry-Math.sin(angle)*sideDrift,
              y:from.y+Math.sin(angle)*carry+Math.cos(angle)*sideDrift};
  const landSurface=surfaceAt(hole,land);
  let roll=club==='putter'?carry*.18:carry*(landSurface==='fairway'?.16:landSurface==='green'?.1:landSurface==='rough'?.05:0);
  roll*=1-spin.y*.55*spinPower; // backspin (spin.y>0) checks, topspin runs
  if (club==='putter') roll+=slope*4*(1-(a.putting-10)/160);
  const end={x:land.x+Math.cos(angle)*roll,y:land.y+Math.sin(angle)*roll};
  let penalty=0, final=end, note='', splash=null;
  const endSurface=surfaceAt(hole,end);
  if (landSurface==='water'||endSurface==='water') { penalty=1; final={...from}; note='Water — penalty stroke, replay from same spot';
    // Where the ball actually enters the water (landing spot, or along the
    // roll if it trickles in). The flight animation ends here, never by
    // rolling back to the replay spot.
    splash={...land};
    if (landSurface!=='water') for (let i=1;i<=50;i++){const t=i/50,p={x:land.x+(end.x-land.x)*t,y:land.y+(end.y-land.y)*t};
      if (surfaceAt(hole,p)==='water'){splash=p;break;}}
  }
  else if (endSurface==='trees') note='In the trees — tricky lie';
  else if (endSurface==='bunker') note='In the bunker';
  const distToPin=Math.hypot(final.x-pin.x,final.y-pin.y);
  // Water and holed are mutually exclusive: a penalty replays from the
  // original lie, which may itself be within holing distance of the pin
  // (Sparky, 27 Dec: from 2 yd past the pin a water shot scored holed).
  const holed=!penalty&&distToPin<=(club==='putter'?1.1:2.2)&&Math.abs(power- (club==='putter'?Math.hypot(pin.x-from.x,pin.y-from.y)/cs.carry:power))<.35;
  if (holed) { final={...pin}; note='Holed!'; }
  // Guide path: sampled flight arc for UI (height in yards, exaggerated).
  const path=[]; for(let i=0;i<=20;i++){const t=i/20;path.push({x:from.x+(land.x-from.x)*t,y:from.y+(land.y-from.y)*t,h:Math.sin(t*Math.PI)*carry*.16*cs.loft});}
  return {from:{...from},land,end:final,splash,carry,roll,distToPin:holed?0:distToPin,holed,penalty,note,
    grade:timingGrade(timing,power),surface,landSurface,endSurface:path.length?surfaceAt(hole,final):endSurface,path,guide:cs.guide};
}
// Solve for power with the same landing, roll, lie, equipment, spin and wind
// model as the real shot. Aim is still the player's job. Avoid water replays;
// don't recommend overpower for a layup unless it can actually reach the pin.
export const minShotPower=club=>club==='putter'?.01:.08;
export const MAX_SHOT_POWER=1.15;
export const POWER_ZONE=.015;
export function idealPower(params) {
  const min=minShotPower(params.club), max=MAX_SHOT_POWER;
  let normal=null,extra=null;
  const consider=power=>{
    const shot=simulateShot({...params,power,timing:0});
    if(shot.penalty)return;
    const pin=pinOf(params.hole),angle=Math.atan2(pin.y-params.from.y,pin.x-params.from.x)+(params.aim||0);
    const miss=Math.hypot(shot.land.x+Math.cos(angle)*shot.roll-pin.x,shot.land.y+Math.sin(angle)*shot.roll-pin.y);
    const candidate={power,remaining:shot.distToPin,holed:shot.holed,miss};
    const best=power<=1?normal:extra;
    if(!best||candidate.miss<best.miss-1e-8||
      (Math.abs(candidate.miss-best.miss)<1e-8&&power<best.power)){
      if(power<=1)normal=candidate;else extra=candidate;
    }
  };
  // Scan the whole range first because the surface-dependent roll and hazards
  // make the distance function discontinuous. Refine each winning interval.
  for(let n=Math.round(min*100);n<=Math.round(max*100);n++)consider(n/100);
  for(const best of [normal,extra]){
    if(!best)continue;
    for(let n=-10;n<=10;n++)consider(clamp(best.power+n/1000,min,max));
  }
  const best=(extra&&extra.holed&&!normal?.holed)?extra:normal||extra;
  if(!best)return {power:1,remaining:null,holed:false,available:false,zoneLo:null,zoneHi:null};
  // Safe green zone: the contiguous penalty-free interval around the
  // optimum, capped at ±POWER_ZONE and at min/max power. A fixed-width
  // band can reach into water (Sparky, 27 Dec: ideal .951 dry, in-band
  // .965 penalised), so scan outward at centred timing until the first
  // penalty and stop the zone at the last safe power before it. The zone
  // only promises safety at centred timing; the timing meter is separate.
  const safe=p=>!simulateShot({...params,power:p,timing:0}).penalty;
  const bound=dir=>{
    const edge=clamp(best.power+dir*POWER_ZONE,min,max);
    let last=best.power;
    for(let p=best.power+dir*.0005;dir>0?p<=edge+1e-9:p>=edge-1e-9;p+=dir*.0005){
      const q=clamp(p,min,max);
      if(!safe(q))break;
      last=q;
      if(q===edge)break;
    }
    return last;
  };
  return {...best,available:true,zoneLo:bound(-1),zoneHi:bound(1)};
}
export function aiShot({hole,from,skill=.5,wind,rng=Math.random,save}) {
  const pin=pinOf(hole), dist=Math.hypot(pin.x-from.x,pin.y-from.y);
  const fakeSave=save||defaultSave();
  const club=recommendClub(fakeSave,dist,surfaceAt(hole,from)==='green');
  const cs=clubStats(fakeSave,club);
  const err=1-skill;
  const aim=(rng()*2-1)*.055*err*2;
  const power=clamp(dist/(cs.carry*1.08)+(rng()*2-1)*.13*err,.12,1.08);
  const timing=(rng()*2-1)*.75*err;
  const spin={x:(rng()*2-1)*.4,y:dist<130?.45:0};
  return {club,aim,power,timing,spin,result:simulateShot({hole,from,aim,power,timing,club,save:fakeSave,wind,spin})};
}
// The UI and offline simulations use the same turn/cap/score rules.
export const STROKE_CAP=8;
export const sideDone=s=>s.holed||s.strokes>=STROKE_CAP;
// A water penalty on the 7th stroke used to record 9 despite the cap.
// Cap at the point strokes are added so display, winner and settlement
// all see the same capped count.
export const nextStrokes=(strokes,penalty=0)=>Math.min(STROKE_CAP,(strokes||0)+1+(penalty||0));
export function nextTurn(hole,you,rival,last='rival'){
  const yd=sideDone(you),rd=sideDone(rival);
  if(yd&&rd)return null;
  if(yd)return 'rival';
  if(rd)return 'you';
  // Both must tee off once before the distance rule (including a water penalty).
  if(!you.strokes)return 'you';
  if(!rival.strokes)return 'rival';
  const pin=pinOf(hole),dy=Math.hypot(you.pos.x-pin.x,you.pos.y-pin.y),
    dr=Math.hypot(rival.pos.x-pin.x,rival.pos.y-pin.y);
  return Math.abs(dy-dr)<=.001?(last==='you'?'rival':'you'):dy>dr?'you':'rival';
}
export function holeWinner(you,rival){
  if(you.holed!==rival.holed)return you.holed?'you':'rival';
  return you.strokes<rival.strokes?'you':you.strokes>rival.strokes?'rival':'tie';
}
// Flight sampling takes elapsed time instead of mixing independent clocks.
// RAF timestamps can predate performance.now(); clamp both progress and index.
export function flightFrame(result,elapsed,duration=1500){
  const k=clamp(elapsed/duration,0,1);
  if(k<.78&&result.path?.length){
    const i=Math.min(result.path.length-1,Math.max(0,Math.floor(k/.78*(result.path.length-1))));
    return {pos:{...result.path[i]},done:false};
  }
  const r=clamp((k-.78)/.22,0,1);
  if(result.penalty){
    // Water: roll only as far as the splash point, then sink there. The
    // ball is placed back at the replay spot after the animation; it must
    // never be seen rolling backwards to where it was hit from.
    const splash=result.splash||result.land;
    const reach=Math.hypot(splash.x-result.land.x,splash.y-result.land.y)<.01?0:.6;
    if(r<reach)return {pos:{x:result.land.x+(splash.x-result.land.x)*(r/reach),
      y:result.land.y+(splash.y-result.land.y)*(r/reach),h:0},done:false};
    const sink=clamp((r-reach)/(1-reach),0,1);
    return {pos:{x:splash.x,y:splash.y,h:-1.2*sink},done:k>=1};
  }
  return {pos:{x:result.land.x+(result.end.x-result.land.x)*r,y:result.land.y+(result.end.y-result.land.y)*r,h:0},done:k>=1};
}
export function needlePosition(elapsed){
  const k=(Math.max(0,Number.isFinite(elapsed)?elapsed:0)/1150)%2;
  return k<1?k:2-k;
}
// Play a full 1v1 hole headlessly. playerPolicy(state)->shot params.
export function playHole({hole,tour,seed=1,playerPolicy,save=defaultSave()}) {
  const rng=mulberry(seed);
  const windAngle=rng()*Math.PI*2, windSpeed=tour.wind*(0.4+rng()*0.9);
  const wind={x:Math.cos(windAngle)*windSpeed,y:Math.sin(windAngle)*windSpeed};
  const sides={you:{pos:{x:0,y:0},strokes:0,holed:false},rival:{pos:{x:0,y:0},strokes:0,holed:false}};
  let last='rival',turn;
  while((turn=nextTurn(hole,sides.you,sides.rival,last))){
    const s=sides[turn];
    let shot;
    if(turn==='you'){const p=playerPolicy({hole,from:{...s.pos},wind,strokes:s.strokes,save});shot=simulateShot({hole,from:s.pos,wind,save,...p});}
    else shot=aiShot({hole,from:s.pos,skill:tour.skill,wind,rng}).result;
    s.strokes=nextStrokes(s.strokes,shot.penalty);s.pos=shot.end;s.holed=shot.holed;last=turn;
  }
  let winner=holeWinner(sides.you,sides.rival),shootout=null;
  if(winner==='tie'){
    const tee={x:hole.length*.55,y:fairwayY(hole,hole.length*.55)};
    const p=playerPolicy({hole,from:{...tee},wind,strokes:0,save,shootout:true});
    const ys=simulateShot({hole,from:tee,wind,save,...p});
    const rs=aiShot({hole,from:tee,skill:tour.skill,wind,rng}).result;
    shootout={you:ys.distToPin,rival:rs.distToPin};
    winner=ys.distToPin<=rs.distToPin?'you':'rival';
  }
  return {winner,you:sides.you,rival:sides.rival,wind,shootout};
}
export function settleMatch(save,tour,result,hole) {
  const s=normaliseSave(save);
  if (s.coins<tour.entry) return {ok:false,reason:'Not enough coins for entry',save:s};
  s.coins-=tour.entry; s.stats.matches++;
  let coins=0,trophies=0;
  if (result.winner==='you') { coins=tour.prize; trophies=tour.trophies; s.stats.wins++; s.tourWins[tour.id]++; }
  else { coins=Math.round(tour.entry*.25)+10; trophies=-Math.min(5,Math.round(tour.trophies/3)); s.stats.losses++; }
  if (result.you.holed!==false&&result.you.strokes===hole.par-1) { s.stats.birdies++; coins+=25; }
  if (result.you.holed!==false&&result.you.strokes<=hole.par-2&&result.you.strokes>1) { s.stats.eagles++; coins+=75; }
  if (result.you.holed!==false&&result.you.strokes===1) { s.stats.holeInOnes++; coins+=250; }
  if (result.shootout) s.stats.closest++;
  s.coins+=coins; s.trophies=Math.max(0,s.trophies+trophies);
  if (result.you.holed!==false&&(s.stats.best===null||result.you.strokes<s.stats.best)) s.stats.best=result.you.strokes;
  return {ok:true,save:s,coins,trophies,net:coins-tour.entry};
}
export function buyClub(save,typeId,tier) {
  const s=normaliseSave(save); if(!CLUB_TYPES.some(c=>c.id===typeId)||tier<1||tier>=CLUB_TIERS.length) return {ok:false,reason:'Unknown club',save:s};
  if (s.clubs[typeId]>=tier) { s.equippedClubs[typeId]=tier; return {ok:true,save:s,equipped:true}; }
  if (tier!==s.clubs[typeId]+1) return {ok:false,reason:'Buy tiers in order',save:s};
  const cost=CLUB_TIERS[tier].cost; if(s.coins<cost) return {ok:false,reason:'Not enough coins',save:s};
  s.coins-=cost; s.clubs[typeId]=tier; s.equippedClubs[typeId]=tier; return {ok:true,save:s,cost};
}
export function buyEquipment(save,slot,tier) {
  const s=normaliseSave(save), e=EQUIPMENT.find(x=>x.slot===slot);
  if(!e||tier<1||tier>=e.tiers.length) return {ok:false,reason:'Unknown equipment',save:s};
  if (s.equipment[slot]>=tier) return {ok:true,save:s,owned:true};
  if (tier!==s.equipment[slot]+1) return {ok:false,reason:'Buy tiers in order',save:s};
  const cost=e.tiers[tier][1]; if(s.coins<cost) return {ok:false,reason:'Not enough coins',save:s};
  s.coins-=cost; s.equipment[slot]=tier; return {ok:true,save:s,cost};
}
export const shopTotal=()=>CLUB_TYPES.length*CLUB_TIERS.slice(1).reduce((t,c)=>t+c.cost,0)
  +EQUIPMENT.reduce((t,e)=>t+e.tiers.slice(1).reduce((a,x)=>a+x[1],0),0);

// First-person camera + pull-back-on-ball mapping (pure, tested).
export function pullToShot(dx,dy,basePower=.8,baseAim=0,club){
  // Dragging the ball down builds power; pulling left slingshots aim right.
  return {power:clamp(basePower+dy/230,minShotPower(club),MAX_SHOT_POWER),aim:clamp(baseAim-dx/850,-.35,.35)};
}
export function cameraFor(from,target,back=9){
  const dx=target.x-from.x,dy=target.y-from.y,len=Math.hypot(dx,dy)||1;
  const fx=dx/len,fy=dy/len;
  return {x:from.x-fx*back,y:from.y-fy*back,fx,fy,rx:-fy,ry:fx,targetDist:len,back};
}
// Chase camera pulls further back as the ball climbs, so a full-power driver
// apex stays in frame instead of vanishing off the top (Jonny, 24 Dec: first
// hole fine, then the ball disappeared). Ball is centred laterally by
// construction; height framing is what this guarantees.
export function flightCameraFor(ball,target){
  const back=clamp(20+(ball.h||0)*.85,20,50);
  return cameraFor(ball,target,back);
}
export function projectPoint(cam,p,width=1100,height=640,h=0){
  const dx=p.x-cam.x,dy=p.y-cam.y;
  const depth=dx*cam.fx+dy*cam.fy, lateral=dx*cam.rx+dy*cam.ry;
  if(!Number.isFinite(depth)||!Number.isFinite(lateral)||!Number.isFinite(h)||depth<1)return null;
  // True perspective ground plane: horizon at 34% height, near ground fills
  // the bottom of the frame (old linear y compressed the whole fairway into
  // a thin band at the horizon and sent the chase-camera ball off-screen).
  const horizon=height*.34, scale=(width*.64)/(depth+12);
  const groundY=horizon+(height*.58*21)/(depth+12);
  return {x:width/2+lateral*scale,y:groundY-(h||0)*scale*.55,depth,lateral,scale};
}
// 3D chase camera (world units: X lateral, Y up, Z=-down-hole, as in
// golf-renderer.mjs). The old camera lerped toward a moving target behind
// the ball: it lagged in flight, then overshot past the ball around
// landing when the pull-back shrank as height fell — and flipped when the
// ball overshot the pin, because direction was ball->pin. Instead the
// camera is attached to the ball by a smoothed offset, so framing depends
// only on that bounded offset and the camera can never pass the ball.
// Pass the previous return value as state (null at flight start); cam/look
// seed the offset from the aiming camera for a smooth take-off, snapped
// instead when the seed is far away (rival teeing off from elsewhere).
export function chaseCameraStep(state,{ball,dir,height=0,dt=1/60,cam=null,look=null}={}){
  const h=Math.max(0,Number.isFinite(height)?height:0);
  const step=clamp(Number.isFinite(dt)?dt:1/60,1/240,1/20);
  let dx=dir?.x??0,dz=dir?.z??-1;const dl=Math.hypot(dx,dz);
  if(dl<1e-6){dx=0;dz=-1}else{dx/=dl;dz/=dl}
  if(state?.dir&&(dx*state.dir.x+dz*state.dir.z)<.25){
    // Never reverse: a shot that overshoots the pin or rolls back keeps
    // its original chase direction instead of swinging through the ball.
    dx=state.dir.x;dz=state.dir.z;
  }else if(state?.dir){
    const k=1-Math.exp(-step*3.5);
    dx=state.dir.x+(dx-state.dir.x)*k;dz=state.dir.z+(dz-state.dir.z)*k;
    const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
  }
  const back=clamp(24+h*.85,24,48),lift=7+h*.35;
  const wantOffset={x:-dx*back,y:lift,z:-dz*back};
  const wantLook={x:dx*14,y:-h*.22,z:dz*14};
  let offset=state?.offset,lookOffset=state?.lookOffset;
  if(!offset||!lookOffset){
    offset=cam?{x:cam.x-ball.x,y:cam.y-ball.y,z:cam.z-ball.z}:wantOffset;
    lookOffset=look?{x:look.x-ball.x,y:look.y-ball.y,z:look.z-ball.z}:wantLook;
    const behind=-(offset.x*dx+offset.z*dz);
    if(Math.hypot(offset.x,offset.y,offset.z)>60||
       Math.hypot(lookOffset.x,lookOffset.y,lookOffset.z)>85||behind<6){
      offset=wantOffset;lookOffset=wantLook;
    }
  }else{
    const k=1-Math.exp(-step*4.5),mix=(a,b)=>a+(b-a)*k;
    offset={x:mix(offset.x,wantOffset.x),y:mix(offset.y,wantOffset.y),z:mix(offset.z,wantOffset.z)};
    lookOffset={x:mix(lookOffset.x,wantLook.x),y:mix(lookOffset.y,wantLook.y),z:mix(lookOffset.z,wantLook.z)};
  }
  if(ball.y+offset.y<2.6)offset={...offset,y:2.6-ball.y};
  return {dir:{x:dx,z:dz},offset,lookOffset,
    cam:{x:ball.x+offset.x,y:ball.y+offset.y,z:ball.z+offset.z},
    look:{x:ball.x+lookOffset.x,y:ball.y+lookOffset.y,z:ball.z+lookOffset.z}};
}
