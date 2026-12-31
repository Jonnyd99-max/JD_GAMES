// Behavioural partial-load tests for the hub (Sparky's PR #42 defect).
// No jsdom in this repo and no new dependency: a minimal fake DOM runs the
// real public/home.js against a hub tree mirroring index.html, with the
// module registry/events physics-v2.js produces. The loader itself is
// exercised in a vm at the bottom. Handset feel is not covered here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { GAMES } from '../public/home-model.mjs';

const MODULE_IDS = ['home', 'dealership', 'flappy-king', 'badge-breaker', 'penalty',
  'pub-tycoon', 'darts', 'pool', 'kings-game', 'boxing', 'golf', 'athletics', 'bowling', 'hoops'];
const sleep = ms => new Promise(r => setTimeout(r, ms));

// --- Minimal fake DOM -------------------------------------------------------
function matchSimple(el, sel) {
  const attr = sel.match(/^\[([\w-]+)\]$/);
  if (attr) return el.attributes.has(attr[1]) || attr[1].startsWith('data-') &&
    el.dataset[attr[1].slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] !== undefined;
  if (sel.startsWith('#')) return el.id === sel.slice(1);
  const parts = sel.split('.');
  const tag = parts[0];
  if (tag && el.tagName !== tag.toUpperCase()) return false;
  return parts.slice(1).every(c => el.classList.contains(c));
}
class El {
  constructor(tag) {
    this.tagName = tag.toUpperCase(); this.children = []; this.parent = null;
    this.dataset = {}; this.style = {}; this.attributes = new Map();
    this.listeners = new Map(); this._text = ''; this.hidden = false;
    this.disabled = false; this.value = ''; this.id = ''; this._classes = new Set();
    const self = this;
    this.classList = {
      add: (...cs) => cs.forEach(c => self._classes.add(c)),
      remove: (...cs) => cs.forEach(c => self._classes.delete(c)),
      contains: c => self._classes.has(c),
      toggle: (c, force) => { const on = force ?? !self._classes.has(c); on ? self._classes.add(c) : self._classes.delete(c); return on; },
    };
  }
  get className() { return [...this._classes].join(' '); }
  set className(v) { this._classes = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get firstElementChild() { return this.children[0] || null; }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
  set textContent(v) { this.children = []; this._text = String(v); }
  set innerHTML(html) {
    this.children = []; this._text = '';
    const stack = [this];
    const re = /<(\/?)([a-zA-Z0-9]+)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*>|([^<]+)/g;
    let m;
    while ((m = re.exec(html))) {
      if (m[4] !== undefined) { stack.at(-1)._text += m[4]; continue; }
      if (m[1]) { stack.pop(); continue; }
      const el = new El(m[2]);
      for (const a of m[3].matchAll(/([\w-]+)(?:="([^"]*)")?/g)) {
        if (a[1] === 'class') el.className = a[2] || '';
        else if (a[1] === 'id') el.id = a[2] || '';
        else if (a[1].startsWith('data-')) el.dataset[a[1].slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = a[2] || '';
        else el.setAttribute(a[1], a[2] || '');
      }
      stack.at(-1).appendChild(el); stack.push(el);
    }
  }
  get innerHTML() { return ''; }
  setAttribute(k, v) { this.attributes.set(k, String(v)); }
  getAttribute(k) { return this.attributes.get(k) ?? null; }
  removeAttribute(k) { this.attributes.delete(k); }
  appendChild(node) { node.parent = this; this.children.push(node); return node; }
  append(...nodes) { nodes.forEach(n => this.appendChild(n)); }
  replaceWith(node) {
    const i = this.parent.children.indexOf(this);
    this.parent.children[i] = node; node.parent = this.parent; this.parent = null;
  }
  remove() {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter(c => c !== this);
    this.parent = null;
  }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  dispatch(type, event = {}) {
    const e = { target: this, stopPropagation() {}, preventDefault() {}, ...event };
    for (const fn of this.listeners.get(type) || []) fn(e);
    return e;
  }
  click() { this.dispatch('click'); }
  closest(sel) { let el = this; while (el) { if (matchSimple(el, sel)) return el; el = el.parent; } return null; }
  descendants(out = []) { for (const c of this.children) { out.push(c); c.descendants(out); } return out; }
  querySelectorAll(sel) {
    if (sel.startsWith(':scope > ')) return this.children.filter(c => matchSimple(c, sel.slice(9)));
    return this.descendants().filter(c => matchSimple(c, sel));
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  scrollIntoView() {}
}
const el = (tag, cls, id, text) => {
  const e = new El(tag); if (cls) e.className = cls; if (id) e.id = id;
  if (text !== undefined) e.textContent = text; return e;
};

// Build a hub tree mirroring index.html. `missing` games keep their
// COMING SOON placeholder slot; the rest have real cards.
function buildHub({ missing = [], heroReady = true } = {}) {
  const html = el('html'); html.classList.add('hub-booting');
  const body = el('body'); html.appendChild(body);
  const boot = el('div', '', 'hub-boot'); body.appendChild(boot);
  const home = el('div', 'screen', 'home'); body.appendChild(home);
  home.append(
    el('button', 'hub-icon-btn', 'hub-sound', '♪'),
    el('p', 'hub-eyebrow', '', 'YOUR ARCADE · 13 GAMES'),
  );
  const cont = el('section', 'hub-continue');
  cont.append(el('h2', '', 'hub-continue-title', 'Drag Racer'),
    el('p', '', 'hub-continue-detail'), el('i', '', 'hub-continue-bar'),
    el('div', '', 'hub-continue-meta'), el('button', 'hub-continue-btn', 'hub-continue-btn', 'Continue'));
  home.appendChild(cont);
  home.appendChild(el('section', 'hub-stats', 'hub-stats'));
  const searchbar = el('div', 'hub-searchbar');
  searchbar.append(el('input', '', 'hub-search'), el('div', 'hub-chips', 'hub-chips'));
  home.appendChild(searchbar);
  const head = el('div', 'hub-games-head');
  head.append(el('h2', '', 'hub-games-title', 'All games'),
    el('span', '', 'hub-games-count', '13 games ready to play'));
  home.appendChild(head);
  const grid = el('div', 'games'); home.appendChild(grid);
  for (const g of GAMES) {
    if (g.id === 'drag-racer') {
      const card = el('button', 'card play');
      const hero = el('div', '', 'heroCar');
      if (heroReady) hero.appendChild(el('span', 'pixel-car'));
      card.append(hero, el('small', '', '', '01 / QUARTER MILE'),
        el('h2', '', '', 'DRAG RACER'), el('p', '', '', 'BUILD • TUNE • RACE'),
        el('strong', '', '', 'PLAY NOW →'));
      grid.appendChild(card);
    } else if (missing.includes(g.id)) {
      const slot = el('article', 'card soon', g.slotId);
      slot.append(el('small', '', '', `${String(g.slot).padStart(2, '0')} / LOCKED`),
        el('h2', '', '', 'COMING SOON'));
      grid.appendChild(slot);
    } else {
      const card = el('button', 'card play', g.cardId);
      card.append(el('div'), el('h2', '', '', g.title.toUpperCase()), el('p'));
      grid.appendChild(card);
    }
  }
  const empty = el('p', 'hub-empty', 'hub-empty', 'No games match that search.');
  empty.hidden = true; home.appendChild(empty);
  const nav = el('nav', 'hub-nav');
  for (const n of ['home', 'games', 'stats']) {
    const b = el('button', '', '', n); b.dataset.hubNav = n; nav.appendChild(b);
  }
  home.appendChild(nav);

  const docListeners = new Map();
  const document = {
    documentElement: html, head: el('head'), body,
    createElement: tag => new El(tag),
    querySelector: sel => sel.includes('home.css') ? el('link') : body.querySelector(sel),
    getElementById: id => body.descendants().find(e => e.id === id) || null,
    addEventListener: (t, fn) => { if (!docListeners.has(t)) docListeners.set(t, []); docListeners.get(t).push(fn); },
    dispatchEvent: e => { for (const fn of docListeners.get(e.type) || []) fn(e); return true; },
  };
  return { html, body, boot, home, grid, document };
}

// Install globals, import a fresh copy of home.js, run assertions, clean up.
let caseNo = 0;
async function runHub({ missing = [], heroReady = true, settled = {}, failed = [], storage = {} }, fn) {
  const hub = buildHub({ missing, heroReady });
  const store = new Map(Object.entries(storage));
  const observers = [];
  const intervals = [];
  let reloads = 0;
  const realSet = globalThis.setInterval, realClear = globalThis.clearInterval;
  globalThis.document = hub.document;
  globalThis.window = { addEventListener() {} };
  globalThis.localStorage = {
    getItem: k => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
  };
  globalThis.location = { reload: () => { reloads++; } };
  globalThis.MutationObserver = class {
    constructor(cb) { this.cb = cb; observers.push(this); }
    observe() {}
  };
  globalThis.__jdHubModules = { settled: { ...settled }, failed: [...failed], expected: [...MODULE_IDS] };
  globalThis.setInterval = (cb, ms) => {
    const id = realSet(cb, ms); intervals.push({ id, ms, cleared: false }); return id;
  };
  globalThis.clearInterval = id => {
    const rec = intervals.find(i => i.id === id); if (rec) rec.cleared = true;
    return realClear(id);
  };
  try {
    await import(`../public/home.js?case=${++caseNo}`);
    await fn({ ...hub, store, intervals, reloads: () => reloads,
      fireObservers: () => observers.forEach(o => o.cb()) });
  } finally {
    intervals.forEach(i => realClear(i.id));
    globalThis.setInterval = realSet; globalThis.clearInterval = realClear;
    delete globalThis.document; delete globalThis.window;
    delete globalThis.localStorage; delete globalThis.location;
    delete globalThis.MutationObserver; delete globalThis.__jdHubModules;
  }
}
const settledExcept = (...ids) => Object.fromEntries(
  MODULE_IDS.filter(id => !ids.includes(id)).map(id => [id, true]));
const byId = (hub, id) => hub.document.getElementById(id);
const searchFor = (hub, q) => {
  const input = byId(hub, 'hub-search'); input.value = q; input.dispatch('input');
};

test('failed Bowling module: prompt reveal, retry slot, honest Continue/search/counts', async () => {
  const started = Date.now();
  await runHub({
    missing: ['bowling'], settled: settledExcept('bowling'),
    storage: { 'jd-home-v1': JSON.stringify({ lastGame: 'bowling' }) },
  }, async hub => {
    // Still loading: boot screen holds, no old-page flash, slot untouched.
    await sleep(120);
    assert.equal(hub.html.classList.contains('hub-ready'), false);
    assert.match(byId(hub, 'bowling-slot').textContent, /COMING SOON/);

    // Loader reports the failure (as physics-v2.js onerror does).
    globalThis.__jdHubModules.settled.bowling = false;
    globalThis.__jdHubModules.failed.push('bowling');
    hub.document.dispatchEvent(new CustomEvent('jd:module-settled', { detail: { id: 'bowling', ok: false } }));

    // Revealed immediately on settle — nowhere near the 5s fallback.
    assert.ok(Date.now() - started < 2000, 'reveal must not wait for the 5s fallback');
    assert.equal(hub.html.classList.contains('hub-ready'), true);
    assert.equal(byId(hub, 'hub-boot'), null);
    assert.ok(hub.intervals.length >= 1 && hub.intervals.every(i => i.cleared), 'boot poll cleared');

    // Failed slot: unavailable + tap to retry, not COMING SOON.
    const slot = byId(hub, 'bowling-slot');
    assert.ok(slot.classList.contains('hub-failed'));
    assert.match(slot.textContent, /JD Bowling/);
    assert.match(slot.textContent, /Unavailable/);
    assert.match(slot.textContent, /Tap to retry/);
    assert.doesNotMatch(slot.textContent, /COMING SOON/);
    assert.equal(slot.hidden, false);

    // Eyebrow/count consistent with the 12 ready games.
    assert.equal(hub.home.querySelector('.hub-eyebrow').textContent, 'YOUR ARCADE · 12 GAMES');
    assert.equal(byId(hub, 'hub-games-count').textContent, '12 games ready to play');
    assert.match(byId(hub, 'hub-stats').textContent, /12GAMES/);

    // Continue falls back with a clear note; button works, never silent.
    assert.equal(byId(hub, 'hub-continue-title').textContent, 'Drag Racer');
    assert.match(byId(hub, 'hub-continue-detail').textContent, /JD Bowling couldn't load/);
    const btn = byId(hub, 'hub-continue-btn');
    assert.equal(btn.disabled, false); assert.equal(btn.textContent, 'Continue');
    btn.click();
    assert.equal(JSON.parse(hub.store.get('jd-home-v1')).lastGame, 'drag-racer');
    assert.equal(hub.reloads(), 0);

    // Search never leaks the failed slot, and never contradicts itself.
    for (const q of ['bowling', 'zzzqq']) {
      searchFor(hub, q);
      assert.equal(slot.hidden, true, `query ${q}`);
      assert.equal(byId(hub, 'hub-empty').hidden, false, `query ${q}`);
      assert.equal(byId(hub, 'hub-games-count').textContent, '0 games ready to play');
    }
    searchFor(hub, '');
    assert.equal(slot.hidden, false);
    assert.equal(byId(hub, 'hub-empty').hidden, true);
    assert.equal(byId(hub, 'hub-games-count').textContent, '12 games ready to play');

    // Category chips exclude it too (Bowling is a sport game: 8 - 1 = 7).
    const chips = byId(hub, 'hub-chips');
    chips.dispatch('click', { target: chips.querySelectorAll('[data-cat]').find(b => b.dataset.cat === 'sport') });
    assert.equal(slot.hidden, true);
    assert.equal(byId(hub, 'hub-games-count').textContent, '7 games ready to play');
    assert.equal(byId(hub, 'hub-empty').hidden, true);
    chips.dispatch('click', { target: chips.querySelectorAll('[data-cat]').find(b => b.dataset.cat === 'all') });
    assert.equal(slot.hidden, false);

    // Tap to retry reloads.
    slot.click();
    assert.equal(hub.reloads(), 1);
  });
});

test('normal load unchanged: 13 games, Continue/search exactly as before', async () => {
  await runHub({
    settled: settledExcept(),
    storage: { 'jd-home-v1': JSON.stringify({ lastGame: 'bowling' }) },
  }, async hub => {
    assert.equal(hub.html.classList.contains('hub-ready'), true);
    assert.equal(byId(hub, 'hub-boot'), null);
    assert.ok(hub.intervals.every(i => i.cleared));
    assert.equal(hub.home.querySelector('.hub-eyebrow').textContent, 'YOUR ARCADE · 13 GAMES');
    assert.equal(byId(hub, 'hub-games-count').textContent, '13 games ready to play');
    assert.equal(byId(hub, 'hub-continue-title').textContent, 'JD Bowling');
    assert.doesNotMatch(byId(hub, 'hub-continue-detail').textContent, /couldn't load/);
    searchFor(hub, 'bowling');
    assert.equal(byId(hub, 'bowling-card').hidden, false);
    assert.equal(byId(hub, 'pool-card').hidden, true);
    assert.equal(byId(hub, 'hub-empty').hidden, true);
    assert.equal(byId(hub, 'hub-games-count').textContent, '1 game ready to play');
    byId(hub, 'hub-continue-btn').click();
    assert.equal(JSON.parse(hub.store.get('jd-home-v1')).lastGame, 'bowling');
  });
});

test('hung module: 5s fallback path still marks unavailable and clears the poll; late arrival recovers', async () => {
  await runHub({
    missing: ['bowling'], settled: settledExcept('bowling'),
    storage: { 'jd-home-v1': JSON.stringify({ lastGame: 'bowling' }) },
  }, async hub => {
    await sleep(120);
    assert.equal(hub.html.classList.contains('hub-ready'), false);
    // Simulate the index.html head fallback firing at 5s.
    hub.html.classList.add('hub-ready'); hub.boot.remove();
    await sleep(200); // next boot poll tick
    assert.ok(hub.intervals.every(i => i.cleared), 'boot poll cleared in fallback path');
    const slot = byId(hub, 'bowling-slot');
    assert.ok(slot.classList.contains('hub-failed'));
    assert.equal(hub.home.querySelector('.hub-eyebrow').textContent, 'YOUR ARCADE · 12 GAMES');
    assert.equal(byId(hub, 'hub-continue-title').textContent, 'Drag Racer');

    // The slow module finally arrives and replaces the slot (same id).
    const card = el('button', 'card play', 'bowling-card');
    card.append(el('div'), el('h2', '', '', 'JD BOWLING'), el('p'));
    slot.replaceWith(card);
    hub.fireObservers();
    assert.equal(card.dataset.hubGame, 'bowling');
    assert.equal(hub.home.querySelector('.hub-eyebrow').textContent, 'YOUR ARCADE · 13 GAMES');
    assert.equal(byId(hub, 'hub-games-count').textContent, '13 games ready to play');
    assert.equal(byId(hub, 'hub-continue-title').textContent, 'JD Bowling');
    searchFor(hub, 'bowling');
    assert.equal(card.hidden, false);
  });
});

test('module loads but never replaces its slot, dealership fails: still reveals promptly', async () => {
  await runHub({
    missing: ['bowling'], heroReady: false, settled: settledExcept(),
    failed: ['dealership'],
    storage: { 'jd-home-v1': JSON.stringify({ lastGame: 'bowling' }) },
  }, async hub => {
    assert.equal(hub.html.classList.contains('hub-ready'), true);
    assert.ok(byId(hub, 'bowling-slot').classList.contains('hub-failed'));
    assert.equal(byId(hub, 'hub-continue-title').textContent, 'Drag Racer');
    assert.ok(hub.intervals.every(i => i.cleared));
  });
});

test('loader tracks all 13 modules, reports failure, and reveals if home itself fails', () => {
  const created = [], events = [];
  const element = () => ({
    style: { setProperty(k, v) { this[k] = v; } },
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    innerHTML: '', textContent: '', offsetLeft: 90, offsetWidth: 300, clientWidth: 1280,
    appendChild() {}, append() {}, after() {}, insertBefore() {}, setAttribute() {},
    setPointerCapture() {}, addEventListener() {},
    querySelector: () => element(), querySelectorAll: () => [],
  });
  const elements = new Map();
  const get = id => { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); };
  const boot = { removed: false, remove() { this.removed = true; } };
  elements.set('hub-boot', boot);
  const htmlClasses = new Set(['hub-booting']);
  const context = vm.createContext({
    document: {
      head: { appendChild() {} },
      currentScript: { src: 'http://localhost/physics-v2.js?v=test' },
      createElement: () => { const e = element(); created.push(e); return e; },
      getElementById: get, querySelector: () => element(), querySelectorAll: () => [],
      documentElement: { classList: { add: c => htmlClasses.add(c), contains: c => htmlClasses.has(c) } },
      addEventListener() {}, dispatchEvent: e => events.push(e),
    },
    URL, CustomEvent: class { constructor(type, o) { this.type = type; this.detail = o?.detail; } },
    localStorage: { getItem: () => null },
    state: {}, keys: new Set(), raf: 0,
    show() {}, showMenu() {}, startRace() {}, finish() {}, shift() {}, loop() {},
    performance: { now: () => 0 }, requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    clearTimeout() {}, setTimeout() {}, addEventListener() {},
    ...Object.fromEntries(['msg', 'gear', 'amber', 'green', 'rpm', 'needle', 'speed', 'time',
      'pp', 'cp', 'cpuCar', 'playerCar', 'heroCar', 'pedal'].map(id => [id, get(id)])),
  });
  vm.runInContext(readFileSync(new URL('../public/physics-v2.js', import.meta.url), 'utf8'), context);

  const scripts = created.filter(e => e.type === 'module');
  assert.deepEqual(scripts.map(s => new URL(s.src).pathname.split('/').at(-1)),
    ['home.js', 'dealership.js', 'flappy-king.js', 'badge-breaker.js', 'penalty.js',
     'pub-tycoon.js', 'darts-501.js', 'pool.js', 'chess.js', 'boxing.js', 'golf.js',
     'athletics.js', 'bowling.js', 'hoops.js']);
  assert.ok(scripts.every(s => typeof s.onerror === 'function' && typeof s.onload === 'function'));
  assert.match(scripts[0].src, /\?v=test$/); // deployment version propagates
  assert.match(scripts.find(s=>s.src.includes('bowling.js')).src, /\?v=20261224-grounded-pins$/); // bowling pin kept

  const registry = context.__jdHubModules;
  assert.deepEqual([...registry.expected], MODULE_IDS);
  scripts.find(s => s.src.includes('pool.js')).onload();
  assert.equal(registry.settled.pool, true);
  scripts.find(s => s.src.includes('bowling.js')).onerror();
  assert.equal(registry.settled.bowling, false);
  assert.deepEqual([...registry.failed], ['bowling']);
  assert.deepEqual(events.map(e => [e.type, e.detail.id, e.detail.ok]),
    [['jd:module-settled', 'pool', true], ['jd:module-settled', 'bowling', false]]);
  assert.equal(htmlClasses.has('hub-ready'), false); // game failure alone does not reveal

  scripts.find(s => s.src.includes('home.js')).onerror();
  assert.equal(htmlClasses.has('hub-ready'), true); // hub failure reveals promptly
  assert.equal(boot.removed, true);
});
