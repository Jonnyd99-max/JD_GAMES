import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../public/chess-model.mjs';
import { readFileSync } from 'node:fs';

const play = (state, sans) => {
  const history = [];
  for (const san of sans) {
    const m = M.legalMoves(state).find(x => M.toSAN(state, x) === san);
    assert.ok(m, `legal move ${san}`);
    history.push({ state, move: m });
    state = M.makeMove(state, m);
  }
  return { state, history };
};

test('perft exact: start, Kiwipete, en-passant pin', () => {
  assert.equal(M.perft(M.parseFEN(), 3), 8902);
  assert.equal(M.perft(M.parseFEN('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'), 3), 97862);
  assert.equal(M.perft(M.parseFEN('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1'), 4), 43238);
});

test("Fool's Mate and Scholar's Mate are checkmate", () => {
  const fools = play(M.parseFEN(), ['f3', 'e5', 'g4', 'Qh4#']);
  assert.equal(M.gameStatus(fools.state).reason, 'checkmate');
  assert.equal(M.gameStatus(fools.state).winner, 'b');
  const scholars = play(M.parseFEN(), ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#']);
  assert.equal(M.gameStatus(scholars.state).winner, 'w');
});

test('castling legality: through check forbidden, rights lost on rook capture', () => {
  // Black rook on f8 attacks f1: O-O illegal, O-O-O legal.
  const s = M.parseFEN('5rk1/8/8/8/8/8/8/R3K2R w KQ - 0 1');
  const sans = M.legalMoves(s).map(m => M.toSAN(s, m));
  assert.ok(!sans.includes('O-O'));
  assert.ok(sans.includes('O-O-O'));
  const after = play(M.parseFEN(), ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O']).state;
  assert.equal(after.board[M.parseSq('g1')], 'K');
  assert.equal(after.board[M.parseSq('f1')], 'R');
  assert.ok(!after.castling.includes('K'));
});

test('en passant pin is illegal; normal en passant works', () => {
  // b pawn capturing c6 e.p. would expose Ka5 to Rh5.
  const pinned = M.parseFEN('8/2p5/8/KP5r/8/8/8/7k b - - 0 1');
  const afterDouble = play(pinned, ['c5']).state;
  assert.ok(!M.legalMoves(afterDouble).some(m => m.ep));
  const normal = play(M.parseFEN(), ['e4', 'a6', 'e5', 'd5', 'exd6']).state;
  assert.equal(normal.board[M.parseSq('d6')], 'P');
  assert.equal(normal.board[M.parseSq('d5')], null);
});

test('all promotions generated; stalemate and insufficient material draws', () => {
  const s = M.parseFEN('8/P7/8/8/8/8/k6K/8 w - - 0 1');
  assert.equal(M.movesFrom(s, M.parseSq('a7')).filter(m => m.promotion).length, 4);
  const stale = M.parseFEN('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  assert.equal(M.gameStatus(stale).reason, 'stalemate');
  assert.equal(M.gameStatus(M.parseFEN('8/8/4k3/8/8/3NK3/8/8 w - - 0 1')).reason, 'insufficient material');
});

test('threefold repetition detected from history keys', () => {
  let s = M.parseFEN(); const keys = [M.positionKey(s)];
  for (const san of ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8']) {
    s = play(s, [san]).state; keys.push(M.positionKey(s));
  }
  assert.equal(M.gameStatus(s, keys.slice(0, -1)).reason, 'threefold repetition');
});

test('AI: hard finds mate in one, takes free queen; easy still legal', () => {
  const mate = play(M.parseFEN(), ['f3', 'e5', 'g4']).state;
  assert.equal(M.toSAN(mate, M.aiMove(mate, 'hard')), 'Qh4#');
  const freeQueen = M.parseFEN('4k3/8/8/8/8/8/3q4/3RK3 w - - 0 1'); // Rxd2 wins the queen
  const best = M.bestMove(freeQueen, 2);
  assert.ok(best.score > 300, `winning score ${best.score}`);
  let rngState = 42; const rng = () => (rngState = (rngState * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
  for (let i = 0; i < 20; i++) assert.ok(M.aiMove(M.parseFEN(), 'easy', rng));
});

test('review grades Fool\'s Mate g4 as blunder with mate advice; accuracy summary', () => {
  const { history } = play(M.parseFEN(), ['f3', 'e5', 'g4', 'Qh4#']);
  const entries = history.map(h => M.analyseMove(h.state, h.move, 2));
  assert.equal(entries[2].grade, 'Blunder');
  assert.match(entries[2].advice, /force checkmate/);
  assert.ok(entries[2].bestSan);
  assert.equal(entries[3].grade, 'Best');
  const summary = M.summariseReview(entries);
  assert.equal(summary.turningPoint, 2);
  assert.ok(summary.w.accuracy < summary.b.accuracy);
  assert.ok(summary.tips.w.length >= 1);
});

test('save normalisation and Hall of Fame recording', () => {
  assert.deepEqual(M.normaliseSave({ games: -3, ai: { hard: { w: 2.7 } } }).games, 0);
  let save = M.normaliseSave(null);
  save = M.recordResult(save, { mode: 'ai', difficulty: 'hard', winner: 'w', playerColour: 'w' });
  save = M.recordResult(save, { mode: 'pvp', winner: 'b' });
  save = M.recordResult(save, { mode: 'pvp', winner: null });
  assert.equal(save.games, 3);
  assert.equal(save.ai.hard.w, 1);
  assert.equal(save.pvp.villains, 1);
  assert.equal(save.pvp.draws, 1);
});

test('UI wiring: home slot, loader, no-scroll board, shared mute', () => {
  const index = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const loader = readFileSync(new URL('../public/physics-v2.js', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../public/chess.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../public/chess.css', import.meta.url), 'utf8');
  assert.match(index, /id="kings-game-slot"/);
  assert.match(loader, /chess\.js/);
  assert.match(ui, /jd-sound-muted/);
  assert.match(ui, /Review game/);
  assert.match(css, /\.kg-board\{[^}]*touch-action:none/);
  assert.match(css, /\.kg-moves\{[^}]*overflow-y:auto/);
  assert.doesNotMatch(ui, /scrollIntoView/);
});
