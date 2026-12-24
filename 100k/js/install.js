/* 100K — Hands-On PC Install Minigame (classic script, window.G) */
(function () {
  var G = (window.G = window.G || {});

  var TOTAL_STEPS = 6;
  var POST_LINES = [
    "AMI BIOS v2.14 — Initializing CPU...",
    "Checking DDR memory channels... OK",
    "Detecting NVMe / SATA storage... OK",
    "Bringing up network interface... OK",
    "Booting 100K Anarchy Server daemon..."
  ];

  // Cached DOM references for hot-loop updates (no per-frame querySelector)
  var dom = {
    modal: null,
    title: null,
    warning: null,
    raiderCount: null,
    progressBar: null,
    stepLabel: null,
    stage: null,
    feedback: null,
    abortBtn: null,
    alignCursor: null,
    bootFill: null,
    bootPct: null,
    bootLog: null,
    moboSlots: [],
    slotsDisabled: false,
    lastRaiderCount: -1
  };

  function cacheStaticDom() {
    if (dom.modal) return;
    dom.modal = document.getElementById("modal-install");
    dom.title = document.getElementById("install-title");
    dom.warning = document.getElementById("install-warning");
    dom.raiderCount = document.getElementById("install-raider-count");
    dom.progressBar = document.getElementById("install-progress-bar");
    dom.stepLabel = document.getElementById("install-step-label");
    dom.stage = document.getElementById("install-stage");
    dom.feedback = document.getElementById("install-feedback");
    dom.abortBtn = document.getElementById("btn-abort-install");
  }

  function setFeedback(text, kind) {
    if (!dom.feedback) return;
    dom.feedback.textContent = text || "";
    dom.feedback.className = "install-feedback" + (kind ? " feedback-" + kind : "");
    if (kind === "error") {
      dom.feedback.style.color = "#ff6b6b";
    } else if (kind === "ok") {
      dom.feedback.style.color = "#4ade80";
    } else {
      dom.feedback.style.color = "#cbd5e1";
    }
  }

  function updateProgress(step, subFrac) {
    if (!dom.progressBar) return;
    var pct = ((step - 1 + (subFrac || 0)) / TOTAL_STEPS) * 100;
    if (pct < 0) pct = 0;
    if (pct > 100) pct = 100;
    dom.progressBar.style.width = pct.toFixed(1) + "%";
  }

  function updateWarningBanner(state) {
    if (!dom.warning) return;
    if (state.serverOnline) {
      dom.warning.classList.add("hidden");
    } else {
      dom.warning.classList.remove("hidden");
      var count = state.raiders ? state.raiders.length : 0;
      if (dom.raiderCount && count !== dom.lastRaiderCount) {
        dom.raiderCount.textContent = String(count);
        dom.lastRaiderCount = count;
      }
    }
  }

  function createButton(label, styleText, onClick) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn";
    btn.textContent = label;
    if (styleText) btn.style.cssText = styleText;
    btn.onclick = onClick;
    return btn;
  }

  function setMoboSlotsDisabled(disabled) {
    if (dom.slotsDisabled === disabled) return;
    dom.slotsDisabled = disabled;
    for (var i = 0; i < dom.moboSlots.length; i++) {
      var btn = dom.moboSlots[i];
      btn.style.opacity = disabled ? "0.5" : "";
      btn.style.pointerEvents = disabled ? "none" : "";
    }
  }

  function renderMotherboardSlots(state, onSlotClick) {
    var inst = state.install;
    dom.moboSlots = [];
    dom.slotsDisabled = false;
    var grid = document.createElement("div");
    grid.className = "mobo-grid";
    grid.style.cssText =
      "display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%;max-width:440px;margin:10px auto 0;padding:12px;background:#11231b;border:2px solid #2b6e49;border-radius:8px;";

    for (var i = 0; i < G.HARDWARE_ORDER.length; i++) {
      (function (hwId) {
        var hw = G.HARDWARE[hwId];
        var curTier = state.hardware[hwId] || 0;
        var curName = hw.tiers[curTier] ? hw.tiers[curTier].name : "Stock";
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "mobo-slot";
        btn.setAttribute("data-slot", hwId);
        btn.style.cssText =
          "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:12px 8px;background:#1a2d24;border:2px solid #3f8f62;border-radius:6px;color:#e2e8f0;cursor:pointer;font-size:13px;transition:transform 0.08s,border-color 0.12s;";
        btn.innerHTML =
          "<span style='font-size:20px'>" + hw.emoji + "</span>" +
          "<strong style='font-size:13px'>" + hw.slotName + "</strong>" +
          "<span style='font-size:11px;color:#94a3b8'>" + curName + "</span>";
        btn.onclick = function () {
          if (!state.install || state.install.fumbleTimer > 0) return;
          onSlotClick(hwId, btn);
        };
        dom.moboSlots.push(btn);
        grid.appendChild(btn);
      })(G.HARDWARE_ORDER[i]);
    }
    return grid;
  }

  function renderStep(state) {
    var inst = state.install;
    if (!inst || !dom.stage) return;

    dom.alignCursor = null;
    dom.bootFill = null;
    dom.bootPct = null;
    dom.bootLog = null;
    dom.moboSlots = [];
    dom.slotsDisabled = false;
    dom.stage.innerHTML = "";

    var hwDef = G.HARDWARE[inst.box.itemId];
    updateWarningBanner(state);
    updateProgress(inst.step, 0);

    if (inst.step === 1) {
      dom.stepLabel.textContent = "Step 1/6 — Shut Down Server";
      var wrap1 = document.createElement("div");
      wrap1.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:12px;padding:14px 8px;";

      var note1 = document.createElement("div");
      note1.style.cssText = "font-size:13px;color:#cbd5e1;text-align:center;";
      note1.textContent = "Power down the server before opening the case. Turrets will be disabled while offline!";
      wrap1.appendChild(note1);

      var pwrBtn = createButton(
        "⏻ SHUT DOWN SERVER",
        "padding:14px 26px;font-size:15px;font-weight:700;background:#dc2626;color:#fff;border:2px solid #f87171;border-radius:999px;cursor:pointer;",
        function () {
          if (!state.install || state.install.step !== 1) return;
          state.serverOnline = false;
          if (typeof G.syncTurretPower === "function") G.syncTurretPower(state);
          state.dirtyGrid = true;
          dom.lastRaiderCount = -1;
          updateWarningBanner(state);
          state.install.step = 2;
          setFeedback("Server offline — raiders keep coming! Unscrew both thumbscrews.", "info");
          renderStep(state);
        }
      );
      wrap1.appendChild(pwrBtn);
      dom.stage.appendChild(wrap1);
      return;
    }

    if (inst.step === 2) {
      dom.stepLabel.textContent = "Step 2/6 — Open PC Case (Click both thumbscrews)";
      var caseBox = document.createElement("div");
      caseBox.style.cssText =
        "position:relative;width:300px;height:170px;margin:6px auto;background:#1e293b;border:2px solid #475569;border-radius:10px;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:13px;";
      caseBox.innerHTML = "<div style='text-align:center;pointer-events:none;'><strong>PC SIDE PANEL</strong><br><span style='font-size:11px'>Remove 2 thumbscrews</span></div>";

      var positions = [
        "position:absolute;top:12px;right:12px;",
        "position:absolute;bottom:12px;right:12px;"
      ];

      for (var sIdx = 0; sIdx < 2; sIdx++) {
        (function (idx) {
          var removed = inst.screwsRemoved[idx];
          var sBtn = createButton(
            removed ? "✓ Out" : "🔩 Unscrew",
            positions[idx] +
              "padding:6px 10px;font-size:12px;font-weight:700;border-radius:6px;cursor:pointer;" +
              (removed
                ? "background:#14532d;color:#86efac;border:1px solid #22c55e;opacity:0.75;"
                : "background:#f59e0b;color:#111827;border:1px solid #fcd34d;"),
            function () {
              if (!state.install || state.install.step !== 2) return;
              if (state.install.screwsRemoved[idx]) return;
              state.install.screwsRemoved[idx] = true;
              if (state.install.screwsRemoved[0] && state.install.screwsRemoved[1]) {
                state.install.step = 3;
                setFeedback("Side panel removed! Click the " + hwDef.slotName + " to pull the old part.", "ok");
                renderStep(state);
              } else {
                setFeedback("1 thumbscrew removed — unscrew the other one!", "info");
                renderStep(state);
              }
            }
          );
          if (removed) sBtn.disabled = true;
          caseBox.appendChild(sBtn);
        })(sIdx);
      }

      dom.stage.appendChild(caseBox);
      return;
    }

    if (inst.step === 3) {
      dom.stepLabel.textContent = "Step 3/6 — Remove Old " + hwDef.label + " (Click " + hwDef.slotName + ")";
      var mobo3 = renderMotherboardSlots(state, function (clickedId) {
        var cur = state.install;
        if (!cur || cur.step !== 3) return;
        if (clickedId === cur.box.itemId) {
          cur.step = 4;
          cur.alignPos = 0.08;
          cur.alignDir = 1;
          cur.fumbleTimer = 0;
          setFeedback("Old " + hwDef.label + " removed! Click " + hwDef.slotName + " when cursor is in the GREEN zone.", "ok");
          renderStep(state);
        } else {
          var clickedDef = G.HARDWARE[clickedId];
          cur.fumbleTimer = 0.8 / cur.speedMult;
          setMoboSlotsDisabled(true);
          setFeedback(
            "Wrong slot! That's the " + clickedDef.slotName + ", not the " + hwDef.slotName + ".",
            "error"
          );
        }
      });
      dom.stage.appendChild(mobo3);
      return;
    }

    if (inst.step === 4) {
      dom.stepLabel.textContent = "Step 4/6 — Seat " + inst.box.name + " (Align & Click " + hwDef.slotName + ")";

      var barWrap = document.createElement("div");
      barWrap.style.cssText = "width:100%;max-width:440px;margin:2px auto 8px;";

      var barLabel = document.createElement("div");
      barLabel.style.cssText = "font-size:12px;color:#cbd5e1;margin-bottom:4px;display:flex;justify-content:space-between;";
      barLabel.innerHTML =
        "<span>Pin Alignment</span>" +
        "<span style='color:#4ade80'>" + (inst.hasChair ? "Chair Bonus: Wider Zone" : "Hit Green Zone") + "</span>";
      barWrap.appendChild(barLabel);

      var track = document.createElement("div");
      track.id = "install-align-track";
      track.style.cssText =
        "position:relative;height:22px;background:#0f172a;border:2px solid #475569;border-radius:6px;overflow:hidden;";

      var zone = document.createElement("div");
      zone.id = "install-align-zone";
      zone.style.cssText =
        "position:absolute;top:0;bottom:0;background:rgba(34,197,94,0.45);border-left:2px solid #4ade80;border-right:2px solid #4ade80;" +
        "left:" + (inst.alignZoneStart * 100).toFixed(1) + "%;" +
        "width:" + ((inst.alignZoneEnd - inst.alignZoneStart) * 100).toFixed(1) + "%;";
      track.appendChild(zone);

      var cursor = document.createElement("div");
      cursor.id = "install-align-cursor";
      cursor.style.cssText =
        "position:absolute;top:0;bottom:0;width:8px;margin-left:-4px;background:#f8fafc;box-shadow:0 0 8px #38bdf8;border-radius:2px;" +
        "left:" + (inst.alignPos * 100).toFixed(1) + "%;";
      track.appendChild(cursor);
      dom.alignCursor = cursor;

      barWrap.appendChild(track);
      dom.stage.appendChild(barWrap);

      var mobo4 = renderMotherboardSlots(state, function (clickedId) {
        var cur = state.install;
        if (!cur || cur.step !== 4) return;
        var inZone = cur.alignPos >= cur.alignZoneStart && cur.alignPos <= cur.alignZoneEnd;
        if (clickedId === cur.box.itemId && inZone) {
          cur.step = 5;
          cur.panelClosed = false;
          cur.fumbleTimer = 0;
          setFeedback("✅ " + cur.box.name + " seated cleanly! Snap the side panel back on.", "ok");
          renderStep(state);
        } else {
          cur.fumbleTimer = 1.5 / cur.speedMult;
          setMoboSlotsDisabled(true);
          setFeedback("⚠️ Bent pin / crooked seat! Straightening pins — try again!", "error");
        }
      });
      dom.stage.appendChild(mobo4);
      return;
    }

    if (inst.step === 5) {
      dom.stepLabel.textContent = "Step 5/6 — Close PC Case";
      var wrap5 = document.createElement("div");
      wrap5.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:12px;padding:14px 8px;";

      var panelVisual = document.createElement("div");
      panelVisual.style.cssText =
        "width:280px;height:120px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;" +
        (inst.panelClosed
          ? "background:#1e293b;border:2px solid #4ade80;color:#86efac;"
          : "background:#0f172a;border:2px dashed #64748b;color:#94a3b8;");
      panelVisual.textContent = inst.panelClosed ? "Side Panel Snapped On — Tighten Screws" : "PC Case Open";
      wrap5.appendChild(panelVisual);

      if (!inst.panelClosed) {
        wrap5.appendChild(
          createButton(
            "🛡️ Snap Side Panel On",
            "padding:10px 20px;font-size:14px;font-weight:700;background:#2563eb;color:#fff;border:1px solid #60a5fa;border-radius:8px;cursor:pointer;",
            function () {
              if (!state.install || state.install.step !== 5) return;
              state.install.panelClosed = true;
              setFeedback("Panel snapped on! Tighten the thumbscrews.", "info");
              renderStep(state);
            }
          )
        );
      } else {
        wrap5.appendChild(
          createButton(
            "🔩 Tighten Screws",
            "padding:10px 20px;font-size:14px;font-weight:700;background:#16a34a;color:#fff;border:1px solid #4ade80;border-radius:8px;cursor:pointer;",
            function () {
              if (!state.install || state.install.step !== 5) return;
              state.install.step = 6;
              state.install.booting = false;
              state.install.bootProgress = 0;
              setFeedback("Case closed! Power on the server to complete BIOS boot.", "ok");
              renderStep(state);
            }
          )
        );
      }

      dom.stage.appendChild(wrap5);
      return;
    }

    if (inst.step === 6) {
      dom.stepLabel.textContent = "Step 6/6 — Boot Server";
      var wrap6 = document.createElement("div");
      wrap6.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:12px;padding:12px 8px;width:100%;max-width:420px;margin:0 auto;";

      if (!inst.booting) {
        wrap6.appendChild(
          createButton(
            "⏻ POWER ON SERVER",
            "padding:14px 26px;font-size:15px;font-weight:700;background:#16a34a;color:#fff;border:2px solid #4ade80;border-radius:999px;cursor:pointer;",
            function () {
              if (!state.install || state.install.step !== 6 || state.install.booting) return;
              state.install.booting = true;
              state.install.bootProgress = 0;
              setFeedback("Running BIOS / POST diagnostics...", "info");
              renderStep(state);
            }
          )
        );
      } else {
        var biosBox = document.createElement("div");
        biosBox.style.cssText =
          "width:100%;background:#020617;border:2px solid #22c55e;border-radius:8px;padding:12px;font-family:monospace;color:#4ade80;";

        var logLine = document.createElement("div");
        logLine.style.cssText = "font-size:12px;margin-bottom:8px;min-height:18px;";
        logLine.textContent = POST_LINES[0];
        biosBox.appendChild(logLine);
        dom.bootLog = logLine;

        var bootTrack = document.createElement("div");
        bootTrack.style.cssText = "width:100%;height:18px;background:#0f172a;border:1px solid #166534;border-radius:4px;overflow:hidden;";

        var bootFill = document.createElement("div");
        bootFill.style.cssText = "height:100%;width:0%;background:#22c55e;";
        bootTrack.appendChild(bootFill);
        dom.bootFill = bootFill;

        var bootPct = document.createElement("div");
        bootPct.style.cssText = "font-size:12px;text-align:right;margin-top:6px;color:#86efac;";
        bootPct.textContent = "POST 0%";
        biosBox.appendChild(bootTrack);
        biosBox.appendChild(bootPct);
        dom.bootPct = bootPct;

        wrap6.appendChild(biosBox);
      }

      dom.stage.appendChild(wrap6);
    }
  }

  function completeInstall(state) {
    var inst = state.install;
    if (!inst) return;
    var box = inst.box;

    // Apply upgrade ONLY after boot reaches 100%
    state.hardware[box.itemId] = Math.max(state.hardware[box.itemId] || 0, box.tier);
    state.serverOnline = true;
    state.dirtyGrid = true;
    if (typeof G.syncTurretPower === "function") G.syncTurretPower(state);

    state.room.carryingBox = null;
    state.install = null;
    state.stats.ordersCompleted = (state.stats.ordersCompleted || 0) + 1;

    G.addEvent(state, "✅ Installed " + box.name + "! Server back online!", "good");
    G.showToast(state, "✅ Installed " + box.name + "! Server back online!", 3.2);
    if (typeof G.saveGame === "function") G.saveGame(state);

    if (dom.warning) dom.warning.classList.add("hidden");
    if (dom.modal) dom.modal.classList.add("hidden");
  }

  G.startInstallMinigame = function (state, box) {
    if (!state || !box || !G.HARDWARE[box.itemId]) return;
    cacheStaticDom();

    state.paused = false;

    var hasChair = !!(state.decorations && state.decorations.gaming_chair);
    var speedMult = hasChair ? 1.3 : 1.0;
    var zoneHalf = hasChair ? 0.18 : 0.13;

    state.install = {
      box: box,
      step: 1,
      hasChair: hasChair,
      speedMult: speedMult,
      screwsRemoved: [false, false],
      panelClosed: false,
      fumbleTimer: 0,
      alignPos: 0.1,
      alignDir: 1,
      alignZoneStart: 0.5 - zoneHalf,
      alignZoneEnd: 0.5 + zoneHalf,
      booting: false,
      bootProgress: 0,
      bootDuration: 2.2 / speedMult
    };

    dom.lastRaiderCount = -1;

    if (dom.title) {
      dom.title.textContent = "🔧 Install " + box.name + " (" + G.HARDWARE[box.itemId].label + ")";
    }
    if (dom.abortBtn) {
      dom.abortBtn.onclick = function () {
        G.abortInstallMinigame(state);
      };
    }

    setFeedback("Shut down the server to begin hardware installation.", "info");
    if (dom.modal) dom.modal.classList.remove("hidden");
    renderStep(state);
  };

  G.abortInstallMinigame = function (state) {
    cacheStaticDom();
    if (!state || !state.install) {
      if (dom.modal) dom.modal.classList.add("hidden");
      if (dom.warning) dom.warning.classList.add("hidden");
      return;
    }

    var box = state.install.box;
    state.room.carryingBox = box;
    state.serverOnline = true;
    if (typeof G.syncTurretPower === "function") G.syncTurretPower(state);
    state.dirtyGrid = true;
    state.install = null;

    if (dom.warning) dom.warning.classList.add("hidden");
    if (dom.modal) dom.modal.classList.add("hidden");

    G.addEvent(state, "Install aborted — server rebooted with old hardware.", "warn");
    G.showToast(state, "Install aborted — part returned to your hands.", 2.6);
  };

  G.updateInstall = function (state, dt) {
    if (!state || !state.install) return;
    cacheStaticDom();

    // If game ended while installing, dismiss install modal cleanly
    if (state.gameOver) {
      state.install = null;
      if (dom.warning) dom.warning.classList.add("hidden");
      if (dom.modal) dom.modal.classList.add("hidden");
      return;
    }

    var inst = state.install;

    // Live raider count update while modal is open
    if (!state.serverOnline && dom.raiderCount) {
      var rCount = state.raiders ? state.raiders.length : 0;
      if (rCount !== dom.lastRaiderCount) {
        dom.raiderCount.textContent = String(rCount);
        dom.lastRaiderCount = rCount;
      }
    }

    // Fumble cooldown
    if (inst.fumbleTimer > 0) {
      setMoboSlotsDisabled(true);
      inst.fumbleTimer -= dt;
      if (inst.fumbleTimer <= 0) {
        inst.fumbleTimer = 0;
        setMoboSlotsDisabled(false);
        if (inst.step === 3) {
          setFeedback("Ready — click the " + G.HARDWARE[inst.box.itemId].slotName + ".", "info");
        } else if (inst.step === 4) {
          setFeedback("Pins straightened! Align in the green zone and click the slot.", "info");
        }
      }
    } else if (dom.slotsDisabled) {
      setMoboSlotsDisabled(false);
    }

    // Step 4: Alignment bar oscillation
    if (inst.step === 4 && inst.fumbleTimer <= 0) {
      var oscSpeed = inst.hasChair ? 0.92 : 1.08;
      inst.alignPos += inst.alignDir * oscSpeed * dt;
      if (inst.alignPos >= 0.98) {
        inst.alignPos = 0.98;
        inst.alignDir = -1;
      } else if (inst.alignPos <= 0.02) {
        inst.alignPos = 0.02;
        inst.alignDir = 1;
      }
      if (dom.alignCursor) {
        dom.alignCursor.style.left = (inst.alignPos * 100).toFixed(1) + "%";
      }
    }

    // Step 6: Animated BIOS/POST boot bar
    if (inst.step === 6 && inst.booting) {
      inst.bootProgress += dt / inst.bootDuration;
      var clamped = inst.bootProgress > 1 ? 1 : inst.bootProgress;
      var pctNum = Math.floor(clamped * 100);

      if (dom.bootFill) dom.bootFill.style.width = pctNum + "%";
      if (dom.bootPct) dom.bootPct.textContent = "POST " + pctNum + "%";
      if (dom.bootLog) {
        var lineIdx = Math.min(POST_LINES.length - 1, Math.floor(clamped * POST_LINES.length));
        dom.bootLog.textContent = POST_LINES[lineIdx];
      }
      updateProgress(6, clamped);

      if (inst.bootProgress >= 1) {
        completeInstall(state);
      }
    }
  };
})();
