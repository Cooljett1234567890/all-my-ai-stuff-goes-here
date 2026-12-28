/* ==========================================================================
   BitLife Offline — js/engine.js
   State, aging, economy, relationships, events, death, ribbons, persistence.
   Plain browser JS. No modules, no fetch, no XHR. Loads over file://.
   ========================================================================== */
window.BitSim = window.BitSim || {};

(function () {
  'use strict';

  var D = window.BitSim.data || {};
  var NAMES = D.names || { male: ['Alex'], female: ['Alex'], nonbinary: ['Alex'], all: ['Alex'], last: { byCountry: {} } };
  var PLACES = Array.isArray(D.places) ? D.places : [];
  var MAJORS = Array.isArray(D.majors) ? D.majors : [];
  var RIBBONS = Array.isArray(D.ribbons) ? D.ribbons : [];
  var EVENTS = Array.isArray(D.events) ? D.events : [];
  var CAREERS = Array.isArray(D.careers) ? D.careers : [];
  var HOUSES = Array.isArray(D.houses) ? D.houses : [];
  var CARS = Array.isArray(D.cars) ? D.cars : [];
  var CRIMES = Array.isArray(D.crimes) ? D.crimes : [];
  var PETS = Array.isArray(D.pets) ? D.pets : [];
  var ACTIVITIES = D.activities || {};

  var CURRENCY = {};
  (function () {
    for (var i = 0; i < PLACES.length; i++) {
      if (PLACES[i] && PLACES[i].country) CURRENCY[PLACES[i].country] = PLACES[i].currency || '$';
    }
  })();

  var SAVE_SLOTS = {
    ACTIVE: 'bitlife.active',
    GRAVE: 'bitlife.graveyard',
    THEME: 'bitlife.theme',
    MUTE: 'bitlife.mute'
  };

  var DEGREE_RANK = { none: 0, elementary: 1, middle: 2, highschool: 3, university: 4, grad: 5, med: 5, law: 5 };

  var CAUSES = [
    'Heart failure',
    'A freak yodeling accident',
    'Complications from a paper cut',
    'Unexplained disappearance of luck',
    'A very persistent hiccup',
    'Old age',
    'A sudden encounter with a falling piano',
    'A rogue shopping cart',
    'Natural causes, allegedly',
    'Misadventure involving a ladder'
  ];

  var PET_NAMES = ['Biscuit', 'Mochi', 'Pepper', 'Luna', 'Max', 'Noodle', 'Pickles', 'Shadow', 'Tofu', 'Waffles', 'Ziggy', 'Bean'];

  /* ------------------------------------------------------------------ rng -- */

  var _rngState = 1;

  function rng() {
    _rngState = (_rngState + 0x6D2B79F5) >>> 0;
    var t = _rngState;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function randInt(a, b) {
    a = Number(a);
    b = Number(b);
    if (!isFinite(a)) a = 0;
    if (!isFinite(b)) b = a;
    if (b < a) { var tmp = a; a = b; b = tmp; }
    a = Math.floor(a);
    b = Math.floor(b);
    return Math.floor(rng() * (b - a + 1)) + a;
  }

  function pick(arr) {
    if (!Array.isArray(arr) || !arr.length) return null;
    var i = Math.floor(rng() * arr.length);
    if (i >= arr.length) i = arr.length - 1;
    if (i < 0) i = 0;
    return arr[i];
  }

  function chance(p) {
    var n = Number(p);
    if (!isFinite(n)) n = 0;
    return rng() < n;
  }

  function hash01(a, b, c) {
    var h = (a >>> 0) ^ Math.imul(b >>> 0, 0x9e3779b1) ^ Math.imul(c >>> 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  /* -------------------------------------------------------------- helpers -- */

  function safeNum(v, def) {
    if (typeof v === 'number' && isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '' && isFinite(Number(v))) return Number(v);
    return def === undefined ? 0 : def;
  }

  function clamp(v, lo, hi) {
    v = safeNum(v, lo);
    if (v < lo) return lo;
    if (v > hi) return hi;
    return v;
  }

  function addStat(game, key, amount) {
    if (!game || !game.stats) return 0;
    var before = safeNum(game.stats[key]);
    var delta = safeNum(amount);
    if (delta > 0) delta = delta * Math.max(0.15, 1 - before / 130);
    var after = key === 'karma' ? clamp(before + delta, -100, 100) : clamp(before + delta, 0, 100);
    game.stats[key] = after;
    return after - before;
  }

  function findPlace(country) {
    for (var i = 0; i < PLACES.length; i++) {
      if (PLACES[i] && PLACES[i].country === country) return PLACES[i];
    }
    return null;
  }

  function getPlace(game) {
    var p = game ? findPlace(game.country) : null;
    if (p) return p;
    return { country: 'USA', city: 'New York', currency: '$', taxRate: 0.28, costOfLiving: 46000, wealthBias: 'mid', emoji: '🗽' };
  }

  function findCareer(id) {
    for (var i = 0; i < CAREERS.length; i++) if (CAREERS[i] && CAREERS[i].id === id) return CAREERS[i];
    return null;
  }

  function findHouse(id) {
    for (var i = 0; i < HOUSES.length; i++) if (HOUSES[i] && HOUSES[i].id === id) return HOUSES[i];
    return null;
  }

  function findCar(id) {
    for (var i = 0; i < CARS.length; i++) if (CARS[i] && CARS[i].id === id) return CARS[i];
    return null;
  }

  function findMajor(name) {
    for (var i = 0; i < MAJORS.length; i++) if (MAJORS[i] && MAJORS[i].name === name) return MAJORS[i];
    return null;
  }

  function findPet(type) {
    if (!type) return null;
    var t = String(type).toLowerCase();
    for (var i = 0; i < PETS.length; i++) {
      if (PETS[i] && String(PETS[i].type).toLowerCase() === t) return PETS[i];
    }
    return null;
  }

  function findCrime(id) {
    for (var i = 0; i < CRIMES.length; i++) if (CRIMES[i] && CRIMES[i].id === id) return CRIMES[i];
    return null;
  }

  function findRel(game, relId) {
    if (!game || !Array.isArray(game.relationships)) return null;
    for (var i = 0; i < game.relationships.length; i++) {
      if (game.relationships[i] && game.relationships[i].id === relId) return game.relationships[i];
    }
    return null;
  }

  function activityCost(id, fallback) {
    var a = ACTIVITIES && ACTIVITIES[id];
    return a && typeof a.cost === 'number' ? a.cost : fallback;
  }

  function currency(game) {
    return CURRENCY[game && game.country] || '$';
  }

  function fmtMoney(game, n) {
    var sym = currency(game);
    var v = Number(n);
    if (!isFinite(v)) v = 0;
    var neg = v < 0;
    var abs = Math.round(Math.abs(v));
    var s = String(abs).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + sym + s;
  }

  function log(game, kind, text, amount) {
    if (!game || typeof game !== 'object') return null;
    if (!Array.isArray(game.log)) game.log = [];
    var entry = {
      age: Math.max(0, Math.floor(safeNum(game.age))),
      kind: kind || 'info',
      text: String(text === undefined || text === null ? '' : text)
    };
    if (typeof amount === 'number' && isFinite(amount)) entry.amount = Math.round(amount);
    game.log.push(entry);
    if (game.log.length > 3000) game.log.splice(0, game.log.length - 3000);
    return entry;
  }

  function addRelationship(game, rel) {
    if (!Array.isArray(game.relationships)) game.relationships = [];
    if (typeof game._nextRelId !== 'number' || !isFinite(game._nextRelId)) game._nextRelId = 1;
    var r = {
      id: 'rel_' + (game._nextRelId++),
      name: rel && rel.name ? String(rel.name) : 'Someone',
      rel: rel && rel.rel ? rel.rel : 'friend',
      gender: rel && rel.gender ? rel.gender : 'nonbinary',
      age: Math.max(0, Math.floor(safeNum(rel && rel.age, 0))),
      bond: clamp(safeNum(rel && rel.bond, 60), 0, 100),
      alive: !(rel && rel.alive === false)
    };
    if (rel && rel.petType) r.petType = rel.petType;
    if (rel && rel.job) r.job = rel.job;
    if (rel && rel.emoji) r.emoji = rel.emoji;
    if (rel && rel.lifespan !== undefined) r.lifespan = safeNum(rel.lifespan, 12);
    game.relationships.push(r);
    return r;
  }

  function randomPersonName(game, gender, useFamilyLast) {
    var pool = (NAMES && NAMES[gender]) || (NAMES && NAMES.all) || ['Alex'];
    var first = pick(pool) || 'Alex';
    var last = '';
    if (useFamilyLast && game && game.name) {
      var parts = String(game.name).trim().split(/\s+/);
      if (parts.length > 1) last = parts[parts.length - 1];
    }
    if (!last) {
      var by = (NAMES && NAMES.last && NAMES.last.byCountry) || {};
      var lastPool = by[game && game.country] || by.USA || ['Smith'];
      last = pick(lastPool) || 'Smith';
    }
    return first + ' ' + last;
  }

  function relWord(rel) {
    if (rel === 'mother') return 'mother';
    if (rel === 'father') return 'father';
    if (rel === 'brother') return 'brother';
    if (rel === 'sister') return 'sister';
    if (rel === 'child') return 'child';
    if (rel === 'partner') return 'partner';
    if (rel === 'spouse') return 'spouse';
    if (rel === 'pet') return 'pet';
    return 'relative';
  }

  /* ------------------------------------------------------------ normalize -- */

  function normalizeGame(g) {
    if (!g || typeof g !== 'object') return null;
    g.version = g.version || 1;
    g.seed = safeNum(g.seed, 1) >>> 0;
    if (g.alive === undefined) g.alive = true;
    if (!g.name) g.name = 'Unnamed';
    if (g.gender !== 'male' && g.gender !== 'female' && g.gender !== 'nonbinary') g.gender = 'nonbinary';
    g.birthMonth = clamp(safeNum(g.birthMonth, 1), 1, 12);
    g.birthDay = clamp(safeNum(g.birthDay, 1), 1, 31);
    if (!g.country) g.country = 'USA';
    if (!g.city) {
      var pl = findPlace(g.country);
      g.city = pl ? pl.city : 'Somewhere';
    }
    g.age = Math.max(0, Math.floor(safeNum(g.age)));
    g.money = Math.round(safeNum(g.money));
    if (!g.stats || typeof g.stats !== 'object') g.stats = {};
    g.stats.happiness = clamp(safeNum(g.stats.happiness, 75), 0, 100);
    g.stats.health = clamp(safeNum(g.stats.health, 90), 0, 100);
    g.stats.smarts = clamp(safeNum(g.stats.smarts, 60), 0, 100);
    g.stats.looks = clamp(safeNum(g.stats.looks, 55), 0, 100);
    g.stats.karma = clamp(safeNum(g.stats.karma, 0), -100, 100);
    if (!g.education || typeof g.education !== 'object') g.education = {};
    if (!g.education.level) g.education.level = 'none';
    if (g.education.major === undefined) g.education.major = null;
    g.education.gpa = clamp(safeNum(g.education.gpa, 3.0), 0, 4);
    if (g.education.degreeName === undefined) g.education.degreeName = null;
    g.education.yearsLeft = Math.max(0, safeNum(g.education.yearsLeft, 0));
    if (g.job === undefined) g.job = null;
    if (g.unemployedSince === undefined) g.unemployedSince = null;
    if (!g.assets || typeof g.assets !== 'object') g.assets = {};
    if (!Array.isArray(g.assets.houses)) g.assets.houses = [];
    if (!Array.isArray(g.assets.cars)) g.assets.cars = [];
    if (!g.assets.investments || typeof g.assets.investments !== 'object') {
      g.assets.investments = { stocks: 0, crypto: 0, savings: 0 };
    }
    g.assets.investments.stocks = Math.max(0, safeNum(g.assets.investments.stocks));
    g.assets.investments.crypto = Math.max(0, safeNum(g.assets.investments.crypto));
    g.assets.investments.savings = Math.max(0, safeNum(g.assets.investments.savings));
    if (!Array.isArray(g.relationships)) g.relationships = [];
    if (!Array.isArray(g.children)) g.children = [];
    if (g.partnerId === undefined) g.partnerId = null;
    if (!g.records || typeof g.records !== 'object') g.records = {};
    g.records.crimes = safeNum(g.records.crimes);
    g.records.arrests = safeNum(g.records.arrests);
    g.records.jailYearsLeft = safeNum(g.records.jailYearsLeft);
    g.records.inPrison = !!g.records.inPrison;
    g.records.felonies = safeNum(g.records.felonies);
    if (!Array.isArray(g.records.ribbons)) g.records.ribbons = [];
    if (!g.flags || typeof g.flags !== 'object') g.flags = {};
    if (!Array.isArray(g.log)) g.log = [];
    if (!g.history || typeof g.history !== 'object') g.history = {};
    if (!Array.isArray(g.history.incomes)) g.history.incomes = [];
    if (g.history.bestJob === undefined) g.history.bestJob = null;
    if (!Array.isArray(g.history.jobsHeld)) g.history.jobsHeld = [];
    g.history.events = safeNum(g.history.events);
    g.history.choices = safeNum(g.history.choices);
    if (g.causeOfDeath === undefined) g.causeOfDeath = null;
    if (!Array.isArray(g.ribbons)) g.ribbons = [];
    if (!Array.isArray(g._recentEvents)) g._recentEvents = [];
    if (typeof g._nextRelId !== 'number' || !isFinite(g._nextRelId)) g._nextRelId = 1000;
    return g;
  }

  /* -------------------------------------------------------------- newGame -- */

  function newGame(opts) {
    opts = opts && typeof opts === 'object' ? opts : {};
    var seed = (typeof opts.seed === 'number' && isFinite(opts.seed))
      ? (opts.seed >>> 0)
      : (((Date.now() & 0xffffffff) ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
    if (seed === 0) seed = 1;
    _rngState = seed >>> 0;

    var gender = opts.gender;
    if (gender !== 'male' && gender !== 'female' && gender !== 'nonbinary') {
      var gr = rng();
      gender = gr < 0.47 ? 'male' : gr < 0.94 ? 'female' : 'nonbinary';
    }

    var place = null;
    if (opts.country) {
      for (var i = 0; i < PLACES.length; i++) {
        if (PLACES[i] && PLACES[i].country === opts.country) { place = PLACES[i]; break; }
      }
    }
    if (!place) place = pick(PLACES);
    if (!place) place = { country: 'USA', city: 'New York', currency: '$', taxRate: 0.28, costOfLiving: 46000, wealthBias: 'mid', emoji: '🗽' };
    var country = place.country;

    var firstPool = (NAMES && NAMES[gender]) || (NAMES && NAMES.all) || ['Alex'];
    var by = (NAMES && NAMES.last && NAMES.last.byCountry) || {};
    var lastPool = by[country] || by.USA || ['Smith'];
    var lastName = pick(lastPool) || 'Smith';
    var name = (typeof opts.name === 'string' && opts.name.trim())
      ? opts.name.trim().slice(0, 24)
      : ((pick(firstPool) || 'Alex') + ' ' + lastName);

    var nameParts = name.trim().split(/\s+/);
    var familyLast = nameParts.length > 1 ? nameParts[nameParts.length - 1] : lastName;

    var game = {
      seed: seed,
      version: 1,
      alive: true,
      name: name,
      gender: gender,
      birthMonth: randInt(1, 12),
      birthDay: randInt(1, 28),
      country: country,
      city: place.city,
      age: 0,
      money: 0,
      stats: {
        happiness: randInt(70, 85),
        health: randInt(85, 95),
        smarts: randInt(45, 75),
        looks: randInt(45, 70),
        karma: 0
      },
      education: { level: 'none', major: null, gpa: 3.0, degreeName: null, yearsLeft: 0 },
      job: null,
      unemployedSince: null,
      assets: { houses: [], cars: [], investments: { stocks: 0, crypto: 0, savings: 0 } },
      relationships: [],
      children: [],
      partnerId: null,
      records: { crimes: 0, arrests: 0, jailYearsLeft: 0, inPrison: false, felonies: 0, ribbons: [] },
      flags: {},
      log: [],
      history: { incomes: [], bestJob: null, jobsHeld: [], events: 0, choices: 0 },
      causeOfDeath: null,
      ribbons: [],
      _recentEvents: [],
      _nextRelId: 1
    };

    var motherFirst = pick((NAMES && NAMES.female) || firstPool) || 'Mom';
    var fatherFirst = pick((NAMES && NAMES.male) || firstPool) || 'Dad';
    var mother = addRelationship(game, {
      name: motherFirst + ' ' + familyLast, rel: 'mother', gender: 'female',
      age: randInt(24, 40), bond: randInt(70, 92), alive: true
    });
    var father = addRelationship(game, {
      name: fatherFirst + ' ' + familyLast, rel: 'father', gender: 'male',
      age: randInt(25, 45), bond: randInt(65, 90), alive: true
    });
    var sibCount = randInt(0, 2);
    for (var s = 0; s < sibCount; s++) {
      var sg = chance(0.5) ? 'male' : 'female';
      var sfirst = pick((NAMES && NAMES[sg]) || firstPool) || 'Sibling';
      addRelationship(game, {
        name: sfirst + ' ' + familyLast,
        rel: sg === 'male' ? 'brother' : 'sister',
        gender: sg, age: randInt(0, 9), bond: randInt(55, 82), alive: true
      });
    }

    log(game, 'age', 'Age: 0 years');
    log(game, 'info', 'You were born in ' + game.city + ', ' + game.country + '. Your parents, ' + mother.name + ' and ' + father.name + ', seem cautiously optimistic.');
    log(game, 'info', 'Welcome to the world, ' + game.name + '. No pressure.');
    return game;
  }

  /* --------------------------------------------------------------- events -- */

  function rollEvent(game, bracketOverride, excludeId) {
    if (!game || !game.alive) return null;
    var age = safeNum(game.age);
    var bracket = bracketOverride || (age <= 12 ? 'child' : age <= 17 ? 'teen' : age <= 29 ? 'young' : age <= 64 ? 'adult' : 'senior');
    var recent = Array.isArray(game._recentEvents) ? game._recentEvents : [];
    var pool = [];
    var i, ev;
    for (i = 0; i < EVENTS.length; i++) {
      ev = EVENTS[i];
      if (!ev || ev.bracket !== bracket) continue;
      if (age < safeNum(ev.minAge, 0) || age > safeNum(ev.maxAge, 200)) continue;
      if (ev.once && game.flags && game.flags['evt_' + ev.id]) continue;
      if (excludeId && ev.id === excludeId) continue;
      if (ev.requires) {
        try { if (!ev.requires(game)) continue; } catch (e) { continue; }
      }
      pool.push(ev);
    }
    if (!pool.length) return null;
    var fresh = [];
    for (i = 0; i < pool.length; i++) {
      if (recent.indexOf(pool[i].id) === -1) fresh.push(pool[i]);
    }
    if (fresh.length) pool = fresh;
    var total = 0;
    for (i = 0; i < pool.length; i++) total += Math.max(0.01, safeNum(pool[i].weight, 1));
    var roll = rng() * total;
    var acc = 0;
    var chosen = pool[pool.length - 1];
    for (i = 0; i < pool.length; i++) {
      acc += Math.max(0.01, safeNum(pool[i].weight, 1));
      if (roll < acc) { chosen = pool[i]; break; }
    }
    return { eventId: chosen.id, def: chosen, choices: chosen.choices };
  }

  var POS_MULT = { happiness: 0.85, health: 0.85, smarts: 0.3, looks: 0.75, karma: 0.85 };

  function applyEffects(game, effects, deltas) {
    if (!effects || typeof effects !== 'object') return;
    var statKeys = ['happiness', 'health', 'smarts', 'looks', 'karma'];
    for (var i = 0; i < statKeys.length; i++) {
      var k = statKeys[i];
      var v = effects[k];
      if (typeof v === 'number' && isFinite(v) && v !== 0) {
        if (v > 0) v = v * (POS_MULT[k] || 0.8);
        else if (k === 'health') v = v * 0.75;
        var applied = addStat(game, k, v);
        if (deltas) deltas[k] = safeNum(deltas[k]) + applied;
      }
    }
    var mv = effects.money;
    if (typeof mv === 'number' && isFinite(mv) && mv !== 0) {
      var mb = safeNum(game.money);
      game.money = Math.round(mb + mv);
      if (deltas) deltas.money = safeNum(deltas.money) + (game.money - mb);
    }
  }

  function applyChoice(game, evt, choiceIndex) {
    var empty = { happiness: 0, health: 0, smarts: 0, looks: 0, karma: 0, money: 0 };
    if (!game || typeof game !== 'object' || !evt || !evt.def || !Array.isArray(evt.def.choices) || !evt.def.choices.length) {
      return { ok: false, text: 'Nothing happened.', deltas: empty };
    }
    var def = evt.def;
    var idx = Math.floor(Number(choiceIndex));
    if (!isFinite(idx) || idx < 0 || idx >= def.choices.length) idx = 0;
    var choice = def.choices[idx];
    var outcomes = (choice && Array.isArray(choice.outcomes) && choice.outcomes.length)
      ? choice.outcomes
      : [{ text: 'Nothing much happened.', weight: 1 }];
    var total = 0, i;
    for (i = 0; i < outcomes.length; i++) total += Math.max(0.0001, safeNum(outcomes[i] && outcomes[i].weight, 1));
    var roll = rng() * total;
    var acc = 0;
    var chosen = outcomes[outcomes.length - 1];
    for (i = 0; i < outcomes.length; i++) {
      acc += Math.max(0.0001, safeNum(outcomes[i] && outcomes[i].weight, 1));
      if (roll < acc) { chosen = outcomes[i]; break; }
    }
    var deltas = { happiness: 0, health: 0, smarts: 0, looks: 0, karma: 0, money: 0 };
    applyEffects(game, choice && choice.effects, deltas);
    applyEffects(game, chosen && chosen.effects, deltas);
    var text = String((chosen && chosen.text) || 'Something happened.');

    if (def.once) game.flags['evt_' + def.id] = true;
    game.history.events = safeNum(game.history.events) + 1;
    game.history.choices = safeNum(game.history.choices) + 1;
    if (!Array.isArray(game._recentEvents)) game._recentEvents = [];
    game._recentEvents.push(def.id);
    if (game._recentEvents.length > 8) game._recentEvents.shift();

    log(game, 'event', text, deltas.money ? deltas.money : undefined);

    if (chosen && chosen.kills) {
      killPlayer(game, 'A truly unfortunate decision');
    }
    if (chosen && chosen.jail) {
      var yrs = Math.max(1, Math.round(safeNum(chosen.jail, 1)));
      game.records.inPrison = true;
      game.records.jailYearsLeft = Math.max(safeNum(game.records.jailYearsLeft), yrs);
      game.records.arrests = safeNum(game.records.arrests) + 1;
      game.records.felonies = safeNum(game.records.felonies) + 1;
      if (game.job) {
        game.job = null;
        game.unemployedSince = game.age;
      }
      log(game, 'bad', 'You were sentenced to ' + yrs + ' year(s) in prison.');
    }
    return { ok: true, text: text, deltas: deltas, choiceLabel: choice && choice.label, outcome: chosen };
  }

  /* ------------------------------------------------------------- finances -- */

  function netWorth(game) {
    if (!game || typeof game !== 'object') return 0;
    var total = safeNum(game.money);
    var a = game.assets || {};
    var houses = Array.isArray(a.houses) ? a.houses : [];
    for (var i = 0; i < houses.length; i++) {
      var h = houses[i] || {};
      total += safeNum(h.value, safeNum(h.price)) - safeNum(h.mortgage);
    }
    var cars = Array.isArray(a.cars) ? a.cars : [];
    for (var j = 0; j < cars.length; j++) {
      var c = cars[j] || {};
      total += safeNum(c.value, safeNum(c.price));
    }
    var inv = a.investments || {};
    total += safeNum(inv.stocks) + safeNum(inv.crypto) + safeNum(inv.savings);
    return Math.round(total);
  }

  function annualFinances(game) {
    if (!game || typeof game !== 'object') {
      return { income: 0, tax: 0, living: 0, mortgages: 0, upkeep: 0, net: 0, tuition: 0 };
    }
    var place = getPlace(game);
    var inPrison = !!(game.records && game.records.inPrison);
    var employed = !!(game.job && game.job.employed && !inPrison);
    var salary = employed ? safeNum(game.job.salary) : 0;
    var inv = (game.assets && game.assets.investments) || {};
    var invIncome = safeNum(inv.savings) * 0.025 + safeNum(inv.stocks) * 0.02;
    var income = Math.round(salary + invIncome);
    var tax = Math.round(income * safeNum(place.taxRate, 0.25));
    var age = safeNum(game.age);
    var kids = Array.isArray(game.children) ? game.children.length : 0;
    var col = safeNum(place.costOfLiving, 10000);
    var livingBase = 0;
    if (!inPrison && age >= 18) {
      if (!(age <= 21 && !employed)) {
        livingBase = col * (employed ? 0.55 : 0.3) + kids * col * 0.08;
      }
    }
    var tuition = 0;
    var edu = game.education || {};
    if ((edu.level === 'university' || edu.level === 'grad' || edu.level === 'med' || edu.level === 'law') && safeNum(edu.yearsLeft) > 0) {
      var major = findMajor(edu.major);
      tuition = major ? safeNum(major.costPerYear, 18000) : 18000;
    }
    var living = Math.round(livingBase + tuition);
    var mortgages = 0;
    var upkeep = 0;
    var houses = (game.assets && game.assets.houses) || [];
    for (var i = 0; i < houses.length; i++) {
      var h = houses[i] || {};
      if (safeNum(h.mortgageLeft) > 0 && safeNum(h.mortgage) > 0) {
        mortgages += (safeNum(h.mortgage) / safeNum(h.mortgageLeft)) * 1.05;
      }
      var def = findHouse(h.id);
      var pTax = h.propertyTax !== undefined ? safeNum(h.propertyTax) : (def ? safeNum(def.propertyTax) : 0);
      var uRate = h.upkeepRate !== undefined ? safeNum(h.upkeepRate) : (def ? safeNum(def.upkeepRate) : 0.02);
      upkeep += pTax + safeNum(h.price) * uRate;
    }
    var cars = (game.assets && game.assets.cars) || [];
    for (var j = 0; j < cars.length; j++) {
      upkeep += safeNum(cars[j] && cars[j].price) * 0.012;
    }
    mortgages = Math.round(mortgages);
    upkeep = Math.round(upkeep);
    var net = Math.round(income - tax - living - mortgages - upkeep);
    return { income: income, tax: tax, living: living, mortgages: mortgages, upkeep: upkeep, net: net, tuition: Math.round(tuition) };
  }

  /* --------------------------------------------------------------- career -- */

  function careerOffers(game) {
    var out = [];
    if (!game || typeof game !== 'object') return out;
    var edu = game.education || {};
    var levelRank = safeNum(DEGREE_RANK[edu.level], 0);
    var smarts = safeNum(game.stats && game.stats.smarts);
    var looks = safeNum(game.stats && game.stats.looks);
    var age = safeNum(game.age);
    var inPrison = !!(game.records && game.records.inPrison);
    for (var i = 0; i < CAREERS.length; i++) {
      var c = CAREERS[i];
      if (!c || !Array.isArray(c.levels) || !c.levels.length) continue;
      var req = c.req || {};
      var missing = [];
      if (smarts < safeNum(req.smarts, 0)) missing.push('Smarts ' + Math.round(smarts) + '/' + safeNum(req.smarts, 0));
      if (looks < safeNum(req.looks, 0)) missing.push('Looks ' + Math.round(looks) + '/' + safeNum(req.looks, 0));
      if (req.degree) {
        var need = safeNum(DEGREE_RANK[req.degree], 0);
        if (levelRank < need) missing.push('Degree: ' + req.degree);
      }
      if (c.track === 'criminal' && age < 16) missing.push('Age 16+');
      if (inPrison) missing.push('In prison');
      var lvl0 = c.levels[0];
      out.push({
        careerId: c.id,
        title: c.title,
        level: 0,
        salary: safeNum(lvl0.salary),
        requirementsMet: missing.length === 0,
        missing: missing,
        emoji: c.emoji || '💼',
        track: c.track || 'entry',
        req: req,
        levelsCount: c.levels.length,
        current: !!(game.job && game.job.employed && game.job.careerId === c.id),
        _order: i
      });
    }
    out.sort(function (a, b) {
      if (a.requirementsMet !== b.requirementsMet) return a.requirementsMet ? -1 : 1;
      return a._order - b._order;
    });
    return out;
  }

  function updateBestJob(game) {
    if (!game || !game.job) return;
    var sal = safeNum(game.job.salary);
    if (!game.history.bestJob || sal > safeNum(game.history.bestJob.salary)) {
      game.history.bestJob = {
        title: game.job.title,
        salary: sal,
        careerId: game.job.careerId,
        age: safeNum(game.age)
      };
    }
  }

  function applyForJob(game, careerId, interviewRoll) {
    if (!game || !game.alive) {
      return { hired: false, message: 'You are not in a position to apply for jobs.', ok: false, text: 'You are not in a position to apply for jobs.', logKind: 'bad', sound: 'error' };
    }
    if (game.records && game.records.inPrison) {
      var pm = 'Employers rarely hire from prison.';
      return { hired: false, message: pm, ok: false, text: pm, logKind: 'bad', sound: 'buzz' };
    }
    var c = findCareer(careerId);
    if (!c) {
      var nm = 'That job does not exist.';
      return { hired: false, message: nm, ok: false, text: nm, logKind: 'bad', sound: 'error' };
    }
    if (safeNum(game.age) < 16) {
      var ym = 'You are too young to get hired. Enjoy recess.';
      log(game, 'bad', ym);
      return { hired: false, message: ym, ok: false, text: ym, logKind: 'bad', sound: 'buzz' };
    }
    if (game.job && game.job.employed && game.job.careerId === c.id) {
      var em = 'You already work here as ' + game.job.title + '.';
      return { hired: true, message: em, ok: true, text: em, logKind: 'info', sound: 'pop' };
    }
    var offers = careerOffers(game);
    var offer = null;
    for (var i = 0; i < offers.length; i++) {
      if (offers[i].careerId === careerId) { offer = offers[i]; break; }
    }
    if (!offer) {
      return { hired: false, message: 'That job is not available.', ok: false, text: 'That job is not available.', logKind: 'bad', sound: 'error' };
    }
    if (!offer.requirementsMet) {
      var msg = 'You do not meet the requirements: ' + offer.missing.join(', ') + '.';
      log(game, 'bad', msg);
      return { hired: false, message: msg, ok: false, text: msg, logKind: 'bad', sound: 'buzz' };
    }
    var roll = (typeof interviewRoll === 'number' && isFinite(interviewRoll)) ? interviewRoll : rng();
    roll = clamp(roll, 0, 1);
    var req = c.req || {};
    var bonus = (safeNum(game.stats.smarts) - safeNum(req.smarts, 0)) / 250 +
      (safeNum(game.stats.looks) - safeNum(req.looks, 0)) / 350 +
      (safeNum(game.stats.happiness) - 50) / 600;
    var threshold = clamp(0.5 - bonus, 0.12, 0.88);
    if (roll >= threshold) {
      var lvl0 = c.levels[0];
      var wasEmployed = !!(game.job && game.job.employed);
      game.job = {
        title: lvl0.title,
        careerId: c.id,
        track: c.track || 'entry',
        level: 0,
        salary: safeNum(lvl0.salary),
        yearsAtJob: 0,
        performance: clamp(50 + randInt(-5, 10), 0, 100),
        employed: true
      };
      game.unemployedSince = null;
      if (!Array.isArray(game.history.jobsHeld)) game.history.jobsHeld = [];
      if (game.history.jobsHeld.indexOf(c.id) === -1) game.history.jobsHeld.push(c.id);
      updateBestJob(game);
      var okMsg = (wasEmployed ? 'You changed jobs. ' : '') + 'You were hired as ' + lvl0.title + ' for ' + fmtMoney(game, lvl0.salary) + '/yr!';
      log(game, 'good', okMsg);
      return { hired: true, message: okMsg, ok: true, text: okMsg, logKind: 'good', sound: 'fanfare' };
    }
    var badMsg = 'The interview for ' + c.title + ' went poorly. They said they would "keep your resume on file."';
    log(game, 'bad', badMsg);
    return { hired: false, message: badMsg, ok: false, text: badMsg, logKind: 'bad', sound: 'buzz' };
  }

  function tryPromote(game) {
    if (!game || !game.job || !game.job.employed) return false;
    var c = findCareer(game.job.careerId);
    if (!c || !Array.isArray(c.levels)) return false;
    var next = c.levels[safeNum(game.job.level) + 1];
    if (!next) return false;
    if (safeNum(game.job.yearsAtJob) >= safeNum(next.yearsReq) && safeNum(game.job.performance) >= safeNum(next.perfReq)) {
      game.job.level = safeNum(game.job.level) + 1;
      game.job.title = next.title;
      game.job.salary = safeNum(next.salary);
      game.job.yearsAtJob = 0;
      game.job.performance = clamp(safeNum(game.job.performance) + 5, 0, 100);
      updateBestJob(game);
      log(game, 'good', 'Promoted to ' + next.title + '! New salary: ' + fmtMoney(game, game.job.salary) + '/yr.');
      return true;
    }
    return false;
  }

  function workHarder(game) {
    if (!game || !game.alive) return { ok: false, text: 'You are not in a state to work.', logKind: 'bad', sound: 'error' };
    if (game.records && game.records.inPrison) return { ok: false, text: 'You cannot work harder from a prison cell.', logKind: 'bad', sound: 'buzz' };
    if (!game.job || !game.job.employed) return { ok: false, text: 'You do not have a job to work harder at.', logKind: 'bad', sound: 'buzz' };
    var job = game.job;
    job.performance = clamp(safeNum(job.performance, 50) + randInt(5, 12) + Math.round(safeNum(game.stats.smarts) / 30), 0, 100);
    game.stats.happiness = clamp(safeNum(game.stats.happiness) - 2, 0, 100);
    game.stats.health = clamp(safeNum(game.stats.health) - 1, 0, 100);
    if (tryPromote(game)) {
      game.stats.happiness = clamp(safeNum(game.stats.happiness) + 6, 0, 100);
      return { ok: true, text: 'You impressed the boss and were promoted to ' + game.job.title + '! Salary: ' + fmtMoney(game, game.job.salary) + '/yr.', logKind: 'good', sound: 'fanfare', promoted: true };
    }
    var text = 'You put in extra hours. Performance is now ' + Math.round(job.performance) + '%.';
    log(game, 'good', text);
    return { ok: true, text: text, logKind: 'good', sound: 'pop' };
  }

  function slackOff(game) {
    if (!game || !game.alive) return { ok: false, text: 'You are not in a state to slack off.', logKind: 'bad', sound: 'error' };
    if (game.records && game.records.inPrison) return { ok: false, text: 'Prison has surprisingly little slack.', logKind: 'bad', sound: 'buzz' };
    if (!game.job || !game.job.employed) return { ok: false, text: 'You need a job before you can slack off at it.', logKind: 'bad', sound: 'buzz' };
    var job = game.job;
    job.performance = clamp(safeNum(job.performance, 50) - randInt(8, 18), 0, 100);
    game.stats.happiness = clamp(safeNum(game.stats.happiness) + 3, 0, 100);
    if ((job.performance < 20 && chance(0.35)) || chance(0.08)) {
      var title = job.title;
      game.job = null;
      game.unemployedSince = game.age;
      game.stats.happiness = clamp(safeNum(game.stats.happiness) - 8, 0, 100);
      var fired = 'Your boss caught you slacking off. You were fired from ' + title + '.';
      log(game, 'bad', fired);
      return { ok: true, text: fired, logKind: 'bad', sound: 'buzz', fired: true };
    }
    var text = 'You perfected the art of looking busy. Performance dropped to ' + Math.round(job.performance) + '%.';
    log(game, 'info', text);
    return { ok: true, text: text, logKind: 'info', sound: 'pop' };
  }

  function askRaise(game) {
    if (!game || !game.alive) return { ok: false, text: 'You are not in a state to negotiate.', logKind: 'bad', sound: 'error' };
    if (game.records && game.records.inPrison) return { ok: false, text: 'The warden is not accepting salary negotiations.', logKind: 'bad', sound: 'buzz' };
    if (!game.job || !game.job.employed) return { ok: false, text: 'You need a job before you can ask for a raise.', logKind: 'bad', sound: 'buzz' };
    var job = game.job;
    var p = 0.25 + safeNum(job.performance) / 250 + Math.min(safeNum(job.yearsAtJob), 10) * 0.02 + (safeNum(game.stats.smarts) - 50) / 400;
    p = clamp(p, 0.05, 0.9);
    if (chance(p)) {
      var pct = 0.04 + rng() * 0.08 + safeNum(job.performance) / 1000;
      var rc = findCareer(job.careerId);
      var rlvl = rc && rc.levels ? (rc.levels[safeNum(job.level)] || rc.levels[rc.levels.length - 1]) : null;
      var rcap = rlvl ? Math.round(safeNum(rlvl.salary) * 1.35) : Infinity;
      job.salary = Math.min(Math.round(safeNum(job.salary) * (1 + pct)), rcap);
      updateBestJob(game);
      var text = 'Your boss approved a raise! Salary is now ' + fmtMoney(game, job.salary) + '/yr.';
      log(game, 'good', text);
      return { ok: true, text: text, logKind: 'good', sound: 'coin', raised: true };
    }
    game.stats.happiness = clamp(safeNum(game.stats.happiness) - 2, 0, 100);
    var no = 'Your boss said "let\'s revisit that next quarter." No raise.';
    log(game, 'bad', no);
    return { ok: true, text: no, logKind: 'bad', sound: 'buzz', raised: false };
  }

  function retire(game) {
    if (!game || !game.alive) return { ok: false, text: 'You are not in a state to retire.', logKind: 'bad', sound: 'error' };
    if (!game.job || !game.job.employed) return { ok: false, text: 'You do not have a job to retire from.', logKind: 'bad', sound: 'buzz' };
    if (safeNum(game.age) < 55) return { ok: false, text: 'You are too young to retire. The grind awaits.', logKind: 'bad', sound: 'buzz' };
    var title = game.job.title;
    game.job = null;
    game.unemployedSince = game.age;
    game.flags.retired = true;
    game.stats.happiness = clamp(safeNum(game.stats.happiness) + 5, 0, 100);
    var text = 'You retired from your job as ' + title + ' at age ' + game.age + '. Every day is Saturday now.';
    log(game, 'good', text);
    return { ok: true, text: text, logKind: 'good', sound: 'chime' };
  }

  /* ----------------------------------------------------------- education -- */

  function enrollUniversity(game) {
    var edu = game.education;
    var smarts = safeNum(game.stats.smarts);
    var pool = [];
    var i, m;
    for (i = 0; i < MAJORS.length; i++) {
      m = MAJORS[i];
      if (m && m.degree === 'university' && safeNum(m.smartsReq) <= smarts + 12) pool.push(m);
    }
    if (!pool.length) {
      var all = [];
      for (i = 0; i < MAJORS.length; i++) if (MAJORS[i] && MAJORS[i].degree === 'university') all.push(MAJORS[i]);
      all.sort(function (a, b) { return safeNum(a.smartsReq) - safeNum(b.smartsReq); });
      if (all.length) pool = [all[0]];
    }
    if (!pool.length) return false;
    var major = pick(pool);
    edu.level = 'university';
    edu.major = major.name;
    edu.gpa = clamp(2.3 + smarts / 108 + rng() * 0.3, 0, 4);
    edu.yearsLeft = 4;
    edu.degreeName = null;
    game.stats.happiness = clamp(safeNum(game.stats.happiness) + 4, 0, 100);
    log(game, 'good', 'You enrolled at university, majoring in ' + major.name + '.');
    return true;
  }

  function enrollAdvanced(game) {
    var edu = game.education;
    var smarts = safeNum(game.stats.smarts);
    var pool = [];
    var i, m;
    for (i = 0; i < MAJORS.length; i++) {
      m = MAJORS[i];
      if (m && (m.degree === 'grad' || m.degree === 'med' || m.degree === 'law') && safeNum(m.smartsReq) <= smarts + 6) pool.push(m);
    }
    if (!pool.length) return false;
    pool.sort(function (a, b) { return safeNum(b.smartsReq) - safeNum(a.smartsReq); });
    var top = pool.slice(0, Math.min(2, pool.length));
    var major = pick(top);
    edu.level = major.degree;
    edu.major = major.name;
    edu.gpa = clamp(2.2 + smarts / 130, 0, 4);
    edu.yearsLeft = major.degree === 'med' ? 4 : major.degree === 'law' ? 3 : 2;
    edu.degreeName = null;
    game.stats.happiness = clamp(safeNum(game.stats.happiness) + 5, 0, 100);
    log(game, 'good', 'You were accepted into ' + major.name + '!');
    return true;
  }

  function progressEducation(game) {
    var edu = game.education;
    var age = safeNum(game.age);
    var enrolledThisYear = false;
    if (age === 6 && edu.level === 'none') {
      edu.level = 'elementary';
      game.stats.smarts = clamp(safeNum(game.stats.smarts) + 2, 0, 100);
      log(game, 'good', 'You started elementary school.');
    } else if (age === 12 && edu.level === 'elementary') {
      edu.level = 'middle';
      game.stats.smarts = clamp(safeNum(game.stats.smarts) + 2, 0, 100);
      log(game, 'good', 'You started middle school.');
    } else if (age === 15 && edu.level === 'middle') {
      edu.level = 'highschool';
      game.stats.smarts = clamp(safeNum(game.stats.smarts) + 2, 0, 100);
      log(game, 'good', 'You started high school.');
    } else if (age === 18 && edu.level === 'highschool' && !edu.degreeName) {
      edu.degreeName = 'High School Diploma';
      game.stats.happiness = clamp(safeNum(game.stats.happiness) + 5, 0, 100);
      log(game, 'good', 'You graduated from high school!');
      if (safeNum(game.stats.smarts) >= 38) {
        enrolledThisYear = enrollUniversity(game);
      } else {
        log(game, 'info', 'You decided to skip college and enter the workforce.');
      }
    }
    if (enrolledThisYear) return;
    if (edu.level === 'university' && safeNum(edu.yearsLeft) > 0) {
      edu.yearsLeft = safeNum(edu.yearsLeft) - 1;
      edu.gpa = clamp(safeNum(edu.gpa, 2.5) + (rng() * 0.36 - 0.12) + (safeNum(game.stats.smarts) - 70) / 400, 0, 4);
      if (edu.yearsLeft <= 0) {
        edu.degreeName = edu.major || 'General Studies';
        edu.gpa = clamp(edu.gpa, 0, 4);
        game.stats.happiness = clamp(safeNum(game.stats.happiness) + 10, 0, 100);
        game.stats.smarts = clamp(safeNum(game.stats.smarts) + 3, 0, 100);
        log(game, 'good', 'You graduated from university with a degree in ' + edu.degreeName + ' (GPA ' + edu.gpa.toFixed(2) + ').');
        if (safeNum(game.stats.smarts) >= 72) enrollAdvanced(game);
      }
    } else if ((edu.level === 'grad' || edu.level === 'med' || edu.level === 'law') && safeNum(edu.yearsLeft) > 0) {
      edu.yearsLeft = safeNum(edu.yearsLeft) - 1;
      edu.gpa = clamp(safeNum(edu.gpa, 3.0) + (rng() * 0.3 - 0.1) + (safeNum(game.stats.smarts) - 75) / 400, 0, 4);
      if (edu.yearsLeft <= 0) {
        edu.degreeName = edu.major || 'Advanced Degree';
        edu.gpa = clamp(edu.gpa, 0, 4);
        game.stats.happiness = clamp(safeNum(game.stats.happiness) + 12, 0, 100);
        game.stats.smarts = clamp(safeNum(game.stats.smarts) + 4, 0, 100);
        game.flags.advancedDegree = true;
        log(game, 'good', 'You graduated from ' + edu.degreeName + '! The diploma is very large.');
      }
    }
  }

  function studyHarder(game) {
    if (!game || !game.alive) return { ok: false, text: 'You are not in a state to study.', logKind: 'bad', sound: 'error' };
    var edu = game.education;
    var age = safeNum(game.age);
    if (game.records && game.records.inPrison) {
      game.stats.smarts = clamp(safeNum(game.stats.smarts) + randInt(1, 3), 0, 100);
      game.stats.happiness = clamp(safeNum(game.stats.happiness) + 1, 0, 100);
      var pt = 'You studied in the prison library. Smarts improved.';
      log(game, 'good', pt);
      return { ok: true, text: pt, logKind: 'good', sound: 'pop' };
    }
    if (age >= 18 && edu.level === 'highschool') {
      if (safeNum(game.stats.smarts) >= 40) {
        if (enrollUniversity(game)) {
          return { ok: true, text: 'You enrolled at university, majoring in ' + edu.major + '.', logKind: 'good', sound: 'chime' };
        }
      }
      game.stats.smarts = clamp(safeNum(game.stats.smarts) + 3, 0, 100);
      var st = 'You studied hard, but college still won\'t call back. Smarts improved.';
      log(game, 'info', st);
      return { ok: true, text: st, logKind: 'info', sound: 'pop' };
    }
    if ((edu.level === 'university' || edu.level === 'grad' || edu.level === 'med' || edu.level === 'law') && safeNum(edu.yearsLeft) > 0) {
      addStat(game, 'smarts', randInt(2, 5));
      edu.gpa = clamp(safeNum(edu.gpa, 3.0) + 0.08 + rng() * 0.05, 0, 4);
      game.stats.happiness = clamp(safeNum(game.stats.happiness) - 1, 0, 100);
      var ut = 'You hit the books. GPA is now ' + edu.gpa.toFixed(2) + '.';
      log(game, 'good', ut);
      return { ok: true, text: ut, logKind: 'good', sound: 'pop' };
    }
    if (age < 18) {
      addStat(game, 'smarts', randInt(2, 4));
      edu.gpa = clamp(safeNum(edu.gpa, 3.0) + 0.03, 0, 4);
      game.stats.happiness = clamp(safeNum(game.stats.happiness) - 1, 0, 100);
      var kt = 'You studied hard. Smarts improved.';
      log(game, 'good', kt);
      return { ok: true, text: kt, logKind: 'good', sound: 'pop' };
    }
    game.stats.smarts = clamp(safeNum(game.stats.smarts) + 1, 0, 100);
    var at = 'You read a textbook for fun. Smarts +1.';
    log(game, 'info', at);
    return { ok: true, text: at, logKind: 'info', sound: 'pop' };
  }

  /* ----------------------------------------------------------- activities -- */

  function fail(text) {
    return { ok: false, text: text, logKind: 'bad', sound: 'error' };
  }

  function gym(game) {
    if (!game || !game.alive) return fail('You are not in a state to work out.');
    if (game.records && game.records.inPrison) return fail('The prison yard has a pull-up bar, but it is always occupied.');
    var cost = activityCost('gym', 25);
    if (safeNum(game.money) < cost) return fail('You need ' + fmtMoney(game, cost) + ' for the gym.');
    game.money = Math.round(safeNum(game.money) - cost);
    addStat(game, 'health', randInt(2, 5));
    addStat(game, 'looks', randInt(0, 2));
    addStat(game, 'happiness', 1);
    game.flags.gymYears = safeNum(game.flags.gymYears) + 1;
    var text = 'You lifted heavy things and felt briefly immortal. Health is now ' + Math.round(game.stats.health) + '%.';
    log(game, 'good', text, -cost);
    return { ok: true, text: text, logKind: 'good', sound: 'pop' };
  }

  function library(game) {
    if (!game || !game.alive) return fail('You are not in a state to read.');
    addStat(game, 'smarts', randInt(1, 4));
    addStat(game, 'happiness', 1);
    game.flags.libraryVisits = safeNum(game.flags.libraryVisits) + 1;
    var text = 'You read books on purpose. Smarts is now ' + Math.round(game.stats.smarts) + '%.';
    log(game, 'good', text);
    return { ok: true, text: text, logKind: 'good', sound: 'pop' };
  }

  function meditate(game) {
    if (!game || !game.alive) return fail('You are not in a state to meditate.');
    addStat(game, 'happiness', randInt(2, 5));
    addStat(game, 'health', 1);
    addStat(game, 'karma', 1);
    var text = 'You cleared your mind (mostly). Inner peace achieved for approximately four minutes.';
    log(game, 'good', text);
    return { ok: true, text: text, logKind: 'good', sound: 'chime' };
  }

  function doctor(game) {
    if (!game || !game.alive) return fail('It is a little late for a doctor.');
    if (game.records && game.records.inPrison) {
      var prisonDoc = 'The prison doctor glanced at you and said "walk it off."';
      log(game, 'info', prisonDoc);
      return { ok: true, text: prisonDoc, logKind: 'info', sound: 'pop' };
    }
    if (safeNum(game.stats.health) >= 98) return fail('You are already in perfect health. The doctor is impressed.');
    var cost = activityCost('doctor', 200);
    if (safeNum(game.money) < cost) return fail('You need ' + fmtMoney(game, cost) + ' to see a doctor.');
    game.money = Math.round(safeNum(game.money) - cost);
    game.stats.health = clamp(safeNum(game.stats.health) + randInt(10, 20), 0, 100);
    var text = 'The doctor patched you up. Health is now ' + Math.round(game.stats.health) + '%.';
    log(game, 'good', text, -cost);
    return { ok: true, text: text, logKind: 'good', sound: 'chime' };
  }

  function surgery(game) {
    if (!game || !game.alive) return fail('You are not in a state for elective surgery.');
    if (game.records && game.records.inPrison) return fail('Prison plastic surgery is not covered by insurance.');
    if (safeNum(game.stats.looks) >= 98) return fail('You already look like a statue. The surgeon refuses.');
    var cost = activityCost('surgery', 8000);
    if (safeNum(game.money) < cost) return fail('Plastic surgery costs ' + fmtMoney(game, cost) + '. You cannot afford that.');
    game.money = Math.round(safeNum(game.money) - cost);
    if (chance(0.12)) {
      game.stats.looks = clamp(safeNum(game.stats.looks) - randInt(3, 8), 0, 100);
      game.stats.health = clamp(safeNum(game.stats.health) - randInt(2, 6), 0, 100);
      var bad = 'The surgery was... a bold interpretation. Looks dropped to ' + Math.round(game.stats.looks) + '%.';
      log(game, 'bad', bad, -cost);
      return { ok: true, text: bad, logKind: 'bad', sound: 'buzz' };
    }
    game.stats.looks = clamp(safeNum(game.stats.looks) + randInt(6, 14), 0, 100);
    game.stats.happiness = clamp(safeNum(game.stats.happiness) + 3, 0, 100);
    var good = 'The surgeon worked miracles. Looks is now ' + Math.round(game.stats.looks) + '%.';
    log(game, 'good', good, -cost);
    return { ok: true, text: good, logKind: 'good', sound: 'chime' };
  }

  function salon(game) {
    if (!game || !game.alive) return fail('You are not in a state for a makeover.');
    var cost = activityCost('salon', 120);
    if (safeNum(game.money) < cost) return fail('You need ' + fmtMoney(game, cost) + ' for the salon.');
    game.money = Math.round(safeNum(game.money) - cost);
    game.stats.looks = clamp(safeNum(game.stats.looks) + randInt(3, 7), 0, 100);
    game.stats.happiness = clamp(safeNum(game.stats.happiness) + 2, 0, 100);
    var text = 'Fresh haircut, new attitude. Looks is now ' + Math.round(game.stats.looks) + '%.';
    log(game, 'good', text, -cost);
    return { ok: true, text: text, logKind: 'good', sound: 'pop' };
  }

  function walk(game) {
    if (!game || !game.alive) return fail('You are not in a state for a walk.');
    addStat(game, 'happiness', randInt(2, 4));
    addStat(game, 'health', 1);
    var text = 'You touched grass, literally. It was fine.';
    log(game, 'good', text);
    return { ok: true, text: text, logKind: 'good', sound: 'pop' };
  }

  function vacation(game) {
    if (!game || !game.alive) return fail('You are not in a state for a vacation.');
    if (game.records && game.records.inPrison) return fail('Your vacation request was denied by the state.');
    var cost = activityCost('vacation', 1500);
    if (safeNum(game.money) < cost) return fail('A vacation costs ' + fmtMoney(game, cost) + '. You cannot afford that.');
    game.money = Math.round(safeNum(game.money) - cost);
    addStat(game, 'happiness', randInt(8, 15));
    addStat(game, 'health', randInt(1, 3));
    var text = 'You went somewhere with a beach. Your out-of-office reply was glorious.';
    log(game, 'good', text, -cost);
    return { ok: true, text: text, logKind: 'good', sound: 'chime' };
  }

  function charity(game) {
    if (!game || !game.alive) return fail('You are not in a state to donate.');
    var cost = activityCost('charity', 500);
    if (safeNum(game.money) < cost) return fail('You need ' + fmtMoney(game, cost) + ' to donate.');
    game.money = Math.round(safeNum(game.money) - cost);
    addStat(game, 'karma', randInt(5, 10));
    addStat(game, 'happiness', 2);
    var text = 'You donated ' + fmtMoney(game, cost) + ' to a good cause. Karma approves.';
    log(game, 'good', text, -cost);
    return { ok: true, text: text, logKind: 'good', sound: 'chime' };
  }

  function lottery(game) {
    if (!game || !game.alive) return fail('You are not in a state to buy lottery tickets.');
    var cost = activityCost('lottery', 20);
    if (safeNum(game.money) < cost) return fail('You need ' + fmtMoney(game, cost) + ' for a lottery ticket.');
    game.money = Math.round(safeNum(game.money) - cost);
    game.flags.lotteryTickets = safeNum(game.flags.lotteryTickets) + 1;
    var roll = rng();
    if (roll < 0.004) {
      var jackpot = randInt(500000, 5000000);
      game.money = Math.round(safeNum(game.money) + jackpot);
      game.flags.bigWin = true;
      var jt = 'JACKPOT! You won ' + fmtMoney(game, jackpot) + '!';
      log(game, 'good', jt, jackpot);
      return { ok: true, text: jt, logKind: 'good', sound: 'fanfare', won: jackpot };
    }
    if (roll < 0.08) {
      var prize = randInt(50, 500);
      game.money = Math.round(safeNum(game.money) + prize);
      var pt = 'You won a small lottery prize: ' + fmtMoney(game, prize) + '.';
      log(game, 'money', pt, prize);
      return { ok: true, text: pt, logKind: 'money', sound: 'coin', won: prize };
    }
    var lt = 'You bought a lottery ticket and won the experience of losing ' + fmtMoney(game, cost) + '.';
    log(game, 'bad', lt, -cost);
    return { ok: true, text: lt, logKind: 'bad', sound: 'buzz', won: 0 };
  }

  function casinoHand(game, betOpt) {
    if (!game || !game.alive) return fail('You are not in a state to gamble.');
    if (game.records && game.records.inPrison) return fail('The prison casino is just a guy named Sal with dice.');
    var bet = Math.round(safeNum(betOpt, activityCost('casino', 100)));
    if (bet < 10) bet = 10;
    if (safeNum(game.money) < bet) return fail('You need ' + fmtMoney(game, bet) + ' to sit at the table.');
    game.money = Math.round(safeNum(game.money) - bet);
    game.flags.casinoVisits = safeNum(game.flags.casinoVisits) + 1;
    var player = randInt(1, 11);
    var dealer = randInt(1, 11);
    if (player > dealer) {
      var payout = bet * 2;
      game.money = Math.round(safeNum(game.money) + payout);
      game.stats.happiness = clamp(safeNum(game.stats.happiness) + 3, 0, 100);
      var wt = 'Blackjack: you drew ' + player + ', dealer had ' + dealer + '. You win ' + fmtMoney(game, bet) + '!';
      log(game, 'good', wt, bet);
      return { ok: true, text: wt, logKind: 'good', sound: 'coin', won: bet, player: player, dealer: dealer };
    }
    if (player === dealer) {
      game.money = Math.round(safeNum(game.money) + bet);
      var pt = 'Push. You drew ' + player + ', dealer had ' + dealer + '. Your bet is returned.';
      log(game, 'info', pt, 0);
      return { ok: true, text: pt, logKind: 'info', sound: 'pop', won: 0, player: player, dealer: dealer };
    }
    var lt = 'You drew ' + player + ', dealer had ' + dealer + '. The house takes your ' + fmtMoney(game, bet) + '.';
    log(game, 'bad', lt, -bet);
    return { ok: true, text: lt, logKind: 'bad', sound: 'buzz', won: -bet, player: player, dealer: dealer };
  }

  function crime(game, crimeId) {
    var c = findCrime(crimeId);
    if (!c) return { ok: false, text: 'Unknown crime.', arrested: false, sentence: 0, logKind: 'bad', sound: 'error' };
    if (!game || !game.alive) return { ok: false, text: 'You are in no position to commit crimes.', arrested: false, sentence: 0, logKind: 'bad', sound: 'error' };
    if (game.records && game.records.inPrison) return { ok: false, text: 'You are already in prison. Bold, but no.', arrested: false, sentence: 0, logKind: 'bad', sound: 'buzz' };
    var age = safeNum(game.age);
    if (age < safeNum(c.minAge, 0)) return { ok: false, text: 'You are too young for that kind of trouble.', arrested: false, sentence: 0, logKind: 'bad', sound: 'buzz' };
    if (age > safeNum(c.maxAge, 200)) return { ok: false, text: 'You are too old for that kind of trouble.', arrested: false, sentence: 0, logKind: 'bad', sound: 'buzz' };
    game.records.crimes = safeNum(game.records.crimes) + 1;
    var successChance = 1 - safeNum(c.risk, 0.5) + (safeNum(game.stats.smarts) - 50) / 600 + (safeNum(game.stats.looks) - 50) / 800;
    successChance = clamp(successChance, 0.05, 0.95);
    var rewards = Array.isArray(c.rewards) ? c.rewards : [0, 0];
    var fines = Array.isArray(c.fine) ? c.fine : [0, 0];
    var jails = Array.isArray(c.jailYears) ? c.jailYears : [0, 0];
    if (chance(successChance)) {
      var reward = randInt(rewards[0], rewards[1]);
      game.money = Math.round(safeNum(game.money) + reward);
      game.stats.happiness = clamp(safeNum(game.stats.happiness) + 4, 0, 100);
      game.stats.karma = clamp(safeNum(game.stats.karma) - 3, -100, 100);
      var text = 'You pulled off ' + c.label + ' and made ' + fmtMoney(game, reward) + '.';
      log(game, 'money', text, reward);
      return { ok: true, text: text, arrested: false, sentence: 0, reward: reward, logKind: 'money', sound: 'cash' };
    }
    var fine = randInt(fines[0], fines[1]);
    game.money = Math.round(safeNum(game.money) - fine);
    game.records.arrests = safeNum(game.records.arrests) + 1;
    game.stats.happiness = clamp(safeNum(game.stats.happiness) - 12, 0, 100);
    game.stats.karma = clamp(safeNum(game.stats.karma) - 4, -100, 100);
    var sentence = randInt(jails[0], jails[1]);
    if (sentence > 0) {
      game.records.inPrison = true;
      game.records.jailYearsLeft = Math.max(safeNum(game.records.jailYearsLeft), sentence);
      if (safeNum(jails[1]) >= 2 || safeNum(rewards[1]) >= 10000) {
        game.records.felonies = safeNum(game.records.felonies) + 1;
      }
      if (game.job) {
        game.job = null;
        game.unemployedSince = game.age;
      }
      var bt = 'You were caught for ' + c.label + ', fined ' + fmtMoney(game, fine) + ', and sentenced to ' + sentence + ' year(s) in prison.';
      log(game, 'bad', bt, -fine);
      return { ok: true, text: bt, arrested: true, sentence: sentence, fine: fine, logKind: 'bad', sound: 'buzz' };
    }
    var wt = 'You were caught for ' + c.label + ' and fined ' + fmtMoney(game, fine) + ', but walked with a warning.';
    log(game, 'bad', wt, -fine);
    return { ok: true, text: wt, arrested: true, sentence: 0, fine: fine, logKind: 'bad', sound: 'buzz' };
  }

  /* -------------------------------------------------------- relationships -- */

  function relationshipActions(game, relId, action) {
    if (!game || !game.alive) return { ok: false, text: 'You are not in a state for relationships.', bondDelta: 0, logKind: 'bad', sound: 'error' };
    var rel = findRel(game, relId);
    if (!rel) return { ok: false, text: 'Nobody by that name.', bondDelta: 0, logKind: 'bad', sound: 'error' };
    if (!rel.alive) return { ok: false, text: rel.name + ' is no longer with us.', bondDelta: 0, logKind: 'bad', sound: 'error' };
    var act = String(action || '').toLowerCase();
    if (act === 'spend-time' || act === 'time' || act === 'visit') act = 'spend';
    if (act === 'argument') act = 'argue';
    var before = clamp(safeNum(rel.bond), 0, 100);
    var delta = 0;
    var text = '';
    var kind = 'good';
    var sound = 'pop';
    if (act === 'spend') {
      delta = randInt(4, 9) + (rel.rel === 'pet' ? 2 : 0);
      rel.bond = clamp(before + delta, 0, 100);
      game.stats.happiness = clamp(safeNum(game.stats.happiness) + 2, 0, 100);
      text = 'You spent time with ' + rel.name + '. Bond +' + (rel.bond - before) + '.';
    } else if (act === 'compliment') {
      delta = randInt(3, 7);
      rel.bond = clamp(before + delta, 0, 100);
      game.stats.happiness = clamp(safeNum(game.stats.happiness) + 1, 0, 100);
      text = 'You complimented ' + rel.name + '. They seemed pleased. Bond +' + (rel.bond - before) + '.';
    } else if (act === 'gift') {
      var cost = 50;
      if (safeNum(game.money) < cost) return { ok: false, text: 'You need ' + fmtMoney(game, cost) + ' to buy a gift.', bondDelta: 0, logKind: 'bad', sound: 'error' };
      game.money = Math.round(safeNum(game.money) - cost);
      delta = randInt(8, 15);
      rel.bond = clamp(before + delta, 0, 100);
      game.stats.happiness = clamp(safeNum(game.stats.happiness) + 2, 0, 100);
      text = 'You bought ' + rel.name + ' a gift. Bond +' + (rel.bond - before) + '.';
      sound = 'coin';
    } else if (act === 'argue') {
      delta = -randInt(8, 16);
      rel.bond = clamp(before + delta, 0, 100);
      game.stats.happiness = clamp(safeNum(game.stats.happiness) - 2, 0, 100);
      game.stats.karma = clamp(safeNum(game.stats.karma) - 1, -100, 100);
      text = 'You argued with ' + rel.name + '. Bond ' + (rel.bond - before) + '.';
      kind = 'bad';
      sound = 'buzz';
    } else {
      return { ok: false, text: 'Unknown relationship action.', bondDelta: 0, logKind: 'bad', sound: 'error' };
    }
    var actual = rel.bond - before;
    log(game, kind, text, act === 'gift' ? -50 : undefined);
    return { ok: true, text: text, bondDelta: actual, logKind: kind, sound: sound };
  }

  function adoptPet(game, petType) {
    if (!game || !game.alive) return { ok: false, text: 'You are not in a state to adopt a pet.', logKind: 'bad', sound: 'error' };
    if (game.records && game.records.inPrison) return { ok: false, text: 'Prison doesn\'t allow pets. Probably.', logKind: 'bad', sound: 'buzz' };
    if (safeNum(game.age) < 5) return { ok: false, text: 'You are too young to adopt a pet.', logKind: 'bad', sound: 'buzz' };
    var pet = findPet(petType);
    if (!pet) return { ok: false, text: 'That pet is not available.', logKind: 'bad', sound: 'error' };
    var cost = safeNum(pet.cost, 100);
    if (safeNum(game.money) < cost) return { ok: false, text: 'A ' + pet.type + ' costs ' + fmtMoney(game, cost) + '. You cannot afford that.', logKind: 'bad', sound: 'error' };
    game.money = Math.round(safeNum(game.money) - cost);
    var pname = pick(PET_NAMES) || 'Biscuit';
    addRelationship(game, {
      name: pname, rel: 'pet', petType: pet.type, gender: 'unknown',
      age: 0, bond: 75, alive: true, emoji: pet.emoji || '🐾', lifespan: safeNum(pet.lifespan, 12)
    });
    game.stats.happiness = clamp(safeNum(game.stats.happiness) + 6, 0, 100);
    var text = 'You adopted a ' + pet.type + ' named ' + pname + '!';
    log(game, 'good', text, -cost);
    return { ok: true, text: text, logKind: 'good', sound: 'chime' };
  }

  function propose(game, relId) {
    if (!game || !game.alive) return { ok: false, text: 'You are not in a state to propose.', bondDelta: 0, logKind: 'bad', sound: 'error' };
    var rel = findRel(game, relId);
    if (!rel) return { ok: false, text: 'Nobody by that name.', bondDelta: 0, logKind: 'bad', sound: 'error' };
    if (!rel.alive) return { ok: false, text: rel.name + ' is no longer with us.', bondDelta: 0, logKind: 'bad', sound: 'error' };
    if (rel.rel !== 'partner') return { ok: false, text: 'You can only propose to a partner.', bondDelta: 0, logKind: 'bad', sound: 'buzz' };
    if (safeNum(game.age) < 18) return { ok: false, text: 'You are too young to get married.', bondDelta: 0, logKind: 'bad', sound: 'buzz' };
    var before = clamp(safeNum(rel.bond), 0, 100);
    var p = clamp(0.15 + before / 120, 0.05, 0.95);
    if (chance(p)) {
      rel.rel = 'spouse';
      game.partnerId = rel.id;
      rel.bond = clamp(before + 5, 0, 100);
      game.stats.happiness = clamp(safeNum(game.stats.happiness) + 10, 0, 100);
      var yes = 'You proposed to ' + rel.name + ' and they said YES!';
      log(game, 'good', yes);
      return { ok: true, accepted: true, text: yes, bondDelta: rel.bond - before, logKind: 'good', sound: 'fanfare' };
    }
    rel.bond = clamp(before - 10, 0, 100);
    game.stats.happiness = clamp(safeNum(game.stats.happiness) - 8, 0, 100);
    var no = rel.name + ' said no. The ring is now a very expensive paperweight.';
    log(game, 'bad', no);
    return { ok: true, accepted: false, text: no, bondDelta: rel.bond - before, logKind: 'bad', sound: 'buzz' };
  }

  function breakup(game, relId) {
    if (!game || !game.alive) return { ok: false, text: 'You are not in a state for a breakup.', bondDelta: 0, logKind: 'bad', sound: 'error' };
    var rel = findRel(game, relId);
    if (!rel) return { ok: false, text: 'Nobody by that name.', bondDelta: 0, logKind: 'bad', sound: 'error' };
    if (rel.rel !== 'partner' && rel.rel !== 'spouse') return { ok: false, text: 'You can only break up with a partner.', bondDelta: 0, logKind: 'bad', sound: 'buzz' };
    var bond = clamp(safeNum(rel.bond), 0, 100);
    game.relationships = game.relationships.filter(function (r) { return r !== rel; });
    if (game.partnerId === rel.id) game.partnerId = null;
    game.stats.happiness = clamp(safeNum(game.stats.happiness) - 8, 0, 100);
    var text = 'You broke up with ' + rel.name + '.';
    log(game, 'bad', text);
    return { ok: true, text: text, bondDelta: -bond, logKind: 'bad', sound: 'buzz' };
  }

  /* --------------------------------------------------------------- assets -- */

  function buyHouse(game, houseId) {
    if (!game || !game.alive) return { ok: false, text: 'You are not in a state to buy property.', logKind: 'bad', sound: 'error' };
    if (game.records && game.records.inPrison) return { ok: false, text: 'You cannot tour houses from prison.', logKind: 'bad', sound: 'buzz' };
    var def = findHouse(houseId);
    if (!def) return { ok: false, text: 'That property is not on the market.', logKind: 'bad', sound: 'error' };
    var price = safeNum(def.price);
    var house = {
      id: def.id, label: def.label, price: price, value: price,
      mortgage: 0, mortgageLeft: 0, condition: 100, yearsOwned: 0,
      emoji: def.emoji || '🏠', propertyTax: safeNum(def.propertyTax),
      upkeepRate: safeNum(def.upkeepRate, 0.02), resaleBase: safeNum(def.resaleBase, 1)
    };
    if (safeNum(game.money) >= price) {
      game.money = Math.round(safeNum(game.money) - price);
      game.assets.houses.push(house);
      var text = 'You bought ' + def.label + ' for ' + fmtMoney(game, price) + '!';
      log(game, 'money', text, -price);
      return { ok: true, text: text, logKind: 'money', sound: 'cash' };
    }
    var down = Math.round(price * 0.2);
    if (safeNum(game.money) >= down) {
      var mortgage = price - down;
      game.money = Math.round(safeNum(game.money) - down);
      house.mortgage = mortgage;
      house.mortgageLeft = 15;
      game.assets.houses.push(house);
      var mt = 'You bought ' + def.label + ' with a ' + fmtMoney(game, mortgage) + ' mortgage (' + fmtMoney(game, down) + ' down).';
      log(game, 'money', mt, -down);
      return { ok: true, text: mt, logKind: 'money', sound: 'cash' };
    }
    return { ok: false, text: 'You need at least ' + fmtMoney(game, down) + ' for a down payment on ' + def.label + '.', logKind: 'bad', sound: 'error' };
  }

  function sellHouse(game, index) {
    if (!game || !game.alive) return { ok: false, text: 'You are not in a state to sell property.', logKind: 'bad', sound: 'error' };
    var houses = game.assets && game.assets.houses;
    var i = Math.floor(Number(index));
    if (!Array.isArray(houses) || !isFinite(i) || i < 0 || i >= houses.length) return { ok: false, text: 'You do not own that property.', logKind: 'bad', sound: 'error' };
    var h = houses[i];
    var def = findHouse(h.id);
    var resaleBase = h.resaleBase !== undefined ? safeNum(h.resaleBase, 1) : (def ? safeNum(def.resaleBase, 1) : 1);
    var cond = clamp(safeNum(h.condition, 100), 0, 100);
    var proceeds = Math.round(safeNum(h.value, safeNum(h.price)) * resaleBase * (0.7 + 0.3 * cond / 100) - safeNum(h.mortgage));
    game.money = Math.round(safeNum(game.money) + proceeds);
    houses.splice(i, 1);
    var text = 'You sold ' + h.label + ' for ' + fmtMoney(game, proceeds) + '.';
    log(game, 'money', text, proceeds);
    return { ok: true, text: text, logKind: 'money', sound: 'cash', amount: proceeds };
  }

  function buyCar(game, carId) {
    if (!game || !game.alive) return { ok: false, text: 'You are not in a state to buy a car.', logKind: 'bad', sound: 'error' };
    if (game.records && game.records.inPrison) return { ok: false, text: 'The dealership does not deliver to prison.', logKind: 'bad', sound: 'buzz' };
    var def = findCar(carId);
    if (!def) return { ok: false, text: 'That vehicle is not for sale.', logKind: 'bad', sound: 'error' };
    var price = safeNum(def.price);
    if (safeNum(game.money) < price) return { ok: false, text: def.label + ' costs ' + fmtMoney(game, price) + '. You cannot afford it.', logKind: 'bad', sound: 'error' };
    game.money = Math.round(safeNum(game.money) - price);
    game.assets.cars.push({
      id: def.id, label: def.label, price: price, value: price,
      condition: 100, yearsOwned: 0, emoji: def.emoji || '🚗',
      conditionDecay: safeNum(def.conditionDecay, 2), resaleBase: safeNum(def.resaleBase, 0.6), tier: def.tier || 'normal'
    });
    var text = 'You bought a ' + def.label + ' for ' + fmtMoney(game, price) + '!';
    log(game, 'money', text, -price);
    return { ok: true, text: text, logKind: 'money', sound: 'cash' };
  }

  function sellCar(game, index) {
    if (!game || !game.alive) return { ok: false, text: 'You are not in a state to sell a car.', logKind: 'bad', sound: 'error' };
    var cars = game.assets && game.assets.cars;
    var i = Math.floor(Number(index));
    if (!Array.isArray(cars) || !isFinite(i) || i < 0 || i >= cars.length) return { ok: false, text: 'You do not own that vehicle.', logKind: 'bad', sound: 'error' };
    var c = cars[i];
    var def = findCar(c.id);
    var resaleBase = c.resaleBase !== undefined ? safeNum(c.resaleBase, 0.6) : (def ? safeNum(def.resaleBase, 0.6) : 0.6);
    var cond = clamp(safeNum(c.condition, 100), 0, 100);
    var sale = Math.round(safeNum(c.value, safeNum(c.price)) * resaleBase * (0.5 + 0.5 * cond / 100));
    game.money = Math.round(safeNum(game.money) + sale);
    cars.splice(i, 1);
    var text = 'You sold your ' + c.label + ' for ' + fmtMoney(game, sale) + '.';
    log(game, 'money', text, sale);
    return { ok: true, text: text, logKind: 'money', sound: 'cash', amount: sale };
  }

  function invest(game, kind, amount) {
    if (!game || !game.alive) return { ok: false, text: 'You are not in a state to invest.', logKind: 'bad', sound: 'error' };
    if (kind !== 'stocks' && kind !== 'crypto' && kind !== 'savings') return { ok: false, text: 'Unknown investment type.', logKind: 'bad', sound: 'error' };
    var amt = Math.round(Number(amount));
    if (!isFinite(amt) || amt <= 0) return { ok: false, text: 'Enter a valid amount to invest.', logKind: 'bad', sound: 'error' };
    if (safeNum(game.money) < amt) return { ok: false, text: 'You do not have ' + fmtMoney(game, amt) + ' to invest.', logKind: 'bad', sound: 'error' };
    if (!game.assets || typeof game.assets !== 'object') game.assets = { houses: [], cars: [], investments: { stocks: 0, crypto: 0, savings: 0 } };
    if (!game.assets.investments || typeof game.assets.investments !== 'object') game.assets.investments = { stocks: 0, crypto: 0, savings: 0 };
    game.money = Math.round(safeNum(game.money) - amt);
    game.assets.investments[kind] = safeNum(game.assets.investments[kind]) + amt;
    var label = kind === 'stocks' ? 'stocks' : kind === 'crypto' ? 'crypto' : 'savings';
    var text = 'You invested ' + fmtMoney(game, amt) + ' in ' + label + '.';
    log(game, 'money', text, -amt);
    return { ok: true, text: text, logKind: 'money', sound: 'coin' };
  }

  function withdraw(game, kind, amount) {
    if (!game || !game.alive) return { ok: false, text: 'You are not in a state to sell investments.', logKind: 'bad', sound: 'error' };
    if (kind !== 'stocks' && kind !== 'crypto' && kind !== 'savings') return { ok: false, text: 'Unknown investment type.', logKind: 'bad', sound: 'error' };
    if (!game.assets || !game.assets.investments) return { ok: false, text: 'You have no investments to sell.', logKind: 'bad', sound: 'error' };
    var label = kind === 'stocks' ? 'stocks' : kind === 'crypto' ? 'crypto' : 'savings';
    var verb = kind === 'savings' ? 'withdraw' : 'sell';
    var holding = safeNum(game.assets.investments[kind]);
    if (holding <= 0) return { ok: false, text: 'You have nothing in ' + label + ' to ' + verb + '.', logKind: 'bad', sound: 'error' };
    var amt = Math.round(Number(amount));
    if (!isFinite(amt) || amt <= 0) return { ok: false, text: 'Enter a valid amount to ' + verb + '.', logKind: 'bad', sound: 'error' };
    if (amt > holding) return { ok: false, text: 'You only have ' + fmtMoney(game, holding) + ' in ' + label + '.', logKind: 'bad', sound: 'error' };
    if (amt >= holding - 1) {
      amt = Math.round(holding);
      game.assets.investments[kind] = 0;
    } else {
      game.assets.investments[kind] = holding - amt;
    }
    game.money = Math.round(safeNum(game.money) + amt);
    var text = kind === 'savings'
      ? 'You withdrew ' + fmtMoney(game, amt) + ' from savings.'
      : 'You sold ' + fmtMoney(game, amt) + ' of ' + label + '.';
    log(game, 'money', text, amt);
    return { ok: true, text: text, logKind: 'money', sound: 'cash', amount: amt };
  }

  /* -------------------------------------------------------- aging helpers -- */

  function progressJob(game) {
    if (!game.job || !game.job.employed) return;
    var job = game.job;
    job.yearsAtJob = safeNum(job.yearsAtJob) + 1;
    var perfDelta = randInt(-2, 5) +
      Math.round((safeNum(game.stats.smarts) - 50) / 25) +
      (safeNum(game.stats.happiness) > 70 ? 2 : safeNum(game.stats.happiness) < 35 ? -3 : 0);
    job.performance = clamp(safeNum(job.performance, 50) + perfDelta, 0, 100);
    var c = findCareer(job.careerId);
    if (c) {
      if (tryPromote(game)) {
        game.stats.happiness = clamp(safeNum(game.stats.happiness) + 6, 0, 100);
      } else {
        var lvlDef = c.levels[safeNum(job.level)] || c.levels[c.levels.length - 1];
        var lvlSalary = safeNum(lvlDef && lvlDef.salary, safeNum(job.salary));
        var raisePct = Math.min(0.025, safeNum(c.raises, 0.03) * 0.35 * (0.4 + job.performance / 100));
        job.salary = Math.min(Math.round(safeNum(job.salary) * (1 + raisePct)), Math.round(lvlSalary * 1.35));
        updateBestJob(game);
      }
    }
    if (job.performance < 12 && chance(0.35)) {
      var title = job.title;
      game.job = null;
      game.unemployedSince = game.age;
      game.stats.happiness = clamp(safeNum(game.stats.happiness) - 10, 0, 100);
      log(game, 'bad', 'You were fired from your job as ' + title + '. HR used the word "restructuring."');
      return;
    }
    if (safeNum(game.age) >= 72 && chance(0.3)) {
      var t2 = job.title;
      game.job = null;
      game.unemployedSince = game.age;
      game.flags.retired = true;
      game.stats.happiness = clamp(safeNum(game.stats.happiness) + 4, 0, 100);
      log(game, 'good', 'You retired from your job as ' + t2 + ' at age ' + game.age + '. Every day is Saturday now.');
    }
  }

  function progressAssets(game) {
    var inv = game.assets.investments;
    var sb = safeNum(inv.stocks);
    var cb = safeNum(inv.crypto);
    var savb = safeNum(inv.savings);
    if (sb > 0) inv.stocks = Math.max(0, Math.round(sb * (1 + (rng() * 0.28 - 0.08))));
    if (cb > 0) {
      var newC = Math.max(0, Math.round(cb * (1 + (rng() * 1.0 - 0.4))));
      inv.crypto = newC;
      var pct = Math.round(((newC - cb) / cb) * 100);
      if (Math.abs(pct) >= 25) {
        log(game, pct >= 0 ? 'money' : 'bad', 'Your crypto portfolio ' + (pct >= 0 ? 'surged' : 'crashed') + ' ' + Math.abs(pct) + '%.', newC - cb);
      }
    }
    if (savb > 0) inv.savings = Math.max(0, Math.round(savb * 1.025));
    var houses = game.assets.houses;
    for (var i = 0; i < houses.length; i++) {
      var h = houses[i];
      h.yearsOwned = safeNum(h.yearsOwned) + 1;
      h.condition = clamp(safeNum(h.condition, 100) - randInt(1, 3), 20, 100);
      var hv = safeNum(h.value, safeNum(h.price));
      h.value = Math.max(Math.round(safeNum(h.price) * 0.5), Math.round(hv * (1 + (0.01 + rng() * 0.05))));
    }
    var cars = game.assets.cars;
    for (var j = cars.length - 1; j >= 0; j--) {
      var c = cars[j];
      c.yearsOwned = safeNum(c.yearsOwned) + 1;
      c.condition = clamp(safeNum(c.condition, 100) - safeNum(c.conditionDecay, 2), 0, 100);
      var cv = safeNum(c.value, safeNum(c.price));
      c.value = Math.max(Math.round(safeNum(c.price) * 0.05), Math.round(cv * (1 - (0.08 + rng() * 0.06))));
      if (c.condition <= 0) {
        cars.splice(j, 1);
        game.money = Math.round(safeNum(game.money) + 100);
        log(game, 'bad', 'Your ' + c.label + ' finally gave up. A scrapyard paid you ' + fmtMoney(game, 100) + '.', 100);
      }
    }
  }

  function applyFinances(game) {
    var fin = annualFinances(game);
    game.money = Math.round(safeNum(game.money) + fin.net);
    if (fin.income > 0) {
      if (!Array.isArray(game.history.incomes)) game.history.incomes = [];
      game.history.incomes.push(fin.income);
      if (game.history.incomes.length > 100) game.history.incomes.shift();
    }
    var houses = game.assets.houses;
    for (var i = 0; i < houses.length; i++) {
      var h = houses[i];
      if (safeNum(h.mortgageLeft) > 0 && safeNum(h.mortgage) > 0) {
        var principal = safeNum(h.mortgage) / safeNum(h.mortgageLeft);
        h.mortgage = Math.max(0, Math.round(safeNum(h.mortgage) - principal));
        h.mortgageLeft = Math.max(0, safeNum(h.mortgageLeft) - 1);
        if (h.mortgageLeft <= 0) {
          h.mortgage = 0;
          h.mortgageLeft = 0;
          log(game, 'good', 'You paid off the mortgage on your ' + h.label + '!');
        }
      }
    }
    if (fin.income === 0 && fin.tax === 0 && fin.living === 0 && fin.mortgages === 0 && fin.upkeep === 0 && fin.net === 0) return fin;
    var parts = [];
    parts.push('income ' + fmtMoney(game, fin.income));
    parts.push('tax ' + fmtMoney(game, fin.tax));
    parts.push('living ' + fmtMoney(game, fin.living));
    if (fin.mortgages) parts.push('mortgage ' + fmtMoney(game, fin.mortgages));
    if (fin.upkeep) parts.push('upkeep ' + fmtMoney(game, fin.upkeep));
    var netStr = (fin.net >= 0 ? '+' : '') + fmtMoney(game, fin.net);
    log(game, 'money', 'Finances: ' + parts.join(', ') + ' → net ' + netStr + '.', fin.net);
    return fin;
  }

  function progressRelationships(game) {
    var rels = game.relationships;
    var i, r;
    for (i = 0; i < rels.length; i++) {
      r = rels[i];
      if (!r || !r.alive) continue;
      r.age = safeNum(r.age) + 1;
    }
    var partnerDied = false;
    for (i = 0; i < rels.length; i++) {
      r = rels[i];
      if (!r || !r.alive) continue;
      if (r.rel === 'pet') {
        var life = safeNum(r.lifespan, 12);
        if (safeNum(r.age) > life) {
          r.alive = false;
          game.stats.happiness = clamp(safeNum(game.stats.happiness) - 8, 0, 100);
          log(game, 'bad', 'Your ' + (r.petType || 'pet') + ', ' + r.name + ', passed away at age ' + r.age + '.');
        }
        continue;
      }
      if (r.rel === 'mother' || r.rel === 'father' || r.rel === 'brother' || r.rel === 'sister') {
        var pAge = safeNum(r.age);
        if (pAge >= 68) {
          var p = (pAge - 68) * 0.03 + 0.01;
          if (chance(p)) {
            r.alive = false;
            game.stats.happiness = clamp(safeNum(game.stats.happiness) - 12, 0, 100);
            log(game, 'bad', 'Your ' + relWord(r.rel) + ', ' + r.name + ', passed away at age ' + pAge + '.');
          }
        }
      } else if (r.rel === 'partner' || r.rel === 'spouse') {
        var bond = clamp(safeNum(r.bond), 0, 100);
        r.bond = clamp(bond + randInt(-2, 2), 0, 100);
        var pa = safeNum(r.age);
        if (pa >= 68) {
          var pp = (pa - 68) * 0.03 + 0.01;
          if (chance(pp)) {
            r.alive = false;
            game.partnerId = null;
            partnerDied = true;
            game.stats.happiness = clamp(safeNum(game.stats.happiness) - 20, 0, 100);
            log(game, 'bad', 'Your ' + (r.rel === 'spouse' ? 'spouse' : 'partner') + ', ' + r.name + ', passed away at age ' + pa + '.');
          }
        } else if (r.bond < 12 && chance(0.25)) {
          r._remove = true;
          game.partnerId = null;
          game.stats.happiness = clamp(safeNum(game.stats.happiness) - 8, 0, 100);
          log(game, 'bad', 'You and ' + r.name + ' broke up. It was mutual, according to you.');
        }
      }
    }
    for (i = rels.length - 1; i >= 0; i--) {
      if (rels[i] && rels[i]._remove) {
        delete rels[i]._remove;
        rels.splice(i, 1);
      }
    }
    var hasPartner = false;
    for (i = 0; i < rels.length; i++) {
      if (rels[i] && rels[i].alive && (rels[i].rel === 'partner' || rels[i].rel === 'spouse')) { hasPartner = true; break; }
    }
    if (!hasPartner && !partnerDied && safeNum(game.age) >= 18 && safeNum(game.age) <= 70 && chance(0.12)) {
      var pg = chance(0.5) ? 'male' : 'female';
      var pname = randomPersonName(game, pg, false);
      var pr = addRelationship(game, {
        name: pname, rel: 'partner', gender: pg,
        age: clamp(safeNum(game.age) + randInt(-4, 4), 18, 90),
        bond: randInt(55, 75), alive: true
      });
      game.partnerId = pr.id;
      game.stats.happiness = clamp(safeNum(game.stats.happiness) + 5, 0, 100);
      log(game, 'good', 'You started dating ' + pname + '. They laughed at your joke, which is a good sign.');
    }
    var partner = null;
    for (i = 0; i < rels.length; i++) {
      if (rels[i] && rels[i].alive && (rels[i].rel === 'partner' || rels[i].rel === 'spouse')) { partner = rels[i]; break; }
    }
    if (partner && safeNum(game.age) >= 20 && safeNum(game.age) <= 48 && game.children.length < 4 && chance(0.10)) {
      var cg = chance(0.5) ? 'male' : 'female';
      var cname = randomPersonName(game, cg, true);
      var child = addRelationship(game, { name: cname, rel: 'child', gender: cg, age: 0, bond: 85, alive: true });
      game.children.push(child.id);
      game.stats.happiness = clamp(safeNum(game.stats.happiness) + 8, 0, 100);
      log(game, 'good', 'You had a baby ' + (cg === 'male' ? 'boy' : 'girl') + ', ' + cname + '! Sleep is now a rumor.');
    }
  }

  function driftStats(game) {
    var s = game.stats;
    var age = safeNum(game.age);
    if (age > 40) s.health = clamp(s.health - (0.12 + (age - 40) * 0.018), 0, 100);
    else if (age < 45 && s.health < 85) s.health = clamp(s.health + 1.2, 0, 100);
    if (age > 35) s.looks = clamp(s.looks - (0.25 + (age - 35) * 0.018), 0, 100);
    if (age > 45) s.smarts = clamp(s.smarts - 0.15, 0, 100);
    s.happiness = clamp(s.happiness + (55 - s.happiness) * 0.04, 0, 100);
    s.smarts = clamp(s.smarts, 0, 100);
    s.health = clamp(s.health, 0, 100);
    s.looks = clamp(s.looks, 0, 100);
    s.karma = clamp(s.karma, -100, 100);
  }

  /* ---------------------------------------------------------------- death -- */

  function deathProbability(game) {
    var age = safeNum(game.age);
    var health = clamp(safeNum(game.stats && game.stats.health, 100), 0, 100);
    if (health <= 0) return 1;
    if (age >= 120) return 1;
    var p;
    if (age < 1) p = 0.001;
    else if (age < 18) p = 0.0004;
    else if (age < 40) p = 0.0008;
    else if (age < 65) p = 0.002 + (age - 40) * 0.001;
    else if (age < 85) p = 0.015 + (age - 65) * 0.0045;
    else if (age < 100) p = 0.1 + (age - 85) * 0.016;
    else p = 0.38 + (age - 100) * 0.025;
    if (health < 20) p += 0.08;
    else if (health < 40) p += 0.02;
    else if (health < 60) p += 0.004;
    return clamp(p, 0, 1);
  }

  var YOUNG_CAUSES = [
    'A freak yodeling accident',
    'A sudden encounter with a falling piano',
    'A rogue shopping cart',
    'Unexplained disappearance of luck',
    'Misadventure involving a ladder',
    'A very persistent hiccup'
  ];

  function pickCause(game) {
    var age = safeNum(game.age);
    var health = safeNum(game.stats && game.stats.health, 100);
    if (age >= 95) return 'Old age (and a lifetime of opinions)';
    if (health < 25) return 'Long-standing health problems';
    var pool = CAUSES;
    if (age < 18) pool = YOUNG_CAUSES;
    else if (age < 45) {
      pool = [];
      for (var i = 0; i < CAUSES.length; i++) if (CAUSES[i] !== 'Old age') pool.push(CAUSES[i]);
    }
    var idx = Math.floor(hash01(safeNum(game.seed, 1) >>> 0, age >>> 0, 7) * pool.length) % pool.length;
    return pool[idx];
  }

  function deathCheck(game) {
    if (!game || typeof game !== 'object') return null;
    if (!game.alive) return { cause: game.causeOfDeath || 'Unknown' };
    var p = deathProbability(game);
    if (p >= 1) return { cause: pickCause(game) };
    var roll = hash01(safeNum(game.seed, 1) >>> 0, safeNum(game.age) >>> 0, 1);
    if (roll < p) return { cause: pickCause(game) };
    return null;
  }

  function earnRibbons(game) {
    var out = [];
    if (!Array.isArray(RIBBONS)) return out;
    for (var i = 0; i < RIBBONS.length; i++) {
      var r = RIBBONS[i];
      if (!r) continue;
      var ok = false;
      try { ok = typeof r.check === 'function' ? !!r.check(game) : false; } catch (e) { ok = false; }
      if (ok) out.push({ id: r.id, name: r.name, emoji: r.emoji, desc: r.desc });
    }
    if (!out.length) {
      for (var j = 0; j < RIBBONS.length; j++) {
        if (RIBBONS[j] && RIBBONS[j].id === 'mediocre') {
          out.push({ id: 'mediocre', name: RIBBONS[j].name, emoji: RIBBONS[j].emoji, desc: RIBBONS[j].desc });
          break;
        }
      }
    }
    return out;
  }

  function killPlayer(game, cause) {
    if (!game || typeof game !== 'object') return cause || 'Unknown';
    if (!game.alive) return game.causeOfDeath || cause || 'Unknown';
    game.alive = false;
    game.causeOfDeath = cause || 'Unknown causes';
    game.stats.happiness = clamp(safeNum(game.stats.happiness), 0, 100);
    game.stats.health = clamp(safeNum(game.stats.health), 0, 100);
    game.stats.smarts = clamp(safeNum(game.stats.smarts), 0, 100);
    game.stats.looks = clamp(safeNum(game.stats.looks), 0, 100);
    game.stats.karma = clamp(safeNum(game.stats.karma), -100, 100);
    log(game, 'death', 'You died at age ' + game.age + '. Cause: ' + game.causeOfDeath + '.');
    var earned = earnRibbons(game);
    game.ribbons = earned;
    game.records.ribbons = earned.map(function (r) { return r.id; });
    return game.causeOfDeath;
  }

  function epitaph(game) {
    var ids = {};
    var list = (game && Array.isArray(game.ribbons) && game.ribbons.length) ? game.ribbons : earnRibbons(game);
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].id) ids[list[i].id] = true;
    var lines = [
      ['loaded', 'Knew the price of everything and left it all to the cat.'],
      ['rich', 'Comfortable in life, mildly haunted by taxes.'],
      ['jailbird', 'Had plenty of time to think. Did not use it.'],
      ['scandalous', 'Famous for fifteen minutes, remembered for the screenshots.'],
      ['beloved', 'Loved loudly, borrowed money quietly.'],
      ['academic', 'Would like to thank the dean, the loans, and caffeine.'],
      ['genius', 'Solved several problems nobody had.'],
      ['famous', 'Famous for fifteen minutes, remembered for the screenshots.'],
      ['athlete', 'Could still do a push-up. Mentioned it often.'],
      ['fertile', 'Built a dynasty, lost control of the group chat.'],
      ['gambler', 'The house always wins. You kept the lights on.'],
      ['dropout', 'School of hard knocks, graduated with honors.'],
      ['unlucky', 'If it weren\'t for bad luck, no luck at all.'],
      ['mediocre', 'Came. Saw. Shrugged.']
    ];
    for (var j = 0; j < lines.length; j++) if (ids[lines[j][0]]) return lines[j][1];
    return 'Gone, but the group chat will keep the receipts.';
  }

  /* ---------------------------------------------------------------- aging -- */

  function ageUp(game) {
    if (!game || typeof game !== 'object') return { died: true, cause: 'Nothingness', events: [] };
    if (!game.alive) return { died: true, cause: game.causeOfDeath || 'Unknown', events: [] };
    normalizeGame(game);
    game.age = safeNum(game.age) + 1;
    log(game, 'age', 'Age: ' + game.age + ' years');

    var inPrison = !!(game.records && game.records.inPrison);
    if (inPrison) {
      game.records.jailYearsLeft = Math.max(0, safeNum(game.records.jailYearsLeft) - 1);
      if (game.records.jailYearsLeft <= 0) {
        game.records.inPrison = false;
        game.stats.happiness = clamp(safeNum(game.stats.happiness) + 5, 0, 100);
        log(game, 'good', 'You were released from prison. Try to enjoy the sunlight responsibly.');
      } else {
        log(game, 'info', 'Another year behind bars. ' + game.records.jailYearsLeft + ' year(s) left.');
      }
    } else {
      progressEducation(game);
      progressJob(game);
    }

    progressAssets(game);
    applyFinances(game);
    progressRelationships(game);
    driftStats(game);

    var dc = deathCheck(game);
    if (dc) {
      killPlayer(game, dc.cause);
      return { died: true, cause: dc.cause, events: [] };
    }

    var events = [];
    if (!inPrison) {
      if (chance(0.72)) {
        var e1 = rollEvent(game);
        if (e1) {
          events.push(e1);
          if (chance(0.28)) {
            var e2 = rollEvent(game, null, e1.eventId);
            if (e2) events.push(e2);
          }
        }
      }
    }
    return { died: false, events: events };
  }

  /* ---------------------------------------------------------- persistence -- */

  function serialize(game) {
    if (!game || typeof game !== 'object') return '';
    var copy = {};
    for (var k in game) {
      if (Object.prototype.hasOwnProperty.call(game, k)) copy[k] = game[k];
    }
    copy._rngState = _rngState >>> 0;
    copy.version = game.version || 1;
    return JSON.stringify(copy);
  }

  function deserialize(str) {
    if (typeof str !== 'string' || !str) return null;
    var obj;
    try { obj = JSON.parse(str); } catch (e) { return null; }
    if (!obj || typeof obj !== 'object') return null;
    var g = normalizeGame(obj);
    if (!g) return null;
    if (typeof obj._rngState === 'number' && isFinite(obj._rngState)) _rngState = obj._rngState >>> 0;
    else _rngState = (g.seed >>> 0) || 1;
    delete g._rngState;
    return g;
  }

  /* ---------------------------------------------------------------- export -- */

  window.BitSim.engine = {
    NAMES: NAMES,
    PLACES: PLACES,
    MAJORS: MAJORS,
    RIBBONS: RIBBONS,
    EVENTS: EVENTS,
    CAREERS: CAREERS,
    HOUSES: HOUSES,
    CARS: CARS,
    CRIMES: CRIMES,
    PETS: PETS,
    ACTIVITIES: ACTIVITIES,
    CURRENCY: CURRENCY,
    saveSlots: SAVE_SLOTS,

    newGame: newGame,
    rng: rng,
    randInt: randInt,
    pick: pick,
    chance: chance,
    log: log,

    ageUp: ageUp,
    rollEvent: rollEvent,
    applyChoice: applyChoice,

    netWorth: netWorth,
    annualFinances: annualFinances,
    currency: currency,
    fmtMoney: fmtMoney,

    careerOffers: careerOffers,
    applyForJob: applyForJob,
    workHarder: workHarder,
    studyHarder: studyHarder,
    askRaise: askRaise,
    slackOff: slackOff,
    retire: retire,

    gym: gym,
    library: library,
    meditate: meditate,
    doctor: doctor,
    surgery: surgery,
    salon: salon,
    walk: walk,
    vacation: vacation,
    charity: charity,
    lottery: lottery,
    casinoHand: casinoHand,
    crime: crime,

    relationshipActions: relationshipActions,
    adoptPet: adoptPet,
    propose: propose,
    breakup: breakup,

    buyHouse: buyHouse,
    sellHouse: sellHouse,
    buyCar: buyCar,
    sellCar: sellCar,
    invest: invest,
    withdraw: withdraw,

    deathCheck: deathCheck,
    earnRibbons: earnRibbons,
    epitaph: epitaph,

    serialize: serialize,
    deserialize: deserialize
  };
})();
