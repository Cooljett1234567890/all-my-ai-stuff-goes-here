import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const assert = (c, m) => { if (!c) throw new Error(m); };

function checkHtml() {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert(!/<(?:script|link)\b[^>]*\b(?:src|href)=["']https?:\/\//i.test(html), "external asset reference found");
  assert(html.includes("try { return localStorage.getItem('pixel-royale-muted')"), "Sound.muted localStorage guard missing");
  assert(html.includes("killer && killer !== victim"), "killEntity attribution fix missing");
  console.log("pixel-royale static checks ok");
}

function serve() {
  const server = http.createServer((req, res) => {
    try {
      const p = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
      if (p === "/favicon.ico") { res.writeHead(204); res.end(); return; }
      const file = path.resolve(ROOT, p === "/" ? "index.html" : p.replace(/^\/+/, ""));
      if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(file.startsWith(ROOT + path.sep) ? 404 : 403); res.end(); return;
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    } catch (e) { res.writeHead(500); res.end(String(e)); }
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port })));
}

async function main() {
  checkHtml();
  const { server, port } = await serve();
  const base = `http://127.0.0.1:${port}`;
  const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"] });
  try {
    const page = await browser.newPage();
    const pageErrors = [], consoleErrors = [], failedRequests = [], externalRequests = [];
    page.on("pageerror", (e) => pageErrors.push(String(e && e.stack ? e.stack : e)));
    page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
    page.on("requestfailed", (r) => { if (r.url().startsWith(base)) failedRequests.push(r.url()); });
    page.on("response", (r) => { if (r.url().startsWith(base) && r.status() >= 400) failedRequests.push(`${r.url()} ${r.status()}`); });
    await page.setRequestInterception(true);
    page.on("request", (r) => {
      const u = r.url();
      if (u.startsWith(base) || u.startsWith("data:") || u.startsWith("blob:")) r.continue();
      else { externalRequests.push(u); r.abort(); }
    });
    // Simulate strict file:// / sandboxed contexts where localStorage access throws.
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new Error("SecurityError: localStorage blocked"); } });
    });

    await page.goto(`${base}/index.html`, { waitUntil: "load", timeout: 20000 });
    await page.waitForFunction(() => window.PR && window.PR.G, { timeout: 15000 });
    const boot = await page.evaluate(() => ({ mode: PR.G.mode, muted: Sound.muted }));
    assert(boot.mode === "menu", `expected menu mode, got ${boot.mode}`);
    assert(boot.muted === false, "muted default should be false when localStorage throws");
    await page.evaluate(() => document.getElementById("btn-sound").click());
    await new Promise((r) => setTimeout(r, 200));
    const toggled = await page.evaluate(() => Sound.muted);
    assert(toggled === true, "mute toggle failed when localStorage throws");

    await page.evaluate(() => { PR.start("easy"); PR.deploy(); });
    await page.waitForFunction(() => PR.G.mode === "playing" && PR.G.player && PR.G.player.state === "ground", { timeout: 15000 });
    await new Promise((r) => setTimeout(r, 250));
    const beforeWin = await page.evaluate(() => PR.state());
    assert(beforeWin.bots > 0, `expected bots alive, got ${beforeWin.bots}`);

    await page.evaluate(() => PR.killBots());
    await page.waitForFunction(() => PR.G.mode === "win", { timeout: 10000 });
    const after = await page.evaluate(() => ({
      state: PR.state(),
      endVisible: !document.getElementById("overlay-end").classList.contains("hidden"),
      endTitle: document.getElementById("end-title") ? document.getElementById("end-title").textContent : "",
    }));
    assert(after.state.mode === "win", `expected win mode, got ${after.state.mode}`);
    assert(after.endVisible, "win overlay not visible");
    assert(after.state.kills >= 1, `expected player kills >= 1, got ${after.state.kills}`);

    if (pageErrors.length) throw new Error("page errors:\n" + pageErrors.join("\n"));
    if (consoleErrors.length) throw new Error("console errors:\n" + consoleErrors.join("\n"));
    if (failedRequests.length) throw new Error("failed local requests:\n" + failedRequests.join("\n"));
    if (externalRequests.length) throw new Error("external requests attempted:\n" + externalRequests.join("\n"));
    console.log(`pixel-royale smoke ok: boot -> deploy -> win, kills=${after.state.kills}, localStorage blocked, zero errors`);
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
}
main().catch((e) => { console.error("FAIL:", e && e.stack ? e.stack : e); process.exit(1); });
