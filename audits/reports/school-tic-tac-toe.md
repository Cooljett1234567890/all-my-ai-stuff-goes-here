# Council audit — Tic-Tac-Toe

- **Project id:** `school-tic-tac-toe` · **Repo:** `all-my-ai-stuff-goes-here` · **Path:** `/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/tic-tac-toe`
- **Snapshot:** Size: 48K; files counted: 2 · Git: branch `main`, commits: 7, last: a985d83|2026-12-27|Cooljett1234567890|Merge remote main into main · Top level: icon.svg (340B), index.html (40.5K) · Entry/build files present: index.html · CI workflows: none found
- **Verdict:** **POLISH — optional** — council average **5.33/10** across 3 valid scoring seats

## Score table

| Seat | Model (reported) | Score | Worth finishing | Dead | Effort |
|---|---|---|---|---|---|
| Gemini 4 Hydrogen — Antigravity | `gemini-4-hydrogen-high` | **6/10** | maybe | no | S |
| Gemini Helium — Antigravity | `gemini-helium-high` | **4/10** | no | no | S |
| GPT-6 Luna — Codex | `gpt-6-luna` | **6/10** | maybe | no | M |

**Consensus:** average **5.33/10** · worth-finishing votes: **yes 0 / maybe 2 / no 1** · dead votes: **0/3**

## What works
- **Gemini 4 Hydrogen — Antigravity:** Complete 3D Three.js Tic-Tac-Toe (index.html (`school-html-games/tic-tac-toe/index.html#L64-L986`)) with minimax AI (`scoreFor` at 583, `chooseMove` at 605), WebGL failure guard (`134-141`), `UnrealBloomPass` post-processing (`554-561`, confirmed exported in three.min.js (`school-html-games/three.min.js`)), `#palette=` theming (`95-103`), localStorage restore (`628-656`), and Web Audio SFX.
- **Gemini Helium — Antigravity:** Clean 3D Three.js Tic-Tac-Toe (index.html (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/tic-tac-toe/index.html`), 988 lines, plus `icon.svg`) with zero missing `$()` refs, verified `three.min.js` exports (`EffectComposer`, `RenderPass`, `UnrealBloomPass`, `OutputPass`), memoized minimax AI with 18% near-miss chance (`chooseMove` at line 605), Web Audio synth, particle bursts, bloom on dark theme, keyboard/mouse controls, and `try/catch`-wrapped `localStorage` state/record persistence.
- **GPT-6 Luna — Codex:** The file includes a complete board game, a minimax-style computer opponent, keyboard and mouse input, and round/result handling (`index.html:581-617`, `index.html:720-767`, `index.html:798-830`). It loads Three.js from the sibling `../three.min.js` (`index.html:25-26`).

## What's broken
- **Gemini 4 Hydrogen — Antigravity:** Tightly coupled to Game Vibes and parent directory layout via `<script src="../three.min.js">` (`26`), "Game Vibes" pause text (`40`), and `history.back()` (`950`, `958`), so running standalone outside `school-html-games/` fails to load Three.js; no CI test exists beyond the Dec 27 smoke artifact.
- **Gemini Helium — Antigravity:** Built directly on Omarchy's Game Vibes template frame (`omarchy-games-vibes-launch`, `#palette=` hash parsing, and `"back to Game Vibes"` UI copy at line 41), and hard-coupled to `../three.min.js` (line 26, 702 KB) outside its folder. Moving the folder alone breaks it, and `EffectComposer` + `UnrealBloomPass` require WebGL, which can be sluggish on software-rendered school Chromebooks; actual runtime rendering was not re-tested here.
- **GPT-6 Luna — Codex:** No source defect was evident in the inspected paths. Runtime status is unverified here; the prior no-exceptions artifact is also unverified.

## Worth finishing / dead?
- **Gemini 4 Hydrogen — Antigravity:** Worth finishing — maybe — Already functionally finished with clean code; remaining work is optional packaging/decoupling or linking from an arcade index. · Dead — no — Original, working Omarchy Game Vibes title.
- **Gemini Helium — Antigravity:** Worth finishing — no — already complete with no errors in the Dec 27 artifact, and Tic-Tac-Toe has minimal upside to expand further. · Dead — no — working standalone game (committed Dec 27), though it is a template-derived mini-game rather than an active project.
- **GPT-6 Luna — Codex:** Worth finishing — maybe — it looks feature-complete, so the payoff is mainly confirming it still launches from its intended folder. · Dead — no — it has original game logic and a defined opponent.

## Recommended next step

Leave as-is unless building a `school-html-games/index.html` hub: if so, vendor/fallback-load `three.min.js` inside the folder and strip the 'Game Vibes' copy / `history.back()`. **Lane: local edit · Effort: S.**

**Seat next steps:**
- **Gemini 4 Hydrogen — Antigravity** (effort S): Local edit to bundle or fallback-load `three.min.js` inside `tic-tac-toe/` (or link it from a `school-html-games/index.html` hub) and verify in GitHub Actions.
- **Gemini Helium — Antigravity** (effort S): Leave as-is (only worth removing `"Game Vibes"` copy if you publish a standalone portal — local edit).
- **GPT-6 Luna — Codex** (effort M): Add a GitHub Actions smoke check for launch and a completed round (GitHub Actions).

## Full seat reviews

### Gemini 4 Hydrogen — Antigravity — `gemini-4-hydrogen-high` — 6/10

- Works: Complete 3D Three.js Tic-Tac-Toe (index.html (`school-html-games/tic-tac-toe/index.html#L64-L986`)) with minimax AI (`scoreFor` at 583, `chooseMove` at 605), WebGL failure guard (`134-141`), `UnrealBloomPass` post-processing (`554-561`, confirmed exported in three.min.js (`school-html-games/three.min.js`)), `#palette=` theming (`95-103`), localStorage restore (`628-656`), and Web Audio SFX.
- Broken: Tightly coupled to Game Vibes and parent directory layout via `<script src="../three.min.js">` (`26`), "Game Vibes" pause text (`40`), and `history.back()` (`950`, `958`), so running standalone outside `school-html-games/` fails to load Three.js; no CI test exists beyond the Dec 27 smoke artifact.
- Worth finishing: maybe — Already functionally finished with clean code; remaining work is optional packaging/decoupling or linking from an arcade index.
- Dead: no — Original, working Omarchy Game Vibes title.
- Next step: Local edit to bundle or fallback-load `three.min.js` inside `tic-tac-toe/` (or link it from a `school-html-games/index.html` hub) and verify in GitHub Actions.
- Effort: S
- Score: 6/10

### Gemini Helium — Antigravity — `gemini-helium-high` — 4/10

- Works: Clean 3D Three.js Tic-Tac-Toe (index.html (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/tic-tac-toe/index.html`), 988 lines, plus `icon.svg`) with zero missing `$()` refs, verified `three.min.js` exports (`EffectComposer`, `RenderPass`, `UnrealBloomPass`, `OutputPass`), memoized minimax AI with 18% near-miss chance (`chooseMove` at line 605), Web Audio synth, particle bursts, bloom on dark theme, keyboard/mouse controls, and `try/catch`-wrapped `localStorage` state/record persistence.
- Broken: Built directly on Omarchy's Game Vibes template frame (`omarchy-games-vibes-launch`, `#palette=` hash parsing, and `"back to Game Vibes"` UI copy at line 41), and hard-coupled to `../three.min.js` (line 26, 702 KB) outside its folder. Moving the folder alone breaks it, and `EffectComposer` + `UnrealBloomPass` require WebGL, which can be sluggish on software-rendered school Chromebooks; actual runtime rendering was not re-tested here.
- Worth finishing: no — already complete with no errors in the Dec 27 artifact, and Tic-Tac-Toe has minimal upside to expand further.
- Dead: no — working standalone game (committed Dec 27), though it is a template-derived mini-game rather than an active project.
- Next step: Leave as-is (only worth removing `"Game Vibes"` copy if you publish a standalone portal — local edit).
- Effort: S
- Score: 4/10

### GPT-6 Luna — Codex — `gpt-6-luna` — 6/10

- Works: The file includes a complete board game, a minimax-style computer opponent, keyboard and mouse input, and round/result handling (`index.html:581-617`, `index.html:720-767`, `index.html:798-830`). It loads Three.js from the sibling `../three.min.js` (`index.html:25-26`).
- Broken: No source defect was evident in the inspected paths. Runtime status is unverified here; the prior no-exceptions artifact is also unverified.
- Worth finishing: maybe — it looks feature-complete, so the payoff is mainly confirming it still launches from its intended folder.
- Dead: no — it has original game logic and a defined opponent.
- Next step: Add a GitHub Actions smoke check for launch and a completed round (GitHub Actions).
- Effort: M
- Score: 6/10

---
*Audited by the free-model council: Gemini 4 Hydrogen (Antigravity), Gemini Helium (Antigravity), GPT-6 Luna (Codex). See `audits/ranked-list.md` for methodology, lane substitutions, and the ranked finish-first list.*
