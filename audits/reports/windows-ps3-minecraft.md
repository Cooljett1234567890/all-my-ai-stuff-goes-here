# Council audit — windows-ps3-minecraft

- **Project id:** `windows-ps3-minecraft` · **Repo:** `windows-ps3-minecraft` · **Path:** `/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/windows-ps3-minecraft`
- **Snapshot:** Size: 2.9G; files counted: 6000+ (capped) · Git: branch `detached`, commits: 16, last: 5b7828d5|2026-03-03|Jett.P|install v110 build tools via vs_buildtools · Top level: .github/ (4.0K), .gitignore (349B), LICENSE (1.0K), Minecraft.Client/ (2.9G), Minecraft.World/ (9.1M), MinecraftConsoles.sln (16.1K), README.md (46B) · Entry/build files present: MinecraftConsoles.sln · CI workflows: .github/workflows/build.yml
- **Verdict:** **PARK — toolchain mismatch** — council average **4.0/10** across 3 valid scoring seats

## Score table

| Seat | Model (reported) | Score | Worth finishing | Dead | Effort |
|---|---|---|---|---|---|
| Gemini 4 Hydrogen — Antigravity | `gemini-4-hydrogen-high` | **5/10** | maybe | no | M |
| Gemini Helium — Antigravity | `gemini-helium-high` | **2/10** | no | no | XL |
| GPT-6 Luna — Codex | `gpt-6-luna` | **5/10** | maybe | no | M |

**Consensus:** average **4.0/10** · worth-finishing votes: **yes 0 / maybe 2 / no 1** · dead votes: **0/3**

## What works
- **Gemini 4 Hydrogen — Antigravity:** The repo contains a large C++ console game codebase, a solution file, and a GitHub Actions build workflow.
- **Gemini Helium — Antigravity:** Full 2.9GB legacy console source tree (MinecraftConsoles.sln (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/windows-ps3-minecraft/MinecraftConsoles.sln`) defines `Debug|Windows64` at lines 47 and 107-108) with a few small Jett portability patches (`std::hash<std::wstring>`, `_WIN64` `va_start`, removed Xbox SDK references in commits `a786dbbb`, `5890eed3`, `1a2d7576`, `410f1ef3`).
- **GPT-6 Luna — Codex:** The repo contains a large C++ console game codebase, a solution file, and a GitHub Actions build workflow.

## What's broken
- **Gemini 4 Hydrogen — Antigravity:** The workflow installs the v141 component but invokes MSBuild with `PlatformToolset=v110` (`.github/workflows/build.yml`); the README only names the repo, so its purpose and build requirements are poorly explained. Build success is unverified.
- **Gemini Helium — Antigravity:** CI is misconfigured and thrashing: build.yml:18-22 (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/windows-ps3-minecraft/.github/workflows/build.yml:18`) installs VS 2019 Build Tools with `Microsoft.VisualStudio.Component.VC.v141.x86.x64` (v141), yet build.yml:29 (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/windows-ps3-minecraft/.github/workflows/build.yml:29`) builds with `/p:PlatformToolset=v110` (VS 2012), which isn't installed. Minecraft.Client.vcxproj:825 (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/windows-ps3-minecraft/Minecraft.Client/Minecraft.Client.vcxproj:825`) also retains legacy Xbox 360 `.lib` dependencies alongside `v110` toolsets, commit history bounces between `v143`/`v110`/`windows-2019`/`windows-latest`, and redistribution legality of 4J console source is a risk.
- **GPT-6 Luna — Codex:** The workflow installs the v141 component but invokes MSBuild with `PlatformToolset=v110` (`.github/workflows/build.yml`); the README only names the repo, so its purpose and build requirements are poorly explained. Build success is unverified.

## Worth finishing / dead?
- **Gemini 4 Hydrogen — Antigravity:** Worth finishing — maybe — a successful CI build would establish whether this large, old codebase is usable, but the workflow needs toolchain clarification first. · Dead — no — recent commits actively adjust the build workflow.
- **Gemini Helium — Antigravity:** Worth finishing — no — high toolchain/dependency pain on a 2.9GB legacy codebase with minimal custom work and likely licensing constraints. · Dead — no — had real porting attempts in 2026-03, though currently stuck on broken CI.
- **GPT-6 Luna — Codex:** Worth finishing — maybe — a successful CI build would establish whether this large, old codebase is usable, but the workflow needs toolchain clarification first. · Dead — no — recent commits actively adjust the build workflow.

## Recommended next step

Decide whether the port is still wanted. If yes: fix `.github/workflows/build.yml` so it installs the toolset it actually invokes (`v110` vs `v141` mismatch — it installs VS2019 `VC.v141` but builds with `/p:PlatformToolset=v110`), then let GitHub Actions prove a Windows64 build. If not, park/archive it. **Lane: GitHub Actions · Effort: L-XL.**

**Seat next steps:**
- **Gemini 4 Hydrogen — Antigravity** (effort M): Align the workflow’s installed Visual Studio toolset with the solution’s required toolset, then use CI to confirm the build (GitHub Actions).
- **Gemini Helium — Antigravity** (effort XL): Fix build.yml (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/windows-ps3-minecraft/.github/workflows/build.yml`) to install the toolset it actually invokes and test whether `Windows64` builds without proprietary Xbox/4J libs (or archive the repo) — lane: GitHub Actions.
- **GPT-6 Luna — Codex** (effort M): Align the workflow’s installed Visual Studio toolset with the solution’s required toolset, then use CI to confirm the build (GitHub Actions).

## Full seat reviews

### Gemini 4 Hydrogen — Antigravity — `gemini-4-hydrogen-high` — 5/10

- Works: The repo contains a large C++ console game codebase, a solution file, and a GitHub Actions build workflow.
- Broken: The workflow installs the v141 component but invokes MSBuild with `PlatformToolset=v110` (`.github/workflows/build.yml`); the README only names the repo, so its purpose and build requirements are poorly explained. Build success is unverified.
- Worth finishing: maybe — a successful CI build would establish whether this large, old codebase is usable, but the workflow needs toolchain clarification first.
- Dead: no — recent commits actively adjust the build workflow.
- Next step: Align the workflow’s installed Visual Studio toolset with the solution’s required toolset, then use CI to confirm the build (GitHub Actions).
- Effort: M
- Score: 5/10

### Gemini Helium — Antigravity — `gemini-helium-high` — 2/10

- Works: Full 2.9GB legacy console source tree (MinecraftConsoles.sln (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/windows-ps3-minecraft/MinecraftConsoles.sln`) defines `Debug|Windows64` at lines 47 and 107-108) with a few small Jett portability patches (`std::hash<std::wstring>`, `_WIN64` `va_start`, removed Xbox SDK references in commits `a786dbbb`, `5890eed3`, `1a2d7576`, `410f1ef3`).
- Broken: CI is misconfigured and thrashing: build.yml:18-22 (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/windows-ps3-minecraft/.github/workflows/build.yml:18`) installs VS 2019 Build Tools with `Microsoft.VisualStudio.Component.VC.v141.x86.x64` (v141), yet build.yml:29 (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/windows-ps3-minecraft/.github/workflows/build.yml:29`) builds with `/p:PlatformToolset=v110` (VS 2012), which isn't installed. Minecraft.Client.vcxproj:825 (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/windows-ps3-minecraft/Minecraft.Client/Minecraft.Client.vcxproj:825`) also retains legacy Xbox 360 `.lib` dependencies alongside `v110` toolsets, commit history bounces between `v143`/`v110`/`windows-2019`/`windows-latest`, and redistribution legality of 4J console source is a risk.
- Worth finishing: no — high toolchain/dependency pain on a 2.9GB legacy codebase with minimal custom work and likely licensing constraints.
- Dead: no — had real porting attempts in 2026-03, though currently stuck on broken CI.
- Next step: Fix build.yml (`/home/jett/.capy/worktrees/jam_01MB0DPFQCY0XY3SCNN44ZC4KZ/windows-ps3-minecraft/.github/workflows/build.yml`) to install the toolset it actually invokes and test whether `Windows64` builds without proprietary Xbox/4J libs (or archive the repo) — lane: GitHub Actions.
- Effort: XL
- Score: 2/10

### GPT-6 Luna — Codex — `gpt-6-luna` — 5/10

- Works: The repo contains a large C++ console game codebase, a solution file, and a GitHub Actions build workflow.
- Broken: The workflow installs the v141 component but invokes MSBuild with `PlatformToolset=v110` (`.github/workflows/build.yml`); the README only names the repo, so its purpose and build requirements are poorly explained. Build success is unverified.
- Worth finishing: maybe — a successful CI build would establish whether this large, old codebase is usable, but the workflow needs toolchain clarification first.
- Dead: no — recent commits actively adjust the build workflow.
- Next step: Align the workflow’s installed Visual Studio toolset with the solution’s required toolset, then use CI to confirm the build (GitHub Actions).
- Effort: M
- Score: 5/10

---
*Audited by the free-model council: Gemini 4 Hydrogen (Antigravity), Gemini Helium (Antigravity), GPT-6 Luna (Codex). See `audits/ranked-list.md` for methodology, lane substitutions, and the ranked finish-first list.*
