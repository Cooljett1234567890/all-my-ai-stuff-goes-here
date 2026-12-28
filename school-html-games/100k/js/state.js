/* 100K — Shared Game State, Helpers & localStorage Save/Load */
(function () {
  var G = (window.G = window.G || {});

  function createEmptyGrid() {
    var grid = new Array(G.GRID_W * G.GRID_H);
    for (var i = 0; i < grid.length; i++) grid[i] = null;
    return grid;
  }

  function makeBlock(type, x, y) {
    var def = G.BLOCKS[type];
    if (!def) return null;
    var blk = {
      type: type,
      x: x,
      y: y,
      hp: def.hp,
      maxHp: def.hp,
      loot: 0,
      usesLeft: def.uses || 0,
      cooldown: 0,
      powered: true,
      placedOrder: 0
    };
    return blk;
  }

  G.makeBlock = makeBlock;

  G.createInitialState = function () {
    var s = {
      version: 1,
      mode: "base", // "base" | "room"
      paused: false,
      speed: 1, // 1 | 2
      gameOver: false,

      // Resources & Economy
      money: 135,
      players: 3,
      peakPlayers: 3,
      playerFrac: 0,
      serverOnline: true,

      // Time & Waves (1 day = G.DAY_SECONDS = 300s)
      dayNumber: 1,
      dayTime: 30, // start at early morning (~07:12)
      isNight: false,
      nightsSurvived: 0,
      nightCountedThisCycle: false,
      nightLootStolen: 0,
      boldnessTimer: 0,
      nextRaiderId: 1,
      nextOrderId: 1,
      nextBlockOrder: 1,

      // Grid & Base
      grid: createEmptyGrid(),
      selectedTool: "wall", // block id or "erase"
      raiders: [],
      projectiles: [],
      particles: [],
      floatingTexts: [],
      raiderSpawnTimer: 14,
      waveSpawnBudget: 0,

      // Hardware tiers (0..3) — only upgraded AFTER install minigame boot!
      hardware: {
        cpu: 0,
        ram: 0,
        storage: 0,
        internet: 0
      },

      // Amazon & Orders
      prime: false,
      primeNextBillDay: 31,
      orders: [], // { id, kind:"hardware"|"decor", itemId, tier?, name, remainingSec, totalSec }
      doorBoxes: [], // delivered boxes waiting at bedroom door: { id, kind, itemId, tier?, name }
      decorations: {}, // { [decorId]: true }

      // Bot Crew
      crew: {
        hugo: { cooldown: 4, unlocked: false },
        coder: { cooldown: 6, unlocked: false },
        inbox: { cooldown: 8, unlocked: false }
      },
      speechBubbles: [], // { id, crewId, text, timer, maxTimer }
      inboxSlowTimer: 0,
      inboxPingTimer: 0,

      // Walkable Room state
      room: {
        px: 455,
        py: 265,
        facing: "down",
        carryingBox: null, // box object from doorBoxes
        kittens: [
          { name: "Mochi", x: 260, y: 380, vx: 22, vy: 12, state: "wander", timer: 4, color: "#f4a261" },
          { name: "Pixel", x: 640, y: 420, vx: -18, vy: 16, state: "wander", timer: 5, color: "#cbd5e1" }
        ],
        keyboardBlockTimer: 0,
        keyboardCatName: ""
      },

      // Install Minigame state (null when inactive)
      install: null,

      // Stats & Event Feed
      stats: {
        lootEarned: 100,
        lootStolen: 0,
        raidersStopped: 0,
        raidersEscaped: 0,
        ordersCompleted: 0
      },
      events: [], // { timeLabel, text, kind }
      toast: { text: "", timer: 0 },
      dirtyGrid: true,
      hadBarrelLoot: true
    };

    // Place starter mini-base near center (x:17..22, y:11..16)
    var cx = 20, cy = 14;
    var starterBarrel = makeBlock("barrel", cx, cy);
    starterBarrel.loot = 100;
    starterBarrel.placedOrder = s.nextBlockOrder++;
    s.grid[cy * G.GRID_W + cx] = starterBarrel;

    var starterFarm = makeBlock("farm", cx - 1, cy);
    starterFarm.placedOrder = s.nextBlockOrder++;
    s.grid[cy * G.GRID_W + (cx - 1)] = starterFarm;

    var starterTurret = makeBlock("turret", cx + 1, cy);
    starterTurret.placedOrder = s.nextBlockOrder++;
    s.grid[cy * G.GRID_W + (cx + 1)] = starterTurret;

    // Small starter wall perimeter with 1 gap or full ring
    for (var wx = cx - 2; wx <= cx + 2; wx++) {
      for (var wy = cy - 2; wy <= cy + 2; wy++) {
        if (wx === cx - 2 || wx === cx + 2 || wy === cy - 2 || wy === cy + 2) {
          var w = makeBlock("wall", wx, wy);
          w.placedOrder = s.nextBlockOrder++;
          s.grid[wy * G.GRID_W + wx] = w;
        }
      }
    }

    G.addEvent(s, "Welcome to 100K! Protect your barrels & grow your server.", "info");
    G.addEvent(s, "Tip: Order PC upgrades on Amazon, then install them in your Room [Tab].", "info");
    return s;
  };

  // --- Derived Caps & Helpers ---
  G.getCpuCap = function (s) {
    return G.HARDWARE.cpu.tiers[s.hardware.cpu].cap;
  };

  G.getRamCap = function (s) {
    return G.HARDWARE.ram.tiers[s.hardware.ram].cap;
  };

  G.getStorageCaps = function (s) {
    return G.HARDWARE.storage.tiers[s.hardware.storage];
  };

  G.getInternetStats = function (s) {
    return G.HARDWARE.internet.tiers[s.hardware.internet];
  };

  G.countBlocks = function (s) {
    var total = 0;
    var turrets = 0;
    var barrels = 0;
    var vaults = 0;
    var farms = 0;
    for (var i = 0; i < s.grid.length; i++) {
      var b = s.grid[i];
      if (!b) continue;
      total++;
      if (b.type === "turret") turrets++;
      else if (b.type === "barrel") barrels++;
      else if (b.type === "vault") vaults++;
      else if (b.type === "farm") farms++;
    }
    return { total: total, turrets: turrets, barrels: barrels, vaults: vaults, farms: farms };
  };

  G.getLootSummary = function (s) {
    var caps = G.getStorageCaps(s);
    var barrelLoot = 0, barrelCap = 0;
    var vaultLoot = 0, vaultCap = 0;
    var barrelCount = 0;
    for (var i = 0; i < s.grid.length; i++) {
      var b = s.grid[i];
      if (!b) continue;
      if (b.type === "barrel") {
        barrelCount++;
        barrelLoot += b.loot;
        barrelCap += caps.barrelCap;
      } else if (b.type === "vault") {
        vaultLoot += b.loot;
        vaultCap += caps.vaultCap;
      }
    }
    return {
      total: Math.floor(barrelLoot + vaultLoot),
      capacity: barrelCap + vaultCap,
      barrelLoot: barrelLoot,
      barrelCap: barrelCap,
      vaultLoot: vaultLoot,
      vaultCap: vaultCap,
      barrelCount: barrelCount
    };
  };

  G.depositLoot = function (s, amount) {
    if (amount <= 0) return 0;
    var caps = G.getStorageCaps(s);
    var remaining = amount;
    // Fill vaults first (safe reserve), then barrels
    for (var pass = 0; pass < 2 && remaining > 0; pass++) {
      var targetType = pass === 0 ? "vault" : "barrel";
      var cap = pass === 0 ? caps.vaultCap : caps.barrelCap;
      for (var i = 0; i < s.grid.length && remaining > 0; i++) {
        var b = s.grid[i];
        if (!b || b.type !== targetType) continue;
        var space = cap - b.loot;
        if (space > 0) {
          var add = Math.min(space, remaining);
          b.loot += add;
          remaining -= add;
        }
      }
    }
    var added = amount - remaining;
    if (added > 0) {
      s.stats.lootEarned += added;
      s.hadBarrelLoot = true;
    }
    return added;
  };

  G.syncTurretPower = function (s) {
    var cpuCap = G.getCpuCap(s);
    var turrets = [];
    for (var i = 0; i < s.grid.length; i++) {
      var b = s.grid[i];
      if (b && b.type === "turret") turrets.push(b);
    }
    turrets.sort(function (a, b) { return a.placedOrder - b.placedOrder; });
    for (var j = 0; j < turrets.length; j++) {
      turrets[j].powered = s.serverOnline && j < cpuCap;
    }
  };

  G.getScore = function (s) {
    return Math.floor(s.nightsSurvived + s.peakPlayers);
  };

  G.getPrestigeRank = function (s) {
    var score = G.getScore(s);
    var rank = G.PRESTIGE_RANKS[0].name;
    for (var i = 0; i < G.PRESTIGE_RANKS.length; i++) {
      if (score >= G.PRESTIGE_RANKS[i].minScore) rank = G.PRESTIGE_RANKS[i].name;
    }
    return rank;
  };

  G.formatClock = function (s) {
    var frac = (s.dayTime % G.DAY_SECONDS) / G.DAY_SECONDS;
    // Map frac 0 -> 06:00, 0.55 -> 19:12, 1.0 -> 06:00 next day
    var totalMinutes = Math.floor((frac * 24 + 6) * 60) % (24 * 60);
    var hh = Math.floor(totalMinutes / 60);
    var mm = totalMinutes % 60;
    return "Day " + s.dayNumber + " · " + (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm;
  };

  G.addEvent = function (s, text, kind) {
    s.events.unshift({
      timeLabel: G.formatClock(s),
      text: text,
      kind: kind || "info"
    });
    if (s.events.length > 60) s.events.length = 60;
  };

  G.showToast = function (s, text, duration) {
    s.toast.text = text;
    s.toast.timer = duration || 2.6;
  };

  G.addFloatingText = function (s, x, y, text, color) {
    if (s.floatingTexts.length > 40) s.floatingTexts.shift();
    s.floatingTexts.push({
      x: x,
      y: y,
      text: text,
      color: color || "#ffffff",
      timer: 1.1,
      maxTimer: 1.1
    });
  };

  // --- Save / Load / Reset ---
  G.saveGame = function (s) {
    try {
      var blocks = [];
      for (var i = 0; i < s.grid.length; i++) {
        var b = s.grid[i];
        if (!b) continue;
        blocks.push({
          t: b.type, x: b.x, y: b.y,
          hp: Math.round(b.hp),
          l: Math.round(b.loot * 10) / 10,
          u: b.usesLeft,
          o: b.placedOrder
        });
      }
      var payload = {
        version: 1,
        money: Math.max(0, Math.round(s.money * 100) / 100),
        players: Math.max(0, Math.floor(s.players)),
        peakPlayers: Math.max(0, Math.floor(s.peakPlayers)),
        dayNumber: s.dayNumber,
        dayTime: s.dayTime,
        isNight: s.isNight,
        nightsSurvived: s.nightsSurvived,
        nightCountedThisCycle: s.nightCountedThisCycle,
        nextOrderId: s.nextOrderId,
        nextBlockOrder: s.nextBlockOrder,
        hardware: s.hardware,
        prime: !!s.prime,
        primeNextBillDay: s.primeNextBillDay,
        orders: s.orders,
        doorBoxes: s.doorBoxes,
        decorations: s.decorations,
        crew: s.crew,
        stats: s.stats,
        hadBarrelLoot: !!s.hadBarrelLoot,
        carryingBox: (s.install && s.install.box) ? s.install.box : (s.room && s.room.carryingBox ? s.room.carryingBox : null),
        blocks: blocks
      };
      localStorage.setItem(G.SAVE_KEY, JSON.stringify(payload));
    } catch (e) {
      // Ignore storage quota / privacy mode errors cleanly
    }
  };

  function finiteNum(v, fallback) {
    if (v === null || v === "" || typeof v === "boolean") return fallback;
    var n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  function findDecorDef(itemId) {
    for (var i = 0; i < G.DECORATIONS.length; i++) {
      if (G.DECORATIONS[i].id === itemId) return G.DECORATIONS[i];
    }
    return null;
  }

  function sanitizeBox(b) {
    if (!b || typeof b !== "object") return null;
    if (b.kind === "hardware") {
      if (!Object.prototype.hasOwnProperty.call(G.HARDWARE, b.itemId)) return null;
      var hw = G.HARDWARE[b.itemId];
      var maxTier = hw.tiers.length - 1;
      var tier = Math.max(1, Math.min(maxTier, Math.floor(finiteNum(b.tier, 1))));
      return {
        id: Math.max(1, Math.floor(finiteNum(b.id, 1))),
        kind: "hardware",
        itemId: b.itemId,
        tier: tier,
        name: typeof b.name === "string" && b.name ? b.name : hw.tiers[tier].name
      };
    }
    if (b.kind === "decor") {
      var decor = findDecorDef(b.itemId);
      if (!decor) return null;
      return {
        id: Math.max(1, Math.floor(finiteNum(b.id, 1))),
        kind: "decor",
        itemId: b.itemId,
        name: typeof b.name === "string" && b.name ? b.name : decor.name
      };
    }
    return null;
  }

  G.loadGame = function () {
    var fresh = G.createInitialState();
    try {
      var raw = localStorage.getItem(G.SAVE_KEY);
      if (!raw) return fresh;
      var data = JSON.parse(raw);
      if (!data || typeof data !== "object" || !Array.isArray(data.blocks)) {
        return fresh;
      }

      fresh.money = Math.max(0, finiteNum(data.money, 0));
      fresh.players = Math.max(0, Math.floor(finiteNum(data.players, 0)));
      fresh.peakPlayers = Math.max(fresh.players, Math.floor(finiteNum(data.peakPlayers, 0)));
      fresh.dayNumber = Math.max(1, Math.floor(finiteNum(data.dayNumber, 1)));
      fresh.dayTime = Math.max(0, Math.min(G.DAY_SECONDS - 0.1, finiteNum(data.dayTime, 0)));
      fresh.isNight = !!data.isNight;
      fresh.nightsSurvived = Math.max(0, Math.floor(finiteNum(data.nightsSurvived, 0)));
      fresh.nightCountedThisCycle = !!data.nightCountedThisCycle;
      fresh.nextOrderId = Math.max(1, Math.floor(finiteNum(data.nextOrderId, 1)));
      fresh.nextBlockOrder = Math.max(1, Math.floor(finiteNum(data.nextBlockOrder, 1)));

      if (data.hardware && typeof data.hardware === "object") {
        for (var k = 0; k < G.HARDWARE_ORDER.length; k++) {
          var key = G.HARDWARE_ORDER[k];
          var maxTier = G.HARDWARE[key].tiers.length - 1;
          var val = Math.floor(finiteNum(data.hardware[key], 0));
          fresh.hardware[key] = Math.max(0, Math.min(maxTier, val));
        }
      }

      fresh.prime = !!data.prime;
      fresh.primeNextBillDay = Math.max(fresh.dayNumber + 1, Math.floor(finiteNum(data.primeNextBillDay, 31)));

      fresh.orders = [];
      if (Array.isArray(data.orders)) {
        for (var oi = 0; oi < data.orders.length; oi++) {
          var o = data.orders[oi];
          if (!o || typeof o !== "object") continue;
          var remSec = finiteNum(o.remainingSec, -1);
          var totSec = finiteNum(o.totalSec, 0);
          if (remSec < 0 || totSec <= 0) continue;
          var baseBox = sanitizeBox(o);
          if (!baseBox) continue;
          baseBox.remainingSec = remSec;
          baseBox.totalSec = totSec;
          fresh.orders.push(baseBox);
          fresh.nextOrderId = Math.max(fresh.nextOrderId, baseBox.id + 1);
        }
      }

      fresh.doorBoxes = [];
      if (Array.isArray(data.doorBoxes)) {
        for (var di = 0; di < data.doorBoxes.length; di++) {
          var db = sanitizeBox(data.doorBoxes[di]);
          if (db) {
            fresh.doorBoxes.push(db);
            fresh.nextOrderId = Math.max(fresh.nextOrderId, db.id + 1);
          }
        }
      }

      var restoredCarry = sanitizeBox(data.carryingBox);
      fresh.room.carryingBox = restoredCarry;
      if (restoredCarry) {
        fresh.nextOrderId = Math.max(fresh.nextOrderId, restoredCarry.id + 1);
      }

      fresh.decorations = (data.decorations && typeof data.decorations === "object") ? data.decorations : {};

      if (data.crew && typeof data.crew === "object") {
        ["hugo", "coder", "inbox"].forEach(function (cid) {
          if (data.crew[cid]) {
            fresh.crew[cid].unlocked = !!data.crew[cid].unlocked;
            fresh.crew[cid].cooldown = Math.max(0, Math.min(120, finiteNum(data.crew[cid].cooldown, 0)));
          }
        });
      }

      if (data.stats && typeof data.stats === "object") {
        fresh.stats.lootEarned = Math.max(0, finiteNum(data.stats.lootEarned, 0));
        fresh.stats.lootStolen = Math.max(0, finiteNum(data.stats.lootStolen, 0));
        fresh.stats.raidersStopped = Math.max(0, finiteNum(data.stats.raidersStopped, 0));
        fresh.stats.raidersEscaped = Math.max(0, finiteNum(data.stats.raidersEscaped, 0));
        fresh.stats.ordersCompleted = Math.max(0, finiteNum(data.stats.ordersCompleted, 0));
      }

      // Restore grid
      fresh.grid = createEmptyGrid();
      var anyBarrelHasLoot = false;
      for (var i = 0; i < data.blocks.length; i++) {
        var rb = data.blocks[i];
        if (!rb || typeof rb !== "object" || !Object.prototype.hasOwnProperty.call(G.BLOCKS, rb.t)) continue;
        var bx = Math.floor(finiteNum(rb.x, -1));
        var by = Math.floor(finiteNum(rb.y, -1));
        if (bx < 0 || bx >= G.GRID_W || by < 0 || by >= G.GRID_H) continue;
        var blk = makeBlock(rb.t, bx, by);
        blk.hp = Math.max(1, Math.min(blk.maxHp, finiteNum(rb.hp, blk.maxHp)));
        blk.loot = Math.max(0, finiteNum(rb.l, 0));
        blk.usesLeft = (typeof rb.u === "number" && Number.isFinite(rb.u))
          ? Math.max(0, Math.floor(rb.u))
          : blk.usesLeft;
        var placedOrder = Math.floor(finiteNum(rb.o, 0));
        blk.placedOrder = placedOrder > 0 ? placedOrder : fresh.nextBlockOrder++;
        fresh.nextBlockOrder = Math.max(fresh.nextBlockOrder, blk.placedOrder + 1);
        if (blk.type === "barrel" && blk.loot > 0) anyBarrelHasLoot = true;
        fresh.grid[by * G.GRID_W + bx] = blk;
      }

      fresh.hadBarrelLoot = typeof data.hadBarrelLoot === "boolean"
        ? (data.hadBarrelLoot || anyBarrelHasLoot)
        : anyBarrelHasLoot;

      fresh.dirtyGrid = true;
      G.syncTurretPower(fresh);
      fresh.events = [];
      G.addEvent(fresh, "Save loaded! Day " + fresh.dayNumber + ", " + fresh.nightsSurvived + " nights survived.", "info");
      return fresh;
    } catch (e) {
      // Corrupted save must NEVER crash the game
      return G.createInitialState();
    }
  };

  G.resetSave = function () {
    try {
      localStorage.removeItem(G.SAVE_KEY);
    } catch (e) {}
    return G.createInitialState();
  };
})();
