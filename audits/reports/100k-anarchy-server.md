# Council audit — 100K — Anarchy Server Tycoon (single-file v1)

- **Project id:** `100k-anarchy-server` · **Repo:** `all-my-ai-stuff-goes-here` · **Path:** `/home/jett/Projects/all-my-ai-stuff-goes-here/100k-anarchy-server`
- **Snapshot:** Size: 80K; files counted: 2 · Git: branch `main`, commits: 7, last: a985d83|2026-12-27|Cooljett1234567890|Merge remote main into main · Top level: README.md (1.8K), index.html (75.0K) · Entry/build files present: index.html · CI workflows: none found
- **Verdict:** **DEAD — superseded v1** — council average **0.33/10** across 3 valid scoring seats

## Score table

| Seat | Model (reported) | Score | Worth finishing | Dead | Effort |
|---|---|---|---|---|---|
| Gemini 4 Hydrogen — Antigravity | `gemini-4-hydrogen-high` | **0/10** | no | yes | S |
| Gemini Helium — Antigravity | `gemini-helium-high` | **1/10** | no | yes | S |
| GPT-6 Luna — Codex | `gpt-6-luna` | **0/10** | no | yes | S |

**Consensus:** average **0.33/10** · worth-finishing votes: **yes 0 / maybe 0 / no 3** · dead votes: **3/3**

## What works
- **Gemini 4 Hydrogen — Antigravity:** Self-contained 1,992-line single-file v1 prototype (index.html:1-1992 (`/home/jett/Projects/all-my-ai-stuff-goes-here/100k-anarchy-server/index.html:1-1992`)) with base building, raider waves, hardware upgrades, crew, and localStorage saves.
- **Gemini Helium — Antigravity:** Self-contained 75KB single-file HTML game (1992 lines) with zero external URLs, base-building loop, A* pathfinding, crew, save/load, and `requestAnimationFrame` loop (index.html:1880-1992 (`/home/jett/Projects/all-my-ai-stuff-goes-here/100k-anarchy-server/index.html:1880`)).
- **GPT-6 Luna — Codex:** The single HTML file contains a complete Canvas game with base building, raiders, economy, and UI handlers (`index.html:251-275,334-375,1775-1812`).

## What's broken
- **Gemini 4 Hydrogen — Antigravity:** Missing the entire walkable bedroom, `amazon.local` deliveries, PC install minigame, and audio present in `100k/`, and lacks CI/tests.
- **Gemini Helium — Antigravity:** Superseded by `100k/` — lacks Web Audio, walkable bedroom, Amazon/Prime ordering, and PC install minigame (confirmed absent via search). Minor duplicate `font-size` declaration in CSS (index.html:117 (`/home/jett/Projects/all-my-ai-stuff-goes-here/100k-anarchy-server/index.html:117`)), no tests/CI, and duplicates `100k/` in the same repo.
- **GPT-6 Luna — Codex:** Its README describes the narrower base-building loop, while the newer `100k` also includes walkable-room upgrades and a hardware-install minigame (`README.md:3-37`; `../100k/README.md:3-13,25-30`).

## Worth finishing / dead?
- **Gemini 4 Hydrogen — Antigravity:** Worth finishing — no — completely superseded by `100k/` in the same repository. · Dead — yes — obsolete v1 duplicate superseded by `100k/`.
- **Gemini Helium — Antigravity:** Worth finishing — no — `100k/` already replaces it with substantially more depth. · Dead — yes — superseded single-file v1 duplicate kept alongside v2.
- **GPT-6 Luna — Codex:** Worth finishing — no — effort spent here duplicates the newer version. · Dead — yes — this is the superseded single-file version of `100k`.

## Recommended next step

Delete or move under `archive/` with a one-line 'superseded by ../100k' note. **Lane: local edit · Effort: S.**

**Seat next steps:**
- **Gemini 4 Hydrogen — Antigravity** (effort S): Delete `100k-anarchy-server/` (or archive it) after confirming `100k/` is linked in the repo root (local edit).
- **Gemini Helium — Antigravity** (effort S): Archive or remove `100k-anarchy-server/` (or mark it explicitly as legacy v1 in the repo root README) so effort stays on `100k/` (local edit).
- **GPT-6 Luna — Codex** (effort S): None; keep `100k` as the one to finish.

## Full seat reviews

### Gemini 4 Hydrogen — Antigravity — `gemini-4-hydrogen-high` — 0/10

- Works: Self-contained 1,992-line single-file v1 prototype (index.html:1-1992 (`/home/jett/Projects/all-my-ai-stuff-goes-here/100k-anarchy-server/index.html:1-1992`)) with base building, raider waves, hardware upgrades, crew, and localStorage saves.
- Broken: Missing the entire walkable bedroom, `amazon.local` deliveries, PC install minigame, and audio present in `100k/`, and lacks CI/tests.
- Worth finishing: no — completely superseded by `100k/` in the same repository.
- Dead: yes — obsolete v1 duplicate superseded by `100k/`.
- Next step: Delete `100k-anarchy-server/` (or archive it) after confirming `100k/` is linked in the repo root (local edit).
- Effort: S
- Score: 0/10

### Gemini Helium — Antigravity — `gemini-helium-high` — 1/10

- Works: Self-contained 75KB single-file HTML game (1992 lines) with zero external URLs, base-building loop, A* pathfinding, crew, save/load, and `requestAnimationFrame` loop (index.html:1880-1992 (`/home/jett/Projects/all-my-ai-stuff-goes-here/100k-anarchy-server/index.html:1880`)).
- Broken: Superseded by `100k/` — lacks Web Audio, walkable bedroom, Amazon/Prime ordering, and PC install minigame (confirmed absent via search). Minor duplicate `font-size` declaration in CSS (index.html:117 (`/home/jett/Projects/all-my-ai-stuff-goes-here/100k-anarchy-server/index.html:117`)), no tests/CI, and duplicates `100k/` in the same repo.
- Worth finishing: no — `100k/` already replaces it with substantially more depth.
- Dead: yes — superseded single-file v1 duplicate kept alongside v2.
- Next step: Archive or remove `100k-anarchy-server/` (or mark it explicitly as legacy v1 in the repo root README) so effort stays on `100k/` (local edit).
- Effort: S
- Score: 1/10

### GPT-6 Luna — Codex — `gpt-6-luna` — 0/10

- Works: The single HTML file contains a complete Canvas game with base building, raiders, economy, and UI handlers (`index.html:251-275,334-375,1775-1812`).
- Broken: Its README describes the narrower base-building loop, while the newer `100k` also includes walkable-room upgrades and a hardware-install minigame (`README.md:3-37`; `../100k/README.md:3-13,25-30`).
- Worth finishing: no — effort spent here duplicates the newer version.
- Dead: yes — this is the superseded single-file version of `100k`.
- Next step: None; keep `100k` as the one to finish.
- Effort: S
- Score: 0/10

---
*Audited by the free-model council: Gemini 4 Hydrogen (Antigravity), Gemini Helium (Antigravity), GPT-6 Luna (Codex). See `audits/ranked-list.md` for methodology, lane substitutions, and the ranked finish-first list.*
