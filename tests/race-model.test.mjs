import test from 'node:test';
import assert from 'node:assert/strict';
import {treeTiming,isFalseStart,reactionRating,rivalVariance,rivalSpeedAt,splitCrossed,marginSummary} from '../public/race-model.mjs';
import {opponentProfile,advanceRace} from '../public/championship-data.mjs';
import {normaliseSave,exportSave,importSave,awardRace,racePrize} from '../public/dealership-data.mjs';
import {PARTS,cleanTune,tunedCar,buyPart} from '../public/tuning-data.mjs';
import {getCar} from '../public/dealership-data.mjs';

const seq=values=>{let i=0;return()=>values[i++%values.length]};

test('tree timing is unpredictable within bounds',()=>{
 const early=treeTiming(seq([0,0])),late=treeTiming(seq([1,1]));
 assert.equal(early.amberDelay,900);assert.equal(early.greenDelay,1600);
 assert.equal(late.amberDelay,1800);assert.equal(late.greenDelay,4300);
 assert.ok(late.greenDelay-early.greenDelay>2000);
});
test('engaging first before green is a false start',()=>{
 assert.equal(isFalseStart('READY'),true);assert.equal(isFalseStart('AMBER'),true);
 assert.equal(isFalseStart('GO'),false);assert.equal(isFalseStart('FINISHED'),false);
});
test('reaction ratings',()=>{
 assert.equal(reactionRating(-0.1),'RED LIGHT');assert.equal(reactionRating(0.1),'PRO');
 assert.equal(reactionRating(0.25),'SHARP');assert.equal(reactionRating(0.9),'SLEEPY');
});
test('rival variance changes pace and can bog or dip, deterministically',()=>{
 const base=opponentProfile('starter-4');
 const clean=rivalVariance(base,seq([0.5,0.5,0.9,0.9,0.5]));
 assert.notEqual(clean.reaction,base.reaction+0.2);
 const bogged=rivalVariance(base,seq([0.5,0.5,0.01,0.9,0.5]));
 assert.equal(bogged.form,'bogged launch');assert.ok(bogged.launch<base.launch);
 const dip=rivalVariance(base,seq([0.5,0.5,0.9,0.01,0.5,0.5]));
 assert.ok(dip.dip);assert.ok(rivalSpeedAt(dip,dip.reaction+dip.dip.from+0.2)<rivalSpeedAt({...dip,dip:null},dip.reaction+dip.dip.from+0.2));
});
test('varied rivals still finish around their nominal target',()=>{
 for(const id of ['starter-0','starter-4','super-4']){
  const base=opponentProfile(id);
  for(const seed of [[0,0,0.9,0.9,0],[1,1,0.9,0.9,1],[0.5,0.5,0.01,0.01,0.5]]){
   const profile=rivalVariance(base,seq(seed));
   const state={dist:0,cpu:0,time:0};
   while(state.cpuFinishTime===undefined)advanceRace(state,0.01,0,profile);
   assert.ok(Math.abs(state.cpuFinishTime-base.targetSeconds)<1.2,`${id} ${state.cpuFinishTime} vs ${base.targetSeconds}`);
  }
 }
});
test('splits and margin summary',()=>{
 assert.equal(splitCrossed(18,19,18.288),true);assert.equal(splitCrossed(19,20,18.288),false);
 assert.equal(marginSummary({win:true,playerTime:9,cpuTime:9.5}),'WON BY 0.50 S');
 assert.equal(marginSummary({foul:true}),'RED LIGHT — FOUL START');
});
test('prizes scale by class',()=>{
 assert.equal(racePrize('starter-0'),1500);
 assert.ok(racePrize('super-4')>32000);
 assert.ok(racePrize('muscle-0')>racePrize('roadster-4'));
});
test('streak and daily bonuses, foul pays nothing',()=>{
 const day1=new Date('2026-12-22T10:00:00Z');
 let save=normaliseSave();
 let r=awardRace(save,{opponentId:'starter-0',win:true},day1);
 assert.equal(r.dailyBonus,2500);assert.equal(r.streakBonus,0);save=r.save;
 r=awardRace(save,{opponentId:'starter-0',win:true},day1);
 assert.equal(r.dailyBonus,0);assert.equal(r.streakBonus,150);save=r.save;
 r=awardRace(save,{opponentId:'starter-0',win:false},day1);
 assert.equal(r.streak,0);save=r.save;
 const foul=awardRace(save,{opponentId:'starter-0',win:false,foul:true},new Date('2026-12-23T10:00:00Z'));
 assert.equal(foul.base,0);
});
test('save export/import round-trips and rejects damage',()=>{
 const save=normaliseSave({credits:12345,owned:['starter-0','starter-1'],selected:'starter-1'});
 const code=exportSave(save);
 const back=importSave(code);
 assert.equal(back.ok,true);assert.equal(back.save.credits,12345);assert.equal(back.save.selected,'starter-1');
 assert.equal(importSave(code.slice(0,-2)+'xx').ok,false);
 assert.equal(importSave('hello').ok,false);
 // Old saves without economy fields still load.
 assert.deepEqual(normaliseSave({credits:5}).economy,{streak:0,lastDailyBonus:null});
});
test('gearing and tyres are trade-offs, swappable, save-compatible',()=>{
 const car=getCar('starter-0');
 const stock=tunedCar(car,{});
 const short=tunedCar(car,{gearing:'short'}),long=tunedCar(car,{gearing:'long'});
 assert.ok(short.acceleration>stock.acceleration&&short.topSpeed<stock.topSpeed);
 assert.ok(long.acceleration<stock.acceleration&&long.topSpeed>stock.topSpeed);
 const slicks=tunedCar(car,{tyres:'slicks'});
 assert.ok(slicks.acceleration>stock.acceleration&&slicks.topSpeed<stock.topSpeed);
 assert.equal(cleanTune({}).gearing,0);
 let save=normaliseSave({credits:10000});
 save=buyPart(save,'starter-0','gearing','short').save;
 const swapped=buyPart(save,'starter-0','gearing','long');
 assert.equal(swapped.ok,true);
 assert.ok(PARTS.gearing.length===2&&PARTS.tyres.length===2);
});
