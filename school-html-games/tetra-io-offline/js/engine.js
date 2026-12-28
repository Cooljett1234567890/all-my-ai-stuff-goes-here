/* ==========================================================================
   TETRA.IO OFFLINE — js/engine.js
   10x40 playfield, 7-bag RNG, SRS + 180 kicks, T-Spin detection,
   lock delay w/ move reset, guideline scoring.
   Exposes: window.Tetra.Engine, window.Tetra.COLORS, window.Tetra.SHAPES
   ========================================================================== */
(function (Tetra) {
  'use strict';

  var W = 10;             // playfield width
  var H = 40;             // total rows (20 hidden + 20 visible)
  var VISIBLE = 20;       // visible rows
  var HIDDEN = H - VISIBLE;

  var COLORS = {
    I: '#22d3ee', J: '#3b82f6', L: '#f59e0b', O: '#facc15',
    S: '#4ade80', T: '#a855f7', Z: '#ef4444'
  };

  /* Cells are [x, y] with y growing downward, inside a local box.
     I uses a 4x4 box; O uses its own 4x4 (occupying cols 1-2); rest 3x3. */
  var SHAPES = {
    I: [
      [[0, 1], [1, 1], [2, 1], [3, 1]],
      [[2, 0], [2, 1], [2, 2], [2, 3]],
      [[0, 2], [1, 2], [2, 2], [3, 2]],
      [[1, 0], [1, 1], [1, 2], [1, 3]]
    ],
    J: [
      [[0, 0], [0, 1], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [1, 1], [1, 2]],
      [[0, 1], [1, 1], [2, 1], [2, 2]],
      [[1, 0], [1, 1], [0, 2], [1, 2]]
    ],
    L: [
      [[2, 0], [0, 1], [1, 1], [2, 1]],
      [[1, 0], [1, 1], [1, 2], [2, 2]],
      [[0, 1], [1, 1], [2, 1], [0, 2]],
      [[0, 0], [1, 0], [1, 1], [1, 2]]
    ],
    O: [
      [[1, 0], [2, 0], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [1, 1], [2, 1]]
    ],
    S: [
      [[1, 0], [2, 0], [0, 1], [1, 1]],
      [[1, 0], [1, 1], [2, 1], [2, 2]],
      [[1, 1], [2, 1], [0, 2], [1, 2]],
      [[0, 0], [0, 1], [1, 1], [1, 2]]
    ],
    T: [
      [[1, 0], [0, 1], [1, 1], [2, 1]],
      [[1, 0], [1, 1], [2, 1], [1, 2]],
      [[0, 1], [1, 1], [2, 1], [1, 2]],
      [[1, 0], [0, 1], [1, 1], [1, 2]]
    ],
    Z: [
      [[0, 0], [1, 0], [1, 1], [2, 1]],
      [[2, 0], [1, 1], [2, 1], [1, 2]],
      [[0, 1], [1, 1], [1, 2], [2, 2]],
      [[1, 0], [0, 1], [1, 1], [0, 2]]
    ]
  };

  /* SRS wall kicks. Source tables use y-up; we store y-down (negated). */
  function flip(list) {
    return list.map(function (k) { return [k[0], -k[1]]; });
  }

  var KICKS_JLSTZ = {
    '0>1': flip([[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]),
    '1>0': flip([[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]),
    '1>2': flip([[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]),
    '2>1': flip([[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]),
    '2>3': flip([[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]]),
    '3>2': flip([[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]]),
    '3>0': flip([[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]]),
    '0>3': flip([[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]])
  };

  var KICKS_I = {
    '0>1': flip([[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]]),
    '1>0': flip([[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]]),
    '1>2': flip([[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]]),
    '2>1': flip([[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]]),
    '2>3': flip([[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]]),
    '3>2': flip([[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]]),
    '3>0': flip([[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]]),
    '0>3': flip([[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]])
  };

  /* 180 rotation kicks (TETR.IO-flavoured). y-up source, negated below. */
  var KICKS_180 = flip([
    [0, 0], [0, 1], [1, 0], [1, 1], [0, -1], [1, -1], [-1, 0], [-1, 1], [-1, -1]
  ]);

  var TYPES = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];
  var SPAWN_X = { I: 3, J: 3, L: 3, O: 3, S: 3, T: 3, Z: 3 };
  /* Spawn in the top two visible rows (rows 20-21 of the 40-row field).
     I is one row tall and sits in its local row 1, so it spawns at y=19. */
  var SPAWN_Y = { I: 19, J: 20, L: 20, O: 20, S: 20, T: 20, Z: 20 };

  var LOCK_DELAY_MS = 500;
  var MAX_LOCK_RESETS = 15;

  function emptyBoard() {
    var b = new Array(H);
    for (var i = 0; i < H; i++) b[i] = new Uint8Array(W);
    return b;
  }

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  /* ---------------------------------------------------------------- Engine */
  function Engine(emit) {
    this.emit = emit || function () {};
    this.mode = '40l';
    this.reset('40l');
  }

  Engine.prototype.reset = function (mode) {
    this.mode = mode || this.mode;
    this.board = emptyBoard();
    this.bag = [];
    this.queue = [];
    this.hold = null;
    this.canHold = true;
    this.cur = null;
    this.state = 'idle';           // idle | playing | over
    this.over = false;
    this.won = false;

    this.elapsed = 0;              // ms of active play
    this.lines = 0;
    this.score = 0;
    this.pieces = 0;
    this.combo = -1;
    this.maxCombo = 0;
    this.b2b = -1;
    this.level = 1;
    this.softDropCells = 0;
    this.tspins = 0;
    this.quads = 0;
    this.perfectClears = 0;

    this.gravityAcc = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
    this.grounded = false;
    this.lastActionRotation = false;
    this.lastKickIndex = 0;
    this.lastRotDir = 0;
    this.lockFlash = 0;

    this.finesseFaults = 0;
    this.finessePresses = 0;
    this.piecePresses = 0;
    this.pieceHeld = false;
    this.spawnX = 3;

    this.undoStack = [];
    this.redoStack = [];
    this.lastClearLines = 0;

    this.fillQueue();
    return this;
  };

  /* start/stop the physical simulation */
  Engine.prototype.start = function () {
    this.state = 'playing';
    if (!this.cur) this.spawn();
    return this;
  };

  Engine.prototype.pause = function () {
    if (this.state === 'playing') this.state = 'paused';
  };
  Engine.prototype.resume = function () {
    if (this.state === 'paused') this.state = 'playing';
  };

  /* --------------------------------------------------------------- 7-bag */
  Engine.prototype.refillBag = function () {
    var bag = TYPES.slice();
    for (var i = bag.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = bag[i]; bag[i] = bag[j]; bag[j] = t;
    }
    this.bag = this.bag.concat(bag);
  };

  Engine.prototype.fillQueue = function () {
    while (this.bag.length < 7) this.refillBag();
    while (this.queue.length < 5) {
      if (this.bag.length === 0) this.refillBag();
      this.queue.push(this.bag.shift());
    }
  };

  /* --------------------------------------------------------------- pieces */
  Engine.prototype.shapeOf = function (type, rot) {
    return SHAPES[type][rot & 3];
  };

  Engine.prototype.cellsAt = function (type, rot, x, y) {
    var s = this.shapeOf(type, rot);
    var out = new Array(4);
    for (var i = 0; i < 4; i++) out[i] = [x + s[i][0], y + s[i][1]];
    return out;
  };

  Engine.prototype.collides = function (type, rot, x, y) {
    var s = this.shapeOf(type, rot);
    for (var i = 0; i < 4; i++) {
      var cx = x + s[i][0];
      var cy = y + s[i][1];
      if (cx < 0 || cx >= W) return true;
      if (cy >= H) return true;
      if (cy >= 0 && this.board[cy][cx]) return true;
    }
    return false;
  };

  Engine.prototype.spawn = function (type, fromHold) {
    this.fillQueue();
    var t = type || this.queue.shift();
    this.fillQueue();

    var x = SPAWN_X[t], y = SPAWN_Y[t];
    this.cur = { type: t, rot: 0, x: x, y: y };
    this.spawnX = x;
    this.gravityAcc = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
    this.grounded = false;
    this.lastActionRotation = false;
    this.lastKickIndex = 0;
    this.lastRotDir = 0;
    /* single-swap-per-lock: holding clears it until this piece locks */
    this.canHold = !fromHold;
    this.piecePresses = 0;
    this.pieceHeld = false;
    this.spawnGrace = 90;          // ms window used for IRS / IHS feel
    this.pieces++;

    if (this.collides(t, 0, x, y)) {
      this.topOut();
      return false;
    }
    this.emit('spawn', this.cur);
    /* IRS / IHS: apply buffered rotate/hold intents to this fresh piece */
    if (this.onSpawn) this.onSpawn();
    return true;
  };

  Engine.prototype.topOut = function () {
    this.state = 'over';
    this.over = true;
    this.emit('topout', null);
  };


  /* --------------------------------------------------------------- moves */
  Engine.prototype.tryMove = function (dx, isPress) {
    if (this.state !== 'playing' || !this.cur) return false;
    var c = this.cur;
    if (!this.collides(c.type, c.rot, c.x + dx, c.y)) {
      c.x += dx;
      if (isPress) { this.piecePresses++; }
      /* a sideways shift after a rotation cancels T-spin detection */
      this.lastActionRotation = false;
      this.resetLockOnMove();
      this.emit('move', dx);
      return true;
    }
    return false;
  };

  Engine.prototype.tryRotate = function (dir) {
    if (this.state !== 'playing' || !this.cur) return false;
    var c = this.cur;
    if (c.type === 'O') return true;

    var from = c.rot;
    var to = (from + (dir === 2 ? 2 : (dir > 0 ? 1 : 3))) & 3;
    var table = dir === 2 ? KICKS_180 : (c.type === 'I' ? KICKS_I : KICKS_JLSTZ);
    var kicks;

    if (dir === 2) {
      kicks = KICKS_180;
    } else {
      kicks = table[from + '>' + to] || [[0, 0]];
    }

    for (var i = 0; i < kicks.length; i++) {
      var nx = c.x + kicks[i][0];
      var ny = c.y + kicks[i][1];
      if (!this.collides(c.type, to, nx, ny)) {
        c.rot = to; c.x = nx; c.y = ny;
        this.lastActionRotation = true;
        this.lastKickIndex = i;
        this.lastRotDir = dir;
        this.piecePresses++;
        this.resetLockOnMove();
        this.emit('rotate', { dir: dir, kick: i });
        return true;
      }
    }
    this.emit('rotateFail', null);
    return false;
  };

  Engine.prototype.ghostY = function () {
    if (!this.cur) return 0;
    var c = this.cur, y = c.y;
    while (!this.collides(c.type, c.rot, c.x, y + 1)) y++;
    return y;
  };

  Engine.prototype.hardDrop = function () {
    if (this.state !== 'playing' || !this.cur) return;
    var c = this.cur;
    var gy = this.ghostY();
    var dist = gy - c.y;
    c.y = gy;
    this.score += dist * 2;
    this.emit('hardDrop', dist);
    this.lock();
  };

  Engine.prototype.softDropStep = function () {
    if (this.state !== 'playing' || !this.cur) return false;
    var c = this.cur;
    if (!this.collides(c.type, c.rot, c.x, c.y + 1)) {
      c.y++;
      this.softDropCells++;
      this.score += 1;
      this.gravityAcc = 0;
      this.emit('softDrop', null);
      return true;
    }
    return false;
  };

  Engine.prototype.holdPiece = function () {
    if (this.state !== 'playing' || !this.cur) return false;
    if (!this.canHold) { this.emit('holdFail', null); return false; }
    var t = this.cur.type;
    this.canHold = false;
    this.pieceHeld = true;

    if (this.hold) {
      var h = this.hold;
      this.hold = t;
      this.spawn(h, true);
    } else {
      this.hold = t;
      this.spawn(null, true);
    }
    this.emit('hold', t);
    return true;
  };

  /* ---------------------------------------------------------- lock delay */
  Engine.prototype.resetLockOnMove = function () {
    if (this.grounded && this.lockResets < MAX_LOCK_RESETS) {
      this.lockTimer = 0;
      this.lockResets++;
    }
  };

  Engine.prototype.isGrounded = function () {
    var c = this.cur;
    return this.collides(c.type, c.rot, c.x, c.y + 1);
  };

  /* ----------------------------------------------------------- tsd checks */
  Engine.prototype.cornerFilled = function (x, y) {
    if (x < 0 || x >= W || y >= H) return true;    // walls & floor count
    if (y < 0) return false;
    return !!this.board[y][x];
  };

  Engine.prototype.detectTSpin = function () {
    var c = this.cur;
    if (c.type !== 'T' || !this.lastActionRotation) return null;

    var cx = c.x + 1, cy = c.y + 1;
    var tl = this.cornerFilled(cx - 1, cy - 1);
    var tr = this.cornerFilled(cx + 1, cy - 1);
    var bl = this.cornerFilled(cx - 1, cy + 1);
    var br = this.cornerFilled(cx + 1, cy + 1);
    var count = (tl ? 1 : 0) + (tr ? 1 : 0) + (bl ? 1 : 0) + (br ? 1 : 0);
    if (count < 3) return null;

    /* Which two corners are "front" depends on facing. */
    var front;
    switch (c.rot) {
      case 0: front = [tl, tr]; break;   // pointing up
      case 1: front = [tr, br]; break;   // pointing right
      case 2: front = [bl, br]; break;   // pointing down
      default: front = [tl, bl]; break;  // pointing left
    }
    var isMini = !(front[0] && front[1]);
    /* The classic "T-spin triple/double" kick overrides mini status. */
    if (this.lastKickIndex === 4 && this.lastRotDir !== 2) isMini = false;
    return isMini ? 'mini' : 'full';
  };

  /* ----------------------------------------------------------------- lock */
  Engine.prototype.lock = function () {
    if (!this.cur) return;
    var c = this.cur;
    var spin = this.detectTSpin();
    var cells = this.cellsAt(c.type, c.rot, c.x, c.y);

    /* Zen: remember the pre-lock board so undo can take the piece back */
    if (this.mode === 'zen') this.pushUndo();
    var i, cx, cy, lockedAboveField = true;

    for (i = 0; i < 4; i++) {
      cx = cells[i][0]; cy = cells[i][1];
      if (cy < H) this.board[cy][cx] = TYPES.indexOf(c.type) + 1;
      if (cy >= HIDDEN) lockedAboveField = false;
    }

    this.emit('lock', { type: c.type });

    /* clear full rows */
    var cleared = [];
    for (var y = 0; y < H; y++) {
      var full = true;
      for (var x = 0; x < W; x++) {
        if (!this.board[y][x]) { full = false; break; }
      }
      if (full) cleared.push(y);
    }

    var n = cleared.length;
    var perfect = false;

    if (n > 0) {
      for (i = 0; i < cleared.length; i++) {
        this.board.splice(cleared[i] - i, 1);
      }
      for (i = 0; i < n; i++) this.board.unshift(new Uint8Array(W));
      this.lines += n;
      perfect = this.isBoardEmpty();
    }

    this.applyScore(n, spin, perfect);
    this.lastClearLines = n;

    if (n > 0 || spin) this.emit('linesCleared', {
      lines: n, spin: spin, perfect: perfect,
      b2b: this.b2b, combo: this.combo
    });

    /* finesse bookkeeping */
    this.judgeFinesse(c);

    /* mode end conditions */
    if (this.mode === '40l' && this.lines >= 40) {
      this.won = true;
      this.state = 'over';
      this.emit('win', null);
      return;
    }

    if (lockedAboveField) { this.topOut(); return; }

    this.cur = null;
    this.spawn();
  };

  Engine.prototype.isBoardEmpty = function () {
    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) if (this.board[y][x]) return false;
    }
    return true;
  };

  Engine.prototype.judgeFinesse = function (c) {
    if (this.pieceHeld) return;
    var rotDiff = Math.min(c.rot, 4 - c.rot);       // 0..2 presses
    var rotPresses = rotDiff === 2 ? 1 : rotDiff;   // 180 key counts once
    var moved = c.x !== this.spawnX;
    var ideal = rotPresses + (moved ? 1 : 0);
    var faults = this.piecePresses - ideal;
    if (faults > 0) this.finesseFaults += faults;
  };

  /* --------------------------------------------------------------- scoring */
  /* TETR.IO solo scoring table. ZEN is not level-multiplied. */
  Engine.prototype.applyScore = function (n, spin, perfect) {
    if (n === 0 && !spin) {
      this.combo = -1;
      return;
    }
    var mult = this.mode === 'zen' ? 1 : this.level;
    var base = 0;
    var isDifficult = false;

    if (spin === 'full') {
      base = [400, 800, 1200, 1600, 2600][clamp(n, 0, 4)];
      isDifficult = n > 0;
      this.tspins++;
    } else if (spin === 'mini') {
      base = [100, 200, 400, 800, 1600][clamp(n, 0, 4)];
      isDifficult = n > 0;
      this.tspins++;
    } else if (n > 0) {
      base = [0, 100, 300, 500, 800][n];
      isDifficult = n === 4;
    }

    if (n > 0) {
      this.combo++;
      if (this.combo + 1 > this.maxCombo) this.maxCombo = this.combo + 1;
    } else {
      this.combo = -1;
    }

    if (isDifficult) {
      this.b2b++;
      if (this.b2b > 0) base = Math.floor(base * 1.5);
    } else if (n > 0) {
      this.b2b = -1;
    }

    if (n === 4) this.quads++;

    var gained = base * mult;
    if (this.combo > 0) gained += 50 * this.combo * mult;

    if (perfect) {
      this.perfectClears++;
      gained += 3500 * mult;
    }

    this.score += gained;
    this.level = 1 + Math.floor(this.lines / 10);
  };

  /* ------------------------------------------------------------ gravity */
  Engine.prototype.gravityMs = function () {
    var lvl = this.level;
    var secs = Math.pow(Math.max(0.04, 0.8 - (lvl - 1) * 0.007), lvl - 1);
    return Math.max(0.25, secs * 1000);
  };

  Engine.prototype.step = function (dt, softDropSdf) {
    if (this.state !== 'playing' || !this.cur) return;
    this.elapsed += dt;
    if (this.spawnGrace > 0) this.spawnGrace -= dt;

    var sdf = softDropSdf || 1;
    var interval = this.gravityMs();

    /* Sonic drop (SDF = Infinity): go straight to the floor this frame. */
    if (sdf >= 1000) {
      while (!this.collides(this.cur.type, this.cur.rot, this.cur.x, this.cur.y + 1)) {
        this.cur.y++;
        this.softDropCells++;
        this.score += 1;
      }
      this.gravityAcc = 0;
    } else if (sdf > 1) {
      /* Soft drop: cells per second = 1000/interval * sdf */
      this.gravityAcc += dt * sdf;
    } else {
      this.gravityAcc += dt;
    }

    /* hard-cap iterations per tick so a long stall can't lock the tab */
    var guard = 0;
    while (this.gravityAcc >= interval && guard++ < 60) {
      this.gravityAcc -= interval;
      if (!this.collides(this.cur.type, this.cur.rot, this.cur.x, this.cur.y + 1)) {
        this.cur.y++;
        if (sdf > 1) { this.softDropCells++; this.score += 1; }
      } else {
        this.gravityAcc = 0;
        break;
      }
    }

    var grounded = this.isGrounded();
    if (grounded) {
      if (!this.grounded) {
        this.grounded = true;
        this.lockTimer = 0;
      }
      this.lockTimer += dt;
      var limit = LOCK_DELAY_MS;
      if (this.lockTimer >= limit) this.lock();
    } else {
      this.grounded = false;
      this.lockTimer = 0;
    }
  };

  /* ------------------------------------------------------------- snapshot */
  Engine.prototype.snapshot = function () {
    var rows = new Array(H);
    for (var y = 0; y < H; y++) rows[y] = Array.prototype.slice.call(this.board[y]);
    return {
      rows: rows,
      bag: this.bag.slice(),
      queue: this.queue.slice(),
      hold: this.hold,
      canHold: this.canHold,
      cur: this.cur ? { type: this.cur.type, rot: this.cur.rot, x: this.cur.x, y: this.cur.y } : null,
      lines: this.lines, score: this.score, pieces: this.pieces,
      combo: this.combo, maxCombo: this.maxCombo, b2b: this.b2b,
      level: this.level, finesseFaults: this.finesseFaults,
      softDropCells: this.softDropCells, tspins: this.tspins, quads: this.quads,
      lastClearLines: this.lastClearLines
    };
  };

  Engine.prototype.restore = function (s) {
    for (var y = 0; y < H; y++) this.board[y] = Uint8Array.from(s.rows[y]);
    this.bag = s.bag.slice();
    this.queue = s.queue.slice();
    this.hold = s.hold;
    this.canHold = s.canHold;
    if (s.cur) {
      var t = s.cur.type;
      var sx = SPAWN_X[t], sy = SPAWN_Y[t];
      /* Zen undo hands the piece back at the top, ready to place again. */
      if (this.collides(t, 0, sx, sy)) {
        this.cur = { type: t, rot: s.cur.rot, x: s.cur.x, y: s.cur.y };
      } else {
        this.cur = { type: t, rot: 0, x: sx, y: sy };
      }
      this.spawnX = sx;
    } else {
      this.cur = null;
    }
    this.lines = s.lines; this.score = s.score; this.pieces = s.pieces;
    this.combo = s.combo; this.maxCombo = s.maxCombo; this.b2b = s.b2b;
    this.level = s.level; this.finesseFaults = s.finesseFaults;
    this.softDropCells = s.softDropCells; this.tspins = s.tspins; this.quads = s.quads;
    this.lastClearLines = s.lastClearLines;
    this.gravityAcc = 0; this.lockTimer = 0; this.lockResets = 0;
    this.grounded = false; this.over = false; this.won = false;
    this.lastActionRotation = false; this.lastKickIndex = 0; this.lastRotDir = 0;
    this.piecePresses = 0; this.pieceHeld = false; this.spawnGrace = 0;
    this.state = 'playing';
  };

  Engine.prototype.pushUndo = function () {
    this.undoStack.push(this.snapshot());
    if (this.undoStack.length > 80) this.undoStack.shift();
    this.redoStack.length = 0;
  };

  Engine.prototype.undo = function () {
    if (this.undoStack.length === 0) return false;
    // current state (for redo) captured against the pre-lock snapshot
    var now = this.snapshot();
    var prev = this.undoStack.pop();
    this.redoStack.push(now);
    this.restore(prev);
    this.emit('undo', null);
    return true;
  };

  Engine.prototype.redo = function () {
    if (this.redoStack.length === 0) return false;
    var now = this.snapshot();
    var next = this.redoStack.pop();
    this.undoStack.push(now);
    this.restore(next);
    this.emit('redo', null);
    return true;
  };

  /* ------------------------------------------------------------- helpers */
  Engine.prototype.highestRow = function () {
    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) if (this.board[y][x]) return y;
    }
    return H;
  };

  Engine.prototype.stackHeight = function () {
    return H - this.highestRow();
  };

  Tetra.COLORS = COLORS;
  Tetra.SHAPES = SHAPES;
  Tetra.TYPES = TYPES;
  Tetra.ENGINE_W = W;
  Tetra.ENGINE_H = H;
  Tetra.VISIBLE = VISIBLE;
  Tetra.HIDDEN = HIDDEN;
  Tetra.Engine = Engine;
})(window.Tetra = window.Tetra || {});
