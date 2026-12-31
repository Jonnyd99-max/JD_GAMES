import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Pen from '../public/penalty-model.mjs';
import * as Pub from '../public/pub-model.mjs';
import * as Darts from '../public/darts-model.mjs';
import * as Pool from '../public/pool-model.mjs';
const ui=f=>readFileSync(new URL('../public/'+f,import.meta.url),'utf8');
const seeded=seed=>()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};

test('penalty: guide honesty, no keeper telepathy, cue agency, idempotent record',()=>{
 assert.equal(Pen.predictShot({x:.5,y:0},.62).safe,false);
 assert.equal(Pen.predictShot({x:.5,y:.5},.2).risk,'soft');
 const k=Pen.KEEPERS[7],rng=seeded(7);let inZone=0;
 for(let i=0;i<20000;i++){const d=Pen.keeperDive(k,[],rng,5);if(d.zone===5)inZone++}
 assert.ok(inZone/20000<.3,'no-history keeper must not read current aim');
 // cue-informed dive beats random
 const rate=policy=>{const r=seeded(99);let saves=0;for(let i=0;i<20000;i++){
  const cue=Pen.aiCue(k,r);const zone=policy(cue,r);
  if(Pen.resolveAiShot(k,zone,r,cue).outcome==='saved')saves++}return saves/20000};
 const informed=rate(c=>(c.high?3:0)+(c.side<0?0:2));
 const random=rate((c,r)=>Math.floor(r()*6));
 assert.ok(informed>random+.05,`cue ${informed} vs random ${random}`);
 const m=Pen.createMatch(0);m.winner='player';m.player=['goal'];
 const once=Pen.recordMatch(Pen.normaliseSave(null),m);
 const twice=Pen.recordMatch(once,m);
 assert.deepEqual(twice,once);
 assert.match(ui('penalty.js'),/pointercancel.*charging=false/s);
 assert.match(ui('penalty.js'),/keeper reads repeated corners/);
});

test('pub: offline stock/event segmentation, rollback, daily, prestige',()=>{
 const T0=Date.UTC(2026,11,23,12);
 const s=Pub.createPub(T0);s.cash=1e6;Pub.buyStaff(s,'promoter');s.stock.lager=1;s.lastSeen=T0;
 const r=Pub.offlineEarnings(s,T0+8*3600*1000);
 assert.ok(r.gained<1100000,`empty cellar throttles offline, got ${r.gained}`);
 assert.ok(r.throttled&&s.stock.lager>=0);
 const s2=Pub.createPub(T0);s2.lastSeen=T0;
 assert.equal(Pub.offlineEarnings(s2,T0-3600*1000).gained,0);
 assert.equal(s2.lastSeen,T0,'high-water checkpoint preserved');
 const s3=Pub.createPub(T0);s3.cash=1e6;Pub.buyStaff(s3,'bartender');s3.stock.lager=1e6;
 Pub.ensureDaily(s3,'2026-12-23');s3.daily.progress=s3.daily.target;
 const before=s3.daily.progress;Pub.claimDaily(s3);
 assert.equal(s3.daily.progress,before,'daily reward does not feed daily progress');
 const s4=Pub.createPub(T0);s4.runLifetime=Pub.PRESTIGE_AT;s4.eventCooldownUntil=T0+99999;
 assert.equal(Pub.prestige(s4,T0),1);assert.equal(s4.eventCooldownUntil,T0+99999);
 assert.match(ui('pub-tycoon.js'),/Update in place/);
 assert.match(ui('pub-tycoon.js'),/Europe\/London/);
});

test('darts: sway waits, aim traps, route, save relations',()=>{
 let on=false,start=0,gaps=[],lastEnd=0;
 for(let t=0;t<300000;t+=2){const st=Darts.tapAimShot({x:0,y:.59},t,2,'pro').steady;
  if(st&&!on){on=true;start=t;if(lastEnd)gaps.push(t-lastEnd)}
  if(!st&&on){on=false;lastEnd=t}}
 gaps.sort((a,b)=>a-b);
 assert.ok(gaps[Math.floor(gaps.length*.9)]<2500,'pro dart3 p90 wait capped');
 for(const rem of [42,44,46,48,52,54,56,58,60,61]){
  const label=Darts.aimLabel(rem,1),pt=Darts.targetPoint(label);
  assert.ok(rem-Darts.scoreAt(pt.x,pt.y).score>1,`${rem} aim ${label} must not centre-bust`);
 }
 assert.deepEqual(Darts.checkoutRoute(60,3),['20','D20']);
 const s=Darts.normaliseSave({stats:{matches:1,wins:99,darts:10,points:1e9,checkoutDarts:2,checkouts:40,bestLeg:1,bestCheckout:999}});
 assert.equal(s.stats.wins,1);assert.ok(s.stats.points<=600);
 assert.equal(s.stats.checkouts,2);assert.equal(s.stats.bestCheckout,170);assert.equal(s.stats.bestLeg,null);
 assert.ok(s.byDifficulty.pro&&s.byDifficulty.elite);
 assert.match(ui('darts-501.js'),/matchDifficulty/);
 assert.match(ui('darts-501.js'),/visibilitychange/);
});

test('pool: black break, foul reasons, safety, smash guard, luck scope',()=>{
 const f=Pool.newFrame(0);
 const balls=Pool.rackBalls().map(b=>({...b,potted:b.id===8}));
 const r=Pool.applyShot(f,{balls,potted:[8],firstContact:1,railAfterContact:true,events:[],frames:[]});
 assert.equal(r.state.winner,null,'black on break re-spotted');
 assert.match(r.message,/re-spotted/);
 const f2=Pool.newFrame(0);f2.breakShot=false;f2.open=false;f2.groups=['solid','stripe'];
 const r2=Pool.applyShot(f2,{balls,potted:[8,0],firstContact:9,railAfterContact:false,events:[],frames:[]});
 assert.match(r2.message,/cue ball potted/);
 // AI safety foul rate well below old ~50-70%
 const rng=seeded(5);let safeties=0,fouls=0;
 for(let i=0;i<300;i++){const st=Pool.newFrame(1);st.turn=1;st.breakShot=false;
  // scatter a bit
  st.balls.forEach((b,j)=>{if(b.id>0){b.x=150+((j*173)%750);b.y=70+((j*97)%360)}});
  const shot=Pool.chooseAiShot(st,1,.8,rng);
  if(shot.safety){safeties++;const res=Pool.simulateShot(st,shot);
   const applied=Pool.applyShot(st,res);if(applied.foul)fouls++}}
 if(safeties>20)assert.ok(fouls/safeties<.35,`safety fouls ${fouls}/${safeties}`);
 const run={...Pool.newSmash(),finished:true,score:100};
 assert.equal(Pool.applySmashShot(run,{potted:[1],balls:Pool.rackBalls()}).run.score,100);
 const run2={...Pool.newSmash(),timeLeft:0};
 const cleared=Pool.applySmashShot(run2,{potted:[15],balls:Pool.rackBalls().map(b=>({...b,potted:b.id!==0}))});
 assert.equal(cleared.run.timeLeft,0,'no resurrection after expiry');
 assert.match(ui('pool.js'),/M\.shotPreview\(f,M\.applyCuePerks/); // real simulated guide supersedes the approximate rays
 assert.match(ui('pool.js'),/smashDeadline/);
 assert.match(ui('pool.js'),/runCue/);
});
