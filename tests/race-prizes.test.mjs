import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CARS,racePrize,raceReward,normaliseSave,awardRace} from '../public/dealership-data.mjs';
test('base prize scales by class so later championships fund later cars',()=>{
 assert.equal(racePrize('starter-0'),1500);
 assert.ok(racePrize('super-4')>32000);
 for(let i=1;i<CARS.length;i++)assert.ok(racePrize(CARS[i].id)>racePrize(CARS[i-1].id));
});
test('winning bonuses add to the correct stage prize; losses pay a quarter without bonuses',()=>{
 for(const car of CARS){const base=racePrize(car.id);assert.equal(raceReward({opponentId:car.id,win:true,perfect:5,launch:'PERFECT'}),base+800);assert.equal(raceReward({opponentId:car.id,win:false,perfect:5,launch:'PERFECT'}),Math.floor(base/4))}
});
test('replay prizes stay fixed and the awarded credits are persisted in the resulting save',()=>{
 const day=new Date('2026-12-22T10:00:00Z');
 let save=normaliseSave();
 // First finished race of the day includes the 2,500 daily bonus.
 let r=awardRace(save,{opponentId:'roadster-3',win:true},day);
 assert.equal(r.base,racePrize('roadster-3'));assert.equal(r.dailyBonus,2500);save=r.save;
 // Second win same day: no daily bonus, but a 10% streak bonus.
 r=awardRace(save,{opponentId:'roadster-3',win:true},day);
 assert.equal(r.dailyBonus,0);assert.equal(r.streakBonus,Math.floor(r.base*0.1));save=r.save;
 const lost=awardRace(save,{opponentId:'super-4',win:false},day);
 assert.equal(lost.reward,Math.floor(racePrize('super-4')/4));assert.deepEqual(lost.save.championship.wins,[]);
});
test('old or unknown race identifiers safely use the starter prize',()=>{
 assert.equal(racePrize(),1500);assert.equal(racePrize('missing'),1500);assert.equal(raceReward({win:false}),375);
});
test('reward uses the completed race opponent rather than current menu selection',()=>{
 const source=readFileSync(new URL('../public/dealership.js',import.meta.url),'utf8');assert.ok(source.includes('awardRace(garageSave,{...e.detail,opponentId:attempt?.opponentId,prizeMultiplier:attempt?.prizeMultiplier||1})'));
});
