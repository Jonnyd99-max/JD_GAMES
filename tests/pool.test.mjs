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
    unlocked: 0, champion: false,
    stats: { matches: 0, wins: 0, framesWon: 0, ballsPotted: 0, bestClearance: 0 },
  });
  const s = M.normaliseSave({ unlocked: 99, champion: 'yes', stats: { wins: 3.7, matches: -2 } });
  assert.equal(s.unlocked, M.RIVALS.length - 1);
  assert.equal(s.champion, false);
  assert.equal(s.stats.wins, 3);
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
