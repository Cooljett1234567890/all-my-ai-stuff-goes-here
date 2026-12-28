/* =========================================================================
   Roy's Pizzeria Offline  —  js/data.js
   Static content: toppings, customers, tickets helpers, upgrades, ranks.
   Exposed on window.Pizzeria (no ES modules — works over file://).
   ========================================================================= */
(function () {
  'use strict';
  var P = (window.Pizzeria = window.Pizzeria || {});
  var D = (P.data = {});

  /* ---------------------------------------------------------------- days  */
  D.MAX_DAY = 12;

  /* Extra customers per day (deterministic curve, weekday-ish wobble).   */
  D.dayPlan = function (day) {
    var base = [4, 5, 6, 7, 7, 8, 9, 9, 10, 10, 11, 12];
    var n = base[Math.min(day - 1, base.length - 1)] || 4;
    return { customers: n, orderTime: Math.max(11, 19 - day * 0.6), ovenTime: Math.max(4.4, 8.2 - day * 0.28) };
  };

  /* ------------------------------------------------------------ toppings  */
  /* every: spacing of the "ideal" placement ring layout used by the judge  */
  D.toppings = [
    { id: 'pepperoni', name: 'Pepperoni',    color: '#d7263d', edge: '#8d1226', r: 7.0,  unlock: 1,  icon: 'circle' },
    { id: 'sausage',   name: 'Sausage',      color: '#9c5c31', edge: '#5e3419', r: 6.2,  unlock: 1,  icon: 'blob'   },
    { id: 'mushroom',  name: 'Mushrooms',    color: '#e3d6c3', edge: '#a89173', r: 6.0,  unlock: 2,  icon: 'shroom' },
    { id: 'onion',     name: 'Onions',       color: '#b58ad8', edge: '#7d55a3', r: 5.4,  unlock: 3,  icon: 'ring'   },
    { id: 'olive',     name: 'Olives',       color: '#2f2f3a', edge: '#0e0e14', r: 5.0,  unlock: 4,  icon: 'ring'   },
    { id: 'pepper',    name: 'Green Peppers',color: '#3fae4a', edge: '#1f7029', r: 5.6,  unlock: 5,  icon: 'strip'  },
    { id: 'bacon',     name: 'Bacon',        color: '#c0392b', edge: '#7b1f14', r: 5.2,  unlock: 6,  icon: 'strip'  },
    { id: 'pineapple', name: 'Pineapple',    color: '#f2c14e', edge: '#c08f1d', r: 5.4,  unlock: 7,  icon: 'chunk'  },
    { id: 'spinach',   name: 'Spinach',      color: '#2f7d32', edge: '#17471a', r: 6.4,  unlock: 8,  icon: 'blob'   },
    { id: 'jalapeno',  name: 'Jalapeños',    color: '#4caf50', edge: '#226c26', r: 4.8,  unlock: 9,  icon: 'ring'   },
    { id: 'ham',       name: 'Ham',          color: '#f0a4a4', edge: '#b86a6a', r: 6.0,  unlock: 10, icon: 'chunk'  }
  ];

  D.toppingById = function (id) {
    for (var i = 0; i < D.toppings.length; i++) if (D.toppings[i].id === id) return D.toppings[i];
    return null;
  };

  /* ------------------------------------------------------------ quadrants */
  /* Q0 = top-left, Q1 = top-right, Q2 = bottom-left, Q3 = bottom-right.     */
  D.QUAD_NAME = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

  /* --------------------------------------------------------- bake targets */
  D.bakeTargets = [
    { id: 'light',     name: 'Light',      angle: 0.25 },
    { id: 'regular',   name: 'Regular',    angle: 0.50 },
    { id: 'well',      name: 'Well Done',  angle: 0.75 }
  ];
  D.bakeById = function (id) {
    for (var i = 0; i < D.bakeTargets.length; i++) if (D.bakeTargets[i].id === id) return D.bakeTargets[i];
    return D.bakeTargets[1];
  };

  /* -------------------------------------------------------- cut patterns */
  D.cutPatterns = [4, 6, 8];

  /* ------------------------------------------------------------ customers */
  /* av: hair colour, hat = 'cap'|'chef'|'none'|'bun'|'beanie', skin, shirt, */
  /* acc = 'glasses'|'none'|'shades', kind = 'normal'|'critic'.             */
  D.customers = [
    { id: 'roy',     name: 'Roy',          av: { skin: '#f6c8a0', hair: '#e0b84a', hat: 'cap',    shirt: '#3fa7d6', acc: 'none'   }, pick: 1.00, tip: 1.00 },
    { id: 'joy',     name: 'Joy',          av: { skin: '#f0b98d', hair: '#a33b2a', hat: 'bun',    shirt: '#e86f9a', acc: 'none'   }, pick: 1.00, tip: 1.05 },
    { id: 'sarge',   name: 'Sarge',        av: { skin: '#c98d63', hair: '#6d6d6d', hat: 'cap',    shirt: '#5b7f3d', acc: 'none'   }, pick: 1.05, tip: 1.00 },
    { id: 'penny',   name: 'Penny',        av: { skin: '#f8d3b5', hair: '#f2d24b', hat: 'none',   shirt: '#f0a93b', acc: 'glasses'}, pick: 1.02, tip: 1.10 },
    { id: 'chuck',   name: 'Chuck',        av: { skin: '#e8b48a', hair: '#3b2b1f', hat: 'beanie', shirt: '#c0392b', acc: 'none'   }, pick: 1.00, tip: 1.00 },
    { id: 'wally',   name: 'Wally',        av: { skin: '#f2c6a0', hair: '#d8d8d8', hat: 'none',   shirt: '#7f8c8d', acc: 'glasses'}, pick: 1.08, tip: 1.02 },
    { id: 'tippa',   name: 'Tippa',        av: { skin: '#8d5a3b', hair: '#241811', hat: 'bun',    shirt: '#8e44ad', acc: 'none'   }, pick: 1.00, tip: 1.15 },
    { id: 'maggie',  name: 'Maggie',       av: { skin: '#f6c8a0', hair: '#b5452f', hat: 'none',   shirt: '#2ecc71', acc: 'none'   }, pick: 1.03, tip: 1.05 },
    { id: 'kingsley',name: 'Kingsley',     av: { skin: '#e8b48a', hair: '#20242b', hat: 'none',   shirt: '#34495e', acc: 'shades' }, pick: 1.00, tip: 1.20 },
    { id: 'carlo',   name: 'Carlo',        av: { skin: '#dda074', hair: '#4a3a2a', hat: 'chef',   shirt: '#ecf0f1', acc: 'none'   }, pick: 1.04, tip: 1.10 },
    { id: 'scooter', name: 'Scooter',      av: { skin: '#f6c8a0', hair: '#e07b39', hat: 'cap',    shirt: '#16a085', acc: 'none'   }, pick: 0.97, tip: 0.95 },
    { id: 'prudence',name: 'Prudence',     av: { skin: '#f8d3b5', hair: '#6b4f8a', hat: 'bun',    shirt: '#d2649a', acc: 'glasses'}, pick: 1.10, tip: 1.10 },
    { id: 'bigp',    name: 'Big P',        av: { skin: '#8d5a3b', hair: '#111111', hat: 'beanie', shirt: '#e67e22', acc: 'shades' }, pick: 1.00, tip: 1.25 },
    { id: 'lena',    name: 'Lena',         av: { skin: '#f2c6a0', hair: '#c0392b', hat: 'none',   shirt: '#3498db', acc: 'none'   }, pick: 1.01, tip: 1.05 },
    { id: 'hugo',    name: 'Hugo',         av: { skin: '#e8b48a', hair: '#8b6b3f', hat: 'cap',    shirt: '#9b59b6', acc: 'none'   }, pick: 1.02, tip: 1.00 },
    { id: 'nina',    name: 'Nina',         av: { skin: '#f6c8a0', hair: '#2c3e50', hat: 'none',   shirt: '#e74c3c', acc: 'glasses'}, pick: 1.05, tip: 1.08 },
    { id: 'olaf',    name: 'Olaf',         av: { skin: '#f8d3b5', hair: '#d0d0d0', hat: 'beanie', shirt: '#1abc9c', acc: 'none'   }, pick: 1.03, tip: 1.00 },
    { id: 'rosa',    name: 'Rosa',         av: { skin: '#b97a52', hair: '#1a1a1a', hat: 'bun',    shirt: '#ff7675', acc: 'none'   }, pick: 1.02, tip: 1.12 },
    { id: 'trent',   name: 'Trent',        av: { skin: '#f6c8a0', hair: '#c9a227', hat: 'cap',    shirt: '#6c5ce7', acc: 'shades' }, pick: 1.00, tip: 1.05 },
    { id: 'mabel',   name: 'Mabel',        av: { skin: '#f0b98d', hair: '#d8d8d8', hat: 'bun',    shirt: '#fd79a8', acc: 'glasses'}, pick: 1.12, tip: 1.05 },
    { id: 'dex',     name: 'Dex',          av: { skin: '#8d5a3b', hair: '#20242b', hat: 'none',   shirt: '#00b894', acc: 'none'   }, pick: 1.01, tip: 1.00 },
    { id: 'suki',    name: 'Suki',         av: { skin: '#f8d3b5', hair: '#7b1fa2', hat: 'none',   shirt: '#fdcb6e', acc: 'none'   }, pick: 1.04, tip: 1.10 },
    { id: 'bruno',   name: 'Bruno',        av: { skin: '#dda074', hair: '#3b2b1f', hat: 'chef',   shirt: '#dfe6e9', acc: 'none'   }, pick: 1.06, tip: 1.12 },
    { id: 'kiki',    name: 'Kiki',         av: { skin: '#f6c8a0', hair: '#ff5e7e', hat: 'none',   shirt: '#55efc4', acc: 'shades' }, pick: 0.99, tip: 1.06 },
    { id: 'vince',   name: 'Vince',        av: { skin: '#c98d63', hair: '#6d4c41', hat: 'cap',    shirt: '#b2bec3', acc: 'none'   }, pick: 1.00, tip: 1.02 },
    { id: 'opal',    name: 'Opal',         av: { skin: '#f8d3b5', hair: '#4dd0e1', hat: 'bun',    shirt: '#5c6bc0', acc: 'glasses'}, pick: 1.07, tip: 1.10 },
    { id: 'gustav',  name: 'Gustav',       av: { skin: '#e8b48a', hair: '#111111', hat: 'none',   shirt: '#2d3436', acc: 'none'   }, pick: 1.05, tip: 1.18 },
    { id: 'wanda',   name: 'Wanda',        av: { skin: '#f0b98d', hair: '#e84393', hat: 'chef',   shirt: '#ffffff', acc: 'none'   }, pick: 1.03, tip: 1.08 }
  ];

  /* Closers — arrive last each day and grade mercilessly. 25% harsher.  */
  D.critics = [
    { id: 'critic_jojo', name: 'Jojo the Critic', av: { skin: '#f6c8a0', hair: '#111', hat: 'cap',    shirt: '#8e44ad', acc: 'shades' }, pick: 1.25, tip: 1.45, critic: true },
    { id: 'critic_rex',  name: 'Rex Ravioli',     av: { skin: '#dda074', hair: '#2b2b2b', hat: 'none',  shirt: '#c0392b', acc: 'glasses'}, pick: 1.32, tip: 1.55, critic: true },
    { id: 'critic_mimi', name: 'Mimi Michelin',   av: { skin: '#f8d3b5', hair: '#c9a227', hat: 'bun',   shirt: '#e84393', acc: 'glasses'}, pick: 1.36, tip: 1.60, critic: true }
  ];

  D.customerById = function (id) {
    var pools = [D.customers, D.critics];
    for (var p = 0; p < pools.length; p++)
      for (var i = 0; i < pools[p].length; i++) if (pools[p][i].id === id) return pools[p][i];
    return null;
  };

  /* --------------------------------------------------------------- ranks  */
  D.ranks = [
    { name: 'Trainee',        xp: 0 },
    { name: 'Rookie Cook',    xp: 900 },
    { name: 'Pizza Pro',      xp: 2400 },
    { name: 'Sauce Boss',     xp: 4800 },
    { name: 'Crust Master',   xp: 8000 },
    { name: 'Dough Legend',   xp: 12000 },
    { name: 'Pizzeria Royalty', xp: 17000 }
  ];
  D.rankFor = function (xp) {
    var r = D.ranks[0];
    for (var i = 0; i < D.ranks.length; i++) if (xp >= D.ranks[i].xp) r = D.ranks[i];
    return r;
  };
  D.nextRank = function (xp) {
    for (var i = 0; i < D.ranks.length; i++) if (xp < D.ranks[i].xp) return D.ranks[i];
    return null;
  };

  /* ------------------------------------------------------------- upgrades */
  /* Each upgrade has levels; cost grows per level. Effects read in engine. */
  D.upgrades = [
    { id: 'oven',    name: 'Oven Booster',   icon: 'oven',
      desc: 'Heats faster: pizzas cook down quicker.',
      levels: [0.08, 0.16, 0.25], costs: [90, 220, 420] },
    { id: 'alarm',   name: 'Bake Alarm',     icon: 'bell',
      desc: 'Dings the moment a pizza reaches its target bake.',
      levels: [1, 2], costs: [150, 380] },
    { id: 'doorbell',name: 'Doorbell Chime', icon: 'door',
      desc: 'A friendly chime when a customer walks in.',
      levels: [1], costs: [60] },
    { id: 'lobby',   name: 'Lobby Decor',    icon: 'poster',
      desc: 'Posters & chairs: customers wait 10% longer per level.',
      levels: [0.10, 0.20, 0.32], costs: [110, 250, 480] },
    { id: 'mitts',   name: 'Pizza Mitts',    icon: 'mitt',
      desc: 'Faster hands: toppings snap down a touch quicker.',
      levels: [1], costs: [130] },
    { id: 'sharp',   name: 'Sharp Cutter',   icon: 'blade',
      desc: 'Laser guide widens the perfect-cut tolerance.',
      levels: [1], costs: [140] }
  ];
  D.upgradeById = function (id) {
    for (var i = 0; i < D.upgrades.length; i++) if (D.upgrades[i].id === id) return D.upgrades[i];
    return null;
  };

  /* -------------------------------------------------------- localStorage */
  D.SAVE_KEY = 'roys-pizzeria-offline-v1';

  D.freshSave = function () {
    return { version: 1, day: 1, xp: 0, tips: 0, stars: 0,
      upgrades: { oven: 0, alarm: 0, doorbell: 0, lobby: 0, mitts: 0, sharp: 0 },
      best: { orders: 0, score: 0 }, muted: false };
  };

  D.load = function () {
    try {
      var raw = window.localStorage.getItem(D.SAVE_KEY);
      if (!raw) return D.freshSave();
      var s = JSON.parse(raw), f = D.freshSave();
      for (var k in f) if (s[k] === undefined) s[k] = f[k];
      for (var u in f.upgrades) if (typeof s.upgrades[u] !== 'number') s.upgrades[u] = 0;
      for (var b in f.best) if (typeof s.best[b] !== 'number') s.best[b] = 0;
      s.day = Math.max(1, Math.min(D.MAX_DAY, s.day | 0 || 1));
      return s;
    } catch (e) { return D.freshSave(); }
  };

  D.save = function (s) {
    try { window.localStorage.setItem(D.SAVE_KEY, JSON.stringify(s)); return true; }
    catch (e) { return false; }
  };

  D.wipe = function () {
    try { window.localStorage.removeItem(D.SAVE_KEY); } catch (e) {}
  };

  /* -------------------------------------------------- random nice helpers */
  D.rand = function (a, b) { return a + Math.random() * (b - a); };
  D.randint = function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); };
  D.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  D.shuffle = function (arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  D.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  D.money = function (n) { return '$' + (Math.round(n * 100) / 100).toFixed(2); };
})();
