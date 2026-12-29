# Council audit — Starwell

- **Project id:** `school-starwell` · **Repo:** `all-my-ai-stuff-goes-here` · **Path:** `/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/starwell.html`
- **Snapshot:** 
- **Verdict:** **FINISH FIRST — top priority** — council average **8.0/10** across 3 valid scoring seats

## Score table

| Seat | Model (reported) | Score | Worth finishing | Dead | Effort |
|---|---|---|---|---|---|
| Gemini 4 Hydrogen — Antigravity | `gemini-4-hydrogen-high` | **8/10** | yes | no | S |
| Gemini Helium — Antigravity | `gemini-helium-high` | **8/10** | yes | no | S |
| GPT-6 Luna — Codex | `gpt-6-luna` | **8/10** | yes | no | M |

**Consensus:** average **8.0/10** · worth-finishing votes: **yes 3 / maybe 0 / no 0** · dead votes: **0/3**

## What works
- **Gemini 4 Hydrogen — Antigravity:** Feature-rich 2D Canvas gravity-slingshot roguelite (starwell.html (`school-html-games/starwell.html#L533-L4194`)) with orbit/fling combat, asteroids, black holes, boss waves, upgrade drafts, touch joystick (`1225-1305`), radar (`4072-4114`), Web Audio synth, and `?debug=1` hook (`4184`).
- **Gemini Helium — Antigravity:** High-craft gravity-slingshot roguelite (starwell.html (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/starwell.html`), 4,194 lines — dossier sampled only the first 12 KB) with zero missing `$()` DOM refs, cached nebula/starfield parallax, Web Audio + continuous gravity hum, `try/catch`-wrapped `localStorage` (lines 591–595), black holes/supernovas, multi-node boss, upgrade cards, touch joystick/buttons, radar, offscreen indicators, and `?debug=1` hook (`window.__STARWELL__`).
- **GPT-6 Luna — Codex:** The file contains a self-contained canvas game loop, title flow, persistence with guarded storage access, and a debug interface behind `?debug=1` (`starwell.html:590-596`, `starwell.html:4172-4190`).

## What's broken
- **Gemini 4 Hydrogen — Antigravity:** Contains exported hosted-editor artifacts: dead `<script src="/page/page_comm/inject.js">` (`starwell.html:4`, 404s locally and on GitHub Pages), `data-page-node-id` attributes (`1-11+`), and external Google Fonts links (`8-10`) that break pure offline play; also sits loose in `school-html-games/` rather than its own subfolder per AGENTS.md (`AGENTS.md#L3`).
- **Gemini Helium — Antigravity:** Line 4 injects a dead builder script `<script ... src="/page/page_comm/inject.js"></script>` that 404s offline and on GitHub Pages. Lines 8–10 depend on external Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`), breaking strict offline/school-network use; HTML is bloated with `data-page-node-id` attributes and `<!--pnid:...-->` comments, and the file sits loose at root rather than in its own folder. Mid-file gameplay/physics lines (1251–3699) were not audited in full, and runtime behavior is unverified.
- **GPT-6 Luna — Codex:** The page includes a root-absolute `/page/page_comm/inject.js` script (`starwell.html:4`), which is likely to fail on project-path hosting. The inline game script remains present; runtime status is unverified.

## Worth finishing / dead?
- **Gemini 4 Hydrogen — Antigravity:** Worth finishing — yes — High-quality original 4,194-line game that only needs minor cleanup and relocation to become cleanly offline- and Pages-ready. · Dead — no — Substantive original game.
- **Gemini Helium — Antigravity:** Worth finishing — yes — strongest original game in this batch by replayability and polish, and turning it into a clean offline artifact takes minimal effort. · Dead — no — complete original game committed Dec 27 (`952f0262`).
- **GPT-6 Luna — Codex:** Worth finishing — yes — it is a substantial original game, and a small deployment check can catch path or startup failures. · Dead — no — the game has a large implemented update/render loop and persistent run data.

## Recommended next step

Move `starwell.html` to `school-html-games/starwell/index.html`, delete the dead `/page/page_comm/inject.js` tag (line 4), strip `data-page-node-id` attributes, and remove the Google Fonts links (lines 8-10) so it plays offline. Add a headless smoke check. **Lane: local edit + GitHub Actions · Effort: S.**

**Seat next steps:**
- **Gemini 4 Hydrogen — Antigravity** (effort S): Local edit to move `starwell.html` into `school-html-games/starwell/index.html`, remove `/page/page_comm/inject.js` (`line 4`) and `data-page-node-id` attributes, and drop external Google Fonts.
- **Gemini Helium — Antigravity** (effort S): Delete `/page/page_comm/inject.js` (line 4), remove Google Fonts links and `pnid` markup bloat, move to `starwell/index.html`, and run a headless smoke check (local edit + GitHub Actions).
- **GPT-6 Luna — Codex** (effort M): Add a GitHub Actions browser smoke check for the deployed project path and game startup (GitHub Actions).

## Full seat reviews

### Gemini 4 Hydrogen — Antigravity — `gemini-4-hydrogen-high` — 8/10

- Works: Feature-rich 2D Canvas gravity-slingshot roguelite (starwell.html (`school-html-games/starwell.html#L533-L4194`)) with orbit/fling combat, asteroids, black holes, boss waves, upgrade drafts, touch joystick (`1225-1305`), radar (`4072-4114`), Web Audio synth, and `?debug=1` hook (`4184`).
- Broken: Contains exported hosted-editor artifacts: dead `<script src="/page/page_comm/inject.js">` (`starwell.html:4`, 404s locally and on GitHub Pages), `data-page-node-id` attributes (`1-11+`), and external Google Fonts links (`8-10`) that break pure offline play; also sits loose in `school-html-games/` rather than its own subfolder per AGENTS.md (`AGENTS.md#L3`).
- Worth finishing: yes — High-quality original 4,194-line game that only needs minor cleanup and relocation to become cleanly offline- and Pages-ready.
- Dead: no — Substantive original game.
- Next step: Local edit to move `starwell.html` into `school-html-games/starwell/index.html`, remove `/page/page_comm/inject.js` (`line 4`) and `data-page-node-id` attributes, and drop external Google Fonts.
- Effort: S
- Score: 8/10

### Gemini Helium — Antigravity — `gemini-helium-high` — 8/10

- Works: High-craft gravity-slingshot roguelite (starwell.html (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/starwell.html`), 4,194 lines — dossier sampled only the first 12 KB) with zero missing `$()` DOM refs, cached nebula/starfield parallax, Web Audio + continuous gravity hum, `try/catch`-wrapped `localStorage` (lines 591–595), black holes/supernovas, multi-node boss, upgrade cards, touch joystick/buttons, radar, offscreen indicators, and `?debug=1` hook (`window.__STARWELL__`).
- Broken: Line 4 injects a dead builder script `<script ... src="/page/page_comm/inject.js"></script>` that 404s offline and on GitHub Pages. Lines 8–10 depend on external Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`), breaking strict offline/school-network use; HTML is bloated with `data-page-node-id` attributes and `<!--pnid:...-->` comments, and the file sits loose at root rather than in its own folder. Mid-file gameplay/physics lines (1251–3699) were not audited in full, and runtime behavior is unverified.
- Worth finishing: yes — strongest original game in this batch by replayability and polish, and turning it into a clean offline artifact takes minimal effort.
- Dead: no — complete original game committed Dec 27 (`952f0262`).
- Next step: Delete `/page/page_comm/inject.js` (line 4), remove Google Fonts links and `pnid` markup bloat, move to `starwell/index.html`, and run a headless smoke check (local edit + GitHub Actions).
- Effort: S
- Score: 8/10

### GPT-6 Luna — Codex — `gpt-6-luna` — 8/10

- Works: The file contains a self-contained canvas game loop, title flow, persistence with guarded storage access, and a debug interface behind `?debug=1` (`starwell.html:590-596`, `starwell.html:4172-4190`).
- Broken: The page includes a root-absolute `/page/page_comm/inject.js` script (`starwell.html:4`), which is likely to fail on project-path hosting. The inline game script remains present; runtime status is unverified.
- Worth finishing: yes — it is a substantial original game, and a small deployment check can catch path or startup failures.
- Dead: no — the game has a large implemented update/render loop and persistent run data.
- Next step: Add a GitHub Actions browser smoke check for the deployed project path and game startup (GitHub Actions).
- Effort: M
- Score: 8/10

---
*Audited by the free-model council: Gemini 4 Hydrogen (Antigravity), Gemini Helium (Antigravity), GPT-6 Luna (Codex). See `audits/ranked-list.md` for methodology, lane substitutions, and the ranked finish-first list.*
