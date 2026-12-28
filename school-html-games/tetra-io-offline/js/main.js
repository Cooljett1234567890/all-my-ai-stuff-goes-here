/* ==========================================================================
   TETRA.IO OFFLINE — js/main.js
   Game loop, mode state machines (40L / Blitz / Zen), localStorage saves,
   UI wiring, config modal, boss key.
   ========================================================================== */
(function (Tetra) {
  'use strict';

  var Audio = Tetra.Audio;
  var $ = function (id) { return document.getElementById(id); };

  /* ------------------------------------------------------------------ utils */
  function fmtTime(ms) {
    if (ms < 0) ms = 0;
    var total = Math.floor(ms);
    var m = Math.floor(total / 60000);
    var s = Math.floor((total % 60000) / 1000);
    var msec = total % 1000;
    return m + ':' + String(s).padStart(2, '0') + '.' + String(msec).padStart(3, '0');
  }
  function fmtNum(n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function pct(v) {
    return (Math.round(v * 10) / 10).toFixed(1) + '%';
  }
  function setText(node, text) {
    if (node && node.textContent !== text) node.textContent = text;
  }

  var BESTS_KEY = 'tetra.bests.v1';
  function loadBests() {
    try {
      var b = JSON.parse(localStorage.getItem(BESTS_KEY) || 'null');
      if (b && typeof b === 'object') {
        return {
          '40l': typeof b['40l'] === 'number' ? b['40l'] : null,
          blitz: typeof b.blitz === 'number' ? b.blitz : null,
          zen: typeof b.zen === 'number' ? b.zen : null
        };
      }
    } catch (e) {}
    return { '40l': null, blitz: null, zen: null };
  }
  function saveBests(b) {
    try { localStorage.setItem(BESTS_KEY, JSON.stringify(b)); } catch (e) {}
  }

  var MODE_INFO = {
    '40l':   { title: '40 LINES', label: '40 LINES', target: 'GOAL 40 LINES' },
    blitz:   { title: 'BLITZ',    label: 'BLITZ',    target: 'SCORE ATTACK · 2:00' },
    zen:     { title: 'ZEN',      label: 'ZEN',      target: 'ENDLESS PRACTICE' }
  };

  var BLITZ_MS = 120000;
  var COUNTDOWN_STEP = 620;

  /* ------------------------------------------------------------------ state */
  var app = $('app');
  var engine = new Tetra.Engine();
  var renderer = null;
  var input = null;
  var bests = loadBests();

  var game = {
    mode: '40l',
    running: false,
    countdown: 0,
    countdownTotal: 0,
    blitzLeft: BLITZ_MS,
    lastTs: 0,
    accumulator: 0,
    paused: false,
    bossed: false,
    bossPrevScreen: 'menu',
    bossWasPaused: false,
    calloutTimer: 0,
    resultsTimer: 0,
    timeDanger: false,
    rafId: 0
  };

  var el = {
    screens: {
      menu: $('screen-menu'),
      game: $('screen-game'),
      results: $('screen-results'),
      boss: $('screen-boss')
    },
    statTime: $('stat-time'),
    statScore: $('stat-score'),
    statLines: $('stat-lines'),
    statLinesGoal: $('stat-lines-goal'),
    statPieces: $('stat-pieces'),
    statPps: $('stat-pps'),
    statFinesse: $('stat-finesse'),
    statB2b: $('stat-b2b'),
    statCombo: $('stat-combo'),
    statLevel: $('stat-level'),
    callout: $('callout'),
    calloutSub: $('callout-sub'),
    danger: $('danger-zone'),
    countdown: $('countdown'),
    countdownText: $('countdown-text'),
    overlayPause: $('overlay-pause'),
    flash: $('flash-layer'),
    boardFrame: $('board-frame'),
    gameModeLabel: $('game-mode-label'),
    boardModeName: $('board-mode-name'),
    boardTarget: $('board-target'),
    btnUndo: $('btn-undo'),
    btnRedo: $('btn-redo')
  };

  /* --------------------------------------------------------------- screens */
  function showScreen(name) {
    Object.keys(el.screens).forEach(function (k) {
      el.screens[k].classList.toggle('is-active', k === name);
    });
    app.setAttribute('data-screen', name);
  }

  /* ----------------------------------------------------------------- setup */
  function initRenderer() {
    renderer = new Tetra.Renderer({
      board: $('board-canvas'),
      next: $('next-canvas'),
      hold: $('hold-canvas')
    });
  }

  function initInput() {
    input = new Tetra.Input(engine, {
      emit: onInputSound,
      onPause: togglePause,
      onRestart: function () { if (app.getAttribute('data-screen') === 'game') startGame(game.mode); },
      onUndo: doUndo,
      onRedo: doRedo,
      onBoss: toggleBoss,
      isCapturing: function () {
        return !$('modal-config').classList.contains('is-hidden') ||
               !$('modal-help').classList.contains('is-hidden');
      }
    });

    renderer.setGridOpacity(input.get('grid'));
    renderer.setBounce(input.get('bounce'));
    Audio.setVolume(input.get('volume') / 100);
  }

  function onInputSound(kind) {
    if (!game.running || game.paused) return;
    if (kind === 'move') Audio.move();
    else if (kind === 'rotate') Audio.rotate();
    else if (kind === 'hold') Audio.hold();
  }

  /* ------------------------------------------------------------- engine hooks */
  engine.emit = function (evt, data) {
    switch (evt) {
      case 'spawn':
        Audio.spawn();
        renderer.drawNext(engine.queue);
        renderer.drawHold(engine.hold);
        break;
      case 'hardDrop':
        Audio.hardDrop(data);
        renderer.pulseHardDrop(data);
        if (data > 6) renderer.addShake(2 + data * 0.25);
        bumpBoard(data > 12 ? 'bounce' : '');
        break;
      case 'softDrop':
        Audio.softDrop();
        break;
      case 'lock':
        Audio.lock();
        renderer.invalidateStack();
        if (game.mode === 'zen') updateUndoButtons();
        break;
      case 'move':
        break;
      case 'rotateFail':
        Audio.rotateFail();
        break;
      case 'holdFail':
        Audio.rotateFail();
        break;
      case 'undo':
        Audio.undo();
        renderer.invalidateStack();
        break;
      case 'redo':
        Audio.redo();
        renderer.invalidateStack();
        break;
      case 'linesCleared':
        onLinesCleared(data);
        break;
      case 'topout':
        finishRun(false, 'topout');
        break;
      case 'win':
        finishRun(true, 'win');
        break;
    }
  };

  function bumpBoard(cls) {
    if (!cls || !renderer.bounceAmount) return;
    el.boardFrame.classList.remove('bounce', 'shake');
    void el.boardFrame.offsetWidth;
    el.boardFrame.classList.add(cls);
  }

  function bumpForBounce() {
    if (!renderer || renderer.bounceAmount <= 0.01) return;
    if (renderer.bounceAmount < 0.35) return;
    bumpBoard('bounce');
  }

  function onLinesCleared(d) {
    var n = d.lines;
    var spin = d.spin;
    var b2b = engine.b2b;
    var combo = engine.combo;

    if (n > 0) {
      renderer.flashClear(n);
      if (n >= 3) renderer.addShake(3 + n);
      bumpForBounce();
      Audio.lineClear(n, combo, spin);
    }

    var label = '';
    var sub = '';

    if (spin === 'full') {
      label = ['T-SPIN', 'T-SPIN SINGLE', 'T-SPIN DOUBLE', 'T-SPIN TRIPLE', 'T-SPIN QUAD'][n] || 'T-SPIN';
      Audio.specialClear('tspin');
    } else if (spin === 'mini') {
      label = n === 0 ? 'T-SPIN MINI' : 'T-SPIN MINI ' + ['', 'SINGLE', 'DOUBLE', 'TRIPLE', 'QUAD'][n];
      Audio.specialClear('tspin');
    } else if (n === 4) {
      label = 'QUAD';
      Audio.specialClear('quad');
    } else if (n === 3) {
      label = 'TRIPLE';
    } else if (n === 2) {
      label = 'DOUBLE';
    } else if (n === 1) {
      label = 'SINGLE';
    }

    if (d.perfect) { label = 'PERFECT CLEAR'; sub = 'ALL CLEAR'; }

    if (b2b > 0 && n > 0) {
      sub = (sub ? sub + ' · ' : '') + 'BACK-TO-BACK x' + (b2b + 1);
      Audio.specialClear('b2b');
    }
    if (combo > 0) {
      sub = (sub ? sub + ' · ' : '') + 'COMBO x' + (combo + 1);
    }

    if (label) showCallout(label, sub, n >= 4 || spin === 'full');
    else if (sub) showCallout('', sub, false);
  }

  function showCallout(main, sub, big) {
    el.callout.textContent = main || '';
    el.calloutSub.textContent = sub || '';
    el.callout.className = 'callout show' + (big ? ' gold' : '');
    game.calloutTimer = 1100;
  }

  function updateCallout(dt) {
    if (game.calloutTimer > 0) {
      game.calloutTimer -= dt;
      if (game.calloutTimer <= 0) {
        el.callout.classList.remove('show');
        el.calloutSub.textContent = '';
      }
    }
  }

  /* --------------------------------------------------------------- game flow */
  function resetRunState() {
    game.paused = false;
    game.blitzLeft = BLITZ_MS;
    game.accumulator = 0;
    game.countdown = 0;
    game.calloutTimer = 0;
    game.timeDanger = false;
    el.statTime.style.color = '';
    el.callout.classList.remove('show');
    el.calloutSub.textContent = '';
    el.danger.classList.remove('on');
    el.overlayPause.classList.add('is-hidden');
  }

  function startGame(mode) {
    Audio.unlock();
    if (game.resultsTimer) { clearTimeout(game.resultsTimer); game.resultsTimer = 0; }
    game.mode = mode;
    resetRunState();

    var info = MODE_INFO[mode];
    el.gameModeLabel.textContent = info.label;
    el.boardModeName.textContent = info.label;
    el.boardTarget.textContent = info.target;
    el.statLinesGoal.textContent = mode === '40l' ? '/40' : '';
    el.btnUndo.style.visibility = mode === 'zen' ? 'visible' : 'hidden';
    el.btnRedo.style.visibility = mode === 'zen' ? 'visible' : 'hidden';

    engine.reset(mode);
    engine.onSpawn = null;
    /* re-arm IRS/IHS + reset handling state for the new run */
    if (input) {
      input.releaseAll();
      input.engine = engine;
      engine.onSpawn = function () { input.onPieceSpawn(); };
    }

    showScreen('game');
    renderer.resize();
    renderer.invalidateStack();
    renderer.drawHold(null);
    renderer.drawNext(engine.queue);

    /* countdown: engine stays in 'countdown' so step() is inert */
    engine.state = 'countdown';
    game.running = true;
    game.countdownTotal = 3 * COUNTDOWN_STEP + 380;
    game.countdown = game.countdownTotal;
    el.countdown.classList.remove('is-hidden');
    el.countdownText.textContent = '3';
    game.lastCountLabel = '3';
    Audio.countdown(false);

    updateHud();
    game.lastTs = performance.now();
    if (!game.rafId) game.rafId = requestAnimationFrame(loop);
  }

  function beginPlaying() {
    el.countdown.classList.add('is-hidden');
    engine.state = 'playing';
    engine.spawn();
  }

  function finishRun(won, reason) {
    if (!game.running) return;
    game.running = false;
    engine.state = 'over';

    var isPb = false;
    var prev = bests[game.mode];
    var value;

    if (game.mode === '40l') {
      value = engine.elapsed;
      if (won && (prev === null || value < prev)) { bests['40l'] = value; isPb = true; }
    } else if (game.mode === 'blitz') {
      value = engine.score;
      if ((prev === null && value > 0) || (prev !== null && value > prev)) { bests.blitz = value; isPb = true; }
    } else {
      value = engine.lines;
      if ((prev === null && value > 0) || (prev !== null && value > prev)) { bests.zen = value; isPb = true; }
    }
    if (isPb) saveBests(bests);
    refreshMenuBests();

    if (won) Audio.victory(); else Audio.gameOver();

    fillResults(won, isPb, prev, reason);
    if (game.resultsTimer) clearTimeout(game.resultsTimer);
    game.resultsTimer = setTimeout(function () {
      game.resultsTimer = 0;
      if (!game.running && app.getAttribute('data-screen') === 'game') showScreen('results');
    }, won ? 420 : 620);
  }

  function fillResults(won, isPb, prev, reason) {
    var mode = game.mode;
    var elapsed = engine.elapsed;
    var pps = elapsed > 0 ? engine.pieces / (elapsed / 1000) : 0;
    var finesse = engine.pieces > 0
      ? Math.max(0, 100 - (engine.finesseFaults / engine.pieces) * 100)
      : 100;

    var title = 'RUN COMPLETE';
    if (mode === '40l') title = won ? '40 LINES COMPLETE' : 'TOP OUT';
    else if (mode === 'blitz') title = reason === 'time' ? 'TIME UP' : 'TOP OUT';
    else title = reason === 'topout' ? 'TOP OUT' : 'SESSION ENDED';

    $('results-title').textContent = title;
    $('results-sub').textContent = MODE_INFO[mode].title;

    if (mode === '40l') {
      $('res-hero-label').textContent = 'FINAL TIME';
      $('res-hero-value').textContent = fmtTime(elapsed);
      $('res-prev').textContent = prev !== null ? fmtTime(prev) : '\u2014';
    } else if (mode === 'blitz') {
      $('res-hero-label').textContent = 'FINAL SCORE';
      $('res-hero-value').textContent = fmtNum(engine.score);
      $('res-prev').textContent = prev !== null ? fmtNum(prev) : '\u2014';
    } else {
      $('res-hero-label').textContent = 'LINES CLEARED';
      $('res-hero-value').textContent = String(engine.lines);
      $('res-prev').textContent = prev !== null ? String(prev) : '\u2014';
    }

    $('res-score').textContent = fmtNum(engine.score);
    $('res-pps').textContent = pps.toFixed(2);
    $('res-pieces').textContent = String(engine.pieces);
    $('res-lines').textContent = String(engine.lines);
    $('res-finesse').textContent = pct(finesse);
    $('res-combo').textContent = String(engine.maxCombo);
    $('results-pb').classList.toggle('is-hidden', !isPb);
  }

  function refreshMenuBests() {
    $('best-40l').textContent = bests['40l'] !== null ? 'BEST ' + fmtTime(bests['40l']) : '\u2014';
    $('best-blitz').textContent = bests.blitz !== null ? 'BEST ' + fmtNum(bests.blitz) : '\u2014';
    $('best-zen').textContent = bests.zen !== null ? 'BEST ' + bests.zen + ' LINES' : '\u2014';
  }

  function togglePause() {
    if (!game.running) return;
    if (app.getAttribute('data-screen') !== 'game') return;
    if (game.countdown > 0) return;

    game.paused = !game.paused;
    engine.state = game.paused ? 'paused' : 'playing';
    el.overlayPause.classList.toggle('is-hidden', !game.paused);
    if (game.paused) input.releaseAll();
  }

  function quitToMenu() {
    game.running = false;
    engine.state = 'over';
    if (game.resultsTimer) { clearTimeout(game.resultsTimer); game.resultsTimer = 0; }
    el.overlayPause.classList.add('is-hidden');
    el.countdown.classList.add('is-hidden');
    showScreen('menu');
    refreshMenuBests();
  }

  function doUndo() {
    if (game.mode !== 'zen' || !game.running || game.paused || game.countdown > 0) return;
    if (engine.undo()) { syncAfterUndo(); }
  }
  function doRedo() {
    if (game.mode !== 'zen' || !game.running || game.paused || game.countdown > 0) return;
    if (engine.redo()) { syncAfterUndo(); }
  }
  function syncAfterUndo() {
    el.danger.classList.toggle('on', engine.stackHeight() >= 16);
    renderer.drawHold(engine.hold);
    renderer.drawNext(engine.queue);
    updateHud();
    updateUndoButtons();
  }
  function updateUndoButtons() {
    var u = engine.undoStack.length === 0;
    var r = engine.redoStack.length === 0;
    if (el.btnUndo.disabled !== u) el.btnUndo.disabled = u;
    if (el.btnRedo.disabled !== r) el.btnRedo.disabled = r;
  }

  /* -------------------------------------------------------------- boss key */
  function toggleBoss() {
    game.bossed = !game.bossed;
    if (game.bossed) {
      game.bossPrevScreen = app.getAttribute('data-screen');
      game.bossWasPaused = game.paused;
      if (game.running && !game.paused) {
        game.paused = true;
        engine.state = 'paused';
        el.overlayPause.classList.add('is-hidden');
      }
      Audio.mute(true);
      input.releaseAll();
      showScreen('boss');
      var notes = $('boss-notes');
      notes.value = input.get('notes') || '';
      setTimeout(function () { notes.focus(); }, 30);
    } else {
      Audio.mute(false);
      if (game.running) {
        if (game.bossWasPaused) {
          game.paused = true;
          engine.state = 'paused';
          el.overlayPause.classList.remove('is-hidden');
        } else {
          game.paused = false;
          engine.state = game.countdown > 0 ? 'countdown' : 'playing';
          el.overlayPause.classList.add('is-hidden');
        }
        showScreen('game');
      } else {
        showScreen(game.bossPrevScreen === 'results' ? 'results' : 'menu');
        refreshMenuBests();
      }
      input.releaseAll();
    }
  }

  /* --------------------------------------------------------------- HUD */
  function updateHud() {
    var elapsed = engine.elapsed;
    var timeLeft = Math.max(0, game.blitzLeft);
    var pps = elapsed > 50 ? engine.pieces / (elapsed / 1000) : 0;
    var finesse = engine.pieces > 0
      ? Math.max(0, 100 - (engine.finesseFaults / engine.pieces) * 100)
      : 100;

    setText(el.statTime, game.mode === 'blitz' ? fmtTime(timeLeft) : fmtTime(elapsed));
    var timeDanger = game.mode === 'blitz' && timeLeft < 15000;
    if (game.timeDanger !== timeDanger) {
      game.timeDanger = timeDanger;
      el.statTime.style.color = timeDanger ? '#ff5566' : '';
    }
    setText(el.statScore, fmtNum(engine.score));
    setText(el.statLines, String(engine.lines));
    setText(el.statPieces, String(engine.pieces));
    setText(el.statPps, pps.toFixed(2));
    setText(el.statFinesse, pct(finesse));
    setText(el.statB2b, String(engine.b2b >= 0 ? engine.b2b + 1 : 0));
    setText(el.statCombo, String(engine.combo >= 0 ? engine.combo + 1 : 0));
    setText(el.statLevel, String(engine.level));

    var danger = engine.stackHeight() >= 16;
    if (el.danger.classList.contains('on') !== danger) el.danger.classList.toggle('on', danger);
  }

  /* ------------------------------------------------------------ main loop */
  var FIXED = 1000 / 120;

  function loop(ts) {
    game.rafId = requestAnimationFrame(loop);
    var dt = ts - game.lastTs;
    game.lastTs = ts;
    if (!isFinite(dt) || dt < 0) dt = 0;
    if (dt > 100) dt = 100;                 /* tab stall guard */

    if (game.bossed) return;

    /* countdown */
    if (game.countdown > 0) {
      game.countdown -= dt;
      var remaining = game.countdown;
      var label;
      if (remaining > COUNTDOWN_STEP * 2 + 380) label = '3';
      else if (remaining > COUNTDOWN_STEP + 380) label = '2';
      else if (remaining > 380) label = '1';
      else label = 'GO';
      if (label !== game.lastCountLabel) {
        game.lastCountLabel = label;
        el.countdownText.textContent = label;
        el.countdownText.style.animation = 'none';
        void el.countdownText.offsetWidth;
        el.countdownText.style.animation = '';
        Audio.countdown(label === 'GO');
      }
      if (game.countdown <= 0) beginPlaying();
    }

    if (game.running && engine.state === 'playing') {
      game.accumulator += dt;
      var guard = 0;
      while (game.accumulator >= FIXED && guard++ < 16) {
        game.accumulator -= FIXED;
        input.update(FIXED);
        engine.step(FIXED, input.sdfMultiplier());
      }
      if (game.mode === 'blitz') {
        game.blitzLeft -= dt;
        if (game.blitzLeft <= 0) {
          game.blitzLeft = 0;
          finishRun(false, 'time');
        }
      }
    }

    if (game.running || engine.state === 'paused') {
      renderer.drawBoard(engine, dt);
      updateHud();
      updateCallout(dt);
      if (game.mode === 'zen') updateUndoButtons();
    }

    /* previews only change on spawn; cheap enough to redraw on HUD tick */
  }

  /* --------------------------------------------------------------- config */
  var configDirty = false;

  function openConfig() {
    var m = $('modal-config');
    m.classList.remove('is-hidden');
    Audio.uiClick();

    $('set-das').value = input.get('das');
    $('set-arr').value = input.get('arr');
    $('set-dcd').value = input.get('dcd');
    $('set-sdf').value = input.get('sdf');
    $('set-grid').value = input.get('grid');
    $('set-bounce').value = input.get('bounce');
    $('set-volume').value = input.get('volume');
    syncSliderOutputs();
    buildKeybinds();
  }

  function closeConfig() {
    $('modal-config').classList.add('is-hidden');
    input.persist();
    Audio.uiBack();
  }

  function syncSliderOutputs() {
    $('out-das').textContent = $('set-das').value + 'F';
    $('out-arr').textContent = $('set-arr').value + 'F';
    $('out-dcd').textContent = $('set-dcd').value + 'F';
    var sdfVal = Number($('set-sdf').value);
    var sdfMult = Tetra.SDF_VALUES ? Tetra.SDF_VALUES[sdfVal] : sdfVal * 4;
    $('out-sdf').textContent = isFinite(sdfMult) ? sdfMult + 'x' : '\u221E';
    $('out-grid').textContent = $('set-grid').value + '%';
    $('out-bounce').textContent = $('set-bounce').value + '%';
    $('out-volume').textContent = $('set-volume').value + '%';
  }

  function wireConfig() {
    function slider(id, key, apply) {
      $(id).addEventListener('input', function () {
        var v = Number(this.value);
        input.settings[key] = v;
        syncSliderOutputs();
        if (apply) apply(v);
      });
    }

    slider('set-das', 'das');
    slider('set-arr', 'arr');
    slider('set-dcd', 'dcd');
    slider('set-sdf', 'sdf');
    slider('set-grid', 'grid', function (v) { renderer.setGridOpacity(v); });
    slider('set-bounce', 'bounce', function (v) { renderer.setBounce(v); });
    slider('set-volume', 'volume', function (v) { Audio.setVolume(v / 100); });

    $('btn-config-save').addEventListener('click', function () {
      input.persist();
      closeConfig();
    });
    $('btn-config-close').addEventListener('click', closeConfig);

    $('btn-config-reset').addEventListener('click', function () {
      var s = input.resetSettings();
      renderer.setGridOpacity(s.grid);
      renderer.setBounce(s.bounce);
      Audio.setVolume(s.volume / 100);
      openConfig();
    });
  }

  var listening = null;

  function buildKeybinds() {
    listening = null;
    var list = $('keybind-list');
    list.innerHTML = '';
    Tetra.INPUT_ACTIONS.forEach(function (a) {
      var row = document.createElement('div');
      row.className = 'keybind';

      var label = document.createElement('span');
      label.textContent = a.label;

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.action = a.id;
      btn.textContent = Tetra.prettyKey(input.codeFor(a.id));
      if (a.id === 'undo' || a.id === 'redo') {
        btn.textContent = (a.id === 'undo' ? 'CTRL+' : 'CTRL+') + btn.textContent;
      }

      btn.addEventListener('click', function () {
        startListening(a.id, btn);
      });

      row.appendChild(label);
      row.appendChild(btn);
      list.appendChild(row);
    });
  }

  function startListening(actionId, btn) {
    if (listening) {
      listening.btn.classList.remove('listening');
      listening.btn.textContent = listening.prev;
    }
    listening = {
      action: actionId,
      btn: btn,
      prev: btn.textContent
    };
    btn.classList.add('listening');
    btn.textContent = 'PRESS KEY…';
    Audio.uiClick();
  }

  function onConfigKey(e) {
    if (!listening) return;
    e.preventDefault();
    e.stopImmediatePropagation();

    if (e.code === 'Escape') {
      listening.btn.classList.remove('listening');
      listening.btn.textContent = listening.prev;
      listening = null;
      return;
    }

    var action = listening.action;
    input.setBinding(action, e.code);
    listening.btn.classList.remove('listening');
    listening.btn.textContent = Tetra.prettyKey(e.code);
    listening = null;
    Audio.uiClick();
    buildKeybinds();
  }

  /* ----------------------------------------------------------- UI wiring */
  function wireUi() {
    document.querySelectorAll('.mode-card').forEach(function (card) {
      card.addEventListener('click', function () {
        Audio.unlock();
        Audio.uiClick();
        startGame(this.dataset.mode);
      });
    });

    $('btn-config').addEventListener('click', openConfig);
    $('btn-help').addEventListener('click', function () {
      $('modal-help').classList.remove('is-hidden');
      Audio.uiClick();
    });
    $('btn-help-close').addEventListener('click', function () {
      $('modal-help').classList.add('is-hidden');
      Audio.uiBack();
    });

    $('btn-pause').addEventListener('click', togglePause);
    $('btn-restart').addEventListener('click', function () { startGame(game.mode); });
    $('btn-undo').addEventListener('click', doUndo);
    $('btn-redo').addEventListener('click', doRedo);
    $('btn-resume').addEventListener('click', function () {
      if (game.paused) togglePause();
    });
    $('btn-quit').addEventListener('click', quitToMenu);
    $('btn-again').addEventListener('click', function () { startGame(game.mode); });
    $('btn-results-menu').addEventListener('click', function () {
      showScreen('menu');
      refreshMenuBests();
      Audio.uiBack();
    });

    /* global keys that work outside the game loop */
    window.addEventListener('keydown', function (e) {
      var screen = app.getAttribute('data-screen');

      if (!$('modal-config').classList.contains('is-hidden')) {
        if (listening) return;             /* keybind capture owns the keyboard */
        if (e.code === 'Escape') { e.stopPropagation(); closeConfig(); }
        return;
      }
      if (!$('modal-help').classList.contains('is-hidden')) {
        if (e.code === 'Escape') { e.stopPropagation(); $('modal-help').classList.add('is-hidden'); }
        return;
      }

      if (e.code === 'Backquote') {
        e.preventDefault();
        e.stopPropagation();
        toggleBoss();
        return;
      }

      if (screen === 'menu') {
        if (e.code === 'Digit1' || e.code === 'Numpad1') { e.stopPropagation(); startGame('40l'); }
        else if (e.code === 'Digit2' || e.code === 'Numpad2') { e.stopPropagation(); startGame('blitz'); }
        else if (e.code === 'Digit3' || e.code === 'Numpad3') { e.stopPropagation(); startGame('zen'); }
      } else if (screen === 'results') {
        if (e.code === 'KeyR' || e.code === 'Enter') { e.stopPropagation(); startGame(game.mode); }
        else if (e.code === 'Escape') { e.stopPropagation(); showScreen('menu'); refreshMenuBests(); }
      }
    }, true);

    window.addEventListener('resize', function () {
      if (app.getAttribute('data-screen') === 'game') {
        renderer.resize();
        renderer.drawHold(engine.hold);
        renderer.drawNext(engine.queue);
      }
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && game.running && !game.paused && game.countdown <= 0) togglePause();
    });

    /* boss-screen calculator */
    var calcKeys = $('calc-keys');
    var calcDisplay = $('calc-display');
    var calcExpr = '';
    var calcJustEval = false;
    calcKeys.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      var v = btn.dataset.calc;
      if (v === 'C') { calcExpr = ''; calcJustEval = false; }
      else if (v === 'BACK') { calcExpr = calcExpr.slice(0, -1); calcJustEval = false; }
      else if (v === '=') {
        var out = safeEval(calcExpr);
        calcExpr = out === null ? 'Error' : String(out);
        calcJustEval = true;
      } else if (v === 'SQRT' || v === 'SQR' || v === 'PCT' || v === 'NEG') {
        var cur = safeEval(calcExpr);
        if (cur !== null) {
          if (v === 'SQRT') cur = cur < 0 ? NaN : Math.sqrt(cur);
          else if (v === 'SQR') cur = cur * cur;
          else if (v === 'PCT') cur = cur / 100;
          else cur = -cur;
          calcExpr = isFinite(cur) ? String(Math.round(cur * 1e10) / 1e10) : 'Error';
        }
        calcJustEval = true;
      } else {
        if (calcExpr === 'Error') calcExpr = '';
        if (calcJustEval && /^[0-9.]$/.test(v)) calcExpr = '';
        calcJustEval = false;
        calcExpr += v;
      }
      calcDisplay.textContent = calcExpr || '0';
    });

    $('boss-notes').addEventListener('input', function () {
      input.settings.notes = this.value;
      /* debounce-free: localStorage write is cheap and small */
      clearTimeout(window.__notesT);
      window.__notesT = setTimeout(function () { input.persist(); }, 400);
    });
  }

  function safeEval(expr) {
    if (!/^[0-9+\-*/().\s]*$/.test(expr)) return null;
    if (!expr.trim()) return 0;
    try {
      /* eslint-disable no-new-func */
      var v = Function('"use strict";return (' + expr + ')')();
      if (typeof v !== 'number' || !isFinite(v)) return null;
      return Math.round(v * 1e10) / 1e10;
    } catch (e) {
      return null;
    }
  }

  /* ------------------------------------------------------------------ boot */
  function boot() {
    initRenderer();
    initInput();

    /* debug/automation handle — harmless, and lets tooling drive the engine */
    window.__tetra = {
      get engine() { return engine; },
      get renderer() { return renderer; },
      get input() { return input; },
      get game() { return game; },
      startGame: startGame,
      togglePause: togglePause,
      toggleBoss: toggleBoss
    };
    wireUi();
    wireConfig();
    refreshMenuBests();
    $('menu-version').textContent = 'v1.0';

    /* draw an empty board as menu backdrop art */
    renderer.setGridOpacity(input.get('grid'));
    renderer.drawHold(null);

    showScreen('menu');

    /* first gesture unlocks Web Audio on Chrome */
    var once = function () {
      Audio.unlock();
      window.removeEventListener('pointerdown', once);
      window.removeEventListener('keydown', once);
    };
    window.addEventListener('pointerdown', once);
    window.addEventListener('keydown', once);

    game.lastTs = performance.now();
    game.rafId = requestAnimationFrame(loop);
  }

  function onConfigKeyDown(e) { onConfigKey(e); }
  window.addEventListener('keydown', onConfigKeyDown, true);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.Tetra = window.Tetra || {});
