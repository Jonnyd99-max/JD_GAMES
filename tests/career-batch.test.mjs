import test from 'node:test';
import assert from 'node:assert/strict';
import { tickTyre, tyreRating, tyreGrip, launchVerdict, TYRE_START } from '../public/race-model.mjs';
import { rivalPersonality, isChampionRematch, REMATCH_MULTIPLIER, TOURNAMENT_ROUNDS, tournamentOpponent, tournamentField, startTournament, advanceTournament } from '../public/championship-data.mjs';
import { CARS, normaliseSave, raceReward, racePrize, awardRace } from '../public/dealership-data.mjs';

test('burnout: holding throttle heats tyres through optimal to overheated', () => {
  let t = TYRE_START;
  assert.equal(tyreRating(t), 'COLD');
  for (let i = 0; i < 14; i++) t = tickTyre(t, 0.1, { throttle: true, rpm: 6000 });
  assert.equal(tyreRating(t), 'READY', `after 1.4s: ${t}`);
  for (let i = 0; i < 40; i++) t = tickTyre(t, 0.1, { throttle: true, rpm: 6000 });
  assert.equal(tyreRating(t), 'OVERHEATED', `held too long: ${t}`);
});
test('burnout: tyres cool when throttle released; gentle revs barely heat', () => {
  const tick = (t, secs, opts) => { for (let i = 0; i < secs * 10; i++) t = tickTyre(t, 0.1, opts); return t; };
  assert.ok(tick(80, 1, { throttle: false }) < 80);
  assert.ok(tick(25, 1, { throttle: true, rpm: 1500 }) <= 25);
  assert.ok(tick(25, 1, { throttle: true, rpm: 3500 }) > 35);
});
test('launch verdict: temperature can ruin revs, revs can ruin tyres', () => {
  assert.equal(launchVerdict(3500, 70), 'PERFECT');
  assert.equal(launchVerdict(3500, 25), 'WHEELSPIN');   // cold tyres
  assert.equal(launchVerdict(3500, 105), 'BOGGED');     // overheated
  assert.equal(launchVerdict(6000, 70), 'WHEELSPIN');   // too many revs
  assert.equal(launchVerdict(1500, 70), 'SLOW');
  assert.ok(tyreGrip(70) > tyreGrip(25) && tyreGrip(70) > tyreGrip(105));
});
test('all 25 rivals have unique names and taunts; champions flagged', () => {
  const people = CARS.map(c => rivalPersonality(c.id));
  assert.equal(new Set(people.map(p => p.name)).size, 25);
  assert.ok(people.every(p => p.taunt.length > 5 && p.beatenLine.length > 3));
  assert.equal(people.filter(p => p.champion).length, 5);
});
test('champion rematch only after beating that champion, pays double', () => {
  const save = normaliseSave({ championship: { wins: ['starter-0','starter-1','starter-2','starter-3','starter-4'] } });
  assert.equal(isChampionRematch(save, 'starter-4'), true);
  assert.equal(isChampionRematch(save, 'starter-3'), false);
  assert.equal(isChampionRematch(normaliseSave({}), 'starter-4'), false);
  const normal = raceReward({ win: true, opponentId: 'starter-4' });
  const rematch = raceReward({ win: true, opponentId: 'starter-4', prizeMultiplier: REMATCH_MULTIPLIER });
  assert.equal(rematch, normal * 2);
  assert.equal(raceReward({ win: false, foul: true, opponentId: 'starter-4', prizeMultiplier: 2 }), 0);
});
test('tournament: field of 8, escalating opponents and prizes', () => {
  assert.equal(tournamentField('starter').length, 8);
  assert.deepEqual(TOURNAMENT_ROUNDS.map(r => tournamentOpponent('starter', TOURNAMENT_ROUNDS.indexOf(r)).id),
    ['starter-1', 'starter-3', 'starter-4']);
  assert.ok(TOURNAMENT_ROUNDS[0].multiplier < TOURNAMENT_ROUNDS[1].multiplier);
  assert.ok(TOURNAMENT_ROUNDS[1].multiplier < TOURNAMENT_ROUNDS[2].multiplier);
  const finalPrize = raceReward({ win: true, opponentId: 'starter-4', prizeMultiplier: TOURNAMENT_ROUNDS[2].multiplier });
  assert.equal(finalPrize, Math.floor(racePrize('starter-4') * 2.5));
});
test('tournament: entry needs licence + matching car; foul eliminates', () => {
  assert.equal(startTournament(normaliseSave({}), 'starter').ok, true);
  assert.equal(startTournament(normaliseSave({}), 'super').ok, false);
  let active = { classId: 'starter', round: 0, playerId: 'starter-0' };
  assert.equal(advanceTournament(active, { win: false, foul: true }).outcome, 'eliminated-foul');
  assert.equal(advanceTournament(active, { win: false }).outcome, 'eliminated');
  active = advanceTournament(active, { win: true }).active;
  assert.equal(active.round, 1);
  active = advanceTournament(active, { win: true }).active;
  assert.equal(advanceTournament(active, { win: true }).outcome, 'champion');
});
test('old saves load with tournament defaults; active bracket survives', () => {
  const old = normaliseSave({ credits: 5000, owned: ['starter-0'], selected: 'starter-0' });
  assert.deepEqual(old.tournament, { titles: 0, active: null });
  const mid = normaliseSave({ tournament: { titles: 2, active: { classId: 'starter', round: 1, playerId: 'starter-0' } } });
  assert.equal(mid.tournament.titles, 2);
  assert.equal(mid.tournament.active.round, 1);
  const junk = normaliseSave({ tournament: { titles: -3, active: { classId: 'nope', round: 9 } } });
  assert.deepEqual(junk.tournament, { titles: 0, active: null });
});
test('tournament foul pays exactly zero through awardRace', () => {
  const r = awardRace(normaliseSave({}), { win: false, foul: true, opponentId: 'starter-4', prizeMultiplier: 2.5 });
  assert.equal(r.reward, 0);
});
