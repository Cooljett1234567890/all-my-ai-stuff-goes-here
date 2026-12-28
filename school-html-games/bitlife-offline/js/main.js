/* ==========================================================================
   BitLife Offline — js/main.js
   Boot, creator, +Age flow, boss key, autosave wiring.
   Plain browser JS. No modules, no fetch, no XHR. Loads over file://.
   ========================================================================== */
window.BitSim = window.BitSim || {};

(function () {
  'use strict';

  var E = window.BitSim.engine;
  var UI = window.BitSim.ui;
  var A = window.BitSim.audio;

  var game = null;
  var busy = false;
  var tombstoneShown = false;
  var bossOn = false;
  var muteBeforeBoss = false;
  var booted = false;

  function storageGet(key) {
    try { return window.localStorage ? window.localStorage.getItem(key) : null; } catch (e) { return null; }
  }

  function storageSet(key, val) {
    try { if (window.localStorage) window.localStorage.setItem(key, val); } catch (e) {}
  }

  function storageRemove(key) {
    try { if (window.localStorage) window.localStorage.removeItem(key); } catch (e) {}
  }

  function autosave() {
    if (!game) return;
    if (game.alive) storageSet(E.saveSlots.ACTIVE, E.serialize(game));
    else storageRemove(E.saveSlots.ACTIVE);
  }

  function saveGraveyard() {
    if (!game) return;
    var list = [];
    try {
      var raw = storageGet(E.saveSlots.GRAVE);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) list = parsed;
      }
    } catch (e) { list = []; }
    var ribbons = (Array.isArray(game.ribbons) && game.ribbons.length) ? game.ribbons : E.earnRibbons(game);
    var career = 'Unemployed';
    if (game.job && game.job.employed) career = game.job.title;
    else if (game.history && game.history.bestJob && game.history.bestJob.title) career = game.history.bestJob.title;
    var entry = {
      name: game.name,
      age: game.age,
      cause: game.causeOfDeath || 'Unknown',
      netWorth: E.fmtMoney(game, E.netWorth(game)),
      children: (game.children || []).length,
      career: career,
      ribbons: ribbons.map(function (r) { return { id: r.id, name: r.name, emoji: r.emoji, desc: r.desc }; }),
      epitaph: E.epitaph(game),
      date: Date.now()
    };
    list.push(entry);
    if (list.length > 60) list = list.slice(list.length - 60);
    storageSet(E.saveSlots.GRAVE, JSON.stringify(list));
  }

  function handleDeath(cause) {
    if (!game || tombstoneShown) return;
    tombstoneShown = true;
    if (game.alive) {
      game.alive = false;
      game.causeOfDeath = cause || game.causeOfDeath || 'Unknown';
    }
    if (!Array.isArray(game.ribbons) || !game.ribbons.length) {
      game.ribbons = E.earnRibbons(game);
      if (game.records) game.records.ribbons = game.ribbons.map(function (r) { return r.id; });
    }
    saveGraveyard();
    storageRemove(E.saveSlots.ACTIVE);
    UI.disableDock(true);
    UI.showTombstone(game);
    if (A && A.grave) A.grave();
    if (A && A.flatline && window.setTimeout) {
      window.setTimeout(function () {
        try { if (A && A.flatline) A.flatline(); } catch (e) {}
      }, 700);
    }
  }

  function startNewGame(opts) {
    game = E.newGame(opts || {});
    tombstoneShown = false;
    busy = false;
    UI.hideCreator();
    UI.setGame(game);
    if (UI.getActiveTab && UI.getActiveTab()) UI.setTab(null);
    UI.renderAll(game);
    UI.disableDock(false);
    autosave();
    if (A && A.chime) A.chime();
    UI.showToast('Welcome to the world, ' + game.name + '!', 'good');
    UI.autoScroll();
  }

  function showCreator() {
    UI.disableDock(true);
    UI.showCreator(function (opts) {
      startNewGame(opts);
    });
  }

  function loadActive() {
    var raw = storageGet(E.saveSlots.ACTIVE);
    if (!raw) {
      showCreator();
      return false;
    }
    var g = null;
    try { g = E.deserialize(raw); } catch (e) { g = null; }
    if (!g) {
      storageRemove(E.saveSlots.ACTIVE);
      showCreator();
      return false;
    }
    game = g;
    tombstoneShown = false;
    busy = false;
    UI.hideCreator();
    UI.setGame(game);
    if (UI.getActiveTab && UI.getActiveTab()) UI.setTab(null);
    UI.renderAll(game);
    if (game.alive) {
      UI.disableDock(false);
      UI.showToast('Welcome back, ' + game.name + '.', 'info');
    } else {
      tombstoneShown = true;
      storageRemove(E.saveSlots.ACTIVE);
      UI.disableDock(true);
      UI.showTombstone(game);
    }
    return true;
  }

  function ageFlow() {
    if (busy || !game || !game.alive) return;
    busy = true;
    UI.disableDock(true);
    if (A && A.tap) A.tap();
    var res;
    try {
      res = E.ageUp(game) || {};
    } catch (e) {
      res = { died: false, events: [] };
    }
    UI.renderAll(game);
    var events = Array.isArray(res.events) ? res.events.slice(0, 2) : [];

    function finish() {
      UI.renderAll(game);
      if (res.died || !game.alive) {
        busy = false;
        handleDeath(res.cause || game.causeOfDeath);
        return;
      }
      var dc = E.deathCheck(game);
      if (dc && !game.alive) {
        busy = false;
        handleDeath(dc.cause);
        return;
      }
      autosave();
      busy = false;
      UI.disableDock(false);
      if (A && A.chime) A.chime();
      UI.autoScroll();
    }

    function nextEvent(i) {
      if (i >= events.length || !game.alive) {
        finish();
        return;
      }
      var evt = events[i];
      UI.showEvent(game, evt, function (choiceIndex) {
        var out = E.applyChoice(game, evt, choiceIndex);
        UI.renderAll(game);
        UI.showOutcome(game, out, function () {
          UI.renderAll(game);
          if (!game.alive) {
            finish();
            return;
          }
          nextEvent(i + 1);
        });
      });
    }

    nextEvent(0);
  }

  function requestNewLife() {
    if (busy) return;
    if (game && game.alive) {
      UI.confirm('Start a new life?', 'Your current life will be left behind. (It stays saved until you start a new one.)', function () {
        showCreator();
      });
    } else {
      showCreator();
    }
  }

  function showCharacterSheet() {
    if (!game) return;
    var edu = game.education || {};
    var html = '<p><b>' + UI.esc(game.name) + '</b> • ' + UI.esc(game.gender) + ' • age ' + game.age + '</p>' +
      '<p>' + UI.esc(game.city) + ', ' + UI.esc(game.country) + '</p>' +
      '<p>Education: ' + UI.esc(edu.degreeName || edu.level || 'none') + (edu.major ? ' (' + UI.esc(edu.major) + ', GPA ' + Number(edu.gpa || 0).toFixed(2) + ')' : '') + '</p>' +
      '<p>Job: ' + UI.esc(game.job && game.job.employed ? game.job.title + ' — ' + E.fmtMoney(game, game.job.salary) + '/yr' : 'Unemployed') + '</p>' +
      '<p>Net worth: ' + UI.esc(E.fmtMoney(game, E.netWorth(game))) + '</p>' +
      '<p>Crimes: ' + (game.records ? game.records.crimes : 0) + ' • Arrests: ' + (game.records ? game.records.arrests : 0) + '</p>';
    UI.modal('Character', html, [{ label: 'Close', cls: 'btn-ghost' }]);
  }

  function setBoss(on) {
    bossOn = !!on;
    if (bossOn) {
      muteBeforeBoss = !!(A && A.muted);
      if (A && !A.muted) {
        try { A.toggleMute(); } catch (e) {}
      }
      UI.updateMuteIcon();
    } else {
      if (A && A.muted && !muteBeforeBoss) {
        try { A.toggleMute(); } catch (e) {}
      }
      UI.updateMuteIcon();
    }
    UI.setBossMode(bossOn);
  }

  function toggleBoss() {
    setBoss(!bossOn);
  }

  function wire() {
    var ageBtn = document.getElementById('btn-age');
    if (ageBtn) ageBtn.addEventListener('click', function () { ageFlow(); });

    var tabIds = ['occupation', 'assets', 'relationships', 'activities'];
    for (var i = 0; i < tabIds.length; i++) {
      (function (tab) {
        var btn = document.getElementById('dock-tab-' + tab);
        if (!btn) return;
        btn.addEventListener('click', function () {
          if (busy || !game || !game.alive) return;
          if (UI.getActiveTab() === tab) UI.setTab(null);
          else UI.setTab(tab);
        });
      })(tabIds[i]);
    }

    var stripClose = document.getElementById('tab-strip-close');
    if (stripClose) stripClose.addEventListener('click', function () {
      if (!busy) UI.setTab(null);
    });

    var themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) themeBtn.addEventListener('click', function () {
      UI.toggleTheme();
      if (A && A.tap) A.tap();
    });

    var muteBtn = document.getElementById('mute-toggle');
    if (muteBtn) muteBtn.addEventListener('click', function () {
      if (!A) return;
      var m = A.toggleMute();
      UI.updateMuteIcon();
      if (!m && A.tap) A.tap();
      UI.showToast(m ? 'Sound muted.' : 'Sound on.', 'info');
    });

    var editBtn = document.getElementById('header-edit');
    if (editBtn) editBtn.addEventListener('click', function () { requestNewLife(); });
    var nameBtn = document.getElementById('header-name');
    if (nameBtn) nameBtn.addEventListener('click', function () { requestNewLife(); });
    var avatarBtn = document.getElementById('header-avatar');
    if (avatarBtn) avatarBtn.addEventListener('click', function () { showCharacterSheet(); });

    if (window.addEventListener) {
      window.addEventListener('keydown', function (e) {
        if (!e) return;
        if (e.key === '`' || e.key === '~' || e.code === 'Backquote') {
          if (e.preventDefault) e.preventDefault();
          toggleBoss();
          return;
        }
        if (bossOn && e.key === 'Escape') {
          if (e.preventDefault) e.preventDefault();
          setBoss(false);
        }
      });
    }
  }

  function boot() {
    if (booted) return;
    booted = true;
    if (A && A.init) A.init();
    if (UI && UI.init) UI.init();
    UI.onChange = function () {
      if (!game) return;
      if (game.alive) autosave();
      else if (!tombstoneShown) handleDeath(game.causeOfDeath);
    };
    UI.onNewLife = function () { showCreator(); };
    UI.onResume = function () { loadActive(); };
    wire();
    loadActive();
  }

  window.BitSim.main = {
    boot: boot,
    age: ageFlow,
    showCreator: showCreator,
    startNewGame: startNewGame,
    getGame: function () { return game; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
