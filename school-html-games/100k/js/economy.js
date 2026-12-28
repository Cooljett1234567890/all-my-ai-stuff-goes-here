/* 100K — Economy, Day/Night Clock, Raider Wave Spawning, Amazon & Prime (classic script, window.G) */
(function () {
  var G = (window.G = window.G || {});

  function getMoraleMult(state) {
    var mult = 1.0;
    var dec = state.decorations;
    if (dec) {
      if (dec.mini_fridge) mult += 0.12;
      if (dec.lava_lamp) mult += 0.10;
      if (dec.cat_tree) mult += 0.08;
    }
    return mult;
  }

  function advanceOrders(state, dt) {
    if (!state.orders || state.orders.length === 0 || dt <= 0) return;
    for (var i = state.orders.length - 1; i >= 0; i--) {
      var order = state.orders[i];
      order.remainingSec -= dt;
      if (order.remainingSec <= 0) {
        state.orders.splice(i, 1);
        var box = {
          id: order.id,
          kind: order.kind,
          itemId: order.itemId,
          name: order.name
        };
        if (order.tier !== undefined) box.tier = order.tier;
        state.doorBoxes.push(box);
        G.addEvent(state, "📦 Amazon delivery at your bedroom door: " + order.name + "!", "good");
        G.showToast(state, "📦 Delivered: " + order.name + " — check your Room door [Tab]!", 3.2);
      }
    }
  }

  function isItemPending(state, kind, itemId) {
    var i;
    for (i = 0; i < state.orders.length; i++) {
      if (state.orders[i].kind === kind && state.orders[i].itemId === itemId) return true;
    }
    for (i = 0; i < state.doorBoxes.length; i++) {
      if (state.doorBoxes[i].kind === kind && state.doorBoxes[i].itemId === itemId) return true;
    }
    if (state.room && state.room.carryingBox) {
      var cb = state.room.carryingBox;
      if (cb.kind === kind && cb.itemId === itemId) return true;
    }
    if (state.install) {
      var inst = state.install;
      if (inst.kind === kind && inst.itemId === itemId) return true;
      if (inst.box && inst.box.kind === kind && inst.box.itemId === itemId) return true;
    }
    return false;
  }

  function findDecoration(itemId) {
    for (var i = 0; i < G.DECORATIONS.length; i++) {
      if (G.DECORATIONS[i].id === itemId) return G.DECORATIONS[i];
    }
    return null;
  }

  G.onMorningSurvived = function (state) {
    if (state.nightCountedThisCycle) return;
    state.nightCountedThisCycle = true;
    state.nightsSurvived++;

    var internet = G.getInternetStats(state);
    if (state.nightLootStolen < 30) {
      var addPlayers = 2 + Math.floor(Math.random() * 3); // +2..4
      state.players = Math.min(internet.maxPlayers, Math.floor(state.players) + addPlayers);
      state.peakPlayers = Math.max(state.peakPlayers, Math.floor(state.players));
      var bonus = Math.round(25 + Math.floor(state.players) * 4);
      state.money = Math.max(0, state.money + bonus);
      G.addEvent(
        state,
        "☀️ Survived Night " + state.nightsSurvived + "! Players donated $" + bonus + "!",
        "good"
      );
    } else {
      var smallBonus = Math.round(10 + Math.floor(state.players) * 1.5);
      state.money = Math.max(0, state.money + smallBonus);
      G.addEvent(
        state,
        "☀️ Survived Night " + state.nightsSurvived + " (rough night). Players pitched in $" + smallBonus + ".",
        "info"
      );
    }
    state.nightLootStolen = 0;
  };

  G.updateEconomy = function (state, dt) {
    if (state.gameOver || dt <= 0) return;

    // 1. Day/Night Clock (1 full day = G.DAY_SECONDS = 300s)
    var nightStart = G.DAY_SECONDS * G.NIGHT_START_FRAC;
    state.dayTime += dt;

    if (!state.isNight && state.dayTime >= nightStart && state.dayTime < G.DAY_SECONDS) {
      state.isNight = true;
      state.nightLootStolen = 0;
      state.nightCountedThisCycle = false;
      G.addEvent(state, "🌙 Night falls! Raiders are logging in...", "warn");

      var budget = 4 + state.dayNumber * 2 + Math.floor(state.players * 0.15);
      if (state.boldnessTimer > 0) budget = Math.ceil(budget * 1.4);
      state.waveSpawnBudget = budget;
      if (state.raiderSpawnTimer > 2.5) state.raiderSpawnTimer = 2.5;
    }

    if (state.dayTime >= G.DAY_SECONDS) {
      state.dayTime -= G.DAY_SECONDS;
      if (state.dayTime >= G.DAY_SECONDS) state.dayTime = state.dayTime % G.DAY_SECONDS;
      state.dayNumber++;
      state.isNight = false;
      state.waveSpawnBudget = 0;
      G.onMorningSurvived(state);

      // Monthly Prime billing check
      if (state.prime && state.dayNumber >= state.primeNextBillDay) {
        if (state.money >= G.PRIME_MONTHLY_COST) {
          state.money -= G.PRIME_MONTHLY_COST;
          state.primeNextBillDay += G.MONTH_DAYS;
          G.addEvent(state, "💳 Amazon Prime renewed (-$" + G.PRIME_MONTHLY_COST + ").", "info");
        } else {
          state.prime = false;
          G.addEvent(state, "Prime cancelled: insufficient funds for monthly renewal.", "warn");
        }
      }

      if (typeof G.saveGame === "function") G.saveGame(state);
    }

    // 2. Raider Wave Spawning
    if (state.boldnessTimer > 0) {
      state.boldnessTimer = Math.max(0, state.boldnessTimer - dt);
    }

    state.raiderSpawnTimer -= dt;
    if (state.raiderSpawnTimer <= 0) {
      if (typeof G.spawnRaider === "function" && state.raiders.length < G.MAX_RAIDERS) {
        if (!state.isNight) {
          // Calm daytime trickle (no Sneaks)
          var dayType = (state.dayNumber >= 2 && Math.random() < 0.25) ? "tunneler" : "rusher";
          G.spawnRaider(state, dayType);
          var dayInterval = 22 + Math.random() * 6;
          if (state.boldnessTimer > 0) dayInterval *= 0.65;
          state.raiderSpawnTimer = dayInterval;
        } else {
          // Night waves
          var burst = 1;
          if (state.boldnessTimer > 0 && Math.random() < 0.55) {
            burst = 2;
          } else if (state.dayNumber >= 4 && state.waveSpawnBudget >= 2 && Math.random() < 0.35) {
            burst = 2;
          }
          for (var b = 0; b < burst && state.raiders.length < G.MAX_RAIDERS; b++) {
            G.spawnRaider(state);
            if (state.waveSpawnBudget > 0) state.waveSpawnBudget--;
          }
          var nightInterval = state.waveSpawnBudget > 0
            ? (3.5 + Math.random() * 2.5)
            : (6.5 + Math.random() * 2.5);
          if (state.boldnessTimer > 0) nightInterval *= 0.72;
          state.raiderSpawnTimer = nightInterval;
        }
      } else {
        state.raiderSpawnTimer = 2.5;
      }
    }

    // 3. Players, Donations & Anti-Softlock Baseline
    var internet = G.getInternetStats(state);
    var moraleMult = getMoraleMult(state);

    if (state.serverOnline) {
      if (state.players < internet.maxPlayers) {
        var joinRate = (0.045 + state.hardware.internet * 0.025) * (state.isNight ? 0.6 : 1.0) * moraleMult;
        state.playerFrac += joinRate * dt;
        if (state.playerFrac >= 1) {
          var joined = Math.floor(state.playerFrac);
          state.playerFrac -= joined;
          var prevPlayers = Math.floor(state.players);
          state.players = Math.min(internet.maxPlayers, prevPlayers + joined);
          if (Math.floor(state.players) > prevPlayers && (state.players <= 12 || Math.random() < 0.4)) {
            var tag = G.GAMER_TAGS[Math.floor(Math.random() * G.GAMER_TAGS.length)];
            G.addEvent(state, tag + " joined the server!", "info");
          }
        }
      }
      state.peakPlayers = Math.max(state.peakPlayers, Math.floor(state.players));

      var donationRate = Math.floor(state.players) * 0.42 * internet.donationMult * moraleMult;
      // Anti-softlock baseline ($1.20/s online)
      state.money += (donationRate + 1.2) * dt;
    } else {
      // Anti-softlock minimum baseline ($0.40/s offline)
      state.money += 0.4 * dt;
    }

    state.money = Math.max(0, state.money);
    state.players = Math.max(0, state.players);

    // 4. Shipping Timers
    advanceOrders(state, dt);
  };

  G.triggerSleep = function (state) {
    if (state.gameOver) return false;
    if (state.paused) {
      G.showToast(state, "Unpause before sleeping!", 2.4);
      return false;
    }
    if (state.boldnessTimer > 10) {
      G.showToast(state, "Can't sleep while bold raiders are swarming!", 2.6);
      return false;
    }

    var oldDayTime = state.dayTime;
    var nightStart = G.DAY_SECONDS * G.NIGHT_START_FRAC;
    var skippedSec = Math.max(15, (G.DAY_SECONDS - oldDayTime) + 15);

    state.dayTime = 15;
    state.dayNumber++;
    state.waveSpawnBudget = 0;

    // Advance shipping orders by skipped time
    advanceOrders(state, skippedSec);

    // Only award full night-survival bonus when sleeping from late afternoon / night
    if (oldDayTime >= G.DAY_SECONDS * 0.45) {
      if (oldDayTime < nightStart) {
        state.nightCountedThisCycle = false;
      }
      G.onMorningSurvived(state);
    } else {
      state.nightCountedThisCycle = false;
      state.nightLootStolen = 0;
    }

    // Monthly Prime billing check on day advance
    if (state.prime && state.dayNumber >= state.primeNextBillDay) {
      if (state.money >= G.PRIME_MONTHLY_COST) {
        state.money -= G.PRIME_MONTHLY_COST;
        state.primeNextBillDay += G.MONTH_DAYS;
        G.addEvent(state, "💳 Amazon Prime renewed (-$" + G.PRIME_MONTHLY_COST + ").", "info");
      } else {
        state.prime = false;
        G.addEvent(state, "Prime cancelled: insufficient funds for monthly renewal.", "warn");
      }
    }

    // Boldness Bonus: raiders +30% faster & bolder + immediate bold wave (3-5 raiders incl. Tunneler & Sneak)
    state.boldnessTimer = 45;
    if (typeof G.spawnRaider === "function") {
      // Ensure night mode during bold wave spawn so Sneaks can spawn
      state.isNight = true;
      var waveCount = 3 + Math.floor(Math.random() * 3); // 3..5
      for (var i = 0; i < waveCount && state.raiders.length < G.MAX_RAIDERS; i++) {
        var forced = i === 0 ? "tunneler" : (i === 1 ? "sneak" : undefined);
        G.spawnRaider(state, forced);
      }
    }
    state.isNight = false;

    G.addEvent(state, "😴 Slept to morning! Raiders got bold while you were AFK!", "warn");
    G.showToast(state, "😴 Slept to morning! Raiders got bold!", 3.0);

    if (typeof G.saveGame === "function") G.saveGame(state);
    return true;
  };

  G.togglePrime = function (state) {
    if (state.prime) {
      state.prime = false;
      G.addEvent(state, "Amazon Prime cancelled.", "info");
      if (typeof G.saveGame === "function") G.saveGame(state);
      return { ok: true, prime: false };
    }

    if (state.money < G.PRIME_MONTHLY_COST) {
      return { ok: false, reason: "Need $" + G.PRIME_MONTHLY_COST + " to join Amazon Prime." };
    }

    state.money -= G.PRIME_MONTHLY_COST;
    state.prime = true;
    state.primeNextBillDay = state.dayNumber + G.MONTH_DAYS;
    G.addEvent(state, "Subscribed to Amazon Prime ($25/mo)!", "good");
    if (typeof G.saveGame === "function") G.saveGame(state);
    return { ok: true, prime: true };
  };

  G.placeAmazonOrder = function (state, kind, itemId, shippingSpeed) {
    var speed = shippingSpeed === "sameday" ? "sameday" : "standard";
    var itemPrice = 0;
    var itemName = "";
    var orderTier;

    if (kind === "hardware") {
      var hw = G.HARDWARE[itemId];
      if (!hw) return { ok: false, reason: "Unknown hardware item." };
      var curTier = state.hardware[itemId] || 0;
      var nextTier = curTier + 1;
      if (nextTier >= hw.tiers.length) {
        return { ok: false, reason: hw.label + " is already at max tier." };
      }
      if (isItemPending(state, "hardware", itemId)) {
        return { ok: false, reason: hw.label + " upgrade is already on the way or waiting to install." };
      }
      var tierDef = hw.tiers[nextTier];
      itemPrice = tierDef.price;
      itemName = tierDef.name;
      orderTier = nextTier;
    } else if (kind === "decor") {
      var decor = findDecoration(itemId);
      if (!decor) return { ok: false, reason: "Unknown decoration item." };
      if (state.decorations && state.decorations[itemId]) {
        return { ok: false, reason: "You already own " + decor.name + "." };
      }
      if (isItemPending(state, "decor", itemId)) {
        return { ok: false, reason: decor.name + " is already ordered or waiting at your door." };
      }
      itemPrice = decor.price;
      itemName = decor.name;
    } else {
      return { ok: false, reason: "Invalid order type." };
    }

    var shipCost = 0;
    var duration = 0;
    if (speed === "sameday") {
      shipCost = state.prime ? G.SAMEDAY_COST_PRIME : G.SAMEDAY_COST_NOPRIME;
      duration = Math.max(25, Math.min(120, (G.DAY_SECONDS - state.dayTime) * 0.5));
    } else {
      shipCost = 0;
      duration = state.prime ? (2 * G.DAY_SECONDS) : (5 * G.DAY_SECONDS);
    }

    var totalCost = itemPrice + shipCost;
    if (state.money < totalCost) {
      return { ok: false, reason: "Insufficient funds (need $" + totalCost + ")." };
    }

    state.money = Math.max(0, state.money - totalCost);

    var order = {
      id: state.nextOrderId++,
      kind: kind,
      itemId: itemId,
      name: itemName,
      remainingSec: duration,
      totalSec: duration
    };
    if (kind === "hardware") order.tier = orderTier;
    state.orders.push(order);

    var speedLabel = speed === "sameday" ? "Same-Day" : (state.prime ? "Prime 2-Day" : "Standard 5-Day");
    G.addEvent(state, "🛒 Ordered " + itemName + " ($" + totalCost + " · " + speedLabel + ").", "info");
    if (typeof G.saveGame === "function") G.saveGame(state);

    return { ok: true, order: order };
  };
})();
