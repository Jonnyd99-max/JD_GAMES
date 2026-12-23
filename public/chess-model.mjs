// The King's Game — pure chess model (no DOM). Original implementation.
// Board: 64 squares, index 0 = a8 ... 63 = h1. White pieces uppercase.
export const SAVE_KEY = 'jd-kings-game-v1';
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const MATE = 100000;
export const fileOf = sq => sq % 8;
export const rankOf = sq => Math.floor(sq / 8); // 0 = rank 8
export const sqName = sq => 'abcdefgh'[fileOf(sq)] + (8 - rankOf(sq));
export const parseSq = name => (8 - Number(name[1])) * 8 + 'abcdefgh'.indexOf(name[0]);
export const colourOf = p => (p === p.toUpperCase() ? 'w' : 'b');
const opp = c => (c === 'w' ? 'b' : 'w');
const onBoard = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;

export function parseFEN(fen = START_FEN) {
  const [rows, turn = 'w', castling = '-', ep = '-', half = '0', full = '1'] = fen.trim().split(/\s+/);
  const board = Array(64).fill(null);
  rows.split('/').forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch);
      else { board[r * 8 + f] = ch; f++; }
    }
  });
  return { board, turn, castling: castling === '-' ? '' : castling, ep: ep === '-' ? -1 : parseSq(ep), half: Number(half) || 0, full: Number(full) || 1 };
}
export function toFEN(s) {
  const rows = [];
  for (let r = 0; r < 8; r++) {
    let row = '', empty = 0;
    for (let f = 0; f < 8; f++) {
      const p = s.board[r * 8 + f];
      if (!p) empty++;
      else { if (empty) row += empty; empty = 0; row += p; }
    }
    if (empty) row += empty;
    rows.push(row);
  }
  return `${rows.join('/')} ${s.turn} ${s.castling || '-'} ${s.ep >= 0 ? sqName(s.ep) : '-'} ${s.half} ${s.full}`;
}
export const positionKey = s => toFEN(s).split(' ').slice(0, 4).join(' ');
export const cloneState = s => ({ board: s.board.slice(), turn: s.turn, castling: s.castling, ep: s.ep, half: s.half, full: s.full });

export function isAttacked(board, sq, by) {
  const f = fileOf(sq), r = rankOf(sq);
  // Pawns: white pawns sit one rank below (higher r) the square they attack.
  const pr = by === 'w' ? r + 1 : r - 1;
  const pawn = by === 'w' ? 'P' : 'p';
  for (const df of [-1, 1]) if (onBoard(f + df, pr) && board[pr * 8 + f + df] === pawn) return true;
  const knight = by === 'w' ? 'N' : 'n', king = by === 'w' ? 'K' : 'k';
  for (const [df, dr] of [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]])
    if (onBoard(f + df, r + dr) && board[(r + dr) * 8 + f + df] === knight) return true;
  for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) {
    if (!df && !dr) continue;
    if (onBoard(f + df, r + dr) && board[(r + dr) * 8 + f + df] === king) return true;
  }
  const sliders = (dirs, types) => {
    for (const [df, dr] of dirs) {
      let nf = f + df, nr = r + dr;
      while (onBoard(nf, nr)) {
        const p = board[nr * 8 + nf];
        if (p) { if (colourOf(p) === by && types.includes(p.toLowerCase())) return true; break; }
        nf += df; nr += dr;
      }
    }
    return false;
  };
  return sliders([[1,1],[1,-1],[-1,1],[-1,-1]], 'bq') || sliders([[1,0],[-1,0],[0,1],[0,-1]], 'rq');
}
export const kingSq = (board, colour) => board.indexOf(colour === 'w' ? 'K' : 'k');
export const inCheck = (s, colour = s.turn) => isAttacked(s.board, kingSq(s.board, colour), opp(colour));

function pseudoMoves(s) {
  const moves = [], { board, turn } = s;
  const push = (from, to, extra = {}) => moves.push({ from, to, piece: board[from], captured: board[to] || null, ...extra });
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p || colourOf(p) !== turn) continue;
    const f = fileOf(sq), r = rankOf(sq), type = p.toLowerCase();
    if (type === 'p') {
      const dir = turn === 'w' ? -1 : 1, startRank = turn === 'w' ? 6 : 1, promoRank = turn === 'w' ? 0 : 7;
      const addPawn = to => {
        if (rankOf(to) === promoRank) for (const pr of ['q', 'r', 'b', 'n']) push(sq, to, { promotion: turn === 'w' ? pr.toUpperCase() : pr });
        else push(sq, to);
      };
      const one = sq + dir * 8;
      if (onBoard(f, r + dir) && !board[one]) {
        addPawn(one);
        const two = sq + dir * 16;
        if (r === startRank && !board[two]) push(sq, two, { double: true });
      }
      for (const df of [-1, 1]) {
        if (!onBoard(f + df, r + dir)) continue;
        const to = (r + dir) * 8 + f + df, target = board[to];
        if (target && colourOf(target) !== turn) addPawn(to);
        else if (to === s.ep) push(sq, to, { ep: true, captured: turn === 'w' ? 'p' : 'P' });
      }
    } else if (type === 'n' || type === 'k') {
      const dirs = type === 'n' ? [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]
        : [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
      for (const [df, dr] of dirs) {
        if (!onBoard(f + df, r + dr)) continue;
        const to = (r + dr) * 8 + f + df;
        if (!board[to] || colourOf(board[to]) !== turn) push(sq, to);
      }
      if (type === 'k') {
        const home = turn === 'w' ? 60 : 4, enemy = opp(turn);
        if (sq === home && !isAttacked(board, home, enemy)) {
          const tryCastle = (right, rookSq, emptySqs, safeSqs, to, castle) => {
            if (s.castling.includes(right) && board[rookSq] === (turn === 'w' ? 'R' : 'r')
              && emptySqs.every(x => !board[x]) && safeSqs.every(x => !isAttacked(board, x, enemy)))
              push(sq, to, { castle });
          };
          if (turn === 'w') { tryCastle('K', 63, [61, 62], [61, 62], 62, 'K'); tryCastle('Q', 56, [57, 58, 59], [58, 59], 58, 'Q'); }
          else { tryCastle('k', 7, [5, 6], [5, 6], 6, 'k'); tryCastle('q', 0, [1, 2, 3], [2, 3], 2, 'q'); }
        }
      }
    } else {
      const dirs = type === 'b' ? [[1,1],[1,-1],[-1,1],[-1,-1]]
        : type === 'r' ? [[1,0],[-1,0],[0,1],[0,-1]]
        : [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
      for (const [df, dr] of dirs) {
        let nf = f + df, nr = r + dr;
        while (onBoard(nf, nr)) {
          const to = nr * 8 + nf, target = board[to];
          if (!target) push(sq, to);
          else { if (colourOf(target) !== turn) push(sq, to); break; }
          nf += df; nr += dr;
        }
      }
    }
  }
  return moves;
}

export function makeMove(s, m) {
  const next = cloneState(s), board = next.board;
  const piece = board[m.from];
  board[m.from] = null;
  if (m.ep) board[m.to + (s.turn === 'w' ? 8 : -8)] = null;
  board[m.to] = m.promotion || piece;
  if (m.castle) {
    const [rookFrom, rookTo] = { K: [63, 61], Q: [56, 59], k: [7, 5], q: [0, 3] }[m.castle];
    board[rookTo] = board[rookFrom]; board[rookFrom] = null;
  }
  let castling = next.castling;
  if (piece === 'K') castling = castling.replace(/[KQ]/g, '');
  if (piece === 'k') castling = castling.replace(/[kq]/g, '');
  const rookRights = { 63: 'K', 56: 'Q', 7: 'k', 0: 'q' };
  if (rookRights[m.from]) castling = castling.replace(rookRights[m.from], '');
  if (rookRights[m.to]) castling = castling.replace(rookRights[m.to], '');
  next.castling = castling;
  next.ep = m.double ? (m.from + m.to) / 2 : -1;
  next.half = piece.toLowerCase() === 'p' || m.captured ? 0 : s.half + 1;
  if (s.turn === 'b') next.full = s.full + 1;
  next.turn = opp(s.turn);
  return next;
}

export function legalMoves(s) {
  return pseudoMoves(s).filter(m => {
    const next = makeMove(s, m);
    return !isAttacked(next.board, kingSq(next.board, s.turn), opp(s.turn));
  });
}
export const movesFrom = (s, sq) => legalMoves(s).filter(m => m.from === sq);

export function perft(s, depth) {
  if (depth === 0) return 1;
  const moves = legalMoves(s);
  if (depth === 1) return moves.length;
  return moves.reduce((n, m) => n + perft(makeMove(s, m), depth - 1), 0);
}

export function insufficientMaterial(board) {
  const pieces = board.filter(p => p && p.toLowerCase() !== 'k');
  if (!pieces.length) return true;
  if (pieces.length === 1 && 'bn'.includes(pieces[0].toLowerCase())) return true;
  // King + bishop vs king + bishop, bishops on same colour.
  if (pieces.length === 2 && pieces.every(p => p.toLowerCase() === 'b') && colourOf(pieces[0]) !== colourOf(pieces[1])) {
    const sqs = board.map((p, i) => (p && p.toLowerCase() === 'b' ? i : -1)).filter(i => i >= 0);
    return (fileOf(sqs[0]) + rankOf(sqs[0])) % 2 === (fileOf(sqs[1]) + rankOf(sqs[1])) % 2;
  }
  return false;
}

// historyKeys: positionKeys of earlier positions (including start), for threefold.
export function gameStatus(s, historyKeys = []) {
  const moves = legalMoves(s), check = inCheck(s);
  if (!moves.length) return check
    ? { over: true, result: s.turn === 'w' ? '0-1' : '1-0', winner: opp(s.turn), reason: 'checkmate', check }
    : { over: true, result: '1/2-1/2', winner: null, reason: 'stalemate', check };
  if (insufficientMaterial(s.board)) return { over: true, result: '1/2-1/2', winner: null, reason: 'insufficient material', check };
  if (s.half >= 100) return { over: true, result: '1/2-1/2', winner: null, reason: 'fifty-move rule', check };
  const key = positionKey(s);
  if (historyKeys.filter(k => k === key).length >= 2) return { over: true, result: '1/2-1/2', winner: null, reason: 'threefold repetition', check };
  return { over: false, result: null, winner: null, reason: check ? 'check' : null, check };
}

export function toSAN(s, m) {
  if (m.castle) {
    const base = m.castle.toLowerCase() === 'k' ? 'O-O' : 'O-O-O';
    return base + sanSuffix(s, m);
  }
  const type = m.piece.toLowerCase();
  let san = '';
  if (type === 'p') {
    if (m.captured) san += 'abcdefgh'[fileOf(m.from)] + 'x';
    san += sqName(m.to);
    if (m.promotion) san += '=' + m.promotion.toUpperCase();
  } else {
    san += type.toUpperCase();
    const rivals = legalMoves(s).filter(x => x.to === m.to && x.from !== m.from && x.piece === m.piece);
    if (rivals.length) {
      const sameFile = rivals.some(x => fileOf(x.from) === fileOf(m.from));
      const sameRank = rivals.some(x => rankOf(x.from) === rankOf(m.from));
      if (!sameFile) san += 'abcdefgh'[fileOf(m.from)];
      else if (!sameRank) san += String(8 - rankOf(m.from));
      else san += sqName(m.from);
    }
    if (m.captured) san += 'x';
    san += sqName(m.to);
  }
  return san + sanSuffix(s, m);
}
function sanSuffix(s, m) {
  const next = makeMove(s, m);
  if (!inCheck(next)) return '';
  return legalMoves(next).length ? '+' : '#';
}
export const moveKey = m => `${m.from}-${m.to}-${m.promotion || ''}`;

// ---- Evaluation & search -------------------------------------------------
const PST = {
  p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
};
const mirror = sq => (7 - rankOf(sq)) * 8 + fileOf(sq);
// Centipawns from White's perspective.
export function evaluate(s) {
  let score = 0, bishops = { w: 0, b: 0 };
  for (let sq = 0; sq < 64; sq++) {
    const p = s.board[sq];
    if (!p) continue;
    const type = p.toLowerCase(), colour = colourOf(p);
    if (type === 'b') bishops[colour]++;
    const pst = PST[type][colour === 'w' ? sq : mirror(sq)];
    score += (colour === 'w' ? 1 : -1) * (VALUES[type] + pst);
  }
  if (bishops.w >= 2) score += 30;
  if (bishops.b >= 2) score -= 30;
  return score;
}
const evalForTurn = s => (s.turn === 'w' ? evaluate(s) : -evaluate(s));
function orderMoves(moves) {
  return moves.sort((a, b) => {
    const score = m => (m.captured ? 10 * VALUES[m.captured.toLowerCase()] - VALUES[m.piece.toLowerCase()] / 10 : 0) + (m.promotion ? 900 : 0);
    return score(b) - score(a);
  });
}
function quiesce(s, alpha, beta, ply) {
  if (inCheck(s)) { // search all evasions so mate-in-one is never hidden at the horizon
    const legal = legalMoves(s);
    if (!legal.length) return -MATE + ply;
    let best = -Infinity;
    for (const m of orderMoves(legal)) {
      const score = -quiesce(makeMove(s, m), -beta, -alpha, ply + 1);
      if (score > best) best = score;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }
  const stand = evalForTurn(s);
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;
  if (ply > 8) return alpha;
  const captures = orderMoves(legalMoves(s).filter(m => m.captured || m.promotion));
  for (const m of captures) {
    const score = -quiesce(makeMove(s, m), -beta, -alpha, ply + 1);
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}
function search(s, depth, alpha, beta, ply) {
  if (s.half >= 100 || insufficientMaterial(s.board)) return 0;
  if (depth === 0) return quiesce(s, alpha, beta, ply);
  const moves = orderMoves(legalMoves(s));
  if (!moves.length) return inCheck(s) ? -MATE + ply : 0;
  let best = -Infinity;
  for (const m of moves) {
    const score = -search(makeMove(s, m), depth - 1, -beta, -alpha, ply + 1);
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}
// Best move + score (centipawns, side-to-move perspective) at given depth.
export function bestMove(s, depth = 3, exact = true) {
  const moves = orderMoves(legalMoves(s));
  if (!moves.length) return { move: null, score: inCheck(s) ? -MATE : 0, scored: [] };
  let alpha = -Infinity;
  const scored = [];
  for (const m of moves) {
    const score = -search(makeMove(s, m), depth - 1, -Infinity, exact || alpha === -Infinity ? Infinity : -alpha, 1); // exact scores: review grades depend on them
    scored.push({ move: m, score });
    if (score > alpha) alpha = score;
  }
  scored.sort((a, b) => b.score - a.score);
  return { move: scored[0].move, score: scored[0].score, scored };
}
export const formatEval = cp => {
  if (Math.abs(cp) > MATE - 1000) return cp > 0 ? 'Mate' : '-Mate';
  const pawns = cp / 100;
  return (pawns > 0 ? '+' : '') + pawns.toFixed(1);
};

// Difficulty: easy blunders, medium plans, hard searches deepest.
export function aiMove(s, difficulty = 'medium', rng = Math.random) {
  const moves = legalMoves(s);
  if (!moves.length) return null;
  if (difficulty === 'easy') {
    if (rng() < 0.35) return moves[Math.floor(rng() * moves.length)];
    const { scored } = bestMove(s, 1, false);
    const pool = scored.slice(0, Math.min(6, scored.length));
    return pool[Math.floor(rng() * pool.length)].move;
  }
  if (difficulty === 'medium') {
    const { scored } = bestMove(s, 2, false);
    if (rng() < 0.15 && scored.length > 1) {
      const pool = scored.filter(x => x.score >= scored[0].score - 120).slice(0, 4);
      return pool[Math.floor(rng() * pool.length)].move;
    }
    return scored[0].move;
  }
  return bestMove(s, 3, false).move;
}

// ---- Review ---------------------------------------------------------------
const capCp = cp => Math.max(-1500, Math.min(1500, cp));
export function gradeForLoss(loss, isBest) {
  if (isBest || loss <= 10) return 'Best';
  if (loss <= 40) return 'Good';
  if (loss <= 100) return 'Inaccuracy';
  if (loss <= 250) return 'Mistake';
  return 'Blunder';
}
const PIECE_NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
function adviceFor(s, played, best, loss, grade, afterScore) {
  const bestSan = toSAN(s, best);
  if (grade === 'Best') return `Top engine choice. ${bestSan} keeps the pressure on.`;
  if (grade === 'Good') return `Solid. ${bestSan} was a touch stronger, but this keeps you in the battle.`;
  const bits = [];
  if (afterScore < -MATE + 1000) bits.push('This lets your opponent force checkmate');
  else if (best.captured && !played.captured) bits.push(`You missed winning the ${PIECE_NAMES[best.captured.toLowerCase()]}`);
  else if (best.promotion) bits.push('A promotion was there for the taking');
  else if (played.captured && VALUES[played.captured.toLowerCase()] < VALUES[played.piece.toLowerCase()] - 150)
    bits.push(`That trade gives up your ${PIECE_NAMES[played.piece.toLowerCase()]} too cheaply`);
  else if (played.piece.toLowerCase() === 'k' && !played.castle) bits.push('Moving the king like this leaves it exposed');
  else if (loss > 250) bits.push('This drops material or walks into a tactic');
  else bits.push('A stronger square/plan was available');
  bits.push(`best was ${bestSan}`);
  // Does the reply win the moved piece?
  const after = makeMove(s, played);
  const reply = legalMoves(after).find(m => m.to === played.to && m.captured
    && VALUES[m.captured.toLowerCase()] >= 300);
  if (reply && grade !== 'Inaccuracy') bits.push(`your ${PIECE_NAMES[played.piece.toLowerCase()]} is left hanging`);
  return bits.join(' — ') + '.';
}
// Analyse one played move from state s. Returns review entry.
export function analyseMove(s, played, depth = 2) {
  const { move: best, score: bestScore, scored } = bestMove(s, depth);
  const mine = scored.find(x => moveKey(x.move) === moveKey(played));
  const playedScore = mine ? mine.score : -search(makeMove(s, played), depth - 1, -Infinity, Infinity, 1);
  const loss = Math.max(0, capCp(bestScore) - capCp(playedScore));
  const isBest = best && moveKey(best) === moveKey(played);
  const grade = gradeForLoss(loss, isBest);
  const sign = s.turn === 'w' ? 1 : -1;
  return {
    san: toSAN(s, played), bestSan: best ? toSAN(s, best) : null,
    bestMove: best, played, colour: s.turn, loss, grade,
    evalBefore: sign * capCp(bestScore), evalAfter: sign * capCp(playedScore),
    mateAfter: playedScore < -MATE + 1000, mateBest: bestScore > MATE - 1000,
    advice: best ? adviceFor(s, played, best, loss, grade, playedScore) : '',
  };
}
export function summariseReview(entries) {
  const side = colour => {
    const mine = entries.filter(e => e.colour === colour);
    const counts = { Best: 0, Good: 0, Inaccuracy: 0, Mistake: 0, Blunder: 0 };
    mine.forEach(e => counts[e.grade]++);
    const avgLoss = mine.length ? mine.reduce((n, e) => n + e.loss, 0) / mine.length : 0;
    return { counts, avgLoss, accuracy: mine.length ? Math.round(100 * Math.exp(-avgLoss / 220)) : 100, moves: mine.length };
  };
  let turning = -1, worst = -1;
  entries.forEach((e, i) => { if (e.loss > worst) { worst = e.loss; turning = i; } });
  const tips = colour => {
    const mine = entries.filter(e => e.colour === colour), out = [];
    const blunders = mine.filter(e => e.grade === 'Blunder').length;
    const mistakes = mine.filter(e => e.grade === 'Mistake').length;
    if (blunders) out.push(`Slow down before captures and checks — ${blunders} blunder${blunders > 1 ? 's' : ''} decided this one. Ask "what does my opponent threaten?" every move.`);
    if (mistakes) out.push('Check every forcing reply (checks, captures, threats) before committing — a few moves walked into tactics.');
    if (mine.some(e => e.advice.includes('hanging'))) out.push('Count attackers vs defenders: a piece was left hanging. Defend it or move it before starting your own plan.');
    if (mine.some(e => e.advice.includes('missed winning'))) out.push('Scan all captures each turn — free material was on offer and missed.');
    if (!out.length && mine.length) out.push('Clean game — keep developing pieces, castle early, and convert small edges patiently.');
    return out.slice(0, 3);
  };
  return { w: side('w'), b: side('b'), turningPoint: turning, tips: { w: tips('w'), b: tips('b') } };
}

// ---- Save / Hall of Fame ---------------------------------------------------
export function normaliseSave(raw) {
  const num = v => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  const trio = t => ({ w: num(t?.w), l: num(t?.l), d: num(t?.d) });
  const s = raw && typeof raw === 'object' ? raw : {};
  return {
    pvp: { heroes: num(s.pvp?.heroes), villains: num(s.pvp?.villains), draws: num(s.pvp?.draws) },
    ai: { easy: trio(s.ai?.easy), medium: trio(s.ai?.medium), hard: trio(s.ai?.hard) },
    games: num(s.games),
    sound: s.sound !== false,
  };
}
export function recordResult(save, { mode, difficulty = 'medium', winner, playerColour = 'w' }) {
  const next = normaliseSave(save);
  next.games++;
  if (mode === 'pvp') {
    if (!winner) next.pvp.draws++;
    else if (winner === 'w') next.pvp.heroes++;
    else next.pvp.villains++;
  } else {
    const bucket = next.ai[difficulty] || next.ai.medium;
    if (!winner) bucket.d++;
    else if (winner === playerColour) bucket.w++;
    else bucket.l++;
  }
  return next;
}
export const capturedBy = board => {
  // Pieces each side has captured, by comparing to the starting set.
  const start = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const present = { w: {}, b: {} };
  for (const p of board) if (p && p.toLowerCase() !== 'k') {
    const c = colourOf(p), t = p.toLowerCase();
    present[c][t] = (present[c][t] || 0) + 1;
  }
  const missing = colour => Object.entries(start).flatMap(([t, n]) =>
    Array(Math.max(0, n - (present[colour][t] || 0))).fill(t));
  return { w: missing('b'), b: missing('w') }; // captured BY white = black pieces missing
};
