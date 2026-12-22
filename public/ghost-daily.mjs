// Ghost racing + daily challenge: pure, deterministic logic shared by the
// game and tests. No DOM, no storage — callers pass saves/dates in.

// --- Ghost racing ----------------------------------------------------------
// A ghost is the player's best finished run in one car, sampled as distance
// (metres) every GHOST_STEP seconds from green. Time is implicit in the
// sample index, so a whole ghost is one compact array in the save/export.
export const GHOST_STEP = 0.2;
export const GHOST_MAX_SAMPLES = 200;          // 40s ceiling, races are ~6-15s
export const QUARTER_MILE = 402.336;

const round1 = v => Math.round(v * 10) / 10;

// Validate/sanitise one ghost from a save or import. Anything malformed,
// non-monotonic or implausible is dropped rather than trusted.
export function cleanGhost(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const time = Number(raw.time);
  if (!Number.isFinite(time) || time < 3 || time > 40) return null;
  if (!Array.isArray(raw.distances) || raw.distances.length < 2) return null;
  // Samples are on a fixed grid from green (reaction included): a trimmed
  // or padded array would replay at the wrong speed, so reject it outright
  // (the rest of the save/career is untouched — see cleanGhosts).
  const expected = Math.floor(time / GHOST_STEP) + 1;
  if (raw.distances.length < expected - 1 || raw.distances.length > expected + 1) return null;
  const distances = [];
  let previous = 0;
  for (const value of raw.distances.slice(0, GHOST_MAX_SAMPLES)) {
    const d = Number(value);
    if (!Number.isFinite(d) || d < previous || d > QUARTER_MILE) return null;
    distances.push(round1(d));
    previous = d;
  }
  // A real best run crosses the finish line.
  if (distances[distances.length - 1] < QUARTER_MILE - 1) return null;
  return { time: Math.round(time * 1000) / 1000, distances };
}

export function cleanGhosts(raw, validCarIds = null) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const ghosts = {};
  for (const [carId, ghost] of Object.entries(input)) {
    if (validCarIds && !validCarIds.has(carId)) continue;
    const cleaned = cleanGhost(ghost);
    if (cleaned) ghosts[carId] = cleaned;
  }
  return ghosts;
}

// Build a ghost from live samples [{t, dist}] recorded during a race.
// Resamples onto the fixed GHOST_STEP grid by interpolation, so playback is
// frame-rate independent and deterministic.
export function makeGhost(samples, finishTime) {
  if (!Array.isArray(samples) || !Number.isFinite(finishTime)) return null;
  const points = samples
    .filter(s => Number.isFinite(s?.t) && Number.isFinite(s?.dist))
    .sort((a, b) => a.t - b.t);
  if (!points.length) return null;
  const count = Math.min(GHOST_MAX_SAMPLES, Math.floor(finishTime / GHOST_STEP) + 1);
  const distances = [];
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    const t = i * GHOST_STEP;
    while (cursor < points.length - 1 && points[cursor + 1].t <= t) cursor++;
    const a = points[cursor], b = points[Math.min(cursor + 1, points.length - 1)];
    const span = b.t - a.t;
    const frac = span > 0 ? Math.max(0, Math.min(1, (t - a.t) / span)) : 0;
    distances.push(round1(Math.max(0, Math.min(QUARTER_MILE, a.dist + (b.dist - a.dist) * frac))));
  }
  distances[distances.length - 1] = QUARTER_MILE;
  return cleanGhost({ time: finishTime, distances });
}

// Ghost distance (metres) at race time t, linearly interpolated between
// samples. Before green the ghost sits on the line; after its finish time
// it stays at the line. Pure function of (ghost, t): same input, same spot.
export function ghostDistanceAt(ghost, t) {
  const cleaned = ghost?.distances ? ghost : cleanGhost(ghost);
  if (!cleaned || !Number.isFinite(t) || t <= 0) return 0;
  if (t >= cleaned.time) return QUARTER_MILE;
  const pos = t / GHOST_STEP;
  const index = Math.floor(pos);
  const a = cleaned.distances[Math.min(index, cleaned.distances.length - 1)];
  const b = cleaned.distances[Math.min(index + 1, cleaned.distances.length - 1)];
  return a + (b - a) * (pos - index);
}

// Keep whichever ghost is faster. Returns {ghost, isNewBest}.
export function betterGhost(existing, candidate) {
  const oldGhost = cleanGhost(existing), newGhost = cleanGhost(candidate);
  if (!newGhost) return { ghost: oldGhost, isNewBest: false };
  if (!oldGhost || newGhost.time < oldGhost.time) return { ghost: newGhost, isNewBest: true };
  return { ghost: oldGhost, isNewBest: false };
}

// --- Daily challenge -------------------------------------------------------
// One deterministic challenge per calendar day per class: same rival, same
// conditions, same rival form for everyone who plays that class that day.
// The seed is a string hash of date+class, so it needs no server and is
// identical across devices/browsers.
export function hashSeed(text) {
  let h = 2166136261;                       // FNV-1a
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
// mulberry32: small, fast, deterministic PRNG from a 32-bit seed.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DAILY_CONDITIONS = [
  { id: 'perfect', name: 'Perfect conditions', detail: 'Warm track, still air. No excuses.', grip: 1.03, rivalPace: 1 },
  { id: 'cold', name: 'Cold track', detail: 'Tyres take longer to bite. Burnout matters.', grip: 0.95, rivalPace: 0.99 },
  { id: 'tailwind', name: 'Tailwind', detail: 'Wind down the strip helps everyone.', grip: 1, rivalPace: 1.02 },
  { id: 'headwind', name: 'Headwind', detail: 'Pushing air all the way. Top end suffers.', grip: 1, rivalPace: 0.98 },
  { id: 'damp', name: 'Damp surface', detail: 'Greasy launch pad. Feather it off the line.', grip: 0.92, rivalPace: 0.97 },
  { id: 'hot', name: 'Hot track', detail: 'Sticky surface, easy to overheat tyres.', grip: 1.05, rivalPace: 1.01 },
];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const isDateString = value => typeof value === 'string' && DATE_RE.test(value);
export const dateString = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export function previousDateString(value) {
  if (!isDateString(value)) return null;
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

// The day's challenge for a class. `carsInClass` is the five opponent ids in
// variant order. Deterministic: same date + class => same rival/conditions.
export function dailyChallenge(date, classId, carsInClass) {
  const day = isDateString(date) ? date : dateString();
  const cars = Array.isArray(carsInClass) ? carsInClass.filter(Boolean) : [];
  if (!cars.length) return null;
  const random = seededRandom(hashSeed(`jd-daily:${day}:${classId}`));
  const opponentId = cars[Math.floor(random() * cars.length)];
  const condition = DAILY_CONDITIONS[Math.floor(random() * DAILY_CONDITIONS.length)];
  // Rival form seed: feed rivalVariance() a seeded RNG so the rival's
  // reaction/pace/dip match for the same local date+class. This is a casual local seed, not anti-cheat: the device clock and offline save are editable, so no global fairness is promised.
  const formSeed = hashSeed(`jd-daily-form:${day}:${classId}:${opponentId}`);
  return { date: day, classId, opponentId, condition, formSeed };
}

// Daily save state: last scored date, consecutive-day attempt streak, best.
export function cleanDaily(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const streak = Number.isSafeInteger(input.streak) && input.streak > 0 ? Math.min(input.streak, 9999) : 0;
  const bestStreak = Number.isSafeInteger(input.bestStreak) && input.bestStreak > 0
    ? Math.max(Math.min(input.bestStreak, 9999), streak) : streak;
  return {
    lastScoredDate: isDateString(input.lastScoredDate) ? input.lastScoredDate : null,
    streak, bestStreak,
    lastResult: ['win', 'loss', 'foul'].includes(input.lastResult) ? input.lastResult : null,
  };
}

// Can today's attempt still score? One scored attempt per day; after that
// the same challenge is practice-only.
export function dailyScoredAvailable(daily, date) {
  return cleanDaily(daily).lastScoredDate !== date;
}

// Reward for the scored attempt, on top of the normal race prize. Winning
// pays by class and grows with the streak; finishing a loss pays a token;
// a foul burns the attempt and pays nothing (same rule as everywhere else).
export const DAILY_CLASS_BONUS = [1000, 2000, 3500, 6000, 10000];
export function dailyReward({ win = false, foul = false, classIndex = 0, streak = 1 } = {}) {
  if (foul) return 0;
  const base = DAILY_CLASS_BONUS[Math.max(0, Math.min(DAILY_CLASS_BONUS.length - 1, classIndex))] || DAILY_CLASS_BONUS[0];
  if (!win) return Math.floor(base * 0.2);
  const streakBonus = Math.min(0.5, Math.max(0, streak - 1) * 0.1);   // +10%/day, cap +50%
  return Math.floor(base * (1 + streakBonus));
}

// Record a scored daily attempt. Streak counts consecutive calendar days
// with a scored attempt (win, loss or foul — showing up is the streak);
// missing a day resets it to 1 on the next attempt. Re-recording the same
// date is a no-op, so a duplicate finish event can't double-pay.
export function recordDaily(daily, { date, win = false, foul = false, classIndex = 0 } = {}) {
  const current = cleanDaily(daily);
  if (!isDateString(date) || current.lastScoredDate === date) {
    return { daily: current, reward: 0, streak: current.streak, scored: false };
  }
  const streak = current.lastScoredDate === previousDateString(date) ? current.streak + 1 : 1;
  const next = {
    lastScoredDate: date, streak,
    bestStreak: Math.max(current.bestStreak, streak),
    lastResult: foul ? 'foul' : win ? 'win' : 'loss',
  };
  return { daily: next, reward: dailyReward({ win, foul, classIndex, streak }), streak, scored: true };
}
