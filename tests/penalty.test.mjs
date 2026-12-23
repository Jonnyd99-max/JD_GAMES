import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as M from '../public/penalty-model.mjs';

// Deterministic RNG for reproducible balance checks.
const seeded=s=>()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648};

test('ladder: eight fictional keepers, skill and pattern-reading rise',()=>{
 assert.equal(M.KEEPERS.length,8);
 for(let i=1;i<8;i++){
  assert.ok(M.KEEPERS[i].skill>M.KEEPERS[i-1].skill);
  assert.ok(M.KEEPERS[i].reads>M.KEEPERS[i-1].reads);
 }
 assert.equal(M.KEEPERS.at(-1).round,'CHAMPIONS FINAL');
});

test('keeper reads repeated habits more as difficulty rises',()=>{
 const history=[0,0,0,0,0]; // always low-left
 const diveShare=keeper=>{
  const rng=seeded(42);let hits=0;
  for(let i=0;i<4000;i++)if(M.keeperDive(keeper,history,rng).zone===0)hits++;
  return hits/4000;
 };
 const easy=diveShare(M.KEEPERS[0]),hard=diveShare(M.KEEPERS[7]);
 assert.ok(hard>easy+.3,`hard ${hard} should read habits far more than easy ${easy}`);
 assert.ok(hard>.55,'champions keeper mostly dives where you keep going');
});

test('corners + power beat the keeper; centre shots get saved; wild power misses',()=>{
 const rng=seeded(7),keeper=M.KEEPERS[3];
 const rate=(aim,power)=>{let g=0;for(let i=0;i<3000;i++)if(M.resolveShot(keeper,aim,power,[],rng).outcome==='goal')g++;return g/3000};
 const corner=rate({x:.85,y:.85},.75),centre=rate({x:0,y:.3},.5),wild=rate({x:.95,y:.95},1);
 assert.ok(corner>centre+.06,`corner ${corner} vs centre ${centre}`);
 assert.ok(wild<corner,'full-power top corner sprays too much to be best');
 // Aim outside the posts can never score.
 for(let i=0;i<200;i++)assert.notEqual(M.resolveShot(keeper,{x:1.4,y:.5},.5,[],rng).outcome,'goal');
});

test('balance: a varied corner-taker beats early keepers, struggles late',()=>{
 const winRate=(keeperIndex,varied)=>{
  const rng=seeded(1000+keeperIndex);let wins=0;const games=600;
  const spots=[{x:.82,y:.8},{x:-.82,y:.8},{x:.85,y:.2},{x:-.85,y:.2},{x:.6,y:.88}];
  for(let g=0;g<games;g++){
   const m=M.createMatch(keeperIndex);
   while(m.phase!=='done'){
    if(m.phase==='shoot'){
     const aim=varied?spots[(m.player.length+g)%spots.length]:spots[0];
     M.applyPlayerShot(m,M.resolveShot(M.KEEPERS[keeperIndex],aim,.72,m.history,rng));
    }else{
     M.applyAiShot(m,M.resolveAiShot(M.KEEPERS[keeperIndex],Math.floor(rng()*6),rng));
    }
   }
   if(m.winner==='player')wins++;
  }
  return wins/games;
 };
 assert.ok(winRate(0,true)>.55,'first keeper should be beatable');
 assert.ok(winRate(7,true)<winRate(0,true)-.25,'champions final should be much harder');
 assert.ok(winRate(7,false)<winRate(7,true),'repeating one corner must be punished late');
});

test('match flow: early decision, sudden death, streaks',()=>{
 const m=M.createMatch(0);
 const goal={outcome:'goal',zone:5},miss={outcome:'miss',zone:0};
 for(let i=0;i<3;i++){M.applyPlayerShot(m,goal);M.applyAiShot(m,miss)}
 assert.equal(m.winner,'player');assert.equal(m.phase,'done');assert.equal(m.bestStreak,3);
 const sd=M.createMatch(0);
 for(let i=0;i<5;i++){M.applyPlayerShot(sd,goal);M.applyAiShot(sd,goal)}
 assert.equal(sd.suddenDeath,true);assert.equal(sd.winner,null);
 M.applyPlayerShot(sd,goal);assert.equal(sd.winner,null,'sudden death needs the pair');
 M.applyAiShot(sd,miss);assert.equal(sd.winner,'player');
});

test('save: unlocks gate kits/balls, junk is normalised, cup counted once per win',()=>{
 assert.deepEqual(M.normaliseSave({beaten:99,goals:-3,kit:'champions',ball:'gold'}),
  {beaten:8,goals:0,trophies:0,bestStreak:0,matches:0,wins:0,kit:'champions',ball:'classic'});
 const m=M.createMatch(7);m.winner='player';m.player=['goal','goal','goal'];m.bestStreak=3;
 const s=M.recordMatch({beaten:7,goals:48},m);
 assert.equal(s.beaten,8);assert.equal(s.trophies,1);assert.equal(s.goals,51);
 assert.ok(M.kitUnlocked(s,M.KITS.at(-1)));assert.ok(M.ballUnlocked(s,M.BALLS.at(-1)));
 const replay=M.recordMatch(s,{...m,player:['goal']});
 assert.equal(replay.beaten,8,'replaying the final cannot over-unlock');
});

test('UI wiring: home slot, loader, shared mute, flick/tap/dive controls',()=>{
 const index=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 const physics=readFileSync(new URL('../public/physics-v2.js',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../public/penalty.js',import.meta.url),'utf8');
 assert.match(index,/id="penalty-slot"/);
 assert.match(physics,/penalty\.js/);
 assert.match(ui,/jd-sound-muted/);
 assert.match(ui,/touch-action:none|pen-stage canvas/);
 assert.match(readFileSync(new URL('../public/penalty.css',import.meta.url),'utf8'),/touch-action:none/);
 assert.match(ui,/data-dive/);
 assert.match(ui,/Flick up from the ball/);
 assert.doesNotMatch(ui,/nth-child/);
});

test('guide: sweet-spot spray is tiny, overhit sprays, prediction is honest',()=>{
 assert.ok(M.sprayFor(.62)<.02,'sweet spot goes where the guide points');
 assert.ok(M.sprayFor(.82)<.02);
 assert.ok(M.sprayFor(1)>M.sprayFor(.82)*3,'leathering it sprays');
 const sweet=M.predictShot({x:.8,y:.8},.65);
 assert.equal(sweet.risk,'sweet');assert.equal(sweet.safe,true);
 assert.equal(M.predictShot({x:.995,y:.9},.65).risk,'tight');
 assert.equal(M.predictShot({x:.8,y:.8},.95).risk,'overhit');
 assert.equal(M.predictShot({x:1.05,y:.5},.65).risk,'wide');
 // Accuracy sim: in the sweet spot the ball lands within 2% of goal
 // width of the guide point and basically never misses from a corner.
 const rng=seeded(99);let err=0,misses=0;
 for(let i=0;i<4000;i++){
  const r=M.resolveShot(M.KEEPERS[3],{x:.82,y:.8},.68,[],rng);
  err+=Math.hypot(r.x-.82,r.y-.8);if(r.outcome==='miss'||r.outcome==='post')misses++;
 }
 assert.ok(err/4000<.02,`mean placement error ${err/4000}`);
 assert.equal(misses,0,'sweet-spot corner flick must not fly wide');
 // Overhit top corner does miss a meaningful share — player error, shown red.
 const rng2=seeded(99);let wild=0;
 for(let i=0;i<4000;i++){const r=M.resolveShot(M.KEEPERS[3],{x:.95,y:.95},1,[],rng2);
  if(r.outcome==='miss'||r.outcome==='post')wild++}
 assert.ok(wild/4000>.12,'full-power top corner still risks the stands');
});

test('flick mapping: monotonic, ordinary flick lands in the sweet spot',()=>{
 const base=M.flickToShot(0,-180,220);
 assert.ok(base.power>=M.POWER_SWEET.min&&base.power<=M.POWER_SWEET.max,`ordinary flick power ${base.power}`);
 assert.ok(M.flickToShot(120,-180,220).aim.x>base.aim.x,'flick right places right');
 assert.ok(M.flickToShot(-120,-180,220).aim.x<base.aim.x,'flick left places left');
 assert.ok(M.flickToShot(0,-300,220).aim.y>base.aim.y,'bigger flick goes higher');
 assert.ok(M.flickToShot(0,-180,110).power>base.power,'faster flick is harder');
 // Small changes, small placement changes — no cliff edges.
 const a=M.flickToShot(100,-200,200),b=M.flickToShot(110,-210,200);
 assert.ok(Math.abs(a.aim.x-b.aim.x)<.05&&Math.abs(a.aim.y-b.aim.y)<.05);
});

test('UI wiring: live guide preview shares flick mapping, modern scene',()=>{
 const ui=readFileSync(new URL('../public/penalty.js',import.meta.url),'utf8');
 assert.match(ui,/pointermove/);
 assert.match(ui,/drawGuide/);
 assert.match(ui,/predictShot/);
 assert.equal((ui.match(/flickToShot\(/g)||[]).length,2,'preview and release share one mapping');
 assert.match(ui,/renderBg/,'static stadium pre-rendered for mobile performance');
 assert.match(ui,/drawNetRipple/);
 assert.match(readFileSync(new URL('../public/penalty.css',import.meta.url),'utf8'),/#37d67a 45% 82%/,'power meter shows sweet-spot zone');
});
