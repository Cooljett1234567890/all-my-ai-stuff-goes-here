#!/usr/bin/env python3
"""Live Capy cloud sync using official https://api.capy.ai/api/v1 endpoints.
Polled automatically every 60s by capy-sync.timer -> ~/.config/agy-monitor/capy_usage.json.
"""

import argparse
import json
import os
import tempfile
import urllib.request
from datetime import datetime
from pathlib import Path

CONFIG_DIR = Path.home() / ".config" / "agy-monitor"
AUTH_FILE = CONFIG_DIR / "capy_auth.env"
LEDGER_FILE = CONFIG_DIR / "capy_usage.json"
API_BASE = "https://api.capy.ai/api/v1"


def load_auth_header() -> str:
    if not AUTH_FILE.exists():
        return ""
    for line in AUTH_FILE.read_text().splitlines():
        line = line.strip()
        if line.startswith("CAPY_AUTH_HEADER="):
            return line.split("=", 1)[1].strip().strip('"').strip("'")
    return ""


def fetch_json(path: str, auth: str) -> dict:
    req = urllib.request.Request(
        API_BASE + path,
        headers={
            "Authorization": auth,
            "Accept": "application/json",
            "User-Agent": "ai-token-center-capy-sync/2.0",
        },
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def load_existing() -> dict:
    if LEDGER_FILE.exists():
        try:
            return json.loads(LEDGER_FILE.read_text())
        except Exception:
            pass
    return {"charged_usd": 0.0, "models": [], "daily": {}, "threads": []}


def compute_daily(items) -> dict[str, int]:
    """Sum per-day token totals with the same cache accounting as live_totals."""
    daily: dict[str, int] = {}
    for item in items or []:
        if not isinstance(item, dict):
            continue
        day = str(item.get("start") or "")[:10]
        if not day:
            continue
        t = item.get("tokens")
        if not isinstance(t, dict):
            t = item
        d_in = int(t.get("inputTokens") or 0)
        d_cr = int(t.get("cacheReadTokens") or 0)
        d_cw = int(t.get("cacheWriteTokens") or 0)
        d_out = int(t.get("outputTokens") or 0)
        uncached_in = max(0, d_in - d_cr) + d_cw
        daily[day] = daily.get(day, 0) + uncached_in + d_cr + d_out
    return daily


def write_ledger_atomic(path: Path, ledger: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(ledger, f, indent=2)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_name, path)
    except BaseException:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


def sync_once(debug: bool = False) -> None:
    auth = load_auth_header()
    if not auth:
        if debug:
            print("No CAPY_AUTH_HEADER in ~/.config/agy-monitor/capy_auth.env")
        return

    usage = fetch_json("/usage", auth)
    series = fetch_json("/usage/series", auth)
    threads_resp = fetch_json("/threads", auth)

    toks = usage.get("tokens") or {}
    raw_in = int(toks.get("inputTokens") or 0)
    cache_read = int(toks.get("cacheReadTokens") or 0)
    cache_write = int(toks.get("cacheWriteTokens") or 0)
    out_toks = int(toks.get("outputTokens") or 0)
    uncached_in = max(0, raw_in - cache_read) + cache_write
    live_total = uncached_in + cache_read + out_toks
    charged_usd = float((usage.get("totals") or {}).get("billedDollars") or 0.0)

    # Daily series
    daily = compute_daily(series.get("items") or [])

    # Threads
    threads = []
    latest_model = "DeepSeek V4.1 Flash 1214"
    for th in (threads_resp.get("items") or [])[:40]:
        if not isinstance(th, dict):
            continue
        m_id = th.get("lastModelId") or "deepseek/deepseek-v4.1-flash-1214"
        if not threads and m_id:
            latest_model = m_id
        threads.append({
            "id": th.get("id") or "",
            "title": th.get("title") or "Capy Thread",
            "status": th.get("status") or "idle",
            "model": m_id,
            "updated_at": th.get("lastActivityAt") or th.get("updatedAt") or "",
            "needs_you": bool(th.get("needsYou")),
        })

    # Reconcile per-model breakdown with live grand total
    prev = load_existing()
    models = prev.get("models") or []
    prev_in = sum(int(m.get("input") or 0) for m in models)
    prev_cache = sum(int(m.get("cache") or 0) for m in models)
    prev_out = sum(int(m.get("output") or 0) for m in models)
    prev_total = prev_in + prev_cache + prev_out

    # If API returned models directly, prefer them
    api_models = usage.get("models") or []
    if api_models:
        models = []
        for m in api_models:
            if not isinstance(m, dict):
                continue
            m_in = int(m.get("inputTokens") or 0)
            m_cr = int(m.get("cacheReadTokens") or 0)
            m_cw = int(m.get("cacheWriteTokens") or 0)
            m_out = int(m.get("outputTokens") or 0)
            models.append({
                "model": m.get("model") or m.get("modelId") or "DeepSeek V4.1 Flash 1214",
                "input": max(0, m_in - m_cr) + m_cw,
                "cache": m_cr,
                "output": m_out,
                "charged_usd": float(m.get("billedDollars") or 0.0),
            })
    elif not models:
        models = [{
            "model": latest_model,
            "input": uncached_in,
            "cache": cache_read,
            "output": out_toks,
            "charged_usd": charged_usd,
        }]
    elif live_total != prev_total:
        # Attribute any newly burned tokens since last sync to the most recently active model
        d_in = max(0, uncached_in - prev_in)
        d_cache = max(0, cache_read - prev_cache)
        d_out = max(0, out_toks - prev_out)
        if d_in or d_cache or d_out:
            target_name = "DeepSeek V4.1 Flash 1214" if "1214" in latest_model.lower() else latest_model
            matched = None
            for m in models:
                if m.get("model", "").lower() == target_name.lower():
                    matched = m
                    break
            if matched:
                matched["input"] = int(matched.get("input") or 0) + d_in
                matched["cache"] = int(matched.get("cache") or 0) + d_cache
                matched["output"] = int(matched.get("output") or 0) + d_out
            else:
                models.append({
                    "model": target_name,
                    "input": d_in,
                    "cache": d_cache,
                    "output": d_out,
                    "charged_usd": 0.0,
                })

    ledger = {
        "updated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "source": "api.capy.ai/api/v1",
        "charged_usd": round(charged_usd, 4),
        "live_totals": {
            "input": uncached_in,
            "cache": cache_read,
            "output": out_toks,
            "total": live_total,
        },
        "models": models,
        "daily": daily,
        "threads": threads,
    }
    write_ledger_atomic(LEDGER_FILE, ledger)
    if debug:
        print(f"Synced Capy live: {live_total:,} tokens ({len(daily)} days, {len(threads)} threads, billed=${charged_usd:.2f})")


def main() -> None:
    parser = argparse.ArgumentParser(description="Live Capy cloud usage sync")
    parser.add_argument("--debug", action="store_true")
    args = parser.parse_args()
    sync_once(debug=args.debug)


if __name__ == "__main__":
    main()
