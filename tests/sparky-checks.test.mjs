import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isFalseStart,treeTiming} from '../public/race-model.mjs';
import {normaliseSave,exportSave,importSave,awardRace,racePrize,DAILY_BONUS,STARTING_CREDITS} from '../public/dealership-data.mjs';
import {PARTS} from '../public/tuning-data.mjs';
import {simulateBuild} from './race-balance.mjs';

// --- 1. Foul fairness ---
test('presses either side of green: before fouls, on/after does not',()=>{
  for(const p of ['READY','AMBER'])assert.equal(isFalseStart(p),true,p);
  for(const p of ['GO','FINISHED','FOUL'])assert.equal(isFalseStart(p),false,p);
  // Green is never at a learnable fixed time.
  const greens=new Set();for(let i=0;i<200;i++)greens.add(Math.round(treeTiming().greenDelay));
  assert.ok(greens.size>150);
});
test('foul pays exactly zero, even as first race of the day, and keeps daily bonus for next race',()=>{
  const day=new Date('2026-12-22T10:00:00Z');
  const foul=awardRace(normaliseSave(),{opponentId:'starter-0',win:false,foul:true},day);
  assert.equal(foul.reward,0);assert.equal(foul.dailyBonus,0);assert.equal(foul.save.credits,STARTING_CREDITS);
  const next=awardRace(foul.save,{opponentId:'starter-0',win:true},day);
  assert.equal(next.dailyBonus,DAILY_BONUS);
});
test('held-key repeats and tab-switch pause are handled in the race code',()=>{
  const src=readFileSync(new URL('../public/physics-v2.js',import.meta.url),'utf8');
  assert.match(src,/e\.repeat&&\['ArrowRight'/);            // held shift key cannot foul/skip
  assert.match(src,/visibilitychange/);                      // countdown pauses when hidden
  assert.match(src,/COUNTDOWN PAUSED/);
  assert.match(src,/AMBER • WAIT FOR GREEN/);                // legible without colour: text + position
  assert.match(src,/RED LIGHT • FOUL START/);
  assert.match(src,/aria-label','Green — go'/);
});

// --- 2. Progress survives ---
test('pre-PR old save loads with credits, garage, wins and tuning intact',()=>{
  const old={version:1,credits:43210,owned:['starter-0','starter-2','roadster-0'],selected:'starter-2',
    tuning:{'starter-2':{engine:2,wheels:1,turbo:1,nitro:1,paint:'red',decal:'stripe'}},
    championship:{wins:['starter-0','starter-1','starter-2','starter-3','starter-4']}};
  const s=normaliseSave(JSON.parse(JSON.stringify(old)));
  assert.equal(s.credits,43210);assert.equal(s.selected,'starter-2');
  assert.equal(s.championship.wins.length,5);assert.equal(s.tuning['starter-2'].engine,2);
  assert.deepEqual(s.economy,{streak:0,lastDailyBonus:null});
});
test('export/import round-trip preserves everything; invalid import changes nothing',()=>{
  const save=normaliseSave({credits:98765,owned:['starter-0','muscle-1'],selected:'muscle-1',
    tuning:{'muscle-1':{engine:3,gearing:'short',tyres:'slicks'}},
    championship:{wins:['starter-0','starter-1','starter-2','starter-3','starter-4']},
    economy:{streak:4,lastDailyBonus:'2026-12-22'}});
  const back=importSave(exportSave(save));
  assert.equal(back.ok,true);assert.deepEqual(back.save,save);
  for(const bad of ['', 'hello','JD1.x.y',exportSave(save).slice(0,-3)+'zzz',null,42])
    assert.equal(importSave(bad).ok,false,String(bad));
});
test('daily bonus cannot be doubled by reload/repeat awards same day',()=>{
  const day=new Date('2026-12-22T10:00:00Z');let s=normaliseSave();
  s=awardRace(s,{opponentId:'starter-0',win:true},day).save;
  const reloaded=normaliseSave(JSON.parse(JSON.stringify(s)));
  assert.equal(awardRace(reloaded,{opponentId:'starter-0',win:true},day).dailyBonus,0);
  assert.equal(awardRace(reloaded,{opponentId:'starter-0',win:true},new Date('2026-12-23T10:00:00Z')).dailyBonus,DAILY_BONUS);
});

// --- 3. Grind measurement (simulated, deterministic driver) ---
test('grind: starting credits already cover first meaningful upgrade; prizes fund class progression',()=>{
  const cheapestMeaningful=Math.min(PARTS.wheels[0].price,PARTS.engine[0].price,PARTS.gearing[0].price);
  assert.ok(STARTING_CREDITS>=cheapestMeaningful,'0 races to first upgrade');
  // Beating all five Starter rivals (one win each, with streak+daily) funds a Roadster.
  let s=normaliseSave();const day=new Date('2026-12-22T10:00:00Z');let earned=0;
  for(let v=0;v<5;v++){const r=awardRace(s,{opponentId:`starter-${v}`,win:true},day);earned+=r.reward;s=r.save}
  assert.ok(earned>9000,`starter sweep earned ${earned}`);
  // Without any bonuses the same sweep still pays base prizes only.
  const baseOnly=[0,1,2,3,4].reduce((a,v)=>a+racePrize(`starter-${v}`),0);
  assert.ok(earned>baseOnly);
  assert.ok(DAILY_BONUS>racePrize('starter-0'),'daily bonus exceeds starter prize (flagged)');
});
test('gearing/tyre setups: neither build wins everywhere',()=>{
  const cars=['starter-0','starter-4','super-4'];
  const short=cars.map(id=>simulateBuild(id,{gearing:'short',tyres:'slicks'}).seconds);
  const long=cars.map(id=>simulateBuild(id,{gearing:'long',tyres:'eco'}).seconds);
  assert.ok(short.some((t,i)=>t<long[i]),`short wins somewhere ${short} vs ${long}`);
  assert.ok(long.some((t,i)=>t<short[i]),`long wins somewhere ${long} vs ${short}`);
});
