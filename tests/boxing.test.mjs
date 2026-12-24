import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SAVE_KEY, DIVISIONS, ROUND_MS, normaliseSave, createFight, advance, act, setBlock, nextRound, settle, train, recoveryWindow } from '../public/boxing-model.mjs';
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

test('v2 preserves existing career exactly and exposes three distinct rival profiles',()=>{
  const old={version:1,wins:6,losses:2,draws:1,unlocked:2,titles:1,training:2,credits:214};
  assert.deepEqual(normaliseSave(old),old);
  assert.equal(new Set(DIVISIONS.map(d=>d.rival)).size,3);
  assert.equal(new Set(DIVISIONS.map(d=>d.art)).size,3);
  for(const d of DIVISIONS)assert.ok(d.advice&&d.style);
});
test('body drain is meaningful even against Cole guard; head spam only visibly telegraphs a counter',()=>{
  const body=createFight(1),head=createFight(1);
  assert.ok(act(body,'body'));assert.ok(act(head,'jab'));
  assert.ok(body.enemyStamina<head.enemyStamina);assert.ok(body.opponent<head.opponent);
  advance(head,360);assert.ok(act(head,'jab'));const playerBefore=head.player;
  advance(head,180);assert.equal(head.phase,'windup');assert.equal(head.attack.name,'Counter hook');assert.equal(head.player,playerBefore);
  advance(head,head.cueDuration);assert.ok(head.player<playerBefore);
});
test('different clean punches combine, repeating or delaying resets combo; no combo from guard chips',()=>{
  const s=createFight();s.phase='recovery';s.nextAt=5000;
  assert.ok(act(s,'jab'));assert.equal(s.combo,1);
  advance(s,360);assert.ok(act(s,'hook'));assert.equal(s.combo,2);
  advance(s,580);assert.ok(act(s,'body'));assert.equal(s.combo,3);assert.equal(s.bestCombo,3);
  advance(s,460);assert.ok(act(s,'body'));assert.equal(s.combo,1);
  advance(s,1200);assert.equal(s.combo,0);
  const g=createFight();act(g,'jab');assert.equal(g.combo,0);
});
test('Vargas feint announces fake, does no damage, then announces real punch',()=>{
  const s=createFight(2);untilCue(s);atImpact(s);advance(s,210);advance(s,DIVISIONS[2].rest);advance(s,DIVISIONS[2].guardDelay);
  assert.equal(s.phase,'windup');assert.ok(s.attack.feint);
  const hp=s.player;advance(s,s.cueDuration);
  assert.equal(s.phase,'feint');assert.equal(s.player,hp);advance(s,220);
  assert.equal(s.phase,'windup');assert.equal(s.attack.feint,undefined);assert.equal(s.player,hp);
});
test('opponent first knockdown pauses clock; no reward until final count/TKO',()=>{
  const s=createFight();s.opponent=1;act(s,'jab');
  assert.equal(s.phase,'knockdown');assert.equal(s.opponentDowns,1);assert.equal(s.down.side,'opponent');
  const clock=s.clock;assert.equal(act(s,'hook'),false);assert.equal(settle(null,s).wins,0);
  advance(s,4999);assert.equal(s.clock,clock);assert.equal(s.phase,'knockdown');
  advance(s,1);assert.equal(s.phase,'guard');assert.equal(s.opponent,30);assert.equal(s.clock,clock);
  s.opponent=1;act(s,'jab');assert.equal(s.result.result,'win');assert.equal(s.result.reason,'TKO victory!');
  const save=settle(null,s);assert.equal(save.wins,1);assert.deepEqual(settle(save,s),save);
});
test('exhausted opponent stays down for ten and awards KO once',()=>{
  const s=createFight();s.enemyStamina=0;s.opponent=1;act(s,'jab');assert.equal(s.phase,'knockdown');
  advance(s,9999);assert.equal(s.phase,'knockdown');advance(s,1);assert.equal(s.result.reason,'Knockout!');assert.equal(settle(null,s).wins,1);
});
test('player get-up requires three different timed windows, no spam, clock frozen',()=>{
  const s=createFight();s.player=1;untilCue(s);atImpact(s);
  assert.equal(s.phase,'knockdown');assert.equal(s.down.side,'player');assert.equal(s.playerDowns,1);
  const clock=s.clock;assert.equal(act(s,'getup'),false);advance(s,600);
  assert.ok(act(s,'getup'));assert.equal(act(s,'getup'),false);assert.equal(s.down.good,1);
  advance(s,1250);assert.ok(act(s,'getup'));advance(s,1250);assert.ok(act(s,'getup'));
  assert.equal(s.phase,'guard');assert.equal(s.clock,clock);assert.equal(s.player,30);
  s.player=1;untilCue(s);atImpact(s);assert.equal(s.result.reason,'TKO defeat');assert.equal(settle(null,s).losses,1);
});
test('failed player ten-count loses; no actions or points after result',()=>{
  const s=createFight();s.player=1;untilCue(s);atImpact(s);advance(s,10000);
  assert.equal(s.result.reason,'Counted out');assert.equal(s.playerDowns,1);
  assert.equal(act(s,'getup'),false);assert.equal(settle(null,s).losses,1);
});
test('all opponent pose assets exist and UI wires the body and get-up actions',()=>{
  for(const d of DIVISIONS)for(const pose of ['guard','windup','strike','hit']){
    const art=readFileSync(new URL('../public/boxing-art/'+(d.art==='reed'?'':d.art+'-')+pose+'.webp',import.meta.url));
    assert.ok(art.length>5000);assert.equal(art.subarray(8,12).toString(),'WEBP');
  }
  const ui=readFileSync(new URL('../public/boxing.js',import.meta.url),'utf8');
  assert.match(ui,/data-move="body"/);assert.match(ui,/data-bx="getup"/);assert.match(ui,/document\.hidden/);
});
test('single-button spam loses against every rival; timed counters still reward skill',()=>{
  for(let div=0;div<3;div++)for(const move of ['jab','body']){
    const s=createFight(div);
    for(let i=0;i<4000&&s.phase!=='finished';i++){
      if(s.phase==='break')nextRound(s);
      act(s,move);advance(s,50);
    }
    assert.equal(s.result?.result,'loss',DIVISIONS[div].rival+' '+move+' spam');
  }
  const s=createFight(1);s.phase='recovery';s.nextAt=5000;
  for(let i=0;i<2;i++){act(s,'jab');advance(s,360);}
  const before=s.opponent;assert.ok(act(s,'jab'));assert.ok(before-s.opponent<2);assert.match(s.message,/MIX IT UP/);
  advance(s,360);assert.ok(act(s,'body'));assert.equal(s.combo,1);
});


function simulatePolicy(div,training,step,sequence,defence='none'){
  const s=createFight(div,training);let n=0;
  for(let i=0;i<25000&&s.phase!=='finished';i++){
    if(s.phase==='break'){nextRound(s);continue;}
    if(s.phase==='knockdown'){
      if(recoveryWindow(s.down).ready)act(s,'getup'); // give spam the benefit of perfect recovery
      advance(s,step);continue;
    }
    if(defence==='block')setBlock(s,s.phase==='windup'&&!s.attack.feint);
    if(defence==='dodge'&&s.phase==='windup'&&!s.attack.feint&&s.nextAt-s.t<=230)act(s,s.attack.dodge);
    if(defence==='none'||s.counterUntil>s.t){
      if(act(s,sequence[n%sequence.length]))n++;
    }
    advance(s,step);
  }
  return s;
}
test('repeated two-punch and longer rushes cannot win without defence at any training level',()=>{
  const sequences=[
    ['jab','body'],['body','jab'],['jab','body','hook'],['jab','body','hook','uppercut'],
    ['jab','hook'],['body','uppercut'],['hook','uppercut'],['body','hook'],['jab','uppercut'],
    ['jab'],['body'],['hook'],['uppercut'],
  ];
  // Sweep likely input cadences, including the exact 10/50/100/150ms
  // reproductions, rather than rely on a phase-aligned single simulation.
  for(let div=0;div<3;div++)for(let training=0;training<=3;training++)
    for(let step=10;step<=200;step+=10)for(const sequence of sequences){
      const s=simulatePolicy(div,training,step,sequence);
      assert.equal(s.result?.result,'loss',DIVISIONS[div].rival+' training '+training+' step '+step+' '+sequence.join('/'));
      assert.equal(s.dodges+s.blocks+s.counters,0);
    }
});
test('a rival reads the fourth alternating blow, and successful defence clears the read',()=>{
  const s=createFight(1);s.phase='recovery';s.nextAt=10000;
  for(const move of ['jab','body','jab']){assert.ok(act(s,move));advance(s,move==='jab'?360:460);}
  const hp=s.opponent,energy=s.enemyStamina;
  assert.ok(act(s,'body'));
  assert.ok(hp-s.opponent<1);assert.ok(energy-s.enemyStamina<2);
  assert.equal(s.combo,0);assert.match(s.message,/READ YOUR COMBO/);
  // Move to a real windup, hold block through impact, then take the counter.
  advance(s,s.nextAt-s.t);untilCue(s);setBlock(s,true);atImpact(s);
  assert.equal(s.blocks,1);assert.equal(s.recentMoves.length,0);assert.equal(s.rushCount,0);
  setBlock(s,false);const before=s.opponent;
  assert.ok(act(s,'body'));assert.ok(before-s.opponent>=10);assert.equal(s.counters,1);
});
test('defending deliberately still wins all three: dodge is safer but block-counter is viable',()=>{
  for(let div=0;div<3;div++){
    const slip=simulatePolicy(div,0,50,['hook'],'dodge');
    const guard=simulatePolicy(div,0,50,['uppercut'],'block');
    assert.equal(slip.result?.result,'win');assert.equal(guard.result?.result,'win');
    assert.ok(slip.dodges>0&&guard.blocks>0&&guard.counters>0);
    assert.ok(slip.received<guard.received);
  }
});
