/* ==========================================================================
   TETRA.IO OFFLINE — js/renderer.js
   HTML5 Canvas board rendering, ghost piece, NEXT/HOLD previews,
   board bounce/shake triggers. No external assets.
   Exposes: window.Tetra.Renderer
   ========================================================================== */
(function (Tetra) {
  'use strict';

  var W = Tetra.ENGINE_W;        // 10
  var H = Tetra.ENGINE_H;        // 40
  var VISIBLE = Tetra.VISIBLE;   // 20
  var HIDDEN = Tetra.HIDDEN;     // 20
  var COLORS = Tetra.COLORS;
  var TYPES = Tetra.TYPES;

  var BG = '#0a0a0e';

  function hexToRgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(hex, a) {
    var c = hexToRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }
  function lighten(hex, amt) {
    var c = hexToRgb(hex);
    return 'rgb(' +
      Math.min(255, Math.round(c[0] + (255 - c[0]) * amt)) + ',' +
      Math.min(255, Math.round(c[1] + (255 - c[1]) * amt)) + ',' +
      Math.min(255, Math.round(c[2] + (255 - c[2]) * amt)) + ')';
  }
  function darken(hex, amt) {
    var c = hexToRgb(hex);
    return 'rgb(' +
      Math.round(c[0] * (1 - amt)) + ',' +
      Math.round(c[1] * (1 - amt)) + ',' +
      Math.round(c[2] * (1 - amt)) + ')';
  }

  /* ------------------------------------------------------------------ Renderer */
  function Renderer(refs) {
    this.refs = refs;
    this.board = refs.board;
    this.nextC = refs.next;
    this.holdC = refs.hold;
    this.bctx = this.board ? this.board.getContext('2d') : null;
    this.nctx = this.nextC ? this.nextC.getContext('2d') : null;
    this.hctx = this.holdC ? this.holdC.getContext('2d') : null;

    this.gridOpacity = 0.28;
    this.bounceAmount = 0.6;
    this.cell = 30;
    this.offX = 0;
    this.offY = 0;
    this.viewW = 300;
    this.viewH = 600;
    this.gridCache = null;
    this.gridKey = '';
    this.stackCache = null;
    this.stackKey = '';
    this.stackDirty = true;
    this.shake = 0;
    this.hardDropPulse = 0;
    this.clearFlash = 0;
    this.dpr = 1;

    this.resize();
  }

  Renderer.prototype.resize = function () {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.gridKey = '';
    this.stackKey = '';
    this.stackDirty = true;

    if (this.board && this.board.parentElement) {
      var frame = this.board.parentElement;
      /* clientWidth/Height exclude the frame border, so the canvas fills the
         content box exactly instead of overflowing and clipping an edge. */
      var cssW = frame.clientWidth;
      var cssH = frame.clientHeight;
      if (cssW < 40 || cssH < 80) { cssW = 300; cssH = 600; }
      this.viewW = cssW;
      this.viewH = cssH;
      this.cell = Math.min(cssW / W, cssH / VISIBLE);
      this.offX = (cssW - this.cell * W) / 2;
      this.offY = (cssH - this.cell * VISIBLE) / 2;

      this.board.width = Math.max(1, Math.round(cssW * dpr));
      this.board.height = Math.max(1, Math.round(cssH * dpr));
      this.bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    /* Previews: draw at device pixel ratio for crispness */
    [this.nextC, this.holdC].forEach(function (c) {
      if (!c) return;
      var r = c.getBoundingClientRect();
      var w2 = Math.max(40, Math.round(r.width || (c.width / dpr)));
      var h2 = Math.max(40, Math.round(r.height || (c.height / dpr)));
      c.width = Math.round(w2 * dpr);
      c.height = Math.round(h2 * dpr);
      var ctx = c.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
  };

  Renderer.prototype.setGridOpacity = function (pct) {
    this.gridOpacity = Math.max(0, Math.min(1, pct / 100));
    this.gridKey = '';              /* invalidate the cached grid */
    this.stackDirty = true;
  };

  /* The stack only changes on lock / clear / undo / redo / reset. */
  Renderer.prototype.invalidateStack = function () {
    this.stackDirty = true;
  };
  Renderer.prototype.setBounce = function (pct) {
    this.bounceAmount = Math.max(0, Math.min(1, pct / 100));
  };

  /* Visual feedback hooks used by main.js */
  Renderer.prototype.pulseHardDrop = function (strength) {
    this.hardDropPulse = Math.min(1, 0.35 + (strength || 0) / 20);
  };
  Renderer.prototype.flashClear = function (lines) {
    this.clearFlash = Math.min(1, 0.25 + lines * 0.2);
  };
  Renderer.prototype.addShake = function (amount) {
    this.shake = Math.max(this.shake, (amount || 4) * this.bounceAmount);
  };

  /* ------------------------------------------------------------------ board */
  Renderer.prototype.drawBoard = function (engine, dt) {
    var ctx = this.bctx;
    if (!ctx || !engine) return;

    var cell = this.cell;
    var w = cell * W;
    var h = cell * VISIBLE;

    /* decays */
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 0.05);
    this.hardDropPulse = Math.max(0, this.hardDropPulse - dt * 0.006);
    this.clearFlash = Math.max(0, this.clearFlash - dt * 0.006);

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    ctx.translate(this.offX, this.offY);
    if (this.shake > 0.1) {
      ctx.translate(
        (Math.random() * 2 - 1) * this.shake * 0.6,
        (Math.random() * 2 - 1) * this.shake * 0.6
      );
    }

    /* vertical offset so the visible window shows rows HIDDEN..H-1 */
    var offsetY = -HIDDEN * cell;

    var stack = this.getStackCanvas(engine, w, h, cell);
    if (stack) ctx.drawImage(stack, 0, 0, w, h);
    this.drawGhost(ctx, engine, cell, offsetY);
    this.drawCurrent(ctx, engine, cell, offsetY);

    /* hard-drop landing glow */
    if (this.hardDropPulse > 0.02) {
      var g = this.hardDropPulse;
      var grd = ctx.createLinearGradient(0, h - cell * 2.5, 0, h);
      grd.addColorStop(0, 'rgba(255,255,255,0)');
      grd.addColorStop(1, 'rgba(200,210,255,' + (0.16 * g).toFixed(3) + ')');
      ctx.fillStyle = grd;
      ctx.fillRect(0, h - cell * 2.5, w, cell * 2.5);
    }

    /* line-clear flash */
    if (this.clearFlash > 0.02) {
      ctx.fillStyle = 'rgba(255,255,255,' + (0.14 * this.clearFlash).toFixed(3) + ')';
      ctx.fillRect(0, 0, w, h);
    }

    /* danger line at row 16 (4 rows from top of visible area) */
    var dangerRowPx = cell * 4;
    ctx.strokeStyle = 'rgba(255,85,102,.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, dangerRowPx + 0.5);
    ctx.lineTo(w, dangerRowPx + 0.5);
    ctx.stroke();

    ctx.restore();
  };

  /* Grid never changes between resizes, so rasterise it once into an
     offscreen canvas and blit it. Saves ~40 stroke ops every frame, which
     matters on low-end integrated GPUs. */
  Renderer.prototype.getGridCanvas = function (w, h, cell) {
    if (this.gridOpacity <= 0.001) return null;
    var key = w + 'x' + h + '@' + cell + '/' + this.gridOpacity.toFixed(3);
    if (this.gridCache && this.gridKey === key) return this.gridCache;

    var oc = document.createElement('canvas');
    oc.width = Math.max(1, Math.round(w * this.dpr));
    oc.height = Math.max(1, Math.round(h * this.dpr));
    /* grid lines are drawn in CSS pixels via the dpr transform */
    var g = oc.getContext('2d');
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    g.strokeStyle = 'rgba(255,255,255,' + this.gridOpacity.toFixed(3) + ')';
    g.lineWidth = 1;
    g.beginPath();
    for (var x = 1; x < W; x++) {
      var px = Math.round(x * cell) + 0.5;
      g.moveTo(px, 0);
      g.lineTo(px, h);
    }
    for (var y = 1; y < VISIBLE; y++) {
      var py = Math.round(y * cell) + 0.5;
      g.moveTo(0, py);
      g.lineTo(w, py);
    }
    g.stroke();

    this.gridCache = oc;
    this.gridKey = key;
    return oc;
  };

  Renderer.prototype.drawGrid = function (ctx, w, h, cell) {
    var oc = this.getGridCanvas(w, h, cell);
    if (!oc) return;
    ctx.drawImage(oc, 0, 0, w, h);
  };

  /* Cheap hash of the visible stack so the cached layer can never go stale. */
  Renderer.prototype.boardSignature = function (engine) {
    var sig = 0;
    for (var y = HIDDEN; y < H; y++) {
      var row = engine.board[y];
      for (var x = 0; x < W; x++) {
        var v = row[x];
        if (v) sig = (sig * 33 + v * (y * 10 + x + 1)) | 0;
      }
    }
    return sig;
  };

  /* Grid + settled stack rasterised once and blitted until the board changes. */
  Renderer.prototype.getStackCanvas = function (engine, w, h, cell) {
    var key = w + 'x' + h + '@' + cell + '/' + this.dpr + '/' +
      this.gridOpacity.toFixed(3) + '/' + this.boardSignature(engine);
    if (!this.stackDirty && this.stackCache && this.stackKey === key) return this.stackCache;

    var oc = this.stackCache;
    if (!oc) { oc = document.createElement('canvas'); this.stackCache = oc; }
    var pw = Math.max(1, Math.round(w * this.dpr));
    var ph = Math.max(1, Math.round(h * this.dpr));
    if (oc.width !== pw || oc.height !== ph) { oc.width = pw; oc.height = ph; }

    var g = oc.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, pw, ph);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this.drawGrid(g, w, h, cell);
    this.drawStack(g, engine, cell, -HIDDEN * cell);

    this.stackKey = key;
    this.stackDirty = false;
    return oc;
  };

  Renderer.prototype.drawStack = function (ctx, engine, cell, offsetY) {
    for (var y = HIDDEN; y < H; y++) {
      var row = engine.board[y];
      var sy = (y * cell) + offsetY;
      if (sy < -cell || sy > VISIBLE * cell) continue;
      for (var x = 0; x < W; x++) {
        var v = row[x];
        if (!v) continue;
        var type = TYPES[v - 1];
        if (!type) continue;
        this.drawCell(ctx, x * cell, sy, cell, COLORS[type], false);
      }
    }
  };

  Renderer.prototype.drawGhost = function (ctx, engine, cell, offsetY) {
    var c = engine.cur;
    if (!c) return;
    var gy = engine.ghostY();
    if (gy <= c.y) return;             /* don't paint over the piece itself */

    var color = COLORS[c.type];
    var cells = engine.cellsAt(c.type, c.rot, c.x, gy);
    ctx.save();
    ctx.strokeStyle = rgba(color, 0.5);
    ctx.fillStyle = rgba(color, 0.09);
    ctx.lineWidth = Math.max(1, cell * 0.06);

    for (var i = 0; i < 4; i++) {
      var px = cells[i][0] * cell;
      var py = cells[i][1] * cell + offsetY;
      if (py < -cell) continue;
      var inset = cell * 0.13;
      ctx.fillRect(px + inset, py + inset, cell - inset * 2, cell - inset * 2);
      ctx.strokeRect(
        Math.round(px + inset) + 0.5,
        Math.round(py + inset) + 0.5,
        Math.max(1, cell - inset * 2 - 1),
        Math.max(1, cell - inset * 2 - 1)
      );
    }
    ctx.restore();
  };

  Renderer.prototype.drawCurrent = function (ctx, engine, cell, offsetY) {
    var c = engine.cur;
    if (!c) return;
    var color = COLORS[c.type];
    var cells = engine.cellsAt(c.type, c.rot, c.x, c.y);
    var grounded = engine.grounded;

    for (var i = 0; i < 4; i++) {
      var px = cells[i][0] * cell;
      var py = cells[i][1] * cell + offsetY;
      if (py < -cell * 1.2) continue;
      this.drawCell(ctx, px, py, cell, color, false);

      if (grounded) {
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,.10)';
        ctx.fillRect(px + cell * 0.1, py + cell * 0.1, cell * 0.8, cell * 0.8);
        ctx.restore();
      }
    }
  };

  /* Flat matte cell: solid fill, subtle top highlight, soft bottom shade. */
  Renderer.prototype.drawCell = function (ctx, x, y, cell, color, glow) {
    var pad = Math.max(0.5, cell * 0.035);
    var s = cell - pad * 2;

    ctx.fillStyle = color;
    ctx.fillRect(x + pad, y + pad, s, s);

    /* top highlight */
    ctx.fillStyle = rgba('#ffffff', 0.16);
    ctx.fillRect(x + pad, y + pad, s, Math.max(1, cell * 0.14));

    /* bottom shade */
    ctx.fillStyle = 'rgba(0,0,0,.16)';
    ctx.fillRect(x + pad, y + pad + s - Math.max(1, cell * 0.13), s, Math.max(1, cell * 0.13));

    /* inner edge */
    ctx.strokeStyle = darken(color, 0.28);
    ctx.lineWidth = 1;
    ctx.strokeRect(
      Math.round(x + pad) + 0.5,
      Math.round(y + pad) + 0.5,
      Math.max(1, Math.round(s) - 1),
      Math.max(1, Math.round(s) - 1)
    );
  };

  /* -------------------------------------------------------------- previews */
  Renderer.prototype.drawPreview = function (ctx, canvas, type, dim) {
    if (!ctx || !canvas || !type) {
      if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    var cw = canvas.width / this.dpr;
    var ch = canvas.height / this.dpr;
    ctx.clearRect(0, 0, cw, ch);

    var shape = Tetra.SHAPES[type][0];
    var minX = 9, maxX = -9, minY = 9, maxY = -9;
    for (var i = 0; i < 4; i++) {
      if (shape[i][0] < minX) minX = shape[i][0];
      if (shape[i][0] > maxX) maxX = shape[i][0];
      if (shape[i][1] < minY) minY = shape[i][1];
      if (shape[i][1] > maxY) maxY = shape[i][1];
    }
    var bw = maxX - minX + 1;
    var bh = maxY - minY + 1;

    var cell = Math.min(cw / (bw + 1.1), ch / (bh + 1.1));
    var ox = (cw - bw * cell) / 2 - minX * cell;
    var oy = (ch - bh * cell) / 2 - minY * cell;

    var color = COLORS[type];
    ctx.save();
    if (dim) ctx.globalAlpha = 0.35;

    for (var j = 0; j < 4; j++) {
      this.drawCell(ctx, ox + shape[j][0] * cell, oy + shape[j][1] * cell, cell, color, false);
    }
    ctx.restore();
  };

  Renderer.prototype.drawHold = function (piece) {
    this.drawPreview(this.hctx, this.holdC, piece, false);
  };

  Renderer.prototype.drawNext = function (queue) {
    var ctx = this.nctx;
    var canvas = this.nextC;
    if (!ctx || !canvas) return;

    var dpr = this.dpr;
    var cw = canvas.width / dpr;
    var ch = canvas.height / dpr;
    ctx.clearRect(0, 0, cw, ch);

    var count = Math.min(5, queue.length);
    if (!count) return;

    var slotH = ch / 5;
    var slotCell = Math.min(cw / 5.2, slotH / 3.6);

    for (var i = 0; i < count; i++) {
      var type = queue[i];
      var shape = Tetra.SHAPES[type][0];

      var minX = 9, maxX = -9, minY = 9, maxY = -9;
      for (var k = 0; k < 4; k++) {
        if (shape[k][0] < minX) minX = shape[k][0];
        if (shape[k][0] > maxX) maxX = shape[k][0];
        if (shape[k][1] < minY) minY = shape[k][1];
        if (shape[k][1] > maxY) maxY = shape[k][1];
      }
      var bw = maxX - minX + 1;
      var bh = maxY - minY + 1;

      var cell = i === 0 ? slotCell : slotCell * 0.86;
      var cy = slotH * i + slotH / 2;
      var ox = (cw - bw * cell) / 2 - minX * cell;
      var oy = cy - (bh * cell) / 2 - minY * cell;

      ctx.save();
      if (i > 0) ctx.globalAlpha = 0.78 - i * 0.1;

      for (var j = 0; j < 4; j++) {
        this.drawCell(ctx, ox + shape[j][0] * cell, oy + shape[j][1] * cell, cell, COLORS[type], false);
      }

      if (i < count - 1) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(255,255,255,.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cw * 0.14, slotH * (i + 1) + 0.5);
        ctx.lineTo(cw * 0.86, slotH * (i + 1) + 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  Tetra.Renderer = Renderer;
})(window.Tetra = window.Tetra || {});
