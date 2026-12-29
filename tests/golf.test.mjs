import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../public/golf-model.mjs';

const skilled = save => ({hole,from}) => {
  const pin=M.pinOf(hole),d=Math.hypot(pin.x-from.x,pin.y-from.y);
  const club=M.recommendClub(save,d,M.surfaceAt(hole,from)==='green');
  const cs=M.clubStats(save,club);
  return {club,aim:0,power:M.clamp(d/(cs.carry*1.12),.1,1.05),timing:.15,spin:{x:0,y:d<130?.5:0}};
};

test('guide preview is the perfect-timing shot; timing bends it', () => {
  const hole=M.HOLES[0],save=M.defaultSave();
  const perfect=M.simulateShot({hole,from:{x:0,y:0},power:.9,timing:0,club:'driver',save,wind:{x:0,y:0},spin:{x:0,y:0}});
  const again=M.simulateShot({hole,from:{x:0,y:0},power:.9,timing:0,club:'driver',save,wind:{x:0,y:0},spin:{x:0,y:0}});
  assert.deepEqual(perfect.end,again.end);
  assert.equal(perfect.grade,'PERFECT');
  const spray=M.simulateShot({hole,from:{x:0,y:0},power:1.15,timing:.9,club:'driver',save,wind:{x:0,y:0},spin:{x:0,y:0}});
  assert.equal(spray.grade,'OVERPOWER SPRAY');
  assert.ok(Math.abs(spray.end.y-perfect.end.y)>25,'offline timing must miss fairway centre');
});

test('wind, spin, hazards and putting physics', () => {
  const hole=M.HOLES[2],save=M.defaultSave();
  const calm=M.simulateShot({hole,from:{x:0,y:0},power:.8,timing:0,club:'iron',save,wind:{x:0,y:0},spin:{x:0,y:0}});
  const tail=M.simulateShot({hole,from:{x:0,y:0},power:.8,timing:0,club:'iron',save,wind:{x:12,y:0},spin:{x:0,y:0}});
  const cross=M.simulateShot({hole,from:{x:0,y:0},power:.8,timing:0,club:'iron',save,wind:{x:0,y:12},spin:{x:0,y:0}});
  assert.ok(tail.carry>calm.carry); assert.ok(cross.end.y>calm.end.y+3);
  const back=M.simulateShot({hole:M.HOLES[0],from:{x:220,y:12},power:.8,timing:0,club:'wedge',save,wind:{x:0,y:0},spin:{x:0,y:1}});
  const top=M.simulateShot({hole:M.HOLES[0],from:{x:220,y:12},power:.8,timing:0,club:'wedge',save,wind:{x:0,y:0},spin:{x:0,y:-1}});
  assert.ok(top.roll>back.roll);
  const water=M.simulateShot({hole,from:{x:60,y:-8},power:.35,timing:0,club:'iron',save,wind:{x:0,y:0},spin:{x:0,y:0}});
  assert.equal(water.penalty,1); assert.deepEqual(water.end,{x:60,y:-8});
  const pin=M.pinOf(hole);
  const putt=M.simulateShot({hole,from:{x:pin.x-8,y:pin.y},power:.28,timing:0,club:'putter',save,wind:{x:0,y:0},spin:{x:0,y:0}});
  assert.ok(putt.distToPin<3);
});

test('1v1 hole, tie shootout, settlement exactly once in model', () => {
  const save=M.defaultSave();
  let ties=0;
  for(let i=0;i<120;i++){
    const r=M.playHole({hole:M.HOLES[i%6],tour:M.TOURS[0],seed:i*13+3,playerPolicy:skilled(save),save});
    assert.ok(['you','rival'].includes(r.winner));
    assert.ok(r.you.strokes>=1&&r.rival.strokes>=1);
    if(r.shootout){ties++;assert.equal(r.you.strokes,r.rival.strokes)}
  }
  assert.ok(ties>0,'shootout path exercised');
  const r=M.settleMatch(save,M.TOURS[0],{winner:'you',you:{strokes:3},rival:{strokes:4}},M.HOLES[0]);
  assert.ok(r.ok); assert.equal(r.save.coins,500+120+25); assert.equal(r.save.trophies,10);
  const broke=M.settleMatch({...save,coins:50},M.TOURS[1],{winner:'you',you:{strokes:4},rival:{strokes:5}},M.HOLES[0]);
  assert.equal(broke.ok,false);
  // Intentional-loss farming on paid tours loses money.
  const loss=M.settleMatch({...save,coins:1000},M.TOURS[2],{winner:'rival',you:{strokes:6},rival:{strokes:4}},M.HOLES[0]);
  assert.ok(loss.net<0);
});

test('club shop and equipment attributes improve the player', () => {
  let save={...M.defaultSave(),coins:5000};
  const before=M.clubStats(save,'driver'), attrsBefore=M.attributes(save);
  let r=M.buyClub(save,'driver',1); assert.ok(r.ok); save=r.save;
  assert.ok(M.clubStats(save,'driver').carry>before.carry);
  assert.equal(M.buyClub(save,'driver',3).ok,false,'tiers in order');
  r=M.buyEquipment(save,'shoes',1); assert.ok(r.ok); save=r.save;
  r=M.buyEquipment(save,'glove',1); save=r.save;
  r=M.buyEquipment(save,'hat',1); save=r.save;
  const a=M.attributes(save);
  assert.ok(a.power>attrsBefore.power&&a.accuracy>attrsBefore.accuracy&&a.wind>attrsBefore.wind);
  assert.equal(M.buyEquipment({...save,coins:0},'bag',1).ok,false);
  // Corrupt save normalises, equipped cannot exceed owned.
  const junk=M.normaliseSave({coins:-5,clubs:{driver:99},equippedClubs:{driver:99},equipment:{glove:99},stats:{wins:9,matches:2}});
  assert.equal(junk.coins,0); assert.ok(junk.equippedClubs.driver<=junk.clubs.driver);
  assert.equal(junk.stats.matches,9);
  assert.ok(M.shopTotal()>10000&&M.shopTotal()<30000,'full shop is a long-term goal, not a paywall');
});

test('spam exploit sim: max-power offline driver cannot win tours', () => {
  const save=M.defaultSave();
  const spam=()=>({club:'driver',aim:0,power:1.15,timing:.9,spin:{x:0,y:0}});
  for(const tour of M.TOURS){
    let wins=0,skilledWins=0;
    for(let i=0;i<160;i++){
      const hole=M.HOLES[i%6];
      if(M.playHole({hole,tour,seed:i*7+1,playerPolicy:spam,save}).winner==='you')wins++;
      if(M.playHole({hole,tour,seed:i*7+1,playerPolicy:skilled(save),save}).winner==='you')skilledWins++;
    }
    assert.ok(wins/160<.08,`${tour.id} spam win rate ${wins/160}`);
    assert.ok(skilledWins>wins*4,`${tour.id} skill beats spam`);
  }
});

test('UI wiring: slot, loader, shared mute, pull-back + needle', () => {
  const read=f=>readFileSync(new URL(`../public/${f}`,import.meta.url),'utf8');
  assert.match(read('index.html'),/golf-slot/);
  assert.match(read('physics-v2.js'),/golf\.js/);
  const ui=read('golf.js');
  for(const s of ['jd-sound-muted','jd:sound-muted','STOP IN RING','Club shop','Equipment shop','Closest-to-pin','pointerdown','visibilitychange'])
    assert.ok(ui.includes(s),s);
});

test('first-person projection and pull-back-on-ball mapping',()=>{
 const hole=M.HOLES[0],cam=M.cameraFor({x:0,y:0},{x:120,y:6});
 const near=M.projectPoint(cam,{x:30,y:2}),far=M.projectPoint(cam,{x:240,y:14});
 assert.ok(near&&far);assert.ok(far.scale<near.scale,'farther objects smaller');
 assert.ok(far.y<near.y,'farther objects nearer horizon');
 assert.equal(M.projectPoint(cam,{x:-50,y:0}),null,'behind camera culled');
 const pulled=M.pullToShot(0,115,.5,0);assert.ok(pulled.power>.95);
 const left=M.pullToShot(-170,0,.8,0);assert.ok(left.aim>.15,'pull left slingshots right');
 const right=M.pullToShot(170,0,.8,0);assert.ok(right.aim<-.15);
 assert.equal(M.pullToShot(0,9999,.8,0).power,1.15,'power capped');
 const ui=readFileSync(new URL('../public/golf.js',import.meta.url),'utf8');
 for(const s of ['PULL BACK ON THE BALL','BALL_SCREEN','pullToShot','cameraFor','projectPoint','viewBall'])assert.ok(ui.includes(s),s);
});

test('regression: fairway fills frame and chase-camera ball stays on screen',()=>{
 // Jonny's video: blank green rectangle, no ball/fairway/flag after swing.
 for(const hole of M.HOLES){
  const pin=M.pinOf(hole),cam=M.cameraFor({x:0,y:0},pin);
  const near=M.projectPoint(cam,{x:0,y:0}),mid=M.projectPoint(cam,{x:hole.length/2,y:M.fairwayY(hole,hole.length/2)}),gp=M.projectPoint(cam,pin);
  assert.ok(near.y>520,`near ground low in frame ${hole.name} ${near.y}`);
  assert.ok(mid.y>230&&mid.y<420,`mid fairway visible ${hole.name} ${mid.y}`);
  assert.ok(gp.x>250&&gp.x<850&&gp.y>200&&gp.y<340,`flag on screen ${hole.name} ${gp.x},${gp.y}`);
  const edge=M.projectPoint(cam,{x:60,y:M.fairwayY(hole,60)+24});
  assert.ok(Math.abs(edge.x-550)>120,'fairway has visible width');
 }
 const hole=M.HOLES.find(h=>h.length===168);
 const r=M.simulateShot({hole,from:{x:0,y:0},aim:0,power:.74,timing:0,club:'wood',save:M.defaultSave(),wind:{x:0,y:0},spin:{x:0,y:0}});
 for(const pt of r.path){const cam=M.cameraFor(pt,M.pinOf(hole));const p=M.projectPoint(cam,pt,1100,640,pt.h);
  assert.ok(p&&p.y>40&&p.y<640,`flight ball on screen y=${p&&p.y}`)}
 const ui=readFileSync(new URL('../public/golf.js',import.meta.url),'utf8');
 for(const s of ['watchdog','finished','clearTimeout(watchdog)'])assert.ok(ui.includes(s),s);
});

test('regression: ball visible every shot of every hole, incl. driver apex',()=>{
 // Jonny 24 Dec: first hole good, then ball disappeared. Old chase camera sat
 // 9yd behind the ball, so a full-power driver apex projected to y=-4.
 const save=M.defaultSave();
 for(const hole of M.HOLES){
  // Tee shot with every club at max power, then follow-up shots from where
  // a skilled player actually lands, hole after hole.
  for(const club of ['driver','wood','iron','wedge']){
   const r=M.simulateShot({hole,from:{x:0,y:0},power:1.15,timing:.3,club,save,wind:{x:4,y:3},spin:{x:0,y:0}});
   for(const pt of r.path){const cam=M.flightCameraFor(pt,M.pinOf(hole));const p=M.projectPoint(cam,pt,1100,640,pt.h);
    assert.ok(p&&p.x>40&&p.x<1060&&p.y>30&&p.y<620,`${hole.name} ${club} ball on screen ${p&&Math.round(p.x)},${p&&Math.round(p.y)}`)}
  }
  let pos={x:0,y:0};
  for(let shot=0;shot<6;shot++){
   const pin=M.pinOf(hole),d=Math.hypot(pin.x-pos.x,pin.y-pos.y);
   const club=M.recommendClub(save,d,M.surfaceAt(hole,pos)==='green');
   const r=M.simulateShot({hole,from:pos,power:M.clamp(d/(M.clubStats(save,club).carry*1.1),.12,1),timing:.1,club,save,wind:{x:0,y:0},spin:{x:0,y:.4}});
   assert.ok(Number.isFinite(r.end.x)&&Number.isFinite(r.end.y),'finite landing');
   for(const pt of r.path){const cam=M.flightCameraFor(pt,pin);const p=M.projectPoint(cam,pt,1100,640,pt.h);
    assert.ok(p&&p.y>30&&p.y<620,`${hole.name} shot ${shot+1} visible`)}
   pos=r.end;if(r.holed)break;
  }
 }
 const ui=readFileSync(new URL('../public/golf.js',import.meta.url),'utf8');
 // Stale flight state must be cleared on new match / menu / home, and timers
 // from a previous hole must not fire into the next one.
 for(const s of ['resetTransient','flightCameraFor','ballTrail','matchSeq','G.id===id'])assert.ok(ui.includes(s),s);
 assert.ok((ui.match(/cancelMatch\(\)/g)||[]).length>=4,'cancel/reset on start/menu/home/card');assert.ok(ui.includes('function cancelMatch(){resetTransient();G=null}'),'cancel clears transient flight state');
});

test('first RAF timestamp before start is a finite first flight frame; end clamps',()=>{
 const hole=M.HOLES[1],r=M.simulateShot({hole,from:{x:0,y:0},club:'driver',power:1,timing:0});
 for(const elapsed of [-8.252,-1,0,1,750,1170,1500,1600,NaN]){
  const f=M.flightFrame(r,elapsed);assert.ok([f.pos.x,f.pos.y,f.pos.h].every(Number.isFinite),String(elapsed));
  if(elapsed<=0||Number.isNaN(elapsed))assert.deepEqual(f.pos,r.path[0]);
  if(elapsed>=1500){assert.ok(f.done);assert.ok(Math.hypot(f.pos.x-r.end.x,f.pos.y-r.end.y)<1e-8);}
 }
 assert.equal(M.projectPoint(M.cameraFor({x:0,y:0},{x:120,y:0}),{},1100,640),null);
 assert.equal(M.needlePosition(-8.252),0);
 assert.equal(M.needlePosition(NaN),0);
 assert.equal(M.needlePosition(575),.5);
 assert.equal(M.needlePosition(2300),0);
});

test('turn order includes both tee shots, ties alternate, and cap/holed sides never shoot again',()=>{
 const h=M.HOLES[0],ball=(x,strokes,holed=false)=>({pos:{x,y:0},strokes,holed});
 assert.equal(M.nextTurn(h,ball(0,0),ball(0,0)),'you');
 assert.equal(M.nextTurn(h,ball(0,2),ball(0,0),'you'),'rival'); // water replay
 assert.equal(M.nextTurn(h,ball(100,1),ball(100,1),'rival'),'you');
 assert.equal(M.nextTurn(h,ball(100,1),ball(100,1),'you'),'rival');
 assert.equal(M.nextTurn(h,ball(200,1),ball(100,1)),'rival');
 assert.equal(M.nextTurn(h,ball(0,8),ball(100,3)),'rival');
 assert.equal(M.nextTurn(h,ball(h.length,3,true),ball(100,3)),'rival');
 assert.equal(M.nextTurn(h,ball(h.length,3,true),ball(100,8)),null);
 assert.equal(M.holeWinner(ball(100,8),ball(h.length,8,true)),'rival');
 assert.equal(M.holeWinner(ball(h.length,4,true),ball(h.length,4,true)),'tie');
});
test('a capped ball is not a completed score; shootout does not increment original hole stats',()=>{
 const h=M.HOLES[0],s=M.defaultSave(),tour=M.TOURS[0];
 const r=M.settleMatch(s,tour,{winner:'rival',you:{strokes:8,holed:false},rival:{strokes:3,holed:true}},h);
 assert.equal(r.save.stats.best,null);assert.equal(r.save.stats.birdies,0);
 const tied=M.settleMatch(s,tour,{winner:'you',you:{strokes:3,holed:true},rival:{strokes:3,holed:true},shootout:{you:1,rival:3}},h);
 assert.equal(tied.save.stats.best,3);assert.equal(tied.save.stats.birdies,1);assert.equal(tied.save.stats.matches,1);assert.equal(tied.save.stats.closest,1);
});

test('dynamic power target follows distance, club, spin, lie and wind with actual landing and roll',()=>{
 const hole=M.HOLES[0],pin=M.pinOf(hole),save=M.defaultSave();
 const params={hole,from:{x:pin.x-65,y:pin.y},club:'wedge',save,aim:0,wind:{x:0,y:0},spin:{x:0,y:0}};
 const target=M.idealPower(params);
 assert.ok(target.available&&target.holed);
 assert.ok(M.simulateShot({...params,power:target.power,timing:0}).holed);
 const near=M.idealPower({...params,from:{x:pin.x-35,y:pin.y}});
 assert.ok(near.power<target.power-.2);
 assert.ok(M.idealPower({...params,club:'iron'}).power<target.power);
 assert.ok(M.idealPower({...params,spin:{x:0,y:1}}).power>target.power);
 assert.ok(M.idealPower({...params,wind:{x:15,y:0}}).power<target.power);
 const long=M.idealPower({...params,from:{x:0,y:0},club:'driver'});
 assert.ok(long.power<=1&&!long.holed);
 const short={...params,from:{x:pin.x-1.4,y:pin.y},club:'putter'};
 const putt=M.idealPower(short);assert.ok(putt.power<.08&&putt.holed);
 assert.ok(M.pullToShot(0,-100,.1,0,'putter').power<.08);
 const upgraded=M.normaliseSave({equipment:{shoes:3},clubs:{wedge:4},equippedClubs:{wedge:4}});
 assert.ok(M.idealPower({...params,save:upgraded}).power<target.power);
 const lie={...params,from:{x:205,y:-24},club:'iron'};
 assert.equal(M.surfaceAt(hole,lie.from),'bunker');
 const best=M.idealPower(lie);assert.ok(best.available);
 assert.equal(M.simulateShot({...lie,power:best.power,timing:0}).penalty,0);
});
test('power guide avoids water and timing target is independent of selected power',()=>{
 const hole=M.HOLES[2],params={hole,from:{x:60,y:-8},club:'iron',save:M.defaultSave(),wind:{x:0,y:0},spin:{x:0,y:0}};
 const target=M.idealPower(params);assert.ok(target.available);
 assert.equal(M.simulateShot({...params,power:target.power,timing:0}).penalty,0);
 for(const power of [.1,.5,1,1.15]){
  assert.equal(M.timingGrade((.5-.5)*2,power),'PERFECT');
  assert.equal(M.timingGrade((.539-.5)*2,power),'PERFECT');
  assert.notEqual(M.timingGrade((.541-.5)*2,power),'PERFECT');
 }
 const ui=readFileSync(new URL('../public/golf.js',import.meta.url),'utf8');
 for(const part of ['gf-power-target','gf-timing-panel','M.idealPower','needle.pos-.5','M.minShotPower(G.club)'])assert.ok(ui.includes(part),part);
});

test('regression (Sparky 27 Dec): green power zone never includes water',()=>{
 // Hawkshead 1, Lakes seed 51 wind, tee, stock driver, aim +.04: ideal
 // .951 is dry but .965 — inside the old fixed ±.015 band — is penalised.
 const hole=M.HOLES[0],params={hole,from:{x:0,y:0},club:'driver',save:M.defaultSave(),
  aim:.04,wind:{x:1.6836178397991128,y:2.228489628101457},spin:{x:0,y:0}};
 const target=M.idealPower(params);
 assert.ok(target.available);assert.ok(Math.abs(target.power-.951)<.001);
 assert.equal(M.simulateShot({...params,power:.965,timing:0}).penalty,1,'fixture still penalised');
 assert.ok(target.zoneLo<=target.power&&target.power<=target.zoneHi,'zone contains the optimum');
 assert.ok(.965>target.zoneHi,'penalised power is outside the green zone');
 assert.ok(target.zoneHi-target.zoneLo<2*M.POWER_ZONE,'zone shrank at the hazard boundary');
 for(let p=target.zoneLo;p<=target.zoneHi+1e-9;p+=.0001)
  assert.equal(M.simulateShot({...params,power:p,timing:0}).penalty,0,`zone power ${p} must be safe`);
 // Zone stays within min/max power and is penalty-free across holes/lies.
 const save=M.defaultSave();
 for(const h of M.HOLES)for(let x=0;x<=h.length;x+=68)for(const aim of [-.08,0,.08]){
  const from={x,y:0};if(M.surfaceAt(h,from)==='water')continue;
  const d=Math.hypot(M.pinOf(h).x-x,M.pinOf(h).y);
  const club=M.recommendClub(save,d,M.surfaceAt(h,from)==='green');
  const q={hole:h,from,club,save,aim,wind:{x:3,y:-2},spin:{x:0,y:0}};
  const t=M.idealPower(q);if(!t.available)continue;
  assert.ok(t.zoneLo>=M.minShotPower(club)-1e-9&&t.zoneHi<=M.MAX_SHOT_POWER+1e-9);
  for(let p=t.zoneLo;p<=t.zoneHi+1e-9;p+=.0005)
   assert.equal(M.simulateShot({...q,power:p,timing:0}).penalty,0,`${h.name} zone power ${p}`);
 }
 const ui=readFileSync(new URL('../public/golf.js',import.meta.url),'utf8');
 assert.ok(ui.includes('target.zoneLo')&&ui.includes('target.zoneHi'),'UI renders the safe zone bounds');
});

test('regression (Sparky 27 Dec): water penalty is never scored as holed',()=>{
 // From 2 yd past the pin the replay lie is within holing distance; the
 // old model overwrote the penalty outcome with holed/end=pin.
 const hole=M.HOLES[0],save=M.defaultSave();
 const s=M.simulateShot({hole,from:{x:344,y:18},club:'wedge',save,aim:-.35,power:.17,
  timing:0,wind:{x:0,y:0},spin:{x:0,y:0}});
 assert.equal(s.penalty,1);assert.equal(s.holed,false);
 assert.deepEqual(s.end,{x:344,y:18},'replay from the original lie, not the pin');
 assert.match(s.note,/Water/);assert.ok(s.splash&&M.surfaceAt(hole,s.splash)==='water');
 // Mutual exclusion around every pin, and a genuine holed shot still counts.
 for(const h of M.HOLES){const pin=M.pinOf(h);
  for(let dx=-6;dx<=6;dx+=3)for(let dy=-6;dy<=6;dy+=3)
   for(const club of ['wedge','putter','iron'])for(let power=.05;power<=1.15;power+=.1)
    for(const aim of [-.35,0,.35]){
     const r=M.simulateShot({hole:h,from:{x:pin.x+dx,y:pin.y+dy},club,save,aim,power,
      timing:0,wind:{x:0,y:0},spin:{x:0,y:0}});
     assert.ok(!(r.penalty&&r.holed),`${h.name} penalty+holed overlap`);
    }}
 const pin=M.pinOf(hole);
 const putt=M.idealPower({hole,from:{x:pin.x-8,y:pin.y},club:'putter',save,aim:0,wind:{x:0,y:0},spin:{x:0,y:0}});
 assert.ok(putt.holed);
 assert.equal(M.simulateShot({hole,from:{x:pin.x-8,y:pin.y},club:'putter',save,aim:0,
  power:putt.power,timing:0,wind:{x:0,y:0},spin:{x:0,y:0}}).holed,true);
});

test('clubhouse routes each destination into its own catalogue and illustrated tiers',async()=>{
 const {itemArt,tourArt}=await import('../public/golf-shop-art.mjs');
 const items=[...M.CLUB_TYPES.map(c=>c.id),...M.EQUIPMENT.map(e=>e.slot)];
 assert.equal(items.length,11);
 for(const id of items){
  const base=itemArt(id,0),max=itemArt(id,4);
  assert.match(base,/<svg viewBox="0 0 200 132"/);
  assert.match(max,/#f4c66b/);
  assert.match(base,/<path|<circle/);
  assert.notEqual(base,max);
 }
 for(const tour of M.TOURS)assert.match(tourArt(tour.id),/<svg viewBox="0 0 320 150"/);
 const ui=readFileSync(new URL('../public/golf.js',import.meta.url),'utf8');
 for(const part of ['data-menu="tours"','data-menu="clubs"','data-menu="equipment"','data-shopitem','club-detail','equipment-detail','M.buyClub','M.buyEquipment'])assert.ok(ui.includes(part),part);
});

test('3D course renderer: lazy Three.js, overlay pull-back, 2D fallback',()=>{
 const ui=readFileSync(new URL('../public/golf.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('../public/golf.css',import.meta.url),'utf8');
 const renderer=readFileSync(new URL('../public/golf-renderer.mjs',import.meta.url),'utf8');
 // Lazy-load only when a tour hole starts; menu/shop carry no WebGL weight.
 assert.ok(ui.includes("import(asset('golf-renderer.mjs'))"));
 assert.ok(ui.includes("if(id==='play')ensure3d()"));
 assert.ok(ui.includes('gf-gl')&&ui.includes('gf-2d')&&ui.includes('gl-on'));
 assert.ok(css.includes('.gf-stage.gl-on .gf-2d{background:transparent}'));
 // Pull-back interaction unchanged on the overlay canvas.
 for(const s of ['PULL BACK ON THE BALL','pullToShot','BALL_SCREEN','drawOverlay3d'])assert.ok(ui.includes(s),s);
 // WebGL failure/context loss returns to the original 2D draw.
 assert.ok(ui.includes("renderer3dState='failed'"));
 assert.ok(renderer.includes('webglcontextlost'));
 // Reuses the local bowling vendor bundle; no remote assets.
 assert.ok(renderer.includes("from './bowling-vendor/three.module.min.js'"));
 assert.ok(!/https?:\/\//.test(renderer),'no remote assets');
 // Course features Jonny asked for: fairway/green/hazards/trees/water/flag,
 // guide + landing ring, chase camera, mobile pixel-ratio cap, shadows.
 for(const s of ['ribbon','flatEllipse','waterRings','InstancedMesh','flag','guide','landRing',
   'ballTrail','ACESFilmicToneMapping','PCFSoftShadowMap','Math.min(window.devicePixelRatio||1,1.5)'])
  assert.ok(renderer.includes(s),s);
});

test('regression: water penalty flight ends at the splash, never rolls back to the tee',()=>{
 const save=M.defaultSave(),hole=M.HOLES[0];
 // Retest repro: Hawkshead 1, tee, driver, power 1.0, timing 0.2.
 const r=M.simulateShot({hole,from:{x:0,y:0},power:1,timing:.2,club:'driver',save,wind:{x:0,y:0},spin:{x:0,y:0}});
 assert.equal(r.penalty,1);
 assert.deepEqual(r.end,{x:0,y:0},'replay spot unchanged');
 assert.ok(r.splash&&M.surfaceAt(hole,r.splash)==='water','splash point is in the water');
 let prevDist=-1;
 for(let t=1170;t<=1500;t+=10){
  const f=M.flightFrame(r,t),d=Math.hypot(f.pos.x,f.pos.y);
  assert.ok(d>=prevDist-.001,`ball must not travel back toward tee at ${t}ms`);
  prevDist=d;
 }
 const last=M.flightFrame(r,1500);
 assert.ok(last.done);
 assert.ok(Math.hypot(last.pos.x-r.splash.x,last.pos.y-r.splash.y)<.001,'animation ends at splash, not tee');
 assert.ok(last.pos.h<0,'ball sinks at the splash');
 // Landing straight in water: splash is the landing spot, ball stays there.
 const shore=M.HOLES[2];
 const wet=M.simulateShot({hole:shore,from:{x:60,y:-8},power:.35,timing:0,club:'iron',save,wind:{x:0,y:0},spin:{x:0,y:0}});
 assert.equal(wet.penalty,1);assert.equal(wet.landSurface,'water');
 assert.deepEqual(wet.splash,wet.land);
 for(let t=1170;t<=1500;t+=30){
  const f=M.flightFrame(wet,t);
  assert.ok(Math.hypot(f.pos.x-wet.land.x,f.pos.y-wet.land.y)<.001,'no rollback from a water landing');
 }
 // Non-penalty shots still roll land -> end exactly as before.
 const dry=M.simulateShot({hole,from:{x:0,y:0},power:.9,timing:0,club:'driver',save,wind:{x:0,y:0},spin:{x:0,y:0}});
 assert.equal(dry.penalty,0);assert.equal(dry.splash,null);
 const endFrame=M.flightFrame(dry,1500);
 assert.ok(Math.hypot(endFrame.pos.x-dry.end.x,endFrame.pos.y-dry.end.y)<1e-8);
});

test('regression: 3D chase camera keeps the ball in frame through landing',()=>{
 // Geometry replication of golf-renderer: PerspectiveCamera(52, 1100/640),
 // aiming camera settled behind the ball, trail-derived shot direction.
 const W=(p,h=0)=>({x:p.y,y:h,z:-p.x});
 const tanV=Math.tan(52*Math.PI/360),tanH=tanV*(1100/640);
 const project=(cam,look,ball)=>{
  const f={x:look.x-cam.x,y:look.y-cam.y,z:look.z-cam.z},fl=Math.hypot(f.x,f.y,f.z);
  const fwd={x:f.x/fl,y:f.y/fl,z:f.z/fl};
  const r={x:-fwd.z,y:0,z:fwd.x},rl=Math.hypot(r.x,r.z)||1; // cross(fwd, up)
  const right={x:r.x/rl,y:0,z:r.z/rl};
  const up={x:right.y*fwd.z-right.z*fwd.y,y:right.z*fwd.x-right.x*fwd.z,z:right.x*fwd.y-right.y*fwd.x};
  const v={x:ball.x-cam.x,y:ball.y-cam.y,z:ball.z-cam.z};
  const z=v.x*fwd.x+v.y*fwd.y+v.z*fwd.z;
  if(z<=.1)return null;
  return{x:(v.x*right.x+v.y*right.y+v.z*right.z)/(z*tanH),
         y:(v.x*up.x+v.y*up.y+v.z*up.z)/(z*tanV),depth:z};
 };
 const simulate=(result,hole,from,fps)=>{
  const pin=M.pinOf(hole),a=Math.atan2(pin.y-from.y,pin.x-from.x);
  const fwd={x:Math.sin(a),z:-Math.cos(a)},focusW=W(from,0);
  let cam={x:focusW.x-fwd.x*13.5,y:4.9,z:focusW.z-fwd.z*13.5};
  let look={x:focusW.x+fwd.x*58,y:1.1,z:focusW.z+fwd.z*58};
  let chase=null;const trail=[];let out=0,maxAbsY=0;
  for(let t=0;t<=1500;t+=1000/fps){
   const vb=M.flightFrame(result,t).pos;
   trail.push({...vb});if(trail.length>26)trail.shift();
   const h=(vb.h||0)*.55,ballW=W(vb,h+.36),origin=trail[0];
   const dir=origin&&Math.hypot(vb.x-origin.x,vb.y-origin.y)>3
     ?{x:vb.y-origin.y,z:-(vb.x-origin.x)}:{x:Math.sin(a),z:-Math.cos(a)};
   chase=M.chaseCameraStep(chase,{ball:ballW,dir,height:Math.max(0,h),dt:1/fps,cam,look});
   cam=chase.cam;look=chase.look;
   const p=project(cam,look,ballW);
   if(!p||Math.abs(p.x)>1||Math.abs(p.y)>1)out++;
   else maxAbsY=Math.max(maxAbsY,Math.abs(p.y));
  }
  return{out,maxAbsY};
 };
 const save=M.defaultSave();let shots=0;
 // 288 tee shots: 6 holes x 4 clubs x 4 powers x 3 timings (retest shape).
 for(const hole of M.HOLES)for(const club of ['driver','wood','iron','wedge'])
  for(const power of [.65,.85,1,1.1])for(const timing of [-.35,0,.35]){
   const from={x:0,y:0};
   const result=M.simulateShot({hole,from,power,timing,club,save,wind:{x:3,y:-2},spin:{x:0,y:0}});
   for(const fps of [30,60]){
    const r=simulate(result,hole,from,fps);
    assert.equal(r.out,0,`${hole.name} ${club} p${power} t${timing} @${fps}fps ball lost`);
    assert.ok(r.maxAbsY<.85,'ball keeps vertical margin');
   }
   shots++;
  }
 assert.equal(shots,288);
 // Overshooting the pin must not flip the camera through the ball.
 const shore=M.HOLES[2];
 const over=M.simulateShot({hole:shore,from:{x:0,y:0},power:1.1,timing:0,club:'driver',save,wind:{x:0,y:0},spin:{x:0,y:0}});
 assert.equal(simulate(over,shore,{x:0,y:0},60).out,0);
 const renderer=readFileSync(new URL('../public/golf-renderer.mjs',import.meta.url),'utf8');
 assert.ok(renderer.includes("import {chaseCameraStep} from './golf-model.mjs'"));
 assert.ok(renderer.includes('chaseCameraStep(this.chase'));
});

test('regression: water penalty cannot push strokes past the cap',()=>{
 assert.equal(M.nextStrokes(0,0),1);
 assert.equal(M.nextStrokes(0,1),2);
 assert.equal(M.nextStrokes(6,1),8);
 assert.equal(M.nextStrokes(7,0),8);
 assert.equal(M.nextStrokes(7,1),8,'7th stroke + water penalty caps at 8, never 9');
 const save=M.defaultSave();
 for(let i=0;i<500;i++){
  const policy=i%2?skilled(save):()=>({club:'driver',aim:.1,power:1.1,timing:.5,spin:{x:0,y:0}});
  const r=M.playHole({hole:M.HOLES[i%6],tour:M.TOURS[i%4],seed:i*17+5,playerPolicy:policy,save});
  assert.ok(r.you.strokes<=M.STROKE_CAP&&r.rival.strokes<=M.STROKE_CAP,
   `strokes capped (${r.you.strokes} vs ${r.rival.strokes})`);
 }
 const ui=readFileSync(new URL('../public/golf.js',import.meta.url),'utf8');
 assert.ok(ui.includes('M.nextStrokes(side.strokes,shot.penalty)'),'UI applyShot uses capped strokes');
});

test('short landscape match has viewport-fit course and independent controls, not scrollable portrait stack', () => {
 const ui=readFileSync(new URL('../public/golf.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('../public/golf.css',import.meta.url),'utf8');
 assert.match(ui,/<div class="gf-course"><div class="gf-stage">/);
 assert.match(ui,/<div class="gf-side"><div class="gf-power-label">/);
 assert.match(css,/\.gf-course,\.gf-side\{display:contents\}/);
 const short=css.slice(css.indexOf('/* On a short landscape phone'));
 assert.match(short,/@media\(orientation:landscape\) and \(max-height:600px\)/);
 assert.match(short,/#golf:not\(\.hide\):has\(\.gf-play:not\(\[hidden\]\)\)/);
 assert.match(short,/height:100dvh;min-height:0/);
 assert.match(short,/grid-area:3\/1;display:grid;place-items:center/);
 assert.match(short,/grid-area:2\/2\/5\/3;display:flex/);
 assert.match(short,/width:min\(100cqw,calc\(100cqh \* 1\.71875\)\);aspect-ratio:1100 \/ 640/);
 assert.match(short,/\.gf-timing-panel\[hidden\]\{display:block;visibility:hidden;pointer-events:none\}/);
 assert.match(ui,/observer\.observe\(canvas\)/);
 assert.match(ui,/if\(G&&!panel\.classList\.contains\('hide'\)&&!\$\('\.gf-play'\)\.hidden\)safeDraw\(\)/);
});
