#!/usr/bin/env python3
"""Unified AI Mission Control — Antigravity + OpenCode + Pi + Codex + Capy.
Strictly bound to 127.0.0.1 (localhost only, zero port forwarding).
"""

import argparse
import json
import math
import os
import re
import sqlite3
import tempfile
import threading
import time
from collections import defaultdict, deque
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

HOME = Path.home()
STATIC_DIR = Path(__file__).resolve().parent

# Source paths
AGY_DIR = HOME / ".gemini" / "antigravity-cli"
T3_AGY_PROVIDERS = HOME / ".t3" / "userdata" / "providers" / "antigravity"

OPENCODE_DB = HOME / ".local" / "share" / "opencode" / "opencode.db"
PI_SESSIONS = HOME / ".pi" / "agent" / "sessions"
CODEX_SESSIONS = HOME / ".codex" / "sessions"
CODEX_ARCHIVED = HOME / ".codex" / "archived_sessions"
CAPY_JAMS = HOME / ".local" / "share" / "capy-agy-mod" / "data" / "jams.json"

CAPY_LEDGER_PATH = HOME / ".config" / "agy-monitor" / "capy_usage.json"
T3_RATES_PATH = HOME / ".t3" / "userdata" / "usage-model-rates.json"

PLAN_MONTHLY_USD = 20.00  # Google AI Pro ($20/mo)

CONTENT_TYPES = {
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".json": "application/json",
    ".woff2": "font/woff2",
}

PLATFORM_ORDER = ("antigravity", "capy", "codex", "pi", "opencode")
PLATFORM_META = {
    "antigravity": {
        "name": "Antigravity",
        "plan": "Google AI Pro ($20/mo)",
        "color": "#22d3ee",
    },
    "capy": {
        "name": "Capy",
        "plan": "Free Unlimited Cloud",
        "color": "#fb923c",
    },
    "codex": {
        "name": "Codex",
        "plan": "ChatGPT Free Plan",
        "color": "#34d399",
    },
    "pi": {
        "name": "Pi",
        "plan": "Free NIM / Router Pools",
        "color": "#a78bfa",
    },
    "opencode": {
        "name": "OpenCode",
        "plan": "Free OpenCode Plan",
        "color": "#60a5fa",
    },
}

VALID_LOGO_KEYS = frozenset({
    "gemini", "claude", "openai", "deepseek", "nvidia", "glm", "kimi",
    "openrouter", "antigravity", "capy", "codex", "pi", "opencode",
    "particle", "tokenrouter", "default",
})

# Reference API rates ($ per 1M tokens) used as fallback if not matched in T3's LiteLLM table
MODEL_RATES = {
    "neon": {"input": 2.50, "cache": 0.25, "output": 15.00, "label": "Gemini Neon"},
    "carbon": {"input": 1.50, "cache": 0.15, "output": 10.00, "label": "Gemini Carbon"},
    "helium": {"input": 0.50, "cache": 0.05, "output": 3.00, "label": "Gemini Helium"},
    "hydrogen": {"input": 0.15, "cache": 0.02, "output": 0.60, "label": "Gemini Hydrogen"},
    "opus": {"input": 5.00, "cache": 0.50, "output": 25.00, "label": "Claude Opus"},
    "sonnet": {"input": 3.00, "cache": 0.30, "output": 15.00, "label": "Claude Sonnet"},
    "gpt-6": {"input": 2.50, "cache": 0.25, "output": 15.00, "label": "GPT-6 Luna"},
    "gpt-5": {"input": 1.75, "cache": 0.18, "output": 10.00, "label": "GPT-5 / Codex"},
    "luna": {"input": 2.00, "cache": 0.20, "output": 12.00, "label": "GPT Luna"},
    "deepseek": {"input": 0.15, "cache": 0.003, "output": 0.60, "label": "DeepSeek"},
    "kimi": {"input": 0.60, "cache": 0.10, "output": 2.50, "label": "Kimi"},
    "particle": {"input": 0.30, "cache": 0.03, "output": 1.00, "label": "Particle 1"},
    "glm": {"input": 0.15, "cache": 0.03, "output": 0.50, "label": "GLM"},
    "nemotron": {"input": 0.20, "cache": 0.02, "output": 0.60, "label": "Nemotron"},
    "pickle": {"input": 0.25, "cache": 0.03, "output": 0.80, "label": "Big Pickle"},
    "default": {"input": 0.50, "cache": 0.05, "output": 2.00, "label": "Other"},
}


def _load_t3_rates() -> dict[str, dict]:
    index = {}
    if not T3_RATES_PATH.exists():
        return index
    try:
        doc = json.loads(T3_RATES_PATH.read_text()).get("document", {})
        for k, v in doc.items():
            if not isinstance(v, dict):
                continue
            inp = v.get("input_cost_per_token")
            out = v.get("output_cost_per_token")
            if inp is None or out is None:
                continue
            cache = v.get("cache_read_input_token_cost")
            entry = {
                "input": float(inp) * 1_000_000.0,
                "cache": float(cache) * 1_000_000.0 if cache is not None else float(inp) * 100_000.0,
                "output": float(out) * 1_000_000.0,
            }
            kl = k.lower()
            index[kl] = entry
            short = kl.split("/")[-1]
            if short not in index:
                index[short] = entry
    except Exception:
        pass
    return index


_T3_RATES = _load_t3_rates()

# In-memory mtime+size cache so 1s SSE ticks take <10ms
_FILE_CACHE: dict[str, tuple[float, int, dict]] = {}
# Safe basename -> Path lookup caches populated during collection for instant bot step reads
_PI_PATH_INDEX: dict[str, Path] = {}
_CODEX_PATH_INDEX: dict[str, Path] = {}


def _logo_url(key: str) -> str:
    k = key if key in VALID_LOGO_KEYS else "default"
    return f"/static/logos/{k}.svg"


def logo_for_model(name: str) -> str:
    """Resolve a model name (or 'Model (Provider)') to /static/logos/<key>.svg."""
    raw = (name or "").strip()
    if raw.endswith(")") and " (" in raw:
        raw = raw.rsplit(" (", 1)[0]
    m = raw.lower()
    if any(k in m for k in ("gemini", "neon", "carbon", "helium", "hydrogen")):
        return _logo_url("gemini")
    if any(k in m for k in ("claude", "opus", "sonnet", "haiku", "anthropic")):
        return _logo_url("claude")
    if "deepseek" in m:
        return _logo_url("deepseek")
    if any(k in m for k in ("gpt", "luna", "openai", "codex")) or m in ("o1", "o3", "o4") or any(
        m.startswith(p) for p in ("o1-", "o3-", "o4-")
    ):
        return _logo_url("openai")
    if "particle" in m:
        return _logo_url("particle")
    if any(k in m for k in ("glm", "z-ai", "zai")):
        return _logo_url("glm")
    if any(k in m for k in ("kimi", "moonshot")):
        return _logo_url("kimi")
    if any(k in m for k in ("nemotron", "nvidia")):
        return _logo_url("nvidia")
    return _logo_url("default")


def logo_for_provider(provider: str) -> str:
    """Resolve a provider or platform label to /static/logos/<key>.svg."""
    p = (provider or "").strip().lower()
    if not p:
        return _logo_url("default")
    if "antigravity" in p or p == "agy":
        return _logo_url("antigravity")
    if "capy" in p:
        return _logo_url("capy")
    if "codex" in p:
        return _logo_url("codex")
    if "openai" in p:
        return _logo_url("openai")
    if "opencode" in p:
        return _logo_url("opencode")
    if "tokenrouter" in p or "terarouter" in p:
        return _logo_url("tokenrouter")
    if "openrouter" in p:
        return _logo_url("openrouter")
    if "nvidia" in p or "nim" in p:
        return _logo_url("nvidia")
    if "deepseek" in p:
        return _logo_url("deepseek")
    if "gemini" in p or "google" in p:
        return _logo_url("gemini")
    if "claude" in p or "anthropic" in p:
        return _logo_url("claude")
    if "particle" in p:
        return _logo_url("particle")
    if "glm" in p or "z-ai" in p:
        return _logo_url("glm")
    if "kimi" in p or "moonshot" in p:
        return _logo_url("kimi")
    if p == "pi" or p.startswith("pi ") or p.endswith(" pi") or " pi " in p:
        return _logo_url("pi")
    return _logo_url("default")


def ensure_capy_ledger() -> dict:
    if not CAPY_LEDGER_PATH.exists():
        return {"updated_at": "", "source": "not configured", "charged_usd": 0.0, "models": [], "daily": {}, "threads": []}
    try:
        return json.loads(CAPY_LEDGER_PATH.read_text())
    except Exception:
        return {"updated_at": "", "source": "not configured", "charged_usd": 0.0, "models": [], "daily": {}, "threads": []}


def get_rate_profile(model_name: str) -> tuple[str, dict]:
    m = (model_name or "").lower()
    for key in (
        "neon", "carbon", "helium", "hydrogen",
        "opus", "sonnet", "gpt-6", "gpt-5", "luna",
        "deepseek", "kimi", "particle", "glm", "nemotron", "pickle",
    ):
        if key in m:
            return key, MODEL_RATES[key]
    return "default", MODEL_RATES["default"]


def resolve_rate(model_name: str) -> tuple[dict, str, str]:
    """Return (rate_dict, source_label, matched_key) using T3 LiteLLM first, then reference rates."""
    ml = (model_name or "").lower().strip()
    short = ml.split("/")[-1]
    if ml and ml in _T3_RATES:
        return _T3_RATES[ml], "T3 LiteLLM", ml
    if short and short in _T3_RATES:
        return _T3_RATES[short], "T3 LiteLLM", short
    tkey, r = get_rate_profile(model_name)
    return r, "Reference", tkey


def calc_cost(model_name: str, inp: int, cache: int, out: int) -> tuple[float, float]:
    r, _, _ = resolve_rate(model_name)
    api_cost = (inp * r["input"] + cache * r["cache"] + out * r["output"]) / 1_000_000.0
    uncached = ((inp + cache) * r["input"] + out * r["output"]) / 1_000_000.0
    return api_cost, uncached


def pretty_provider(provider: str, fallback: str) -> str:
    p = (provider or "").strip().lower()
    if not p:
        return fallback
    mapping = {
        "tokenrouter": "TokenRouter",
        "terarouter": "TeraRouter",
        "runcomputer": "RunComputer",
        "openrouter": "OpenRouter",
        "nvidia": "NVIDIA NIM",
        "nim": "NVIDIA NIM",
        "opencode": "OpenCode Free",
        "capy": "Capy Free",
        "antigravity": "Antigravity",
        "codex": "Codex Free",
        "openai": "Codex Free",
        "freebuff": "Freebuff",
        "commandcode": "CommandCode",
        "command-code": "CommandCode",
        "pi": "Pi",
    }
    for k, label in mapping.items():
        if k in p:
            return label
    return provider.strip().title()


def format_model_provider(model_name: str, provider_label: str) -> str:
    return f"{pretty_model(model_name)} ({provider_label})"


def split_model_provider(display_name: str, default_provider: str = "") -> tuple[str, str]:
    s = (display_name or "").strip()
    if s.endswith(")") and " (" in s:
        base, prov = s.rsplit(" (", 1)
        return base.strip(), prov[:-1].strip()
    return s or "Unknown", default_provider


def pretty_model(model_name: str) -> str:
    if not model_name or model_name == "unknown":
        return "Unknown"
    m = model_name.strip()
    ml = m.lower()
    if "gemini-4-neon" in ml or "gemini-neon" in ml:
        eff = next((n for t, n in (("xhigh", "Extra"), ("high", "High"), ("medium", "Medium"), ("low", "Low")) if t in ml), "")
        return f"Gemini Neon{f' {eff}' if eff else ''}"
    if "gemini-helium" in ml:
        eff = next((n for t, n in (("xhigh", "Extra"), ("high", "High"), ("medium", "Medium"), ("low", "Low")) if t in ml), "")
        return f"Gemini Helium{f' {eff}' if eff else ''}"
    if "gemini-4-hydrogen" in ml or "gemini-hydrogen" in ml:
        eff = next((n for t, n in (("xhigh", "Extra"), ("high", "High"), ("medium", "Medium"), ("low", "Low")) if t in ml), "")
        return f"Gemini Hydrogen{f' {eff}' if eff else ''}"
    if "deepseek" in ml:
        if "1214" in ml:
            return "DeepSeek V4.1 Flash 1214"
        if "1017" in ml:
            return "DeepSeek V4.1 Flash 1017"
        if "free" in ml:
            return "DeepSeek V4.1 Flash Free"
        return m.split("/")[-1]
    if "/" in m:
        return m.split("/")[-1]
    return m


def parse_iso(ts: str | None) -> float:
    if not ts:
        return 0.0
    try:
        s = str(ts).replace("Z", "+00:00").replace(" ", "T")
        if "." in s:
            head, rest = s.split(".", 1)
            tz = ""
            for sep in ("+", "-"):
                if sep in rest:
                    frac, tz_part = rest.split(sep, 1)
                    tz = sep + tz_part
                    rest = frac
                    break
            s = f"{head}.{rest[:6]}{tz}"
        return datetime.fromisoformat(s).timestamp()
    except Exception:
        return 0.0


def fmt_time_short(ts: float | int | str | None) -> str:
    if not ts:
        return ""
    if isinstance(ts, str):
        val = parse_iso(ts)
    else:
        val = float(ts)
        if val > 1e12:
            val /= 1000.0
    if val <= 0:
        return ""
    try:
        return datetime.fromtimestamp(val).strftime("%Y-%m-%d %H:%M:%S")
    except Exception:
        return ""


def summarize_text(s: str, limit: int = 140) -> str:
    clean = " ".join((s or "").strip().split())
    return (clean[: limit - 3] + "...") if len(clean) > limit else clean


def _new_model_bucket() -> dict:
    return {
        "input": 0,
        "cache": 0,
        "output": 0,
        "cost": 0.0,
        "uncached": 0.0,
        "saved": 0.0,
        "base_model": "",
        "provider": "",
        "raw_model": "",
    }


def _new_platform_agg(actual_usd: float = 0.0) -> dict:
    return {
        "input": 0,
        "cache": 0,
        "output": 0,
        "total": 0,
        "cost": 0.0,
        "uncached": 0.0,
        "saved": 0.0,
        "actual_usd": actual_usd,
        "daily": defaultdict(int),
        "models": defaultdict(_new_model_bucket),
    }


def _make_bot(
    *,
    bot_id: str,
    raw_id: str,
    platform: str,
    title: str,
    state: str,
    what_doing: str,
    base_model: str,
    provider: str,
    tier: str,
    is_subagent: bool,
    step_count: int,
    last_ts: float,
    age_sec: int,
    tokens_total: int,
    tokens_in: int,
    tokens_cache: int,
    tokens_out: int,
    api_cost_usd: float,
    actual_cost_usd: float,
) -> dict:
    pmeta = PLATFORM_META[platform]
    model_display = f"{base_model} ({provider})" if provider else base_model
    return {
        "id": bot_id,
        "raw_id": raw_id,
        "platform": platform,
        "platform_name": pmeta["name"],
        "platform_logo": _logo_url(platform),
        "model_logo": logo_for_model(base_model),
        "title": title,
        "state": state,
        "what_doing": what_doing,
        "model": model_display,
        "provider": provider,
        "tier": tier,
        "is_subagent": is_subagent,
        "step_count": step_count,
        "last_ts": last_ts,
        "age_sec": age_sec,
        "tokens": {
            "total": tokens_total,
            "input": tokens_in,
            "cache": tokens_cache,
            "output": tokens_out,
        },
        "api_cost_usd": round(api_cost_usd, 4),
        "actual_cost_usd": round(actual_cost_usd, 4),
    }


def cached_parse(path: Path, parser_fn):
    try:
        st = path.stat()
    except OSError:
        return None
    key = str(path)
    hit = _FILE_CACHE.get(key)
    if hit and hit[0] == st.st_mtime and hit[1] == st.st_size:
        return hit[2]
    val = parser_fn(path)
    _FILE_CACHE[key] = (st.st_mtime, st.st_size, val)
    return val


# ---------------- 1. ANTIGRAVITY ----------------

def _parse_agy_transcript(tpath: Path) -> dict:
    info = {
        "input": 0, "cache": 0, "output": 0, "total": 0,
        "cost": 0.0, "uncached": 0.0, "saved": 0.0, "last_model": "unknown",
        "last_action": "", "last_status": "", "last_ts": 0.0, "turns": 0,
        "daily": defaultdict(int),
        "models": defaultdict(lambda: {"input": 0, "cache": 0, "output": 0, "cost": 0.0, "uncached": 0.0, "saved": 0.0}),
    }
    try:
        with tpath.open("r", errors="ignore") as f:
            for line in f:
                if not line.strip():
                    continue
                try:
                    obj = json.loads(line)
                except Exception:
                    continue
                ts = parse_iso(obj.get("created_at"))
                if ts >= info["last_ts"]:
                    info["last_ts"] = ts
                    info["last_status"] = obj.get("status") or ""
                    c = obj.get("content")
                    if isinstance(c, str) and c.strip():
                        info["last_action"] = summarize_text(c)
                    elif obj.get("type"):
                        info["last_action"] = str(obj["type"]).replace("_", " ").title()
                if "input_tokens" in obj or "output_tokens" in obj:
                    inp = int(obj.get("input_tokens") or 0)
                    cache = int(obj.get("cache_read_tokens") or 0)
                    out = int(obj.get("output_tokens") or 0)
                    tot = inp + cache + out
                    model = obj.get("model") or "unknown"
                    cost, uncached = calc_cost(model, inp, cache, out)
                    saved = max(0.0, uncached - cost)
                    info["input"] += inp
                    info["cache"] += cache
                    info["output"] += out
                    info["total"] += tot
                    info["cost"] += cost
                    info["uncached"] += uncached
                    info["saved"] += saved
                    info["last_model"] = model
                    info["turns"] += 1
                    mb = info["models"][model]
                    mb["input"] += inp
                    mb["cache"] += cache
                    mb["output"] += out
                    mb["cost"] += cost
                    mb["uncached"] += uncached
                    mb["saved"] += saved
                    if ts > 0:
                        info["daily"][datetime.fromtimestamp(ts).strftime("%Y-%m-%d")] += tot
    except Exception:
        pass
    info["daily"] = dict(info["daily"])
    info["models"] = {k: dict(v) for k, v in info["models"].items()}
    return info


def antigravity_roots() -> list[Path]:
    """Return every Antigravity CLI data root: native ~/.gemini plus T3-managed provider installs."""
    roots: list[Path] = []
    seen: set[Path] = set()

    def add(path: Path) -> None:
        if not path.is_dir():
            return
        try:
            resolved = path.resolve()
        except OSError:
            return
        if resolved not in seen:
            seen.add(resolved)
            roots.append(path)

    add(AGY_DIR)
    if T3_AGY_PROVIDERS.is_dir():
        try:
            for entry in sorted(T3_AGY_PROVIDERS.iterdir()):
                add(entry / "antigravity-acp")
        except OSError:
            pass
    return roots


def _load_agy_db(db_path: Path) -> dict[str, dict]:
    rows: dict[str, dict] = {}
    if not db_path.exists():
        return rows
    try:
        conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True, timeout=2.0)
        conn.row_factory = sqlite3.Row
        for r in conn.execute(
            """SELECT conversation_id, title, preview, step_count, last_modified_time,
                      workspace_uris, parent_conversation_id, not_fully_idle, killed
               FROM conversation_summaries"""
        ):
            ws = ""
            try:
                uris = json.loads(r["workspace_uris"] or "[]")
                if uris:
                    ws = uris[0].replace("file://", "")
            except Exception:
                pass
            rows[r["conversation_id"]] = {
                "title": r["title"] or "",
                "preview": r["preview"] or "",
                "step_count": int(r["step_count"] or 0),
                "last_ts": parse_iso(r["last_modified_time"]),
                "workspace": ws,
                "parent_id": r["parent_conversation_id"] or "",
                "not_fully_idle": bool(r["not_fully_idle"]),
                "killed": bool(r["killed"]),
            }
        conn.close()
    except Exception:
        pass
    return rows


def collect_antigravity(now: float) -> tuple[list[dict], dict]:
    candidates: dict[str, list[tuple[dict, Path | None]]] = {}
    for root in antigravity_roots():
        db_rows = _load_agy_db(root / "conversation_summaries.db")
        brain = root / "brain"
        ids = set(db_rows.keys())
        if brain.is_dir():
            try:
                for p in brain.iterdir():
                    if p.is_dir() and not p.name.startswith("."):
                        ids.add(p.name)
            except OSError:
                pass
        for cid in ids:
            tpath = brain / cid / ".system_generated" / "logs" / "transcript.jsonl"
            candidates.setdefault(cid, []).append((db_rows.get(cid, {}), tpath if tpath.is_file() else None))

    bots = []
    agg = _new_platform_agg(actual_usd=PLAN_MONTHLY_USD)

    for cid, entries in candidates.items():
        meta: dict = {}
        tpath: Path | None = None
        best_mtime = -1.0
        for cand_meta, cand_tpath in entries:
            if cand_meta and cand_meta.get("last_ts", 0.0) >= meta.get("last_ts", 0.0):
                meta = cand_meta
            if cand_tpath is not None:
                try:
                    mt = cand_tpath.stat().st_mtime
                except OSError:
                    mt = 0.0
                if mt > best_mtime:
                    best_mtime = mt
                    tpath = cand_tpath

        tr = cached_parse(tpath, _parse_agy_transcript) if tpath is not None else None
        if not meta and (not tr or tr["turns"] == 0):
            continue
        tr = tr or {
            "input": 0, "cache": 0, "output": 0, "total": 0,
            "cost": 0.0, "uncached": 0.0, "saved": 0.0,
            "last_model": "unknown", "last_action": "", "last_status": "",
            "last_ts": 0.0, "turns": 0, "daily": {}, "models": {},
        }

        last_ts = max(meta.get("last_ts", 0.0), tr["last_ts"])
        age = max(0.0, now - last_ts) if last_ts > 0 else 9999999
        if meta.get("killed"):
            state = "killed"
        elif meta.get("not_fully_idle") or (tr["last_status"] in ("RUNNING", "PENDING", "IN_PROGRESS") and age < 180) or age < 45:
            state = "active"
        elif age < 3600:
            state = "recent"
        else:
            state = "idle"

        agg["input"] += tr["input"]
        agg["cache"] += tr["cache"]
        agg["output"] += tr["output"]
        agg["total"] += tr["total"]
        agg["cost"] += tr["cost"]
        agg["uncached"] += tr["uncached"]
        agg["saved"] += tr["saved"]
        for d, v in tr["daily"].items():
            agg["daily"][d] += v
        for m, md in tr["models"].items():
            base = pretty_model(m)
            key = f"{base} (Antigravity)"
            ma = agg["models"][key]
            ma["base_model"] = base
            ma["provider"] = "Antigravity"
            if not ma["raw_model"]:
                ma["raw_model"] = m
            for k in ("input", "cache", "output", "cost", "uncached", "saved"):
                ma[k] += md[k]

        tkey, _ = get_rate_profile(tr["last_model"])
        base_last = pretty_model(tr["last_model"])
        bots.append(_make_bot(
            bot_id=f"agy:{cid}",
            raw_id=cid,
            platform="antigravity",
            title=meta.get("title") or summarize_text(meta.get("preview", ""), 56) or f"Session {cid[:8]}",
            state=state,
            what_doing=tr["last_action"] or summarize_text(meta.get("preview", ""), 140) or "Idle",
            base_model=base_last,
            provider="Antigravity",
            tier=tkey,
            is_subagent=bool(meta.get("parent_id")),
            step_count=max(meta.get("step_count", 0), tr["turns"]),
            last_ts=last_ts,
            age_sec=int(age),
            tokens_total=tr["total"],
            tokens_in=tr["input"],
            tokens_cache=tr["cache"],
            tokens_out=tr["output"],
            api_cost_usd=tr["cost"],
            actual_cost_usd=0.0,
        ))

    return bots, agg


# ---------------- 2. OPENCODE ----------------

def collect_opencode(now: float) -> tuple[list[dict], dict]:
    bots = []
    agg = _new_platform_agg(actual_usd=0.0)
    if not OPENCODE_DB.exists():
        return bots, agg
    try:
        conn = sqlite3.connect(f"file:{OPENCODE_DB}?mode=ro", uri=True, timeout=2.0)
        conn.row_factory = sqlite3.Row
        msg_counts: dict[str, int] = {}
        try:
            for row in conn.execute("SELECT session_id, COUNT(*) AS cnt FROM session_message GROUP BY session_id"):
                msg_counts[row["session_id"]] = int(row["cnt"] or 0)
        except Exception:
            pass
        for r in conn.execute(
            """SELECT id, title, directory, model, cost, tokens_input, tokens_output,
                      tokens_reasoning, tokens_cache_read, tokens_cache_write,
                      time_created, time_updated, time_busy, time_idle, parent_id
               FROM session_v2"""
        ):
            inp = int(r["tokens_input"] or 0) + int(r["tokens_cache_write"] or 0)
            cache = int(r["tokens_cache_read"] or 0)
            out = int(r["tokens_output"] or 0) + int(r["tokens_reasoning"] or 0)
            tot = inp + cache + out
            model_raw = "unknown"
            provider_raw = "opencode"
            try:
                mj = json.loads(r["model"] or "{}")
                model_raw = mj.get("id") or mj.get("modelID") or "unknown"
                provider_raw = mj.get("providerID") or "opencode"
            except Exception:
                model_raw = str(r["model"] or "unknown")
            prov_label = pretty_provider(provider_raw, "OpenCode Free")
            base_model = pretty_model(model_raw)
            model_display = f"{base_model} ({prov_label})"
            api_cost, uncached = calc_cost(model_raw, inp, cache, out)
            saved = max(0.0, uncached - api_cost)

            ts_ms = int(r["time_updated"] or r["time_created"] or 0)
            last_ts = ts_ms / 1000.0 if ts_ms > 1e12 else float(ts_ms)
            age = max(0.0, now - last_ts) if last_ts > 0 else 9999999
            is_busy = bool(r["time_busy"]) and (not r["time_idle"] or int(r["time_busy"]) > int(r["time_idle"]))
            if is_busy and age < 300:
                state = "active"
            elif age < 3600:
                state = "recent"
            else:
                state = "idle"

            agg["input"] += inp
            agg["cache"] += cache
            agg["output"] += out
            agg["total"] += tot
            agg["cost"] += api_cost
            agg["uncached"] += uncached
            agg["saved"] += saved
            # Free OpenCode plan — $0.00 actual spend
            if last_ts > 0 and tot > 0:
                agg["daily"][datetime.fromtimestamp(last_ts).strftime("%Y-%m-%d")] += tot
            if tot > 0:
                ma = agg["models"][model_display]
                ma["base_model"] = base_model
                ma["provider"] = prov_label
                if not ma["raw_model"]:
                    ma["raw_model"] = model_raw
                ma["input"] += inp
                ma["cache"] += cache
                ma["output"] += out
                ma["cost"] += api_cost
                ma["uncached"] += uncached
                ma["saved"] += saved

            tkey, _ = get_rate_profile(model_raw)
            bots.append(_make_bot(
                bot_id=f"oc:{r['id']}",
                raw_id=r["id"],
                platform="opencode",
                title=r["title"] or f"OpenCode {r['id'][:10]}",
                state=state,
                what_doing=f"Workspace: {r['directory'] or '~'}",
                base_model=base_model,
                provider=prov_label,
                tier=tkey,
                is_subagent=bool(r["parent_id"]),
                step_count=msg_counts.get(r["id"], 0),
                last_ts=last_ts,
                age_sec=int(age),
                tokens_total=tot,
                tokens_in=inp,
                tokens_cache=cache,
                tokens_out=out,
                api_cost_usd=api_cost,
                actual_cost_usd=0.0,
            ))
        conn.close()
    except Exception:
        pass
    return bots, agg


# ---------------- 3. PI ----------------

def _parse_pi_session(path: Path) -> dict:
    info = {
        "input": 0, "cache": 0, "output": 0, "total": 0,
        "cost": 0.0, "uncached": 0.0, "saved": 0.0, "actual": 0.0,
        "last_model_raw": "unknown", "last_base_model": "Unknown",
        "last_provider": "Pi", "last_model": "Unknown (Pi)",
        "last_action": "", "title": "",
        "last_ts": 0.0, "turns": 0,
        "daily": defaultdict(int),
        "models": defaultdict(_new_model_bucket),
    }
    try:
        with path.open("r", errors="ignore") as f:
            for line in f:
                if not line.strip():
                    continue
                try:
                    obj = json.loads(line)
                except Exception:
                    continue
                ts = parse_iso(obj.get("timestamp"))
                if ts > info["last_ts"]:
                    info["last_ts"] = ts
                msg = obj.get("message")
                if not isinstance(msg, dict):
                    continue
                role = msg.get("role")
                content = msg.get("content")
                if isinstance(content, list):
                    for part in content:
                        if isinstance(part, dict) and part.get("type") == "text" and part.get("text"):
                            txt = summarize_text(part["text"], 120)
                            if role == "user" and not info["title"]:
                                info["title"] = txt[:64]
                            if txt:
                                info["last_action"] = txt
                elif isinstance(content, str) and content.strip():
                    txt = summarize_text(content, 120)
                    if role == "user" and not info["title"]:
                        info["title"] = txt[:64]
                    info["last_action"] = txt

                usage = msg.get("usage")
                if isinstance(usage, dict):
                    inp = int(usage.get("input") or 0) + int(usage.get("cacheWrite") or 0)
                    cache = int(usage.get("cacheRead") or 0)
                    out = int(usage.get("output") or 0) + int(usage.get("reasoning") or 0)
                    tot = inp + cache + out
                    if tot == 0:
                        tot = int(usage.get("totalTokens") or 0)
                        inp = tot
                    model = msg.get("model") or "unknown"
                    prov = pretty_provider(msg.get("provider") or "", "Pi")
                    base = pretty_model(model)
                    mkey = f"{base} ({prov})"
                    api_cost, uncached = calc_cost(model, inp, cache, out)
                    saved = max(0.0, uncached - api_cost)
                    cobj = usage.get("cost")
                    actual = float(cobj.get("total") or 0.0) if isinstance(cobj, dict) else 0.0

                    info["input"] += inp
                    info["cache"] += cache
                    info["output"] += out
                    info["total"] += tot
                    info["cost"] += api_cost
                    info["uncached"] += uncached
                    info["saved"] += saved
                    info["actual"] += actual
                    info["last_model_raw"] = model
                    info["last_base_model"] = base
                    info["last_provider"] = prov
                    info["last_model"] = mkey
                    info["turns"] += 1

                    mb = info["models"][mkey]
                    mb["base_model"] = base
                    mb["provider"] = prov
                    if not mb["raw_model"]:
                        mb["raw_model"] = model
                    mb["input"] += inp
                    mb["cache"] += cache
                    mb["output"] += out
                    mb["cost"] += api_cost
                    mb["uncached"] += uncached
                    mb["saved"] += saved
                    if ts > 0:
                        info["daily"][datetime.fromtimestamp(ts).strftime("%Y-%m-%d")] += tot
    except Exception:
        pass
    info["daily"] = dict(info["daily"])
    info["models"] = {k: dict(v) for k, v in info["models"].items()}
    return info


def collect_pi(now: float) -> tuple[list[dict], dict]:
    bots = []
    agg = _new_platform_agg(actual_usd=0.0)
    if not PI_SESSIONS.exists():
        return bots, agg

    for path in PI_SESSIONS.rglob("*.jsonl"):
        _PI_PATH_INDEX[path.name] = path
        tr = cached_parse(path, _parse_pi_session)
        if not tr or tr["total"] == 0:
            continue
        last_ts = tr["last_ts"] or path.stat().st_mtime
        age = max(0.0, now - last_ts)
        state = "active" if age < 45 else ("recent" if age < 3600 else "idle")

        agg["input"] += tr["input"]
        agg["cache"] += tr["cache"]
        agg["output"] += tr["output"]
        agg["total"] += tr["total"]
        agg["cost"] += tr["cost"]
        agg["uncached"] += tr["uncached"]
        agg["saved"] += tr["saved"]
        # Pi uses free pools (TokenRouter / NVIDIA NIM / :free) — $0 actual out-of-pocket
        for d, v in tr["daily"].items():
            agg["daily"][d] += v
        for m, md in tr["models"].items():
            ma = agg["models"][m]
            if not ma["base_model"]:
                ma["base_model"] = md.get("base_model") or split_model_provider(m, "Pi")[0]
                ma["provider"] = md.get("provider") or split_model_provider(m, "Pi")[1]
                ma["raw_model"] = md.get("raw_model") or ma["base_model"]
            for k in ("input", "cache", "output", "cost", "uncached", "saved"):
                ma[k] += md[k]

        tkey, _ = get_rate_profile(tr["last_model_raw"])
        bots.append(_make_bot(
            bot_id=f"pi:{path.name}",
            raw_id=str(path),
            platform="pi",
            title=tr["title"] or f"Pi {path.stem[:18]}",
            state=state,
            what_doing=tr["last_action"] or "Completed Pi session",
            base_model=tr["last_base_model"],
            provider=tr["last_provider"],
            tier=tkey,
            is_subagent="subagent" in str(path).lower() or "worker" in path.name.lower(),
            step_count=tr["turns"],
            last_ts=last_ts,
            age_sec=int(age),
            tokens_total=tr["total"],
            tokens_in=tr["input"],
            tokens_cache=tr["cache"],
            tokens_out=tr["output"],
            api_cost_usd=tr["cost"],
            actual_cost_usd=0.0,
        ))
    return bots, agg


# ---------------- 4. CODEX ----------------

def _extract_codex_content_text(content) -> str:
    if isinstance(content, str):
        return content.strip()
    if isinstance(content, list):
        parts = []
        for item in content:
            if isinstance(item, dict):
                txt = item.get("text") or item.get("input_text") or item.get("output_text")
                if isinstance(txt, str) and txt.strip():
                    parts.append(txt.strip())
            elif isinstance(item, str) and item.strip():
                parts.append(item.strip())
        return " ".join(parts)
    return ""


def _parse_codex_session(path: Path) -> dict:
    info = {
        "input": 0, "cache": 0, "output": 0, "total": 0,
        "cost": 0.0, "uncached": 0.0, "saved": 0.0, "model": "gpt-6-luna",
        "title": "", "last_action": "", "last_ts": 0.0, "turns": 0,
        "date_str": "",
    }
    last_usage = None
    try:
        with path.open("r", errors="ignore") as f:
            for line in f:
                if not line.strip():
                    continue
                try:
                    obj = json.loads(line)
                except Exception:
                    continue
                ts = parse_iso(obj.get("timestamp"))
                if ts > info["last_ts"]:
                    info["last_ts"] = ts
                t = obj.get("type")
                payload = obj.get("payload") if isinstance(obj.get("payload"), dict) else {}
                if t == "session_meta":
                    if payload.get("model"):
                        info["model"] = payload["model"]
                elif t == "turn_context":
                    if payload.get("model"):
                        info["model"] = payload["model"]
                elif t == "event_msg" and payload.get("type") == "token_count":
                    tu = (payload.get("info") or {}).get("total_token_usage")
                    if isinstance(tu, dict):
                        last_usage = tu
                        info["turns"] += 1
                elif t == "event_msg" and payload.get("type") == "user_message":
                    msg = payload.get("message") or ""
                    if msg and not info["title"]:
                        info["title"] = summarize_text(msg, 64)
                elif t == "event_msg" and payload.get("type") == "agent_message":
                    msg = payload.get("message") or ""
                    if msg:
                        info["last_action"] = summarize_text(msg, 140)
                elif t == "event_msg" and payload.get("type") == "task_complete":
                    msg = payload.get("last_agent_message") or ""
                    if msg:
                        info["last_action"] = summarize_text(msg, 140)
                elif t == "response_item" and payload.get("type") == "message":
                    role = payload.get("role")
                    txt = _extract_codex_content_text(payload.get("content"))
                    if role == "user" and txt and not info["title"]:
                        # Skip boilerplate AGENTS.md wrapper when choosing session title
                        if not txt.startswith("# AGENTS.md instructions"):
                            info["title"] = summarize_text(txt, 64)
                    elif role == "assistant" and txt:
                        info["last_action"] = summarize_text(txt, 140)
    except Exception:
        pass

    if last_usage:
        raw_in = int(last_usage.get("input_tokens") or 0)
        cache = int(last_usage.get("cached_input_tokens") or 0)
        # Codex input_tokens includes cached_input_tokens; avoid double counting
        uncached_in = max(0, raw_in - cache) + int(last_usage.get("cache_write_input_tokens") or 0)
        out = int(last_usage.get("output_tokens") or 0)
        tot = uncached_in + cache + out
        cost, uncached_cost = calc_cost(info["model"], uncached_in, cache, out)
        info["input"] = uncached_in
        info["cache"] = cache
        info["output"] = out
        info["total"] = tot
        info["cost"] = cost
        info["uncached"] = uncached_cost
        info["saved"] = max(0.0, uncached_cost - cost)
    if info["last_ts"] > 0:
        info["date_str"] = datetime.fromtimestamp(info["last_ts"]).strftime("%Y-%m-%d")
    return info


def collect_codex(now: float) -> tuple[list[dict], dict]:
    bots = []
    agg = _new_platform_agg(actual_usd=0.0)
    files = []
    if CODEX_SESSIONS.exists():
        files.extend(CODEX_SESSIONS.rglob("*.jsonl"))
    if CODEX_ARCHIVED.exists():
        files.extend(CODEX_ARCHIVED.glob("*.jsonl"))

    for path in files:
        _CODEX_PATH_INDEX[path.name] = path
        tr = cached_parse(path, _parse_codex_session)
        if not tr or tr["total"] == 0:
            continue
        last_ts = tr["last_ts"] or path.stat().st_mtime
        age = max(0.0, now - last_ts)
        state = "active" if age < 45 else ("recent" if age < 3600 else "idle")

        agg["input"] += tr["input"]
        agg["cache"] += tr["cache"]
        agg["output"] += tr["output"]
        agg["total"] += tr["total"]
        agg["cost"] += tr["cost"]
        agg["uncached"] += tr["uncached"]
        agg["saved"] += tr["saved"]
        if tr["date_str"]:
            agg["daily"][tr["date_str"]] += tr["total"]
        base_model = pretty_model(tr["model"])
        mkey = f"{base_model} (Codex Free)"
        ma = agg["models"][mkey]
        ma["base_model"] = base_model
        ma["provider"] = "Codex Free"
        if not ma["raw_model"]:
            ma["raw_model"] = tr["model"]
        ma["input"] += tr["input"]
        ma["cache"] += tr["cache"]
        ma["output"] += tr["output"]
        ma["cost"] += tr["cost"]
        ma["uncached"] += tr["uncached"]
        ma["saved"] += tr["saved"]

        tkey, _ = get_rate_profile(tr["model"])
        bots.append(_make_bot(
            bot_id=f"codex:{path.name}",
            raw_id=str(path),
            platform="codex",
            title=tr["title"] or f"Codex {path.stem[:20]}",
            state=state,
            what_doing=tr["last_action"] or "Completed Codex session",
            base_model=base_model,
            provider="Codex Free",
            tier=tkey,
            is_subagent=False,
            step_count=tr["turns"],
            last_ts=last_ts,
            age_sec=int(age),
            tokens_total=tr["total"],
            tokens_in=tr["input"],
            tokens_cache=tr["cache"],
            tokens_out=tr["output"],
            api_cost_usd=tr["cost"],
            actual_cost_usd=0.0,
        ))
    return bots, agg


# ---------------- 5. CAPY ----------------

def _parse_capy_jams_meta(path: Path) -> dict[str, dict]:
    result = {}
    try:
        jd = json.loads(path.read_text())
        jams_raw = jd.get("jams", [])
        items = jams_raw.values() if isinstance(jams_raw, dict) else (jams_raw if isinstance(jams_raw, list) else [])
        for j in items:
            if isinstance(j, dict) and j.get("id"):
                evs = j.get("events")
                result[j["id"]] = {
                    "id": j["id"],
                    "title": j.get("title") or j.get("name") or "",
                    "status": j.get("status") or "",
                    "model": j.get("model"),
                    "preview": j.get("preview") or "",
                    "updatedAt": j.get("updatedAt") or "",
                    "lastActivityAt": j.get("lastActivityAt") or "",
                    "createdAt": j.get("createdAt") or "",
                    "event_count": len(evs) if isinstance(evs, list) else 0,
                }
    except Exception:
        pass
    return result


def _load_capy_jams_meta() -> dict[str, dict]:
    if not CAPY_JAMS.exists():
        return {}
    return cached_parse(CAPY_JAMS, _parse_capy_jams_meta) or {}


def _load_capy_jams_full() -> dict[str, dict]:
    result = {}
    if not CAPY_JAMS.exists():
        return result
    try:
        jd = json.loads(CAPY_JAMS.read_text())
        jams_raw = jd.get("jams", [])
        items = jams_raw.values() if isinstance(jams_raw, dict) else (jams_raw if isinstance(jams_raw, list) else [])
        for j in items:
            if isinstance(j, dict) and j.get("id"):
                result[j["id"]] = j
    except Exception:
        pass
    return result


def collect_capy(now: float) -> tuple[list[dict], dict, dict]:
    ledger = ensure_capy_ledger()
    bots = []
    agg = _new_platform_agg(actual_usd=0.0)
    # Capy is Free Unlimited Cloud ($0.00 actual spend)

    for item in ledger.get("models", []):
        inp = int(item.get("input") or 0)
        cache = int(item.get("cache") or 0)
        out = int(item.get("output") or 0)
        tot = inp + cache + out
        mname = item.get("model") or "DeepSeek V4.1 Flash 1214"
        cost, uncached = calc_cost(mname, inp, cache, out)
        saved = max(0.0, uncached - cost)
        agg["input"] += inp
        agg["cache"] += cache
        agg["output"] += out
        agg["total"] += tot
        agg["cost"] += cost
        agg["uncached"] += uncached
        agg["saved"] += saved
        base_model = pretty_model(mname)
        mkey = f"{base_model} (Capy Free)"
        ma = agg["models"][mkey]
        ma["base_model"] = base_model
        ma["provider"] = "Capy Free"
        if not ma["raw_model"]:
            ma["raw_model"] = mname
        ma["input"] += inp
        ma["cache"] += cache
        ma["output"] += out
        ma["cost"] += cost
        ma["uncached"] += uncached
        ma["saved"] += saved

    for d, v in (ledger.get("daily") or {}).items():
        agg["daily"][d] += int(v or 0)

    local_jams = _load_capy_jams_meta()

    # Read live Capy cloud threads synced from /api/v1/threads
    seen_ids = set()
    for th in (ledger.get("threads") or []):
        if not isinstance(th, dict) or not th.get("id"):
            continue
        tid = th["id"]
        seen_ids.add(tid)
        local_j = local_jams.get(tid) or {}
        last_ts = max(
            parse_iso(th.get("updated_at")),
            parse_iso(local_j.get("updatedAt") or local_j.get("lastActivityAt")),
        )
        age = max(0.0, now - last_ts) if last_ts > 0 else 9999999
        st_raw = (th.get("status") or "idle").lower()
        if st_raw in ("running", "active", "working", "queued") or age < 90:
            state = "active"
        elif age < 3600:
            state = "recent"
        else:
            state = "idle"
        m_raw = th.get("model") or "DeepSeek V4.1 Flash 1214"
        base_model = pretty_model(m_raw)
        tkey, _ = get_rate_profile(m_raw)
        ev_count = int(local_j.get("event_count") or 0)
        preview_txt = summarize_text(local_j.get("preview") or "", 110)
        what_doing = (
            preview_txt
            if preview_txt
            else f"Capy Cloud Thread • status: {st_raw}" + (" • needs you" if th.get("needs_you") else "")
        )
        bots.append(_make_bot(
            bot_id=f"capy:{tid}",
            raw_id=tid,
            platform="capy",
            title=th.get("title") or local_j.get("title") or f"Capy {tid[:10]}",
            state=state,
            what_doing=what_doing,
            base_model=base_model,
            provider="Capy Free",
            tier=tkey,
            is_subagent=False,
            step_count=ev_count,
            last_ts=last_ts,
            age_sec=int(age),
            tokens_total=0,
            tokens_in=0,
            tokens_cache=0,
            tokens_out=0,
            api_cost_usd=0.0,
            actual_cost_usd=0.0,
        ))

    # Also include local Capy Captains from jams.json not already in synced threads
    for jid, j in local_jams.items():
        if jid in seen_ids:
            continue
        title = j.get("title") or j.get("name") or f"Capy Captain {jid[:10]}"
        last_ts = parse_iso(j.get("updatedAt") or j.get("lastActivityAt") or j.get("createdAt"))
        age = max(0.0, now - last_ts) if last_ts > 0 else 9999999
        state = "active" if age < 300 else ("recent" if age < 3600 else "idle")
        jm = j.get("model")
        if isinstance(jm, dict):
            m_raw = jm.get("modelId") or "DeepSeek V4.1 Flash 1214"
        elif isinstance(jm, str) and jm:
            m_raw = jm
        else:
            m_raw = "DeepSeek V4.1 Flash 1214"
        base_model = pretty_model(m_raw)
        tkey, _ = get_rate_profile(m_raw)
        ev_count = int(j.get("event_count") or 0)
        preview_txt = summarize_text(j.get("preview") or "", 110)
        bots.append(_make_bot(
            bot_id=f"capy:{jid}",
            raw_id=jid,
            platform="capy",
            title=title,
            state=state,
            what_doing=preview_txt or f"Capy Captain • {j.get('status') or 'ready'}",
            base_model=base_model,
            provider="Capy Free",
            tier=tkey,
            is_subagent=False,
            step_count=ev_count,
            last_ts=last_ts,
            age_sec=int(age),
            tokens_total=0,
            tokens_in=0,
            tokens_cache=0,
            tokens_out=0,
            api_cost_usd=0.0,
            actual_cost_usd=0.0,
        ))

    if not bots and agg["total"] > 0:
        bots.append(_make_bot(
            bot_id="capy:cloud-ledger",
            raw_id="cloud-ledger",
            platform="capy",
            title="Capy Cloud Account (DeepSeek 1214 + Luna)",
            state="recent",
            what_doing=f"Synced Capy cloud billing ledger ({ledger.get('updated_at') or 'manual'})",
            base_model="DeepSeek V4.1 Flash 1214",
            provider="Capy Free",
            tier="deepseek",
            is_subagent=False,
            step_count=len(ledger.get("models", [])),
            last_ts=now - 60,
            age_sec=60,
            tokens_total=agg["total"],
            tokens_in=agg["input"],
            tokens_cache=agg["cache"],
            tokens_out=agg["output"],
            api_cost_usd=agg["cost"],
            actual_cost_usd=0.0,
        ))

    return bots, agg, ledger


# ---------------- BOT STEP INSPECTOR (ALL 5 PLATFORMS) ----------------

def _resolve_safe_pi_path(raw_id: str) -> Path | None:
    if not PI_SESSIONS.exists():
        return None
    base_root = PI_SESSIONS.resolve()
    fname = Path(raw_id).name
    if not fname or fname in (".", ".."):
        return None
    cached = _PI_PATH_INDEX.get(fname)
    if cached and cached.exists():
        try:
            rc = cached.resolve()
            if rc.is_relative_to(base_root):
                return rc
        except Exception:
            pass
    for p in PI_SESSIONS.rglob(fname):
        try:
            rp = p.resolve()
            if rp.is_relative_to(base_root) and rp.is_file():
                _PI_PATH_INDEX[fname] = rp
                return rp
        except Exception:
            continue
    return None


def _resolve_safe_codex_path(raw_id: str) -> Path | None:
    fname = Path(raw_id).name
    if not fname or fname in (".", ".."):
        return None
    allowed_roots = []
    if CODEX_SESSIONS.exists():
        allowed_roots.append(CODEX_SESSIONS.resolve())
    if CODEX_ARCHIVED.exists():
        allowed_roots.append(CODEX_ARCHIVED.resolve())
    if not allowed_roots:
        return None

    cached = _CODEX_PATH_INDEX.get(fname)
    if cached and cached.exists():
        try:
            rc = cached.resolve()
            if any(rc.is_relative_to(root) for root in allowed_roots):
                return rc
        except Exception:
            pass

    search_iters = []
    if CODEX_SESSIONS.exists():
        search_iters.append(CODEX_SESSIONS.rglob(fname))
    if CODEX_ARCHIVED.exists():
        search_iters.append(CODEX_ARCHIVED.glob(fname))
    for it in search_iters:
        for p in it:
            try:
                rp = p.resolve()
                if any(rp.is_relative_to(root) for root in allowed_roots) and rp.is_file():
                    _CODEX_PATH_INDEX[fname] = rp
                    return rp
            except Exception:
                continue
    return None


def _read_agy_steps(cid: str, limit: int) -> list[dict]:
    safe = Path(cid).name
    if not safe or safe in (".", ".."):
        return []
    roots = antigravity_roots()
    steps = []
    transcript: Path | None = None
    best_mtime = -1.0
    for root in roots:
        brain = root / "brain"
        if not brain.is_dir():
            continue
        tpath = brain / safe / ".system_generated" / "logs" / "transcript.jsonl"
        try:
            resolved = tpath.resolve()
            if resolved.is_relative_to(brain.resolve()) and resolved.is_file():
                mt = resolved.stat().st_mtime
                if mt > best_mtime:
                    best_mtime = mt
                    transcript = resolved
        except Exception:
            continue

    if transcript is not None:
        try:
            buf: deque[dict] = deque(maxlen=limit)
            with transcript.open("r", errors="ignore") as f:
                for idx, line in enumerate(f, start=1):
                    if not line.strip():
                        continue
                    try:
                        obj = json.loads(line)
                    except Exception:
                        continue
                    inp = int(obj.get("input_tokens") or 0)
                    cache = int(obj.get("cache_read_tokens") or 0)
                    out = int(obj.get("output_tokens") or 0)
                    model = obj.get("model") or ""
                    cost, _ = calc_cost(model, inp, cache, out) if (inp or cache or out) else (0.0, 0.0)
                    c = obj.get("content")
                    if isinstance(c, str) and c.strip():
                        summary = summarize_text(c, 220)
                    elif isinstance(c, list):
                        summary = summarize_text(" ".join(str(x) for x in c), 220)
                    else:
                        summary = str(obj.get("type") or "step").replace("_", " ").title()
                    buf.append({
                        "step": obj.get("step_index") if obj.get("step_index") is not None else idx,
                        "type": str(obj.get("type") or "STEP").upper(),
                        "model": pretty_model(model) if model else "",
                        "tokens": inp + cache + out,
                        "cost_usd": round(cost, 4),
                        "summary": summary,
                        "time": fmt_time_short(obj.get("created_at")),
                    })
            steps = list(reversed(buf))
        except Exception:
            pass

    if not steps:
        for root in roots:
            db_path = root / "conversation_summaries.db"
            if not db_path.exists():
                continue
            try:
                conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True, timeout=2.0)
                conn.row_factory = sqlite3.Row
                row = conn.execute(
                    "SELECT title, preview, step_count, last_modified_time FROM conversation_summaries WHERE conversation_id=?",
                    (safe,),
                ).fetchone()
                conn.close()
                if row:
                    steps.append({
                        "step": int(row["step_count"] or 0),
                        "type": "SUMMARY",
                        "model": "",
                        "tokens": 0,
                        "cost_usd": 0.0,
                        "summary": summarize_text(row["preview"] or row["title"] or "Antigravity conversation", 220),
                        "time": fmt_time_short(row["last_modified_time"]),
                    })
                    break
            except Exception:
                continue
    return steps


def _read_opencode_steps(sid: str, limit: int) -> list[dict]:
    if not OPENCODE_DB.exists() or not sid:
        return []
    combined: list[tuple[int, dict]] = []
    try:
        conn = sqlite3.connect(f"file:{OPENCODE_DB}?mode=ro", uri=True, timeout=2.0)
        conn.row_factory = sqlite3.Row

        # Read tool/text/reasoning parts
        for row in conn.execute(
            "SELECT type, time_created, ordinal, data FROM session_part WHERE session_id=? ORDER BY time_created DESC, ordinal DESC LIMIT ?",
            (sid, limit),
        ):
            ptype = (row["type"] or "part").upper()
            raw_data = row["data"] or ""
            summary = ""
            try:
                dj = json.loads(raw_data)
                if row["type"] == "tool":
                    tname = dj.get("name") or dj.get("tool") or "tool"
                    state_obj = dj.get("state") if isinstance(dj.get("state"), dict) else {}
                    status = state_obj.get("status") or ""
                    tinp = state_obj.get("input") if isinstance(state_obj.get("input"), dict) else (
                        dj.get("input") if isinstance(dj.get("input"), dict) else {}
                    )
                    detail = (
                        tinp.get("command")
                        or tinp.get("path")
                        or tinp.get("pattern")
                        or tinp.get("query")
                        or tinp.get("id")
                        or ""
                    )
                    prefix = f"{tname}" + (f" [{status}]" if status else "")
                    summary = f"{prefix}: {detail}" if detail else prefix
                else:
                    summary = dj.get("text") or dj.get("content") or str(dj)
            except Exception:
                summary = str(raw_data)
            summary = summarize_text(str(summary), 220)
            if summary:
                tc = int(row["time_created"] or 0)
                combined.append((tc, {
                    "step": row["ordinal"] if row["ordinal"] is not None else "",
                    "type": ptype,
                    "model": "",
                    "tokens": 0,
                    "cost_usd": 0.0,
                    "summary": summary,
                    "time": fmt_time_short(tc),
                }))

        # Also read user/assistant/error/compaction messages
        for row in conn.execute(
            "SELECT type, seq, time_created, data FROM session_message WHERE session_id=? AND type IN ('user', 'assistant', 'compaction', 'model-switched') ORDER BY time_created DESC, seq DESC LIMIT ?",
            (sid, limit),
        ):
            mtype = (row["type"] or "message").upper()
            raw_data = row["data"] or ""
            model_lbl = ""
            summary = ""
            try:
                dj = json.loads(raw_data)
                mobj = dj.get("model")
                if isinstance(mobj, dict):
                    mid = mobj.get("id") or mobj.get("modelID") or ""
                    if mid:
                        model_lbl = pretty_model(mid)
                if row["type"] == "user":
                    summary = dj.get("text") or ""
                elif row["type"] == "assistant":
                    err = dj.get("error")
                    if isinstance(err, dict):
                        summary = f"Error: {err.get('message') or err.get('type') or err}"
                    elif dj.get("text"):
                        summary = dj.get("text")
                    elif dj.get("finish"):
                        summary = f"Assistant turn ({dj.get('finish')})"
                else:
                    summary = dj.get("text") or dj.get("summary") or f"{mtype.title()} event"
            except Exception:
                summary = str(raw_data)
            summary = summarize_text(str(summary), 220)
            if summary:
                tc = int(row["time_created"] or 0)
                combined.append((tc, {
                    "step": row["seq"] if row["seq"] is not None else "",
                    "type": mtype,
                    "model": model_lbl,
                    "tokens": 0,
                    "cost_usd": 0.0,
                    "summary": summary,
                    "time": fmt_time_short(tc),
                }))

        # Fallback to session_v2 summary metadata if session has neither parts nor messages
        if not combined:
            srow = conn.execute(
                "SELECT title, directory, model, tokens_input, tokens_cache_read, tokens_output, time_updated FROM session_v2 WHERE id=?",
                (sid,),
            ).fetchone()
            if srow:
                m_raw = ""
                try:
                    mj = json.loads(srow["model"] or "{}")
                    m_raw = mj.get("id") or mj.get("modelID") or ""
                except Exception:
                    m_raw = str(srow["model"] or "")
                inp = int(srow["tokens_input"] or 0)
                cache = int(srow["tokens_cache_read"] or 0)
                out = int(srow["tokens_output"] or 0)
                cost, _ = calc_cost(m_raw, inp, cache, out) if (inp or cache or out) else (0.0, 0.0)
                combined.append((int(srow["time_updated"] or 0), {
                    "step": 1,
                    "type": "SESSION",
                    "model": pretty_model(m_raw) if m_raw else "",
                    "tokens": inp + cache + out,
                    "cost_usd": round(cost, 4),
                    "summary": summarize_text(f"{srow['title'] or 'OpenCode session'} • dir: {srow['directory'] or '~'}", 220),
                    "time": fmt_time_short(srow["time_updated"]),
                }))
        conn.close()
    except Exception:
        pass

    combined.sort(key=lambda item: -item[0])
    return [item[1] for item in combined[:limit]]


def _read_pi_steps(raw_id: str, limit: int) -> list[dict]:
    path = _resolve_safe_pi_path(raw_id)
    if not path:
        return [{"step": "", "type": "INFO", "model": "", "tokens": 0, "cost_usd": 0.0, "summary": "Pi session log file not found locally.", "time": ""}]

    max_msgs = max(1, min(limit, 20))
    buf: deque[dict] = deque(maxlen=max_msgs)
    msg_idx = 0
    try:
        with path.open("r", errors="ignore") as f:
            for line in f:
                if not line.strip():
                    continue
                try:
                    obj = json.loads(line)
                except Exception:
                    continue
                msg = obj.get("message")
                if not isinstance(msg, dict):
                    continue
                role = (msg.get("role") or "").strip()
                if role == "system":
                    continue

                content = msg.get("content")
                text_bits = []
                tool_bits = []
                thinking_bits = []
                has_image = False

                if isinstance(content, str) and content.strip():
                    text_bits.append(content.strip())
                elif isinstance(content, list):
                    for part in content:
                        if not isinstance(part, dict):
                            continue
                        pt = part.get("type")
                        if pt == "text" and part.get("text"):
                            text_bits.append(str(part["text"]).strip())
                        elif pt == "toolCall":
                            tname = part.get("name") or "tool"
                            args = part.get("arguments")
                            arg_hint = ""
                            if isinstance(args, dict):
                                arg_hint = str(
                                    args.get("command") or args.get("path") or args.get("query") or args.get("pattern") or ""
                                )
                            elif isinstance(args, str):
                                arg_hint = args
                            tool_bits.append(f"{tname}({summarize_text(arg_hint, 60)})" if arg_hint else f"{tname}()")
                        elif pt == "thinking" and part.get("thinking"):
                            thinking_bits.append(str(part["thinking"]).strip())
                        elif pt == "image":
                            has_image = True

                summary = ""
                step_type = role.upper() or "MESSAGE"
                if role == "toolResult":
                    tname = msg.get("toolName") or "tool"
                    step_type = "TOOL_ERROR" if msg.get("isError") else "TOOL_RESULT"
                    body = " ".join(text_bits) or ("[image output]" if has_image else "completed")
                    summary = f"{tname}: {body}"
                elif text_bits:
                    summary = " ".join(text_bits)
                elif tool_bits:
                    step_type = "TOOL_CALL"
                    summary = "Tools: " + ", ".join(tool_bits)
                elif msg.get("errorMessage"):
                    step_type = "ERROR"
                    summary = f"Error: {msg['errorMessage']}"
                elif thinking_bits:
                    step_type = "THINKING"
                    summary = " ".join(thinking_bits)
                elif has_image:
                    summary = "[image attachment]"
                else:
                    continue

                model_raw = msg.get("model") or ""
                usage = msg.get("usage") if isinstance(msg.get("usage"), dict) else None
                tokens = 0
                cost_usd = 0.0
                if usage:
                    inp = int(usage.get("input") or 0) + int(usage.get("cacheWrite") or 0)
                    cache = int(usage.get("cacheRead") or 0)
                    out = int(usage.get("output") or 0) + int(usage.get("reasoning") or 0)
                    tokens = inp + cache + out
                    if tokens == 0:
                        tokens = int(usage.get("totalTokens") or 0)
                        inp = tokens
                    cost_usd, _ = calc_cost(model_raw, inp, cache, out)

                msg_idx += 1
                ts_val = obj.get("timestamp") or msg.get("timestamp")
                buf.append({
                    "step": msg_idx,
                    "type": step_type,
                    "model": pretty_model(model_raw) if model_raw else "",
                    "tokens": tokens,
                    "cost_usd": round(cost_usd, 4),
                    "summary": summarize_text(summary, 220),
                    "time": fmt_time_short(ts_val),
                })
    except Exception:
        pass

    return list(reversed(buf)) if buf else [
        {"step": "", "type": "INFO", "model": "", "tokens": 0, "cost_usd": 0.0, "summary": f"Pi session ({path.name}) has no user/assistant text messages.", "time": ""}
    ]


def _read_codex_steps(raw_id: str, limit: int) -> list[dict]:
    path = _resolve_safe_codex_path(raw_id)
    if not path:
        return [{"step": "", "type": "INFO", "model": "", "tokens": 0, "cost_usd": 0.0, "summary": "Codex rollout file not found locally.", "time": ""}]

    max_msgs = max(1, min(limit, 20))
    buf: deque[dict] = deque(maxlen=max_msgs)
    current_model = "gpt-6-luna"
    msg_idx = 0
    try:
        with path.open("r", errors="ignore") as f:
            for line in f:
                if not line.strip():
                    continue
                try:
                    obj = json.loads(line)
                except Exception:
                    continue
                t = obj.get("type")
                payload = obj.get("payload") if isinstance(obj.get("payload"), dict) else {}
                ts_str = fmt_time_short(obj.get("timestamp"))

                if t in ("session_meta", "turn_context"):
                    if payload.get("model"):
                        current_model = payload["model"]
                    continue

                if t == "token_usage_record":
                    m = payload.get("model") or current_model
                    current_model = m
                    tu = payload.get("turn_token_usage") or payload.get("usage")
                    if isinstance(tu, dict):
                        raw_in = int(tu.get("input_tokens") or 0)
                        cache = int(tu.get("cached_input_tokens") or 0)
                        uncached_in = max(0, raw_in - cache) + int(tu.get("cache_write_input_tokens") or 0)
                        out = int(tu.get("output_tokens") or 0)
                        tot = uncached_in + cache + out
                        cost, _ = calc_cost(m, uncached_in, cache, out)
                        if buf and buf[-1]["type"] in ("ASSISTANT", "TOOL_CALL"):
                            buf[-1]["tokens"] += tot
                            buf[-1]["cost_usd"] = round(buf[-1]["cost_usd"] + cost, 4)
                            if not buf[-1]["model"]:
                                buf[-1]["model"] = pretty_model(m)
                    continue

                step_type = ""
                summary = ""
                model_lbl = ""

                if t == "response_item":
                    pt = payload.get("type")
                    if pt == "message":
                        role = (payload.get("role") or "").lower()
                        if role == "developer":
                            continue
                        txt = _extract_codex_content_text(payload.get("content"))
                        if not txt:
                            continue
                        if role == "user" and txt.startswith("# AGENTS.md instructions"):
                            continue
                        step_type = "USER" if role == "user" else "ASSISTANT"
                        summary = txt
                        if role == "assistant":
                            model_lbl = pretty_model(current_model)
                    elif pt in ("custom_tool_call", "function_call"):
                        tname = payload.get("name") or "tool"
                        raw_args = payload.get("input") or payload.get("arguments") or ""
                        if isinstance(raw_args, str):
                            try:
                                parsed_args = json.loads(raw_args)
                                if isinstance(parsed_args, dict):
                                    raw_args = parsed_args.get("cmd") or parsed_args.get("command") or parsed_args.get("path") or raw_args
                            except Exception:
                                pass
                        elif isinstance(raw_args, dict):
                            raw_args = raw_args.get("cmd") or raw_args.get("command") or raw_args.get("path") or str(raw_args)
                        step_type = "TOOL_CALL"
                        summary = f"{tname}: {raw_args}" if raw_args else tname
                        model_lbl = pretty_model(current_model)
                    elif pt == "custom_tool_call_output":
                        out_txt = payload.get("output") or ""
                        if isinstance(out_txt, (dict, list)):
                            out_txt = json.dumps(out_txt)
                        if out_txt:
                            step_type = "TOOL_RESULT"
                            summary = str(out_txt)
                elif t == "event_msg":
                    pt = payload.get("type")
                    if pt == "user_message" and payload.get("message"):
                        step_type = "USER"
                        summary = str(payload["message"])
                    elif pt == "agent_message" and payload.get("message"):
                        step_type = "ASSISTANT"
                        summary = str(payload["message"])
                        model_lbl = pretty_model(current_model)
                    elif pt == "turn_aborted":
                        step_type = "ABORTED"
                        summary = str(payload.get("reason") or "Turn aborted")
                    elif pt == "task_complete" and payload.get("last_agent_message"):
                        msg_txt = summarize_text(str(payload["last_agent_message"]), 220)
                        if not (buf and buf[-1]["summary"] == msg_txt):
                            step_type = "COMPLETE"
                            summary = msg_txt
                            model_lbl = pretty_model(current_model)

                if step_type and summary:
                    msg_idx += 1
                    buf.append({
                        "step": msg_idx,
                        "type": step_type,
                        "model": model_lbl,
                        "tokens": 0,
                        "cost_usd": 0.0,
                        "summary": summarize_text(summary, 220),
                        "time": ts_str,
                    })
    except Exception:
        pass

    return list(reversed(buf)) if buf else [
        {"step": "", "type": "INFO", "model": pretty_model(current_model), "tokens": 0, "cost_usd": 0.0, "summary": f"Codex session ({path.name}) recorded token activity.", "time": ""}
    ]


def _read_capy_steps(tid: str, limit: int) -> list[dict]:
    steps: list[dict] = []
    local_jams = _load_capy_jams_full()
    jam = local_jams.get(tid)
    if jam and isinstance(jam.get("events"), list):
        ev_list = jam["events"]
        start_idx = max(0, len(ev_list) - limit)
        for idx, ev in enumerate(ev_list[start_idx:], start=start_idx + 1):
            if not isinstance(ev, dict):
                continue
            kind = (ev.get("kind") or "event").lower()
            pl = ev.get("payload") if isinstance(ev.get("payload"), dict) else {}
            summary = ""
            if pl.get("text"):
                summary = str(pl["text"])
            elif isinstance(pl.get("blocks"), list):
                bits = []
                for blk in pl["blocks"]:
                    if not isinstance(blk, dict):
                        continue
                    bt = blk.get("type")
                    if bt == "text" and blk.get("text"):
                        bits.append(str(blk["text"]))
                    elif bt == "tool_use":
                        bits.append(f"Tool: {blk.get('toolName') or blk.get('name') or 'call'}")
                    elif bt == "thinking" and blk.get("thinking"):
                        bits.append(str(blk["thinking"]))
                summary = " ".join(bits)
            if not summary:
                summary = f"{kind} ({ev.get('state') or 'recorded'})"
            stype = "USER" if kind == "message" else kind.upper()
            steps.append({
                "step": idx,
                "type": stype,
                "model": "",
                "tokens": 0,
                "cost_usd": 0.0,
                "summary": summarize_text(summary, 220),
                "time": fmt_time_short(ev.get("createdAt")),
            })
        if steps:
            return list(reversed(steps[-limit:]))

    # Cloud-synced thread metadata & ledger context from capy_usage.json
    ledger = ensure_capy_ledger()
    source = ledger.get("source") or "manual"
    synced_at = ledger.get("updated_at") or ""

    matched_thread = None
    for th in (ledger.get("threads") or []):
        if isinstance(th, dict) and th.get("id") == tid:
            matched_thread = th
            break

    if matched_thread:
        m_raw = matched_thread.get("model") or "DeepSeek V4.1 Flash 1214"
        steps.append({
            "step": 1,
            "type": "THREAD",
            "model": pretty_model(m_raw),
            "tokens": 0,
            "cost_usd": 0.0,
            "summary": summarize_text(
                f"{matched_thread.get('title') or tid} • status: {matched_thread.get('status') or 'idle'}"
                + (" • awaiting user" if matched_thread.get("needs_you") else ""),
                220,
            ),
            "time": fmt_time_short(matched_thread.get("updated_at")),
        })
        steps.append({
            "step": 2,
            "type": "SYNC",
            "model": "",
            "tokens": 0,
            "cost_usd": 0.0,
            "summary": f"Synced from {source} at {synced_at or 'unknown'} (Capy cloud thread transcript is stored server-side; showing account token ledger below).",
            "time": synced_at,
        })

    for idx, item in enumerate(ledger.get("models") or [], start=len(steps) + 1):
        inp = int(item.get("input") or 0)
        cache = int(item.get("cache") or 0)
        out = int(item.get("output") or 0)
        tot = inp + cache + out
        mname = item.get("model") or "Unknown"
        cost, _ = calc_cost(mname, inp, cache, out)
        steps.append({
            "step": idx,
            "type": "LEDGER",
            "model": pretty_model(mname),
            "tokens": tot,
            "cost_usd": round(cost, 4),
            "summary": f"Account cumulative: {tot:,} tok ({inp:,} in / {cache:,} cache / {out:,} out) • $0.00 charged",
            "time": synced_at,
        })
        if len(steps) >= limit:
            break

    return steps or [{
        "step": 1,
        "type": "INFO",
        "model": "",
        "tokens": 0,
        "cost_usd": 0.0,
        "summary": f"Capy thread {tid} (synced via {source}).",
        "time": synced_at,
    }]


def read_bot_steps(bot_id: str, limit: int = 24) -> list[dict]:
    bid = unquote(bot_id or "").strip()
    limit = max(1, min(int(limit or 24), 100))

    if bid.startswith("agy:"):
        return _read_agy_steps(bid[4:], limit)
    if bid.startswith("oc:"):
        return _read_opencode_steps(bid[3:], limit)
    if bid.startswith("pi:"):
        return _read_pi_steps(bid[3:], limit)
    if bid.startswith("codex:"):
        return _read_codex_steps(bid[6:], limit)
    if bid.startswith("capy:"):
        return _read_capy_steps(bid[5:], limit)

    return [{
        "step": "",
        "type": "INFO",
        "model": "",
        "tokens": 0,
        "cost_usd": 0.0,
        "summary": "Live summary tracked from local session log.",
        "time": "",
    }]


# ---------------- DASHBOARD TELEMETRY PAYLOAD ----------------

def build_dashboard_payload() -> dict:
    now = time.time()
    today_str = datetime.now().strftime("%Y-%m-%d")

    agy_bots, agy_agg = collect_antigravity(now)
    oc_bots, oc_agg = collect_opencode(now)
    pi_bots, pi_agg = collect_pi(now)
    codex_bots, codex_agg = collect_codex(now)
    capy_bots, capy_agg, capy_ledger = collect_capy(now)

    platforms_raw = [
        ("antigravity", agy_bots, agy_agg),
        ("capy", capy_bots, capy_agg),
        ("codex", codex_bots, codex_agg),
        ("pi", pi_bots, pi_agg),
        ("opencode", oc_bots, oc_agg),
    ]

    all_bots = []
    grand_in = grand_cache = grand_out = grand_total = 0
    grand_api_cost = grand_uncached = grand_saved = grand_actual = 0.0

    daily_agg = defaultdict(int)
    daily_by_platform = defaultdict(lambda: {pid: 0 for pid in PLATFORM_ORDER})

    model_agg = defaultdict(lambda: {
        "input": 0,
        "cache": 0,
        "output": 0,
        "total": 0,
        "cost": 0.0,
        "uncached": 0.0,
        "saved": 0.0,
        "platforms": set(),
        "platform_tokens": defaultdict(int),
        "base_model": "",
        "provider": "",
        "raw_model": "",
    })

    for pid, pbots, pagg in platforms_raw:
        pmeta = PLATFORM_META[pid]
        plabel = pmeta["name"]
        all_bots.extend(pbots)
        grand_in += pagg["input"]
        grand_cache += pagg["cache"]
        grand_out += pagg["output"]
        grand_total += pagg["total"]
        grand_api_cost += pagg["cost"]
        grand_uncached += pagg["uncached"]
        grand_saved += pagg["saved"]
        grand_actual += pagg["actual_usd"]

        for d, v in pagg["daily"].items():
            daily_agg[d] += v
            daily_by_platform[d][pid] += v

        for m, md in pagg["models"].items():
            ma = model_agg[m]
            mtot = md["input"] + md["cache"] + md["output"]
            ma["input"] += md["input"]
            ma["cache"] += md["cache"]
            ma["output"] += md["output"]
            ma["total"] += mtot
            ma["cost"] += md["cost"]
            ma["uncached"] += md["uncached"]
            ma["saved"] += md["saved"]
            ma["platforms"].add(plabel)
            ma["platform_tokens"][pid] += mtot
            if not ma["base_model"]:
                base_m, prov_m = split_model_provider(m, plabel)
                ma["base_model"] = md.get("base_model") or base_m
                ma["provider"] = md.get("provider") or prov_m
            if not ma["raw_model"]:
                ma["raw_model"] = md.get("raw_model") or ma["base_model"]

    platforms = []
    for pid, pbots, pagg in platforms_raw:
        pmeta = PLATFORM_META[pid]
        active_n = sum(1 for b in pbots if b["state"] == "active")
        recent_n = sum(1 for b in pbots if b["state"] == "recent")
        p_in_cache = pagg["input"] + pagg["cache"]
        p_cache_pct = (pagg["cache"] / p_in_cache * 100.0) if p_in_cache else 0.0
        platforms.append({
            "id": pid,
            "name": pmeta["name"],
            "plan": pmeta["plan"],
            "logo": _logo_url(pid),
            "color": pmeta["color"],
            "bots": len(pbots),
            "active": active_n,
            "recent": recent_n,
            "tokens": pagg["total"],
            "input": pagg["input"],
            "cache": pagg["cache"],
            "output": pagg["output"],
            "share_pct": round((pagg["total"] / grand_total * 100.0), 1) if grand_total else 0.0,
            "cache_hit_pct": round(p_cache_pct, 1),
            "api_cost_usd": round(pagg["cost"], 2),
            "uncached_cost_usd": round(pagg["uncached"], 2),
            "saved_usd": round(pagg["saved"], 2),
            "actual_usd": round(pagg["actual_usd"], 2),
        })

    state_order = {"active": 0, "recent": 1, "idle": 2, "killed": 3}
    all_bots.sort(key=lambda b: (state_order.get(b["state"], 9), -b["last_ts"]))

    active_total = sum(1 for b in all_bots if b["state"] == "active")
    recent_total = sum(1 for b in all_bots if b["state"] == "recent")
    cache_hit_pct = (grand_cache / (grand_in + grand_cache) * 100.0) if (grand_in + grand_cache) else 0.0
    days_active = max(1, len(daily_agg))
    projected_monthly = round((grand_api_cost / days_active) * 30.0, 2)
    actual_spend = round(grand_actual, 2)
    projected_annual_savings = round(max(0.0, projected_monthly * 12.0 - actual_spend * 12.0), 2)
    roi = (grand_api_cost / grand_actual) if grand_actual > 0 else 0.0
    tokens_per_day_avg = int(round(grand_total / days_active))

    sorted_models = sorted(model_agg.items(), key=lambda x: -x[1]["total"])

    models_list = []
    satellites = []
    for mname, md in sorted_models[:30]:
        base_model = md["base_model"] or split_model_provider(mname)[0]
        provider = md["provider"] or split_model_provider(mname)[1]
        raw_m = md["raw_model"] or base_model
        tkey, _ = get_rate_profile(raw_m)
        m_in_cache = md["input"] + md["cache"]
        m_cache_pct = (md["cache"] / m_in_cache * 100.0) if m_in_cache else 0.0
        eff_per_1m = (md["cost"] / md["total"] * 1_000_000.0) if md["total"] else 0.0
        share_pct = round((md["total"] / grand_total * 100.0), 1) if grand_total else 0.0
        m_logo = logo_for_model(base_model)
        p_logo = logo_for_provider(provider)

        entry = {
            "name": mname,
            "base_model": base_model,
            "provider": provider,
            "logo": m_logo,
            "provider_logo": p_logo,
            "tier": tkey,
            "platforms": sorted(md["platforms"]),
            "total": md["total"],
            "input": md["input"],
            "cache": md["cache"],
            "output": md["output"],
            "cache_hit_pct": round(m_cache_pct, 1),
            "cost_usd": round(md["cost"], 2),
            "uncached_cost_usd": round(md["uncached"], 2),
            "saved_usd": round(md["saved"], 2),
            "effective_per_1m_usd": round(eff_per_1m, 4),
            "share_pct": share_pct,
        }
        models_list.append(entry)

        if len(satellites) < 10:
            primary_pid = max(md["platform_tokens"].items(), key=lambda x: x[1])[0] if md["platform_tokens"] else "antigravity"
            satellites.append({
                "name": mname,
                "base_model": base_model,
                "provider": provider,
                "platform_id": primary_pid,
                "tokens": md["total"],
                "share_pct": share_pct,
                "logo": m_logo,
                "color": PLATFORM_META.get(primary_pid, {}).get("color", "#22d3ee"),
            })

    # Rate card: clean deduplicated table of matched T3 LiteLLM + Reference rates for active models
    rate_buckets: dict[str, dict] = {}
    for _, md in sorted_models:
        base_model = md["base_model"] or "Unknown"
        raw_m = md["raw_model"] or base_model
        if base_model not in rate_buckets:
            r, source, matched_key = resolve_rate(raw_m)
            tkey, _ = get_rate_profile(raw_m)
            rate_buckets[base_model] = {
                "model": base_model,
                "tier": tkey,
                "logo": logo_for_model(base_model),
                "source": source,
                "matched_key": matched_key,
                "input_per_1m": round(r["input"], 4),
                "cache_per_1m": round(r["cache"], 4),
                "output_per_1m": round(r["output"], 4),
                "tokens": 0,
                "cost_usd": 0.0,
                "platforms": set(),
            }
        rb = rate_buckets[base_model]
        rb["tokens"] += md["total"]
        rb["cost_usd"] += md["cost"]
        rb["platforms"].update(md["platforms"])

    rate_card = []
    for rb in sorted(rate_buckets.values(), key=lambda x: -x["tokens"]):
        rate_card.append({
            "model": rb["model"],
            "tier": rb["tier"],
            "logo": rb["logo"],
            "source": rb["source"],
            "matched_key": rb["matched_key"],
            "input_per_1m": rb["input_per_1m"],
            "cache_per_1m": rb["cache_per_1m"],
            "output_per_1m": rb["output_per_1m"],
            "tokens": rb["tokens"],
            "cost_usd": round(rb["cost_usd"], 2),
            "platforms": sorted(rb["platforms"]),
        })

    daily_series = [
        {
            "date": d,
            "tokens": daily_agg[d],
            "by_platform": {pid: daily_by_platform[d].get(pid, 0) for pid in PLATFORM_ORDER},
        }
        for d in sorted(daily_agg.keys())[-14:]
    ]

    topology = {
        "core": {
            "total_tokens": grand_total,
            "active_bots": active_total,
            "api_cost_usd": round(grand_api_cost, 2),
            "cache_hit_pct": round(cache_hit_pct, 1),
        },
        "nodes": [
            {
                "id": p["id"],
                "name": p["name"],
                "color": p["color"],
                "logo": p["logo"],
                "tokens": p["tokens"],
                "share_pct": p["share_pct"],
                "active": p["active"],
                "bots": p["bots"],
                "api_cost_usd": p["api_cost_usd"],
            }
            for p in platforms
        ],
        "satellites": satellites,
    }

    return {
        "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "summary": {
            "total_bots": len(all_bots),
            "active_bots": active_total,
            "recent_bots": recent_total,
            "total_tokens": grand_total,
            "input_tokens": grand_in,
            "cache_read_tokens": grand_cache,
            "output_tokens": grand_out,
            "today_tokens": daily_agg.get(today_str, 0),
            "cache_hit_pct": round(cache_hit_pct, 1),
            "api_cost_usd": round(grand_api_cost, 2),
            "uncached_api_cost_usd": round(grand_uncached, 2),
            "cache_saved_usd": round(grand_saved, 2),
            "actual_spend_usd": actual_spend,
            "actual_plan_usd": PLAN_MONTHLY_USD,
            "roi_multiple": round(roi, 2),
            "projected_monthly_usd": projected_monthly,
            "projected_annual_savings_usd": projected_annual_savings,
            "days_active": days_active,
            "tokens_per_day_avg": tokens_per_day_avg,
            "capy_last_sync": capy_ledger.get("updated_at") or "",
            "capy_source": capy_ledger.get("source") or "manual",
        },
        "platforms": platforms,
        "models": models_list,
        "daily": daily_series,
        "bots": all_bots[:250],
        "topology": topology,
        "rate_card": rate_card,
        "capy_ledger": capy_ledger,
    }


LEDGER_MAX_BODY = 1_048_576
LEDGER_ALLOWED_KEYS = frozenset({
    "updated_at", "source", "charged_usd", "live_totals", "models", "daily", "hourly", "threads",
})
_LEDGER_WRITE_LOCK = threading.Lock()


def _is_nonneg_number(v) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) and v >= 0


def _reject_json_constant(value: str):
    raise ValueError(f"invalid JSON constant: {value}")


def _ledger_origin_allowed(origin: str | None, host: str | None) -> bool:
    if not origin:
        return True
    if origin == "null":
        return False
    try:
        parsed = urlparse(origin)
    except ValueError:
        return False
    if parsed.scheme != "http":
        return False
    if (parsed.hostname or "").lower() not in ("127.0.0.1", "localhost", "::1"):
        return False
    if host and parsed.netloc.lower() != host.strip().lower():
        return False
    return True


def _validate_capy_ledger(data) -> dict:
    if not isinstance(data, dict):
        raise ValueError("payload must be a JSON object")
    unknown = sorted(set(data.keys()) - LEDGER_ALLOWED_KEYS)
    if unknown:
        raise ValueError("unknown field(s): " + ", ".join(unknown))

    out: dict = {}
    if "source" in data:
        source = data["source"]
        if not isinstance(source, str) or len(source) > 200:
            raise ValueError("source must be a string of at most 200 characters")
        out["source"] = source

    if "charged_usd" in data:
        charged = data["charged_usd"]
        if not _is_nonneg_number(charged):
            raise ValueError("charged_usd must be a non-negative number")
        out["charged_usd"] = round(float(charged), 4)

    if "live_totals" in data:
        lt = data["live_totals"]
        if not isinstance(lt, dict):
            raise ValueError("live_totals must be an object")
        clean_lt: dict[str, int] = {}
        for key in ("input", "cache", "output", "total"):
            if key in lt:
                if not _is_nonneg_number(lt[key]):
                    raise ValueError(f"live_totals.{key} must be a non-negative number")
                clean_lt[key] = int(lt[key])
        out["live_totals"] = clean_lt

    if "models" in data:
        models = data["models"]
        if not isinstance(models, list) or len(models) > 200:
            raise ValueError("models must be a list of at most 200 entries")
        clean_models = []
        for i, item in enumerate(models):
            if not isinstance(item, dict):
                raise ValueError(f"models[{i}] must be an object")
            entry: dict = {}
            if "model" in item:
                if not isinstance(item["model"], str) or len(item["model"]) > 200:
                    raise ValueError(f"models[{i}].model must be a string of at most 200 characters")
                entry["model"] = item["model"]
            for key in ("input", "cache", "output"):
                if key in item:
                    if not _is_nonneg_number(item[key]):
                        raise ValueError(f"models[{i}].{key} must be a non-negative number")
                    entry[key] = int(item[key])
            if "charged_usd" in item:
                if not _is_nonneg_number(item["charged_usd"]):
                    raise ValueError(f"models[{i}].charged_usd must be a non-negative number")
                entry["charged_usd"] = float(item["charged_usd"])
            clean_models.append(entry)
        out["models"] = clean_models

    if "daily" in data:
        daily = data["daily"]
        if not isinstance(daily, dict) or len(daily) > 5000:
            raise ValueError("daily must be an object with at most 5000 entries")
        clean_daily: dict[str, int] = {}
        for day, value in daily.items():
            if not isinstance(day, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", day):
                raise ValueError("daily keys must be YYYY-MM-DD strings")
            if not _is_nonneg_number(value):
                raise ValueError(f"daily[{day}] must be a non-negative number")
            clean_daily[day] = int(value)
        out["daily"] = clean_daily

    if "hourly" in data:
        hourly = data["hourly"]
        if not isinstance(hourly, dict) or len(hourly) > 5000:
            raise ValueError("hourly must be an object with at most 5000 entries")
        clean_hourly: dict[str, int] = {}
        for key, value in hourly.items():
            if not isinstance(key, str) or len(key) > 40:
                raise ValueError("hourly keys must be short strings")
            if not _is_nonneg_number(value):
                raise ValueError(f"hourly[{key}] must be a non-negative number")
            clean_hourly[key] = int(value)
        out["hourly"] = clean_hourly

    if "threads" in data:
        threads = data["threads"]
        if not isinstance(threads, list) or len(threads) > 500:
            raise ValueError("threads must be a list of at most 500 entries")
        clean_threads = []
        for i, item in enumerate(threads):
            if not isinstance(item, dict):
                raise ValueError(f"threads[{i}] must be an object")
            entry = {}
            for key in ("id", "title", "status", "model", "updated_at"):
                if key in item:
                    if not isinstance(item[key], str) or len(item[key]) > 300:
                        raise ValueError(f"threads[{i}].{key} must be a string of at most 300 characters")
                    entry[key] = item[key]
            if "needs_you" in item:
                if not isinstance(item["needs_you"], bool):
                    raise ValueError(f"threads[{i}].needs_you must be a boolean")
                entry["needs_you"] = item["needs_you"]
            clean_threads.append(entry)
        out["threads"] = clean_threads

    return out


def _write_json_atomic(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_name, path)
    except BaseException:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


class DashboardHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def _send_bytes(
        self,
        raw: bytes,
        content_type: str,
        status: int = 200,
        cache_control: str = "no-store",
        head_only: bool = False,
    ):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", cache_control)
        self.end_headers()
        if not head_only:
            self.wfile.write(raw)

    def _send_json(self, data: dict, status: int = 200, head_only: bool = False):
        raw = json.dumps(data).encode("utf-8")
        self._send_bytes(raw, "application/json; charset=utf-8", status=status, cache_control="no-store", head_only=head_only)

    def _serve_static(self, raw_subpath: str, head_only: bool = False):
        subpath = unquote(raw_subpath or "")
        if not subpath or "\x00" in subpath or subpath.startswith("/") or "\\" in subpath:
            self._send_json({"error": "Forbidden"}, status=403, head_only=head_only)
            return

        static_root = (STATIC_DIR / "static").resolve()
        try:
            candidate = (static_root / subpath).resolve()
        except Exception:
            self._send_json({"error": "Forbidden"}, status=403, head_only=head_only)
            return

        if not candidate.is_relative_to(static_root) or candidate == static_root:
            self._send_json({"error": "Forbidden"}, status=403, head_only=head_only)
            return

        if not candidate.is_file():
            self._send_json({"error": "Not found"}, status=404, head_only=head_only)
            return

        ctype = CONTENT_TYPES.get(candidate.suffix.lower(), "application/octet-stream")
        cache_ctl = "no-cache" if candidate.suffix.lower() in (".js", ".mjs", ".css", ".json") else "public, max-age=3600"
        try:
            raw = candidate.read_bytes()
        except OSError:
            self._send_json({"error": "Not found"}, status=404, head_only=head_only)
            return
        self._send_bytes(raw, ctype, status=200, cache_control=cache_ctl, head_only=head_only)

    def _handle_read(self, head_only: bool = False):
        parsed = urlparse(self.path)
        if parsed.path in ("/", "/index.html"):
            index_path = STATIC_DIR / "index.html"
            if not index_path.is_file():
                self._send_json({"error": "index.html not found"}, status=404, head_only=head_only)
                return
            self._send_bytes(index_path.read_bytes(), "text/html; charset=utf-8", status=200, cache_control="no-store", head_only=head_only)
        elif parsed.path.startswith("/static/"):
            self._serve_static(parsed.path[len("/static/"):], head_only=head_only)
        elif parsed.path == "/api/dashboard":
            self._send_json(get_cached_dashboard_payload(), head_only=head_only)
        elif parsed.path == "/api/stream":
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Connection", "keep-alive")
            self.end_headers()
            if head_only:
                return
            try:
                last_sig = None
                while True:
                    payload = get_cached_dashboard_payload()
                    sig = (
                        payload["summary"]["total_tokens"],
                        payload["summary"]["active_bots"],
                        payload["summary"]["total_bots"],
                        payload["summary"]["capy_last_sync"],
                        [(b["id"], b["state"], b["tokens"]["total"]) for b in payload["bots"][:12]],
                    )
                    if sig != last_sig:
                        last_sig = sig
                        self.wfile.write(f"data: {json.dumps(payload)}\n\n".encode("utf-8"))
                        self.wfile.flush()
                    else:
                        hb = json.dumps({"t": payload["generated_at"]})
                        self.wfile.write(f"event: ping\ndata: {hb}\n\n".encode("utf-8"))
                        self.wfile.flush()
                    time.sleep(1.5)
            except (BrokenPipeError, ConnectionResetError, OSError):
                pass
        elif parsed.path.startswith("/api/bot/"):
            bot_id = unquote(parsed.path[len("/api/bot/"):]).strip("/")
            qs = parse_qs(parsed.query)
            limit = 24
            if "limit" in qs and qs["limit"]:
                try:
                    limit = max(1, min(int(qs["limit"][0]), 100))
                except ValueError:
                    limit = 24
            self._send_json({"id": bot_id, "steps": read_bot_steps(bot_id, limit=limit)}, head_only=head_only)
        else:
            self._send_json({"error": "Not found"}, status=404, head_only=head_only)

    def do_HEAD(self):
        self._handle_read(head_only=True)

    def do_GET(self):
        self._handle_read(head_only=False)

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path != "/api/capy-ledger":
            self._send_json({"error": "Not found"}, status=404)
            return

        if not _ledger_origin_allowed(self.headers.get("Origin"), self.headers.get("Host")):
            self._send_json({"ok": False, "error": "Forbidden origin"}, status=403)
            return
        fetch_site = (self.headers.get("Sec-Fetch-Site") or "").strip().lower()
        if fetch_site and fetch_site not in ("same-origin", "none"):
            self._send_json({"ok": False, "error": "Forbidden origin"}, status=403)
            return

        raw_length = self.headers.get("Content-Length")
        if raw_length is None:
            self._send_json({"ok": False, "error": "Content-Length required"}, status=411)
            return
        try:
            length = int(raw_length)
        except (TypeError, ValueError):
            self._send_json({"ok": False, "error": "Invalid Content-Length"}, status=400)
            return
        if length < 0:
            self._send_json({"ok": False, "error": "Invalid Content-Length"}, status=400)
            return
        if length > LEDGER_MAX_BODY:
            self.close_connection = True
            self._send_json({"ok": False, "error": "Payload too large"}, status=413)
            return

        body = self.rfile.read(length)
        try:
            data = json.loads(body.decode("utf-8"), parse_constant=_reject_json_constant)
            clean = _validate_capy_ledger(data)
            clean["updated_at"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            with _LEDGER_WRITE_LOCK:
                _write_json_atomic(CAPY_LEDGER_PATH, clean)
            self._send_json({"ok": True, "capy_ledger": clean})
        except (ValueError, UnicodeDecodeError) as e:
            self._send_json({"ok": False, "error": str(e)}, status=400)
        except Exception as e:
            self._send_json({"ok": False, "error": str(e)}, status=500)


_PAYLOAD_LOCK = threading.Lock()
_PAYLOAD_CACHE: tuple[float, dict | None] = (0.0, None)


def get_cached_dashboard_payload(ttl: float = 1.0) -> dict:
    global _PAYLOAD_CACHE
    now = time.monotonic()
    ts, cached = _PAYLOAD_CACHE
    if cached is not None and (now - ts) < ttl:
        return cached
    with _PAYLOAD_LOCK:
        now = time.monotonic()
        ts, cached = _PAYLOAD_CACHE
        if cached is not None and (now - ts) < ttl:
            return cached
        payload = build_dashboard_payload()
        _PAYLOAD_CACHE = (time.monotonic(), payload)
        return payload


def main():
    parser = argparse.ArgumentParser(description="AI Token Center — Local Telemetry Server")
    parser.add_argument("--port", type=int, default=4747)
    args = parser.parse_args()
    # Warm the mtime & payload cache in the background on startup for instant first paint
    threading.Thread(target=get_cached_dashboard_payload, daemon=True).start()
    server = ThreadingHTTPServer(("127.0.0.1", args.port), DashboardHandler)
    print(f"AI Token Center running at http://127.0.0.1:{args.port} (localhost only)", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
