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
 const strike=M.simulateRoll({x:-.02,angle:0,power:.96,spin:1});assert.equal(strike.knocked,10);assert.equal(strike.standing.length,0);
 const gutter=M.simulateRoll({x:0,angle:.095,power:.9,spin:0});assert.equal(gutter.gutter,true);assert.equal(gutter.knocked,0);
 const sim=new M.RollSimulation({x:.1,power:.9});for(let i=0;i<50;i++)sim.step();const poses=sim.snapshot();assert.ok(poses.ball.z<0);assert.ok(poses.pins.every(p=>p.q.every(Number.isFinite)));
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
 assert.match(read('bowling-model.mjs'),/new C\.World/);
});
