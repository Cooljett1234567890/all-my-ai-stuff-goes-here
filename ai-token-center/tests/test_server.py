import http.client
import json
import os
import re
import socket
import sqlite3
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import server  # noqa: E402


AGY_SCHEMA = """
CREATE TABLE IF NOT EXISTS conversation_summaries (
    conversation_id text,
    title text NOT NULL DEFAULT "",
    preview text NOT NULL DEFAULT "",
    step_count integer NOT NULL DEFAULT 0,
    last_modified_time datetime NOT NULL,
    workspace_uris text NOT NULL,
    parent_conversation_id text NOT NULL DEFAULT "",
    not_fully_idle numeric NOT NULL DEFAULT false,
    killed numeric NOT NULL DEFAULT false,
    PRIMARY KEY (conversation_id)
)
"""


def seed_agy(
    root: Path,
    cid: str,
    title: str,
    model: str,
    inp: int,
    cache: int,
    out: int,
    *,
    created_at: str = "2026-12-29T12:00:00Z",
    content: str = "did the work",
    write_transcript: bool = True,
    mtime: float | None = None,
) -> None:
    root.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(root / "conversation_summaries.db")
    conn.execute(AGY_SCHEMA)
    conn.execute(
        """INSERT INTO conversation_summaries
           (conversation_id, title, preview, step_count, last_modified_time, workspace_uris)
           VALUES (?,?,?,?,?,?)""",
        (cid, title, "preview text", 2, created_at, '["file:///tmp/project"]'),
    )
    conn.commit()
    conn.close()
    if not write_transcript:
        return
    tpath = root / "brain" / cid / ".system_generated" / "logs" / "transcript.jsonl"
    tpath.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        {
            "step_index": 0,
            "type": "USER_INPUT",
            "status": "DONE",
            "created_at": created_at,
            "content": "please fix it",
        },
        {
            "step_index": 1,
            "type": "PLANNER_RESPONSE",
            "status": "DONE",
            "created_at": created_at,
            "model": model,
            "input_tokens": inp,
            "cache_read_tokens": cache,
            "output_tokens": out,
            "content": content,
        },
    ]
    tpath.write_text("\n".join(json.dumps(line) for line in lines) + "\n")
    if mtime is not None:
        os.utime(tpath, (mtime, mtime))


class AntigravityIngestionTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.home = Path(self.tmp.name)
        self.local = self.home / ".gemini" / "antigravity-cli"
        self.t3_providers = self.home / ".t3" / "userdata" / "providers" / "antigravity"
        self.t3 = self.t3_providers / "abc123" / "antigravity-acp"
        self._saved = {
            name: getattr(server, name)
            for name in (
                "HOME",
                "AGY_DIR",
                "T3_AGY_PROVIDERS",
                "CAPY_LEDGER_PATH",
                "OPENCODE_DB",
                "PI_SESSIONS",
                "CODEX_SESSIONS",
                "CODEX_ARCHIVED",
                "CAPY_JAMS",
                "T3_RATES_PATH",
                "_T3_RATES",
            )
        }
        server.HOME = self.home
        server.AGY_DIR = self.local
        server.T3_AGY_PROVIDERS = self.t3_providers
        server.CAPY_LEDGER_PATH = self.home / "ledger.json"
        server.OPENCODE_DB = self.home / "missing-opencode.db"
        server.PI_SESSIONS = self.home / "missing-pi"
        server.CODEX_SESSIONS = self.home / "missing-codex"
        server.CODEX_ARCHIVED = self.home / "missing-codex-archived"
        server.CAPY_JAMS = self.home / "missing-jams.json"
        server.T3_RATES_PATH = self.home / "missing-rates.json"
        server._T3_RATES = {}
        server._FILE_CACHE.clear()

    def tearDown(self):
        for name, value in self._saved.items():
            setattr(server, name, value)
        server._FILE_CACHE.clear()
        self.tmp.cleanup()

    def test_roots_include_native_and_t3_antigravity_acp_dirs(self):
        self.local.mkdir(parents=True)
        (self.t3_providers / "junk").mkdir(parents=True)
        self.t3.mkdir(parents=True)
        self.assertEqual(server.antigravity_roots(), [self.local, self.t3])

    def test_absent_sources_return_empty(self):
        bots, agg = server.collect_antigravity(time.time())
        self.assertEqual(bots, [])
        self.assertEqual(agg["total"], 0)

    def test_ingests_native_and_t3_sessions(self):
        seed_agy(
            self.local,
            "11111111-1111-1111-1111-111111111111",
            "Native session",
            "gemini-4-hydrogen-high",
            100,
            50,
            20,
            mtime=1000,
        )
        seed_agy(
            self.t3,
            "22222222-2222-2222-2222-222222222222",
            "T3 session",
            "gemini-helium-high",
            200,
            100,
            40,
            mtime=2000,
        )
        bots, agg = server.collect_antigravity(time.time())
        ids = {b["id"] for b in bots}
        self.assertEqual(
            ids,
            {
                "agy:11111111-1111-1111-1111-111111111111",
                "agy:22222222-2222-2222-2222-222222222222",
            },
        )
        t3_bot = next(b for b in bots if b["raw_id"] == "22222222-2222-2222-2222-222222222222")
        self.assertEqual(t3_bot["title"], "T3 session")
        self.assertEqual(t3_bot["tokens"], {"total": 340, "input": 200, "cache": 100, "output": 40})
        self.assertEqual(agg["total"], 170 + 340)
        self.assertEqual(sum(agg["daily"].values()), 510)
        self.assertTrue(any("gemini" in name.lower() for name in agg["models"]))

    def test_deduplicates_same_conversation_across_roots(self):
        cid = "33333333-3333-3333-3333-333333333333"
        seed_agy(
            self.local,
            cid,
            "Old copy",
            "gemini-4-hydrogen-high",
            10,
            0,
            5,
            created_at="2026-12-28T12:00:00Z",
            mtime=1000,
        )
        seed_agy(
            self.t3,
            cid,
            "New copy",
            "gemini-4-hydrogen-high",
            100,
            50,
            25,
            created_at="2026-12-29T12:00:00Z",
            mtime=2000,
        )
        bots, agg = server.collect_antigravity(time.time())
        self.assertEqual(len(bots), 1)
        self.assertEqual(bots[0]["title"], "New copy")
        self.assertEqual(agg["total"], 175)

    def test_read_agy_steps_uses_t3_transcript_and_db_fallback(self):
        cid = "44444444-4444-4444-4444-444444444444"
        seed_agy(
            self.t3,
            cid,
            "T3 detail",
            "gemini-helium-high",
            10,
            5,
            2,
            content="t3 answer text",
        )
        steps = server._read_agy_steps(cid, 10)
        self.assertTrue(any("t3 answer text" in s["summary"] for s in steps))
        self.assertTrue(any(s["tokens"] == 17 for s in steps))

        cid2 = "55555555-5555-5555-5555-555555555555"
        seed_agy(
            self.t3,
            cid2,
            "DB only",
            "gemini-helium-high",
            0,
            0,
            0,
            write_transcript=False,
        )
        steps2 = server._read_agy_steps(cid2, 10)
        self.assertEqual(len(steps2), 1)
        self.assertEqual(steps2[0]["type"], "SUMMARY")
        self.assertIn("preview text", steps2[0]["summary"])


class OfflineAssetTests(unittest.TestCase):
    def test_no_external_font_or_cdn_requests(self):
        html = (ROOT / "index.html").read_text()
        for needle in (
            "fonts.googleapis.com",
            "fonts.gstatic.com",
            "fonts.googleapis",
            "cdn.jsdelivr",
            "unpkg.com",
            "cdnjs.cloudflare",
        ):
            self.assertNotIn(needle, html)
        self.assertNotRegex(html, r'(?i)<(?:script|link)[^>]+(?:src|href)=["\']https?://')
        for asset in ("static/app.js", "static/charts.js", "static/scene3d.js", "static/styles.css"):
            text = (ROOT / asset).read_text(errors="ignore")
            self.assertNotIn("fonts.googleapis.com", text, asset)
            self.assertNotIn("fonts.gstatic.com", text, asset)


class ApiAndLedgerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.home = Path(cls.tmp.name)
        cls._saved = {
            name: getattr(server, name)
            for name in (
                "HOME",
                "AGY_DIR",
                "T3_AGY_PROVIDERS",
                "CAPY_LEDGER_PATH",
                "OPENCODE_DB",
                "PI_SESSIONS",
                "CODEX_SESSIONS",
                "CODEX_ARCHIVED",
                "CAPY_JAMS",
                "T3_RATES_PATH",
                "_T3_RATES",
            )
        }
        server.HOME = cls.home
        server.AGY_DIR = cls.home / "missing-agy"
        server.T3_AGY_PROVIDERS = cls.home / "missing-t3"
        server.OPENCODE_DB = cls.home / "missing-opencode.db"
        server.PI_SESSIONS = cls.home / "missing-pi"
        server.CODEX_SESSIONS = cls.home / "missing-codex"
        server.CODEX_ARCHIVED = cls.home / "missing-codex-archived"
        server.CAPY_JAMS = cls.home / "missing-jams.json"
        server.CAPY_LEDGER_PATH = cls.home / "config" / "capy_usage.json"
        server.T3_RATES_PATH = cls.home / "missing-rates.json"
        server._T3_RATES = {}
        cls.httpd = server.ThreadingHTTPServer(("127.0.0.1", 0), server.DashboardHandler)
        cls.port = cls.httpd.server_address[1]
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        for name, value in cls._saved.items():
            setattr(server, name, value)
        cls.tmp.cleanup()

    def setUp(self):
        server._PAYLOAD_CACHE = (0.0, None)
        server._FILE_CACHE.clear()
        ledger = server.CAPY_LEDGER_PATH
        if ledger.exists():
            ledger.unlink()
        if ledger.parent.exists():
            for leftover in ledger.parent.glob("*.tmp"):
                leftover.unlink()

    def request(self, method, path, body=None, headers=None):
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        try:
            conn.request(method, path, body=body, headers=headers or {})
            resp = conn.getresponse()
            data = resp.read()
            return resp.status, dict(resp.getheaders()), data
        finally:
            conn.close()

    def raw_request(self, raw: bytes) -> bytes:
        with socket.create_connection(("127.0.0.1", self.port), timeout=5) as sock:
            sock.settimeout(5)
            sock.sendall(raw)
            chunks = b""
            while True:
                try:
                    piece = sock.recv(4096)
                except socket.timeout:
                    break
                if not piece:
                    break
                chunks += piece
            return chunks

    def valid_ledger(self):
        return {
            "source": "api.capy.ai/api/v1",
            "charged_usd": 0.0,
            "live_totals": {"input": 1000, "cache": 4000, "output": 250, "total": 5250},
            "models": [
                {
                    "model": "DeepSeek V4.1 Flash 1214",
                    "input": 1000,
                    "cache": 4000,
                    "output": 250,
                    "charged_usd": 0.0,
                }
            ],
            "daily": {"2026-12-28": 5250, "2026-12-29": 100},
            "threads": [
                {
                    "id": "th1",
                    "title": "Thread",
                    "status": "idle",
                    "model": "deepseek/deepseek-v4.1-flash-1214",
                    "updated_at": "2026-12-29T00:00:00Z",
                    "needs_you": False,
                }
            ],
        }

    def test_get_endpoints(self):
        status, _, body = self.request("GET", "/")
        self.assertEqual(status, 200)
        self.assertIn(b"AI TOKEN CENTER", body)
        self.assertNotIn(b"fonts.googleapis", body)
        self.assertNotIn(b"fonts.gstatic", body)

        status, headers, body = self.request("GET", "/api/dashboard")
        self.assertEqual(status, 200)
        self.assertIn("application/json", headers.get("Content-Type", ""))
        payload = json.loads(body)
        for key in (
            "generated_at",
            "summary",
            "platforms",
            "models",
            "daily",
            "bots",
            "topology",
            "rate_card",
            "capy_ledger",
        ):
            self.assertIn(key, payload)
        self.assertEqual(len(payload["platforms"]), 5)

        status, _, body = self.request("GET", "/static/styles.css")
        self.assertEqual(status, 200)
        self.assertIn(b"--font-sans", body)

        status, _, _ = self.request("GET", "/static/logos/antigravity.svg")
        self.assertEqual(status, 200)

        status, _, _ = self.request("GET", "/static/does-not-exist.js")
        self.assertEqual(status, 404)

        status, _, _ = self.request("GET", "/api/unknown")
        self.assertEqual(status, 404)

        status, _, body = self.request("GET", "/api/bot/agy:missing")
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body)["steps"], [])

    def test_static_path_traversal_blocked(self):
        for path in (
            "/static/..%2fserver.py",
            "/static/%2e%2e/server.py",
            "/static/%2e%2e%2fREADME.md",
        ):
            status, _, _ = self.request("GET", path)
            self.assertEqual(status, 403, path)

    def test_sse_stream_responds(self):
        with socket.create_connection(("127.0.0.1", self.port), timeout=5) as sock:
            sock.settimeout(5)
            sock.sendall(b"GET /api/stream HTTP/1.0\r\nHost: 127.0.0.1\r\n\r\n")
            chunks = b""
            deadline = time.time() + 5
            while time.time() < deadline:
                piece = sock.recv(4096)
                if not piece:
                    break
                chunks += piece
                if b"data:" in chunks or b"event: ping" in chunks:
                    break
        self.assertIn(b"200", chunks.split(b"\r\n", 1)[0])
        self.assertIn(b"text/event-stream", chunks)
        self.assertTrue(b"data:" in chunks or b"event: ping" in chunks)

    def test_post_valid_ledger_writes_atomically(self):
        payload = self.valid_ledger()
        status, _, body = self.request(
            "POST",
            "/api/capy-ledger",
            body=json.dumps(payload),
            headers={"Content-Type": "application/json"},
        )
        self.assertEqual(status, 200)
        resp = json.loads(body)
        self.assertTrue(resp["ok"])
        self.assertIn("updated_at", resp["capy_ledger"])
        stored = json.loads(server.CAPY_LEDGER_PATH.read_text())
        self.assertEqual(stored["daily"], payload["daily"])
        self.assertEqual(stored["live_totals"], payload["live_totals"])
        self.assertEqual(stored["models"][0]["input"], 1000)
        self.assertIn("updated_at", stored)
        self.assertEqual(list(server.CAPY_LEDGER_PATH.parent.glob("*.tmp")), [])

        status, _, body = self.request("GET", "/api/dashboard")
        self.assertEqual(status, 200)
        dash = json.loads(body)
        self.assertEqual(dash["capy_ledger"]["daily"]["2026-12-28"], 5250)

    def test_post_same_origin_allowed(self):
        origin = f"http://127.0.0.1:{self.port}"
        status, _, _ = self.request(
            "POST",
            "/api/capy-ledger",
            body=json.dumps(self.valid_ledger()),
            headers={
                "Content-Type": "application/json",
                "Origin": origin,
                "Sec-Fetch-Site": "same-origin",
            },
        )
        self.assertEqual(status, 200)

    def test_post_cross_origin_rejected(self):
        status, _, _ = self.request(
            "POST",
            "/api/capy-ledger",
            body=json.dumps(self.valid_ledger()),
            headers={"Content-Type": "application/json"},
        )
        self.assertEqual(status, 200)
        before = server.CAPY_LEDGER_PATH.read_text()
        cases = [
            ("https://evil.example", "cross-site"),
            (f"http://localhost:{self.port}", "same-site"),
            ("null", "cross-site"),
            ("http://127.0.0.1:1", "same-site"),
        ]
        for origin, site in cases:
            status, _, _ = self.request(
                "POST",
                "/api/capy-ledger",
                body=json.dumps({"source": "hacked"}),
                headers={
                    "Content-Type": "application/json",
                    "Origin": origin,
                    "Sec-Fetch-Site": site,
                },
            )
            self.assertEqual(status, 403, origin)
        status, _, _ = self.request(
            "POST",
            "/api/capy-ledger",
            body=json.dumps({"source": "hacked"}),
            headers={"Sec-Fetch-Site": "cross-site"},
        )
        self.assertEqual(status, 403)
        self.assertEqual(server.CAPY_LEDGER_PATH.read_text(), before)

    def test_post_invalid_payloads_rejected(self):
        cases = [
            ("not json", b"{not json"),
            ("non-object", b"[1, 2, 3]"),
            ("unknown field", json.dumps({"source": "x", "evil": "y"}).encode()),
            ("negative charged", json.dumps({"charged_usd": -1}).encode()),
            ("bool charged", json.dumps({"charged_usd": True}).encode()),
            ("nan", b'{"charged_usd": NaN}'),
            ("bad daily key", json.dumps({"daily": {"not-a-date": 1}}).encode()),
            ("negative daily", json.dumps({"daily": {"2026-12-29": -5}}).encode()),
            ("models wrong type", json.dumps({"models": "nope"}).encode()),
            ("model entry wrong", json.dumps({"models": [{"model": "m", "input": "many"}]}).encode()),
            ("threads wrong type", json.dumps({"threads": {"id": "x"}}).encode()),
            ("thread needs_you wrong", json.dumps({"threads": [{"id": "x", "needs_you": "yes"}]}).encode()),
            ("live_totals wrong", json.dumps({"live_totals": []}).encode()),
        ]
        for name, body in cases:
            status, _, resp_body = self.request(
                "POST",
                "/api/capy-ledger",
                body=body,
                headers={"Content-Type": "application/json"},
            )
            self.assertEqual(status, 400, name)
            parsed = json.loads(resp_body)
            self.assertFalse(parsed["ok"], name)
        self.assertFalse(server.CAPY_LEDGER_PATH.exists())

    def test_post_oversized_rejected(self):
        raw = (
            f"POST /api/capy-ledger HTTP/1.1\r\nHost: 127.0.0.1:{self.port}\r\n"
            f"Origin: http://127.0.0.1:{self.port}\r\nContent-Type: application/json\r\n"
            f"Content-Length: {server.LEDGER_MAX_BODY + 1}\r\n\r\n"
        ).encode()
        response = self.raw_request(raw)
        self.assertIn(b"413", response.split(b"\r\n", 1)[0])
        self.assertFalse(server.CAPY_LEDGER_PATH.exists())

    def test_post_bad_content_length(self):
        base = f"POST /api/capy-ledger HTTP/1.1\r\nHost: 127.0.0.1:{self.port}\r\n"
        response = self.raw_request((base + "Content-Length: abc\r\n\r\n").encode())
        self.assertIn(b"400", response.split(b"\r\n", 1)[0])
        response = self.raw_request((base + "\r\n").encode())
        self.assertIn(b"411", response.split(b"\r\n", 1)[0])

    def test_post_unknown_path_404(self):
        status, _, _ = self.request("POST", "/api/other", body=b"{}")
        self.assertEqual(status, 404)


if __name__ == "__main__":
    unittest.main()
