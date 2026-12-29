# Council audit — Tetra.io Offline

- **Project id:** `school-tetra-io-offline` · **Repo:** `all-my-ai-stuff-goes-here` · **Path:** `/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/tetra-io-offline`
- **Snapshot:** Size: 140K; files counted: 7 · Git: branch `main`, commits: 7, last: a985d83|2026-12-27|Cooljett1234567890|Merge remote main into main · Top level: css/ (24K), index.html (14.4K), js/ (100K) · Entry/build files present: index.html · CI workflows: none found
- **Verdict:** **POLISH — optional** — council average **5.83/10** across 3 valid scoring seats

## Score table

| Seat | Model (reported) | Score | Worth finishing | Dead | Effort |
|---|---|---|---|---|---|
| Gemini 4 Hydrogen — Antigravity | `gemini-4-hydrogen-high` | **5/10** | maybe | no | S |
| Gemini Helium — Antigravity | `gemini-helium-high` | **4/10** | maybe | no | S |
| GPT-6 Luna — Codex | `gpt-6-luna` | **8.5/10** | yes | no | M |

**Consensus:** average **5.83/10** · worth-finishing votes: **yes 1 / maybe 2 / no 0** · dead votes: **0/3**

## What works
- **Gemini 4 Hydrogen — Antigravity:** Offline TETR.IO-style stacker with 10x40 playfield, 7-bag RNG, SRS + 180° kicks, T-Spin/mini detection, lock-delay resets, finesse tracking (js/engine.js:201-550 (`school-html-games/tetra-io-offline/js/engine.js#L201-L550`)), tunable DAS/ARR/DCD/SDF + IRS/IHS (js/input.js:1-452 (`school-html-games/tetra-io-offline/js/input.js#L1-L452`)), 40L/Blitz/Zen undo/redo, and a working calculator+notes `~` boss key (js/main.js:763-845 (`school-html-games/tetra-io-offline/js/main.js#L763-L845`)).
- **Gemini Helium — Antigravity:** Smallest and cleanest of the five (140K, 7 files), zero missing assets/DOM IDs, zero external URLs/`fetch`/ES modules, and solid guideline stacker architecture: 10×40 playfield, SRS + 180 kicks (`js/engine.js:11-94`), lock delay, finesse tracking (`js/engine.js:157,462-493`), 40L/Blitz/Zen modes with undo/redo, remappable keybinds, `localStorage` bests, and a boss-key calculator using `safeEval` (`js/main.js:811-852`).
- **GPT-6 Luna — Codex:** The engine defines a 10×40 playfield, seven piece shapes and rotation kick tables (engine.js:10–13 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/tetra-io-offline/js/engine.js:10`), engine.js:20–28 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/tetra-io-offline/js/engine.js:20`), engine.js:67–80 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/tetra-io-offline/js/engine.js:67`)). Startup wires rendering, input, UI and local best scores (main.js:865–901 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/tetra-io-offline/js/main.js:865`)).

## What's broken
- **Gemini 4 Hydrogen — Antigravity:** No touch controls exist (js/input.js:126-135 (`school-html-games/tetra-io-offline/js/input.js#L126-L135`) binds keyboard only; js/main.js:894-897 (`school-html-games/tetra-io-offline/js/main.js#L894-L897`) uses `pointerdown` only to unlock audio) despite `viewport-fit=cover` in index.html:5 (`school-html-games/tetra-io-offline/index.html#L5`), and no automated tests verify SRS kicks, 40L win, Blitz timeout, or Zen undo/redo.
- **Gemini Helium — Antigravity:** Only a tiny redundant ternary at `js/main.js:683` (`a.id === 'undo' ? 'CTRL+' : 'CTRL+'`), plus no automated tests/CI. Runtime piece-feel, T-Spin edge cases, and `safeEval` behavior were not executed (read-only rule), so unverified.
- **GPT-6 Luna — Codex:** No CI workflow is listed, so engine behavior and the prior browser smoke result are unverified.

## Worth finishing / dead?
- **Gemini 4 Hydrogen — Antigravity:** Worth finishing — maybe — already near-finished for Chromebook keyboard play; only needs CI verification unless touch support is desired. · Dead — no — clean, complete 7-file implementation.
- **Gemini Helium — Antigravity:** Worth finishing — maybe — already looks essentially complete, so incremental payoff is small compared to `bloxd-offline`, `bitlife-offline`, or `geoexplorer-offline`. · Dead — no — tight, well-structured original offline Tetris-like with prior Dec 27 smoke test (3 canvases, no exceptions).
- **GPT-6 Luna — Codex:** Worth finishing — yes — three modes and a purpose-built engine make this a compact, high-value game to validate. · Dead — no — it is a distinct offline game with original engine, input and renderer modules.

## Recommended next step

Add a Node headless engine test (7-bag, SRS kicks, T-Spins, 40L, Blitz, Zen undo/redo) in GitHub Actions; clean up `js/main.js:683`; add touch controls only if Chromebook touch matters. **Lane: GitHub Actions + local edit · Effort: S.**

**Seat next steps:**
- **Gemini 4 Hydrogen — Antigravity** (effort S): Add a Node/Playwright test checking SRS kicks, T-Spins, 40L completion, and Zen undo/redo in GitHub Actions (GitHub Actions).
- **Gemini Helium — Antigravity** (effort S): Add a lightweight Node headless check for `js/engine.js` (7-bag, line clears, T-Spin, SRS kicks, undo/redo) in GitHub Actions and clean up `js/main.js:683` — local edit + GitHub Actions.
- **GPT-6 Luna — Codex** (effort M): Add deterministic engine checks for piece movement, line clears and mode end conditions in GitHub Actions.

## Full seat reviews

### Gemini 4 Hydrogen — Antigravity — `gemini-4-hydrogen-high` — 5/10

- Works: Offline TETR.IO-style stacker with 10x40 playfield, 7-bag RNG, SRS + 180° kicks, T-Spin/mini detection, lock-delay resets, finesse tracking (js/engine.js:201-550 (`school-html-games/tetra-io-offline/js/engine.js#L201-L550`)), tunable DAS/ARR/DCD/SDF + IRS/IHS (js/input.js:1-452 (`school-html-games/tetra-io-offline/js/input.js#L1-L452`)), 40L/Blitz/Zen undo/redo, and a working calculator+notes `~` boss key (js/main.js:763-845 (`school-html-games/tetra-io-offline/js/main.js#L763-L845`)).
- Broken: No touch controls exist (js/input.js:126-135 (`school-html-games/tetra-io-offline/js/input.js#L126-L135`) binds keyboard only; js/main.js:894-897 (`school-html-games/tetra-io-offline/js/main.js#L894-L897`) uses `pointerdown` only to unlock audio) despite `viewport-fit=cover` in index.html:5 (`school-html-games/tetra-io-offline/index.html#L5`), and no automated tests verify SRS kicks, 40L win, Blitz timeout, or Zen undo/redo.
- Worth finishing: maybe — already near-finished for Chromebook keyboard play; only needs CI verification unless touch support is desired.
- Dead: no — clean, complete 7-file implementation.
- Next step: Add a Node/Playwright test checking SRS kicks, T-Spins, 40L completion, and Zen undo/redo in GitHub Actions (GitHub Actions).
- Effort: S
- Score: 5/10

### Gemini Helium — Antigravity — `gemini-helium-high` — 4/10

- Works: Smallest and cleanest of the five (140K, 7 files), zero missing assets/DOM IDs, zero external URLs/`fetch`/ES modules, and solid guideline stacker architecture: 10×40 playfield, SRS + 180 kicks (`js/engine.js:11-94`), lock delay, finesse tracking (`js/engine.js:157,462-493`), 40L/Blitz/Zen modes with undo/redo, remappable keybinds, `localStorage` bests, and a boss-key calculator using `safeEval` (`js/main.js:811-852`).
- Broken: Only a tiny redundant ternary at `js/main.js:683` (`a.id === 'undo' ? 'CTRL+' : 'CTRL+'`), plus no automated tests/CI. Runtime piece-feel, T-Spin edge cases, and `safeEval` behavior were not executed (read-only rule), so unverified.
- Worth finishing: maybe — already looks essentially complete, so incremental payoff is small compared to `bloxd-offline`, `bitlife-offline`, or `geoexplorer-offline`.
- Dead: no — tight, well-structured original offline Tetris-like with prior Dec 27 smoke test (3 canvases, no exceptions).
- Next step: Add a lightweight Node headless check for `js/engine.js` (7-bag, line clears, T-Spin, SRS kicks, undo/redo) in GitHub Actions and clean up `js/main.js:683` — local edit + GitHub Actions.
- Effort: S
- Score: 4/10

### GPT-6 Luna — Codex — `gpt-6-luna` — 8.5/10

- Works: The engine defines a 10×40 playfield, seven piece shapes and rotation kick tables (engine.js:10–13 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/tetra-io-offline/js/engine.js:10`), engine.js:20–28 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/tetra-io-offline/js/engine.js:20`), engine.js:67–80 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/tetra-io-offline/js/engine.js:67`)). Startup wires rendering, input, UI and local best scores (main.js:865–901 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/tetra-io-offline/js/main.js:865`)).
- Broken: No CI workflow is listed, so engine behavior and the prior browser smoke result are unverified.
- Worth finishing: yes — three modes and a purpose-built engine make this a compact, high-value game to validate.
- Dead: no — it is a distinct offline game with original engine, input and renderer modules.
- Next step: Add deterministic engine checks for piece movement, line clears and mode end conditions in GitHub Actions.
- Effort: M
- Score: 8.5/10

---
*Audited by the free-model council: Gemini 4 Hydrogen (Antigravity), Gemini Helium (Antigravity), GPT-6 Luna (Codex). See `audits/ranked-list.md` for methodology, lane substitutions, and the ranked finish-first list.*
