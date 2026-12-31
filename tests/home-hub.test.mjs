import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GAMES, CATEGORIES, hubState, filterGames, normaliseHome, hubBootReady } from '../public/home-model.mjs';

const read = f => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');

test('catalogue covers all 13 games with existing save keys and card ids', () => {
  assert.equal(GAMES.length, 13);
  assert.deepEqual(GAMES.map(g => g.slot), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  assert.deepEqual(GAMES.map(g => g.saveKey), [
    'jd-garage-v1', 'jd-flappy-king-v1', 'jd-badge-breaker-v1', 'jd-penalty-v1',
    'jd-pub-v1', 'jd-darts-v1', 'jd-pool-v1', 'jd-kings-game-v1', 'jd-boxing-v1', 'jd-golf-v1', 'jd-athletics-v1', 'jd-bowling-v1', 'jd-hoops-v1']);
  for (const g of GAMES) assert.ok(CATEGORIES.some(c => c.id === g.category), g.id);
});

test('fresh/corrupt saves read as a clean hub, continue defaults to Drag Racer', () => {
  const s = hubState({}, {});
  assert.equal(s.wins, 0); assert.equal(s.champions, 0); assert.equal(s.streak, 0);
  assert.equal(s.continueGame.id, 'drag-racer');
  const junk = hubState({ pool: 'nope', darts: { stats: null }, 'drag-racer': { championship: { wins: 'x' } } }, { lastGame: 'bogus' });
  assert.equal(junk.continueGame.id, 'drag-racer');
  assert.deepEqual(normaliseHome({ lastGame: 'pool' }), { lastGame: 'pool' });
  assert.deepEqual(normaliseHome(null), { lastGame: null });
});

test('real progress, wins, streak and champions derive from existing saves', () => {
  const s = hubState({
    'drag-racer': { credits: 5000, championship: { wins: ['a', 'b'] }, economy: { streak: 14 }, tournament: { titles: 1 } },
    'flappy-king': { completed: [1, 2, 3], highestLevel: 4 },
    'badge-breaker': { unlocked: 12, best: 34500 },
    penalty: { beaten: 8, goals: 40, wins: 6, trophies: 1, bestStreak: 5 },
    'pub-tycoon': { cash: 12345, serves: 900, venues: 2, stars: 3, runLifetime: 100000 },
    darts: { unlocked: 4, champion: false, stats: { wins: 7, darts: 300, points: 9000, max180: 2, bestCheckout: 121 } },
    pool: { coins: 1480, unlocked: 3, smashBest: { score: 3850 }, stats: { wins: 9 } },
    'kings-game': { games: 11, ai: { easy: { w: 3 }, medium: { w: 2 }, hard: { w: 1 } } },
  }, {});
  const by = Object.fromEntries(s.games.map(g => [g.id, g]));
  assert.match(by['drag-racer'].label, /1 tournament title/);
  assert.match(by['flappy-king'].label, /3\/10 rescued/);
  assert.match(by['badge-breaker'].label, /Level 12\/50/);
  assert.match(by.penalty.label, /Cup winner/);
  assert.match(by['pub-tycoon'].label, /Venue 2/);
  assert.match(by.darts.label, /Avg 90\.0/);
  assert.match(by.pool.label, /1,480 coins/);
  assert.match(by['kings-game'].label, /6 AI wins/);
  assert.equal(s.streak, 14);
  assert.equal(s.champions, 4); // drag titles, penalty, pub venue 2, chess hard win
  assert.equal(s.wins, 3 + 3 + 11 + 6 + 1 + 7 + 9 + 6);
  for (const g of s.games) assert.ok(g.fraction >= 0 && g.fraction <= 1, g.id);
});

test('continue picks last played, else furthest unfinished progress', () => {
  const saves = { pool: { coins: 1480, unlocked: 3 }, darts: { unlocked: 1 } };
  assert.equal(hubState(saves, { lastGame: 'darts' }).continueGame.id, 'darts');
  assert.equal(hubState(saves, {}).continueGame.id, 'pool');
  // A finished game alone does not hijack Continue.
  assert.equal(hubState({ penalty: { beaten: 8 } }, {}).continueGame.id, 'drag-racer');
});

test('search and category filtering', () => {
  const { games } = hubState({}, {});
  assert.equal(filterGames(games, '', 'all').length, 13);
  assert.deepEqual(filterGames(games, '', 'sport').map(g => g.id), ['penalty', 'darts', 'pool', 'boxing', 'golf', 'athletics', 'bowling', 'hoops']);
  assert.deepEqual(filterGames(games, '', 'new').map(g => g.id), ['pub-tycoon', 'darts', 'pool', 'kings-game', 'boxing', 'golf', 'athletics', 'bowling', 'hoops']);
  assert.deepEqual(filterGames(games, 'chess', 'all').map(g => g.id), ['kings-game']);
  assert.deepEqual(filterGames(games, 'POOL', 'sport').map(g => g.id), ['pool']);
  assert.equal(filterGames(games, 'zzz', 'all').length, 0);
  assert.equal(filterGames(games, 'pool', 'arcade').length, 0);
});

test('search aliases: penalty/shootout/football/8-ball and friends all land', () => {
  const { games } = hubState({}, {});
  const ids = q => filterGames(games, q, 'all').map(g => g.id);
  // The four Sparky flagged as returning nothing.
  for (const q of ['penalty', 'football']) assert.deepEqual(ids(q), ['penalty'], q);
  assert.deepEqual(ids('shootout'), ['penalty','hoops']);
  assert.deepEqual(ids('basketball'), ['hoops']);
  for (const q of ['8-ball', '8 ball', '8ball', 'eight ball']) assert.deepEqual(ids(q), ['pool'], q);
  // Sensible aliases for every other game.
  assert.deepEqual(ids('car'), ['drag-racer']);
  assert.deepEqual(ids('racing'), ['drag-racer']);
  assert.deepEqual(ids('bird'), ['flappy-king']);
  assert.deepEqual(ids('breakout'), ['badge-breaker']);
  assert.deepEqual(ids('crest'), ['badge-breaker']);
  assert.deepEqual(ids('beer'), ['pub-tycoon']);
  assert.deepEqual(ids('idle'), ['pub-tycoon']);
  assert.deepEqual(ids('180'), ['darts']);
  assert.deepEqual(ids('ally pally'), ['darts']);
  assert.deepEqual(ids('cue'), ['pool']);
  assert.deepEqual(ids('smash prize'), ['pool']);
  assert.deepEqual(ids('king'), ['flappy-king', 'kings-game']);
  assert.deepEqual(ids("king's"), ['kings-game']);
  assert.deepEqual(ids('checkmate'), ['kings-game']);
  assert.deepEqual(ids('golf'), ['golf']);
    assert.deepEqual(ids('ten-pin'), ['bowling']);
    assert.deepEqual(ids('closest pin'), ['golf']);
  // Multi-word: every token must match; aliases respect the category chip.
  assert.deepEqual(ids('football pool'), []);
  assert.deepEqual(filterGames(games, 'football', 'arcade'), []);
  assert.deepEqual(filterGames(games, '8-ball', 'sport').map(g => g.id), ['pool']);
});

test('wiring: slots/order preserved, loader, mute sync, no save writes to games', () => {
  const html = read('index.html');
  // Drag first (inline onclick), Flappy placeholder second (nth-child replace),
  // then every game's slot id in order.
  const order = ['onclick="showMenu()"', '02 / LOCKED', 'badge-breaker-slot', 'penalty-slot',
    'pub-slot', 'darts-slot', 'pool-slot', 'kings-game-slot', 'boxing-slot', 'golf-slot', 'athletics-slot', 'bowling-slot', 'hoops-slot'].map(x => html.indexOf(x));
  assert.ok(order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1])), 'home slot order');
  for (const id of ['hub-search', 'hub-chips', 'hub-stats', 'hub-continue-btn', 'hub-sound', 'heroCar'])
    assert.ok(html.includes(`id="${id}"`), id);
  assert.match(read('physics-v2.js'), /new URL\('home\.js',document\.currentScript\.src\)/);
  const home = read('home.js');
  assert.match(home, /MutationObserver/);
  assert.match(home, /YOUR ARCADE · \$\{state\.readyCount\} GAMES/);
  assert.match(home, /bowling: 'hub-art-bowling'/);
  assert.match(html,/YOUR ARCADE · 13 GAMES/);
  assert.match(home, /card\.click\(\)/); // Continue reuses the card's own wiring
  assert.match(home, /card\.dataset\.hubFailed/); // ...but never silently on a failed game
  // Hub only writes its own last-played key and the shared mute key.
  const writes = [...home.matchAll(/localStorage\.setItem\((\w+)/g)].map(m => m[1]);
  assert.deepEqual(writes.sort(), ['HOME_SAVE_KEY', 'SOUND_KEY']);
  for (const f of ['badge-breaker.js', 'chess.js', 'darts-501.js', 'penalty.js', 'pool.js', 'pub-tycoon.js', 'game-audio.mjs'])
    assert.match(read(f), /jd:sound-muted/, f);
  const css = read('home.css');
  assert.match(css, /grid-template-columns:repeat\(4,1fr\)/);
  assert.match(css, /@media\(max-width:640px\)[\s\S]*repeat\(2,1fr\)/);
  for (const art of ['hub-art-drag', 'hub-art-flappy', 'hub-art-badge', 'hub-art-penalty',
    'hub-art-pub', 'hub-art-darts', 'hub-art-pool', 'hub-art-chess', 'hub-art-bowling'])
    assert.ok(css.includes(art), art);
});

test('golf/athletics cards use 3D cover images, not emoji scenes', () => {
  assert.match(read('golf.js'), /golf-cover\.mjs/);
  assert.match(read('athletics.js'), /athletics-cover\.mjs/);
  assert.doesNotMatch(read('golf.js'), />⛳</);
  assert.doesNotMatch(read('athletics.js'), />🏃</);
  const home = read('home.js');
  assert.match(home, /golf: 'hub-art-golf'/);
  assert.match(home, /athletics: 'hub-art-athletics'/);
  assert.match(read('home.css'), /hub-art-golf img[\s\S]*object-fit:cover/);
});

test('landing has no FOUC: boot screen hides hub until every card is ready', () => {
  const html = read('index.html');
  // Hub CSS is render-blocking in <head>, before the body markup.
  assert.ok(html.indexOf('rel="stylesheet" href="./home.css?v=') < html.indexOf('<body>'));
  assert.match(html, /id="hub-boot"/);
  assert.match(html, /html\.hub-booting:not\(\.hub-ready\) #home\{visibility:hidden\}/);
  // Fallback reveal so a failed module can never leave a blank page.
  assert.match(html, /setTimeout\([\s\S]*hub-ready[\s\S]*\},5000\)/);
  assert.match(html, /<noscript>[\s\S]*#hub-boot\{display:none\}/);
  const home = read('home.js');
  assert.match(home, /!grid\.querySelector\('\.soon'\)/);
  assert.match(home, /hubBootReady\(/);
  assert.match(home, /classList\.add\('hub-ready'\)/);
  assert.match(home, /getElementById\('hub-boot'\)\?\.remove\(\)/);
  // Partial-load: loader tracks module failure, hub reacts to it.
  const loader = read('physics-v2.js');
  assert.match(loader, /script\.onerror=/);
  assert.match(loader, /__jdHubModules/);
  assert.match(loader, /jd:module-settled/);
  assert.match(home, /jd:module-settled/);
  assert.match(home, /hub-failed/);
  assert.match(home, /clearInterval\(bootTimer\)/);
  assert.match(read('home.css'), /\.card\.hub-failed/);
  assert.match(html, /id="flappy-slot"/);
});

test('partial load: failed game is not ready, not Continue, not in search/categories', () => {
  // Sparky repro: Bowling module fails, lastGame=bowling.
  const s = hubState({ bowling: { games: 3, best: 200 }, pool: { coins: 500, unlocked: 2 } },
    { lastGame: 'bowling' }, ['bowling']);
  assert.equal(s.readyCount, 12);
  assert.equal(s.games.find(g => g.id === 'bowling').failed, true);
  assert.notEqual(s.continueGame.id, 'bowling');
  assert.equal(s.continueGame.id, 'pool'); // furthest-progress loaded game
  assert.equal(filterGames(s.games, 'bowling', 'all').length, 0);
  assert.equal(filterGames(s.games, '', 'sport').some(g => g.id === 'bowling'), false);
  assert.equal(filterGames(s.games, '', 'all').length, 12);
  // No saves at all: Continue falls back to Drag Racer, never the failed game.
  assert.equal(hubState({}, { lastGame: 'bowling' }, ['bowling']).continueGame.id, 'drag-racer');
  // Champions denominator follows ready games.
  const champ = hubState({ bowling: { games: 1, best: 300 } }, {}, ['bowling']);
  assert.equal(champ.champions, 0);
  // Normal load is unchanged.
  const ok = hubState({}, { lastGame: 'bowling' }, []);
  assert.equal(ok.readyCount, 13);
  assert.equal(ok.continueGame.id, 'bowling');
  assert.deepEqual(filterGames(ok.games, 'bowling', 'all').map(g => g.id), ['bowling']);
  // Every game knows its placeholder slot id (flappy included).
  assert.deepEqual(GAMES.map(g => g.slotId), [null, 'flappy-slot', 'badge-breaker-slot',
    'penalty-slot', 'pub-slot', 'darts-slot', 'pool-slot', 'kings-game-slot',
    'boxing-slot', 'golf-slot', 'athletics-slot', 'bowling-slot', 'hoops-slot']);
});

test('boot reveal waits for settled modules, not the 5s fallback, on failure', () => {
  const base = { cardCount: 12, totalGames: 12, decoratedCount: 12, heroReady: true, dealershipSettled: true };
  assert.equal(hubBootReady(base), true);
  // One slot still an undecorated placeholder: keep the boot screen (no flash).
  assert.equal(hubBootReady({ ...base, decoratedCount: 11 }), false);
  // Hero art missing but dealership settled (failed): reveal anyway.
  assert.equal(hubBootReady({ ...base, heroReady: false, dealershipSettled: true }), true);
  // Hero art missing and dealership still loading: wait.
  assert.equal(hubBootReady({ ...base, heroReady: false, dealershipSettled: false }), false);
  assert.equal(hubBootReady({ ...base, cardCount: 11 }), false);
});
