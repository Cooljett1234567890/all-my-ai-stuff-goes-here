# Council audit — Nugget (fork)

- **Project id:** `nugget` · **Repo:** `nugget` · **Path:** `/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/nugget`
- **Snapshot:** Size: 26M; files counted: 229 · Git: branch `detached`, commits: 643, last: 9c407d6|2025-11-26|Cooljett1234567890|Clean up README by removing project details · Top level: .gitattributes (66B), .github/ (8.0K), .gitignore (153B), LICENSE (33.7K), README.md (6B), compile.py (2.2K), controllers/ (40K), cpp/ (12K), credits/ (152K), devicemanagement/ (60K), documentation.md (11.5K), entitlements.plist (498B), exceptions/ (8.0K), files/ (296K), find_dlls.py (1.4K), gui/ (3.7M), icon/ (160K), main_app.py (2.8K), mainwindow_ui.py (177.3K), nugget.ico (84.3K), qt/ (916K), requirements.txt (182B), resources.qrc (3.2K), resources_rc.py (14.9M), restore/ (52K), status_setter_windows.exe (147.6K), translations/ (4.5M), tweaks/ (200K), version.txt (1.3K) · Entry/build files present: compile.py · CI workflows: .github/workflows/build.yml
- **Verdict:** **DEAD — untouched fork** — council average **0.0/10** across 3 valid scoring seats

## Score table

| Seat | Model (reported) | Score | Worth finishing | Dead | Effort |
|---|---|---|---|---|---|
| Gemini 4 Hydrogen — Antigravity | `gemini-4-hydrogen-high` | **0/10** | no | yes | S |
| Gemini Helium — Antigravity | `gemini-helium-high` | **0/10** | no | yes | S |
| GPT-6 Luna — Codex | `gpt-6-luna` | **0/10** | no | yes | S |

**Consensus:** average **0.0/10** · worth-finishing votes: **yes 0 / maybe 0 / no 3** · dead votes: **3/3**

## What works
- **Gemini 4 Hydrogen — Antigravity:** The fork contains a functional-looking Qt app entry point and packaging configuration; `main_app.py:57-80` initializes the GUI and handles `.tendies`/`.batter` files.
- **Gemini Helium — Antigravity:** Intact upstream fork of `leminlimez/Nugget` (26M, 643 commits) with Python/Qt source, `documentation.md`, translations, and manual multi-OS build matrix (.github/workflows/build.yml (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/nugget/.github/workflows/build.yml`)).
- **GPT-6 Luna — Codex:** The fork contains a functional-looking Qt app entry point and packaging configuration; `main_app.py:57-80` initializes the GUI and handles `.tendies`/`.batter` files.

## What's broken
- **Gemini 4 Hydrogen — Antigravity:** Its README is only `herrr` (`README.md:1`). The latest Cooljett commit only removes README content; the audited codebase otherwise appears to be the upstream project.
- **Gemini Helium — Antigravity:** Jett's only commit (`9c407d6`, 2025-11-26) replaced the entire 264-line README.md (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/nugget/README.md`) with `herrr` (6 bytes); no code changes exist and CI still pins `actions/checkout@v3` and `actions/setup-python@v4`.
- **GPT-6 Luna — Codex:** Its README is only `herrr` (`README.md:1`). The latest Cooljett commit only removes README content; the audited codebase otherwise appears to be the upstream project.

## Worth finishing / dead?
- **Gemini 4 Hydrogen — Antigravity:** Worth finishing — no — the fork has no substantial visible Jett-authored implementation to finish. · Dead — yes — third-party fork with no meaningful fork-specific work in the inspected history.
- **Gemini Helium — Antigravity:** Worth finishing — no — pure third-party fork with no original work; upstream already ships Nugget. · Dead — yes — stale third-party fork with only a gutted README.
- **GPT-6 Luna — Codex:** Worth finishing — no — the fork has no substantial visible Jett-authored implementation to finish. · Dead — yes — third-party fork with no meaningful fork-specific work in the inspected history.

## Recommended next step

Archive/delete the fork; use upstream `leminlimez/Nugget` if you need it. **Lane: local edit · Effort: S.**

**Seat next steps:**
- **Gemini 4 Hydrogen — Antigravity** (effort S): Stop treating this fork as an active project and use the upstream project if needed (local edit).
- **Gemini Helium — Antigravity** (effort S): Delete or archive the fork and use upstream `leminlimez/Nugget` — lane: local edit.
- **GPT-6 Luna — Codex** (effort S): Stop treating this fork as an active project and use the upstream project if needed (local edit).

## Full seat reviews

### Gemini 4 Hydrogen — Antigravity — `gemini-4-hydrogen-high` — 0/10

- Works: The fork contains a functional-looking Qt app entry point and packaging configuration; `main_app.py:57-80` initializes the GUI and handles `.tendies`/`.batter` files.
- Broken: Its README is only `herrr` (`README.md:1`). The latest Cooljett commit only removes README content; the audited codebase otherwise appears to be the upstream project.
- Worth finishing: no — the fork has no substantial visible Jett-authored implementation to finish.
- Dead: yes — third-party fork with no meaningful fork-specific work in the inspected history.
- Next step: Stop treating this fork as an active project and use the upstream project if needed (local edit).
- Effort: S
- Score: 0/10

### Gemini Helium — Antigravity — `gemini-helium-high` — 0/10

- Works: Intact upstream fork of `leminlimez/Nugget` (26M, 643 commits) with Python/Qt source, `documentation.md`, translations, and manual multi-OS build matrix (.github/workflows/build.yml (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/nugget/.github/workflows/build.yml`)).
- Broken: Jett's only commit (`9c407d6`, 2025-11-26) replaced the entire 264-line README.md (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/nugget/README.md`) with `herrr` (6 bytes); no code changes exist and CI still pins `actions/checkout@v3` and `actions/setup-python@v4`.
- Worth finishing: no — pure third-party fork with no original work; upstream already ships Nugget.
- Dead: yes — stale third-party fork with only a gutted README.
- Next step: Delete or archive the fork and use upstream `leminlimez/Nugget` — lane: local edit.
- Effort: S
- Score: 0/10

### GPT-6 Luna — Codex — `gpt-6-luna` — 0/10

- Works: The fork contains a functional-looking Qt app entry point and packaging configuration; `main_app.py:57-80` initializes the GUI and handles `.tendies`/`.batter` files.
- Broken: Its README is only `herrr` (`README.md:1`). The latest Cooljett commit only removes README content; the audited codebase otherwise appears to be the upstream project.
- Worth finishing: no — the fork has no substantial visible Jett-authored implementation to finish.
- Dead: yes — third-party fork with no meaningful fork-specific work in the inspected history.
- Next step: Stop treating this fork as an active project and use the upstream project if needed (local edit).
- Effort: S
- Score: 0/10

---
*Audited by the free-model council: Gemini 4 Hydrogen (Antigravity), Gemini Helium (Antigravity), GPT-6 Luna (Codex). See `audits/ranked-list.md` for methodology, lane substitutions, and the ranked finish-first list.*
