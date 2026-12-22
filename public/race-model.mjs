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
// Sparky fairness pass: the READY window is wide (52-90), heating tapers
// inside it so full throttle gives ~2.3s in the window (was ~0.8s), and
// cooling is slow enough to stage after releasing. The tree only arms once
// tyres first reach READY (or after a 7s timeout), so holding the throttle
// until green no longer guarantees overheated tyres.
export const TYRE_START = 25;          // degrees, cold in the lanes
export const TYRE_OPTIMAL = [52, 90];  // READY grip window
export function tickTyre(temp, dt, { throttle = false, rpm = 900 } = {}) {
  const t = Number.isFinite(temp) ? temp : TYRE_START;
  const step = Math.max(0, Math.min(0.1, Number(dt) || 0));
  // Heating needs real revs; idling or gentle blips barely warm the rubber.
  let heat = throttle && rpm > 2600 ? 30 * Math.min(1, (rpm - 2600) / 2400) + 6 : 0;
  if (heat && t >= TYRE_OPTIMAL[0] && t <= TYRE_OPTIMAL[1]) heat *= 0.45; // taper in READY zone
  const cool = heat ? 0 : 3.5;
  return Math.max(15, Math.min(115, t + (heat - cool) * step));
}
export function tyreRating(temp) {
  if (!Number.isFinite(temp)) return 'COLD';
  if (temp < 40) return 'COLD';
  if (temp < TYRE_OPTIMAL[0]) return 'WARMING';
  if (temp <= TYRE_OPTIMAL[1]) return 'READY';
  if (temp <= 100) return 'HOT';
  return 'OVERHEATED';
}
// Grip multiplier for the first moments off the line.
export function tyreGrip(temp) {
  switch (tyreRating(temp)) {
    case 'READY': return 1.12;
    case 'WARMING': return 0.92;
    case 'HOT': return 0.88;
    case 'OVERHEATED': return 0.68;   // bogs down, rubber gone greasy
    default: return 0.62;             // cold: wheelspin
  }
}
// Launch verdict combining staged revs and tyre temperature. Temperature
// can ruin a perfect-rev launch, and perfect tyres can't save bad revs.
// Rev bands are forgiving: a binary touch pedal cannot hold exact revs.
export function launchVerdict(stagedRpm, tyreTemp) {
  const rating = tyreRating(tyreTemp);
  if (rating === 'OVERHEATED') return 'BOGGED';
  if (rating === 'COLD' && stagedRpm >= 2800) return 'WHEELSPIN';
  if (stagedRpm > 5200) return 'WHEELSPIN';
  if (stagedRpm >= 2800 && stagedRpm <= 4600) return rating === 'READY' ? 'PERFECT' : 'GOOD';
  if (stagedRpm >= 2200) return 'GOOD';
  return 'SLOW';
}
// Plain-language reason a launch was poor, shown immediately at launch.
export function launchReason(stagedRpm, tyreTemp) {
  const rating = tyreRating(tyreTemp), verdict = launchVerdict(stagedRpm, tyreTemp);
  if (verdict === 'PERFECT') return 'TYRES READY • REVS SPOT ON';
  if (rating === 'OVERHEATED') return 'TYRES OVERHEATED — RELEASE EARLIER';
  if (rating === 'COLD') return 'TYRES COLD — LONGER BURNOUT';
  if (stagedRpm > 5200) return 'TOO MANY REVS — FEATHER THE PEDAL';
  if (stagedRpm < 2200) return 'TOO FEW REVS — BUILD TO 3,000-4,000';
  if (rating === 'HOT') return 'TYRES HOT — RELEASE SOONER';
  if (rating === 'WARMING') return 'TYRES WARMING — A TOUCH MORE BURNOUT';
  return 'TYRES READY';
}
// The tree arms when tyres first reach READY, or after 7s so a player who
// never does a burnout still races (on cold tyres, their choice).
export function treeShouldArm(tyreTemp, burnoutSeconds) {
  return tyreTemp >= TYRE_OPTIMAL[0] || burnoutSeconds >= 7;
}
