# JD Games

Original browser gaming platform. The headline game is **Drag Racer**: a
quarter-mile drag championship with manual gears, launch/shift timing,
nitro, tuning, a dealership and garage, keyboard and touch controls, and
local records. Also included: Badge Breaker, Flappy King, United Penalty Shootout, Idle Pub Tycoon, Darts 501, 8-Ball Pool and The King's Game chess.

The landing page is an arcade hub over all eight games: Continue Playing
(last played, or furthest unfinished progress), real wins/streak/champions
totals and per-card progress read from each game's existing local save,
search plus category filters, and a shared sound toggle. The hub only writes
its own `jd-home-v1` last-played key and the shared `jd-sound-muted` key; game
cards, launch wiring and saves are untouched.

## Badge Breaker

Breakout-style: 50 levels (20 club crests, 30 national flags), Manchester
United first, then ordered by brick count. Clear 88% of the coloured
bricks to advance (progress shown in the HUD); within 20 bricks of the
target the remaining bricks pulse and a laser/blue drop is guaranteed.
Anti-stall nudges the ball after 15 seconds without a brick hit. Ten
power-ups, armoured bricks, steel patterns that vary by flag. Drag to
move (touch drags are relative so your finger need not cover the paddle),
tap/Space to launch, aim with paddle position and movement. Generated
sound (shared mute with Drag Racer) and brick particles.

## United Penalty Shootout

Five kicks each against eight fictional keepers in club colours (no real
players or crests), early finish when decided, then sudden death. Flick
up to shoot (angle places it, speed sets power) with a live dotted guide
line previewing placement, spray and power while you flick — release and
it goes where the guide pointed. Tap the goal to aim and hold/release
SHOOT to charge, or use arrow keys + Space. Keep power in the green
sweet spot (45–82%) and placement is near-exact; leather it past that
and spray grows, shown red on the guide. Between your kicks you
are in goal: pick one of six dives. Keepers study your zone history —
and the later ones read your run-up too — so repeating one corner gets
punished. Beat keepers to unlock kits (Away White, Third Black, Retro
Green/Gold, Champions Gold for winning the cup); score goals to unlock
balls. Generated sound, shared mute with the other games, progress saved
locally under `jd-penalty-v1`.

## Idle Pub Tycoon

Run The JD Arms: tap SERVE to pull drinks, hire bartenders, chefs,
entertainers, managers and promoters who earn while you watch (and at
half rate, capped at 8 hours, while you're away). Unlock ale, cider,
cocktails and kitchen food, keep the cellar stocked (empty stock
throttles trade to 25%), run quiz/karaoke/live-sport events for timed
multipliers, buy decor/kitchen/garden/screens/rooftop upgrades, chase a
daily earnings goal, and prestige into a second venue for permanent
★ boosts. Modern warm pub interior, generated sound with the shared
mute, progress saved locally under `jd-pub-v1`.

## Darts 501

501, double out, sets of best-of-five legs against eight fictional
Ally Pally rivals (advertised 3-dart averages 52 up to 101, calibrated
by simulation). Swipe up to throw with a live dotted guide showing
predicted placement and spread — preview and release share one mapping,
a smooth flick is tightest and a wild swipe sprays. Tap the board to
aim and your hand sways around the target — more on darts two and three,
aim resetting after each dart — so THROW is a timing shot; arrow keys +
Space work the same way. Casual/Pro/Elite difficulty scales sway and
spread (Pro default). Live checkout suggestions
(including bogey-number warnings), bust rules, stats for average,
180s, checkout percentage and best leg. Modern stage/crowd graphics,
generated sound with the shared mute, progress saved locally under
`jd-darts-v1`.

## 8-Ball Pool

Solids and stripes against eight fictional club rivals, first to 1-3
frames. Drag to aim with a guide line showing the ghost ball, target
direction, cue deflection and whether the ball is legal; power slider
(or drag back and release), top/back/side spin pad, arrow-key fine aim.
Deterministic physics (collisions, cushions, pockets, follow/draw and
side-spin off cushions) in a pure model, simplified club rules: open
table until the first legal pot after the break, fouls (wrong ball
first, no cushion, cue potted, no contact) give ball in hand, black
early or with a foul loses the frame. AI picks the best feasible pot
with skill-based error and plays safe when nothing is on. Modern club
table graphics, generated sound with the shared mute, progress saved
locally under `jd-pool-v1`. **Smash Prize** mode: 60 seconds to pot as
many as possible, combo multipliers, black-ball jackpot, clearing the
rack re-racks with +10 seconds, prize tiers pay coins. **Cue Shop**:
coins earned from frames, matches and Smash Prize (no paid currency)
buy six cues with guide-length, spin, power, steady-aim, pocket-luck
and coin-bonus perks plus cosmetic stick designs; old saves migrate
with progress intact.

## Drag Racer

- **Championship:** five classes (Starter, Roadster, American Muscle, Race
  Car, Supercar), five rivals each. Beat all five to earn the licence for
  the next class. Rivals have builds (engine/wheels/turbo/nitro) and a
  nominal target time, but every race varies — reaction jitter, pace
  swings, the odd bogged launch or sloppy shift — so no two runs match.
- **Burnout:** before the tree, hold the throttle in neutral to heat your
  tyres into the gauge's READY zone (52-90°; the tree arms once READY). Cold tyres wheelspin,
  overheated tyres bog down — feather the throttle to hold temperature,
  then stage at 3,000-4,000 RPM. Tyre state is on the timeslip.
- **Tournament:** 8-car knockout for your car's class — quarter-final,
  semi-final, final against the class champion. Prizes multiply
  x1.25 / x1.75 / x2.5; a loss or a red-light foul eliminates you (foul pays
nothing for that race, earlier credits/titles kept). Entry car locked until
finish/abandon. Progress
  and titles are saved between rounds.
- **Daily Challenge:** one deterministic rival + track conditions per day
  for your selected car's class (seeded by local date + class, resets at
  local midnight, no server; casual only — the device clock and offline
  save are editable, so there is no anti-cheat or global leaderboard).
  First attempt scores and pays a class-scaled daily bonus
  (+10% per consecutive-day attempt streak, capped +50%; a foul counts
  as an attempt but pays no bonus) on top of the normal
  prize; a foul burns the attempt and pays no bonus. Later runs that day
  are practice for the normal prize only.
- **Ghost racing:** your best finished run per car (overall PB, any
  conditions/setup, timed from green including reaction) is recorded
  (distance sampled every 0.2s) and replayed as a translucent ghost in
  your lane with a live gap readout; GHOST ON/OFF toggle in the race bar. Stored in the save, so export/import carries
  ghosts to another device. Fouls never set a ghost.
- **Sound:** generated WebAudio only — engine note climbing with revs,
  tyre squeal in the burnout, shift clunks, nitro hiss, countdown beeps,
  foul buzzer and crowd at the finish. Starts on first user gesture,
  mute toggle in menu/race bar, choice saved.
- **Rivals:** all 25 opponents have names and taunts. Beat a class
  champion and they demand a double-money rematch.
- **The tree:** amber, then green after an unpredictable hold. Engaging
  first gear before green is a red-light foul: race over, no prize.
  Reaction time matters and is shown on the post-race timeslip, along with
  60 ft / 1/8 mile / 1/4 mile splits, trap speed, shift quality and margin.
- **Economy:** win prizes scale by class (1,500 CR in Starter to over
  32,000 CR in Supercar), plus 100 CR per perfect shift (up to five),
  300 CR for a perfect launch, a win-streak bonus (+10% per consecutive
  win, capped at +50%) and a 2,500 CR daily bonus for your first finished
  race each day. Finishing a lost race pays 25% of the base prize; a foul
  pays nothing. Paid cars sell for 60% of purchase price; the original
  JD-R S1 (owned from the start, with 10,000 starting credits) cannot be
  sold.
- **Tuning:** engine, wheels, turbo and nitro stages, paint and decals,
  plus trade-off parts — short vs long final drive and drag slicks vs
  low-drag tyres. Neither side of a trade-off is strictly better.
- **Saves:** garage progress is stored locally under `jd-garage-v1`.
  Use **Export save code** in the dealership/garage to copy a portable
  code, and **Import save code** to restore it on another browser or
  device. Saves are not online accounts or real-money balances.

## The King's Game

Comic-book chess, Heroes (gold) vs Villains (purple), original styling.
Full rules — castling, en passant, promotion choice, check/checkmate,
stalemate, insufficient material, fifty-move and threefold draws.
Player vs Player on one device (optional auto-flip) or Player vs AI at
Easy (blunders), Medium and Hard (alpha-beta search with quiescence);
play as either side. Tap-to-move with legal-move highlights, captured
pieces, eval bar, algebraic move list in its own scroll box (the board
never scrolls the page), undo, resign and draw offers. **Review game**
works mid-battle or after: every move graded Best/Good/Inaccuracy/
Mistake/Blunder with eval swing, best move starred on the board,
plain-English advice, accuracy per side, biggest turning point and
step-through. Hall of Fame saved locally under `jd-kings-game-v1`;
generated sound with the shared mute.

## Controls

Throttle: W, Up, or Space. Shift up: Right or E. Shift down: Left or Q.
Hold N for nitro. Escape returns to the menu. On touch, hold the right
pedal, use the left gated shifter, and hold the nitro bottle button.
Launch at 3,000-4,000 RPM; shift at 6,200-6,700 RPM for a perfect shift.

## Development

`pnpm install` then `pnpm dev`. Build with `pnpm build`; preview with
`pnpm start`. Tests: `pnpm test` (Node's built-in runner over `tests/`).

## GitHub Pages

Push this folder to `JD_GAMES`, open Settings -> Pages, select GitHub
Actions, and run the included workflow. No custom domain is required.

## Published game source

GitHub Pages serves `public/index.html` with `physics-v2.js` injected by
the workflow. Feature modules load alongside it with the same deployment
version: `dealership.js` / `dealership-data.mjs` (garage, economy, saves),
`championship.js` / `championship-data.mjs` (rivals, licences),
`race-model.mjs` (tree timing, rival variance, splits), `ghost-daily.mjs` (ghost recording/playback, daily seed/streak), `tune-shop.js` /
`tuning-data.mjs`, `how-to-play.js`, `game-audio.mjs`, `badge-breaker.js` / `badge-breaker-model.mjs`, `flappy-king.js`, `penalty.js` / `penalty-model.mjs`, `pub-tycoon.js` / `pub-model.mjs`, `darts-501.js` / `darts-model.mjs`, `pool.js` / `pool-model.mjs` and `chess.js` / `chess-model.mjs`. Keep these
assets together when publishing; the older React prototype in `app/` is
not the current Pages entry point.

## Pixel-art vehicles

The dealership, garage, home card and races share 25 transparent 256x92
pixel-art sprites in `public/cars/pixel/`. Each vehicle has its own
artwork. CSS nearest-neighbour scaling keeps the pixel art crisp.
`dealership-data.mjs` maps catalogue IDs to versioned asset URLs. Prices,
credit rules and performance are independent of these visual assets.

### Road to the Belt (boxing)
A first-person, deterministic boxing career mini-game. Three increasingly
difficult bouts with recurring rival M. Reed, 45-second rounds, damage-based
points or knockout, and an isolated browser-local record, credits and endurance
training. Dodge in the indicated direction in the final 410 ms of the wind-up,
hold block to take reduced damage, and attack during the counter or recovery
window. Touch controls work in landscape and portrait; A/D, hold S and J/K/L
are keyboard alternatives. Esc pauses. Switching away or hiding the tab pauses
a fight. Unfinished bouts are not saved; finishing awards the result once.

Boxing v2: Reed (aggressive brawler), Cole (high-guard counterpuncher) and
Vargas (quick technician with announced feints) have independent art,
patterns, defence and timing. Body shots drain rival stamina and alternating
clean shots within 1.1 seconds chain a maximum three-hit combo. The first
knockdown starts a frozen-round ten-count: the player can time three taps
in the gold recovery zone; the rival rises at five if they have enough
stamina. A second knockdown is an arcade TKO. Points are total damage plus
ten per knockdown. The existing v1 record, unlocked bouts and training persist.
Rivals learn consecutive repeated moves and visibly read single-button spam;
varying punches or landing an earned counter breaks this predictable defence.

Art is original generated WebP assets, no external downloads or audio.

### JD Golf
Original 1v1 tour golf: pull back for power, aim with a guide, stop the timing
needle in the ring. Wind, spin, hazards and furthest-from-pin turn order;
tied holes go to a closest-to-pin shootout. Four tours (entry coins, prizes,
trophies) against AI rivals. Club shop upgrades driver/wood/iron/wedge/putter;
equipment (gloves, shoes, hat, shirt, bag, balls) raises player attributes
(accuracy, power, wind resistance, spin, guide, putting). All earnable by
playing; save `jd-golf-v1`, shared sound mute.
