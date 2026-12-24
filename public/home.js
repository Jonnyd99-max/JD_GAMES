// JD Games landing hub v2. Decorates the existing game cards in place —
// every game's own card element, click wiring and save stay exactly as they
// were; this module only reads saves to show real progress/stats.
const asset = name => { const u = new URL(name, import.meta.url); u.search = new URL(import.meta.url).search; return u.href; };
const { GAMES, CATEGORIES, HOME_SAVE_KEY, SOUND_KEY, hubState, filterGames, normaliseHome } =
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
  const saves = Object.fromEntries(GAMES.map(g => [g.id, read(g.saveKey)]));
  let state = hubState(saves, normaliseHome(read(HOME_SAVE_KEY)));
  let byId = Object.fromEntries(state.games.map(g => [g.id, g]));
  let category = 'all', query = '';

  // --- Stats strip (real totals from the saves) ---------------------------
  function renderStats() {
    const eyebrow=home.querySelector('.hub-eyebrow');
    if(eyebrow)eyebrow.textContent=`YOUR ARCADE · ${state.games.length} GAMES`;
    const stats = [
      [String(state.games.length), 'GAMES'],
      [state.wins.toLocaleString('en-GB'), 'WINS'],
      [String(state.streak), 'DAY STREAK'],
      [`${state.champions}/${state.games.length}`, 'CHAMPIONS'],
    ];
    home.querySelector('#hub-stats').innerHTML = stats
      .map(([v, l]) => `<div class="hub-stat"><b>${v}</b><span>${l}</span></div>`).join('');
  }
  renderStats();

  // --- Card decoration -----------------------------------------------------
  const artClass = {
    'drag-racer': 'hub-art-drag', 'flappy-king': 'hub-art-flappy', 'badge-breaker': 'hub-art-badge',
    penalty: 'hub-art-penalty hub-scene', 'pub-tycoon': 'hub-art-pub hub-scene',
    darts: 'hub-art-darts hub-scene', pool: 'hub-art-pool hub-scene', 'kings-game': 'hub-art-chess hub-scene', boxing: 'hub-art-boxing', golf: 'hub-art-golf', athletics: 'hub-art-athletics', bowling: 'hub-art-bowling',
  };
  function decorate(card, game) {
    if (!card) return;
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
  function decorateAll() {
    // Drag Racer's card is the static first card (no id, inline onclick).
    decorate(grid.querySelector(':scope > .card'), byId['drag-racer']);
    for (const g of state.games) if (g.cardId) decorate(document.getElementById(g.cardId), g);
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
    let shown = 0;
    for (const card of grid.querySelectorAll(':scope > .card')) {
      const id = card.dataset.hubGame;
      const show = !id || visible.has(id); // undecorated placeholder: leave visible
      card.hidden = !show; if (show && id) shown++;
    }
    home.querySelector('#hub-empty').hidden = shown !== 0;
    home.querySelector('#hub-games-title').textContent =
      category === 'all' ? 'All games' : CATEGORIES.find(c => c.id === category).label;
    home.querySelector('#hub-games-count').textContent =
      `${shown} game${shown === 1 ? '' : 's'} ready to play`;
  }

  // --- Continue playing ----------------------------------------------------
  function renderContinue() {
    const cont = state.continueGame;
    home.querySelector('#hub-continue-title').textContent = cont.title;
    home.querySelector('#hub-continue-detail').textContent = cont.detail;
    home.querySelector('#hub-continue-meta').textContent = cont.label;
    home.querySelector('#hub-continue-bar').style.width = `${Math.round(cont.fraction * 100)}%`;
  }
  renderContinue();
  home.querySelector('#hub-continue-btn').addEventListener('click', () => {
    const cont = state.continueGame;
    const card = cont.cardId ? document.getElementById(cont.cardId) : grid.querySelector(':scope > .card');
    card?.click();
  });
  // Re-read saves whenever the hub becomes visible again (after a game) or
  // another tab writes progress, so stats/continue never go stale.
  function refresh() {
    const fresh = Object.fromEntries(GAMES.map(g => [g.id, read(g.saveKey)]));
    state = hubState(fresh, normaliseHome(read(HOME_SAVE_KEY)));
    byId = Object.fromEntries(state.games.map(g => [g.id, g]));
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
  // hidden until every game module has replaced its COMING SOON placeholder,
  // every card is decorated, and the hero car art has landed — so the first
  // thing Jonny sees is the finished hub, never the old/placeholder page.
  // The head fallback timer reveals anyway after 5s if a module fails.
  const bootTimer = setInterval(() => {
    const cards = grid.querySelectorAll(':scope > .card');
    const ready = cards.length === state.games.length
      && !grid.querySelector('.soon')
      && [...cards].every(c => c.dataset.hubGame)
      && document.getElementById('heroCar')?.firstElementChild;
    if (!ready) return;
    clearInterval(bootTimer);
    document.documentElement.classList.add('hub-ready');
    document.getElementById('hub-boot')?.remove();
  }, 80);
}
