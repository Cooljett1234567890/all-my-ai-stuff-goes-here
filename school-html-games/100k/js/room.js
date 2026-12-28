/* 100K — Walkable Cozy SoCal Bedroom (classic script, window.G) */
(function () {
  var G = (window.G = window.G || {});

  // Room interior walkable bounds (960 x 672 canvas)
  var ROOM_LEFT = 52;
  var ROOM_RIGHT = 908;
  var ROOM_TOP = 84;
  var ROOM_BOTTOM = 626;
  var PLAYER_R = 14;
  var PLAYER_SPEED = 215;

  // Static solid furniture AABBs (x, y, w, h)
  var STATIC_SOLIDS = [
    { id: "desk", x: 340, y: 84, w: 270, h: 84 },
    { id: "bed", x: 56, y: 215, w: 140, h: 170 },
    { id: "tv", x: 818, y: 205, w: 86, h: 140 },
    { id: "shelf", x: 824, y: 372, w: 80, h: 102 },
    { id: "printer", x: 776, y: 516, w: 120, h: 98 },
    { id: "lemonade", x: 326, y: 594, w: 72, h: 28 }
  ];

  // Conditional decoration solids (active only when owned)
  var DECOR_SOLIDS = {
    mini_fridge: { x: 738, y: 84, w: 62, h: 64 },
    cat_tree: { x: 122, y: 476, w: 84, h: 86 },
    lava_lamp: { x: 256, y: 86, w: 48, h: 48 }
  };

  // Interactive station definitions
  var STATIONS = {
    desk: {
      id: "desk",
      cx: 475,
      cy: 174,
      walkX: 475,
      walkY: 204,
      radius: 105,
      clickBox: { x: 332, y: 80, w: 286, h: 132 }
    },
    bed: {
      id: "bed",
      cx: 198,
      cy: 300,
      walkX: 222,
      walkY: 300,
      radius: 95,
      clickBox: { x: 52, y: 210, w: 152, h: 180 }
    },
    door: {
      id: "door",
      cx: 480,
      cy: 584,
      walkX: 480,
      walkY: 548,
      radius: 98,
      clickBox: { x: 408, y: 542, w: 144, h: 98 }
    }
  };

  // Precomputed Creeper 8x8 pixel pattern (1 = dark face, 0 = green)
  var CREEPER_FACE = [
    0, 0, 0, 0, 0, 0, 0, 0,
    0, 1, 1, 0, 0, 1, 1, 0,
    0, 1, 1, 0, 0, 1, 1, 0,
    0, 0, 0, 1, 1, 0, 0, 0,
    0, 0, 1, 1, 1, 1, 0, 0,
    0, 0, 1, 1, 1, 1, 0, 0,
    0, 0, 1, 0, 0, 1, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0
  ];

  // Precomputed subtle snack wrappers on the floor
  var SNACK_WRAPPERS = [
    { x: 312, y: 238, rot: 0.4, c1: "#ef4444", c2: "#fde047" },
    { x: 646, y: 196, rot: -0.6, c1: "#3b82f6", c2: "#e0f2fe" },
    { x: 244, y: 416, rot: 0.9, c1: "#22c55e", c2: "#dcfce7" },
    { x: 734, y: 472, rot: -0.25, c1: "#a855f7", c2: "#f3e8ff" },
    { x: 592, y: 546, rot: 0.2, c1: "#f97316", c2: "#ffedd5" }
  ];

  // Precomputed stars visible through the SoCal window at night
  var WINDOW_STARS = [
    { x: 92, y: 24, r: 1.3, p: 0.2 },
    { x: 118, y: 36, r: 1.1, p: 1.5 },
    { x: 144, y: 22, r: 1.5, p: 2.8 },
    { x: 172, y: 31, r: 1.0, p: 0.9 },
    { x: 198, y: 23, r: 1.4, p: 3.4 },
    { x: 214, y: 40, r: 1.1, p: 4.1 },
    { x: 132, y: 46, r: 1.0, p: 2.1 },
    { x: 184, y: 48, r: 1.2, p: 5.0 }
  ];

  // Module-local animation & interaction state (keeps window.G state serializable)
  var animTime = 0;
  var walkPhase = 0;
  var activePrompt = null; // { stationId, text, x, y }
  var clickTarget = null;  // { x, y, stationId }
  var nextCatHopCooldown = 16;

  // Fixed confetti pool for decoration unboxing celebration
  var CONFETTI_MAX = 36;
  var confetti = [];
  for (var ci = 0; ci < CONFETTI_MAX; ci++) {
    confetti.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, color: "#fff", life: 0, maxLife: 1, size: 4 });
  }
  var CONFETTI_COLORS = ["#f43f5e", "#f59e0b", "#22c55e", "#38bdf8", "#a855f7", "#fde047"];

  function spawnConfetti(x, y) {
    for (var i = 0; i < CONFETTI_MAX; i++) {
      var p = confetti[i];
      var ang = (Math.PI * 2 * i) / CONFETTI_MAX + (Math.random() - 0.5) * 0.4;
      var spd = 45 + Math.random() * 110;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd - 45;
      p.color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      p.life = 0.8 + Math.random() * 0.6;
      p.maxLife = p.life;
      p.size = 3 + Math.random() * 3;
    }
  }

  function circleIntersectsAABB(cx, cy, r, box) {
    var closestX = cx < box.x ? box.x : (cx > box.x + box.w ? box.x + box.w : cx);
    var closestY = cy < box.y ? box.y : (cy > box.y + box.h ? box.y + box.h : cy);
    var dx = cx - closestX;
    var dy = cy - closestY;
    return (dx * dx + dy * dy) < (r * r);
  }

  function collidesWithFurniture(cx, cy, r, state) {
    if (cx - r < ROOM_LEFT || cx + r > ROOM_RIGHT || cy - r < ROOM_TOP || cy + r > ROOM_BOTTOM) {
      return true;
    }
    for (var i = 0; i < STATIC_SOLIDS.length; i++) {
      if (circleIntersectsAABB(cx, cy, r, STATIC_SOLIDS[i])) return true;
    }
    var dec = state.decorations;
    if (dec) {
      if (dec.mini_fridge && circleIntersectsAABB(cx, cy, r, DECOR_SOLIDS.mini_fridge)) return true;
      if (dec.cat_tree && circleIntersectsAABB(cx, cy, r, DECOR_SOLIDS.cat_tree)) return true;
      if (dec.lava_lamp && circleIntersectsAABB(cx, cy, r, DECOR_SOLIDS.lava_lamp)) return true;
    }
    return false;
  }

  function moveWithSlide(obj, dx, dy, r, state) {
    var nx = obj.px + dx;
    if (!collidesWithFurniture(nx, obj.py, r, state)) {
      obj.px = nx;
    }
    var ny = obj.py + dy;
    if (!collidesWithFurniture(obj.px, ny, r, state)) {
      obj.py = ny;
    }
  }

  function getStationPrompt(state, stationId) {
    if (stationId === "desk") {
      if (state.room.carryingBox) {
        return "Open / Install at Desk [E]";
      }
      return "Sit at Desk (Base Mode) [E]";
    }
    if (stationId === "bed") {
      return "Sleep in Bed [E]";
    }
    if (stationId === "door") {
      if (state.doorBoxes.length > 0 && !state.room.carryingBox) {
        return "Pick up Delivery Box [E]";
      }
      if (state.doorBoxes.length > 0 && state.room.carryingBox) {
        return "Take current box to Desk first!";
      }
      return null;
    }
    return null;
  }

  function updateActivePrompt(state) {
    var px = state.room.px;
    var py = state.room.py;
    var best = null;
    var bestDist = Infinity;

    var ids = ["desk", "bed", "door"];
    for (var i = 0; i < ids.length; i++) {
      var st = STATIONS[ids[i]];
      var txt = getStationPrompt(state, st.id);
      if (!txt) continue;
      var dx = px - st.cx;
      var dy = py - st.cy;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= st.radius && dist < bestDist) {
        bestDist = dist;
        best = {
          stationId: st.id,
          text: txt,
          x: st.cx,
          y: st.id === "desk" ? 196 : (st.id === "bed" ? 210 : 532)
        };
      }
    }
    activePrompt = best;
  }

  function triggerStation(state, stationId) {
    if (!stationId) return false;

    if (stationId === "door") {
      if (state.doorBoxes.length > 0 && !state.room.carryingBox) {
        var box = state.doorBoxes.shift();
        state.room.carryingBox = box;
        if (G.showToast) {
          G.showToast(state, "Carrying " + box.name + " — bring it to your Desk!", 3.2);
        }
        return true;
      }
      if (state.doorBoxes.length > 0 && state.room.carryingBox) {
        if (G.showToast) {
          G.showToast(state, "Hands full! Bring " + state.room.carryingBox.name + " to your Desk.", 2.4);
        }
        return false;
      }
      return false;
    }

    if (stationId === "desk") {
      if (state.room.carryingBox) {
        var carry = state.room.carryingBox;
        if (carry.kind === "decor") {
          state.decorations[carry.itemId] = true;
          state.room.carryingBox = null;
          state.stats.ordersCompleted = (state.stats.ordersCompleted || 0) + 1;
          var newSolid = DECOR_SOLIDS[carry.itemId];
          if (newSolid && state.room.kittens) {
            for (var ki = 0; ki < state.room.kittens.length; ki++) {
              var kt = state.room.kittens[ki];
              if (kt.state !== "keyboard" && circleIntersectsAABB(kt.x, kt.y, 11, newSolid)) {
                kt.x = 460;
                kt.y = 360;
              }
            }
          }
          spawnConfetti(475, 160);
          if (G.addEvent) {
            G.addEvent(state, "Unboxed " + carry.name + "! Your bedroom looks awesome.", "good");
          }
          if (G.showToast) {
            G.showToast(state, "✨ Installed " + carry.name + " in your bedroom!", 3.4);
          }
          if (G.saveGame) G.saveGame(state);
          return true;
        } else {
          // Hardware part -> launch PC Install Minigame
          if (G.startInstallMinigame) {
            G.startInstallMinigame(state, carry);
          } else if (G.showToast) {
            G.showToast(state, "Install minigame unavailable.", 2.0);
          }
          return true;
        }
      } else {
        state.mode = "base";
        clickTarget = null;
        return true;
      }
    }

    if (stationId === "bed") {
      if (G.triggerSleep) {
        G.triggerSleep(state);
        return true;
      }
      return false;
    }

    return false;
  }

  function updateKittens(state, dt) {
    var room = state.room;
    var kittens = room.kittens;
    if (!kittens || !kittens.length) return;

    // Keyboard block timer countdown
    if (room.keyboardBlockTimer > 0) {
      room.keyboardBlockTimer -= dt;
      if (room.keyboardBlockTimer <= 0) {
        room.keyboardBlockTimer = 0;
        room.keyboardCatName = "";
        for (var j = 0; j < kittens.length; j++) {
          if (kittens[j].state === "keyboard") {
            kittens[j].state = "wander";
            kittens[j].x = 442 + (j * 22);
            kittens[j].y = 224;
            kittens[j].vx = (Math.random() < 0.5 ? -1 : 1) * (24 + Math.random() * 18);
            kittens[j].vy = 20 + Math.random() * 14;
            kittens[j].timer = 3 + Math.random() * 3;
          }
        }
      }
    } else if (!state.install) {
      // Occasionally hop onto the desk keyboard (50% less often if cat_tree owned)
      nextCatHopCooldown -= dt;
      if (nextCatHopCooldown <= 0) {
        var hasTree = !!(state.decorations && state.decorations.cat_tree);
        nextCatHopCooldown = hasTree ? (36 + Math.random() * 20) : (18 + Math.random() * 12);
        var chosen = kittens[Math.floor(Math.random() * kittens.length)];
        if (chosen) {
          chosen.state = "keyboard";
          chosen.x = 440;
          chosen.y = 144;
          chosen.vx = 0;
          chosen.vy = 0;
          room.keyboardBlockTimer = 2.4;
          room.keyboardCatName = chosen.name;
          clickTarget = null;
        }
      }
    }

    // Wander movement
    var catR = 11;
    for (var i = 0; i < kittens.length; i++) {
      var k = kittens[i];
      if (k.state === "keyboard") {
        k.x = 440;
        k.y = 144;
        continue;
      }

      k.timer -= dt;
      if (k.timer <= 0) {
        if (k.state === "rest") {
          k.state = "wander";
          var angle = Math.random() * Math.PI * 2;
          var spd = 22 + Math.random() * 20;
          k.vx = Math.cos(angle) * spd;
          k.vy = Math.sin(angle) * spd;
          k.timer = 2.5 + Math.random() * 3.5;
        } else if (Math.random() < 0.35) {
          k.state = "rest";
          k.vx = 0;
          k.vy = 0;
          k.timer = 2.0 + Math.random() * 2.5;
        } else {
          // Slight bias toward cat tree if owned
          if (state.decorations && state.decorations.cat_tree && Math.random() < 0.35) {
            var tx = 225 - k.x;
            var ty = 520 - k.y;
            var td = Math.sqrt(tx * tx + ty * ty) || 1;
            k.vx = (tx / td) * 28;
            k.vy = (ty / td) * 28;
          } else {
            var a2 = Math.random() * Math.PI * 2;
            var s2 = 22 + Math.random() * 20;
            k.vx = Math.cos(a2) * s2;
            k.vy = Math.sin(a2) * s2;
          }
          k.timer = 2.5 + Math.random() * 3.5;
        }
      }

      if (k.state === "wander") {
        var nx = k.x + k.vx * dt;
        var ny = k.y + k.vy * dt;
        if (collidesWithFurniture(nx, k.y, catR, state)) {
          k.vx = -k.vx;
        } else {
          k.x = nx;
        }
        if (collidesWithFurniture(k.x, ny, catR, state)) {
          k.vy = -k.vy;
        } else {
          k.y = ny;
        }
      }
    }
  }

  function updateConfetti(dt) {
    for (var i = 0; i < CONFETTI_MAX; i++) {
      var p = confetti[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += 160 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  // --- PUBLIC API: resetRoomTransient ---
  G.resetRoomTransient = function () {
    animTime = 0;
    walkPhase = 0;
    activePrompt = null;
    clickTarget = null;
    nextCatHopCooldown = 16;
    for (var i = 0; i < CONFETTI_MAX; i++) {
      confetti[i].active = false;
      confetti[i].life = 0;
    }
  };

  // --- PUBLIC API: updateRoom ---
  G.updateRoom = function (state, dt, keys) {
    animTime += dt;
    updateConfetti(dt);
    updateKittens(state, dt);

    var room = state.room;
    var ix = 0;
    var iy = 0;

    if (keys) {
      if (keys.KeyW || keys.ArrowUp || keys.w || keys.arrowup) iy -= 1;
      if (keys.KeyS || keys.ArrowDown || keys.s || keys.arrowdown) iy += 1;
      if (keys.KeyA || keys.ArrowLeft || keys.a || keys.arrowleft) ix -= 1;
      if (keys.KeyD || keys.ArrowRight || keys.d || keys.arrowright) ix += 1;
    }

    if (ix !== 0 || iy !== 0) {
      clickTarget = null;
    }

    // Keyboard-sit kitten briefly pauses WASD movement (funny, never locks state!)
    if (room.keyboardBlockTimer > 0) {
      ix = 0;
      iy = 0;
      clickTarget = null;
    }

    var moving = false;
    if (ix !== 0 || iy !== 0) {
      var len = Math.sqrt(ix * ix + iy * iy);
      var dx = (ix / len) * PLAYER_SPEED * dt;
      var dy = (iy / len) * PLAYER_SPEED * dt;
      moveWithSlide(room, dx, dy, PLAYER_R, state);
      moving = true;

      if (Math.abs(ix) > Math.abs(iy)) {
        room.facing = ix < 0 ? "left" : "right";
      } else {
        room.facing = iy < 0 ? "up" : "down";
      }
    } else if (clickTarget) {
      var cdx = clickTarget.x - room.px;
      var cdy = clickTarget.y - room.py;
      var cdist = Math.sqrt(cdx * cdx + cdy * cdy);
      var st = STATIONS[clickTarget.stationId];
      var sdx = room.px - st.cx;
      var sdy = room.py - st.cy;
      var sdist = Math.sqrt(sdx * sdx + sdy * sdy);

      if (cdist < 14 || sdist <= st.radius * 0.85) {
        var targetStation = clickTarget.stationId;
        clickTarget = null;
        triggerStation(state, targetStation);
      } else {
        var step = Math.min(cdist, PLAYER_SPEED * dt);
        var prevX = room.px;
        var prevY = room.py;
        moveWithSlide(room, (cdx / cdist) * step, (cdy / cdist) * step, PLAYER_R, state);
        if (Math.abs(room.px - prevX) < 0.05 && Math.abs(room.py - prevY) < 0.05) {
          // Blocked by obstacle during auto-walk; cancel cleanly
          clickTarget = null;
        } else {
          moving = true;
          if (Math.abs(cdx) > Math.abs(cdy)) {
            room.facing = cdx < 0 ? "left" : "right";
          } else {
            room.facing = cdy < 0 ? "up" : "down";
          }
        }
      }
    }

    if (moving) {
      walkPhase += dt * 11;
    } else {
      walkPhase = 0;
    }

    updateActivePrompt(state);
  };

  // --- PUBLIC API: interactRoom ---
  G.interactRoom = function (state) {
    updateActivePrompt(state);
    if (!activePrompt) return false;
    return triggerStation(state, activePrompt.stationId);
  };

  // --- PUBLIC API: handleRoomClick ---
  G.handleRoomClick = function (state, canvasX, canvasY) {
    var ids = ["door", "desk", "bed"];
    for (var i = 0; i < ids.length; i++) {
      var st = STATIONS[ids[i]];
      var b = st.clickBox;
      if (canvasX >= b.x && canvasX <= b.x + b.w && canvasY >= b.y && canvasY <= b.y + b.h) {
        var dx = state.room.px - st.cx;
        var dy = state.room.py - st.cy;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= st.radius) {
          clickTarget = null;
          return triggerStation(state, st.id);
        } else {
          // Walk cleanly to station and interact upon arrival
          clickTarget = { x: st.walkX, y: st.walkY, stationId: st.id };
          return true;
        }
      }
    }
    return false;
  };

  // =========================================================================
  // RENDERING HELPERS
  // =========================================================================

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawFloorAndWalls(ctx, state) {
    var W = G.CANVAS_W;
    var H = G.CANVAS_H;

    // Warm hardwood floor base
    ctx.fillStyle = "#5c4033";
    ctx.fillRect(ROOM_LEFT, ROOM_TOP, ROOM_RIGHT - ROOM_LEFT, ROOM_BOTTOM - ROOM_TOP);

    // Subtle wooden plank lines
    ctx.strokeStyle = "rgba(42, 26, 18, 0.45)";
    ctx.lineWidth = 1;
    for (var py = ROOM_TOP + 24; py < ROOM_BOTTOM; py += 24) {
      ctx.beginPath();
      ctx.moveTo(ROOM_LEFT, py);
      ctx.lineTo(ROOM_RIGHT, py);
      ctx.stroke();
    }
    // Staggered plank joints
    ctx.strokeStyle = "rgba(42, 26, 18, 0.28)";
    for (var row = 0; row < 23; row++) {
      var y0 = ROOM_TOP + row * 24;
      var offset = (row % 2) * 58;
      for (var px = ROOM_LEFT + offset + 64; px < ROOM_RIGHT - 20; px += 116) {
        ctx.beginPath();
        ctx.moveTo(px, y0);
        ctx.lineTo(px, y0 + 24);
        ctx.stroke();
      }
    }

    // Cozy center bedroom rug
    drawRoundedRect(ctx, 276, 262, 412, 236, 14);
    ctx.fillStyle = "#26334a";
    ctx.fill();
    ctx.strokeStyle = "#3b4f73";
    ctx.lineWidth = 4;
    ctx.stroke();
    drawRoundedRect(ctx, 290, 276, 384, 208, 8);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Outer walls
    ctx.fillStyle = "#232a3b"; // top wall face
    ctx.fillRect(0, 0, W, ROOM_TOP);
    ctx.fillStyle = "#191e2b"; // side & bottom wall trim
    ctx.fillRect(0, 0, ROOM_LEFT, H);
    ctx.fillRect(ROOM_RIGHT, 0, W - ROOM_RIGHT, H);
    ctx.fillRect(0, ROOM_BOTTOM, W, H - ROOM_BOTTOM);

    // Top wall wainscot / baseboard
    ctx.fillStyle = "#364158";
    ctx.fillRect(ROOM_LEFT, ROOM_TOP - 8, ROOM_RIGHT - ROOM_LEFT, 8);

    // Room inner wall border
    ctx.strokeStyle = "#10141f";
    ctx.lineWidth = 3;
    ctx.strokeRect(ROOM_LEFT, ROOM_TOP, ROOM_RIGHT - ROOM_LEFT, ROOM_BOTTOM - ROOM_TOP);
  }

  function drawWindowAndLight(ctx, state) {
    var frac = (state.dayTime % G.DAY_SECONDS) / G.DAY_SECONDS;
    var isNight = state.isNight || frac >= G.NIGHT_START_FRAC;
    var isSunset = !isNight && frac > G.NIGHT_START_FRAC - 0.12;
    var isDawn = !isNight && frac < 0.09;

    // Window frame on top-left wall
    var wx = 78, wy = 14, ww = 152, wh = 58;
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);

    // Sky gradient
    var skyGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
    if (isNight) {
      skyGrad.addColorStop(0, "#0b1126");
      skyGrad.addColorStop(1, "#1e2a54");
    } else if (isSunset) {
      skyGrad.addColorStop(0, "#4c1d95");
      skyGrad.addColorStop(0.5, "#f97316");
      skyGrad.addColorStop(1, "#fde047");
    } else if (isDawn) {
      skyGrad.addColorStop(0, "#3b82f6");
      skyGrad.addColorStop(0.6, "#fb923c");
      skyGrad.addColorStop(1, "#fef08a");
    } else {
      skyGrad.addColorStop(0, "#2563eb");
      skyGrad.addColorStop(1, "#7dd3fc");
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(wx, wy, ww, wh);

    // Sun / Moon / Stars + SoCal palm silhouette
    if (isNight) {
      // Twinkling stars
      for (var i = 0; i < WINDOW_STARS.length; i++) {
        var st = WINDOW_STARS[i];
        var alpha = 0.45 + 0.5 * Math.sin(animTime * 2.5 + st.p);
        ctx.fillStyle = "rgba(255, 255, 230, " + alpha.toFixed(2) + ")";
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Crescent moon moving across window
      var nightProgress = (frac - G.NIGHT_START_FRAC) / (1 - G.NIGHT_START_FRAC);
      if (nightProgress < 0) nightProgress = 0;
      var mx = wx + 24 + nightProgress * (ww - 48);
      var my = wy + 24 - Math.sin(nightProgress * Math.PI) * 10;
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(mx, my, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#101a38";
      ctx.beginPath();
      ctx.arc(mx + 4, my - 2, 8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Sun arc across SoCal sky
      var dayProgress = frac / G.NIGHT_START_FRAC;
      var sx = wx + 18 + dayProgress * (ww - 36);
      var sy = wy + 38 - Math.sin(dayProgress * Math.PI) * 24;
      ctx.fillStyle = isSunset ? "#fb923c" : "#fde047";
      ctx.beginPath();
      ctx.arc(sx, sy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(254, 240, 138, 0.35)";
      ctx.beginPath();
      ctx.arc(sx, sy, 16, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tiny SoCal hills & palm silhouette along bottom of window
    ctx.fillStyle = isNight ? "#0f172a" : "#1e3a2f";
    ctx.beginPath();
    ctx.moveTo(wx, wy + wh);
    ctx.lineTo(wx, wy + wh - 10);
    ctx.quadraticCurveTo(wx + 45, wy + wh - 18, wx + 90, wy + wh - 9);
    ctx.quadraticCurveTo(wx + 125, wy + wh - 15, wx + ww, wy + wh - 8);
    ctx.lineTo(wx + ww, wy + wh);
    ctx.closePath();
    ctx.fill();

    // Palm tree silhouette on right side of window
    ctx.strokeStyle = isNight ? "#090d16" : "#14291f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx + 126, wy + wh - 8);
    ctx.quadraticCurveTo(wx + 122, wy + wh - 22, wx + 128, wy + wh - 30);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx + 128, wy + wh - 30);
    ctx.lineTo(wx + 118, wy + wh - 26);
    ctx.moveTo(wx + 128, wy + wh - 30);
    ctx.lineTo(wx + 138, wy + wh - 27);
    ctx.moveTo(wx + 128, wy + wh - 30);
    ctx.lineTo(wx + 123, wy + wh - 36);
    ctx.moveTo(wx + 128, wy + wh - 30);
    ctx.lineTo(wx + 136, wy + wh - 34);
    ctx.stroke();

    // Window mullions / panes & sill
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3;
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx + ww / 2, wy);
    ctx.lineTo(wx + ww / 2, wy + wh);
    ctx.moveTo(wx, wy + wh / 2);
    ctx.lineTo(wx + ww, wy + wh / 2);
    ctx.stroke();
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(wx - 6, wy + wh + 2, ww + 12, 5);

    // Light trapezoid cast onto the floor
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(wx + 4, ROOM_TOP);
    ctx.lineTo(wx + ww - 4, ROOM_TOP);
    ctx.lineTo(wx + ww + 58, ROOM_TOP + 132);
    ctx.lineTo(wx - 12, ROOM_TOP + 132);
    ctx.closePath();

    var lightGrad = ctx.createLinearGradient(wx, ROOM_TOP, wx, ROOM_TOP + 132);
    if (isNight) {
      lightGrad.addColorStop(0, "rgba(147, 197, 253, 0.22)");
      lightGrad.addColorStop(1, "rgba(147, 197, 253, 0.0)");
    } else if (isSunset) {
      lightGrad.addColorStop(0, "rgba(251, 146, 60, 0.28)");
      lightGrad.addColorStop(1, "rgba(251, 146, 60, 0.0)");
    } else {
      lightGrad.addColorStop(0, "rgba(254, 240, 138, 0.26)");
      lightGrad.addColorStop(1, "rgba(254, 240, 138, 0.0)");
    }
    ctx.fillStyle = lightGrad;
    ctx.fill();
    ctx.restore();
  }

  function drawPosters(ctx) {
    // 1. Minecraft Creeper Poster (x: 264..320, y: 12..68)
    var cx = 264, cy = 12, cw = 56, ch = 56;
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(cx - 2, cy - 2, cw + 4, ch + 4);
    var cell = 7;
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var dark = CREEPER_FACE[r * 8 + c] === 1;
        if (dark) {
          ctx.fillStyle = "#111827";
        } else {
          ctx.fillStyle = ((r + c) % 2 === 0) ? "#4ade80" : "#22c55e";
        }
        ctx.fillRect(cx + c * cell, cy + r * cell, cell, cell);
      }
    }
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 7px monospace";
    ctx.textAlign = "center";
    ctx.fillText("MINECRAFT", cx + cw / 2, cy + ch + 10);

    // 2. Murder Drones Poster (x: 628..690, y: 12..68)
    var mx = 628, my = 12, mw = 62, mh = 56;
    ctx.fillStyle = "#09090b";
    ctx.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
    // Dark purple/indigo backdrop
    ctx.fillStyle = "#1e1b4b";
    ctx.fillRect(mx, my, mw, mh);
    // Subtle moon/halo behind drone head
    ctx.fillStyle = "rgba(250, 204, 21, 0.16)";
    ctx.beginPath();
    ctx.arc(mx + mw / 2, my + 24, 20, 0, Math.PI * 2);
    ctx.fill();
    // Triangular wing silhouettes
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.moveTo(mx + mw / 2, my + 32);
    ctx.lineTo(mx + 6, my + 16);
    ctx.lineTo(mx + 14, my + 46);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(mx + mw / 2, my + 32);
    ctx.lineTo(mx + mw - 6, my + 16);
    ctx.lineTo(mx + mw - 14, my + 46);
    ctx.closePath();
    ctx.fill();
    // Visor head
    drawRoundedRect(ctx, mx + 17, my + 16, 28, 17, 6);
    ctx.fillStyle = "#09090b";
    ctx.fill();
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Glowing neon-yellow X eyes
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2;
    ctx.beginPath();
    // Left X
    ctx.moveTo(mx + 22, my + 21);
    ctx.lineTo(mx + 28, my + 28);
    ctx.moveTo(mx + 28, my + 21);
    ctx.lineTo(mx + 22, my + 28);
    // Right X
    ctx.moveTo(mx + 34, my + 21);
    ctx.lineTo(mx + 40, my + 28);
    ctx.moveTo(mx + 40, my + 21);
    ctx.lineTo(mx + 34, my + 28);
    ctx.stroke();

    ctx.fillStyle = "#fde047";
    ctx.font = "bold 7px monospace";
    ctx.textAlign = "center";
    ctx.fillText("MURDER DRONES", mx + mw / 2, my + mh + 10);
  }

  function drawSnackWrappers(ctx) {
    for (var i = 0; i < SNACK_WRAPPERS.length; i++) {
      var s = SNACK_WRAPPERS[i];
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.fillStyle = s.c1;
      ctx.fillRect(-6, -4, 12, 8);
      ctx.fillStyle = s.c2;
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    }
  }

  function drawBed(ctx) {
    var bx = 56, by = 215, bw = 140, bh = 170;

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.32)";
    drawRoundedRect(ctx, bx + 4, by + 6, bw, bh, 8);
    ctx.fill();

    // Wooden frame
    ctx.fillStyle = "#6b4423";
    drawRoundedRect(ctx, bx, by, bw, bh, 8);
    ctx.fill();
    ctx.strokeStyle = "#3f2612";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Mattress sheet
    ctx.fillStyle = "#e2e8f0";
    drawRoundedRect(ctx, bx + 8, by + 10, bw - 16, bh - 20, 5);
    ctx.fill();

    // Pillow at top
    ctx.fillStyle = "#f8fafc";
    drawRoundedRect(ctx, bx + 16, by + 16, bw - 32, 34, 8);
    ctx.fill();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Messy rumpled blanket (navy/teal folds)
    ctx.fillStyle = "#1d4ed8";
    ctx.beginPath();
    ctx.moveTo(bx + 8, by + 62);
    ctx.lineTo(bx + 62, by + 54);
    ctx.lineTo(bx + 105, by + 70);
    ctx.lineTo(bx + bw - 8, by + 58);
    ctx.lineTo(bx + bw - 8, by + bh - 10);
    ctx.lineTo(bx + 8, by + bh - 10);
    ctx.closePath();
    ctx.fill();

    // Blanket folded corner highlight
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.moveTo(bx + 8, by + 62);
    ctx.lineTo(bx + 62, by + 54);
    ctx.lineTo(bx + 54, by + 76);
    ctx.lineTo(bx + 8, by + 78);
    ctx.closePath();
    ctx.fill();

    // Blanket crease lines
    ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx + 26, by + 100);
    ctx.quadraticCurveTo(bx + 76, by + 92, bx + 124, by + 112);
    ctx.moveTo(bx + 18, by + 138);
    ctx.quadraticCurveTo(bx + 70, by + 148, bx + 128, by + 132);
    ctx.stroke();

    // Cute plushie on bed
    ctx.font = "22px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🧸", bx + 106, by + 44);
  }

  function drawDeskAndGear(ctx, state) {
    var dx = 340, dy = 84, dw = 270, dh = 84;
    var hasRgb = !!(state.decorations && state.decorations.rgb_strips);
    var hasChair = !!(state.decorations && state.decorations.gaming_chair);
    var hasDual = !!(state.decorations && state.decorations.dual_monitor);

    // LED strip glow around desk back edge (extra rainbow glow if rgb_strips owned!)
    ctx.save();
    if (hasRgb) {
      var hue = (animTime * 75) % 360;
      var hue2 = (hue + 120) % 360;
      var rgbGrad = ctx.createLinearGradient(dx - 16, dy, dx + dw + 16, dy);
      rgbGrad.addColorStop(0, "hsla(" + hue + ", 95%, 60%, 0.55)");
      rgbGrad.addColorStop(0.5, "hsla(" + hue2 + ", 95%, 60%, 0.55)");
      rgbGrad.addColorStop(1, "hsla(" + ((hue + 240) % 360) + ", 95%, 60%, 0.55)");
      ctx.fillStyle = rgbGrad;
      ctx.fillRect(dx - 14, dy - 10, dw + 28, 22);
      // Extra top-wall ambient RGB strip
      ctx.fillRect(ROOM_LEFT + 190, ROOM_TOP - 6, 520, 6);
    } else {
      ctx.fillStyle = "rgba(56, 189, 248, 0.28)";
      ctx.fillRect(dx - 4, dy - 6, dw + 8, 12);
    }
    ctx.restore();

    // Desk shadow
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    ctx.fillRect(dx + 4, dy + 6, dw, dh);

    // Desk surface (dark charcoal laminate)
    ctx.fillStyle = "#2b3242";
    drawRoundedRect(ctx, dx, dy, dw, dh, 5);
    ctx.fill();
    ctx.strokeStyle = hasRgb ? ("hsl(" + ((animTime * 90) % 360) + ", 90%, 62%)") : "#475569";
    ctx.lineWidth = 2;
    ctx.stroke();

    // --- Janky Server PC Tower (left side of desk: x 350..392, y 92..158) ---
    var pcX = 350, pcY = 92, pcW = 42, pcH = 66;
    ctx.fillStyle = "#111827";
    drawRoundedRect(ctx, pcX, pcY, pcW, pcH, 4);
    ctx.fill();
    ctx.strokeStyle = state.serverOnline ? "#334155" : "#7f1d1d";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Spinning fan grill on top of tower
    var fanCx = pcX + 21, fanCy = pcY + 24;
    ctx.fillStyle = "#1f2937";
    ctx.beginPath();
    ctx.arc(fanCx, fanCy, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(fanCx, fanCy);
    if (state.serverOnline) {
      ctx.rotate(animTime * 11);
    }
    ctx.strokeStyle = state.serverOnline ? "#38bdf8" : "#4b5563";
    ctx.lineWidth = 2.5;
    for (var b = 0; b < 4; b++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(10, 2);
      ctx.stroke();
    }
    ctx.restore();

    // Blinking LEDs on front edge of PC tower
    if (state.serverOnline) {
      var ledGreen = Math.sin(animTime * 6) > -0.3;
      var ledAmber = Math.sin(animTime * 13) > 0.1;
      ctx.fillStyle = ledGreen ? "#22c55e" : "#14532d";
      ctx.fillRect(pcX + 8, pcY + 52, 5, 5);
      ctx.fillStyle = ledAmber ? "#f59e0b" : "#78350f";
      ctx.fillRect(pcX + 18, pcY + 52, 5, 5);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(pcX + 28, pcY + 52, 5, 5);

      // Animated airflow lines coming out of the tower
      ctx.strokeStyle = "rgba(125, 211, 252, 0.45)";
      ctx.lineWidth = 1.2;
      var airShift = (animTime * 22) % 10;
      for (var al = 0; al < 3; al++) {
        var ay = pcY + 12 + al * 10;
        ctx.beginPath();
        ctx.moveTo(pcX - 4 - airShift, ay);
        ctx.lineTo(pcX - 11 - airShift, ay);
        ctx.stroke();
      }
    } else {
      // Offline during install: blinking red warning LED
      var ledRed = Math.sin(animTime * 8) > 0;
      ctx.fillStyle = ledRed ? "#ef4444" : "#450a0a";
      ctx.fillRect(pcX + 8, pcY + 52, 8, 5);
      ctx.fillStyle = "#1f2937";
      ctx.fillRect(pcX + 22, pcY + 52, 10, 5);
    }

    // --- iMac (center-left: x 408..468, y 92..126) ---
    ctx.fillStyle = "#cbd5e1"; // aluminum stand
    ctx.fillRect(430, 118, 16, 10);
    ctx.fillStyle = "#e2e8f0"; // silver bezel/chin
    drawRoundedRect(ctx, 408, 92, 60, 28, 3);
    ctx.fill();
    ctx.fillStyle = state.serverOnline ? "#0f172a" : "#1f1215";
    ctx.fillRect(411, 95, 54, 19);
    // Tiny server console lines on iMac
    if (state.serverOnline) {
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(414, 98, 22, 2);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(414, 103, 34, 2);
      ctx.fillStyle = "#a855f7";
      ctx.fillRect(414, 108, 18, 2);
    } else {
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(416, 102, 42, 3);
    }

    // Keyboard & mouse in front of iMac
    ctx.fillStyle = "#1e293b";
    drawRoundedRect(ctx, 412, 138, 54, 15, 3);
    ctx.fill();
    ctx.fillStyle = hasRgb ? ("hsl(" + ((animTime * 110) % 360) + ", 85%, 60%)") : "#64748b";
    ctx.fillRect(416, 142, 46, 7);
    // Mouse
    ctx.fillStyle = "#0f172a";
    drawRoundedRect(ctx, 474, 141, 10, 14, 4);
    ctx.fill();

    // --- Laptop (x 490..532, y 112..148) ---
    ctx.fillStyle = "#94a3b8";
    drawRoundedRect(ctx, 490, 126, 40, 22, 2);
    ctx.fill();
    ctx.fillStyle = "#334155";
    ctx.fillRect(493, 130, 34, 12);
    // Open laptop screen
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(490, 108, 40, 18);
    ctx.fillStyle = "#0ea5e9";
    ctx.fillRect(493, 111, 34, 12);

    // --- Second 144Hz Monitor (if dual_monitor owned!) ---
    if (hasDual) {
      ctx.fillStyle = "#334155";
      ctx.fillRect(560, 120, 14, 8);
      ctx.fillStyle = "#0f172a";
      drawRoundedRect(ctx, 538, 92, 62, 30, 3);
      ctx.fill();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Live 144Hz telemetry bars
      var barH1 = 6 + Math.sin(animTime * 5) * 4;
      var barH2 = 8 + Math.cos(animTime * 6.5) * 4;
      var barH3 = 7 + Math.sin(animTime * 4.2 + 1) * 4;
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(546, 114 - barH1, 8, barH1);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(558, 114 - barH2, 8, barH2);
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(570, 114 - barH3, 8, barH3);
      ctx.fillStyle = "#f43f5e";
      ctx.fillRect(582, 102, 10, 12);
    } else {
      // Cozy mug & sticky notes when no second monitor
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(554, 104, 14, 14);
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.arc(582, 132, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#451a03";
      ctx.beginPath();
      ctx.arc(582, 132, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // --- Office Chair (tucked in front of desk: center 446, 186) ---
    var chX = 446, chY = 186;
    if (hasChair) {
      // Upgraded Ergonomic Mesh Chair
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.arc(chX, chY + 3, 21, 0, Math.PI * 2);
      ctx.fill();
      // Armrests
      ctx.fillStyle = "#1e293b";
      drawRoundedRect(ctx, chX - 22, chY - 12, 6, 22, 3);
      ctx.fill();
      drawRoundedRect(ctx, chX + 16, chY - 12, 6, 22, 3);
      ctx.fill();
      // Mesh seat
      ctx.fillStyle = "#334155";
      drawRoundedRect(ctx, chX - 17, chY - 14, 34, 28, 7);
      ctx.fill();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.stroke();
      // Mesh backrest + headrest
      ctx.fillStyle = "#0f172a";
      drawRoundedRect(ctx, chX - 16, chY + 8, 32, 11, 5);
      ctx.fill();
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(chX - 10, chY + 12, 20, 3);
    } else {
      // Basic black rolling office chair
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.beginPath();
      ctx.arc(chX, chY + 2, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1f2937";
      ctx.beginPath();
      ctx.arc(chX, chY, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#4b5563";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#111827";
      drawRoundedRect(ctx, chX - 13, chY + 8, 26, 8, 4);
      ctx.fill();
    }
  }

  function drawRightWallGear(ctx) {
    // --- TV + Docked Handheld Console (x: 818..904, y: 205..345) ---
    var tx = 818, ty = 205, tw = 86, th = 140;
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.fillRect(tx - 2, ty + 4, tw, th);

    // Media console cabinet
    ctx.fillStyle = "#3f2e26";
    drawRoundedRect(ctx, tx, ty, tw, th, 5);
    ctx.fill();
    ctx.strokeStyle = "#261b16";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Flatscreen TV mounted/standing on right edge
    ctx.fillStyle = "#0f172a";
    drawRoundedRect(ctx, tx + 54, ty + 14, 24, 112, 3);
    ctx.fill();
    // Subtle TV screen glow onto cabinet
    var tvGlow = ctx.createLinearGradient(tx + 54, ty + 20, tx + 16, ty + 20);
    tvGlow.addColorStop(0, "rgba(56, 189, 248, 0.32)");
    tvGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = tvGlow;
    ctx.fillRect(tx + 12, ty + 20, 42, 100);

    // Docked Handheld Console underneath/in front of TV
    ctx.fillStyle = "#1e293b";
    drawRoundedRect(ctx, tx + 14, ty + 48, 26, 44, 4);
    ctx.fill();
    // Neon Blue & Red Joy-Cons
    ctx.fillStyle = "#06b6d4";
    ctx.fillRect(tx + 15, ty + 49, 24, 8);
    ctx.fillStyle = "#f43f5e";
    ctx.fillRect(tx + 15, ty + 83, 24, 8);
    // Tiny green dock power LED
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(tx + 18, ty + 68, 4, 4);

    // --- Shelf with VR Headset & Modded 3DS (x: 824..904, y: 372..474) ---
    var sx = 824, sy = 372, sw = 80, sh = 102;
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fillRect(sx - 2, sy + 4, sw, sh);
    ctx.fillStyle = "#5c4033";
    drawRoundedRect(ctx, sx, sy, sw, sh, 4);
    ctx.fill();
    ctx.strokeStyle = "#3b271e";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Shelf divider
    ctx.fillStyle = "#3b271e";
    ctx.fillRect(sx + 4, sy + 50, sw - 8, 4);

    // VR Headset & Modded 3DS icons + tiny labels
    ctx.font = "22px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🥽", sx + 40, sy + 26);
    ctx.fillText("🎮", sx + 40, sy + 76);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 8px monospace";
    ctx.fillText("VR", sx + 40, sy + 44);
    ctx.fillText("3DS", sx + 40, sy + 94);

    // --- 3D Printer in Bottom-Right Corner (x: 776..896, y: 516..614) ---
    var px = 776, py = 516, pw = 120, ph = 98;
    ctx.fillStyle = "rgba(0,0,0,0.32)";
    ctx.fillRect(px + 3, py + 5, pw, ph);
    // Printer base/table
    ctx.fillStyle = "#1e293b";
    drawRoundedRect(ctx, px, py, pw, ph, 6);
    ctx.fill();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Heated build plate
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(px + 16, py + 16, 76, 66);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 16, py + 16, 76, 66);

    // Filament spool on right
    ctx.fillStyle = "#06b6d4";
    drawRoundedRect(ctx, px + 98, py + 22, 14, 42, 4);
    ctx.fill();

    // Half-printed object in center of bed
    ctx.fillStyle = "#22d3ee";
    ctx.fillRect(px + 44, py + 38, 20, 20);

    // Animated moving gantry & hotend print head!
    var headY = py + 24 + ((Math.sin(animTime * 1.4) + 1) * 0.5) * 48;
    var headX = px + 26 + ((Math.sin(animTime * 3.7) + 1) * 0.5) * 56;
    // Horizontal gantry bar
    ctx.fillStyle = "#64748b";
    ctx.fillRect(px + 12, headY - 3, 84, 6);
    // Print head carriage
    ctx.fillStyle = "#334155";
    ctx.fillRect(headX - 7, headY - 8, 14, 16);
    // Glowing orange hotend LED
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.arc(headX, headY, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 8px monospace";
    ctx.textAlign = "center";
    ctx.fillText("3D PRINTER", px + 56, py + ph - 6);
  }

  function drawDecorations(ctx, state) {
    var dec = state.decorations;
    if (!dec) return;

    // 1. Mini Fridge (Baja Blast) at top-right (x: 738..800, y: 84..148)
    if (dec.mini_fridge) {
      var fx = 738, fy = 84, fw = 62, fh = 64;
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(fx + 3, fy + 5, fw, fh);
      ctx.fillStyle = "#1e293b";
      drawRoundedRect(ctx, fx, fy, fw, fh, 6);
      ctx.fill();
      ctx.strokeStyle = "#2dd4bf";
      ctx.lineWidth = 2;
      ctx.stroke();
      // Glowing Baja Blast interior window
      ctx.fillStyle = "rgba(45, 212, 191, 0.35)";
      ctx.fillRect(fx + 8, fy + 10, fw - 16, fh - 22);
      ctx.font = "20px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🧊", fx + fw / 2, fy + fh / 2 - 2);
      ctx.fillStyle = "#99f6e4";
      ctx.font = "bold 7px monospace";
      ctx.fillText("BAJA BLAST", fx + fw / 2, fy + fh - 6);
    }

    // 2. Deluxe Cat Tree at bottom-left (x: 122..208, y: 476..562)
    if (dec.cat_tree) {
      var tx = 122, ty = 476, tw = 84, th = 86;
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      drawRoundedRect(ctx, tx + 4, ty + 6, tw, th, 10);
      ctx.fill();
      // Plush base
      ctx.fillStyle = "#d6b892";
      drawRoundedRect(ctx, tx, ty, tw, th, 10);
      ctx.fill();
      ctx.strokeStyle = "#8c6d46";
      ctx.lineWidth = 2;
      ctx.stroke();
      // Sisal post & elevated perch
      ctx.fillStyle = "#b0895a";
      ctx.beginPath();
      ctx.arc(tx + 28, ty + 32, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f5e6d3";
      ctx.beginPath();
      ctx.arc(tx + 56, ty + 54, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#a68053";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = "18px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🐈", tx + 56, ty + 54);
    }

    // 3. Retro Lava Lamp on nightstand left of desk (x: 256..304, y: 86..134)
    if (dec.lava_lamp) {
      var lx = 256, ly = 86, lw = 48, lh = 48;
      // Warm ambient glow
      var lg = ctx.createRadialGradient(lx + 24, ly + 24, 4, lx + 24, ly + 24, 52);
      lg.addColorStop(0, "rgba(244, 63, 94, 0.38)");
      lg.addColorStop(1, "rgba(244, 63, 94, 0)");
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lx + 24, ly + 24, 52, 0, Math.PI * 2);
      ctx.fill();

      // Nightstand
      ctx.fillStyle = "#4b3621";
      drawRoundedRect(ctx, lx, ly, lw, lh, 5);
      ctx.fill();
      ctx.strokeStyle = "#2e1f12";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Lamp glass & animated blobs
      ctx.fillStyle = "#881337";
      ctx.beginPath();
      ctx.arc(lx + 24, ly + 24, 13, 0, Math.PI * 2);
      ctx.fill();
      var blobOff = Math.sin(animTime * 2.2) * 5;
      ctx.fillStyle = "#fb7185";
      ctx.beginPath();
      ctx.arc(lx + 21, ly + 22 + blobOff, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(lx + 28, ly + 26 - blobOff, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawDoorAndLemonade(ctx, state) {
    // --- Lemonade Stand Sign leaning by the door ---
    ctx.save();
    ctx.translate(362, 608);
    ctx.rotate(-0.08);
    ctx.fillStyle = "#fef08a";
    drawRoundedRect(ctx, -38, -14, 76, 28, 4);
    ctx.fill();
    ctx.strokeStyle = "#ca8a04";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#713f12";
    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🍋 LEMONADE $1", 0, 1);
    ctx.restore();

    // --- Bedroom Door & Delivery Mat (bottom-center) ---
    var dx = 424, dy = 622, dw = 112;
    // Door frame opening in bottom wall
    ctx.fillStyle = "#7c5333";
    ctx.fillRect(dx, dy, dw, 46);
    ctx.fillStyle = "#5c3a21";
    ctx.fillRect(dx + 6, dy + 6, dw - 12, 34);
    // Doorknob
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(dx + dw - 18, dy + 22, 4, 0, Math.PI * 2);
    ctx.fill();

    // Delivery welcome mat
    ctx.fillStyle = "#9a6b3e";
    drawRoundedRect(ctx, 420, 558, 120, 56, 6);
    ctx.fill();
    ctx.strokeStyle = "#6e4925";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "rgba(42, 26, 12, 0.7)";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("DELIVERIES", 480, 586);

    // Stacked cardboard boxes when doorBoxes.length > 0
    var count = state.doorBoxes.length;
    if (count > 0) {
      var showCount = Math.min(count, 4);
      var offsets = [
        { x: 454, y: 586 },
        { x: 492, y: 586 },
        { x: 472, y: 572 },
        { x: 506, y: 572 }
      ];
      for (var i = 0; i < showCount; i++) {
        var ox = offsets[i].x;
        var oy = offsets[i].y;
        ctx.fillStyle = "#c8965a";
        drawRoundedRect(ctx, ox - 14, oy - 12, 28, 24, 3);
        ctx.fill();
        ctx.strokeStyle = "#7c5329";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Packing tape
        ctx.fillStyle = "#eab676";
        ctx.fillRect(ox - 14, oy - 3, 28, 6);
        ctx.font = "14px sans-serif";
        ctx.fillText("📦", ox, oy + 1);
      }

      // Pulsing badge showing box count
      var pulse = 1 + Math.sin(animTime * 6) * 0.12;
      ctx.save();
      ctx.translate(526, 556);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fffbeb";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#111827";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(count), 0, 1);
      ctx.restore();
    }
  }

  function drawKitten(ctx, k) {
    ctx.save();
    ctx.translate(k.x, k.y);

    // Soft shadow
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.ellipse(0, 6, 11, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated wagging tail
    var wag = Math.sin(animTime * 6 + k.x * 0.05) * 6;
    ctx.strokeStyle = k.color || "#f4a261";
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-7, 2);
    ctx.quadraticCurveTo(-15, -3 + wag * 0.5, -16, -9 + wag);
    ctx.stroke();

    // Round body
    ctx.fillStyle = k.color || "#f4a261";
    ctx.beginPath();
    ctx.ellipse(0, 1, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.beginPath();
    ctx.arc(6, -3, 7, 0, Math.PI * 2);
    ctx.fill();

    // Pointy ears
    ctx.beginPath();
    ctx.moveTo(1, -8);
    ctx.lineTo(3, -15);
    ctx.lineTo(6, -9);
    ctx.moveTo(7, -9);
    ctx.lineTo(10, -15);
    ctx.lineTo(12, -7);
    ctx.fill();

    // Inner pink ears
    ctx.fillStyle = "#fda4af";
    ctx.beginPath();
    ctx.arc(3.5, -11, 1.5, 0, Math.PI * 2);
    ctx.arc(9.5, -11, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Cute eyes
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(4, -3, 1.3, 0, Math.PI * 2);
    ctx.arc(9, -3, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Floating name tag
    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
    drawRoundedRect(ctx, -20, 10, 40, 13, 4);
    ctx.fill();
    ctx.fillStyle = "#f8fafc";
    ctx.textBaseline = "middle";
    ctx.fillText(k.name, 0, 16.5);

    ctx.restore();
  }

  function drawPlayer(ctx, state) {
    var room = state.room;
    var px = room.px;
    var py = room.py;
    var bob = Math.sin(walkPhase) * 2.2;

    ctx.save();
    ctx.translate(px, py);

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    ctx.beginPath();
    ctx.ellipse(0, 11, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated sneakers
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.arc(-6, 9 + bob * 0.6, 4.2, 0, Math.PI * 2);
    ctx.arc(6, 9 - bob * 0.6, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Comfy teal/indigo hoodie torso
    ctx.fillStyle = "#4f46e5";
    drawRoundedRect(ctx, -12, -8 + bob * 0.3, 24, 18, 7);
    ctx.fill();
    ctx.strokeStyle = "#312e81";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Head
    ctx.fillStyle = "#fed7aa";
    ctx.beginPath();
    ctx.arc(0, -11 + bob * 0.3, 10, 0, Math.PI * 2);
    ctx.fill();

    // Messy dark hair
    ctx.fillStyle = "#1e1b4b";
    ctx.beginPath();
    ctx.arc(0, -14 + bob * 0.3, 10.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    ctx.fillRect(-10, -17 + bob * 0.3, 20, 5);

    // Eyes based on facing direction
    ctx.fillStyle = "#0f172a";
    var ex = 0, ey = -9 + bob * 0.3;
    if (room.facing === "left") ex = -4;
    else if (room.facing === "right") ex = 4;
    else if (room.facing === "up") ey = -13 + bob * 0.3;

    if (room.facing !== "up") {
      ctx.beginPath();
      ctx.arc(ex - 3, ey, 1.6, 0, Math.PI * 2);
      ctx.arc(ex + 3, ey, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Carrying cardboard box above head!
    if (room.carryingBox) {
      var by = -36 + bob * 0.4;
      ctx.fillStyle = "#c8965a";
      drawRoundedRect(ctx, -15, by, 30, 22, 3);
      ctx.fill();
      ctx.strokeStyle = "#7c5329";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = "#eab676";
      ctx.fillRect(-15, by + 8, 30, 5);

      // Tiny item label pill above box
      var label = room.carryingBox.name || "Package";
      ctx.font = "bold 10px sans-serif";
      var tw = Math.min(180, ctx.measureText(label).width + 14);
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      drawRoundedRect(ctx, -tw / 2, by - 20, tw, 16, 5);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 0, by - 12);
    }

    ctx.restore();
  }

  function drawKeyboardCatBubble(ctx, state) {
    if (state.room.keyboardBlockTimer <= 0) return;
    var text = "🐱 " + (state.room.keyboardCatName || "Kitten") + " sat on your keyboard!";
    ctx.save();
    ctx.font = "bold 13px sans-serif";
    var tw = ctx.measureText(text).width + 24;
    var bx = 445 - tw / 2;
    var by = 92;

    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    drawRoundedRect(ctx, bx, by, tw, 30, 10);
    ctx.fill();
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Speech pointer triangle
    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    ctx.beginPath();
    ctx.moveTo(438, by + 30);
    ctx.lineTo(445, by + 39);
    ctx.lineTo(452, by + 30);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#fef3c7";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 445, by + 15);
    ctx.restore();
  }

  function drawActivePrompt(ctx) {
    if (!activePrompt) return;
    ctx.save();
    ctx.font = "bold 13px sans-serif";
    var text = activePrompt.text;
    var tw = ctx.measureText(text).width + 26;
    var floatY = Math.sin(animTime * 5) * 3;
    var px = Math.max(ROOM_LEFT + tw / 2 + 8, Math.min(ROOM_RIGHT - tw / 2 - 8, activePrompt.x));
    var py = activePrompt.y + floatY;

    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    drawRoundedRect(ctx, px - tw / 2, py - 15, tw, 30, 8);
    ctx.fill();
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#f8fafc";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, px, py);
    ctx.restore();
  }

  function drawConfetti(ctx) {
    for (var i = 0; i < CONFETTI_MAX; i++) {
      var p = confetti[i];
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  // --- PUBLIC API: renderRoom ---
  G.renderRoom = function (ctx, state) {
    ctx.save();
    drawFloorAndWalls(ctx, state);
    drawWindowAndLight(ctx, state);
    drawPosters(ctx);
    drawSnackWrappers(ctx);
    drawBed(ctx);
    drawDeskAndGear(ctx, state);
    drawRightWallGear(ctx);
    drawDecorations(ctx, state);
    drawDoorAndLemonade(ctx, state);

    // Subtle night ambient coziness tint (kept light so colors & LEDs pop!)
    if (state.isNight) {
      ctx.fillStyle = "rgba(10, 18, 42, 0.22)";
      ctx.fillRect(ROOM_LEFT, ROOM_TOP, ROOM_RIGHT - ROOM_LEFT, ROOM_BOTTOM - ROOM_TOP);
    }

    // Draw kittens and player sorted by Y for natural depth
    var entities = [];
    var kittens = state.room.kittens || [];
    for (var i = 0; i < kittens.length; i++) {
      entities.push({ kind: "kitten", y: kittens[i].y, ref: kittens[i] });
    }
    entities.push({ kind: "player", y: state.room.py, ref: state });
    entities.sort(function (a, b) { return a.y - b.y; });

    for (var e = 0; e < entities.length; e++) {
      if (entities[e].kind === "kitten") {
        drawKitten(ctx, entities[e].ref);
      } else {
        drawPlayer(ctx, entities[e].ref);
      }
    }

    drawConfetti(ctx);
    drawKeyboardCatBubble(ctx, state);
    drawActivePrompt(ctx);

    ctx.restore();
  };
})();
