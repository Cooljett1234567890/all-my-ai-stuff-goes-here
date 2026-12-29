import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const assert = (c, m) => { if (!c) throw new Error(m); };

function checkStatic() {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert(!/<(?:script|link)\b[^>]*\b(?:src|href)=["']https?:\/\//i.test(html), "external asset reference found");
  assert(html.includes("window.__SUNSLICE__"), "debug hook missing");
  console.log("sunslice static checks ok");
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
  checkStatic();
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
    await page.goto(`${base}/index.html`, { waitUntil: "load", timeout: 20000 });
    await page.waitForFunction(() => window.__SUNSLICE__, { timeout: 10000 });
    await new Promise((r) => setTimeout(r, 250));
    const title = await page.evaluate(() => ({ state: __SUNSLICE__.state(), titleVisible: document.getElementById("title-overlay").classList.contains("show") }));
    assert(title.state.mode === "title" && title.titleVisible, "title screen not ready");

    await page.evaluate(() => document.getElementById("btn-start").click());
    await page.waitForFunction(() => __SUNSLICE__.state().mode === "playing", { timeout: 5000 });
    await new Promise((r) => setTimeout(r, 400));
    const playing = await page.evaluate(() => ({ state: __SUNSLICE__.state(), hudActive: document.getElementById("hud").classList.contains("active") }));
    assert(playing.state.wave === 1 && playing.hudActive, "run did not start at wave 1");

    await page.evaluate(() => __SUNSLICE__.relicPicker());
    await page.waitForFunction(() => __SUNSLICE__.state().mode === "relic" && document.querySelectorAll("#relic-cards .relic-card").length === 3, { timeout: 3000 });
    const relicVisible = await page.evaluate(() => document.getElementById("relic-overlay").classList.contains("show"));
    assert(relicVisible, "relic overlay not shown");
    await page.evaluate(() => document.querySelector("#relic-cards .relic-card").click());
    await page.waitForFunction(() => __SUNSLICE__.state().mode === "playing", { timeout: 3000 });
    const afterRelic = await page.evaluate(() => __SUNSLICE__.state());
    assert(Object.keys(afterRelic.relics).length === 1, `relic not applied: ${JSON.stringify(afterRelic.relics)}`);
    assert(afterRelic.wave === 2, `expected wave 2 after relic pick, got ${afterRelic.wave}`);

    await page.evaluate(() => __SUNSLICE__.endGame());
    await page.waitForFunction(() => __SUNSLICE__.state().mode === "over", { timeout: 3000 });
    const over = await page.evaluate(() => ({
      visible: document.getElementById("over-overlay").classList.contains("show"),
      wave: document.getElementById("st-wave").textContent,
    }));
    assert(over.visible && over.wave === "2", `game over overlay incomplete: ${JSON.stringify(over)}`);

    if (pageErrors.length) throw new Error("page errors:\n" + pageErrors.join("\n"));
    if (consoleErrors.length) throw new Error("console errors:\n" + consoleErrors.join("\n"));
    if (failedRequests.length) throw new Error("failed local requests:\n" + failedRequests.join("\n"));
    if (externalRequests.length) throw new Error("external requests attempted:\n" + externalRequests.join("\n"));
    console.log("sunslice smoke ok: title -> wave 1 -> relic pick -> wave 2 -> game over, zero errors");
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
}
main().catch((e) => { console.error("FAIL:", e && e.stack ? e.stack : e); process.exit(1); });
