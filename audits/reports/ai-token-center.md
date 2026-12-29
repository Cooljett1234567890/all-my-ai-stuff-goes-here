# Council audit — AI Token Center

- **Project id:** `ai-token-center` · **Repo:** `all-my-ai-stuff-goes-here` · **Path:** `/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center`
- **Snapshot:** Size: 1.3M; files counted: 29 · Git: branch `main`, commits: 7, last: a985d83|2026-12-27|Cooljett1234567890|Merge remote main into main · Top level: .env.example (158B), .gitignore (70B), README.md (2.1K), capy-sync.py (6.4K), index.html (41.7K), server.py (90.2K), static/ (1.2M) · Entry/build files present: index.html, server.py, capy-sync.py · CI workflows: none found
- **Verdict:** **FINISH FIRST — top priority** — council average **8.33/10** across 3 valid scoring seats

## Score table

| Seat | Model (reported) | Score | Worth finishing | Dead | Effort |
|---|---|---|---|---|---|
| Gemini 4 Hydrogen — Antigravity | `gemini-4-hydrogen-high` | **8/10** | yes | no | M |
| Gemini Helium — Antigravity | `gemini-helium-high` | **9/10** | yes | no | M |
| GPT-6 Luna — Codex | `gpt-6-luna` | **8/10** | yes | no | M |

**Consensus:** average **8.33/10** · worth-finishing votes: **yes 3 / maybe 0 / no 0** · dead votes: **0/3**

## What works
- **Gemini 4 Hydrogen — Antigravity:** Localhost-only telemetry server (`127.0.0.1:4747` at server.py:2325 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/server.py:2325`)) with SSE streaming (server.py:2236-2263 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/server.py:2236-2263`)), vendored Three.js 3D constellation (`static/vendor/three.module.min.js`), 4 dashboard views, `⌘K` command palette, and GitHub Pages synthetic demo fallback (app.js:2828-2833 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/static/app.js:2828-2833`)).
- **Gemini Helium — Antigravity:** Real local telemetry stack — `server.py` binds strictly to `127.0.0.1` (server.py:2325 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/server.py:2325`)), guards static serving with `is_relative_to(static_root)` (server.py:2202 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/server.py:2202`)), streams SSE (`/api/stream`), and points to 6 local data sources that all exist on this machine (plus `~/.config/systemd/user/capy-sync.timer` for `capy-sync.py`). Vendored Three.js (691KB) and 16 SVG logos are present, with automatic synthetic demo fallback via `demo-data.json` off localhost (app.js:2341,2825 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/static/app.js:2825`)). No hardcoded secret patterns matched.
- **GPT-6 Luna — Codex:** The local server binds to `127.0.0.1` and exposes dashboard and SSE endpoints; the frontend clearly switches GitHub Pages to synthetic demo telemetry (`server.py:2229-2231,2325`; `static/app.js:2333-2390,2824-2838`).

## What's broken
- **Gemini 4 Hydrogen — Antigravity:** Antigravity collector only reads `~/.gemini/antigravity-cli` (server.py:20-22 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/server.py:20-22`)) and misses `~/.t3/userdata/providers/antigravity/` sessions; capy-sync.py:72-73 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/capy-sync.py:72-73`) omits cache tokens in `daily` totals while `POST /api/capy-ledger` (server.py:2284-2292 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/server.py:2284-2292`)) lacks schema validation; index.html:9-11 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/index.html:9-11`) pulls external Google Fonts despite claiming zero external telemetry (README.md:20 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/README.md:20`)).
- **Gemini Helium — Antigravity:** `POST /api/capy-ledger` (server.py:2282-2292 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/server.py:2282`)) lacks a `Content-Length` cap, `ValueError` guard, schema validation, and Origin/CSRF check, letting any local page overwrite `capy_usage.json` or fault the handler. `index.html:9-11` fetches Google Fonts externally, weakening the README's "100% Private Localhost" framing (README.md:16 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/README.md:16`)). No CI/tests, and the `capy-sync` systemd unit files aren't checked in; `server.py:121-2179` and `scene3d.js`/`charts.js` were not read in full (unverified).
- **GPT-6 Luna — Codex:** The advertised live multi-provider fleet depends on the local backend and its data sources; GitHub Pages intentionally shows generated example data, not live telemetry (`README.md:3-5,20-32`; `static/app.js:2824-2838`).

## Worth finishing / dead?
- **Gemini 4 Hydrogen — Antigravity:** Worth finishing — yes — high daily utility across Jett's multi-provider agent stack, and the remaining accuracy/offline fixes are straightforward. · Dead — no — actively used (`capy_usage.json` updated Dec 29) and well-built.
- **Gemini Helium — Antigravity:** Worth finishing — yes — highest real-world utility in this batch and already wired to Jett's live agent stores. · Dead — no — actively used infrastructure (`capy-sync.timer` installed, all 6 local sources exist).
- **GPT-6 Luna — Codex:** Worth finishing — yes — the local dashboard has substantial UI and backend work, and the demo/live split is already explicit. · Dead — no — it has distinct backend, frontend, and demo functionality.

## Recommended next step

Fix the three real gaps in one pass: ingest T3 Antigravity sessions (`~/.t3/userdata/providers/antigravity`) in `server.py`, include cache tokens in `capy-sync.py` daily totals, and harden `POST /api/capy-ledger` (Content-Length cap, JSON validation, Origin check). Drop the Google Fonts `<link>`s in `index.html:9-11` so it is truly offline. Add a GitHub Actions job that boots `server.py` and curls `/api/dashboard` + `/api/events`. **Lane: local edit + GitHub Actions · Effort: M.**

**Seat next steps:**
- **Gemini 4 Hydrogen — Antigravity** (effort M): Add T3 Antigravity session ingestion in `server.py`, fix `capy-sync.py` daily cache accounting, and remove external Google Fonts (local edit + GitHub Actions Python/JS checks).
- **Gemini Helium — Antigravity** (effort M): Harden `POST /api/capy-ledger` in server.py:2280-2292 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/server.py:2280`) (size limit, JSON schema check, Origin validation) and add a minimal pytest/CI check for API endpoints and path traversal (local edit + GitHub Actions).
- **GPT-6 Luna — Codex** (effort M): Add GitHub Actions checks for server startup, dashboard JSON, and static demo data.

## Full seat reviews

### Gemini 4 Hydrogen — Antigravity — `gemini-4-hydrogen-high` — 8/10

- Works: Localhost-only telemetry server (`127.0.0.1:4747` at server.py:2325 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/server.py:2325`)) with SSE streaming (server.py:2236-2263 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/server.py:2236-2263`)), vendored Three.js 3D constellation (`static/vendor/three.module.min.js`), 4 dashboard views, `⌘K` command palette, and GitHub Pages synthetic demo fallback (app.js:2828-2833 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/static/app.js:2828-2833`)).
- Broken: Antigravity collector only reads `~/.gemini/antigravity-cli` (server.py:20-22 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/server.py:20-22`)) and misses `~/.t3/userdata/providers/antigravity/` sessions; capy-sync.py:72-73 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/capy-sync.py:72-73`) omits cache tokens in `daily` totals while `POST /api/capy-ledger` (server.py:2284-2292 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/server.py:2284-2292`)) lacks schema validation; index.html:9-11 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/index.html:9-11`) pulls external Google Fonts despite claiming zero external telemetry (README.md:20 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/README.md:20`)).
- Worth finishing: yes — high daily utility across Jett's multi-provider agent stack, and the remaining accuracy/offline fixes are straightforward.
- Dead: no — actively used (`capy_usage.json` updated Dec 29) and well-built.
- Next step: Add T3 Antigravity session ingestion in `server.py`, fix `capy-sync.py` daily cache accounting, and remove external Google Fonts (local edit + GitHub Actions Python/JS checks).
- Effort: M
- Score: 8/10

### Gemini Helium — Antigravity — `gemini-helium-high` — 9/10

- Works: Real local telemetry stack — `server.py` binds strictly to `127.0.0.1` (server.py:2325 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/server.py:2325`)), guards static serving with `is_relative_to(static_root)` (server.py:2202 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/server.py:2202`)), streams SSE (`/api/stream`), and points to 6 local data sources that all exist on this machine (plus `~/.config/systemd/user/capy-sync.timer` for `capy-sync.py`). Vendored Three.js (691KB) and 16 SVG logos are present, with automatic synthetic demo fallback via `demo-data.json` off localhost (app.js:2341,2825 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/static/app.js:2825`)). No hardcoded secret patterns matched.
- Broken: `POST /api/capy-ledger` (server.py:2282-2292 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/server.py:2282`)) lacks a `Content-Length` cap, `ValueError` guard, schema validation, and Origin/CSRF check, letting any local page overwrite `capy_usage.json` or fault the handler. `index.html:9-11` fetches Google Fonts externally, weakening the README's "100% Private Localhost" framing (README.md:16 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/README.md:16`)). No CI/tests, and the `capy-sync` systemd unit files aren't checked in; `server.py:121-2179` and `scene3d.js`/`charts.js` were not read in full (unverified).
- Worth finishing: yes — highest real-world utility in this batch and already wired to Jett's live agent stores.
- Dead: no — actively used infrastructure (`capy-sync.timer` installed, all 6 local sources exist).
- Next step: Harden `POST /api/capy-ledger` in server.py:2280-2292 (`/home/jett/Projects/all-my-ai-stuff-goes-here/ai-token-center/server.py:2280`) (size limit, JSON schema check, Origin validation) and add a minimal pytest/CI check for API endpoints and path traversal (local edit + GitHub Actions).
- Effort: M
- Score: 9/10

### GPT-6 Luna — Codex — `gpt-6-luna` — 8/10

- Works: The local server binds to `127.0.0.1` and exposes dashboard and SSE endpoints; the frontend clearly switches GitHub Pages to synthetic demo telemetry (`server.py:2229-2231,2325`; `static/app.js:2333-2390,2824-2838`).
- Broken: The advertised live multi-provider fleet depends on the local backend and its data sources; GitHub Pages intentionally shows generated example data, not live telemetry (`README.md:3-5,20-32`; `static/app.js:2824-2838`).
- Worth finishing: yes — the local dashboard has substantial UI and backend work, and the demo/live split is already explicit.
- Dead: no — it has distinct backend, frontend, and demo functionality.
- Next step: Add GitHub Actions checks for server startup, dashboard JSON, and static demo data.
- Effort: M
- Score: 8/10

---
*Audited by the free-model council: Gemini 4 Hydrogen (Antigravity), Gemini Helium (Antigravity), GPT-6 Luna (Codex). See `audits/ranked-list.md` for methodology, lane substitutions, and the ranked finish-first list.*
