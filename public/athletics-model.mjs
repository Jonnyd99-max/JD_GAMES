// JD Athletics — pure model. Original track-and-field style game: alternate
// L/R taps to run. Same-button spam gives almost nothing by design.
export const SAVE_KEY='jd-athletics-v1';
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function mulberry(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

export const EVENTS=[
 {id:'100m',name:'100m Sprint',icon:'⚡',type:'race',distance:100,unit:'s',lower:true,desc:'Alternate L/R flat out. Watch the gun — false start and you restart.'},
 {id:'longjump',name:'Long Jump',icon:'🦘',type:'jump',distance:40,unit:'m',lower:false,desc:'Build speed, hold ACTION at the board to set angle, release to fly.'},
 {id:'javelin',name:'Javelin',icon:'🎯',type:'throw',distance:35,unit:'m',lower:false,desc:'Run up, hold ACTION before the line for angle, release to launch.'},
 {id:'hurdles',name:'110m Hurdles',icon:'🚧',type:'race',distance:110,unit:'s',lower:true,hurdles:[15,25,35,45,55,65,75,85,95],desc:'Alternate L/R, tap ACTION just before each hurdle to clear it.'},
 {id:'400m',name:'400m',icon:'🔥',type:'race',distance:400,unit:'s',lower:true,stamina:true,desc:'Pace it: flat out early and your legs die. Save some for the finish.'},
];
export const eventById=id=>EVENTS.find(e=>e.id===id)||EVENTS[0];
// Field events are self-started run-ups: no starter's orders, no gun,
// no reaction time and no false starts. Only races use the countdown.
export const isFieldEvent=ev=>ev?.type==='jump'||ev?.type==='throw';
export const needsStartSequence=ev=>ev?.type==='race';
// A rival is airborne over a hurdle from take-off to landing.
export function rivalAirborne(pos,hurdles=[]){
 return hurdles.some(h=>pos>=h-2.4&&pos<=h+1.7);
}
export const ANGLE_WINDOW={lo:38,hi:48,ideal:43};
// Gloves widen the release window either side of the ideal angle.
export function angleWindow(attrs={power:10}){
 const bonus=Math.max(0,(attrs.power??10)-10);
 return{lo:ANGLE_WINDOW.lo-bonus*.45,hi:ANGLE_WINDOW.hi+bonus*.45,ideal:ANGLE_WINDOW.ideal};
}

// Rival target performances (best rival ~ strong club level).
export const RIVALS=[
 {name:'Bolt-on',color:'#f59e0b',skill:.97},{name:'Dash',color:'#38bdf8',skill:.93},
 {name:'Flo',color:'#f472b6',skill:.90},{name:'Kip',color:'#34d399',skill:.87},
 {name:'Vera',color:'#a78bfa',skill:.84},{name:'Mo',color:'#f87171',skill:.81},
 {name:'Sana',color:'#facc15',skill:.78},
];
const BASE={'100m':10.15,'longjump':8.45,'javelin':82,'hurdles':11.0,'400m':40.2}; // best rival just ahead of club kit; kit tiers close the gap
export function rivalResult(eventId,rival,rng=Math.random){
 const base=BASE[eventId],ev=eventById(eventId);
 const jitter=1+(rng()-.5)*.035;
 return ev.lower?base/rival.skill*jitter:base*rival.skill*jitter;
}

// Kit shop: attributes speed / stamina / power / focus.
export const KIT=[
 {slot:'spikes',name:'Spikes',icon:'👟',attr:'speed',tiers:[['Club Spikes',0,0],['Carbon Spikes',180,3],['Aero Spikes',450,6],['Gold Spikes',1000,10]]},
 {slot:'vest',name:'Vest',icon:'🎽',attr:'stamina',tiers:[['Club Vest',0,0],['Cool Vest',160,3],['Aero Vest',420,6],['Gold Vest',950,10]]},
 {slot:'gloves',name:'Grip Gloves',icon:'🧤',attr:'power',tiers:[['Bare Hands',0,0],['Grip Gloves',150,3],['Pro Gloves',400,6],['Gold Gloves',900,10]]},
 {slot:'headband',name:'Headband',icon:'🎧',attr:'focus',tiers:[['Plain Band',0,0],['Focus Band',140,3],['Zen Band',380,6],['Gold Band',850,10]]},
];
export function normaliseSave(raw){
 const s=raw&&typeof raw==='object'?raw:{};
 const kit={};for(const k of KIT)kit[k.slot]=clamp(Math.floor(s.kit?.[k.slot])||0,0,k.tiers.length-1);
 const pb={};for(const e of EVENTS){const v=s.pb?.[e.id];pb[e.id]=Number.isFinite(v)&&v>0?v:null}
 const medals={gold:0,silver:0,bronze:0};
 for(const m in medals)medals[m]=Math.max(0,Math.floor(s.medals?.[m])||0);
 return {coins:Number.isFinite(s.coins)?Math.max(0,Math.floor(s.coins)):120,kit,pb,medals,
  stats:{events:Math.max(0,Math.floor(s.stats?.events)||0),wins:Math.max(0,Math.floor(s.stats?.wins)||0),
   tournaments:Math.max(0,Math.floor(s.stats?.tournaments)||0),titles:Math.max(0,Math.floor(s.stats?.titles)||0)}};
}
export function attributes(save){
 const a={speed:10,stamina:10,power:10,focus:10};
 for(const k of KIT)a[k.attr]+=k.tiers[save.kit[k.slot]][2];
 return a;
}
export function buyKit(save,slot,tier){
 const k=KIT.find(x=>x.slot===slot);if(!k||tier!==save.kit[slot]+1||tier>=k.tiers.length)return{ok:false,save};
 const cost=k.tiers[tier][1];if(save.coins<cost)return{ok:false,save};
 const next=structuredClone(save);next.coins-=cost;next.kit[slot]=tier;return{ok:true,save:next};
}

// Every kit effect in one place, quantified. Attributes run 10 (club kit)
// to 20 (gold kit); each tier must be felt, not just listed. The shop,
// HUD and sims all read these numbers so the promise matches the physics.
export const ATTR_BASE=10,ATTR_MAX=20;
export function kitEffects(attrs={speed:10,stamina:10,power:10,focus:10}){
 const sp=attrs.speed??10,st=attrs.stamina??10,pw=attrs.power??10,fo=attrs.focus??10;
 const win=angleWindow(attrs);
 return{
  topSpeed:9.90+sp*.060,                 // 10.50 -> 11.10 m/s
  tapBoost:.86+sp*.014,                  // stride boost x1.00 -> x1.14
  firstTapBoost:.78+sp*.022+fo*.012,     // out of blocks 1.12 -> 1.46 (spikes+headband)
  driveBoost:1+Math.max(0,sp-10)*.014,   // early drive x1.00 -> x1.14
  staminaDrain:1.52-st*.052,             // drain x1.00 -> x0.48
  staminaRecovery:.6+st*.20,             // 2.6 -> 4.6 /s easing off
  staminaFloorBonus:Math.max(0,st-10)*.025, // tired legs cap +.25 m/s at gold
  jumpFactor:.91+pw*.009,                // 1.00 -> 1.09
  javelinFactor:.90+pw*.010,             // 1.00 -> 1.10
  angleWindow:win,angleWindowWidth:win.hi-win.lo, // 10deg -> 19deg
  angleSweep:54-Math.max(0,pw-10)*1.1,  // sweep 54 -> 43 deg/s (more control)
  hurdleWindow:2.1+fo*.11,               // press window 3.2m -> 4.3m
  rhythmWindowMs:Math.round((.20+fo*.006)*1000), // alternating window to 260 -> 320ms
  hurdleCleanFactor:.90+fo*.004,         // speed kept clean .94 -> .98
  hurdleClipFactor:.36+fo*.012,          // speed kept clipping .48 -> .60
 };
}
// Canonical projections: same inputs every time, so base vs current vs
// next tier compare honestly. 100m/400m use 110ms alternating taps.
export function kitProjection(attrs){
 const alt=i=>i%2?'R':'L',fx=kitEffects(attrs);
 return{
  sprint100:simulateRun('100m',alt,.11,attrs,null,{reaction:.18}).time,
  hurdles:simulateRun('hurdles',alt,.11,attrs,()=>true,{reaction:.18}).time,
  run400:simulateRun('400m',alt,.11,attrs).time,
  longJump:jumpDistance(10,43,attrs),
  javelin:javelinDistance(9.5,43,attrs),
  effects:fx,
 };
}
// Before/after lines for the next tier of a slot, for the shop card.
export function kitPreview(save,slot){
 const k=KIT.find(x=>x.slot===slot);if(!k)return null;
 const tier=save.kit[slot],next=k.tiers[tier+1];if(!next)return null;
 const cur=attributes(save),after={...cur};after[k.attr]=ATTR_BASE+next[2];
 const a=kitProjection(cur),b=kitProjection(after),f=(x,d=2)=>x.toFixed(d);
 const lines={
  spikes:[`Top speed ${f(a.effects.topSpeed)} → ${f(b.effects.topSpeed)} m/s`,
          `100m projection ${f(a.sprint100)}s → ${f(b.sprint100)}s`],
  vest:[`Stamina drain ×${f(a.effects.staminaDrain)} → ×${f(b.effects.staminaDrain)} · recovery ${f(a.effects.staminaRecovery,1)} → ${f(b.effects.staminaRecovery,1)}/s`,
        `400m projection ${f(a.run400)}s → ${f(b.run400)}s`],
  gloves:[`Release window ${f(a.effects.angleWindowWidth,0)}° → ${f(b.effects.angleWindowWidth,0)}° wide · sweep slows ${f(a.effects.angleSweep,0)} → ${f(b.effects.angleSweep,0)}°/s`,
          `Long jump ${f(a.longJump)}m → ${f(b.longJump)}m · Javelin ${f(a.javelin,1)}m → ${f(b.javelin,1)}m`],
  headband:[`Hurdle press window ${f(a.effects.hurdleWindow,1)}m → ${f(b.effects.hurdleWindow,1)}m · rhythm window ${a.effects.rhythmWindowMs} → ${b.effects.rhythmWindowMs}ms`,
            `Clean hurdle keeps ${Math.round(a.effects.hurdleCleanFactor*100)}% → ${Math.round(b.effects.hurdleCleanFactor*100)}% speed · start boost ${f(a.effects.firstTapBoost)} → ${f(b.effects.firstTapBoost)}`],
 }[slot];
 return{slot,tier,nextTier:tier+1,name:next[0],cost:next[1],attr:k.attr,
  attrFrom:cur[k.attr],attrTo:after[k.attr],attrDelta:after[k.attr]-cur[k.attr],lines,before:a,after:b};
}

// --- Running ---------------------------------------------------------------
// Alternating taps build speed; repeating the same side is near-useless and
// breaks rhythm, so one-button mashing cannot win.
export function createRunner(attrs={speed:10,stamina:10,power:10,focus:10}){
 return {pos:0,speed:0,stamina:100,lastSide:null,lastTap:-1e9,taps:0,alternations:0,same:0,attrs,finished:false,time:0};
}
export function tap(runner,side,now){
 const dt=now-runner.lastTap;runner.taps++;
 const alternating=runner.lastSide&&runner.lastSide!==side;
 const first=!runner.lastSide;
 runner.lastSide=side;runner.lastTap=now;
 const fx=kitEffects(runner.attrs);
 if(first){runner.speed+=fx.firstTapBoost;return{boost:fx.firstTapBoost,alternating:false}}
 if(!alternating){runner.same++;const boost=.07;runner.speed=Math.min(runner.speed+boost,5);return{boost,alternating:false,same:true}}
 runner.alternations++;
 // Rhythm window: alternating every 70–220ms is ideal; focus widens it.
 const lo=.07,hi=fx.rhythmWindowMs/1000;
 // Sub-70ms alternation is scaled down hard: inhuman/scripted tap rates
 // gain no more than fast human tapping.
 const rhythm=dt<lo?.45*(dt/lo):dt<=hi?1:Math.max(.35,1-(dt-hi)*1.6);
 // Drive phase: strong early strides out of the blocks, fading as speed
 // builds. Without this the player needs ~3s to reach pace while rivals
 // (drawn from their finish time) appear to jet away instantly.
 const drive=(runner.speed<3?1.85:runner.speed<6?1.42:runner.speed<8?1.16:1)*fx.driveBoost;
 const boost=.40*rhythm*drive*fx.tapBoost;
 runner.speed+=boost;
 return{boost,alternating:true,rhythm};
}
export function stepRunner(runner,dt,event){
 if(runner.finished)return runner;
 runner.time+=dt;
 const fx=kitEffects(runner.attrs);
 const maxSpeed=fx.topSpeed*(event?.stamina?1.58:1);
 // Stamina: 400m drains hard above cruising speed, recovers slightly below.
 if(event?.stamina){
  const over=Math.max(0,runner.speed-9.0);const drain=(over*.55+over*over*.75)*fx.staminaDrain;
  const recover=runner.speed<8.2?fx.staminaRecovery:0; // easing off genuinely recovers legs; vest speeds it up
  runner.stamina=clamp(runner.stamina+(recover-drain)*dt,0,100);
 }
 const staminaCap=event?.stamina?((runner.stamina<22?8.0+runner.stamina*.08:9.5+runner.stamina*.07)+fx.staminaFloorBonus):99;
 const cap=Math.min(maxSpeed,staminaCap);
 runner.speed=Math.min(runner.speed,cap+.35);
 runner.speed=Math.max(0,runner.speed-(runner.speed>cap?5:.38)*dt);
 runner.pos+=runner.speed*dt;
 if(event&&runner.pos>=event.distance){runner.pos=event.distance;runner.finished=true}
 return runner;
}
// Rival race position at time t: human reaction delay plus a real
// acceleration curve (velocity ramps up, integral normalised so the rival
// crosses exactly at their finish value). Drawing rivals linearly from the
// gun put them at full pace instantly — they jetted off unfairly.
export function rivalReaction(rival){return .28-.14*(rival?.skill??.85)}
export function rivalPositionAt(eventId,finishValue,t,rival){
 const ev=eventById(eventId),reaction=rivalReaction(rival);
 if(t<=reaction)return 0;
 const u=clamp((t-reaction)/Math.max(.01,finishValue-reaction),0,1);
 const tau=ev.id==='400m'?.05:ev.id==='hurdles'?.12:.10;
 const F=x=>x-tau*(1-Math.exp(-x/tau));
 return ev.distance*F(u)/F(1);
}
// Simulate a tapping policy: sideFn(tapIndex)->'L'|'R', interval seconds.
// opts.reaction = seconds from gun to first tap (default 0 for legacy sims).
export function simulateRun(eventId,sideFn,interval=.1,attrs,actionAt=null,opts={}){
 const ev=eventById(eventId),r=createRunner(attrs);
 let t=0,nextTap=opts.reaction||0,hurdleIdx=0,stumbles=0;
 while(!r.finished&&t<180){
  if(t>=nextTap){tap(r,sideFn(r.taps),t);nextTap=t+interval}
  if(ev.hurdles&&hurdleIdx<ev.hurdles.length){
   const h=ev.hurdles[hurdleIdx];
   if(r.pos>=h){const fx=kitEffects(r.attrs);if(actionAt&&actionAt(h,h-1.5)){r.speed*=fx.hurdleCleanFactor}else{stumbles++;r.speed*=fx.hurdleClipFactor}hurdleIdx++}
  }
  stepRunner(r,.01,ev);t+=.01;
 }
 return{time:r.time,pos:r.pos,stumbles,alternations:r.alternations,same:r.same,stamina:r.stamina};
}
// Jump / throw distance from run-up speed and release angle (degrees).
export function jumpDistance(speed,angle,attrs={power:10}){
 const eff=Math.sin(2*angle*Math.PI/180); // peaks at 45, real optimum lower
 const angleFactor=.55+.45*eff;
 return Math.max(0,(speed*speed*.082)*(angleFactor)*kitEffects(attrs).jumpFactor);
}
export function javelinDistance(speed,angle,attrs={power:10}){
 const eff=Math.sin(2*angle*Math.PI/180);
 return Math.max(0,(speed*4.6+34)*(.45+.55*eff)*kitEffects(attrs).javelinFactor);
}
// Hurdle clearance: jump pressed within window before hurdle.
export function hurdleClear(pos,hurdle,attrs={focus:10}){
 const gap=hurdle-pos,window=kitEffects(attrs).hurdleWindow;
 return gap>0.4&&gap<=window;
}
// Placement among player + rivals. Returns sorted rows, player place, points.
export function placeResults(eventId,playerValue,rng=Math.random){
 const ev=eventById(eventId);
 const rows=RIVALS.map(r=>({name:r.name,color:r.color,value:rivalResult(eventId,r,rng),you:false}));
 rows.sort((a,b)=>ev.lower?a.value-b.value:b.value-a.value);
 // DQ/foul (null value): rivals still sorted normally, player last, and
 // no coins or tournament points — DQ farming must earn nothing.
 if(playerValue==null){
  rows.push({name:'YOU',color:'#ff5317',value:null,you:true,dq:true});
  return{rows,place:rows.length,points:0,coins:0,dq:true};
 }
 rows.push({name:'YOU',color:'#ff5317',value:playerValue,you:true});
 rows.sort((a,b)=>ev.lower?a.value-b.value:b.value-a.value);
 const place=rows.findIndex(r=>r.you)+1;
 return{rows,place,points:9-place,coins:[120,90,70,50,40,30,20,10][place-1],dq:false};
}
// Tournament bonus/title only for a full set of valid completions.
export function tournamentBonus(place,validEvents,totalEvents=5){
 if(validEvents<totalEvents)return 0;
 return [400,250,150][place-1]||50;
}
export function formatResult(eventId,v){
 if(v==null)return'—';
 return eventId==='400m'?v.toFixed(2)+'s':eventId==='100m'||eventId==='hurdles'?v.toFixed(2)+'s':v.toFixed(2)+'m';
}
export function isPB(eventId,value,pb){if(value==null)return false;if(pb==null)return true;return eventById(eventId).lower?value<pb:value>pb}

// --- Start sequence --------------------------------------------------------
// Proper starter's orders. The Set hold is randomised so the gun cannot be
// timed by counting; moving before GO — or reacting in under 0.100s, the
// real athletics threshold — is a false start.
export const START_PHASES=['marks','set','go','resetting'];
export function startSequence(rng=Math.random){
 return {marksMs:1100, setHoldMs:900+Math.floor(rng()*1100)}; // 0.9–2.0s hold
}
export const FALSE_START_REACTION=0.1;
export function isFalseStart(phase,reactionSeconds=null){
 if(phase==='marks'||phase==='set')return true;
 return reactionSeconds!=null&&reactionSeconds<FALSE_START_REACTION;
}
export function reactionGrade(seconds){
 if(seconds==null)return'—';
 if(seconds<0.13)return'⚡ Lightning';
 if(seconds<0.18)return'🔥 Sharp';
 if(seconds<0.25)return'👍 Solid';
 if(seconds<0.35)return'🐢 Sleepy';
 return'💤 Still in bed';
}
export function formatReaction(seconds){
 return seconds==null?'—':seconds.toFixed(3)+'s · '+reactionGrade(seconds);
}
// Photo-finish margin to the nearest rival (seconds for races).
export function finishMargin(playerValue,rivalValues){
 if(playerValue==null||!rivalValues?.length)return null;
 let best=null;
 for(const v of rivalValues){const d=Math.abs(v-playerValue);if(best==null||d<best)best=d}
 return best;
}
