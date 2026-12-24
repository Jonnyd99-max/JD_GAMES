import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SAVE_KEY, DIVISIONS, ROUND_MS, normaliseSave, createFight, advance, act, setBlock, nextRound, settle, train } from '../public/boxing-model.mjs';
import { hubState, filterGames } from '../public/home-model.mjs';

const untilCue = s => { advance(s, s.nextAt-s.t); assert.equal(s.phase,'windup'); };
const atImpact = s => advance(s,s.nextAt-s.t);
test('unattacked player loses; no advancement after knockout',()=>{
  const s=createFight(); for(let i=0;i<200&&s.phase!=='finished';i++){advance(s,1000);if(s.phase==='break')nextRound(s);}
  assert.equal(s.result.result,'loss');assert.equal(s.player,0);
  const t=s.t;advance(s,5000);assert.equal(s.t,t);assert.equal(act(s,'jab'),false);
});
test('correct late dodge avoids damage, gives one real counter; early/wrong dodge misses',()=>{
  const s=createFight();untilCue(s);advance(s,DIVISIONS[0].cue-200);assert.ok(act(s,'left'));atImpact(s);
  assert.equal(s.player,100);assert.equal(s.dodges,1);assert.ok(s.counterUntil>s.t);
  advance(s,220);assert.ok(act(s,'uppercut'));assert.equal(s.opponent,70);assert.equal(s.counters,1);
  assert.equal(act(s,'uppercut'),false);assert.equal(s.counterUntil,0);
  for(const [direction,delay] of [['left',0],['right',880]]){const f=createFight();untilCue(f);advance(f,delay);act(f,direction);atImpact(f);assert.equal(f.player,91);}
});
test('block reduces damage at stamina cost and release clears defence',()=>{
  const s=createFight();untilCue(s);setBlock(s,true);atImpact(s);assert.equal(s.blocks,1);assert.ok(s.player>98&&s.player<100);assert.equal(act(s,'jab'),false);setBlock(s,false);assert.ok(act(s,'jab'));
});
test('guard chip, stamina/lock and attack phase are deterministic',()=>{
  const s=createFight();assert.ok(act(s,'jab'));assert.ok(s.opponent>98);assert.equal(s.landed,0);assert.equal(act(s,'hook'),false);
  advance(s,360);s.stamina=0;assert.equal(act(s,'uppercut'),false);assert.equal(act(s,'left'),false);
  assert.ok(s.stamina>=0);
});
test('split time steps preserve health, phase and stable clock',()=>{
  const a=createFight(),b=createFight();advance(a,10000);for(let i=0;i<100;i++)advance(b,100);
  assert.equal(a.phase,b.phase);assert.equal(a.player,b.player);assert.equal(a.clock,b.clock);assert.ok(Math.abs(a.stamina-b.stamina)<.0001);
});
test('round break freezes combat, restores stamina and advances only once',()=>{
  const s=createFight();s.clock=100;advance(s,100);assert.equal(s.phase,'break');s.stamina=20;const t=s.t;advance(s,5000);assert.equal(s.t,t);assert.equal(act(s,'jab'),false);
  nextRound(s);assert.equal(s.round,2);assert.equal(s.clock,ROUND_MS);assert.equal(s.stamina,52);nextRound(s);assert.equal(s.round,2);
});
test('points result, single reward, progression and corrupt save handling',()=>{
  const s=createFight(0);s.round=3;s.clock=50;s.dealt=7;s.received=2;advance(s,50);
  assert.equal(s.result.result,'win');const save=settle(null,s);assert.equal(save.wins,1);assert.equal(save.credits,60);assert.equal(save.unlocked,1);assert.deepEqual(settle(save,s),save);
  const hard=createFight(2);hard.round=3;hard.clock=1;hard.dealt=12;advance(hard,1);assert.equal(settle(save,hard).titles,1);
  assert.equal(normaliseSave({credits:'Infinity',unlocked:99,titles:99,wins:0,training:-3}).credits,0);
  assert.equal(normaliseSave({titles:99,wins:0}).titles,0);
  assert.equal(train(save).training,1);assert.equal(train(save).credits,10);assert.deepEqual(train({credits:0}),normaliseSave({credits:0}));
});
test('skillful dodge + counter wins all three divisions; idle loses; no dice rolls',()=>{
  for(let div=0;div<3;div++){
    const s=createFight(div);let iterations=0;
    while(s.phase!=='finished'&&iterations++<4000){
      if(s.phase==='break'){nextRound(s);continue;}
      if(s.phase==='windup'&&s.nextAt-s.t<=230&&s.dodgeUntil<=s.t)act(s,s.attack.dodge);
      if(s.counterUntil>s.t&&s.dodgeUntil<=s.t&&s.attackUntil<=s.t)act(s,'hook');
      advance(s,50);
    }
    assert.equal(s.result?.result,'win',DIVISIONS[div].name); assert.ok(s.dodges>0);assert.ok(s.counters>0);
  }
});
test('boxing home progress and aliases use separate save; existing games untouched',()=>{
  const state=hubState({boxing:{wins:2,unlocked:2,titles:0}},{lastGame:'boxing'});
  assert.equal(state.continueGame.id,'boxing');assert.equal(state.wins,2);assert.equal(state.champions,0);
  assert.deepEqual(filterGames(state.games,'boxing','sport').map(g=>g.id),['boxing']);
  assert.deepEqual(filterGames(state.games,'boxing','arcade'),[]);
  assert.equal(state.games.find(g=>g.id==='boxing').saveKey,SAVE_KEY);
  assert.match(readFileSync(new URL('../public/index.html',import.meta.url),'utf8'),/id="boxing-slot"/);
  assert.match(readFileSync(new URL('../public/physics-v2.js',import.meta.url),'utf8'),/new URL\('boxing\.js',document\.currentScript\.src\)/);
});
