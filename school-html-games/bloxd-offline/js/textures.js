/* js/textures.js — procedural 16x16 pixel-art block textures.
   No external files: everything is drawn onto canvases at load time and packed
   into one nearest-neighbour atlas so blocks stay crisp at any distance. */
(function (BO) {
  'use strict';

  var TILE = 16;
  var COLS = 16;

  /* ---------------------------------------------------------------- helpers */

  function rng(seed) {
    var s = seed >>> 0 || 1;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function shade(hex, amount) {
    var c = parseHex(hex);
    return rgb(clamp(c[0] + amount, 0, 255), clamp(c[1] + amount, 0, 255), clamp(c[2] + amount, 0, 255));
  }

  function parseHex(hex) {
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
  }

  function rgb(r, g, b) {
    return '#' + [r, g, b].map(function (v) {
      var s = Math.round(clamp(v, 0, 255)).toString(16);
      return s.length < 2 ? '0' + s : s;
    }).join('');
  }

  function ctxFor(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return g;
  }

  /* noise wash: a base colour plus small per-pixel variation, pixel-art style */
  function noise(g, x0, y0, base, spread, rand) {
    for (var y = 0; y < TILE; y++) {
      for (var x = 0; x < TILE; x++) {
        var d = Math.floor(rand() * spread * 2) - spread;
        g.fillStyle = shade(base, d);
        g.fillRect(x0 + x, y0 + y, 1, 1);
      }
    }
  }

  function speckle(g, x0, y0, color, count, rand, size) {
    g.fillStyle = color;
    for (var i = 0; i < count; i++) {
      var s = size || 1;
      g.fillRect(x0 + Math.floor(rand() * (TILE - s + 1)), y0 + Math.floor(rand() * (TILE - s + 1)), s, s);
    }
  }

  /* 2px art font, drawn with rects — used for numbers on checkpoint blocks */
  var GLYPHS = {
    '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'],
    '2': ['111', '001', '111', '100', '111'], '3': ['111', '001', '011', '001', '111'],
    '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'],
    '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'],
    '8': ['111', '101', '111', '101', '111'], '9': ['111', '101', '111', '001', '111'],
    'A': ['010', '101', '111', '101', '101'], 'B': ['110', '101', '110', '101', '110'],
    'C': ['011', '100', '100', '100', '011'], 'D': ['110', '101', '101', '101', '110'],
    'E': ['111', '100', '110', '100', '111'], 'F': ['111', '100', '110', '100', '100'],
    'G': ['011', '100', '101', '101', '011'], 'H': ['101', '101', '111', '101', '101'],
    'I': ['111', '010', '010', '010', '111'], 'K': ['101', '101', '110', '101', '101'],
    'L': ['100', '100', '100', '100', '111'], 'M': ['101', '111', '111', '101', '101'],
    'N': ['101', '111', '111', '111', '101'], 'O': ['010', '101', '101', '101', '010'],
    'P': ['110', '101', '110', '100', '100'], 'R': ['110', '101', '110', '101', '101'],
    'S': ['011', '100', '010', '001', '110'], 'T': ['111', '010', '010', '010', '010'],
    'U': ['101', '101', '101', '101', '011'], 'V': ['101', '101', '101', '010', '010'],
    'W': ['101', '101', '111', '111', '101'], 'Y': ['101', '101', '010', '010', '010'],
    '-': ['000', '000', '111', '000', '000'], ' ': ['000', '000', '000', '000', '000']
  };

  function drawText(g, str, x0, y0, color) {
    g.fillStyle = color;
    var cx = 0;
    for (var i = 0; i < str.length; i++) {
      var gl = GLYPHS[str[i]] || GLYPHS[' '];
      for (var y = 0; y < gl.length; y++) {
        for (var x = 0; x < gl[y].length; x++) {
          if (gl[y][x] === '1') g.fillRect(x0 + cx + x, y0 + y, 1, 1);
        }
      }
      cx += 4;
    }
  }

  /* --------------------------------------------------------------- painting */

  function paintGrassTop(g, x, y, r) {
    noise(g, x, y, '#5ea832', 7, r);
    speckle(g, x, y, '#79c443', 22, r);
    speckle(g, x, y, '#4d8f28', 18, r);
  }

  function paintGrassSide(g, x, y, r) {
    noise(g, x, y, '#8a6240', 6, r);
    /* 3-4px grass lip with a ragged bottom edge */
    for (var i = 0; i < TILE; i++) {
      var h = 3 + (r() < 0.35 ? 1 : 0);
      for (var j = 0; j < h; j++) {
        g.fillStyle = shade('#5ea832', (r() < 0.5 ? 8 : -8) + (j === h - 1 ? -10 : 0));
        g.fillRect(x + i, y + j, 1, 1);
      }
    }
    speckle(g, x, y + 5, '#6f4c30', 10, r);
  }

  function paintDirt(g, x, y, r) {
    noise(g, x, y, '#8a6240', 8, r);
    speckle(g, x, y, '#75502f', 16, r);
    speckle(g, x, y, '#a07450', 10, r);
  }

  function paintStone(g, x, y, r) {
    noise(g, x, y, '#8d8d92', 6, r);
    speckle(g, x, y, '#a9a9ae', 12, r);
    speckle(g, x, y, '#70707a', 12, r);
    /* a couple of darker cracks */
    for (var k = 0; k < 2; k++) {
      var sx = Math.floor(r() * TILE), sy = Math.floor(r() * TILE);
      g.fillStyle = '#6a6a72';
      for (var j = 0; j < 4; j++) g.fillRect(x + ((sx + j) % TILE), y + ((sy + (j >> 1)) % TILE), 1, 1);
    }
  }

  function paintPlanks(g, x, y, r) {
    for (var row = 0; row < 4; row++) {
      var base = row % 2 ? '#bd9a63' : '#b08d57';
      for (var j = 0; j < 4; j++) {
        for (var i = 0; i < TILE; i++) {
          g.fillStyle = shade(base, Math.floor(r() * 9) - 4);
          g.fillRect(x + i, y + row * 4 + j, 1, 1);
        }
      }
      /* plank dark seam */
      g.fillStyle = '#8a6a3c';
      g.fillRect(x, y + row * 4 + 3, TILE, 1);
      /* nail / joint offset per row */
      var jx = row % 2 ? 4 : 11;
      g.fillRect(x + jx, y + row * 4, 1, 3);
    }
  }

  function paintWool(g, x, y, r, color) {
    noise(g, x, y, color, 6, r);
    /* cross-hatch wool flecks */
    for (var i = 0; i < 26; i++) {
      g.fillStyle = shade(color, r() < 0.5 ? 14 : -14);
      g.fillRect(x + Math.floor(r() * TILE), y + Math.floor(r() * TILE), 2, 1);
    }
  }

  function paintObsidian(g, x, y, r) {
    noise(g, x, y, '#1b1228', 5, r);
    speckle(g, x, y, '#33204d', 20, r);
    speckle(g, x, y, '#4b2e6e', 8, r);
    speckle(g, x, y, '#0d0814', 14, r);
  }

  function paintEndstone(g, x, y, r) {
    noise(g, x, y, '#e6e3a2', 6, r);
    speckle(g, x, y, '#d3ce83', 26, r);
    speckle(g, x, y, '#f4f2c4', 12, r);
  }

  function paintBricks(g, x, y, r) {
    g.fillStyle = '#9c9c9c';
    g.fillRect(x, y, TILE, TILE);
    for (var row = 0; row < 4; row++) {
      var off = row % 2 ? 4 : 0;
      for (var bx = -8; bx < TILE; bx += 8) {
        var px = x + ((bx + off + TILE) % TILE);
        for (var j = 0; j < 3; j++) {
          for (var i = 0; i < 7; i++) {
            g.fillStyle = shade('#a8543f', Math.floor(r() * 12) - 6);
            g.fillRect(px + i, y + row * 4 + j, 1, 1);
          }
        }
      }
    }
  }

  function paintGlass(g, x, y, r) {
    /* transparent centre with an icy frame */
    g.clearRect(x, y, TILE, TILE);
    g.fillStyle = 'rgba(198,232,255,0.28)';
    g.fillRect(x, y, TILE, TILE);
    g.fillStyle = 'rgba(226,246,255,0.95)';
    g.fillRect(x, y, TILE, 1);
    g.fillRect(x, y + TILE - 1, TILE, 1);
    g.fillRect(x, y, 1, TILE);
    g.fillRect(x + TILE - 1, y, 1, TILE);
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.fillRect(x + 3, y + 3, 3, 1);
    g.fillRect(x + 9, y + 9, 4, 1);
    g.fillRect(x + 3, y + 4, 1, 2);
  }

  function paintBedSide(g, x, y, r, color) {
    noise(g, x, y, '#c9c9c9', 5, r);
    for (var j = 0; j < 5; j++) {
      for (var i = 0; i < TILE; i++) {
        g.fillStyle = shade(color, Math.floor(r() * 10) - 5 - j * 3);
        g.fillRect(x + i, y + j, 1, 1);
      }
    }
    g.fillStyle = shade(color, -40);
    g.fillRect(x, y + 5, TILE, 1);
  }

  function paintBedTop(g, x, y, r, color) {
    noise(g, x, y, '#efe6d5', 4, r);
    for (var j = 4; j < TILE; j++) {
      for (var i = 0; i < TILE; i++) {
        g.fillStyle = shade(color, Math.floor(r() * 10) - 5);
        g.fillRect(x + i, y + j, 1, 1);
      }
    }
    g.fillStyle = shade(color, -45);
    g.fillRect(x, y + 4, TILE, 1);
  }

  function paintGem(g, x, y, r, color) {
    noise(g, x, y, '#6f6f78', 5, r);
    var pts = [[8, 2], [13, 8], [8, 13], [3, 8]];
    g.fillStyle = color;
    g.beginPath(); g.moveTo(x + pts[0][0], y + pts[0][1]);
    for (var i = 1; i < pts.length; i++) g.lineTo(x + pts[i][0], y + pts[i][1]);
    g.closePath(); g.fill();
    g.fillStyle = shade(color, 45);
    g.fillRect(x + 6, y + 5, 2, 2);
    g.fillStyle = shade(color, -40);
    g.fillRect(x + 8, y + 9, 2, 2);
  }

  function paintOre(g, x, y, r, color) {
    paintStone(g, x, y, r);
    for (var i = 0; i < 5; i++) {
      var ox = 2 + Math.floor(r() * 11), oy = 2 + Math.floor(r() * 11);
      g.fillStyle = color;
      g.fillRect(x + ox, y + oy, 3, 2);
      g.fillStyle = shade(color, 30);
      g.fillRect(x + ox, y + oy, 1, 1);
    }
  }

  function paintLeaves(g, x, y, r) {
    noise(g, x, y, '#3f8a2c', 10, r);
    /* punchy leaf clusters with visible gaps (looks like holes from a distance) */
    for (var i = 0; i < 30; i++) {
      g.fillStyle = r() < 0.5 ? '#2f6d20' : '#54a838';
      g.fillRect(x + Math.floor(r() * TILE), y + Math.floor(r() * TILE), 2, 2);
    }
  }

  function paintLog(g, x, y, r) {
    noise(g, x, y, '#6d4c2c', 4, r);
    for (var i = 0; i < TILE; i += 4) {
      g.fillStyle = '#543a20';
      g.fillRect(x + i, y, 1, TILE);
      g.fillStyle = '#7d5a35';
      g.fillRect(x + i + 2, y, 1, TILE);
    }
    speckle(g, x, y, '#8a6640', 8, r);
  }

  function paintLogTop(g, x, y, r) {
    noise(g, x, y, '#c19a63', 4, r);
    g.fillStyle = '#8a6b40';
    var cx = 8, cy = 8;
    for (var ring = 2; ring <= 7; ring += 2) {
      g.beginPath();
      g.arc(x + cx, y + cy, ring, 0, Math.PI * 2);
      g.strokeStyle = '#8a6b40';
      g.lineWidth = 1;
      g.stroke();
    }
  }

  function paintSand(g, x, y, r) {
    noise(g, x, y, '#e4d6a1', 5, r);
    speckle(g, x, y, '#d4c28b', 18, r);
  }

  function paintSlime(g, x, y, r) {
    g.fillStyle = 'rgba(120,220,90,0.75)';
    g.fillRect(x, y, TILE, TILE);
    for (var i = 0; i < 24; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(160,255,140,0.9)' : 'rgba(80,170,60,0.9)';
      g.fillRect(x + Math.floor(r() * TILE), y + Math.floor(r() * TILE), 3, 2);
    }
    g.strokeStyle = 'rgba(60,120,40,0.9)';
    g.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
  }

  function paintLadder(g, x, y, r) {
    g.clearRect(x, y, TILE, TILE);
    g.fillStyle = '#a8814f';
    g.fillRect(x + 2, y, 2, TILE);
    g.fillRect(x + 12, y, 2, TILE);
    for (var i = 2; i < TILE; i += 4) {
      g.fillStyle = '#c39a63';
      g.fillRect(x + 2, y + i, 12, 2);
    }
  }

  function paintTnt(g, x, y, r) {
    for (var j = 0; j < TILE; j++) {
      for (var i = 0; i < TILE; i++) {
        var band = j > 5 && j < 11;
        g.fillStyle = band ? '#e8e8e8' : shade('#c5372a', Math.floor(r() * 10) - 5);
        g.fillRect(x + i, y + j, 1, 1);
      }
    }
    drawText(g, 'TNT', x + 1, y + 6, '#26262b');
  }

  function paintCheckpoint(g, x, y, r, n) {
    noise(g, x, y, '#1f8f8a', 6, r);
    g.fillStyle = 'rgba(10,60,60,0.35)';
    g.fillRect(x, y + 13, TILE, 3);
    var label = String(n);
    drawText(g, label, x + Math.floor((TILE - label.length * 4) / 2), y + 5, '#eaffff');
  }

  /* ---------------------------------------------------------------- registry */

  /* name -> painter(g, x, y, rand).  Variants (top/side/bottom) share a tile. */
  var PAINTERS = {
    grass: [paintGrassTop, paintGrassSide, paintDirt],
    dirt: [paintDirt, paintDirt, paintDirt],
    stone: [paintStone, paintStone, paintStone],
    planks: [paintPlanks, paintPlanks, paintPlanks],
    wool_white: [paintWoolWhite, paintWoolWhite, paintWoolWhite],
    wool_red: [paintWoolRed, paintWoolRed, paintWoolRed],
    wool_blue: [paintWoolBlue, paintWoolBlue, paintWoolBlue],
    wool_green: [paintWoolGreen, paintWoolGreen, paintWoolGreen],
    wool_yellow: [paintWoolYellow, paintWoolYellow, paintWoolYellow],
    obsidian: [paintObsidian, paintObsidian, paintObsidian],
    endstone: [paintEndstone, paintEndstone, paintEndstone],
    bricks: [paintBricks, paintBricks, paintBricks],
    glass: [paintGlass, paintGlass, paintGlass],
    leaves: [paintLeaves, paintLeaves, paintLeaves],
    log: [paintLogTop, paintLog, paintLogTop],
    sand: [paintSand, paintSand, paintSand],
    slime: [paintSlime, paintSlime, paintSlime],
    ladder: [paintLadder, paintLadder, paintLadder],
    tnt: [paintTnt, paintTnt, paintTnt],
    emerald: [paintEmerald, paintEmerald, paintEmerald],
    diamond: [paintDiamond, paintDiamond, paintDiamond],
    iron_ore: [paintIronOre, paintIronOre, paintIronOre],
    gold_ore: [paintGoldOre, paintGoldOre, paintGoldOre],
    bed_red: [paintBedTopRed, paintBedSideRed, paintBedSideRed],
    bed_blue: [paintBedTopBlue, paintBedSideBlue, paintBedSideBlue],
    bed_green: [paintBedTopGreen, paintBedSideGreen, paintBedSideGreen],
    bed_yellow: [paintBedTopYellow, paintBedSideYellow, paintBedSideYellow]
  };

  function makeWool(color) {
    return function (g, x, y, r) { paintWool(g, x, y, r, color); };
  }
  function makeBed(color) {
    return {
      top: function (g, x, y, r) { paintBedTop(g, x, y, r, color); },
      side: function (g, x, y, r) { paintBedSide(g, x, y, r, color); }
    };
  }
  function makeGem(color) { return function (g, x, y, r) { paintGem(g, x, y, r, color); }; }
  function makeOre(color) { return function (g, x, y, r) { paintOre(g, x, y, r, color); }; }

  function paintWoolWhite(g, x, y, r) { paintWool(g, x, y, r, '#e9e9ea'); }
  function paintWoolRed(g, x, y, r) { paintWool(g, x, y, r, '#c8453f'); }
  function paintWoolBlue(g, x, y, r) { paintWool(g, x, y, r, '#3d63c9'); }
  function paintWoolGreen(g, x, y, r) { paintWool(g, x, y, r, '#3f9c4f'); }
  function paintWoolYellow(g, x, y, r) { paintWool(g, x, y, r, '#d8b532'); }
  function paintEmerald(g, x, y, r) { paintGem(g, x, y, r, '#2fbf74'); }
  function paintDiamond(g, x, y, r) { paintGem(g, x, y, r, '#4fd8e4'); }
  function paintIronOre(g, x, y, r) { paintOre(g, x, y, r, '#d3c6b2'); }
  function paintGoldOre(g, x, y, r) { paintOre(g, x, y, r, '#e8c74a'); }
  function paintBedTopRed(g, x, y, r) { paintBedTop(g, x, y, r, '#c8453f'); }
  function paintBedTopBlue(g, x, y, r) { paintBedTop(g, x, y, r, '#3d63c9'); }
  function paintBedTopGreen(g, x, y, r) { paintBedTop(g, x, y, r, '#3f9c4f'); }
  function paintBedTopYellow(g, x, y, r) { paintBedTop(g, x, y, r, '#d8b532'); }
  function paintBedSideRed(g, x, y, r) { paintBedSide(g, x, y, r, '#c8453f'); }
  function paintBedSideBlue(g, x, y, r) { paintBedSide(g, x, y, r, '#3d63c9'); }
  function paintBedSideGreen(g, x, y, r) { paintBedSide(g, x, y, r, '#3f9c4f'); }
  function paintBedSideYellow(g, x, y, r) { paintBedSide(g, x, y, r, '#d8b532'); }

  var T = {
    cols: COLS,
    tile: TILE,
    names: Object.keys(PAINTERS),
    tiles: {},        // name -> {top:n, side:n, bottom:n}
    painters: PAINTERS,
    atlas: null,
    ready: false,
    colorCache: {}
  };

  /* per-name average colour, used by CSS/UI + minimap fallbacks */
  function averageColor(name) {
    if (T.colorCache[name]) return T.colorCache[name];
    var g = ctxFor(TILE, TILE);
    var p = PAINTERS[name];
    var fn = p ? (typeof p === 'function' ? p : p[1]) : paintStone;
    fn(g, 0, 0, rng(name.length * 7919 + name.charCodeAt(0) * 31));
    var d = g.getImageData(0, 0, TILE, TILE).data;
    var r = 0, gg = 0, b = 0, n = 0;
    for (var i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 8) continue;
      r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++;
    }
    n = n || 1;
    T.colorCache[name] = rgb(r / n, gg / n, b / n);
    return T.colorCache[name];
  }

  /* Draw one tile at (x,y) of a ctx using the name's requested face. */
  function drawTile(g, name, x, y, face) {
    var p = PAINTERS[name] || PAINTERS.stone;
    var idx = face === 'top' ? 0 : face === 'bottom' ? 2 : 1;
    var fn;
    if (typeof p === 'function') fn = p;
    else if (p.length) fn = p[idx] || p[1];
    else if (face === 'top') fn = p.top || p.side;
    else if (face === 'bottom') fn = p.bottom || p.side;
    else fn = p.side || p.top;
    var r = rng((name.length * 2654435761 + name.charCodeAt(0) * 40503 + (face || 's').charCodeAt(0) * 97) >>> 0);
    fn(g, x, y, r);
  }

  /* Build the atlas: rows of 16 tiles, 3 variants per block stacked. */
  T.init = function () {
    if (T.ready) return T;
    var faces = ['top', 'side', 'bottom'];
    var idx = 0;
    var order = T.names;
    var rows = Math.ceil((order.length * 3) / COLS);
    var g = ctxFor(COLS * TILE, rows * TILE);

    order.forEach(function (name) {
      T.tiles[name] = {};
      faces.forEach(function (face) {
        var n = idx++;
        T.tiles[name][face] = n;
        drawTile(g, name, (n % COLS) * TILE, Math.floor(n / COLS) * TILE, face);
      });
    });

    var tex = new THREE.CanvasTexture(g.canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.flipY = false;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    T.atlas = tex;
    T.atlasCanvas = g.canvas;
    T.rows = rows;
    T.ready = true;

    /* numbered checkpoint tiles are generated on demand (1..50) */
    T.checkpointTiles = {};
    for (var i = 1; i <= 50; i++) T.checkpointTiles[i] = T.makeNumberTile(i);
    return T;
  };

  /* Extra single 16x16 tiles, appended into their own canvas textures. */
  T.makeNumberTile = function (n) {
    var g = ctxFor(TILE, TILE);
    paintCheckpoint(g, 0, 0, rng(n * 7919), n);
    var tex = new THREE.CanvasTexture(g.canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.flipY = false;
    tex.needsUpdate = true;
    return tex;
  };

  /* uv rect for a name+face, in atlas space (flipY false => v from top) */
  T.uv = function (name, face) {
    var set = T.tiles[name] || T.tiles.stone;
    var n = set[face == null ? 'side' : face];
    var cols = COLS, rows = T.rows;
    var u0 = (n % cols) / cols;
    var v0 = Math.floor(n / cols) / rows;
    var du = 1 / cols, dv = 1 / rows;
    /* shrink by half a texel to stop atlas bleed on nearest sampling */
    var px = 0.002;
    return [u0 + px * du, v0 + px * dv, u0 + du - px * du, v0 + dv - px * dv];
  };

  T.tile = function (name, face) {
    var set = T.tiles[name] || T.tiles.stone;
    return set[face == null ? 'side' : face];
  };

  /* Standalone CanvasTexture for a single name/face (used by item previews) */
  T.get = function (name, face) {
    if (!T._solo) T._solo = {};
    var key = name + ':' + (face || 'side');
    if (T._solo[key]) return T._solo[key];
    var g = ctxFor(TILE, TILE);
    drawTile(g, name, 0, 0, face || 'side');
    var tex = new THREE.CanvasTexture(g.canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    T._solo[key] = tex;
    return tex;
  };

  /* data URL (cached) for <img>/hotbar/shop previews — file:// safe */
  T.icon = function (name, face) {
    T._icons = T._icons || {};
    var key = name + ':' + (face || 'side');
    if (T._icons[key]) return T._icons[key];
    var g = ctxFor(TILE * 4, TILE * 4);
    var tmp = ctxFor(TILE, TILE);
    drawTile(tmp, name, 0, 0, face || 'side');
    g.drawImage(tmp.canvas, 0, 0, TILE * 4, TILE * 4);
    T._icons[key] = g.canvas.toDataURL('image/png');
    return T._icons[key];
  };

  /* 3-face isometric block preview as a data URL, for shop cards / hotbar */
  T.icon3d = function (name) {
    T._icons = T._icons || {};
    var key = 'iso:' + name;
    if (T._icons[key]) return T._icons[key];
    var S = 16, W = S * 4;
    var g = ctxFor(W, W);
    var tmp = ctxFor(S, S);
    function face(fn, faceName, dx, dy, sx, sy) {
      tmp.clearRect(0, 0, S, S);
      drawTile(tmp, name, 0, 0, faceName);
      g.save();
      g.setTransform(sx, 0, 0, sy, dx, dy);
      g.drawImage(tmp.canvas, 0, 0);
      g.restore();
    }
    /* top */
    g.save();
    g.setTransform(1.42, 0.71, -1.42, 0.71, W * 0.5, 6);
    tmp.clearRect(0, 0, S, S);
    drawTile(tmp, name, 0, 0, 'top');
    g.drawImage(tmp.canvas, 0, 0);
    g.restore();
    /* left */
    g.save();
    g.setTransform(1.42, 0.71, 0, 1.42, W * 0.5 - 22.7, 6 + 11.4);
    tmp.clearRect(0, 0, S, S);
    drawTile(tmp, name, 0, 0, 'side');
    g.globalAlpha = 0.82;
    g.drawImage(tmp.canvas, 0, 0);
    g.restore();
    /* right */
    g.save();
    g.setTransform(1.42, -0.71, 0, 1.42, W * 0.5, 6 + 22.7);
    tmp.clearRect(0, 0, S, S);
    drawTile(tmp, name, 0, 0, 'side');
    g.globalAlpha = 0.66;
    g.drawImage(tmp.canvas, 0, 0);
    g.restore();
    g.globalAlpha = 1;
    T._icons[key] = g.canvas.toDataURL('image/png');
    return T._icons[key];
  };

  T.colorOf = averageColor;
  T.all = function () { return T.tiles; };

  BO.textures = T;
  BO.TILE = TILE;
  BO.ATLAS_COLS = COLS;
  window.BO = BO;   /* short alias for console/debug use */
})(window.BloxdOffline = window.BloxdOffline || {});
