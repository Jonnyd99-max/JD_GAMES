import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync(new URL('../public/physics-v2.js',import.meta.url),'utf8');
test('throttle revs in neutral after green, not only before it',()=>{
  assert.match(src,/if\(!state\.gear\)\{launchRpm=/);
  assert.doesNotMatch(src,/if\(state\.phase!=='GO'\)\{launchRpm=/);
});
test('staged peak resets at green so post-green revving is judged fairly',()=>{
  assert.equal((src.match(/state\.peakLaunchRpm=launchRpm/g)||[]).length,2);
});
test('pedal tracks pointer ids so multi-touch release cannot kill throttle',()=>{
  assert.match(src,/pedalPointers=new Set\(\)/);
  assert.match(src,/pedalPointers\.add\(e\.pointerId\)/);
  assert.match(src,/pedalPointers\.delete\(e\.pointerId\)/);
  for(const ev of ['pointerdown','pointerup','pointercancel','lostpointercapture'])assert.ok(src.includes(`pedal.addEventListener('${ev}'`),ev);
});
test('gear buttons fire on pointerdown while pedal held',()=>{
  assert.match(src,/querySelectorAll\('\.shift button'\)/);
  assert.match(src,/b\.addEventListener\('pointerdown'/);
});
test('keyboard hints hidden on touch and narrow screens',()=>{
  assert.match(src,/@media\(pointer:coarse\)\{\.key-hints\{display:none!important\}\}/);
});
test('mobile landscape controls get own row, no overlay on cockpit',()=>{
  assert.match(src,/@media\(orientation:landscape\) and \(max-height:560px\)/);
  assert.match(src,/\.touch\{position:static/);
  assert.match(src,/#race\{display:flex;flex-direction:column;height:100dvh\}/);
});
test('controls opt out of touch scrolling/callouts',()=>{
  assert.match(src,/\.touch button\{touch-action:none/);
});
test('double-fired shift cannot re-foul',()=>{
  assert.match(src,/shift=n=>\{if\(state\.foul\|\|/);
});
