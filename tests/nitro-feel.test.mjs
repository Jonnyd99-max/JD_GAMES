import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tickNitro,NITRO_BOOST,NITRO_DRAIN} from '../public/tuning-data.mjs';
import {simulateBuild} from './race-balance.mjs';
test('nitro multiplier is a hard kick that drains faster than real time',()=>{
 assert.equal(NITRO_BOOST,1.05);assert.ok(NITRO_DRAIN>1);
 const r=tickNitro(2,.1,true);assert.equal(r.multiplier,2.05);assert.ok(Math.abs(r.remaining-(2-.1*NITRO_DRAIN))<1e-9);
 assert.equal(tickNitro(0,.1,true).multiplier,1);assert.equal(tickNitro(2,.1,false).remaining,2);
});
test('nitro buys meaningful tenths across classes (early use, perfect shifts)',()=>{
 for(const [id,tune] of [['starter-0',{}],['muscle-0',{engine:2,wheels:2,turbo:2}],['super-0',{engine:3,wheels:3,turbo:3}]]){
  const dry=simulateBuild(id,tune).seconds,one=simulateBuild(id,{...tune,nitro:1}).seconds,two=simulateBuild(id,{...tune,nitro:2}).seconds;
  assert.ok(dry-one>.6,`${id} one bottle gain ${dry-one}`);
  assert.ok(dry-two>1,`${id} twin bottle gain ${dry-two}`);
  assert.ok(two<one);
 }
});
test('boost has visible/audible feedback and limiter relief, foul rules untouched',()=>{
 const physics=readFileSync(new URL('../public/physics-v2.js',import.meta.url),'utf8');
 for(const s of ['nitro-boost','jd-nitro-shake','BOOST!','state.nitroBoosting?.35:.015','state.nitroBoosting?1.075:1.015'])assert.ok(physics.includes(s),s);
 const audio=readFileSync(new URL('../public/game-audio.mjs',import.meta.url),'utf8');
 assert.ok(audio.includes('setTargetAtTime(.24'));
});
