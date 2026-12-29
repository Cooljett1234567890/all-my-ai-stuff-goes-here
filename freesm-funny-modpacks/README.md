# FreeSum Funny Modpacks

Two ready-to-play **FreeSum Launcher** (Prism-compatible) instances for **offline singleplayer**,
built on **Minecraft 1.21.1 + Fabric**, with a full performance stack and a 2 GB memory cap.

| Pack | Type | Mods | Max RAM | What it is |
|---|---|---|---|---|
| **LaughCraft Survival** | Survival | 50 | 2048 MB | Funny but still survivable: screaming revenge animals, petting everything, poop, ragdolls, lucky blocks, grappling hooks, meme splash text, cat ears, silly food, random mob sizes. |
| **ChaosLab Creative** | Creative / messing around | 58 | 2048 MB | Maximum chaos: Chaos Mod events every 30s, nukes, orbital strikes, portal gun, guns, resize anything, TNT arrows, bedrock-breaking TNT, ragdolls, random crafting, confetti, cursed features, and a mod that runs bytecode from books. |

Building produces importable zips in `dist/` (the CI workflow uploads them as build artifacts). `build_modpacks.py build` also copies them into `~/.local/share/FreesmLauncher/instances/` when FreeSum is installed locally.

## Install / launch

1. **Import the zips:** FreeSum -> *Add Instance* -> *Import from zip* -> pick
   `dist/LaughCraft-Survival.zip` or `dist/ChaosLab-Creative.zip` (or download them from a CI run's artifacts).
2. **If already deployed locally:** restart FreeSum (or Refresh the instance list) and both packs appear.
3. **Java:** Minecraft 1.21.1 needs **Java 21**. FreeSum's Automatic Java downloads it.
4. **Account:** use an **Offline** account (any username). After the first launch downloads
   the game files, no internet is needed.

## Performance / low RAM choices

- **2 GB max heap** (512 MB min / 2048 MB max via the launcher's memory fields),
  tuned **G1GC**: short pauses, string dedup, no explicit GC, `PerfDisableSharedMem`.
  Heap flags are deliberately *not* in `JvmArgs` - FreeSum rejects manual `-Xms/-Xmx`.
- **Render distance 8**, simulation distance 5, minimal particles, clouds off,
  entity shadows off, VSync off, FPS cap 260.
- Optimization mods: **Sodium + Sodium Extra, Lithium, FerriteCore, ModernFix,
  ImmediatelyFast, Entity Culling, More Culling, BadOptimizations, Noisium,
  Dynamic FPS, Clumps, Krypton, RRLS, ThreadTweak, FastQuit,
  Force Close Loading Screen, Fabric API, Mod Menu**.
  - FerriteCore + ModernFix are the main RAM savers.
  - Sodium/Lithium/Noisium/BadOptimizations are the main FPS/worldgen wins.
  - Dynamic FPS cuts CPU/GPU use when the window is unfocused.
- EMI (recipe viewer) is only in Survival - creative does not need it, so ChaosLab stays lighter.

If a large modded world ever runs out of memory, raise *MaxMemAlloc* to 3072 MB in
*Instance -> Edit -> Settings -> Memory*. Do not go higher unless necessary.

## Safety notes

- **Crimes Against the JVM** (ChaosLab only) executes arbitrary bytecode from written books.
  It is client-only and fine for offline messing around, but never use it on a server with
  people you do not trust.
- ChaosLab includes nukes, orbital strikes and bedrock-breaking TNT. **Back up worlds**
  before testing destructive items.
- Both packs are singleplayer-focused; no server setup is included.

## Files

```
build_modpacks.py   # resolves Modrinth mods, verifies SHA1, builds + deploys instances
verify.py           # re-checks the zips and deployed instances
build/<Pack>/       # FreeSum/Prism instance folder (instance.cfg, mmc-pack.json, minecraft/)
dist/*.zip          # importable instances (instance.cfg at zip root)
cache/              # downloaded jars (SHA1-verified)
```

Each instance contains `MODLIST.md` (every mod + version + link), `manifest.json`
(SHA1 for every jar) and `README.md` (install + tuning notes).

## Verification

```bash
python3 build_modpacks.py resolve   # show the resolved plan
python3 build_modpacks.py build     # download, validate, build, deploy, zip
python3 verify.py                   # PASS/FAIL on the final zips + deployed instances
```

The verifier opens every jar, reads `fabric.mod.json`, checks that the Minecraft
version range accepts 1.21.1, that mod ids are unique, that every required dependency
(including Jar-in-Jar libraries) is present, and that no installed mod is hit by
another mod's `breaks` predicate.

## Runtime test (actually launched, not just static-checked)

Both packs were launched through the FreeSum CLI on Java 21 and played into a world:

- **LaughCraft Survival:** 139 mods loaded, main menu reached, new world created and
  entered, **0 crashes / 0 fatal errors**. Sodium, ImmediatelyFast and BadOptimizations
  all reported active in the F3 overlay.
- **ChaosLab Creative:** launched with the full chaos stack (see below).
- Memory in-game (Survival, 1024 MB test heap): ~389 MB heap used, ~1.5 GB total JVM RSS.
  The shipped packs use 2048 MB max so there is headroom for bigger worlds.

FPS measured under this headless test was ~1 because it ran on **llvmpipe software
rendering** (no GPU in the test container) - that number says nothing about real
performance. On a real GPU the Sodium/Lithium/Noisium stack is what matters.

## Sources

- Modrinth API (`api.modrinth.com/v2`) for every project, version, download and SHA1.
- Fabric meta (`meta.fabricmc.net`) for the 1.21.1 loader version.
- FreeSum Launcher source (`github.com/FreesmTeam/FreesmLauncher`) for the instance format.
- Sodium 0.8.13 release notes / Sodium Extra 0.9.5 pairing (the versions are pinned together
  because Sodium 0.8.7+ is required by Sodium Extra and MoreCulling 1.0.8+).
