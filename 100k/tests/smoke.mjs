import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function checkScriptReferences() {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const refs = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/g)].map((m) => m[1]);
  assert(refs.length > 0, "index.html has no script tags");
  for (const ref of refs) {
    assert(!/^(https?:)?\/\//i.test(ref), `external script reference: ${ref}`);
    assert(fs.existsSync(path.join(ROOT, ref)), `missing script file: ${ref}`);
  }
  const onDisk = fs
    .readdirSync(path.join(ROOT, "js"))
    .filter((f) => f.endsWith(".js"))
    .sort();
  const loaded = refs.map((r) => path.basename(r)).sort();
  assert(
    JSON.stringify(onDisk) === JSON.stringify(loaded),
    `script list mismatch: on disk=${onDisk.length}, loaded=${loaded.length}`
  );
  assert(
    !/<(?:script|link)\b[^>]*\b(?:src|href)=["']https?:\/\//i.test(html),
    "found external script/link reference in index.html"
  );
  console.log(`script references ok: ${refs.length} scripts, all js/*.js loaded`);
}

function startServer() {
  const server = http.createServer((req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
      if (pathname === "/favicon.ico") {
        res.writeHead(204);
        res.end();
        return;
      }
      const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
      const file = path.resolve(ROOT, rel);
      if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
        res.writeHead(403);
        res.end("forbidden");
        return;
      }
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404);
        res.end("not found");
        return;
      }
      res.writeHead(200, {
        "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
      });
      fs.createReadStream(file).pipe(res);
    } catch (err) {
      res.writeHead(500);
      res.end(String(err));
    }
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

async function main() {
  checkScriptReferences();

  const { server, port } = await startServer();
  const base = `http://127.0.0.1:${port}`;
  const browser = await puppeteer.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });

  try {
    const page = await browser.newPage();
    const pageErrors = [];
    const consoleErrors = [];
    const failedRequests = [];
    const externalRequests = [];

    page.on("pageerror", (err) => pageErrors.push(String(err && err.stack ? err.stack : err)));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("requestfailed", (req) => {
      const url = req.url();
      if (url.startsWith(base) || url.startsWith("data:") || url.startsWith("blob:")) {
        const failure = req.failure();
        failedRequests.push(`${url} (${failure ? failure.errorText : "failed"})`);
      }
    });
    page.on("response", (resp) => {
      if (resp.url().startsWith(base) && resp.status() >= 400) {
        failedRequests.push(`${resp.url()} -> HTTP ${resp.status()}`);
      }
    });

    await page.setRequestInterception(true);
    page.on("request", (req) => {
      const url = req.url();
      if (url.startsWith(base) || url.startsWith("data:") || url.startsWith("blob:")) {
        req.continue();
      } else {
        externalRequests.push(url);
        req.abort();
      }
    });

    await page.goto(`${base}/index.html`, { waitUntil: "load", timeout: 20000 });
    await page.waitForFunction(() => window.G && window.G.state, { timeout: 10000 });
    await new Promise((resolve) => setTimeout(resolve, 300));

    const boot = await page.evaluate(() => ({
      mode: window.G.state.mode,
      paused: window.G.state.paused,
      gameOver: window.G.state.gameOver,
      canvas: !!document.getElementById("game-canvas"),
      scripts: ["placeBlock", "updateRoom", "startInstallMinigame", "abortInstallMinigame", "updateUI"].every(
        (fn) => typeof window.G[fn] === "function"
      ),
    }));
    assert(boot.canvas, "game canvas missing");
    assert(boot.scripts, "one or more core G.* functions are missing");
    assert(boot.mode === "base", `expected base mode at boot, got ${boot.mode}`);
    assert(boot.paused === false && boot.gameOver === false, "game started paused or game over");

    await page.keyboard.press("Tab");
    await page.waitForFunction(() => window.G.state.mode === "room", { timeout: 3000 });
    await new Promise((resolve) => setTimeout(resolve, 150));

    await page.evaluate(() => {
      const id = window.G.HARDWARE_ORDER[0];
      const tier = Math.min(3, (window.G.state.hardware[id] || 0) + 1);
      window.G.startInstallMinigame(window.G.state, {
        id: 999999,
        kind: "hardware",
        itemId: id,
        tier,
        name: "Smoke Test Part",
      });
    });
    await page.waitForFunction(
      () => window.G.state.install && !document.getElementById("modal-install").classList.contains("hidden"),
      { timeout: 3000 }
    );

    const pxBefore = await page.evaluate(() => window.G.state.room.px);
    await page.keyboard.down("d");
    await new Promise((resolve) => setTimeout(resolve, 300));
    await page.keyboard.up("d");
    const pxWhileModal = await page.evaluate(() => window.G.state.room.px);
    assert(
      Math.abs(pxWhileModal - pxBefore) < 0.001,
      `movement keys registered while install modal was open (px ${pxBefore} -> ${pxWhileModal})`
    );

    await page.keyboard.press("Escape");
    await page.waitForFunction(() => window.G.state.install === null, { timeout: 3000 });
    const afterEscape = await page.evaluate(() => ({
      modalHidden: document.getElementById("modal-install").classList.contains("hidden"),
      serverOnline: window.G.state.serverOnline,
      mode: window.G.state.mode,
    }));
    assert(afterEscape.modalHidden, "Escape did not hide the install modal");
    assert(afterEscape.serverOnline === true, "Escape abort did not bring the server back online");
    assert(afterEscape.mode === "room", `unexpected mode after abort: ${afterEscape.mode}`);

    const pxAfterAbort = await page.evaluate(() => window.G.state.room.px);
    await page.keyboard.down("d");
    await new Promise((resolve) => setTimeout(resolve, 300));
    await page.keyboard.up("d");
    const pxAfterMove = await page.evaluate(() => window.G.state.room.px);
    assert(
      pxAfterMove > pxAfterAbort + 1,
      `room movement broken after closing modal (px ${pxAfterAbort} -> ${pxAfterMove})`
    );

    await page.keyboard.press("Space");
    await page.waitForFunction(() => window.G.state.paused === true, { timeout: 2000 });
    await page.keyboard.press("Space");
    await page.waitForFunction(() => window.G.state.paused === false, { timeout: 2000 });

    if (pageErrors.length) throw new Error("page errors:\n" + pageErrors.join("\n"));
    if (consoleErrors.length) throw new Error("console errors:\n" + consoleErrors.join("\n"));
    if (failedRequests.length) throw new Error("failed local requests:\n" + failedRequests.join("\n"));
    if (externalRequests.length) throw new Error("external requests attempted:\n" + externalRequests.join("\n"));

    console.log(
      `100k smoke ok: boot -> base -> room, install modal Escape abort, movement guard (${pxBefore.toFixed(1)} -> ${pxWhileModal.toFixed(1)} blocked, ${pxAfterAbort.toFixed(1)} -> ${pxAfterMove.toFixed(1)} resumed), zero errors`
    );
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((err) => {
  console.error("FAIL:", err && err.stack ? err.stack : err);
  process.exit(1);
});
