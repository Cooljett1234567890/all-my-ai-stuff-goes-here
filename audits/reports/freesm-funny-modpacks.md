# Council audit — FreeSum Funny Modpacks

- **Project id:** `freesm-funny-modpacks` · **Repo:** `all-my-ai-stuff-goes-here` · **Path:** `/home/jett/Projects/all-my-ai-stuff-goes-here/freesm-funny-modpacks`
- **Snapshot:** Size: 48K; files counted: 4 · Git: branch `main`, commits: 7, last: a985d83|2026-12-27|Cooljett1234567890|Merge remote main into main · Top level: .gitignore (33B), README.md (5.2K), build_modpacks.py (25.1K), verify.py (6.9K) · Entry/build files present: build_modpacks.py, verify.py · CI workflows: none found
- **Verdict:** **FINISH — rebuild + CI** — council average **6.0/10** across 3 valid scoring seats

## Score table

| Seat | Model (reported) | Score | Worth finishing | Dead | Effort |
|---|---|---|---|---|---|
| Gemini 4 Hydrogen — Antigravity | `gemini-4-hydrogen-high` | **7/10** | yes | no | S |
| Gemini Helium — Antigravity | `gemini-helium-high` | **4/10** | maybe | no | S |
| GPT-6 Luna — Codex | `gpt-6-luna` | **7/10** | yes | no | M |

**Consensus:** average **6.0/10** · worth-finishing votes: **yes 2 / maybe 1 / no 0** · dead votes: **0/3**

## What works
- **Gemini 4 Hydrogen — Antigravity:** Solid Modrinth API resolver, SHA1 downloader, `fabric.mod.json`/dependency/conflict validator, and FreeSum instance builder/verifier (build_modpacks.py:1-634 (`/home/jett/Projects/all-my-ai-stuff-goes-here/freesm-funny-modpacks/build_modpacks.py:1-634`), verify.py:1-171 (`/home/jett/Projects/all-my-ai-stuff-goes-here/freesm-funny-modpacks/verify.py:1-171`)).
- **Gemini Helium — Antigravity:** Well-structured Python pack builder (build_modpacks.py (`/home/jett/Projects/all-my-ai-stuff-goes-here/freesm-funny-modpacks/build_modpacks.py`), 634 lines) and verifier (verify.py (`/home/jett/Projects/all-my-ai-stuff-goes-here/freesm-funny-modpacks/verify.py`), 171 lines) targeting MC 1.21.1 + Fabric 0.20.1 with SHA1 checks, `fabric.mod.json` predicate parsing, Jar-in-Jar dependency scanning, and `breaks` checks.
- **GPT-6 Luna — Codex:** The builder resolves and validates mods, writes instances, deploys them, and packages ZIPs (`build_modpacks.py:583-623`). The verifier checks ZIP contents, hashes, mod metadata, and deployment hashes (`verify.py:32-127,135-167`).

## What's broken
- **Gemini 4 Hydrogen — Antigravity:** `README.md:11-12` claims both packs are installed in `~/.local/share/FreesmLauncher/instances/` and exported in `dist/`, but `dist/` and `build/` are `.gitignore`d (.gitignore:1-4 (`/home/jett/Projects/all-my-ai-stuff-goes-here/freesm-funny-modpacks/.gitignore:1-4`)) and `~/.local/share/FreesmLauncher/instances/` currently only contains `Fabulously Optimized`; `build_modpacks.py:438` passes an unused `max_mem` kwarg to `JVM_ARGS.format()`.
- **Gemini Helium — Antigravity:** README.md:10-12 (`/home/jett/Projects/all-my-ai-stuff-goes-here/freesm-funny-modpacks/README.md:10`) claims both packs are already installed in FreeSum and exported in `dist/`, but `build/`, `cache/`, and `dist/` do not exist and `~/.local/share/FreesmLauncher/instances/` only holds `Fabulously Optimized`. `verify.py:130-163` vacuously passes zip checks when `dist/` is empty; `build_modpacks.py:463` calls `JVM_ARGS.format(max_mem=...)` on a string with no placeholder; `deploy_to_freesum` (build_modpacks.py:559 (`/home/jett/Projects/all-my-ai-stuff-goes-here/freesm-funny-modpacks/build_modpacks.py:559`)) doesn't prune stale jars; and README says 50/58 mods vs "139 mods loaded" without explaining nested Jar-in-Jar counts.
- **GPT-6 Luna — Codex:** Verification is coupled to Jett’s local FreeSum deployment: it fails when deployed instances are absent (`verify.py:135-151,165-167`), so it cannot serve as a clean CI check as written.

## Worth finishing / dead?
- **Gemini 4 Hydrogen — Antigravity:** Worth finishing — yes — one quick build/verify pass turns the script back into two working playable packs and aligns docs with disk state. · Dead — no — clean, purpose-built tooling that just needs rebuilding/re-deploying.
- **Gemini Helium — Antigravity:** Worth finishing — maybe — clean automation, but unbuilt on disk and unpinned fun mods can drift against Modrinth; worth updating only if Jett plans to play them. · Dead — no — real working build/verify scripts, just unbuilt and stale in docs.
- **GPT-6 Luna — Codex:** Worth finishing — yes — it has reproducible pack definitions and meaningful integrity checks, but portability and automated packaging would make that work easier to maintain. · Dead — no — it produces two distinct packs and importable archives.

## Recommended next step

Run `build_modpacks.py build` + `verify.py` via a GitHub Actions workflow that uploads `dist/*.zip` as artifacts; decouple `verify.py` from the local FreeSum deployment; fix the README's 'already installed' claim. **Lane: GitHub Actions + local edit · Effort: S-M.**

**Seat next steps:**
- **Gemini 4 Hydrogen — Antigravity** (effort S): Run `build_modpacks.py build` + `verify.py` in CI or locally to produce and verify `dist/*.zip` and update `README.md` accuracy (GitHub Actions / local edit).
- **Gemini Helium — Antigravity** (effort S): Fail `verify.py` when `dist/` has no zips, fix README claims about pre-installed packs, and add a GitHub Actions workflow running `python3 build_modpacks.py resolve` to catch Modrinth drift (local edit + GitHub Actions).
- **GPT-6 Luna — Codex** (effort M): Separate packaging from local deployment and run ZIP verification in GitHub Actions.

## Full seat reviews

### Gemini 4 Hydrogen — Antigravity — `gemini-4-hydrogen-high` — 7/10

- Works: Solid Modrinth API resolver, SHA1 downloader, `fabric.mod.json`/dependency/conflict validator, and FreeSum instance builder/verifier (build_modpacks.py:1-634 (`/home/jett/Projects/all-my-ai-stuff-goes-here/freesm-funny-modpacks/build_modpacks.py:1-634`), verify.py:1-171 (`/home/jett/Projects/all-my-ai-stuff-goes-here/freesm-funny-modpacks/verify.py:1-171`)).
- Broken: `README.md:11-12` claims both packs are installed in `~/.local/share/FreesmLauncher/instances/` and exported in `dist/`, but `dist/` and `build/` are `.gitignore`d (.gitignore:1-4 (`/home/jett/Projects/all-my-ai-stuff-goes-here/freesm-funny-modpacks/.gitignore:1-4`)) and `~/.local/share/FreesmLauncher/instances/` currently only contains `Fabulously Optimized`; `build_modpacks.py:438` passes an unused `max_mem` kwarg to `JVM_ARGS.format()`.
- Worth finishing: yes — one quick build/verify pass turns the script back into two working playable packs and aligns docs with disk state.
- Dead: no — clean, purpose-built tooling that just needs rebuilding/re-deploying.
- Next step: Run `build_modpacks.py build` + `verify.py` in CI or locally to produce and verify `dist/*.zip` and update `README.md` accuracy (GitHub Actions / local edit).
- Effort: S
- Score: 7/10

### Gemini Helium — Antigravity — `gemini-helium-high` — 4/10

- Works: Well-structured Python pack builder (build_modpacks.py (`/home/jett/Projects/all-my-ai-stuff-goes-here/freesm-funny-modpacks/build_modpacks.py`), 634 lines) and verifier (verify.py (`/home/jett/Projects/all-my-ai-stuff-goes-here/freesm-funny-modpacks/verify.py`), 171 lines) targeting MC 1.21.1 + Fabric 0.20.1 with SHA1 checks, `fabric.mod.json` predicate parsing, Jar-in-Jar dependency scanning, and `breaks` checks.
- Broken: README.md:10-12 (`/home/jett/Projects/all-my-ai-stuff-goes-here/freesm-funny-modpacks/README.md:10`) claims both packs are already installed in FreeSum and exported in `dist/`, but `build/`, `cache/`, and `dist/` do not exist and `~/.local/share/FreesmLauncher/instances/` only holds `Fabulously Optimized`. `verify.py:130-163` vacuously passes zip checks when `dist/` is empty; `build_modpacks.py:463` calls `JVM_ARGS.format(max_mem=...)` on a string with no placeholder; `deploy_to_freesum` (build_modpacks.py:559 (`/home/jett/Projects/all-my-ai-stuff-goes-here/freesm-funny-modpacks/build_modpacks.py:559`)) doesn't prune stale jars; and README says 50/58 mods vs "139 mods loaded" without explaining nested Jar-in-Jar counts.
- Worth finishing: maybe — clean automation, but unbuilt on disk and unpinned fun mods can drift against Modrinth; worth updating only if Jett plans to play them.
- Dead: no — real working build/verify scripts, just unbuilt and stale in docs.
- Next step: Fail `verify.py` when `dist/` has no zips, fix README claims about pre-installed packs, and add a GitHub Actions workflow running `python3 build_modpacks.py resolve` to catch Modrinth drift (local edit + GitHub Actions).
- Effort: S
- Score: 4/10

### GPT-6 Luna — Codex — `gpt-6-luna` — 7/10

- Works: The builder resolves and validates mods, writes instances, deploys them, and packages ZIPs (`build_modpacks.py:583-623`). The verifier checks ZIP contents, hashes, mod metadata, and deployment hashes (`verify.py:32-127,135-167`).
- Broken: Verification is coupled to Jett’s local FreeSum deployment: it fails when deployed instances are absent (`verify.py:135-151,165-167`), so it cannot serve as a clean CI check as written.
- Worth finishing: yes — it has reproducible pack definitions and meaningful integrity checks, but portability and automated packaging would make that work easier to maintain.
- Dead: no — it produces two distinct packs and importable archives.
- Next step: Separate packaging from local deployment and run ZIP verification in GitHub Actions.
- Effort: M
- Score: 7/10

---
*Audited by the free-model council: Gemini 4 Hydrogen (Antigravity), Gemini Helium (Antigravity), GPT-6 Luna (Codex). See `audits/ranked-list.md` for methodology, lane substitutions, and the ranked finish-first list.*
