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
  const contract = fs.readFileSync(path.join(ROOT, "CONTRACT.md"), "utf8");
  for (const fn of ["newGame", "ageUp", "applyChoice", "netWorth", "buyHouse", "buyCar", "crime", "relationshipActions", "serialize", "deserialize"]) {
    assert(contract.includes(fn), `CONTRACT.md missing engine export ${fn}`);
  }
  console.log("bitlife static checks ok");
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
    await page.waitForFunction(() => window.BitSim && window.BitSim.engine && window.BitSim.ui, { timeout: 10000 });
    await page.waitForFunction(() => !document.getElementById("creator").hidden, { timeout: 5000 });
    const boot = await page.evaluate(() => ({
      creatorVisible: !document.getElementById("creator").hidden,
      errorBanner: !document.getElementById("error-banner").hidden,
      errorText: document.getElementById("error-banner").textContent,
    }));
    assert(boot.creatorVisible, "creator overlay not shown at boot");
    assert(!boot.errorBanner, `error banner shown at boot: ${boot.errorText}`);

    await page.type("#creator-name", "Test Kid");
    await page.evaluate(() => document.getElementById("creator-start").click());
    await page.waitForFunction(() => document.getElementById("creator").hidden, { timeout: 5000 });
    await new Promise((r) => setTimeout(r, 300));
    const started = await page.evaluate(() => ({
      name: document.getElementById("header-name").textContent,
      feedLen: document.getElementById("feed").textContent.length,
      ageDisabled: document.getElementById("btn-age").disabled,
    }));
    assert(started.name.includes("Test Kid"), `creator name not applied: ${started.name}`);
    assert(started.feedLen > 0, "life feed empty after creation");
    assert(!started.ageDisabled, "age button disabled after creation");

    async function clearModals() {
      for (let i = 0; i < 12; i++) {
        const state = await page.evaluate(() => {
          const layer = document.getElementById("modal-layer");
          if (layer.hidden) return "hidden";
          const choice = layer.querySelector(".choice-btn");
          if (choice) return "choice";
          const cont = layer.querySelector(".modal-foot .btn, .btn-primary");
          if (cont) return "continue";
          return "other";
        });
        if (state === "hidden") return;
        if (state === "choice") await page.evaluate(() => document.querySelector("#modal-layer .choice-btn").click());
        else await page.evaluate(() => { const b = document.querySelector("#modal-layer .modal-foot .btn, #modal-layer .btn-primary"); if (b) b.click(); });
        await new Promise((r) => setTimeout(r, 120));
      }
      throw new Error("modal layer did not close after age-up");
    }

    await page.evaluate(() => document.getElementById("btn-age").click());
    await new Promise((r) => setTimeout(r, 250));
    await clearModals();
    await page.waitForFunction(() => !document.getElementById("btn-age").disabled, { timeout: 5000 });
    await new Promise((r) => setTimeout(r, 200));

    const aged = await page.evaluate(() => ({
      status: document.getElementById("header-status").textContent,
      feedLen: document.getElementById("feed").textContent.length,
      errorBanner: !document.getElementById("error-banner").hidden,
    }));
    assert(aged.feedLen > started.feedLen, "feed did not grow after aging up");
    assert(!aged.errorBanner, "error banner shown after aging up");

    await page.keyboard.press("Backquote");
    await page.waitForFunction(() => !document.getElementById("boss-layer").hidden, { timeout: 2000 });
    await page.keyboard.press("Backquote");
    await page.waitForFunction(() => document.getElementById("boss-layer").hidden, { timeout: 2000 });

    if (pageErrors.length) throw new Error("page errors:\n" + pageErrors.join("\n"));
    if (consoleErrors.length) throw new Error("console errors:\n" + consoleErrors.join("\n"));
    if (failedRequests.length) throw new Error("failed local requests:\n" + failedRequests.join("\n"));
    if (externalRequests.length) throw new Error("external requests attempted:\n" + externalRequests.join("\n"));
    console.log(`bitlife smoke ok: creator -> life -> age up (${aged.status.trim()}) -> boss key, zero errors`);
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
}
main().catch((e) => { console.error("FAIL:", e && e.stack ? e.stack : e); process.exit(1); });
