#!/usr/bin/env node
/* tools/selftest.js — headless sanity check for BitLife Offline.
 * Loads the game's plain <script> files into a fake browser window (no DOM needed for
 * engine/data; ui/audio need stubs), then simulates many full lives.
 *
 *   node tools/selftest.js            # 40 lifetimes
 *   node tools/selftest.js --lives=300 --seed=1234
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const opt = { lives: 40, seed: 20260101, verbose: false };
for (const a of args) {
  let m;
  if ((m = /^--lives=(\d+)$/.exec(a))) opt.lives = +m[1];
  else if ((m = /^--seed=(\d+)$/.exec(a))) opt.seed = +m[1];
  else if (a === '--verbose' || a === '-v') opt.verbose = true;
}

const FILES = [
  'js/data-content.js',
  'js/data-events.js',
  'js/data-world.js',
  'js/audio.js',
  'js/engine.js',
  'js/ui.js',
  'js/main.js'
];

const problems = [];
const notes = [];
function fail(msg) { problems.push(msg); }
function note(msg) { notes.push(msg); }

/* ---------- minimal fake element / DOM ---------- */
function FakeEl(id) {
  const el = {
    id: id || '',
    tagName: 'DIV',
    children: [],
    style: {},
    dataset: {},
    classList: {
      _s: new Set(),
      add(...c) { c.forEach((x) => this._s.add(x)); },
      remove(...c) { c.forEach((x) => this._s.delete(x)); },
      toggle(c, f) { const on = f === undefined ? !this._s.has(c) : !!f; on ? this._s.add(c) : this._s.delete(c); return on; },
      contains(c) { return this._s.has(c); }
    },
    attributes: {},
    textContent: '',
    innerHTML: '',
    value: '',
    hidden: false,
    scrollTop: 0,
    scrollHeight: 0,
    clientHeight: 100,
    offsetHeight: 100,
    firstChild: null,
    addEventListener() {},
    removeEventListener() {},
    appendChild(c) { el.children.push(c); return c; },
    removeChild(c) { el.children = el.children.filter((x) => x !== c); return c; },
    insertBefore(c) { el.children.unshift(c); return c; },
    remove() {},
    setAttribute(k, v) { el.attributes[k] = String(v); },
    getAttribute(k) { return el.attributes[k]; },
    removeAttribute(k) { delete el.attributes[k]; },
    hasAttribute(k) { return k in el.attributes; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    closest() { return null; },
    focus() {},
    click() {},
    animate() { return { cancel() {}, finished: Promise.resolve() }; },
    getBoundingClientRect() { return { top: 0, left: 0, width: 400, height: 300, bottom: 300, right: 400 }; }
  };
  return el;
}

function makeDocument() {
  const byId = new Map();
  const doc = {
    documentElement: FakeEl('html'),
    body: FakeEl('body'),
    hidden: false,
    readyState: 'complete',
    title: '',
    getElementById(id) {
      if (!byId.has(id)) byId.set(id, FakeEl(id));
      return byId.get(id);
    },
    createElement(tag) { const e = FakeEl(''); e.tagName = String(tag).toUpperCase(); return e; },
    createTextNode(t) { return { nodeType: 3, textContent: String(t) }; },
    createDocumentFragment() { return FakeEl('fragment'); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    removeEventListener() {},
    execCommand() { return false; }
  };
  return doc;
}

function makeStorage() {
  const m = new Map();
  return {
    getItem(k) { return m.has(k) ? m.get(k) : null; },
    setItem(k, v) { m.set(k, String(v)); },
    removeItem(k) { m.delete(k); },
    clear() { m.clear(); },
    key(i) { return Array.from(m.keys())[i] || null; },
    get length() { return m.size; },
    _map: m
  };
}

const timers = [];
function makeWindow() {
  const doc = makeDocument();
  const storage = makeStorage();
  const listeners = {};
  const win = {
    document: doc,
    localStorage: storage,
    console,
    setTimeout(fn, ms) { timers.push({ fn, ms }); return timers.length; },
    clearTimeout() {},
    setInterval() { return 0; },
    clearInterval() {},
    requestAnimationFrame(fn) { timers.push({ fn, ms: 16 }); return timers.length; },
    cancelAnimationFrame() {},
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    removeEventListener() {},
    matchMedia() { return { matches: false, addEventListener() {}, addListener() {} }; },
    getComputedStyle() { return { getPropertyValue() { return ''; } }; },
    navigator: { userAgent: 'selftest', platform: 'linux', language: 'en-US', vibrate() {} },
    location: { href: 'file:///selftest/index.html', protocol: 'file:', search: '', hash: '' },
    devicePixelRatio: 1,
    innerWidth: 520,
    innerHeight: 900,
    performance: { now: () => Date.now() },
    AudioContext: undefined,
    webkitAudioContext: undefined,
    alert() {},
    confirm() { return true; },
    prompt() { return '1'; },
    scrollTo() {},
    _listeners: listeners,
    _flushTimers(max) {
      let n = 0;
      while (timers.length && n < (max || 500)) { const t = timers.shift(); n++; try { t.fn(); } catch (e) { fail('timer threw: ' + e.message); } }
    }
  };
  win.window = win;
  win.self = win;
  win.globalThis = win;
  return win;
}

/* ---------- load scripts ---------- */
const win = makeWindow();
const sandbox = vm.createContext(win);
sandbox.window = win;
sandbox.globalThis = win;

for (const f of FILES) {
  const p = path.join(ROOT, f);
  if (!fs.existsSync(p)) { note('missing (skipped): ' + f); continue; }
  const src = fs.readFileSync(p, 'utf8');
  if (/\bexport\s+(default|const|function|class|\{)/.test(src) || /^\s*import\s+[\w{*]/m.test(src) || /type\s*=\s*["']module["']/.test(src)) {
    fail(f + ': uses ES modules (blocked over file://)');
  }
  if (/\bfetch\s*\(/.test(src)) fail(f + ': uses fetch() (blocked over file://)');
  if (/XMLHttpRequest/.test(src)) fail(f + ': uses XMLHttpRequest (blocked over file://)');
  try {
    vm.runInContext(src, sandbox, { filename: f });
  } catch (e) {
    fail(f + ': threw on load — ' + e.message);
  }
}

const BS = win.BitSim;
if (!BS) { fail('window.BitSim not created'); }
if (!BS || !BS.engine) { fail('BitSim.engine missing'); }
if (!BS || !BS.data) { fail('BitSim.data missing'); }
if (problems.length) { report(); process.exit(1); }

const E = BS.engine;
const D = BS.data;

/* ---------- data checks ---------- */
function need(cond, msg) { if (!cond) fail(msg); }

need(Array.isArray(D.events) && D.events.length >= 80, 'data.events should have >= 80 events, has ' + (D.events && D.events.length));
need(Array.isArray(D.careers) && D.careers.length >= 40, 'data.careers should have >= 40, has ' + (D.careers && D.careers.length));
need(Array.isArray(D.houses) && D.houses.length >= 15, 'data.houses should have >= 15, has ' + (D.houses && D.houses.length));
need(Array.isArray(D.cars) && D.cars.length >= 15, 'data.cars should have >= 15, has ' + (D.cars && D.cars.length));
need(Array.isArray(D.places) && D.places.length >= 25, 'data.places should have >= 25, has ' + (D.places && D.places.length));
need(Array.isArray(D.majors) && D.majors.length >= 10, 'data.majors should have >= 10, has ' + (D.majors && D.majors.length));
need(Array.isArray(D.ribbons) && D.ribbons.length >= 9, 'data.ribbons should have >= 9, has ' + (D.ribbons && D.ribbons.length));
need(Array.isArray(D.crimes) && D.crimes.length >= 4, 'data.crimes should have >= 4');

const brackets = {};
if (Array.isArray(D.events)) {
  const ids = new Set();
  for (const ev of D.events) {
    if (!ev || !ev.id) { fail('event without id'); continue; }
    if (ids.has(ev.id)) fail('duplicate event id: ' + ev.id);
    ids.add(ev.id);
    brackets[ev.bracket] = (brackets[ev.bracket] || 0) + 1;
    if (!ev.title || !ev.prompt) fail('event ' + ev.id + ' missing title/prompt');
    if (!Array.isArray(ev.choices) || ev.choices.length < 2) fail('event ' + ev.id + ' needs >= 2 choices');
    else {
      for (const c of ev.choices) {
        if (!c.label) fail('event ' + ev.id + ' choice without label');
        if (!Array.isArray(c.outcomes) || !c.outcomes.length) fail('event ' + ev.id + ' choice "' + c.label + '" has no outcomes');
        else for (const o of c.outcomes) if (!o.text) fail('event ' + ev.id + ' outcome without text');
      }
    }
  }
  need(brackets.child >= 12, 'needs >=12 childhood events, has ' + brackets.child);
  need(brackets.teen >= 12, 'needs >=12 teen events, has ' + brackets.teen);
  need(brackets.young >= 14, 'needs >=14 young-adult events, has ' + brackets.young);
  need(brackets.adult >= 14, 'needs >=14 adult events, has ' + brackets.adult);
  need(brackets.senior >= 8, 'needs >=8 senior events, has ' + brackets.senior);
}
if (Array.isArray(D.careers)) {
  const cids = new Set();
  for (const c of D.careers) {
    if (cids.has(c.id)) fail('duplicate career id ' + c.id);
    cids.add(c.id);
    if (!c.title) fail('career ' + c.id + ' no title');
    if (!Array.isArray(c.levels) || !c.levels.length) fail('career ' + c.id + ' no levels');
    else for (const l of c.levels) if (!l.title || !(l.salary >= 0)) fail('career ' + c.id + ' bad level ' + JSON.stringify(l));
  }
}

/* ---------- simulate lives ---------- */
const start = Date.now();
let deaths = 0, maxAge = 0, minAge = 999, totalAge = 0, ribbonCounts = {}, causes = {}, jobs = 0, kids = 0, rich = 0, poor = 0;
const GP = (D.places || []).map((p) => p.country);

for (let i = 0; i < opt.lives; i++) {
  const seed = (opt.seed + i * 7919) >>> 0;
  let g;
  try {
    g = E.newGame({ seed });
  } catch (e) { fail('newGame threw: ' + e.message); break; }
  if (!g) { fail('newGame returned nothing'); break; }
  let guard = 0;
  let pending = [];
  try {
    while (g.alive && g.age < 130 && guard++ < 400) {
      const res = E.ageUp(g) || {};
      if (res.events && res.events.length) {
        for (const evt of res.events.slice(0, 2)) {
          if (!evt || !evt.def) continue;
          const n = evt.def.choices.length;
          const pickIdx = Math.floor(E.rng() * n) % n;
          E.applyChoice(g, evt, pickIdx);
        }
      }
      if (g.age % 23 === 0) { try { E.workHarder(g); } catch (_) {} }
      if (g.age % 11 === 0) { try { E.studyHarder(g); } catch (_) {} }
      if (g.age === 25 || g.age === 30) { try { const o = E.careerOffers(g); if (o.length) E.applyForJob(g, o[0].careerId, 0.9); } catch (_) {} }
      if (g.age === 40) { try { E.gym(g); E.library(g); E.meditate(g); } catch (_) {} }
      if (!g.alive) { deaths++; break; }
    }
  } catch (e) {
    fail('life #' + i + ' threw at age ' + g.age + ': ' + e.message + '\n' + (e.stack || '').split('\n').slice(1, 4).join('\n'));
    break;
  }
  if (g.alive) fail('life #' + i + ' never died (age ' + g.age + ') after 400 ticks');
  totalAge += g.age; maxAge = Math.max(maxAge, g.age); minAge = Math.min(minAge, g.age);
  causes[g.causeOfDeath || 'unknown'] = (causes[g.causeOfDeath || 'unknown'] || 0) + 1;
  (g.ribbons || []).forEach((r) => { const k = typeof r === 'string' ? r : r.id || r.name; ribbonCounts[k] = (ribbonCounts[k] || 0) + 1; });
  if (g.causeOfDeath && !g.ribbons) fail('death without ribbons at age ' + g.age);
  if (g.job) jobs++;
  kids += (g.children || []).length;
  const nw = E.netWorth(g);
  if (!isFinite(nw)) fail('netWorth not finite: ' + nw);
  if (nw > 5e7) rich++;
  if (nw < 0) poor++;
  if (!isFinite(g.money)) fail('money not finite: ' + g.money);
  for (const k of ['happiness', 'health', 'smarts', 'looks']) {
    const v = g.stats[k];
    if (!(v >= 0 && v <= 100)) fail('stat ' + k + ' out of range at death: ' + v);
  }
  if (!g.log || !g.log.length) fail('empty life log');
  // round-trip persistence
  try {
    const json = E.serialize(g);
    const g2 = E.deserialize(json);
    if (!g2 || g2.age !== g.age) fail('serialize/deserialize mismatch at age ' + g.age);
  } catch (e) { fail('serialize threw: ' + e.message); }
}

/* ---------- output ---------- */
function report() {
  const ok = problems.length === 0;
  console.log('BitLife Offline — selftest');
  console.log('  lives:', opt.lives, '| seed:', opt.seed);
  if (!problems.length) {
    console.log('  avg lifespan:', (totalAge / Math.max(1, opt.lives)).toFixed(1),
      '| min:', minAge, '| max:', maxAge);
    console.log('  endings:', JSON.stringify(causes));
    console.log('  ribbons:', JSON.stringify(ribbonCounts));
    console.log('  employed at death:', jobs, '| children total:', kids, '| millionaires:', rich, '| in debt:', poor);
    console.log('  runtime:', (Date.now() - start) + 'ms');
  }
  if (notes.length) console.log('  notes:', notes.join('; '));
  const evCount = (D.events || []).length;
  console.log('  content: ' + evCount + ' events, ' + (D.careers || []).length + ' careers, ' +
    (D.houses || []).length + ' houses, ' + (D.cars || []).length + ' cars, ' +
    (D.places || []).length + ' places, ' + (D.majors || []).length + ' majors, ' +
    (D.ribbons || []).length + ' ribbons');
  console.log(ok ? '  PASS ✅' : '  FAIL ❌');
  if (!ok) {
    problems.slice(0, 40).forEach((p) => console.log('   - ' + p));
    if (problems.length > 40) console.log('   … ' + (problems.length - 40) + ' more');
  }
  return ok;
}
const ok = report();
process.exit(ok ? 0 : 1);
