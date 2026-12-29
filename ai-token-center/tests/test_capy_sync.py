import importlib.util
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

spec = importlib.util.spec_from_file_location("capy_sync", ROOT / "capy-sync.py")
capy_sync = importlib.util.module_from_spec(spec)
assert spec.loader is not None
spec.loader.exec_module(capy_sync)


class CapySyncTests(unittest.TestCase):
    def test_compute_daily_matches_live_cache_accounting(self):
        items = [
            {
                "start": "2026-12-28T00:00:00Z",
                "tokens": {
                    "inputTokens": 5000,
                    "cacheReadTokens": 4000,
                    "cacheWriteTokens": 500,
                    "outputTokens": 250,
                },
            },
            {"start": "2026-12-28T12:00:00Z", "tokens": {"inputTokens": 100, "outputTokens": 10}},
            {"start": "2026-12-29T00:00:00Z", "tokens": {"inputTokens": 5000, "cacheReadTokens": 5000, "outputTokens": 5}},
            {"start": "", "tokens": {"inputTokens": 999, "outputTokens": 999}},
            "bad item",
        ]
        daily = capy_sync.compute_daily(items)
        self.assertEqual(daily["2026-12-28"], 5750 + 110)
        self.assertEqual(daily["2026-12-29"], 5005)
        self.assertEqual(sum(daily.values()), 10865)

    def test_sync_once_writes_cache_inclusive_daily_and_models_atomically(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            ledger_path = tmp / "config" / "capy_usage.json"
            saved = (
                capy_sync.LEDGER_FILE,
                capy_sync.CONFIG_DIR,
                capy_sync.load_auth_header,
                capy_sync.fetch_json,
            )
            try:
                capy_sync.LEDGER_FILE = ledger_path
                capy_sync.CONFIG_DIR = ledger_path.parent
                capy_sync.load_auth_header = lambda: "Bearer test-token"
                responses = {
                    "/usage": {
                        "tokens": {
                            "inputTokens": 5000,
                            "cacheReadTokens": 4000,
                            "cacheWriteTokens": 500,
                            "outputTokens": 250,
                        },
                        "totals": {"billedDollars": 0.0},
                        "models": [
                            {
                                "model": "DeepSeek V4.1 Flash 1214",
                                "inputTokens": 5000,
                                "cacheReadTokens": 4000,
                                "cacheWriteTokens": 500,
                                "outputTokens": 250,
                            }
                        ],
                    },
                    "/usage/series": {
                        "items": [
                            {
                                "start": "2026-12-28T00:00:00Z",
                                "tokens": {
                                    "inputTokens": 5000,
                                    "cacheReadTokens": 4000,
                                    "cacheWriteTokens": 500,
                                    "outputTokens": 250,
                                },
                            }
                        ]
                    },
                    "/threads": {
                        "items": [
                            {
                                "id": "th1",
                                "title": "Thread",
                                "status": "idle",
                                "lastModelId": "deepseek/deepseek-v4.1-flash-1214",
                                "lastActivityAt": "2026-12-29T00:00:00Z",
                            }
                        ]
                    },
                }
                capy_sync.fetch_json = lambda path, auth: responses[path]
                capy_sync.sync_once()
                ledger = json.loads(ledger_path.read_text())
                self.assertEqual(ledger["live_totals"]["total"], 5750)
                self.assertEqual(ledger["daily"]["2026-12-28"], 5750)
                self.assertEqual(ledger["daily"]["2026-12-28"], ledger["live_totals"]["total"])
                model = ledger["models"][0]
                self.assertEqual(model["model"], "DeepSeek V4.1 Flash 1214")
                self.assertEqual(
                    model["input"] + model["cache"] + model["output"],
                    ledger["live_totals"]["total"],
                )
                self.assertEqual(list(ledger_path.parent.glob("*.tmp")), [])
            finally:
                (
                    capy_sync.LEDGER_FILE,
                    capy_sync.CONFIG_DIR,
                    capy_sync.load_auth_header,
                    capy_sync.fetch_json,
                ) = saved


if __name__ == "__main__":
    unittest.main()
