import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../public/darts-model.mjs';

const dart = label => {
  const p = M.targetPoint(label);
  return M.scoreAt(p.x, p.y);
};
let seed = 12345;
const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

test('board geometry scores segments, rings and bull correctly', () => {
  assert.equal(dart('T20').label, 'T20');
  assert.equal(dart('T20').score, 60);
  assert.equal(dart('D16').score, 32);
  assert.equal(dart('D16').isDouble, true);
  assert.equal(dart('5').label, '5');   // left of 20
  assert.equal(dart('1').label, '1');   // right of 20
  assert.equal(dart('3').label, '3');   // bottom
  assert.equal(M.scoreAt(0, 0).score, 50);
  assert.equal(M.scoreAt(0, 0).isDouble, true);
  assert.equal(M.scoreAt(0, 0.09).score, 25);
  assert.equal(M.scoreAt(1.2, 0).label, 'MISS');
  assert.equal(M.scoreAt(0, -0.59).label, 'T3');
});

test('double-out and bust rules', () => {
  assert.deepEqual(M.applyVisit(40, [dart('D20')]), { remaining: 0, bust: false, checkout: true, used: 1 });
  assert.equal(M.applyVisit(40, [dart('20'), dart('20')]).bust, true); // 0 without a double
  assert.equal(M.applyVisit(41, [dart('T20')]).bust, true);            // below zero
  assert.equal(M.applyVisit(41, [dart('20'), dart('20')]).bust, true); // leaves 1
  const bust = M.applyVisit(100, [dart('T20'), dart('T20')]);
  assert.equal(bust.bust, true);
  assert.equal(bust.remaining, 100); // whole visit reverts
  assert.equal(M.applyVisit(50, [dart('BULL')]).checkout, true);
  assert.equal(M.applyVisit(170, [dart('T20'), dart('T20'), dart('BULL')]).checkout, true);
});

test('checkout routes are valid and bogey numbers have none', () => {
  for (let rem = 2; rem <= 170; rem++) {
    const route = M.checkoutRoute(rem, 3);
    if (M.BOGEY.includes(rem)) { assert.equal(route, null, `${rem} bogey`); continue; }
    assert.ok(route, `${rem} has a route`);
    const darts = route.map(dart);
    assert.equal(M.applyVisit(rem, darts).checkout, true, `${rem}: ${route}`);
  }
  assert.deepEqual(M.checkoutRoute(170), ['T20', 'T20', 'BULL']);
  assert.deepEqual(M.checkoutRoute(40), ['D20']);
  assert.deepEqual(M.checkoutRoute(32), ['D16']);
  assert.equal(M.checkoutRoute(100, 1), null);
  assert.equal(M.checkoutRoute(171), null);
});

test('aim label follows checkout then setup then treble 20', () => {
  assert.equal(M.aimLabel(501), 'T20');
  assert.equal(M.aimLabel(170), 'T20');
  assert.equal(M.aimLabel(40), 'D20');
  assert.equal(M.aimLabel(50), 'BULL');
});

test('swipe mapping is monotonic and sweet spot is tight', () => {
  const a = M.swipeToShot(0, 165, 200);
  assert.ok(Math.abs(a.x) < 0.01 && Math.abs(a.y) < 0.01);
  assert.ok(M.swipeToShot(80, 165, 200).x > a.x);
  assert.ok(M.swipeToShot(0, 300, 200).y > a.y);
  const smooth = M.swipeToShot(0, 255, 300); // ~0.85 px/ms
  assert.equal(smooth.sweet, true);
  assert.ok(smooth.sigma <= 0.012);
  const wild = M.swipeToShot(0, 400, 120);
  assert.equal(wild.sweet, false);
  assert.ok(wild.sigma > smooth.sigma * 3);
  // Preview honesty: smooth swipe at T20 height lands T20 almost always.
  const shot = M.swipeToShot(0, 165 + M.targetPoint('T20').y * 150, 300);
  let t20 = 0;
  for (let i = 0; i < 2000; i++) if (M.throwAt(shot, shot.sigma, rng).label === 'T20') t20++;
  assert.ok(t20 / 2000 > 0.9, `T20 rate ${t20 / 2000}`);
});

test('rival averages track advertised averages in simulation', () => {
  for (const r of M.RIVALS) {
    let pts = 0, darts = 0;
    for (let leg = 0; leg < 120; leg++) {
      let rem = 501;
      while (true) {
        const v = M.rivalVisit(rem, r.avg, rng);
        darts += v.darts.length;
        pts += v.bust ? 0 : rem - v.remaining;
        rem = v.remaining;
        if (v.checkout) break;
      }
    }
    const avg = pts / darts * 3;
    assert.ok(Math.abs(avg - r.avg) < 6, `${r.name}: advertised ${r.avg}, sim ${avg.toFixed(1)}`);
  }
});

test('match flow: legs, sets, starter alternates, match win', () => {
  const match = M.newMatch(0); // first to 2 sets
  const winLeg = player => {
    match.remaining[player] = 40;
    return M.recordVisit(match, player, [dart('D20')]);
  };
  let ev = winLeg(0);
  assert.equal(ev.legWon, true);
  assert.equal(match.legs[0], 1);
  assert.equal(match.remaining[0], 501);
  assert.equal(match.turn, 1); // starter alternates
  winLeg(0); ev = winLeg(0);
  assert.equal(ev.setWon, true);
  assert.deepEqual(match.sets, [1, 0]);
  assert.deepEqual(match.legs, [0, 0]);
  winLeg(0); winLeg(0); ev = winLeg(0);
  assert.equal(ev.matchWon, true);
  assert.equal(match.winner, 0);
});

test('bust visit scores nothing and passes the turn', () => {
  const match = M.newMatch(0);
  match.remaining[0] = 60;
  const ev = M.recordVisit(match, 0, [dart('T20'), dart('T20')]);
  assert.equal(ev.bust, true);
  assert.equal(ev.scored, 0);
  assert.equal(match.remaining[0], 60);
  assert.equal(match.turn, 1);
});

test('save normalisation clamps junk', () => {
  const s = M.normaliseSave({ unlocked: 99, champion: 'yes', stats: { darts: -3, max180: 4 } });
  assert.equal(s.unlocked, M.RIVALS.length - 1);
  assert.equal(s.champion, false);
  assert.equal(s.stats.darts, 0);
  assert.equal(s.stats.max180, 4);
  assert.equal(M.normaliseSave(null).unlocked, 0);
  assert.equal(M.playerAverage({ darts: 30, points: 900 }), 90);
  assert.equal(M.checkoutPct({ checkoutDarts: 10, checkouts: 4 }), 40);
});

test('UI wiring: home slot, loader, shared mute, guide', async () => {
  const fs = await import('node:fs/promises');
  const index = await fs.readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const loader = await fs.readFile(new URL('../public/physics-v2.js', import.meta.url), 'utf8');
  const ui = await fs.readFile(new URL('../public/darts-501.js', import.meta.url), 'utf8');
  assert.match(index, /id="darts-slot"/);
  assert.match(loader, /darts-501\.js/);
  assert.match(ui, /jd-sound-muted/);
  assert.match(ui, /swipeToShot/);
  assert.match(ui, /checkoutRoute/);
  assert.match(ui, /touch-action|pointerdown/);
});
