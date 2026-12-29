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

function checkOfflineHtml() {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  for (const forbidden of [
    "page_comm",
    "data-page-node-id",
    "data-pnid",
    "<!--pnid:",
    "fonts.googleapis",
    "fonts.gstatic",
  ]) {
    assert(!html.includes(forbidden), `found leftover hosted-editor artifact: ${forbidden}`);
  }
  assert(
    !/<(?:script|link)\b[^>]*\b(?:src|href)=["']https?:\/\//i.test(html),
    "found external script/link reference in index.html"
  );
  assert(!/https?:\/\//i.test(html.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, "")), "found unexpected external URL");
  console.log("offline html checks ok: no inject.js, pnid markup, or external fonts");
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
  checkOfflineHtml();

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

    await page.goto(`${base}/index.html?debug=1`, { waitUntil: "load", timeout: 20000 });
    await page.waitForFunction(() => typeof window.__STARWELL__ === "object", { timeout: 10000 });
    await new Promise((resolve) => setTimeout(resolve, 250));

    const titleState = await page.evaluate(() => ({
      mode: window.__STARWELL__.G.mode,
      titleVisible: !document.getElementById("title-screen").classList.contains("hidden"),
      canvas: !!document.getElementById("game"),
      best: document.getElementById("title-best").textContent,
    }));
    assert(titleState.canvas, "game canvas missing");
    assert(titleState.mode === "title", `expected title mode, got ${titleState.mode}`);
    assert(titleState.titleVisible, "title screen not visible at boot");

    await page.evaluate(() => document.getElementById("btn-start").click());
    await page.waitForFunction(() => window.__STARWELL__.G.mode === "playing", { timeout: 5000 });
    await new Promise((resolve) => setTimeout(resolve, 500));

    const playing = await page.evaluate(() => {
      const S = window.__STARWELL__;
      S.step(0.016);
      return {
        mode: S.G.mode,
        time: S.G.time,
        hp: S.G.hp,
        bodyPlaying: document.body.classList.contains("playing"),
        titleHidden: document.getElementById("title-screen").classList.contains("hidden"),
      };
    });
    assert(playing.mode === "playing", `game did not stay in playing mode: ${playing.mode}`);
    assert(playing.bodyPlaying, "body.playing class missing during play");
    assert(playing.titleHidden, "title screen still visible during play");
    assert(playing.hp > 0, `player hp not positive: ${playing.hp}`);
    assert(playing.time >= 0, `invalid game time: ${playing.time}`);

    if (pageErrors.length) throw new Error("page errors:\n" + pageErrors.join("\n"));
    if (consoleErrors.length) throw new Error("console errors:\n" + consoleErrors.join("\n"));
    if (failedRequests.length) throw new Error("failed local requests:\n" + failedRequests.join("\n"));
    if (externalRequests.length) throw new Error("external requests attempted:\n" + externalRequests.join("\n"));

    console.log(`starwell smoke ok: title -> playing, hp=${playing.hp}, time=${playing.time.toFixed(2)}, zero errors/external requests`);
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((err) => {
  console.error("FAIL:", err && err.stack ? err.stack : err);
  process.exit(1);
});
