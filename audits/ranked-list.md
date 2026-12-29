# Council Audit — Ranked: What to Finish First

**Audited:** 2026-12-29 · **Scope:** 23 projects — everything in `all-my-ai-stuff-goes-here` (16) + the 7 attached repos (`office-sim`, `vice-county`, `windows-ps3-minecraft`, `nyxian`, `surface`, `nugget`, `aristois.github.io`)
**Seats:** every project reviewed by 3 valid scoring seats — **Gemini 4 Hydrogen** (Antigravity), **Gemini Helium** (Antigravity), **GPT-6 Luna** (Codex). All free lanes, **$0**.
**Reports:** one per project in [`reports/`](reports/) — this file is the only one you need to read.

---

## TL;DR — pick from these 5

| # | Project | Score | One-line verdict |
|---|---|---|---|
| **1** | **ai-token-center** | **8.3** | Highest daily payoff. Real localhost FinOps dashboard for your whole agent stack; 3 concrete fixes (Antigravity T3 ingestion, cache tokens in daily totals, harden `/api/capy-ledger`) + drop Google Fonts. **M** |
| **2** | **office-sim** | **8.0** | Most complete original game (28 JS modules, 22 minigames, rivals, AI NPCs). Add a boot smoke test + fix the Gemini preset model id. **S** |
| **3** | **school-starwell** | **8.0** | Best game in the school collection (4,194 lines). Strip hosted-editor junk (`inject.js`, `data-page-node-id`, Google Fonts) and move it into its own folder. **S** |
| **4** | **100k** | **7.3** | Flagship tycoon, ~95% done. Fix two input bugs in `js/main.js:183-202`, add Pages URL, archive the v1 duplicate. **S-M** |
| **5** | **school-bloxd-offline** | **7.3** | Biggest 3D game (Three.js voxel Bedwars + parkour + sandbox + bots). Fix the misleading "Same Wi-Fi" copy, extend the existing test runner to all modes. **M** |

---

## Full ranked list (all 23)

Scores = Gemini 4 Hydrogen / Gemini Helium / GPT-6 Luna → average.

| # | Project | Avg | Scores | Verdict | Effort |
|---|---|---|---|---|---|
| 1 | `ai-token-center` | **8.33** | 8 / 9 / 8 | Finish first | M |
| 2 | `office-sim` | **8.00** | 8 / 8 / 8 | Finish first | S |
| 3 | `school-starwell` | **8.00** | 8 / 8 / 8 | Finish first | S |
| 4 | `100k` | **7.33** | 6 / 8 / 8 | Finish — high priority | S-M |
| 5 | `school-bloxd-offline` | **7.33** | 7 / 7 / 8 | Finish — high priority | M |
| 6 | `school-pixel-royale` | **7.00** | 7 / 7 / 7 | Quick win | S |
| 7 | `school-roys-pizzeria-offline` | **6.83** | 8 / 5 / 7.5 | Quick win | S |
| 8 | `school-bitlife-offline` | **6.33** | 6 / 6 / 7 | Quick win | S |
| 9 | `school-geoexplorer-offline` | **6.17** | 4 / 6 / 8.5 | Quick win | S |
| 10 | `vice-county` | **6.00** | 7 / 4 / 7 | Finish — needs scaffold | M |
| 11 | `freesm-funny-modpacks` | **6.00** | 7 / 4 / 7 | Finish — rebuild + CI | S-M |
| 12 | `sunslice` | **6.00** | 4 / 7 / 7 | Already shipped — optional smoke test | S |
| 13 | `school-tetra-io-offline` | **5.83** | 5 / 4 / 8.5 | Polish — optional | S |
| 14 | `school-tic-tac-toe` | **5.33** | 6 / 4 / 6 | Polish — optional | S |
| 15 | `school-html-games-collection` | **5.00** | 7 / 3 / 5 | Cleanup — prune + index | M |
| 16 | `windows-ps3-minecraft` | **4.00** | 5 / 2 / 5 | Park — toolchain mismatch | L-XL |
| 17 | `unstable-smp-mod-links` | **2.00** | 1 / 2 / 3 | Not a project — keep as notes | S |
| 18 | `nyxian` | **1.67** | 2 / 1 / 2 | Dead — upstream fork, README-only change | S |
| 19 | `bot-workstation-autonomous-runs` | **1.00** | 0 / 1 / 2 | Archive — log dump | S |
| 20 | `100k-anarchy-server` | **0.33** | 0 / 1 / 0 | Dead — superseded v1 | S |
| 21 | `surface` | **0.00** | 0 / 0 / 0 | Dead — empty repo | S |
| 22 | `nugget` | **0.00** | 0 / 0 / 0 | Dead — untouched fork | S |
| 23 | `aristois.github.io` | **0.00** | 0 / 0 / 0 | Dead — placeholder fork | S |

---

## 1–5 · Finish first

### 1. ai-token-center — 8.3/10 · M
**Why:** the only project the council unanimously called daily-use infrastructure. It is a real localhost telemetry + FinOps dashboard (SSE, 3D constellation, 4 views, demo fallback on Pages) already wired to your live agent stores.
**Broken:** Antigravity collector reads only `~/.gemini/antigravity-cli` and misses `~/.t3/userdata/providers/antigravity`; `capy-sync.py:72-79` leaves cache tokens out of daily totals; `POST /api/capy-ledger` (`server.py:2282-2292`) has no size cap, schema or Origin check; `index.html:9-11` loads Google Fonts despite "100% private/offline".
**Do next:** fix those three + drop the font links; add a GitHub Actions job that boots `server.py` and curls `/api/dashboard` + `/api/events`.
**Lane:** local edit + GitHub Actions.

### 2. office-sim — 8.0/10 · S
**Why:** 3×8 from the council. 28 JS modules, ~12.7k lines, zero build step, 22 arcade minigames, rival war room, BYOK AI NPCs, versioned saves — the most complete original game audited.
**Broken:** no CI or automated tests; Gemini preset model id `gemini-3.5-flash-lite` in `js/ai.js:23` looks invalid/unverified (Groq free preset is the default and fine); a few unguarded `Ops.hasRes(...)` calls.
**Do next:** GitHub Actions job that runs `node --check` on all `js/*.js` + headless boot of `index.html`; verify/replace the Gemini preset id.
**Lane:** local edit + GitHub Actions.

### 3. school-starwell — 8.0/10 · S
**Why:** 3×8. A 4,194-line gravity-slingshot roguelite with orbit/fling combat, bosses, upgrades, touch joystick and radar — the strongest original game in `school-html-games`.
**Broken:** exported hosted-editor artifacts: dead `<script src="/page/page_comm/inject.js">` (`starwell.html:4`, 404s offline and on Pages), `data-page-node-id` bloat, external Google Fonts (`8-10`) breaking offline play; sits loose as a root HTML file instead of its own folder.
**Do next:** move to `school-html-games/starwell/index.html`, strip the dead script + `pnid` attributes + font links, add a headless smoke check.
**Lane:** local edit + GitHub Actions.

### 4. 100k — 7.3/10 · S-M
**Why:** the flagship: multi-file Canvas tycoon with base defense, A* raiders, Amazon/Prime hardware, walkable bedroom and a 6-step PC install minigame; zero external deps; ~95% complete.
**Broken:** no CI/tests; README omits the live Pages URL; `Escape` closes the Amazon modal but not the PC-install modal (`js/main.js:183-189`); `keys[lower] = true` is set before the input/modal guard (`js/main.js:191-202`); `100k-anarchy-server/` is a superseded duplicate.
**Do next:** fix the two input bugs, add the Pages link to README, archive `100k-anarchy-server/`, add a headless smoke workflow.
**Lane:** local edit + GitHub Actions.

### 5. school-bloxd-offline — 7.3/10 · M
**Why:** the biggest 3D project: Three.js voxel engine with procedural atlas, face-culled chunk mesher, AABB physics, Bedwars, BloxdHop parkour, Sandbox, bot AI and a `~` boss key — plus an existing Playwright test harness.
**Broken:** copy at `index.html:124` / `UI-CONTRACT.md` claims "Same Wi-Fi … rooms appear instantly", but discovery is same-browser `BroadcastChannel` only and WebRTC is manual SDP with `iceServers: []` (`js/lobby.js:67`), so it fails across NATs/school Wi-Fi; BloxdHop, Sandbox and two-tab sync are untested; `.brief/` and empty `art/` left behind.
**Do next:** fix the copy, extend `test/run_real.js` to all modes + two-tab sync, run it in GitHub Actions, delete `.brief/` and `art/`.
**Lane:** local edit + GitHub Actions.

---

## 6–12 · Quick wins

### 6. school-pixel-royale — 7.0/10 · S
Single-file 2D Canvas battle royale (2,726 lines, zero external assets); all three seats say finish. Prior test run timed out at 45s — unresolved. Harden `localStorage` in `Sound.muted`/`toggleMute` with try/catch, fix post-death kill attribution in `killEntity`, add a Playwright smoke (`startMatch` → `deployPlayer` → win) in GitHub Actions.

### 7. school-roys-pizzeria-offline — 6.8/10 · S
Fun 4-station pizzeria loop with 12-day progression. Concrete bug: the `mitts` upgrade is defined and sold (`js/data.js:143,160`) but never read in `engine.js`/`stations.js`. Wire it, add a Day-12 finale banner, add a shift smoke test.

### 8. school-bitlife-offline — 6.3/10 · S
Complete 11-file life sim with a headless `tools/selftest.js` already written — no CI runs it. Add a GitHub Actions workflow running `node tools/selftest.js` + a headless click-through; sync `CONTRACT.md` with the exported engine actions.

### 9. school-geoexplorer-offline — 6.2/10 · S
Zero-dependency GeoGuessr clone with 91 locations, 3 modes, minimap scoring and custom panoramas. Bug: both China locations use `script: 'japanese'` (`js/locations.js:420,425`). Add a `chinese` script set, fix the 90-vs-91 copy, add a round smoke test.

### 10. vice-county — 6.0/10 · M
A substantial 585-line top-down crime game (5 missions, heat, shops, procedural audio, touch D-pad) exists in `src/App.tsx`, but the repo cannot build: no `package.json`/`tsconfig.json`/`index.html`/`src/main.tsx`, imports `@/lib/actors` and `@/lib/i18n` are missing, and `backend/actors.ts:16` is truncated mid-identifier. Add a Vite/React scaffold + `localStorage` adapters, then CI build.

### 11. freesm-funny-modpacks — 6.0/10 · S-M
Solid 634-line Modrinth pack builder + 171-line verifier, but the artifacts are gone: `dist/` and `build/` are gitignored and absent, and FreeSum's instances folder only has "Fabulously Optimized" — the README claims both packs are installed. Run build + verify in GitHub Actions, upload `dist/*.zip` as artifacts, decouple `verify.py` from local deployment, fix the README.

### 12. sunslice — 6.0/10 · S
Already finished and live on GitHub Pages (3,072-line roguelike, 7 relics, boss, bullet-time). Little left to "finish" — add a headless smoke test (run start → wave clear → relic pick → game over) and optional touch controls.

---

## 13–16 · Only if you care

### 13. school-tetra-io-offline — 5.8/10 · S
Clean 7-file TETR.IO-style stacker with SRS + 180° kicks, T-Spin detection, 40L/Blitz/Zen, undo/redo. No touch controls, no tests, one redundant ternary (`js/main.js:683`). Add a Node engine test (7-bag, kicks, T-Spins, 40L, Zen undo) in GitHub Actions.

### 14. school-tic-tac-toe — 5.3/10 · S
Feature-complete 3D Three.js tic-tac-toe with minimax and bloom. Hard-coupled to `../three.min.js` (`index.html:26`) and "Game Vibes" copy / `history.back()`. Leave as-is unless you build a school-games hub — then vendor `three.min.js` and strip the copy.

### 15. school-html-games-collection — 5.0/10 · M
514 MB / 7,283 files, dominated by 421 MB of third-party rips in `bad/` (geometry-web-dash alone is 261 MB), huge Scratch HTML exports, duplicate `100k/` and `sunslice/` copies, and **no root `index.html`**. Prune `bad/` + duplicates, add an arcade hub linking the ~10 playable originals.

### 16. windows-ps3-minecraft — 4.0/10 · L-XL
2.9 GB legacy console Minecraft port with 14 commits of porting work, but CI never built: `.github/workflows/build.yml` installs VS 2019 `VC.v141` while MSBuild is invoked with `/p:PlatformToolset=v110` (projects require `v110` at `Minecraft.Client.vcxproj:235`). Decide if the port is still wanted; if yes fix the toolchain and let GitHub Actions prove a Windows64 build, otherwise park it.

---

## 17–23 · Dead / archive — don't spend time

| # | Project | Avg | Why | Action |
|---|---|---|---|---|
| 17 | `unstable-smp-mod-links` | 2.0 | 51-line static link sheet, not software; link rot unmonitored | Keep as notes or fold best picks into a modpack manifest |
| 18 | `nyxian` | 1.7 | Fork of `emexlab/Nyxian`; your only commit is a README note (`564a9b93`); `LLVM-On-iOS` submodule uninitialized; macOS-only build | Archive unless actively studying `Surface` (check EPSL-1.1) |
| 19 | `bot-workstation-autonomous-runs` | 1.0 | 5.2 MB static log archive of 58 runs, no code; excluded from Pages | Keep as history or move out of repo |
| 20 | `100k-anarchy-server` | 0.3 | Superseded single-file v1 of `100k` | Delete or move to `archive/` |
| 21 | `surface` | 0.0 | Empty repo — single empty commit `ada8d0b`; no Surface files ever committed | Delete (or populate from Nyxian only if spinning it out) |
| 22 | `nugget` | 0.0 | Untouched fork of `leminlimez/Nugget`; only commit blanked README to `herrr` | Archive/delete fork; use upstream |
| 23 | `aristois.github.io` | 0.0 | 2022 placeholder fork, 20-byte `<p>Hello world!</p>` | Delete/unfork |

---

## Lane notes & substitutions (read before trusting a score)

- **Working scoring seats (3/3 per project):** Gemini 4 Hydrogen (`gemini-4-hydrogen-high`) and Gemini Helium (`gemini-helium-high`) on Antigravity's free weekly lane, plus GPT-6 Luna (`gpt-6-luna`, high) on Codex's free account.
- **DeepSeek seat — unavailable, substituted by Gemini Helium.** `opencode/deepseek-v4.1-flash-free` hit `provider.free-limit` mid-batch-A; the Freebuff backup (`deepseek-v4.1-flash-slow`) returned terminal screen noise instead of a review; the other OpenCode free routes failed auth (TokenRouter unauthorized, RunComputer needs a key, OpenRouter free needs cookie auth); Capy subagents queued for a worker slot and then paused for Capy credits. One DeepSeek/OpenCode probe review exists for `unstable-smp-mod-links` only (4/10) and is noted in its report.
- **Particle seat — unavailable.** The Capy provider runs through the local Capy GUI bridge, which serializes one run at a time and this thread holds it (`fetch failed`); Particle-1 free on OpenRouter also requires cookie auth.
- **Muse (email) — no score.** Batch A email sent, no reply within the poll window (`no score (email timeout)`); B–D emails were sent but the polls were cancelled on Stop and no reply was captured. Not counted.
- **Jester (GLM-5.3-Flash via Pi, non-scoring) — Batch A only**, completed, never used for findings/scores.
- **Quorum:** 3 valid numeric scores per project across the three working seats (protocol minimum: 3). Every project has exactly 3 seat scores.
- **Not run locally:** no builds, tests, servers, or browser runs were executed on this machine (per your compute rule). Findings are static code/file verification by the seats + spot-checks by the aggregator; where runtime behavior is unverified, reports say so. Builds/tests belong in GitHub Actions, heavy work in Colab.
- **Lanes used for fixes:** local edit for small source changes, GitHub Actions for tests/builds. No paid models or pools were used.

## Tokens burned

- **≈6.72M tokens** reported by T3 delegate usage across all council runs (input + output): Antigravity **5.73M** (Gemini 4 Hydrogen + Gemini Helium, includes retries/interrupted runs), Codex **0.89M**, OpenCode **0.10M** (failed probe + failed batch A). Pi/Freebuff/Capy report no token usage.
- **Cost: $0** — free lanes only.
- Raw seat outputs and usage ledger: `~/.capy/work/council-audit/results/` and `~/.capy/work/council-audit/logs/token_ledger.json`.
