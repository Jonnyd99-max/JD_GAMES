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

test('swipe mapping is monotonic and sweet spot is a real spread, not a laser', () => {
  const a = M.swipeToShot(0, 165, 200);
  assert.ok(Math.abs(a.x) < 0.01 && Math.abs(a.y) < 0.01);
  assert.ok(M.swipeToShot(80, 165, 200).x > a.x);
  assert.ok(M.swipeToShot(0, 300, 200).y > a.y);
  const smooth = M.swipeToShot(0, 255, 300); // ~0.85 px/ms
  assert.equal(smooth.sweet, true);
  assert.ok(smooth.sigma > 0.036 && smooth.sigma <= 0.042);
  const wild = M.swipeToShot(0, 400, 120);
  assert.equal(wild.sweet, false);
  assert.ok(wild.sigma > smooth.sigma * 3);
  // A perfectly placed smooth swipe is good, not automatic: roughly
  // two T20s in three on Pro, better on Casual, worse on Elite.
  const shot = M.swipeToShot(0, 165 + M.targetPoint('T20').y * 150, 300);
  let t20 = 0;
  for (let i = 0; i < 4000; i++) if (M.throwAt(shot, shot.sigma, rng).label === 'T20') t20++;
  assert.ok(t20 / 4000 > 0.62 && t20 / 4000 < 0.85, `T20 rate ${t20 / 4000}`);
  assert.ok(M.swipeToShot(0, 255, 300, 'casual').sigma < smooth.sigma);
  assert.ok(M.swipeToShot(0, 255, 300, 'elite').sigma > smooth.sigma);
});

test('tap-aim sway grows across the visit and pressing THROW blind is no 180 machine', () => {
  const aim = M.targetPoint('T20');
  // Sway amplitude and spread increase dart by dart on every difficulty.
  for (const diff of ['casual', 'pro', 'elite']) {
    const amps = [0, 1, 2].map(i => M.handSway(0, i, diff).amp);
    const sigmas = [0, 1, 2].map(i => M.tapAimShot(aim, 0, i, diff).sigma);
    assert.ok(amps[0] < amps[1] && amps[1] < amps[2], diff);
    assert.ok(sigmas[0] < sigmas[1] && sigmas[1] < sigmas[2], diff);
  }
  // The sway actually moves the release point around the aim.
  const points = Array.from({ length: 60 }, (_, i) => M.tapAimShot(aim, i * 100, 2, 'pro'));
  assert.ok(Math.max(...points.map(p => p.x)) - Math.min(...points.map(p => p.x)) > 0.08);
  assert.ok(points.some(p => p.steady) && points.some(p => !p.steady));
  // Blind THROW x3 at random moments: T20 rate and 180 rate are human.
  let t20 = 0, darts = 0, maxes = 0, visits = 3000;
  for (let v = 0; v < visits; v++) {
    let scored = 0;
    for (let i = 0; i < 3; i++) {
      const shot = M.tapAimShot(aim, rng() * 20000, i, 'pro');
      const dart = M.throwAt(shot, shot.sigma, rng);
      darts++; scored += dart.score;
      if (dart.label === 'T20') t20++;
    }
    if (scored === 180) maxes++;
  }
  assert.ok(t20 / darts > 0.3 && t20 / darts < 0.68, `blind tap T20 rate ${t20 / darts}`);
  assert.ok(maxes / visits < 0.2, `blind tap 180 rate ${maxes / visits}`);
  // Timing the steady window beats blind pressing.
  let steadyT20 = 0, steadyDarts = 0;
  for (let t = 0; t < 120000 && steadyDarts < 1500; t += 25) {
    const shot = M.tapAimShot(aim, t, steadyDarts % 3, 'pro');
    if (!shot.steady) continue;
    if (M.throwAt(shot, shot.sigma, rng).label === 'T20') steadyT20++;
    steadyDarts++;
  }
  assert.ok(steadyT20 / steadyDarts > t20 / darts, 'timing helps');
});

test('realistic player averages sit inside the rival ladder, not above it', () => {
  // Simulate full legs: aim at checkout/T20, press THROW at a random sway
  // moment (tap) or place a smooth swipe with human placement error.
  const simAvg = thrower => {
    let pts = 0, darts = 0;
    for (let leg = 0; leg < 160; leg++) {
      let rem = 501;
      while (true) {
        const ds = [];
        for (let i = 0; i < 3; i++) {
          const left = M.applyVisit(rem, ds).remaining;
          ds.push(thrower(M.targetPoint(M.aimLabel(left, 3 - i)), i));
          const r = M.applyVisit(rem, ds);
          if (r.bust || r.checkout) break;
        }
        const r = M.applyVisit(rem, ds);
        darts += r.used; pts += r.bust ? 0 : rem - r.remaining; rem = r.remaining;
        if (r.checkout) break;
      }
    }
    return pts / darts * 3;
  };
  const blindTapPro = simAvg((aim, i) => {
    const shot = M.tapAimShot(aim, rng() * 20000, i, 'pro');
    return M.throwAt(shot, shot.sigma, rng);
  });
  const blindTapElite = simAvg((aim, i) => {
    const shot = M.tapAimShot(aim, rng() * 20000, i, 'elite');
    return M.throwAt(shot, shot.sigma, rng);
  });
  const swipePro = simAvg(aim => {
    // Guide placed with ~0.025 placement error, smooth-flick spread on top.
    const placed = { x: aim.x + (rng() - 0.5) * 0.05, y: aim.y + (rng() - 0.5) * 0.05 };
    return M.throwAt(placed, M.swipeToShot(0, 255, 300, 'pro').sigma, rng);
  });
  assert.ok(blindTapPro > 55 && blindTapPro < 100, `blind tap pro avg ${blindTapPro}`);
  assert.ok(blindTapElite < blindTapPro, `elite ${blindTapElite} < pro ${blindTapPro}`);
  assert.ok(swipePro > blindTapPro && swipePro < 118, `swipe pro avg ${swipePro}`);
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
  assert.equal(M.normaliseSave(null).difficulty, 'pro');
  assert.equal(M.normaliseSave({ difficulty: 'elite' }).difficulty, 'elite');
  assert.equal(M.normaliseSave({ difficulty: 'god' }).difficulty, 'pro');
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
  assert.match(ui, /tapAimShot/);
  assert.match(ui, /data-difficulty/);
  assert.doesNotMatch(ui, /throwPlayerDart\(aim,\.014\)/);
  assert.match(ui, /touch-action|pointerdown/);
});
