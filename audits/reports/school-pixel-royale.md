# Council audit — Pixel Royale

- **Project id:** `school-pixel-royale` · **Repo:** `all-my-ai-stuff-goes-here` · **Path:** `/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/pixel-royale`
- **Snapshot:** Size: 116K; files counted: 1 · Git: branch `main`, commits: 7, last: a985d83|2026-12-27|Cooljett1234567890|Merge remote main into main · Top level: index.html (115.1K) · Entry/build files present: index.html · CI workflows: none found
- **Verdict:** **FINISH — quick win** — council average **7.0/10** across 3 valid scoring seats

## Score table

| Seat | Model (reported) | Score | Worth finishing | Dead | Effort |
|---|---|---|---|---|---|
| Gemini 4 Hydrogen — Antigravity | `gemini-4-hydrogen-high` | **7/10** | yes | no | S |
| Gemini Helium — Antigravity | `gemini-helium-high` | **7/10** | yes | no | S |
| GPT-6 Luna — Codex | `gpt-6-luna` | **7/10** | yes | no | M |

**Consensus:** average **7.0/10** · worth-finishing votes: **yes 3 / maybe 0 / no 0** · dead votes: **0/3**

## What works
- **Gemini 4 Hydrogen — Antigravity:** Self-contained 2D Canvas battle royale (index.html (`school-html-games/pixel-royale/index.html#L286-L2698`)) with procedural island/house generation (`generateWorld` at line 694), plane drop/parachute steering (`startMatch` at 1478, `deployPlayer` at 1532), bots, storm shrink (`updateZone` at 1436), minimap (`drawMinimap` at 2359), Web Audio SFX, and `window.PR` debug hooks (`2695`). Zero external URLs or missing assets.
- **Gemini Helium — Antigravity:** Self-contained 2D Canvas battle royale (index.html (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/pixel-royale/index.html`), 2,726 lines) with zero external URLs and zero missing `$id()` DOM refs (regex-verified). Includes procedural island generation (`generateWorld` at line 694), plane drop, 6-phase storm (`ZONE_PHASES`), 4 bot difficulties with looting/combat/healing AI (`updateBot`), pixel-art icons, Web Audio synth, minimap/Tab map, pause/end modals, and `window.PR` debug hook.
- **GPT-6 Luna — Codex:** The single HTML file contains a complete offline battle-royale loop: match setup, randomized world and loot, bots, keyboard controls, and menu/restart actions (`index.html:1478-1508`, `index.html:2552-2564`, `index.html:2631-2638`).

## What's broken
- **Gemini 4 Hydrogen — Antigravity:** Dec 27 artifact noted one run timed out at 45s (exact cause unverified locally since execution was skipped); `startMatch` synchronously renders a 2000×2000 terrain canvas, and no CI/automated smoke test exists to verify match completion or bot-stall edge cases. Responsive CSS (`279-283`) exists, but no touch controls are wired.
- **Gemini Helium — Antigravity:** `Sound.muted` and `toggleMute()` call `localStorage.getItem`/`setItem` without `try/catch`, which can throw `SecurityError` in strict `file://`/sandboxed contexts. `killEntity` checks `killer && killer.alive`, so post-death kill trades get misattributed as storm kills (`storm: !liveKiller`); `startMatch` clears `hudCache.promptKey` while `updateHud` reads `hudCache.pk`, `damageEntity` checks shield color *after* subtracting shield, and `toastTimer` is unused. Prior Dec 27 timeout at 45s is unverified here (no browser/test run), though synchronous 2000×2000 canvas terrain/tree painting on load and start is a plausible hitch on low-end Chromebooks.
- **GPT-6 Luna — Codex:** A prior local run timed out at 45 seconds, but that artifact was not re-verified. The code has no CI coverage, so runtime reliability remains unverified.

## Worth finishing / dead?
- **Gemini 4 Hydrogen — Antigravity:** Worth finishing — yes — Already a complete offline game; verifying the 45s timeout and adding a quick automated smoke check yields a polished deliverable for minimal effort. · Dead — no — Original, complete, self-contained game.
- **Gemini Helium — Antigravity:** Worth finishing — yes — already a complete, genuinely playable offline game with strong polish and zero deps; only small bug fixes and timeout confirmation remain. · Dead — no — original single-file game committed Dec 27 (`952f0262`).
- **GPT-6 Luna — Codex:** Worth finishing — yes — a distinctive, self-contained game with a concrete reliability question to resolve. · Dead — no — original game logic and ongoing match flow are present.

## Recommended next step

Wrap `localStorage` in try/catch (strict `file://` can throw), fix post-death kill attribution in `killEntity`, and add a Playwright smoke test (`startMatch` → `deployPlayer` → win) in GitHub Actions to settle the old 45s-timeout question. **Lane: local edit + GitHub Actions · Effort: S.**

**Seat next steps:**
- **Gemini 4 Hydrogen — Antigravity** (effort S): Add a headless Playwright smoke test (`startMatch`, `deployPlayer`, `PR.killBots()` win check) in GitHub Actions to verify zero timeouts or hangs.
- **Gemini Helium — Antigravity** (effort S): Wrap `localStorage` in `try/catch`, fix `killEntity` trade attribution and `hudCache.pk` reset, and add a headless load/play smoke check to investigate the 45s timeout (local edit + GitHub Actions).
- **GPT-6 Luna — Codex** (effort M): Add a GitHub Actions browser smoke check that starts a match and confirms the game loop advances (GitHub Actions).

## Full seat reviews

### Gemini 4 Hydrogen — Antigravity — `gemini-4-hydrogen-high` — 7/10

- Works: Self-contained 2D Canvas battle royale (index.html (`school-html-games/pixel-royale/index.html#L286-L2698`)) with procedural island/house generation (`generateWorld` at line 694), plane drop/parachute steering (`startMatch` at 1478, `deployPlayer` at 1532), bots, storm shrink (`updateZone` at 1436), minimap (`drawMinimap` at 2359), Web Audio SFX, and `window.PR` debug hooks (`2695`). Zero external URLs or missing assets.
- Broken: Dec 27 artifact noted one run timed out at 45s (exact cause unverified locally since execution was skipped); `startMatch` synchronously renders a 2000×2000 terrain canvas, and no CI/automated smoke test exists to verify match completion or bot-stall edge cases. Responsive CSS (`279-283`) exists, but no touch controls are wired.
- Worth finishing: yes — Already a complete offline game; verifying the 45s timeout and adding a quick automated smoke check yields a polished deliverable for minimal effort.
- Dead: no — Original, complete, self-contained game.
- Next step: Add a headless Playwright smoke test (`startMatch`, `deployPlayer`, `PR.killBots()` win check) in GitHub Actions to verify zero timeouts or hangs.
- Effort: S
- Score: 7/10

### Gemini Helium — Antigravity — `gemini-helium-high` — 7/10

- Works: Self-contained 2D Canvas battle royale (index.html (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/pixel-royale/index.html`), 2,726 lines) with zero external URLs and zero missing `$id()` DOM refs (regex-verified). Includes procedural island generation (`generateWorld` at line 694), plane drop, 6-phase storm (`ZONE_PHASES`), 4 bot difficulties with looting/combat/healing AI (`updateBot`), pixel-art icons, Web Audio synth, minimap/Tab map, pause/end modals, and `window.PR` debug hook.
- Broken: `Sound.muted` and `toggleMute()` call `localStorage.getItem`/`setItem` without `try/catch`, which can throw `SecurityError` in strict `file://`/sandboxed contexts. `killEntity` checks `killer && killer.alive`, so post-death kill trades get misattributed as storm kills (`storm: !liveKiller`); `startMatch` clears `hudCache.promptKey` while `updateHud` reads `hudCache.pk`, `damageEntity` checks shield color *after* subtracting shield, and `toastTimer` is unused. Prior Dec 27 timeout at 45s is unverified here (no browser/test run), though synchronous 2000×2000 canvas terrain/tree painting on load and start is a plausible hitch on low-end Chromebooks.
- Worth finishing: yes — already a complete, genuinely playable offline game with strong polish and zero deps; only small bug fixes and timeout confirmation remain.
- Dead: no — original single-file game committed Dec 27 (`952f0262`).
- Next step: Wrap `localStorage` in `try/catch`, fix `killEntity` trade attribution and `hudCache.pk` reset, and add a headless load/play smoke check to investigate the 45s timeout (local edit + GitHub Actions).
- Effort: S
- Score: 7/10

### GPT-6 Luna — Codex — `gpt-6-luna` — 7/10

- Works: The single HTML file contains a complete offline battle-royale loop: match setup, randomized world and loot, bots, keyboard controls, and menu/restart actions (`index.html:1478-1508`, `index.html:2552-2564`, `index.html:2631-2638`).
- Broken: A prior local run timed out at 45 seconds, but that artifact was not re-verified. The code has no CI coverage, so runtime reliability remains unverified.
- Worth finishing: yes — a distinctive, self-contained game with a concrete reliability question to resolve.
- Dead: no — original game logic and ongoing match flow are present.
- Next step: Add a GitHub Actions browser smoke check that starts a match and confirms the game loop advances (GitHub Actions).
- Effort: M
- Score: 7/10

---
*Audited by the free-model council: Gemini 4 Hydrogen (Antigravity), Gemini Helium (Antigravity), GPT-6 Luna (Codex). See `audits/ranked-list.md` for methodology, lane substitutions, and the ranked finish-first list.*
