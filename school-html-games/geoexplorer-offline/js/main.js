/* ============================================================================
   GeoExplorer Offline — js/main.js
   Game controller: Classic 5-round World, Country/Continent Streak, 60-second
   Blitz, custom panoramas, localStorage stats, boss key (~) study sheet.
   ========================================================================== */
window.GeoOffline = window.GeoOffline || {};

(function (G) {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var STORE_KEY = 'geoexplorer.v1.stats';
  var BLITZ_SECONDS = 60;
  var REGION_NAMES = {
    'north-america': 'North America',
    'south-america': 'South America',
    'europe': 'Europe',
    'uk-ireland': 'UK & Ireland',
    'africa': 'Africa',
    'middle-east': 'Middle East',
    'south-asia': 'South Asia',
    'east-asia': 'East Asia',
    'southeast-asia': 'Southeast Asia',
    'oceania': 'Oceania'
  };

  var els = {};
  var pano = null;
  var minimap = null;
  var stats = loadStats();
  var toastTimer = 0;
  var state = {
    screen: 'menu',
    mode: 'classic',
    pool: 'world',
    poolLabel: 'World',
    poolLocs: [],
    deck: [],
    roundIndex: 0,
    current: null,
    guess: null,
    locked: true,
    totalScore: 0,
    shownScore: 0,
    roundResults: [],
    streak: 0,
    streakThreshold: 1000,
    mapScale: 14916,
    timeLeft: BLITZ_SECONDS,
    timerRunning: false,
    timerLast: 0,
    lastWarnSec: -1,
    lastTimerText: '',
    timeUp: false,
    boss: false,
    muted: false,
    customDeck: null
  };

  /* ==========================================================================
     Stats (localStorage with graceful fallback)
     ========================================================================== */
  function defaultStats() {
    return { bestClassic: 0, bestStreak: 0, bestBlitz: 0, gamesPlayed: 0, roundsPlayed: 0 };
  }
  function loadStats() {
    var d = defaultStats();
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (raw) {
        var o = JSON.parse(raw);
        for (var k in d) {
          if (Object.prototype.hasOwnProperty.call(d, k) && typeof o[k] === 'number' && isFinite(o[k])) d[k] = o[k];
        }
      }
    } catch (e) {}
    return d;
  }
  function saveStats() {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(stats)); } catch (e) {}
  }

  /* ==========================================================================
     Small helpers
     ========================================================================== */
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function formatTime(sec) {
    sec = Math.max(0, sec);
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function toast(msg, ms) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove('show'); }, ms || 2800);
  }
  function animateCount(el, from, to, dur) {
    if (!el) return;
    var start = performance.now();
    var lastTick = 0;
    function step(ts) {
      var t = Math.min(1, (ts - start) / dur);
      var e = 1 - Math.pow(1 - t, 3);
      var v = Math.round(from + (to - from) * e);
      el.textContent = G.Geo.formatNumber(v);
      if (ts - lastTick > 55 && t < 1) {
        lastTick = ts;
        if (G.Audio) G.Audio.count(t);
      }
      if (t < 1) requestAnimationFrame(step);
      else el.textContent = G.Geo.formatNumber(to);
    }
    requestAnimationFrame(step);
  }

  /* ==========================================================================
     Init
     ========================================================================== */
  function cacheEls() {
    var ids = [
      'hud', 'hud-round-text', 'hud-mode-text', 'hud-timer', 'compass-canvas', 'compass-heading',
      'score-value', 'btn-sound', 'btn-fullscreen', 'btn-menu', 'timer-bar', 'timer-fill',
      'hud-controls', 'btn-zoom-in', 'btn-zoom-out', 'btn-reset-view', 'btn-upload', 'zoom-readout',
      'hud-hint', 'minimap-panel', 'minimap-coords', 'btn-map-zoom-in', 'btn-map-zoom-out',
      'btn-map-reset', 'minimap-wrap', 'minimap-canvas', 'minimap-hint', 'btn-guess',
      'start-screen', 'best-classic', 'best-streak', 'best-blitz', 'streak-options', 'streak-pool',
      'streak-rule', 'btn-start', 'btn-custom-pick', 'btn-custom-start', 'stats-line',
      'summary-overlay', 'summary-round', 'summary-verdict', 'summary-place', 'summary-country',
      'summary-distance', 'summary-miles', 'summary-points', 'summary-bar-fill', 'summary-note',
      'btn-next', 'gameover-overlay', 'gameover-eyebrow', 'gameover-title', 'gameover-sub',
      'gameover-score', 'gameover-max', 'gameover-best', 'gameover-breakdown', 'btn-again',
      'btn-change-mode', 'boss-sheet', 'toast', 'custom-file'
    ];
    ids.forEach(function (id) {
      els[id.replace(/-([a-z])/g, function (m, c) { return c.toUpperCase(); })] = $(id);
    });
    els.btnGuessLabel = els.btnGuess.querySelector('.btn-guess-label');
    els.btnGuessSub = els.btnGuess.querySelector('.btn-guess-sub');
  }

  function init() {
    cacheEls();
    pano = G.Panorama.create($('panorama-canvas'), {
      onView: onPanoView,
      onCompass: function () { if (G.Audio) G.Audio.compass(); },
      onInteract: function () { if (G.Audio) G.Audio.unlock(); },
      onError: function (msg) { toast(msg); }
    });
    minimap = G.Minimap.create($('minimap-canvas'), {
      onGuess: onMinimapGuess,
      onCoords: onMinimapCoords,
      onHover: function () {},
      onZoom: function () {}
    });
    bindEvents();
    populateStreakPools();
    refreshStatsUI();
    registerCustomLocations();

    // Live panorama behind the start screen
    var showcase = G.Locations.byId('swiss-alps') || G.Locations.all()[0];
    pano.load(showcase);
    pano.setAutoPan(1.1);
    state.screen = 'menu';
    state.locked = true;
    showHud(false);

    // Debug / test hook
    G.app = {
      state: state,
      pano: pano,
      minimap: minimap,
      stats: stats,
      startGame: startGame,
      preview: previewLocation,
      submitGuess: submitGuess,
      toggleBoss: toggleBoss,
      showStart: showStart
    };

    var m = /[#&]loc=([\w-]+)/.exec(window.location.hash || '');
    if (m) previewLocation(m[1]);
  }

  /* ==========================================================================
     HUD visibility + compass
     ========================================================================== */
  function showHud(on) {
    ['hud', 'hudControls', 'hudHint', 'minimapPanel'].forEach(function (k) {
      if (els[k]) els[k].classList.toggle('hidden', !on);
    });
  }

  function onPanoView(v) {
    drawCompass(v.bearing);
    if (els.zoomReadout) els.zoomReadout.textContent = (88 / v.fov).toFixed(1) + '×';
  }

  function drawCompass(bearing) {
    var c = els.compassCanvas;
    if (!c) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = c.clientWidth || 340, h = c.clientHeight || 30;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    var ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var ppd = 3.1;
    var span = w / ppd;
    var start = Math.floor((bearing - span / 2) / 5) * 5;
    var end = bearing + span / 2 + 5;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var cardinals = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
    var inter = { 45: 'NE', 135: 'SE', 225: 'SW', 315: 'NW' };
    for (var d = start; d <= end; d += 5) {
      var x = w / 2 + (d - bearing) * ppd;
      if (x < -12 || x > w + 12) continue;
      var dd = ((d % 360) + 360) % 360;
      var fade = 1 - Math.min(1, Math.abs(x - w / 2) / (w / 2));
      var alpha = (0.22 + 0.78 * fade).toFixed(3);
      if (dd % 90 === 0) {
        ctx.fillStyle = dd === 0 ? 'rgba(255,120,150,' + alpha + ')' : 'rgba(255,255,255,' + alpha + ')';
        ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(cardinals[dd], x, h * 0.42);
        ctx.fillRect(x - 1, h - 8, 2, 6);
      } else if (dd % 45 === 0) {
        ctx.fillStyle = 'rgba(214,208,255,' + alpha + ')';
        ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(inter[dd], x, h * 0.42);
        ctx.fillRect(x - 0.5, h - 6, 1, 4);
      } else if (dd % 15 === 0) {
        ctx.fillStyle = 'rgba(200,195,255,' + (alpha * 0.75) + ')';
        ctx.fillRect(x - 0.5, h - 7, 1, 5);
      } else {
        ctx.fillStyle = 'rgba(200,195,255,' + (alpha * 0.45) + ')';
        ctx.fillRect(x - 0.5, h - 5, 1, 3);
      }
    }
    ctx.fillStyle = '#ff5ca8';
    ctx.beginPath();
    ctx.moveTo(w / 2, h - 1);
    ctx.lineTo(w / 2 - 4, h - 8);
    ctx.lineTo(w / 2 + 4, h - 8);
    ctx.closePath();
    ctx.fill();
    var hd = ((Math.round(bearing) % 360) + 360) % 360;
    var dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    var dir = dirs[Math.round(hd / 22.5) % 16];
    els.compassHeading.textContent = hd + '° ' + dir;
  }

  /* ==========================================================================
     Start screen / mode selection
     ========================================================================== */
  function populateStreakPools() {
    var sel = els.streakPool;
    sel.innerHTML = '';
    function add(value, label) {
      var o = document.createElement('option');
      o.value = value;
      o.textContent = label;
      sel.appendChild(o);
    }
    add('world', 'World — all ' + G.Locations.all().length + ' locations');
    G.Locations.continents().forEach(function (r) {
      add('region:' + r, REGION_NAMES[r] || r);
    });
    var counts = {};
    G.Locations.all().forEach(function (l) { counts[l.country] = (counts[l.country] || 0) + 1; });
    Object.keys(counts).sort().forEach(function (c) {
      if (counts[c] >= 2) add('country:' + c, c + ' (' + counts[c] + ' locations)');
    });
    sel.value = state.pool;
    updateStreakRule();
  }

  function poolConfig(pool) {
    if (pool && pool.indexOf('region:') === 0) {
      var r = pool.slice(7);
      return { locs: G.Locations.pool(r), threshold: 600, mapScale: 6000, label: REGION_NAMES[r] || r };
    }
    if (pool && pool.indexOf('country:') === 0) {
      var c = pool.slice(8);
      return {
        locs: G.Locations.all().filter(function (l) { return l.country === c; }),
        threshold: 300, mapScale: 2500, label: c
      };
    }
    return { locs: G.Locations.all(), threshold: 1000, mapScale: 14916, label: 'World' };
  }

  function updateStreakRule() {
    var cfg = poolConfig(els.streakPool.value);
    els.streakRule.textContent = 'Stay within ' + G.Geo.formatKm(cfg.threshold) + ' of each location to keep your streak alive. (' + cfg.locs.length + ' locations in ' + cfg.label + ')';
  }

  function selectMode(mode) {
    state.mode = mode;
    Array.prototype.forEach.call(document.querySelectorAll('.mode-card'), function (card) {
      var on = card.getAttribute('data-mode') === mode;
      card.classList.toggle('selected', on);
      card.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    els.streakOptions.classList.toggle('hidden', mode !== 'streak');
    els.btnStart.textContent = mode === 'classic' ? 'START EXPLORING' : (mode === 'streak' ? 'START STREAK' : 'START 60-SECOND BLITZ');
  }

  function refreshStatsUI() {
    els.bestClassic.textContent = G.Geo.formatNumber(stats.bestClassic);
    els.bestStreak.textContent = stats.bestStreak + (stats.bestStreak === 1 ? ' round' : ' rounds');
    els.bestBlitz.textContent = G.Geo.formatNumber(stats.bestBlitz);
    els.statsLine.textContent = stats.gamesPlayed + ' game' + (stats.gamesPlayed === 1 ? '' : 's') + ' played · ' +
      stats.roundsPlayed + ' location' + (stats.roundsPlayed === 1 ? '' : 's') + ' pinned';
  }

  function showStart() {
    stopTimer();
    state.screen = 'menu';
    state.locked = true;
    state.current = null;
    state.timeUp = false;
    hideSummary();
    hideGameover();
    showHud(false);
    els.timerBar.classList.add('hidden');
    els.startScreen.classList.remove('hidden');
    var showcase = G.Locations.byId('swiss-alps') || G.Locations.all()[0];
    pano.load(showcase);
    pano.setAutoPan(1.1);
    refreshStatsUI();
  }

  /* ==========================================================================
     Game flow
     ========================================================================== */
  function startGame(mode, pool) {
    if (G.Audio) { G.Audio.unlock(); G.Audio.start(); }
    hideStart();
    hideSummary();
    hideGameover();
    state.mode = mode;
    state.pool = pool || 'world';
    state.totalScore = 0;
    state.shownScore = 0;
    state.roundResults = [];
    state.roundIndex = 0;
    state.streak = 0;
    state.locked = false;
    state.guess = null;
    state.current = null;
    state.timeUp = false;
    state.screen = 'playing';
    state.timeLeft = BLITZ_SECONDS;
    pano.setAutoPan(0);

    if (mode === 'classic') {
      state.poolLocs = G.Locations.all();
      state.deck = G.Locations.deck(5, 'world');
      state.mapScale = 14916;
      state.streakThreshold = 0;
      state.poolLabel = 'World';
    } else if (mode === 'streak') {
      var cfg = poolConfig(state.pool);
      state.poolLocs = cfg.locs;
      state.deck = G.Locations.shuffle(cfg.locs);
      state.mapScale = cfg.mapScale;
      state.streakThreshold = cfg.threshold;
      state.poolLabel = cfg.label;
    } else if (mode === 'blitz') {
      state.poolLocs = G.Locations.all();
      state.deck = G.Locations.shuffle(G.Locations.all());
      state.mapScale = 14916;
      state.streakThreshold = 0;
      state.poolLabel = 'World';
    } else if (mode === 'custom') {
      state.poolLocs = (state.customDeck || []).slice();
      state.deck = (state.customDeck || []).slice();
      state.mapScale = 14916;
      state.streakThreshold = 0;
      state.poolLabel = 'Custom';
    }
    if (!state.deck.length) {
      toast('No locations available for that mode.');
      showStart();
      return;
    }
    updateScoreUI(true);
    showHud(true);
    if (mode === 'blitz') {
      els.timerBar.classList.remove('hidden');
      els.hudTimer.classList.remove('hidden');
      updateTimerUI(true);
    } else {
      els.timerBar.classList.add('hidden');
      els.hudTimer.classList.add('hidden');
    }
    nextRound();
  }

  function nextRound() {
    if (state.roundIndex >= state.deck.length) {
      if (state.mode === 'classic' || state.mode === 'custom') {
        endGame('complete');
        return;
      }
      state.deck = state.deck.concat(G.Locations.shuffle(state.poolLocs));
    }
    var loc = state.deck[state.roundIndex % state.deck.length];
    if (state.current && loc.id === state.current.id && state.deck.length > 1) {
      state.roundIndex += 1;
      if (state.roundIndex >= state.deck.length) state.deck = state.deck.concat(G.Locations.shuffle(state.poolLocs));
      loc = state.deck[state.roundIndex % state.deck.length];
    }
    state.current = loc;
    state.screen = 'playing';
    state.locked = false;
    state.guess = null;
    state.timeUp = false;
    hideSummary();
    pano.load(loc);
    minimap.reset();
    minimap.setInteractive(true);
    els.minimapPanel.classList.remove('has-guess');
    setGuessButton(false);
    updateRoundUI();
    if (state.mode === 'blitz') {
      if (!state.timerRunning) startTimer();
    }
    if (G.Audio) G.Audio.click();
  }

  function updateRoundUI() {
    var n = state.roundIndex + 1;
    if (state.mode === 'classic') {
      els.hudRoundText.textContent = 'Round ' + n + ' / ' + state.deck.length;
      els.hudModeText.textContent = 'Classic';
    } else if (state.mode === 'streak') {
      els.hudRoundText.textContent = 'Streak ' + state.streak;
      els.hudModeText.textContent = state.poolLabel || 'World';
    } else if (state.mode === 'blitz') {
      els.hudRoundText.textContent = 'Round ' + n;
      els.hudModeText.textContent = 'Blitz';
    } else if (state.mode === 'custom') {
      els.hudRoundText.textContent = 'Custom ' + n + ' / ' + state.deck.length;
      els.hudModeText.textContent = 'Your panoramas';
    } else {
      els.hudRoundText.textContent = 'Free Look';
      els.hudModeText.textContent = state.current ? state.current.country : '';
    }
  }

  function updateScoreUI(instant) {
    if (instant) {
      state.shownScore = state.totalScore;
      els.scoreValue.textContent = G.Geo.formatNumber(state.totalScore);
      return;
    }
    animateCount(els.scoreValue, state.shownScore, state.totalScore, 900);
    state.shownScore = state.totalScore;
  }

  function setGuessButton(enabled) {
    els.btnGuess.disabled = !enabled;
    if (enabled) {
      els.btnGuessLabel.textContent = 'GUESS';
      els.btnGuessSub.textContent = 'Lock in your pin';
    } else if (state.locked && state.screen === 'playing') {
      els.btnGuessLabel.textContent = 'LOCKED';
      els.btnGuessSub.textContent = 'Revealing…';
    } else if (state.screen === 'preview') {
      els.btnGuessLabel.textContent = 'FREE LOOK';
      els.btnGuessSub.textContent = 'Press Menu to play';
    } else {
      els.btnGuessLabel.textContent = 'GUESS';
      els.btnGuessSub.textContent = 'Place a pin first';
    }
  }

  /* ---- minimap callbacks ---- */
  function onMinimapGuess(g) {
    state.guess = g;
    els.minimapPanel.classList.toggle('has-guess', !!g);
    if (g && G.Audio) G.Audio.thud();
    if (state.screen === 'playing') setGuessButton(!!g && !state.locked);
    if (g) els.minimapCoords.textContent = G.Geo.formatLatLng(g.lat, g.lng);
    else els.minimapCoords.textContent = 'Click to drop your pin';
  }

  function onMinimapCoords(info) {
    if (state.locked || state.screen !== 'playing') return;
    if (state.guess) {
      els.minimapCoords.textContent = G.Geo.formatLatLng(state.guess.lat, state.guess.lng);
    } else if (info && info.lat != null) {
      els.minimapCoords.textContent = G.Geo.formatLatLng(info.lat, info.lng);
    } else {
      els.minimapCoords.textContent = 'Click to drop your pin';
    }
  }

  /* ---- guessing ---- */
  function submitGuess() {
    if (state.screen !== 'playing' || state.locked || !state.guess || !state.current) return;
    state.locked = true;
    if (state.mode === 'blitz') stopTimer();
    minimap.setInteractive(false);
    setGuessButton(false);
    var loc = state.current;
    var actual = { lat: loc.lat, lng: loc.lng };
    var dist = G.Geo.haversine(state.guess, actual);
    var pts = G.Geo.score(dist, state.mapScale);
    var res = { loc: loc, guess: { lat: state.guess.lat, lng: state.guess.lng }, dist: dist, pts: pts };
    state.roundResults.push(res);
    state.totalScore += pts;
    stats.roundsPlayed += 1;
    if (G.Audio) { G.Audio.lock(); G.Audio.reveal(); }
    minimap.reveal(actual, state.guess).then(function () { showSummary(res); });
  }

  function onTimeUp() {
    stopTimer();
    if (state.locked || state.screen !== 'playing') return;
    state.timeUp = true;
    if (state.guess) {
      submitGuess();
      return;
    }
    state.locked = true;
    minimap.setInteractive(false);
    setGuessButton(false);
    var loc = state.current;
    var res = { loc: loc, guess: null, dist: null, pts: 0 };
    state.roundResults.push(res);
    stats.roundsPlayed += 1;
    if (G.Audio) G.Audio.fail();
    minimap.reveal({ lat: loc.lat, lng: loc.lng }, null).then(function () { showSummary(res); });
  }

  function showSummary(res) {
    state.screen = 'summary';
    var loc = res.loc;
    var pts = res.pts;
    var verdict = pts >= 4900 ? 'Pinpoint!' : pts >= 4000 ? 'Excellent!' : pts >= 2800 ? 'Great guess' : pts >= 1500 ? 'Good guess' : pts >= 500 ? 'Not bad' : 'Way off';
    var vclass = pts >= 4900 ? 'v-perfect' : pts >= 2800 ? 'v-good' : pts >= 500 ? 'v-ok' : 'v-bad';
    if (state.mode === 'classic') els.summaryRound.textContent = 'ROUND ' + (state.roundIndex + 1) + ' OF ' + state.deck.length;
    else if (state.mode === 'streak') els.summaryRound.textContent = 'STREAK · ROUND ' + (state.roundIndex + 1);
    else if (state.mode === 'blitz') els.summaryRound.textContent = 'BLITZ · ROUND ' + (state.roundIndex + 1);
    else els.summaryRound.textContent = 'CUSTOM · ' + (state.roundIndex + 1) + ' OF ' + state.deck.length;
    els.summaryVerdict.textContent = verdict;
    els.summaryVerdict.className = 'verdict ' + vclass;
    els.summaryPlace.textContent = loc.title;
    els.summaryCountry.textContent = loc.custom ? (loc.country && loc.country !== 'Custom panorama' ? loc.country + ' · Custom panorama' : 'Custom panorama') : loc.country;
    if (res.guess) {
      els.summaryDistance.textContent = G.Geo.formatKm(res.dist);
      els.summaryMiles.textContent = G.Geo.formatMiles(res.dist);
    } else {
      els.summaryDistance.textContent = 'No guess';
      els.summaryMiles.textContent = '—';
    }
    els.summaryPoints.textContent = '0';
    els.summaryBarFill.style.width = '0%';

    var note = '';
    if (state.mode === 'streak') {
      var ok = res.dist != null && res.dist <= state.streakThreshold;
      if (ok) {
        state.streak += 1;
        note = 'Streak ' + state.streak + ' — inside the ' + G.Geo.formatKm(state.streakThreshold) + ' radius. Keep going!';
      } else {
        note = 'Outside the ' + G.Geo.formatKm(state.streakThreshold) + ' radius — your streak ends at ' + state.streak + '.';
        res.failed = true;
      }
    } else if (state.mode === 'blitz') {
      note = 'Time left: ' + formatTime(state.timeLeft) + ' · Total: ' + G.Geo.formatNumber(state.totalScore);
    } else if (state.mode === 'classic') {
      note = 'Total so far: ' + G.Geo.formatNumber(state.totalScore) + ' / ' + G.Geo.formatNumber((state.roundIndex + 1) * 5000);
    } else {
      note = 'Total so far: ' + G.Geo.formatNumber(state.totalScore);
    }
    els.summaryNote.textContent = note;

    var last = false;
    if (state.mode === 'classic' || state.mode === 'custom') last = state.roundIndex + 1 >= state.deck.length;
    if (state.mode === 'streak' && res.failed) last = true;
    if (state.mode === 'blitz' && (state.timeUp || state.timeLeft <= 0)) last = true;
    els.btnNext.textContent = last ? 'SEE RESULTS' : 'NEXT ROUND';

    els.minimapPanel.classList.add('reveal-mode');
    document.body.classList.add('summary-open');
    els.summaryOverlay.classList.remove('hidden');
    requestAnimationFrame(function () {
      els.summaryBarFill.style.width = Math.min(100, pts / 5000 * 100).toFixed(1) + '%';
    });
    animateCount(els.summaryPoints, 0, pts, 900);
    if (pts >= 4900 && G.Audio) G.Audio.chime();
    updateScoreUI(false);
    updateRoundUI();
    saveStats();
  }

  function onNext() {
    if (state.screen !== 'summary') return;
    if (G.Audio) G.Audio.click();
    var last = els.btnNext.textContent === 'SEE RESULTS';
    if (last) {
      endGame(state.mode === 'blitz' ? 'timeup' : (state.mode === 'streak' ? 'missed' : 'complete'));
      return;
    }
    state.roundIndex += 1;
    nextRound();
  }

  function endGame(reason) {
    stopTimer();
    els.minimapPanel.classList.remove('reveal-mode');
    document.body.classList.remove('summary-open');
    state.screen = 'gameover';
    state.locked = true;
    minimap.setInteractive(false);
    var mode = state.mode;
    var total = state.totalScore;
    var newBest = false;
    stats.gamesPlayed += 1;

    if (mode === 'classic') {
      if (total > stats.bestClassic) { stats.bestClassic = total; newBest = true; }
      els.gameoverEyebrow.textContent = 'CLASSIC · COMPLETE';
      els.gameoverTitle.textContent = total >= 20000 ? 'World Class Explorer!' : total >= 12000 ? 'Great Expedition!' : 'World Tour Complete';
      els.gameoverSub.textContent = 'You pinned ' + state.roundResults.length + ' locations across the globe.';
      els.gameoverMax.textContent = '/ ' + G.Geo.formatNumber(state.roundResults.length * 5000);
      els.gameoverBest.textContent = 'Personal best: ' + G.Geo.formatNumber(stats.bestClassic) + (newBest ? '  ·  NEW BEST!' : '');
    } else if (mode === 'streak') {
      if (state.streak > stats.bestStreak) { stats.bestStreak = state.streak; newBest = true; }
      els.gameoverEyebrow.textContent = 'STREAK · ' + String(state.poolLabel || 'World').toUpperCase();
      els.gameoverTitle.textContent = state.streak >= 10 ? 'Unstoppable Streak!' : state.streak >= 5 ? 'On a Roll!' : 'Streak Ended';
      els.gameoverSub.textContent = 'You kept your streak alive for ' + state.streak + ' round' + (state.streak === 1 ? '' : 's') + '.';
      els.gameoverMax.textContent = '/ ' + G.Geo.formatNumber(state.roundResults.length * 5000);
      els.gameoverBest.textContent = 'Best streak: ' + stats.bestStreak + (newBest ? '  ·  NEW BEST!' : '');
    } else if (mode === 'blitz') {
      if (total > stats.bestBlitz) { stats.bestBlitz = total; newBest = true; }
      els.gameoverEyebrow.textContent = 'BLITZ · TIME UP';
      els.gameoverTitle.textContent = total >= 15000 ? 'Speed Demon!' : total >= 8000 ? 'Quick Thinker!' : "Time's Up!";
      els.gameoverSub.textContent = 'You pinned ' + state.roundResults.length + ' location' + (state.roundResults.length === 1 ? '' : 's') + ' in 60 seconds.';
      els.gameoverMax.textContent = '/ ' + G.Geo.formatNumber(state.roundResults.length * 5000);
      els.gameoverBest.textContent = 'Best blitz: ' + G.Geo.formatNumber(stats.bestBlitz) + (newBest ? '  ·  NEW BEST!' : '');
    } else {
      els.gameoverEyebrow.textContent = 'CUSTOM SET · COMPLETE';
      els.gameoverTitle.textContent = 'Custom Tour Complete';
      els.gameoverSub.textContent = 'You explored ' + state.roundResults.length + ' custom panorama' + (state.roundResults.length === 1 ? '' : 's') + '.';
      els.gameoverMax.textContent = '/ ' + G.Geo.formatNumber(state.roundResults.length * 5000);
      els.gameoverBest.textContent = 'Classic best: ' + G.Geo.formatNumber(stats.bestClassic);
    }

    els.gameoverScore.textContent = '0';
    animateCount(els.gameoverScore, 0, total, 1100);

    var html = '';
    state.roundResults.forEach(function (r, i) {
      var dist = r.dist == null ? 'No guess' : G.Geo.formatKm(r.dist);
      html += '<div class="bd-row">' +
        '<span class="bd-idx">' + (i + 1) + '</span>' +
        '<span class="bd-name">' + escapeHtml(r.loc.title) + '<em>' + escapeHtml(r.loc.country) + ' · ' + dist + '</em></span>' +
        '<span class="bd-pts">' + G.Geo.formatNumber(r.pts) + '</span>' +
        '<span class="bd-bar"><i style="width:' + Math.min(100, r.pts / 5000 * 100).toFixed(1) + '%"></i></span>' +
        '</div>';
    });
    els.gameoverBreakdown.innerHTML = html;
    els.gameoverOverlay.classList.remove('hidden');
    saveStats();
    refreshStatsUI();
    if (newBest) { if (G.Audio) G.Audio.win(); }
    else if (G.Audio) G.Audio.fail();
  }

  function hideStart() { els.startScreen.classList.add('hidden'); }
  function hideSummary() {
    els.summaryOverlay.classList.add('hidden');
    els.minimapPanel.classList.remove('reveal-mode');
    document.body.classList.remove('summary-open');
  }
  function hideGameover() { els.gameoverOverlay.classList.add('hidden'); }

  /* ==========================================================================
     Blitz timer (pauses while boss sheet is up or tab is hidden)
     ========================================================================== */
  function startTimer() {
    if (state.timerRunning) return;
    state.timerRunning = true;
    state.timerLast = performance.now();
    state.lastWarnSec = -1;
    requestAnimationFrame(timerFrame);
  }
  function stopTimer() {
    state.timerRunning = false;
  }
  function timerFrame(ts) {
    if (!state.timerRunning) return;
    var dt = (ts - state.timerLast) / 1000;
    state.timerLast = ts;
    if (!state.boss && !document.hidden && state.screen === 'playing' && !state.locked) {
      state.timeLeft = Math.max(0, state.timeLeft - dt);
      updateTimerUI(false);
      var sec = Math.ceil(state.timeLeft);
      if (sec <= 10 && sec > 0 && sec !== state.lastWarnSec) {
        state.lastWarnSec = sec;
        if (G.Audio) G.Audio.warn();
      }
      if (state.timeLeft <= 0) {
        onTimeUp();
        return;
      }
    }
    requestAnimationFrame(timerFrame);
  }
  function updateTimerUI(force) {
    var t = Math.max(0, state.timeLeft);
    var txt = formatTime(t);
    if (force || txt !== state.lastTimerText) {
      state.lastTimerText = txt;
      els.hudTimer.textContent = txt;
    }
    els.timerFill.style.width = (t / BLITZ_SECONDS * 100).toFixed(2) + '%';
    els.timerBar.classList.toggle('timer-low', t <= 10);
    els.hudTimer.classList.toggle('low', t <= 10);
  }

  /* ==========================================================================
     Boss key — fake study sheet
     ========================================================================== */
  function toggleBoss() {
    state.boss = !state.boss;
    if (state.boss) {
      if (G.Audio) G.Audio.setMuted(true);
      pano.pause();
      document.body.classList.add('boss-on');
      els.bossSheet.classList.remove('hidden');
      els.bossSheet.setAttribute('aria-hidden', 'false');
      document.title = 'Latitude & Longitude Practice — World Geography';
    } else {
      document.body.classList.remove('boss-on');
      els.bossSheet.classList.add('hidden');
      els.bossSheet.setAttribute('aria-hidden', 'true');
      document.title = 'GeoExplorer Offline';
      if (G.Audio) G.Audio.setMuted(state.muted);
      pano.resume();
    }
  }

  /* ==========================================================================
     Custom panoramas
     ========================================================================== */
  function parseCustomName(filename) {
    var base = String(filename).replace(/\.[a-z0-9]+$/i, '');
    var m = /^(-?\d+(?:\.\d+)?)[_\s,]+(-?\d+(?:\.\d+)?)[_\s,]+(.+)$/.exec(base);
    if (!m) return null;
    var lat = parseFloat(m[1]), lng = parseFloat(m[2]);
    if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    var title = m[3].replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
    title = title.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    return { lat: lat, lng: lng, title: title || 'Custom panorama' };
  }

  function hashName(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }

  function handleCustomFiles(files) {
    var arr = Array.prototype.slice.call(files || []);
    if (!arr.length) return;
    var valid = [], bad = [];
    arr.forEach(function (file) {
      if (!/^image\//.test(file.type) && !/\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name)) { bad.push(file.name); return; }
      var meta = parseCustomName(file.name);
      if (!meta) { bad.push(file.name); return; }
      valid.push({ file: file, meta: meta });
    });
    if (!valid.length) {
      toast('Rename your image to lat_lng_title.jpg — e.g. 48.8584_2.2945_Eiffel_Tower.jpg', 4200);
      return;
    }
    if (bad.length) toast(bad.length + ' file' + (bad.length === 1 ? '' : 's') + ' skipped — use lat_lng_title.jpg naming');
    var deck = valid.map(function (v, i) {
      return {
        id: 'custom-' + i + '-' + hashName(v.file.name),
        title: v.meta.title,
        country: 'Custom panorama',
        lat: v.meta.lat, lng: v.meta.lng, coords: [v.meta.lat, v.meta.lng],
        custom: true,
        imageUrl: URL.createObjectURL(v.file),
        scene: { sky: 'day', horizon: 'flat', skyline: 'none', road: 'none', props: [] }
      };
    });
    state.customDeck = deck;
    els.btnCustomStart.classList.remove('hidden');
    els.btnCustomStart.textContent = 'Play custom set (' + deck.length + ')';
    startGame('custom', 'custom');
  }

  function registerCustomLocations() {
    var list = window.GEO_CUSTOM_LOCATIONS;
    if (!list || !list.length) return;
    var deck = [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (!c || !c.file) continue;
      var lat = parseFloat(c.lat), lng = parseFloat(c.lng);
      if (!isFinite(lat) || !isFinite(lng)) continue;
      deck.push({
        id: 'custom-file-' + i,
        title: c.title || String(c.file).replace(/\.[a-z0-9]+$/i, '').replace(/_/g, ' '),
        country: c.country || 'Custom panorama',
        lat: lat, lng: lng, coords: [lat, lng],
        custom: true,
        imageUrl: 'custom_locations/' + c.file,
        scene: { sky: 'day', horizon: 'flat', skyline: 'none', road: 'none', props: [] }
      });
    }
    if (deck.length) {
      state.customDeck = deck;
      els.btnCustomStart.classList.remove('hidden');
      els.btnCustomStart.textContent = 'Play custom set (' + deck.length + ')';
    }
  }

  /* ==========================================================================
     Preview / free-look (also used by #loc=<id> and tests)
     ========================================================================== */
  function previewLocation(id) {
    var loc = G.Locations.byId(id);
    if (!loc) return false;
    hideStart();
    hideSummary();
    hideGameover();
    stopTimer();
    state.screen = 'preview';
    state.mode = 'preview';
    state.current = loc;
    state.locked = true;
    state.guess = null;
    state.timeUp = false;
    pano.setAutoPan(0);
    pano.load(loc);
    minimap.reset();
    minimap.setInteractive(false);
    showHud(true);
    els.timerBar.classList.add('hidden');
    els.hudTimer.classList.add('hidden');
    updateRoundUI();
    setGuessButton(false);
    return true;
  }

  /* ==========================================================================
     Events
     ========================================================================== */
  function toggleSound() {
    state.muted = !state.muted;
    if (G.Audio) {
      G.Audio.unlock();
      G.Audio.setMuted(state.muted);
      if (!state.muted) G.Audio.click();
    }
    els.btnSound.classList.toggle('muted', state.muted);
    els.btnSound.setAttribute('aria-pressed', state.muted ? 'true' : 'false');
    toast(state.muted ? 'Sound off' : 'Sound on', 1400);
  }

  function toggleFullscreen() {
    var el = document.documentElement;
    if (!document.fullscreenElement) {
      if (el.requestFullscreen) {
        var p = el.requestFullscreen();
        if (p && p.catch) p.catch(function () {});
      }
    } else if (document.exitFullscreen) {
      var q = document.exitFullscreen();
      if (q && q.catch) q.catch(function () {});
    }
  }

  function bindEvents() {
    // Audio unlock on first gesture + hover ticks
    document.addEventListener('pointerdown', function () { if (G.Audio) G.Audio.unlock(); }, true);
    document.addEventListener('keydown', function () { if (G.Audio) G.Audio.unlock(); }, true);
    document.addEventListener('pointerover', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('button, .mode-card') : null;
      if (t && G.Audio) G.Audio.tick();
    });

    // Mode cards
    Array.prototype.forEach.call(document.querySelectorAll('.mode-card'), function (card) {
      card.addEventListener('click', function () {
        if (G.Audio) G.Audio.click();
        selectMode(card.getAttribute('data-mode'));
      });
    });
    els.streakPool.addEventListener('change', function () {
      state.pool = els.streakPool.value;
      updateStreakRule();
      if (G.Audio) G.Audio.click();
    });

    els.btnStart.addEventListener('click', function () {
      startGame(state.mode, state.mode === 'streak' ? els.streakPool.value : 'world');
    });
    els.btnCustomPick.addEventListener('click', function () {
      if (G.Audio) G.Audio.click();
      els.customFile.value = '';
      els.customFile.click();
    });
    els.btnCustomStart.addEventListener('click', function () {
      if (!state.customDeck || !state.customDeck.length) return;
      startGame('custom', 'custom');
    });
    els.customFile.addEventListener('change', function () {
      handleCustomFiles(els.customFile.files);
    });

    // HUD buttons
    els.btnSound.addEventListener('click', toggleSound);
    els.btnFullscreen.addEventListener('click', toggleFullscreen);
    els.btnMenu.addEventListener('click', function () {
      if (G.Audio) G.Audio.click();
      showStart();
    });
    els.btnZoomIn.addEventListener('click', function () { pano.zoomIn(); if (G.Audio) G.Audio.click(); });
    els.btnZoomOut.addEventListener('click', function () { pano.zoomOut(); if (G.Audio) G.Audio.click(); });
    els.btnResetView.addEventListener('click', function () { pano.resetView(true); if (G.Audio) G.Audio.click(); });
    els.btnUpload.addEventListener('click', function () {
      if (G.Audio) G.Audio.click();
      els.customFile.value = '';
      els.customFile.click();
    });

    // Minimap buttons
    els.btnMapZoomIn.addEventListener('click', function () { minimap.zoomBy(1.5); if (G.Audio) G.Audio.click(); });
    els.btnMapZoomOut.addEventListener('click', function () { minimap.zoomBy(1 / 1.5); if (G.Audio) G.Audio.click(); });
    els.btnMapReset.addEventListener('click', function () { minimap.resetView(); if (G.Audio) G.Audio.click(); });
    els.btnGuess.addEventListener('click', function () {
      if (G.Audio) G.Audio.click();
      submitGuess();
    });

    // Summary / game over
    els.btnNext.addEventListener('click', onNext);
    els.btnAgain.addEventListener('click', function () {
      if (G.Audio) G.Audio.click();
      startGame(state.mode, state.pool);
    });
    els.btnChangeMode.addEventListener('click', function () {
      if (G.Audio) G.Audio.click();
      showStart();
    });

    // Keyboard
    document.addEventListener('keydown', function (e) {
      if (e.code === 'Backquote' || e.key === '~' || e.key === '`') {
        e.preventDefault();
        toggleBoss();
        return;
      }
      if (state.boss) return;
      var tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        if (state.screen === 'playing' || state.screen === 'preview') showStart();
        return;
      }
      if (state.screen !== 'playing' && state.screen !== 'preview') return;
      var step = e.shiftKey ? 15 : 5;
      switch (e.key) {
        case 'ArrowLeft': pano.nudge(-step, 0); e.preventDefault(); break;
        case 'ArrowRight': pano.nudge(step, 0); e.preventDefault(); break;
        case 'ArrowUp': pano.nudge(0, step * 0.6); e.preventDefault(); break;
        case 'ArrowDown': pano.nudge(0, -step * 0.6); e.preventDefault(); break;
        case '+': case '=': pano.zoomIn(); e.preventDefault(); break;
        case '-': case '_': pano.zoomOut(); e.preventDefault(); break;
        case 'r': case 'R': pano.resetView(true); break;
        case 'm': case 'M': toggleSound(); break;
        case 'f': case 'F': toggleFullscreen(); break;
        case 'Enter': case ' ':
          if (state.screen === 'playing' && state.guess && !state.locked) {
            e.preventDefault();
            submitGuess();
          }
          break;
      }
    });

    // Pause ambient rendering when tab is hidden
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) pano.pause();
      else if (!state.boss) pano.resume();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window.GeoOffline);
