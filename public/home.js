// JD Games landing hub v2. Decorates the existing game cards in place —
// every game's own card element, click wiring and save stay exactly as they
// were; this module only reads saves to show real progress/stats.
//
// Partial-load handling: physics-v2.js tracks every injected module in
// globalThis.__jdHubModules and fires 'jd:module-settled'. If a game module
// fails to load, its slot becomes an unavailable tap-to-retry card, Continue
// falls back to a loaded game, search/categories exclude it, counts reflect
// ready games only, and the boot screen reveals as soon as all modules have
// settled instead of waiting for the 5s head fallback.
const asset = name => { const u = new URL(name, import.meta.url); u.search = new URL(import.meta.url).search; return u.href; };
const { GAMES, CATEGORIES, HOME_SAVE_KEY, SOUND_KEY, hubState, filterGames, normaliseHome, hubBootReady } =
  await import(asset('home-model.mjs'));

// home.css is linked render-blocking from index.html so the hub is styled
// on first paint; only inject it if that link is missing (older cached HTML).
if (!document.querySelector('link[href*="home.css"]')) {
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = asset('home.css'); document.head.appendChild(css);
}

const home = document.querySelector('#home');
const grid = home?.querySelector('.games');
if (home && grid) {
  const read = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
  const moduleRegistry = () => globalThis.__jdHubModules || { settled: {}, failed: [], expected: [] };
  const gameIds = new Set(GAMES.map(g => g.id));
  // Games whose module is known to have failed (or loaded without ever
  // replacing its slot). Seeded from the registry in case a module failed
  // before this hub module finished loading.
  const failedIds = new Set(moduleRegistry().failed.filter(id => gameIds.has(id)));
  const savesNow = () => Object.fromEntries(GAMES.map(g => [g.id, read(g.saveKey)]));
  let state = hubState(savesNow(), normaliseHome(read(HOME_SAVE_KEY)), [...failedIds]);
  let byId = Object.fromEntries(state.games.map(g => [g.id, g]));
  let category = 'all', query = '';
  function recompute() {
    state = hubState(savesNow(), normaliseHome(read(HOME_SAVE_KEY)), [...failedIds]);
    byId = Object.fromEntries(state.games.map(g => [g.id, g]));
  }

  // --- Stats strip (real totals from the saves) ---------------------------
  function renderStats() {
    const eyebrow = home.querySelector('.hub-eyebrow');
    if (eyebrow) eyebrow.textContent = `YOUR ARCADE · ${state.readyCount} GAMES`;
    const stats = [
      [String(state.readyCount), 'GAMES'],
      [state.wins.toLocaleString('en-GB'), 'WINS'],
      [String(state.streak), 'DAY STREAK'],
      [`${state.champions}/${state.readyCount}`, 'CHAMPIONS'],
    ];
    home.querySelector('#hub-stats').innerHTML = stats
      .map(([v, l]) => `<div class="hub-stat"><b>${v}</b><span>${l}</span></div>`).join('');
  }
  renderStats();

  // --- Card decoration -----------------------------------------------------
  const artClass = {
    'drag-racer': 'hub-art-drag', 'flappy-king': 'hub-art-flappy', 'badge-breaker': 'hub-art-badge',
    penalty: 'hub-art-penalty hub-scene', 'pub-tycoon': 'hub-art-pub hub-scene',
    darts: 'hub-art-darts hub-scene', pool: 'hub-art-pool hub-scene', 'kings-game': 'hub-art-chess hub-scene', boxing: 'hub-art-boxing', golf: 'hub-art-golf', athletics: 'hub-art-athletics', bowling: 'hub-art-bowling', hoops: 'hub-art-hoops',
  };
  function decorate(card, game) {
    if (!card || game.failed) return;
    if (card.dataset.hubGame) { // refresh progress label after playing
      const el = card.querySelector('.hub-card-progress');
      if (el) el.textContent = game.label;
      card.setAttribute('aria-label', `Play ${game.title} — ${game.label}`);
      return;
    }
    card.dataset.hubGame = game.id;
    card.setAttribute('aria-label', `Play ${game.title} — ${game.label}`);
    // First child is the game's existing artwork (car img host, flappy
    // canvas, crest, or emoji scene); keep it, restyle its frame.
    const art = card.querySelector(':scope > div');
    if (art) {
      art.classList.add('hub-art', ...(artClass[game.id] || 'hub-scene').split(' '));
      const badge = document.createElement('span');
      badge.className = 'hub-badge';
      badge.textContent = `${String(game.slot).padStart(2, '0')} · ${game.category.toUpperCase()}`;
      card.appendChild(badge); // not art: dealership rewrites #heroCar
    }
    const title = card.querySelector('h2'); if (title) title.textContent = game.title;
    const hook = card.querySelector('p'); if (hook) hook.textContent = game.hook;
    let foot = card.querySelector('.hub-card-foot');
    if (!foot) {
      foot = document.createElement('div'); foot.className = 'hub-card-foot';
      foot.innerHTML = `<span class="hub-card-progress"></span><strong>Play</strong>`;
      card.appendChild(foot);
    }
    foot.querySelector('.hub-card-progress').textContent = game.label;
    const strong = card.querySelector(':scope > strong'); if (strong) strong.remove();
    card.addEventListener('click', () => {
      try { localStorage.setItem(HOME_SAVE_KEY, JSON.stringify({ lastGame: game.id })); } catch {}
    }, { capture: true });
  }

  // A failed game's slot: unavailable state with tap-to-retry (reload),
  // never a silent COMING SOON placeholder. Keeps the slot id so a late-
  // arriving module can still replaceWith() it and recover (see below).
  function showFailedSlot(game) {
    if (!game.slotId) return;
    const slot = document.getElementById(game.slotId);
    if (!slot || slot.dataset.hubFailed) return;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card hub-failed';
    card.id = game.slotId;
    card.dataset.hubGame = game.id;
    card.dataset.hubFailed = 'true';
    card.setAttribute('aria-label', `${game.title} unavailable — tap to retry loading`);
    const art = document.createElement('div');
    art.className = `hub-art ${artClass[game.id] || 'hub-scene'}`;
    const badge = document.createElement('span');
    badge.className = 'hub-badge';
    badge.textContent = `${String(game.slot).padStart(2, '0')} · ${game.category.toUpperCase()}`;
    const title = document.createElement('h2'); title.textContent = game.title;
    const hook = document.createElement('p');
    hook.textContent = "Couldn't load — check your connection.";
    const foot = document.createElement('div'); foot.className = 'hub-card-foot';
    const progress = document.createElement('span');
    progress.className = 'hub-card-progress'; progress.textContent = 'Unavailable';
    const retry = document.createElement('strong'); retry.textContent = 'Tap to retry';
    foot.append(progress, retry);
    card.append(art, badge, title, hook, foot);
    card.addEventListener('click', () => { globalThis.location?.reload(); });
    slot.replaceWith(card);
  }
  // If a game previously marked failed turns up with a real card after all
  // (slow module arriving after the 5s fallback), un-fail it everywhere.
  function recoverIfLoaded(game) {
    if (!failedIds.has(game.id) || !game.cardId) return false;
    const card = document.getElementById(game.cardId);
    if (!card || card.dataset.hubFailed) return false;
    failedIds.delete(game.id);
    return true;
  }
  function markFailed(id) {
    if (!gameIds.has(id) || failedIds.has(id)) return;
    // A real card already in place means the module did load; the error
    // came from something later and must not take the game away.
    const game = byId[id];
    if (game?.cardId && document.getElementById(game.cardId)) return;
    failedIds.add(id);
    recompute();
    showFailedSlot(byId[id]);
    renderStats(); renderContinue(); applyFilter();
  }
  function decorateAll() {
    let recovered = false;
    for (const g of state.games) if (recoverIfLoaded(g)) recovered = true;
    if (recovered) { recompute(); renderStats(); renderContinue(); }
    // Drag Racer's card is the static first card (no id, inline onclick).
    decorate(grid.querySelector(':scope > .card'), byId['drag-racer']);
    for (const g of state.games) {
      if (g.failed) showFailedSlot(g);
      else if (g.cardId) decorate(document.getElementById(g.cardId), g);
    }
    applyFilter();
  }

  // --- Search + category chips --------------------------------------------
  const chips = home.querySelector('#hub-chips');
  chips.innerHTML = CATEGORIES.map(c =>
    `<button type="button" class="hub-chip" data-cat="${c.id}" aria-pressed="${c.id === 'all'}">${c.label}</button>`).join('');
  chips.addEventListener('click', e => {
    const btn = e.target.closest('[data-cat]'); if (!btn) return;
    category = btn.dataset.cat;
    for (const b of chips.querySelectorAll('[data-cat]')) b.setAttribute('aria-pressed', String(b === btn));
    applyFilter();
  });
  const search = home.querySelector('#hub-search');
  search.addEventListener('input', e => { query = e.target.value; applyFilter(); });
  for (const ev of ['keydown', 'keyup']) search.addEventListener(ev, e => e.stopPropagation());
  function applyFilter() {
    const visible = new Set(filterGames(state.games, query, category).map(g => g.id));
    const filtering = query.trim() !== '' || category !== 'all';
    let shown = 0, visibleCards = 0;
    for (const card of grid.querySelectorAll(':scope > .card')) {
      const id = card.dataset.hubGame;
      // Failed/unavailable and still-undecorated placeholder cards only
      // appear in the unfiltered grid; they never leak into search or
      // category results (no "No games match" alongside a stray slot).
      const show = card.dataset.hubFailed || !id ? !filtering : visible.has(id);
      card.hidden = !show;
      if (show) { visibleCards++; if (id && !card.dataset.hubFailed) shown++; }
    }
    home.querySelector('#hub-empty').hidden = visibleCards !== 0;
    home.querySelector('#hub-games-title').textContent =
      category === 'all' ? 'All games' : CATEGORIES.find(c => c.id === category).label;
    home.querySelector('#hub-games-count').textContent =
      `${shown} game${shown === 1 ? '' : 's'} ready to play`;
  }

  // --- Continue playing ----------------------------------------------------
  function renderContinue() {
    const cont = state.continueGame;
    home.querySelector('#hub-continue-title').textContent = cont.title;
    // If the last-played game failed to load, say so next to the fallback
    // instead of advertising the failed game with a dead button.
    const lastGame = normaliseHome(read(HOME_SAVE_KEY)).lastGame;
    const failedLast = lastGame && lastGame !== cont.id ? byId[lastGame] : null;
    home.querySelector('#hub-continue-detail').textContent = failedLast?.failed
      ? `${cont.detail} · ${failedLast.title} couldn't load`
      : cont.detail;
    home.querySelector('#hub-continue-meta').textContent = cont.label;
    home.querySelector('#hub-continue-bar').style.width = `${Math.round(cont.fraction * 100)}%`;
    const btn = home.querySelector('#hub-continue-btn');
    btn.disabled = !!cont.failed;
    btn.textContent = cont.failed ? 'Unavailable' : 'Continue';
  }
  renderContinue();
  home.querySelector('#hub-continue-btn').addEventListener('click', () => {
    const cont = state.continueGame;
    const card = cont.cardId ? document.getElementById(cont.cardId) : grid.querySelector(':scope > .card');
    // Never a silent no-op: a missing/failed target retries the load.
    if (!card || card.dataset.hubFailed) { globalThis.location?.reload(); return; }
    card.click();
  });
  // Re-read saves whenever the hub becomes visible again (after a game) or
  // another tab writes progress, so stats/continue never go stale.
  function refresh() {
    recompute();
    renderStats(); renderContinue(); decorateAll();
  }
  new MutationObserver(() => { if (!home.classList.contains('hide')) refresh(); })
    .observe(home, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('storage', refresh);

  // --- Shared sound mute ---------------------------------------------------
  const soundBtn = home.querySelector('#hub-sound');
  let muted = false;
  try { muted = localStorage.getItem(SOUND_KEY) === 'true'; } catch {}
  const renderSound = () => {
    soundBtn.textContent = muted ? '✕' : '♪';
    soundBtn.setAttribute('aria-pressed', String(muted));
    soundBtn.setAttribute('aria-label', muted ? 'Enable game sounds' : 'Mute game sounds');
    soundBtn.title = muted ? 'Sound off (all games)' : 'Sound on (all games)';
  };
  renderSound();
  soundBtn.addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem(SOUND_KEY, String(muted)); } catch {}
    document.dispatchEvent(new CustomEvent('jd:sound-muted', { detail: muted }));
    renderSound();
  });
  document.addEventListener('jd:sound-muted', e => { muted = !!e.detail; renderSound(); });

  // --- Bottom nav ----------------------------------------------------------
  home.querySelector('.hub-nav').addEventListener('click', e => {
    const btn = e.target.closest('[data-hub-nav]'); if (!btn) return;
    for (const b of home.querySelectorAll('[data-hub-nav]')) b.removeAttribute('aria-current');
    btn.setAttribute('aria-current', 'true');
    const target = btn.dataset.hubNav === 'games' ? home.querySelector('.hub-searchbar')
      : btn.dataset.hubNav === 'stats' ? home.querySelector('#hub-stats') : home;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // Game modules replace their placeholder slots asynchronously; decorate
  // each card as it lands without touching its own wiring.
  decorateAll();
  new MutationObserver(decorateAll).observe(grid, { childList: true });

  // No-FOUC reveal: index.html shows a branded boot screen and keeps #home
  // hidden until every game module has replaced its COMING SOON placeholder
  // (or failed and been marked unavailable), every card is decorated, and
  // the hero car art has landed — so the first thing Jonny sees is the
  // finished hub, never the old/placeholder page. Once all modules have
  // settled (loaded or failed) reveal promptly; the head fallback timer
  // still reveals anyway after 5s if a module hangs, and this poll then
  // marks whatever is still missing as unavailable and clears itself.
  let bootDone = false;
  function checkBoot() {
    if (bootDone) return;
    const registry = moduleRegistry();
    for (const id of registry.failed) markFailed(id);
    const settledAll = registry.expected.length > 0
      && registry.expected.every(id => id in registry.settled);
    if (settledAll) {
      // Loaded (or failed) but never replaced its slot: treat as failed.
      for (const g of state.games) {
        if (g.cardId && !document.getElementById(g.cardId)) markFailed(g.id);
      }
    }
    const fallbackRevealed = document.documentElement.classList.contains('hub-ready');
    if (fallbackRevealed) {
      // The 5s head fallback got here first (a module hung): mark any
      // still-missing games unavailable and stop polling for good.
      for (const g of state.games) {
        if (g.cardId && !document.getElementById(g.cardId)) markFailed(g.id);
      }
      bootDone = true;
      clearInterval(bootTimer);
      decorateAll();
      return;
    }
    const cards = grid.querySelectorAll(':scope > .card');
    const ready = hubBootReady({
      cardCount: cards.length,
      totalGames: state.games.length,
      decoratedCount: [...cards].filter(c => c.dataset.hubGame).length,
      heroReady: !!document.getElementById('heroCar')?.firstElementChild,
      dealershipSettled: 'dealership' in registry.settled,
    }) && !grid.querySelector('.soon');
    if (!ready) return;
    bootDone = true;
    clearInterval(bootTimer);
    document.documentElement.classList.add('hub-ready');
    document.getElementById('hub-boot')?.remove();
  }
  const bootTimer = setInterval(checkBoot, 80);
  document.addEventListener('jd:module-settled', e => {
    if (e.detail && !e.detail.ok) markFailed(e.detail.id);
    checkBoot();
  });
  checkBoot();
}
