/* ==========================================================================
   TETRA.IO OFFLINE — js/input.js
   Keybinds, DAS / ARR / DCD / SDF, IRS / IHS buffering.
   Soft drop is applied by Engine.step() via the SDF multiplier passed from
   main.js — this module only owns horizontal handling and edge triggers.
   Exposes: window.Tetra.Input
   ========================================================================== */
(function (Tetra) {
  'use strict';

  var STORE_KEY = 'tetra.settings.v1';
  var FRAME = 1000 / 60;

  var ACTIONS = [
    { id: 'left',    label: 'MOVE LEFT',  code: 'ArrowLeft' },
    { id: 'right',   label: 'MOVE RIGHT', code: 'ArrowRight' },
    { id: 'soft',    label: 'SOFT DROP',  code: 'ArrowDown' },
    { id: 'hard',    label: 'HARD DROP',  code: 'Space' },
    { id: 'cw',      label: 'ROTATE CW',  code: 'ArrowUp' },
    { id: 'ccw',     label: 'ROTATE CCW', code: 'KeyZ' },
    { id: 'flip',    label: 'ROTATE 180', code: 'KeyA' },
    { id: 'hold',    label: 'HOLD',       code: 'ShiftLeft' },
    { id: 'pause',   label: 'PAUSE',      code: 'Escape' },
    { id: 'restart', label: 'RESTART',    code: 'KeyR' },
    { id: 'undo',    label: 'UNDO',       code: 'KeyZ' },
    { id: 'redo',    label: 'REDO',       code: 'KeyY' },
    { id: 'boss',    label: 'BOSS KEY',   code: 'Backquote' }
  ];

  var EXTRA_DEFAULTS = {
    cw:   ['ArrowUp', 'KeyX'],
    ccw:  ['ControlLeft', 'ControlRight', 'KeyZ'],
    hold: ['ShiftLeft', 'ShiftRight', 'KeyC']
  };

  function defaultKeys() {
    var k = {};
    ACTIONS.forEach(function (a) { k[a.id] = [a.code]; });
    Object.keys(EXTRA_DEFAULTS).forEach(function (id) { k[id] = EXTRA_DEFAULTS[id].slice(); });
    return k;
  }

  /* TETR.IO's SDF slider: 5x .. 40x plus Infinity (sonic drop). */
  var SDF_VALUES = [5, 6, 7, 8, 9, 10, 12, 15, 20, 30, 40, 60, Infinity];
  var SDF_DEFAULT = 8;                 // 20x

  var DEFAULTS = {
    das: 10, arr: 2, dcd: 0, sdf: SDF_DEFAULT, sdfV: 2,
    grid: 28, bounce: 60, volume: 70,
    keys: defaultKeys(),
    notes: ''
  };

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function numOr(v, d, a, b) {
    v = (typeof v === 'number' && isFinite(v)) ? v : d;
    return clamp(Math.round(v), a, b);
  }
  function isStr(x) { return typeof x === 'string' && x.length > 0; }

  function nearestSdfIndex(mult) {
    if (!isFinite(mult)) return SDF_VALUES.length - 1;
    var best = 0, bestDiff = Infinity;
    for (var i = 0; i < SDF_VALUES.length - 1; i++) {
      var d = Math.abs(SDF_VALUES[i] - mult);
      if (d < bestDiff) { bestDiff = d; best = i; }
    }
    return best;
  }

  function loadSettings() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) { raw = null; }
    var s = (raw && typeof raw === 'object') ? raw : {};

    var sdf = numOr(s.sdf, DEFAULTS.sdf, 0, SDF_VALUES.length - 1);
    if (raw && typeof raw === 'object' && s.sdfV !== 2 && typeof s.sdf === 'number') {
      /* pre-v2 stored an index where 0..11 meant max(1, i*4)x and 12 meant infinity */
      sdf = nearestSdfIndex(s.sdf >= 12 ? Infinity : Math.max(1, s.sdf * 4));
    }

    var out = {
      das: numOr(s.das, DEFAULTS.das, 1, 20),
      arr: numOr(s.arr, DEFAULTS.arr, 0, 5),
      dcd: numOr(s.dcd, DEFAULTS.dcd, 0, 5),
      sdf: sdf,
      sdfV: 2,
      grid: numOr(s.grid, DEFAULTS.grid, 0, 100),
      bounce: numOr(s.bounce, DEFAULTS.bounce, 0, 100),
      volume: numOr(s.volume, DEFAULTS.volume, 0, 100),
      keys: {},
      notes: typeof s.notes === 'string' ? s.notes : ''
    };

    Object.keys(DEFAULTS.keys).forEach(function (id) {
      var v = s.keys && s.keys[id];
      var arr = (Array.isArray(v) ? v : []).filter(isStr);
      out.keys[id] = arr.length ? arr : DEFAULTS.keys[id].slice();
    });
    return out;
  }

  function saveSettings(s) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e) {}
  }

  function prettyCode(code) {
    if (!code) return '\u2014';
    var map = {
      ArrowLeft: '\u2190', ArrowRight: '\u2192', ArrowUp: '\u2191', ArrowDown: '\u2193',
      Space: 'SPACE', ShiftLeft: 'SHIFT', ShiftRight: 'RSHIFT',
      ControlLeft: 'CTRL', ControlRight: 'RCTRL',
      Escape: 'ESC', Backquote: '`', Enter: 'ENTER', Tab: 'TAB',
      AltLeft: 'ALT', AltRight: 'RALT', CapsLock: 'CAPS'
    };
    if (map[code]) return map[code];
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Digit[0-9]$/.test(code)) return code.slice(5);
    if (/^Numpad/.test(code)) return 'NUM' + code.slice(6);
    return code.replace(/(Left|Right)$/, '').toUpperCase();
  }

  /* ------------------------------------------------------------------ Input */
  function Input(engine, opts) {
    this.engine = engine;
    this.opts = opts || {};
    this.settings = loadSettings();
    this.emit = this.opts.emit || function () {};

    this.down = Object.create(null);
    this.hStack = [];            // ordered list of held horizontal dirs
    this.hdir = 0;
    this.dasMs = 0;
    this.arrMs = 0;
    this.charged = false;
    this.dcdMs = 0;              // remaining DAS-cut pause
    this.softHeld = false;
    this.buffer = [];
    this.bufferWindowMs = 110;

    var self = this;
    this._down = function (e) { self.handleKeyDown(e); };
    this._up = function (e) { self.handleKeyUp(e); };
    this._blur = function () { self.releaseAll(); };

    window.addEventListener('keydown', this._down, { passive: false });
    window.addEventListener('keyup', this._up, { passive: false });
    window.addEventListener('blur', this._blur);

    engine.onSpawn = function () { self.onPieceSpawn(); };
  }

  /* ------------------------------------------------------------- settings */
  Input.prototype.get = function (k) { return this.settings[k]; };
  Input.prototype.persist = function () { saveSettings(this.settings); };

  Input.prototype.set = function (k, v) {
    if (k in this.settings) this.settings[k] = v;
    this.persist();
  };

  Input.prototype.resetSettings = function () {
    this.settings = JSON.parse(JSON.stringify(DEFAULTS));
    this.persist();
    return this.settings;
  };

  Input.prototype.setBinding = function (action, code) {
    /* drop the code from every other action, then bind it here */
    var keys = this.settings.keys;
    Object.keys(keys).forEach(function (id) {
      var arr = keys[id];
      for (var i = arr.length - 1; i >= 0; i--) {
        if (arr[i] === code) arr.splice(i, 1);
      }
      if (!arr.length) arr.push('__none__');
    });
    keys[action] = [code];
    this.persist();
  };

  Input.prototype.codeFor = function (action) {
    var arr = this.settings.keys[action] || [];
    var first = arr.filter(function (c) { return c !== '__none__'; })[0];
    return first || '';
  };

  Input.prototype.actionsForCode = function (code) {
    var keys = this.settings.keys;
    return Object.keys(keys).filter(function (id) { return keys[id].indexOf(code) >= 0; });
  };

  /* --------------------------------------------------------------- buffer */
  Input.prototype.pushBuffer = function (kind, value) {
    this.buffer.push({ kind: kind, value: value, t: performance.now() });
    if (this.buffer.length > 12) this.buffer.shift();
  };

  Input.prototype.isActionHeld = function (action) {
    var arr = this.settings.keys[action] || [];
    for (var i = 0; i < arr.length; i++) {
      if (this.down[arr[i]]) return true;
    }
    return false;
  };

  /* Called by the engine right after a piece spawns. Resets DAS for the new
     piece, applies one initial shift if a direction is held, then resolves
     IRS / IHS: buffered presses first, then keys still held at spawn. */
  Input.prototype.onPieceSpawn = function () {
    this.dasMs = 0;
    this.arrMs = 0;
    this.charged = false;
    this.dcdMs = 0;

    if (this.hdir !== 0) {
      if (this.engine.tryMove(this.hdir, false)) this.emit('move');
      if (this.settings.dcd > 0) this.dcdMs = this.settings.dcd * FRAME;
    }
    this.consumeSpawnBuffer();
  };

  Input.prototype.consumeSpawnBuffer = function () {
    var nowT = performance.now();
    var rot = 0;
    var hold = false;
    for (var i = this.buffer.length - 1; i >= 0; i--) {
      var b = this.buffer[i];
      if (nowT - b.t > this.bufferWindowMs) { this.buffer.splice(i, 1); continue; }
      if (b.kind === 'rot' && !rot) rot = b.value;
      if (b.kind === 'hold') hold = true;
    }
    this.buffer.length = 0;
    if (this.engine.state !== 'playing') return;

    /* Hold-style IRS: a rotate key still held when the piece spawns rotates it. */
    if (!rot) {
      if (this.isActionHeld('cw')) rot = 1;
      else if (this.isActionHeld('ccw')) rot = -1;
      else if (this.isActionHeld('flip')) rot = 2;
    }
    if (!hold && this.isActionHeld('hold')) hold = true;

    if (rot && this.engine.tryRotate(rot)) this.emit('rotate');
    if (hold && this.engine.canHold && this.engine.holdPiece()) this.emit('hold');
  };

  /* DCD: pause ongoing DAS for a few frames after a rotation. */
  Input.prototype.cutDas = function () {
    if (this.settings.dcd > 0 && this.hdir !== 0) {
      this.dcdMs = this.settings.dcd * FRAME;
      this.arrMs = 0;
    }
  };

  /* --------------------------------------------------------------- events */
  Input.prototype.handleKeyDown = function (e) {
    var code = e.code;
    var mod = e.ctrlKey || e.metaKey;

    /* never swallow keys aimed at a text field, range slider or notes area */
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;

    if (code === 'F5' || code === 'F12') return;
    if (mod && (code === 'KeyR' || code === 'KeyI' || code === 'KeyJ')) return;

    /* non-game screens: let the app decide (menus, modals, boss key) */
    if (this.opts.isCapturing && this.opts.isCapturing()) return;

    var acts = this.actionsForCode(code);
    if (!acts.length) return;

    /* Ctrl/Meta chords only fire undo/redo; modifier keys themselves still
       rotate (Ctrl is bound to rotate CCW by default). */
    var isModifierKey = code === 'ControlLeft' || code === 'ControlRight' ||
      code === 'MetaLeft' || code === 'MetaRight' ||
      code === 'AltLeft' || code === 'AltRight';
    acts = acts.filter(function (a) {
      if (a === 'undo' || a === 'redo') return mod && !isModifierKey;
      if (mod && !isModifierKey) return false;
      return true;
    });
    if (!acts.length) return;

    e.preventDefault();

    var isFirst = !this.down[code];
    this.down[code] = true;
    if (!isFirst) return;             /* ignore OS key repeat; DAS owns it */

    for (var i = 0; i < acts.length; i++) this.trigger(acts[i], e);
  };

  Input.prototype.handleKeyUp = function (e) {
    var code = e.code;
    this.down[code] = false;
    var acts = this.actionsForCode(code);

    for (var i = 0; i < acts.length; i++) {
      var a = acts[i];
      if (a === 'left' || a === 'right') {
        var dir = a === 'left' ? -1 : 1;
        var idx = this.hStack.indexOf(dir);
        if (idx >= 0) this.hStack.splice(idx, 1);
      } else if (a === 'soft') {
        this.softHeld = false;
      }
    }
    this.updateHorizontalDir();
  };

  Input.prototype.releaseAll = function () {
    this.down = Object.create(null);
    this.hStack.length = 0;
    this.hdir = 0;
    this.dasMs = 0; this.arrMs = 0; this.charged = false;
    this.dcdMs = 0;
    this.softHeld = false;
    this.buffer.length = 0;
  };

  /* Recompute direction from the most recently pressed still-held key. */
  Input.prototype.updateHorizontalDir = function () {
    var next = this.hStack.length ? this.hStack[this.hStack.length - 1] : 0;
    if (next === this.hdir) return;
    this.hdir = next;
    this.dasMs = 0;
    this.charged = false;
    this.arrMs = 0;
    this.dcdMs = 0;
  };

  /* -------------------------------------------------------------- triggers */
  Input.prototype.trigger = function (action, ev) {
    var eng = this.engine;
    var playing = eng.state === 'playing';

    switch (action) {
      case 'left':
      case 'right': {
        var dir = action === 'left' ? -1 : 1;
        var idx = this.hStack.indexOf(dir);
        if (idx >= 0) this.hStack.splice(idx, 1);
        this.hStack.push(dir);
        this.updateHorizontalDir();
        if (playing) {
          this.dasMs = 0;
          this.arrMs = 0;
          this.charged = false;
          this.dcdMs = 0;
          if (eng.tryMove(dir, true)) this.emit('move');
        } else {
          this.pushBuffer('move', dir);
        }
        break;
      }

      case 'soft':
        this.softHeld = true;
        break;

      case 'hard':
        if (playing) eng.hardDrop();
        break;

      case 'cw':
      case 'ccw':
      case 'flip': {
        var rdir = action === 'cw' ? 1 : (action === 'ccw' ? -1 : 2);
        if (!playing) { this.pushBuffer('rot', rdir); return; }
        if (eng.tryRotate(rdir)) {
          this.cutDas();
          this.emit('rotate');
        }
        break;
      }

      case 'hold':
        if (!playing) { this.pushBuffer('hold'); return; }
        if (eng.holdPiece()) this.emit('hold');
        else this.pushBuffer('hold');      /* IHS: queue it for the next piece */
        break;

      case 'pause':   if (this.opts.onPause) this.opts.onPause(); break;
      case 'restart': if (this.opts.onRestart) this.opts.onRestart(); break;
      case 'undo':    if (this.opts.onUndo) this.opts.onUndo(); break;
      case 'redo':    if (this.opts.onRedo) this.opts.onRedo(); break;
      case 'boss':    if (this.opts.onBoss) this.opts.onBoss(); break;
    }
  };

  /* ------------------------------------------------------------------ tick */
  Input.prototype.teleport = function () {
    var moved = 0;
    while (moved < 12 && this.engine.tryMove(this.hdir, false)) moved++;
    if (moved > 0) this.emit('move');
  };

  Input.prototype.update = function (dt) {
    var eng = this.engine;
    if (eng.state !== 'playing' || this.hdir === 0) return;

    /* DCD: ongoing DAS is paused for a few frames after a rotate/spawn. */
    if (this.dcdMs > 0) {
      this.dcdMs -= dt;
      if (this.dcdMs < 0) this.dcdMs = 0;
      return;
    }

    var dasMs = this.settings.das * FRAME;
    var arrMs = this.settings.arr * FRAME;

    if (!this.charged) {
      this.dasMs += dt;
      if (this.dasMs < dasMs) return;
      this.charged = true;
      this.arrMs = 0;
      if (this.settings.arr === 0) { this.teleport(); return; }
      if (eng.tryMove(this.hdir, false)) this.emit('move');
      return;
    }

    if (this.settings.arr === 0) {
      /* ARR 0F — instant teleport to the wall */
      this.teleport();
      return;
    }

    this.arrMs += dt;
    var steps = 0;
    while (this.arrMs >= arrMs && steps++ < 12) {
      this.arrMs -= arrMs;
      if (!eng.tryMove(this.hdir, false)) { this.arrMs = 0; break; }
      this.emit('move');
    }
  };

  /* SDF multiplier handed to Engine.step(). Infinity -> sonic (>= 1000). */
  Input.prototype.sdfMultiplier = function () {
    if (!this.softHeld) return 1;
    var mult = SDF_VALUES[clamp(this.settings.sdf, 0, SDF_VALUES.length - 1)];
    if (!isFinite(mult)) return 1000;
    return Math.max(1, mult);
  };

  Tetra.Input = Input;
  Tetra.INPUT_ACTIONS = ACTIONS;
  Tetra.INPUT_DEFAULTS = DEFAULTS;
  Tetra.SDF_VALUES = SDF_VALUES;
  Tetra.prettyKey = prettyCode;
})(window.Tetra = window.Tetra || {});
