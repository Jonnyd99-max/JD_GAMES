import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame,bricksFor,tick,launch,move,applyPower,progress,CLEAR_FRACTION,ENDGAME_BRICKS,STALL_SECONDS,PADDLE_Y,WIDTH} from '../public/badge-breaker-model.mjs';
const levels=JSON.parse(readFileSync(new URL('../public/ballistic-levels.json',import.meta.url),'utf8'));
const count=l=>l.rows.join('').replaceAll('.','').length;

test('levels ordered by brick count after Manchester United first',()=>{
 assert.equal(levels[0].name,'Manchester United');
 const rest=levels.slice(1).map(count);
 assert.deepEqual(rest,[...rest].sort((a,b)=>a-b));
 assert.equal(levels[1].name,'Tottenham Hotspur');
 assert.equal(count(levels.at(-1)),812);
 for(const [i,l] of levels.entries())assert.equal(l.id,i+1);
});

test('flag levels vary steel patterns and armour, steel never counts',()=>{
 const patterns=new Set();
 for(const l of levels.filter(l=>l.kind==='National flag')){
  const bricks=bricksFor(l),steel=bricks.filter(b=>b.solid);
  patterns.add(JSON.stringify(steel.map(b=>[b.x,b.y,b.w])));
  assert.equal(createGame(l).total,count(l));
  assert.ok(bricks.every(b=>b.x>=12&&b.x+b.w<=WIDTH-12&&b.y+b.h<PADDLE_Y-100));
 }
 assert.ok(patterns.size>=4,`expected varied steel patterns, got ${patterns.size}`);
 const armouredCounts=new Set(levels.filter(l=>l.kind==='National flag')
  .map(l=>bricksFor(l).filter(b=>!b.solid&&b.hp===3).length));
 assert.ok(armouredCounts.size>1);
});

test('level clears at 88% with progress reported, not at 87%',()=>{
 const g=createGame(levels[0]);
 assert.equal(g.clearTarget,Math.ceil(g.total*CLEAR_FRACTION));
 launch(g);
 g.remaining=g.total-g.clearTarget+1; // one short of target
 assert.equal(progress(g).toClear,1);
 assert.equal(progress(g).targetPercent,88);
 tick(g,.01);assert.equal(g.phase,'playing');
 g.remaining--; // exactly at target, bricks still remain
 assert.ok(g.remaining>0);
 tick(g,.01);assert.equal(g.phase,'won');
});

test('endgame guarantees one laser/blue drop within scaled window of target',()=>{
 const g=createGame(levels[1]);launch(g);
 g.remaining=g.total-g.clearTarget+progress(g).endgameWindow+1;
 assert.equal(progress(g).endgame,false);
 // Break one brick to cross into the endgame window.
 const brick=g.bricks.find(b=>!b.solid);
 g.bricks=[brick];brick.x=250;brick.y=250;brick.w=40;brick.h=15;brick.hp=1;
 const ball=g.balls[0];ball.x=270;ball.y=285;ball.vx=0;ball.vy=-260;ball.attached=false;
 tick(g,.1);
 assert.equal(progress(g).endgame,true);
 const drops=g.drops.filter(d=>d.id==='laser'||d.id==='blue');
 assert.equal(drops.length,1);
 assert.ok(g.events.some(e=>typeof e==='string'&&e.startsWith('endgame-drop:')));
});

test('anti-stall nudges ball angle after 15s without a brick hit',()=>{
 const g=createGame(levels[1]);launch(g);
 const ball=g.balls[0];
 ball.x=WIDTH/2;ball.y=600;ball.vx=0;ball.vy=-g.speed;ball.attached=false;
 g.sinceBrick=STALL_SECONDS-.01;
 const before=Math.atan2(ball.vy,ball.vx);
 tick(g,.05);
 assert.ok(g.events.includes('stall'));
 assert.notEqual(Math.atan2(ball.vy,ball.vx),before);
 assert.ok(Math.abs(Math.hypot(ball.vx,ball.vy)-g.speed)<1);
 // Timer resets on brick hit.
 g.sinceBrick=99;
 const brick=g.bricks.find(b=>!b.solid);
 g.bricks=[brick];brick.x=250;brick.y=250;brick.w=40;brick.h=15;brick.hp=3;
 ball.x=270;ball.y=285;ball.vx=0;ball.vy=-260;
 tick(g,.1);assert.ok(g.sinceBrick<1);
});

test('catch expiry releases a held ball',()=>{
 const g=createGame(levels[1]);launch(g);applyPower(g,'catch');
 const ball=g.balls[0];
 ball.x=g.paddle;ball.y=PADDLE_Y-6;ball.vx=0;ball.vy=250;
 tick(g,.02);assert.ok(ball.attached);
 g.effects.catch=.01;tick(g,.05);
 assert.equal(ball.attached,false);
 assert.ok(ball.vy<0);
 assert.ok(g.events.includes('catch-release'));
});

test('launch aiming follows paddle position and movement',()=>{
 const still=createGame(levels[1]);launch(still);
 assert.ok(Math.abs(still.balls[0].vx)<1);
 const moving=createGame(levels[1]);
 move(moving,WIDTH-80);tick(moving,.05); // paddle travelling right in ready
 assert.ok(moving.paddleVel>0);
 launch(moving);
 assert.ok(moving.balls[0].vx>40,`expected rightward aim, got ${moving.balls[0].vx}`);
 const caught=createGame(levels[1]);launch(caught);applyPower(caught,'catch');
 const ball=caught.balls[0];
 ball.x=caught.paddle+caught.width/2-8;ball.y=PADDLE_Y-6;ball.vx=0;ball.vy=250;
 tick(caught,.02);assert.ok(ball.attached&&ball.offset>0);
 launch(caught);assert.ok(ball.vx>40);
});

test('brick events carry position and colour for particles',()=>{
 const g=createGame(levels[1]);launch(g);
 const brick=g.bricks.find(b=>!b.solid);
 g.bricks=[brick];brick.x=250;brick.y=250;brick.w=40;brick.h=15;brick.hp=1;
 const ball=g.balls[0];ball.x=270;ball.y=285;ball.vx=0;ball.vy=-260;
 tick(g,.1);
 const ev=g.events.find(e=>e&&typeof e==='object'&&e.type==='brick');
 assert.ok(ev&&ev.broken&&ev.color===brick.color&&ev.x===270);
});

test('UI: drag only moves, tap launches, touch relative, slot, audio, particles',()=>{
 const js=readFileSync(new URL('../public/badge-breaker.js',import.meta.url),'utf8');
 const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 assert.match(html,/id="badge-breaker-slot"/);
 assert.match(js,/querySelector\('#badge-breaker-slot'\)/);
 assert.doesNotMatch(js,/nth-child\(3\)/);
 // pointerdown must not launch; pointerup tap does
 const down=js.slice(js.indexOf("canvas.addEventListener('pointerdown'"),js.indexOf("canvas.addEventListener('pointerup'"));
 assert.doesNotMatch(down,/launch\(game\)/);
 assert.match(js,/drag\.moved<=14/);assert.match(js,/performance\.now\(\)-drag\.at<500/);
 assert.match(js,/pointerType==='touch'\)move\(game,drag\.target\+/);
 assert.match(js,/jd-sound-muted/);
 assert.match(js,/spawnParticles/);
 assert.match(js,/bb-progress/);
 assert.match(js,/88%/);
});

import {normaliseSave,isUnlocked,mergeSaves,recordResult,endgameWindow,OLD_LEVEL_ORDER,LEVEL_ORDER} from '../public/badge-breaker-model.mjs';
test('Sparky: old numeric save migrates by level identity, idempotently',()=>{
 // Old save: 9 unlocked under old order (incl. Brentford at old #9, now near the end)
 const old={version:1,unlocked:9,best:12345,completed:false};
 const m=normaliseSave(old);
 assert.equal(m.version,2);assert.equal(m.best,12345);assert.equal(m.unlocked,9);
 assert.deepEqual(m.unlockedNames,OLD_LEVEL_ORDER.slice(0,9));
 assert.equal(m.currentName,'Brentford');
 const brentford=levels.find(l=>l.name==='Brentford');
 assert.ok(brentford.id>9&&isUnlocked(m,brentford),'earned level stays playable');
 assert.ok(isUnlocked(m,levels[8]),'at least old amount of access in new order');
 assert.ok(!isUnlocked(m,levels.find(l=>l.name==='Chelsea')));
 assert.deepEqual(normaliseSave(m),m,'reload does not re-migrate');
 assert.deepEqual(normaliseSave(JSON.parse(JSON.stringify(m))),m);
 const fresh=normaliseSave(null);
 assert.equal(fresh.unlocked,1);assert.deepEqual(fresh.unlockedNames,['Manchester United']);
 const merged=mergeSaves(m,{version:1,unlocked:3,best:99999});
 assert.equal(merged.best,99999);assert.ok(isUnlocked(merged,brentford));
 // Winning a migrated level unlocks the next in the NEW order by name
 const g=createGame(brentford);g.phase='won';g.score=500;
 const after=recordResult(m,g);
 assert.ok(after.unlockedNames.includes(LEVEL_ORDER[brentford.id]));
 assert.equal(after.currentName,LEVEL_ORDER[brentford.id]);
});
test('Sparky: endgame window scales with board size',()=>{
 assert.equal(endgameWindow(130),6);
 assert.equal(endgameWindow(812),20);
 assert.equal(endgameWindow(636),20);
 const g=createGame(levels[1]); // Tottenham 130
 g.remaining=g.total-g.clearTarget+7;
 assert.equal(progress(g).endgame,false);
 g.remaining--;assert.equal(progress(g).endgame,true);
});
test('Sparky: anti-stall nudges one ball only, not caught balls, timer ignores held time',()=>{
 const g=createGame(levels[1]);launch(g);applyPower(g,'eight');
 const before=g.balls.map(b=>Math.atan2(b.vy,b.vx));
 g.sinceBrick=STALL_SECONDS-.01;tick(g,.05);
 const changed=g.balls.filter((b,i)=>Math.abs(Math.atan2(b.vy,b.vx)-before[i])>.001);
 assert.ok(changed.length<=1,`expected <=1 nudged, got ${changed.length}`);
 assert.ok(g.events.includes('stall'));
 // All balls caught: timer must not advance
 const h=createGame(levels[1]);launch(h);applyPower(h,'catch');
 h.balls[0].attached=true;h.sinceBrick=5;tick(h,.5);
 assert.equal(h.sinceBrick,5);
 assert.ok(!h.events.includes('stall'));
});
test('Sparky: endgame drop once only, survives life loss without respawn',()=>{
 const g=createGame(levels[1]);launch(g);
 g.remaining=g.total-g.clearTarget+progress(g).endgameWindow;
 const brick=g.bricks.find(b=>!b.solid);
 g.bricks=[brick];brick.x=250;brick.y=250;brick.w=40;brick.h=15;brick.hp=1;
 const ball=g.balls[0];ball.x=270;ball.y=285;ball.vx=0;ball.vy=-260;ball.attached=false;
 tick(g,.1);
 assert.equal(g.drops.filter(d=>d.id==='laser'||d.id==='blue').length,1);
 g.drops=[]; // simulate collecting/losing it, then lose a life
 ball.y=9999;tick(g,.05);
 assert.equal(g.phase,'ready');
 launch(g);
 const b2=g.bricks[0];b2.hp=1;b2.x=250;b2.y=250;b2.w=40;b2.h=15;
 const nb=g.balls[0];nb.x=270;nb.y=285;nb.vx=0;nb.vy=-260;nb.attached=false;
 g.events.length=0;tick(g,.1);
 assert.ok(!g.events.some(e=>typeof e==='string'&&e.startsWith('endgame-drop:')),'no respawn');
});
test('Sparky UI: batched brick sound, shared mute label, identity gating',()=>{
 const js=readFileSync(new URL('../public/badge-breaker.js',import.meta.url),'utf8');
 assert.match(js,/brickHits\+\+/);assert.match(js,/if\(brickHits\)brickSound\(\)/);
 assert.doesNotMatch(js,/brickSound\(\);if\(event\.broken\)/);
 assert.match(js,/SOUND \(ALL GAMES\)/);
 assert.match(js,/isUnlocked\(save,l\)/);
 assert.match(js,/mergeSaves/);
 assert.match(js,/createDynamicsCompressor/);
 assert.doesNotMatch(js,/Math\.sin\(performance\.now\(\)\/160\)/);
});
