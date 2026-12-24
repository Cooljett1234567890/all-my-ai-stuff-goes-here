/* 100K — Base Defense: Placement, Raiders, Turrets, Traps, Farms & Rendering */
(function () {
  var G = (window.G = window.G || {});

  var W = G.GRID_W;
  var H = G.GRID_H;
  var T = G.TILE;
  var CW = G.CANVAS_W;
  var CH = G.CANVAS_H;

  var MAX_PARTICLES = 100;
  var MAX_PROJECTILES = 60;
  var cachedBlockCounts = null;
  var cachedBlockCountsGrid = null;

  function spawnParticles(state, px, py, color, count) {
    var list = state.particles;
    for (var i = 0; i < count; i++) {
      if (list.length >= MAX_PARTICLES) list.shift();
      var ang = Math.random() * Math.PI * 2;
      var spd = 28 + Math.random() * 68;
      var life = 0.25 + Math.random() * 0.3;
      list.push({
        x: px,
        y: py,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.5 + Math.random() * 2.5,
        color: color,
        life: life,
        maxLife: life
      });
    }
  }

  function findCrewDef(crewId) {
    for (var i = 0; i < G.CREW.length; i++) {
      if (G.CREW[i].id === crewId) return G.CREW[i];
    }
    return null;
  }

  function pickBorderSpawn(state) {
    var grid = state.grid;
    var gx = 0;
    var gy = 0;

    // Prefer an empty border tile
    for (var attempt = 0; attempt < 28; attempt++) {
      var side = Math.floor(Math.random() * 4);
      if (side === 0) {
        gx = Math.floor(Math.random() * W);
        gy = 0;
      } else if (side === 1) {
        gx = Math.floor(Math.random() * W);
        gy = H - 1;
      } else if (side === 2) {
        gx = 0;
        gy = Math.floor(Math.random() * H);
      } else {
        gx = W - 1;
        gy = Math.floor(Math.random() * H);
      }
      if (!grid[gy * W + gx]) {
        return { x: gx, y: gy };
      }
    }

    // Fallback: any non-indestructible border tile
    for (var x = 0; x < W; x++) {
      var bTop = grid[x];
      if (!bTop || !G.BLOCKS[bTop.type].indestructible) return { x: x, y: 0 };
      var bBot = grid[(H - 1) * W + x];
      if (!bBot || !G.BLOCKS[bBot.type].indestructible) return { x: x, y: H - 1 };
    }
    for (var y = 0; y < H; y++) {
      var bLeft = grid[y * W];
      if (!bLeft || !G.BLOCKS[bLeft.type].indestructible) return { x: 0, y: y };
      var bRight = grid[y * W + (W - 1)];
      if (!bRight || !G.BLOCKS[bRight.type].indestructible) return { x: W - 1, y: y };
    }
    return { x: 0, y: 0 };
  }

  function pickNearestBorderTile(state, gx, gy) {
    var grid = state.grid;
    var candidates = [
      { x: gx, y: 0, d: gy },
      { x: gx, y: H - 1, d: H - 1 - gy },
      { x: 0, y: gy, d: gx },
      { x: W - 1, y: gy, d: W - 1 - gx }
    ];
    candidates.sort(function (a, b) { return a.d - b.d; });

    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      var blk = grid[c.y * W + c.x];
      if (!blk || !G.BLOCKS[blk.type].indestructible) {
        return c;
      }
    }

    // Rare fallback if all 4 projections are vaults
    for (var x = 0; x < W; x++) {
      var b0 = grid[x];
      if (!b0 || !G.BLOCKS[b0.type].indestructible) return { x: x, y: 0 };
      var b1 = grid[(H - 1) * W + x];
      if (!b1 || !G.BLOCKS[b1.type].indestructible) return { x: x, y: H - 1 };
    }
    return { x: 0, y: 0 };
  }

  function findNearestLootBarrel(state, gx, gy, excludeIdx) {
    var grid = state.grid;
    var bestIdx = -1;
    var bestDist = Infinity;
    for (var i = 0; i < grid.length; i++) {
      if (i === excludeIdx) continue;
      var b = grid[i];
      if (!b || b.type !== "barrel" || b.loot <= 0) continue;
      var d = Math.abs(b.x - gx) + Math.abs(b.y - gy);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function handleRaiderDeath(state, r) {
    var px = r.x * T;
    var py = r.y * T;
    if (r.carryingLoot > 0) {
      var amt = r.carryingLoot;
      r.carryingLoot = 0;
      var returned = G.depositLoot(state, amt);
      // Do not inflate lootEarned with recovered loot
      state.stats.lootEarned = Math.max(0, state.stats.lootEarned - returned);
      G.addFloatingText(state, px, py - 8, "+" + Math.round(amt) + " saved!", "#4ade80");
    } else {
      G.addFloatingText(state, px, py - 8, "KO!", "#fbbf24");
    }
    state.stats.raidersStopped++;
    var def = G.RAIDERS[r.type];
    spawnParticles(state, px, py, def ? def.color : "#f87171", 9);
  }

  // --- Public API ---

  G.placeBlock = function (state, gx, gy, blockType) {
    if (gx < 0 || gx >= W || gy < 0 || gy >= H) return false;
    var def = G.BLOCKS[blockType];
    if (!def) return false;

    var idx = gy * W + gx;
    if (state.grid[idx]) return false;

    var counts = G.countBlocks(state);
    var ramCap = G.getRamCap(state);
    if (counts.total >= ramCap) {
      G.showToast(
        state,
        "RAM cap reached (" + counts.total + "/" + ramCap + ")! Upgrade RAM on Amazon."
      );
      return false;
    }

    if (state.money < def.cost) {
      G.showToast(state, "Need $" + def.cost + " for " + def.name + "!");
      return false;
    }

    state.money -= def.cost;
    var blk = G.makeBlock(blockType, gx, gy);
    blk.placedOrder = state.nextBlockOrder++;
    state.grid[idx] = blk;
    state.dirtyGrid = true;
    cachedBlockCounts = null;
    G.syncTurretPower(state);

    var px = (gx + 0.5) * T;
    var py = (gy + 0.5) * T;
    spawnParticles(state, px, py, def.border, 5);
    G.addFloatingText(state, px, py - 6, "-$" + def.cost, "#f87171");

    if (blockType === "turret") {
      var cpuCap = G.getCpuCap(state);
      var turretCount = counts.turrets + 1;
      if (!state.serverOnline) {
        G.showToast(state, "Turret offline: Server is currently offline!");
      } else if (turretCount > cpuCap || !blk.powered) {
        G.showToast(
          state,
          "Turret offline: CPU cap (" + turretCount + "/" + cpuCap + ") reached! Upgrade CPU."
        );
      }
    }

    return true;
  };

  G.removeBlock = function (state, gx, gy) {
    if (gx < 0 || gx >= W || gy < 0 || gy >= H) return false;
    var idx = gy * W + gx;
    var blk = state.grid[idx];
    if (!blk) return false;

    // Protect last loot barrel from accidental erase
    if (blk.type === "barrel" && blk.loot > 0) {
      var caps = G.getStorageCaps(state);
      var hasOtherStorage = false;
      for (var i = 0; i < state.grid.length; i++) {
        if (i === idx) continue;
        var other = state.grid[i];
        if (!other) continue;
        if (other.type === "barrel" || (other.type === "vault" && other.loot < caps.vaultCap)) {
          hasOtherStorage = true;
          break;
        }
      }
      if (!hasOtherStorage) {
        G.showToast(state, "Can't erase your last loot barrel! Place another barrel first.");
        return false;
      }
    }

    var def = G.BLOCKS[blk.type];
    state.grid[idx] = null;

    var refund = Math.floor(def.cost * 0.5);
    state.money += refund;

    if ((blk.type === "barrel" || blk.type === "vault") && blk.loot > 0) {
      var moved = G.depositLoot(state, blk.loot);
      state.stats.lootEarned = Math.max(0, state.stats.lootEarned - moved);
    }

    state.dirtyGrid = true;
    cachedBlockCounts = null;
    G.syncTurretPower(state);

    var px = (gx + 0.5) * T;
    var py = (gy + 0.5) * T;
    spawnParticles(state, px, py, def.color, 5);
    if (refund > 0) {
      G.addFloatingText(state, px, py - 6, "+$" + refund, "#4ade80");
    }
    return true;
  };

  G.spawnRaider = function (state, forcedType) {
    if (state.raiders.length >= G.MAX_RAIDERS) return null;

    var type = null;
    if (forcedType && G.RAIDERS[forcedType]) {
      if (forcedType === "sneak" && !state.isNight) {
        type = "rusher";
      } else {
        type = forcedType;
      }
    } else {
      var roll = Math.random();
      if (state.isNight) {
        if (roll < 0.38) type = "rusher";
        else if (roll < 0.64) type = "tunneler";
        else type = "sneak";
      } else {
        type = roll < 0.68 ? "rusher" : "tunneler";
      }
    }

    var def = G.RAIDERS[type];
    var pos = pickBorderSpawn(state);
    var id = state.nextRaiderId++;
    var tag = G.GAMER_TAGS[Math.floor(Math.random() * G.GAMER_TAGS.length)];

    var raider = {
      id: id,
      type: type,
      tag: tag,
      x: pos.x + 0.5,
      y: pos.y + 0.5,
      hp: def.hp,
      maxHp: def.hp,
      speed: def.speed,
      carryingLoot: 0,
      aiState: "approach", // "approach" | "steal" | "escape" | "hacked"
      path: null,
      pathIdx: 0,
      repathTimer: (id % 10) * 0.05,
      targetBarrelIdx: -1,
      stealTimer: 0,
      trapCooldown: 0,
      lastTrapIdx: -1,
      hitFlash: 0
    };

    state.raiders.push(raider);
    return raider;
  };

  G.updateBase = function (state, dt) {
    if (state.gameOver || dt <= 0) return;

    var grid = state.grid;
    var i, b;

    if (state.dirtyGrid) {
      G.syncTurretPower(state);
      G.rebuildTurretDanger(state);
      cachedBlockCounts = G.countBlocks(state);
      cachedBlockCountsGrid = grid;
      state.dirtyGrid = false;
    }

    // 1. Update Farms & Turrets in a single grid pass
    var farmRate = G.BLOCKS.farm.lootPerSec * dt;
    var totalFarmLoot = 0;
    var tDef = G.BLOCKS.turret;
    var tRangeSq = tDef.range * tDef.range;
    var dualBoost = state.decorations && state.decorations.dual_monitor ? 1.12 : 1.0;
    var raiders = state.raiders;
    var rCount = raiders.length;

    for (i = 0; i < grid.length; i++) {
      b = grid[i];
      if (!b) continue;

      if (b.type === "farm") {
        totalFarmLoot += farmRate;
      } else if (b.type === "turret") {
        if (b.cooldown > 0) {
          b.cooldown -= dt * dualBoost;
          if (b.cooldown < 0) b.cooldown = 0;
        }
        // Only powered turrets on an online server may fire
        if (!b.powered || !state.serverOnline) continue;

        if (b.cooldown <= 0 && rCount > 0) {
          var bx = b.x + 0.5;
          var by = b.y + 0.5;
          var bestR = null;
          var bestD2 = tRangeSq;

          for (var ri = 0; ri < rCount; ri++) {
            var cand = raiders[ri];
            if (cand.hp <= 0) continue;
            var dx = cand.x - bx;
            var dy = cand.y - by;
            var d2 = dx * dx + dy * dy;
            if (d2 <= bestD2) {
              bestD2 = d2;
              bestR = cand;
            }
          }

          if (bestR) {
            b.cooldown = tDef.fireCooldown;
            bestR.hp -= tDef.damage;
            bestR.hitFlash = 0.12;

            if (state.projectiles.length >= MAX_PROJECTILES) {
              state.projectiles.shift();
            }
            state.projectiles.push({
              x: bx * T,
              y: by * T,
              tx: bestR.x * T,
              ty: bestR.y * T,
              life: 0.11,
              maxLife: 0.11,
              color: "#38bdf8"
            });
          }
        }
      }
    }

    if (totalFarmLoot > 0) {
      G.depositLoot(state, totalFarmLoot);
    }

    // 2. Global Raider Speed Multipliers
    var speedMult = 1.0;
    if (state.boldnessTimer > 0) speedMult *= 1.3;
    if (state.inboxSlowTimer > 0) speedMult *= 0.55;
    if (state.isNight && state.decorations && state.decorations.rgb_strips) {
      speedMult *= 0.9;
    }

    // 3. Update Raiders (backwards for safe removal)
    var trapDef = G.BLOCKS.trap;
    for (i = raiders.length - 1; i >= 0; i--) {
      var r = raiders[i];
      var def = G.RAIDERS[r.type];

      if (r.hp <= 0) {
        handleRaiderDeath(state, r);
        raiders.splice(i, 1);
        continue;
      }

      if (r.hitFlash > 0) r.hitFlash -= dt;
      if (r.trapCooldown > 0) r.trapCooldown -= dt;
      if (r.repathTimer > 0) r.repathTimer -= dt;

      var gx = Math.floor(r.x);
      var gy = Math.floor(r.y);
      if (gx < 0) gx = 0;
      else if (gx >= W) gx = W - 1;
      if (gy < 0) gy = 0;
      else if (gy >= H) gy = H - 1;
      var curIdx = gy * W + gx;

      // Trap trigger check (non-tunnelers)
      var curBlk = grid[curIdx];
      if (curBlk && curBlk.type === "trap" && !def.ignoresTraps) {
        if (r.trapCooldown <= 0 || r.lastTrapIdx !== curIdx) {
          r.hp -= trapDef.damage;
          r.hitFlash = 0.16;
          r.trapCooldown = 0.75;
          r.lastTrapIdx = curIdx;
          curBlk.usesLeft--;
          spawnParticles(state, r.x * T, r.y * T, "#ef4444", 6);
          G.addFloatingText(state, r.x * T, r.y * T - 6, "-" + trapDef.damage, "#f87171");

          if (curBlk.usesLeft <= 0) {
            grid[curIdx] = null;
            state.dirtyGrid = true;
          }

          if (r.hp <= 0) {
            handleRaiderDeath(state, r);
            raiders.splice(i, 1);
            continue;
          }
        }
      }

      // State: STEAL
      if (r.aiState === "steal") {
        var targetB = r.targetBarrelIdx >= 0 ? grid[r.targetBarrelIdx] : null;
        if (!targetB || targetB.type !== "barrel" || targetB.loot <= 0) {
          r.stealTimer = 0;
          r.aiState = "approach";
          r.targetBarrelIdx = -1;
          r.path = null;
          r.repathTimer = 0;
        } else {
          r.stealTimer += dt;
          if (r.stealTimer >= def.stealTime) {
            var stolen = Math.min(targetB.loot, def.stealAmount);
            targetB.loot -= stolen;
            if (targetB.loot < 0.001) targetB.loot = 0;
            r.carryingLoot += stolen;
            r.stealTimer = 0;
            r.aiState = "escape";
            r.path = null;
            r.repathTimer = 0;
            G.addFloatingText(state, r.x * T, r.y * T - 10, "-" + Math.round(stolen) + " loot!", "#fb923c");
          }
        }
        continue;
      }

      // State: APPROACH
      if (r.aiState === "approach") {
        var tb = r.targetBarrelIdx >= 0 ? grid[r.targetBarrelIdx] : null;
        if (!tb || tb.type !== "barrel" || tb.loot <= 0) {
          r.targetBarrelIdx = findNearestLootBarrel(state, gx, gy, -1);
          tb = r.targetBarrelIdx >= 0 ? grid[r.targetBarrelIdx] : null;
          r.path = null;
          r.repathTimer = 0;
        }

        if (!tb) {
          r.aiState = "escape";
          r.path = null;
          r.repathTimer = 0;
        } else {
          // If on or orthogonally adjacent to target barrel, start stealing
          var manhattan = Math.abs(gx - tb.x) + Math.abs(gy - tb.y);
          if (manhattan <= 1) {
            r.aiState = "steal";
            r.stealTimer = 0;
            r.path = null;
            continue;
          }

          if ((r.path === null && r.repathTimer <= 0) || (r.path !== null && (r.pathIdx >= r.path.length || r.repathTimer <= 0))) {
            r.repathTimer = 0.55 + (r.id % 7) * 0.05;
            var p = G.findPath(state, gx, gy, tb.x, tb.y, {
              avoidTurrets: def.avoidsTurrets,
              isTunneler: r.type === "tunneler",
              isEscape: false
            });
            if (!p) {
              // Target barrel unreachable (e.g. sealed in Bedrock Vaults); try another or retreat
              var altIdx = findNearestLootBarrel(state, gx, gy, r.targetBarrelIdx);
              if (altIdx >= 0) {
                r.targetBarrelIdx = altIdx;
                var altB = grid[altIdx];
                p = G.findPath(state, gx, gy, altB.x, altB.y, {
                  avoidTurrets: def.avoidsTurrets,
                  isTunneler: r.type === "tunneler",
                  isEscape: false
                });
              }
              if (!p) {
                r.aiState = "escape";
                r.path = null;
                r.repathTimer = 0.65;
              }
            }
            if (p) {
              r.path = p;
              r.pathIdx = p.length > 1 ? 1 : 0;
            }
          }
        }
      }

      // State: ESCAPE or HACKED
      if (r.aiState === "escape" || r.aiState === "hacked") {
        if (gx === 0 || gx === W - 1 || gy === 0 || gy === H - 1) {
          if (r.aiState === "escape" && r.carryingLoot > 0) {
            var lost = r.carryingLoot;
            state.stats.lootStolen += lost;
            state.nightLootStolen += lost;
            state.stats.raidersEscaped++;
            G.addEvent(
              state,
              "A " + def.name + " (" + r.tag + ") stole " + Math.round(lost) + " loot!",
              "danger"
            );
            if (lost >= 20) {
              var dropPlayers = lost >= 35 ? 2 : 1;
              state.players = Math.max(0, state.players - dropPlayers);
              G.addEvent(
                state,
                dropPlayers + " player" + (dropPlayers > 1 ? "s" : "") + " left after the raid!",
                "warn"
              );
            }
          }
          raiders.splice(i, 1);
          continue;
        }

        if ((r.path === null && r.repathTimer <= 0) || (r.path !== null && (r.pathIdx >= r.path.length || r.repathTimer <= 0))) {
          r.repathTimer = 0.6 + (r.id % 7) * 0.05;
          var exitTile = pickNearestBorderTile(state, gx, gy);
          var ep = G.findPath(state, gx, gy, exitTile.x, exitTile.y, {
            avoidTurrets: def.avoidsTurrets,
            isTunneler: r.type === "tunneler",
            isEscape: true
          });
          if (!ep) {
            r.path = null;
            r.repathTimer = 0.65;
          } else {
            r.path = ep;
            r.pathIdx = ep.length > 1 ? 1 : 0;
          }
        }
      }

      // Follow path / break destructible blocks in the way
      if (r.path && r.pathIdx < r.path.length) {
        var nextIdx = r.path[r.pathIdx];
        var nx = nextIdx % W;
        var ny = (nextIdx - nx) / W;
        var nextBlk = grid[nextIdx];

        if (nextBlk && nextBlk.type !== "trap") {
          var nextDef = G.BLOCKS[nextBlk.type];
          if (nextDef.indestructible) {
            // Vault placed in path; repath immediately
            r.path = null;
            r.repathTimer = 0;
          } else if (r.aiState === "approach" && nextIdx === r.targetBarrelIdx && nextBlk.loot > 0) {
            r.aiState = "steal";
            r.stealTimer = 0;
          } else {
            // Stop and attack blocking structure
            nextBlk.hp -= def.wallDmg * dt;
            if (Math.random() < dt * 4) {
              spawnParticles(state, (nx + 0.5) * T, (ny + 0.5) * T, nextDef.border, 1);
            }
            if (nextBlk.hp <= 0) {
              if (nextBlk.loot > 0) {
                var lostBarrelLoot = nextBlk.loot;
                state.stats.lootStolen += lostBarrelLoot;
                state.nightLootStolen += lostBarrelLoot;
                G.addEvent(
                  state,
                  "A " + def.name + " smashed a barrel (" + Math.round(lostBarrelLoot) + " loot lost)!",
                  "danger"
                );
              }
              grid[nextIdx] = null;
              state.dirtyGrid = true;
              spawnParticles(state, (nx + 0.5) * T, (ny + 0.5) * T, nextDef.color, 7);
            }
          }
        } else {
          // Move smoothly toward next tile center
          var tx = nx + 0.5;
          var ty = ny + 0.5;
          var mdx = tx - r.x;
          var mdy = ty - r.y;
          var dist = Math.sqrt(mdx * mdx + mdy * mdy);
          var step = def.speed * speedMult * dt;
          if (dist <= step || dist < 0.0001) {
            r.x = tx;
            r.y = ty;
            r.pathIdx++;
          } else {
            r.x += (mdx / dist) * step;
            r.y += (mdy / dist) * step;
          }
        }
      }
    }

    // 4. Update Projectiles
    var projs = state.projectiles;
    for (i = projs.length - 1; i >= 0; i--) {
      projs[i].life -= dt;
      if (projs[i].life <= 0) projs.splice(i, 1);
    }

    // 5. Update Particles
    var parts = state.particles;
    for (i = parts.length - 1; i >= 0; i--) {
      var pt = parts[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      pt.life -= dt;
      if (pt.life <= 0) parts.splice(i, 1);
    }

    // 6. Update Floating Texts
    var fts = state.floatingTexts;
    for (i = fts.length - 1; i >= 0; i--) {
      var ft = fts[i];
      ft.y -= 26 * dt;
      ft.timer -= dt;
      if (ft.timer <= 0) fts.splice(i, 1);
    }

    // 7. Game Over check: triggers only when loot is zero AND no raider is carrying loot
    if (state.hadBarrelLoot) {
      var anyRaiderCarrying = false;
      for (i = 0; i < raiders.length; i++) {
        if (raiders[i].carryingLoot > 0) {
          anyRaiderCarrying = true;
          break;
        }
      }
      if (!anyRaiderCarrying) {
        var summary = G.getLootSummary(state);
        if (summary.total <= 0 && summary.barrelLoot <= 0 && summary.vaultLoot <= 0) {
          state.gameOver = true;
          G.addEvent(state, "SERVER WIPED! Your last barrel was emptied and loot hit 0.", "danger");
        }
      }
    }
  };

  G.renderBase = function (ctx, state, hoverTile) {
    // 1. Dark grid floor
    ctx.fillStyle = "#111827";
    ctx.fillRect(0, 0, CW, CH);

    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1;
    ctx.beginPath();
    var x, y;
    for (x = 0; x <= W; x++) {
      var gxLine = x * T + 0.5;
      ctx.moveTo(gxLine, 0);
      ctx.lineTo(gxLine, CH);
    }
    for (y = 0; y <= H; y++) {
      var gyLine = y * T + 0.5;
      ctx.moveTo(0, gyLine);
      ctx.lineTo(CW, gyLine);
    }
    ctx.stroke();

    // Subtle border highlight
    ctx.strokeStyle = "#263449";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, CW - 2, CH - 2);

    // 2. Blocks
    var grid = state.grid;
    var storageCaps = G.getStorageCaps(state);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (var i = 0; i < grid.length; i++) {
      var b = grid[i];
      if (!b) continue;

      var def = G.BLOCKS[b.type];
      var px = b.x * T;
      var py = b.y * T;

      // Block body + chunky border
      ctx.fillStyle = def.color;
      ctx.fillRect(px + 1, py + 1, T - 2, T - 2);
      ctx.strokeStyle = def.border;
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 2, py + 2, T - 4, T - 4);

      // Emoji icon
      ctx.font = "13px sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(def.emoji, px + T * 0.5, py + T * 0.5 + 0.5);

      // Loot fill bar on barrels & vaults
      if (b.type === "barrel" || b.type === "vault") {
        var cap = b.type === "barrel" ? storageCaps.barrelCap : storageCaps.vaultCap;
        var fillFrac = cap > 0 ? Math.max(0, Math.min(1, b.loot / cap)) : 0;
        ctx.fillStyle = "rgba(0,0,0,0.65)";
        ctx.fillRect(px + 3, py + T - 6, T - 6, 3.5);
        if (fillFrac > 0) {
          ctx.fillStyle = b.type === "barrel" ? "#fbbf24" : "#c084fc";
          ctx.fillRect(px + 3, py + T - 6, (T - 6) * fillFrac, 3.5);
        }
      }

      // Trap uses pips
      if (b.type === "trap") {
        for (var u = 0; u < b.usesLeft; u++) {
          ctx.fillStyle = "#fca5a5";
          ctx.fillRect(px + 4 + u * 6, py + T - 5, 4, 2.5);
        }
      }

      // Offline turret red badge
      if (b.type === "turret" && (!b.powered || !state.serverOnline)) {
        ctx.fillStyle = "rgba(15, 23, 42, 0.58)";
        ctx.fillRect(px + 1, py + 1, T - 2, T - 2);
        ctx.fillStyle = "#dc2626";
        ctx.fillRect(px + 2, py + T - 10, T - 4, 8);
        ctx.font = "bold 7px monospace";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(state.serverOnline ? "NO CPU" : "OFF", px + T * 0.5, py + T - 5.5);
      }

      // Damaged HP bar
      if (!def.indestructible && b.hp < b.maxHp) {
        var hpFrac = Math.max(0, b.hp / b.maxHp);
        ctx.fillStyle = "rgba(0,0,0,0.7)";
        ctx.fillRect(px + 2, py + 2, T - 4, 3);
        ctx.fillStyle = hpFrac > 0.5 ? "#22c55e" : hpFrac > 0.25 ? "#f59e0b" : "#ef4444";
        ctx.fillRect(px + 2, py + 2, (T - 4) * hpFrac, 3);
      }
    }

    // 3. Hover preview & turret range preview
    if (hoverTile && hoverTile.x >= 0 && hoverTile.x < W && hoverTile.y >= 0 && hoverTile.y < H) {
      var hx = hoverTile.x;
      var hy = hoverTile.y;
      var hpx = hx * T;
      var hpy = hy * T;
      var existing = grid[hy * W + hx];
      var tool = state.selectedTool;

      // Show existing turret range subtly on hover
      if (existing && existing.type === "turret") {
        ctx.beginPath();
        ctx.arc(hpx + T * 0.5, hpy + T * 0.5, G.BLOCKS.turret.range * T, 0, Math.PI * 2);
        ctx.fillStyle = existing.powered ? "rgba(56, 189, 248, 0.08)" : "rgba(239, 68, 68, 0.08)";
        ctx.fill();
        ctx.strokeStyle = existing.powered ? "rgba(56, 189, 248, 0.45)" : "rgba(239, 68, 68, 0.45)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      if (tool === "erase") {
        ctx.fillStyle = existing ? "rgba(239, 68, 68, 0.35)" : "rgba(148, 163, 184, 0.14)";
        ctx.fillRect(hpx + 1, hpy + 1, T - 2, T - 2);
        ctx.strokeStyle = existing ? "#f87171" : "#64748b";
        ctx.lineWidth = 2;
        ctx.strokeRect(hpx + 1, hpy + 1, T - 2, T - 2);
      } else if (G.BLOCKS[tool]) {
        var tBlock = G.BLOCKS[tool];
        if (!cachedBlockCounts || cachedBlockCountsGrid !== grid) {
          cachedBlockCounts = G.countBlocks(state);
          cachedBlockCountsGrid = grid;
        }
        var valid = !existing && cachedBlockCounts.total < G.getRamCap(state) && state.money >= tBlock.cost;

        if (tool === "turret") {
          ctx.beginPath();
          ctx.arc(hpx + T * 0.5, hpy + T * 0.5, G.BLOCKS.turret.range * T, 0, Math.PI * 2);
          ctx.fillStyle = valid ? "rgba(56, 189, 248, 0.12)" : "rgba(239, 68, 68, 0.10)";
          ctx.fill();
          ctx.strokeStyle = valid ? "rgba(56, 189, 248, 0.65)" : "rgba(239, 68, 68, 0.55)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        ctx.fillStyle = valid ? "rgba(34, 197, 94, 0.32)" : "rgba(239, 68, 68, 0.36)";
        ctx.fillRect(hpx + 1, hpy + 1, T - 2, T - 2);
        ctx.strokeStyle = valid ? "#4ade80" : "#f87171";
        ctx.lineWidth = 2;
        ctx.strokeRect(hpx + 1, hpy + 1, T - 2, T - 2);

        ctx.save();
        ctx.globalAlpha = 0.7;
        ctx.font = "13px sans-serif";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(tBlock.emoji, hpx + T * 0.5, hpy + T * 0.5 + 0.5);
        ctx.restore();
      }
    }

    // 4. Raiders
    var raiders = state.raiders;
    var pingActive = state.inboxPingTimer > 0;
    var pingPhase = pingActive ? (1 - (state.inboxPingTimer % 1)) : 0;

    for (i = 0; i < raiders.length; i++) {
      var r = raiders[i];
      var rDef = G.RAIDERS[r.type];
      var rx = r.x * T;
      var ry = r.y * T;

      // Inbox-Triage radar ping rings
      if (pingActive) {
        var ringR = 10 + pingPhase * 18;
        ctx.beginPath();
        ctx.arc(rx, ry, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(56, 189, 248, " + (1 - pingPhase).toFixed(2) + ")";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Raider body circle
      ctx.beginPath();
      ctx.arc(rx, ry, 9, 0, Math.PI * 2);
      ctx.fillStyle = r.hitFlash > 0 ? "#ffffff" : (r.aiState === "hacked" ? "#22d3ee" : rDef.color);
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Raider emoji
      ctx.font = "11px sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(rDef.emoji, rx, ry + 0.5);

      // Carried loot sack icon
      if (r.carryingLoot > 0) {
        ctx.font = "10px sans-serif";
        ctx.fillText("💰", rx + 10, ry - 4);
      }

      // Steal progress bar
      if (r.aiState === "steal") {
        var sFrac = Math.min(1, r.stealTimer / rDef.stealTime);
        ctx.fillStyle = "rgba(0,0,0,0.75)";
        ctx.fillRect(rx - 11, ry + 11, 22, 4);
        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(rx - 10, ry + 12, 20 * sFrac, 2);
      }

      // Raider HP bar (if damaged)
      if (r.hp < r.maxHp) {
        var rHpFrac = Math.max(0, r.hp / r.maxHp);
        ctx.fillStyle = "rgba(0,0,0,0.75)";
        ctx.fillRect(rx - 10, ry - 15, 20, 3);
        ctx.fillStyle = rHpFrac > 0.5 ? "#4ade80" : "#f87171";
        ctx.fillRect(rx - 10, ry - 15, 20 * rHpFrac, 3);
      }

      // Floating gamer tag
      ctx.font = "bold 9px monospace";
      ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
      var tagY = r.hp < r.maxHp ? ry - 22 : ry - 17;
      var tagW = r.tag.length * 5.4 + 6;
      ctx.fillRect(rx - tagW * 0.5, tagY - 5.5, tagW, 11);
      ctx.fillStyle = r.aiState === "hacked" ? "#67e8f9" : "#e2e8f0";
      ctx.fillText(r.tag, rx, tagY);
    }

    // 5. Projectiles
    var projs = state.projectiles;
    ctx.lineCap = "round";
    for (i = 0; i < projs.length; i++) {
      var pr = projs[i];
      var alpha = Math.max(0, pr.life / pr.maxLife);
      ctx.strokeStyle = "rgba(56, 189, 248, " + alpha.toFixed(2) + ")";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pr.x, pr.y);
      ctx.lineTo(pr.tx, pr.ty);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 255, 255, " + alpha.toFixed(2) + ")";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(pr.x, pr.y);
      ctx.lineTo(pr.tx, pr.ty);
      ctx.stroke();
    }

    // 6. Particles
    var parts = state.particles;
    for (i = 0; i < parts.length; i++) {
      var pt = parts[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
      ctx.restore();
    }

    // 7. Subtle Day/Night tint overlay
    var dayFrac = (state.dayTime % G.DAY_SECONDS) / G.DAY_SECONDS;
    var nightAlpha = 0;
    if (state.isNight) {
      // Smooth ramp at dusk and dawn
      var duskEnd = G.NIGHT_START_FRAC + 0.05;
      var dawnStart = 0.95;
      if (dayFrac < duskEnd) {
        nightAlpha = 0.26 * Math.max(0, (dayFrac - G.NIGHT_START_FRAC) / 0.05);
      } else if (dayFrac > dawnStart) {
        nightAlpha = 0.26 * Math.max(0, (1 - dayFrac) / 0.05);
      } else {
        nightAlpha = 0.26;
      }
    }
    if (nightAlpha > 0.005) {
      ctx.fillStyle = "rgba(10, 18, 48, " + nightAlpha.toFixed(3) + ")";
      ctx.fillRect(0, 0, CW, CH);
    }

    // 8. Floating texts (drawn above night tint for crisp readability)
    var fts = state.floatingTexts;
    ctx.font = "bold 11px monospace";
    for (i = 0; i < fts.length; i++) {
      var ft = fts[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.timer / ft.maxTimer);
      ctx.fillStyle = "#0f172a";
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // 9. Crew speech bubbles at top-left of canvas
    var bubbles = state.speechBubbles;
    if (bubbles && bubbles.length > 0) {
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      var byPos = 12;
      var maxShown = Math.min(3, bubbles.length);
      for (i = 0; i < maxShown; i++) {
        var sb = bubbles[i];
        var cDef = findCrewDef(sb.crewId);
        var label = (cDef ? cDef.emoji + " " + cDef.name + ": " : "") + sb.text;
        ctx.font = "bold 11px sans-serif";
        var bw = Math.min(CW - 24, ctx.measureText(label).width + 20);
        var bh = 26;
        var bAlpha = sb.timer < 0.5 ? Math.max(0, sb.timer / 0.5) : 1;

        ctx.save();
        ctx.globalAlpha = bAlpha;
        ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
        ctx.fillRect(12, byPos, bw, bh);
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(12, byPos, bw, bh);
        ctx.fillStyle = "#f1f5f9";
        ctx.fillText(label, 22, byPos + bh * 0.5);
        ctx.restore();

        byPos += bh + 6;
      }
      ctx.textAlign = "center";
    }
  };
})();
