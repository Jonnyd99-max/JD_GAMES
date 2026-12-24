// Road to the Belt: deterministic, time-based boxing mechanics. No random hits.
export const SAVE_KEY = 'jd-boxing-v1';
export const ROUND_MS = 45000;
export const DIVISIONS = [
  { name: 'Gym debut', venue: 'Local gym', cue: 1080, rest: 980, damage: 9, guard: .87 },
  { name: 'Contender', venue: 'Regional arena', cue: 850, rest: 780, damage: 12, guard: .89 },
  { name: 'Title bout', venue: 'Championship night', cue: 670, rest: 590, damage: 15, guard: .92 }
];
export const MOVES = {
  jab: { cost: 9, damage: 8, lock: 360 },
  hook: { cost: 16, damage: 14, lock: 580 },
  uppercut: { cost: 22, damage: 20, lock: 770 },
};
const PATTERN = [
  { name: 'Right cross', dodge: 'left' },
  { name: 'Left hook', dodge: 'right' },
  { name: 'Uppercut', dodge: 'left' },
  { name: 'Left cross', dodge: 'right' },
];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const int = (n, max = 999999) => Number.isFinite(n) ? clamp(Math.floor(n), 0, max) : 0;
export function normaliseSave(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const wins = int(s.wins), losses = int(s.losses), draws = int(s.draws);
  return { version: 1, wins, losses, draws, unlocked: int(s.unlocked, DIVISIONS.length - 1),
    titles: int(s.titles, wins), training: int(s.training, 3), credits: int(s.credits) };
}
export function train(save) {
  const s = normaliseSave(save);
  const cost = 50 * (s.training + 1);
  if (s.training >= 3 || s.credits < cost) return s;
  return { ...s, credits: s.credits - cost, training: s.training + 1 };
}
export function createFight(division = 0, training = 0) {
  division = int(division, DIVISIONS.length - 1);
  return { division, training: int(training, 3), round: 1, clock: ROUND_MS,
    t: 0, phase: 'guard', nextAt: 900, pattern: 0, attack: null, result: null,
    player: 100, opponent: 100, stamina: 100,
    attackUntil: 0, dodgeUntil: 0, dodge: null, block: false, poseUntil: 0,
    counterUntil: 0, lastMove: '', moveUntil: 0, message: 'Read Reed’s wind-up.',
    landed: 0, thrown: 0, dodges: 0, blocks: 0, counters: 0,
    dealt: 0, received: 0, awarded: false };
}
const done = (s, result, reason) => { s.phase = 'finished'; s.result = { result, reason }; s.block = false; s.dodge = null; s.counterUntil = 0; s.message = reason; };
function knockouts(s) {
  if (s.opponent <= 0) done(s, 'win', 'Knockout!');
  else if (s.player <= 0) done(s, 'loss', 'Knocked out');
}
function finishRound(s) {
  s.block = false; s.dodge = null; s.counterUntil = 0; s.attack = null;
  if (s.round === 3) {
    const diff = Math.round((s.dealt - s.received) * 10) / 10;
    done(s, diff > 0 ? 'win' : diff < 0 ? 'loss' : 'draw', diff > 0 ? 'Points victory' : diff < 0 ? 'Points defeat' : 'Draw on points');
  } else { s.phase = 'break'; s.message = 'Round complete. Take a breath.'; }
}
export function nextRound(s) {
  if (s.phase !== 'break') return s;
  s.round++; s.clock = ROUND_MS; s.phase = 'guard'; s.nextAt = s.t + 900;
  s.stamina = Math.min(100, s.stamina + 32); s.attackUntil = s.t; s.dodgeUntil = s.t;
  s.poseUntil = s.t; s.moveUntil = s.t; s.message = 'New round. Watch the gloves.';
  return s;
}
function transition(s) {
  const d = DIVISIONS[s.division];
  if (s.phase === 'guard') {
    s.attack = PATTERN[s.pattern++ % PATTERN.length]; s.phase = 'windup';
    s.nextAt = s.t + d.cue;
    s.message = s.attack.name.toUpperCase() + ' · DODGE ' + s.attack.dodge.toUpperCase();
  } else if (s.phase === 'windup') {
    const avoided = s.dodge === s.attack.dodge && s.dodgeUntil > s.t;
    const blocked = !avoided && s.block && s.stamina >= 8 && s.attackUntil <= s.t;
    let damage = d.damage;
    if (avoided) { damage = 0; s.dodges++; s.counterUntil = s.t + 920; s.message = 'PERFECT DODGE · COUNTER!'; }
    else if (blocked) { damage = d.damage * .22; s.blocks++; s.stamina -= 8; s.counterUntil = s.t + 550; s.message = 'BLOCKED · QUICK COUNTER!'; }
    else { s.message = 'HIT TAKEN · reset your guard'; s.counterUntil = 0; }
    damage = Math.min(s.player, damage); s.player -= damage; s.received += damage;
    s.phase = 'strike'; s.nextAt = s.t + 210; knockouts(s);
  } else if (s.phase === 'strike') {
    s.phase = 'recovery'; s.nextAt = s.t + d.rest; if (!s.counterUntil) s.message = 'OPEN · pick your punch';
  } else if (s.phase === 'recovery') {
    s.phase = 'guard'; s.nextAt = s.t + 680;
    s.counterUntil = 0; s.message = 'Guard up · watch for the cue';
  }
}
// Fixed event boundaries make equivalent elapsed steps yield the same result.
export function advance(s, ms) {
  if (s.phase === 'break' || s.phase === 'finished' || !Number.isFinite(ms) || ms <= 0) return s;
  let remaining = Math.min(ms, 10000);
  while (remaining > 0 && !['break','finished'].includes(s.phase)) {
    const dt = Math.min(remaining, s.clock, Math.max(0, s.nextAt - s.t));
    if (dt > 0) {
      const regen = s.block ? 2 : 13 + s.training * 1.6;
      s.stamina = clamp(s.stamina + dt * regen / 1000, 0, 100);
      s.t += dt; s.clock -= dt; remaining -= dt;
    }
    if (s.clock <= .000001) finishRound(s);
    else if (s.nextAt <= s.t + .000001) transition(s);
    else if (dt <= 0) break;
  }
  return s;
}
export function setBlock(s, held) {
  s.block = Boolean(held) && !['break','finished'].includes(s.phase);
  return s;
}
export function act(s, move) {
  if (['break','finished'].includes(s.phase)) return false;
  if (move === 'left' || move === 'right') {
    if (s.stamina < 11 || s.dodgeUntil > s.t || s.attackUntil > s.t) return false;
    s.stamina -= 11; s.dodge = move; s.dodgeUntil = s.t + 410;
    s.lastMove = move; s.moveUntil = s.dodgeUntil;
    s.message = 'Slip ' + move; return true;
  }
  const m = MOVES[move]; if (!m || s.stamina < m.cost || s.attackUntil > s.t || s.dodgeUntil > s.t || s.block) return false;
  s.stamina -= m.cost; s.attackUntil = s.t + m.lock;
  s.lastMove = move; s.moveUntil = s.t + 220; s.thrown++;
  const counter = s.counterUntil > s.t;
  // Opponent visibly guards except when striking or recovering. Punching into
  // the guard deals only chip damage; it doesn't interrupt the telegraph.
  const open = s.phase === 'strike' || s.phase === 'recovery';
  let damage = m.damage * (counter ? 1.5 : open ? 1 : (1 - DIVISIONS[s.division].guard));
  damage = Math.min(s.opponent, damage);
  s.opponent -= damage; s.dealt += damage;
  if (open || counter) { s.landed++; s.poseUntil = s.t + 220; }
  if (counter) { s.counters++; s.counterUntil = 0; s.message = 'COUNTER LANDED!'; }
  else s.message = open ? 'Clean ' + move : 'Caught on the guard';
  knockouts(s); return true;
}
export function settle(save, fight) {
  const s = normaliseSave(save);
  if (!fight?.result || fight.awarded || fight.phase !== 'finished') return s;
  fight.awarded = true;
  const { result } = fight.result;
  if (result === 'win') {
    s.wins++; s.credits += 60 + fight.division * 30;
    if (fight.division === DIVISIONS.length - 1) s.titles++;
    else s.unlocked = Math.max(s.unlocked, fight.division + 1);
  } else if (result === 'loss') s.losses++;
  else s.draws++;
  return s;
}
