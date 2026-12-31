import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as M from '../public/hoops-model.mjs';
import {GAMES,hubState,filterGames} from '../public/home-model.mjs';
test('all displayed green release windows score through physical hoop across spots and pressure',()=>{
 for(const spot of [...M.SPOTS,...M.DUEL_SPOTS])for(const pressure of [0,.55,.96]){
  const t=M.shotTarget(spot,pressure);
  for(const e of [-.99,-.5,0,.5,.99])for(const a of [-.10,0,.10]){
   const shot=M.releaseShot(spot,t.centre+t.half*e,a,pressure),r=M.simulateShot(shot);
   assert.ok(shot.green&&r.made,JSON.stringify({spot,pressure,e,a}));
   assert.equal(r.events.filter(e=>e.type==='swish').length,1);
   assert.ok(r.frames.every(f=>Number.isFinite(f.x+f.y+f.z)&&f.y>=M.BALL_R));
  }
 }
});
test('poor charge and sideways release miss, rim and backboard are physical',()=>{
 const s=M.SPOTS[2],t=M.shotTarget(s).centre;
 assert.equal(M.simulateShot(M.releaseShot(s,.12)).made,false);
 assert.equal(M.simulateShot(M.releaseShot(s,t,1)).made,false);
 let rim=0,board=0,miss=0;
 for(let p=.45;p<.98;p+=.01){const r=M.simulateShot(M.releaseShot(s,p));rim+=r.hitRim;board+=r.hitBoard;miss+=!r.made}
 assert.ok(rim>0&&board>0&&miss>0);
 assert.ok(M.shotTarget(M.SPOTS[2],.9).half<M.shotTarget(M.SPOTS[2],0).half);
 assert.equal(M.meter(0),0);assert.equal(M.meter(1300),1);assert.equal(M.meter(2600),0);
});
test('three-point challenge has 15 balls with five money balls, awards once',()=>{
 let r=M.newRun('contest');for(let i=0;i<15;i++){assert.equal(M.contestSpot(r),M.SPOTS[Math.floor(i/3)]);r=M.roundScore(r,true,M.contestSpot(r))}
 assert.equal(r.you,20);assert.ok(r.finished);
 const a=M.settle(null,r);assert.equal(a.save.best,20);assert.equal(a.save.shots,15);assert.equal(a.save.baskets,15);
 const b=M.settle(a.save,a.run);assert.equal(b.reward,0);assert.deepEqual(b.save,a.save);
});
test('duels use alternating scoring, both get equal possessions, overtime and draws resolve',()=>{
 let r=M.newRun('duel');for(let i=0;i<7;i++)r=M.roundScore(r,true,M.DUEL_SPOTS[1],true,M.DUEL_SPOTS[1]);
 assert.equal(r.you,21);assert.equal(r.rival,21);assert.equal(r.finished,false);
 r=M.roundScore(r,true,M.DUEL_SPOTS[0],false,M.DUEL_SPOTS[1]);assert.ok(r.finished);assert.equal(r.you,23);
 let a=M.settle(null,r);assert.equal(a.save.unlocked,1);assert.equal(a.save.wins,1);assert.equal(a.save.matches,1);
 const b=M.settle(a.save,a.run);assert.equal(b.reward,0);
 let draw=M.newRun('duel');for(let i=0;i<10;i++)draw=M.roundScore(draw,false,M.DUEL_SPOTS[1],false);assert.ok(draw.finished);assert.equal(draw.you,draw.rival);
 let finals=M.newRun('duel',2);for(let i=0;i<7;i++)finals=M.roundScore(finals,true,M.DUEL_SPOTS[1],false);const city=M.settle({...a.save,unlocked:2},finals).save;assert.equal(city.cityChampion,true);assert.equal(city.champion,false);assert.equal(city.unlocked,3);
});
test('coins and cosmetics survive reload; no double charging or insufficient purchases',()=>{
 let s=M.normaliseSave({coins:0,owned:['invalid'],equipped:{ball:'ice'}});assert.equal(s.coins,0);assert.equal(s.equipped.ball,'classic');
 assert.equal(M.buyOrEquip(s,'ice').ok,false);
 s=M.buyOrEquip({...s,coins:300},'ice').save;assert.equal(s.coins,120);assert.equal(s.equipped.ball,'ice');
 s=M.buyOrEquip(s,'ice').save;assert.equal(s.coins,120);assert.deepEqual(M.normaliseSave(JSON.parse(JSON.stringify(s))),s);
});
test('rival pressure is consequential on average, not an automatic block',()=>{
 let seed=17;const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 let normal=0,blocked=0;
 for(let i=0;i<120;i++)normal+=M.simulateShot(M.rivalRelease(1,M.DUEL_SPOTS[i%3],rng,false)).made;
 seed=17;
 for(let i=0;i<120;i++)blocked+=M.simulateShot(M.rivalRelease(1,M.DUEL_SPOTS[i%3],rng,true)).made;
 assert.ok(normal>blocked&&normal>5);
});
test('Hoops registered as 13th game, real progress and direct search',()=>{
 const g=GAMES.at(-1);assert.equal(g.id,'hoops');assert.equal(g.saveKey,M.SAVE_KEY);
 const state=hubState({hoops:{wins:3,unlocked:2,champion:true,best:15}},{lastGame:'hoops'});
 assert.equal(state.readyCount,13);assert.equal(state.continueGame.id,'hoops');assert.equal(state.champions,1);
 assert.deepEqual(filterGames(state.games,'basketball','sport').map(x=>x.id),['hoops']);
 const read=f=>readFileSync(new URL('../public/'+f,import.meta.url),'utf8');
 assert.match(read('hoops.js'),/hoops-cover\.webp/);assert.match(read('hoops-renderer.mjs'),/WebGLRenderer/);assert.match(read('hoops-renderer.mjs'),/TorusGeometry/);
});
