// Pure model for Darts 501: board geometry, scoring, checkouts, swipe
// mapping, rival simulation, match state and save handling. No DOM here so
// every rule is unit-testable.

export const SAVE_KEY = 'jd-darts-v1';
// Clockwise from the top, standard board order.
export const SEGMENTS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
// Radii in board units (1 = outside edge of the double ring). Slightly
// generous bull/treble vs a real board so phone play feels fair.
export const RADII = { innerBull: 0.05, outerBull: 0.115, trebleIn: 0.55, trebleOut: 0.63, doubleIn: 0.91, doubleOut: 1 };
export const BOGEY = [159, 162, 163, 165, 166, 168, 169];

// Player difficulty. Tap-aim is a timing game: the release point sways
// around the chosen aim (more on darts 2 and 3), and even a perfectly timed
// throw has real spread, so parking on T20 and pressing THROW three times
// no longer prints 180s. Swipe stays the skill shot, with a wider spread
// than the original release.
export const DIFFICULTIES = {
  casual: { label: 'CASUAL', sway: [0.028, 0.038, 0.05], tapSigma: [0.034, 0.04, 0.048], swipeSigma: 0.82 },
  pro: { label: 'PRO', sway: [0.042, 0.054, 0.07], tapSigma: [0.044, 0.05, 0.058], swipeSigma: 1 },
  elite: { label: 'ELITE', sway: [0.055, 0.07, 0.09], tapSigma: [0.054, 0.062, 0.072], swipeSigma: 1.22 },
};
export const difficultyOf = name => DIFFICULTIES[name] || DIFFICULTIES.pro;

export const RIVALS = [
  { name: 'Eddie Vale', nick: 'Steady Eddie', round: 'Round 1', avg: 52, sets: 2, colour: '#38bdf8', shirt: '#0c4a6e' },
  { name: 'Marco Ruiz', nick: 'The Matador', round: 'Round 2', avg: 60, sets: 2, colour: '#f87171', shirt: '#7f1d1d' },
  { name: 'Callum Reid', nick: 'Highlander', round: 'Round 3', avg: 68, sets: 2, colour: '#4ade80', shirt: '#14532d' },
  { name: 'Viktor Petrov', nick: 'The Wall', round: 'Last 16', avg: 75, sets: 3, colour: '#a78bfa', shirt: '#4c1d95' },
  { name: 'Jack Mercer', nick: 'The Jackhammer', round: 'Quarter-final', avg: 82, sets: 3, colour: '#fbbf24', shirt: '#78350f' },
  { name: 'Danny Okafor', nick: 'Dynamo', round: 'Semi-final', avg: 89, sets: 3, colour: '#fb923c', shirt: '#7c2d12' },
  { name: 'Rory Quinn', nick: 'The Surgeon', round: 'Semi-final', avg: 95, sets: 4, colour: '#2dd4bf', shirt: '#134e4a' },
  { name: 'Marcus Doyle', nick: 'The Machine', round: 'THE FINAL', avg: 101, sets: 4, colour: '#e879f9', shirt: '#701a75' },
];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Score a dart landing at board coordinates (x right, y up, 1 = double edge).
export function scoreAt(x, y) {
  const r = Math.hypot(x, y);
  if (r > RADII.doubleOut) return { value: 0, mult: 0, score: 0, label: 'MISS', isDouble: false, x, y };
  if (r <= RADII.innerBull) return { value: 25, mult: 2, score: 50, label: 'BULL', isDouble: true, x, y };
  if (r <= RADII.outerBull) return { value: 25, mult: 1, score: 25, label: '25', isDouble: false, x, y };
  // Angle clockwise from top, each segment 18 degrees, 20 centred at top.
  let deg = Math.atan2(x, y) * 180 / Math.PI; // 0 at top, + clockwise
  if (deg < 0) deg += 360;
  const idx = Math.floor(((deg + 9) % 360) / 18);
  const value = SEGMENTS[idx];
  if (r >= RADII.doubleIn) return { value, mult: 2, score: value * 2, label: 'D' + value, isDouble: true, x, y };
  if (r >= RADII.trebleIn && r <= RADII.trebleOut) return { value, mult: 3, score: value * 3, label: 'T' + value, isDouble: false, x, y };
  return { value, mult: 1, score: value, label: String(value), isDouble: false, x, y };
}

// Centre coordinates of a named target, e.g. 'T20', 'D16', '20', 'BULL', '25'.
export function targetPoint(label) {
  if (label === 'BULL') return { x: 0, y: 0 };
  if (label === '25') return { x: 0, y: (RADII.innerBull + RADII.outerBull) / 2 };
  const m = /^([DT]?)(\d+)$/.exec(label);
  if (!m) return { x: 0, y: 0 };
  const value = Number(m[2]);
  const idx = SEGMENTS.indexOf(value);
  const ang = idx * 18 * Math.PI / 180; // clockwise from top
  const r = m[1] === 'D' ? (RADII.doubleIn + RADII.doubleOut) / 2
    : m[1] === 'T' ? (RADII.trebleIn + RADII.trebleOut) / 2
    : 0.78;
  return { x: Math.sin(ang) * r, y: Math.cos(ang) * r };
}

// Apply darts thrown in order to a remaining score.
// Returns { remaining, bust, checkout, used } — bust reverts the whole visit.
export function applyVisit(remaining, darts) {
  let left = remaining;
  for (let i = 0; i < darts.length; i++) {
    const d = darts[i];
    left -= d.score;
    if (left < 0 || left === 1) return { remaining, bust: true, checkout: false, used: i + 1 };
    if (left === 0) {
      if (d.isDouble) return { remaining: 0, bust: false, checkout: true, used: i + 1 };
      return { remaining, bust: true, checkout: false, used: i + 1 };
    }
  }
  return { remaining: left, bust: false, checkout: false, used: darts.length };
}

const ALL_DARTS = (() => {
  const list = [];
  for (let v = 1; v <= 20; v++) {
    list.push({ label: String(v), score: v, isDouble: false });
    list.push({ label: 'D' + v, score: v * 2, isDouble: true });
    list.push({ label: 'T' + v, score: v * 3, isDouble: false });
  }
  list.push({ label: '25', score: 25, isDouble: false });
  list.push({ label: 'BULL', score: 50, isDouble: true });
  return list;
})();

// Preferred finishing doubles (16 splits nicely, 20/8/12/10/4 are friendly).
const DOUBLE_PREF = { D16: 0, D20: 1, D8: 2, D12: 3, D10: 4, D4: 5, D18: 6, D6: 7, D14: 8, D2: 9, BULL: 10 };
const dartPref = d => d.label.startsWith('T') ? 20 - Number(d.label.slice(1))
  : d.label === 'BULL' ? 30 : d.label === '25' ? 25 : 40 - Number(d.label.replace('D', ''));

// Best checkout route for `remaining` with up to `dartsLeft` darts, or null.
export function checkoutRoute(remaining, dartsLeft = 3) {
  if (remaining < 2 || remaining > 170 || dartsLeft < 1) return null;
  let best = null, bestCost = Infinity;
  const consider = route => {
    const last = route[route.length - 1];
    const cost = route.length * 1000 + (DOUBLE_PREF[last.label] ?? 20) * 10
      + route.slice(0, -1).reduce((s, d) => s + dartPref(d) + (d.isDouble ? 120 : 0), 0);
    if (cost < bestCost) { bestCost = cost; best = route; }
  };
  for (const a of ALL_DARTS) {
    if (a.score === remaining && a.isDouble) consider([a]);
    if (dartsLeft < 2 || a.score >= remaining) continue;
    for (const b of ALL_DARTS) {
      if (a.score + b.score === remaining && b.isDouble) consider([a, b]);
      if (dartsLeft < 3 || a.score + b.score >= remaining - 1) continue;
      for (const c of ALL_DARTS) {
        if (a.score + b.score + c.score === remaining && c.isDouble) consider([a, b, c]);
      }
    }
  }
  return best ? best.map(d => d.label) : null;
}

// What to aim at: first dart of the checkout if there is one, a setup single
// to leave a friendly double when close, otherwise treble 20.
export function aimLabel(remaining, dartsLeft = 3) {
  const route = checkoutRoute(remaining, dartsLeft);
  if (route) return route[0];
  if (remaining <= 60 && remaining % 2 === 1) return String(Math.min(19, remaining - 32 > 0 ? remaining - 32 : 1));
  if (remaining <= 40 && remaining % 2 === 0) return 'D' + remaining / 2;
  // No checkout: set up a friendly double, never suggest a centre-bust
  // (e.g. T20 from 42-61 on the last dart).
  if (remaining <= 70) { const leave = remaining - 32; if (leave >= 1 && leave <= 20) return String(leave); }
  if (remaining <= 170 && dartsLeft === 1) return '20';
  return 'T20';
}

// Swipe -> predicted landing. dx/dyUp in px from swipe start, ms duration.
// Preview and release share this mapping, so the guide never lies: the only
// randomness at release is a small spread whose size the guide also shows.
export function swipeToShot(dx, dyUp, ms, difficulty = 'pro') {
  const x = clamp(dx / 165, -1.18, 1.18);
  const y = clamp((dyUp - 165) / 150, -1.18, 1.18);
  const speed = Math.hypot(dx, dyUp) / Math.max(40, ms); // px per ms
  // Sweet spot: a smooth flick around 0.55-1.25 px/ms is the tightest
  // throw in the game, but still a real dart's spread (sigma 0.04 on Pro,
  // roughly a two-in-three T20 rate from a perfectly placed guide), not a laser.
  let sigma;
  if (speed < 0.55) sigma = 0.058 - speed * 0.033;
  else if (speed <= 1.25) sigma = 0.04;
  else sigma = 0.04 + (speed - 1.25) * 0.06;
  sigma = clamp(sigma * difficultyOf(difficulty).swipeSigma, 0.02, 0.13);
  const power = clamp(speed / 1.6, 0, 1);
  return { x, y, sigma, speed, power, sweet: speed >= 0.55 && speed <= 1.25 };
}

// Hand sway for tap/keyboard aim: a smooth two-frequency drift around the
// chosen aim point. Amplitude grows across the visit, so dart 3 is the
// hardest to time. Deterministic in time so the guide can show it live and
// tests can simulate a player pressing THROW at a random moment.
export function handSway(timeMs, dartIndex = 0, difficulty = 'pro') {
  const amp = difficultyOf(difficulty).sway[clamp(Math.floor(dartIndex), 0, 2)];
  const t = (Number.isFinite(timeMs) ? timeMs : 0) / 1000 + dartIndex * 1.37;
  const pulse = Math.sin(t * 2.2), dir = t * 0.7;
  return {
    x: pulse * Math.cos(dir) * amp,
    y: pulse * Math.sin(dir) * amp * 0.85,
    amp,
  };
}

// Tap-aim throw at a moment in time: release point = aim + current sway,
// spread grows across the visit. `steady` marks the timing window where
// the sway is near zero — that is the moment to press THROW.
export function tapAimShot(aim, timeMs, dartIndex = 0, difficulty = 'pro') {
  const d = difficultyOf(difficulty);
  const idx = clamp(Math.floor(dartIndex), 0, 2);
  const sway = handSway(timeMs, idx, difficulty);
  const swayMag = Math.hypot(sway.x, sway.y);
  return {
    x: clamp(aim.x + sway.x, -1.18, 1.18),
    y: clamp(aim.y + sway.y, -1.18, 1.18),
    baseX: aim.x, baseY: aim.y, swayX: sway.x, swayY: sway.y, swayMag,
    sigma: d.tapSigma[idx], dartIndex: idx,
    steady: swayMag < Math.max(0.022, d.sway[idx] * 0.38), sweet: swayMag < Math.max(0.022, d.sway[idx] * 0.38),
  };
}

function gauss(rng) {
  let u = 0, v = 0;
  while (!u) u = rng();
  while (!v) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Throw at a point with gaussian spread sigma (board units).
export function throwAt(point, sigma, rng = Math.random) {
  return scoreAt(point.x + gauss(rng) * sigma, point.y + gauss(rng) * sigma);
}

// Rival accuracy: sigma chosen so simulated 3-dart averages track the
// advertised average (calibrated by simulation in tests).
const SIGMA_TABLE = [[45, 0.13], [52, 0.112], [60, 0.098], [68, 0.086], [75, 0.076], [82, 0.068], [89, 0.062], [95, 0.058], [101, 0.054], [110, 0.048]];
export function rivalSigma(avg) {
  const t = SIGMA_TABLE;
  if (avg <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) {
    if (avg <= t[i][0]) {
      const [a0, s0] = t[i - 1], [a1, s1] = t[i];
      return s0 + (s1 - s0) * (avg - a0) / (a1 - a0);
    }
  }
  return t[t.length - 1][1];
}

// One rival visit: aims at checkout route / T20, stops on bust/checkout.
export function rivalVisit(remaining, avg, rng = Math.random) {
  const sigma = rivalSigma(avg);
  const darts = [];
  let left = remaining;
  for (let i = 0; i < 3; i++) {
    const label = aimLabel(left, 3 - i);
    const dart = throwAt(targetPoint(label), sigma, rng);
    darts.push(dart);
    const res = applyVisit(remaining, darts);
    if (res.bust || res.checkout) return { darts, ...res };
    left = res.remaining;
  }
  return { darts, ...applyVisit(remaining, darts) };
}

// --- Match state -----------------------------------------------------------
// Leg: first to 0 from 501. Set: first to 3 legs. Match: first to rival.sets.
export function newMatch(rivalIndex) {
  return {
    rivalIndex, sets: [0, 0], legs: [0, 0], remaining: [501, 501],
    turn: 0, legStarter: 0, legDarts: [0, 0], winner: null, lastLeg: null,
  };
}

// Record a finished visit for `player` (0 = you, 1 = rival). Mutates and
// returns events: { bust, checkout, legWon, setWon, matchWon }.
export function recordVisit(match, player, darts) {
  const res = applyVisit(match.remaining[player], darts);
  match.legDarts[player] += res.used;
  const ev = { bust: res.bust, checkout: res.checkout, legWon: false, setWon: false, matchWon: false, scored: res.bust ? 0 : match.remaining[player] - res.remaining };
  if (res.checkout) {
    ev.legWon = true;
    match.legs[player]++;
    match.lastLeg = { winner: player, darts: match.legDarts[player] };
    if (match.legs[player] >= 3) {
      ev.setWon = true;
      match.sets[player]++;
      match.legs = [0, 0];
      if (match.sets[player] >= RIVALS[match.rivalIndex].sets) {
        ev.matchWon = true;
        match.winner = player;
      }
    }
    match.remaining = [501, 501];
    match.legDarts = [0, 0];
    match.legStarter = 1 - match.legStarter;
    match.turn = match.legStarter;
  } else {
    match.remaining[player] = res.remaining;
    match.turn = 1 - player;
  }
  return ev;
}

// --- Save ------------------------------------------------------------------
function cleanStats(st) {
  const num = (v, d = 0) => Number.isFinite(v) && v >= 0 ? Math.floor(v) : d;
  const matches = num(st.matches), darts = num(st.darts);
  const checkoutDarts = Math.min(darts, num(st.checkoutDarts));
  return {
    matches, wins: Math.min(matches, num(st.wins)), darts,
    points: Math.min(darts * 60, num(st.points)),
    max180: num(st.max180), ton40: num(st.ton40), ton: num(st.ton),
    checkoutDarts, checkouts: Math.min(checkoutDarts, num(st.checkouts)),
    bestLeg: num(st.bestLeg) >= 9 ? num(st.bestLeg) : null,
    bestCheckout: Math.min(170, num(st.bestCheckout)),
  };
}
export function normaliseSave(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const num = (v, d = 0) => Number.isFinite(v) && v >= 0 ? v : d;
  const st = s.stats && typeof s.stats === 'object' ? s.stats : {};
  const by = s.byDifficulty && typeof s.byDifficulty === 'object' ? s.byDifficulty : {};
  return {
    difficulty: DIFFICULTIES[s.difficulty] ? s.difficulty : 'pro',
    unlocked: clamp(Math.floor(num(s.unlocked)), 0, RIVALS.length - 1),
    champion: s.champion === true,
    stats: cleanStats(st),
    byDifficulty: Object.fromEntries(Object.keys(DIFFICULTIES).map(k =>
      [k, cleanStats(by[k] && typeof by[k] === 'object' ? by[k] : {})])),
  };
}

export function playerAverage(stats) {
  return stats.darts ? stats.points / stats.darts * 3 : 0;
}
export function checkoutPct(stats) {
  return stats.checkoutDarts ? stats.checkouts / stats.checkoutDarts * 100 : 0;
}
