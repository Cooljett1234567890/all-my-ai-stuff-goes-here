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
  const stations = fs.readFileSync(path.join(ROOT, "js/stations.js"), "utf8");
  assert(stations.includes("E.ueffect('mitts')"), "mitts upgrade is not wired into topping placement");
  const main = fs.readFileSync(path.join(ROOT, "js/main.js"), "utf8");
  assert(main.includes("All 12 days complete"), "Day-12 finale banner missing");
  console.log("roys static checks ok");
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
    await page.waitForFunction(() => window.Pizzeria && Pizzeria.engine && Pizzeria.stations, { timeout: 10000 });
    await new Promise((r) => setTimeout(r, 200));
    const title = await page.evaluate(() => ({ phase: Pizzeria.engine.state.phase, startText: document.getElementById("btnStart").textContent }));
    assert(title.phase === "title", `expected title phase, got ${title.phase}`);

    await page.evaluate(() => document.getElementById("btnStart").click());
    await page.waitForFunction(() => Pizzeria.engine.state.phase === "shift", { timeout: 5000 });
    await new Promise((r) => setTimeout(r, 500));
    const shift = await page.evaluate(() => ({
      phase: Pizzeria.engine.state.phase,
      day: Pizzeria.engine.state.day,
      titleHidden: document.getElementById("titleScreen").classList.contains("hidden"),
      gameVisible: !document.getElementById("game").classList.contains("hidden"),
      hudDay: document.getElementById("hudDay").textContent,
    }));
    assert(shift.titleHidden && shift.gameVisible, "shift did not leave title screen");
    assert(shift.day === 1 && shift.hudDay === "1", `expected day 1, got ${shift.day}/${shift.hudDay}`);

    const mitts = await page.evaluate(() => {
      const E = Pizzeria.engine, S = E.state;
      S.save.tips = 500;
      const res = E.buy("mitts");
      return { ok: res.ok, level: E.ulen("mitts"), effect: E.ueffect("mitts") };
    });
    assert(mitts.ok && mitts.level === 1 && mitts.effect === 1, `mitts purchase failed: ${JSON.stringify(mitts)}`);

    await page.evaluate(() => document.getElementById("btnShop").click());
    await page.waitForFunction(() => !document.getElementById("modalShop").classList.contains("hidden"), { timeout: 3000 });
    await page.evaluate(() => document.getElementById("btnShopClose").click());
    await new Promise((r) => setTimeout(r, 200));

    const finale = await page.evaluate(() => {
      const E = Pizzeria.engine, S = E.state;
      S.day = 12;
      S.save.day = 12;
      E.emit("dayEnd", { served: 3, sumScore: 270, tips: 42, xp: 30, stars: 4, best: 95, lost: 0 });
      return {
        title: document.getElementById("reportTitle").textContent,
        body: document.getElementById("reportBody").textContent,
        visible: !document.getElementById("modalReport").classList.contains("hidden"),
      };
    });
    assert(finale.visible, "day report modal did not open");
    assert(finale.title.includes("Finale"), `finale title missing: ${finale.title}`);
    assert(finale.body.includes("All 12 days complete"), "finale banner missing from report body");

    if (pageErrors.length) throw new Error("page errors:\n" + pageErrors.join("\n"));
    if (consoleErrors.length) throw new Error("console errors:\n" + consoleErrors.join("\n"));
    if (failedRequests.length) throw new Error("failed local requests:\n" + failedRequests.join("\n"));
    if (externalRequests.length) throw new Error("external requests attempted:\n" + externalRequests.join("\n"));
    console.log("roys smoke ok: title -> shift -> mitts upgrade -> Day-12 finale banner, zero errors");
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
}
main().catch((e) => { console.error("FAIL:", e && e.stack ? e.stack : e); process.exit(1); });
