// Pure model for 8-Ball Pool: table physics, simplified rules, AI shot
// choice and save handling. No DOM here so every rule is unit-testable.
//
// Coordinates are table units: playing surface 1000 x 500, origin top-left.
// A shot is fully deterministic given angle/power/spin — the guide line in
// the UI previews exactly the shot that will be played.

export const SAVE_KEY = 'jd-pool-v1';
export const TABLE = { w: 1000, h: 500, ballR: 14, pocketR: 31, midPocketR: 27 };
export const POCKETS = [
  { x: 0, y: 0, r: TABLE.pocketR }, { x: 500, y: -6, r: TABLE.midPocketR }, { x: 1000, y: 0, r: TABLE.pocketR },
  { x: 0, y: 500, r: TABLE.pocketR }, { x: 500, y: 506, r: TABLE.midPocketR }, { x: 1000, y: 500, r: TABLE.pocketR },
];
export const BALL_COLOURS = {
  1: '#facc15', 2: '#2563eb', 3: '#dc2626', 4: '#7c3aed', 5: '#f97316', 6: '#16a34a', 7: '#991b1b',
  8: '#111827', 9: '#facc15', 10: '#2563eb', 11: '#dc2626', 12: '#7c3aed', 13: '#f97316', 14: '#16a34a', 15: '#991b1b',
};
export const groupOf = id => id === 0 ? 'cue' : id === 8 ? 'eight' : id < 8 ? 'solid' : 'stripe';

export const RIVALS = [
  { name: 'Mick Doyle', nick: 'Pub Regular', round: 'Round 1', skill: .32, frames: 1, colour: '#38bdf8' },
  { name: 'Sana Iqbal', nick: 'The Banker', round: 'Round 2', skill: .44, frames: 1, colour: '#f87171' },
  { name: 'Tommy Reid', nick: 'Steady', round: 'Round 3', skill: .55, frames: 2, colour: '#4ade80' },
  { name: 'Vera Kova', nick: 'Ice Queen', round: 'Last 16', skill: .65, frames: 2, colour: '#a78bfa' },
  { name: 'Jack Mercer', nick: 'The Jackhammer', round: 'Quarter-final', skill: .74, frames: 2, colour: '#fbbf24' },
  { name: 'Danny Okafor', nick: 'Dynamo', round: 'Semi-final', skill: .82, frames: 3, colour: '#fb923c' },
  { name: 'Rory Quinn', nick: 'The Surgeon', round: 'Semi-final', skill: .89, frames: 3, colour: '#2dd4bf' },
  { name: 'Marcus Doyle', nick: 'The Machine', round: 'THE FINAL', skill: .95, frames: 3, colour: '#e879f9' },
];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const clone = o => JSON.parse(JSON.stringify(o));

// Standard rack: 8 in the middle, corners one solid one stripe.
const RACK = [[1], [11, 5], [2, 8, 13], [9, 6, 15, 3], [4, 14, 7, 10, 12]];
export function rackBalls() {
  const balls = [{ id: 0, x: 250, y: 250, vx: 0, vy: 0, potted: false }];
  const dx = TABLE.ballR * 1.74, dy = TABLE.ballR * 2.02;
  RACK.forEach((row, i) => row.forEach((id, j) => {
    balls.push({ id, x: 700 + i * dx, y: 250 + (j - i / 2) * dy, vx: 0, vy: 0, potted: false });
  }));
  return balls.sort((a, b) => a.id - b.id);
}

export function newFrame(breaker = 0) {
  return {
    balls: rackBalls(), turn: breaker, groups: [null, null], open: true,
    ballInHand: false, winner: null, shots: 0, breakShot: true,
  };
}
export function newMatch(rivalIndex = 0) {
  return { rivalIndex, frames: [0, 0], frameNo: 1, winner: null, frame: newFrame(0) };
}
export const ball = (state, id) => state.balls.find(b => b.id === id);
export const remaining = (state, group) =>
  state.balls.filter(b => !b.potted && groupOf(b.id) === group).length;
// What a player may legally hit first.
export function legalTargets(state, player) {
  const g = state.groups[player];
  if (state.open || !g) return state.balls.filter(b => !b.potted && b.id !== 0 && b.id !== 8).map(b => b.id);
  if (remaining(state, g) === 0) return [8];
  return state.balls.filter(b => !b.potted && groupOf(b.id) === g).map(b => b.id);
}

// Ghost-ball aim guide: where the cue must arrive to send `target` towards
// `pocket`, whether the paths are clear, and the cut angle.
export function aimGuide(state, targetId, pocketIndex) {
  const cue = ball(state, 0), target = ball(state, targetId), pocket = POCKETS[pocketIndex];
  if (!cue || !target || cue.potted || target.potted) return null;
  const tp = norm(pocket.x - target.x, pocket.y - target.y);
  const ghost = { x: target.x - tp.x * TABLE.ballR * 2, y: target.y - tp.y * TABLE.ballR * 2 };
  const cg = norm(ghost.x - cue.x, ghost.y - cue.y);
  const cut = Math.acos(clamp(cg.x * tp.x + cg.y * tp.y, -1, 1));
  const blocked = state.balls.some(b => !b.potted && b.id !== 0 && b.id !== targetId &&
    (distToSegment(b, cue, ghost) < TABLE.ballR * 1.9 || distToSegment(b, target, pocket) < TABLE.ballR * 1.9));
  return {
    angle: Math.atan2(cg.y, cg.x), ghost, targetDir: tp, cueDir: cg, cut,
    cueDist: Math.hypot(ghost.x - cue.x, ghost.y - cue.y),
    targetDist: Math.hypot(pocket.x - target.x, pocket.y - target.y),
    blocked, feasible: cut < 1.45 && !blocked,
  };
}
const norm = (x, y) => { const d = Math.hypot(x, y) || 1; return { x: x / d, y: y / d }; };
function distToSegment(p, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y, len2 = vx * vx + vy * vy || 1;
  const t = clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / len2, 0, 1);
  return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
}

// Simulate one shot to rest. spin: {x: side -1..1, y: top(+)/back(-)}.
// Returns final balls, potted ids, first contact, rail-after-contact flag,
// animation frames and event list. Deterministic.
export function simulateShot(state, { angle, power, spin = { x: 0, y: 0 } }) {
  const balls = clone(state.balls);
  const cue = balls.find(b => b.id === 0);
  const speed = 180 + clamp(power, 0, 1) * 1420;
  cue.vx = Math.cos(angle) * speed; cue.vy = Math.sin(angle) * speed;
  let spinX = clamp(spin.x || 0, -1, 1), spinY = clamp(spin.y || 0, -1, 1);
  let spinApplied = false;
  const potted = [], events = [], frames = [];
  let firstContact = null, railAfterContact = false, contactMade = false;
  const dt = 1 / 240, friction = 150; // units/s^2 rolling resistance
  for (let step = 0; step < 240 * 14; step++) {
    let moving = false;
    for (const b of balls) {
      if (b.potted) continue;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp < 4) { b.vx = 0; b.vy = 0; continue; }
      moving = true;
      // Follow/draw: spin pushes the cue along its original line after contact.
      if (b.id === 0 && spinApplied && Math.abs(spinY) > .02) {
        b.vx += Math.cos(angle) * spinY * 260 * dt;
        b.vy += Math.sin(angle) * spinY * 260 * dt;
      }
      const dec = Math.max(0, sp - friction * dt) / sp;
      b.vx *= dec; b.vy *= dec;
      b.x += b.vx * dt; b.y += b.vy * dt;
      // Pockets first so jaw shots can drop.
      for (const p of POCKETS) {
        if (Math.hypot(b.x - p.x, b.y - p.y) < p.r) {
          b.potted = true; b.vx = 0; b.vy = 0; potted.push(b.id);
          events.push({ type: 'pot', id: b.id, step });
          break;
        }
      }
      if (b.potted) continue;
      // Cushions (with side-spin kick for the cue).
      const r = TABLE.ballR;
      if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx) * .82; if (b.id === 0) b.vy += spinX * 90; rail(b); }
      if (b.x > TABLE.w - r) { b.x = TABLE.w - r; b.vx = -Math.abs(b.vx) * .82; if (b.id === 0) b.vy -= spinX * 90; rail(b); }
      if (b.y < r) { b.y = r; b.vy = Math.abs(b.vy) * .82; if (b.id === 0) b.vx -= spinX * 90; rail(b); }
      if (b.y > TABLE.h - r) { b.y = TABLE.h - r; b.vy = -Math.abs(b.vy) * .82; if (b.id === 0) b.vx += spinX * 90; rail(b); }
    }
    function rail(b) {
      events.push({ type: 'rail', id: b.id, step });
      if (contactMade) railAfterContact = true;
      if (b.id === 0) spinX *= .55;
    }
    // Ball-ball collisions: equal mass, near-elastic.
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j];
      if (a.potted || b.potted) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = TABLE.ballR * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d, overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap; b.x += nx * overlap; b.y += ny * overlap;
      const p = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (p <= 0) continue;
      const rest = .96;
      a.vx -= p * nx * rest; a.vy -= p * ny * rest;
      b.vx += p * nx * rest; b.vy += p * ny * rest;
      events.push({ type: 'click', a: a.id, b: b.id, step, force: p });
      if (!contactMade && (a.id === 0 || b.id === 0)) {
        contactMade = true; spinApplied = true;
        firstContact = a.id === 0 ? b.id : a.id;
      }
    }
    spinY *= (1 - dt * .55);
    if (step % 4 === 0) frames.push(balls.map(b => ({ id: b.id, x: b.x, y: b.y, potted: b.potted })));
    if (!moving) break;
  }
  frames.push(balls.map(b => ({ id: b.id, x: b.x, y: b.y, potted: b.potted })));
  return { balls, potted, firstContact, railAfterContact, events, frames };
}

// Apply simplified 8-ball rules to a simulated shot. Mutates a copy.
export function applyShot(state, result) {
  const s = clone(state), player = s.turn, other = 1 - player;
  s.balls = clone(result.balls); s.shots++;
  const potted = result.potted.filter(id => id !== 0);
  const cuePotted = result.potted.includes(0);
  const eightPotted = potted.includes(8);
  const legal = legalTargets(state, player);
  const fouls = [];
  if (cuePotted) fouls.push('Cue ball potted');
  if (result.firstContact === null) fouls.push('No ball hit');
  else if (!legal.includes(result.firstContact)) fouls.push('Wrong ball first');
  if (!potted.length && result.firstContact !== null && !result.railAfterContact) fouls.push('No cushion after contact');
  const foul = fouls.length > 0;

  // Group assignment on the first legal pot after the break.
  let assigned = null;
  if (s.open && !s.breakShot && !foul) {
    const first = potted.find(id => id !== 8);
    if (first) {
      s.groups[player] = groupOf(first);
      s.groups[other] = groupOf(first) === 'solid' ? 'stripe' : 'solid';
      s.open = false; assigned = s.groups[player];
    }
  }
  const ownGroup = s.groups[player];
  const clearedBefore = ownGroup ? remaining(state, ownGroup) === 0 : false;
  const legalPot = !foul && potted.some(id =>
    id !== 8 && (state.open || groupOf(id) === ownGroup));

  let message = '';
  if (eightPotted) {
    const legalEight = !state.open && clearedBefore && !foul;
    s.winner = legalEight ? player : other;
    message = legalEight ? 'Black potted — frame won!' :
      foul ? 'Black potted with a foul — frame lost' : 'Black potted too early — frame lost';
  } else if (foul) {
    message = `Foul: ${fouls.join(', ').toLowerCase()}. Ball in hand.`;
    s.turn = other; s.ballInHand = true;
  } else if (legalPot) {
    message = assigned ? `You're ${assigned === 'solid' ? 'solids' : 'stripes'} — shoot again`
      : potted.length > 1 ? `${potted.length} balls down — shoot again` : 'Potted — shoot again';
    s.ballInHand = false;
  } else {
    message = potted.length ? 'Opponent ball down — turn over' : 'No pot — turn over';
    s.turn = other; s.ballInHand = false;
  }
  if (cuePotted && s.winner === null) {
    const cue = s.balls.find(b => b.id === 0);
    cue.potted = false; cue.x = 250; cue.y = 250; cue.vx = 0; cue.vy = 0;
  }
  s.breakShot = false;
  return { state: s, foul, fouls, potted, cuePotted, legalPot, assigned, message };
}

// AI: pick the best feasible pot (shortest combined path, thinnest cut
// penalised), add skill-based angle error; safety if nothing is on.
export function chooseAiShot(state, player, skill, rng = Math.random) {
  const cue = ball(state, 0), targets = legalTargets(state, player);
  let best = null;
  for (const id of targets) for (let pi = 0; pi < POCKETS.length; pi++) {
    const g = aimGuide(state, id, pi);
    if (!g || !g.feasible) continue;
    const score = g.cueDist + g.targetDist * 1.25 + g.cut * 420;
    if (!best || score < best.score) best = { ...g, id, pocket: pi, score };
  }
  const gauss = () => (rng() + rng() + rng() - 1.5) / 1.5;
  const errorSigma = .052 * (1 - skill) + .004;
  if (best) {
    const dist = best.cueDist + best.targetDist;
    return {
      angle: best.angle + gauss() * errorSigma,
      power: clamp(.22 + dist / 1900 + best.cut * .18, .2, .92),
      spin: { x: 0, y: skill > .7 ? .25 : 0 },
      target: best.id, safety: false,
    };
  }
  // Safety: roll up to the nearest legal ball softly.
  let nearest = null;
  for (const id of targets) {
    const b = ball(state, id), d = Math.hypot(b.x - cue.x, b.y - cue.y);
    if (!nearest || d < nearest.d) nearest = { b, d };
  }
  const t = nearest ? nearest.b : ball(state, 8);
  return {
    angle: Math.atan2(t.y - cue.y, t.x - cue.x) + gauss() * errorSigma * 1.4,
    power: clamp(.16 + (nearest ? nearest.d : 400) / 2600, .16, .55),
    spin: { x: 0, y: -.3 }, target: t.id, safety: true,
  };
}

// Legal cue placement for ball-in-hand.
export function validCuePlacement(state, x, y) {
  const r = TABLE.ballR;
  if (x < r || x > TABLE.w - r || y < r || y > TABLE.h - r) return false;
  if (POCKETS.some(p => Math.hypot(x - p.x, y - p.y) < p.r + 4)) return false;
  return state.balls.every(b => b.potted || b.id === 0 || Math.hypot(x - b.x, y - b.y) >= r * 2 + 1);
}

export function normaliseSave(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const stats = s.stats && typeof s.stats === 'object' ? s.stats : {};
  const num = v => Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
  return {
    unlocked: clamp(num(s.unlocked), 0, RIVALS.length - 1),
    champion: s.champion === true,
    stats: {
      matches: num(stats.matches), wins: num(stats.wins), framesWon: num(stats.framesWon),
      ballsPotted: num(stats.ballsPotted), bestClearance: num(stats.bestClearance),
    },
  };
}
