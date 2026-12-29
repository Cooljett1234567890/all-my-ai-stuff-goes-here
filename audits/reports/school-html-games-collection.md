# Council audit — school-html-games collection (root, vendored games, bad/, duplicates)

- **Project id:** `school-html-games-collection` · **Repo:** `all-my-ai-stuff-goes-here` · **Path:** `/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games`
- **Snapshot:** Size: 514M; files counted: 6000+ (capped) · Git: branch `main`, commits: 7, last: a985d83|2026-12-27|Cooljett1234567890|Merge remote main into main · Top level: 100k/ (268K), 2048-master/ (672K), Getting Over It v1.html (33.9M), Paper Minecraft v11.html (5.8M), Terraria (Stamped) v0.html (34.6M), bad/ (421M), bitlife-offline/ (492K), bloxd-offline/ (1.1M), cookieclicker-gh-pages/ (15M), geoexplorer-offline/ (560K), pixel-royale/ (116K), roys-pizzeria-offline/ (188K), starwell.html (176.9K), sunslice/ (116K), tetra-io-offline/ (140K), three.min.js (702.7K), tic-tac-toe/ (48K) · CI workflows: none found
- **Verdict:** **CLEANUP — prune + index** — council average **5.0/10** across 3 valid scoring seats

## Score table

| Seat | Model (reported) | Score | Worth finishing | Dead | Effort |
|---|---|---|---|---|---|
| Gemini 4 Hydrogen — Antigravity | `gemini-4-hydrogen-high` | **7/10** | yes | no | M |
| Gemini Helium — Antigravity | `gemini-helium-high` | **3/10** | maybe | no | M |
| GPT-6 Luna — Codex | `gpt-6-luna` | **5/10** | maybe | no | M |

**Consensus:** average **5.0/10** · worth-finishing votes: **yes 1 / maybe 2 / no 0** · dead votes: **0/3**

## What works
- **Gemini 4 Hydrogen — Antigravity:** Aggregates original and offline-adapted browser games (`pixel-royale/`, `tic-tac-toe/`, `starwell.html`, `bitlife-offline/`, `bloxd-offline/`, `geoexplorer-offline/`, `roys-pizzeria-offline/`, `tetra-io-offline/`, `sunslice/`, `100k/`) plus shared `three.min.js` (school-html-games (`school-html-games`)).
- **Gemini Helium — Antigravity:** Houses Jett's working single-file games (`starwell.html`, `pixel-royale/`, `tic-tac-toe/`), five offline-port subprojects (`bitlife-offline/`, `bloxd-offline/`, `geoexplorer-offline/`, `roys-pizzeria-offline/`, `tetra-io-offline/` — not individually audited), and shared `three.min.js`.
- **GPT-6 Luna — Codex:** The collection holds several standalone games alongside a large `bad/` area of third-party bundles; the dossier also reports duplicate `100k/` copies and a duplicate `sunslice/` copy.

## What's broken
- **Gemini 4 Hydrogen — Antigravity:** Bloated to 514 MB primarily by 421 MB of third-party dumps in `bad/` (e.g., `geometry-web-dash-demo-main/` 261 MB, `Offline-Flash-Games-master/` 74 MB) and multi-tens-of-MB HTMLs; `100k/` is an exact duplicate of top-level `100k/` and `sunslice/` duplicates top-level `sunslice/` (missing `README.md`); no `school-html-games/index.html` landing page exists.
- **Gemini Helium — Antigravity:** All 7,283 files (514M working tree, 428M `.git`) are tracked in git, dominated by `bad/` (421M / 6,691 files of third-party/ripped games, led by `geometry-web-dash-demo-main` at 261M / 6,044 files), huge Scratch HTML exports (`Terraria (Stamped) v0.html` 34.6M, `Getting Over It v1.html` 33.9M, `Paper Minecraft v11.html` 5.8M), and vendored `cookieclicker-gh-pages/` (15M) + `2048-master/` (672K). Verified exact duplicates via `diff -rq`: `school-html-games/100k/` matches root `100k/`, and `school-html-games/sunslice/` matches root `sunslice/` minus `README.md`; there is no `school-html-games/index.html`, and `_config.yml` only excludes `bot-workstation-autonomous-runs` (so GitHub Pages attempts to ship the full 514M dump). Root `README.md` is a 3-line placeholder.
- **GPT-6 Luna — Codex:** There is no collection landing page, so the root offers no curated entry point. At roughly 514 MB and 6,000+ files, it is dominated by bundled assets and third-party content.

## Worth finishing / dead?
- **Gemini 4 Hydrogen — Antigravity:** Worth finishing — yes — Pruning `bad/` and root duplicates and adding a lightweight arcade `index.html` makes the entire collection fast, clean, and GitHub Pages-ready. · Dead — no — Active collection (`952f026`), though `bad/` is dead third-party bloat.
- **Gemini Helium — Antigravity:** Worth finishing — maybe — pruning duplicates/third-party rips and adding an `index.html` launcher improves the repo and Pages viability, but the collection as a whole is mostly bloat rather than original work to finish. · Dead — no — contains active games worth keeping, though `bad/`, duplicates, and vendored rips are dead weight.
- **GPT-6 Luna — Codex:** Worth finishing — maybe — a small curated index would make the original games easier to find, but broad cleanup has a poor payoff-to-effort ratio. · Dead — no — it still contains usable games, though much of the bulk is vendored or duplicated.

## Recommended next step

Prune `bad/` (421MB of third-party rips) and the duplicate `100k/` + `sunslice/` copies, then add a `school-html-games/index.html` arcade hub linking the verified originals (100k, sunslice, starwell, pixel-royale, bloxd, bitlife, geoexplorer, roys-pizzeria, tetra-io, tic-tac-toe). **Lane: local edit · Effort: M.**

**Seat next steps:**
- **Gemini 4 Hydrogen — Antigravity** (effort M): Local edit to delete `bad/` and deduplicate `100k/` and `sunslice/`, then build `school-html-games/index.html` linking the verified playable games.
- **Gemini Helium — Antigravity** (effort M): Remove duplicate `school-html-games/100k` and `school-html-games/sunslice`, exclude or purge `bad/` and third-party rips from Pages/git, and add a minimal `school-html-games/index.html` launcher linking Jett's games (local edit + GitHub Actions for Pages deploy check).
- **GPT-6 Luna — Codex** (effort M): Add a root landing page linking the intended playable games (local edit).

## Full seat reviews

### Gemini 4 Hydrogen — Antigravity — `gemini-4-hydrogen-high` — 7/10

- Works: Aggregates original and offline-adapted browser games (`pixel-royale/`, `tic-tac-toe/`, `starwell.html`, `bitlife-offline/`, `bloxd-offline/`, `geoexplorer-offline/`, `roys-pizzeria-offline/`, `tetra-io-offline/`, `sunslice/`, `100k/`) plus shared `three.min.js` (school-html-games (`school-html-games`)).
- Broken: Bloated to 514 MB primarily by 421 MB of third-party dumps in `bad/` (e.g., `geometry-web-dash-demo-main/` 261 MB, `Offline-Flash-Games-master/` 74 MB) and multi-tens-of-MB HTMLs; `100k/` is an exact duplicate of top-level `100k/` and `sunslice/` duplicates top-level `sunslice/` (missing `README.md`); no `school-html-games/index.html` landing page exists.
- Worth finishing: yes — Pruning `bad/` and root duplicates and adding a lightweight arcade `index.html` makes the entire collection fast, clean, and GitHub Pages-ready.
- Dead: no — Active collection (`952f026`), though `bad/` is dead third-party bloat.
- Next step: Local edit to delete `bad/` and deduplicate `100k/` and `sunslice/`, then build `school-html-games/index.html` linking the verified playable games.
- Effort: M
- Score: 7/10

### Gemini Helium — Antigravity — `gemini-helium-high` — 3/10

- Works: Houses Jett's working single-file games (`starwell.html`, `pixel-royale/`, `tic-tac-toe/`), five offline-port subprojects (`bitlife-offline/`, `bloxd-offline/`, `geoexplorer-offline/`, `roys-pizzeria-offline/`, `tetra-io-offline/` — not individually audited), and shared `three.min.js`.
- Broken: All 7,283 files (514M working tree, 428M `.git`) are tracked in git, dominated by `bad/` (421M / 6,691 files of third-party/ripped games, led by `geometry-web-dash-demo-main` at 261M / 6,044 files), huge Scratch HTML exports (`Terraria (Stamped) v0.html` 34.6M, `Getting Over It v1.html` 33.9M, `Paper Minecraft v11.html` 5.8M), and vendored `cookieclicker-gh-pages/` (15M) + `2048-master/` (672K). Verified exact duplicates via `diff -rq`: `school-html-games/100k/` matches root `100k/`, and `school-html-games/sunslice/` matches root `sunslice/` minus `README.md`; there is no `school-html-games/index.html`, and `_config.yml` only excludes `bot-workstation-autonomous-runs` (so GitHub Pages attempts to ship the full 514M dump). Root `README.md` is a 3-line placeholder.
- Worth finishing: maybe — pruning duplicates/third-party rips and adding an `index.html` launcher improves the repo and Pages viability, but the collection as a whole is mostly bloat rather than original work to finish.
- Dead: no — contains active games worth keeping, though `bad/`, duplicates, and vendored rips are dead weight.
- Next step: Remove duplicate `school-html-games/100k` and `school-html-games/sunslice`, exclude or purge `bad/` and third-party rips from Pages/git, and add a minimal `school-html-games/index.html` launcher linking Jett's games (local edit + GitHub Actions for Pages deploy check).
- Effort: M
- Score: 3/10

### GPT-6 Luna — Codex — `gpt-6-luna` — 5/10

- Works: The collection holds several standalone games alongside a large `bad/` area of third-party bundles; the dossier also reports duplicate `100k/` copies and a duplicate `sunslice/` copy.
- Broken: There is no collection landing page, so the root offers no curated entry point. At roughly 514 MB and 6,000+ files, it is dominated by bundled assets and third-party content.
- Worth finishing: maybe — a small curated index would make the original games easier to find, but broad cleanup has a poor payoff-to-effort ratio.
- Dead: no — it still contains usable games, though much of the bulk is vendored or duplicated.
- Next step: Add a root landing page linking the intended playable games (local edit).
- Effort: M
- Score: 5/10

---
*Audited by the free-model council: Gemini 4 Hydrogen (Antigravity), Gemini Helium (Antigravity), GPT-6 Luna (Codex). See `audits/ranked-list.md` for methodology, lane substitutions, and the ranked finish-first list.*
