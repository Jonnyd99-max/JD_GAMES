// Pure race-day logic shared by the game and deterministic tests.
// Randomness is injectable so every behaviour below can be tested exactly.

const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));

// The tree: amber after a short staging pause, then green after a genuinely
// unpredictable hold. Learning a fixed rhythm no longer works.
export function treeTiming(random = Math.random) {
  const amberDelay = 900 + clamp01(random()) * 900;      // 0.9–1.8s to amber
  const greenHold = 700 + clamp01(random()) * 1800;      // 0.7–2.5s amber→green
  return { amberDelay, greenDelay: amberDelay + greenHold };
}

// Engaging first gear before green is a red-light foul, like real drag racing.
export function isFalseStart(phase) {
  return phase === 'READY' || phase === 'AMBER';
}

// Reaction time quality, shown on the timeslip.
export function reactionRating(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  if (seconds < 0) return 'RED LIGHT';
  if (seconds <= 0.15) return 'PRO';
  if (seconds <= 0.3) return 'SHARP';
  if (seconds <= 0.55) return 'STEADY';
  return 'SLEEPY';
}

// Rivals are no longer metronomes. Each race they get reaction jitter, a
// small pace swing, and occasionally a bogged launch or a sloppy shift
// (modelled as a brief acceleration dip part-way down the track).
export function rivalVariance(profile, random = Math.random) {
  const roll = () => clamp01(random());
  const reaction = Math.max(0.05, profile.reaction + (roll() - 0.5) * 0.35);
  const pace = 0.97 + roll() * 0.055;                    // ±~3% pace swing
  const bogged = roll() < 0.12;                          // poor launch
  const sloppyShift = roll() < 0.18;                     // mid-track dip
  return {
    ...profile,
    reaction,
    launch: profile.launch * (bogged ? 0.55 : 1),
    acceleration: profile.acceleration * pace,
    topSpeed: profile.topSpeed * (0.99 + roll() * 0.02),
    dip: sloppyShift ? { from: 2.2 + roll() * 2.5, seconds: 0.45, factor: 0.55 } : null,
    form: bogged ? 'bogged launch' : sloppyShift ? 'sloppy shift' : pace > 1.015 ? 'on form' : pace < 0.985 ? 'off pace' : 'clean run',
  };
}

// Speed of a rival at time t, honouring reaction, launch ramp and any dip.
export function rivalSpeedAt(profile, t) {
  if (t < profile.reaction) return 0;
  const run = t - profile.reaction;
  let speed = Math.min(profile.topSpeed, profile.launch + run * profile.acceleration);
  if (profile.dip && run >= profile.dip.from && run < profile.dip.from + profile.dip.seconds) {
    // A sloppy shift stalls progress rather than reversing it.
    const dipSpeed = Math.min(profile.topSpeed,
      profile.launch + profile.dip.from * profile.acceleration);
    speed = Math.min(speed, dipSpeed + (run - profile.dip.from) * profile.acceleration * profile.dip.factor);
  }
  return speed;
}

// Split markers for the timeslip (metres).
export const SPLITS = [
  { id: 'sixty', label: '60 FT', metres: 18.288 },
  { id: 'eighth', label: '⅛ MILE', metres: 201.168 },
  { id: 'quarter', label: '¼ MILE', metres: 402.336 },
];

export function splitCrossed(previous, next, metres) {
  return previous < metres && next >= metres;
}

export function formatSeconds(value) {
  return Number.isFinite(value) ? value.toFixed(2) + ' S' : '—';
}

// One-line margin summary for the results screen.
export function marginSummary({ win, playerTime, cpuTime, foul }) {
  if (foul) return 'RED LIGHT — FOUL START';
  if (!Number.isFinite(playerTime)) return '';
  if (!Number.isFinite(cpuTime)) return win ? 'WIN BY A MILE' : '';
  const gap = Math.abs(cpuTime - playerTime);
  return `${win ? 'WON' : 'LOST'} BY ${gap.toFixed(2)} S`;
}

// --- Burnout / tyre temperature -------------------------------------------
// Before staging, holding the throttle in neutral spins the tyres up to
// temperature. Cold tyres wheelspin off the line; overheated tyres bog.
// The sweet spot has to be held, not just reached: feather the throttle.
export const TYRE_START = 25;          // degrees, cold in the lanes
export const TYRE_OPTIMAL = [58, 86];  // grip window
export function tickTyre(temp, dt, { throttle = false, rpm = 900 } = {}) {
  const t = Number.isFinite(temp) ? temp : TYRE_START;
  const step = Math.max(0, Math.min(0.1, Number(dt) || 0));
  // Heating needs real revs; idling or gentle blips barely warm the rubber.
  const heat = throttle && rpm > 2600 ? 30 * Math.min(1, (rpm - 2600) / 2400) + 6 : 0;
  const cool = heat ? 0 : 7;
  return Math.max(15, Math.min(115, t + (heat - cool) * step));
}
export function tyreRating(temp) {
  if (!Number.isFinite(temp)) return 'COLD';
  if (temp < 42) return 'COLD';
  if (temp < TYRE_OPTIMAL[0]) return 'WARMING';
  if (temp <= TYRE_OPTIMAL[1]) return 'OPTIMAL';
  if (temp <= 98) return 'HOT';
  return 'OVERHEATED';
}
// Grip multiplier for the first moments off the line.
export function tyreGrip(temp) {
  switch (tyreRating(temp)) {
    case 'OPTIMAL': return 1.12;
    case 'WARMING': return 0.92;
    case 'HOT': return 0.88;
    case 'OVERHEATED': return 0.68;   // bogs down, rubber gone greasy
    default: return 0.62;             // cold: wheelspin
  }
}
// Launch verdict combining staged revs and tyre temperature. Temperature
// can ruin a perfect-rev launch, and perfect tyres can't save bad revs.
export function launchVerdict(stagedRpm, tyreTemp) {
  const rating = tyreRating(tyreTemp);
  if (rating === 'OVERHEATED') return 'BOGGED';
  if (rating === 'COLD' && stagedRpm >= 3000) return 'WHEELSPIN';
  if (stagedRpm > 4800) return 'WHEELSPIN';
  if (stagedRpm >= 3000 && stagedRpm <= 4000) return rating === 'OPTIMAL' ? 'PERFECT' : 'GOOD';
  if (stagedRpm >= 2200) return 'GOOD';
  return 'SLOW';
}
