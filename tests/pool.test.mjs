import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../public/pool-model.mjs';

let seed = 987654;
const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

// Frame with only the listed balls on the table, groups assigned.
function frameWith(ids, groups = ['solid', 'stripe']) {
  const s = M.newFrame(0);
  s.open = false; s.groups = groups; s.breakShot = false;
  s.balls = s.balls.map(b => ({ ...b, potted: !ids.includes(b.id), vx: 0, vy: 0 }));
  return s;
}
const place = (s, id, x, y) => Object.assign(M.ball(s, id), { x, y });

test('rack is legal: 16 balls, 8 in the middle, corners split', () => {
  const balls = M.rackBalls();
  assert.equal(balls.length, 16);
  assert.equal(new Set(balls.map(b => b.id)).size, 16);
  const eight = balls.find(b => b.id === 8);
  const racked = balls.filter(b => b.id !== 0);
  assert.ok(Math.abs(eight.y - 250) < 1, '8 centred');
  const backRow = racked.filter(b => b.x > eight.x + 40);
  assert.equal(backRow.length, 5);
  const corners = [backRow.reduce((a, b) => a.y < b.y ? a : b), backRow.reduce((a, b) => a.y > b.y ? a : b)];
  assert.notEqual(M.groupOf(corners[0].id), M.groupOf(corners[1].id));
  // No overlaps.
  for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++)
    assert.ok(Math.hypot(balls[i].x - balls[j].x, balls[i].y - balls[j].y) >= M.TABLE.ballR * 2 - 1);
});

test('guide line points at the ghost ball and the shot pots where it previewed', () => {
  const s = frameWith([0, 1, 8]);
  place(s, 0, 200, 250); place(s, 1, 700, 250);
  const g = M.aimGuide(s, 1, 2); // top-right pocket
  assert.equal(g.feasible, true);
  const r = M.simulateShot(s, { angle: g.angle, power: .45, spin: { x: 0, y: 0 } });
  assert.deepEqual(r.potted, [1]);
  assert.equal(r.firstContact, 1);
  const applied = M.applyShot(s, r);
  assert.equal(applied.foul, false);
  assert.equal(applied.state.turn, 0, 'legal pot shoots again');
  // Deterministic: same shot, same outcome, bit for bit.
  const r2 = M.simulateShot(s, { angle: g.angle, power: .45, spin: { x: 0, y: 0 } });
  assert.deepEqual(r2.balls, r.balls);
});

test('physics: cushions bounce, balls stop, nothing leaves the table', () => {
  const s = frameWith([0, 1, 8]);
  place(s, 0, 500, 250); place(s, 1, 120, 90);
  const r = M.simulateShot(s, { angle: Math.PI, power: .8, spin: { x: 0, y: 0 } });
  assert.ok(r.events.some(e => e.type === 'rail'));
  for (const b of r.balls) {
    if (b.potted) continue;
    assert.ok(b.x >= M.TABLE.ballR - .01 && b.x <= M.TABLE.w - M.TABLE.ballR + .01, `x ${b.x}`);
    assert.ok(b.y >= M.TABLE.ballR - .01 && b.y <= M.TABLE.h - M.TABLE.ballR + .01, `y ${b.y}`);
    assert.equal(b.vx, 0); assert.equal(b.vy, 0);
  }
  assert.ok(r.frames.length > 10, 'animation frames recorded');
});

test('spin changes the cue ball: follow runs on, draw pulls back', () => {
  const setup = () => { const s = frameWith([0, 1, 8]); place(s, 0, 300, 250); place(s, 1, 520, 250); return s; };
  const plain = M.simulateShot(setup(), { angle: 0, power: .4, spin: { x: 0, y: 0 } });
  const follow = M.simulateShot(setup(), { angle: 0, power: .4, spin: { x: 0, y: 1 } });
  const draw = M.simulateShot(setup(), { angle: 0, power: .4, spin: { x: 0, y: -1 } });
  const cueX = r => r.balls.find(b => b.id === 0).x;
  assert.ok(cueX(follow) > cueX(plain) + 20, `follow ${cueX(follow)} vs plain ${cueX(plain)}`);
  assert.ok(cueX(draw) < cueX(plain) - 20, `draw ${cueX(draw)} vs plain ${cueX(plain)}`);
});

test('rules: group assignment, fouls, ball in hand, black early/late', () => {
  // First legal pot after the break assigns groups.
  let s = M.newFrame(0); s.breakShot = false;
  s.balls = s.balls.map(b => ({ ...b, potted: ![0, 3, 11, 8].includes(b.id) }));
  place(s, 0, 200, 250); place(s, 3, 700, 250); place(s, 11, 850, 90); place(s, 8, 150, 90);
  let g = M.aimGuide(s, 3, 5);
  let applied = M.applyShot(s, M.simulateShot(s, { angle: g.angle, power: .45, spin: { x: 0, y: 0 } }));
  assert.equal(applied.assigned, 'solid');
  assert.deepEqual(applied.state.groups, ['solid', 'stripe']);
  assert.equal(applied.state.turn, 0);

  // Wrong ball first is a foul with ball in hand.
  s = frameWith([0, 1, 9, 8]); place(s, 0, 200, 250); place(s, 9, 500, 250); place(s, 1, 800, 120);
  applied = M.applyShot(s, M.simulateShot(s, { angle: 0, power: .4, spin: { x: 0, y: 0 } }));
  assert.equal(applied.foul, true);
  assert.equal(applied.state.turn, 1);
  assert.equal(applied.state.ballInHand, true);

  // No contact at all is a foul.
  s = frameWith([0, 1, 8]); place(s, 0, 500, 250); place(s, 1, 900, 90);
  applied = M.applyShot(s, M.simulateShot(s, { angle: Math.PI / 2, power: .3, spin: { x: 0, y: 0 } }));
  assert.equal(applied.foul, true);
  assert.ok(applied.fouls.some(f => /No ball/.test(f)));

  // Black early loses; black after clearing wins.
  s = frameWith([0, 1, 8]); place(s, 0, 200, 250); place(s, 8, 700, 250); place(s, 1, 850, 90);
  g = M.aimGuide(s, 8, 5);
  applied = M.applyShot(s, M.simulateShot(s, { angle: g.angle, power: .45, spin: { x: 0, y: 0 } }));
  assert.equal(applied.state.winner, 1, 'black early loses the frame');
  s = frameWith([0, 8]); place(s, 0, 200, 250); place(s, 8, 700, 250);
  g = M.aimGuide(s, 8, 5);
  applied = M.applyShot(s, M.simulateShot(s, { angle: g.angle, power: .45, spin: { x: 0, y: 0 } }));
  assert.equal(applied.state.winner, 0, 'black last wins');
});

test('legal targets: open table, own group, then black', () => {
  const s = M.newFrame(0);
  assert.equal(M.legalTargets(s, 0).length, 14);
  assert.ok(!M.legalTargets(s, 0).includes(8));
  const s2 = frameWith([0, 2, 10, 8]);
  assert.deepEqual(M.legalTargets(s2, 0), [2]);
  assert.deepEqual(M.legalTargets(s2, 1), [10]);
  const s3 = frameWith([0, 10, 8]);
  assert.deepEqual(M.legalTargets(s3, 0), [8]);
});

test('AI pots more as skill rises and frames finish', () => {
  const rates = {};
  for (const skill of [.32, .95]) {
    let pots = 0, shots = 0, finished = 0;
    for (let f = 0; f < 10; f++) {
      let fr = M.newFrame(0);
      for (let i = 0; i < 90 && fr.winner === null; i++) {
        if (fr.ballInHand) {
          const cue = M.ball(fr, 0);
          cue.x = 250; cue.y = 250; cue.potted = false; fr.ballInHand = false;
        }
        const shot = M.chooseAiShot(fr, fr.turn, skill, rng);
        const applied = M.applyShot(fr, M.simulateShot(fr, shot));
        pots += applied.potted.length; shots++;
        fr = applied.state;
      }
      if (fr.winner !== null) finished++;
    }
    rates[skill] = pots / shots;
    assert.ok(finished >= 7, `skill ${skill}: ${finished}/10 frames finished`);
  }
  assert.ok(rates[.95] > rates[.32] + .08, `pot rates ${JSON.stringify(rates)}`);
});

test('ball-in-hand placement validation', () => {
  const s = frameWith([0, 1, 8]); place(s, 1, 500, 250);
  assert.equal(M.validCuePlacement(s, 250, 250), true);
  assert.equal(M.validCuePlacement(s, 500, 250), false, 'on top of a ball');
  assert.equal(M.validCuePlacement(s, 4, 250), false, 'in the cushion');
  assert.equal(M.validCuePlacement(s, 500, 10), false, 'in a pocket');
});

test('save normalisation is defensive', () => {
  assert.deepEqual(M.normaliseSave(null), {
    unlocked: 0, champion: false, coins: 0, ownedCues: ['club'], equippedCue: 'club',
    smashBest: { score: 0, ballsPotted: 0, coins: 0 },
    stats: { matches: 0, wins: 0, framesWon: 0, ballsPotted: 0, bestClearance: 0, smashRuns: 0 },
  });
  const s = M.normaliseSave({ unlocked: 99, champion: 'yes', stats: { wins: 3.7, matches: -2 } });
  assert.equal(s.unlocked, M.RIVALS.length - 1);
  assert.equal(s.champion, false);
  assert.equal(s.stats.wins, 0, 'wins capped by matches');
  assert.equal(s.stats.matches, 0);
});

test('UI wiring: home slot, shared mute, guide, spin, loader', () => {
  const ui = readFileSync(new URL('../public/pool.js', import.meta.url), 'utf8');
  const index = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const loader = readFileSync(new URL('../public/physics-v2.js', import.meta.url), 'utf8');
  assert.match(index, /id="pool-slot"/);
  assert.match(loader, /pool\.js/);
  assert.match(ui, /jd-sound-muted/);
  assert.match(ui, /legalTargets/);
  assert.match(ui, /data-spin/);
  assert.match(ui, /touch-action|pointerdown/);
  const css = readFileSync(new URL('../public/pool.css', import.meta.url), 'utf8');
  assert.match(css, /touch-action:none/);
});

test('save migration: pre-shop saves gain coins/cues, junk is sanitised', () => {
  const old = M.normaliseSave({ unlocked: 3, champion: true,
    stats: { matches: 9, wins: 7, framesWon: 12, ballsPotted: 80, bestClearance: 5 } });
  assert.equal(old.unlocked, 3);
  assert.equal(old.coins, 0);
  assert.deepEqual(old.ownedCues, ['club']);
  assert.equal(old.equippedCue, 'club');
  assert.equal(old.stats.ballsPotted, 80, 'existing progress preserved');
  const junk = M.normaliseSave({ coins: -50, ownedCues: ['nope', 'carbon', 'carbon'],
    equippedCue: 'champion', smashBest: { score: 900.9 } });
  assert.equal(junk.coins, 0);
  assert.deepEqual(junk.ownedCues, ['club', 'carbon']);
  assert.equal(junk.equippedCue, 'club', 'unowned equipped cue falls back');
  assert.equal(junk.smashBest.score, 900);
});

test('cue shop: buy deducts and equips, insufficient funds change nothing', () => {
  let save = M.normaliseSave({ coins: 100 });
  let r = M.buyCue(save, 'maple');
  assert.equal(r.ok, false);
  assert.equal(r.save.coins, 100);
  assert.deepEqual(r.save.ownedCues, ['club']);
  save = M.normaliseSave({ coins: 500 });
  r = M.buyCue(save, 'maple');
  assert.equal(r.ok, true);
  assert.equal(r.save.coins, 350);
  assert.equal(r.save.equippedCue, 'maple');
  assert.equal(M.buyCue(r.save, 'maple').ok, false, 'no double-buy');
  const back = M.equipCue(r.save, 'club');
  assert.equal(back.ok, true);
  assert.equal(back.save.equippedCue, 'club');
  assert.equal(M.equipCue(back.save, 'champion').ok, false, 'cannot equip unowned');
});

test('cue perks: guide/spin/power/steady/luck/coins all scale up the shop', () => {
  for (let i = 1; i < M.CUES.length; i++) {
    const a = M.CUES[i - 1], b = M.CUES[i];
    assert.ok(b.cost > a.cost);
    assert.ok(b.guide >= a.guide && b.spin >= a.spin && b.power >= a.power);
    assert.ok(b.steady >= a.steady && b.luck >= a.luck && b.coinBonus >= a.coinBonus);
  }
  const gold = M.cueById('champion');
  const shot = M.applyCuePerks({ angle: 0, power: .8, spin: { x: 1, y: -1 } }, gold);
  assert.ok(shot.power > .8 && shot.power <= 1.2);
  assert.ok(shot.spin.x > 1 && shot.spin.y < -1, 'spin amplified');
  assert.equal(shot.pocketBonus, 4);
  assert.ok(M.fineAimStep(gold) < M.fineAimStep(M.CUES[0]), 'steadier fine aim');
  assert.equal(M.withCoinBonus(100, gold), 115);
  // Luck widens pockets for object balls only — never cue ball or black.
  const setup = () => { const f = frameWith([0, 1, 8]); place(f, 0, 300, 25); place(f, 1, 900, 400); return f; };
  const lucky = M.simulateShot(setup(), { angle: 0, power: .15, spin: { x: 0, y: 0 }, pocketBonus: 6 });
  assert.ok(!lucky.potted.includes(0), 'luck never drops the cue ball');
});

test('smash prize: combos, black jackpot, cue penalty, rack clear, tiers', () => {
  const table = pottedIds => M.rackBalls().map(b => ({ ...b, potted: pottedIds.includes(b.id) }));
  let run = M.newSmash();
  assert.equal(run.timeLeft, 60);
  let r = M.applySmashShot(run, { potted: [1, 2], balls: table([1, 2]) });
  assert.equal(r.delta, 200);
  assert.equal(r.run.combo, 1);
  r = M.applySmashShot(r.run, { potted: [8], balls: table([1, 2, 8]) });
  assert.equal(r.delta, 625, 'black 500 with combo multiplier');
  assert.equal(r.run.bestCombo, 2);
  r = M.applySmashShot(r.run, { potted: [0], balls: table([1, 2, 8]) });
  assert.equal(r.delta, -150);
  assert.equal(r.run.combo, 0);
  assert.ok(r.run.score >= 0);
  const all = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15];
  r = M.applySmashShot(r.run, { potted: [15], balls: table(all) });
  assert.equal(r.cleared, true);
  assert.equal(r.run.timeLeft, 70, 'clear adds 10 seconds');
  assert.equal(M.smashPrize(0).name, 'Participation');
  assert.equal(M.smashPrize(500).name, 'Bronze');
  assert.equal(M.smashPrize(2199).name, 'Silver');
  assert.equal(M.smashPrize(99999).name, 'JACKPOT');
  assert.ok(M.smashPrize(0).coins > 0, 'every run earns something');
});

test('economy balance: every cue earnable by playing, no paywall grind', () => {
  // A modest session: a few Smash runs at Silver/Gold plus frame wins
  // against mid rivals must afford the first paid cue quickly.
  const session = M.smashPrize(1200).coins * 2 + M.coinsForFrame(2, true) * 2;
  assert.ok(session >= M.cueById('maple').cost, `session ${session} affords Maple Pro`);
  // The full shop costs less than a realistic ladder climb: winning every
  // match once (frames + match bonuses) plus ten Gold Smash runs.
  const ladder = M.RIVALS.reduce((sum, r, i) =>
    sum + r.frames * M.coinsForFrame(i, true) + M.coinsForMatch(i, true), 0);
  const shopTotal = M.CUES.reduce((sum, c) => sum + c.cost, 0);
  assert.ok(ladder + M.smashPrize(2200).coins * 10 >= shopTotal,
    `ladder ${ladder} + smash vs shop ${shopTotal}`);
  // Even losing pays something, so progress never fully stalls.
  assert.ok(M.coinsForFrame(0, false) > 0 && M.coinsForMatch(0, false) > 0);
});

test('UI wiring: smash mode, cue shop, coins, equipped cue perks', () => {
  const ui = readFileSync(new URL('../public/pool.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../public/pool.css', import.meta.url), 'utf8');
  assert.match(ui, /data-smash/);
  assert.match(ui, /SMASH PRIZE/);
  assert.match(ui, /data-buy-cue/);
  assert.match(ui, /data-equip-cue/);
  assert.match(ui, /applyCuePerks/);
  assert.match(ui, /coinsForFrame/);
  assert.match(ui, /smashPrize/);
  assert.match(css, /\.pl-cue-card/);
  assert.match(css, /\.pl-mode-card/);
});

test('visible cushion nose matches all four collision planes, pocket openings use model radius', () => {
  const ui = readFileSync(new URL('../public/pool.js', import.meta.url), 'utf8');
  assert.match(ui, /right=OX\+M\.TABLE\.w,bottom=OY\+M\.TABLE\.h/);
  assert.match(ui, /fillRect\(left,top,M\.TABLE\.w,M\.TABLE\.h\)/);
  assert.match(ui, /drawRail\(\[left,top\],\[right,top\]/);
  assert.match(ui, /drawRail\(\[left,bottom\],\[right,bottom\]/);
  assert.match(ui, /drawRail\(\[left,top\],\[left,bottom\]/);
  assert.match(ui, /drawRail\(\[right,top\],\[right,bottom\]/);
  assert.match(ui, /arc\(OX\+p\.x,OY\+p\.y,p\.r,0,7\)/);
  const {w,h,ballR:r}=M.TABLE;
  for (const [x,y,angle,axis,expected] of [
    [r+.2,250,Math.PI,'x',r], [w-r-.2,250,0,'x',w-r],
    [250,r+.2,-Math.PI/2,'y',r], [250,h-r-.2,Math.PI/2,'y',h-r]
  ]) {
    const s=frameWith([0]);place(s,0,x,y);
    const shot=M.simulateShot(s,{angle,power:.2});
    assert.ok(shot.events.some(e=>e.type==='rail'&&e.id===0&&e.step===0));
    assert.equal(shot.frames[0].find(b=>b.id===0)[axis],expected);
    assert.equal(shot.potted.length,0);
  }
});

test('all six model pocket openings capture centred entry; solid rail beside side pocket rebounds', () => {
  for (const p of M.POCKETS) {
    const s=frameWith([0]);place(s,0,500,250);
    const r=M.simulateShot(s,{angle:Math.atan2(p.y-250,p.x-500),power:.7});
    assert.ok(r.potted.includes(0), 'pocket '+JSON.stringify(p));
    assert.equal(r.events[0].type,'pot','centred entry must not bounce first');
  }
  const s=frameWith([0]);place(s,0,545,60);
  const shot=M.simulateShot(s,{angle:-Math.PI/2,power:.2});
  assert.equal(shot.potted.length,0);
  assert.ok(shot.events.some(e=>e.type==='rail'));
});

test('pool match layout constrains canvas in both orientations without changing menu flow', () => {
  const css=readFileSync(new URL('../public/pool.css',import.meta.url),'utf8');
  const ui=readFileSync(new URL('../public/pool.js',import.meta.url),'utf8');
  assert.match(ui, /class="pl-table"><div class="pl-stage"><canvas width="1080" height="580"/);
  assert.match(css, /#pool:not\(\.hide\):has\(\.pl-play:not\(\[hidden\]\)\)/);
  assert.match(css, /height:100dvh/);
  assert.match(css, /width:min\(100cqw,calc\(100cqh \* 1080 \/ 580\)\)/);
  assert.match(css, /aspect-ratio:1080 \/ 580/);
  assert.match(css, /grid-area:2\/2\/5\/3/);
});

test('precision low power produces a true soft roll, not the old minimum-speed hit',()=>{
 const s=frameWith([0]);place(s,0,500,250);
 const zero=M.simulateShot(s,{angle:0,power:0});
 const soft=M.simulateShot(s,{angle:0,power:.01});
 const medium=M.simulateShot(s,{angle:0,power:.05});
 assert.equal(M.ball(zero,0).x,500);
 assert.ok(M.ball(soft,0).x-500>1&&M.ball(soft,0).x-500<10);
 assert.ok(M.ball(medium,0).x-M.ball(soft,0).x>40);
});

test('glancing pocket jaw deflects while adjacent solid rail stays straight',()=>{
 const jaw=frameWith([0]);place(jaw,0,530,65);
 const normal=frameWith([0]);place(normal,0,545,65);
 const r=M.simulateShot(jaw,{angle:-Math.PI/2,power:.4});
 const n=M.simulateShot(normal,{angle:-Math.PI/2,power:.4});
 assert.equal(r.events[0].jaw,true);assert.equal(n.events[0].jaw,false);
 assert.equal(r.potted.length,0);assert.equal(n.potted.length,0);
 assert.ok(Math.abs(M.ball(r,0).x-530)>20);assert.equal(M.ball(n,0).x,545);
});

test('preview follows actual cushion bank, contact position and cue perks',()=>{
 const s=frameWith([0,1]);place(s,0,200,250);place(s,1,700,250);
 const shot=M.applyCuePerks({angle:Math.atan2(-472,500)-.025,power:.8,spin:{x:0,y:0}},M.cueById('club'));
 const result=M.simulateShot(s,shot),guide=M.shotPreview(s,shot);
 const click=result.events.find(e=>e.type==='click');
 assert.equal(guide.hit,1);assert.equal(guide.bank,true);
 assert.deepEqual(guide.contact,{x:click.ax,y:click.ay});
 assert.deepEqual(guide.incoming.at(-1),guide.contact);
 assert.ok(guide.incoming.some(p=>p.y<19));
 assert.deepEqual(guide.predictedPots,result.potted);
 assert.ok(guide.target.length>1);assert.ok(guide.cueAfter.length>1);
 const short=M.shotPreview(s,{...shot,power:.01});assert.equal(short.hit,null);
});

test('premium UI limits strike to pull gesture or explicit shoot; actual simulation used for guide',()=>{
 const ui=readFileSync(new URL('../public/pool.js',import.meta.url),'utf8');
 assert.match(ui,/mode:'pull'/);assert.match(ui,/mode:'aim'/);
 assert.match(ui,/d\.mode==='pull'/);assert.match(ui,/d\.charge>=\.035\)shoot/);
 assert.match(ui,/M\.shotPreview\(f,M\.applyCuePerks/);
 assert.match(ui,/replayCamera/);assert.match(ui,/rollPose/);
 assert.match(ui,/epoch!==shotEpoch/);assert.match(ui,/prefers-reduced-motion/);
});

test('AI can omit animation data with exactly the same physics outcome',()=>{
 const s=M.newFrame();const shot={angle:0,power:.85,spin:{x:.1,y:.25}};
 const normal=M.simulateShot(s,shot),fast=M.simulateShot(s,shot,{recordFrames:false});
 assert.deepEqual(fast,{...normal,frames:[]});
});
