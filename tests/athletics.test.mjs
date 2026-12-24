import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../public/athletics-model.mjs';
const read=f=>readFileSync(new URL(`../public/${f}`,import.meta.url),'utf8');
const alt=i=>i%2?'R':'L',same=()=>'L';

test('alternating L/R is fast, same-button spam cannot compete',()=>{
 const fast=M.simulateRun('100m',alt,.09),slow=M.simulateRun('100m',alt,.14),spam=M.simulateRun('100m',same,.07);
 assert.ok(fast.time>9.5&&fast.time<11.5,fast.time);
 assert.ok(slow.time>fast.time);
 assert.ok(spam.time>fast.time*1.8,spam.time);
 assert.equal(spam.alternations,0);
 // Even inhuman same-button mashing loses to human alternation.
 assert.ok(M.simulateRun('100m',same,.04).time>fast.time*1.5);
});
test('400m stamina drains flat-out and same-button is hopeless',()=>{
 const flat=M.simulateRun('400m',alt,.08);
 assert.ok(flat.time>38&&flat.time<48,flat.time);
 assert.ok(flat.stamina<35,flat.stamina);
 assert.ok(M.simulateRun('400m',same,.08).time>flat.time*1.6);
 const vest=M.simulateRun('400m',alt,.08,{speed:10,stamina:20,power:10,focus:10});
 assert.ok(vest.stamina>flat.stamina);
});
test('hurdles: clearing beats clipping every hurdle',()=>{
 const clear=M.simulateRun('hurdles',alt,.1,undefined,()=>true);
 const hit=M.simulateRun('hurdles',alt,.1);
 assert.equal(clear.stumbles,0);assert.equal(hit.stumbles,9);
 assert.ok(clear.time<hit.time-2);
 assert.ok(M.hurdleClear(13.5,15));assert.ok(!M.hurdleClear(10,15));assert.ok(!M.hurdleClear(15.2,15));
});
test('jump and javelin reward speed and angle',()=>{
 assert.ok(M.jumpDistance(10,42)>M.jumpDistance(9,42));
 assert.ok(M.jumpDistance(10,42)>M.jumpDistance(10,15));
 assert.ok(M.jumpDistance(10,42)>7&&M.jumpDistance(10,42)<9.5);
 assert.ok(M.javelinDistance(9.5,42)>M.javelinDistance(9.5,15));
 assert.ok(M.javelinDistance(9.5,42)>65&&M.javelinDistance(9.5,42)<90);
});
test('rivals, placement, PB and kit shop',()=>{
 const placed=M.placeResults('100m',10.2,()=>.5);
 assert.ok(placed.place>=1&&placed.place<=3);
 assert.equal(placed.rows.length,8);
 assert.ok(M.isPB('100m',10.1,10.4));assert.ok(!M.isPB('100m',10.5,10.4));
 assert.ok(M.isPB('longjump',8.1,7.9));
 let save=M.normaliseSave(null);assert.equal(save.coins,120);
 save.coins=500;const bought=M.buyKit(save,'spikes',1);
 assert.ok(bought.ok);assert.equal(M.attributes(bought.save).speed,13);
 assert.ok(!M.buyKit(bought.save,'spikes',3).ok); // no skipping tiers
 const junk=M.normaliseSave({coins:-5,kit:{spikes:99},pb:{'100m':'x'}});
 assert.equal(junk.coins,0);assert.equal(junk.kit.spikes,3);assert.equal(junk.pb['100m'],null);
});
test('wiring: slot 11, loader, mute, controls, tournament',()=>{
 assert.match(read('index.html'),/athletics-slot/);
 assert.match(read('physics-v2.js'),/athletics\.js/);
 const ui=read('athletics.js');
 assert.match(ui,/jd-sound-muted/);assert.match(ui,/jd-athletics-v1|SAVE_KEY/);
 assert.match(ui,/FALSE START/);assert.match(ui,/TOURNAMENT/);
 assert.match(ui,/pointerdown/);assert.match(ui,/ArrowLeft/);
 assert.match(read('home-model.mjs'),/athletics.*slot: 11/s);
});

test('proper countdown: randomised set hold, false-start rules, reaction grades',()=>{
 const a=M.startSequence(()=>0),b=M.startSequence(()=>.999);
 assert.equal(a.marksMs,1100);
 assert.ok(a.setHoldMs>=900&&b.setHoldMs<=2000&&b.setHoldMs>a.setHoldMs+900);
 assert.ok(M.isFalseStart('marks'));assert.ok(M.isFalseStart('set'));
 assert.ok(M.isFalseStart('running',.099));assert.ok(!M.isFalseStart('running',.1));
 assert.match(M.reactionGrade(.12),/Lightning/);
 assert.match(M.reactionGrade(.16),/Sharp/);
 assert.match(M.formatReaction(.214),/0\.214s/);
 assert.ok(Math.abs(M.finishMargin(10.2,[10.31,10.05,10.6])-.11)<1e-9);
 const ui=read('athletics.js');
 for(const needle of [/ON YOUR MARKS/,/SET…/,/GO!/,/PHOTO FINISH/,/at-reaction/,/startSequence/,/isFalseStart/])
  assert.match(ui,needle);
});
test('stadium graphics: crowd, floodlights, kits, shadows, photo camera',()=>{
 const ui=read('athletics.js');
 for(const needle of [/CROWD/,/floodlight/,/scoreboard/,/ground shadow/,/race bib/,/start blocks/,/photo-finish camera/,/lane numbers/])
  assert.match(ui,needle);
});

test('priority fixes: DQ earns nothing, bonus needs valid completions',()=>{
 // All-DQ tournament simulation: 5 events, null result each.
 let coins=0,points=0,valid=0;
 for(const ev of M.EVENTS){
  const placed=M.placeResults(ev.id,null,()=>.5);
  assert.equal(placed.dq,true);assert.equal(placed.coins,0);assert.equal(placed.points,0);
  assert.equal(placed.rows.at(-1).name,'YOU');assert.equal(placed.rows.at(-1).dq,true);
  // Rivals sorted normally ahead of the DQ row.
  const vals=placed.rows.slice(0,-1).map(r=>r.value);
  const sorted=[...vals].sort((a,b)=>ev.lower?a-b:b-a);
  assert.deepEqual(vals,sorted);
  coins+=placed.coins;points+=placed.points;
 }
 assert.equal(coins,0);assert.equal(points,0);
 assert.equal(M.tournamentBonus(8,valid,5),0);
 assert.equal(M.tournamentBonus(1,4,5),0); // one DQ/foul kills bonus+title
 assert.equal(M.tournamentBonus(1,5,5),400);
 assert.equal(M.tournamentBonus(8,5,5),50);
 const ui=read('athletics.js');
 assert.match(ui,/DQ \/ FOUL/);assert.match(ui,/no bonus — valid completion/);
 assert.match(ui,/tournamentBonus/);
});
test('priority fixes: zero balance stays zero after exact-cost purchase',()=>{
 let save=M.normaliseSave(null);assert.equal(save.coins,120); // absent -> default
 save.coins=180;
 const bought=M.buyKit(save,'spikes',1);assert.ok(bought.ok);assert.equal(bought.save.coins,0);
 const reloaded=M.normaliseSave(JSON.parse(JSON.stringify(bought.save)));
 assert.equal(reloaded.coins,0);assert.equal(reloaded.kit.spikes,1);
 assert.equal(M.normaliseSave({coins:0}).coins,0);
 assert.equal(M.normaliseSave({coins:'x'}).coins,120);
 assert.equal(M.normaliseSave({}).coins,120);
});
test('priority fixes: false-start resetting phase ignores inputs, stale-safe',()=>{
 assert.ok(!M.isFalseStart('resetting'));
 const ui=read('athletics.js');
 assert.match(ui,/phase='resetting'/);
 assert.match(ui,/G\.phase==='resetting'\|\|G\.phase==='done'\)return; \/\/ inputs ignored while resetting/);
 assert.match(ui,/G\.attempt!==attempt/); // countdown + restart callbacks attempt-guarded
 assert.match(ui,/if\(!G\|\|G\.phase==='resetting'\|\|G\.phase==='done'\|\|G\.settled\)return;/);
});

test('fair start: rivals accelerate, good player start is competitive',()=>{
 // Rivals have reaction delay + acceleration: nobody is metres clear at 1s.
 for(const r of M.RIVALS){
  const v=M.rivalResult('100m',r,()=>.5);
  assert.equal(M.rivalPositionAt('100m',v,.1,r),0);
  assert.ok(M.rivalPositionAt('100m',v,1,r)<4,M.rivalPositionAt('100m',v,1,r));
  assert.ok(Math.abs(M.rivalPositionAt('100m',v,v,r)-100)<1e-9);
  assert.ok(M.rivalPositionAt('100m',v,2,r)>M.rivalPositionAt('100m',v,1,r));
 }
 // Good reaction + alternating is in the medal fight, not left at the blocks.
 const good=M.simulateRun('100m',alt,.11,undefined,null,{reaction:.18});
 const steady=M.simulateRun('100m',alt,.14,undefined,null,{reaction:.25});
 const best=M.rivalResult('100m',M.RIVALS[0],()=>.5);
 assert.ok(good.time<best+.35,`${good.time} vs best ${best}`);
 assert.ok(steady.time<11.6,steady.time);
 // Reaction matters but does not decide everything; spam still hopeless.
 assert.ok(M.simulateRun('100m',alt,.11,undefined,null,{reaction:.35}).time>good.time+.1);
 assert.ok(M.simulateRun('100m',same,.07,undefined,null,{reaction:.18}).time>good.time*1.8);
 assert.match(read('athletics.js'),/rivalPositionAt/);
});

test('event inspection: field events self-start, rivals hurdle, fairness',()=>{
 assert.ok(M.isFieldEvent(M.eventById('longjump')));assert.ok(M.isFieldEvent(M.eventById('javelin')));
 assert.ok(!M.needsStartSequence(M.eventById('longjump')));
 assert.ok(M.needsStartSequence(M.eventById('100m')));assert.ok(M.needsStartSequence(M.eventById('hurdles')));
 const ui=read('athletics.js');
 assert.match(ui,/self-started run-up: no countdown/);
 assert.match(ui,/phase:field\?'running':'marks'/);
 assert.match(ui,/Hurdles in EVERY lane/);
 assert.match(ui,/rivalAirborne/);
 assert.match(ui,/ANGLE_WINDOW/);
 // Rival airborne over each hurdle, grounded between them.
 const hs=M.eventById('hurdles').hurdles;
 for(const h of hs){assert.ok(M.rivalAirborne(h-.5,hs));assert.ok(M.rivalAirborne(h+.8,hs))}
 assert.ok(!M.rivalAirborne(20,hs));assert.ok(!M.rivalAirborne(5,hs));
 // Inhuman tap rate gains no more than fast human alternation.
 const human=M.simulateRun('100m',alt,.08),scripted=M.simulateRun('100m',alt,.02);
 assert.ok(scripted.time>=human.time-.25,`${scripted.time} vs ${human.time}`);
 // 400m easing off recovers stamina.
 const r=M.createRunner();r.speed=7;r.stamina=40;
 for(let i=0;i<200;i++)M.stepRunner(r,.01,M.eventById('400m'));
 assert.ok(r.stamina>40,r.stamina);
});
