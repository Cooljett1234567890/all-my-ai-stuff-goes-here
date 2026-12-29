/* Modes + online smoke test: BloxdHop/Sandbox boot and two tabs sync a room over BroadcastChannel.
   usage: node test/run_modes.js */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };

function serve() {
  const server = http.createServer((req, res) => {
    try {
      const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      if (urlPath === '/favicon.ico') { res.writeHead(204); res.end(); return; }
      const file = path.resolve(ROOT, urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, ''));
      if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(file.startsWith(ROOT + path.sep) ? 404 : 403); res.end(); return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    } catch (e) { res.writeHead(500); res.end(String(e)); }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

async function main() {
  const { server, port } = await serve();
  const base = 'http://127.0.0.1:' + port;
  const launchArgs = ['--enable-unsafe-swiftshader', '--use-gl=angle', '--autoplay-policy=no-user-gesture-required'];
  let browser;
  try {
    browser = await chromium.launch({ args: launchArgs });
  } catch (e) {
    browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: launchArgs.concat(['--no-sandbox']) });
  }
  const pageErrors = [];
  const consoleErrors = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const pages = [];

  async function openPage(label) {
    const page = await context.newPage();
    pages.push(page);
    page.on('pageerror', (e) => pageErrors.push(label + ': ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(label + ': ' + m.text()); });
    await page.goto(base + '/index.html', { waitUntil: 'load', timeout: 20000 });
    await page.waitForFunction(() => window.BloxdOffline && window.BloxdOffline.debug && window.BloxdOffline.debug.ready, null, { timeout: 15000 });
    return page;
  }

  try {
    // ---- two-tab BroadcastChannel room sync ----
    const host = await openPage('host');
    await host.click('#btn-online');
    await host.waitForSelector('#online-browser:not(.hidden)', { timeout: 5000 });
    const netNote = await host.textContent('#net-note');
    assert(/same-browser/i.test(netNote || ''), 'online browser should explain same-browser rooms, got: ' + netNote);
    await host.fill('#player-name', 'Alice');
    await host.click('#btn-create-room');
    await host.waitForSelector('#room-lobby:not(.hidden)', { timeout: 5000 });
    const roomId = (await host.textContent('#room-code-label') || '').trim();
    assert(roomId.length > 0, 'host room code missing');
    await host.waitForFunction(() => document.getElementById('player-count').textContent.trim() === '1/8', null, { timeout: 5000 });
    await host.waitForFunction(() => document.getElementById('host-invite').value.trim().length > 0, null, { timeout: 10000 });

    const guest = await openPage('guest');
    await guest.click('#btn-online');
    await guest.waitForSelector('#online-browser:not(.hidden)', { timeout: 5000 });
    await guest.fill('#player-name', 'Bob');
    await guest.waitForSelector('#room-list .room-row', { timeout: 10000 });
    await guest.click('#room-list .room-row');
    await guest.waitForSelector('#room-lobby:not(.hidden)', { timeout: 5000 });
    const guestRoomId = (await guest.textContent('#room-code-label') || '').trim();
    assert(guestRoomId === roomId, 'guest joined different room: ' + guestRoomId + ' vs ' + roomId);
    await guest.waitForFunction(() => document.getElementById('player-count').textContent.trim() === '2/8', null, { timeout: 8000 });
    await host.waitForFunction(() => document.getElementById('player-count').textContent.trim() === '2/8', null, { timeout: 8000 });
    const hostPlayers = await host.textContent('#player-list');
    assert(/Alice/.test(hostPlayers) && /Bob/.test(hostPlayers), 'host lobby should list both players, got: ' + hostPlayers);

    await host.click('#btn-start-round');
    for (const [label, page] of [['host', host], ['guest', guest]]) {
      await page.waitForFunction(() => window.BloxdOffline && BO.game.state === 'playing' && BO.game.level && BO.game.level.id === 'bedwars' && BO.game.player && BO.game.world, null, { timeout: 15000 });
      await page.waitForTimeout(800);
      const info = await page.evaluate(() => ({ state: BO.game.state, mode: BO.game.level.id, meshes: BO.debug.stats().meshes, players: BO.game.players ? BO.game.players.length : null }));
      assert(info.state === 'playing' && info.mode === 'bedwars', label + ' online round did not start: ' + JSON.stringify(info));
      assert(info.meshes >= 1, label + ' online round has no meshes');
    }

    // ---- offline modes: BloxdHop + Sandbox ----
    const modeResults = {};
    for (const mode of ['bloxdhop', 'sandbox']) {
      const page = await openPage(mode);
      await page.click('#btn-offline');
      await page.waitForSelector('#offline-setup:not(.hidden)', { timeout: 5000 });
      const values = await page.evaluate(() => [...document.querySelectorAll('#mode-picker button')].map((b) => b.dataset.value));
      for (const expected of ['bedwars', 'bloxdhop', 'sandbox']) assert(values.includes(expected), 'mode picker missing ' + expected + ': ' + values.join(','));
      await page.click('#mode-picker button[data-value="' + mode + '"]');
      const blurb = await page.textContent('#mode-blurb');
      assert(blurb && blurb.trim().length > 5, mode + ' blurb missing');
      await page.click('#btn-start-offline');
      await page.waitForFunction((m) => window.BloxdOffline && BO.game.state === 'playing' && BO.game.level && BO.game.level.id === m && BO.game.player && BO.game.world, mode, { timeout: 15000 });
      await page.waitForTimeout(1000);
      const info = await page.evaluate(() => ({
        state: BO.game.state,
        mode: BO.game.level.id,
        meshes: BO.debug.stats().meshes,
        hudVisible: !document.getElementById('hud').classList.contains('hidden'),
        pos: [BO.game.player.pos.x, BO.game.player.pos.y, BO.game.player.pos.z],
        bots: BO.game.bots.length,
        worldHeight: BO.game.world.height
      }));
      assert(info.state === 'playing' && info.mode === mode, mode + ' failed to start: ' + JSON.stringify(info));
      assert(info.hudVisible, mode + ' HUD hidden');
      assert(info.meshes >= 1, mode + ' produced no meshes');
      assert(info.pos.every(Number.isFinite), mode + ' player position invalid: ' + JSON.stringify(info.pos));
      if (mode === 'sandbox') assert(info.bots === 0, 'sandbox should not spawn bots, got ' + info.bots);
      modeResults[mode] = info;
      await page.close();
    }

    if (pageErrors.length) throw new Error('page errors:\n' + pageErrors.join('\n'));
    console.log(JSON.stringify({
      ok: true,
      online: { roomId, host: 'Alice', guest: 'Bob', started: true },
      modes: modeResults,
      consoleErrors
    }, null, 1));
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
}

main().catch((e) => { console.error('FAIL:', e && e.stack ? e.stack : e); process.exit(1); });
