# Council audit — Roy's Pizzeria Offline

- **Project id:** `school-roys-pizzeria-offline` · **Repo:** `all-my-ai-stuff-goes-here` · **Path:** `/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/roys-pizzeria-offline`
- **Snapshot:** Size: 188K; files counted: 7 · Git: branch `main`, commits: 7, last: a985d83|2026-12-27|Cooljett1234567890|Merge remote main into main · Top level: css/ (36K), index.html (9.9K), js/ (140K) · Entry/build files present: index.html · CI workflows: none found
- **Verdict:** **FINISH — quick win** — council average **6.83/10** across 3 valid scoring seats

## Score table

| Seat | Model (reported) | Score | Worth finishing | Dead | Effort |
|---|---|---|---|---|---|
| Gemini 4 Hydrogen — Antigravity | `gemini-4-hydrogen-high` | **8/10** | yes | no | S |
| Gemini Helium — Antigravity | `gemini-helium-high` | **5/10** | maybe | no | S |
| GPT-6 Luna — Codex | `gpt-6-luna` | **7.5/10** | yes | no | M |

**Consensus:** average **6.83/10** · worth-finishing votes: **yes 2 / maybe 1 / no 0** · dead votes: **0/3**

## What works
- **Gemini 4 Hydrogen — Antigravity:** Complete 4-station pizzeria loop (Order, Topping, Baking, Cutting) with customer queue/critics, topping/bake/cut/patience graders (js/engine.js:254-439 (`school-html-games/roys-pizzeria-offline/js/engine.js#L254-L439`)), 12-day progression, upgrade shop (js/main.js:500-560 (`school-html-games/roys-pizzeria-offline/js/main.js#L500-L560`)), localStorage save, and `~` worksheet boss key (index.html:11-36 (`school-html-games/roys-pizzeria-offline/index.html#L11-L36`)).
- **Gemini Helium — Antigravity:** Compact, complete offline structure (7 files, zero missing assets/DOM IDs, zero external URLs/`fetch`/ES modules) covering 4 stations (order, topping, baking, cutting), 11 unlockable toppings (`js/data.js:24-34`), 28 customers + 3 closer critics (`js/data.js:61-99`), upgrades, day reports, `localStorage` persistence (`js/data.js:156`), and boss key.
- **GPT-6 Luna — Codex:** Startup initializes station modules, loads the save, wires controls and starts the animation loop (main.js:70–78 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/roys-pizzeria-offline/js/main.js:70`), main.js:84–100 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/roys-pizzeria-offline/js/main.js:84`)). Shift start, continue and new-game paths are connected (main.js:292–329 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/roys-pizzeria-offline/js/main.js:292`)).

## What's broken
- **Gemini 4 Hydrogen — Antigravity:** The `mitts` upgrade ("Pizza Mitts — Faster hands: toppings snap down a touch quicker") defined in js/data.js:143,160 (`school-html-games/roys-pizzeria-offline/js/data.js#L143`) and sold in the shop is dead/unwired—`E.ulen('mitts')` / `E.ueffect('mitts')` are never read in `js/engine.js` or `js/stations.js`. There are also no automated tests for station drag/cut interactions or full-shift completion.
- **Gemini Helium — Antigravity:** `D.MAX_DAY = 12` (`js/data.js:12`) silently clamps progression at `js/engine.js:513` (`Math.min(D.MAX_DAY, S.day + 1)`) with no campaign-complete/finale state in `js/main.js:425-460`. Minor hygiene nit: `S.stats` omits `lost` at initialization (`js/engine.js:88`) before incrementing/displaying it via `|| 0` (`js/engine.js:462,478`, `js/main.js:436`). Runtime gameplay/grading balance is unverified and there are no tests or CI.
- **GPT-6 Luna — Codex:** No CI workflow is listed; the prior smoke result is unverified, and the main order-to-serve loop has no listed automated coverage.

## Worth finishing / dead?
- **Gemini 4 Hydrogen — Antigravity:** Worth finishing — yes — genuinely fun, compact game with one concrete broken upgrade that takes <1h to fix and verify. · Dead — no — cohesive 7-file game with full SVG/Canvas stations, audio, and persistence.
- **Gemini Helium — Antigravity:** Worth finishing — maybe — already playable through Day 12, so finishing is mostly a finale screen and automated sanity checks rather than fixing core breakage. · Dead — no — clean, complete game with zero stubs/TODOs and prior Dec 27 smoke test (17 canvases, no exceptions).
- **GPT-6 Luna — Codex:** Worth finishing — yes — the station-based restaurant loop and saved progression are already wired, so a focused flow check would give useful confidence. · Dead — no — the separate engine, station and data modules support a complete custom game.

## Recommended next step

Wire the `mitts` upgrade (defined and sold in `js/data.js:143,160` but never read in engine/stations) into topping placement cadence, add a Day-12 finale banner, and a shift smoke test. **Lane: local edit + GitHub Actions · Effort: S.**

**Seat next steps:**
- **Gemini 4 Hydrogen — Antigravity** (effort S): Wire `E.ulen('mitts')` into topping placement/drag cadence in `js/stations.js` and add a Playwright shift smoke test (local edit + GitHub Actions).
- **Gemini Helium — Antigravity** (effort S): Add a Day 12 completion/endgame banner (or endless-mode notice) in `js/main.js:425-455` and initialize `lost: 0` in `js/engine.js:88` — local edit.
- **GPT-6 Luna — Codex** (effort M): Add a GitHub Actions smoke check for taking an order, preparing/serving it and saving progress (GitHub Actions).

## Full seat reviews

### Gemini 4 Hydrogen — Antigravity — `gemini-4-hydrogen-high` — 8/10

- Works: Complete 4-station pizzeria loop (Order, Topping, Baking, Cutting) with customer queue/critics, topping/bake/cut/patience graders (js/engine.js:254-439 (`school-html-games/roys-pizzeria-offline/js/engine.js#L254-L439`)), 12-day progression, upgrade shop (js/main.js:500-560 (`school-html-games/roys-pizzeria-offline/js/main.js#L500-L560`)), localStorage save, and `~` worksheet boss key (index.html:11-36 (`school-html-games/roys-pizzeria-offline/index.html#L11-L36`)).
- Broken: The `mitts` upgrade ("Pizza Mitts — Faster hands: toppings snap down a touch quicker") defined in js/data.js:143,160 (`school-html-games/roys-pizzeria-offline/js/data.js#L143`) and sold in the shop is dead/unwired—`E.ulen('mitts')` / `E.ueffect('mitts')` are never read in `js/engine.js` or `js/stations.js`. There are also no automated tests for station drag/cut interactions or full-shift completion.
- Worth finishing: yes — genuinely fun, compact game with one concrete broken upgrade that takes <1h to fix and verify.
- Dead: no — cohesive 7-file game with full SVG/Canvas stations, audio, and persistence.
- Next step: Wire `E.ulen('mitts')` into topping placement/drag cadence in `js/stations.js` and add a Playwright shift smoke test (local edit + GitHub Actions).
- Effort: S
- Score: 8/10

### Gemini Helium — Antigravity — `gemini-helium-high` — 5/10

- Works: Compact, complete offline structure (7 files, zero missing assets/DOM IDs, zero external URLs/`fetch`/ES modules) covering 4 stations (order, topping, baking, cutting), 11 unlockable toppings (`js/data.js:24-34`), 28 customers + 3 closer critics (`js/data.js:61-99`), upgrades, day reports, `localStorage` persistence (`js/data.js:156`), and boss key.
- Broken: `D.MAX_DAY = 12` (`js/data.js:12`) silently clamps progression at `js/engine.js:513` (`Math.min(D.MAX_DAY, S.day + 1)`) with no campaign-complete/finale state in `js/main.js:425-460`. Minor hygiene nit: `S.stats` omits `lost` at initialization (`js/engine.js:88`) before incrementing/displaying it via `|| 0` (`js/engine.js:462,478`, `js/main.js:436`). Runtime gameplay/grading balance is unverified and there are no tests or CI.
- Worth finishing: maybe — already playable through Day 12, so finishing is mostly a finale screen and automated sanity checks rather than fixing core breakage.
- Dead: no — clean, complete game with zero stubs/TODOs and prior Dec 27 smoke test (17 canvases, no exceptions).
- Next step: Add a Day 12 completion/endgame banner (or endless-mode notice) in `js/main.js:425-455` and initialize `lost: 0` in `js/engine.js:88` — local edit.
- Effort: S
- Score: 5/10

### GPT-6 Luna — Codex — `gpt-6-luna` — 7.5/10

- Works: Startup initializes station modules, loads the save, wires controls and starts the animation loop (main.js:70–78 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/roys-pizzeria-offline/js/main.js:70`), main.js:84–100 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/roys-pizzeria-offline/js/main.js:84`)). Shift start, continue and new-game paths are connected (main.js:292–329 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/roys-pizzeria-offline/js/main.js:292`)).
- Broken: No CI workflow is listed; the prior smoke result is unverified, and the main order-to-serve loop has no listed automated coverage.
- Worth finishing: yes — the station-based restaurant loop and saved progression are already wired, so a focused flow check would give useful confidence.
- Dead: no — the separate engine, station and data modules support a complete custom game.
- Next step: Add a GitHub Actions smoke check for taking an order, preparing/serving it and saving progress (GitHub Actions).
- Effort: M
- Score: 7.5/10

---
*Audited by the free-model council: Gemini 4 Hydrogen (Antigravity), Gemini Helium (Antigravity), GPT-6 Luna (Codex). See `audits/ranked-list.md` for methodology, lane substitutions, and the ranked finish-first list.*
