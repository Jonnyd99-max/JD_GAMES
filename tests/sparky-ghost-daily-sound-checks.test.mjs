import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeGhost, cleanGhost, ghostDistanceAt, betterGhost, dailyChallenge, recordDaily, dailyReward, seededRandom } from '../public/ghost-daily.mjs';
import { normaliseSave, exportSave, importSave, CARS, CLASSES, raceReward, awardRace } from '../public/dealership-data.mjs';
import { opponentProfile, rivalVariance } from '../public/championship-data.mjs';
import { createSoundEngine } from '../public/game-audio.mjs';

const read = p => readFileSync(new URL('../public/' + p, import.meta.url), 'utf8');
const run = (finish, reaction = 0.3) => Array.from({ length: Math.floor(finish * 20) + 1 }, (_, i) => {
  const t = i * 0.05;
  const drive = Math.max(0, (t - reaction) / (finish - reaction));
  return { t, dist: Math.min(402.336, 402.336 * drive ** 1.6) };
});

test('sparky1 ghost: green-anchored incl reaction, PB only better valid, foul/invalid never', () => {
  const ghost = makeGhost(run(12, 0.4), 12);
  assert.equal(ghostDistanceAt(ghost, 0.2), 0);            // still reacting
  assert.ok(ghostDistanceAt(ghost, 0.6) > 0);
  const slower = makeGhost(run(13), 13), faster = makeGhost(run(11), 11);
  assert.equal(betterGhost(ghost, slower).ghost.time, 12);
  assert.equal(betterGhost(ghost, faster).ghost.time, 11);
  assert.equal(betterGhost(ghost, null).ghost.time, 12);   // foul path passes no candidate
  assert.match(read('dealership.js'), /if\(!e\.detail\.foul&&Number\.isFinite\(e\.detail\.playerTime\)\)/);
});

test('sparky1 ghost: 15fps and 60fps playback monotonic, finish/lead match timeslip', () => {
  for (const fps of [15, 60]) {
    const ghost = makeGhost(run(12), 12);
    let prev = 0;
    for (let f = 0; f <= 12 * fps; f++) {
      const d = ghostDistanceAt(ghost, f / fps);
      assert.ok(d >= prev, `${fps}fps backwards at ${f}`); prev = d;
    }
    assert.equal(ghostDistanceAt(ghost, 12), 402.336);
    // Player finishing at 11s is ahead of the 12s ghost; at 13s behind.
    assert.ok(ghostDistanceAt(ghost, 11) < 402.336);
    assert.equal(ghostDistanceAt(ghost, 13), 402.336);
  }
  // Sparse (15fps) recording vs dense (60fps): same finish, near-same ghost.
  const sparse = makeGhost(run(12).filter((_, i) => i % 4 === 0), 12);
  const dense = makeGhost(run(12), 12);
  sparse.distances.forEach((d, i) => assert.ok(Math.abs(d - dense.distances[i]) < 3, `sample ${i}`));
});

test('sparky1 ghost: toggle, readability, overall-PB labelling', () => {
  const physics = read('physics-v2.js');
  assert.match(physics, /jd-ghost-enabled/);
  assert.match(physics, /GHOST: ON/); assert.match(physics, /GHOST: OFF/);
  assert.match(physics, /\.ghost-car\{opacity:\.42;[^}]*z-index:2;pointer-events:none\}/);
  assert.match(physics, /OVERALL PB .*INCL REACTION/);
  assert.match(read('championship.js'), /overall PB ghost.*any conditions\/setup, not daily-only/);
});

test('sparky1 ghost: trimmed/padded samples rejected, career intact, export size bounded', () => {
  const ghost = makeGhost(run(12), 12);
  assert.equal(cleanGhost({ time: 12, distances: ghost.distances.slice(0, 10) }), null);
  assert.equal(cleanGhost({ time: 3, distances: Array(200).fill(402.3) }), null);
  const save = normaliseSave({ credits: 54321, owned: ['starter-0', 'starter-1'], championship: { wins: ['starter-1'] },
    ghosts: { 'starter-0': { time: 12, distances: [0, 402.3] }, 'starter-1': ghost } });
  assert.equal(save.credits, 54321);
  assert.deepEqual(save.owned, ['starter-0', 'starter-1']);
  assert.deepEqual(Object.keys(save.ghosts), ['starter-1']);
  const all = {}; for (const c of CARS) all[c.id] = makeGhost(run(6 + c.variant), 6 + c.variant);
  const code = exportSave(normaliseSave({ owned: CARS.map(c => c.id), ghosts: all }));
  assert.ok(code.length < 12000, `export ${code.length} chars`);
  assert.equal(Object.keys(importSave(code).save.ghosts).length, 25);
});

test('sparky2 daily: display, local boundary, attempt-streak naming, no anti-cheat claim', () => {
  const champ = read('championship.js');
  for (const s of ['DAILY CHALLENGE — ${today}', 'Class: ${CLASSES[classIndex].name}', 'resets at local midnight',
    'attempt streak', 'no anti-cheat', 'DAILY PRACTICE']) assert.ok(champ.includes(s), s);
  for (const src of [champ, read('dealership.js'), read('how-to-play.js')])
    assert.doesNotMatch(src, /identical for everyone|same for everyone/);
});

test('sparky2 daily: same seed in fresh saves and practice, incl rival form', () => {
  const ids = CARS.filter(c => c.classId === 'muscle').map(c => c.id);
  const a = dailyChallenge('2026-12-22', 'muscle', ids), b = dailyChallenge('2026-12-22', 'muscle', ids);
  assert.deepEqual(a, b);
  const form = () => rivalVariance(opponentProfile(a.opponentId), seededRandom(a.formSeed));
  assert.deepEqual(form(), form());
  // Practice reuses the stored challenge; race-again next day recomputes.
  assert.match(read('championship.js'), /lastLaunchOpts\.daily\.date!==dateString\(\)/);
});

test('sparky2 daily: win/loss/foul/duplicate/reload/next-day, foul bonus zero, atomic persist', () => {
  let d = null;
  let r = recordDaily(d, { date: '2026-12-22', win: true, classIndex: 0 }); assert.ok(r.reward > 0); d = r.daily;
  r = recordDaily(d, { date: '2026-12-22', win: true, classIndex: 0 }); assert.equal(r.reward, 0); // duplicate finish
  const reloaded = normaliseSave({ daily: d }).daily;                                                // reload after finish
  assert.equal(recordDaily(reloaded, { date: '2026-12-22', win: true, classIndex: 0 }).reward, 0);
  r = recordDaily(d, { date: '2026-12-23', win: false, classIndex: 0 }); assert.ok(r.reward > 0); assert.equal(r.streak, 2); d = r.daily;
  r = recordDaily(d, { date: '2026-12-24', foul: true, classIndex: 4, streak: 9 });
  assert.equal(r.reward, 0); assert.equal(r.streak, 3); assert.equal(r.daily.lastResult, 'foul');
  assert.equal(dailyReward({ foul: true, win: true, classIndex: 4, streak: 9 }), 0);
  // Result+reward land in one save object persisted with a single setItem.
  const dealer = read('dealership.js');
  assert.match(dealer, /working=\{\.\.\.working,daily:recorded\.daily,credits:/);
  assert.equal((dealer.match(/localStorage\.setItem\(SAVE_KEY/g) || []).length, 1);
  // Practice/daily never promotes championship.
  assert.match(dealer, /attempt&&!attempt\.daily\?recordChampionshipWin/);
});

test('sparky2 daily: payout vs car costs incl 10,000 high-class bonus', () => {
  const rows = CLASSES.map((cls, i) => {
    const opp = CARS.filter(c => c.classId === cls.id)[2];
    const ordinary = raceReward({ win: true, opponentId: opp.id });
    const first = awardRace(normaliseSave({ credits: 0 }), { win: true, opponentId: opp.id }, new Date('2026-12-22T12:00:00Z')).reward;
    return { cls: cls.name, ordinary, scored: ordinary + dailyReward({ win: true, classIndex: i }),
      scoredFirst: first + dailyReward({ win: true, classIndex: i }),
      topCar: CARS.filter(c => c.classId === cls.id)[4].price };
  });
  // No single scored daily (even stacked with first-race bonus) buys the
  // class top car outright; several ordinary wins are still required.
  for (const r of rows) assert.ok(r.scoredFirst < r.topCar, JSON.stringify(r));
  assert.equal(dailyReward({ win: true, classIndex: 4 }), 10000);
  assert.ok(rows[4].scoredFirst / rows[4].topCar < 0.15); // ~12% of Astral One
});

test('sparky3 sound: cue bus above ambience, compressor headroom, mute stops loops', () => {
  const nodes = [];
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const node = kind => { const n = { kind, frequency: param(), gain: param(), Q: param(), detune: param(),
    threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(),
    starts: [], stops: [], connect() {}, disconnect() {}, start(t) { this.starts.push(t); }, stop(t) { this.stops.push(t); } }; nodes.push(n); return n; };
  class Context {
    constructor() { this.state = 'running'; this.currentTime = 10; this.sampleRate = 1000; this.destination = {}; }
    resume() { return Promise.resolve(); }
    createGain() { return node('gain'); } createDynamicsCompressor() { return node('compressor'); }
    createBuffer() { return { getChannelData: () => new Float32Array(1000) }; }
    createOscillator() { return node('oscillator'); } createBufferSource() { return node('noise'); }
    createBiquadFilter() { return node('filter'); }
  }
  const sound = createSoundEngine(Context);
  sound.unlock();
  const levels = sound.levels();
  assert.ok(levels.cue > levels.ambience && levels.master <= 0.55, JSON.stringify(levels));
  const comp = nodes.find(n => n.kind === 'compressor');
  assert.equal(comp.threshold.value, -18); assert.equal(comp.ratio.value, 12);
  sound.update(6000, true, true, { burnout: true, tyreTemp: 80 });
  sound.play('go'); sound.play('shift:PERFECT SHIFT!'); sound.play('crowd-win');
  sound.setMuted(true);
  const loops = nodes.filter(n => n.kind === 'noise' && n.loop);
  assert.ok(loops.length >= 2 && loops.every(n => n.stops.length >= 1));
});

test('sparky3 sound/touch: first touch unlocks without eating throttle, background cancels, landscape multi-touch intact', () => {
  const audio = read('game-audio.mjs');
  assert.match(audio, /document\.addEventListener\('pointerdown',unlock,true\)/);
  assert.doesNotMatch(audio, /pointerdown'[^;]*preventDefault/);
  assert.match(audio, /jd-sound-muted/);                                   // mute survives reload
  assert.match(audio, /visibilitychange.*document\.hidden.*sound\.stop\(\)/s);
  assert.match(audio, /window\.addEventListener\('blur'.*sound\.stop\(\)/s);
  assert.match(audio, /jd:race-start.*sound\.stop\(\)/s);                  // new race cancels old loops/crowd
  const physics = read('physics-v2.js');
  assert.match(physics, /pedalPointers\.add\(e\.pointerId\)/);
  assert.match(physics, /nitroPointers\.add\(e\.pointerId\)/);
  assert.match(physics, /querySelectorAll\('\.shift button'\)/);
  assert.match(physics, /orientation:landscape/);
});
