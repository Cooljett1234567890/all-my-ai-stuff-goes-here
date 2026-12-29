# Council audit — BitLife Offline

- **Project id:** `school-bitlife-offline` · **Repo:** `all-my-ai-stuff-goes-here` · **Path:** `/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/bitlife-offline`
- **Snapshot:** Size: 492K; files counted: 11 · Git: branch `main`, commits: 7, last: a985d83|2026-12-27|Cooljett1234567890|Merge remote main into main · Top level: CONTRACT.md (11.9K), css/ (32K), index.html (9.5K), js/ (420K), tools/ (16K) · Entry/build files present: index.html · CI workflows: none found
- **Verdict:** **FINISH — quick win** — council average **6.33/10** across 3 valid scoring seats

## Score table

| Seat | Model (reported) | Score | Worth finishing | Dead | Effort |
|---|---|---|---|---|---|
| Gemini 4 Hydrogen — Antigravity | `gemini-4-hydrogen-high` | **6/10** | yes | no | S |
| Gemini Helium — Antigravity | `gemini-helium-high` | **6/10** | yes | no | S |
| GPT-6 Luna — Codex | `gpt-6-luna` | **7/10** | yes | no | M |

**Consensus:** average **6.33/10** · worth-finishing votes: **yes 3 / maybe 0 / no 0** · dead votes: **0/3**

## What works
- **Gemini 4 Hydrogen — Antigravity:** Full `file://`-compatible life simulator (bitlife-offline/index.html:180-186 (`school-html-games/bitlife-offline/index.html#L180-L186`)) with character creator, `+Age` loop, chained events, 4 dock tabs (occupation, assets, relationships, activities), graveyard persistence, Web Audio synth, and `~` boss key (js/main.js:18-337 (`school-html-games/bitlife-offline/js/main.js#L18-L337`), js/ui.js:656-900 (`school-html-games/bitlife-offline/js/ui.js#L656-L900`)). Includes a headless 40-life simulation script (tools/selftest.js:1-330 (`school-html-games/bitlife-offline/tools/selftest.js#L1-L330`)).
- **Gemini Helium — Antigravity:** Zero-dependency offline architecture (`index.html`, classic scripts, `localStorage`, error banner at `index.html:16,24,65`) with all 41 `CONTRACT.md` engine API symbols present in `js/engine.js`, 95 event `id:` definitions in `js/data-events.js`, 75 world-data `id:` definitions in `js/data-world.js`, matching DOM hooks (stats bound dynamically at `js/ui.js:258-262`), and a headless simulation harness in `tools/selftest.js`. No `fetch`/XHR/ES modules/external URLs found.
- **GPT-6 Luna — Codex:** Classic scripts load in the documented order (index.html:180–186 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/bitlife-offline/index.html:180`)). Code wires life creation, age-up, save loading and autosave (main.js:93–105 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/bitlife-offline/js/main.js:93`), main.js:115–125 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/bitlife-offline/js/main.js:115`)).

## What's broken
- **Gemini 4 Hydrogen — Antigravity:** No CI workflow runs `tools/selftest.js` (unexecuted here; live UI flows like modals/graveyard/boss mode are unverified beyond the Dec 27 DOM smoke note). Minor doc drift: CONTRACT.md:107 (`school-html-games/bitlife-offline/CONTRACT.md#L107`) omits `salon`, `walk`, `vacation`, `charity`, and `withdraw` exported in js/engine.js:1901-1924 (`school-html-games/bitlife-offline/js/engine.js#L1901-L1924`).
- **Gemini Helium — Antigravity:** No confirmed static code bugs; however, `tools/selftest.js` was not run (read-only rule), so full life-loop execution, death/ribbon reachability, and UI modal polish are unverified. There are no CI workflows running `node tools/selftest.js`.
- **GPT-6 Luna — Codex:** No CI workflow is listed in the dossier, so the supplied prior browser smoke result is unverified and there’s no repeatable check for this entry point.

## Worth finishing / dead?
- **Gemini 4 Hydrogen — Antigravity:** Worth finishing — yes — already playable and feature-rich; locking it down with CI tests and a quick UI pass takes minimal effort. · Dead — no — complete 11-file original project matching its contract.
- **Gemini Helium — Antigravity:** Worth finishing — yes — rich offline content with strong replayability and an existing headless test script; low effort to verify and lock down. · Dead — no — complete, standalone project in the Dec 2026 school games collection (`952f026`), zero stubs/TODOs, prior Dec 27 smoke test logged no exceptions.
- **GPT-6 Luna — Codex:** Worth finishing — yes — substantial offline life-sim scope is already implemented; a small CI check would improve confidence. · Dead — no — dedicated engine, UI, content and contract files show a distinct, actively maintained project.

## Recommended next step

Add a GitHub Actions workflow that runs the already-written `node tools/selftest.js` plus a headless click-through, and sync `CONTRACT.md` with the exported engine actions. **Lane: GitHub Actions + local edit · Effort: S.**

**Seat next steps:**
- **Gemini 4 Hydrogen — Antigravity** (effort S): Add a GitHub Actions workflow running `node tools/selftest.js` plus a headless browser click-through (GitHub Actions).
- **Gemini Helium — Antigravity** (effort S): Add a GitHub Actions workflow running `node school-html-games/bitlife-offline/tools/selftest.js` and fix any lifespan/balance issues it flags — GitHub Actions.
- **GPT-6 Luna — Codex** (effort M): Add a GitHub Actions smoke check for script loading and a new-life/age-up path (GitHub Actions).

## Full seat reviews

### Gemini 4 Hydrogen — Antigravity — `gemini-4-hydrogen-high` — 6/10

- Works: Full `file://`-compatible life simulator (bitlife-offline/index.html:180-186 (`school-html-games/bitlife-offline/index.html#L180-L186`)) with character creator, `+Age` loop, chained events, 4 dock tabs (occupation, assets, relationships, activities), graveyard persistence, Web Audio synth, and `~` boss key (js/main.js:18-337 (`school-html-games/bitlife-offline/js/main.js#L18-L337`), js/ui.js:656-900 (`school-html-games/bitlife-offline/js/ui.js#L656-L900`)). Includes a headless 40-life simulation script (tools/selftest.js:1-330 (`school-html-games/bitlife-offline/tools/selftest.js#L1-L330`)).
- Broken: No CI workflow runs `tools/selftest.js` (unexecuted here; live UI flows like modals/graveyard/boss mode are unverified beyond the Dec 27 DOM smoke note). Minor doc drift: CONTRACT.md:107 (`school-html-games/bitlife-offline/CONTRACT.md#L107`) omits `salon`, `walk`, `vacation`, `charity`, and `withdraw` exported in js/engine.js:1901-1924 (`school-html-games/bitlife-offline/js/engine.js#L1901-L1924`).
- Worth finishing: yes — already playable and feature-rich; locking it down with CI tests and a quick UI pass takes minimal effort.
- Dead: no — complete 11-file original project matching its contract.
- Next step: Add a GitHub Actions workflow running `node tools/selftest.js` plus a headless browser click-through (GitHub Actions).
- Effort: S
- Score: 6/10

### Gemini Helium — Antigravity — `gemini-helium-high` — 6/10

- Works: Zero-dependency offline architecture (`index.html`, classic scripts, `localStorage`, error banner at `index.html:16,24,65`) with all 41 `CONTRACT.md` engine API symbols present in `js/engine.js`, 95 event `id:` definitions in `js/data-events.js`, 75 world-data `id:` definitions in `js/data-world.js`, matching DOM hooks (stats bound dynamically at `js/ui.js:258-262`), and a headless simulation harness in `tools/selftest.js`. No `fetch`/XHR/ES modules/external URLs found.
- Broken: No confirmed static code bugs; however, `tools/selftest.js` was not run (read-only rule), so full life-loop execution, death/ribbon reachability, and UI modal polish are unverified. There are no CI workflows running `node tools/selftest.js`.
- Worth finishing: yes — rich offline content with strong replayability and an existing headless test script; low effort to verify and lock down.
- Dead: no — complete, standalone project in the Dec 2026 school games collection (`952f026`), zero stubs/TODOs, prior Dec 27 smoke test logged no exceptions.
- Next step: Add a GitHub Actions workflow running `node school-html-games/bitlife-offline/tools/selftest.js` and fix any lifespan/balance issues it flags — GitHub Actions.
- Effort: S
- Score: 6/10

### GPT-6 Luna — Codex — `gpt-6-luna` — 7/10

- Works: Classic scripts load in the documented order (index.html:180–186 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/bitlife-offline/index.html:180`)). Code wires life creation, age-up, save loading and autosave (main.js:93–105 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/bitlife-offline/js/main.js:93`), main.js:115–125 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/bitlife-offline/js/main.js:115`)).
- Broken: No CI workflow is listed in the dossier, so the supplied prior browser smoke result is unverified and there’s no repeatable check for this entry point.
- Worth finishing: yes — substantial offline life-sim scope is already implemented; a small CI check would improve confidence.
- Dead: no — dedicated engine, UI, content and contract files show a distinct, actively maintained project.
- Next step: Add a GitHub Actions smoke check for script loading and a new-life/age-up path (GitHub Actions).
- Effort: M
- Score: 7/10

---
*Audited by the free-model council: Gemini 4 Hydrogen (Antigravity), Gemini Helium (Antigravity), GPT-6 Luna (Codex). See `audits/ranked-list.md` for methodology, lane substitutions, and the ranked finish-first list.*
