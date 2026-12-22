import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GHOST_STEP, makeGhost, cleanGhost, cleanGhosts, ghostDistanceAt, betterGhost,
  hashSeed, seededRandom, dailyChallenge, cleanDaily, dailyScoredAvailable,
  dailyReward, recordDaily, previousDateString,
} from '../public/ghost-daily.mjs';
import { normaliseSave, exportSave, importSave, CARS } from '../public/dealership-data.mjs';
import { squealSettings, shiftSettings, crowdSettings, createSoundEngine } from '../public/game-audio.mjs';

const starterIds = CARS.filter(c => c.classId === 'starter').map(c => c.id);
// Synthetic run: accelerating distance curve finishing at 12s.
const samples = Array.from({ length: 241 }, (_, i) => {
  const t = i * 0.05;
  return { t, dist: Math.min(402.336, 402.336 * (t / 12) ** 1.6) };
});

test('ghost: recording resamples onto a fixed grid and playback is deterministic', () => {
  const ghost = makeGhost(samples, 12);
  assert.equal(ghost.time, 12);
  assert.equal(ghost.distances.length, Math.floor(12 / GHOST_STEP) + 1);
  assert.equal(ghost.distances.at(-1), 402.3);
  assert.ok(ghost.distances.every((d, i) => i === 0 || d >= ghost.distances[i - 1]));
  // Same inputs, same ghost, byte for byte.
  assert.deepEqual(makeGhost(samples, 12), ghost);
  // Frame-rate independence: half the sample rate, near-identical ghost.
  const sparse = makeGhost(samples.filter((_, i) => i % 2 === 0), 12);
  ghost.distances.forEach((d, i) => assert.ok(Math.abs(d - sparse.distances[i]) < 2, `sample ${i}`));
});

test('ghost: distance-at-time interpolates, clamps at both ends, monotonic', () => {
  const ghost = makeGhost(samples, 12);
  assert.equal(ghostDistanceAt(ghost, 0), 0);
  assert.equal(ghostDistanceAt(ghost, -5), 0);
  assert.equal(ghostDistanceAt(ghost, 12), 402.336);
  assert.equal(ghostDistanceAt(ghost, 99), 402.336);
  let previous = 0;
  for (let t = 0; t <= 12; t += 0.37) {
    const d = ghostDistanceAt(ghost, t);
    assert.ok(d >= previous && d <= 402.336);
    assert.equal(ghostDistanceAt(ghost, t), d);   // deterministic
    previous = d;
  }
  // Midpoint of a sample interval is the midpoint distance.
  const i = 20, a = ghost.distances[i], b = ghost.distances[i + 1];
  assert.ok(Math.abs(ghostDistanceAt(ghost, (i + 0.5) * GHOST_STEP) - (a + b) / 2) < 1e-9);
});

test('ghost: only a faster finished run replaces the stored ghost', () => {
  const slow = makeGhost(samples, 12);
  const fastSamples = samples.map(s => ({ t: s.t * 0.9, dist: s.dist }));
  const fast = makeGhost(fastSamples, 10.8);
  assert.equal(betterGhost(null, slow).isNewBest, true);
  assert.equal(betterGhost(slow, fast).isNewBest, true);
  assert.equal(betterGhost(fast, slow).isNewBest, false);
  assert.equal(betterGhost(fast, slow).ghost.time, fast.time);
  assert.equal(betterGhost(fast, null).ghost.time, fast.time);
});

test('ghost: junk in a save/import is dropped, real ghosts survive export', () => {
  assert.equal(cleanGhost({ time: 1, distances: [0, 402.3] }), null);          // implausibly fast
  assert.equal(cleanGhost({ time: 12, distances: [0, 300, 200, 402.3] }), null); // non-monotonic
  assert.equal(cleanGhost({ time: 12, distances: [0, 100, 200] }), null);       // never finished
  assert.equal(cleanGhost(null), null);
  const ghost = makeGhost(samples, 12);
  const save = normaliseSave({ ghosts: { 'starter-0': ghost, 'nope-9': ghost, 'starter-1': { time: 'x' } } });
  assert.deepEqual(Object.keys(save.ghosts), ['starter-0']);
  const roundTripped = importSave(exportSave(save)).save;
  assert.deepEqual(roundTripped.ghosts['starter-0'], ghost);
  // Old saves load with empty ghosts/daily defaults.
  const old = normaliseSave({ credits: 5000 });
  assert.deepEqual(old.ghosts, {});
  assert.deepEqual(old.daily, { lastScoredDate: null, streak: 0, bestStreak: 0, lastResult: null });
});

test('daily: same date + class always gives the same rival, conditions and form', () => {
  const a = dailyChallenge('2026-12-22', 'starter', starterIds);
  const b = dailyChallenge('2026-12-22', 'starter', starterIds);
  assert.deepEqual(a, b);
  assert.ok(starterIds.includes(a.opponentId));
  // Different days/classes vary (over a month, more than one rival appears).
  const rivals = new Set(Array.from({ length: 30 }, (_, i) =>
    dailyChallenge(`2026-12-${String(i + 1).padStart(2, '0')}`, 'starter', starterIds).opponentId));
  assert.ok(rivals.size > 1);
  const conditions = new Set(Array.from({ length: 30 }, (_, i) =>
    dailyChallenge(`2026-12-${String(i + 1).padStart(2, '0')}`, 'muscle', starterIds).condition.id));
  assert.ok(conditions.size > 1);
  // Seeded RNG is deterministic and in range.
  const r1 = seededRandom(hashSeed('x')), r2 = seededRandom(hashSeed('x'));
  for (let i = 0; i < 50; i++) { const v = r1(); assert.equal(v, r2()); assert.ok(v >= 0 && v < 1); }
});

test('daily: one scored attempt per day, streak counts consecutive days', () => {
  let daily = cleanDaily(null);
  assert.equal(dailyScoredAvailable(daily, '2026-12-22'), true);
  let r = recordDaily(daily, { date: '2026-12-22', win: true, classIndex: 0 });
  assert.equal(r.scored, true); assert.equal(r.streak, 1); assert.ok(r.reward > 0);
  daily = r.daily;
  assert.equal(dailyScoredAvailable(daily, '2026-12-22'), false);
  // Duplicate recording same day: no double pay, no streak change.
  r = recordDaily(daily, { date: '2026-12-22', win: true, classIndex: 0 });
  assert.equal(r.scored, false); assert.equal(r.reward, 0); assert.equal(r.streak, 1);
  // Next day extends, a missed day resets.
  r = recordDaily(daily, { date: '2026-12-23', win: false, classIndex: 0 });
  assert.equal(r.streak, 2); daily = r.daily;
  r = recordDaily(daily, { date: '2026-12-25', win: true, classIndex: 0 });
  assert.equal(r.streak, 1); assert.equal(r.daily.bestStreak, 2);
  assert.equal(previousDateString('2027-01-01'), '2026-12-31');
  assert.equal(previousDateString('junk'), null);
});

test('daily: reward scales with class and streak; foul pays zero but burns attempt', () => {
  assert.ok(dailyReward({ win: true, classIndex: 4 }) > dailyReward({ win: true, classIndex: 0 }));
  assert.ok(dailyReward({ win: true, classIndex: 0, streak: 6 }) > dailyReward({ win: true, classIndex: 0, streak: 1 }));
  assert.equal(dailyReward({ win: true, classIndex: 0, streak: 99 }),
    dailyReward({ win: true, classIndex: 0, streak: 6 }));   // streak bonus capped
  assert.ok(dailyReward({ win: false, classIndex: 0 }) > 0);
  assert.equal(dailyReward({ win: false, foul: true, classIndex: 4, streak: 9 }), 0);
  const r = recordDaily(null, { date: '2026-12-22', foul: true, classIndex: 0 });
  assert.equal(r.reward, 0);
  assert.equal(r.daily.lastResult, 'foul');
  assert.equal(dailyScoredAvailable(r.daily, '2026-12-22'), false);
});

test('daily: state survives save export/import; junk is sanitised', () => {
  const save = normaliseSave({ daily: { lastScoredDate: '2026-12-22', streak: 4, bestStreak: 9, lastResult: 'win' } });
  assert.deepEqual(importSave(exportSave(save)).save.daily, save.daily);
  assert.deepEqual(normaliseSave({ daily: { lastScoredDate: 'yesterday', streak: -2 } }).daily,
    { lastScoredDate: null, streak: 0, bestStreak: 0, lastResult: null });
});

test('sound: squeal pitch/gain rise with revs and heat; shift/crowd settings sane', () => {
  assert.ok(squealSettings(6000, 80).frequency > squealSettings(3000, 80).frequency);
  assert.ok(squealSettings(6000, 90).gain > squealSettings(6000, 30).gain);
  assert.ok(Number.isFinite(squealSettings(NaN, NaN).frequency));
  assert.ok(shiftSettings('PERFECT SHIFT!').blip > shiftSettings('EARLY SHIFT').blip);
  assert.ok(crowdSettings(true).volume > crowdSettings(false).volume);
  assert.ok(crowdSettings(true).whistles > 0);
});

test('sound: burnout squeal is one looping source, stops on release/mute/stop', () => {
  const nodes = [];
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const node = kind => { const n = { kind, frequency: param(), gain: param(), Q: param(), detune: param(), starts: [], stops: [], connect() {}, disconnect() {}, start(t) { this.starts.push(t); }, stop(t) { this.stops.push(t); } }; nodes.push(n); return n; };
  class Context {
    constructor() { this.state = 'running'; this.currentTime = 10; this.sampleRate = 1000; this.destination = {}; }
    resume() { return Promise.resolve(); }
    createGain() { return node('gain'); } createDynamicsCompressor() { return node('compressor'); }
    createBuffer() { return { getChannelData: () => new Float32Array(1000) }; }
    createOscillator() { return node('oscillator'); } createBufferSource() { return node('noise'); }
    createBiquadFilter() { return node('filter'); }
  }
  const sound = createSoundEngine(Context);
  sound.play('crowd-win');                       // before unlock: silent, no context
  assert.equal(nodes.length, 0);
  sound.unlock();
  sound.update(6000, true, false, { burnout: true, tyreTemp: 70 });
  const squeal = nodes.find(n => n.kind === 'noise');
  assert.equal(squeal.loop, true);
  for (let i = 0; i < 20; i++) sound.update(6500, true, false, { burnout: true, tyreTemp: 80 });
  assert.equal(nodes.filter(n => n.kind === 'noise').length, 1);
  sound.update(3000, false, false, { burnout: false });
  assert.equal(squeal.stops.length, 1);
  // Shift/launch/crowd/foul effects all schedule sources that stop.
  for (const name of ['shift:PERFECT SHIFT!', 'shift:EARLY SHIFT', 'launch:PERFECT', 'launch:WHEELSPIN', 'crowd-win', 'crowd-loss', 'foul']) {
    const before = nodes.length;
    sound.play(name);
    const made = nodes.slice(before).filter(n => ['oscillator', 'noise'].includes(n.kind));
    assert.ok(made.length >= 1, name);
    assert.ok(made.every(n => n.stops.length === 1), name);
  }
  sound.setMuted(true);
  const count = nodes.length;
  sound.play('crowd-win'); sound.update(6000, true, false, { burnout: true });
  assert.equal(nodes.length, count);
});

test('wiring: ghost, daily and sound hooks are connected in the game', () => {
  const read = p => readFileSync(new URL('../public/' + p, import.meta.url), 'utf8');
  const physics = read('physics-v2.js');
  for (const hook of ['jd:ghost', 'jd:shift', 'jd:launch', 'jd:race-conditions', 'ghostSamples', 'burnout:'])
    assert.ok(physics.includes(hook), hook);
  const championship = read('championship.js');
  for (const hook of ['data-daily', 'dailyChallenge', 'seededRandom', 'DAILY PRACTICE'])
    assert.ok(championship.includes(hook), hook);
  const dealership = read('dealership.js');
  for (const hook of ['makeGhost', 'betterGhost', 'recordDaily', "attempt.daily"])
    assert.ok(dealership.includes(hook), hook);
  const audio = read('game-audio.mjs');
  for (const hook of ['jd:shift', 'jd:launch', 'crowd-win', 'updateSqueal'])
    assert.ok(audio.includes(hook), hook);
});
