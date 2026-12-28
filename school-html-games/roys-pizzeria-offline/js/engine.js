/* =========================================================================
   Roy's Pizzeria Offline  —  js/engine.js
   Game state, customer flow, order generation, and the four grading
   algorithms (order patience, toppings, bake, cut).  No DOM here.
   ========================================================================= */
(function () {
  'use strict';
  var P = (window.Pizzeria = window.Pizzeria || {});
  var D = P.data;
  var E = (P.engine = {});

  /* ------------------------------------------------------------- helpers */
  function qOf(t) {            // topping -> quadrant 0..3 from local coords
    var x = t.x, y = t.y;
    if (y < 0) return x < 0 ? 0 : 1;
    return x < 0 ? 2 : 3;
  }
  E.qOf = qOf;

  var REGION_MASK = {
    all: [0, 1, 2, 3], left: [0, 2], right: [1, 3], top: [0, 1], bottom: [2, 3],
    q0: [0], q1: [1], q2: [2], q3: [3]
  };
  E.REGION_MASK = REGION_MASK;

  E.regionMask = function (r) { return REGION_MASK[r] || REGION_MASK.all; };

  /* --------------------------------------------------------------- state */
  var S = (E.state = {
    save: null,
    day: 1,
    plan: null,
    phase: 'title',       // title | shift | shop | report
    paused: false,
    boss: false,
    elapsed: 0,
    nextArrival: 0,
    queue: [],            // { at: seconds, customer }
    lobby: [],            // { customer, patience, max, mood, seat }
    tickets: [],          // every ticket made today (pinned = state ordered..cutting)
    oven: [null, null, null, null],  // { ticket, cook, max, done, taken }
    served: [],
    ticketSeq: 0,
    stats: null,
    spawnTimer: 0,
    lastDing: {},
    alarmFired: {}
  });
  E.S = S;

  /* ------------------------------------------------------------- pub/sub */
  var subs = {};
  E.on = function (evt, fn) { (subs[evt] = subs[evt] || []).push(fn); };
  E.emit = function (evt, arg) {
    var list = subs[evt];
    if (!list) return;
    for (var i = 0; i < list.length; i++) {
      try { list[i](arg); } catch (e) { if (window.console) console.warn(e); }
    }
  };

  /* ------------------------------------------------------------- upgrade */
  E.ulen = function (id) {
    var u = S.save && S.save.upgrades ? S.save.upgrades[id] | 0 : 0;
    return Math.max(0, Math.min(u, 3));
  };
  E.ueffect = function (id) {
    var item = D.upgradeById(id);
    var lvl = E.ulen(id);
    return item && item.levels[lvl - 1] ? item.levels[lvl - 1] : 0;
  };

  /* ----------------------------------------------------------- new shift */
  E.startShift = function (day) {
    S.day = day;
    S.plan = D.dayPlan(day);
    S.phase = 'shift';
    S.paused = false;
    S.elapsed = 0;
    S.queue = [];
    S.lobby = [];
    S.tickets = [];
    S.oven = [null, null, null, null];
    S.served = [];
    S.ticketSeq = 0;
    S.spawnTimer = 0;
    S.alarmFired = {};
    S.stats = { served: 0, tips: 0, xp: 0, stars: 0, sumScore: 0, best: 0 };

    /* unlocked topping pool for this day */
    var pool = D.toppings.filter(function (t) { return t.unlock <= day; });
    S.pool = pool;

    /* build today's customer schedule ------------------------------------ */
    var n = S.plan.customers;
    var order = D.shuffle(D.customers);
    var start = 2.5;
    var gap = Math.max(5.0, 15 - day * 0.5);
    for (var i = 0; i < n; i++) {
      S.queue.push({ at: start + i * gap + D.rand(-0.6, 0.9), customer: order[i % order.length] });
    }
    /* closer critic at the end — arrives after the last normal customer */
    var critic = D.critics[(day - 1) % D.critics.length];
    S.queue.push({ at: start + n * gap + 2.5, customer: critic, critic: true });

    S.nextArrival = S.queue.length ? S.queue[0].at : 0;
    E.emit('shiftStart', S);
  };

  /* -------------------------------------------------------- arrival flow */
  var LOBBY_SEATS = 3;

  function arrive() {
    var c = S.queue.shift();
    if (!c) return;
    if (S.lobby.length >= LOBBY_SEATS) {         // no seat: they wait outside
      S.queue.unshift({ at: S.elapsed + 1.5, customer: c.customer, critic: c.critic });
      return;
    }
    var patience = 30 + S.day * 1.1;
    patience *= 1 + E.ueffect('lobby');
    if (c.customer.critic) patience *= 1.15;
    S.lobby.push({
      customer: c.customer,
      patience: patience,
      max: patience,
      seat: S.lobby.length,
      mood: 'happy',
      critic: !!c.critic,
      at: S.elapsed
    });
    S.nextArrival = S.queue.length ? S.queue[0].at : Infinity;
    E.emit('arrive', c.customer);
  }

  /* ------------------------------------------------------------ take order */
  E.takeOrder = function (idx) {
    var seat = S.lobby[idx];
    if (!seat) return null;
    S.lobby.splice(idx, 1);
    var t = makeTicket(seat.customer, seat);
    S.tickets.push(t);
    seat.takenFrac = Math.max(0, seat.patience / seat.max);
    t.preFrac = seat.takenFrac;
    t.state = 'ordered';
    t.pinned = true;
    E.emit('ticket', t);
    E.emit('ticketPinned', t);
    return t;
  };

  /* ---------------------------------------------------------- order recipe */
  function makeTicket(customer, seat) {
    S.ticketSeq++;
    var pool = S.pool;
    var day = S.day;
    var difficulty = Math.min(1, (day - 1) / 9);

    /* topping count: 1 at day 1 up to 4-5 later */
    var maxT = 1 + Math.floor(difficulty * 3.4) + (customer.critic ? 1 : 0);
    var nT = D.randint(1, Math.max(1, maxT));
    nT = Math.min(nT, pool.length);

    var chosen = D.shuffle(pool).slice(0, nT);
    var recipe = chosen.map(function (tp) {
      /* region: day1..3 always whole; later halves/quarters appear */
      var region = 'all';
      if (day >= 3) {
        var r = Math.random();
        if (day >= 5 && r < 0.28) region = D.pick(['q0', 'q1', 'q2', 'q3']);
        else if (r < 0.62) region = D.pick(['left', 'right', 'top', 'bottom']);
      }
      var mask = REGION_MASK[region];
      var per = region === 'all' ? 0.55 : 0.32;
      var count = Math.max(2, Math.round(mask.length * D.rand(4.2, 6.0) * per / (mask.length / 2)));
      if (region === 'all') count = D.randint(8, 10);
      else if (mask.length === 2) count = D.randint(4, 6);
      else count = D.randint(2, 3);
      return { id: tp.id, region: region, mask: mask, count: count };
    });

    var bake = D.pick(D.bakeTargets);
    var cuts = day < 3 ? 4 : (day < 6 ? D.pick([4, 6]) : D.pick([4, 6, 8]));
    var baseCook = S.plan.ovenTime * (1 + 0.9);   /* full bake window */
    var maxCook = baseCook * (1 - E.ueffect('oven'));

    var pre = 30 + day * 1.1;
    pre *= 1 + E.ueffect('lobby');
    pre *= 0.92;   /* order patience a touch tighter than eating patience */

    var post = (34 + day * 1.4) * (1 + E.ueffect('lobby'));

    return {
      num: S.ticketSeq,
      id: '#' + ('000' + S.ticketSeq).slice(-3),
      customer: customer,
      recipe: recipe,
      bake: bake.id,
      bakeAngle: bake.angle,
      bakeName: bake.name,
      cuts: cuts,
      maxCook: maxCook,
      prePatienceMax: pre,
      prePatience: pre,
      preFrac: 1,
      postPatienceMax: post,
      postPatience: post,
      postFrac: 1,
      state: 'ordered',       /* ordered -> building -> oven -> cutting -> served */
      pinned: true,
      slot: -1,
      pizza: null,
      critic: customer.critic || (seat && seat.critic) || false
    };
  }

  /* ------------------------------------------------------------- pizzas  */
  E.buildPizza = function (ticket) {
    if (!ticket) return null;
    var p = { toppings: [], cuts: [], cook: 0, max: ticket.maxCook, baked: false, burnt: false, ticket: ticket };
    ticket.pizza = p;
    if (ticket.state === 'ordered') ticket.state = 'building';
    return p;
  };

  /* ------------------------------------------------------------- the oven */
  E.putInOven = function (slot, ticket) {
    if (!ticket || !ticket.pizza) return false;
    if (S.oven[slot]) return false;
    S.oven[slot] = { ticket: ticket, cook: ticket.pizza.cook || 0, max: ticket.maxCook, done: false, burnt: false, pinged: false };
    ticket.state = 'oven';
    ticket.slot = slot;
    E.emit('ovenPut', { slot: slot, ticket: ticket });
    return true;
  };

  E.takeFromOven = function (slot) {
    var o = S.oven[slot];
    if (!o) return null;
    S.oven[slot] = null;
    o.ticket.state = 'cutting';
    o.ticket.pizza.cook = o.cook;
    o.ticket.pizza.cookFrac = o.cook / o.max;
    o.ticket.pizza.baked = true;
    E.emit('ovenTake', { slot: slot, ticket: o.ticket });
    return o.ticket;
  };

  E.freeSlot = function () {
    for (var i = 0; i < 4; i++) if (!S.oven[i]) return i;
    return -1;
  };

  /* --------------------------------------------------------------- serving */
  E.gradeTicket = function (ticket) {
    var p = ticket.pizza || { toppings: [], cuts: [], cook: 0 };
    var topping = gradeToppings(p.toppings, ticket.recipe);
    var bake = gradeBake(p.cook, ticket.maxCook, ticket.bakeAngle);
    var cut = gradeCut(p.cuts || [], ticket.cuts, E.ulen('sharp'));
    var order = gradeOrder(ticket);
    var total = topping * 0.40 + bake * 0.25 + cut * 0.20 + order * 0.15;
    if (ticket.critic) total = total * 0.94;    /* critics dock you a little */
    return {
      topping: Math.round(topping * 10) / 10,
      bake: Math.round(bake * 10) / 10,
      cut: Math.round(cut * 10) / 10,
      order: Math.round(order * 10) / 10,
      total: Math.round(total * 10) / 10
    };
  };

  E.serve = function (ticket) {
    if (!ticket || ticket.state === 'served') return null;
    var g = E.gradeTicket(ticket);
    ticket.state = 'served';
    ticket.pinned = false;
    ticket.grade = g;

    var payout = 1.6 + g.total * 0.055;              /* base pay scale */
    payout *= ticket.customer.tip;
    if (ticket.critic) payout *= 1.5;
    if (g.total < 55) payout *= 0.5;
    payout = Math.round(payout * 100) / 100;

    var stars = g.total >= 92 ? 3 : g.total >= 80 ? 2 : g.total >= 65 ? 1 : 0;
    var xp = Math.round(g.total * 0.9 + payout * 1.2);

    S.stats.served++;
    S.stats.tips += payout;
    S.stats.xp += xp;
    S.stats.stars += stars;
    S.stats.sumScore += g.total;
    S.stats.best = Math.max(S.stats.best, g.total);
    S.served.push({ ticket: ticket, grade: g, payout: payout });
    S.save.tips = Math.round((S.save.tips + payout) * 100) / 100;
    S.save.xp += xp;
    S.save.stars += stars;
    S.save.best.score = Math.max(S.save.best.score, Math.round(g.total));
    D.save(S.save);

    var result = { ticket: ticket, grade: g, payout: payout, stars: stars, xp: xp };
    E.emit('served', result);
    return result;
  };

  /* ============================ GRADERS ================================ */

  /* ---- 1. Topping placement: type + count + quadrant + symmetry --------- */
  function gradeToppings(placed, recipe) {
    placed = placed || [];
    if (!recipe || !recipe.length) return 0;
    var need = 0, got = 0, evenParts = 0, evenCount = 0;
    var matchedIds = {};

    for (var i = 0; i < recipe.length; i++) {
      var it = recipe[i], mask = it.mask;
      need += it.count;
      matchedIds[it.id] = true;

      var inRegion = [], allOfType = [];
      for (var j = 0; j < placed.length; j++) {
        if (placed[j].id !== it.id) continue;
        allOfType.push(placed[j]);
        if (mask.indexOf(qOf(placed[j])) >= 0) inRegion.push(placed[j]);
      }
      var pass = Math.min(inRegion.length, it.count);
      got += pass;

      /* count credit, rounded to the nearest whole topping ------------- */
      var cScore = 1 - Math.min(1, Math.abs(inRegion.length - it.count) / Math.max(2, it.count));

      /* distribution across the region's quadrants --------------------- */
      var perQ = [0, 0, 0, 0], totalQ = 0;
      for (var k = 0; k < inRegion.length; k++) { perQ[qOf(inRegion[k])]++; totalQ++; }
      var ideal = totalQ / mask.length, dev = 0;
      for (var m = 0; m < mask.length; m++) dev += Math.abs(perQ[mask[m]] - ideal);
      var evenScore = totalQ ? 1 - Math.min(1, dev / (2 * Math.max(1, ideal * mask.length))) : 0;

      /* radial spread: a pile at the centre looks wrong ------------------ */
      var radSpread = 1;
      if (inRegion.length > 1) {
        var meanR = 0;
        for (var n = 0; n < inRegion.length; n++) {
          var t = inRegion[n];
          meanR += Math.sqrt(t.x * t.x + t.y * t.y);
        }
        meanR /= inRegion.length;
        radSpread = 1 - Math.min(1, Math.abs(meanR - 0.56) / 0.62);
      }

      var part = cScore * (0.55 + 0.25 * evenScore + 0.20 * radSpread);
      evenParts += part * it.count;
      evenCount += it.count;
    }

    /* wrong-type or wrong-quadrant stowaways --------------------------- */
    var extra = 0;
    for (var x = 0; x < placed.length; x++) {
      var t2 = placed[x], ok = false;
      for (var r = 0; r < recipe.length; r++) {
        if (recipe[r].id === t2.id && recipe[r].mask.indexOf(qOf(t2)) >= 0) { ok = true; break; }
      }
      if (!ok) extra++;
    }

    var base = evenCount ? evenParts / evenCount : 0;
    var penalty = Math.min(0.55, (extra / Math.max(4, need)) * 1.25);

    /* completely missing toppings hurt hard --------------------------- */
    var coverage = need ? got / need : 1;
    var score = (base * 0.72 + coverage * 0.28) - penalty;
    if (!placed.length) return 0;
    return Math.max(0, Math.min(100, score * 100));
  }
  E.gradeToppings = gradeToppings;

  /* ---- 2. Bake: how close the cook time is to the dial target ---------- */
  function gradeBake(cook, max, targetAngle) {
    if (!mix_ok(cook, max)) return 0;
    var frac = cook / max;
    if (frac > 1.0) {                       /* charcoal */
      var burn = Math.min(1, (frac - 1) / 0.22);
      return Math.max(0, (1 - burn) * 45);
    }
    var err = Math.abs(frac - targetAngle);
    if (err <= 0.045) return 100;
    if (err <= 0.095) return 100 - ((err - 0.045) / 0.05) * 12;
    var s = 88 - ((err - 0.095) / 0.14) * 60;
    if (frac < 0.12) s = Math.min(s, 12);   /* raw dough */
    return Math.max(0, Math.min(100, s));
  }
  function mix_ok(a, b) { return typeof a === 'number' && typeof b === 'number' && b > 0 && a >= 0; }
  E.gradeBake = gradeBake;

  /* ---- 3. Cut: slice count + lines through the centre at even angles --- */
  function gradeCut(lines, wantSlices, sharpLvl) {
    if (!lines || !lines.length) return 0;
    var wantLines = wantSlices / 2;
    var tolAng = 0.34, tolOff = sharpLvl ? 0.24 : 0.17;

    var ideal = [];
    for (var i = 0; i < wantLines; i++) ideal.push((i * Math.PI) / wantLines);

    var sums = 0;
    for (var l = 0; l < lines.length; l++) {
      var ln = lines[l];
      var dx = ln.x2 - ln.x1, dy = ln.y2 - ln.y1;
      var len = Math.sqrt(dx * dx + dy * dy) || 1e-6;
      var ang = Math.atan2(dy, dx);
      ang = ((ang % Math.PI) + Math.PI) % Math.PI;
      /* perpendicular distance from the pizza centre to the line */
      var off = Math.abs(ln.x1 * dy - ln.y1 * dx) / len;

      var bestAng = 1;
      for (var k = 0; k < ideal.length; k++) {
        var d = Math.abs(ang - ideal[k]);
        d = Math.min(d, Math.PI - d);
        var sc = 1 - d / tolAng;
        if (sc > bestAng - 1) { if (sc > bestAng) bestAng = sc; }
      }
      var angScore = Math.max(0, bestAng);
      var offScore = Math.max(0, 1 - off / tolOff);
      /* reach: the line should actually cross the pizza */
      var reach = Math.min(1, len / 0.9);
      sums += (angScore * 0.5 + offScore * 0.32 + reach * 0.18);
    }

    var lineScore = sums / Math.max(1, lines.length);
    var countScore = 1 - Math.min(1, Math.abs(lines.length - wantLines) / Math.max(1, wantLines));
    return Math.max(0, Math.min(100, (lineScore * 0.72 + countScore * 0.28) * 100));
  }
  E.gradeCut = gradeCut;

  /* ---- 4. Order: greeting speed and food wait ------------------------- */
  function gradeOrder(ticket) {
    var pre = Math.max(0, Math.min(1, ticket.preFrac != null ? ticket.preFrac : 1));
    var post = Math.max(0, Math.min(1, ticket.postFrac != null ? ticket.postFrac : 1));
    var preScore = pre * 100;
    var postScore = post * 100;
    return preScore * 0.35 + postScore * 0.65;
  }
  E.gradeOrder = gradeOrder;

  /* ============================== TICK  ================================ */
  E.tick = function (dt) {
    if (S.phase !== 'shift' || S.paused || S.boss) return;
    S.elapsed += dt;

    /* arrivals ------------------------------------------------------- */
    while (S.queue.length && S.queue[0].at <= S.elapsed) {
      arrive();
      if (S.lobby.length >= LOBBY_SEATS) break;
    }

    /* lobby patience ------------------------------------------------- */
    for (var i = S.lobby.length - 1; i >= 0; i--) {
      var g = S.lobby[i];
      g.patience -= dt;
      g.mood = g.patience / g.max < 0.25 ? 'angry' : g.patience / g.max < 0.55 ? 'meh' : 'happy';
      if (g.patience <= 0) {
        S.lobby.splice(i, 1);
        S.stats.lost = (S.stats.lost || 0) + 1;
        E.emit('walkout', g.customer);
      }
    }

    /* pinned tickets patience --------------------------------------- */
    for (var t = 0; t < S.tickets.length; t++) {
      var tk = S.tickets[t];
      if (tk.state === 'served' || !tk.pinned) continue;
      if (tk.state === 'ordered') {
        tk.prePatience -= dt; tk.preFrac = Math.max(0, tk.prePatience / tk.prePatienceMax);
      } else {
        tk.postPatience -= dt; tk.postFrac = Math.max(0, tk.postPatience / tk.postPatienceMax);
      }
      if (tk.postFrac <= 0) {
        tk.state = 'served'; tk.pinned = false; tk.abandoned = true;
        S.stats.lost = (S.stats.lost || 0) + 1;
        E.emit('walkout', tk.customer);
      }
    }

    /* oven ----------------------------------------------------------- */
    var rate = 1;
    for (var s = 0; s < 4; s++) {
      var o = S.oven[s];
      if (!o) continue;
      o.cook += dt * rate;
      o.frac = o.cook / o.max;
      var target = o.ticket.bakeAngle;
      if (!o.pinged && o.frac >= target - 0.02) {
        o.pinged = true;
        E.emit('ovenReady', { slot: s, oven: o });
      }
      if (o.frac >= 1.35) {                      /* leave it too long */
        o.burnt = true;
        E.emit('ovenBurnt', { slot: s, oven: o });
      }
    }

    /* day over? ------------------------------------------------------ */
    if (!S.queue.length && !S.lobby.length && !S.tickets.some(function (x) { return x.pinned; })) {
      var anyInOven = S.oven.some(function (x) { return !!x; });
      if (!anyInOven) {
        S.phase = 'report';
        E.emit('dayEnd', S.stats);
      }
    }
  };

  /* ---------------------------------------------------------- new day     */
  E.nextDay = function () {
    S.save.day = Math.min(D.MAX_DAY, S.day + 1);
    D.save(S.save);
    return S.save.day;
  };

  /* ---------------------------------------------------------- shop logic  */
  E.buy = function (id) {
    var up = D.upgradeById(id);
    if (!up) return { ok: false, why: 'unknown' };
    var lvl = E.ulen(id);
    if (lvl >= up.costs.length) return { ok: false, why: 'maxed' };
    var cost = up.costs[lvl];
    if (S.save.tips < cost) return { ok: false, why: 'poor', cost: cost };
    S.save.tips = Math.round((S.save.tips - cost) * 100) / 100;
    S.save.upgrades[id] = lvl + 1;
    D.save(S.save);
    E.emit('purchase', { id: id, level: lvl + 1, cost: cost });
    return { ok: true, cost: cost, level: lvl + 1 };
  };

  E.upgradeCost = function (id) {
    var up = D.upgradeById(id);
    var lvl = E.ulen(id);
    if (!up || lvl >= up.costs.length) return null;
    return up.costs[lvl];
  };

  /* -------------------------------------------------------------- reset   */
  E.hardReset = function () {
    D.wipe();
    S.save = D.freshSave();
    S.phase = 'title';
  };
})();
