# BitLife Offline — Build Contract (single source of truth)

Zero dependencies. Double-click `index.html` on a school Chromebook, offline, over `file://`.
**NO ES modules, NO import/export, NO fetch, NO XHR, NO top-level await, NO inline `on\` handlers with globals required.** Everything hangs off `window.BitSim`.

```
index.html
css/style.css
js/data-content.js   -> pools: names, places, majors, ribbons
js/data-events.js    -> 80+ life events
js/data-world.js     -> careers 40+, houses 15+, cars 15+, crimes, pets, activities meta
js/engine.js         -> state, aging, economy, relationships, events, death, save payload
js/ui.js             -> DOM rendering, menus, modals, graveyard
js/audio.js          -> Web Audio synth
js/main.js           -> boot, creator, boss key, autosave wiring
tools/             -> build-time only, never loaded by the game
```

## 0. HOOKS ALREADY DEFINED IN index.html (do not rename)

```
#app                       page background
#device                    centered 520px card frame
#header / #header-avatar / #header-name / #header-status / #header-money / #header-money-label
#header-edit (pencil) #theme-toggle #mute-toggle
#tab-strip / #tab-strip-label / #tab-strip-close
#feed                       scrollable life log
#dock                       bottom dock
#btn-age                    round green +Age button
#dock-tab-occupation | #dock-tab-assets | #dock-tab-relationships | #dock-tab-activities
#stat-happiness #stat-health #stat-smarts #stat-looks   (each: .stat-bar > .stat-fill + .stat-val)
#creator                    full-screen creator overlay (hidden by default)
#creator-form, #creator-preview, #creator-random, #creator-start, #creator-name, #creator-country
#modal-layer                modal/dialog host
#tombstone-layer            death screen host
#graveyard-layer            graveyard viewer host
#boss-layer                 fake study-sheet overlay (hidden)
#toast-layer                transient toasts
```
`index.html` also defines `window.BitSim = window.BitSim || {}` before loading scripts, and an inline
`window.onerror`/unhandledrejection catcher that paints a red banner `#error-banner` (so silent failures
never happen on a Chromebook).

## 1. CHARACTER SHAPE (engine owns it, ui only reads)

```js
game = {
  seed: 123456789,          // int, for deterministic RNG
  version: 1,
  alive: true,
  name, gender: 'male'|'female'|'nonbinary',
  birthMonth: 1..12, birthDay: 1..31,
  country: 'Japan', city: 'Nagoya',
  age: 0,
  money: 0,                 // bank balance, can be negative (debt)
  stats: { happiness: 75, health: 90, smarts: 60, looks: 55, karma: 0 }, // karma hidden -100..100
  education: { level: 'none'|'elementary'|'middle'|'highschool'|'university'|'grad'|'med'|'law',
               major: null, gpa: 3.0, degreeName: null },
  job: null,                // { title, careerId, track, level, salary, yearsAtJob, performance, employed:true }
  unemployedSince: null,
  assets: { houses: [ {id, label, price, value, mortgage, mortgageLeft, condition, yearsOwned} ],
            cars:   [ {id, label, price, value, condition, yearsOwned} ],
            investments: { stocks: 0, crypto: 0, savings: 0 } },   // dollar amounts invested
  relationships: [ {id, name, rel: 'mother'|'father'|... , gender, age, bond: 0..100, alive, petType?, job? } ],
  children: [ids], partnerId: null,
  records: { crimes: 0, arrests: 0, jailYearsLeft: 0, inPrison: false, felonies: 0, ribbons: [] },
  flags: { },               // arbitrary booleans/numbers set by events
  log: [ {age, kind:'info'|'good'|'bad'|'money'|'age'|'event'|'death', text, amount? } ],
  history: { incomes: [], bestJob: null, jobsHeld: [], events: 0, choices: 0 },
  causeOfDeath: null,
  ribbons: []
}
```

## 2. NAMESPACE API (exact names; both sides code against this)

### engine.js — `BitSim.engine`
```js
BitSim.engine = {
  NAMES, PLACES, MAJORS, RIBBONS, EVENTS, CAREERS, HOUSES, CARS, CRIMES, PETS,   // exposed refs to data
  newGame(opts) -> game        // opts: {name, gender, country, seed?} — random if omitted fields
  rng()                        // 0..1 deterministic from seed
  randInt(a,b), pick(arr), chance(p)   // helpers exported for ui
  // ---- simulation
  ageUp(game) -> {died:boolean, cause?:string, events:[pendingEvent]}   // does the whole yearly tick
  rollEvent(game, bracketOverride?) -> eventInstance|null   // {eventId, def, choices} not yet applied
  applyChoice(game, eventInstance, choiceIndex) -> {text, deltas}
  // ---- economy
  netWorth(game) -> number
  annualFinances(game) -> {income, tax, living, mortgages, upkeep, net}
  currency(game) -> '$'|'¥'|'€'|'£'  (prop: BitSim.engine.CURRENCY[country])
  fmtMoney(game, n) -> '$1,234'       // uses currency symbol, thousands separators, negative ok
  // ---- career / school
  careerOffers(game) -> [ {careerId, title, level, salary, requirementsMet, missing:[...]} ]
  applyForJob(game, careerId, interviewRoll) -> {hired, message}
  workHarder(game), studyHarder(game), askRaise(game), slackOff(game), retire(game)
  // ---- activities (each returns {ok, text, logKind, sound})
  gym, library, meditate, doctor, surgery, lottery, casinoHand,
  crime(game, crimeId) -> {ok, text, arrested, sentence}
  // ---- relationships
  relationshipActions(game, relId, action) -> {ok, text, bondDelta}
  adoptPet(game, petType), propose(game, relId), breakup(game, relId)
  // ---- assets
  buyHouse(game, houseId) -> {ok, text}, sellHouse(game, index)
  buyCar(game, carId) -> {ok, text}, sellCar(game, index)
  invest(game, kind:'stocks'|'crypto'|'savings', amount) -> {ok,text}
  // ---- end of life
  deathCheck(game) -> null | {cause}
  earnRibbons(game) -> [ {id, name, emoji, desc} ]
  epitaph(game) -> string
  // ---- persistence
  serialize(game) -> JSON string
  deserialize(str) -> game
  saveSlots: { ACTIVE:'bitlife.active', GRAVE:'bitlife.graveyard', THEME:'bitlife.theme', MUTE:'bitlife.mute' }
}
```
All mutating calls must also append to `game.log` via `engine.log(game, kind, text)` and return a `text`
for the UI. Any function must be safe to call with an impossible state (return `{ok:false, text:'...'}`).

### data files
```js
BitSim.data.names   = { male:[...], female:[...], nonbinary:[...], last:{ byCountry:{ Japan:[...] } } }
BitSim.data.places  = [ {country, city, currency:'$', taxRate:0.24, costOfLiving:12000, wealthBias:'rich'|'mid'|'poor', emoji} ]
BitSim.data.majors  = [ {name, smartsReq, costPerYear, degree:'university'|'grad'|'med'|'law', salaryBonus, emoji} ]
BitSim.data.ribbons = [ {id, name, emoji, desc, check:(game)=>bool} ]  // pure, no side effects
BitSim.data.events  = [ {id, bracket:'child'|'teen'|'young'|'adult'|'senior', minAge, maxAge,
                          weight:1, requires?: (game)=>bool, once?:true,
                          title, prompt,
                          choices:[ {label, effects:{happiness,health,smarts,looks,karma,money},
                                     outcomes:[ {text, weight:1, effects?, kills?:false, jail?:1} ] } ] } ]
BitSim.data.careers = [ {id, track:'entry'|'corporate'|'medical'|'legal'|'tech'|'entertainment'|'criminal',
                         title, levels:[{title, salary, yearsReq, perfReq}],
                         req:{smarts,looks,degree:null|'highschool'|'university'|'grad'|'med'|'law'},
                         emoji, raises:0.03} ]
```
`js/data-content.js` sets `BitSim.data = BitSim.data || {};` then fills `names`, `places`, `majors`, `ribbons`.
`js/data-events.js` fills `events`. `js/data-world.js` fills `careers`, `houses`, `cars`, `crimes`, `pets`, `activities`.
Each data file ends with a `window.BitSim.data` guard so it can't explode on out-of-order load.

### ui.js — `BitSim.ui`
```js
BitSim.ui = {
  init(),                     // query + cache hooks once
  renderAll(game),            // header + stats + tabs + feed
  renderFeed(game),           // append only new log entries (track lastRenderedIndex)
  renderHeader(game), renderStats(game), renderDock(game), renderTabStrip(game),
  setTab(tabId|null),         // 'occupation'|'assets'|'relationships'|'activities'
  showEvent(game, evt, onResolve),   // popup choice modal, calls onResolve(choiceIndex)
  showToast(text, kind),      // kind: 'good'|'bad'|'money'|'info'
  showTombstone(game),        // cause, age, net worth, kids, career, ribbon, buttons
  showGraveyard(),            // list of past lives from localStorage
  showCreator(onCreate),      // shows #creator, calls onCreate({name,gender,country})
  hideCreator(),
  modal(title, bodyHTML, buttons) -> close(),   // generic
  confirm(title, bodyText, onYes),
  numberPrompt(title, opts) -> Promise<number|null>,  // for invest amounts
  toggleTheme(), isDark(),
  autoScroll(),               // feed scroll to bottom
  setBossMode(bool),          // toggles #boss-layer
  disableDock(bool)           // during modals/death
}
```
Rules: ui **never** mutates `game` directly; it calls engine functions and re-renders. It uses event
delegation on cached roots. All text goes through `textContent` or a tiny `esc()` helper for interpolated
values. `data-action="..."` attributes + one delegated click listener.

### audio.js — `BitSim.audio`
```js
BitSim.audio = { init(), muted, unlock(), toggleMute()->bool,
  tap(), pop(), chime(), fanfare(), coin(), buzz(), flatline(), grave(), cash(), error() }
```
Must be safe before user gesture (queue until `unlock()` on first pointerdown).

### main.js
- Boot sequence: `BitSim.audio.init()` → `BitSim.ui.init()` → load active save or show creator.
- Wires `#btn-age`, dock tabs, theme toggle, mute toggle, `~` boss key, autosave after every action.
- Creator: random button, live preview, name/gender/country selects (from data).
- `+ Age` flow: disable dock → `engine.ageUp` → render → if pending events, `ui.showEvent` chained up to 2 → death check → autosave.

## 3. VISUAL DESIGN TOKENS (css/style.css owns these)

```css
--red:#e8352b; --red-dark:#c8231b; --navy:#123c6e; --navy-2:#1c5694; --accent:#34a853; --accent-dk:#2a8a44;
--link:#1a6fd4; --gold:#f2b21b; --page:#eceff3; --card:#fff; --ink:#1b1f24; --muted:#8b9199; --line:#e6e9ee;
dark: --page:#0d1117; --card:#161b22; --ink:#e6edf3; --line:#232b36; --navy:#0f2c52;
```
Header: red gradient, 64px, avatar circle 38px, name 17px/700, status 11px muted-on-red, money right-aligned.
Tab strip: navy gradient bar with centered uppercase label + X on left (matches screenshot).
Feed: white cards, 15px/1.45, `Age: N years` lines bold blue `#1a6fd4` 15px, event text `#333`.
Dock: navy gradient 92px, circular icons 44px with colored fills (orange/blue/teal/green), +Age green 84px
circle with 4px white ring, labels 10px white semi-bold.
Stat bars: 100% height 16px track `#dfe3e8`, radius 3px, fills per rule green>60/yellow 30–60/red<30,
right-aligned white percentage text when wide enough else dark outside label. Labels with emoji:
Happiness 🙂 / Health ❤️ / Smarts 🧠 / Looks 😎.
Layout: `#device` max-width 520px, height 100dvh (fallback 100vh), `display:flex; flex-direction:column`,
feed `overflow-y:auto; -webkit-overflow-scrolling:touch`. Page bg = red radial-tinted like screenshots,
device gets 18px radius + shadow on wide screens.
Motion: modal 180ms scale(0.96)+fade, feed entry 140ms fade-slide, respect `prefers-reduced-motion`.
Accessibility: visible `:focus-visible` rings, `aria-live="polite"` on feed, real `<button>`s, hit targets ≥40px.

## 4. RULES OF ENGAGEMENT
- ES5-ish/host-agnostic browser JS only (const/let/arrow fine; no modules, no optional chaining if avoidable — Chromebook Chrome is fine but keep it vanilla).
- No `innerHTML` with user-generated text; use template + `esc()`.
- Every new game must be able to reach death and a ribbon in < 200 `+ Age` presses.
- Humor: BitLife-style deadpan absurdity, but PG-13 max, never slurs, never sexual content involving minors.
- Deterministic: same seed + same choices → same life.
- Self-test: `node tools/selftest.js` must pass after your changes (it loads the js/ files in a fake
  window and simulates 40 full lives, validating no exceptions and sane ranges).

## Engine API (exported on window.BitSim.engine)

- `NAMES`
- `PLACES`
- `MAJORS`
- `RIBBONS`
- `EVENTS`
- `CAREERS`
- `HOUSES`
- `CARS`
- `CRIMES`
- `PETS`
- `ACTIVITIES`
- `CURRENCY`
- `saveSlots`
- `newGame`
- `rng`
- `randInt`
- `pick`
- `chance`
- `log`
- `ageUp`
- `rollEvent`
- `applyChoice`
- `netWorth`
- `annualFinances`
- `currency`
- `fmtMoney`
- `careerOffers`
- `applyForJob`
- `workHarder`
- `studyHarder`
- `askRaise`
- `slackOff`
- `retire`
- `gym`
- `library`
- `meditate`
- `doctor`
- `surgery`
- `salon`
- `walk`
- `vacation`
- `charity`
- `lottery`
- `casinoHand`
- `crime`
- `relationshipActions`
- `adoptPet`
- `propose`
- `breakup`
- `buyHouse`
- `sellHouse`
- `buyCar`
- `sellCar`
- `invest`
- `withdraw`
- `deathCheck`
- `earnRibbons`
- `epitaph`
- `serialize`
- `deserialize`
