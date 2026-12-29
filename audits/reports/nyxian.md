# Council audit — Nyxian (fork)

- **Project id:** `nyxian` · **Repo:** `nyxian` · **Path:** `/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/nyxian`
- **Snapshot:** Size: 139M; files counted: 2124 · Git: branch `detached`, commits: 3890, last: 564a9b93|2026-10-31|Cooljett1234567890|Add README note about the Surface process environment and its purpose · Top level: .gitattributes (66B), .github/ (8.0K), .gitignore (247B), .gitmodules (263B), CONTRIBUTING.md (3.7K), Config.xcconfig (712B), Daemons/ (12K), Frameworks/ (712K), Info.plist (3.1K), KEXTs/ (68K), LICENSES/ (48K), LLVM-On-iOS/ (0), LiveProcess/ (116K), Makefile (4.7K), Nyxian/ (117M), Nyxian.xcodeproj/ (708K), README.md (4.5K), Shared/ (19M), ksurface_abi.h (4.2K), ksurface_config.h (2.3K), mockup.png (1013.9K), nxromgen.sh (48.9K), nxtool/ (8.0K), recovery_font_18x32.png (23.9K), superslotfix.sh (700B), version.sh (1.4K) · Entry/build files present: Config.xcconfig · CI workflows: .github/workflows/build.yml
- **Verdict:** **DEAD — upstream fork (README-only change)** — council average **1.67/10** across 3 valid scoring seats

## Score table

| Seat | Model (reported) | Score | Worth finishing | Dead | Effort |
|---|---|---|---|---|---|
| Gemini 4 Hydrogen — Antigravity | `gemini-4-hydrogen-high` | **2/10** | maybe | yes | XL |
| Gemini Helium — Antigravity | `gemini-helium-high` | **1/10** | no | yes | XL |
| GPT-6 Luna — Codex | `gpt-6-luna` | **2/10** | maybe | yes | XL |

**Consensus:** average **1.67/10** · worth-finishing votes: **yes 0 / maybe 2 / no 1** · dead votes: **3/3**

## What works
- **Gemini 4 Hydrogen — Antigravity:** The fork contains a substantial iOS app and a populated `ProcEnvironment/Surface` tree. The README explicitly identifies Surface as its focus (`README.md:16-19`), and the repo has a macOS build workflow.
- **Gemini Helium — Antigravity:** Intact upstream fork of `emexlab/Nyxian` (139M, 3890 commits), including the full `Nyxian/LindChain/ProcEnvironment/Surface/` tree and upstream macOS CI (.github/workflows/build.yml (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/nyxian/.github/workflows/build.yml`)).
- **GPT-6 Luna — Codex:** The fork contains a substantial iOS app and a populated `ProcEnvironment/Surface` tree. The README explicitly identifies Surface as its focus (`README.md:16-19`), and the repo has a macOS build workflow.

## What's broken
- **Gemini 4 Hydrogen — Antigravity:** The README’s status claims and Surface runtime behavior are unverified here; the docs also list unfinished items, including indexing and thread-local-storage support (`README.md:41-45` and later TODO entries). The latest Cooljett commit only adds the README focus note.
- **Gemini Helium — Antigravity:** Zero code changes from Jett — his only commit (`564a9b93`) adds a short `ProcEnvironment/Surface` note to README.md (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/nyxian/README.md`). The `LLVM-On-iOS/` submodule is uninitialized/empty, and building requires macOS/Xcode/Theos/signing (`build.yml` sets `timeout-minutes: 1200`).
- **GPT-6 Luna — Codex:** The README’s status claims and Surface runtime behavior are unverified here; the docs also list unfinished items, including indexing and thread-local-storage support (`README.md:41-45` and later TODO entries). The latest Cooljett commit only adds the README focus note.

## Worth finishing / dead?
- **Gemini 4 Hydrogen — Antigravity:** Worth finishing — maybe — Surface has meaningful technical scope, but the visible fork-specific work is mostly a README note and the core work is high-effort. · Dead — yes — under the dossier’s fork criterion, the visible Jett-authored change is documentation rather than Surface implementation.
- **Gemini Helium — Antigravity:** Worth finishing — no — reference fork with no original implementation to finish; EPSL-1.1 in ksurface_abi.h:1-13 (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/nyxian/ksurface_abi.h:1`) also forbids redistributing source or binaries without written permission from emexLabs. · Dead — yes — third-party fork with only a README note by Jett.
- **GPT-6 Luna — Codex:** Worth finishing — maybe — Surface has meaningful technical scope, but the visible fork-specific work is mostly a README note and the core work is high-effort. · Dead — yes — under the dossier’s fork criterion, the visible Jett-authored change is documentation rather than Surface implementation.

## Recommended next step

Archive the fork unless you are actively studying `ProcEnvironment/Surface`; if you are, work upstream or extract Surface into its own repo after checking the EPSL-1.1 terms. **Lane: local edit · Effort: S.**

**Seat next steps:**
- **Gemini 4 Hydrogen — Antigravity** (effort XL): Decide whether to contribute Surface changes upstream or stop maintaining this fork (local edit).
- **Gemini Helium — Antigravity** (effort XL): Archive the fork unless actively studying `ProcEnvironment/Surface` — lane: local edit.
- **GPT-6 Luna — Codex** (effort XL): Decide whether to contribute Surface changes upstream or stop maintaining this fork (local edit).

## Full seat reviews

### Gemini 4 Hydrogen — Antigravity — `gemini-4-hydrogen-high` — 2/10

- Works: The fork contains a substantial iOS app and a populated `ProcEnvironment/Surface` tree. The README explicitly identifies Surface as its focus (`README.md:16-19`), and the repo has a macOS build workflow.
- Broken: The README’s status claims and Surface runtime behavior are unverified here; the docs also list unfinished items, including indexing and thread-local-storage support (`README.md:41-45` and later TODO entries). The latest Cooljett commit only adds the README focus note.
- Worth finishing: maybe — Surface has meaningful technical scope, but the visible fork-specific work is mostly a README note and the core work is high-effort.
- Dead: yes — under the dossier’s fork criterion, the visible Jett-authored change is documentation rather than Surface implementation.
- Next step: Decide whether to contribute Surface changes upstream or stop maintaining this fork (local edit).
- Effort: XL
- Score: 2/10

### Gemini Helium — Antigravity — `gemini-helium-high` — 1/10

- Works: Intact upstream fork of `emexlab/Nyxian` (139M, 3890 commits), including the full `Nyxian/LindChain/ProcEnvironment/Surface/` tree and upstream macOS CI (.github/workflows/build.yml (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/nyxian/.github/workflows/build.yml`)).
- Broken: Zero code changes from Jett — his only commit (`564a9b93`) adds a short `ProcEnvironment/Surface` note to README.md (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/nyxian/README.md`). The `LLVM-On-iOS/` submodule is uninitialized/empty, and building requires macOS/Xcode/Theos/signing (`build.yml` sets `timeout-minutes: 1200`).
- Worth finishing: no — reference fork with no original implementation to finish; EPSL-1.1 in ksurface_abi.h:1-13 (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/nyxian/ksurface_abi.h:1`) also forbids redistributing source or binaries without written permission from emexLabs.
- Dead: yes — third-party fork with only a README note by Jett.
- Next step: Archive the fork unless actively studying `ProcEnvironment/Surface` — lane: local edit.
- Effort: XL
- Score: 1/10

### GPT-6 Luna — Codex — `gpt-6-luna` — 2/10

- Works: The fork contains a substantial iOS app and a populated `ProcEnvironment/Surface` tree. The README explicitly identifies Surface as its focus (`README.md:16-19`), and the repo has a macOS build workflow.
- Broken: The README’s status claims and Surface runtime behavior are unverified here; the docs also list unfinished items, including indexing and thread-local-storage support (`README.md:41-45` and later TODO entries). The latest Cooljett commit only adds the README focus note.
- Worth finishing: maybe — Surface has meaningful technical scope, but the visible fork-specific work is mostly a README note and the core work is high-effort.
- Dead: yes — under the dossier’s fork criterion, the visible Jett-authored change is documentation rather than Surface implementation.
- Next step: Decide whether to contribute Surface changes upstream or stop maintaining this fork (local edit).
- Effort: XL
- Score: 2/10

---
*Audited by the free-model council: Gemini 4 Hydrogen (Antigravity), Gemini Helium (Antigravity), GPT-6 Luna (Codex). See `audits/ranked-list.md` for methodology, lane substitutions, and the ranked finish-first list.*
