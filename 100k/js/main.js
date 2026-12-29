/* 100K — Main Bootstrap, Fixed-Timestep Loop & Input Controller (classic script, window.G) */
(function () {
  var G = (window.G = window.G || {});

  var FIXED_DT = 1 / 60;
  var AUTOSAVE_INTERVAL = 15;
  var UI_UPDATE_INTERVAL = 0.125; // ~8 Hz throttled DOM refresh

  var canvas = null;
  var ctx = null;
  var keys = {};
  var hoverTile = { x: -1, y: -1 };
  var isMouseDown = false;
  var mouseButton = -1;
  var lastDragTileKey = -1;

  var lastFrameTime = 0;
  var accumulator = 0;
  var autosaveTimer = 0;
  var uiTimer = 0;

  function isModalOpen() {
    var s = G.state;
    if (s && (s.install || s.gameOver)) return true;
    if (typeof G.isAmazonOpen === "function" && G.isAmazonOpen()) return true;
    return false;
  }

  function clearKeys() {
    for (var k in keys) {
      if (keys.hasOwnProperty(k)) keys[k] = false;
    }
  }

  G.clearKeys = clearKeys;

  function getCanvasCoords(e) {
    var rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { cx: -1, cy: -1 };
    return {
      cx: (e.clientX - rect.left) * (G.CANVAS_W / rect.width),
      cy: (e.clientY - rect.top) * (G.CANVAS_H / rect.height)
    };
  }

  function applyBaseTool(state, tx, ty, button) {
    if (tx < 0 || tx >= G.GRID_W || ty < 0 || ty >= G.GRID_H) return;
    if (button === 2 || state.selectedTool === "erase") {
      if (typeof G.eraseBlock === "function") {
        G.eraseBlock(state, tx, ty);
      } else if (typeof G.removeBlock === "function") {
        G.removeBlock(state, tx, ty);
      }
    } else if (button === 0) {
      if (typeof G.placeBlock === "function") {
        G.placeBlock(state, tx, ty, state.selectedTool);
      }
    }
  }

  G.resetGame = function () {
    G.state = G.resetSave();
    accumulator = 0;
    autosaveTimer = 0;
    uiTimer = 0;
    isMouseDown = false;
    mouseButton = -1;
    lastDragTileKey = -1;
    clearKeys();

    if (typeof G.resetRoomTransient === "function") {
      G.resetRoomTransient();
    }
    if (typeof G.closeAmazonModal === "function") {
      G.closeAmazonModal();
    }
    var modalGameOver = document.getElementById("modal-gameover");
    if (modalGameOver) modalGameOver.classList.add("hidden");
    var modalInstall = document.getElementById("modal-install");
    if (modalInstall) modalInstall.classList.add("hidden");

    if (typeof G.updateUI === "function") {
      G.updateUI(G.state, true);
    }
  };

  function stepSimulation(state, dt) {
    if (state.toast && state.toast.timer > 0) {
      state.toast.timer -= dt;
      if (state.toast.timer < 0) state.toast.timer = 0;
    }

    if (typeof G.updateEconomy === "function") {
      G.updateEconomy(state, dt);
    }
    if (typeof G.updateBase === "function") {
      G.updateBase(state, dt);
    }
    if (typeof G.updateCrew === "function") {
      G.updateCrew(state, dt);
    }
    if (state.mode === "room" && typeof G.updateRoom === "function") {
      G.updateRoom(state, dt, keys);
    }
  }

  function renderFrame(state) {
    if (!ctx) return;
    if (state.mode === "room") {
      if (typeof G.renderRoom === "function") {
        G.renderRoom(ctx, state);
      }
    } else {
      if (typeof G.renderBase === "function") {
        G.renderBase(ctx, state, hoverTile);
      }
    }
  }

  function loop(now) {
    if (!lastFrameTime) lastFrameTime = now;
    var rawDt = (now - lastFrameTime) / 1000;
    lastFrameTime = now;

    if (rawDt < 0) rawDt = 0;
    if (rawDt > 0.1) rawDt = 0.1;

    var state = G.state;
    if (state) {
      if (!state.paused && !state.gameOver) {
        accumulator += rawDt * (state.speed || 1);
        if (accumulator > 0.25) accumulator = 0.25;
        while (accumulator >= FIXED_DT) {
          stepSimulation(state, FIXED_DT);
          accumulator -= FIXED_DT;
          if (state.gameOver) {
            accumulator = 0;
            break;
          }
        }

        if (!state.gameOver && state.install && typeof G.updateInstall === "function") {
          G.updateInstall(state, rawDt);
        }

        autosaveTimer += rawDt;
        if (autosaveTimer >= AUTOSAVE_INTERVAL) {
          autosaveTimer = 0;
          G.saveGame(state);
        }
      }

      renderFrame(state);

      uiTimer += rawDt;
      if (uiTimer >= UI_UPDATE_INTERVAL) {
        uiTimer = 0;
        if (typeof G.updateUI === "function") {
          G.updateUI(state, false);
        }
      }
    }

    window.requestAnimationFrame(loop);
  }

  function bindInputs() {
    window.addEventListener("keydown", function (e) {
      var state = G.state;
      if (!state) return;

      var key = e.key;
      var lower = key.length === 1 ? key.toLowerCase() : key.toLowerCase();

      // Always allow Escape to close Amazon modal or abort the PC install minigame
      if (key === "Escape") {
        if (typeof G.isAmazonOpen === "function" && G.isAmazonOpen()) {
          G.closeAmazonModal();
          e.preventDefault();
        } else if (state.install && typeof G.abortInstallMinigame === "function") {
          G.abortInstallMinigame(state);
          e.preventDefault();
        }
        return;
      }

      // Ignore hotkeys if typing in a text input
      var tag = e.target && e.target.tagName;
      if (tag === "TEXTAREA" || (tag === "INPUT" && e.target.type !== "radio" && e.target.type !== "checkbox")) {
        return;
      }

      if (key === "Tab") {
        e.preventDefault();
        if (!state.install && !state.gameOver && !(typeof G.isAmazonOpen === "function" && G.isAmazonOpen())) {
          if (typeof G.toggleMode === "function") {
            G.toggleMode(state);
          } else {
            state.mode = state.mode === "base" ? "room" : "base";
          }
          clearKeys();
        }
        return;
      }

      if (e.code === "Space" || key === " ") {
        if (!isModalOpen()) {
          e.preventDefault();
          state.paused = !state.paused;
          if (typeof G.updateUI === "function") G.updateUI(state, true);
        }
        return;
      }

      if (isModalOpen()) return;

      // Track movement keys only when gameplay input is active
      keys[lower] = true;
      if (
        key === "ArrowUp" ||
        key === "ArrowDown" ||
        key === "ArrowLeft" ||
        key === "ArrowRight"
      ) {
        e.preventDefault();
      }

      if (lower === "f") {
        state.speed = state.speed === 1 ? 2 : 1;
        if (typeof G.updateUI === "function") G.updateUI(state, true);
        return;
      }

      if (lower === "m") {
        if (G.audio && typeof G.audio.toggleMuted === "function") {
          G.audio.toggleMuted();
          if (typeof G.syncMusicButton === "function") G.syncMusicButton();
        }
        return;
      }

      if (lower === "e" && state.mode === "room" && !state.paused) {
        if (typeof G.interactRoom === "function") {
          G.interactRoom(state);
          if (typeof G.updateUI === "function") G.updateUI(state, true);
        }
        return;
      }

      // Base mode hotbar keys: 1-6, X / 0
      if (state.mode === "base") {
        if (key >= "1" && key <= "6") {
          var idx = parseInt(key, 10) - 1;
          if (G.BLOCK_ORDER[idx]) {
            state.selectedTool = G.BLOCK_ORDER[idx];
            if (typeof G.updateUI === "function") G.updateUI(state, true);
          }
        } else if (lower === "x" || key === "0") {
          state.selectedTool = "erase";
          if (typeof G.updateUI === "function") G.updateUI(state, true);
        }
      }
    });

    window.addEventListener("keyup", function (e) {
      var lower = e.key.toLowerCase();
      keys[lower] = false;
    });

    window.addEventListener("blur", function () {
      clearKeys();
      isMouseDown = false;
      mouseButton = -1;
      lastDragTileKey = -1;
    });

    // Unlock Web Audio ambient music on first user interaction
    function unlockAudio() {
      if (G.audio && typeof G.audio.resume === "function") {
        G.audio.resume();
      }
    }
    window.addEventListener("pointerdown", unlockAudio, { once: true });
    window.addEventListener("keydown", unlockAudio, { once: true });

    window.addEventListener("beforeunload", function () {
      if (G.state && !G.state.gameOver) {
        G.saveGame(G.state);
      }
    });

    if (!canvas) return;

    canvas.addEventListener("contextmenu", function (e) {
      e.preventDefault();
    });

    canvas.addEventListener("mousemove", function (e) {
      var pos = getCanvasCoords(e);
      var tx = Math.floor(pos.cx / G.TILE);
      var ty = Math.floor(pos.cy / G.TILE);
      hoverTile.x = tx;
      hoverTile.y = ty;

      var state = G.state;
      if (!state || !isMouseDown || state.mode !== "base" || state.gameOver || state.install) {
        return;
      }

      var tileKey = ty * G.GRID_W + tx;
      if (tileKey !== lastDragTileKey) {
        lastDragTileKey = tileKey;
        applyBaseTool(state, tx, ty, mouseButton);
        if (typeof G.updateUI === "function") G.updateUI(state, false);
      }
    });

    canvas.addEventListener("mouseleave", function () {
      hoverTile.x = -1;
      hoverTile.y = -1;
      isMouseDown = false;
      mouseButton = -1;
      lastDragTileKey = -1;
    });

    canvas.addEventListener("mousedown", function (e) {
      var state = G.state;
      if (!state || state.gameOver || state.install) return;
      if (typeof G.isAmazonOpen === "function" && G.isAmazonOpen()) return;

      var pos = getCanvasCoords(e);
      var tx = Math.floor(pos.cx / G.TILE);
      var ty = Math.floor(pos.cy / G.TILE);
      hoverTile.x = tx;
      hoverTile.y = ty;

      if (state.mode === "base") {
        if (e.button !== 0 && e.button !== 2) return;
        e.preventDefault();
        isMouseDown = true;
        mouseButton = e.button;
        lastDragTileKey = ty * G.GRID_W + tx;
        applyBaseTool(state, tx, ty, e.button);
        if (typeof G.updateUI === "function") G.updateUI(state, true);
      } else if (state.mode === "room" && e.button === 0) {
        if (!state.paused && typeof G.handleRoomClick === "function") {
          G.handleRoomClick(state, pos.cx, pos.cy);
          if (typeof G.updateUI === "function") G.updateUI(state, true);
        }
      }
    });

    window.addEventListener("mouseup", function () {
      isMouseDown = false;
      mouseButton = -1;
      lastDragTileKey = -1;
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    canvas = document.getElementById("game-canvas");
    if (canvas) {
      ctx = canvas.getContext("2d", { alpha: false }) || canvas.getContext("2d");
    }

    G.state = G.loadGame();
    if (typeof G.syncTurretPower === "function") {
      G.syncTurretPower(G.state);
    }

    if (typeof G.initUI === "function") {
      G.initUI(G.state);
    }
    if (typeof G.updateUI === "function") {
      G.updateUI(G.state, true);
    }

    bindInputs();
    lastFrameTime = performance.now();
    window.requestAnimationFrame(loop);
  });
})();
