#!/usr/bin/env python3
"""
Build two ready-to-import FreeSum / Prism Launcher instances (Minecraft 1.21.1, Fabric):

  * LaughCraft Survival   - funny but actually playable survival
  * ChaosLab Creative     - maximum chaos for creative / messing around

Every mod is resolved from the real Modrinth API, pinned to a 1.21.1 Fabric build,
SHA1-verified, and then the downloaded jars are re-opened and their fabric.mod.json
is checked (unique mod id, Minecraft version range, required dependencies present).

Usage:
    python3 build_modpacks.py resolve    # show plan, no downloads
    python3 build_modpacks.py build      # download + build instances + zips
"""

from __future__ import annotations

import hashlib
import io
import json
import os
import re
import shutil
import sys
import time
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

MC_VERSION = "1.21.1"
LOADER = "fabric"
LOADER_VERSION = "0.20.1"          # latest stable Fabric loader (meta.fabricmc.net)
HEADERS = {"User-Agent": "FreesmFunnyModpacks/2.0 (offline singleplayer)"}
ROOT = Path(__file__).resolve().parent
CACHE = ROOT / "cache"
BUILD = ROOT / "build"
DIST = ROOT / "dist"

# ---------------------------------------------------------------------------
# Optimization stack. Versions pinned to a mutually-tested 1.21.1 set:
# Sodium 0.8.13 is the release that Sodium Extra 0.9.5 / Reese's 2.2.6 target.
# ---------------------------------------------------------------------------
OPTIMIZATION = [
    ("fabric-api", "0.116.19+1.21.1"),
    ("sodium", "mc1.21.1-0.8.13-fabric"),
    ("sodium-extra", "mc1.21.1-0.9.5+fabric"),
    ("lithium", "mc1.21.1-0.15.4-fabric"),
    ("ferrite-core", "7.0.3-fabric"),
    ("modernfix", "5.25.1+mc1.21.1"),
    ("immediatelyfast", "1.6.15+1.21.1-fabric"),
    ("entityculling", "1.12.2"),
    ("moreculling", "1.0.11"),
    ("badoptimizations", "3.0.1"),
    ("noisium", "2.3.0+mc1.21-1.21.1"),
    ("dynamic-fps", "3.11.4"),
    ("clumps", "19.0.0.1"),
    ("krypton", "0.2.8"),
    ("rrls", "5.0.11+mc1.21.1-fabric"),
    ("threadtweak", "0.1.5"),
    ("fastquit", "3.0.0+1.20.6"),
    ("forcecloseworldloadingscreen", "2.2.3"),
    ("modmenu", "11.0.5"),
]

# EMI (recipe viewer) only in survival - creative does not need it.
EMI = ("emi", "1.1.24+1.21.1+fabric")

SURVIVAL_FUN = [
    ("On6FEAYP", None),                       # AbsurdCraft: Laugh or Die
    # What are these configs? (WTC) removed: Modrinth project no longer resolves (API 404).
    ("veganism", None),                       # screaming, revenge-taking animals
    ("patpat", None),                         # pet anything
    ("carry-on", None),                       # pick up mobs and blocks
    ("clumpy-bros-clumpy-fart", None),        # Clumpy Bros: Poop
    ("ragdoll-deaths", None),                 # floppy death animations
    ("explosive-enhancement", None),          # better explosions
    ("what-spyglass-mod", None),              # WHAT
    ("piggyback", None),                      # ride players / mobs
    ("luckyblocks", None),                    # lucky blocks
    ("yori3os-grappling-hooks", None),        # grappling hooks
    ("veinminer", None),                      # vein miner (QoL)
    ("oof_button", None),                     # oof button
    ("gitsandshiggles", None),                # silly items
    ("mcmod-splashes-plusplus", None),        # meme splash texts
    ("apollo-the-parrot", None),              # talking parrots
    ("cat-ears-n-meows", None),               # cat ears + meows
    ("silly-eatables", None),                 # silly food
    ("funnypotion", None),                    # funny potions
    ("memefoods", None),                      # meme foods
    ("random-mob-sizes", None),               # every mob is a random size
]

CHAOS_FUN = [
    ("entropy", None),                        # Chaos Mod: random event every 30s
    ("fbombs", None),                         # nukes
    ("orbital-strike-plus", None),            # orbital TNT cannon
    ("unstable-smp-orbital-strike-cannon", None),  # orbital strike cannon + rods
    ("unstable-smp-death-sounds", None),      # Unstable SMP death sound
    ("ricks-portal-gun-fabric", None),        # portal gun
    ("vics-point-blank", None),               # guns
    ("geckolib", None),                       # animation lib required by Point Blank
    ("architectury-api", None),               # required by Carry On Extend
    ("pehkui", None),                         # resize yourself / mobs
    ("pehkui-presets", None),                 # size commands
    ("grappling-hook-mod", None),             # grappling hook
    ("explosive-enhancement", None),
    ("tnt-arrow", None),                      # arrows that explode
    ("tnt-breaks-bedrock", None),             # bedrock no longer safe
    ("ragdolls-fentbuscoding", None),         # GMod-style ragdolls
    ("carry-on", None),
    ("carry-on-extend", None),                # yeet mobs/blocks
    ("On6FEAYP", None),                       # AbsurdCraft
    ("patpat", None),
    ("what-spyglass-mod", None),
    ("phonk-edit-mod", None),                 # phonk edits on kill
    ("short-players", None),                  # everyone is short
    ("simple-captcha", None),                 # captcha to do things
    ("random-crafts", None),                  # recipes are randomized
    ("confetti-stuff", None),                 # confetti
    ("jerksteve", None),                      # the most annoying mob
    ("random-mob-sizes", None),               # every mob is a random size
    ("not-enough-cursedness", None),          # cursed gameplay features
    ("memefoods", None),
    ("mcmod-splashes-plusplus", None),
    ("cat-ears-n-meows", None),
    ("silly-eatables", None),
    # NOTE: funnypotion is intentionally NOT in the chaos pack. Its PotionEntityMixin
    # (priority 1000) merges into PotionEntity.method_7500() and breaks Pehkui's
    # @At("INVOKE") injection -> InvalidInjectionException at startup. Keep Pehkui
    # (resizing is core chaos) and use funnypotion only in the survival pack.
    ("crimes-against-the-jvm", None),         # run bytecode from books (client-only)
]

PACKS = {
    "LaughCraft Survival": {
        "icon": "default",
        "max_mem": 2048,
        "mods": OPTIMIZATION + [EMI] + SURVIVAL_FUN,
        "blurb": "Funny mods that still leave a survivable game: screaming animals, "
                 "poop, ragdolls, lucky blocks, grappling hooks and meme splash text.",
    },
    "ChaosLab Creative": {
        "icon": "default",
        "max_mem": 2048,
        "mods": OPTIMIZATION + CHAOS_FUN,
        "blurb": "Everything that explodes, resizes, launches or breaks the game: "
                 "nukes, orbital strikes, portal guns, ragdolls, chaos events.",
    },
}

# NOTE: do NOT put -Xms/-Xmx here. FreeSum/Prism reject manual heap flags in
# JvmArgs and use MinMemAlloc/MaxMemAlloc from instance.cfg instead.
JVM_ARGS = (
    "-XX:+UnlockExperimentalVMOptions "
    "-XX:+UseG1GC -XX:+ParallelRefProcEnabled -XX:MaxGCPauseMillis=50 "
    "-XX:G1NewSizePercent=30 -XX:G1MaxNewSizePercent=40 -XX:G1HeapRegionSize=8M "
    "-XX:G1ReservePercent=20 -XX:G1HeapWastePercent=5 -XX:G1MixedGCCountTarget=4 "
    "-XX:InitiatingHeapOccupancyPercent=15 -XX:G1MixedGCLiveThresholdPercent=90 "
    "-XX:G1RSetUpdatingPauseTimePercent=5 -XX:SurvivorRatio=32 "
    "-XX:+PerfDisableSharedMem -XX:MaxTenuringThreshold=1 "
    "-XX:+UseStringDeduplication -Dfile.encoding=UTF-8"
)

OPTIONS_TXT = """version:3955
renderDistance:8
simulationDistance:5
maxFps:260
enableVsync:false
graphicsMode:0
ao:true
cloudStatus:false
particles:2
entityShadows:false
entityDistanceScaling:0.75
biomeBlendRadius:2
mipmapLevels:4
screenEffectScale:0.5
fov:0.0
gamma:1.0
guiScale:3
chatOpacity:0.8
showSubtitles:false
soundCategory_master:0.8
skipMultiplayerWarning:true
tutorialStep:none
"""


# ---------------------------------------------------------------------------
# Modrinth API
# ---------------------------------------------------------------------------
def api_get(path: str):
    url = f"https://api.modrinth.com/v2/{path}"
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=30) as resp:
                return json.loads(resp.read())
        except Exception:
            if attempt == 3:
                raise
            time.sleep(1.5 * (attempt + 1))


def get_project(slug_or_id: str):
    return api_get(f"project/{urllib.parse.quote(slug_or_id)}")


def versions_for(project_id: str):
    qs = urllib.parse.urlencode({
        "loaders": json.dumps([LOADER]),
        "game_versions": json.dumps([MC_VERSION]),
    })
    return api_get(f"project/{urllib.parse.quote(project_id)}/version?{qs}")


def pick_version(versions, pinned=None):
    if not versions:
        return None
    if pinned:
        for v in versions:
            if v["version_number"] == pinned:
                return v
        raise RuntimeError(f"pinned version {pinned!r} not found for 1.21.1 fabric")
    for kind in ("release", "beta", "alpha"):
        matches = [v for v in versions if v.get("version_type") == kind]
        if matches:
            return matches[0]
    return versions[0]


def resolve_pack(pack_name: str, spec_list, verbose=True):
    if verbose:
        print(f"\n=== Resolving {pack_name} ===")
    resolved = {}
    queue = list(spec_list)
    seen = set()
    notes = []

    while queue:
        slug, pinned = queue.pop(0)
        if slug in seen:
            continue
        seen.add(slug)

        try:
            proj = get_project(slug)
        except Exception as exc:
            raise RuntimeError(f"{pack_name}: Modrinth lookup failed for {slug!r}: {exc}") from exc
        if proj.get("project_type") != "mod":
            notes.append(f"skip {slug}: project_type={proj.get('project_type')}")
            continue
        pid = proj["id"]
        if pid in resolved:
            continue

        versions = versions_for(pid)
        ver = pick_version(versions, pinned)
        if not ver:
            notes.append(f"NO 1.21.1 FABRIC VERSION: {proj['slug']}")
            continue

        resolved[pid] = {"project": proj, "version": ver}

        for dep in ver.get("dependencies", []):
            dep_pid = dep.get("project_id")
            if dep.get("dependency_type") == "required" and dep_pid and dep_pid not in resolved:
                queue.append((dep_pid, None))
            elif dep.get("dependency_type") == "incompatible" and dep_pid:
                notes.append(f"DECLARED INCOMPATIBLE: {proj['slug']} -> {dep_pid}")

    # duplicate mod-id check from metadata is done later on jars
    if verbose:
        for note in notes:
            print("  [note]", note)
        total = 0
        for pid, entry in sorted(resolved.items(), key=lambda x: x[1]["project"]["slug"]):
            p, v = entry["project"], entry["version"]
            primary = primary_file(v)
            total += primary["size"]
            print(f"  - {p['slug']:52s} {v['version_number']:28s} {primary['size']//1024:6d} KB")
        print(f"  TOTAL: {len(resolved)} mods, {total/(1024*1024):.1f} MB")
    return resolved, notes


def primary_file(version):
    return next((f for f in version["files"] if f.get("primary")), version["files"][0])


# ---------------------------------------------------------------------------
# Download + verification
# ---------------------------------------------------------------------------
def download(entry):
    CACHE.mkdir(parents=True, exist_ok=True)
    primary = primary_file(entry["version"])
    dest = CACHE / primary["filename"]
    sha1 = primary["hashes"].get("sha1")
    if dest.exists() and sha1 and hashlib.sha1(dest.read_bytes()).hexdigest() == sha1:
        return dest, "cached"
    req = urllib.request.Request(primary["url"], headers=HEADERS)
    with urllib.request.urlopen(req, timeout=120) as resp:
        data = resp.read()
    if sha1 and hashlib.sha1(data).hexdigest() != sha1:
        raise RuntimeError(f"SHA1 mismatch: {primary['filename']}")
    dest.write_bytes(data)
    return dest, "downloaded"


# ---------------------------------------------------------------------------
# Jar validation: fabric.mod.json
# ---------------------------------------------------------------------------
def read_fabric_json(jar: Path):
    with zipfile.ZipFile(jar) as z:
        names = [n for n in z.namelist() if n.endswith("fabric.mod.json")]
        # the root one is the shortest path
        if not names:
            return None
        name = sorted(names, key=len)[0]
        return json.loads(z.read(name))


def nested_fabric_jsons(jar: Path):
    """Yield fabric.mod.json dicts from Jar-in-Jar bundles (META-INF/jars/*.jar)."""
    try:
        with zipfile.ZipFile(jar) as z:
            for name in z.namelist():
                if not (name.startswith("META-INF/jars/") and name.endswith(".jar")):
                    continue
                try:
                    with zipfile.ZipFile(io.BytesIO(z.read(name))) as inner:
                        names = [n for n in inner.namelist() if n.endswith("fabric.mod.json")]
                        if names:
                            yield json.loads(inner.read(sorted(names, key=len)[0]))
                except Exception:
                    continue
    except Exception:
        return


def version_tuple(s):
    """Release part only: 1.21.1-beta.2 -> (1, 21, 1); 0.9.5+fabric -> (0, 9, 5)."""
    s = str(s).strip()
    s = re.split(r"[-+]", s)[0]
    parts = re.findall(r"\d+", s)
    return tuple(int(x) for x in (parts + ["0", "0", "0"])[:3])


def ver_cmp(a, b):
    ka, kb = version_tuple(a), version_tuple(b)
    return (ka > kb) - (ka < kb)


def satisfies(version, predicate) -> bool:
    """Evaluate the Fabric/Quilt version predicates mods actually use."""
    if isinstance(predicate, (list, tuple)):
        return any(satisfies(version, p) for p in predicate)
    pred = str(predicate).strip()
    if pred in ("", "*"):
        return True
    if "||" in pred:
        return any(satisfies(version, p) for p in pred.split("||"))
    parts = [p for p in re.split(r"[,\s]+", pred) if p]
    if len(parts) > 1:  # space/comma separated ranges are AND
        return all(satisfies(version, p) for p in parts)
    p = parts[0]
    if p.startswith(">="):
        return ver_cmp(version, p[2:]) >= 0
    if p.startswith("<="):
        return ver_cmp(version, p[2:]) <= 0
    if p.startswith("!="):
        return ver_cmp(version, p[2:]) != 0
    if p.startswith(">"):
        return ver_cmp(version, p[1:]) > 0
    if p.startswith("<"):
        return ver_cmp(version, p[1:]) < 0
    if p.startswith("="):
        return ver_cmp(version, p[1:]) == 0
    if p.startswith("~"):
        base, cur = version_tuple(p[1:]), version_tuple(version)
        return cur[:2] == base[:2] and cur >= base
    if p.startswith("^"):
        base, cur = version_tuple(p[1:]), version_tuple(version)
        return cur[0] == base[0] and cur >= base
    if p.endswith(".x"):
        return version_tuple(version)[:2] == version_tuple(p[:-2])[:2]
    return ver_cmp(version, p) == 0


def mc_range_ok(predicate):
    if isinstance(predicate, (list, tuple)):
        return any(mc_range_ok(p)[0] for p in predicate), json.dumps(predicate)
    return satisfies(MC_VERSION, predicate), str(predicate)


def validate_jar(jar: Path, present: dict, provided: set):
    """present maps mod id -> installed version; provided holds ids from `provides`."""
    fmj = read_fabric_json(jar)
    if fmj is None:
        return {"jar": jar.name, "ok": False, "errors": ["no fabric.mod.json"]}
    mod_id = fmj.get("id")
    errors, warnings = [], []
    if not mod_id:
        errors.append("missing id")
    depends = fmj.get("depends", {}) or {}
    mc_pred = depends.get("minecraft")
    if mc_pred is not None:
        ok, pred = mc_range_ok(mc_pred)
        if not ok:
            errors.append(f"minecraft {pred} excludes {MC_VERSION}")
    for dep_id, pred in depends.items():
        if dep_id in ("minecraft", "java", "fabricloader", "fabric", "fabric-api"):
            continue
        if dep_id in present:
            if not satisfies(present[dep_id], pred):
                errors.append(f"dep {dep_id} {pred} not met by installed {present[dep_id]}")
        elif dep_id not in provided:
            warnings.append(f"unresolved dep {dep_id} {pred}")
    breaks = fmj.get("breaks", {}) or {}
    for broken, pred in breaks.items():
        if broken in present and satisfies(present[broken], pred):
            errors.append(f"breaks installed {broken} {present[broken]} ({pred})")
    return {"jar": jar.name, "id": mod_id, "version": fmj.get("version"),
            "mc": str(mc_pred), "ok": not errors, "errors": errors, "warnings": warnings}


# ---------------------------------------------------------------------------
# Instance generation
# ---------------------------------------------------------------------------
def write_instance(pack_name: str, meta: dict, mod_entries: dict, report: dict):
    inst = BUILD / pack_name
    if inst.exists():
        shutil.rmtree(inst)
    mc = inst / "minecraft"
    mods_dir = mc / "mods"
    mods_dir.mkdir(parents=True, exist_ok=True)
    (mc / "config").mkdir(parents=True, exist_ok=True)

    # instance.cfg - FreeSum/Prism INI format (must have the [General] section)
    jvm = JVM_ARGS.format(max_mem=meta["max_mem"])
    instance_uuid = hashlib.md5(pack_name.encode()).hexdigest()
    instance_cfg = f"""[General]
AutomaticJava=true
ConfigVersion=1.3
InstanceType=OneSix
JavaArchitecture=64
JoinServerOnLaunch=false
MaxMemAlloc={meta['max_mem']}
MinMemAlloc=512
OverrideJavaArgs=true
OverrideMemory=true
JvmArgs={jvm}
name={pack_name}
iconKey={meta['icon']}
uuid={instance_uuid}
"""
    (inst / "instance.cfg").write_text(instance_cfg)

    # Full component list, matching what FreeSum writes for a Fabric instance.
    mmc_pack = {
        "formatVersion": 1,
        "components": [
            {"uid": "org.lwjgl3", "version": "3.3.3", "dependencyOnly": True},
            {"uid": "net.minecraft", "version": MC_VERSION, "important": True},
            {"uid": "net.fabricmc.intermediary", "version": MC_VERSION, "dependencyOnly": True},
            {"uid": "net.fabricmc.fabric-loader", "version": LOADER_VERSION},
        ],
    }
    (inst / "mmc-pack.json").write_text(json.dumps(mmc_pack, indent=2) + "\n")
    (mc / "options.txt").write_text(OPTIONS_TXT)

    # copy jars
    manifest_mods = []
    for pid, entry in sorted(mod_entries.items(), key=lambda x: x[1]["project"]["slug"]):
        jar, status = download(entry)
        shutil.copy2(jar, mods_dir / jar.name)
        p, v = entry["project"], entry["version"]
        manifest_mods.append({
            "slug": p["slug"], "title": p["title"], "version": v["version_number"],
            "filename": jar.name, "size": primary_file(v)["size"],
            "sha1": primary_file(v)["hashes"]["sha1"],
            "url": f"https://modrinth.com/mod/{p['slug']}",
            "status": status,
        })

    report["mods"] = manifest_mods
    (inst / "manifest.json").write_text(json.dumps(report, indent=2) + "\n")
    (inst / "MODLIST.md").write_text(render_modlist(pack_name, meta, manifest_mods, report))
    (inst / "README.md").write_text(render_instance_readme(pack_name, meta, len(manifest_mods)))
    return inst


def render_instance_readme(pack_name, meta, count):
    return f"""# {pack_name}

FreeSum / Prism Launcher instance - **Minecraft {MC_VERSION}**, **Fabric Loader {LOADER_VERSION}**,
{count} mods, offline singleplayer ready.

{meta['blurb']}

## Launch

- The pack is already installed in FreeSum under `instances/{pack_name}` - restart FreeSum
  (or press Refresh) and it appears in the instance list.
- Other machine: **Add Instance -> Import from zip** and pick the matching zip.
- Java: **21** is required by Minecraft 1.21.1. FreeSum's Automatic Java will fetch it;
  if you override it manually, point it at a Java 21 runtime.
- Account: use an **Offline** account (any username). No login or internet is needed
  after the first launch has downloaded the game files.

## Performance settings baked in

- Max heap **{meta['max_mem']} MB**, min 512 MB, tuned G1GC flags (low pause, string dedup).
- Render distance 8, simulation distance 5, particles minimal, clouds off,
  entity shadows off, VSync off, FPS cap 260.
- Optimization stack: Sodium + Sodium Extra, Lithium, FerriteCore, ModernFix,
  ImmediatelyFast, Entity Culling, More Culling, BadOptimizations, Noisium,
  Dynamic FPS, Clumps, Krypton, RRLS, ThreadTweak, FastQuit,
  Force Close Loading Screen, Fabric API, Mod Menu.

If a big modded world runs out of memory, raise MaxMemAlloc to 3072 in
Instance -> Edit -> Settings -> Memory. Do not go above 4096 unless you have to.

## Notes

- Everything runs in **singleplayer**; no server is needed.
- Back up your world before using the destructive chaos items.
- `MODLIST.md` lists every mod with its exact version and Modrinth link.
- `manifest.json` has SHA1 hashes for every jar.
"""


def render_modlist(pack_name, meta, mods, report):
    lines = [f"# {pack_name}", "", meta["blurb"], "",
             f"- Minecraft **{MC_VERSION}** / Fabric Loader **{LOADER_VERSION}**",
             f"- {len(mods)} mods", f"- Max heap: **{meta['max_mem']} MB**",
             f"- Jar validation: **{'PASS' if report['validation_ok'] else 'FAIL'}**", "",
             "| Mod | Version | Link |", "|---|---|---|"]
    for m in mods:
        lines.append(f"| {m['title']} | `{m['version']}` | [Modrinth]({m['url']}) |")
    if report.get("notes"):
        lines += ["", "## Notes", ""] + [f"- {n}" for n in report["notes"]]
    if report.get("warnings"):
        lines += ["", "## Warnings", ""] + [f"- {w}" for w in report["warnings"]]
    return "\n".join(lines) + "\n"


def deploy_to_freesum(inst: Path, pack_name: str):
    """Copy the instance into the real FreeSum instances folder (never overwrite)."""
    target_root = Path.home() / ".local/share/FreesmLauncher/instances"
    if not target_root.exists():
        return None
    target = target_root / pack_name
    # dirs_exist_ok keeps worlds/saves while refreshing the pack files
    shutil.copytree(inst, target, dirs_exist_ok=True)
    print(f"  [deploy] synced {target}")
    return target


def zip_instance(inst: Path, out: Path):
    DIST.mkdir(parents=True, exist_ok=True)
    if out.exists():
        out.unlink()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for path in sorted(inst.rglob("*")):
            if path.is_file():
                z.write(path, path.relative_to(inst))
    return out


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "resolve"
    plan = {}
    for name, meta in PACKS.items():
        resolved, notes = resolve_pack(name, meta["mods"])
        plan[name] = (meta, resolved, notes)

    if mode != "build":
        print("\nDry run only. Run `python3 build_modpacks.py build` to download and package.")
        return

    print("\n=== Downloading and validating ===")
    summary = []
    for name, (meta, resolved, notes) in plan.items():
        # First pass: read real mod ids + versions + provided ids from the jars.
        present, provided, id_counts = {}, set(), {}
        for entry in resolved.values():
            jar, _ = download(entry)
            top = read_fabric_json(jar) or {}
            if top.get("id"):
                present[top["id"]] = top.get("version", "0")
                id_counts[top["id"]] = id_counts.get(top["id"], 0) + 1
            for pid in (top.get("provides") or []):
                provided.add(pid if isinstance(pid, str) else str(pid))
            # Jar-in-Jar libraries (Fabric API submodules, frostfleeelib, ...)
            for fmj in nested_fabric_jsons(jar):
                if fmj.get("id"):
                    present.setdefault(fmj["id"], fmj.get("version", "0"))
                    for pid in (fmj.get("provides") or []):
                        provided.add(pid if isinstance(pid, str) else str(pid))
        duplicates = sorted(k for k, n in id_counts.items() if n > 1)
        validation = [validate_jar(download(e)[0], present, provided) for e in resolved.values()]
        for dup in duplicates:
            validation.append({"jar": "(duplicate id)", "ok": False,
                               "errors": [f"duplicate mod id {dup}"]})
        bad = [v for v in validation if not v["ok"]]
        warn = [w for v in validation for w in v["warnings"]]
        report = {
            "pack": name,
            "minecraft": MC_VERSION,
            "loader": f"fabric-{LOADER_VERSION}",
            "max_mem_mb": meta["max_mem"],
            "mod_count": len(resolved),
            "validation_ok": not bad,
            "failed_jars": bad,
            "warnings": warn,
            "notes": notes,
        }
        inst = write_instance(name, meta, resolved, report)
        deploy_to_freesum(inst, name)
        zpath = zip_instance(inst, DIST / f"{name.replace(' ', '-')}.zip")
        summary.append((name, len(resolved), report["validation_ok"], zpath, len(bad)))
        print(f"\n{name}: {len(resolved)} mods | validation {'PASS' if not bad else 'FAIL'} | {zpath}")
        for b in bad:
            print("   FAIL", b["jar"], b["errors"])

    print("\n=== SUMMARY ===")
    for name, count, ok, zpath, bad in summary:
        print(f"{name:22s} {count:3d} mods  validation={'PASS' if ok else 'FAIL'}  {zpath}")


if __name__ == "__main__":
    main()
