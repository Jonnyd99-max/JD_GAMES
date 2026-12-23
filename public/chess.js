const asset = name => { const u = new URL(name, import.meta.url); u.search = new URL(import.meta.url).search; return u.href; };
const M = await import(asset('chess-model.mjs'));
const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = asset('chess.css'); document.head.appendChild(css);

const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
let save = M.normaliseSave(), storageNote = '', active = false;
let muted = false, audioCtx = null, masterGain = null;
try { muted = localStorage.getItem('jd-sound-muted') === 'true'; } catch {}
try { save = M.normaliseSave(JSON.parse(localStorage.getItem(M.SAVE_KEY) || 'null')); }
catch { storageNote = 'Browser save unavailable; Hall of Fame lasts this session only.'; }
function persist() { try { localStorage.setItem(M.SAVE_KEY, JSON.stringify(save)); } catch { storageNote = 'Save unavailable. Hall of Fame kept for this session only.'; } }

function ensureAudio() {
  if (muted) return null;
  try {
    const Context = window.AudioContext || window.webkitAudioContext; if (!Context) return null;
    if (!audioCtx) {
      audioCtx = new Context(); masterGain = audioCtx.createGain(); masterGain.gain.value = .22;
      const comp = audioCtx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 12;
      masterGain.connect(comp); comp.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  } catch { return null; }
}
function tone(freq, { dur = .12, type = 'triangle', gain = .3, delay = 0, slideTo = 0 } = {}) {
  const ctx = ensureAudio(); if (!ctx) return;
  try {
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(masterGain); o.start(t); o.stop(t + dur + .02);
  } catch {}
}
const moveSound = () => tone(320, { dur: .08, type: 'sine', gain: .35, slideTo: 180 });
const captureSound = () => { tone(180, { dur: .14, type: 'square', gain: .25, slideTo: 70 }); tone(880, { dur: .1, gain: .2, delay: .04 }); };
const checkSound = () => { tone(740, { dur: .14, gain: .3 }); tone(988, { dur: .18, gain: .3, delay: .12 }); };
const winSound = () => [523, 659, 784, 1046].forEach((f, i) => tone(f, { dur: .3, gain: .3, delay: i * .12 }));

const panel = document.createElement('section'); panel.id = 'kings-game'; panel.className = 'screen hide';
panel.innerHTML = `<header><button class="kg-btn" data-kg="home">‹ JD GAMES</button><b>THE KING'S GAME</b><span>08 / HEROES vs VILLAINS</span></header>
 <div class="kg-menu">
  <p class="kg-eyebrow">♟ Heroes vs Villains · Full chess rules</p>
  <h1>THE KING'S<br><em>GAME</em></h1>
  <p class="kg-copy">Comic-book chess: <b>Heroes</b> (gold, White) battle the <b>Villains</b> (purple, Black). Play a friend on this device or face the AI at three difficulties. Castling, en passant, promotion, checkmate, stalemate and draws all count. Tap <b>🔍 Review game</b> any time — mid-battle or after — for move grades, the best move, and what you could do better.</p>
  <p class="kg-record" role="status"></p>
  <div class="kg-setup">
   <fieldset><legend>MODE</legend><div class="kg-opts" data-group="mode">
     <button class="kg-opt" data-val="ai" aria-pressed="true">🤖 Player vs AI</button>
     <button class="kg-opt" data-val="pvp" aria-pressed="false">👥 Player vs Player</button></div></fieldset>
   <fieldset data-ai-only><legend>AI DIFFICULTY</legend><div class="kg-opts" data-group="difficulty">
     <button class="kg-opt" data-val="easy" aria-pressed="false">Easy — blunders</button>
     <button class="kg-opt" data-val="medium" aria-pressed="true">Medium — plans ahead</button>
     <button class="kg-opt" data-val="hard" aria-pressed="false">Hard — deep search</button></div></fieldset>
   <fieldset data-ai-only><legend>PLAY AS</legend><div class="kg-opts" data-group="colour">
     <button class="kg-opt" data-val="w" aria-pressed="true">🦸 Heroes (White)</button>
     <button class="kg-opt" data-val="b" aria-pressed="false">🦹 Villains (Black)</button></div></fieldset>
   <fieldset data-pvp-only hidden><legend>BOARD</legend><div class="kg-opts" data-group="flip">
     <button class="kg-opt" data-val="flip" aria-pressed="false">Auto-flip each turn</button>
     <button class="kg-opt" data-val="fixed" aria-pressed="true">Keep Heroes at bottom</button></div></fieldset>
  </div>
  <div class="kg-actions">
   <button class="kg-btn primary" data-kg="start">▶ START BATTLE</button>
   <button class="kg-btn" data-kg="sound"></button>
  </div>
  <p class="kg-note">Tap a piece, then a highlighted square. The board never scrolls the page. Hall of Fame and sound choice (shared with all JD games) save on this device. ${''}</p>
  <p class="kg-note kg-storage"></p>
 </div>
 <div class="kg-play" hidden>
  <div class="kg-top">
   <div class="kg-status" role="status"></div>
   <span class="kg-burst" hidden></span>
  </div>
  <div class="kg-main">
   <div class="kg-board-wrap">
    <div class="kg-captured kg-cap-top"></div>
    <div class="kg-board" role="grid" aria-label="Chess board"></div>
    <div class="kg-captured kg-cap-bottom"></div>
    <div class="kg-eval" aria-hidden="true"><i></i></div>
    <div class="kg-eval-label"></div>
    <div class="kg-promo" hidden><div class="kg-card kg-promo-box"><h2>Promote to…</h2><div class="kg-opts"></div></div></div>
   </div>
   <div class="kg-side">
    <div class="kg-card kg-panel"><h2>Battle controls</h2><div class="kg-actions">
      <button class="kg-btn" data-kg="review">🔍 Review game</button>
      <button class="kg-btn" data-kg="undo">↩ Undo</button>
      <button class="kg-btn" data-kg="draw">🤝 Draw</button>
      <button class="kg-btn" data-kg="resign">🏳 Resign</button>
      <button class="kg-btn" data-kg="new">＋ New game</button>
      <button class="kg-btn" data-kg="sound2"></button>
    </div></div>
    <div class="kg-card kg-panel kg-review" hidden>
      <h2>🔍 Game review</h2>
      <p class="kg-review-summary kg-review-meta"></p>
      <p class="kg-review-advice"></p>
      <p class="kg-review-meta kg-review-detail"></p>
      <div class="kg-actions">
        <button class="kg-btn" data-kg="rev-prev">‹ Prev</button>
        <button class="kg-btn" data-kg="rev-next">Next ›</button>
        <button class="kg-btn" data-kg="rev-turning">⚡ Turning point</button>
        <button class="kg-btn" data-kg="rev-exit">Exit review</button>
      </div>
    </div>
    <div class="kg-card kg-panel"><h2>Moves</h2><div class="kg-moves" aria-label="Move list"></div></div>
  </div>
  </div>
 </div>`;
document.body.appendChild(panel);
const $ = s => panel.querySelector(s), $$ = s => [...panel.querySelectorAll(s)];

const card = document.createElement('button'); card.className = 'card play kg-card-home'; card.id = 'kings-game-card';
card.innerHTML = `<div class="kg-card-art" aria-hidden="true">♚♟</div><small>08 / HEROES vs VILLAINS</small><h2>THE KING'S GAME</h2><p>CHESS • PvP + AI • GAME REVIEW</p><strong>PLAY NOW →</strong>`;
const slot = document.querySelector('#kings-game-slot');
if (slot) slot.replaceWith(card); else document.querySelector('#home .games')?.appendChild(card);
card.onclick = () => { window.showMenu(); active = true; window.show('kings-game'); renderMenu(); };

// ---- Game state -----------------------------------------------------------
const setup = { mode: 'ai', difficulty: 'medium', colour: 'w', flip: 'fixed' };
let state = M.parseFEN(), history = [], keys = [M.positionKey(state)], sans = [];
let selected = -1, legalCache = [], orientation = 'w', over = null, aiThinking = false;
let review = null; // {entries, index, summary, analysing}
const playerColour = () => setup.colour;
const isHumanTurn = () => !over && !review && !aiThinking && (setup.mode === 'pvp' || state.turn === playerColour());
const sideName = c => (c === 'w' ? 'Heroes' : 'Villains');

function renderSound() {
  const label = muted ? 'SOUND (ALL GAMES): OFF' : 'SOUND (ALL GAMES): ON';
  $('[data-kg="sound"]').textContent = label; $('[data-kg="sound2"]').textContent = label;
}
document.addEventListener('jd:sound-muted',e=>{muted=!!e.detail;renderSound()});
function renderMenu() {
  const ai = save.ai;
  $('.kg-record').textContent = `🏆 HALL OF FAME · Games ${save.games} · PvP Heroes ${save.pvp.heroes} — ${save.pvp.villains} Villains (${save.pvp.draws} draws) · vs AI Easy ${ai.easy.w}W/${ai.easy.l}L/${ai.easy.d}D · Medium ${ai.medium.w}W/${ai.medium.l}L/${ai.medium.d}D · Hard ${ai.hard.w}W/${ai.hard.l}L/${ai.hard.d}D`;
  $('.kg-storage').textContent = storageNote;
  $$('[data-ai-only]').forEach(el => el.hidden = setup.mode !== 'ai');
  $$('[data-pvp-only]').forEach(el => el.hidden = setup.mode !== 'pvp');
  renderSound();
}
$$('.kg-opts[data-group]').forEach(group => group.addEventListener('click', e => {
  const btn = e.target.closest('[data-val]'); if (!btn) return;
  setup[group.dataset.group] = btn.dataset.val;
  group.querySelectorAll('[data-val]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
  renderMenu();
}));

function startGame() {
  state = M.parseFEN(); history = []; sans = []; keys = [M.positionKey(state)];
  selected = -1; over = null; review = null; aiThinking = false;
  orientation = setup.mode === 'ai' ? setup.colour : 'w';
  $('.kg-menu').hidden = true; $('.kg-play').hidden = false; $('.kg-review').hidden = true;
  render();
  maybeAi();
}
function finishIfOver() {
  const status = M.gameStatus(state, keys.slice(0, -1));
  if (!status.over) return false;
  over = status;
  save = M.recordResult(save, { mode: setup.mode, difficulty: setup.difficulty, winner: status.winner, playerColour: playerColour() });
  persist(); winSound();
  return true;
}
function applyMove(m) {
  const san = M.toSAN(state, m);
  history.push({ state, move: m, san });
  sans.push(san);
  state = M.makeMove(state, m);
  keys.push(M.positionKey(state));
  selected = -1;
  if (setup.mode === 'pvp' && setup.flip === 'flip' && !over) orientation = state.turn;
  const status = M.gameStatus(state, keys.slice(0, -1));
  if (status.over) finishIfOver();
  else if (status.check) checkSound();
  else if (m.captured) captureSound();
  else moveSound();
  render();
}
function maybeAi() {
  if (setup.mode !== 'ai' || over || state.turn === playerColour()) return;
  aiThinking = true; renderStatus();
  setTimeout(() => {
    aiThinking = false;
    if (!active || over || setup.mode !== 'ai' || state.turn === playerColour()) { render(); return; }
    const m = M.aiMove(state, setup.difficulty);
    if (m) applyMove(m); else render();
  }, 350);
}
function undo() {
  if (aiThinking || !history.length) return;
  review = null; $('.kg-review').hidden = true;
  const steps = setup.mode === 'ai' && history.length >= 2 && state.turn === playerColour() ? 2 : 1;
  for (let i = 0; i < steps && history.length; i++) { history.pop(); sans.pop(); keys.pop(); }
  state = history.length ? M.makeMove(history[history.length - 1].state, history[history.length - 1].move) : M.parseFEN();
  if (!history.length) keys = [M.positionKey(state)];
  over = null; selected = -1;
  if (setup.mode === 'pvp' && setup.flip === 'flip') orientation = state.turn;
  render();
}

// ---- Rendering -------------------------------------------------------------
function displayState() {
  if (review && review.entries.length) return history[review.index].state;
  return state;
}
function renderStatus() {
  const el = $('.kg-status'), burst = $('.kg-burst');
  if (review) {
    el.textContent = review.analysing ? '🔍 Analysing the battle…' : `🔍 Review — move ${review.index + 1} of ${review.entries.length}`;
    burst.hidden = true; return;
  }
  if (over) {
    el.textContent = over.winner ? `${sideName(over.winner)} win by ${over.reason}! (${over.result})` : `Draw — ${over.reason} (${over.result})`;
    burst.textContent = over.reason === 'checkmate' ? 'CHECKMATE!' : 'DRAW!';
    burst.hidden = false; return;
  }
  const check = M.inCheck(state);
  el.innerHTML = aiThinking ? '🤖 AI is plotting…'
    : `<span class="kg-turn-${state.turn === 'w' ? 'hero' : 'villain'}">${sideName(state.turn)}</span> to move${setup.mode === 'ai' ? (state.turn === playerColour() ? ' — your move' : '') : ''}`;
  burst.textContent = 'CHECK!'; burst.hidden = !check;
}
function renderBoard() {
  const boardEl = $('.kg-board'), shown = displayState();
  legalCache = isHumanTurn() ? M.legalMoves(state) : [];
  const legalTargets = selected >= 0 ? legalCache.filter(m => m.from === selected) : [];
  const last = review && review.entries.length ? history[review.index].move : history[history.length - 1]?.move;
  const reviewEntry = review && !review.analysing ? review.entries[review.index] : null;
  const checkSq = M.inCheck(shown) ? M.kingSq(shown.board, shown.turn) : -1;
  boardEl.innerHTML = '';
  const order = [];
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++)
    order.push(orientation === 'w' ? r * 8 + f : (7 - r) * 8 + (7 - f));
  for (const sq of order) {
    const btn = document.createElement('button');
    const f = M.fileOf(sq), r = M.rankOf(sq), piece = shown.board[sq];
    btn.className = 'kg-sq ' + ((f + r) % 2 ? 'dark' : 'light');
    btn.dataset.sq = sq; btn.setAttribute('role', 'gridcell');
    btn.setAttribute('aria-label', `${M.sqName(sq)}${piece ? ' ' + (M.colourOf(piece) === 'w' ? 'Heroes ' : 'Villains ') + piece.toLowerCase() : ''}`);
    if (sq === selected) btn.classList.add('selected');
    if (last && (sq === last.from || sq === last.to)) btn.classList.add('last');
    if (sq === checkSq) btn.classList.add('check');
    const target = legalTargets.find(m => m.to === sq);
    if (target) btn.classList.add(target.captured ? 'capture' : 'legal');
    if (reviewEntry?.bestMove && sq === reviewEntry.bestMove.to) btn.classList.add('best-to');
    let html = '';
    if (f === (orientation === 'w' ? 0 : 7)) html += `<span class="kg-coord">${8 - r}</span>`;
    if (piece) html += `<span class="kg-piece ${M.colourOf(piece)}">${GLYPH[piece.toLowerCase()]}</span>`;
    if (reviewEntry?.bestMove && sq === reviewEntry.bestMove.to) html += '<span class="kg-star">★</span>';
    btn.innerHTML = html;
    boardEl.appendChild(btn);
  }
  const cap = M.capturedBy(shown.board);
  const glyphs = (list, colour) => list.map(t => `<span class="kg-piece ${colour}">${GLYPH[t]}</span>`).join('');
  const topColour = orientation === 'w' ? 'b' : 'w', bottomColour = orientation;
  $('.kg-cap-top').innerHTML = `<small>${sideName(topColour).toUpperCase()} CAPTURED</small> ${glyphs(cap[topColour], oppColour(topColour))}`;
  $('.kg-cap-bottom').innerHTML = `<small>${sideName(bottomColour).toUpperCase()} CAPTURED</small> ${glyphs(cap[bottomColour], oppColour(bottomColour))}`;
  const cp = Math.max(-1000, Math.min(1000, M.evaluate(shown)));
  $('.kg-eval i').style.width = `${50 + cp / 20}%`;
  $('.kg-eval-label').textContent = `EVAL ${M.formatEval(M.evaluate(shown))} (Heroes perspective)`;
}
const oppColour = c => (c === 'w' ? 'b' : 'w');
function renderMoves() {
  const el = $('.kg-moves');
  const entries = review?.entries || [];
  let html = '<table><tbody>';
  for (let i = 0; i < sans.length; i += 2) {
    const cell = idx => {
      if (idx >= sans.length) return '<td></td>';
      const grade = entries[idx] ? ` <span class="kg-grade ${entries[idx].grade}">${entries[idx].grade}</span>` : '';
      const current = review && review.index === idx ? ' class="current"' : '';
      return `<td><button data-move-idx="${idx}"${current}>${sans[idx]}${grade}</button></td>`;
    };
    html += `<tr><th>${i / 2 + 1}.</th>${cell(i)}${cell(i + 1)}</tr>`;
  }
  el.innerHTML = html + '</tbody></table>';
  el.scrollTop = el.scrollHeight; // scrolls only inside the move box, never the page
}
function render() { renderStatus(); renderBoard(); renderMoves(); renderSound(); }

// Board input: pointerdown only, preventDefault so the page never scrolls.
$('.kg-board').addEventListener('pointerdown', e => {
  e.preventDefault();
  if (!isHumanTurn()) return;
  const btn = e.target.closest('[data-sq]'); if (!btn) return;
  const sq = Number(btn.dataset.sq), piece = state.board[sq];
  if (selected >= 0) {
    const options = legalCache.filter(m => m.from === selected && m.to === sq);
    if (options.length > 1) { showPromotion(options); return; }
    if (options.length === 1) { applyMove(options[0]); maybeAi(); return; }
  }
  selected = piece && M.colourOf(piece) === state.turn ? sq : -1;
  renderBoard();
});
$('.kg-board').addEventListener('touchmove', e => e.preventDefault(), { passive: false });
function showPromotion(options) {
  const promo = $('.kg-promo'), box = promo.querySelector('.kg-opts');
  box.innerHTML = '';
  for (const m of options) {
    const b = document.createElement('button'); b.className = 'kg-btn';
    b.innerHTML = `<span class="kg-piece ${state.turn}">${GLYPH[m.promotion.toLowerCase()]}</span>`;
    b.setAttribute('aria-label', 'Promote to ' + m.promotion.toLowerCase());
    b.onclick = () => { promo.hidden = true; applyMove(m); maybeAi(); };
    box.appendChild(b);
  }
  promo.hidden = false;
}

// ---- Review ----------------------------------------------------------------
function startReview() {
  if (!history.length) { $('.kg-status').textContent = 'Play a move first, then review the battle.'; return; }
  review = { entries: [], index: 0, summary: null, analysing: true };
  $('.kg-review').hidden = false;
  $('.kg-review-summary').textContent = 'Analysing every move so far…';
  $('.kg-review-advice').textContent = ''; $('.kg-review-detail').textContent = '';
  render();
  let i = 0;
  const step = () => {
    if (!review) return;
    const chunkEnd = Math.min(history.length, i + 4);
    for (; i < chunkEnd; i++) review.entries.push(M.analyseMove(history[i].state, history[i].move, 2));
    $('.kg-review-summary').textContent = `Analysing… ${i}/${history.length} moves`;
    if (i < history.length) { setTimeout(step, 0); return; }
    review.analysing = false;
    review.summary = M.summariseReview(review.entries);
    const worst = review.summary.turningPoint;
    review.index = worst >= 0 && review.entries[worst].loss >= 100 ? worst : 0;
    renderReview(); render();
  };
  setTimeout(step, 10);
}
function renderReview() {
  if (!review || review.analysing) return;
  const e = review.entries[review.index], s = review.summary;
  $('.kg-review-summary').innerHTML =
    `Accuracy — 🦸 Heroes <b>${s.w.accuracy}%</b> (${s.w.counts.Blunder} blunders) · 🦹 Villains <b>${s.b.accuracy}%</b> (${s.b.counts.Blunder} blunders)<br>` +
    [...s.tips.w.map(t => '🦸 ' + t), ...s.tips.b.map(t => '🦹 ' + t)].join('<br>');
  $('.kg-review-advice').innerHTML =
    `${Math.floor(review.index / 2) + 1}${e.colour === 'w' ? '.' : '…'} <b>${e.san}</b> <span class="kg-grade ${e.grade}">${e.grade}</span><br>${e.advice}`;
  $('.kg-review-detail').textContent =
    `Eval ${M.formatEval(e.evalBefore)} → ${e.mateAfter ? 'Mate for ' + sideName(oppColour(e.colour)) : M.formatEval(e.evalAfter)} · Best: ${e.bestSan} (★ on board) · Loss ${(e.loss / 100).toFixed(1)} pawns`;
}
function exitReview() { review = null; $('.kg-review').hidden = true; render(); }
$('.kg-moves').addEventListener('click', e => {
  const btn = e.target.closest('[data-move-idx]');
  if (!btn || !review || review.analysing) return;
  review.index = Number(btn.dataset.moveIdx);
  renderReview(); render();
});

// ---- Controls ---------------------------------------------------------------
panel.addEventListener('click', e => {
  const btn = e.target.closest('[data-kg]'); if (!btn) return;
  const id = btn.dataset.kg;
  if (id === 'home') { active = false; window.show('home'); }
  else if (id === 'start') startGame();
  else if (id === 'new') { $('.kg-play').hidden = true; $('.kg-menu').hidden = false; review = null; renderMenu(); }
  else if (id === 'sound' || id === 'sound2') {
    muted = !muted; try { localStorage.setItem('jd-sound-muted', String(muted)); } catch {}
    document.dispatchEvent(new CustomEvent('jd:sound-muted', { detail: muted }));
    renderSound(); if (!muted) moveSound();
  }
  else if (id === 'undo') undo();
  else if (id === 'review') startReview();
  else if (id === 'rev-exit') exitReview();
  else if (id === 'rev-prev' && review && !review.analysing) { review.index = Math.max(0, review.index - 1); renderReview(); render(); }
  else if (id === 'rev-next' && review && !review.analysing) { review.index = Math.min(review.entries.length - 1, review.index + 1); renderReview(); render(); }
  else if (id === 'rev-turning' && review && !review.analysing) { review.index = review.summary.turningPoint; renderReview(); render(); }
  else if (id === 'resign' && !over && history.length >= 0) {
    if (review) exitReview();
    const loser = setup.mode === 'ai' ? playerColour() : state.turn;
    over = { over: true, winner: oppColour(loser), reason: 'resignation', result: loser === 'w' ? '0-1' : '1-0' };
    save = M.recordResult(save, { mode: setup.mode, difficulty: setup.difficulty, winner: over.winner, playerColour: playerColour() });
    persist(); render();
  }
  else if (id === 'draw' && !over) {
    if (setup.mode === 'pvp') {
      over = { over: true, winner: null, reason: 'agreement', result: '1/2-1/2' };
      save = M.recordResult(save, { mode: 'pvp', winner: null }); persist(); render();
    } else {
      const cp = M.evaluate(state) * (playerColour() === 'w' ? 1 : -1);
      if (cp >= -60) {
        over = { over: true, winner: null, reason: 'agreement', result: '1/2-1/2' };
        save = M.recordResult(save, { mode: 'ai', difficulty: setup.difficulty, winner: null, playerColour: playerColour() });
        persist(); render();
      } else $('.kg-status').textContent = '🤖 AI declines the draw — it likes its position!';
    }
  }
});
renderMenu();
