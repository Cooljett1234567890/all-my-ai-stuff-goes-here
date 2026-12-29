#!/usr/bin/env python3
"""Re-verify the built FreeSum modpack zips and deployed instances.

Checks, per pack:
  * required FreeSum/Prism files exist in the zip
  * instance.cfg is valid INI, memory is capped, JVM args match
  * mmc-pack.json pins 1.21.1 + Fabric
  * options.txt is performance-tuned
  * every jar matches the SHA1 in manifest.json
  * every fabric.mod.json loads, mod ids are unique, Minecraft range accepts 1.21.1
  * required dependencies are present (including Jar-in-Jar libraries)
  * no installed mod is hit by another mod's `breaks` predicate
"""

import configparser
import hashlib
import json
import re
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_modpacks as b

REQUIRED = ["instance.cfg", "mmc-pack.json", "manifest.json",
            "minecraft/options.txt"]


def check_zip(zip_path: Path):
    errors, warnings = [], []
    with zipfile.ZipFile(zip_path) as z:
        names = set(z.namelist())
        for req in REQUIRED:
            if req not in names:
                errors.append(f"missing {req}")
        jars = sorted(n for n in names if n.startswith("minecraft/mods/") and n.endswith(".jar"))
        if not jars:
            errors.append("no mod jars")

        cfg_text = z.read("instance.cfg").decode()
        cp = configparser.ConfigParser()
        try:
            cp.read_string(cfg_text)
        except Exception as e:
            errors.append(f"instance.cfg is not valid INI: {e}")
            cp = None
        if cp:
            if not cp.has_section("General"):
                errors.append("instance.cfg missing [General]")
            else:
                max_mem = int(cp["General"].get("MaxMemAlloc", "0"))
                min_mem = int(cp["General"].get("MinMemAlloc", "0"))
                if max_mem > 2048:
                    errors.append(f"MaxMemAlloc {max_mem} > 2048")
                if min_mem != 512:
                    errors.append(f"MinMemAlloc {min_mem} != 512")
                jvm = cp["General"].get("JvmArgs", "")
                if "-Xmx" in jvm or "-Xms" in jvm:
                    errors.append("JvmArgs contains -Xmx/-Xms (FreeSum rejects this)")
                if "UseG1GC" not in jvm:
                    errors.append("JvmArgs missing G1GC")
                if "G1NewSizePercent" in jvm and "UnlockExperimentalVMOptions" not in jvm:
                    errors.append("experimental G1 flags without UnlockExperimentalVMOptions")

        pack = json.loads(z.read("mmc-pack.json"))
        uids = {c["uid"]: c["version"] for c in pack["components"]}
        if uids.get("net.minecraft") != b.MC_VERSION:
            errors.append(f"mmc-pack minecraft != {b.MC_VERSION}")
        if uids.get("net.fabricmc.fabric-loader") != b.LOADER_VERSION:
            errors.append("mmc-pack fabric-loader mismatch")

        opts = z.read("minecraft/options.txt").decode()
        for key, want in [("renderDistance", "8"), ("particles", "2"),
                          ("cloudStatus", "false"), ("enableVsync", "false")]:
            if not re.search(rf"^{key}:{re.escape(want)}$", opts, re.M):
                errors.append(f"options.txt {key} != {want}")

        manifest = json.loads(z.read("manifest.json"))
        if manifest["mod_count"] != len(jars):
            errors.append(f"manifest says {manifest['mod_count']} mods, zip has {len(jars)}")
        by_name = {m["filename"]: m for m in manifest["mods"]}

        tmp = Path(tempfile.mkdtemp(prefix="verify-"))
        z.extractall(tmp)

        present, provided, id_counts = {}, set(), {}
        for jar in jars:
            data = z.read(jar)
            sha1 = hashlib.sha1(data).hexdigest()
            meta = by_name.get(Path(jar).name)
            if not meta:
                errors.append(f"{Path(jar).name} not in manifest")
            elif meta["sha1"] != sha1:
                errors.append(f"SHA1 mismatch {Path(jar).name}")
            path = tmp / jar
            top = b.read_fabric_json(path) or {}
            if not top.get("id"):
                errors.append(f"{Path(jar).name} has no mod id")
                continue
            present[top["id"]] = top.get("version", "0")
            id_counts[top["id"]] = id_counts.get(top["id"], 0) + 1
            for pid in (top.get("provides") or []):
                provided.add(str(pid))
            for inner in b.nested_fabric_jsons(path):
                if inner.get("id"):
                    present.setdefault(inner["id"], inner.get("version", "0"))
                    for pid in (inner.get("provides") or []):
                        provided.add(str(pid))

        for mod_id, n in id_counts.items():
            if n > 1:
                errors.append(f"duplicate mod id {mod_id} ({n} jars)")

        for jar in jars:
            path = tmp / jar
            res = b.validate_jar(path, present, provided)
            if not res["ok"]:
                errors += [f"{Path(jar).name}: {e}" for e in res["errors"]]
            warnings += [f"{Path(jar).name}: {w}" for w in res["warnings"]]

        shutil.rmtree(tmp, ignore_errors=True)

    return {"zip": zip_path.name, "mods": len(jars), "errors": errors,
            "warnings": warnings, "ok": not errors}


def main():
    zips_only = "--zips-only" in sys.argv[1:]
    results = []
    for zip_path in sorted(b.DIST.glob("*.zip")):
        results.append(check_zip(zip_path))

    # Optional: deployed instances must exist in FreeSum and match the build folder.
    # --zips-only decouples verification from the local launcher deployment (CI).
    inst_root = Path.home() / ".local/share/FreesmLauncher/instances"
    deployed = []
    if not zips_only:
        for name in b.PACKS:
            d = inst_root / name
            built = b.BUILD / name / "minecraft/mods"
            dm = d / "minecraft/mods"
            ok, extra = False, []
            if d.exists() and built.exists() and dm.exists():
                def digest(folder):
                    return {p.name: hashlib.sha1(p.read_bytes()).hexdigest()
                            for p in folder.glob("*.jar")}
                bd, dd = digest(built), digest(dm)
                # every built jar must be deployed with the same hash; user extras are fine
                ok = all(dd.get(n) == h for n, h in bd.items())
                extra = sorted(set(dd) - set(bd))
            deployed.append((name, d.exists() and ok, len(list(dm.glob("*.jar"))) if dm.exists() else 0, extra))

    for r in results:
        print(f"\n{'PASS' if r['ok'] else 'FAIL'}  {r['zip']}  ({r['mods']} jars)")
        for e in r["errors"]:
            print("   ERROR:", e)
        for w in r["warnings"]:
            print("   warn:", w)
    if not zips_only:
        print("\nDeployed to FreeSum:")
        for name, exists, n, extra in deployed:
            print(f"  {'OK ' if exists else 'MISSING'} {name}: {n} jars in {inst_root/name}")
            if extra:
                print(f"       user-added extras kept: {', '.join(extra)}")

    ok = bool(results) and all(r["ok"] for r in results) and (zips_only or all(e for _, e, _, _ in deployed))
    print("\nOVERALL:", "PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
