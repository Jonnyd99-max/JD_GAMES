import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../public/hoops-model.mjs';
import * as T from '../public/bowling-vendor/three.module.min.js';
import {armPose} from '../public/hoops-renderer.mjs';
import {readFileSync} from 'node:fs';
test('stationary green tapping cannot block any of 96 rival routes; tracking goal-side can',()=>{
 let n=0,blocked=0,tracking=0;
 for(let c=0;c<8;c++)for(let r=0;r<4;r++)for(const spot of M.DUEL_SPOTS){
  let s=M.newDefence(spot,c,r),t=M.newDefence(spot,c,r),w=M.blockWindow(s),f=(w.start+w.end)/2;
  while(s.elapsed<M.DEFENCE_SECONDS*f){
   s=M.advanceDefence(s,{},1/60);
   const goal={x:t.rival.x*.88,z:t.rival.z*.88};t=M.advanceDefence(t,{x:M.clamp((goal.x-t.guard.x)*4,-1,1),z:M.clamp((goal.z-t.guard.z)*4,-1,1)},1/60);
  }
  assert.ok(M.blockPosition(s).distance>1.08,JSON.stringify(s));
  blocked+=Number(M.timedContest(s,s.elapsed/M.DEFENCE_SECONDS));tracking+=Number(M.timedContest(t,t.elapsed/M.DEFENCE_SECONDS));n++;
  assert.ok(M.blockPosition(t).inRange,JSON.stringify(t));
  assert.equal(M.timedContest(t,.50),false);
  assert.equal(M.timedContest(t,.98),false);
  const behind={...t,guard:{x:t.rival.x*1.08,z:t.rival.z*1.08}};assert.equal(M.timedContest(behind,f),false);
  assert.ok(!M.simulateShot(M.rivalRelease(c,t.rival,()=>.5,true)).made);
 }
 assert.equal(n,96);assert.equal(blocked,0);assert.equal(tracking,96);
});
test('different rival paths mirror direction and gather continuously, no overlap or frame-rate change',()=>{
 for(const c of [0,4,7]){
  const paths=[];
  for(const round of [0,1]){
   const endpoints=[];
   for(const dt of [1/30,1/60,1/120]){
    let d=M.newDefence(M.DUEL_SPOTS[1],c,round);
    while(d.elapsed<M.DEFENCE_SECONDS){d=M.advanceDefence(d,{},dt);assert.ok(M.blockPosition(d).distance>=.559999)}
    endpoints.push(d.rival);
   }
   endpoints.forEach(e=>assert.deepEqual(e,endpoints[0]));paths.push(endpoints[0]);
  }
  assert.equal(paths[0].x,-paths[1].x);assert.equal(paths[0].z,paths[1].z);
 }
});
test('all nine original items and V2 records survive, 18 more have meaningful gates',()=>{
 const original=M.COSMETICS.slice(0,9).map(i=>i.id);
 const old=M.normaliseSave({version:2,owned:original,coins:12000,unlocked:3,cityChampion:true,wins:7,matches:8,shots:83,baskets:56,best:18,equipped:{ball:'onyx',kit:'purple',shoes:'trainer-blue'}});
 assert.deepEqual(old.owned,original);assert.equal(M.COSMETICS.length,27);
 for(const item of M.COSMETICS.slice(9)){
  const r=M.buyOrEquip(old,item.id);
  if(!M.equipmentUnlocked(old,item)){assert.equal(r.ok,false);assert.deepEqual(r.save,old)}
  else {assert.equal(r.ok,true);assert.equal(r.save.coins,old.coins-item.cost)}
 }
 for(const item of ['ball-gold','kit-cup','trainer-ice','trainer-gold'])assert.equal(M.buyOrEquip(old,item).ok,false,item);
 let s=M.normaliseSave({...old,unlocked:7,champion:true,titles:1,best:20,coins:50000});
 for(const item of M.COSMETICS.slice(9)){const r=M.buyOrEquip(s,item.id);assert.ok(r.ok,item.id);assert.equal(r.save.coins,s.coins-item.cost);s=r.save;assert.equal(M.buyOrEquip(s,item.id).save.coins,s.coins)}
 assert.equal(s.owned.length,27);assert.deepEqual(M.normaliseSave(JSON.parse(JSON.stringify(s))),s);
 for(const k of ['wins','matches','shots','baskets'])assert.equal(s[k],old[k]);
});
test('arm and elbow forward rotation agrees with the face and shoes; locker pose neutral',()=>{
 for(const side of [-1,1]){
  const idle=armPose(side,0,false,0,false,0,true);assert.ok(Math.abs(idle.upper)<.1&&idle.elbow>=0&&idle.elbow<.3);
  for(const p of [0,.2,.7,1]){
   const a=armPose(side,p),upper=new T.Euler(a.upper,0,a.spread);
   const elbow=new T.Vector3(side*.045,-.31,-.01).applyEuler(upper);
   const hand=new T.Vector3(0,-.3,-.012).applyEuler(new T.Euler(a.elbow,0,0)).applyEuler(upper).add(elbow);
   assert.ok(elbow.z<0&&hand.z<0,JSON.stringify({a,elbow,hand}));assert.ok(a.elbow>=0);
   if(p===1)assert.ok(hand.y>.3);
  }
 }
});
test('renderer lifecycle creates fresh canvases and has retry controls',()=>{
 const read=f=>readFileSync(new URL('../public/'+f,import.meta.url),'utf8'),ui=read('hoops.js'),renderer=read('hoops-renderer.mjs');
 assert.match(ui,/lockerCanvas=replaceCanvas\(lockerCanvas,bindLockerCanvas\)/);
 assert.match(ui,/canvas=replaceCanvas\(canvas,bindShotTarget\)/);
 assert.match(ui,/token===epoch&&target===canvas/);
 assert.match(ui,/RETRY 3D PREVIEW/);assert.match(ui,/data-hh="retry-court"/);
 assert.match(renderer,/forceContextLoss/);assert.match(renderer,/getContext\(\)\.isContextLost\(\)/);
});
