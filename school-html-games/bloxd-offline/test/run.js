/* Headless smoke test runner: file:// load, capture errors, print window.HARNESS_RESULT.
   usage: node test/run.js [screenshot.png] */
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const shot = process.argv[2];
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
  page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  const file = 'file://' + path.resolve(__dirname, 'harness.html');
  await page.goto(file);
  const result = await page.evaluate(() => window.HARNESS_RESULT || { pending: true, note: 'harness.js did not set HARNESS_RESULT' });
  const errs = await page.evaluate(() => window.HARNESS_ERRORS || []);
  if (shot) { await page.evaluate(() => { window.HARNESS_FRAME && window.HARNESS_FRAME(); }); await page.waitForTimeout(300); await page.screenshot({ path: shot }); }
  console.log(JSON.stringify({ result, errors: errs, logs }, null, 1));
  await browser.close();
  const failed = (result && result.ok === false) || errs.length > 0 || logs.some(l => l.startsWith('PAGEERROR'));
  process.exit(failed ? 1 : 0);
})();
