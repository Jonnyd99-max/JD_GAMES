// Road to the Belt: deterministic, time-based arcade boxing. No random hits.
export const SAVE_KEY = 'jd-boxing-v1'; // keep all v1 career/credit/training saves
export const ROUND_MS = 45000;
export const COUNT_MS = 10000;
export const DIVISIONS = [
  { name: 'Gym debut', venue: 'Local gym', rival: 'M. Reed', art:'reed', style:'Brawler', advice:'Wait for big swings; slip and counter.', cue:1080, rest:980, damage:9, guard:.87, regen:13, guardDelay:680, repeatLimit:3 },
  { name: 'Contender', venue: 'Regional arena', rival: 'D. Cole', art:'cole', style:'Counterpuncher', advice:'Work the body to drain his guard. Avoid head-shot spam.', cue:900, rest:820, damage:12, guard:.96, regen:9, guardDelay:900, repeatLimit:2 },
  { name: 'Title bout', venue: 'Championship night', rival: 'R. Vargas', art:'vargas', style:'Technician', advice:'Watch for feints; use quick jabs and short combinations.', cue:670, rest:560, damage:14, guard:.92, regen:15, guardDelay:530, repeatLimit:2 },
];
export const MOVES = {
  jab: { cost: 9, damage: 8, lock: 360, drain: 0 },
  hook: { cost: 16, damage: 14, lock: 580, drain: 0 },
  uppercut: { cost: 22, damage: 20, lock: 770, drain: 0 },
  body: { cost: 12, damage: 7, lock: 460, drain: 16 },
};
const ATTACKS = {
  right: { name: 'Right cross', dodge: 'left', power:1 },
  left: { name: 'Left hook', dodge: 'right', power:1 },
  upper: { name: 'Uppercut', dodge: 'left', power:1.18 },
  straight: { name: 'Left cross', dodge: 'right', power:.94 },
  quick: { name: 'Quick jab', dodge:'right', power:.75, speed:.88 },
  feint: { name:'Feint', dodge:null, power:0, feint:true, speed:.7 },
  counter: { name:'Counter hook', dodge:'right', power:1.2, speed:.82 },
};
const PATTERNS = [
  ['right','left','upper','straight'],
  ['straight','right','left','upper'],
  ['quick','feint','right','straight','quick','upper','feint','left'],
];
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const int = (n,max=999999)=>Number.isFinite(n)?clamp(Math.floor(n),0,max):0;
export function normaliseSave(raw) {
  const s=raw&&typeof raw==='object'?raw:{};
  const wins=int(s.wins),losses=int(s.losses),draws=int(s.draws);
  return {version:1,wins,losses,draws,unlocked:int(s.unlocked,DIVISIONS.length-1),titles:int(s.titles,wins),training:int(s.training,3),credits:int(s.credits)};
}
export function train(save) {
  const s=normaliseSave(save),cost=50*(s.training+1);
  if(s.training>=3||s.credits<cost)return s;
  return {...s,credits:s.credits-cost,training:s.training+1};
}
export function createFight(division=0,training=0) {
  division=int(division,DIVISIONS.length-1);
  return {division,training:int(training,3),round:1,clock:ROUND_MS,t:0,phase:'guard',nextAt:900,pattern:0,attack:null,cueDuration:0,result:null,
    player:100,opponent:100,stamina:100,enemyStamina:100,attackUntil:0,dodgeUntil:0,dodge:null,block:false,poseUntil:0,
    counterUntil:0,lastMove:'',moveUntil:0,message:'Read the wind-up.',landed:0,thrown:0,dodges:0,blocks:0,counters:0,dealt:0,received:0,
    combo:0,bestCombo:0,comboUntil:0,lastClean:'',lastAttempt:'',repeatCount:0,recentMoves:[],rushCount:0,rushGuarded:0,lastPunchAt:null,guardHits:0,down:null,playerDowns:0,opponentDowns:0,awarded:false};
}
const resetCombo=s=>{s.combo=0;s.comboUntil=0;s.lastClean='';};
const resetRead=s=>{s.lastAttempt='';s.repeatCount=0;s.recentMoves=[];s.rushCount=0;s.rushGuarded=0;s.lastPunchAt=null;};
const clearControls=s=>{s.block=false;s.dodge=null;s.dodgeUntil=s.t;s.attackUntil=s.t;s.counterUntil=0;s.moveUntil=s.t;s.poseUntil=s.t;resetCombo(s);};
const done=(s,result,reason)=>{s.phase='finished';s.result={result,reason};clearControls(s);s.down=null;s.message=reason;};
function knockdowns(s) {
  const side=s.opponent<=0?'opponent':s.player<=0?'player':null;
  if(!side)return;
  const key=side==='player'?'playerDowns':'opponentDowns';s[key]++;
  // Two knockdowns in one bout is a TKO in this arcade ruleset.
  if(s[key]>=2){done(s,side==='player'?'loss':'win',side==='player'?'TKO defeat':'TKO victory!');return;}
  clearControls(s);s.phase='knockdown';s.attack=null;
  const riseAt=side==='opponent'&&s.enemyStamina>=18?5000:null;
  s.down={side,elapsed:0,riseAt,good:0,lastWindow:-1};
  s.message=side==='player'?'Knockdown! Time three get-up taps.':'Opponent down! Referee counts.';
}
// One green interval per count cycle. Taps outside its window, or repeated
// taps in the same cycle, never earn progress.
export function recoveryWindow(down) {
  if(!down||down.side!=='player')return {ready:false,index:-1,progress:0};
  const index=Math.floor(down.elapsed/1250),progress=(down.elapsed%1250)/1250;
  return {index,progress,ready:progress>=.40&&progress<.88&&down.lastWindow!==index};
}
function recover(s) {
  const side=s.down.side;
  if(side==='player'){s.player=30;s.stamina=Math.max(35,s.stamina);}
  else {s.opponent=30;s.enemyStamina=Math.max(30,s.enemyStamina);}
  clearControls(s);s.down=null;s.phase='guard';s.nextAt=s.t+1000;s.guardHits=0;s.message='Back on your feet. Guard up.';
}
function countDown(s,ms) {
  const d=s.down;
  const boundary=d.riseAt??COUNT_MS;
  const dt=Math.min(ms,boundary-d.elapsed);d.elapsed+=dt;s.t+=dt;
  if(d.elapsed>=boundary){
    if(d.riseAt!==null)recover(s);
    else done(s,d.side==='player'?'loss':'win',d.side==='player'?'Counted out':'Knockout!');
  }
  return dt;
}
function finishRound(s) {
  clearControls(s);s.attack=null;
  if(s.round===3){
    // Arcade score: damage plus a ten-point bonus per knockdown.
    const diff=Math.round((s.dealt-s.received+10*(s.opponentDowns-s.playerDowns))*10)/10;
    done(s,diff>0?'win':diff<0?'loss':'draw',diff>0?'Points victory':diff<0?'Points defeat':'Draw on points');
  }else{s.phase='break';s.message='Round complete. Take a breath.';}
}
export function nextRound(s) {
  if(s.phase!=='break')return s;
  s.round++;s.clock=ROUND_MS;s.phase='guard';s.nextAt=s.t+900;
  s.stamina=Math.min(100,s.stamina+32);s.enemyStamina=Math.min(100,s.enemyStamina+25);
  clearControls(s);s.guardHits=0;s.message='New round. Watch the gloves.';return s;
}
function transition(s) {
  const d=DIVISIONS[s.division];
  if(s.phase==='guard'||s.phase==='feint'){
    const seq=PATTERNS[s.division];
    const key=s.division===1&&s.guardHits>=2?'counter':seq[s.pattern++%seq.length];
    s.guardHits=0;s.attack=ATTACKS[key];
    // Exhausted rivals still announce every punch, but it is slower and weaker.
    s.cueDuration=Math.round(d.cue*(s.attack.speed??1)*(s.enemyStamina<22?1.27:1));
    s.nextAt=s.t+s.cueDuration;s.phase='windup';
    s.message=s.attack.feint?'Feint! Hold your ground.':s.attack.name.toUpperCase()+' · SLIP '+s.attack.dodge.toUpperCase();
  }else if(s.phase==='windup'){
    if(s.attack.feint){s.phase='feint';s.nextAt=s.t+220;s.message='FAKE · watch for the real punch';return;}
    const avoided=s.dodge===s.attack.dodge&&s.dodgeUntil>s.t;
    const blocked=!avoided&&s.block&&s.stamina>=8&&s.attackUntil<=s.t;
    let damage=d.damage*s.attack.power*(s.enemyStamina<22?.72:1);
    s.enemyStamina=Math.max(0,s.enemyStamina-12);
    if(avoided){resetRead(s);damage=0;s.dodges++;s.counterUntil=s.t+(s.division===2?700:920);s.message='PERFECT DODGE · COUNTER!';}
    else if(blocked){resetRead(s);damage*=.22;s.blocks++;s.stamina-=8;s.counterUntil=s.t+(s.division===2?440:550);s.message='BLOCKED · QUICK COUNTER!';resetCombo(s);}
    else{s.message='HIT TAKEN · reset your guard';s.counterUntil=0;resetCombo(s);}
    damage=Math.min(s.player,damage);s.player-=damage;s.received+=damage;
    s.phase='strike';s.nextAt=s.t+210;knockdowns(s);
  }else if(s.phase==='strike'){
    s.phase='recovery';s.nextAt=s.t+d.rest+(s.enemyStamina<22?220:0);
    if(!s.counterUntil)s.message='OPEN · pick your punch';
  }else if(s.phase==='recovery'){
    s.phase='guard';s.nextAt=s.t+d.guardDelay;s.counterUntil=0;s.message='Guard up · watch for the cue';
  }
}
export function advance(s,ms) {
  if(['break','finished'].includes(s.phase)||!Number.isFinite(ms)||ms<=0)return s;
  let remaining=Math.min(ms,10000);
  while(remaining>0&&!['break','finished'].includes(s.phase)){
    if(s.phase==='knockdown'){
      const dt=countDown(s,remaining);remaining-=dt;
      if(dt<=0&&s.phase==='knockdown')break;
      continue;
    }
    const dt=Math.min(remaining,s.clock,Math.max(0,s.nextAt-s.t));
    if(dt>0){
      const regen=s.block?2:13+s.training*1.6;
      s.stamina=clamp(s.stamina+dt*regen/1000,0,100);
      s.enemyStamina=clamp(s.enemyStamina+dt*DIVISIONS[s.division].regen/1000,0,100);
      s.t+=dt;s.clock-=dt;remaining-=dt;
      if(s.comboUntil<=s.t)resetCombo(s);
    }
    if(s.clock<=.000001)finishRound(s);
    else if(s.nextAt<=s.t+.000001)transition(s);
    else if(dt<=0)break;
  }return s;
}
export function setBlock(s,held){
  s.block=Boolean(held)&&!['break','finished','knockdown'].includes(s.phase);return s;
}
export function act(s,move) {
  if(s.phase==='knockdown'){
    if(move!=='getup'||s.down.side!=='player')return false;
    const w=recoveryWindow(s.down);if(!w.ready){s.message='Wait for the gold zone.';return false;}
    s.down.lastWindow=w.index;s.down.good++;s.message='GOOD TIMING · '+s.down.good+'/3';
    if(s.down.good>=3)recover(s);return true;
  }
  if(['break','finished'].includes(s.phase))return false;
  if(move==='left'||move==='right'){
    if(s.stamina<11||s.dodgeUntil>s.t||s.attackUntil>s.t)return false;
    s.stamina-=11;s.dodge=move;s.dodgeUntil=s.t+410;
    s.lastMove=move;s.moveUntil=s.dodgeUntil;s.message='Slip '+move;return true;
  }
  const m=MOVES[move];
  if(!m||s.stamina<m.cost||s.attackUntil>s.t||s.dodgeUntil>s.t||s.block)return false;
  s.stamina-=m.cost;s.attackUntil=s.t+m.lock;s.lastMove=move;s.moveUntil=s.t+Math.min(m.lock,340);s.thrown++;
  const counter=s.counterUntil>s.t;
  const open=s.phase==='strike'||s.phase==='recovery';
  // Body attacks have some effect against high guard. Head shots only chip.
  const body=move==='body',exhausted=s.enemyStamina<22;
  const guard=body?(s.division===1?.58:.68):Math.max(.55,DIVISIONS[s.division].guard-(exhausted?.24:0));
  // Read repeated punches AND two-punch loops, plus reckless sustained
  // pressure through a closed guard. A clean short combo is not punished.
  // A genuine defence clears the pattern; taking a breather stops the rush
  // but doesn't make the rival forget an identical repeated combination.
  if(s.lastPunchAt!==null&&s.t-s.lastPunchAt>=1800){s.rushCount=0;s.rushGuarded=0;}
  s.lastPunchAt=s.t;
  s.repeatCount=s.lastAttempt===move?s.repeatCount+1:1;s.lastAttempt=move;
  s.recentMoves.push(move);if(s.recentMoves.length>4)s.recentMoves.shift();
  s.rushCount++;if(!open&&!counter)s.rushGuarded++;
  const sequence=s.recentMoves,loopLength=4;
  const tail=sequence.slice(-loopLength);
  const alternating=tail.length===loopLength&&tail[0]!==tail[1]&&tail.every((p,i)=>p===tail[i%2]);
  const rushing=s.rushCount>=5&&s.rushGuarded>=2;
  const read=!counter&&(s.repeatCount>DIVISIONS[s.division].repeatLimit||alternating||rushing);
  const clean=(open||counter)&&!read;
  if(clean){
    const chain=s.comboUntil>s.t&&s.lastClean!==move;
    s.combo=chain?Math.min(3,s.combo+1):1;s.lastClean=move;s.comboUntil=s.t+1100;s.bestCombo=Math.max(s.bestCombo,s.combo);
  }else{resetCombo(s);if(!body)s.guardHits++;}
  const multiplier=(counter?1.5:clean?1:read?(body?.10:.06):1-guard)*(clean?1+.12*(s.combo-1):1);
  const damage=Math.min(s.opponent,m.damage*multiplier);s.opponent-=damage;s.dealt+=damage;
  if(body)s.enemyStamina=Math.max(0,s.enemyStamina-m.drain*(clean?1:read?.10:.7));
  if(clean){s.landed++;s.poseUntil=s.t+220;}
  if(counter){s.counters++;s.counterUntil=0;resetRead(s);}
  if(clean&&s.combo>1)s.message=s.combo+' HIT COMBO!';
  else if(counter)s.message='COUNTER LANDED!';
  else if(read)s.message=rushing?'READ YOUR RUSH · DEFEND OR RESET':alternating?'READ YOUR COMBO · MIX IT UP':'READ YOUR '+move.toUpperCase()+' · MIX IT UP';
  else if(body)s.message=clean?'Clean body shot · stamina drained':'Body shot · guard stamina drained';
  else s.message=clean?'Clean '+move:'Caught on the guard';
  if(s.division===1&&s.phase==='guard'&&s.guardHits>=2){
    // Actual previous blocked punches initiate a visible counter, never instant damage.
    s.nextAt=Math.min(s.nextAt,s.t+180);
  }
  knockdowns(s);return true;
}
export function settle(save,fight){
  const s=normaliseSave(save);if(!fight?.result||fight.awarded||fight.phase!=='finished')return s;
  fight.awarded=true;const{result}=fight.result;
  if(result==='win'){s.wins++;s.credits+=60+fight.division*30;
    if(fight.division===DIVISIONS.length-1)s.titles++;else s.unlocked=Math.max(s.unlocked,fight.division+1);
  }else if(result==='loss')s.losses++;else s.draws++;
  return s;
}
