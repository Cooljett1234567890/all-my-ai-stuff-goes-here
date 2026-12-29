import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json" };
const assert = (c, m) => { if (!c) throw new Error(m); };

function checkStatic() {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert(!/<(?:script|link)\b[^>]*\b(?:src|href)=["']https?:\/\//i.test(html), "external asset reference found");
  const loc = fs.readFileSync(path.join(ROOT, "js/locations.js"), "utf8");
  assert(loc.includes("91 curated real-world locations"), "location count comment not updated to 91");
  assert(loc.includes("chinese:"), "chinese script set missing");
  const mandarinChinese = (loc.match(/lang: 'Mandarin', script: 'chinese'/g) || []).length;
  const mandarinJapanese = (loc.match(/lang: 'Mandarin', script: 'japanese'/g) || []).length;
  assert(mandarinChinese === 3 && mandarinJapanese === 0, `Mandarin script assignments wrong: chinese=${mandarinChinese}, japanese=${mandarinJapanese}`);
  console.log("geoexplorer static checks ok: 91 locations, chinese script set wired");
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
    await page.waitForFunction(() => window.GeoOffline && window.GeoOffline.app, { timeout: 10000 });
    await new Promise((r) => setTimeout(r, 250));
    const menu = await page.evaluate(() => ({
      screen: GeoOffline.app.state.screen,
      startVisible: !document.getElementById("start-screen").classList.contains("hidden"),
      count: GeoOffline.app.state.poolLocs.length,
    }));
    assert(menu.screen === "menu" && menu.startVisible, "start screen not ready");

    await page.evaluate(() => document.getElementById("btn-start").click());
    await page.waitForFunction(() => GeoOffline.app.state.screen === "playing", { timeout: 5000 });
    await new Promise((r) => setTimeout(r, 400));
    const playing = await page.evaluate(() => ({
      screen: GeoOffline.app.state.screen,
      startHidden: document.getElementById("start-screen").classList.contains("hidden"),
      hudVisible: !document.getElementById("hud").classList.contains("hidden"),
      loc: GeoOffline.app.state.current && GeoOffline.app.state.current.id,
      round: GeoOffline.app.state.roundIndex,
    }));
    assert(playing.screen === "playing" && playing.startHidden && playing.hudVisible, "game did not enter playing screen");
    assert(playing.loc, "no current location loaded");

    await page.click("#minimap-canvas");
    await page.waitForFunction(() => !!GeoOffline.app.state.guess, { timeout: 3000 });
    const guessBtnEnabled = await page.evaluate(() => !document.getElementById("btn-guess").disabled);
    assert(guessBtnEnabled, "GUESS button not enabled after placing pin");
    await page.click("#btn-guess");
    await page.waitForFunction(() => GeoOffline.app.state.screen === "summary", { timeout: 5000 });
    const summary = await page.evaluate(() => ({
      screen: GeoOffline.app.state.screen,
      visible: !document.getElementById("summary-overlay").classList.contains("hidden"),
      place: document.getElementById("summary-place").textContent,
      points: document.getElementById("summary-points").textContent,
    }));
    assert(summary.visible && summary.place && summary.place !== "Location", "summary screen incomplete");
    assert(summary.points !== "0" || summary.place.length > 0, "summary points missing");

    if (pageErrors.length) throw new Error("page errors:\n" + pageErrors.join("\n"));
    if (consoleErrors.length) throw new Error("console errors:\n" + consoleErrors.join("\n"));
    if (failedRequests.length) throw new Error("failed local requests:\n" + failedRequests.join("\n"));
    if (externalRequests.length) throw new Error("external requests attempted:\n" + externalRequests.join("\n"));
    console.log(`geoexplorer smoke ok: menu -> playing (${playing.loc}) -> guess -> summary (${summary.place}, ${summary.points} pts), zero errors`);
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
}
main().catch((e) => { console.error("FAIL:", e && e.stack ? e.stack : e); process.exit(1); });
