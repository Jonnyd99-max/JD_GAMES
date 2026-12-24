import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as M from '../public/bowling-model.mjs';
const game=rolls=>rolls.reduce((s,n)=>{const r=M.addRoll(s,n);assert.ok(r.ok,'legal roll '+n);return r.state},M.freshGame());
test('ten-pin rack is a true regulation triangle with no overlapping pin bases',()=>{
 const p=M.rack();assert.equal(p.length,10);assert.equal(new Set(p.map(x=>x.id)).size,10);
 for(const a of p){assert.ok(Math.abs(a.x)<M.HALF);for(const b of p)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.29)}
});
test('scoring covers perfect, all spares, gutters and open frames',()=>{
 assert.equal(M.score(game(Array(12).fill(10))).total,300);
 const spare=Array.from({length:10},()=>[5,5]).flat().concat(5);assert.equal(M.score(game(spare)).total,150);
 assert.equal(M.score(game(Array(20).fill(0))).total,0);
 assert.equal(M.score(game(Array.from({length:10},()=>[3,4]).flat())).total,70);
 const mixed=game([10,7,3,9,0,10,0,8,8,2,0,6,10,10,10,8,1]);assert.equal(mixed.done,true);assert.equal(M.score(mixed).total,167);
 assert.equal(M.score(game([10,7])).total,0);assert.equal(M.score(game([10,7,3])).total,20);
});
test('tenth frame bonus racks and invalid rolls cannot exceed standing pins',()=>{
 let s=game(Array(18).fill(0));s=M.addRoll(s,10).state;assert.deepEqual(M.nextRoll(s),{frame:10,ball:2,pins:10,fresh:true});
 s=M.addRoll(s,7).state;assert.equal(M.nextRoll(s).pins,3);assert.equal(M.nextRoll(s).fresh,false);assert.equal(M.addRoll(s,4).ok,false);
 s=M.addRoll(s,3).state;assert.ok(s.done);assert.equal(M.nextRoll(s),null);assert.equal(M.addRoll(s,1).ok,false);
 let q=game(Array(18).fill(0).concat(0,10));assert.equal(M.nextRoll(q).pins,10);assert.equal(M.rollMarks([0,10,10],10).join(''),'–/X');
 assert.equal(M.rollMarks([10,0,10],10).join(''),'X–/');
});
test('gesture distinguishes a swipe from a tap and clamps direction, power and spin',()=>{
 assert.equal(M.swipeShot({dx:0,dy:-4,width:412,height:700,elapsed:50}),null);
 assert.equal(M.swipeShot({dx:0,dy:40,width:412,height:700,elapsed:90}),null);
 const a=M.swipeShot({dx:12,dy:-200,width:412,height:700,elapsed:200,x:.2,spin:.5});
 assert.ok(a.angle>0&&a.angle<.095);assert.ok(a.power>.5&&a.power<=1);
 assert.equal(M.normaliseShot({x:99,angle:99,power:99,spin:99}).power,1);
});
test('rigid-body roll physically strikes, preserves remaining rack, and wide angle gutters',()=>{
 const a=M.simulateRoll({x:.1,angle:0,power:.9,spin:0}),b=M.simulateRoll({x:.1,angle:0,power:.9,spin:0});
 assert.deepEqual(a,b);assert.ok(a.knocked>=2&&a.knocked<=10);assert.equal(a.knocked+a.standing.length,10);
 const second=M.simulateRoll({x:-.3,angle:0,power:.9,spin:0},a.standing);
 assert.equal(second.knocked+second.standing.length,a.standing.length);
 for(const p of second.standing)assert.ok(a.standing.some(q=>q.id===p.id));
 const strike=M.simulateRoll({x:0,angle:0,power:.9,spin:.5});assert.equal(strike.knocked,10);assert.equal(strike.standing.length,0);
 const gutter=M.simulateRoll({x:0,angle:.095,power:.9,spin:0});assert.equal(gutter.gutter,true);assert.equal(gutter.knocked,0);
 const sim=new M.RollSimulation({x:.1,power:.9});for(let i=0;i<50;i++)sim.step();const poses=sim.snapshot();assert.ok(poses.ball.z<0);assert.ok(poses.pins.every(p=>p.q.every(Number.isFinite)));
});
test('default line is sensible and the pocket plateau carries reliably',()=>{
 // Centre start, spin 50, power 90: 9 pins, and 9+ across 82-98% power,
 // so a good pocket hit no longer dies at 2-7 pins like v1's default.
 for(const power of [.82,.9,.98])assert.ok(M.simulateRoll({x:0,angle:0,power,spin:.5}).knocked>=9,'power '+power);
 assert.deepEqual(M.DEFAULT_PREFS,{aim:0,spin:50,power:90});
});
test('no pin jumps on head-on or pocket hits, pocket still carries',()=>{
 // Jonny: "When I hit the front pin head on it jumps up", then after
 // PR #36's velocity cap: "Its still jumping up". That cap was sampled
 // after each step, but solver penetration correction ratcheted the head
 // pin centre to 0.254m on the default pocket line. Pins are now grounded:
 // zero upward velocity and centre never above 0.145m (starts 0.135m),
 // checked for every pin, not just the head pin.
 const shots=[
  ...[.6,.73,.82,.9,.98,1].map(power=>({x:0,angle:0,power,spin:0})),
  ...[.82,.9,.98].map(power=>({x:0,angle:0,power,spin:.5})),
  {x:0,angle:0,power:.98,spin:1},
 ];
 for(const shot of shots){
  const sim=new M.RollSimulation(shot);let maxY=0,maxVy=0;
  while(!sim.done){sim.step();for(const p of sim.pins){maxY=Math.max(maxY,p.body.position.y);maxVy=Math.max(maxVy,p.body.velocity.y)}}
  assert.ok(maxY<=M.PIN_MAX_CENTER_HEIGHT+1e-9,JSON.stringify(shot)+' pin centre maxY '+maxY);
  assert.ok(maxVy<=M.PIN_MAX_RISE_VELOCITY+1e-9,JSON.stringify(shot)+' pin maxVy '+maxVy);
 }
 for(const power of [.82,.9,.98])assert.ok(M.simulateRoll({x:0,angle:0,power,spin:.5}).knocked>=9,'pocket power '+power);
 assert.equal(M.simulateRoll({x:0,angle:0,power:.9,spin:.5}).knocked,10,'default line still strikes');
});
test('guide runs the full lane and shows the hook into the pocket',()=>{
 const pts=M.guidePath({x:0,angle:0,power:.9,spin:.5});
 assert.ok(pts.length>=24);assert.equal(pts.at(-1).z,M.PIN_Z);
 assert.ok(pts.at(-1).x>.07&&pts.at(-1).x<.14,'pocket entry '+pts.at(-1).x);
 const straight=M.guidePath({x:0,angle:0,power:.9,spin:0});
 assert.ok(Math.abs(straight.at(-1).x)<.01);
});
test('release timing breaks the deterministic 300 exploit',()=>{
 assert.equal(M.timingNeedle(450),0);assert.equal(M.timingNeedle(0),-1);assert.equal(M.timingNeedle(900),1);
 assert.equal(M.releaseLabel(0),'PERFECT RELEASE');assert.equal(M.releaseLabel(1),'WAYWARD RELEASE');
 const perfect=M.applyReleaseTiming({x:0,angle:0,power:.9,spin:.5},0);
 assert.equal(M.simulateRoll(perfect).knocked,10);
 // Same sliders every ball (the old Aim 0 / Spin 100 / Power 98 exploit)
 // with human timing error: no longer a guaranteed strike each time.
 const exploit={x:0,angle:0,power:.98,spin:1};
 const results=[-.8,-.4,0,.4,.8].map(t=>M.simulateRoll(M.applyReleaseTiming(exploit,t)).knocked);
 assert.ok(results.some(k=>k<10),'timing varies outcome: '+results);
 assert.ok(Math.max(...results)<=10&&results.reduce((a,b)=>a+b,0)/results.length<10);
});
test('rival completes legal ten-frame game and settlement preserves zero balance and rejects incomplete game',()=>{
 let r=M.freshGame(),rng=M.seeded(77);for(let i=0;i<10;i++)r=M.rivalFrame(r,rng);assert.ok(r.done);
 const player=game(Array(12).fill(10));const s=M.normaliseSave({coins:0});assert.equal(s.coins,0);
 assert.equal(M.settleGame(s,M.freshGame(),r).ok,false);
 const result=M.settleGame(s,player,r);assert.ok(result.ok);assert.equal(result.score,300);assert.equal(result.save.games,1);assert.equal(result.save.best,300);assert.equal(result.save.wins,1);assert.equal(result.save.coins,result.reward);
});
test('hub wiring, local real WebGL, physics and input cleanup',()=>{
 const read=x=>readFileSync(new URL('../public/'+x,import.meta.url),'utf8');
 assert.match(read('index.html'),/bowling-slot/);assert.match(read('physics-v2.js'),/bowling\.js/);
 assert.match(read('bowling-renderer.mjs'),/WebGLRenderer/);assert.match(read('bowling-renderer.mjs'),/LatheGeometry/);
 assert.match(read('bowling.js'),/pointercancel/);assert.match(read('bowling.js'),/G\.settled/);
 assert.match(read('bowling-model.mjs'),/new C\.World/);assert.match(read('bowling.js'),/startTiming/);assert.match(read('bowling.js'),/lockRelease/);assert.match(read('bowling-renderer.mjs'),/guidePath/);
});
