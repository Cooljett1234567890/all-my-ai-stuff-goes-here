/* 100K — Bot Crew Automation (classic script, window.G) */
(function () {
  var G = (window.G = window.G || {});

  var nextBubbleId = 1;
  // Reusable scratch array for Hugo's damaged-wall scan (avoid per-frame allocations)
  var damagedWallsScratch = [];

  function pickLine(def) {
    if (!def || !def.lines || def.lines.length === 0) return "";
    return def.lines[Math.floor(Math.random() * def.lines.length)];
  }

  function spawnSpeechBubble(state, crewId, text) {
    if (!state.speechBubbles) state.speechBubbles = [];
    // Replace any existing bubble from the same crew member to avoid clutter
    for (var i = state.speechBubbles.length - 1; i >= 0; i--) {
      if (state.speechBubbles[i].crewId === crewId) {
        state.speechBubbles.splice(i, 1);
      }
    }
    if (state.speechBubbles.length >= 6) {
      state.speechBubbles.shift();
    }
    state.speechBubbles.push({
      id: nextBubbleId++,
      crewId: crewId,
      text: text,
      timer: 4.0,
      maxTimer: 4.0
    });
  }

  function getNearestEdgeTile(tx, ty) {
    var dLeft = tx;
    var dRight = G.GRID_W - 1 - tx;
    var dTop = ty;
    var dBottom = G.GRID_H - 1 - ty;
    var minD = dLeft;
    var ex = 0;
    var ey = ty;

    if (dRight < minD) {
      minD = dRight;
      ex = G.GRID_W - 1;
      ey = ty;
    }
    if (dTop < minD) {
      minD = dTop;
      ex = tx;
      ey = 0;
    }
    if (dBottom < minD) {
      ex = tx;
      ey = G.GRID_H - 1;
    }
    return { x: ex, y: ey };
  }

  function runHugo(state, def, slot) {
    damagedWallsScratch.length = 0;
    var grid = state.grid;
    for (var i = 0; i < grid.length; i++) {
      var b = grid[i];
      if (b && b.type === "wall" && b.hp < b.maxHp) {
        damagedWallsScratch.push(b);
      }
    }

    if (damagedWallsScratch.length === 0) {
      slot.cooldown = 2;
      return;
    }

    // Repair up to 6 most-damaged walls by +45 HP (clamped to maxHp)
    damagedWallsScratch.sort(function (a, b) {
      return a.hp - b.hp;
    });

    var count = damagedWallsScratch.length < 6 ? damagedWallsScratch.length : 6;
    for (var j = 0; j < count; j++) {
      var wall = damagedWallsScratch[j];
      wall.hp = Math.min(wall.maxHp, wall.hp + 45);
      if (typeof G.addFloatingText === "function") {
        G.addFloatingText(state, (wall.x + 0.5) * G.TILE, wall.y * G.TILE, "+45 HP", "#4ade80");
      }
    }
    damagedWallsScratch.length = 0;

    slot.cooldown = def.cooldown;
    spawnSpeechBubble(state, def.id, pickLine(def));
    G.addEvent(state, "🛠️ Hugo repaired " + count + " walls", "crew");
  }

  function runCoder(state, def, slot) {
    var raiders = state.raiders;
    if (!raiders || raiders.length === 0) {
      slot.cooldown = 2;
      return;
    }

    // Collect barrel coordinates once if any barrels exist
    var hasBarrels = false;
    var grid = state.grid;
    for (var gi = 0; gi < grid.length; gi++) {
      if (grid[gi] && grid[gi].type === "barrel") {
        hasBarrels = true;
        break;
      }
    }

    var target = null;
    var bestScore = Infinity; // lowest distSq to barrel (if barrels exist)
    var bestHp = -1;

    for (var i = 0; i < raiders.length; i++) {
      var r = raiders[i];
      if (!r || r.aiState === "hacked") continue;

      if (hasBarrels) {
        var rx = r.x > G.GRID_W ? r.x / G.TILE : r.x;
        var ry = r.y > G.GRID_H ? r.y / G.TILE : r.y;
        var minDistSq = Infinity;
        for (var bi = 0; bi < grid.length; bi++) {
          var blk = grid[bi];
          if (!blk || blk.type !== "barrel") continue;
          var dx = rx - (blk.x + 0.5);
          var dy = ry - (blk.y + 0.5);
          var dSq = dx * dx + dy * dy;
          if (dSq < minDistSq) minDistSq = dSq;
        }
        if (minDistSq < bestScore || (minDistSq === bestScore && (r.hp || 0) > bestHp)) {
          bestScore = minDistSq;
          bestHp = r.hp || 0;
          target = r;
        }
      } else {
        if ((r.hp || 0) > bestHp) {
          bestHp = r.hp || 0;
          target = r;
        }
      }
    }

    if (!target) {
      slot.cooldown = 2;
      return;
    }

    // Return any stolen loot carried by the hacked raider
    if (target.carryingLoot > 0) {
      if (typeof G.depositLoot === "function") {
        var returned = G.depositLoot(state, target.carryingLoot);
        if (state.stats && returned > 0) {
          state.stats.lootEarned = Math.max(0, state.stats.lootEarned - returned);
        }
      }
      target.carryingLoot = 0;
    }

    target.aiState = "hacked";
    target.targetBarrelIdx = -1;
    target.stealTimer = 0;

    // Force path to map edge
    var tx = target.x > G.GRID_W ? Math.floor(target.x / G.TILE) : Math.floor(target.x);
    var ty = target.y > G.GRID_H ? Math.floor(target.y / G.TILE) : Math.floor(target.y);
    if (tx < 0) tx = 0;
    else if (tx >= G.GRID_W) tx = G.GRID_W - 1;
    if (ty < 0) ty = 0;
    else if (ty >= G.GRID_H) ty = G.GRID_H - 1;

    var rDef = G.RAIDERS && G.RAIDERS[target.type];
    var pathOpts = {
      avoidTurrets: !!(rDef && rDef.avoidsTurrets),
      isTunneler: target.type === "tunneler",
      isEscape: true
    };
    var path = null;
    if (typeof G.findPathToEdge === "function") {
      path = G.findPathToEdge(state, target, pathOpts);
    } else if (typeof G.findPath === "function") {
      var edge = getNearestEdgeTile(tx, ty);
      path = G.findPath(state, tx, ty, edge.x, edge.y, pathOpts) || [];
    }
    target.path = path;
    target.pathIdx = path && path.length > 1 ? 1 : 0;
    target.repathTimer = 0.6;

    if (typeof G.addFloatingText === "function") {
      var fx = target.x > G.GRID_W ? target.x : target.x * G.TILE;
      var fy = target.y > G.GRID_H ? target.y : target.y * G.TILE;
      G.addFloatingText(state, fx, fy - 8, "HACKED!", "#38bdf8");
    }

    slot.cooldown = def.cooldown;
    spawnSpeechBubble(state, def.id, pickLine(def));
    G.addEvent(state, "💻 Coder hacked " + (target.tag || "Raider") + " out of the server!", "crew");
  }

  function runInbox(state, def, slot) {
    if (!state.raiders || state.raiders.length === 0) {
      slot.cooldown = 2;
      return;
    }

    state.inboxSlowTimer = 6;
    state.inboxPingTimer = 6;
    slot.cooldown = def.cooldown;
    spawnSpeechBubble(state, def.id, pickLine(def));
    G.addEvent(state, "📶 Inbox-Triage slowed & pinged " + state.raiders.length + " raiders!", "crew");
  }

  G.updateCrew = function (state, dt) {
    if (!state || !state.crew) return;

    // Update Inbox-Triage debuff/ping timers
    if (state.inboxSlowTimer > 0) {
      state.inboxSlowTimer = Math.max(0, state.inboxSlowTimer - dt);
    }
    if (state.inboxPingTimer > 0) {
      state.inboxPingTimer = Math.max(0, state.inboxPingTimer - dt);
    }

    // Update speech bubble timers and remove expired entries
    if (state.speechBubbles && state.speechBubbles.length > 0) {
      for (var sb = state.speechBubbles.length - 1; sb >= 0; sb--) {
        state.speechBubbles[sb].timer -= dt;
        if (state.speechBubbles[sb].timer <= 0) {
          state.speechBubbles.splice(sb, 1);
        }
      }
    }

    var playerMetric = Math.max(state.peakPlayers || 0, state.players || 0);

    for (var i = 0; i < G.CREW.length; i++) {
      var def = G.CREW[i];
      var slot = state.crew[def.id];
      if (!slot) continue;

      // Check unlock threshold
      if (!slot.unlocked) {
        if (playerMetric >= def.unlockPlayers) {
          slot.unlocked = true;
          slot.cooldown = Math.min(slot.cooldown || 3, 3);
          G.addEvent(state, "🤖 " + def.name + " (" + def.role + ") joined your bot crew!", "crew");
          G.showToast(state, "🤖 " + def.name + " joined your bot crew!", 3.2);
          spawnSpeechBubble(state, def.id, pickLine(def));
        } else {
          continue;
        }
      }

      // Tick cooldown and trigger ability
      slot.cooldown -= dt;
      if (slot.cooldown <= 0) {
        if (def.id === "hugo") {
          runHugo(state, def, slot);
        } else if (def.id === "coder") {
          runCoder(state, def, slot);
        } else if (def.id === "inbox") {
          runInbox(state, def, slot);
        } else {
          slot.cooldown = def.cooldown;
        }
      }
    }
  };
})();
