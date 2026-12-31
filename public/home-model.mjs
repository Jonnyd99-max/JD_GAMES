// JD Games landing hub: catalogue + honest progress derived from each game's
// existing local save. Pure and read-only — this module never writes a save.
export const HOME_SAVE_KEY = 'jd-home-v1';
export const SOUND_KEY = 'jd-sound-muted';

export const GAMES = [
  { id: 'drag-racer', slot: 1, cardId: null, slotId: null, title: 'Drag Racer', category: 'racing',
    hook: 'Build, tune, burnout and race.',
    aliases: 'car cars racing race quarter mile dragster burnout championship garage tune tuning nitro gears', saveKey: 'jd-garage-v1', isNew: false },
  { id: 'flappy-king', slot: 2, cardId: 'flappy-king-card', slotId: 'flappy-slot', title: 'Flappy King', category: 'arcade',
    hook: 'Flap through the kingdom.',
    aliases: 'flap bird king kingdom jump flying rescue', saveKey: 'jd-flappy-king-v1', isNew: false },
  { id: 'badge-breaker', slot: 3, cardId: 'badge-breaker-card', slotId: 'badge-breaker-slot', title: 'Badge Breaker', category: 'arcade',
    hook: 'Smash 50 crests and flags.',
    aliases: 'breakout arkanoid brick bricks crest crests flag flags ballistic paddle smash united', saveKey: 'jd-badge-breaker-v1', isNew: false },
  { id: 'penalty', slot: 4, cardId: 'penalty-card', slotId: 'penalty-slot', title: 'United Penalties', category: 'sport',
    hook: 'Beat 8 keepers, win the cup.',
    aliases: 'penalty penalties shootout football soccer united manchester keeper goalkeeper spot kick cup goals', saveKey: 'jd-penalty-v1', isNew: false },
  { id: 'pub-tycoon', slot: 5, cardId: 'pub-card', slotId: 'pub-slot', title: 'Pub Tycoon', category: 'idle',
    hook: 'Serve, hire and expand the JD Arms.',
    aliases: 'idle tycoon bar beer lager arms serve bartender clicker drinks venue', saveKey: 'jd-pub-v1', isNew: true },
  { id: 'darts', slot: 6, cardId: 'darts-card', slotId: 'darts-slot', title: 'Darts 501', category: 'sport',
    hook: 'Ally Pally ladder, double out.',
    aliases: '501 arrow arrows ally pally checkout treble bullseye 180 double', saveKey: 'jd-darts-v1', isNew: true },
  { id: 'pool', slot: 7, cardId: 'pool-card', slotId: 'pool-slot', title: 'Pool', category: 'sport',
    hook: 'Smash Prize, cue shop, club ladder.',
    aliases: '8ball eightball billiards billiard cue smash prize black ball', saveKey: 'jd-pool-v1', isNew: true },
  { id: 'kings-game', slot: 8, cardId: 'kings-game-card', slotId: 'kings-game-slot', title: "The King's Game", category: 'strategy',
    hook: 'Heroes vs Villains chess + review.',
    aliases: 'chess king kings heroes villains checkmate board review ai', saveKey: 'jd-kings-game-v1', isNew: true },
  { id: 'boxing', slot: 9, cardId: 'boxing-card', slotId: 'boxing-slot', title: 'Road to the Belt', category: 'sport',
    hook: 'Box, train and win the belt.',
    aliases: 'boxing boxer punch fight night gloves knockout ring', saveKey: 'jd-boxing-v1', isNew: true },
  { id: 'golf', slot: 10, cardId: 'golf-card', slotId: 'golf-slot', title: 'JD Golf', category: 'sport',
    hook: '1v1 tour holes, club shop.',
    aliases: 'golf clash tour hole holes fairway green putt putting driver iron wedge closest pin clubs', saveKey: 'jd-golf-v1', isNew: true },
  { id: 'athletics', slot: 11, cardId: 'athletics-card', slotId: 'athletics-slot', title: 'JD Athletics', category: 'sport',
    hook: 'L/R mash: sprint, jump, throw.',
    aliases: 'athletics track field sprint running run 100m 400m hurdles long jump javelin olympics medal tournament spikes', saveKey: 'jd-athletics-v1', isNew: true },
  { id: 'bowling', slot: 12, cardId: 'bowling-card', slotId: 'bowling-slot', title: 'JD Bowling', category: 'sport',
    hook: 'Real 3D lanes, strike and spare.', aliases: 'bowling ten pin tenpin strike spare lane bowling alley 300', saveKey: 'jd-bowling-v1', isNew: true },
  { id: 'hoops', slot: 13, cardId: 'hoops-card', slotId: 'hoops-slot', title: 'JD Street Hoops', category: 'sport',
    hook: '3D courts, shootout ladder and three-point contest.', aliases: 'basketball basket hoops hoop streetball three point 3pt swish shot dunk', saveKey: 'jd-hoops-v1', isNew: true },
];

export const CATEGORIES = [
  { id: 'all', label: 'All games' },
  { id: 'sport', label: 'Sport' },
  { id: 'arcade', label: 'Arcade' },
  { id: 'strategy', label: 'Strategy' },
  { id: 'idle', label: 'Idle' },
  { id: 'racing', label: 'Racing' },
  { id: 'new', label: 'New' },
];

const num = v => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const fmt = v => num(v).toLocaleString('en-GB');
const money = v => '£' + fmt(v);

// Each entry: progress label for the card, a 0..1 completion fraction used to
// pick a sensible Continue game, wins contributed to the hub total, and
// whether this game counts as "championed" for the champions stat.
function progressFor(id, s) {
  const save = s && typeof s === 'object' ? s : {};
  switch (id) {
    case 'drag-racer': {
      const wins = Array.isArray(save.championship?.wins) ? save.championship.wins.length : 0;
      const titles = num(save.tournament?.titles);
      const credits = num(save.credits);
      const label = titles ? `${titles} tournament title${titles === 1 ? '' : 's'}`
        : wins ? `${wins} championship win${wins === 1 ? '' : 's'}`
        : credits ? `${fmt(credits)} credits` : 'Your first quarter mile awaits';
      return { label, fraction: Math.min(1, wins / 25), wins: wins + titles, champion: titles > 0,
        detail: save.tournament?.active ? 'Tournament bracket in progress' : `${fmt(credits)} credits in the garage` };
    }
    case 'flappy-king': {
      const done = Array.isArray(save.completed) ? save.completed.length : 0;
      const highest = Math.max(1, num(save.highestLevel) || 1);
      return { label: done ? `Level ${Math.min(10, done + 1)} · ${done}/10 rescued` : `Best: level ${highest}`,
        fraction: done / 10, wins: done, champion: done >= 10,
        detail: `${done} of 10 kingdoms rescued` };
    }
    case 'badge-breaker': {
      const unlocked = Math.max(1, Math.min(50, num(save.unlocked) || 1));
      const best = num(save.best);
      return { label: save.completed ? 'All 50 badges smashed' : `Level ${unlocked}/50${best ? ` · Best ${fmt(best)}` : ''}`,
        fraction: (unlocked - 1) / 49, wins: unlocked - 1, champion: !!save.completed,
        detail: best ? `Best score ${fmt(best)}` : '50 crests and flags to smash' };
    }
    case 'penalty': {
      const beaten = Math.min(8, num(save.beaten));
      return { label: beaten >= 8 ? 'Cup winner 🏆' : `Keeper ${beaten + 1} of 8`,
        fraction: beaten / 8, wins: num(save.wins), champion: beaten >= 8 || num(save.trophies) > 0,
        detail: `${num(save.goals)} goals · best streak ${num(save.bestStreak)}` };
    }
    case 'pub-tycoon': {
      const venues = Math.max(1, num(save.venues) || 1);
      const stars = num(save.stars);
      return { label: venues > 1 ? `Venue ${venues} · ${stars}★` : `${money(save.cash)} in the till`,
        fraction: Math.min(1, num(save.runLifetime) / 600000), wins: venues - 1, champion: venues > 1,
        detail: `${money(save.cash)} cash · ${fmt(save.serves)} drinks served` };
    }
    case 'darts': {
      const unlocked = Math.min(7, num(save.unlocked));
      const avg = save.stats?.darts ? (save.stats.points / save.stats.darts * 3) : 0;
      return { label: save.champion ? 'Ally Pally champion 🏆' : `Rival ${unlocked + 1} of 8${avg ? ` · Avg ${avg.toFixed(1)}` : ''}`,
        fraction: save.champion ? 1 : unlocked / 7, wins: num(save.stats?.wins), champion: !!save.champion,
        detail: `${num(save.stats?.max180)}× 180 · best checkout ${num(save.stats?.bestCheckout) || '—'}` };
    }
    case 'pool': {
      const unlocked = Math.min(7, num(save.unlocked));
      const coins = num(save.coins);
      return { label: save.champion ? 'Club champion 🏆' : `${fmt(coins)} coins · Rival ${unlocked + 1}/8`,
        fraction: save.champion ? 1 : Math.max(unlocked / 7, Math.min(1, coins / 2200)),
        wins: num(save.stats?.wins), champion: !!save.champion,
        detail: `Best Smash ${fmt(save.smashBest?.score)} · ${fmt(coins)} coins` };
    }
    case 'kings-game': {
      const aiWins = ['easy', 'medium', 'hard'].reduce((t, k) => t + num(save.ai?.[k]?.w), 0);
      const games = num(save.games);
      return { label: games ? `${games} game${games === 1 ? '' : 's'} · ${aiWins} AI win${aiWins === 1 ? '' : 's'}` : 'Heroes vs Villains await',
        fraction: Math.min(1, aiWins / 10), wins: aiWins, champion: num(save.ai?.hard?.w) > 0,
        detail: games ? `${games} battles fought` : 'PvP, AI and game review' };
    }
    case 'boxing': {
      const wins = num(save.wins), titles = num(save.titles);
      const unlocked = Math.min(2, num(save.unlocked));
      return { label: titles ? 'World champion 🏆' : wins ? `${wins} win${wins===1?'':'s'} · Rank ${unlocked+1}/3` : 'Your first bout awaits',
        fraction: titles ? 1 : unlocked / 3, wins, champion: titles > 0,
        detail: `${wins} W · ${num(save.losses)} L · ${num(save.draws)} D` };
    }
    case 'golf': {
      const wins = num(save.stats?.wins), trophies = num(save.trophies), coins = num(save.coins);
      return { label: trophies >= 200 ? 'Champions Tour unlocked 🏆' : wins ? `${fmt(coins)} coins · 🏆 ${trophies}` : 'Your first tee awaits',
        fraction: Math.min(1, trophies / 200), wins, champion: trophies >= 200,
        detail: `${wins} W · ${num(save.stats?.losses)} L · ${num(save.stats?.birdies)} birdies` };
    }
    case 'athletics': {
      const titles = num(save.stats?.titles), gold = num(save.medals?.gold), coins = num(save.coins);
      return { label: titles ? 'Tournament champion 🏆' : gold ? `${gold} gold medal${gold===1?'':'s'} · ${fmt(coins)} coins` : 'Your first sprint awaits',
        fraction: Math.min(1, gold / 5), wins: num(save.stats?.wins), champion: titles > 0,
        detail: `${num(save.stats?.events)} events · 🥇${gold} 🥈${num(save.medals?.silver)} 🥉${num(save.medals?.bronze)}` };
    }
    case 'bowling': {
      const best = num(save.best), wins = num(save.wins), games = num(save.games);
      return { label: games ? 'PB '+best+' · '+wins+' wins' : 'Your first strike awaits', fraction: Math.min(1,best/300), wins, champion: best>=300,
        detail: games ? games+' games · '+num(save.strikes)+' strikes' : '10-frame 3D bowling' };
    }
    case 'hoops': {
      const wins=num(save.wins),city=save.version===2?!!save.cityChampion:!!save.champion,world=save.version===2&&!!save.champion,rank=Math.min(7,Math.max(city?3:0,num(save.unlocked))),best=Math.min(20,num(save.best));
      return { label:world?'World street champion 🏆':city?'City champion · Rival '+(rank+1)+'/8':wins?wins+' wins · Rival '+(rank+1)+'/8':best?'3PT best '+best+'/20':'Your first bucket awaits',fraction:world?1:rank/8,wins,champion:world||city,detail:'3PT best '+best+'/20 · '+num(save.titles)+' cups · '+fmt(save.coins)+' coins' };
    }
    default:
      return { label: '', fraction: 0, wins: 0, champion: false, detail: '' };
  }
}

// saves: { [gameId]: parsedSaveOrNull } — missing/corrupt saves read as fresh.
// failedIds: games whose module failed to load (partial-load defect). They
// stay in `games` flagged `failed` so the hub can show an unavailable slot,
// but they never count as ready, never win Continue, and are excluded from
// search/category results by filterGames.
export function hubState(saves = {}, home = {}, failedIds = []) {
  const failed = new Set(failedIds);
  const games = GAMES.map(g => ({ ...g, ...progressFor(g.id, saves[g.id]), failed: failed.has(g.id) }));
  const readyGames = games.filter(g => !g.failed);
  const wins = games.reduce((t, g) => t + g.wins, 0);
  const champions = readyGames.filter(g => g.champion).length;
  const streak = num(saves['drag-racer']?.economy?.streak);
  // Continue: last played if known and loaded, else the loaded game with
  // most progress that isn't finished, else the first loaded game. A failed
  // last-played game must never be advertised with a dead Continue button.
  let cont = readyGames.find(g => g.id === home?.lastGame) || null;
  if (!cont) {
    const inProgress = readyGames.filter(g => g.fraction > 0 && g.fraction < 1)
      .sort((a, b) => b.fraction - a.fraction);
    cont = inProgress[0] || readyGames[0] || games[0];
  }
  return { games, readyGames, readyCount: readyGames.length, wins, champions, streak, continueGame: cont };
}

// Search normalisation: case/punctuation-insensitive, so "8-ball", "8 ball"
// and "8ball" all match, "king's" matches "kings", and every word in a
// multi-word query must match somewhere in title/hook/category/aliases.
const normSearch = v => String(v).toLowerCase().replace(/[^a-z0-9]+/g, ' ')
  .replace(/\b(8|eight) ball\b/g, '8ball').trim();

export function filterGames(games, query = '', category = 'all') {
  const tokens = normSearch(query).split(' ').filter(Boolean);
  return games.filter(g => {
    if (g.failed) return false; // unavailable games are never search/category results
    if (category === 'new' && !g.isNew) return false;
    if (category !== 'all' && category !== 'new' && g.category !== category) return false;
    if (!tokens.length) return true;
    const words = normSearch(`${g.title} ${g.hook} ${g.category} ${g.aliases || ''}`).split(' ');
    // Whole-word / word-prefix match, so "cue" doesn't hit "rescue" and
    // "car" still finds "cars".
    return tokens.every(t => words.some(w => w.startsWith(t)));
  });
}

export function normaliseHome(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  return { lastGame: GAMES.some(g => g.id === s.lastGame) ? s.lastGame : null };
}

// No-FOUC boot reveal decision (pure, so the partial-load path is testable
// without a DOM): reveal once every slot is accounted for — decorated ready
// card or marked-unavailable failed slot — and the hero car art has landed
// or the dealership module has settled (loaded or failed) trying. A failed
// module therefore reveals as soon as everything has settled, instead of
// holding the boot screen for the full 5s head fallback.
export function hubBootReady({ cardCount, totalGames, decoratedCount, heroReady, dealershipSettled }) {
  return cardCount === totalGames
    && decoratedCount >= totalGames
    && (heroReady || dealershipSettled);
}
