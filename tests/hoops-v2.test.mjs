import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../public/bowling-vendor/three.module.min.js';
import * as M from '../public/hoops-model.mjs';
import {hubState} from '../public/home-model.mjs';

test('V1 city champion keeps every item, coin and stat and unlocks rival four once',()=>{
 const old={coins:327,unlocked:2,champion:true,wins:4,matches:5,shots:43,baskets:34,best:19,owned:['trainer-red','ice'],equipped:{shoes:'trainer-red',ball:'ice'}};
 const v=M.normaliseSave(old);assert.equal(v.version,2);assert.equal(v.unlocked,3);assert.equal(v.cityChampion,true);assert.equal(v.champion,false);
 for(const key of ['coins','wins','matches','shots','baskets','best'])assert.equal(v[key],old[key]);
 assert.equal(v.equipped.shoes,'trainer-red');assert.equal(v.equipped.ball,'ice');assert.ok(v.owned.includes('trainer-red'));
 assert.deepEqual(M.normaliseSave(JSON.parse(JSON.stringify(v))),v);
 assert.equal(M.normaliseSave({...old,coins:0}).coins,0);
 assert.equal(M.normaliseSave({...old,champion:false,unlocked:1}).unlocked,1);
 assert.match(hubState({hoops:old},{}).games.find(g=>g.id==='hoops').label,/City champion · Rival 4\/8/);
});
test('full-body camera fits shoes, head and entire backboard on mobile portrait and landscape',()=>{
 for(const aspect of [.56,.65,1,1.9,2.25]){
  for(const spot of [...M.SPOTS,...M.DUEL_SPOTS,{x:0,z:1.02},{x:6.1,z:1.02},{x:-6.1,z:8},{x:0,z:8}]){
   const p=M.fullBodyCamera(spot,aspect),c=new T.PerspectiveCamera(p.fov,aspect,.1,160);c.position.set(...p.position);c.lookAt(...p.target);c.updateMatrixWorld();
   for(const vertex of [[spot.x-.24,.015,spot.z+.25],[spot.x+.24,.015,spot.z+.25],[spot.x,1.99,spot.z],[.94,3.99,-.43],[-.94,3.99,-.43]]){
    const v=new T.Vector3(...vertex).project(c);assert.ok(Math.abs(v.x)<.985&&Math.abs(v.y)<.985,JSON.stringify({aspect,spot,vertex,x:v.x,y:v.y}));
   }
  }
 }
});
test('a drive around the rival opens space, reaches dunk range, collision and shot clock work',()=>{
 for(const court of [0,3,7]){
  let p=M.newPossession(M.DUEL_SPOTS[1],court),initial=M.pressure(p);
  for(let i=0;i<70;i++)p=M.advancePossession(p,{x:1,z:-1},1/60,court);
  assert.ok(M.pressure(p)<initial);
  for(let i=0;i<70;i++)p=M.advancePossession(p,{z:-1,drive:true},1/60,court);
  for(let i=0;i<50;i++)p=M.advancePossession(p,{x:-1},1/60,court);
  assert.equal(M.shotType(p.player),'dunk');assert.ok(p.travel>4);
  assert.ok(Math.hypot(p.player.x-p.defender.x,p.player.z-p.defender.z)>=.58);
  for(let i=0;i<900;i++)p=M.advancePossession(p,{x:1,z:1},1/60,court);
  assert.equal(p.time,0);assert.ok(Math.abs(p.player.x)<=6.1&&p.player.z<=8);
 }
});
test('layup and dunk green zones match physical flight and bad release can miss',()=>{
 for(const spot of [{x:0,z:1.2},{x:1.2,z:1.2},{x:-1,z:1.45},{x:0,z:2.2},{x:2,z:2.1}]){
  assert.ok(['dunk','layup'].includes(M.shotType(spot)));
  for(const c of [0,.55,.96]){const t=M.shotTarget(spot,c);
   for(const e of [-.99,-.5,0,.5,.99])for(const a of [-.10,0,.10]){
    const r=M.simulateShot(M.releaseShot(spot,t.centre+e*t.half,a,c));assert.ok(r.green&&r.made,JSON.stringify({spot,c,e,a}));
   }
  }
  assert.equal(M.simulateShot(M.releaseShot(spot,.04,1)).made,false);
 }
});
test('defensive movement changes reach; good timing deflects the actual shot',()=>{
 let d=M.newDefence(M.DUEL_SPOTS[1],6);
 assert.ok(M.timedContest(d,.84));assert.equal(M.timedContest(d,.50),false);
 for(let i=0;i<80;i++)d=M.advanceDefence(d,{x:1,z:1},1/60);
 assert.equal(M.timedContest(d,.84),false);
 for(const spot of [...M.DUEL_SPOTS,{x:0,z:1.2},{x:1,z:1.8}]){
  const shot=M.rivalRelease(7,spot,()=>.5,true),r=M.simulateShot(shot);
  assert.ok(r.blocked);assert.equal(r.made,false);assert.equal(r.events[0].type,'block');
 }
});
test('eight-rival ladder and new finals are progressive; keep the older city title',()=>{
 let save=M.normaliseSave({champion:true,unlocked:2});
 assert.equal(M.COURTS.length,8);assert.equal(new Set(M.COURTS.map(c=>c.venue)).size,4);
 for(let c=3;c<8;c++){let r=M.newRun('duel',c);for(let n=0;n<M.regulationRounds(c);n++)r=M.roundScore(r,true,M.DUEL_SPOTS[1],false);assert.ok(r.finished);save=M.settle(save,r).save;assert.equal(save.unlocked,Math.min(7,c+1));}
 assert.ok(save.cityChampion&&save.champion);assert.equal(save.wins,5);
});
test('three-round knockout cup awards title/bonus once and does not skip career locks',()=>{
 let save=M.normaliseSave({unlocked:3}),b=M.newTournament(save.unlocked);assert.deepEqual(b.opponents,[2,3,4]);
 for(let i=0;i<3;i++){
  let r=M.newRun('duel',b.opponents[b.stage],true);for(let n=0;n<M.regulationRounds(r.court);n++)r=M.roundScore(r,true,M.DUEL_SPOTS[1],false);
  const result=M.settle(save,r);save=result.save;
  const next=M.advanceTournament(save,b,result.run);assert.equal(next.reward,i===2?M.TOURNAMENT_BONUS:0);save=next.save;b=next.bracket;
  const noDouble=M.advanceTournament(save,b,result.run);assert.equal(noDouble.reward,0);assert.deepEqual(noDouble.save,save);
 }
 assert.ok(b.won&&b.finished);assert.equal(save.titles,1);assert.equal(save.unlocked,3);
 let lose=M.newTournament(1),r=M.newRun('duel',lose.opponents[0],true);for(let i=0;i<M.regulationRounds(r.court);i++)r=M.roundScore(r,false,M.DUEL_SPOTS[1],true);
 const settled=M.settle(save,r);const ended=M.advanceTournament(settled.save,lose,settled.run);assert.ok(ended.bracket.finished&&!ended.bracket.won);assert.equal(ended.reward,0);
});
test('locker uses shared full-body model; selecting only previews, explicit purchase equips',()=>{
 const read=f=>readFileSync(new URL('../public/'+f,import.meta.url),'utf8'),ui=read('hoops.js'),renderer=read('hoops-renderer.mjs');
 assert.match(renderer,/class LockerRenderer/);assert.match(renderer,/this.player=person\(this.scene/);assert.match(renderer,/const outsole=mesh/);assert.match(renderer,/const tongue=box/);
 assert.match(ui,/selectedItem=item.dataset.item;updatePreview\(\);openLocker\(\)/);
 assert.match(ui,/id==='buy'&&selectedItem/);
 assert.match(ui,/data-move="drive"/);
 assert.match(ui,/M\.advancePossession/);assert.match(ui,/M\.advanceDefence/);assert.match(ui,/M\.timedContest/);assert.match(ui,/M\.clamp\(Math\.floor\(sim\*60\),0,flight\.frames\.length-1\)/);
});
