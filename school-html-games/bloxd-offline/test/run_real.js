/* Real-game headless runner: opens index.html over file://, walks the boot flow
   (OFFLINE -> Bedwars -> START MATCH), asserts no page errors, and screenshots
   the HUD. usage: node test/run_real.js [screenshot.png] */
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const shot = process.argv[2] || '/tmp/bloxd-real.png';
  const launchArgs = ['--enable-unsafe-swiftshader', '--use-gl=angle'];
  let browser;
  try {
    browser = await chromium.launch({ args: launchArgs });
  } catch (e) {
    browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: launchArgs.concat(['--no-sandbox']) });
  }
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const logs = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')));

  const file = 'file://' + path.resolve(__dirname, '..', 'index.html');
  await page.goto(file);
  await page.waitForFunction(() => window.BloxdOffline && window.BloxdOffline.debug && window.BloxdOffline.debug.ready, null, { timeout: 15000 });

  const steps = {};
  steps.boot = await page.evaluate(() => ({
    state: BO.game.state,
    bootVisible: !document.getElementById('boot').classList.contains('hidden'),
    statsLine: document.getElementById('stats-line').textContent
  }));

  await page.click('#btn-offline');
  await page.waitForSelector('#offline-setup:not(.hidden)', { timeout: 5000 });
  steps.offlineSetup = await page.evaluate(() => ({
    modes: [...document.querySelectorAll('#mode-picker button')].map(b => b.dataset.value),
    diffs: [...document.querySelectorAll('#difficulty-picker button')].map(b => b.dataset.value),
    teams: [...document.querySelectorAll('#team-picker button')].map(b => b.dataset.value),
    blurb: document.getElementById('mode-blurb').textContent
  }));

  await page.click('#mode-picker button[data-value="bedwars"]');
  await page.click('#btn-start-offline');
  await page.waitForFunction(() => BO.game.state === 'playing' && BO.game.player && BO.game.world, null, { timeout: 15000 });
  await page.waitForTimeout(1200);

  steps.match = await page.evaluate(() => {
    const g = BO.game;
    return {
      state: g.state,
      mode: g.level && g.level.id,
      player: g.player && { pos: [g.player.pos.x, g.player.pos.y, g.player.pos.z], team: g.player.team, hp: g.player.health, wool: g.player.inv.wool },
      bots: g.bots.map(b => ({ id: b.id, team: b.team, pos: [b.pos.x, b.pos.y, b.pos.z], state: (window.__brains && window.__brains[b.id]) || null })),
      debug: BO.debug.stats(),
      hudVisible: !document.getElementById('hud').classList.contains('hidden'),
      hearts: document.querySelectorAll('#hearts .pip').length,
      armor: document.querySelectorAll('#armor .pip').length,
      hotbarSlots: document.querySelectorAll('#hotbar .hotbar-slot').length,
      hotbarLabel: document.getElementById('hotbar-label').textContent,
      modeName: document.getElementById('mode-name').textContent,
      timer: document.getElementById('timer').textContent,
      bedStatus: document.getElementById('bed-status').innerHTML,
      scoreboard: document.getElementById('scoreboard').textContent,
      objective: document.getElementById('objective').textContent,
      bodyClass: document.body.className,
      canvasSize: [document.getElementById('game').width, document.getElementById('game').height]
    };
  });

  await page.screenshot({ path: shot });
  steps.screenshot = shot;

  // quick interaction smoke: open shop with B, close, open pause with Escape, resume
  await page.keyboard.press('KeyB');
  await page.waitForTimeout(250);
  steps.shop = await page.evaluate(() => ({
    open: !document.getElementById('shop').classList.contains('hidden'),
    items: document.querySelectorAll('#shop-grid .shop-item').length,
    wallet: document.getElementById('shop-wallet').textContent
  }));
  await page.click('#btn-close-shop');
  await page.waitForTimeout(150);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  steps.pause = await page.evaluate(() => ({
    open: !document.getElementById('pause').classList.contains('hidden'),
    state: BO.game.state,
    keybinds: document.querySelectorAll('#keybinds span').length
  }));
  await page.click('#btn-resume');
  await page.waitForTimeout(150);
  steps.resumed = await page.evaluate(() => ({ state: BO.game.state, pauseHidden: document.getElementById('pause').classList.contains('hidden') }));

  // boss key
  await page.keyboard.press('Backquote');
  await page.waitForTimeout(150);
  steps.boss = await page.evaluate(() => ({
    visible: !document.getElementById('boss').classList.contains('hidden'),
    state: BO.game.state
  }));
  await page.keyboard.press('Backquote');
  await page.waitForTimeout(150);
  steps.bossOff = await page.evaluate(() => ({
    visible: !document.getElementById('boss').classList.contains('hidden'),
    state: BO.game.state
  }));

  const pageErrors = logs.filter(l => l.startsWith('PAGEERROR'));
  const failed = pageErrors.length > 0 ||
    steps.match.state !== 'playing' ||
    steps.match.mode !== 'bedwars' ||
    !steps.match.hudVisible ||
    steps.match.hearts !== 10 ||
    steps.match.hotbarSlots !== 9 ||
    steps.match.debug.meshes < 1 ||
    steps.match.bots.length !== 3 ||
    !steps.shop.open || steps.shop.items < 5 ||
    !steps.pause.open || steps.pause.state !== 'paused' ||
    steps.resumed.state !== 'playing' ||
    !steps.boss.visible || steps.boss.state !== 'boss' ||
    steps.bossOff.visible || steps.bossOff.state !== 'playing';

  console.log(JSON.stringify({ ok: !failed, steps, logs }, null, 1));
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
