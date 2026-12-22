import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tickTyre, tyreRating, launchVerdict, launchReason, treeShouldArm, treeTiming } from '../public/race-model.mjs';
import { TOURNAMENT_ROUNDS, advanceTournament, tournamentPrizeMultiplier, abandonTournament, recordChampionshipWin } from '../public/championship-data.mjs';
import { normaliseSave, exportSave, importSave, awardRace, racePrize, selectCar, purchaseCar, sellCar, STARTING_CREDITS } from '../public/dealership-data.mjs';

const DAY = new Date('2026-12-22T10:00:00Z');
const physics = readFileSync(new URL('../public/physics-v2.js', import.meta.url), 'utf8');
const championship = readFileSync(new URL('../public/championship.js', import.meta.url), 'utf8');

// --- 1. Burnout on a phone ---
function burnoutWindow(fps) {
  let temp = 25, rpm = 900, t = 0, enter = null, exit = null, over = null;
  for (let i = 0; i < fps * 12; i++) {
    const dt = 1 / fps; t += dt;
    rpm += (7000 - rpm) * Math.min(1, dt * 2.1);
    temp = tickTyre(temp, dt, { throttle: true, rpm });
    if (enter === null && temp >= 52) enter = t;
    if (enter && exit === null && temp > 90) exit = t;
    if (over === null && temp > 100) over = t;
  }
  return { enter, window: exit - enter, over };
}
test('burnout: READY window lasts >2s at full throttle, slow and normal frame rates', () => {
  for (const fps of [60, 30, 15]) {
    const { enter, window, over } = burnoutWindow(fps);
    assert.ok(enter > 0.8 && enter < 1.4, `${fps}fps enter ${enter}`);
    assert.ok(window > 2, `${fps}fps window ${window}`); // was ~0.78s before the fix
    assert.ok(over > enter + window, `${fps}fps overheated ${over}`);
  }
  // After release, cooling through the whole READY zone takes seconds, not moments.
  let temp = 71, t = 0;
  while (temp >= 52) { temp = tickTyre(temp, 1 / 60, { throttle: false }); t += 1 / 60; }
  assert.ok(t > 4, `cool 71->52 took ${t}s`);
});
test('burnout: labelled COLD/READY/HOT and launch reasons explain poor launches', () => {
  assert.equal(tyreRating(25), 'COLD');
  assert.equal(tyreRating(70), 'READY');
  assert.equal(tyreRating(95), 'HOT');
  assert.equal(tyreRating(110), 'OVERHEATED');
  assert.match(launchReason(3500, 25), /COLD/);
  assert.match(launchReason(3500, 110), /OVERHEATED/);
  assert.match(launchReason(6500, 70), /TOO MANY REVS/);
  assert.match(launchReason(1200, 70), /TOO FEW REVS/);
  assert.match(physics, /launchReasonOf\(staged/);
  assert.match(physics, /HEAT TYRES TO READY/);
});
test('burnout: tree arms on READY (or 7s timeout), stuck inputs cleared on hide/rotate', () => {
  assert.equal(treeShouldArm(52, 1), true);
  assert.equal(treeShouldArm(30, 7), true);
  assert.equal(treeShouldArm(30, 3), false);
  assert.match(physics, /state\.armTree=armTree/);            // tree not armed at race start
  assert.match(physics, /clearHeldInputs\(\)/);               // visibility clears held inputs
  assert.match(physics, /orientationchange',clearHeldInputs/);
  assert.match(physics, /pagehide',clearHeldInputs/);
  assert.match(physics, /pointercancel',pedalRelease/);       // cancelled touch releases pedal
  assert.match(physics, /lostpointercapture',pedalRelease/);
  assert.match(physics, /COUNTDOWN PAUSED/);                  // backgrounding pauses tree
});
test('burnout: novice gets good launches repeatedly (jittered reaction/tap, 2000 races)', () => {
  let seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const counts = {};
  for (let race = 0; race < 2000; race++) {
    const tree = treeTiming(rnd), reaction = 0.25 + rnd() * 0.35, tap = 0.18 + rnd() * 0.18, target = 62 + rnd() * 14;
    let temp = 25, rpm = 900, t = 0, armedAt = null, greenAt = null;
    while (true) {
      const dt = 1 / 60; t += dt;
      const throttle = greenAt === null && temp < target;
      rpm += ((throttle ? 7000 : 900) - rpm) * Math.min(1, dt * 2.1);
      temp = tickTyre(temp, dt, { throttle, rpm });
      if (armedAt === null && treeShouldArm(temp, t)) armedAt = t;
      if (armedAt !== null && greenAt === null && t >= armedAt + tree.greenDelay / 1000) greenAt = t;
      if (greenAt !== null && t >= greenAt + reaction) break;
      assert.ok(t < 15);
    }
    let peak = rpm;
    for (let i = 0, frames = Math.round(tap * 60); i < frames; i++) {
      rpm += (7000 - rpm) * Math.min(1, 2.1 / 60);
      peak = Math.max(peak, rpm);
      temp = tickTyre(temp, 1 / 60, { throttle: true, rpm });
    }
    const v = launchVerdict(Math.max(rpm, peak), temp);
    counts[v] = (counts[v] || 0) + 1;
  }
  assert.ok((counts.PERFECT || 0) + (counts.GOOD || 0) >= 1900, JSON.stringify(counts));
  assert.equal(counts.WHEELSPIN || 0, 0, JSON.stringify(counts));
  assert.equal(counts.BOGGED || 0, 0, JSON.stringify(counts));
});
test('launch: cold/ideal/overheated on the same revs', () => {
  assert.equal(launchVerdict(3500, 25), 'WHEELSPIN');
  assert.equal(launchVerdict(3500, 70), 'PERFECT');
  assert.equal(launchVerdict(3500, 110), 'BOGGED');
});

// --- 2. Tournament rewards and elimination (actual CR, Starter, fresh save) ---
function runEvents(events, save = normaliseSave()) {
  let total = 0;
  for (const e of events) { const r = awardRace(save, e, DAY); total += r.reward; save = r.save; }
  return { total, save };
}
const QF = { win: true, opponentId: 'starter-1', prizeMultiplier: TOURNAMENT_ROUNDS[0].multiplier };
const SF = { win: true, opponentId: 'starter-3', prizeMultiplier: TOURNAMENT_ROUNDS[1].multiplier };
const F = { win: true, opponentId: 'starter-4', prizeMultiplier: TOURNAMENT_ROUNDS[2].multiplier };
test('payout comparison in actual CR (fresh save, daily+streak included)', () => {
  assert.deepEqual(TOURNAMENT_ROUNDS.map(r => r.multiplier), [1.25, 1.75, 2.5]);
  const qfSfLoss = runEvents([QF, { win: false, opponentId: 'starter-3', prizeMultiplier: TOURNAMENT_ROUNDS[1].multiplier }]);
  const full = runEvents([QF, SF, F]);
  const ordinary = runEvents([{ win: true, opponentId: 'starter-1' }, { win: true, opponentId: 'starter-3' }, { win: true, opponentId: 'starter-4' }]);
  const rematch = runEvents([{ win: true, opponentId: 'starter-4', prizeMultiplier: 2 }]);
  // Exact figures quoted in the PR description / Sparky note.
  assert.equal(qfSfLoss.total, 5492);
  assert.equal(full.total, 15187);
  assert.equal(ordinary.total, 9088);
  assert.equal(rematch.total, 6940);
  assert.equal(full.save.credits, STARTING_CREDITS + 15187);
  // Full tournament pays more than the same three ordinary wins, but no longer
  // buys a Muscle car (32,000) or the top Roadster (26,000) from a fresh save.
  assert.ok(full.total > ordinary.total);
  assert.ok(full.save.credits < 26000, `balance ${full.save.credits}`);
});
test('fresh-save wins to buy the next class car (Roadster, 12,000 CR)', () => {
  // One ordinary Starter win (daily bonus included) already covers it;
  // with the daily bonus already claimed it takes two.
  let s = normaliseSave(), n = 0;
  while (s.credits < 12000) { s = awardRace(s, { win: true, opponentId: 'starter-0' }, DAY).save; n++; }
  assert.equal(n, 1);
  s = normaliseSave({ economy: { streak: 0, lastDailyBonus: '2026-12-22' } }); n = 0;
  while (s.credits < 12000) { s = awardRace(s, { win: true, opponentId: 'starter-0' }, DAY).save; n++; }
  assert.equal(n, 2);
});
test('final foul: zero prize, earlier credits/titles kept, no championship or unlock', () => {
  const before = runEvents([QF, SF]);
  const foul = awardRace(before.save, { win: false, foul: true, opponentId: 'starter-4', prizeMultiplier: TOURNAMENT_ROUNDS[2].multiplier }, DAY);
  assert.equal(foul.reward, 0);
  assert.equal(foul.dailyBonus, 0);
  assert.equal(foul.save.credits, before.save.credits);
  const step = advanceTournament({ classId: 'starter', round: 2, playerId: 'starter-0' }, { win: false, foul: true });
  assert.equal(step.outcome, 'eliminated-foul');
  assert.equal(step.active, null);
  // Foul records no championship win, so no licence/champion-unlock from it.
  const progress = recordChampionshipWin(before.save, { opponentId: 'starter-4', playerId: 'starter-0', win: false });
  assert.equal(progress.newWin, false);
  assert.ok(!progress.save.championship.wins.includes('starter-4'));
  // Daily bonus is not consumed by a foul: next race still gets it.
  const nextDayFoul = awardRace(normaliseSave(), { win: false, foul: true, opponentId: 'starter-4', prizeMultiplier: 2.5 }, DAY);
  assert.equal(awardRace(nextDayFoul.save, { win: true, opponentId: 'starter-0' }, DAY).dailyBonus, 2500);
});
test('tournament final does not stack champion-rematch multiplier', () => {
  const active = { classId: 'starter', round: 2, playerId: 'starter-0' };
  assert.equal(tournamentPrizeMultiplier(active), 2.5); // exactly x2.5, never x5
  assert.match(championship, /prizeMultiplier:tournamentPrizeMultiplier\(active\)/);
});

// --- 3. Bracket continuity ---
const midSave = () => normaliseSave({
  credits: 20630, owned: ['starter-0', 'starter-2', 'roadster-0'], selected: 'roadster-0',
  championship: { wins: ['starter-0', 'starter-1'] },
  economy: { streak: 2, lastDailyBonus: '2026-12-22' },
  tournament: { titles: 1, active: { classId: 'starter', round: 1, playerId: 'starter-0' } },
});
test('mid-tournament refresh + export/import resumes exactly, entry car re-selected', () => {
  const save = midSave();
  assert.equal(save.selected, 'starter-0'); // locked to entrant, not the imported selection
  const reloaded = normaliseSave(JSON.parse(JSON.stringify(save)));
  assert.deepEqual(reloaded, save);
  const imported = importSave(exportSave(save));
  assert.equal(imported.ok, true);
  assert.deepEqual(imported.save, save);
  assert.equal(imported.save.tournament.active.round, 1);
  assert.equal(imported.save.credits, 20630);
});
test('after loss and after final: bracket closed, titles/credits preserved, no duplicate payout', () => {
  const save = midSave();
  const lost = abandonTournament(save); // elimination/abandon share the closed-bracket shape
  assert.equal(lost.tournament.active, null);
  assert.equal(lost.tournament.titles, 1);
  assert.equal(lost.credits, save.credits);
  assert.deepEqual(importSave(exportSave(lost)).save, lost);
  const champion = { ...save, tournament: { titles: 2, active: null } };
  assert.deepEqual(importSave(exportSave(champion)).save, normaliseSave(champion));
  assert.match(championship, /matches\?advanceTournament/); // duplicate finish cannot re-advance/title
});
test('entry locked: select/buy/sell-entrant blocked mid-tournament, allowed after abandon', () => {
  const save = midSave();
  assert.equal(selectCar(save, 'starter-2').ok, false);
  assert.equal(selectCar(save, 'starter-0').ok, true);
  assert.equal(purchaseCar(save, 'starter-1').ok, false);
  assert.equal(sellCar(save, 'starter-0').ok, false); // starter car anyway
  const entrantSave = normaliseSave({ credits: 50000, owned: ['starter-0', 'starter-2'], selected: 'starter-2',
    tournament: { titles: 0, active: { classId: 'starter', round: 0, playerId: 'starter-2' } } });
  assert.equal(sellCar(entrantSave, 'starter-2').ok, false);
  const free = abandonTournament(entrantSave);
  assert.equal(sellCar(free, 'starter-2').ok, true);
  assert.equal(selectCar(free, 'starter-0').ok, true);
});
test('tampered/sold entrant bracket ends on load, never carries into another class', () => {
  const sold = normaliseSave({ owned: ['starter-0'], tournament: { titles: 3, active: { classId: 'starter', round: 1, playerId: 'starter-2' } } });
  assert.equal(sold.tournament.active, null);
  assert.equal(sold.tournament.titles, 3);
  const wrongClass = normaliseSave({ owned: ['starter-0', 'roadster-0'], tournament: { titles: 0, active: { classId: 'starter', round: 1, playerId: 'roadster-0' } } });
  assert.equal(wrongClass.tournament.active, null);
});
test('normal race entry blocked mid-tournament in championship UI', () => {
  assert.match(championship, /active&&!opts\.tournament/);
  assert.match(championship, /finish or abandon it before racing elsewhere/);
  assert.match(championship, /Tournament entry is locked/);
});
test('regression: held-key, tab-hidden and foul-zero checks still present', () => {
  assert.match(physics, /e\.repeat&&\['ArrowRight'/);
  assert.match(physics, /visibilitychange/);
  assert.match(physics, /RED LIGHT • FOUL START/);
  assert.equal(awardRace(normaliseSave(), { win: false, foul: true, opponentId: 'starter-0' }, DAY).reward, 0);
  assert.ok(racePrize('starter-4') > racePrize('starter-0'));
});
