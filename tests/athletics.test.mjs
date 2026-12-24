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
 assert.match(ui,/angleWindow/);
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

test('kit impact: every tier is felt, quantified base vs max per event',()=>{
 const base={speed:10,stamina:10,power:10,focus:10};
 const max={speed:20,stamina:20,power:20,focus:20};
 const b=M.kitProjection(base),m=M.kitProjection(max);
 // Whole kit, identical inputs: clearly faster/further everywhere.
 assert.ok(b.sprint100-m.sprint100>.55,`${b.sprint100} -> ${m.sprint100}`);
 assert.ok(b.hurdles-m.hurdles>.7);
 assert.ok(b.run400-m.run400>1.4);
 assert.ok(m.longJump-b.longJump>.6);
 assert.ok(m.javelin-b.javelin>6);
 // Each slot alone, first tier already noticeable in its own event.
 const tier1=attr=>M.kitProjection({...base,[attr]:13});
 assert.ok(b.sprint100-tier1('speed').sprint100>.15,'spikes tier 1');
 assert.ok(b.run400-tier1('stamina').run400>.3,'vest tier 1');
 assert.ok(tier1('power').longJump-b.longJump>.15,'gloves tier 1 jump');
 assert.ok(tier1('power').javelin-b.javelin>1.5,'gloves tier 1 javelin');
 assert.ok(tier1('focus').effects.hurdleWindow>b.effects.hurdleWindow+.25,'headband tier 1 window');
 // Monotonic: every attribute step helps its headline number.
 for(const [attr,key,lower] of [['speed','sprint100',true],['stamina','run400',true],['power','longJump',false],['focus','hurdles',true]]){
  let prev=null;
  for(const v of [10,13,16,20]){const p=M.kitProjection({...base,[attr]:v})[key];
   if(prev!=null)assert.ok(lower?p<prev:p>prev,`${attr} ${v}`);prev=p}
 }
 // Quantified effects: windows, drain, recovery, retention all move.
 const bf=M.kitEffects(base),mf=M.kitEffects(max);
 assert.equal(bf.angleWindowWidth,10);assert.equal(mf.angleWindowWidth,19);
 assert.ok(mf.angleSweep<bf.angleSweep-9);
 assert.ok(mf.staminaDrain<.7&&mf.staminaRecovery>bf.staminaRecovery+1.8);
 assert.ok(mf.hurdleWindow>bf.hurdleWindow+1);
 assert.ok(mf.hurdleCleanFactor>.97&&mf.hurdleClipFactor>bf.hurdleClipFactor+.1);
 assert.ok(mf.topSpeed>bf.topSpeed+.55&&mf.firstTapBoost>bf.firstTapBoost+.3);
 assert.deepEqual(M.angleWindow(max),{lo:33.5,hi:52.5,ideal:43});
 // Kit cannot rescue same-button spam.
 assert.ok(M.simulateRun('100m',same,.07,max,null,{reaction:.18}).time>18);
 // Shop preview: honest before/after, correct incremental delta.
 const save=M.normaliseSave(null);
 for(const k of M.KIT){const pv=M.kitPreview(save,k.slot);
  assert.equal(pv.attrFrom,10);assert.equal(pv.attrTo,13);assert.equal(pv.attrDelta,3);
  assert.equal(pv.lines.length,2);assert.match(pv.lines.join(' '),/→/)}
 save.kit.spikes=1;const pv2=M.kitPreview(save,'spikes');
 assert.equal(pv2.attrFrom,13);assert.equal(pv2.attrTo,16);assert.equal(pv2.attrDelta,3);
 save.kit.spikes=3;assert.equal(M.kitPreview(save,'spikes'),null);
 // UI: attribute bars /20, projection panel, before/after shop lines,
 // dynamic angle window + hurdle factors + kit colours on the runner.
 const ui=read('athletics.js');
 for(const needle of [/kitProjection/,/kitPreview/,/With your current kit/,/at-kit-bar/,/at-pips/,
   /angleWindow\(G\.attrs\)/,/hurdleCleanFactor/,/hurdleClipFactor/,/angleSweep/,/glove,headband/])
  assert.match(ui,needle);
 assert.match(read('athletics.css'),/at-kit-line/);
});

test('3D stadium: lazy Three.js renderer, bowling vendor reuse, 2D fallback',()=>{
 const ui=read('athletics.js'),r=read('athletics-renderer.mjs'),css=read('athletics.css');
 // Vendor is reused, not duplicated; renderer loads only on first event.
 assert.match(r,/from '\.\/bowling-vendor\/three\.module\.min\.js'/);
 assert.match(ui,/import\(asset\('athletics-renderer\.mjs'\)\)/);
 assert.match(ui,/ensure3d\(\);/);
 assert.doesNotMatch(ui,/^import .*three/m);
 // Fallback: WebGL failure/context loss returns to the 2D canvas draw.
 assert.match(ui,/renderer3dState='failed'/);
 assert.match(r,/webglcontextlost/);
 assert.match(css,/\.at-stage\.gl-on \.at-gl/);
 assert.match(css,/\.at-stage\.gl-on \.at-2d\{background:transparent\}/);
 // Bowling-standard scene: textured tartan, instanced crowd, floodlights,
 // scoreboard, articulated runners with blocks/hurdle/flight poses.
 for(const needle of [/InstancedMesh/,/CapsuleGeometry/,/PCFSoftShadowMap/,
   /ACESFilmicToneMapping/,/pose==='marks'/,/'air'/,/'flight'/,/setScore/,
   /hurdleBars/,/fallenHurdle/,/sandTex/,/this\.javelin/,/angleLine/])
  assert.match(r,needle);
 // Hurdles instanced in every lane; mobile performance caps in place.
 assert.match(r,/ev\.hurdles\.length\*8/);
 assert.match(r,/setPixelRatio\(Math\.min\(window\.devicePixelRatio\|\|1,1\.5\)\)/);
 assert.match(r,/shadow\.mapSize\.set\(1024,1024\)/);
 // Countdown/photo/angle overlays survive on the 2D canvas above WebGL.
 for(const needle of [/draw3dOverlay/,/ON YOUR MARKS/,/PHOTO FINISH/,/RELEASE /])
  assert.match(ui,needle);
});

test('3D runners face the race direction; field lines are unmissable',()=>{
 const ui=read('athletics.js'),r=read('athletics-renderer.mjs');
 // Model is authored facing local +Z, race runs to world -Z: root turned
 // 180° so lean/stride/hurdle lead leg point down the track, all events.
 assert.match(r,/this\.root\.rotation\.y=Math\.PI/);
 // Front-facing details on local +Z: chest bib, shoe toes, hair at back.
 assert.match(r,/bp\.position\.set\(0,\.30,\.15\);this\.torso\.add\(bp\)/);
 assert.doesNotMatch(r,/bp\.rotation\.y=Math\.PI/);
 assert.match(r,/\.42,\.05,true\); \/\/ toe toward local \+Z/);
 assert.match(r,/hairM\.position\.set\(0,\.115,-\.012\)/);
 // Javelin nose up early/down late; fallen hurdle tips forward (-Z).
 assert.match(r,/this\.javelin\.rotation\.x=\(\.5-f\.t\)\*\.9/);
 assert.match(r,/fallenHurdle\.position\.set\(laneX\(3\),\.10,Z\(fallen\)-\.55\)/);
 assert.match(r,/fallenHurdle\.rotation\.x=-1\.35/);
 // Long jump: blue runway, pulsing chevron warning zone, bright board,
 // red foul strip, cones/posts and labelled signs.
 for(const needle of [/warningZone\(g,bx,1\.22,34,37\.83\)/,/TAKE-OFF BOARD/,
   /BOARD AHEAD/,/FOUL →/,/SAND PIT/,/basic\('#ef4444'\),1\.34,\.09,\.16/,
   /cone\(g,bx\+side\*1\.05/])
  assert.match(r,needle);
 // Javelin: warning zone, thick foul line + red strip, DO NOT CROSS,
 // shaded sector, yellow sector lines, distance labels.
 for(const needle of [/warningZone\(g,bx,1\.22,31,34\.8\)/,/FOUL LINE/,
   /DO NOT CROSS/,/LINE AHEAD/,/basic\('#ffd166'\),\.14,\.02/,
   /sign\(g,\(d-35\)\+'m'/])
  assert.match(r,needle);
 // Warning zones pulse in frame(); signs face the +X camera.
 assert.match(r,/warningMats/);
 assert.match(r,/m\.rotation\.y=Math\.PI\/2;m\.position\.set\(x,y,z\)/);
 // 2D fallback carries the same obvious markings.
 for(const needle of [/TAKE-OFF BOARD/,/FOUL LINE — DO NOT CROSS/,
   /⚠ BOARD/,/⚠ LINE/])
  assert.match(ui,needle);
});
