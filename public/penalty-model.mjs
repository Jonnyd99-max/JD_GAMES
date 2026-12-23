// United Penalty Shootout — pure model. No DOM, no audio: every rule that
// decides a kick lives here so it can be tested headlessly. The UI
// (penalty.js) only draws and forwards input.
//
// Coordinates: aim x in [-1,1] across the goal mouth (posts at +/-1),
// y in [0,1] from ground to crossbar. Zones are a 3x2 grid over that.

export const SAVE_KEY='jd-penalty-v1';
export const KICKS_EACH=5;

// Fictional keepers in club colours — no real players, photos or crests.
export const KEEPERS=[
 {id:'bees',round:'ROUND OF 16',club:'The Bees',keeper:'Benny the Wall',shirt:'#e23b3b',trim:'#ffffff',skill:.22,reads:.10,taunt:'Pick a corner. I dare you.'},
 {id:'seagulls',round:'ROUND OF 16',club:'The Seagulls',keeper:'Salty Sam',shirt:'#2f6fd0',trim:'#ffffff',skill:.32,reads:.18,taunt:'I have seen your last three pens.'},
 {id:'lilywhites',round:'QUARTER-FINAL',club:'The Lilywhites',keeper:'Long-Arms Lou',shirt:'#f2f2f2',trim:'#1b2a4a',skill:.42,reads:.28,taunt:'These arms reach both posts.'},
 {id:'blues',round:'QUARTER-FINAL',club:'The Blues',keeper:'Big Blue Bruno',shirt:'#2456c8',trim:'#ffd94d',skill:.52,reads:.38,taunt:'Stamford steel, son.'},
 {id:'gunners',round:'SEMI-FINAL',club:'The Gunners',keeper:'Gunner Gus',shirt:'#d71920',trim:'#ffffff',skill:.62,reads:.48,taunt:'I read strikers like team sheets.'},
 {id:'reds',round:'SEMI-FINAL',club:'The Mersey Reds',keeper:'Anfield Andy',shirt:'#00a651',trim:'#ffffff',skill:.72,reads:.58,taunt:'The Kop is in your head already.'},
 {id:'skyblues',round:'FINAL',club:'The Sky Blues',keeper:'Sky-High Sven',shirt:'#6cabdd',trim:'#1c2c5b',skill:.82,reads:.70,taunt:'Derby day. No pressure.'},
 {id:'champions',round:'CHAMPIONS FINAL',club:'The Champions',keeper:'The Golden Glove',shirt:'#f5c518',trim:'#111111',skill:.90,reads:.82,taunt:'Beat me and the cup is yours.'},
];

export const KITS=[
 {id:'home',name:'HOME RED',shirt:'#da291c',shorts:'#ffffff',trim:'#fbe122',need:0,label:'Default'},
 {id:'away',name:'AWAY WHITE',shirt:'#f5f5f5',shorts:'#111111',trim:'#da291c',need:1,label:'Beat keeper 1'},
 {id:'third',name:'THIRD BLACK',shirt:'#171717',shorts:'#171717',trim:'#fbe122',need:3,label:'Beat keeper 3'},
 {id:'retro',name:'RETRO GREEN/GOLD',shirt:'#0b6e3c',shorts:'#ffffff',trim:'#f5c518',need:5,label:'Beat keeper 5'},
 {id:'champions',name:'CHAMPIONS GOLD',shirt:'#8a6d1f',shorts:'#111111',trim:'#ffe98a',need:8,label:'Win the cup'},
];
export const BALLS=[
 {id:'classic',name:'CLASSIC',base:'#ffffff',patch:'#111111',need:0,label:'Default'},
 {id:'hivis',name:'HI-VIS',base:'#e8ff47',patch:'#7a1fa2',need:10,label:'Score 10 goals'},
 {id:'devil',name:'RED DEVIL',base:'#da291c',patch:'#111111',need:25,label:'Score 25 goals'},
 {id:'gold',name:'GOLDEN BALL',base:'#f5c518',patch:'#8a6d1f',need:50,label:'Score 50 goals'},
];

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const zoneOf=(x,y)=>(x<-1/3?0:x>1/3?2:1)+(y>.55?3:0); // 0..5
export const zoneCentre=z=>({x:[-.68,0,.68][z%3],y:z>=3?.78:.28});

// Keeper dive: with probability `reads` he studies your zone history and
// dives at your favourite zone (weighted), otherwise guesses. Better
// keepers also land closer to the zone centre. Returns dive point.
export function keeperDive(keeper,history,rng=Math.random,aimZone=null){
 const counts=[0,0,0,0,0,0];
 for(const z of history||[])if(z>=0&&z<6)counts[z]++;
 const total=counts.reduce((a,b)=>a+b,0);
 let zone;
 // No telepathy: keeper only uses prior kicks (aimZone is accepted for
 // API compatibility but deliberately ignored — it is not visible pre-shot).
 if(total&&rng()<keeper.reads){
  // Weighted pick from your habits — repeat yourself and he knows.
  let r=rng()*total;zone=0;
  while(zone<5&&(r-=counts[zone])>=0)zone++;
 }else{
  // Guessing keepers favour low corners, rarely stay centre-high.
  const weights=[3,2.4,3,2,1.4,2];let r=rng()*weights.reduce((a,b)=>a+b,0);zone=0;
  while(zone<5&&(r-=weights[zone])>=0)zone++;
 }
 const c=zoneCentre(zone),spread=.27-.22*keeper.skill;
 return {zone,x:clamp(c.x+(rng()*2-1)*spread,-1,1),y:clamp(c.y+(rng()*2-1)*spread*.7,0,1)};
}

// Power sweet spot: inside it the ball goes (almost) exactly where the
// guide line points. Spray only really grows when you overhit past it,
// so a flick is predictable — wide means you aimed/leathered it wide.
export const POWER_SWEET={min:.45,max:.82};
export function sprayFor(power){
 const p=clamp(power,0,1),over=Math.max(0,p-POWER_SWEET.max);
 return .012+over*over*1.4+(p>.92?.025:0);
}
// What the guide line shows: predicted placement is the aim itself, with
// a spray radius the player can see grow as power leaves the sweet spot.
export function predictShot(aim,power){
 const p=clamp(power,0,1),spray=sprayFor(p);
 const onTarget=Math.abs(aim.x)<=1&&aim.y>=0&&aim.y<=1;
 const safe=onTarget&&Math.abs(aim.x)+spray<=1&&aim.y+spray*.8<=1&&aim.y-spray*.8>=0;
 return {x:aim.x,y:aim.y,power:p,spray,onTarget,safe,
  risk:!onTarget?'wide':p>POWER_SWEET.max?'overhit':p<POWER_SWEET.min?'soft':safe?'sweet':'tight',
  zone:zoneOf(clamp(aim.x,-1,1),clamp(aim.y,0,1))};
}
// Flick mapping, shared by live preview and release so the shot you
// release is the shot the guide showed: sideways travel places it,
// upward travel sets height, flick speed sets power. Monotonic in all
// three, so small flick changes make small placement changes.
export function flickToShot(dx,dy,dtMs){
 const dist=Math.hypot(dx,dy),dt=Math.max(30,dtMs||0);
 return {aim:{x:clamp(dx/260,-1.08,1.08),y:clamp(.06+(-dy-40)/330,.02,1.06)},
  power:clamp(.18+dist/dt*.45,.25,1)}; // ordinary flick lands in the sweet spot
}

// Resolve a player shot. power 0..1: more power beats the keeper to the
// corner; spray is tiny in the sweet spot and grows only on overhit.
export function resolveShot(keeper,aim,power,history,rng=Math.random){
 const p=clamp(power,0,1);
 const spray=sprayFor(p);
 const x=aim.x+(rng()*2-1)*spray,y=aim.y+(rng()*2-1)*spray*.8;
 const dive=keeperDive(keeper,history,rng,zoneOf(clamp(aim.x,-1,1),clamp(aim.y,0,1)));
 if(Math.abs(x)>1||y>1||y<0){
  const post=Math.abs(Math.abs(x)-1)<.07&&y>=0&&y<=1;
  return {outcome:post?'post':'miss',x,y,dive,power:p,aimZone:zoneOf(clamp(aim.x,-1,1),clamp(aim.y,0,1)),zone:zoneOf(clamp(x,-1,1),clamp(y,0,1))};
 }
 const dist=Math.hypot(x-dive.x,(y-dive.y)*1.15);
 // Save radius grows with skill, shrinks with power and corner placement.
 const placement=Math.min(1,Math.abs(x)*.7+y*.45);
 const reach=(.35+1.35*keeper.skill)*(1-.34*p)*(1-.40*placement);
 if(dist<reach)return {outcome:'saved',x,y,dive,power:p,aimZone:zoneOf(clamp(aim.x,-1,1),clamp(aim.y,0,1)),zone:zoneOf(x,y)};
 const topBins=Math.abs(x)>.72&&y>.68;
 return {outcome:'goal',x,y,dive,power:p,aimZone:zoneOf(clamp(aim.x,-1,1),clamp(aim.y,0,1)),zone:zoneOf(x,y),topBins};
}

// AI taker shot at your keeper: better teams place it wider/harder,
// sometimes miss. Player dives to a zone; save if dive point is close.
// Visible run-up cue: lean side/height is right ~75% of the time, so
// reading it beats guessing but is never certain.
export function aiCue(keeper,rng=Math.random){
 return {side:rng()<.5?-1:1,high:rng()<.4,reliability:.75};
}
export function resolveAiShot(keeper,diveZone,rng=Math.random,cue=null){
 const skill=keeper.skill;
 const missChance=.10-.06*skill;
 const followCue=cue&&rng()<(cue.reliability??.75);
 const side=followCue?cue.side:(rng()<.5?-1:1);
 const central=!followCue&&rng()<.22;
 const x=central?(rng()*2-1)*.3:side*(.35+rng()*(.45+.25*skill))+(rng()<missChance?side*.35:0);
 const y=followCue?(cue.high?.58+rng()*.34:rng()*.48):(rng()<.35?.55+rng()*.4:rng()*.5);
 const c=zoneCentre(diveZone);
 const dive={zone:diveZone,x:c.x,y:c.y};
 if(Math.abs(x)>1||y>1)return {outcome:'miss',x,y,dive};
 const dist=Math.hypot(x-c.x,(y-c.y)*1.15);
 return {outcome:dist<.52?'saved':'goal',x,y,dive};
}

// Match: alternate player shot / AI shot, 5 each, early finish when
// mathematically decided, then sudden death pairs.
export function createMatch(keeperIndex){
 return {keeperIndex,phase:'shoot', // shoot -> save -> shoot ... -> done
  player:[],ai:[],history:[],streak:0,bestStreak:0,winner:null,suddenDeath:false};
}
const scored=list=>list.filter(r=>r==='goal').length;
export function matchDecided(m){
 const p=scored(m.player),a=scored(m.ai);
 if(m.suddenDeath){
  if(m.player.length===m.ai.length&&p!==a)return p>a?'player':'ai';
  return null;
 }
 const pLeft=KICKS_EACH-m.player.length,aLeft=KICKS_EACH-m.ai.length;
 if(p>a+aLeft)return 'player';
 if(a>p+pLeft)return 'ai';
 if(pLeft===0&&aLeft===0)return p===a?null:(p>a?'player':'ai');
 return null;
}
export function applyPlayerShot(m,result){
 m.player.push(result.outcome);m.history.push(result.aimZone??result.zone);
 m.streak=result.outcome==='goal'?m.streak+1:0;
 m.bestStreak=Math.max(m.bestStreak,m.streak);
 const w=matchDecided(m);
 if(w){m.winner=w;m.phase='done'}
 else if(m.player.length>=KICKS_EACH&&m.ai.length>=KICKS_EACH&&!m.suddenDeath&&scored(m.player)===scored(m.ai)){m.suddenDeath=true;m.phase='save'}
 else m.phase='save';
 return m;
}
export function applyAiShot(m,result){
 m.ai.push(result.outcome);
 const w=matchDecided(m);
 if(w){m.winner=w;m.phase='done'}
 else{
  if(m.player.length>=KICKS_EACH&&m.ai.length>=KICKS_EACH&&scored(m.player)===scored(m.ai))m.suddenDeath=true;
  m.phase='shoot';
 }
 return m;
}
export const scoreLine=m=>({player:scored(m.player),ai:scored(m.ai)});

export function normaliseSave(raw){
 const s=(raw&&typeof raw==='object')?raw:{};
 const beaten=clamp(Math.floor(Number(s.beaten)||0),0,KEEPERS.length);
 const goals=Math.min(100000,Math.max(0,Math.floor(Number(s.goals)||0)));
 const kit=KITS.some(k=>k.id===s.kit&&beaten>=k.need)?s.kit:'home';
 const ball=BALLS.some(b=>b.id===s.ball&&goals>=b.need)?s.ball:'classic';
 return {beaten,goals,trophies:Math.max(0,Math.floor(Number(s.trophies)||0)),
  bestStreak:Math.max(0,Math.floor(Number(s.bestStreak)||0)),
  matches:Math.max(0,Math.floor(Number(s.matches)||0)),
  wins:Math.min(Math.max(0,Math.floor(Number(s.matches)||0)),Math.max(0,Math.floor(Number(s.wins)||0))),kit,ball};
}
export function recordMatch(save,match){
 if(match.recorded)return normaliseSave(save);match.recorded=true;
 const s=normaliseSave(save);
 s.matches++;s.goals+=scored(match.player);
 s.bestStreak=Math.max(s.bestStreak,match.bestStreak||0);
 if(match.winner==='player'){
  s.wins++;
  if(match.keeperIndex>=s.beaten)s.beaten=Math.min(KEEPERS.length,match.keeperIndex+1);
  if(match.keeperIndex===KEEPERS.length-1)s.trophies++;
 }
 return normaliseSave(s);
}
export const kitUnlocked=(save,kit)=>normaliseSave(save).beaten>=kit.need;
export const ballUnlocked=(save,ball)=>normaliseSave(save).goals>=ball.need;
