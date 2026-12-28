/* 100K — HUD, Sidebar, Hotbar & Modals UI Controller (classic script, window.G) */
(function () {
  var G = (window.G = window.G || {});

  var dom = {};
  var hotbarSlotEls = {};
  var hotbarCountEls = {};
  var crewEls = {};
  var uiInitialized = false;
  var activeAmazonTab = "hardware";
  var selectedShipping = "standard";
  var amazonOpen = false;
  var gameOverShown = false;

  // Diff caches to avoid per-frame DOM thrashing
  var lastHardwareSig = "";
  var lastOrdersMiniSig = "";
  var lastEventsTop = null;
  var lastEventsLen = -1;
  var lastAmazonSig = "";
  var lastToastText = "";
  var lastToastVisible = false;
  var lastSelectedTool = "";
  var lastMode = "";
  var lastPaused = null;
  var lastSpeed = 0;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatEta(sec) {
    var s = Math.max(0, Math.ceil(sec));
    if (s >= 60) {
      var m = Math.floor(s / 60);
      var rem = s % 60;
      return m + "m " + (rem < 10 ? "0" : "") + rem + "s";
    }
    return s + "s";
  }

  function getShippingCost(state, shipping) {
    if (shipping === "sameday") {
      return state.prime ? G.SAMEDAY_COST_PRIME : G.SAMEDAY_COST_NOPRIME;
    }
    return 0;
  }

  function getItemOrderStatus(state, kind, itemId) {
    for (var i = 0; i < state.orders.length; i++) {
      var o = state.orders[i];
      if (o.kind === kind && o.itemId === itemId) {
        return { status: "transit", order: o };
      }
    }
    for (var j = 0; j < state.doorBoxes.length; j++) {
      var b = state.doorBoxes[j];
      if (b.kind === kind && b.itemId === itemId) {
        return { status: "door", box: b };
      }
    }
    if (
      state.room &&
      state.room.carryingBox &&
      state.room.carryingBox.kind === kind &&
      state.room.carryingBox.itemId === itemId
    ) {
      return { status: "carrying", box: state.room.carryingBox };
    }
    if (
      state.install &&
      state.install.box &&
      state.install.box.kind === kind &&
      state.install.box.itemId === itemId
    ) {
      return { status: "installing", box: state.install.box };
    }
    return null;
  }

  function getState() {
    return G.state;
  }

  function setTextIfChanged(el, val) {
    if (el && el.textContent !== val) {
      el.textContent = val;
    }
  }

  function buildHotbar() {
    var container = dom.hotbarSlots;
    if (!container) return;
    container.innerHTML = "";
    hotbarSlotEls = {};
    hotbarCountEls = {};

    for (var i = 0; i < G.BLOCK_ORDER.length; i++) {
      var id = G.BLOCK_ORDER[i];
      var def = G.BLOCKS[id];
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hotbar-slot";
      btn.setAttribute("data-tool", id);
      btn.title = def.name + " ($" + def.cost + ") — " + def.desc;

      btn.innerHTML =
        '<span class="slot-key">' + def.key + "</span>" +
        '<span class="slot-count" data-count-for="' + id + '">x0</span>' +
        '<span class="slot-emoji">' + def.emoji + "</span>" +
        '<span class="slot-name">' + escapeHtml(def.name) + "</span>" +
        '<span class="slot-cost">$' + def.cost + "</span>";

      (function (toolId) {
        btn.addEventListener("click", function () {
          var s = getState();
          if (!s) return;
          s.selectedTool = toolId;
          G.updateUI(s, true);
        });
      })(id);

      container.appendChild(btn);
      hotbarSlotEls[id] = btn;
      hotbarCountEls[id] = btn.querySelector(".slot-count");
    }

    // Erase tool (X)
    var eraseBtn = document.createElement("button");
    eraseBtn.type = "button";
    eraseBtn.className = "hotbar-slot slot-erase";
    eraseBtn.setAttribute("data-tool", "erase");
    eraseBtn.title = "Erase / Salvage block (X or Right-Click)";
    eraseBtn.innerHTML =
      '<span class="slot-key">X</span>' +
      '<span class="slot-emoji">🧹</span>' +
      '<span class="slot-name">Erase</span>' +
      '<span class="slot-cost">50% $</span>';

    eraseBtn.addEventListener("click", function () {
      var s = getState();
      if (!s) return;
      s.selectedTool = "erase";
      G.updateUI(s, true);
    });

    container.appendChild(eraseBtn);
    hotbarSlotEls.erase = eraseBtn;
  }

  function buildCrewCards() {
    var container = dom.crewList;
    if (!container) return;
    container.innerHTML = "";
    crewEls = {};

    for (var i = 0; i < G.CREW.length; i++) {
      var c = G.CREW[i];
      var card = document.createElement("div");
      card.className = "crew-card crew-locked";
      card.title = c.desc;
      card.innerHTML =
        '<div class="crew-top">' +
          '<span><span class="crew-name">' + c.emoji + " " + escapeHtml(c.name) + "</span> " +
          '<span class="crew-role">(' + escapeHtml(c.role) + ")</span></span>" +
          '<span class="crew-status">Unlocks at ' + c.unlockPlayers + " players</span>" +
        "</div>" +
        '<div class="crew-bar-wrap"><div class="crew-bar-fill"></div></div>';

      container.appendChild(card);
      crewEls[c.id] = {
        card: card,
        status: card.querySelector(".crew-status"),
        bar: card.querySelector(".crew-bar-fill")
      };
    }
  }

  G.toggleMode = function (state) {
    var s = state || getState();
    if (!s || s.gameOver) return;
    if (s.install) {
      G.showToast(s, "Finish or abort the PC install first!", 2.0);
      return;
    }
    if (typeof G.clearKeys === "function") G.clearKeys();
    s.mode = s.mode === "base" ? "room" : "base";
    G.updateUI(s, true);
  };

  G.isAmazonOpen = function () {
    return amazonOpen;
  };

  G.openAmazonModal = function () {
    var s = getState();
    if (!s || s.gameOver) return;
    if (typeof G.clearKeys === "function") G.clearKeys();
    amazonOpen = true;
    lastAmazonSig = "";
    if (dom.modalAmazon) dom.modalAmazon.classList.remove("hidden");
    renderAmazonModal(s, true);
  };

  G.closeAmazonModal = function () {
    amazonOpen = false;
    if (dom.modalAmazon) dom.modalAmazon.classList.add("hidden");
  };

  function renderAmazonModal(state, force) {
    if (!amazonOpen || !dom.amazonContent) return;

    // Update Prime UI
    if (dom.primeBadge) {
      dom.primeBadge.classList.toggle("hidden", !state.prime);
    }
    setTextIfChanged(
      dom.primeStatusText,
      state.prime
        ? "Prime: Active (Next bill Day " + state.primeNextBillDay + ")"
        : "Prime: Off ($" + G.PRIME_MONTHLY_COST + "/mo · Free 2-day)"
    );
    setTextIfChanged(
      dom.btnTogglePrime,
      state.prime ? "Cancel Prime" : "Join Prime ($" + G.PRIME_MONTHLY_COST + ")"
    );

    // Update shipping labels
    setTextIfChanged(
      dom.shipStandardLabel,
      state.prime ? "Prime 2-Day (2 days · Free)" : "Standard (5 days · Free)"
    );
    var sameDayCost = getShippingCost(state, "sameday");
    setTextIfChanged(dom.shipSamedayLabel, "Same-Day ($" + sameDayCost + ")");

    // Orders count badge
    var totalOrderBadge =
      state.orders.length +
      state.doorBoxes.length +
      (state.room && state.room.carryingBox ? 1 : 0);
    setTextIfChanged(dom.ordersCount, String(totalOrderBadge));

    var shipCost = getShippingCost(state, selectedShipping);

    // Affordability bitmask (Prime + each hardware next-tier + each unowned decor)
    // Avoids rebuilding DOM on every money tick when affordability hasn't changed.
    var affordMask = 0;
    var bit = 1;
    if (!state.prime && state.money >= G.PRIME_MONTHLY_COST) affordMask |= bit;
    bit <<= 1;
    for (var hi = 0; hi < G.HARDWARE_ORDER.length; hi++) {
      var hKey = G.HARDWARE_ORDER[hi];
      var hDef = G.HARDWARE[hKey];
      var hNext = state.hardware[hKey] + 1;
      if (hNext < hDef.tiers.length && state.money >= hDef.tiers[hNext].price + shipCost) {
        affordMask |= bit;
      }
      bit <<= 1;
    }
    for (var di = 0; di < G.DECORATIONS.length; di++) {
      var dDef = G.DECORATIONS[di];
      if (!state.decorations[dDef.id] && state.money >= dDef.price + shipCost) {
        affordMask |= bit;
      }
      bit <<= 1;
    }

    // Build signature to avoid thrashing DOM while hovering/clicking buttons
    var sigParts = [
      activeAmazonTab,
      selectedShipping,
      state.prime ? "P" : "N",
      affordMask,
      state.hardware.cpu,
      state.hardware.ram,
      state.hardware.storage,
      state.hardware.internet,
      Object.keys(state.decorations).length,
      state.orders.length,
      state.doorBoxes.length,
      state.room && state.room.carryingBox ? state.room.carryingBox.id : 0,
      state.install && state.install.box ? state.install.box.id : 0
    ];
    if (activeAmazonTab === "orders") {
      for (var oi = 0; oi < state.orders.length; oi++) {
        sigParts.push(state.orders[oi].id + ":" + Math.ceil(state.orders[oi].remainingSec));
      }
    }
    var sig = sigParts.join("|");
    if (!force && sig === lastAmazonSig) return;
    lastAmazonSig = sig;

    var html = "";

    if (activeAmazonTab === "hardware") {
      html += '<div class="amazon-grid">';
      for (var i = 0; i < G.HARDWARE_ORDER.length; i++) {
        var key = G.HARDWARE_ORDER[i];
        var hw = G.HARDWARE[key];
        var curTier = state.hardware[key];
        var curObj = hw.tiers[curTier];
        var nextTier = curTier + 1;
        var hasNext = nextTier < hw.tiers.length;
        var pending = getItemOrderStatus(state, "hardware", key);

        html += '<div class="amazon-card' + (!hasNext ? " owned" : "") + '">';
        html += '<div class="amazon-card-head">';
        html +=
          '<div><div class="amazon-card-cat">' + hw.emoji + " " + escapeHtml(hw.label) + "</div>" +
          '<div class="amazon-card-title">' +
          escapeHtml(hasNext ? hw.tiers[nextTier].name : curObj.name) +
          "</div></div>";
        html += '<span class="hw-tier-tag">T' + curTier + " → T" + (hasNext ? nextTier : curTier) + "</span>";
        html += "</div>";

        html += '<div class="amazon-card-cur">Installed: ' + escapeHtml(curObj.name) + " (" + escapeHtml(curObj.desc) + ")</div>";

        if (hasNext) {
          var nextObj = hw.tiers[nextTier];
          var totalCost = nextObj.price + shipCost;
          var canAfford = state.money >= totalCost;
          html += '<div class="amazon-card-desc">Upgrade: ' + escapeHtml(nextObj.desc) + "</div>";
          html += '<div class="amazon-card-foot">';
          html += '<span class="amazon-price">$' + nextObj.price + (shipCost > 0 ? " + $" + shipCost : "") + "</span>";

          if (pending) {
            var label =
              pending.status === "transit"
                ? "🚚 In Transit (" + formatEta(pending.order.remainingSec) + ")"
                : pending.status === "door"
                ? "📦 At Door (Room)"
                : pending.status === "carrying"
                ? "📦 Carrying (Desk)"
                : "🔧 Installing";
            html += '<button class="btn btn-small" disabled>' + label + "</button>";
          } else {
            html +=
              '<button class="btn btn-small btn-amazon" data-order-kind="hardware" data-order-id="' +
              key +
              '"' +
              (canAfford ? "" : " disabled") +
              ">" +
              (canAfford ? "Order ($" + totalCost + ")" : "Need $" + totalCost) +
              "</button>";
          }
          html += "</div>";
        } else {
          html += '<div class="amazon-card-desc">Maximum tier installed!</div>';
          html += '<div class="amazon-card-foot"><span class="amazon-price">MAXED</span><button class="btn btn-small" disabled>✓ Owned</button></div>';
        }
        html += "</div>";
      }
      html += "</div>";
    } else if (activeAmazonTab === "decor") {
      html += '<div class="amazon-grid">';
      for (var d = 0; d < G.DECORATIONS.length; d++) {
        var dec = G.DECORATIONS[d];
        var owned = !!state.decorations[dec.id];
        var decPending = getItemOrderStatus(state, "decor", dec.id);
        var decTotal = dec.price + shipCost;
        var decAfford = state.money >= decTotal;

        html += '<div class="amazon-card' + (owned ? " owned" : "") + '">';
        html += '<div class="amazon-card-head">';
        html += '<div class="amazon-card-title">' + dec.emoji + " " + escapeHtml(dec.name) + "</div>";
        html += "</div>";
        html += '<div class="amazon-card-desc">' + escapeHtml(dec.buffText) + "</div>";
        html += '<div class="amazon-card-foot">';
        html += '<span class="amazon-price">$' + dec.price + (shipCost > 0 && !owned ? " + $" + shipCost : "") + "</span>";

        if (owned) {
          html += '<button class="btn btn-small" disabled>✓ Placed in Room</button>';
        } else if (decPending) {
          var decLabel =
            decPending.status === "transit"
              ? "🚚 In Transit (" + formatEta(decPending.order.remainingSec) + ")"
              : decPending.status === "carrying"
              ? "📦 Carrying (Desk)"
              : "📦 At Door (Room)";
          html += '<button class="btn btn-small" disabled>' + decLabel + "</button>";
        } else {
          html +=
            '<button class="btn btn-small btn-amazon" data-order-kind="decor" data-order-id="' +
            dec.id +
            '"' +
            (decAfford ? "" : " disabled") +
            ">" +
            (decAfford ? "Order ($" + decTotal + ")" : "Need $" + decTotal) +
            "</button>";
        }
        html += "</div></div>";
      }
      html += "</div>";
    } else {
      // Orders tab
      if (state.doorBoxes.length > 0 || (state.room && state.room.carryingBox)) {
        html += '<div class="orders-section-title">📦 Delivered — Ready in Your Room [Tab]</div>';
        if (state.room && state.room.carryingBox) {
          html +=
            '<div class="order-row"><div class="order-row-top"><span>🤲 Carrying: <b>' +
            escapeHtml(state.room.carryingBox.name) +
            '</b></span><span class="order-mini-eta">Walk to PC / Room!</span></div></div>';
        }
        for (var bi = 0; bi < state.doorBoxes.length; bi++) {
          var box = state.doorBoxes[bi];
          html +=
            '<div class="order-row"><div class="order-row-top"><span>📦 <b>' +
            escapeHtml(box.name) +
            '</b></span><span class="order-mini-eta">At Bedroom Door</span></div></div>';
        }
      }

      if (state.orders.length > 0) {
        html += '<div class="orders-section-title">🚚 In Transit</div>';
        for (var k = 0; k < state.orders.length; k++) {
          var ord = state.orders[k];
          var pct = ord.totalSec > 0 ? Math.max(0, Math.min(100, (1 - ord.remainingSec / ord.totalSec) * 100)) : 100;
          html +=
            '<div class="order-row">' +
            '<div class="order-row-top">' +
            "<span>" + (ord.kind === "hardware" ? "🔧 " : "🛋️ ") + "<b>" + escapeHtml(ord.name) + "</b></span>" +
            '<span class="order-mini-eta">ETA ' + formatEta(ord.remainingSec) + "</span>" +
            "</div>" +
            '<div class="order-progress-wrap"><div class="order-progress-fill" style="width:' + pct.toFixed(1) + '%"></div></div>' +
            "</div>";
        }
      }

      if (state.orders.length === 0 && state.doorBoxes.length === 0 && !(state.room && state.room.carryingBox)) {
        html += '<div class="empty-state">No active orders or packages at your door.</div>';
      }
    }

    dom.amazonContent.innerHTML = html;
  }

  G.initUI = function (stateRef) {
    if (stateRef) G.state = stateRef;

    // Cache DOM elements
    dom.prestigeBadge = document.getElementById("prestige-badge");
    dom.serverStatusBadge = document.getElementById("server-status-badge");
    dom.boldnessBadge = document.getElementById("boldness-badge");
    dom.statMoney = document.getElementById("stat-money");
    dom.statLoot = document.getElementById("stat-loot");
    dom.statPlayers = document.getElementById("stat-players");
    dom.clockIcon = document.getElementById("clock-icon");
    dom.statClock = document.getElementById("stat-clock");
    dom.statNight = document.getElementById("stat-night");

    dom.btnMode = document.getElementById("btn-mode");
    dom.btnSleep = document.getElementById("btn-sleep");
    dom.btnPause = document.getElementById("btn-pause");
    dom.btnSpeed = document.getElementById("btn-speed");
    dom.btnMusic = document.getElementById("btn-music");
    dom.btnReset = document.getElementById("btn-reset");

    dom.toastBanner = document.getElementById("toast-banner");
    dom.roomHint = document.getElementById("room-hint");
    dom.pauseOverlay = document.getElementById("pause-overlay");

    dom.hotbar = document.getElementById("hotbar");
    dom.hotbarSlots = document.getElementById("hotbar-slots");
    dom.ramMeter = document.getElementById("ram-meter");
    dom.cpuMeter = document.getElementById("cpu-meter");

    dom.btnAmazon = document.getElementById("btn-amazon");
    dom.hardwareList = document.getElementById("hardware-list");
    dom.ordersMini = document.getElementById("orders-mini");
    dom.crewList = document.getElementById("crew-list");
    dom.eventFeed = document.getElementById("event-feed");

    dom.modalAmazon = document.getElementById("modal-amazon");
    dom.btnCloseAmazon = document.getElementById("btn-close-amazon");
    dom.primeBadge = document.getElementById("prime-badge");
    dom.primeStatusText = document.getElementById("prime-status-text");
    dom.btnTogglePrime = document.getElementById("btn-toggle-prime");
    dom.ordersCount = document.getElementById("orders-count");
    dom.shipStandardLabel = document.getElementById("ship-standard-label");
    dom.shipSamedayLabel = document.getElementById("ship-sameday-label");
    dom.amazonContent = document.getElementById("amazon-content");

    dom.modalGameOver = document.getElementById("modal-gameover");
    dom.gameoverStats = document.getElementById("gameover-stats");
    dom.btnRestart = document.getElementById("btn-restart");

    buildHotbar();
    buildCrewCards();

    // Reset diff caches
    lastHardwareSig = "";
    lastOrdersMiniSig = "";
    lastEventsTop = null;
    lastEventsLen = -1;
    lastAmazonSig = "";
    lastSelectedTool = "";
    lastMode = "";
    lastPaused = null;
    lastSpeed = 0;
    gameOverShown = false;

    if (uiInitialized) return;
    uiInitialized = true;

    if (dom.btnMusic) {
      var syncMusicBtn = function () {
        var m = G.audio && typeof G.audio.isMuted === "function" && G.audio.isMuted();
        dom.btnMusic.textContent = m ? "🔇" : "🔊";
        dom.btnMusic.title = m ? "Unmute Background Music (M)" : "Mute Background Music (M)";
      };
      syncMusicBtn();
      G.syncMusicButton = syncMusicBtn;
      dom.btnMusic.addEventListener("click", function () {
        if (G.audio && typeof G.audio.toggleMuted === "function") {
          G.audio.toggleMuted();
          syncMusicBtn();
        }
      });
    }

    if (dom.btnMode) {
      dom.btnMode.addEventListener("click", function () {
        G.toggleMode(getState());
      });
    }

    if (dom.btnSleep) {
      dom.btnSleep.addEventListener("click", function () {
        var s = getState();
        if (!s || s.gameOver) return;
        if (typeof G.triggerSleep === "function") {
          G.triggerSleep(s);
        }
        G.updateUI(s, true);
      });
    }

    if (dom.btnPause) {
      dom.btnPause.addEventListener("click", function () {
        var s = getState();
        if (!s || s.gameOver) return;
        s.paused = !s.paused;
        G.updateUI(s, true);
      });
    }

    if (dom.btnSpeed) {
      dom.btnSpeed.addEventListener("click", function () {
        var s = getState();
        if (!s || s.gameOver) return;
        s.speed = s.speed === 1 ? 2 : 1;
        G.updateUI(s, true);
      });
    }

    if (dom.btnReset) {
      dom.btnReset.addEventListener("click", function () {
        if (!window.confirm("Reset your 100K server save and start from Day 1?")) return;
        if (typeof G.resetGame === "function") {
          G.resetGame();
        } else {
          G.state = G.resetSave();
          G.updateUI(G.state, true);
        }
      });
    }

    if (dom.btnAmazon) {
      dom.btnAmazon.addEventListener("click", function () {
        G.openAmazonModal();
      });
    }

    if (dom.btnCloseAmazon) {
      dom.btnCloseAmazon.addEventListener("click", function () {
        G.closeAmazonModal();
      });
    }

    if (dom.modalAmazon) {
      dom.modalAmazon.addEventListener("click", function (e) {
        if (e.target === dom.modalAmazon) {
          G.closeAmazonModal();
        }
      });

      var tabBtns = dom.modalAmazon.querySelectorAll(".tab-btn");
      for (var t = 0; t < tabBtns.length; t++) {
        tabBtns[t].addEventListener("click", function (e) {
          var tab = e.currentTarget.getAttribute("data-tab");
          if (!tab) return;
          activeAmazonTab = tab;
          for (var j = 0; j < tabBtns.length; j++) {
            tabBtns[j].classList.toggle("active", tabBtns[j].getAttribute("data-tab") === tab);
          }
          renderAmazonModal(getState(), true);
        });
      }

      var shipRadios = dom.modalAmazon.querySelectorAll('input[name="shipping"]');
      for (var r = 0; r < shipRadios.length; r++) {
        shipRadios[r].addEventListener("change", function (e) {
          if (e.target.checked) {
            selectedShipping = e.target.value;
            renderAmazonModal(getState(), true);
          }
        });
      }
    }

    if (dom.btnTogglePrime) {
      dom.btnTogglePrime.addEventListener("click", function () {
        var s = getState();
        if (!s) return;
        if (typeof G.togglePrime === "function") {
          G.togglePrime(s);
        } else {
          if (!s.prime) {
            if (s.money < G.PRIME_MONTHLY_COST) {
              G.showToast(s, "Need $" + G.PRIME_MONTHLY_COST + " to join Prime!", 2.2);
              return;
            }
            s.money -= G.PRIME_MONTHLY_COST;
            s.prime = true;
            s.primeNextBillDay = s.dayNumber + G.MONTH_DAYS;
            G.addEvent(s, "Subscribed to Amazon Prime! Free 2-day shipping unlocked.", "good");
          } else {
            s.prime = false;
            G.addEvent(s, "Cancelled Amazon Prime subscription.", "info");
          }
        }
        renderAmazonModal(s, true);
        G.updateUI(s, true);
      });
    }

    if (dom.amazonContent) {
      dom.amazonContent.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-order-kind]");
        if (!btn || btn.disabled) return;
        var s = getState();
        if (!s) return;
        var kind = btn.getAttribute("data-order-kind");
        var itemId = btn.getAttribute("data-order-id");
        if (typeof G.placeAmazonOrder === "function") {
          G.placeAmazonOrder(s, kind, itemId, selectedShipping);
        }
        renderAmazonModal(s, true);
        G.updateUI(s, true);
      });
    }

    if (dom.btnRestart) {
      dom.btnRestart.addEventListener("click", function () {
        if (typeof G.resetGame === "function") {
          G.resetGame();
        } else {
          G.state = G.resetSave();
          if (dom.modalGameOver) dom.modalGameOver.classList.add("hidden");
          gameOverShown = false;
          G.updateUI(G.state, true);
        }
      });
    }
  };

  function updateHardwarePanel(state, force) {
    var sig =
      state.hardware.cpu +
      "|" +
      state.hardware.ram +
      "|" +
      state.hardware.storage +
      "|" +
      state.hardware.internet;
    if (!force && sig === lastHardwareSig) return;
    lastHardwareSig = sig;

    if (!dom.hardwareList) return;
    var html = "";
    for (var i = 0; i < G.HARDWARE_ORDER.length; i++) {
      var key = G.HARDWARE_ORDER[i];
      var hw = G.HARDWARE[key];
      var tierIdx = state.hardware[key];
      var tier = hw.tiers[tierIdx];
      html +=
        '<div class="hw-row">' +
        '<div class="hw-left">' +
        '<span class="hw-title">' + hw.emoji + " " + escapeHtml(tier.name) + "</span>" +
        '<span class="hw-sub">' + escapeHtml(tier.desc) + "</span>" +
        "</div>" +
        '<span class="hw-tier-tag">T' + tierIdx + "</span>" +
        "</div>";
    }
    dom.hardwareList.innerHTML = html;
  }

  function updateOrdersMini(state, force) {
    if (!dom.ordersMini) return;
    var parts = [state.doorBoxes.length, state.room && state.room.carryingBox ? 1 : 0];
    for (var i = 0; i < state.orders.length; i++) {
      parts.push(state.orders[i].id + ":" + Math.ceil(state.orders[i].remainingSec));
    }
    var sig = parts.join("|");
    if (!force && sig === lastOrdersMiniSig) return;
    lastOrdersMiniSig = sig;

    var html = "";
    if (state.doorBoxes.length > 0) {
      html +=
        '<div class="door-boxes-badge">📦 ' +
        state.doorBoxes.length +
        " box" +
        (state.doorBoxes.length === 1 ? "" : "es") +
        " at door! [Tab]</div>";
    }
    for (var j = 0; j < state.orders.length && j < 3; j++) {
      var ord = state.orders[j];
      html +=
        '<div class="order-mini-row">' +
        '<span class="order-mini-name">🚚 ' + escapeHtml(ord.name) + "</span>" +
        '<span class="order-mini-eta">' + formatEta(ord.remainingSec) + "</span>" +
        "</div>";
    }
    if (state.orders.length > 3) {
      html += '<div class="order-mini-row"><span>+' + (state.orders.length - 3) + " more orders...</span></div>";
    }
    dom.ordersMini.innerHTML = html;
  }

  function updateCrewPanel(state) {
    for (var i = 0; i < G.CREW.length; i++) {
      var def = G.CREW[i];
      var el = crewEls[def.id];
      var cs = state.crew[def.id];
      if (!el || !cs) continue;

      if (!cs.unlocked) {
        el.card.className = "crew-card crew-locked";
        setTextIfChanged(el.status, "Unlocks at " + def.unlockPlayers + " players");
        var peakP = Math.max(state.peakPlayers || 0, state.players || 0);
        el.bar.style.width = Math.min(100, (peakP / def.unlockPlayers) * 100).toFixed(0) + "%";
        el.bar.classList.remove("ready");
      } else {
        el.card.className = "crew-card crew-unlocked";
        var rem = Math.max(0, cs.cooldown);
        var pct = def.cooldown > 0 ? Math.max(0, Math.min(100, (1 - rem / def.cooldown) * 100)) : 100;
        if (rem <= 0.1) {
          setTextIfChanged(el.status, "● READY");
          el.bar.classList.add("ready");
        } else {
          setTextIfChanged(el.status, "CD " + Math.ceil(rem) + "s");
          el.bar.classList.remove("ready");
        }
        el.bar.style.width = pct.toFixed(0) + "%";
      }
    }
  }

  function updateEventFeed(state, force) {
    if (!dom.eventFeed) return;
    var topEv = state.events.length > 0 ? state.events[0] : null;
    if (!force && topEv === lastEventsTop && state.events.length === lastEventsLen) {
      return;
    }
    lastEventsTop = topEv;
    lastEventsLen = state.events.length;

    var html = "";
    var limit = Math.min(state.events.length, 40);
    for (var i = 0; i < limit; i++) {
      var ev = state.events[i];
      html +=
        '<div class="event-item event-' + escapeHtml(ev.kind || "info") + '">' +
        '<span class="event-time">[' + escapeHtml(ev.timeLabel) + "]</span>" +
        escapeHtml(ev.text) +
        "</div>";
    }
    dom.eventFeed.innerHTML = html;
  }

  function showGameOverModal(state) {
    if (!dom.modalGameOver || !dom.gameoverStats) return;
    gameOverShown = true;
    G.closeAmazonModal();

    var rows = [
      ["Nights Survived", String(state.nightsSurvived)],
      ["Loot Earned", String(Math.floor(state.stats.lootEarned))],
      ["Raiders Stopped", String(state.stats.raidersStopped)],
      ["Peak Players", String(Math.floor(state.peakPlayers))],
      ["Final Score", String(G.getScore(state))],
      ["Prestige Rank", G.getPrestigeRank(state)]
    ];

    var html = "";
    for (var i = 0; i < rows.length; i++) {
      html +=
        '<div class="gameover-stat-row">' +
        "<span>" + escapeHtml(rows[i][0]) + "</span>" +
        '<span class="gameover-stat-val">' + escapeHtml(rows[i][1]) + "</span>" +
        "</div>";
    }
    dom.gameoverStats.innerHTML = html;
    dom.modalGameOver.classList.remove("hidden");
  }

  G.updateUI = function (state, force) {
    if (!state) return;

    // Mode, Pause, Speed sync
    if (force || state.mode !== lastMode) {
      lastMode = state.mode;
      var isRoom = state.mode === "room";
      setTextIfChanged(dom.btnMode, isRoom ? "🏰 Base [Tab]" : "🛏️ Room [Tab]");
      if (dom.hotbar) dom.hotbar.classList.toggle("hidden", isRoom);
      if (dom.roomHint) dom.roomHint.classList.toggle("hidden", !isRoom);
    }

    if (force || state.paused !== lastPaused) {
      lastPaused = state.paused;
      setTextIfChanged(dom.btnPause, state.paused ? "▶ Resume" : "⏸ Pause");
      if (dom.pauseOverlay) {
        dom.pauseOverlay.classList.toggle("hidden", !state.paused || state.gameOver);
      }
    }

    if (force || state.speed !== lastSpeed) {
      lastSpeed = state.speed;
      setTextIfChanged(dom.btnSpeed, "⏩ " + state.speed + "x");
    }

    // Top bar stats
    var loot = G.getLootSummary(state);
    var net = G.getInternetStats(state);

    setTextIfChanged(dom.statMoney, "$" + Math.floor(state.money));
    setTextIfChanged(dom.statLoot, loot.total + " / " + loot.capacity);
    setTextIfChanged(dom.statPlayers, Math.floor(state.players) + " / " + net.maxPlayers);
    setTextIfChanged(dom.statClock, G.formatClock(state));
    setTextIfChanged(dom.clockIcon, state.isNight ? "🌙" : "☀️");
    setTextIfChanged(dom.statNight, "Night " + state.nightsSurvived);
    setTextIfChanged(dom.prestigeBadge, G.getPrestigeRank(state));

    if (dom.serverStatusBadge) {
      if (state.serverOnline) {
        setTextIfChanged(dom.serverStatusBadge, "● ONLINE");
        dom.serverStatusBadge.className = "badge badge-online";
      } else {
        setTextIfChanged(dom.serverStatusBadge, "● OFFLINE");
        dom.serverStatusBadge.className = "badge badge-offline";
      }
    }

    if (dom.boldnessBadge) {
      dom.boldnessBadge.classList.toggle("hidden", !(state.boldnessTimer > 0));
    }

    // Count blocks per type in a single pass
    var totalBlocks = 0;
    var typeCounts = { wall: 0, barrel: 0, trap: 0, turret: 0, vault: 0, farm: 0 };
    for (var i = 0; i < state.grid.length; i++) {
      var b = state.grid[i];
      if (!b) continue;
      totalBlocks++;
      if (typeCounts[b.type] !== undefined) typeCounts[b.type]++;
    }

    // RAM & CPU meters
    var ramCap = G.getRamCap(state);
    var cpuCap = G.getCpuCap(state);
    setTextIfChanged(dom.ramMeter, "RAM: " + totalBlocks + " / " + ramCap);
    if (dom.ramMeter) {
      dom.ramMeter.className =
        totalBlocks >= ramCap
          ? "meter meter-danger"
          : totalBlocks >= ramCap * 0.85
          ? "meter meter-warn"
          : "meter";
    }

    setTextIfChanged(dom.cpuMeter, "CPU: " + typeCounts.turret + " / " + cpuCap + " turrets");
    if (dom.cpuMeter) {
      dom.cpuMeter.className =
        typeCounts.turret > cpuCap
          ? "meter meter-danger"
          : typeCounts.turret === cpuCap
          ? "meter meter-warn"
          : "meter";
    }

    // Hotbar active highlight & block counts
    if (force || state.selectedTool !== lastSelectedTool) {
      lastSelectedTool = state.selectedTool;
      for (var toolKey in hotbarSlotEls) {
        if (hotbarSlotEls.hasOwnProperty(toolKey)) {
          hotbarSlotEls[toolKey].classList.toggle("active", toolKey === state.selectedTool);
        }
      }
    }
    for (var k = 0; k < G.BLOCK_ORDER.length; k++) {
      var bid = G.BLOCK_ORDER[k];
      setTextIfChanged(hotbarCountEls[bid], "x" + typeCounts[bid]);
    }

    // Sidebar panels
    updateHardwarePanel(state, force);
    updateOrdersMini(state, force);
    updateCrewPanel(state);
    updateEventFeed(state, force);

    // Toast banner
    var showToast = state.toast && state.toast.timer > 0 && state.toast.text;
    if (showToast) {
      if (!lastToastVisible || state.toast.text !== lastToastText) {
        lastToastVisible = true;
        lastToastText = state.toast.text;
        setTextIfChanged(dom.toastBanner, state.toast.text);
        if (dom.toastBanner) dom.toastBanner.classList.remove("hidden");
      }
    } else if (lastToastVisible) {
      lastToastVisible = false;
      if (dom.toastBanner) dom.toastBanner.classList.add("hidden");
    }

    // Amazon modal live refresh
    if (amazonOpen) {
      renderAmazonModal(state, force);
    }

    // Game Over modal
    if (state.gameOver && !gameOverShown) {
      showGameOverModal(state);
    } else if (!state.gameOver && gameOverShown) {
      gameOverShown = false;
      if (dom.modalGameOver) dom.modalGameOver.classList.add("hidden");
    }
  };
})();
