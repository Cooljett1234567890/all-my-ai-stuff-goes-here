# Council audit — GeoExplorer Offline

- **Project id:** `school-geoexplorer-offline` · **Repo:** `all-my-ai-stuff-goes-here` · **Path:** `/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/geoexplorer-offline`
- **Snapshot:** Size: 560K; files counted: 10 · Git: branch `main`, commits: 7, last: a985d83|2026-12-27|Cooljett1234567890|Merge remote main into main · Top level: css/ (32K), custom_locations/ (8.0K), index.html (17.7K), js/ (500K) · Entry/build files present: index.html · CI workflows: none found
- **Verdict:** **FINISH — quick win** — council average **6.17/10** across 3 valid scoring seats

## Score table

| Seat | Model (reported) | Score | Worth finishing | Dead | Effort |
|---|---|---|---|---|---|
| Gemini 4 Hydrogen — Antigravity | `gemini-4-hydrogen-high` | **4/10** | maybe | no | S |
| Gemini Helium — Antigravity | `gemini-helium-high` | **6/10** | yes | no | S |
| GPT-6 Luna — Codex | `gpt-6-luna` | **8.5/10** | yes | no | M |

**Consensus:** average **6.17/10** · worth-finishing votes: **yes 2 / maybe 1 / no 0** · dead votes: **0/3**

## What works
- **Gemini 4 Hydrogen — Antigravity:** Zero-dependency `file://` geography guesser with Classic, Streak (world/region/country pools), and 60s Blitz modes (js/main.js:274-410 (`school-html-games/geoexplorer-offline/js/main.js#L274-L410`)), interactive minimap with Haversine scoring and geodesic reveal (js/minimap.js:35-95 (`school-html-games/geoexplorer-offline/js/minimap.js#L35-L95`)), custom `lat_lng_title` panorama loader (js/main.js:686-750 (`school-html-games/geoexplorer-offline/js/main.js#L686-L750`)), and `~` boss sheet (index.html:212-279 (`school-html-games/geoexplorer-offline/index.html#L212-L279`)).
- **Gemini Helium — Antigravity:** Clean offline `file://` layout with all 7 scripts present, zero external URLs/`fetch`/ES modules, all static DOM IDs resolved (`swiss-alps` at `js/main.js:167,337` exists in `js/locations.js`), 91 unique location entries with 91 coordinate pairs in `js/locations.js`, Natural Earth 110m compact outlines in `js/worlddata.js`, procedural panorama hooks (`drawLandmark` at `js/panorama.js:4210,4649`), and local custom-panorama upload support (`custom_locations/README.md`).
- **GPT-6 Luna — Codex:** Code initializes classic, streak, blitz and custom modes with separate location pools and game state (main.js:346–407 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/geoexplorer-offline/js/main.js:346`)). The UI wires view controls, map guessing and replay actions (main.js:940–963 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/geoexplorer-offline/js/main.js:940`)).

## What's broken
- **Gemini 4 Hydrogen — Antigravity:** Minor copy mismatch (index.html:117 (`school-html-games/geoexplorer-offline/index.html#L117`) says `91 LOCATIONS` vs `90 curated` in js/locations.js:3 (`school-html-games/geoexplorer-offline/js/locations.js#L3`); file has 91 entries), and `js/panorama.js` (209.9 KB; sampled only at lines 1–130 and 4495–4555) plus custom image loading are completely unverified by automated tests or visual inspection.
- **Gemini Helium — Antigravity:** Both China locations (`china-shanghai` at `js/locations.js:420` and `china-greatwall` at `js/locations.js:425`) set `script: 'japanese'`, which maps to Japanese signage text (`国道 1号`, `渋谷` at `js/locations.js:86`). `custom_locations/custom.js:20` ships empty (`[]`), and `js/panorama.js` (209.9K) was only sampled per inspection rules, so biome/landmark visual quality and exact scoring/projection behavior are unverified. No automated tests or CI.
- **GPT-6 Luna — Codex:** No CI workflow is listed, so its prior browser smoke result and the documented custom-file flow remain unverified. The custom-location README says folder registration requires editing `custom.js` (custom_locations/README.md:37–50 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/geoexplorer-offline/custom_locations/README.md:37`)).

## Worth finishing / dead?
- **Gemini 4 Hydrogen — Antigravity:** Worth finishing — maybe — gameplay and custom mode are already wired, so remaining work is mostly testing and verifying procedural scene quality. · Dead — no — 560 KB complete game with 91 locations, 3 modes, and custom-image support.
- **Gemini Helium — Antigravity:** Worth finishing — yes — unique zero-dependency procedural GeoGuessr clone with real world-map geometry; fixing script/clue accuracy gives immediate payoff. · Dead — no — substantial custom implementation with 91 curated entries and prior Dec 27 smoke test (3 canvases, no exceptions).
- **GPT-6 Luna — Codex:** Worth finishing — yes — multiple modes, panorama/map interaction and custom sets give it strong replay and learning value. · Dead — no — it has original game modules, local location data and custom-location support.

## Recommended next step

Add a `chinese` script/clue set and point `china-shanghai` / `china-greatwall` (`js/locations.js:420,425`) at it; fix the 90-vs-91 location copy; add a Playwright round smoke test. **Lane: local edit + GitHub Actions · Effort: S.**

**Seat next steps:**
- **Gemini 4 Hydrogen — Antigravity** (effort S): Add a headless Playwright test covering Classic/Streak/Blitz guesses and custom panorama loading in CI (GitHub Actions).
- **Gemini Helium — Antigravity** (effort S): Add a `chinese` script entry in `js/locations.js` and update `china-shanghai`/`china-greatwall` (`js/locations.js:420,425`) plus audit other region overrides for clue accuracy — local edit.
- **GPT-6 Luna — Codex** (effort M): Add a GitHub Actions smoke check for starting a round, submitting a guess and loading a custom set (GitHub Actions).

## Full seat reviews

### Gemini 4 Hydrogen — Antigravity — `gemini-4-hydrogen-high` — 4/10

- Works: Zero-dependency `file://` geography guesser with Classic, Streak (world/region/country pools), and 60s Blitz modes (js/main.js:274-410 (`school-html-games/geoexplorer-offline/js/main.js#L274-L410`)), interactive minimap with Haversine scoring and geodesic reveal (js/minimap.js:35-95 (`school-html-games/geoexplorer-offline/js/minimap.js#L35-L95`)), custom `lat_lng_title` panorama loader (js/main.js:686-750 (`school-html-games/geoexplorer-offline/js/main.js#L686-L750`)), and `~` boss sheet (index.html:212-279 (`school-html-games/geoexplorer-offline/index.html#L212-L279`)).
- Broken: Minor copy mismatch (index.html:117 (`school-html-games/geoexplorer-offline/index.html#L117`) says `91 LOCATIONS` vs `90 curated` in js/locations.js:3 (`school-html-games/geoexplorer-offline/js/locations.js#L3`); file has 91 entries), and `js/panorama.js` (209.9 KB; sampled only at lines 1–130 and 4495–4555) plus custom image loading are completely unverified by automated tests or visual inspection.
- Worth finishing: maybe — gameplay and custom mode are already wired, so remaining work is mostly testing and verifying procedural scene quality.
- Dead: no — 560 KB complete game with 91 locations, 3 modes, and custom-image support.
- Next step: Add a headless Playwright test covering Classic/Streak/Blitz guesses and custom panorama loading in CI (GitHub Actions).
- Effort: S
- Score: 4/10

### Gemini Helium — Antigravity — `gemini-helium-high` — 6/10

- Works: Clean offline `file://` layout with all 7 scripts present, zero external URLs/`fetch`/ES modules, all static DOM IDs resolved (`swiss-alps` at `js/main.js:167,337` exists in `js/locations.js`), 91 unique location entries with 91 coordinate pairs in `js/locations.js`, Natural Earth 110m compact outlines in `js/worlddata.js`, procedural panorama hooks (`drawLandmark` at `js/panorama.js:4210,4649`), and local custom-panorama upload support (`custom_locations/README.md`).
- Broken: Both China locations (`china-shanghai` at `js/locations.js:420` and `china-greatwall` at `js/locations.js:425`) set `script: 'japanese'`, which maps to Japanese signage text (`国道 1号`, `渋谷` at `js/locations.js:86`). `custom_locations/custom.js:20` ships empty (`[]`), and `js/panorama.js` (209.9K) was only sampled per inspection rules, so biome/landmark visual quality and exact scoring/projection behavior are unverified. No automated tests or CI.
- Worth finishing: yes — unique zero-dependency procedural GeoGuessr clone with real world-map geometry; fixing script/clue accuracy gives immediate payoff.
- Dead: no — substantial custom implementation with 91 curated entries and prior Dec 27 smoke test (3 canvases, no exceptions).
- Next step: Add a `chinese` script entry in `js/locations.js` and update `china-shanghai`/`china-greatwall` (`js/locations.js:420,425`) plus audit other region overrides for clue accuracy — local edit.
- Effort: S
- Score: 6/10

### GPT-6 Luna — Codex — `gpt-6-luna` — 8.5/10

- Works: Code initializes classic, streak, blitz and custom modes with separate location pools and game state (main.js:346–407 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/geoexplorer-offline/js/main.js:346`)). The UI wires view controls, map guessing and replay actions (main.js:940–963 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/geoexplorer-offline/js/main.js:940`)).
- Broken: No CI workflow is listed, so its prior browser smoke result and the documented custom-file flow remain unverified. The custom-location README says folder registration requires editing `custom.js` (custom_locations/README.md:37–50 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/geoexplorer-offline/custom_locations/README.md:37`)).
- Worth finishing: yes — multiple modes, panorama/map interaction and custom sets give it strong replay and learning value.
- Dead: no — it has original game modules, local location data and custom-location support.
- Next step: Add a GitHub Actions smoke check for starting a round, submitting a guess and loading a custom set (GitHub Actions).
- Effort: M
- Score: 8.5/10

---
*Audited by the free-model council: Gemini 4 Hydrogen (Antigravity), Gemini Helium (Antigravity), GPT-6 Luna (Codex). See `audits/ranked-list.md` for methodology, lane substitutions, and the ranked finish-first list.*
