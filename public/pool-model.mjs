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
export function simulateShot(state, { angle, power, spin = { x: 0, y: 0 }, pocketBonus = 0 }, { recordFrames = true } = {}) {
  const balls = clone(state.balls);
  const cue = balls.find(b => b.id === 0);
  const speed = 1600 * Math.pow(clamp(power, 0, 1.2), .85); // low power genuinely allows soft positional shots
  cue.vx = Math.cos(angle) * speed; cue.vy = Math.sin(angle) * speed;
  let spinX = clamp(spin.x || 0, -1.35, 1.35), spinY = clamp(spin.y || 0, -1.35, 1.35);
  let spinApplied = false, spinAge = 0;
  const potted = [], events = [], frames = [];
  let firstContact = null, railAfterContact = false, contactMade = false;
  const dt = 1 / 240, friction = 150; // units/s^2 rolling resistance
  for (let step = 0; step < 240 * 14; step++) {
    let moving = false;
    for (const b of balls) {
      if (b.potted) continue;
      // Stored top/back spin transfers gradually at contact, including a
      // nearly stationary stun ball. Recompute speed after the impulse.
      if (b.id === 0 && spinApplied && spinAge < .46) {
        const impulse = spinY * speed * .65 * (1 - spinAge / .46) * dt / .23;
        b.vx += Math.cos(angle) * impulse;
        b.vy += Math.sin(angle) * impulse;
        spinAge += dt;
      }
      const sp = Math.hypot(b.vx, b.vy);
      if (sp < 4) { b.vx = 0; b.vy = 0; if (b.id === 0 && spinApplied && spinAge < .46 && Math.abs(spinY) > .02) moving = true; continue; }
      moving = true;
      const dec = Math.max(0, sp - friction * dt) / sp;
      b.vx *= dec; b.vy *= dec;
      b.x += b.vx * dt; b.y += b.vy * dt;
      // Pockets first so jaw shots can drop.
      for (const p of POCKETS) {
        const dx = p.x-b.x, dy = p.y-b.y;
        const radius = p.r + (b.id===0||b.id===8?0:clamp(pocketBonus, 0, 8));
        // Firm glancing entries can rattle on the jaw instead of being
        // vacuumed into a circular trigger. A centred entry stays forgiving.
        const d2=dx*dx+dy*dy;if(d2>=radius*radius)continue;
        const dist=Math.sqrt(d2);
        const approach = (dx*b.vx+dy*b.vy)/Math.max(1,dist*sp);
        const capture = radius * (1 - .22 * clamp((sp-420)/900,0,1) * clamp((.86-approach)/.86,0,1));
        if (dist < capture) {
          b.potted = true; b.vx = 0; b.vy = 0; potted.push(b.id);
          events.push({ type: 'pot', id: b.id, step });
          break;
        }
      }
      if (b.potted) continue;
      // The flat nose is still exactly one radius from the visible edge.
      // Rounded jaw normals near each opening produce a glancing rebound.
      const r = TABLE.ballR;
      if (b.x < r) { b.x = r; bounce(b, 1, 0); }
      if (b.x > TABLE.w - r) { b.x = TABLE.w - r; bounce(b, -1, 0); }
      if (b.y < r) { b.y = r; bounce(b, 0, 1); }
      if (b.y > TABLE.h - r) { b.y = TABLE.h - r; bounce(b, 0, -1); }
    }
    function bounce(b, nx, ny) {
      const flatX=nx,flatY=ny;let jaw = false;
      const near = POCKETS.find(p => Math.hypot(p.x-b.x,p.y-b.y) < p.r + TABLE.ballR + 7);
      if (near) {
        const tangent = nx ? near.y-b.y : near.x-b.x;
        const bend = Math.sign(tangent) * .44 * clamp(1-(Math.hypot(near.x-b.x,near.y-b.y)-near.r)/(TABLE.ballR+7),0,1);
        if (Math.abs(bend) > .03) { if(nx) ny=bend; else nx=bend; const l=Math.hypot(nx,ny); nx/=l; ny/=l; jaw=true; }
      }
      let v = b.vx*nx+b.vy*ny;
      if(v>=0&&jaw){nx=flatX;ny=flatY;v=b.vx*nx+b.vy*ny;jaw=false}
      if(v>=0)return;
      b.vx -= (1+(jaw?.66:.84))*v*nx;
      b.vy -= (1+(jaw?.66:.84))*v*ny;
      if(b.id===0){
        const kick=spinX*Math.min(90,Math.abs(v)*.21);
        b.vx+=ny*kick; b.vy-=nx*kick;
        spinX*=.55;
      }
      // Ensure the next step points back into the table even at a jaw.
      if(b.x<=TABLE.ballR)b.vx=Math.max(0,b.vx);
      if(b.x>=TABLE.w-TABLE.ballR)b.vx=Math.min(0,b.vx);
      if(b.y<=TABLE.ballR)b.vy=Math.max(0,b.vy);
      if(b.y>=TABLE.h-TABLE.ballR)b.vy=Math.min(0,b.vy);
      events.push({ type: 'rail', id: b.id, step, jaw, x:b.x, y:b.y });
      if (contactMade) railAfterContact = true;
    }
    // Ball-ball collisions: equal mass, near-elastic.
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j];
      if (a.potted || b.potted) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d2=dx*dx+dy*dy, min = TABLE.ballR * 2;
      if (d2 === 0 || d2 >= min*min) continue;
      const d=Math.sqrt(d2);
      const nx = dx / d, ny = dy / d, overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap; b.x += nx * overlap; b.y += ny * overlap;
      const p = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (p <= 0) continue;
      const rest = .96;
      a.vx -= p * nx * rest; a.vy -= p * ny * rest;
      b.vx += p * nx * rest; b.vy += p * ny * rest;
      events.push({ type: 'click', a: a.id, b: b.id, step, force: p, ax:a.x, ay:a.y, bx:b.x, by:b.y });
      if (!contactMade && (a.id === 0 || b.id === 0)) {
        contactMade = true; spinApplied = true;
        firstContact = a.id === 0 ? b.id : a.id;
      }
    }
    spinY *= (1 - dt * .42);
    if (recordFrames && step % 4 === 0) frames.push(balls.map(b => ({ id: b.id, x: b.x, y: b.y, potted: b.potted })));
    if (!moving) break;
  }
  // Resolve any tiny overlap displacement at the simulation boundary.
  for (const b of balls) if (!b.potted) {
    b.x=clamp(b.x,TABLE.ballR,TABLE.w-TABLE.ballR);
    b.y=clamp(b.y,TABLE.ballR,TABLE.h-TABLE.ballR);
    b.vx=0; b.vy=0;
  }
  if(recordFrames)frames.push(balls.map(b => ({ id: b.id, x: b.x, y: b.y, potted: b.potted })));
  return { balls, potted, firstContact, railAfterContact, events, frames };
}

// Use the exact shot engine (including cue perks, speed, spin and jaws).
// Limit visible post-contact paths by cue guide strength, not guessed rays.
export function shotPreview(state, shot, guide = 1) {
  const result = simulateShot(state, shot);
  const hit = result.firstContact;
  const event = result.events.find(e=>e.type==='click'&&(e.a===0||e.b===0));
  const contactFrame = event ? Math.min(result.frames.length-1,Math.floor(event.step/4)) : result.frames.length-1;
  const points = (id, from, to, budget=Infinity, initial=null, final=null) => {
    let prev=state.balls.find(b=>b.id===id), distance=0;
    const path=[];
    const rails=result.events.filter(e=>e.type==='rail'&&e.id===id&&e.step>=from*4-3&&e.step<=to*4);let railIndex=0;
    if(initial){prev=initial;path.push(initial)}else if(from===0 && prev)path.push({x:prev.x,y:prev.y});else prev=null;
    for(let i=from;i<=to;i++){
      const b=result.frames[i].find(b=>b.id===id); if(!b)break;
      while(railIndex<rails.length&&rails[railIndex].step<=i*4){
        const rail=rails[railIndex++],d=prev?Math.hypot(rail.x-prev.x,rail.y-prev.y):0;
        if(distance+d>budget&&d>0){const f=(budget-distance)/d;path.push({x:prev.x+(rail.x-prev.x)*f,y:prev.y+(rail.y-prev.y)*f});return path}
        path.push({x:rail.x,y:rail.y});distance+=d;prev=rail;
      }
      const d=prev?Math.hypot(b.x-prev.x,b.y-prev.y):0;
      if(d>.001 && distance+d>budget){const f=(budget-distance)/d;path.push({x:prev.x+(b.x-prev.x)*f,y:prev.y+(b.y-prev.y)*f});break;}
      if(!prev||d>.15||b.potted)path.push({x:b.x,y:b.y});
      distance+=d;prev=b;if(b.potted)break;
    }
    if(final)path.push(final);
    return path;
  };
  // Contact may fall between rendered snapshots; include first frame after it.
  const contact = event ? Math.min(result.frames.length-1,Math.ceil(event.step/4)) : contactFrame;
  const cueAt=event?(event.a===0?{x:event.ax,y:event.ay}:{x:event.bx,y:event.by}):null;
  const hitAt=event?(event.a===0?{x:event.bx,y:event.by}:{x:event.ax,y:event.ay}):null;
  const incoming=points(0,0,event?Math.floor((event.step-1)/4):contact, hit===null?650*guide:Infinity,null,cueAt);
  return {hit,incoming,contact:cueAt,
    target:hit===null?[]:points(hit,contact,result.frames.length-1,250*guide,hitAt),
    cueAfter:hit===null?[]:points(0,contact,result.frames.length-1,150*guide,cueAt),
    bank:result.events.some(e=>e.type==='rail'&&e.id===0&&(!event||e.step<event.step)),
    predictedPots:result.potted};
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
  if (eightPotted && state.breakShot) {
    // House rule: black on the break is re-spotted, not a frame loss.
    const eight = s.balls.find(b => b.id === 8);
    eight.potted = false; eight.x = 500; eight.y = 250; eight.vx = 0; eight.vy = 0;
    if (foul) { s.turn = other; s.ballInHand = true; }
    else if (!legalPot) { s.turn = other; s.ballInHand = false; }
    message = 'Black on the break — re-spotted (house rule)' + (foul ? `. Foul: ${fouls.join(', ').toLowerCase()}. Ball in hand.` : legalPot ? ' — shoot again' : ' — turn over');
  } else if (eightPotted) {
    const legalEight = !state.open && clearedBefore && !foul;
    s.winner = legalEight ? player : other;
    message = legalEight ? 'Black potted — frame won!' :
      foul ? `Black potted with a foul (${fouls.join(', ').toLowerCase()}) — frame lost` : 'Black potted too early — frame lost';
  } else if (foul) {
    message = `Foul: ${fouls.join(', ').toLowerCase()}. Ball in hand.`;
    s.turn = other; s.ballInHand = true;
  } else if (legalPot) {
    message = assigned ? `${player===0?"You're":'Rival is'} ${assigned === 'solid' ? 'solids' : 'stripes'} — shoot again`
      : potted.length > 1 ? `${potted.length} balls down — shoot again` : 'Potted — shoot again';
    s.ballInHand = false;
  } else {
    message = potted.length ? 'Wrong group down — turn over' : 'No pot — turn over';
    s.turn = other; s.ballInHand = false;
  }
  if (cuePotted && s.winner === null) {
    const cue = s.balls.find(b => b.id === 0);
    cue.potted = false; cue.vx = 0; cue.vy = 0;
    outer: for (let x = 80; x <= 920; x += 20) for (let y = 60; y <= 440; y += 20)
      if (validCuePlacement(s, x, y)) { cue.x = x; cue.y = y; break outer; }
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
  // Safety: simulate candidate rolls and pick one that makes legal
  // contact, reaches a cushion, and does not scratch/pot black.
  let bestSafe = null;
  for (const id of targets) {
    const b = ball(state, id);
    for (const off of [-0.12, -0.06, 0, 0.06, 0.12]) for (const pw of [0.18, 0.3, 0.45]) {
      const cand = { angle: Math.atan2(b.y - cue.y, b.x - cue.x) + off, power: pw, spin: { x: 0, y: -0.3 }, target: id, safety: true };
      const r = simulateShot(state, cand, {recordFrames:false});
      const ok = legalTargets(state, player).includes(r.firstContact) && (r.railAfterContact || r.potted.length) && !r.potted.includes(0) && !r.potted.includes(8);
      const score = (ok ? 0 : 1000) + r.potted.length * 50 + Math.abs(off) * 100 + pw;
      if (!bestSafe || score < bestSafe.score) bestSafe = { ...cand, score };
    }
  }
  if (bestSafe) { const { score, ...shot } = bestSafe; shot.angle += gauss() * errorSigma * 0.5; return shot; }
  const t = ball(state, 8);
  return { angle: Math.atan2(t.y - cue.y, t.x - cue.x), power: 0.2, spin: { x: 0, y: -0.3 }, target: 8, safety: true };
}
// Best legal ball-in-hand spot by AI shot quality; null if none.
export function bestCuePlacement(state, player, skill) {
  let best = null;
  for (let x = 70; x <= 930; x += 55) for (let y = 55; y <= 445; y += 55) {
    if (!validCuePlacement(state, x, y)) continue;
    const trial = clone(state); const c = trial.balls.find(b => b.id === 0);
    c.x = x; c.y = y; c.potted = false;
    const shot = chooseAiShot(trial, player, skill, () => 0.5);
    const score = shot.safety ? 10000 : 0;
    if (!best || score < best.score) best = { x, y, score };
    if (best.score === 0) return best;
  }
  return best;
}

// Legal cue placement for ball-in-hand.
export function validCuePlacement(state, x, y) {
  const r = TABLE.ballR;
  if (x < r || x > TABLE.w - r || y < r || y > TABLE.h - r) return false;
  if (POCKETS.some(p => Math.hypot(x - p.x, y - p.y) < p.r + 4)) return false;
  return state.balls.every(b => b.potted || b.id === 0 || Math.hypot(x - b.x, y - b.y) >= r * 2 + 1);
}

// --- Coins, cue shop and Smash Prize -------------------------------------
// Coins are earned only by playing (frames, matches and Smash Prize);
// there is no paid currency or paywall. Cue perks are deliberately modest
// quality-of-life edges, not auto-pot buttons.
export const CUES = [
  { id: 'club', name: 'Club Cue', cost: 0, colour: '#d97706', accent: '#fde68a', pattern: 'plain',
    guide: 1, spin: .85, power: 1, steady: 1, luck: 0, coinBonus: 0,
    blurb: 'The house cue. Honest, familiar, free.' },
  { id: 'maple', name: 'Maple Pro', cost: 150, colour: '#b45309', accent: '#fef3c7', pattern: 'rings',
    guide: 1.18, spin: .95, power: 1.02, steady: 1.15, luck: 0, coinBonus: 0,
    blurb: 'Longer guide and a steadier fine aim.' },
  { id: 'carbon', name: 'Carbon Strike', cost: 350, colour: '#111827', accent: '#38bdf8', pattern: 'carbon',
    guide: 1.25, spin: 1.05, power: 1.06, steady: 1.25, luck: 1, coinBonus: 0,
    blurb: 'Extra punch, stronger spin, a touch of luck.' },
  { id: 'emerald', name: 'Emerald Spin', cost: 700, colour: '#065f46', accent: '#6ee7b7', pattern: 'inlay',
    guide: 1.38, spin: 1.2, power: 1.07, steady: 1.4, luck: 2, coinBonus: .05,
    blurb: 'Spin control specialist with +5% coins.' },
  { id: 'crimson', name: 'Crimson Breaker', cost: 1200, colour: '#991b1b', accent: '#fca5a5', pattern: 'flame',
    guide: 1.5, spin: 1.25, power: 1.13, steady: 1.55, luck: 3, coinBonus: .1,
    blurb: 'Built for the break: power, guide and +10% coins.' },
  { id: 'champion', name: 'Champion Gold', cost: 2200, colour: '#92400e', accent: '#fde047', pattern: 'gold',
    guide: 1.7, spin: 1.35, power: 1.16, steady: 1.8, luck: 4, coinBonus: .15,
    blurb: 'The full works, and it looks the part. +15% coins.' },
];
export const cueById = id => CUES.find(c => c.id === id) || CUES[0];

// Translate an equipped cue into shot parameters. The previewed guide uses
// the same cue, so what the player sees remains what they play.
export function applyCuePerks(shot, cue = CUES[0]) {
  const spin = shot.spin || { x: 0, y: 0 };
  return {
    ...shot,
    power: clamp((shot.power || 0) * cue.power, 0, 1.2),
    spin: { x: clamp(spin.x * cue.spin, -1.35, 1.35), y: clamp(spin.y * cue.spin, -1.35, 1.35) },
    pocketBonus: cue.luck,
  };
}
export const fineAimStep = cue => .006 / Math.max(.5, cue.steady || 1);
export const withCoinBonus = (coins, cue = CUES[0]) =>
  Math.max(0, Math.round(coins * (1 + (cue.coinBonus || 0))));

// Frame/match coin awards. Replayable rivals still pay, so nobody can get
// stuck, but later rivals and match wins are the efficient route.
export const coinsForFrame = (rivalIndex, won) => won ? 35 + clamp(rivalIndex, 0, 7) * 15 : 8;
export const coinsForMatch = (rivalIndex, won) => won ? 75 + clamp(rivalIndex, 0, 7) * 35 : 15;

export function buyCue(save, id) {
  const s = normaliseSave(save), cue = CUES.find(c => c.id === id);
  if (!cue) return { save: s, ok: false, reason: 'Unknown cue' };
  if (s.ownedCues.includes(id)) return { save: s, ok: false, reason: 'Already owned' };
  if (s.coins < cue.cost) return { save: s, ok: false, reason: `Need ${cue.cost - s.coins} more coins` };
  s.coins -= cue.cost; s.ownedCues.push(id); s.equippedCue = id;
  return { save: s, ok: true, reason: `${cue.name} bought and equipped` };
}
export function equipCue(save, id) {
  const s = normaliseSave(save);
  if (!s.ownedCues.includes(id)) return { save: s, ok: false, reason: 'Cue not owned' };
  s.equippedCue = id;
  return { save: s, ok: true, reason: `${cueById(id).name} equipped` };
}

// Smash Prize: 60 seconds, pot anything, chase combos and prize tiers.
// Clearing the rack re-racks and adds time; the black is a jackpot ball,
// potting the cue costs points. Coins come from the tier reached.
export const SMASH = { seconds: 60, clearBonusSeconds: 10, ballPoints: 100, blackPoints: 500, cuePenalty: 150 };
export const SMASH_TIERS = [
  { name: 'Participation', minScore: 0, coins: 10 },
  { name: 'Bronze', minScore: 500, coins: 45 },
  { name: 'Silver', minScore: 1200, coins: 90 },
  { name: 'Gold', minScore: 2200, coins: 160 },
  { name: 'Platinum', minScore: 3500, coins: 260 },
  { name: 'JACKPOT', minScore: 5200, coins: 420 },
];
export function newSmash() {
  return { timeLeft: SMASH.seconds, score: 0, ballsPotted: 0, shots: 0,
    combo: 0, bestCombo: 0, racksCleared: 0, finished: false };
}
export function smashPrize(score) {
  let tier = SMASH_TIERS[0];
  for (const t of SMASH_TIERS) if (score >= t.minScore) tier = t;
  const next = SMASH_TIERS[SMASH_TIERS.indexOf(tier) + 1] || null;
  return { ...tier, next };
}
// Fold one simulated shot into a Smash run. `balls` is the post-shot table,
// used to spot a cleared rack. Returns a new run object plus shot summary.
export function applySmashShot(run, result) {
  if (run.finished) return { run, delta: 0, potted: [], cuePotted: false, cleared: false, message: 'Run finished' };
  const s = { ...run };
  const objects = result.potted.filter(id => id !== 0);
  const cuePotted = result.potted.includes(0);
  s.shots++;
  let delta = 0;
  if (objects.length) {
    s.combo++;
    const multiplier = 1 + Math.min(4, s.combo - 1) * .25;
    delta = Math.round(objects.reduce((sum, id) =>
      sum + (id === 8 ? SMASH.blackPoints : SMASH.ballPoints), 0) * multiplier);
    s.ballsPotted += objects.length;
  } else s.combo = 0;
  s.bestCombo = Math.max(s.bestCombo, s.combo);
  if (cuePotted) { delta -= SMASH.cuePenalty; s.combo = 0; }
  s.score = Math.max(0, s.score + delta);
  const cleared = result.balls.every(b => b.id === 0 || b.potted);
  if (cleared) { s.racksCleared++; if (s.timeLeft > 0) s.timeLeft += SMASH.clearBonusSeconds; }
  const message = cleared ? `RACK CLEARED! +${SMASH.clearBonusSeconds}s, fresh rack`
    : cuePotted ? `Cue potted — ${SMASH.cuePenalty} points off`
    : objects.length ? `${objects.length} down${s.combo > 1 ? ` · combo ×${s.combo}` : ''} · +${delta}`
    : 'No pot — combo lost';
  return { run: s, delta, potted: objects, cuePotted, cleared, message };
}

export function normaliseSave(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const stats = s.stats && typeof s.stats === 'object' ? s.stats : {};
  const smashBest = s.smashBest && typeof s.smashBest === 'object' ? s.smashBest : {};
  const num = v => Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
  // Save migration: pre-shop saves have no coins/cues/smash fields and
  // simply gain the defaults; unknown cue ids are dropped, the free Club
  // Cue is always owned, and an unowned equipped cue falls back to it.
  const owned = Array.isArray(s.ownedCues)
    ? [...new Set(s.ownedCues.filter(id => CUES.some(c => c.id === id)))] : [];
  if (!owned.includes('club')) owned.unshift('club');
  return {
    unlocked: clamp(num(s.unlocked), 0, RIVALS.length - 1),
    champion: s.champion === true && clamp(num(s.unlocked),0,RIVALS.length-1)===RIVALS.length-1,
    coins: Math.min(num(s.coins), 999999),
    ownedCues: owned,
    equippedCue: owned.includes(s.equippedCue) ? s.equippedCue : 'club',
    smashBest: {
      score: num(smashBest.score), ballsPotted: num(smashBest.ballsPotted),
      coins: num(smashBest.coins),
    },
    stats: {
      matches: num(stats.matches), wins: Math.min(num(stats.matches),num(stats.wins)), framesWon: num(stats.framesWon),
      ballsPotted: num(stats.ballsPotted), bestClearance: num(stats.bestClearance),
      smashRuns: num(stats.smashRuns),
    },
  };
}
