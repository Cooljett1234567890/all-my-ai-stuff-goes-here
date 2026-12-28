/* ============================================================================
   GeoExplorer Offline — js/panorama.js
   Procedural 360° panorama engine. Pure canvas 2D, zero dependencies.

   Every location is rendered as a coherent little world around the camera:
     • sky gradient + sun/moon + stars + drifting clouds (by day phase)
     • distant horizon band (mountains, sea, dunes, fjord, city, …)
     • ground plane + fields / snow / lava / canal overlays
     • mid-distance skyline (dense, oldtown, villas, whitewash, …)
     • landmark painter keyed to scene.landmark (plus prop-driven heroes)
     • road with true perspective, correct-side lane markings & traffic side
     • poles + sagging wires, bollards, guardrail, signs in the local script
     • flora, buildings, vehicles, animals and climate clues from scene.props

   Camera: bearing (yaw, 0..360), pitch (deg, + = up), fov (deg, 30..110).
   Projection: linear cylindrical (x = centre + Δbearing · pxPerDeg).
   ========================================================================== */
window.GeoOffline = window.GeoOffline || {};

(function (G) {
  'use strict';

  var RAD = Math.PI / 180;
  var DEG = 180 / Math.PI;
  var TAU = Math.PI * 2;
  var CAM_H = 1.7;     // eye height in metres
  var ROAD_W = 4.3;    // half road width in metres

  /* ==========================================================================
     Small utilities
     ========================================================================== */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function wrapDeg(d) { d = ((d + 180) % 360 + 360) % 360 - 180; return d === -180 ? 180 : d; }
  function normDeg(d) { d = d % 360; return d < 0 ? d + 360 : d; }
  function wrapRad(r) { r = ((r + Math.PI) % TAU + TAU) % TAU - Math.PI; return r; }
  function hashStr(s) {
    var h = 2166136261; s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length) % arr.length]; }
  function hexToRgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function withAlpha(hex, a) {
    var c = hexToRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }
  function mix(c1, c2, t) {
    var a = hexToRgb(c1), b = hexToRgb(c2);
    return 'rgb(' + Math.round(lerp(a[0], b[0], t)) + ',' + Math.round(lerp(a[1], b[1], t)) + ',' + Math.round(lerp(a[2], b[2], t)) + ')';
  }
  function shade(hex, amt) {
    var c = hexToRgb(hex), f = amt < 0 ? 0 : 255, t = Math.abs(amt);
    return 'rgb(' + Math.round(lerp(c[0], f, t)) + ',' + Math.round(lerp(c[1], f, t)) + ',' + Math.round(lerp(c[2], f, t)) + ')';
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  /* Seamless periodic noise: integer frequencies of bearing (radians). */
  function pnoise(b, seed, freqs) {
    var v = 0;
    for (var i = 0; i < freqs.length; i++) {
      v += Math.sin(b * freqs[i][0] + seed * (i + 1) * 1.731 + i * 0.9) * freqs[i][1];
    }
    return v;
  }
  /* Seamless stepped noise (for distant skylines). */
  function stepNoise(b, seed, n) {
    var k = Math.floor((b / TAU + 0.5) * n);
    var h = Math.sin(k * 127.1 + seed * 311.7) * 43758.5453;
    return h - Math.floor(h);
  }

  /* ==========================================================================
     Palettes
     ========================================================================== */
  var SKY = {
    day: {
      top: '#2a78d4', mid: '#68b0ec', low: '#c6e4fa', haze: '#dbe9f5',
      sun: '#fff6d8', sunGlow: 'rgba(255,244,200,0.55)', cloud: 'rgba(255,255,255,0.88)',
      cloudShade: 'rgba(186,204,228,0.65)', stars: 0, sunElev: 42, sunVis: 1,
      water: ['#9cc8ee', '#4f8fc8', '#2f6aa8']
    },
    clear: {
      top: '#1c6ad4', mid: '#55a4ee', low: '#b8e0fb', haze: '#d6e9f8',
      sun: '#fffbe8', sunGlow: 'rgba(255,250,220,0.6)', cloud: 'rgba(255,255,255,0.92)',
      cloudShade: 'rgba(196,214,236,0.62)', stars: 0, sunElev: 50, sunVis: 1,
      water: ['#8cc4f0', '#3f86c8', '#2a62a4']
    },
    crisp: {
      top: '#1658c4', mid: '#4a96e4', low: '#b4daf8', haze: '#cfe4f5',
      sun: '#fffdf0', sunGlow: 'rgba(255,252,230,0.55)', cloud: 'rgba(255,255,255,0.86)',
      cloudShade: 'rgba(190,210,236,0.6)', stars: 0, sunElev: 38, sunVis: 1,
      water: ['#8cc0ec', '#3a7cc0', '#285a9a']
    },
    hazy: {
      top: '#7f9cc0', mid: '#b3c6d8', low: '#e6dfd0', haze: '#e8dfcc',
      sun: '#fff0cc', sunGlow: 'rgba(255,236,190,0.5)', cloud: 'rgba(255,250,240,0.55)',
      cloudShade: 'rgba(200,195,185,0.4)', stars: 0, sunElev: 36, sunVis: 0.75,
      water: ['#d8d2c0', '#8fa8b8', '#6a8a9a']
    },
    overcast: {
      top: '#586274', mid: '#8590a0', low: '#bcc4ce', haze: '#c2c9d2',
      sun: '#e8ecf0', sunGlow: 'rgba(230,235,240,0.25)', cloud: 'rgba(208,215,225,0.72)',
      cloudShade: 'rgba(116,126,142,0.55)', stars: 0, sunElev: 30, sunVis: 0,
      water: ['#b8c2cc', '#7a8a9a', '#5a6a7a']
    },
    dusk: {
      top: '#1a1846', mid: '#5a3a78', low: '#e07a6a', haze: '#e89a78',
      sun: '#ffd28a', sunGlow: 'rgba(255,170,100,0.65)', cloud: 'rgba(255,190,160,0.6)',
      cloudShade: 'rgba(90,60,110,0.55)', stars: 0.5, sunElev: 5, sunVis: 1,
      water: ['#f0a070', '#8a5a8a', '#3a3a6a']
    },
    dawn: {
      top: '#283270', mid: '#8a5a8a', low: '#f0a878', haze: '#f3b88a',
      sun: '#ffe0a8', sunGlow: 'rgba(255,190,130,0.65)', cloud: 'rgba(255,210,180,0.65)',
      cloudShade: 'rgba(100,80,130,0.5)', stars: 0.3, sunElev: 6, sunVis: 1,
      water: ['#f5b888', '#9a6a8a', '#3a3a70']
    },
    autumn: {
      top: '#3a78c0', mid: '#8fb8dc', low: '#f0d8a8', haze: '#ecd9b4',
      sun: '#fff2cc', sunGlow: 'rgba(255,236,190,0.5)', cloud: 'rgba(255,250,240,0.8)',
      cloudShade: 'rgba(200,195,190,0.55)', stars: 0, sunElev: 32, sunVis: 1,
      water: ['#c8d8e0', '#6a9ab8', '#3f6f98']
    },
    night: {
      top: '#050818', mid: '#0e1638', low: '#242a58', haze: '#2a2c5a',
      sun: '#e8ecff', sunGlow: 'rgba(200,215,255,0.35)', cloud: 'rgba(80,90,140,0.4)',
      cloudShade: 'rgba(20,25,60,0.5)', stars: 1, sunElev: 38, sunVis: 1, moon: true,
      water: ['#3a4a8a', '#1a2550', '#0c1230']
    }
  };

  var GROUND_PALETTES = {
    _default: ['#7a9a5a', '#5f8a44', '#3f6a30'],
    desert: ['#e2c07e', '#d2a862', '#b88a48'],
    dunes: ['#e6c684', '#d4aa64', '#b88a48'],
    savanna: ['#c8b060', '#b09448', '#8a7034'],
    steppe: ['#b8a860', '#9a8a48', '#7a6a36'],
    outback: ['#c07a4a', '#a85f38', '#8a4a2c'],
    alpine: ['#a8b89a', '#7a9a6a', '#557a4a'],
    tundra: ['#c8d0c0', '#9aaa90', '#7a8a70'],
    snow: ['#e8eef4', '#cfdae4', '#b0c0ce'],
    tropical: ['#6aa84a', '#4f8f3a', '#3a702c'],
    rainforest: ['#4f8a3a', '#3a702c', '#2a5620'],
    pampas: ['#a8b86a', '#8aa050', '#6a8040'],
    farmland: ['#9ab05a', '#7f9a48', '#5f7a38'],
    moor: ['#8a8a5a', '#6f7a48', '#55603a'],
    fynbos: ['#8a9a5a', '#6f8a48', '#55703a'],
    highland: ['#9aa86a', '#7a8a50', '#5a6a3a'],
    oceanic: ['#7aa85a', '#5f8f44', '#447030'],
    plains: ['#a8b060', '#8a9a4a', '#6a7a38'],
    hills: ['#8aa05a', '#6f8a44', '#557030'],
    'coastal-desert': ['#d8c08a', '#c0a468', '#a08850'],
    'dry-forest': ['#b09a5a', '#948044', '#786634'],
    'arid-mountain': ['#c09a6a', '#a8804f', '#8a663c'],
    mediterranean: ['#a8a85a', '#8a9048', '#6a7038'],
    monsoon: ['#6aa050', '#4f8a3c', '#3a702c'],
    delta: ['#6a9a50', '#4f8a3c', '#3a702c'],
    scrub: ['#b09a5a', '#948044', '#786634'],
    'temperate-rainforest': ['#5a8a44', '#447034', '#305626'],
    fjord: ['#7a9a6a', '#5f8a54', '#44703e'],
    boreal: ['#7a9a6a', '#5f8a54', '#44703e'],
    prairie: ['#c0b060', '#a89848', '#8a7a38'],
    forest: ['#6a9a4a', '#4f8a3a', '#3a702c'],
    temperate: ['#7aa05a', '#5f8a44', '#447030'],
    lava: ['#4a4440', '#3a3532', '#2a2624']
  };

  /* ==========================================================================
     SKY
     ========================================================================== */
  function drawSky(env) {
    var ctx = env.ctx, W = env.W, H = env.H, hy = env.hy, pal = env.pal;
    var y0 = hy - H * 0.62, y1 = Math.max(hy, 1);
    var g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, pal.top);
    g.addColorStop(0.52, pal.mid);
    g.addColorStop(0.86, pal.low);
    g.addColorStop(1, pal.haze);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Stars (night / twilight)
    if (pal.stars > 0) {
      var stars = env.s.stars;
      ctx.save();
      for (var i = 0; i < stars.length; i++) {
        var st = stars[i];
        var x = env.sx(st.bearing);
        var y = hy - st.elev * env.ppd;
        if (x < -4 || x > W + 4 || y < -4 || y > hy - 6) continue;
        var tw = 0.55 + 0.45 * Math.sin(env.t * (0.8 + st.tw) + st.ph);
        ctx.globalAlpha = pal.stars * tw * st.a;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, st.r, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    // Sun / moon
    if (pal.sunVis > 0) {
      var sx = env.sx(env.s.sunBearing);
      var sy = hy - pal.sunElev * env.ppd;
      if (sx > -220 && sx < W + 220) {
        var glowR = pal.moon ? 90 : 150;
        var rg = ctx.createRadialGradient(sx, sy, 2, sx, sy, glowR);
        rg.addColorStop(0, pal.sunGlow);
        rg.addColorStop(0.35, pal.sunGlow.replace(/[\d.]+\)$/, '0.22)'));
        rg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(sx, sy, glowR, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = pal.sunVis;
        ctx.fillStyle = pal.sun;
        ctx.beginPath();
        ctx.arc(sx, sy, pal.moon ? 15 : 21, 0, TAU);
        ctx.fill();
        if (pal.moon) {
          ctx.fillStyle = 'rgba(160,175,215,0.5)';
          ctx.beginPath(); ctx.arc(sx - 5, sy - 3, 3.4, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(sx + 4, sy + 4, 2.6, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(sx + 5, sy - 6, 1.8, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    // Clouds
    var clouds = env.s.clouds;
    for (var c = 0; c < clouds.length; c++) {
      var cl = clouds[c];
      var cx = env.sx(cl.bearing + env.t * cl.speed);
      var cy = hy - cl.elev * env.ppd;
      var s = cl.scale * env.ppd * 0.5;
      if (cx < -s * 2.4 || cx > W + s * 2.4 || cy > hy + 30) continue;
      var puffs = cl.puffs, j;
      ctx.fillStyle = pal.cloudShade;
      for (j = 0; j < puffs.length; j++) {
        var p = puffs[j];
        ctx.beginPath();
        ctx.ellipse(cx + p[0] * s, cy + p[1] * s + s * 0.07, p[2] * s, p[3] * s, 0, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = pal.cloud;
      for (j = 0; j < puffs.length; j++) {
        var q = puffs[j];
        ctx.beginPath();
        ctx.ellipse(cx + q[0] * s, cy + q[1] * s, q[2] * s, q[3] * s, 0, 0, TAU);
        ctx.fill();
      }
    }
  }

  /* ==========================================================================
     HORIZON
     ========================================================================== */
  function drawRidge(env, o) {
    var ctx = env.ctx, W = env.W, ppd = env.ppd;
    var hy = env.hyAt(o.vp == null ? 1 : o.vp);
    var sway = o.sway ? Math.sin(env.cam * RAD) * o.sway : 0;
    var step = 6;
    var pts = [], maxH = 0;
    for (var x = -30; x <= W + 30; x += step) {
      var b = (env.cam + (x - W / 2 - sway) / ppd) * RAD;
      var h = o.fn(b);
      if (h > maxH) maxH = h;
      pts.push([x, hy - h * ppd]);
    }
    var drop = (o.drop == null ? 1.2 : o.drop) * ppd;
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    ctx.beginPath();
    ctx.moveTo(-30, hy + drop);
    for (var i = 0; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.lineTo(W + 30, hy + drop);
    ctx.closePath();
    if (o.grad) {
      var g = ctx.createLinearGradient(0, hy - maxH * ppd, 0, hy + drop);
      g.addColorStop(0, o.grad[0]);
      g.addColorStop(1, o.grad[1]);
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = o.color;
    }
    ctx.fill();
    ctx.restore();
    return maxH;
  }

  function drawWater(env, o) {
    var ctx = env.ctx, W = env.W, ppd = env.ppd;
    var hy = env.hyAt(o.vp == null ? 0.97 : o.vp);
    var bandPx = o.band * ppd;
    var wc = env.pal.water;
    var top = o.top || wc[0], mid = o.mid || wc[1], bot = o.bottom || wc[2];
    var g = ctx.createLinearGradient(0, hy, 0, hy + bandPx);
    g.addColorStop(0, top);
    g.addColorStop(0.3, mid);
    g.addColorStop(1, bot);
    ctx.fillStyle = g;
    ctx.fillRect(0, hy - 0.5, W, bandPx + 1);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(0, hy - 0.6, W, 1.3);

    // shimmer lines
    var seed = env.s.seed;
    ctx.save();
    ctx.lineWidth = 1;
    for (var i = 0; i < 30; i++) {
      var r = mulberry32(seed + i * 97 + 11);
      var bearing = r() * 360;
      var depth = 0.12 + r() * 0.82;
      var y = hy + depth * bandPx;
      var x = env.sx(bearing + Math.sin(env.t * 0.22 + i) * 0.5);
      var len = (0.35 + r() * 1.5) * ppd * (0.25 + depth);
      if (x < -len || x > W + len) continue;
      ctx.globalAlpha = 0.18 + 0.2 * (0.5 + 0.5 * Math.sin(env.t * 1.1 + i * 1.7));
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x - len, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }
    ctx.restore();

    // sun / moon glitter
    if (o.glitter && env.pal.sunVis > 0) {
      var sx = env.sx(env.s.sunBearing);
      if (sx > -90 && sx < W + 90) {
        ctx.save();
        for (var k = 0; k < 16; k++) {
          var yy = hy + 2 + k * (bandPx / 17);
          var ww = (8 + k * 3.2) * (0.72 + 0.28 * Math.sin(env.t * 2 + k));
          ctx.fillStyle = withAlpha(env.pal.sun, Math.max(0.05, 0.4 - k * 0.022));
          ctx.fillRect(sx - ww / 2 + Math.sin(env.t * 1.4 + k) * 4, yy, ww, 1.7);
        }
        ctx.restore();
      }
    }

    if (o.islands) {
      drawRidge(env, {
        fn: function (b) {
          var v = Math.sin(b * 2 + seed) * Math.sin(b * 5 + seed * 0.37);
          return Math.max(0, v - 0.42) * 6.5;
        },
        color: mix(env.haze, '#4a6a6a', 0.62), drop: 0.05, vp: 0.97
      });
    }
  }

  function drawPalmSilhouette(ctx, x, baseY, h, col) {
    ctx.save();
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = Math.max(1, h * 0.08);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + h * 0.1, baseY - h * 0.5, x + h * 0.05, baseY - h);
    ctx.stroke();
    for (var i = 0; i < 6; i++) {
      var a = -Math.PI * 0.95 + i * Math.PI * 0.19;
      ctx.beginPath();
      ctx.moveTo(x + h * 0.05, baseY - h);
      ctx.quadraticCurveTo(x + h * 0.05 + Math.cos(a) * h * 0.35, baseY - h + Math.sin(a) * h * 0.35 - h * 0.1,
        x + h * 0.05 + Math.cos(a) * h * 0.6, baseY - h + Math.sin(a) * h * 0.3 + h * 0.12);
      ctx.lineWidth = Math.max(1, h * 0.06);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawAcaciaSilhouette(ctx, x, baseY, h, col) {
    ctx.save();
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(1, h * 0.07);
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x - h * 0.04, baseY - h * 0.55);
    ctx.moveTo(x - h * 0.04, baseY - h * 0.5);
    ctx.lineTo(x - h * 0.28, baseY - h * 0.82);
    ctx.moveTo(x - h * 0.04, baseY - h * 0.5);
    ctx.lineTo(x + h * 0.24, baseY - h * 0.84);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, baseY - h * 0.88, h * 0.52, h * 0.14, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  var HORIZONS = {
    flat: function (env) {
      var seed = env.s.seed, haze = env.haze, ppd = env.ppd, ctx = env.ctx, W = env.W;
      var hy = env.hyAt(0.96);
      // field strips
      var cols = ['#8aa050', '#c8b45a', '#6f8a44', '#b09a4a', '#7f9a50'];
      for (var i = 0; i < 5; i++) {
        ctx.fillStyle = withAlpha(cols[i % cols.length], 0.5);
        ctx.fillRect(0, hy + (0.15 + i * 0.28) * ppd, W, 0.3 * ppd + 1);
      }
      drawRidge(env, { fn: function (b) { return 0.75 + pnoise(b, seed, [[2, 0.35], [5, 0.25], [11, 0.15]]); }, color: mix(haze, '#6f8a5a', 0.55), drop: 0.5, vp: 0.96 });
      drawRidge(env, { fn: function (b) { return 0.32 + pnoise(b, seed + 3, [[3, 0.2], [8, 0.15], [17, 0.1]]); }, color: mix(haze, '#55703e', 0.72), drop: 0.35, vp: 0.96 });
    },

    hills: function (env) {
      var seed = env.s.seed, haze = env.haze;
      drawRidge(env, {
        fn: function (b) { return 3.8 + pnoise(b, seed, [[2, 1.7], [3, 1.1], [5, 0.6], [8, 0.35]]); },
        color: mix(haze, '#6a8a5a', 0.5), drop: 1.2, vp: 0.95, sway: 6
      });
      drawRidge(env, {
        fn: function (b) { return 2.1 + pnoise(b, seed + 5, [[3, 1.3], [4, 0.8], [7, 0.5]]); },
        color: mix(haze, '#4f7040', 0.76), drop: 1.0, vp: 0.96, sway: 3
      });
    },

    mountains: function (env) {
      var seed = env.s.seed, haze = env.haze;
      var biome = env.loc.biome || '';
      var cold = /alpine|tundra|fjord|boreal|glacier/.test(biome) || env.scene.sky === 'crisp';
      drawRidge(env, {
        fn: function (b) { return 8.5 + pnoise(b, seed, [[2, 2.6], [3, 2.0], [5, 1.6], [8, 1.2], [13, 0.8], [21, 0.45]]); },
        grad: cold ? ['#f4f8fc', mix(haze, '#7a8aa8', 0.5)] : [mix(haze, '#8a9ab8', 0.35), mix(haze, '#6a7a9a', 0.55)],
        drop: 1.4, vp: 0.93, sway: 9
      });
      drawRidge(env, {
        fn: function (b) { return 5.6 + pnoise(b, seed + 7, [[2, 1.8], [4, 1.4], [7, 1.0], [11, 0.6]]); },
        grad: cold ? [mix(haze, '#c8d6e4', 0.45), mix(haze, '#5a6f8a', 0.65)] : [mix(haze, '#6a7f9a', 0.55), mix(haze, '#55688a', 0.7)],
        drop: 1.2, vp: 0.94, sway: 6
      });
      drawRidge(env, {
        fn: function (b) { return 3.1 + pnoise(b, seed + 13, [[3, 1.2], [5, 0.9], [9, 0.6]]); },
        color: mix(haze, '#465a6a', 0.82), drop: 1.0, vp: 0.95, sway: 3
      });
    },

    sea: function (env) {
      drawWater(env, { band: 5.6, islands: true, glitter: true, vp: 0.96 });
    },

    lake: function (env) {
      var seed = env.s.seed, haze = env.haze;
      drawRidge(env, {
        fn: function (b) { return 2.6 + pnoise(b, seed, [[2, 1.2], [4, 0.8], [7, 0.45]]); },
        color: mix(haze, '#5a7a6a', 0.6), drop: 0.4, vp: 0.95
      });
      drawWater(env, { band: 3.4, glitter: true, vp: 0.96 });
    },

    river: function (env) {
      var seed = env.s.seed, haze = env.haze, ctx = env.ctx, ppd = env.ppd, W = env.W;
      drawRidge(env, {
        fn: function (b) { return 1.6 + 3.4 * stepNoise(b, seed, 70) * (0.4 + 0.6 * stepNoise(b, seed + 2, 19)); },
        color: mix(haze, '#5a6a8a', 0.5), drop: 0.4, vp: 0.95
      });
      drawWater(env, { band: 3.6, glitter: true, vp: 0.96 });
      // far bank trees
      var hy = env.hyAt(0.96);
      for (var i = 0; i < 14; i++) {
        var r = mulberry32(seed + i * 31);
        var x = env.sx(r() * 360);
        if (x < -20 || x > W + 20) continue;
        drawPalmSilhouette(ctx, x, hy, (0.5 + r() * 0.5) * ppd, mix(haze, '#3f5a4a', 0.7));
      }
    },

    lagoon: function (env) {
      var seed = env.s.seed, haze = env.haze, ctx = env.ctx, ppd = env.ppd, W = env.W;
      drawRidge(env, {
        fn: function (b) { return 1.2 + pnoise(b, seed, [[3, 0.6], [7, 0.35]]); },
        color: mix(haze, '#4f7a5a', 0.65), drop: 0.3, vp: 0.95
      });
      drawWater(env, { band: 4.2, glitter: true, vp: 0.96 });
      var hy = env.hyAt(0.96);
      for (var i = 0; i < 12; i++) {
        var r = mulberry32(seed + i * 53 + 7);
        var x = env.sx(r() * 360);
        if (x < -20 || x > W + 20) continue;
        drawPalmSilhouette(ctx, x, hy, (0.7 + r() * 0.7) * ppd, mix(haze, '#3a5a44', 0.72));
      }
    },

    harbour: function (env) {
      var seed = env.s.seed, haze = env.haze, ctx = env.ctx, ppd = env.ppd, W = env.W;
      drawRidge(env, {
        fn: function (b) { return 2.2 + pnoise(b, seed, [[2, 1.1], [4, 0.7], [7, 0.4]]); },
        color: mix(haze, '#5a7a6a', 0.6), drop: 0.3, vp: 0.95
      });
      drawWater(env, { band: 5.0, glitter: true, vp: 0.96 });
      // Harbour Bridge silhouette
      var bx = env.sx(env.s.rb + 38);
      var hy = env.hyAt(0.96);
      if (bx > -260 && bx < W + 260) {
        var bw = 15 * ppd, bh = 4.6 * ppd;
        ctx.save();
        ctx.strokeStyle = mix(haze, '#3a4a5a', 0.72);
        ctx.fillStyle = mix(haze, '#3a4a5a', 0.72);
        ctx.lineWidth = Math.max(1.5, 0.35 * ppd);
        ctx.beginPath();
        ctx.moveTo(bx - bw / 2, hy);
        ctx.quadraticCurveTo(bx, hy - bh * 1.9, bx + bw / 2, hy);
        ctx.stroke();
        ctx.fillRect(bx - bw / 2, hy - 0.25 * ppd, bw, Math.max(1.5, 0.22 * ppd));
        ctx.fillRect(bx - bw * 0.28, hy - bh, Math.max(2, 0.3 * ppd), bh);
        ctx.fillRect(bx + bw * 0.28, hy - bh, Math.max(2, 0.3 * ppd), bh);
        ctx.restore();
      }
    },

    fjord: function (env) {
      var seed = env.s.seed, haze = env.haze, ctx = env.ctx, ppd = env.ppd, W = env.W;
      drawWater(env, { band: 4.6, glitter: false, vp: 0.96 });
      drawRidge(env, {
        fn: function (b) { return 7 + 9 * Math.pow(Math.abs(Math.sin(b + seed * 0.1)), 0.65) + pnoise(b, seed, [[3, 1.6], [7, 1.0], [12, 0.5]]); },
        grad: [mix(haze, '#c8d6e0', 0.35), mix(haze, '#3f5666', 0.8)],
        drop: 0.5, vp: 0.94, sway: 8
      });
      drawRidge(env, {
        fn: function (b) { return 3.5 + 5 * Math.pow(Math.abs(Math.sin(b + 1.2 + seed * 0.1)), 0.8) + pnoise(b, seed + 4, [[4, 1.0], [9, 0.6]]); },
        grad: [mix(haze, '#8aa08a', 0.4), mix(haze, '#2f4a44', 0.85)],
        drop: 0.4, vp: 0.95, sway: 4
      });
      // waterfalls
      var hy = env.hyAt(0.95);
      for (var i = 0; i < 3; i++) {
        var r = mulberry32(seed + i * 71);
        var x = env.sx(env.s.rb + 40 + i * 95 + r() * 30);
        if (x < -20 || x > W + 20) continue;
        var h = (4 + r() * 3) * ppd;
        ctx.save();
        ctx.strokeStyle = 'rgba(240,248,255,0.75)';
        ctx.lineWidth = Math.max(1.5, 0.35 * ppd);
        ctx.beginPath();
        ctx.moveTo(x, hy - h);
        ctx.quadraticCurveTo(x + 2, hy - h * 0.4, x, hy);
        ctx.stroke();
        ctx.restore();
      }
    },

    dunes: function (env) {
      var seed = env.s.seed, haze = env.haze;
      drawRidge(env, {
        fn: function (b) { return 4.6 + 1.9 * Math.sin(b * 2 + seed) + 0.8 * Math.sin(b * 5 + seed * 2); },
        grad: [mix(haze, '#f0d090', 0.45), mix(haze, '#c89858', 0.6)], drop: 1.6, vp: 0.94, sway: 8
      });
      drawRidge(env, {
        fn: function (b) { return 3.0 + 1.5 * Math.sin(b * 3 + seed * 1.3) + 0.6 * Math.sin(b * 7 + seed); },
        grad: [mix(haze, '#e8b870', 0.55), mix(haze, '#b88448', 0.72)], drop: 1.4, vp: 0.95, sway: 5
      });
      drawRidge(env, {
        fn: function (b) { return 1.7 + 1.2 * Math.sin(b * 4 + seed * 0.7) + 0.4 * Math.sin(b * 9 + seed); },
        grad: [mix(haze, '#dca860', 0.65), mix(haze, '#a8743c', 0.82)], drop: 1.2, vp: 0.96, sway: 2
      });
    },

    mesa: function (env) {
      var seed = env.s.seed, haze = env.haze;
      drawRidge(env, {
        fn: function (b) { return 1.5 + 6.2 * Math.pow(Math.max(0, Math.sin(b * 2 + seed)), 0.32) + pnoise(b, seed, [[5, 0.5], [11, 0.25]]); },
        grad: [mix(haze, '#d88a5a', 0.45), mix(haze, '#a85a3a', 0.65)], drop: 1.4, vp: 0.94, sway: 8
      });
      drawRidge(env, {
        fn: function (b) { return 1.0 + 3.8 * Math.pow(Math.max(0, Math.sin(b * 3 + seed * 1.7)), 0.4) + pnoise(b, seed + 3, [[7, 0.4]]); },
        grad: [mix(haze, '#c87a4a', 0.6), mix(haze, '#96503a', 0.78)], drop: 1.2, vp: 0.95, sway: 4
      });
    },

    forest: function (env) {
      var seed = env.s.seed, haze = env.haze;
      drawRidge(env, {
        fn: function (b) { return 2.6 + 1.3 * Math.abs(Math.sin(b * 34 + seed)) + 0.8 * Math.abs(Math.sin(b * 15 + seed * 2)) + pnoise(b, seed, [[2, 0.9], [5, 0.5]]); },
        grad: [mix(haze, '#4f7a4a', 0.5), mix(haze, '#3a5f3a', 0.7)], drop: 1.2, vp: 0.94, sway: 7
      });
      drawRidge(env, {
        fn: function (b) { return 1.6 + 1.0 * Math.abs(Math.sin(b * 42 + seed * 1.3)) + 0.6 * Math.abs(Math.sin(b * 19 + seed)) + pnoise(b, seed + 5, [[3, 0.6]]); },
        color: mix(haze, '#2f5232', 0.84), drop: 1.0, vp: 0.95, sway: 3
      });
    },

    city: function (env) {
      var seed = env.s.seed, haze = env.haze;
      drawRidge(env, {
        fn: function (b) { return 1.4 + 5.2 * stepNoise(b, seed, 96) * (0.45 + 0.55 * stepNoise(b, seed + 1, 23)); },
        grad: [mix(haze, '#7a8aa8', 0.42), mix(haze, '#5a6a8a', 0.62)], drop: 0.8, vp: 0.94, sway: 6
      });
      drawRidge(env, {
        fn: function (b) { return 0.8 + 3.0 * stepNoise(b, seed + 9, 140) * (0.5 + 0.5 * stepNoise(b, seed + 4, 31)); },
        color: mix(haze, '#4a5a7a', 0.78), drop: 0.6, vp: 0.95, sway: 3
      });
    },

    cliffs: function (env) {
      var seed = env.s.seed, haze = env.haze;
      drawRidge(env, {
        fn: function (b) { return 3.6 + 2.6 * Math.pow(Math.max(0, Math.sin(b * 2 + seed)), 0.5) + pnoise(b, seed, [[5, 0.8], [11, 0.4]]); },
        grad: [mix(haze, '#7a9a6a', 0.45), mix(haze, '#8a8a80', 0.65)], drop: 1.0, vp: 0.94, sway: 7
      });
      drawRidge(env, {
        fn: function (b) { return 1.8 + 1.8 * Math.pow(Math.max(0, Math.sin(b * 3 + seed * 1.4)), 0.6) + pnoise(b, seed + 2, [[7, 0.5]]); },
        grad: [mix(haze, '#6a8a5a', 0.6), mix(haze, '#6a6a60', 0.8)], drop: 0.8, vp: 0.95, sway: 3
      });
    },

    volcano: function (env) {
      var seed = env.s.seed, haze = env.haze, ctx = env.ctx, ppd = env.ppd, W = env.W;
      var coneB = (env.s.rb + 32) * RAD;
      drawRidge(env, {
        fn: function (b) { return 1.6 + pnoise(b, seed, [[2, 0.8], [5, 0.5], [9, 0.3]]); },
        color: mix(haze, '#4a5a5a', 0.72), drop: 1.0, vp: 0.94
      });
      drawRidge(env, {
        fn: function (b) {
          var d = wrapRad(b - coneB);
          return 1.2 + 15 * Math.exp(-Math.pow(d / 0.24, 2)) + pnoise(b, seed + 2, [[7, 0.4], [13, 0.25]]);
        },
        grad: [mix(haze, '#e8eef4', 0.35), mix(haze, '#3f4f5a', 0.78)], drop: 0.6, vp: 0.94, sway: 5
      });
      // smoke plume
      var sx = env.sx(env.s.rb + 32);
      var hy = env.hyAt(0.94);
      if (sx > -120 && sx < W + 120) {
        var topY = hy - 16.2 * ppd;
        ctx.save();
        for (var i = 0; i < 9; i++) {
          var ph = (env.t * 0.12 + i * 0.14) % 1;
          var px = sx + ph * 4.5 * ppd + Math.sin(i * 2.1 + env.t * 0.4) * 0.5 * ppd;
          var py = topY - ph * 7 * ppd;
          var rr = (0.5 + ph * 1.6) * ppd;
          ctx.fillStyle = 'rgba(190,196,204,' + (0.42 * (1 - ph)).toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(px, py, rr, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    },

    'table-mountain': function (env) {
      var seed = env.s.seed, haze = env.haze;
      drawWater(env, { band: 3.6, glitter: true, vp: 0.96 });
      drawRidge(env, {
        fn: function (b) { return 1.8 + pnoise(b, seed, [[2, 1.0], [4, 0.6], [7, 0.35]]); },
        color: mix(haze, '#5a7a6a', 0.6), drop: 0.4, vp: 0.95
      });
    },

    savanna: function (env) {
      var seed = env.s.seed, haze = env.haze, ctx = env.ctx, ppd = env.ppd, W = env.W;
      drawRidge(env, {
        fn: function (b) { return 1.4 + pnoise(b, seed, [[2, 0.6], [5, 0.35], [9, 0.2]]); },
        grad: [mix(haze, '#d8b860', 0.5), mix(haze, '#a88a40', 0.7)], drop: 1.0, vp: 0.95
      });
      var hy = env.hyAt(0.95);
      for (var i = 0; i < 9; i++) {
        var r = mulberry32(seed + i * 41 + 3);
        var x = env.sx(r() * 360);
        if (x < -40 || x > W + 40) continue;
        drawAcaciaSilhouette(ctx, x, hy + 0.2 * ppd, (1.2 + r() * 1.4) * ppd, mix(haze, '#4a4a2a', 0.72));
      }
    },

    canyon: function (env) {
      var seed = env.s.seed, haze = env.haze;
      drawRidge(env, {
        fn: function (b) { return 4.2 + 5.2 * Math.pow(Math.abs(Math.sin(b * 1.5 + seed)), 0.5) + pnoise(b, seed, [[4, 1.0], [9, 0.5]]); },
        grad: [mix(haze, '#e09a62', 0.4), mix(haze, '#a85a3a', 0.68)], drop: 1.4, vp: 0.94, sway: 8
      });
      drawRidge(env, {
        fn: function (b) { return 2.4 + 3.4 * Math.pow(Math.abs(Math.sin(b * 2 + seed * 1.4)), 0.6) + pnoise(b, seed + 3, [[5, 0.7]]); },
        grad: [mix(haze, '#c87a4a', 0.58), mix(haze, '#8a4630', 0.82)], drop: 1.2, vp: 0.95, sway: 4
      });
    },

    hoodoos: function (env) {
      var seed = env.s.seed, haze = env.haze;
      drawRidge(env, {
        fn: function (b) {
          var a = Math.pow(Math.max(0, Math.sin(b * 9 + seed)), 3);
          var c = Math.pow(Math.max(0, Math.sin(b * 17 + seed * 2.1)), 4);
          return 1.2 + 5.2 * a * (0.55 + 0.45 * Math.sin(b * 23 + seed)) + 3.2 * c;
        },
        grad: [mix(haze, '#e8cfa8', 0.4), mix(haze, '#b89068', 0.66)], drop: 1.2, vp: 0.94, sway: 7
      });
      drawRidge(env, {
        fn: function (b) { return 1.0 + 2.6 * Math.pow(Math.max(0, Math.sin(b * 13 + seed * 1.3)), 4); },
        color: mix(haze, '#a8805a', 0.78), drop: 1.0, vp: 0.95, sway: 3
      });
    },

    paddy: function (env) {
      var seed = env.s.seed, haze = env.haze, ctx = env.ctx, ppd = env.ppd, W = env.W;
      drawRidge(env, {
        fn: function (b) { return 1.6 + pnoise(b, seed, [[2, 0.7], [5, 0.4], [9, 0.2]]); },
        grad: [mix(haze, '#8ab85a', 0.5), mix(haze, '#5a8a3a', 0.7)], drop: 1.0, vp: 0.95
      });
      var hy = env.hyAt(0.95);
      for (var i = 0; i < 16; i++) {
        var r = mulberry32(seed + i * 37 + 5);
        var x = env.sx(r() * 360);
        if (x < -20 || x > W + 20) continue;
        drawPalmSilhouette(ctx, x, hy + 0.2 * ppd, (0.9 + r() * 0.9) * ppd, mix(haze, '#3a5a34', 0.72));
      }
    },

    steppe: function (env) {
      var seed = env.s.seed, haze = env.haze;
      drawRidge(env, {
        fn: function (b) { return 2.8 + pnoise(b, seed, [[2, 1.3], [4, 0.8], [7, 0.45]]); },
        grad: [mix(haze, '#c8b860', 0.45), mix(haze, '#9a8a40', 0.65)], drop: 1.2, vp: 0.94, sway: 6
      });
      drawRidge(env, {
        fn: function (b) { return 1.4 + pnoise(b, seed + 4, [[3, 0.9], [6, 0.5]]); },
        grad: [mix(haze, '#b8a850', 0.6), mix(haze, '#8a7a38', 0.78)], drop: 1.0, vp: 0.95, sway: 3
      });
    },

    terraces: function (env) {
      var seed = env.s.seed, haze = env.haze;
      var cols = ['#8ab85a', '#6fa84a', '#5a9440', '#4a8038', '#3f7032'];
      for (var i = 0; i < 5; i++) {
        (function (k) {
          drawRidge(env, {
            fn: function (b) { return (5.2 - k * 0.95) + pnoise(b, seed + k * 3, [[2, 1.0], [4, 0.6], [7, 0.3]]); },
            grad: [mix(haze, cols[k], 0.45 + k * 0.06), mix(haze, shade(cols[k], -0.25), 0.6 + k * 0.05)],
            drop: 1.0, vp: 0.94 + k * 0.004, sway: 7 - k
          });
        })(i);
      }
    },

    outback: function (env) {
      var seed = env.s.seed, haze = env.haze;
      drawRidge(env, {
        fn: function (b) { return 1.5 + pnoise(b, seed, [[2, 0.6], [5, 0.35], [9, 0.2]]); },
        grad: [mix(haze, '#d88a54', 0.45), mix(haze, '#a85a34', 0.68)], drop: 1.2, vp: 0.95
      });
      drawRidge(env, {
        fn: function (b) { return 0.6 + 0.7 * Math.abs(Math.sin(b * 28 + seed)) + 0.4 * Math.abs(Math.sin(b * 13 + seed)); },
        color: mix(haze, '#6a5a34', 0.8), drop: 0.8, vp: 0.95
      });
    }
  };

  /* ==========================================================================
     GROUND + GROUND OVERLAYS
     ========================================================================== */
  function drawGround(env) {
    var ctx = env.ctx, W = env.W, H = env.H, hy = env.hy;
    if (hy > H + 20) return;
    var top = Math.max(-10, hy);
    var biome = env.loc.biome || '';
    var hz = env.scene.horizon || 'flat';
    var pal = GROUND_PALETTES[biome] || GROUND_PALETTES[hz] || GROUND_PALETTES._default;
    var g = ctx.createLinearGradient(0, hy, 0, H);
    g.addColorStop(0, pal[0]);
    g.addColorStop(0.3, pal[1]);
    g.addColorStop(1, pal[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, top, W, H - top + 20);
    var hg = ctx.createLinearGradient(0, hy, 0, hy + 2.4 * env.ppd);
    hg.addColorStop(0, withAlpha(env.haze, 0.6));
    hg.addColorStop(1, withAlpha(env.haze, 0));
    ctx.fillStyle = hg;
    ctx.fillRect(0, hy, W, 2.4 * env.ppd);
  }

  /* Perspective rows of crops / flowers / soil, parallel to the road. */
  function fieldRows(env, o) {
    var ctx = env.ctx, W = env.W;
    var x0 = o.x0, x1 = o.x1, z0 = o.z0, z1 = o.z1;
    var dir = x1 > x0 ? 1 : -1;
    var span = Math.abs(x1 - x0);
    var n = Math.max(1, Math.floor(span / o.spacing));
    var step = span / n;
    for (var i = 0; i < n; i++) {
      var xc = x0 + dir * (i + 0.5) * step;
      var xa = xc - o.width / 2, xb = xc + o.width / 2;
      var p1 = env.place(xa, z0), p2 = env.place(xb, z0), p3 = env.place(xb, z1), p4 = env.place(xa, z1);
      var minX = Math.min(p1.x, p2.x, p3.x, p4.x), maxX = Math.max(p1.x, p2.x, p3.x, p4.x);
      if (maxX < -40 || minX > W + 40) continue;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.baseY);
      ctx.lineTo(p2.x, p2.baseY);
      ctx.lineTo(p3.x, p3.baseY);
      ctx.lineTo(p4.x, p4.baseY);
      ctx.closePath();
      ctx.fillStyle = o.colors ? o.colors[i % o.colors.length] : (i % 2 === 0 ? o.colA : o.colB);
      ctx.fill();
    }
  }

  function bothSides(env, o) {
    var a = {};
    for (var k in o) a[k] = o[k];
    a.x0 = o.inner; a.x1 = o.outer;
    fieldRows(env, a);
    a.x0 = -o.inner; a.x1 = -o.outer;
    fieldRows(env, a);
  }

  function groundEllipse(env, x, z, rx, rz, fill, stroke) {
    var ctx = env.ctx;
    var p = env.place(x, z);
    if (!env.visible(p.x, rx * p.k * 2 + 40)) return;
    ctx.save();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(p.x, p.baseY, rx * p.k, Math.max(1, rz * p.k * 0.42), 0, 0, TAU);
    ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.restore();
  }

  var GROUND_OVERLAYS = {
    wheat: function (env) {
      bothSides(env, { inner: 5.4, outer: 78, z0: 4, z1: 110, spacing: 2.3, width: 1.6, colA: '#dcbb4c', colB: '#c6a23c' });
    },
    crops: function (env) {
      bothSides(env, { inner: 5.4, outer: 70, z0: 4, z1: 95, spacing: 2.4, width: 1.6, colA: '#8fae4a', colB: '#b8b050' });
    },
    lavender: function (env) {
      bothSides(env, { inner: 5.2, outer: 58, z0: 3.5, z1: 80, spacing: 1.5, width: 0.95, colA: '#8f74d8', colB: '#6f58b8' });
    },
    tulips: function (env) {
      bothSides(env, { inner: 5.2, outer: 34, z0: 3.5, z1: 55, spacing: 1.3, width: 0.85, colors: ['#e84a5a', '#f2c230', '#e86aa0', '#f28a3a', '#c84ad0'] });
    },
    vineyards: function (env) {
      bothSides(env, { inner: 5.4, outer: 64, z0: 4, z1: 85, spacing: 2.2, width: 1.2, colA: '#6f9a44', colB: '#a89060' });
    },
    'potato-fields': function (env) {
      bothSides(env, { inner: 5.4, outer: 60, z0: 4, z1: 80, spacing: 2.0, width: 1.3, colA: '#8a9a50', colB: '#9a7a50' });
    },
    rice: function (env) {
      bothSides(env, { inner: 5.4, outer: 64, z0: 4, z1: 80, spacing: 3.2, width: 2.5, colA: '#7fbf5a', colB: '#9fd0e0' });
    },
    grass: function (env) {
      bothSides(env, { inner: 5.2, outer: 40, z0: 3, z1: 50, spacing: 3.0, width: 2.2, colA: '#7fae52', colB: '#6f9e48' });
    },
    'steppe-grass': function (env) {
      bothSides(env, { inner: 5.2, outer: 60, z0: 3, z1: 70, spacing: 2.6, width: 1.9, colA: '#c8b45a', colB: '#b09a48' });
    },
    heather: function (env) {
      bothSides(env, { inner: 5.2, outer: 48, z0: 3.5, z1: 60, spacing: 2.8, width: 2.0, colA: '#8a5a9a', colB: '#6f8a4a' });
    },
    spinifex: function (env) {
      bothSides(env, { inner: 5.2, outer: 46, z0: 3, z1: 55, spacing: 2.4, width: 1.8, colA: '#c8a850', colB: '#b08a3a' });
    },
    scrub: function (env) {
      bothSides(env, { inner: 5.2, outer: 60, z0: 3, z1: 70, spacing: 3.2, width: 2.2, colA: '#8a8a4a', colB: '#a89a5a' });
    },
    fynbos: function (env) {
      bothSides(env, { inner: 5.2, outer: 50, z0: 3.5, z1: 60, spacing: 2.6, width: 1.9, colA: '#7f9a50', colB: '#a8a860' });
    },
    snow: function (env) {
      bothSides(env, { inner: 5.0, outer: 60, z0: 3, z1: 70, spacing: 3.6, width: 2.8, colA: 'rgba(246,250,255,0.86)', colB: 'rgba(222,234,246,0.72)' });
    },
    lava: function (env) {
      bothSides(env, { inner: 5.2, outer: 58, z0: 3, z1: 65, spacing: 3.0, width: 2.6, colA: '#3a3532', colB: '#4a423c' });
      var ctx = env.ctx;
      for (var i = 0; i < 5; i++) {
        var r = mulberry32(env.s.seed + i * 17);
        var x = (r() < 0.5 ? -1 : 1) * (ROAD_W + 2 + r() * 8);
        var z = 5 + r() * 16;
        var p = env.place(x, z);
        if (!env.visible(p.x, 60)) continue;
        ctx.save();
        ctx.strokeStyle = 'rgba(255,130,40,0.85)';
        ctx.lineWidth = Math.max(1.5, 0.08 * p.k);
        ctx.shadowColor = 'rgba(255,110,20,0.9)';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(p.x - 0.9 * p.k, p.baseY);
        ctx.lineTo(p.x - 0.2 * p.k, p.baseY - 0.12 * p.k);
        ctx.lineTo(p.x + 0.3 * p.k, p.baseY + 0.06 * p.k);
        ctx.lineTo(p.x + 1.0 * p.k, p.baseY - 0.05 * p.k);
        ctx.stroke();
        ctx.restore();
      }
    },
    gravel: function (env) {
      bothSides(env, { inner: 4.6, outer: 8.2, z0: 2, z1: 60, spacing: 1.2, width: 1.0, colA: '#9a968c', colB: '#8a867c' });
    },
    mud: function (env) {
      for (var i = 0; i < 9; i++) {
        var r = mulberry32(env.s.seed + i * 29 + 3);
        var x = (r() < 0.5 ? -1 : 1) * (ROAD_W + 1.2 + r() * 4);
        var z = 4 + r() * 22;
        groundEllipse(env, x, z, 0.9 + r() * 1.2, 0.5 + r() * 0.6, 'rgba(96,76,48,0.62)', 'rgba(60,46,28,0.35)');
      }
    },
    redsoil: function (env) {
      bothSides(env, { inner: 4.6, outer: 11, z0: 2, z1: 60, spacing: 1.4, width: 1.2, colA: '#b5603a', colB: '#a04f30' });
    },
    deadvlei: function (env) {
      bothSides(env, { inner: 5.0, outer: 60, z0: 3.5, z1: 70, spacing: 4.2, width: 3.4, colA: '#e8dcc0', colB: '#d8c8a8' });
    },
    parks: function (env) {
      bothSides(env, { inner: 5.2, outer: 26, z0: 3, z1: 36, spacing: 3.0, width: 2.4, colA: '#6fae52', colB: '#5f9e48' });
    },
    promenade: function (env) {
      fieldRows(env, { x0: 5.0, x1: 11.5, z0: 2, z1: 70, spacing: 1.2, width: 1.0, colA: '#c8c0b0', colB: '#b8b0a0' });
      // railing
      var ctx = env.ctx, s = env.s;
      ctx.save();
      ctx.strokeStyle = 'rgba(240,244,250,0.85)';
      ctx.lineWidth = 1.6;
      var prev = null;
      for (var z = 3; z <= 70; z += 3) {
        var p = env.place(11.2, z);
        if (env.visible(p.x, 60)) {
          var top = p.baseY - 1.05 * p.k;
          ctx.fillStyle = 'rgba(240,244,250,0.85)';
          ctx.fillRect(p.x - Math.max(1, 0.05 * p.k), top, Math.max(2, 0.1 * p.k), 1.05 * p.k);
          if (prev) {
            ctx.beginPath();
            ctx.moveTo(prev.x, prev.top); ctx.lineTo(p.x, top);
            ctx.moveTo(prev.x, prev.top + 0.35 * prev.k); ctx.lineTo(p.x, top + 0.35 * p.k);
            ctx.stroke();
          }
          prev = { x: p.x, top: top, k: p.k };
        } else prev = null;
      }
      ctx.restore();
    },
    canal: function (env) {
      var ctx = env.ctx, W = env.W;
      // stone edge
      fieldRows(env, { x0: -8.2, x1: -7.4, z0: 2, z1: 90, spacing: 0.8, width: 0.8, colA: '#8a8478', colB: '#7a7468' });
      // water strip
      var x0 = -18, x1 = -8.2, z0 = 2, z1 = 110;
      var a = env.place(x0, z0), b = env.place(x1, z0), c = env.place(x1, z1), d = env.place(x0, z1);
      var minX = Math.min(a.x, b.x, c.x, d.x), maxX = Math.max(a.x, b.x, c.x, d.x);
      if (maxX > -40 && minX < W + 40) {
        var g = ctx.createLinearGradient(0, Math.min(a.baseY, d.baseY), 0, Math.max(a.baseY, b.baseY));
        g.addColorStop(0, '#8fb8d8'); g.addColorStop(0.4, '#4a7fa8'); g.addColorStop(1, '#2f5a80');
        ctx.beginPath();
        ctx.moveTo(a.x, a.baseY); ctx.lineTo(b.x, b.baseY); ctx.lineTo(c.x, c.baseY); ctx.lineTo(d.x, d.baseY);
        ctx.closePath(); ctx.fillStyle = g; ctx.fill();
        // shimmer
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1.2;
        for (var i = 0; i < 10; i++) {
          var z = 4 + i * 6;
          var p1 = env.place(-14 + Math.sin(env.t * 0.6 + i) * 1.2, z);
          var p2 = env.place(-11 + Math.sin(env.t * 0.6 + i) * 1.2, z);
          if (!env.visible(p1.x, 40)) continue;
          ctx.beginPath(); ctx.moveTo(p1.x, p1.baseY); ctx.lineTo(p2.x, p2.baseY); ctx.stroke();
        }
        ctx.restore();
      }
    },
    loch: function (env) {
      var ctx = env.ctx;
      var b = env.s.rb + 68;
      var cx = Math.sin(b * RAD) * 150, cz = Math.cos(b * RAD) * 150;
      var p = env.place(cx, cz);
      if (!env.visible(p.x, 400)) return;
      ctx.save();
      var g = ctx.createLinearGradient(0, p.baseY - 6 * p.k, 0, p.baseY + 6 * p.k);
      g.addColorStop(0, '#9cc0dc'); g.addColorStop(1, '#3f6f98');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(p.x, p.baseY, 46 * p.k, 5.2 * p.k, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.2;
      for (var i = 0; i < 5; i++) {
        var yy = p.baseY - 2 * p.k + i * 1.1 * p.k;
        ctx.beginPath();
        ctx.moveTo(p.x - (14 - i * 2) * p.k, yy);
        ctx.lineTo(p.x + (10 - i * 1.5) * p.k, yy);
        ctx.stroke();
      }
      ctx.restore();
    },
    terraces: function (env) {
      bothSides(env, { inner: 5.4, outer: 60, z0: 4, z1: 80, spacing: 3.0, width: 2.4, colA: '#7fae52', colB: '#5f9a44' });
    },
    switchbacks: function (env) {
      var ctx = env.ctx, ppd = env.ppd;
      var cx = env.sx(env.s.rb + 62);
      if (cx < -300 || cx > env.W + 300) return;
      var hy = env.hyAt(0.94);
      ctx.save();
      ctx.strokeStyle = 'rgba(210,206,196,0.85)';
      ctx.lineWidth = Math.max(1.5, 0.22 * ppd);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      var w = 9 * ppd, h = 4.6 * ppd, n = 5;
      for (var i = 0; i <= n; i++) {
        var y = hy - 1.2 * ppd - (i / n) * h;
        var x = cx + (i % 2 === 0 ? -w / 2 : w / 2) * (1 - i * 0.08);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }
  };

  function drawGroundOverlays(env) {
    var props = env.scene.props || [];
    for (var i = 0; i < props.length; i++) {
      var fn = GROUND_OVERLAYS[props[i]];
      if (fn) fn(env);
    }
  }

  /* ==========================================================================
     BUILDINGS + SKYLINE
     ========================================================================== */
  function drawHouse(ctx, x, baseY, w, h, o) {
    if (w < 2 || h < 2) return;
    var left = x - w / 2, top = baseY - h;
    var wall = o.wall, roof = o.roof || '#555a66';
    ctx.fillStyle = wall;
    ctx.fillRect(left, top, w, h);
    ctx.fillStyle = 'rgba(10,10,30,0.14)';
    ctx.fillRect(left + w * 0.68, top, w * 0.32, h);
    var rt = o.roofType || 'flat';
    if (rt === 'pitched' || rt === 'gable' || rt === 'tile') {
      var rh = h * (rt === 'tile' ? 0.22 : 0.28);
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.moveTo(left - w * 0.05, top + 0.5);
      ctx.lineTo(x, top - rh);
      ctx.lineTo(left + w * 1.05, top + 0.5);
      ctx.closePath();
      ctx.fill();
      if (o.chimney) {
        ctx.fillStyle = shade(wall, -0.3);
        ctx.fillRect(left + w * 0.68, top - rh * 0.85, Math.max(1.5, w * 0.07), rh * 0.9);
      }
    } else if (rt === 'mansard') {
      var rh2 = h * 0.2;
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.moveTo(left, top + 0.5);
      ctx.lineTo(left + w * 0.07, top - rh2);
      ctx.lineTo(left + w * 0.93, top - rh2);
      ctx.lineTo(left + w, top + 0.5);
      ctx.closePath();
      ctx.fill();
      if (o.chimney) {
        ctx.fillStyle = shade(wall, -0.3);
        ctx.fillRect(left + w * 0.2, top - rh2 - h * 0.1, Math.max(1.5, w * 0.05), h * 0.12);
        ctx.fillRect(left + w * 0.72, top - rh2 - h * 0.1, Math.max(1.5, w * 0.05), h * 0.12);
      }
    } else if (rt === 'flat') {
      ctx.fillStyle = shade(wall, -0.22);
      ctx.fillRect(left - w * 0.03, top - Math.max(1.5, h * 0.045), w * 1.06, Math.max(1.5, h * 0.05));
    } else if (rt === 'dome') {
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.ellipse(x, top, w * 0.44, h * 0.34, 0, Math.PI, 0);
      ctx.fill();
    }
    if (o.glass) {
      ctx.fillStyle = 'rgba(185,220,250,0.15)';
      ctx.fillRect(left + w * 0.1, top, w * 0.16, h);
      var sd = (o.seed || 0) % 3;
      if (sd === 0) {
        ctx.fillStyle = shade(wall, -0.35);
        ctx.fillRect(x - Math.max(1, w * 0.02), top - h * 0.14, Math.max(2, w * 0.04), h * 0.14);
      } else if (sd === 1) {
        ctx.fillStyle = shade(wall, -0.22);
        ctx.fillRect(left + w * 0.2, top - h * 0.06, w * 0.26, h * 0.06);
      }
    }
    if (o.windows !== false && w > 8 && h > 8) {
      var cols = clamp(Math.round(w / (o.winW || Math.max(9, h * 0.2))), 1, 9);
      var rows = clamp(Math.round(h / (o.floorH || Math.max(11, h * 0.26))), 1, 14);
      var cw = w / cols, ch = h / rows;
      var ww = Math.min(cw * 0.46, ch * 0.5), wh = Math.min(ch * 0.5, cw * 0.62);
      var lit = o.lit || 0;
      var rng = mulberry32(o.seed || 1);
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          var wx = left + c * cw + (cw - ww) / 2;
          var wy = top + r * ch + (ch - wh) / 2;
          var isLit = rng() < lit;
          ctx.fillStyle = isLit ? (rng() < 0.25 ? '#bfe4ff' : '#ffe6a0') : (o.glass ? 'rgba(120,160,200,0.5)' : 'rgba(26,34,62,0.6)');
          ctx.fillRect(wx, wy, ww, wh);
        }
      }
    }
    if (o.awning) {
      ctx.fillStyle = o.awning;
      ctx.fillRect(left - w * 0.02, top + h * 0.62, w * 1.04, Math.max(2, h * 0.1));
    }
    if (o.door) {
      ctx.fillStyle = o.door;
      ctx.fillRect(x - w * 0.07, baseY - h * 0.22, w * 0.14, h * 0.22);
    }
    if (o.sign) {
      ctx.fillStyle = o.sign.bg;
      var sw = w * (o.sign.w || 0.6), sh = Math.max(3, h * (o.sign.h || 0.12));
      ctx.fillRect(x - sw / 2, top + h * (o.sign.y || 0.3), sw, sh);
      if (o.sign.text && sh >= 5) {
        ctx.fillStyle = o.sign.fg || '#fff';
        ctx.font = '700 ' + (sh * 0.72).toFixed(1) + 'px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(o.sign.text, x, top + h * (o.sign.y || 0.3) + sh / 2 + 0.5);
      }
    }
  }

  var SKYLINE_CFG = {
    dense: {
      count: 40, rMin: 64, rMax: 140, hMin: 16, hMax: 52, wMin: 10, wMax: 22,
      colors: ['#5b6b8c', '#6d7a94', '#4a5878', '#7c8496', '#3f4c6b', '#8a8f9c', '#55617e', '#4f5f80', '#7a6f8a', '#6a7a9a'],
      roofs: ['#3f4c6b', '#4a5878', '#55617e'], roofType: 'flat', glass: true, litChance: 0.35, winW: 5, floorH: 5
    },
    lowrise: {
      count: 34, rMin: 42, rMax: 98, hMin: 4.5, hMax: 10, wMin: 8, wMax: 16,
      colors: ['#d8c8a8', '#c8b090', '#e0d0b8', '#b8a890', '#d0b8a0', '#a8b0a0', '#d8b8a0'],
      roofs: ['#8a8478', '#7a7468', '#9a9488'], roofType: 'flat', litChance: 0.25
    },
    oldtown: {
      count: 38, rMin: 42, rMax: 90, hMin: 9, hMax: 16, wMin: 7, wMax: 12,
      colors: ['#e8d8b8', '#e3c9a0', '#d9b98a', '#f0e2c8', '#d8a88a', '#c9b8a0', '#e6cfa8', '#d8c0a8'],
      roofs: ['#5a5f6e', '#7a4a3a', '#4a4f5e', '#8a5a44', '#6a4a3a'], roofType: 'pitched', litChance: 0.3, chimney: true
    },
    colonial: {
      count: 30, rMin: 38, rMax: 82, hMin: 6, hMax: 11, wMin: 8, wMax: 14,
      colors: ['#e8c86a', '#e89a8a', '#8ac8c0', '#f0d8a8', '#d8a0b8', '#a8d0b0', '#f0e0b0'],
      roofs: ['#a85a3a', '#b86a44', '#8a4a34'], roofType: 'tile', litChance: 0.25
    },
    villas: {
      count: 22, rMin: 40, rMax: 96, hMin: 4.5, hMax: 8, wMin: 8, wMax: 13,
      colors: ['#f0e8d8', '#e8d8c0', '#f5efe2', '#e0c8a8', '#f2e4d0'],
      roofs: ['#b5533c', '#c05a3e', '#a84a36', '#b85a40'], roofType: 'tile', litChance: 0.2
    },
    whitewash: {
      count: 26, rMin: 16, rMax: 56, hMin: 3.5, hMax: 7, wMin: 5, wMax: 9,
      colors: ['#f7f5f0', '#ffffff', '#eef0f4', '#f2f0ea'],
      roofs: ['#2f6fd0', '#3a7fe0', '#2a5fc0'], roofType: 'flat', litChance: 0.15
    },
    modernist: {
      count: 14, rMin: 52, rMax: 104, hMin: 7, hMax: 15, wMin: 18, wMax: 34,
      colors: ['#eef0f2', '#e0e4e8', '#f5f6f8'], roofs: ['#d0d4d8'], roofType: 'flat', litChance: 0.2
    }
  };

  function drawSkyline(env) {
    var list = env.s.buildings;
    if (!list || !list.length) return;
    var ctx = env.ctx;
    var sky = env.scene.sky;
    var night = sky === 'night' || sky === 'dusk';
    var baseLit = night ? 0.55 : (sky === 'overcast' || sky === 'hazy' ? 0.16 : 0.06);
    var arr = [];
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      var p = env.place(b.x, b.z);
      if (!env.visible(p.x, 280)) continue;
      arr.push({ b: b, p: p });
    }
    arr.sort(function (a, c) { return c.p.dist - a.p.dist; });
    for (var k = 0; k < arr.length; k++) {
      var b2 = arr[k].b, p2 = arr[k].p;
      var wpx = b2.w * p2.k, hpx = b2.h * p2.k;
      if (wpx < 2 || hpx < 2) continue;
      var hazeT = clamp((p2.dist - 35) / 240, 0, 0.5);
      drawHouse(ctx, p2.x, p2.baseY, wpx, hpx, {
        wall: mix(b2.color, env.haze, hazeT),
        roof: mix(b2.roof, env.haze, hazeT),
        roofType: b2.roofType, chimney: b2.chimney, glass: b2.glass,
        lit: baseLit * (0.55 + b2.seed * 0.9),
        seed: Math.floor(b2.seed * 1e6),
        winW: b2.winW, floorH: b2.floorH, windows: true
      });
    }
  }

  /* ==========================================================================
     ROAD
     ========================================================================== */
  function drawRoadDir(env, dir, camOff) {
    var ctx = env.ctx, W = env.W, H = env.H, ppd = env.ppd, hy = env.hy;
    var rel = wrapDeg(dir - env.cam);
    if (Math.abs(rel) > 108) return;
    var road = env.scene.road || 'asphalt';
    var props = env.scene.props || [];
    var zNear = 1.75, zFar = 480, N = 26;
    function pt(x, z) {
      var b = dir + Math.atan2(x, z) * DEG;
      return [W / 2 + wrapDeg(b - env.cam) * ppd, hy + Math.atan(CAM_H / z) * DEG * ppd];
    }
    function quad(xa, xb, z0, z1) {
      var a = pt(xa, z0), b = pt(xb, z0), c = pt(xb, z1), d = pt(xa, z1);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]);
      ctx.closePath();
    }
    function strip(xa, xb, z0, z1, col, alpha) {
      quad(xa, xb, z0, z1);
      ctx.globalAlpha = alpha == null ? 1 : alpha;
      ctx.fillStyle = col;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    var left = -ROAD_W - camOff, right = ROAD_W - camOff;
    var cx = -camOff;
    var i, z, p;

    // shoulder
    var shCol = road === 'dirt' ? 'rgba(196,168,120,0.55)' : (road === 'cobble' ? 'rgba(110,104,92,0.6)' : 'rgba(70,64,52,0.3)');
    var shW = road === 'dirt' ? 1.5 : 0.85;
    ctx.beginPath();
    for (i = 0; i <= N; i++) { z = zNear * Math.pow(zFar / zNear, i / N); p = pt(left - shW, z); if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); }
    for (i = N; i >= 0; i--) { z = zNear * Math.pow(zFar / zNear, i / N); p = pt(right + shW, z); ctx.lineTo(p[0], p[1]); }
    ctx.closePath();
    ctx.fillStyle = shCol;
    ctx.fill();

    // road body
    ctx.beginPath();
    for (i = 0; i <= N; i++) { z = zNear * Math.pow(zFar / zNear, i / N); p = pt(left, z); if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); }
    for (i = N; i >= 0; i--) { z = zNear * Math.pow(zFar / zNear, i / N); p = pt(right, z); ctx.lineTo(p[0], p[1]); }
    ctx.closePath();
    var g = ctx.createLinearGradient(0, hy, 0, H);
    if (road === 'dirt') { g.addColorStop(0, '#c8aa7a'); g.addColorStop(0.4, '#b0905e'); g.addColorStop(1, '#96784a'); }
    else if (road === 'cobble') { g.addColorStop(0, '#a09a8c'); g.addColorStop(0.4, '#8a8274'); g.addColorStop(1, '#6f685c'); }
    else { g.addColorStop(0, '#5a5e68'); g.addColorStop(0.35, '#454952'); g.addColorStop(1, '#2f3238'); }
    ctx.fillStyle = g;
    ctx.fill();

    if (road === 'asphalt') {
      var lineCol = env.scene.line === 'yellow' ? '#f2c230' : '#f2f2f2';
      // edge lines
      strip(left + 0.26, left + 0.42, 3, 230, '#f2f2f2', 0.82);
      strip(right - 0.42, right - 0.26, 3, 230, '#f2f2f2', 0.82);
      // centre dashes
      for (z = 5; z < 170; z += 12) {
        p = pt(cx, z);
        if (p[0] < -120 || p[0] > W + 120) continue;
        strip(cx - 0.085, cx + 0.085, z, z + 3.2, lineCol, 0.94);
      }
    } else if (road === 'cobble') {
      for (z = 2.2; z < 70; z *= 1.16) {
        strip(left, right, z, z + 0.07, 'rgba(40,36,30,0.24)', 1);
      }
      strip(cx - 0.24, cx + 0.24, 2, 130, 'rgba(70,64,56,0.5)', 1);
      strip(left + 0.2, left + 0.5, 2, 130, 'rgba(60,56,48,0.35)', 1);
      strip(right - 0.5, right - 0.2, 2, 130, 'rgba(60,56,48,0.35)', 1);
    } else if (road === 'dirt') {
      strip(cx - 1.3, cx - 0.68, 2, 170, 'rgba(110,86,54,0.5)', 1);
      strip(cx + 0.68, cx + 1.3, 2, 170, 'rgba(110,86,54,0.5)', 1);
      strip(cx - 0.24, cx + 0.24, 2, 95, 'rgba(112,122,62,0.42)', 1);
      strip(left + 0.1, left + 0.55, 2, 120, 'rgba(200,176,130,0.4)', 1);
      strip(right - 0.55, right - 0.1, 2, 120, 'rgba(200,176,130,0.4)', 1);
    }

    // crosswalk
    if (props.indexOf('crosswalk') >= 0) {
      for (var x = left + 0.55; x < right - 0.6; x += 1.02) {
        strip(x, x + 0.52, 4.6, 7.6, '#f2f2f2', 0.9);
      }
    }
    // speed bumps (topes)
    if (props.indexOf('topes') >= 0) {
      var bumps = [5.6, 11.8];
      for (var bi = 0; bi < bumps.length; bi++) {
        var bz = bumps[bi];
        var seg = (right - left - 0.6) / 8;
        for (var k = 0; k < 8; k++) {
          strip(left + 0.3 + k * seg, left + 0.3 + (k + 0.92) * seg, bz, bz + 0.55, k % 2 ? '#2a2a2a' : '#f2c230', 0.95);
        }
      }
    }
    // railway alongside
    if (props.indexOf('railway') >= 0) {
      strip(right + 1.2, right + 3.7, 2, 200, 'rgba(120,110,96,0.85)', 1);
      for (z = 3; z < 85; z += 0.95) {
        strip(right + 1.3, right + 3.6, z, z + 0.22, 'rgba(70,55,40,0.72)', 1);
      }
      strip(right + 1.72, right + 1.86, 2, 200, '#8a9098', 0.95);
      strip(right + 2.98, right + 3.12, 2, 200, '#8a9098', 0.95);
    }
  }

  function drawRoad(env) {
    var s = env.s, road = env.scene.road || 'asphalt';
    if (road === 'none') return;
    var camOff = (env.scene.driving === 'left' ? -1 : 1) * 2.05;
    drawRoadDir(env, s.rb, camOff);
    drawRoadDir(env, s.rb + 180, -camOff);
  }

  /* Roadside furniture: bollards, poles + wires, snow poles, guardrail, stone walls */
  function drawBollards(env) {
    var col = env.scene.bollard || 'none';
    if (col === 'none') return;
    var ctx = env.ctx, s = env.s;
    var body = col === 'yellow' ? '#f2c230' : (col === 'black' ? '#2a2a2e' : '#f4f4f2');
    var band = col === 'yellow' ? '#2a2a2e' : (col === 'black' ? '#f4f4f2' : '#2a2a2e');
    var camOff = (env.scene.driving === 'left' ? -1 : 1) * 2.05;
    var zs = [5, 9, 15, 24, 38, 58, 85];
    for (var d = 0; d < 2; d++) {
      var dir = d === 0 ? s.rb : s.rb + 180;
      var off = d === 0 ? camOff : -camOff;
      if (Math.abs(wrapDeg(dir - env.cam)) > 100) continue;
      var left = -ROAD_W - off, right = ROAD_W - off;
      for (var i = 0; i < zs.length; i++) {
        for (var sd = -1; sd <= 1; sd += 2) {
          var x = sd < 0 ? left - 0.55 : right + 0.55;
          var z = zs[i];
          var wx = d === 0 ? x : -x, wz = d === 0 ? z : -z;
          var p = env.place(wx, wz);
          if (!env.visible(p.x, 40)) continue;
          var h = 0.95 * p.k, w = Math.max(1.5, 0.14 * p.k);
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.beginPath();
          ctx.ellipse(p.x, p.baseY, w * 1.2, w * 0.5, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = body;
          ctx.fillRect(p.x - w / 2, p.baseY - h, w, h);
          ctx.fillStyle = band;
          ctx.fillRect(p.x - w / 2, p.baseY - h * 0.78, w, h * 0.2);
          ctx.fillStyle = '#e84a3a';
          ctx.fillRect(p.x - w / 2, p.baseY - h * 0.62, w, h * 0.12);
        }
      }
    }
  }

  function drawPoles(env) {
    var s = env.s;
    if (!s.poles || !s.poles.length) return;
    var ctx = env.ctx, kind = env.scene.pole || 'wood';
    var col = kind === 'concrete' ? '#9a9a96' : '#6a4f36';
    var colDark = kind === 'concrete' ? '#7a7a76' : '#4f3a28';
    var pts = [], i;
    for (i = 0; i < s.poles.length; i++) {
      pts.push({ p: env.place(s.poles[i].x, s.poles[i].z) });
    }
    // wires
    ctx.save();
    ctx.strokeStyle = 'rgba(30,30,36,0.72)';
    ctx.lineWidth = 1.2;
    for (i = 0; i < pts.length - 1; i++) {
      var a = pts[i].p, b = pts[i + 1].p;
      if (!env.visible(a.x, 240) && !env.visible(b.x, 240)) continue;
      var topA = a.baseY - 8.6 * a.k, topB = b.baseY - 8.6 * b.k;
      for (var w = -1; w <= 1; w++) {
        var offA = w * 0.9 * a.k, offB = w * 0.9 * b.k;
        ctx.beginPath();
        ctx.moveTo(a.x + offA, topA);
        ctx.quadraticCurveTo((a.x + offA + b.x + offB) / 2, (topA + topB) / 2 + 1.5 * Math.min(a.k, b.k), b.x + offB, topB);
        ctx.stroke();
      }
    }
    ctx.restore();
    // poles
    for (i = 0; i < pts.length; i++) {
      var q = pts[i].p;
      if (!env.visible(q.x, 90)) continue;
      var k = q.k, h = 9 * k, w = Math.max(2, 0.26 * k);
      ctx.fillStyle = col;
      ctx.fillRect(q.x - w / 2, q.baseY - h, w, h);
      ctx.fillStyle = colDark;
      ctx.fillRect(q.x + w * 0.1, q.baseY - h, w * 0.4, h);
      if (kind === 'wood') {
        ctx.fillStyle = colDark;
        ctx.fillRect(q.x - 1.1 * k, q.baseY - h + 0.5 * k, 2.2 * k, Math.max(1.5, 0.14 * k));
        ctx.fillRect(q.x - 0.8 * k, q.baseY - h + 1.1 * k, 1.6 * k, Math.max(1.5, 0.12 * k));
        ctx.fillStyle = '#d8d8d0';
        for (var w2 = -1; w2 <= 1; w2++) ctx.fillRect(q.x + w2 * 0.9 * k - 0.06 * k, q.baseY - h + 0.32 * k, 0.12 * k, 0.2 * k);
      } else {
        ctx.fillStyle = colDark;
        ctx.fillRect(q.x - 0.9 * k, q.baseY - h + 0.3 * k, 1.8 * k, Math.max(1.5, 0.12 * k));
        ctx.fillStyle = '#d8dce0';
        ctx.fillRect(q.x + 0.6 * k, q.baseY - h + 0.45 * k, 0.5 * k, 0.16 * k);
      }
    }
  }

  function drawSnowPoles(env) {
    var ctx = env.ctx, s = env.s;
    var camOff = (env.scene.driving === 'left' ? -1 : 1) * 2.05;
    var zs = [4, 7, 11, 16, 23, 32, 44, 60];
    for (var d = 0; d < 2; d++) {
      var dir = d === 0 ? s.rb : s.rb + 180;
      var off = d === 0 ? camOff : -camOff;
      if (Math.abs(wrapDeg(dir - env.cam)) > 100) continue;
      var left = -ROAD_W - off, right = ROAD_W - off;
      for (var i = 0; i < zs.length; i++) {
        for (var sd = -1; sd <= 1; sd += 2) {
          var x = sd < 0 ? left - 0.75 : right + 0.75;
          var z = zs[i];
          var wx = d === 0 ? x : -x, wz = d === 0 ? z : -z;
          var p = env.place(wx, wz);
          if (!env.visible(p.x, 30)) continue;
          var h = 2.3 * p.k, w = Math.max(1.5, 0.075 * p.k);
          for (var b = 0; b < 6; b++) {
            ctx.fillStyle = b % 2 ? '#f4f4f2' : '#e03a2a';
            ctx.fillRect(p.x - w / 2, p.baseY - h + (b / 6) * h, w, h / 6 + 0.5);
          }
        }
      }
    }
  }

  function drawGuardrail(env) {
    var ctx = env.ctx, s = env.s;
    var camOff = (env.scene.driving === 'left' ? -1 : 1) * 2.05;
    for (var d = 0; d < 2; d++) {
      var dir = d === 0 ? s.rb : s.rb + 180;
      var off = d === 0 ? camOff : -camOff;
      if (Math.abs(wrapDeg(dir - env.cam)) > 100) continue;
      var right = ROAD_W - off;
      var x = right + 0.95;
      var prev = null;
      for (var z = 3; z <= 110; z += 3.2) {
        var wx = d === 0 ? x : -x, wz = d === 0 ? z : -z;
        var p = env.place(wx, wz);
        if (!env.visible(p.x, 80)) { prev = null; continue; }
        var k = p.k;
        var topY = p.baseY - 0.78 * k, botY = p.baseY - 0.5 * k;
        // post
        ctx.fillStyle = '#8a8f96';
        ctx.fillRect(p.x - Math.max(1, 0.05 * k), p.baseY - 0.82 * k, Math.max(2, 0.1 * k), 0.82 * k);
        if (prev) {
          ctx.fillStyle = '#b8bdc6';
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.topY); ctx.lineTo(p.x, topY); ctx.lineTo(p.x, botY); ctx.lineTo(prev.x, prev.botY);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.fillRect(Math.min(prev.x, p.x), Math.min(prev.topY, topY), Math.abs(p.x - prev.x), Math.max(1, 0.05 * k));
        }
        prev = { x: p.x, topY: topY, botY: botY };
      }
    }
  }

  function drawStoneWalls(env) {
    var ctx = env.ctx, s = env.s;
    var camOff = (env.scene.driving === 'left' ? -1 : 1) * 2.05;
    for (var d = 0; d < 2; d++) {
      var dir = d === 0 ? s.rb : s.rb + 180;
      var off = d === 0 ? camOff : -camOff;
      if (Math.abs(wrapDeg(dir - env.cam)) > 100) continue;
      var left = -ROAD_W - off, right = ROAD_W - off;
      for (var sd = -1; sd <= 1; sd += 2) {
        var x = sd < 0 ? left - 1.7 : right + 1.7;
        var prev = null;
        for (var z = 3; z <= 70; z += 1.8) {
          var wx = d === 0 ? x : -x, wz = d === 0 ? z : -z;
          var p = env.place(wx, wz);
          if (!env.visible(p.x, 60)) { prev = null; continue; }
          var k = p.k;
          var topY = p.baseY - 1.05 * k;
          if (prev) {
            ctx.fillStyle = '#8f8a7c';
            ctx.beginPath();
            ctx.moveTo(prev.x, prev.topY); ctx.lineTo(p.x, topY); ctx.lineTo(p.x, p.baseY); ctx.lineTo(prev.x, prev.baseY);
            ctx.closePath(); ctx.fill();
            ctx.fillStyle = 'rgba(60,56,48,0.35)';
            ctx.fillRect(Math.min(prev.x, p.x), Math.min(prev.topY, topY), Math.abs(p.x - prev.x), Math.max(1, 0.08 * k));
          }
          prev = { x: p.x, topY: topY, baseY: p.baseY };
        }
      }
    }
  }

  /* ==========================================================================
     SIGNS
     ========================================================================== */
  function animalSilhouette(ctx, x, baseY, h, kind) {
    ctx.save();
    ctx.fillStyle = '#1a1a1e';
    ctx.strokeStyle = '#1a1a1e';
    ctx.lineCap = 'round';
    if (kind === 'kea') {
      // bird
      ctx.beginPath();
      ctx.ellipse(x, baseY - h * 0.55, h * 0.42, h * 0.22, -0.25, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + h * 0.36, baseY - h * 0.76, h * 0.15, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + h * 0.48, baseY - h * 0.76); ctx.lineTo(x + h * 0.72, baseY - h * 0.68); ctx.lineTo(x + h * 0.46, baseY - h * 0.66);
      ctx.closePath(); ctx.fill();
      ctx.lineWidth = Math.max(1.5, h * 0.07);
      ctx.beginPath();
      ctx.moveTo(x - h * 0.3, baseY - h * 0.45); ctx.lineTo(x - h * 0.62, baseY - h * 0.2);
      ctx.moveTo(x - h * 0.05, baseY - h * 0.38); ctx.lineTo(x - h * 0.05, baseY - h * 0.08);
      ctx.moveTo(x + h * 0.1, baseY - h * 0.38); ctx.lineTo(x + h * 0.1, baseY - h * 0.08);
      ctx.stroke();
    } else if (kind === 'moose') {
      // moose with antlers
      ctx.beginPath();
      ctx.ellipse(x, baseY - h * 0.5, h * 0.42, h * 0.22, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(x + h * 0.42, baseY - h * 0.68, h * 0.14, 0, TAU); ctx.fill();
      ctx.lineWidth = Math.max(1.5, h * 0.07);
      ctx.beginPath();
      ctx.moveTo(x - h * 0.25, baseY - h * 0.32); ctx.lineTo(x - h * 0.25, baseY);
      ctx.moveTo(x + h * 0.2, baseY - h * 0.32); ctx.lineTo(x + h * 0.2, baseY);
      ctx.moveTo(x + h * 0.4, baseY - h * 0.8); ctx.lineTo(x + h * 0.3, baseY - h * 1.02);
      ctx.moveTo(x + h * 0.46, baseY - h * 0.8); ctx.lineTo(x + h * 0.62, baseY - h * 1.0);
      ctx.moveTo(x + h * 0.3, baseY - h * 1.02); ctx.lineTo(x + h * 0.16, baseY - h * 0.98);
      ctx.moveTo(x + h * 0.62, baseY - h * 1.0); ctx.lineTo(x + h * 0.74, baseY - h * 0.92);
      ctx.stroke();
    } else {
      // kangaroo
      ctx.beginPath();
      ctx.ellipse(x, baseY - h * 0.52, h * 0.26, h * 0.34, 0.35, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(x + h * 0.3, baseY - h * 0.86, h * 0.13, 0, TAU); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + h * 0.26, baseY - h * 0.96); ctx.lineTo(x + h * 0.2, baseY - h * 1.14); ctx.lineTo(x + h * 0.34, baseY - h * 0.98);
      ctx.closePath(); ctx.fill();
      ctx.lineWidth = Math.max(1.5, h * 0.09);
      ctx.beginPath();
      ctx.moveTo(x - h * 0.1, baseY - h * 0.25); ctx.lineTo(x - h * 0.28, baseY);
      ctx.moveTo(x + h * 0.14, baseY - h * 0.25); ctx.lineTo(x + h * 0.1, baseY);
      ctx.moveTo(x - h * 0.2, baseY - h * 0.42); ctx.lineTo(x - h * 0.62, baseY - h * 0.1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDirectionSign(env, x, z, script, rows, scriptName) {
    var ctx = env.ctx;
    var p = env.place(x, z);
    if (!env.visible(p.x, 280)) return;
    var k = p.k;
    var w = 3.9 * k, h = 2.35 * k, bottom = p.baseY - 2.05 * k, top = bottom - h;
    ctx.fillStyle = '#8a8f96';
    ctx.fillRect(p.x - w * 0.32, bottom, Math.max(2, 0.12 * k), 2.05 * k);
    ctx.fillRect(p.x + w * 0.32 - Math.max(2, 0.12 * k), bottom, Math.max(2, 0.12 * k), 2.05 * k);
    ctx.fillStyle = '#1f7a4a';
    roundRect(ctx, p.x - w / 2, top, w, h, 0.14 * k);
    ctx.fill();
    ctx.strokeStyle = '#f2f2f2';
    ctx.lineWidth = Math.max(1.5, 0.07 * k);
    roundRect(ctx, p.x - w / 2 + 0.09 * k, top + 0.09 * k, w - 0.18 * k, h - 0.18 * k, 0.1 * k);
    ctx.stroke();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    if (scriptName === 'arabic') { try { ctx.direction = 'rtl'; } catch (e) {} }
    var sizes = [0.62, 0.44, 0.36];
    var ys = [0.3, 0.56, 0.79];
    for (var i = 0; i < 3 && i < rows.length; i++) {
      var px = sizes[i] * k;
      if (px < 5) continue;
      ctx.font = script.font.replace('__PX__', px.toFixed(1));
      ctx.fillText(rows[i], p.x, top + h * ys[i]);
    }
    ctx.restore();
  }

  function drawSpeedSign(env, x, z) {
    var ctx = env.ctx;
    var p = env.place(x, z);
    if (!env.visible(p.x, 90)) return;
    var k = p.k;
    var postH = 2.3 * k, r = 0.48 * k;
    ctx.fillStyle = '#8a8f96';
    ctx.fillRect(p.x - Math.max(1.5, 0.05 * k), p.baseY - postH, Math.max(3, 0.1 * k), postH);
    var cy = p.baseY - postH - r * 0.2;
    ctx.beginPath();
    ctx.arc(p.x, cy, r, 0, TAU);
    ctx.fillStyle = '#f6f6f4';
    ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.22);
    ctx.strokeStyle = '#d8302a';
    ctx.stroke();
    var mph = env.loc.speedUnit === 'mph';
    var hsh = hashStr(env.loc.id);
    var num;
    if (mph) {
      var mphs = env.loc.region === 'uk-ireland' ? [30, 40, 50, 60, 70] : [30, 45, 55, 65];
      num = String(mphs[hsh % mphs.length]);
    } else {
      var kmh = env.loc.id === 'germany-autobahn' ? [100, 120] : [50, 60, 70, 80, 90, 100];
      num = String(kmh[hsh % kmh.length]);
    }
    ctx.fillStyle = '#1a1a1e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 ' + (r * 0.82).toFixed(1) + 'px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(num, p.x, cy - (mph ? r * 0.08 : 0));
    if (mph) {
      ctx.font = '700 ' + (r * 0.3).toFixed(1) + 'px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('MPH', p.x, cy + r * 0.42);
    }
  }

  function drawWarningSign(env, x, z, animal) {
    var ctx = env.ctx;
    var p = env.place(x, z);
    if (!env.visible(p.x, 90)) return;
    var k = p.k, postH = 2.5 * k;
    ctx.fillStyle = '#8a8f96';
    ctx.fillRect(p.x - Math.max(1.5, 0.05 * k), p.baseY - postH, Math.max(3, 0.1 * k), postH);
    var cy = p.baseY - postH - 0.1 * k;
    var s = 0.62 * k;
    if (env.loc.region === 'north-america') {
      ctx.save();
      ctx.translate(p.x, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#f2c230';
      ctx.fillRect(-s * 0.72, -s * 0.72, s * 1.44, s * 1.44);
      ctx.strokeStyle = '#1a1a1e';
      ctx.lineWidth = Math.max(1.5, s * 0.08);
      ctx.strokeRect(-s * 0.62, -s * 0.62, s * 1.24, s * 1.24);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.moveTo(p.x, cy - s);
      ctx.lineTo(p.x + s * 0.95, cy + s * 0.7);
      ctx.lineTo(p.x - s * 0.95, cy + s * 0.7);
      ctx.closePath();
      ctx.fillStyle = '#f2c230';
      ctx.fill();
      ctx.lineWidth = Math.max(2, s * 0.14);
      ctx.strokeStyle = '#d8302a';
      ctx.stroke();
    }
    if (animal) {
      animalSilhouette(ctx, p.x, cy + s * 0.42, s * 0.95, animal);
    } else {
      ctx.strokeStyle = '#1a1a1e';
      ctx.lineWidth = Math.max(2, s * 0.14);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - s * 0.1, cy + s * 0.4);
      ctx.quadraticCurveTo(p.x - s * 0.1, cy - s * 0.1, p.x + s * 0.3, cy - s * 0.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x + s * 0.3, cy - s * 0.1);
      ctx.lineTo(p.x + s * 0.1, cy - s * 0.28);
      ctx.moveTo(p.x + s * 0.3, cy - s * 0.1);
      ctx.lineTo(p.x + s * 0.1, cy + s * 0.08);
      ctx.stroke();
    }
  }

  function drawTldBillboard(env, x, z, script, rows, tld) {
    var ctx = env.ctx;
    var p = env.place(x, z);
    if (!env.visible(p.x, 320)) return;
    var k = p.k;
    var w = 5.2 * k, h = 2.7 * k, bottom = p.baseY - 2.6 * k, top = bottom - h;
    ctx.fillStyle = '#6a6e76';
    ctx.fillRect(p.x - w * 0.3, bottom, Math.max(2, 0.14 * k), 2.6 * k);
    ctx.fillRect(p.x + w * 0.3 - Math.max(2, 0.14 * k), bottom, Math.max(2, 0.14 * k), 2.6 * k);
    var g = ctx.createLinearGradient(p.x - w / 2, top, p.x + w / 2, bottom);
    g.addColorStop(0, '#5a3fd0');
    g.addColorStop(1, '#c03fa0');
    ctx.fillStyle = g;
    roundRect(ctx, p.x - w / 2, top, w, h, 0.12 * k);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(1.5, 0.06 * k);
    ctx.stroke();
    var words = ['explore', 'travel', 'news', 'cafe', 'market', 'hotel', 'auto', 'radio', 'daily', 'local'];
    var word = words[hashStr(env.loc.id) % words.length];
    var domain = 'www.' + word + tld;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 ' + (0.6 * k).toFixed(1) + 'px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(domain, p.x, top + h * 0.38);
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    ctx.font = script.font.replace('__PX__', (0.34 * k).toFixed(1));
    ctx.fillText(rows[0], p.x, top + h * 0.72);
  }

  function drawSigns(env) {
    if (env.scene.road === 'none') return;
    var scriptName = env.scene.script || 'latin';
    var script = (G.SCRIPTS && G.SCRIPTS[scriptName]) || (G.SCRIPTS && G.SCRIPTS.latin) || { font: 'bold __PX__px sans-serif', rows: ['HIGHWAY 1', 'NORTH', '2 km'] };
    var rows = script.rows || ['HIGHWAY 1', 'NORTH', '2 km'];
    if (scriptName === 'latin') {
      var variants = [
        ['HIGHWAY 1', 'NORTH', '2 km'], ['ROUTE 66', 'WEST', '5 km'], ['A1', 'CENTRE', '3 km'],
        ['M4', 'EAST', '1 km'], ['N7', 'SOUTH', '4 km'], ['B52', 'ALTSTADT', '2 km'], ['R102', 'OLD TOWN', '6 km']
      ];
      rows = variants[hashStr(env.loc.id) % variants.length];
    } else {
      var byCountry = {
        'China': ['长安街', '东城', '▶'],
        'Taiwan': ['国道 1号', '台北', '▶'],
        'Sri Lanka': ['A1', 'COLOMBO', '▶'],
        'Bangladesh': ['N1', 'DHAKA', '▶'],
        'Nepal': ['राष्ट्रिय राजमार्ग', 'काठमाडौं', '▶'],
        'Egypt': ['القاهرة', '١٢ كم', '▶'],
        'Morocco': ['الرباط', '١٢ كم', '▶'],
        'Jordan': ['عمّان', '١٢ كم', '▶'],
        'Mongolia': ['ДОРОГА', 'УЛААНБААТАР', '2 км']
      };
      if (byCountry[env.loc.country]) rows = byCountry[env.loc.country];
    }
    var tld = env.scene.tld || '.com';
    var props = env.scene.props || [];
    drawDirectionSign(env, -(ROAD_W + 2.9), 15, script, rows, scriptName);
    drawSpeedSign(env, ROAD_W + 1.7, 10.5);
    var animal = props.indexOf('roo-signs') >= 0 ? 'roo' : (props.indexOf('moose-signs') >= 0 ? 'moose' : (props.indexOf('kea-signs') >= 0 ? 'kea' : null));
    drawWarningSign(env, -(ROAD_W + 2.2), 25, animal);
    drawTldBillboard(env, ROAD_W + 6.4, 31, script, rows, tld);
  }

  /* ==========================================================================
     TREES, PLANTS, VEHICLES, ANIMALS — reusable screen-space primitives
     ========================================================================== */
  function drawPine(ctx, x, baseY, h, col, seed) {
    var trunkW = Math.max(1.2, h * 0.055);
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(x - trunkW / 2, baseY - h * 0.28, trunkW, h * 0.28);
    var tiers = 4;
    for (var i = 0; i < tiers; i++) {
      var t = i / (tiers - 1);
      var y = baseY - h * (0.2 + t * 0.62);
      var halfW = h * (0.3 - t * 0.19);
      var tierH = h * 0.3;
      ctx.beginPath();
      ctx.moveTo(x, y - tierH);
      ctx.lineTo(x + halfW, y);
      ctx.lineTo(x - halfW, y);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? shade(col, 0.08) : col;
      ctx.fill();
    }
  }

  function drawPalm(ctx, x, baseY, h, seed) {
    var rng = mulberry32(seed || 7);
    var lean = (rng() - 0.5) * h * 0.35;
    var topX = x + lean, topY = baseY - h;
    ctx.strokeStyle = '#8a6a48';
    ctx.lineWidth = Math.max(1.5, h * 0.045);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + lean * 0.2, baseY - h * 0.55, topX, topY);
    ctx.stroke();
    var fronds = 8;
    for (var i = 0; i < fronds; i++) {
      var a = -Math.PI * 0.95 + (i / (fronds - 1)) * Math.PI * 0.9 + (rng() - 0.5) * 0.15;
      var len = h * (0.42 + rng() * 0.16);
      var ex = topX + Math.cos(a) * len;
      var ey = topY + Math.sin(a) * len * 0.75 + len * 0.28;
      var cx = topX + Math.cos(a) * len * 0.55;
      var cy = topY + Math.sin(a) * len * 0.55 - len * 0.12;
      ctx.strokeStyle = i % 2 ? '#2f7a3a' : '#3f8f44';
      ctx.lineWidth = Math.max(1.5, h * 0.035);
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      ctx.stroke();
    }
    ctx.fillStyle = '#5a3a22';
    ctx.beginPath();
    ctx.arc(topX - h * 0.03, topY + h * 0.03, Math.max(1, h * 0.035), 0, TAU);
    ctx.arc(topX + h * 0.03, topY + h * 0.035, Math.max(1, h * 0.035), 0, TAU);
    ctx.fill();
  }

  function drawMaple(ctx, x, baseY, h, seed) {
    var rng = mulberry32(seed || 3);
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(x - Math.max(1, h * 0.04), baseY - h * 0.45, Math.max(2, h * 0.08), h * 0.45);
    var cols = ['#d8642a', '#e8862a', '#c84a2a', '#e8a030', '#b83a2a'];
    for (var i = 0; i < 6; i++) {
      var a = rng() * TAU, r = h * (0.12 + rng() * 0.2);
      ctx.fillStyle = cols[Math.floor(rng() * cols.length)];
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r, baseY - h * 0.62 + Math.sin(a) * r * 0.7, h * (0.2 + rng() * 0.12), 0, TAU);
      ctx.fill();
    }
  }

  function drawEucalyptus(ctx, x, baseY, h, seed) {
    var rng = mulberry32(seed || 5);
    var lean = (rng() - 0.5) * h * 0.2;
    ctx.strokeStyle = '#c8c0b0';
    ctx.lineWidth = Math.max(1.5, h * 0.05);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + lean * 0.3, baseY - h * 0.5, x + lean, baseY - h * 0.85);
    ctx.stroke();
    var cols = ['#5a8a6a', '#6a9a7a', '#4f7f62', '#7aa88a'];
    for (var i = 0; i < 7; i++) {
      var t = 0.45 + rng() * 0.5;
      var cx = x + lean * t + (rng() - 0.5) * h * 0.35;
      var cy = baseY - h * t;
      ctx.fillStyle = cols[Math.floor(rng() * cols.length)];
      ctx.beginPath();
      ctx.ellipse(cx, cy, h * (0.12 + rng() * 0.1), h * (0.2 + rng() * 0.12), (rng() - 0.5) * 0.6, 0, TAU);
      ctx.fill();
    }
  }

  function drawAcacia(ctx, x, baseY, h, seed) {
    ctx.strokeStyle = '#5a4630';
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.5, h * 0.06);
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + h * 0.05, baseY - h * 0.4, x - h * 0.02, baseY - h * 0.62);
    ctx.moveTo(x - h * 0.02, baseY - h * 0.58);
    ctx.lineTo(x - h * 0.28, baseY - h * 0.82);
    ctx.moveTo(x - h * 0.02, baseY - h * 0.58);
    ctx.lineTo(x + h * 0.26, baseY - h * 0.84);
    ctx.stroke();
    ctx.fillStyle = '#5f7a3a';
    ctx.beginPath();
    ctx.ellipse(x, baseY - h * 0.88, h * 0.52, h * 0.14, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#6f8a44';
    ctx.beginPath();
    ctx.ellipse(x - h * 0.12, baseY - h * 0.92, h * 0.34, h * 0.1, 0, 0, TAU);
    ctx.fill();
  }

  function drawBaobab(ctx, x, baseY, h, seed) {
    var rng = mulberry32(seed || 9);
    var tw = h * 0.26;
    ctx.fillStyle = '#8a6a4a';
    ctx.beginPath();
    ctx.moveTo(x - tw * 0.75, baseY);
    ctx.quadraticCurveTo(x - tw * 0.5, baseY - h * 0.4, x - tw * 0.35, baseY - h * 0.62);
    ctx.lineTo(x + tw * 0.35, baseY - h * 0.62);
    ctx.quadraticCurveTo(x + tw * 0.5, baseY - h * 0.4, x + tw * 0.75, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(60,40,25,0.25)';
    ctx.fillRect(x + tw * 0.1, baseY - h * 0.6, tw * 0.25, h * 0.6);
    ctx.strokeStyle = '#7a5a3e';
    ctx.lineWidth = Math.max(2, h * 0.05);
    ctx.lineCap = 'round';
    for (var i = 0; i < 5; i++) {
      var bx = x + (i - 2) * tw * 0.22;
      var ex = bx + (rng() - 0.5) * h * 0.3;
      var ey = baseY - h * (0.78 + rng() * 0.16);
      ctx.beginPath();
      ctx.moveTo(bx, baseY - h * 0.6);
      ctx.quadraticCurveTo(bx + (ex - bx) * 0.3, baseY - h * 0.72, ex, ey);
      ctx.stroke();
      ctx.fillStyle = '#6f8a44';
      ctx.beginPath();
      ctx.arc(ex, ey, Math.max(1.5, h * 0.045), 0, TAU);
      ctx.fill();
    }
  }

  function drawCypress(ctx, x, baseY, h, seed) {
    ctx.fillStyle = '#4a4030';
    ctx.fillRect(x - Math.max(1, h * 0.025), baseY - h * 0.15, Math.max(2, h * 0.05), h * 0.15);
    ctx.fillStyle = '#2f5a34';
    ctx.beginPath();
    ctx.moveTo(x, baseY - h);
    ctx.quadraticCurveTo(x + h * 0.14, baseY - h * 0.55, x + h * 0.1, baseY - h * 0.12);
    ctx.lineTo(x - h * 0.1, baseY - h * 0.12);
    ctx.quadraticCurveTo(x - h * 0.14, baseY - h * 0.55, x, baseY - h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(120,170,100,0.25)';
    ctx.beginPath();
    ctx.ellipse(x - h * 0.03, baseY - h * 0.55, h * 0.045, h * 0.3, 0.05, 0, TAU);
    ctx.fill();
  }

  function drawBamboo(ctx, x, baseY, h, seed) {
    var rng = mulberry32(seed || 11);
    for (var i = 0; i < 6; i++) {
      var bx = x + (i - 2.5) * h * 0.07 + (rng() - 0.5) * h * 0.04;
      var bh = h * (0.75 + rng() * 0.3);
      var lean = (rng() - 0.5) * h * 0.12;
      ctx.strokeStyle = i % 2 ? '#6a9a44' : '#7fae52';
      ctx.lineWidth = Math.max(1.5, h * 0.028);
      ctx.beginPath();
      ctx.moveTo(bx, baseY);
      ctx.quadraticCurveTo(bx + lean * 0.4, baseY - bh * 0.5, bx + lean, baseY - bh);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(40,70,30,0.5)';
      ctx.lineWidth = 1;
      for (var k = 1; k < 5; k++) {
        var t = k / 5;
        var nx = bx + lean * t * t, ny = baseY - bh * t;
        ctx.beginPath();
        ctx.moveTo(nx - h * 0.025, ny);
        ctx.lineTo(nx + h * 0.025, ny);
        ctx.stroke();
      }
      ctx.fillStyle = '#5f9a44';
      for (var l = 0; l < 4; l++) {
        var t2 = 0.65 + rng() * 0.35;
        ctx.beginPath();
        ctx.ellipse(bx + lean * t2 + (rng() - 0.5) * h * 0.12, baseY - bh * t2, h * 0.07, h * 0.02, rng() * 1.2 - 0.6, 0, TAU);
        ctx.fill();
      }
    }
  }

  function drawFern(ctx, x, baseY, h, seed) {
    var rng = mulberry32(seed || 13);
    ctx.lineCap = 'round';
    for (var i = 0; i < 7; i++) {
      var a = -Math.PI * 0.9 + (i / 6) * Math.PI * 0.8 + (rng() - 0.5) * 0.1;
      var len = h * (0.7 + rng() * 0.3);
      var ex = x + Math.cos(a) * len, ey = baseY + Math.sin(a) * len * 0.6;
      ctx.strokeStyle = i % 2 ? '#3f8a3a' : '#4f9a44';
      ctx.lineWidth = Math.max(1.5, h * 0.05);
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.5, baseY - h * 0.5, ex, ey);
      ctx.stroke();
    }
  }

  function drawStonePine(ctx, x, baseY, h, seed) {
    var rng = mulberry32(seed || 15);
    var lean = (rng() - 0.5) * h * 0.18;
    ctx.strokeStyle = '#6a4a34';
    ctx.lineWidth = Math.max(2, h * 0.055);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + lean * 0.3, baseY - h * 0.5, x + lean, baseY - h * 0.72);
    ctx.stroke();
    ctx.fillStyle = '#3f6a3a';
    ctx.beginPath();
    ctx.ellipse(x + lean, baseY - h * 0.82, h * 0.42, h * 0.17, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#4f7a44';
    ctx.beginPath();
    ctx.ellipse(x + lean - h * 0.1, baseY - h * 0.88, h * 0.28, h * 0.12, 0, 0, TAU);
    ctx.fill();
  }

  function drawCactus(ctx, x, baseY, h, seed) {
    var rng = mulberry32(seed || 17);
    var w = Math.max(2, h * 0.16);
    ctx.fillStyle = '#4f7a44';
    roundRect(ctx, x - w / 2, baseY - h, w, h, w / 2);
    ctx.fill();
    var armY = baseY - h * (0.45 + rng() * 0.15);
    var dir = rng() < 0.5 ? -1 : 1;
    roundRect(ctx, x + dir * w * 0.75 - w * 0.3, armY - h * 0.3, w * 0.6, h * 0.45, w * 0.3);
    ctx.fill();
    roundRect(ctx, x + (dir > 0 ? 0 : -w * 0.75), armY - w * 0.25, w * 0.75, w * 0.5, w * 0.25);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x - w * 0.28, baseY - h * 0.95, Math.max(1, w * 0.16), h * 0.85);
  }

  function drawAgave(ctx, x, baseY, h, seed) {
    var rng = mulberry32(seed || 19);
    for (var i = 0; i < 9; i++) {
      var a = -Math.PI * 0.92 + (i / 8) * Math.PI * 0.84 + (rng() - 0.5) * 0.08;
      var len = h * (0.75 + rng() * 0.35);
      var ex = x + Math.cos(a) * len, ey = baseY + Math.sin(a) * len * 0.85;
      ctx.fillStyle = i % 2 ? '#5f8a6a' : '#6f9a7a';
      ctx.beginPath();
      ctx.moveTo(x - h * 0.06, baseY);
      ctx.lineTo(ex, ey);
      ctx.lineTo(x + h * 0.06, baseY);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawBush(ctx, x, baseY, h, seed, col, flowers) {
    var rng = mulberry32(seed || 21);
    for (var i = 0; i < 5; i++) {
      var bx = x + (rng() - 0.5) * h * 0.9;
      var r = h * (0.28 + rng() * 0.22);
      ctx.fillStyle = i % 2 ? col : shade(col, 0.1);
      ctx.beginPath();
      ctx.arc(bx, baseY - r * 0.75, r, 0, TAU);
      ctx.fill();
    }
    if (flowers) {
      for (var k = 0; k < 6; k++) {
        ctx.fillStyle = flowers;
        ctx.beginPath();
        ctx.arc(x + (rng() - 0.5) * h * 0.9, baseY - h * (0.3 + rng() * 0.5), Math.max(1.2, h * 0.06), 0, TAU);
        ctx.fill();
      }
    }
  }

  function drawGrassTuft(ctx, x, baseY, h, col, seed) {
    var rng = mulberry32(seed || 23);
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(1, h * 0.07);
    ctx.lineCap = 'round';
    for (var i = 0; i < 7; i++) {
      var a = -Math.PI * 0.85 + (i / 6) * Math.PI * 0.7 + (rng() - 0.5) * 0.2;
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.lineTo(x + Math.cos(a) * h * (0.6 + rng() * 0.4), baseY + Math.sin(a) * h * (0.6 + rng() * 0.4));
      ctx.stroke();
    }
  }

  function drawDeadvlei(ctx, x, baseY, h, seed) {
    var rng = mulberry32(seed || 25);
    ctx.strokeStyle = '#3a2f28';
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2, h * 0.09);
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x + (rng() - 0.5) * h * 0.1, baseY - h * 0.45);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.5, h * 0.05);
    for (var i = 0; i < 5; i++) {
      var a = -Math.PI * 0.85 + (i / 4) * Math.PI * 0.7 + (rng() - 0.5) * 0.2;
      var sx = x + (rng() - 0.5) * h * 0.08, sy = baseY - h * (0.4 + rng() * 0.1);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(a) * h * 0.45, sy + Math.sin(a) * h * 0.45);
      ctx.stroke();
    }
  }

  function drawCar(ctx, x, baseY, w, color, facing, kind) {
    var h = w * (kind === 'bus' ? 1.55 : (kind === 'truck' ? 1.25 : 0.78));
    var bodyH = h * 0.45;
    var bodyTop = baseY - h * 0.16 - bodyH;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, baseY, w * 0.55, w * 0.09, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1a1a1e';
    ctx.fillRect(x - w * 0.42, baseY - h * 0.16, w * 0.16, h * 0.16);
    ctx.fillRect(x + w * 0.26, baseY - h * 0.16, w * 0.16, h * 0.16);
    ctx.fillStyle = color;
    if (kind === 'bus' || kind === 'truck') {
      roundRect(ctx, x - w / 2, baseY - h * 0.98, w, h * 0.84, w * 0.06);
      ctx.fill();
      ctx.fillStyle = facing === 'front' ? 'rgba(160,200,230,0.85)' : 'rgba(40,50,70,0.75)';
      if (kind === 'bus') {
        ctx.fillRect(x - w * 0.4, baseY - h * 0.9, w * 0.8, h * 0.24);
        ctx.fillRect(x - w * 0.4, baseY - h * 0.58, w * 0.8, h * 0.24);
      } else {
        ctx.fillRect(x - w * 0.38, baseY - h * 0.9, w * 0.76, h * 0.28);
      }
    } else {
      roundRect(ctx, x - w / 2, bodyTop, w, bodyH, w * 0.07);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - w * 0.38, bodyTop + 1);
      ctx.lineTo(x - w * 0.28, baseY - h * 0.96);
      ctx.lineTo(x + w * 0.26, baseY - h * 0.96);
      ctx.lineTo(x + w * 0.4, bodyTop + 1);
      ctx.closePath();
      ctx.fillStyle = shade(color, -0.08);
      ctx.fill();
      ctx.fillStyle = facing === 'front' ? 'rgba(170,210,240,0.9)' : 'rgba(40,52,74,0.8)';
      ctx.beginPath();
      ctx.moveTo(x - w * 0.3, bodyTop - h * 0.04);
      ctx.lineTo(x - w * 0.23, baseY - h * 0.88);
      ctx.lineTo(x + w * 0.21, baseY - h * 0.88);
      ctx.lineTo(x + w * 0.32, bodyTop - h * 0.04);
      ctx.closePath();
      ctx.fill();
    }
    if (facing === 'front') {
      ctx.fillStyle = '#fff2b0';
      ctx.fillRect(x - w * 0.44, baseY - h * 0.36, w * 0.12, h * 0.09);
      ctx.fillRect(x + w * 0.32, baseY - h * 0.36, w * 0.12, h * 0.09);
    } else {
      ctx.fillStyle = '#e83a2a';
      ctx.fillRect(x - w * 0.44, baseY - h * 0.36, w * 0.12, h * 0.08);
      ctx.fillRect(x + w * 0.32, baseY - h * 0.36, w * 0.12, h * 0.08);
      ctx.fillStyle = '#e8e8e8';
      ctx.fillRect(x - w * 0.16, baseY - h * 0.3, w * 0.32, h * 0.07);
    }
    ctx.restore();
  }

  function drawClassicCar(ctx, x, baseY, w, color) {
    var h = w * 0.72;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, baseY, w * 0.55, w * 0.09, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1a1a1e';
    ctx.beginPath(); ctx.arc(x - w * 0.3, baseY - h * 0.1, h * 0.13, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w * 0.3, baseY - h * 0.1, h * 0.13, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath(); ctx.arc(x - w * 0.3, baseY - h * 0.1, h * 0.06, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w * 0.3, baseY - h * 0.1, h * 0.06, 0, TAU); ctx.fill();
    ctx.fillStyle = color;
    roundRect(ctx, x - w * 0.5, baseY - h * 0.55, w, h * 0.38, w * 0.14);
    ctx.fill();
    roundRect(ctx, x - w * 0.3, baseY - h * 0.95, w * 0.6, h * 0.45, w * 0.12);
    ctx.fill();
    ctx.fillStyle = 'rgba(170,210,240,0.85)';
    roundRect(ctx, x - w * 0.24, baseY - h * 0.9, w * 0.48, h * 0.28, w * 0.06);
    ctx.fill();
    ctx.fillStyle = '#d8dce2';
    ctx.fillRect(x - w * 0.52, baseY - h * 0.26, w * 1.04, h * 0.07);
    ctx.fillStyle = '#e83a2a';
    ctx.fillRect(x - w * 0.46, baseY - h * 0.44, w * 0.1, h * 0.08);
    ctx.fillRect(x + w * 0.36, baseY - h * 0.44, w * 0.1, h * 0.08);
    ctx.restore();
  }

  function drawBicycle(ctx, x, baseY, w, color) {
    var r = w * 0.22;
    ctx.save();
    ctx.strokeStyle = '#2a2a30';
    ctx.lineWidth = Math.max(1.5, w * 0.035);
    ctx.beginPath(); ctx.arc(x - w * 0.28, baseY - r, r, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + w * 0.28, baseY - r, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = color || '#3a7ac8';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.28, baseY - r);
    ctx.lineTo(x - w * 0.05, baseY - r * 2.1);
    ctx.lineTo(x + w * 0.2, baseY - r * 2.1);
    ctx.lineTo(x + w * 0.28, baseY - r);
    ctx.moveTo(x - w * 0.05, baseY - r * 2.1);
    ctx.lineTo(x + w * 0.05, baseY - r);
    ctx.lineTo(x - w * 0.28, baseY - r);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + w * 0.2, baseY - r * 2.1); ctx.lineTo(x + w * 0.16, baseY - r * 2.5);
    ctx.moveTo(x + w * 0.08, baseY - r * 2.5); ctx.lineTo(x + w * 0.24, baseY - r * 2.5);
    ctx.moveTo(x - w * 0.08, baseY - r * 2.2); ctx.lineTo(x - w * 0.14, baseY - r * 2.35);
    ctx.stroke();
    ctx.restore();
  }

  function drawScooter(ctx, x, baseY, w, color, rider) {
    var h = w * 0.9;
    ctx.save();
    ctx.fillStyle = '#1a1a1e';
    ctx.beginPath(); ctx.arc(x - w * 0.3, baseY - h * 0.14, h * 0.14, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w * 0.3, baseY - h * 0.14, h * 0.14, 0, TAU); ctx.fill();
    ctx.fillStyle = color || '#d84a3a';
    roundRect(ctx, x - w * 0.42, baseY - h * 0.62, w * 0.84, h * 0.34, h * 0.12);
    ctx.fill();
    roundRect(ctx, x + w * 0.16, baseY - h * 0.95, w * 0.2, h * 0.45, h * 0.08);
    ctx.fill();
    ctx.strokeStyle = '#2a2a30';
    ctx.lineWidth = Math.max(1.5, w * 0.05);
    ctx.beginPath(); ctx.moveTo(x + w * 0.26, baseY - h * 0.95); ctx.lineTo(x + w * 0.14, baseY - h * 1.12); ctx.stroke();
    if (rider) {
      ctx.fillStyle = '#3a4a6a';
      roundRect(ctx, x - w * 0.12, baseY - h * 1.35, w * 0.32, h * 0.75, w * 0.1); ctx.fill();
      ctx.fillStyle = '#f0c8a0';
      ctx.beginPath(); ctx.arc(x + w * 0.04, baseY - h * 1.5, h * 0.16, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e8e8e8';
      ctx.beginPath(); ctx.arc(x + w * 0.04, baseY - h * 1.56, h * 0.17, Math.PI, 0); ctx.fill();
    }
    ctx.restore();
  }

  function drawRickshaw(ctx, x, baseY, w) {
    var h = w * 1.15;
    ctx.save();
    ctx.strokeStyle = '#2a2a30';
    ctx.lineWidth = Math.max(1.5, w * 0.04);
    ctx.beginPath(); ctx.arc(x - w * 0.34, baseY - h * 0.16, h * 0.16, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + w * 0.3, baseY - h * 0.16, h * 0.16, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#2f8a4a';
    roundRect(ctx, x - w * 0.1, baseY - h * 0.9, w * 0.62, h * 0.6, w * 0.08); ctx.fill();
    ctx.fillStyle = '#f2c230';
    roundRect(ctx, x - w * 0.16, baseY - h * 1.05, w * 0.74, h * 0.22, w * 0.1); ctx.fill();
    ctx.fillStyle = '#3a4a6a';
    roundRect(ctx, x - w * 0.42, baseY - h * 0.95, w * 0.26, h * 0.6, w * 0.08); ctx.fill();
    ctx.fillStyle = '#f0c8a0';
    ctx.beginPath(); ctx.arc(x - w * 0.29, baseY - h * 1.05, h * 0.13, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawTuktuk(ctx, x, baseY, w) {
    var h = w * 1.1;
    ctx.save();
    ctx.fillStyle = '#1a1a1e';
    ctx.beginPath(); ctx.arc(x - w * 0.28, baseY - h * 0.13, h * 0.13, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w * 0.3, baseY - h * 0.13, h * 0.13, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2f6fd0';
    roundRect(ctx, x - w * 0.42, baseY - h * 0.85, w * 0.84, h * 0.72, w * 0.12); ctx.fill();
    ctx.fillStyle = '#f2c230';
    roundRect(ctx, x - w * 0.44, baseY - h * 0.92, w * 0.88, h * 0.16, w * 0.08); ctx.fill();
    ctx.fillStyle = 'rgba(170,210,240,0.85)';
    ctx.fillRect(x - w * 0.3, baseY - h * 0.72, w * 0.6, h * 0.26);
    ctx.fillStyle = '#fff2b0';
    ctx.beginPath(); ctx.arc(x - w * 0.26, baseY - h * 0.36, h * 0.08, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w * 0.26, baseY - h * 0.36, h * 0.08, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawJeepney(ctx, x, baseY, w) {
    var h = w * 1.35;
    ctx.save();
    ctx.fillStyle = '#1a1a1e';
    ctx.fillRect(x - w * 0.42, baseY - h * 0.15, w * 0.16, h * 0.15);
    ctx.fillRect(x + w * 0.26, baseY - h * 0.15, w * 0.16, h * 0.15);
    ctx.fillStyle = '#c8ccd2';
    roundRect(ctx, x - w / 2, baseY - h * 0.95, w, h * 0.82, w * 0.08); ctx.fill();
    ctx.fillStyle = '#d8302a';
    ctx.fillRect(x - w * 0.46, baseY - h * 0.62, w * 0.92, h * 0.12);
    ctx.fillStyle = '#f2c230';
    ctx.fillRect(x - w * 0.46, baseY - h * 0.48, w * 0.92, h * 0.08);
    ctx.fillStyle = 'rgba(160,200,230,0.85)';
    ctx.fillRect(x - w * 0.38, baseY - h * 0.88, w * 0.76, h * 0.22);
    ctx.fillStyle = '#fff2b0';
    ctx.beginPath(); ctx.arc(x - w * 0.32, baseY - h * 0.34, h * 0.07, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w * 0.32, baseY - h * 0.34, h * 0.07, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawRoadtrain(ctx, x, baseY, w) {
    var h = w * 1.5;
    ctx.save();
    ctx.fillStyle = '#1a1a1e';
    ctx.fillRect(x - w * 0.42, baseY - h * 0.14, w * 0.16, h * 0.14);
    ctx.fillRect(x + w * 0.26, baseY - h * 0.14, w * 0.16, h * 0.14);
    ctx.fillStyle = '#e8e8e8';
    roundRect(ctx, x - w * 0.52, baseY - h * 0.72, w * 1.04, h * 0.58, w * 0.05); ctx.fill();
    ctx.fillStyle = '#d8302a';
    ctx.fillRect(x - w * 0.52, baseY - h * 0.5, w * 1.04, h * 0.1);
    ctx.fillStyle = '#3a6ab8';
    roundRect(ctx, x - w * 0.46, baseY - h * 0.98, w * 0.92, h * 0.5, w * 0.06); ctx.fill();
    ctx.fillStyle = 'rgba(160,200,230,0.85)';
    ctx.fillRect(x - w * 0.38, baseY - h * 0.92, w * 0.76, h * 0.24);
    ctx.fillStyle = '#fff2b0';
    ctx.fillRect(x - w * 0.44, baseY - h * 0.36, w * 0.12, h * 0.08);
    ctx.fillRect(x + w * 0.32, baseY - h * 0.36, w * 0.12, h * 0.08);
    ctx.restore();
  }

  function drawTram(ctx, x, baseY, w, color) {
    var h = w * 0.95;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(x, baseY, w * 0.52, w * 0.06, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = color || '#e8b830';
    roundRect(ctx, x - w / 2, baseY - h * 0.92, w, h * 0.86, w * 0.06); ctx.fill();
    ctx.fillStyle = '#f4f0e0';
    ctx.fillRect(x - w / 2, baseY - h * 0.62, w, h * 0.12);
    ctx.fillStyle = 'rgba(40,52,74,0.8)';
    for (var i = 0; i < 5; i++) ctx.fillRect(x - w * 0.42 + i * w * 0.17, baseY - h * 0.84, w * 0.12, h * 0.2);
    ctx.fillStyle = '#fff2b0';
    ctx.beginPath(); ctx.arc(x - w * 0.36, baseY - h * 0.32, h * 0.07, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w * 0.36, baseY - h * 0.32, h * 0.07, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a3a40';
    ctx.lineWidth = Math.max(1.5, w * 0.025);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.2, baseY - h * 0.92); ctx.lineTo(x, baseY - h * 1.12); ctx.lineTo(x + w * 0.2, baseY - h * 0.92);
    ctx.stroke();
    ctx.restore();
  }

  function drawQuadruped(ctx, x, baseY, h, o) {
    var bw = h * (o.bodyW || 0.95), bh = h * (o.bodyH || 0.42);
    var legH = h * (o.legH || 0.45);
    var by = baseY - legH;
    ctx.save();
    ctx.fillStyle = o.body;
    ctx.fillRect(x - bw * 0.36, by, Math.max(1.5, bw * 0.1), legH);
    ctx.fillRect(x - bw * 0.16, by, Math.max(1.5, bw * 0.1), legH);
    ctx.fillRect(x + bw * 0.1, by, Math.max(1.5, bw * 0.1), legH);
    ctx.fillRect(x + bw * 0.3, by, Math.max(1.5, bw * 0.1), legH);
    ctx.beginPath();
    ctx.ellipse(x, by - bh * 0.3, bw * 0.5, bh * 0.55, 0, 0, TAU);
    ctx.fill();
    if (o.hump) {
      ctx.beginPath();
      ctx.ellipse(x, by - bh * 0.85, bw * 0.22, bh * 0.42, 0, 0, TAU);
      ctx.fill();
    }
    var nx = x + bw * (o.neckX == null ? 0.38 : o.neckX);
    var ny = by - bh * (o.neckY == null ? 0.5 : o.neckY);
    var nh = h * (o.neckH || 0.3);
    ctx.strokeStyle = o.body;
    ctx.lineWidth = Math.max(2, bw * 0.16);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(nx, by - bh * 0.45);
    ctx.lineTo(nx + nh * 0.25, ny - nh);
    ctx.stroke();
    var hx = nx + nh * 0.25, hy = ny - nh;
    ctx.fillStyle = o.body;
    ctx.beginPath();
    ctx.ellipse(hx + h * 0.04, hy, h * 0.11, h * 0.075, 0.2, 0, TAU);
    ctx.fill();
    if (o.ears) {
      ctx.beginPath();
      ctx.moveTo(hx - h * 0.02, hy - h * 0.05); ctx.lineTo(hx - h * 0.06, hy - h * 0.05 - h * 0.12 * o.ears); ctx.lineTo(hx + h * 0.02, hy - h * 0.06);
      ctx.closePath(); ctx.fill();
    }
    if (o.antlers) {
      ctx.strokeStyle = o.antlers;
      ctx.lineWidth = Math.max(1.2, h * 0.025);
      ctx.beginPath();
      ctx.moveTo(hx, hy - h * 0.06); ctx.lineTo(hx - h * 0.08, hy - h * 0.24);
      ctx.moveTo(hx - h * 0.04, hy - h * 0.15); ctx.lineTo(hx - h * 0.14, hy - h * 0.18);
      ctx.moveTo(hx + h * 0.02, hy - h * 0.06); ctx.lineTo(hx + h * 0.1, hy - h * 0.22);
      ctx.stroke();
    }
    if (o.spots) {
      ctx.fillStyle = o.spots;
      for (var i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(x - bw * 0.3 + (i % 3) * bw * 0.28, by - bh * (0.35 + Math.floor(i / 3) * 0.3), Math.max(1, h * 0.035), 0, TAU);
        ctx.fill();
      }
    }
    if (o.tail) {
      ctx.strokeStyle = o.body;
      ctx.lineWidth = Math.max(1.5, h * 0.035);
      ctx.beginPath();
      ctx.moveTo(x - bw * 0.48, by - bh * 0.45);
      ctx.quadraticCurveTo(x - bw * 0.66, by - bh * 0.2, x - bw * 0.6, by + h * 0.02);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawAnimal(ctx, x, baseY, h, kind, seed) {
    var rng = mulberry32(seed || 31);
    if (kind === 'camel') {
      drawQuadruped(ctx, x, baseY, h, { body: '#c8a060', hump: true, legH: 0.55, neckH: 0.42, neckX: 0.4, ears: 0.5, tail: true });
    } else if (kind === 'donkey') {
      drawQuadruped(ctx, x, baseY, h, { body: '#8a8478', legH: 0.45, neckH: 0.3, ears: 1.4, tail: true });
    } else if (kind === 'llama') {
      drawQuadruped(ctx, x, baseY, h, { body: '#e8dcc0', legH: 0.5, neckH: 0.5, neckX: 0.36, ears: 1.1 });
    } else if (kind === 'cow') {
      var col = rng() < 0.5 ? '#e8e4dc' : '#8a5a3a';
      drawQuadruped(ctx, x, baseY, h, { body: col, legH: 0.42, neckH: 0.18, spots: col === '#e8e4dc' ? '#3a3530' : null, tail: true, ears: 0.5 });
    } else if (kind === 'horse') {
      drawQuadruped(ctx, x, baseY, h, { body: '#6a4a34', legH: 0.5, neckH: 0.36, neckX: 0.4, tail: true, ears: 0.7 });
    } else if (kind === 'roo') {
      ctx.save();
      ctx.fillStyle = '#a8764a';
      ctx.beginPath(); ctx.ellipse(x, baseY - h * 0.5, h * 0.2, h * 0.32, 0.3, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(x + h * 0.22, baseY - h * 0.86, h * 0.1, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + h * 0.18, baseY - h * 0.94); ctx.lineTo(x + h * 0.14, baseY - h * 1.1); ctx.lineTo(x + h * 0.26, baseY - h * 0.96); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#a8764a'; ctx.lineWidth = Math.max(2, h * 0.08); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - h * 0.06, baseY - h * 0.24); ctx.lineTo(x - h * 0.2, baseY);
      ctx.moveTo(x + h * 0.12, baseY - h * 0.24); ctx.lineTo(x + h * 0.1, baseY);
      ctx.moveTo(x - h * 0.14, baseY - h * 0.4); ctx.lineTo(x - h * 0.5, baseY - h * 0.06);
      ctx.stroke();
      ctx.restore();
    } else if (kind === 'wildlife') {
      var pickKind = Math.floor(rng() * 3);
      if (pickKind === 0) {
        // giraffe
        drawQuadruped(ctx, x, baseY, h * 1.25, { body: '#d8b060', legH: 0.55, neckH: 0.75, neckX: 0.34, spots: '#8a5a2a', ears: 0.5, tail: true });
      } else if (pickKind === 1) {
        // elephant
        ctx.save();
        ctx.fillStyle = '#8a8a90';
        roundRect(ctx, x - h * 0.5, baseY - h * 0.72, h * 0.95, h * 0.5, h * 0.14); ctx.fill();
        ctx.fillRect(x - h * 0.36, baseY - h * 0.3, h * 0.14, h * 0.3);
        ctx.fillRect(x + h * 0.2, baseY - h * 0.3, h * 0.14, h * 0.3);
        ctx.beginPath(); ctx.arc(x + h * 0.42, baseY - h * 0.58, h * 0.18, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(x + h * 0.2, baseY - h * 0.6, h * 0.12, h * 0.2, 0.2, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#8a8a90'; ctx.lineWidth = Math.max(2, h * 0.09); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x + h * 0.52, baseY - h * 0.48); ctx.quadraticCurveTo(x + h * 0.62, baseY - h * 0.3, x + h * 0.54, baseY - h * 0.16); ctx.stroke();
        ctx.restore();
      } else {
        // zebra
        drawQuadruped(ctx, x, baseY, h, { body: '#e8e8e4', legH: 0.45, neckH: 0.3, spots: '#2a2a30', tail: true, ears: 0.6 });
      }
    } else if (kind === 'gaucho') {
      drawQuadruped(ctx, x, baseY, h, { body: '#5a4030', legH: 0.5, neckH: 0.34, neckX: 0.4, tail: true, ears: 0.6 });
      ctx.fillStyle = '#2a2a30';
      roundRect(ctx, x - h * 0.08, baseY - h * 0.95, h * 0.2, h * 0.42, h * 0.06); ctx.fill();
      ctx.fillStyle = '#c8a070';
      ctx.beginPath(); ctx.arc(x + h * 0.02, baseY - h * 1.02, h * 0.09, 0, TAU); ctx.fill();
      ctx.fillStyle = '#3a2a1a';
      ctx.beginPath(); ctx.ellipse(x + h * 0.02, baseY - h * 1.08, h * 0.16, h * 0.04, 0, 0, TAU); ctx.fill();
    }
  }

  /* ==========================================================================
     PROP PAINTERS
     ========================================================================== */
  function propPos(env, inst) {
    var p = env.place(inst.x, inst.z);
    if (!env.visible(p.x, 260)) return null;
    return p;
  }

  var PAINTERS = {
    pine: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawPine(env.ctx, p.x, p.baseY, it.size * p.k, '#2f5a3a', it.seed);
    },
    palm: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawPalm(env.ctx, p.x, p.baseY, it.size * p.k, it.seed);
    },
    maple: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawMaple(env.ctx, p.x, p.baseY, it.size * p.k, it.seed);
    },
    eucalyptus: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawEucalyptus(env.ctx, p.x, p.baseY, it.size * p.k, it.seed);
    },
    acacia: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawAcacia(env.ctx, p.x, p.baseY, it.size * p.k, it.seed);
    },
    baobab: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawBaobab(env.ctx, p.x, p.baseY, it.size * p.k, it.seed);
    },
    cypress: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawCypress(env.ctx, p.x, p.baseY, it.size * p.k, it.seed);
    },
    bamboo: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawBamboo(env.ctx, p.x, p.baseY, it.size * p.k, it.seed);
    },
    fern: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawFern(env.ctx, p.x, p.baseY, it.size * p.k, it.seed);
    },
    stonepine: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawStonePine(env.ctx, p.x, p.baseY, it.size * p.k, it.seed);
    },
    cactus: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawCactus(env.ctx, p.x, p.baseY, it.size * p.k, it.seed);
    },
    agave: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawAgave(env.ctx, p.x, p.baseY, it.size * p.k, it.seed);
    },
    coffee: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawBush(env.ctx, p.x, p.baseY, it.size * p.k, it.seed, '#3f7a3a', '#d83a2a');
    },
    banksia: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawBush(env.ctx, p.x, p.baseY, it.size * p.k, it.seed, '#5a7a44', '#e8b040');
    },
    bougainvillea: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawBush(env.ctx, p.x, p.baseY, it.size * p.k, it.seed, '#4f7a44', '#d83a8a');
    },
    deadvlei: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawDeadvlei(env.ctx, p.x, p.baseY, it.size * p.k, it.seed);
    },
    cane: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k;
      for (var i = 0; i < 7; i++) {
        var bx = p.x + (i - 3) * h * 0.13;
        var bh = h * (0.8 + ((it.seed + i * 37) % 10) / 30);
        ctx.strokeStyle = i % 2 ? '#7fae4a' : '#96be5a';
        ctx.lineWidth = Math.max(1.5, h * 0.035);
        ctx.beginPath();
        ctx.moveTo(bx, p.baseY);
        ctx.quadraticCurveTo(bx + h * 0.05, p.baseY - bh * 0.5, bx + (i - 3) * h * 0.03, p.baseY - bh);
        ctx.stroke();
        ctx.fillStyle = '#6f9e44';
        ctx.beginPath();
        ctx.ellipse(bx + h * 0.08, p.baseY - bh * 0.72, h * 0.12, h * 0.025, -0.5, 0, TAU);
        ctx.fill();
      }
    },
    hoodoo: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 0.24;
      ctx.fillStyle = '#c8a078';
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.7, p.baseY);
      ctx.lineTo(p.x - w * 0.34, p.baseY - h * 0.82);
      ctx.lineTo(p.x + w * 0.34, p.baseY - h * 0.82);
      ctx.lineTo(p.x + w * 0.7, p.baseY);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b08860';
      ctx.fillRect(p.x + w * 0.05, p.baseY - h * 0.82, w * 0.3, h * 0.82);
      ctx.fillStyle = '#d8b890';
      ctx.beginPath();
      ctx.ellipse(p.x, p.baseY - h * 0.86, w * 0.52, h * 0.1, 0, 0, TAU);
      ctx.fill();
    },
    sandstone: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k;
      ctx.fillStyle = '#c88a5a';
      roundRect(ctx, p.x - h * 0.5, p.baseY - h * 0.7, h, h * 0.7, h * 0.16); ctx.fill();
      ctx.fillStyle = '#b0704a';
      roundRect(ctx, p.x - h * 0.2, p.baseY - h, h * 0.7, h * 0.75, h * 0.16); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,180,0.25)';
      roundRect(ctx, p.x - h * 0.4, p.baseY - h * 0.64, h * 0.5, h * 0.12, h * 0.06); ctx.fill();
    },
    mudbrick: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 1.25;
      ctx.fillStyle = '#b87a4a';
      ctx.fillRect(p.x - w / 2, p.baseY - h, w, h);
      ctx.fillStyle = '#a86a3e';
      ctx.fillRect(p.x + w * 0.1, p.baseY - h, w * 0.4, h);
      // crenellations
      ctx.fillStyle = '#b87a4a';
      for (var i = 0; i < 5; i++) ctx.fillRect(p.x - w / 2 + i * w * 0.21, p.baseY - h - h * 0.07, w * 0.12, h * 0.07);
      // tower
      ctx.fillStyle = '#c08454';
      ctx.fillRect(p.x - w * 0.16, p.baseY - h * 1.28, w * 0.32, h * 0.3);
      ctx.fillStyle = '#7a4a2a';
      for (var k = 0; k < 3; k++) ctx.fillRect(p.x - w * 0.3 + k * w * 0.26, p.baseY - h * 0.72, w * 0.1, h * 0.2);
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(p.x - w * 0.07, p.baseY - h * 0.3, w * 0.14, h * 0.3);
    },
    favela: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k;
      var cols = ['#d85a4a', '#e8b84a', '#4a8ad0', '#5ab86a', '#e88a4a', '#c85a9a'];
      var rng = mulberry32(it.seed);
      for (var i = 0; i < 4; i++) {
        var bw = h * (0.5 + rng() * 0.3), bh = h * (0.35 + rng() * 0.25);
        var bx = p.x - h * 0.5 + (i % 2) * h * 0.45 + (rng() - 0.5) * h * 0.1;
        var by = p.baseY - Math.floor(i / 2) * h * 0.32;
        ctx.fillStyle = cols[Math.floor(rng() * cols.length)];
        ctx.fillRect(bx, by - bh, bw, bh);
        ctx.fillStyle = 'rgba(30,20,20,0.45)';
        ctx.fillRect(bx + bw * 0.2, by - bh * 0.7, bw * 0.22, bh * 0.3);
        ctx.fillRect(bx + bw * 0.6, by - bh * 0.7, bw * 0.22, bh * 0.3);
      }
    },
    chalet: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 1.5;
      drawHouse(ctx, p.x, p.baseY, w, h * 0.55, { wall: '#c8a878', roof: '#5a4030', roofType: 'gable', windows: true, seed: it.seed, winW: 14, floorH: 14, door: '#4a3020' });
      ctx.fillStyle = '#f0ece0';
      ctx.fillRect(p.x - w / 2, p.baseY - h * 0.2, w, h * 0.2);
      ctx.fillStyle = '#d84a4a';
      ctx.fillRect(p.x - w * 0.36, p.baseY - h * 0.42, w * 0.3, h * 0.07);
      ctx.fillRect(p.x + w * 0.06, p.baseY - h * 0.42, w * 0.3, h * 0.07);
    },
    barn: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 1.4;
      drawHouse(ctx, p.x, p.baseY, w, h * 0.7, { wall: '#b83a30', roof: '#5a5a62', roofType: 'gable', windows: false, seed: it.seed });
      ctx.strokeStyle = '#f0ece0';
      ctx.lineWidth = Math.max(2, h * 0.035);
      ctx.strokeRect(p.x - w * 0.14, p.baseY - h * 0.36, w * 0.28, h * 0.36);
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.14, p.baseY - h * 0.36); ctx.lineTo(p.x + w * 0.14, p.baseY);
      ctx.moveTo(p.x + w * 0.14, p.baseY - h * 0.36); ctx.lineTo(p.x - w * 0.14, p.baseY);
      ctx.stroke();
    },
    chapel: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 0.9;
      drawHouse(ctx, p.x, p.baseY, w, h * 0.55, { wall: '#f0ece0', roof: '#8a4a3a', roofType: 'gable', windows: true, seed: it.seed, winW: 16, floorH: 16 });
      ctx.fillStyle = '#f0ece0';
      ctx.fillRect(p.x + w * 0.18, p.baseY - h, w * 0.26, h * 0.5);
      ctx.fillStyle = '#8a4a3a';
      ctx.beginPath();
      ctx.moveTo(p.x + w * 0.14, p.baseY - h); ctx.lineTo(p.x + w * 0.31, p.baseY - h * 1.28); ctx.lineTo(p.x + w * 0.48, p.baseY - h);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e8d8a0'; ctx.lineWidth = Math.max(1.5, h * 0.03);
      ctx.beginPath();
      ctx.moveTo(p.x + w * 0.31, p.baseY - h * 1.28); ctx.lineTo(p.x + w * 0.31, p.baseY - h * 1.42);
      ctx.moveTo(p.x + w * 0.26, p.baseY - h * 1.36); ctx.lineTo(p.x + w * 0.36, p.baseY - h * 1.36);
      ctx.stroke();
    },
    farmhouse: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 1.5;
      drawHouse(ctx, p.x, p.baseY, w, h * 0.6, { wall: '#f0e8d8', roof: '#b5533c', roofType: 'tile', windows: true, seed: it.seed, winW: 14, floorH: 14, chimney: true, door: '#6a4a34' });
    },
    haussmann: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 1.15;
      drawHouse(ctx, p.x, p.baseY, w, h * 0.82, { wall: '#e8dcc0', roof: '#5a6478', roofType: 'mansard', windows: true, seed: it.seed, winW: 12, floorH: 13, chimney: true, lit: env.scene.sky === 'night' ? 0.5 : 0.1 });
      // balconies
      ctx.fillStyle = 'rgba(40,40,48,0.75)';
      ctx.fillRect(p.x - w * 0.46, p.baseY - h * 0.34, w * 0.92, Math.max(1.5, h * 0.025));
      ctx.fillRect(p.x - w * 0.46, p.baseY - h * 0.58, w * 0.92, Math.max(1.5, h * 0.025));
    },
    'balcony-house': function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 1.1;
      drawHouse(ctx, p.x, p.baseY, w, h * 0.85, { wall: '#e0c8a0', roof: '#8a5a44', roofType: 'tile', windows: true, seed: it.seed, winW: 12, floorH: 13 });
      ctx.fillStyle = 'rgba(40,40,48,0.8)';
      for (var r = 0; r < 2; r++) {
        var y = p.baseY - h * (0.36 + r * 0.26);
        ctx.fillRect(p.x - w * 0.44, y, w * 0.88, Math.max(1.5, h * 0.03));
        for (var k = 0; k < 6; k++) ctx.fillRect(p.x - w * 0.44 + k * w * 0.16, y - h * 0.07, Math.max(1, w * 0.02), h * 0.07);
      }
    },
    'shutter-house': function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 1.2;
      drawHouse(ctx, p.x, p.baseY, w, h * 0.8, { wall: '#f0e4cc', roof: '#7a4a3a', roofType: 'gable', windows: false, seed: it.seed });
      var cols = ['#3a7ac8', '#3f9a6a', '#c84a4a', '#e8b030'];
      for (var r = 0; r < 2; r++) {
        for (var c = 0; c < 3; c++) {
          var wx = p.x - w * 0.36 + c * w * 0.27, wy = p.baseY - h * (0.66 - r * 0.28);
          ctx.fillStyle = 'rgba(30,40,70,0.6)';
          ctx.fillRect(wx, wy, w * 0.12, h * 0.16);
          ctx.fillStyle = cols[(c + r) % cols.length];
          ctx.fillRect(wx - w * 0.045, wy, w * 0.04, h * 0.16);
          ctx.fillRect(wx + w * 0.125, wy, w * 0.04, h * 0.16);
        }
      }
    },
    'tile-house': function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 1.15;
      drawHouse(ctx, p.x, p.baseY, w, h * 0.85, { wall: '#f0ece0', roof: '#b5533c', roofType: 'tile', windows: true, seed: it.seed, winW: 13, floorH: 13 });
      ctx.fillStyle = '#3a6ab8';
      ctx.fillRect(p.x - w * 0.44, p.baseY - h * 0.42, w * 0.88, h * 0.2);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = Math.max(1, h * 0.015);
      for (var i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(p.x - w * 0.34 + i * w * 0.17, p.baseY - h * 0.32, h * 0.05, 0, TAU);
        ctx.stroke();
      }
    },
    'carved-door-house': function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 1.2;
      drawHouse(ctx, p.x, p.baseY, w, h * 0.85, { wall: '#f0e8d8', roof: '#8a5a44', roofType: 'flat', windows: true, seed: it.seed, winW: 14, floorH: 15 });
      ctx.fillStyle = '#5a3a22';
      roundRect(ctx, p.x - w * 0.12, p.baseY - h * 0.42, w * 0.24, h * 0.42, w * 0.06); ctx.fill();
      ctx.strokeStyle = '#c8a050'; ctx.lineWidth = Math.max(1.5, h * 0.02);
      ctx.strokeRect(p.x - w * 0.09, p.baseY - h * 0.38, w * 0.18, h * 0.34);
      ctx.beginPath();
      ctx.moveTo(p.x, p.baseY - h * 0.38); ctx.lineTo(p.x, p.baseY - h * 0.04);
      ctx.stroke();
    },
    'art-deco': function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 1.1;
      drawHouse(ctx, p.x, p.baseY, w, h * 0.85, { wall: '#f0e0d0', roof: '#e8d8c8', roofType: 'flat', windows: true, seed: it.seed, winW: 12, floorH: 13 });
      ctx.fillStyle = '#5ac8c0';
      ctx.fillRect(p.x - w * 0.44, p.baseY - h * 0.3, w * 0.88, h * 0.06);
      ctx.fillRect(p.x - w * 0.44, p.baseY - h * 0.62, w * 0.88, h * 0.06);
      ctx.fillStyle = '#f0a0a8';
      ctx.fillRect(p.x - w * 0.1, p.baseY - h * 0.9, w * 0.2, h * 0.1);
    },
    shophouse: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 0.62;
      var cols = ['#e8c86a', '#e89a8a', '#8ac8c0', '#f0d8a8', '#d8a0b8', '#a8d0b0'];
      var col = cols[it.seed % cols.length];
      drawHouse(ctx, p.x, p.baseY, w, h, { wall: col, roof: '#8a8478', roofType: 'flat', windows: true, seed: it.seed, winW: 12, floorH: 13, awning: '#c84a3a' });
      ctx.fillStyle = '#2a2a30';
      ctx.fillRect(p.x - w * 0.3, p.baseY - h * 0.24, w * 0.6, h * 0.24);
      ctx.fillStyle = '#f2e8c8';
      ctx.fillRect(p.x - w * 0.36, p.baseY - h * 0.36, w * 0.72, h * 0.1);
    },
    machiya: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 1.1;
      drawHouse(ctx, p.x, p.baseY, w, h * 0.8, { wall: '#5a4636', roof: '#3a3a44', roofType: 'gable', windows: false, seed: it.seed });
      ctx.fillStyle = '#3a2e24';
      for (var i = 0; i < 7; i++) ctx.fillRect(p.x - w * 0.4 + i * w * 0.115, p.baseY - h * 0.62, Math.max(1.5, w * 0.035), h * 0.5);
      ctx.fillStyle = '#d8c8a8';
      ctx.fillRect(p.x - w * 0.42, p.baseY - h * 0.68, w * 0.84, h * 0.08);
      ctx.fillStyle = '#c84a3a';
      ctx.beginPath(); ctx.arc(p.x + w * 0.34, p.baseY - h * 0.5, Math.max(2, h * 0.05), 0, TAU); ctx.fill();
    },
    cafe: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 1.7;
      drawHouse(ctx, p.x, p.baseY, w, h * 0.72, { wall: '#f0e4cc', roof: '#6a5a4a', roofType: 'flat', windows: true, seed: it.seed, winW: 16, floorH: 16 });
      // striped awning
      for (var i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 ? '#f4f0e8' : '#d8403a';
        ctx.fillRect(p.x - w * 0.52 + i * w * 0.13, p.baseY - h * 0.5, w * 0.13, h * 0.14);
      }
      ctx.fillStyle = '#2a2a30';
      ctx.fillRect(p.x - w * 0.4, p.baseY - h * 0.36, w * 0.8, h * 0.36);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = '700 ' + Math.max(5, h * 0.1).toFixed(1) + 'px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CAFÉ', p.x, p.baseY - h * 0.6);
      // tables
      ctx.fillStyle = '#4a3a2a';
      ctx.fillRect(p.x - w * 0.34, p.baseY - h * 0.1, w * 0.2, h * 0.04);
      ctx.fillRect(p.x + w * 0.14, p.baseY - h * 0.1, w * 0.2, h * 0.04);
      ctx.fillRect(p.x - w * 0.25, p.baseY - h * 0.1, Math.max(1.5, w * 0.02), h * 0.1);
      ctx.fillRect(p.x + w * 0.23, p.baseY - h * 0.1, Math.max(1.5, w * 0.02), h * 0.1);
    },
    ger: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 1.35;
      ctx.fillStyle = '#f0ece2';
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2, p.baseY);
      ctx.lineTo(p.x - w / 2, p.baseY - h * 0.55);
      ctx.quadraticCurveTo(p.x, p.baseY - h * 1.08, p.x + w / 2, p.baseY - h * 0.55);
      ctx.lineTo(p.x + w / 2, p.baseY);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d8403a';
      ctx.fillRect(p.x - w * 0.1, p.baseY - h * 0.5, w * 0.2, h * 0.5);
      ctx.fillStyle = '#3a6ab8';
      ctx.fillRect(p.x - w * 0.5, p.baseY - h * 0.56, w, h * 0.06);
      ctx.fillStyle = '#c8a040';
      ctx.beginPath(); ctx.arc(p.x, p.baseY - h * 0.86, h * 0.07, 0, TAU); ctx.fill();
    },
    bure: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 1.5;
      ctx.fillStyle = '#8a6a44';
      ctx.fillRect(p.x - w * 0.36, p.baseY - h * 0.45, w * 0.72, h * 0.45);
      ctx.fillStyle = '#c8a050';
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.56, p.baseY - h * 0.42);
      ctx.lineTo(p.x, p.baseY - h * 1.05);
      ctx.lineTo(p.x + w * 0.56, p.baseY - h * 0.42);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(p.x - w * 0.08, p.baseY - h * 0.32, w * 0.16, h * 0.32);
    },
    tent: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 2.2;
      ctx.fillStyle = '#4a3a30';
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2, p.baseY);
      ctx.lineTo(p.x - w * 0.32, p.baseY - h * 0.7);
      ctx.lineTo(p.x + w * 0.32, p.baseY - h * 0.7);
      ctx.lineTo(p.x + w / 2, p.baseY);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c84a3a';
      ctx.fillRect(p.x - w * 0.3, p.baseY - h * 0.5, w * 0.6, h * 0.08);
      ctx.fillStyle = '#e8c060';
      ctx.fillRect(p.x - w * 0.3, p.baseY - h * 0.38, w * 0.6, h * 0.06);
      ctx.strokeStyle = '#6a5a4a'; ctx.lineWidth = Math.max(1.5, h * 0.04);
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.32, p.baseY - h * 0.7); ctx.lineTo(p.x - w * 0.32, p.baseY);
      ctx.moveTo(p.x + w * 0.32, p.baseY - h * 0.7); ctx.lineTo(p.x + w * 0.32, p.baseY);
      ctx.stroke();
    },
    spire: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 0.22;
      ctx.fillStyle = '#b8a890';
      ctx.fillRect(p.x - w / 2, p.baseY - h * 0.45, w, h * 0.45);
      ctx.fillStyle = '#3a3a48';
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.62, p.baseY - h * 0.45);
      ctx.lineTo(p.x, p.baseY - h);
      ctx.lineTo(p.x + w * 0.62, p.baseY - h * 0.45);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c8b8a0';
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.3, p.baseY - h * 0.45); ctx.lineTo(p.x - w * 0.42, p.baseY - h * 0.72); ctx.lineTo(p.x - w * 0.12, p.baseY - h * 0.45);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(p.x + w * 0.3, p.baseY - h * 0.45); ctx.lineTo(p.x + w * 0.42, p.baseY - h * 0.72); ctx.lineTo(p.x + w * 0.12, p.baseY - h * 0.45);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a2a36';
      ctx.fillRect(p.x - w * 0.1, p.baseY - h * 0.3, w * 0.2, h * 0.14);
    },
    'dome-house': function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 1.3;
      ctx.fillStyle = '#f7f5f0';
      ctx.fillRect(p.x - w / 2, p.baseY - h * 0.62, w, h * 0.62);
      ctx.fillStyle = '#e8e6e0';
      ctx.fillRect(p.x + w * 0.1, p.baseY - h * 0.62, w * 0.4, h * 0.62);
      ctx.fillStyle = '#2f6fd0';
      ctx.beginPath();
      ctx.ellipse(p.x, p.baseY - h * 0.62, w * 0.34, h * 0.36, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#2a5fc0';
      ctx.fillRect(p.x - w * 0.05, p.baseY - h * 1.02, w * 0.1, h * 0.08);
      ctx.fillStyle = '#2f6fd0';
      ctx.fillRect(p.x - w * 0.08, p.baseY - h * 0.34, w * 0.16, h * 0.34);
    },
    vending: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 0.55;
      ctx.fillStyle = '#e8e8ec';
      ctx.fillRect(p.x - w / 2, p.baseY - h, w, h);
      ctx.fillStyle = '#d8302a';
      ctx.fillRect(p.x - w / 2, p.baseY - h, w, h * 0.16);
      ctx.fillStyle = '#bfe4ff';
      ctx.fillRect(p.x - w * 0.38, p.baseY - h * 0.78, w * 0.76, h * 0.42);
      ctx.fillStyle = '#2a2a30';
      ctx.fillRect(p.x - w * 0.34, p.baseY - h * 0.26, w * 0.68, h * 0.12);
      ctx.fillStyle = '#f2c230';
      ctx.fillRect(p.x - w * 0.3, p.baseY - h * 0.64, w * 0.16, h * 0.1);
      ctx.fillRect(p.x - w * 0.08, p.baseY - h * 0.64, w * 0.16, h * 0.1);
      ctx.fillRect(p.x + w * 0.14, p.baseY - h * 0.64, w * 0.16, h * 0.1);
    },
    ubahn: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k;
      var s = h * 0.42;
      ctx.fillStyle = '#6a6e76';
      ctx.fillRect(p.x - Math.max(1.5, s * 0.06), p.baseY - h, Math.max(3, s * 0.12), h);
      ctx.fillStyle = '#1f5fc8';
      roundRect(ctx, p.x - s / 2, p.baseY - h - s * 0.1, s, s, s * 0.12); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 ' + (s * 0.78).toFixed(1) + 'px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('U', p.x, p.baseY - h - s * 0.1 + s * 0.54);
    },
    lantern: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k;
      ctx.fillStyle = '#4a3a2a';
      ctx.fillRect(p.x - Math.max(1.5, h * 0.03), p.baseY - h, Math.max(3, h * 0.06), h);
      ctx.fillRect(p.x - h * 0.3, p.baseY - h, h * 0.6, Math.max(1.5, h * 0.04));
      ctx.fillStyle = '#e03a2a';
      ctx.beginPath(); ctx.ellipse(p.x - h * 0.24, p.baseY - h * 0.8, h * 0.1, h * 0.14, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(p.x + h * 0.24, p.baseY - h * 0.8, h * 0.1, h * 0.14, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,150,0.5)';
      ctx.beginPath(); ctx.arc(p.x - h * 0.24, p.baseY - h * 0.8, h * 0.05, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x + h * 0.24, p.baseY - h * 0.8, h * 0.05, 0, TAU); ctx.fill();
    },
    laundry: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 1.6;
      ctx.strokeStyle = '#6a5a4a'; ctx.lineWidth = Math.max(2, h * 0.04);
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2, p.baseY); ctx.lineTo(p.x - w / 2, p.baseY - h);
      ctx.moveTo(p.x + w / 2, p.baseY); ctx.lineTo(p.x + w / 2, p.baseY - h);
      ctx.stroke();
      ctx.strokeStyle = '#d8d4c8'; ctx.lineWidth = Math.max(1, h * 0.02);
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2, p.baseY - h * 0.95);
      ctx.quadraticCurveTo(p.x, p.baseY - h * 0.82, p.x + w / 2, p.baseY - h * 0.95);
      ctx.stroke();
      var cols = ['#e84a5a', '#f2c230', '#4a8ad0', '#f0f0f0', '#5ab86a', '#e88a4a'];
      for (var i = 0; i < 6; i++) {
        var t = (i + 0.5) / 6;
        var x = p.x - w / 2 + t * w;
        var y = p.baseY - h * (0.95 - 0.13 * 4 * t * (1 - t));
        ctx.fillStyle = cols[i % cols.length];
        ctx.fillRect(x - w * 0.05, y, w * 0.1, h * 0.22);
      }
    },
    prayerflags: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, h = it.size * p.k, w = h * 1.5;
      ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = Math.max(2, h * 0.035);
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2, p.baseY); ctx.lineTo(p.x - w / 2, p.baseY - h);
      ctx.moveTo(p.x + w / 2, p.baseY); ctx.lineTo(p.x + w / 2, p.baseY - h * 0.9);
      ctx.stroke();
      var cols = ['#3a6ad8', '#f0f0f0', '#d83a3a', '#3aa85a', '#f2c230'];
      ctx.strokeStyle = '#4a4a4a'; ctx.lineWidth = Math.max(1, h * 0.015);
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2, p.baseY - h * 0.96);
      ctx.quadraticCurveTo(p.x, p.baseY - h * 0.78, p.x + w / 2, p.baseY - h * 0.88);
      ctx.stroke();
      for (var i = 0; i < 9; i++) {
        var t = (i + 0.5) / 9;
        var x = p.x - w / 2 + t * w;
        var y = p.baseY - h * (0.96 - 0.18 * 4 * t * (1 - t) * 0.9 - 0.08 * t);
        ctx.fillStyle = cols[i % cols.length];
        ctx.beginPath();
        ctx.moveTo(x - w * 0.035, y); ctx.lineTo(x + w * 0.035, y); ctx.lineTo(x, y + h * 0.14);
        ctx.closePath(); ctx.fill();
      }
    },
    billboard: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, w = it.size * p.k, h = w * 0.5;
      var bottom = p.baseY - 3.2 * p.k, top = bottom - h;
      ctx.fillStyle = '#5a5e66';
      ctx.fillRect(p.x - w * 0.3, bottom, Math.max(2, 0.16 * p.k), 3.2 * p.k);
      ctx.fillRect(p.x + w * 0.3 - Math.max(2, 0.16 * p.k), bottom, Math.max(2, 0.16 * p.k), 3.2 * p.k);
      var pal = [['#5a3fd0', '#c03fa0'], ['#0f7a8a', '#2fb0c0'], ['#c03a5a', '#f08a3a'], ['#1f5fc8', '#5a9af0']];
      var pr = pal[it.seed % pal.length];
      var g = ctx.createLinearGradient(p.x - w / 2, top, p.x + w / 2, bottom);
      g.addColorStop(0, pr[0]); g.addColorStop(1, pr[1]);
      ctx.fillStyle = g;
      roundRect(ctx, p.x - w / 2, top, w, h, 0.1 * p.k); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = Math.max(1.5, 0.06 * p.k); ctx.stroke();
      var words = ['CITY', 'NEWS', 'MUSIC', 'SPORT', 'COFFEE', 'RADIO', 'TRAVEL', 'SHOP'];
      var word = words[(it.seed + hashStr(env.loc.id)) % words.length];
      var tld = env.scene.tld || '.com';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 ' + (h * 0.34).toFixed(1) + 'px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(word, p.x, top + h * 0.36);
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '700 ' + (h * 0.17).toFixed(1) + 'px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('www.' + word.toLowerCase() + tld, p.x, top + h * 0.72);
    },
    steam: function (env, it) {
      var ctx = env.ctx, p = env.place(it.x, it.z);
      if (!env.visible(p.x, 120)) return;
      var k = p.k;
      ctx.save();
      for (var i = 0; i < 7; i++) {
        var ph = (env.t * 0.25 + i * 0.16) % 1;
        var x = p.x + Math.sin(i * 1.9 + env.t * 0.5) * 0.5 * k + ph * 0.8 * k;
        var y = p.baseY - ph * 4.5 * k;
        var r = (0.35 + ph * 1.2) * k;
        ctx.fillStyle = 'rgba(240,244,250,' + (0.42 * (1 - ph)).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      }
      ctx.restore();
    },
    balloon: function (env, it) {
      var ctx = env.ctx;
      var x = env.sx(it.bearing + Math.sin(env.t * 0.05 + it.seed) * 2);
      var y = env.hy - it.elev * env.ppd + Math.sin(env.t * 0.3 + it.seed) * 4;
      var r = it.size * env.ppd * 0.5;
      if (x < -r * 2 || x > env.W + r * 2) return;
      var cols = [['#e84a3a', '#f2c230'], ['#3a6ad8', '#f0f0f0'], ['#e86aa0', '#f2c230'], ['#3aa85a', '#f2c230'], ['#f08a3a', '#f0f0f0']];
      var c = cols[it.seed % cols.length];
      ctx.save();
      // envelope
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.62, r * 0.78, 0, 0, TAU);
      ctx.fillStyle = c[0];
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.62, r * 0.78, 0, 0, TAU);
      ctx.clip();
      ctx.fillStyle = c[1];
      ctx.fillRect(x - r * 0.16, y - r, r * 0.32, r * 2);
      ctx.fillRect(x - r * 0.62, y - r * 0.2, r * 1.24, r * 0.2);
      ctx.restore();
      // basket
      ctx.strokeStyle = '#4a3a2a'; ctx.lineWidth = Math.max(1, r * 0.04);
      ctx.beginPath();
      ctx.moveTo(x - r * 0.2, y + r * 0.74); ctx.lineTo(x - r * 0.12, y + r * 1.02);
      ctx.moveTo(x + r * 0.2, y + r * 0.74); ctx.lineTo(x + r * 0.12, y + r * 1.02);
      ctx.stroke();
      ctx.fillStyle = '#6a4a2a';
      ctx.fillRect(x - r * 0.14, y + r * 1.0, r * 0.28, r * 0.2);
      ctx.restore();
    },
    turbine: function (env, it) {
      var ctx = env.ctx;
      var x = env.sx(it.bearing);
      var hy = env.hyAt(0.95);
      var h = it.size * env.ppd * 0.5;
      if (x < -h || x > env.W + h) return;
      var baseY = hy + 0.2 * env.ppd;
      ctx.save();
      ctx.strokeStyle = '#eef0f2';
      ctx.lineWidth = Math.max(2, h * 0.035);
      ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x, baseY - h); ctx.stroke();
      ctx.fillStyle = '#f4f6f8';
      ctx.beginPath(); ctx.arc(x, baseY - h, Math.max(2, h * 0.035), 0, TAU); ctx.fill();
      ctx.strokeStyle = '#f4f6f8';
      ctx.lineWidth = Math.max(1.5, h * 0.025);
      var rot = env.t * 0.9 + it.seed;
      for (var i = 0; i < 3; i++) {
        var a = rot + i * TAU / 3;
        ctx.beginPath();
        ctx.moveTo(x, baseY - h);
        ctx.lineTo(x + Math.cos(a) * h * 0.42, baseY - h + Math.sin(a) * h * 0.42);
        ctx.stroke();
      }
      ctx.restore();
    },
    waterfall: function (env, it) {
      var ctx = env.ctx, ppd = env.ppd;
      var x = env.sx(it.bearing);
      if (x < -80 || x > env.W + 80) return;
      var hy = env.hyAt(0.94);
      var h = it.size * ppd * 0.5;
      ctx.save();
      var g = ctx.createLinearGradient(0, hy - h, 0, hy);
      g.addColorStop(0, 'rgba(240,248,255,0.9)');
      g.addColorStop(1, 'rgba(220,236,250,0.55)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - h * 0.12, hy - h);
      ctx.lineTo(x + h * 0.12, hy - h);
      ctx.lineTo(x + h * 0.2, hy);
      ctx.lineTo(x - h * 0.2, hy);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (var i = 0; i < 4; i++) {
        var ph = (env.t * 0.4 + i * 0.25) % 1;
        ctx.beginPath(); ctx.arc(x + (i - 1.5) * h * 0.1, hy - ph * h * 0.15, h * (0.08 + ph * 0.1), 0, TAU); ctx.fill();
      }
      ctx.restore();
    },
    glacier: function (env, it) {
      var ctx = env.ctx, ppd = env.ppd;
      var x = env.sx(it.bearing);
      if (x < -300 || x > env.W + 300) return;
      var hy = env.hyAt(0.94);
      var w = 16 * ppd, h = 5.5 * ppd;
      ctx.save();
      var g = ctx.createLinearGradient(0, hy - h, 0, hy);
      g.addColorStop(0, '#f4f9ff'); g.addColorStop(0.5, '#bfe0f4'); g.addColorStop(1, '#7fb0d8');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - w / 2, hy);
      ctx.quadraticCurveTo(x - w * 0.3, hy - h * 0.9, x, hy - h);
      ctx.quadraticCurveTo(x + w * 0.3, hy - h * 0.85, x + w / 2, hy);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(90,140,190,0.5)'; ctx.lineWidth = 1.5;
      for (var i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(x - w * 0.3 + i * w * 0.18, hy - h * 0.8);
        ctx.lineTo(x - w * 0.36 + i * w * 0.2, hy);
        ctx.stroke();
      }
      ctx.restore();
    },
    ferry: function (env, it) {
      var ctx = env.ctx, ppd = env.ppd;
      var x = env.sx(it.bearing + Math.sin(env.t * 0.08 + it.seed) * 3);
      if (x < -100 || x > env.W + 100) return;
      var hy = env.hyAt(0.96);
      var w = 5.5 * ppd, h = 1.8 * ppd;
      ctx.save();
      ctx.fillStyle = '#f4f6f8';
      ctx.beginPath();
      ctx.moveTo(x - w / 2, hy + 0.1 * ppd);
      ctx.lineTo(x - w * 0.42, hy - h * 0.45);
      ctx.lineTo(x + w * 0.42, hy - h * 0.45);
      ctx.lineTo(x + w / 2, hy + 0.1 * ppd);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2f8a5a';
      ctx.fillRect(x - w * 0.3, hy - h * 0.95, w * 0.6, h * 0.5);
      ctx.fillStyle = '#f2c230';
      ctx.fillRect(x - w * 0.08, hy - h * 1.25, w * 0.16, h * 0.32);
      ctx.fillStyle = 'rgba(40,60,90,0.6)';
      ctx.fillRect(x - w * 0.24, hy - h * 0.8, w * 0.48, h * 0.14);
      ctx.restore();
    },
    boat: function (env, it) {
      var ctx = env.ctx, ppd = env.ppd;
      var x = env.sx(it.bearing + Math.sin(env.t * 0.1 + it.seed) * 2);
      if (x < -60 || x > env.W + 60) return;
      var hy = env.hyAt(0.96);
      var w = 2.2 * ppd;
      ctx.save();
      ctx.fillStyle = '#f0f0ec';
      ctx.beginPath();
      ctx.moveTo(x - w / 2, hy + 0.05 * ppd);
      ctx.lineTo(x - w * 0.3, hy - w * 0.18);
      ctx.lineTo(x + w * 0.3, hy - w * 0.18);
      ctx.lineTo(x + w / 2, hy + 0.05 * ppd);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d8403a';
      ctx.fillRect(x - w * 0.04, hy - w * 0.75, w * 0.08, w * 0.58);
      ctx.beginPath();
      ctx.moveTo(x + w * 0.05, hy - w * 0.72); ctx.lineTo(x + w * 0.38, hy - w * 0.24); ctx.lineTo(x + w * 0.05, hy - w * 0.24);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    },
    'classic-car': function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var cols = ['#e05a7a', '#4ab8c8', '#f2c230', '#e8e8e8', '#c84a3a', '#5a9a6a'];
      drawClassicCar(env.ctx, p.x, p.baseY, 1.9 * p.k, cols[it.seed % cols.length]);
    },
    bicycle: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var cols = ['#3a7ac8', '#d8403a', '#3a9a6a', '#2a2a30', '#e8b030'];
      drawBicycle(env.ctx, p.x, p.baseY, 1.7 * p.k, cols[it.seed % cols.length]);
    },
    scooter: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var cols = ['#d84a3a', '#3a7ac8', '#f0f0f0', '#2a2a30', '#e8b030'];
      drawScooter(env.ctx, p.x, p.baseY, 1.7 * p.k, cols[it.seed % cols.length], it.variant > 0.45);
    },
    rickshaw: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawRickshaw(env.ctx, p.x, p.baseY, 1.9 * p.k);
    },
    tuktuk: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawTuktuk(env.ctx, p.x, p.baseY, 1.8 * p.k);
    },
    tram: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawTram(env.ctx, p.x, p.baseY, 11 * p.k, it.seed % 2 ? '#e8b830' : '#d8403a');
    },
    camel: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawAnimal(env.ctx, p.x, p.baseY, it.size * p.k, 'camel', it.seed);
    },
    donkey: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawAnimal(env.ctx, p.x, p.baseY, it.size * p.k, 'donkey', it.seed);
    },
    llama: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawAnimal(env.ctx, p.x, p.baseY, it.size * p.k, 'llama', it.seed);
    },
    cow: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawAnimal(env.ctx, p.x, p.baseY, it.size * p.k, 'cow', it.seed);
    },
    horse: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawAnimal(env.ctx, p.x, p.baseY, it.size * p.k, 'horse', it.seed);
    },
    roo: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawAnimal(env.ctx, p.x, p.baseY, it.size * p.k, 'roo', it.seed);
    },
    wildlife: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawAnimal(env.ctx, p.x, p.baseY, it.size * p.k, 'wildlife', it.seed);
    },
    gaucho: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      drawAnimal(env.ctx, p.x, p.baseY, it.size * p.k, 'gaucho', it.seed);
    },
    toboggan: function (env, it) {
      var p = propPos(env, it); if (!p) return;
      var ctx = env.ctx, w = it.size * p.k;
      ctx.save();
      ctx.strokeStyle = '#b8bdc6'; ctx.lineWidth = Math.max(2, w * 0.08);
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.5, p.baseY - w * 0.5);
      ctx.quadraticCurveTo(p.x, p.baseY - w * 0.1, p.x + w * 0.6, p.baseY - w * 0.02);
      ctx.stroke();
      ctx.fillStyle = '#d8403a';
      roundRect(ctx, p.x - w * 0.1, p.baseY - w * 0.42, w * 0.34, w * 0.16, w * 0.05); ctx.fill();
      ctx.restore();
    }
  };

  /* Layout definitions for every prop name in the location data. */
  var PROP_DEFS = {
    billboards: { n: 2, zone: 'roadside', off: 9, offVar: 4, zMin: 70, zMax: 115, size: 9, spreadZ: true, oneSide: true, side: 1, painter: 'billboard' },
    steam: { n: 2, zone: 'roadside', off: 1.2, offVar: 2, zMin: 8, zMax: 18, size: 3, layer: 'sky', painter: 'steam' },
    cactus: { n: 5, zone: 'roadside', off: 3, offVar: 9, zMin: 7, zMax: 55, size: 4.2, painter: 'cactus' },
    cacti: { n: 5, zone: 'roadside', off: 3, offVar: 9, zMin: 7, zMax: 55, size: 3.4, painter: 'cactus' },
    barn: { n: 1, zone: 'roadside', side: -1, both: false, off: 11, offVar: 6, zMin: 24, zMax: 36, size: 9, painter: 'barn' },
    maples: { n: 10, zone: 'roadside', off: 3, offVar: 11, zMin: 9, zMax: 75, size: 8.5, painter: 'maple' },
    pines: { n: 14, zone: 'roadside', off: 3, offVar: 14, zMin: 9, zMax: 90, size: 10, painter: 'pine' },
    palms: { n: 10, zone: 'roadside', off: 2.6, offVar: 8, zMin: 8, zMax: 65, size: 8.5, painter: 'palm' },
    'classic-cars': { n: 3, zone: 'roadside', off: 0.6, offVar: 0.5, zMin: 7, zMax: 22, size: 4.6, painter: 'classic-car' },
    favelas: { n: 8, zone: 'scatter', rMin: 42, rMax: 95, size: 8, painter: 'favela' },
    llamas: { n: 3, zone: 'roadside', off: 3, offVar: 5, zMin: 9, zMax: 32, size: 1.6, painter: 'llama' },
    coffee: { n: 10, zone: 'roadside', off: 2.6, offVar: 8, zMin: 5, zMax: 42, size: 1.8, painter: 'coffee' },
    haussmann: { n: 5, zone: 'roadside', off: 8, offVar: 3, zMin: 28, zMax: 90, size: 10, painter: 'haussmann' },
    cafe: { n: 1, zone: 'roadside', side: 1, both: false, off: 6.5, offVar: 1, zMin: 20, zMax: 24, size: 4.6, painter: 'cafe' },
    'u-bahn': { n: 1, zone: 'roadside', side: -1, both: false, off: 2.6, offVar: 0.5, zMin: 12, zMax: 14, size: 3.4, painter: 'ubahn' },
    'stone-pines': { n: 6, zone: 'roadside', off: 3, offVar: 10, zMin: 9, zMax: 60, size: 10, painter: 'stonepine' },
    scooters: { n: 3, zone: 'roadside', off: 1.2, offVar: 1.5, zMin: 6, zMax: 24, size: 1.7, painter: 'scooter' },
    balconies: { n: 4, zone: 'roadside', off: 8, offVar: 3, zMin: 26, zMax: 62, size: 9, painter: 'balcony-house' },
    bicycles: { n: 4, zone: 'roadside', off: 1.2, offVar: 1, zMin: 5, zMax: 20, size: 1.7, painter: 'bicycle' },
    cows: { n: 4, zone: 'roadside', off: 5, offVar: 10, zMin: 11, zMax: 42, size: 1.5, painter: 'cow' },
    chalets: { n: 4, zone: 'roadside', off: 8, offVar: 8, zMin: 22, zMax: 62, size: 7, painter: 'chalet' },
    tram: { n: 1, zone: 'roadside', side: 1, both: false, off: 5.6, offVar: 0.6, zMin: 34, zMax: 40, size: 9, painter: 'tram' },
    spires: { n: 3, zone: 'scatter', rMin: 46, rMax: 82, size: 30, painter: 'spire' },
    domes: { n: 5, zone: 'scatter', rMin: 14, rMax: 42, size: 6, painter: 'dome-house' },
    donkeys: { n: 2, zone: 'roadside', off: 3, offVar: 3, zMin: 9, zMax: 26, size: 1.4, painter: 'donkey' },
    bougainvillea: { n: 4, zone: 'roadside', off: 4, offVar: 3, zMin: 8, zMax: 30, size: 3, painter: 'bougainvillea' },
    tiles: { n: 3, zone: 'roadside', off: 7.5, offVar: 2.5, zMin: 22, zMax: 52, size: 7.5, painter: 'tile-house' },
    laundry: { n: 2, zone: 'roadside', off: 4, offVar: 2, zMin: 10, zMax: 22, size: 4, painter: 'laundry' },
    chapel: { n: 1, zone: 'roadside', side: 1, both: false, off: 13, offVar: 4, zMin: 30, zMax: 40, size: 8, painter: 'chapel' },
    camels: { n: 2, zone: 'roadside', off: 4, offVar: 6, zMin: 11, zMax: 32, size: 2.2, painter: 'camel' },
    acacia: { n: 6, zone: 'roadside', off: 4, offVar: 14, zMin: 10, zMax: 75, size: 8, painter: 'acacia' },
    wildlife: { n: 4, zone: 'roadside', off: 6, offVar: 14, zMin: 15, zMax: 52, size: 2.8, painter: 'wildlife' },
    mudbrick: { n: 4, zone: 'scatter', rMin: 22, rMax: 62, size: 9, painter: 'mudbrick' },
    deadvlei: { n: 5, zone: 'roadside', off: 4, offVar: 10, zMin: 9, zMax: 46, size: 5, painter: 'deadvlei' },
    eucalyptus: { n: 10, zone: 'roadside', off: 3, offVar: 10, zMin: 9, zMax: 72, size: 11, painter: 'eucalyptus' },
    'carved-doors': { n: 3, zone: 'roadside', off: 7.5, offVar: 2.5, zMin: 22, zMax: 52, size: 7, painter: 'carved-door-house' },
    baobab: { n: 6, zone: 'roadside', off: 3, offVar: 8, zMin: 8, zMax: 52, size: 11, painter: 'baobab' },
    sandstone: { n: 5, zone: 'scatter', rMin: 26, rMax: 82, size: 14, painter: 'sandstone' },
    'bedouin-tents': { n: 3, zone: 'roadside', off: 6, offVar: 8, zMin: 15, zMax: 42, size: 4, painter: 'tent' },
    balloons: { n: 7, zone: 'sky', elev0: 7, elev1: 21, size: 5, layer: 'sky', painter: 'balloon' },
    rickshaws: { n: 3, zone: 'roadside', off: 1.0, offVar: 1.5, zMin: 6, zMax: 22, size: 2.2, painter: 'rickshaw' },
    'art-deco': { n: 4, zone: 'roadside', off: 8, offVar: 3, zMin: 26, zMax: 62, size: 9, painter: 'art-deco' },
    'prayer-flags': { n: 3, zone: 'roadside', off: 2, offVar: 2, zMin: 9, zMax: 26, size: 5, painter: 'prayerflags' },
    vending: { n: 3, zone: 'roadside', off: 1.2, offVar: 1, zMin: 5, zMax: 16, size: 1.9, painter: 'vending' },
    lanterns: { n: 5, zone: 'roadside', off: 2.5, offVar: 1.5, zMin: 6, zMax: 24, size: 3, painter: 'lantern' },
    machiya: { n: 5, zone: 'roadside', off: 7, offVar: 2, zMin: 20, zMax: 56, size: 6.5, painter: 'machiya' },
    bamboo: { n: 8, zone: 'roadside', off: 3, offVar: 6, zMin: 8, zMax: 32, size: 9, painter: 'bamboo' },
    toboggans: { n: 1, zone: 'roadside', off: 3, offVar: 1, zMin: 14, zMax: 18, size: 4, painter: 'toboggan' },
    gers: { n: 4, zone: 'roadside', off: 6, offVar: 12, zMin: 12, zMax: 46, size: 4.2, painter: 'ger' },
    horses: { n: 4, zone: 'roadside', off: 5, offVar: 12, zMin: 12, zMax: 42, size: 1.8, painter: 'horse' },
    tuktuks: { n: 2, zone: 'roadside', off: 1.2, offVar: 1.2, zMin: 6, zMax: 18, size: 2.4, painter: 'tuktuk' },
    shophouses: { n: 6, zone: 'roadside', off: 7, offVar: 2, zMin: 20, zMax: 58, size: 7, painter: 'shophouse' },
    shutters: { n: 3, zone: 'roadside', off: 7.5, offVar: 2.5, zMin: 22, zMax: 52, size: 6.5, painter: 'shutter-house' },
    roos: { n: 2, zone: 'roadside', off: 5, offVar: 8, zMin: 13, zMax: 36, size: 1.5, painter: 'roo' },
    ferns: { n: 8, zone: 'roadside', off: 2.5, offVar: 6, zMin: 6, zMax: 32, size: 2.2, painter: 'fern' },
    bures: { n: 4, zone: 'roadside', off: 5, offVar: 8, zMin: 11, zMax: 36, size: 4.5, painter: 'bure' },
    'sugar-cane': { n: 10, zone: 'roadside', off: 3, offVar: 6, zMin: 7, zMax: 42, size: 4.5, painter: 'cane' },
    banksia: { n: 6, zone: 'roadside', off: 3, offVar: 8, zMin: 7, zMax: 36, size: 2.5, painter: 'banksia' },
    hoodoos: { n: 6, zone: 'scatter', rMin: 30, rMax: 92, size: 12, painter: 'hoodoo' },
    cypress: { n: 8, zone: 'roadside', off: 3, offVar: 8, zMin: 8, zMax: 52, size: 9, painter: 'cypress' },
    farmhouse: { n: 2, zone: 'roadside', off: 8, offVar: 8, zMin: 20, zMax: 46, size: 7, painter: 'farmhouse' },
    gauchos: { n: 2, zone: 'roadside', off: 6, offVar: 10, zMin: 17, zMax: 42, size: 2.4, painter: 'gaucho' },
    agave: { n: 6, zone: 'roadside', off: 3, offVar: 8, zMin: 7, zMax: 36, size: 1.8, painter: 'agave' },
    spruce: { n: 12, zone: 'roadside', off: 3, offVar: 12, zMin: 9, zMax: 72, size: 10, painter: 'pine' },
    'wind-turbines': { n: 3, zone: 'far', b0: 55, spread: 70, elev: 2, size: 22, layer: 'sky', painter: 'turbine' },
    ferries: { n: 2, zone: 'far', b0: 20, spread: 90, elev: 0, size: 6, layer: 'sky', painter: 'ferry' },
    boats: { n: 3, zone: 'far', b0: 40, spread: 120, elev: 0, size: 3, layer: 'sky', painter: 'boat' },
    waterfall: { n: 1, zone: 'far', b0: 58, spread: 0, elev: 0, size: 16, layer: 'sky', painter: 'waterfall' },
    glacier: { n: 1, zone: 'far', b0: 62, spread: 0, elev: 0, size: 18, layer: 'sky', painter: 'glacier' }
  };

  var SPECIAL_PROPS = {
    poles: 1, snowpoles: 1, guardrail: 1, 'stone-walls': 1, railway: 1, crosswalk: 1, topes: 1,
    wires: 1, traffic: 1, doubledecker: 1, jeepney: 1, roadtrain: 1
  };

  function drawTraffic(env) {
    var ctx = env.ctx, s = env.s;
    var camOff = (env.scene.driving === 'left' ? -1 : 1) * 2.05;
    var colors = ['#d8dce2', '#3a4a6a', '#b83a3a', '#e8e8e8', '#2a2a30', '#c8a030', '#4a7a9a'];
    var rng = mulberry32(s.seed + 77);
    for (var d = 0; d < 2; d++) {
      var dir = d === 0 ? s.rb : s.rb + 180;
      var off = d === 0 ? camOff : -camOff;
      if (Math.abs(wrapDeg(dir - env.cam)) > 100) continue;
      var same = [13, 27, 46];
      for (var i = 0; i < same.length; i++) {
        var z = same[i] + rng() * 3;
        var wz = d === 0 ? z : -z;
        var p = env.place(0, wz);
        if (!env.visible(p.x, 140)) continue;
        drawCar(ctx, p.x, p.baseY, 1.8 * p.k, colors[Math.floor(rng() * colors.length)], 'rear', 'car');
      }
      var onc = [18, 36, 62];
      for (i = 0; i < onc.length; i++) {
        z = onc[i] + rng() * 4;
        var x = -2 * off;
        var wx = d === 0 ? x : -x;
        wz = d === 0 ? z : -z;
        p = env.place(wx, wz);
        if (!env.visible(p.x, 140)) continue;
        drawCar(ctx, p.x, p.baseY, 1.8 * p.k, colors[Math.floor(rng() * colors.length)], 'front', 'car');
      }
    }
  }

  function drawLaneVehicle(env, kind) {
    var ctx = env.ctx, s = env.s;
    var camOff = (env.scene.driving === 'left' ? -1 : 1) * 2.05;
    if (Math.abs(wrapDeg(s.rb - env.cam)) > 100) return;
    var x = -2 * camOff;
    var z = kind === 'roadtrain' ? 34 : 19;
    var p = env.place(x, z);
    if (!env.visible(p.x, 300)) return;
    if (kind === 'doubledecker') drawCar(ctx, p.x, p.baseY, 2.5 * p.k, '#d0202a', 'front', 'bus');
    else if (kind === 'jeepney') drawJeepney(ctx, p.x, p.baseY, 2.0 * p.k);
    else if (kind === 'roadtrain') drawRoadtrain(ctx, p.x, p.baseY, 2.5 * p.k);
  }

  function drawProps(env, layer) {
    var list = env.s.props;
    if (!list) return;
    var arr = [], i;
    for (i = 0; i < list.length; i++) {
      var inst = list[i];
      if (inst.layer !== layer) continue;
      if (layer === 'sky') { arr.push(inst); continue; }
      var p = env.place(inst.x, inst.z);
      if (!env.visible(p.x, 280)) continue;
      arr.push({ inst: inst, dist: p.dist });
    }
    if (layer !== 'sky') arr.sort(function (a, b) { return b.dist - a.dist; });
    for (var k = 0; k < arr.length; k++) {
      var it = arr[k].inst || arr[k];
      var fn = PAINTERS[it.painter || it.name];
      if (!fn) continue;
      fn(env, it);
    }
  }

  /* ==========================================================================
     LANDMARKS — drawn in local metres (origin = base centre, y up = negative)
     ========================================================================== */
  var LANDMARKS = {
    eiffel: function (ctx, env, t) {
      function towerPath() {
        ctx.beginPath();
        ctx.moveTo(-62, 0);
        ctx.bezierCurveTo(-52, -30, -34, -48, -24, -58);
        ctx.lineTo(-15, -58);
        ctx.bezierCurveTo(-13, -90, -10, -108, -8, -116);
        ctx.lineTo(-5, -116);
        ctx.bezierCurveTo(-4, -170, -2.5, -230, -1.6, -276);
        ctx.lineTo(1.6, -276);
        ctx.bezierCurveTo(2.5, -230, 4, -170, 5, -116);
        ctx.lineTo(8, -116);
        ctx.bezierCurveTo(10, -108, 13, -90, 15, -58);
        ctx.lineTo(24, -58);
        ctx.bezierCurveTo(34, -48, 52, -30, 62, 0);
        ctx.lineTo(38, 0);
        ctx.lineTo(38, -34);
        ctx.quadraticCurveTo(38, -50, 22, -50);
        ctx.lineTo(-22, -50);
        ctx.quadraticCurveTo(-38, -50, -38, -34);
        ctx.lineTo(-38, 0);
        ctx.closePath();
      }
      towerPath();
      var g = ctx.createLinearGradient(-60, 0, 60, 0);
      g.addColorStop(0, '#4a3a30');
      g.addColorStop(0.55, '#6a5444');
      g.addColorStop(1, '#8a7058');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.save();
      towerPath();
      ctx.clip();
      ctx.strokeStyle = 'rgba(30,22,18,0.42)';
      ctx.lineWidth = 1.4;
      for (var y = -8; y > -280; y -= 14) {
        var w = 60 * (1 - Math.pow(-y / 300, 0.72)) + 4;
        ctx.beginPath();
        ctx.moveTo(-w, y); ctx.lineTo(w, y + 10);
        ctx.moveTo(w, y); ctx.lineTo(-w, y + 10);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#3e3028';
      ctx.fillRect(-30, -62, 60, 5);
      ctx.fillRect(-19, -120, 38, 4.5);
      ctx.fillRect(-9, -198, 18, 3.5);
      ctx.fillRect(-5, -278, 10, 4);
      ctx.fillStyle = '#4a3a30';
      ctx.fillRect(-2.5, -288, 5, 10);
      ctx.fillRect(-0.7, -300, 1.4, 14);
      if (env.scene.sky === 'dusk' || env.scene.sky === 'night') {
        ctx.fillStyle = 'rgba(255,200,110,0.4)';
        ctx.fillRect(-28, -60, 56, 3);
        ctx.fillRect(-17, -118, 34, 3);
      }
    },

    'golden-gate': function (ctx, env, t) {
      var orange = '#c8402c', light = '#e05a3a';
      function deckY(x) { return -30 + 4 * (x / 270) * (x / 270); }
      function cableY(x) {
        if (x < -110) { var tt = (x + 270) / 160; return (1 - tt) * (1 - tt) * (-6) + 2 * (1 - tt) * tt * (-70) + tt * tt * (-112); }
        if (x > 110) { var t2 = (270 - x) / 160; return (1 - t2) * (1 - t2) * (-6) + 2 * (1 - t2) * t2 * (-70) + t2 * t2 * (-112); }
        var u = x / 110;
        return -112 + 25 * (1 - u * u);
      }
      // deck
      ctx.strokeStyle = '#3a3d44';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(-270, deckY(-270));
      ctx.quadraticCurveTo(0, -32, 270, deckY(270));
      ctx.stroke();
      ctx.strokeStyle = '#5a5e66';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-270, deckY(-270) - 2);
      ctx.quadraticCurveTo(0, -34, 270, deckY(270) - 2);
      ctx.stroke();
      // suspenders
      ctx.strokeStyle = 'rgba(200,64,44,0.85)';
      ctx.lineWidth = 0.7;
      for (var x = -250; x <= 250; x += 10) {
        if (Math.abs(x) < 8) continue;
        var cy = cableY(x), dy = deckY(x) - 2;
        if (cy < dy) { ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x, dy); ctx.stroke(); }
      }
      // towers
      function tower(tx) {
        ctx.fillStyle = orange;
        ctx.fillRect(tx - 5, -112, 4, 112);
        ctx.fillRect(tx + 1, -112, 4, 112);
        ctx.fillStyle = light;
        ctx.fillRect(tx - 5, -112, 1.4, 112);
        ctx.fillRect(tx + 1, -112, 1.4, 112);
        ctx.fillStyle = orange;
        for (var y = -104; y < -20; y += 18) ctx.fillRect(tx - 5, y, 10, 2.6);
        ctx.fillRect(tx - 6, -114, 12, 3);
        ctx.fillRect(tx - 6, -62, 12, 2.6);
      }
      tower(-110); tower(110);
      // main cables
      ctx.strokeStyle = orange;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-270, -6);
      ctx.quadraticCurveTo(-190, -70, -110, -112);
      ctx.quadraticCurveTo(0, -62, 110, -112);
      ctx.quadraticCurveTo(190, -70, 270, -6);
      ctx.stroke();
      // cars
      var cols = ['#e8e8e8', '#d8403a', '#3a6ad8', '#f2c230'];
      for (var i = 0; i < 9; i++) {
        var cx = -230 + i * 56 + (i % 3) * 8;
        ctx.fillStyle = cols[i % cols.length];
        ctx.fillRect(cx, deckY(cx) - 4.5, 6, 2.4);
      }
    },

    pyramids: function (ctx, env, t) {
      function pyr(cx, base, h) {
        var hw = base / 2;
        ctx.fillStyle = '#b98a4a';
        ctx.beginPath(); ctx.moveTo(cx - hw, 0); ctx.lineTo(cx, -h); ctx.lineTo(cx + hw * 0.08, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e8c27a';
        ctx.beginPath(); ctx.moveTo(cx + hw * 0.08, 0); ctx.lineTo(cx, -h); ctx.lineTo(cx + hw, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,240,200,0.6)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(cx, -h); ctx.lineTo(cx + hw * 0.08, 0); ctx.stroke();
        ctx.strokeStyle = 'rgba(120,80,40,0.25)'; ctx.lineWidth = 0.6;
        for (var i = 1; i < 8; i++) {
          var yy = -h * (i / 8), ww = hw * (1 - i / 8);
          ctx.beginPath(); ctx.moveTo(cx - ww, yy); ctx.lineTo(cx + ww, yy); ctx.stroke();
        }
      }
      pyr(215, 100, 60);
      pyr(120, 150, 92);
      pyr(-30, 220, 140);
    },

    'taj-mahal': function (ctx, env, t) {
      var marble = '#f4f1e8', shadeC = '#d6d2c4', dark = '#8a8478';
      var pg = ctx.createLinearGradient(0, 0, 0, 78);
      pg.addColorStop(0, '#7fb8e0'); pg.addColorStop(1, '#3f7fb8');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.moveTo(-9, 2); ctx.lineTo(9, 2); ctx.lineTo(22, 78); ctx.lineTo(-22, 78); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-1, 6, 2, 66);
      ctx.fillStyle = shadeC; ctx.fillRect(-78, -6, 156, 6);
      ctx.fillStyle = marble; ctx.fillRect(-78, -8, 156, 3);
      function minaret(x, h) {
        ctx.fillStyle = marble; ctx.fillRect(x - 2.2, -h, 4.4, h - 8);
        ctx.fillStyle = shadeC; ctx.fillRect(x + 0.6, -h, 1.8, h - 8);
        ctx.fillStyle = marble; ctx.fillRect(x - 3.4, -h * 0.72, 6.8, 2);
        ctx.fillRect(x - 3.0, -h * 0.86, 6, 1.6);
        ctx.beginPath(); ctx.ellipse(x, -h, 3.2, 3.6, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#c8a040'; ctx.fillRect(x - 0.3, -h - 6, 0.6, 3);
      }
      minaret(-70, 46); minaret(70, 46); minaret(-56, 42); minaret(56, 42);
      ctx.fillStyle = marble; ctx.fillRect(-34, -34, 68, 26);
      ctx.fillStyle = shadeC; ctx.fillRect(18, -34, 16, 26);
      ctx.fillStyle = dark;
      function arch(x, w, h, y) {
        ctx.beginPath();
        ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w / 2, y - h * 0.55);
        ctx.quadraticCurveTo(x - w / 2, y - h, x, y - h);
        ctx.quadraticCurveTo(x + w / 2, y - h, x + w / 2, y - h * 0.55);
        ctx.lineTo(x + w / 2, y); ctx.closePath(); ctx.fill();
      }
      arch(0, 16, 22, -8);
      arch(-22, 8, 14, -8); arch(22, 8, 14, -8);
      ctx.fillStyle = marble;
      ctx.fillRect(-15, -40, 30, 7);
      ctx.beginPath();
      ctx.moveTo(-16, -40);
      ctx.bezierCurveTo(-17, -58, -8, -66, 0, -70);
      ctx.bezierCurveTo(8, -66, 17, -58, 16, -40);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = shadeC;
      ctx.beginPath();
      ctx.moveTo(4, -40);
      ctx.bezierCurveTo(10, -52, 8, -64, 0, -70);
      ctx.bezierCurveTo(10, -64, 17, -56, 16, -40);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c8a040'; ctx.fillRect(-0.5, -78, 1, 9);
      ctx.beginPath(); ctx.arc(0, -79, 1.4, 0, TAU); ctx.fill();
      ctx.fillStyle = marble;
      ctx.beginPath(); ctx.ellipse(-24, -34, 5, 5, 0, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.ellipse(24, -34, 5, 5, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#2f5a34';
      for (var i = 0; i < 4; i++) {
        var cx = i < 2 ? -46 - i * 10 : 46 + (i - 2) * 10;
        ctx.beginPath(); ctx.ellipse(cx, -12, 3, 12, 0, 0, TAU); ctx.fill();
      }
    },

    colosseum: function (ctx, env, t) {
      var stone = '#d8c8a8', stoneDark = '#b8a480', hole = '#4a3e32';
      var W = 190, H = 48;
      ctx.fillStyle = stone;
      ctx.beginPath();
      ctx.moveTo(-W / 2, 0);
      ctx.lineTo(-W / 2, -H * 0.62);
      ctx.lineTo(-W * 0.28, -H * 0.78);
      ctx.lineTo(-W * 0.05, -H * 0.86);
      ctx.lineTo(W * 0.2, -H * 0.94);
      ctx.lineTo(W / 2, -H);
      ctx.lineTo(W / 2, 0);
      ctx.closePath(); ctx.fill();
      var g = ctx.createLinearGradient(-W / 2, 0, W / 2, 0);
      g.addColorStop(0, 'rgba(60,40,20,0.25)');
      g.addColorStop(0.5, 'rgba(255,240,210,0.12)');
      g.addColorStop(1, 'rgba(60,40,20,0.2)');
      ctx.fillStyle = g; ctx.fill();
      var tiers = 3, perTier = 13;
      for (var ti = 0; ti < tiers; ti++) {
        var y0 = -H * (0.2 + ti * 0.25);
        var archH = H * 0.17, archW = W / perTier * 0.56;
        for (var i = 0; i < perTier; i++) {
          var x = -W / 2 + (i + 0.5) * (W / perTier);
          var topLimit = -H * (0.62 + 0.38 * Math.min(1, (x + W / 2) / W));
          if (y0 - archH < topLimit + 2) continue;
          ctx.fillStyle = hole;
          ctx.beginPath();
          ctx.moveTo(x - archW / 2, y0);
          ctx.lineTo(x - archW / 2, y0 - archH * 0.55);
          ctx.quadraticCurveTo(x - archW / 2, y0 - archH, x, y0 - archH);
          ctx.quadraticCurveTo(x + archW / 2, y0 - archH, x + archW / 2, y0 - archH * 0.55);
          ctx.lineTo(x + archW / 2, y0);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = stoneDark;
          ctx.fillRect(x + archW * 0.62, y0 - archH, Math.max(1, W / perTier * 0.12), archH);
        }
        ctx.fillStyle = stoneDark;
        ctx.fillRect(-W / 2, y0 + 1, W, 2);
      }
      ctx.fillStyle = hole;
      for (var k = 0; k < 8; k++) ctx.fillRect(-W * 0.1 + k * W * 0.075, -H * 0.9, 4, 4);
    },

    'christ-redeemer': function (ctx, env, t) {
      var hg = ctx.createLinearGradient(0, -100, 0, 0);
      hg.addColorStop(0, '#4f8a4a'); hg.addColorStop(1, '#2f5f34');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(-190, 0);
      ctx.bezierCurveTo(-140, -70, -70, -98, 0, -98);
      ctx.bezierCurveTo(70, -98, 140, -70, 190, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(30,70,40,0.35)';
      for (var i = 0; i < 16; i++) {
        var x = -150 + i * 20 + (i % 3) * 5;
        var y = -30 - 40 * Math.cos((x / 190) * 1.4) + (i % 4) * 6;
        ctx.beginPath(); ctx.arc(x, y, 7 + (i % 3) * 2, 0, TAU); ctx.fill();
      }
      var white = '#f2f2ee', shadeC = '#c8ccd0';
      ctx.fillStyle = shadeC; ctx.fillRect(-9, -104, 18, 8);
      ctx.fillStyle = white;
      ctx.beginPath();
      ctx.moveTo(-7, -104); ctx.lineTo(-5, -128); ctx.lineTo(5, -128); ctx.lineTo(7, -104);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(-19, -127, 38, 4.2);
      ctx.fillStyle = shadeC; ctx.fillRect(4, -127, 15, 4.2);
      ctx.fillStyle = white;
      ctx.beginPath(); ctx.arc(0, -131.5, 3.4, 0, TAU); ctx.fill();
      var rg = ctx.createRadialGradient(0, -120, 4, 0, -120, 60);
      rg.addColorStop(0, 'rgba(255,255,240,0.25)'); rg.addColorStop(1, 'rgba(255,255,240,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, -120, 60, 0, TAU); ctx.fill();
    },

    'cn-tower': function (ctx, env, t) {
      var concrete = '#d8dce2', shadeC = '#a8b0ba';
      ctx.fillStyle = concrete;
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-5, -248); ctx.lineTo(5, -248); ctx.lineTo(13, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = shadeC;
      ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(1.5, -248); ctx.lineTo(5, -248); ctx.lineTo(13, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(120,130,145,0.5)'; ctx.lineWidth = 0.8;
      for (var y = -20; y > -240; y -= 26) {
        var w = 13 - (y / -248) * 8;
        ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(w, y); ctx.stroke();
      }
      ctx.fillStyle = '#b8c0ca';
      ctx.beginPath(); ctx.ellipse(0, -252, 18, 7.5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#7aa8d8';
      ctx.beginPath(); ctx.ellipse(0, -252, 17, 4.6, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(-14, -255, 28, 1.2);
      ctx.fillStyle = '#c8d0d8';
      ctx.beginPath(); ctx.ellipse(0, -286, 7, 3.4, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#b8c0ca';
      ctx.beginPath(); ctx.moveTo(-2.4, -290); ctx.lineTo(-0.5, -332); ctx.lineTo(0.5, -332); ctx.lineTo(2.4, -290); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,60,50,' + (0.5 + 0.5 * Math.sin(t * 3)).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(0, -333, 1.4, 0, TAU); ctx.fill();
    },

    'burj-khalifa': function (ctx, env, t) {
      var glass = '#8fb0d0', light = '#c8e0f4', dark = '#5f84ac';
      var steps = [
        [-30, 0, 60, -90], [-24, -90, 48, -170], [-18, -170, 36, -240],
        [-13, -240, 26, -300], [-8, -300, 16, -350], [-4, -350, 8, -390], [-1.2, -390, 2.4, -432]
      ];
      for (var i = 0; i < steps.length; i++) {
        var s = steps[i];
        var g = ctx.createLinearGradient(s[0], 0, s[0] + s[2], 0);
        g.addColorStop(0, dark); g.addColorStop(0.45, glass); g.addColorStop(0.75, light); g.addColorStop(1, glass);
        ctx.fillStyle = g;
        ctx.fillRect(s[0], s[3], s[2], s[1] - s[3]);
        ctx.strokeStyle = 'rgba(40,70,110,0.28)'; ctx.lineWidth = 0.6;
        for (var x = s[0] + 4; x < s[0] + s[2]; x += 4) {
          ctx.beginPath(); ctx.moveTo(x, s[3]); ctx.lineTo(x, s[1]); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        for (var y = s[3] + 8; y < s[1]; y += 10) {
          ctx.beginPath(); ctx.moveTo(s[0], y); ctx.lineTo(s[0] + s[2], y); ctx.stroke();
        }
      }
      ctx.strokeStyle = '#c8d8e8'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(0, -432); ctx.lineTo(0, -470); ctx.stroke();
    },

    'opera-house': function (ctx, env, t) {
      ctx.fillStyle = '#d8c8a8'; ctx.fillRect(-95, -12, 190, 12);
      ctx.fillStyle = '#c0b090'; ctx.fillRect(-95, -12, 190, 3);
      ctx.fillStyle = '#cbbd9e';
      for (var i = 0; i < 4; i++) ctx.fillRect(-40 - i * 4, -2 + i * 0.5, 80 + i * 8, 1.2);
      function shell(cx, base, w, h, lean) {
        ctx.beginPath();
        ctx.moveTo(cx - w / 2, base);
        ctx.quadraticCurveTo(cx - w * 0.42 + lean, base - h * 0.55, cx + lean, base - h);
        ctx.quadraticCurveTo(cx + w * 0.5 + lean * 0.4, base - h * 0.45, cx + w / 2, base);
        ctx.closePath();
        var g = ctx.createLinearGradient(cx - w / 2, base - h, cx + w / 2, base);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#f2f2ec'); g.addColorStop(1, '#c8d0d8');
        ctx.fillStyle = g; ctx.fill();
        ctx.strokeStyle = 'rgba(120,135,150,0.45)'; ctx.lineWidth = 0.8;
        for (var k = 1; k < 4; k++) {
          var tt = k / 4;
          ctx.beginPath();
          ctx.moveTo(cx - w / 2 + w * 0.1 * tt, base);
          ctx.quadraticCurveTo(cx - w * 0.3 + lean * tt, base - h * 0.5 * tt - h * 0.1, cx + lean * tt, base - h * (0.55 + 0.45 * tt));
          ctx.stroke();
        }
      }
      shell(-58, -12, 58, 42, -10);
      shell(-30, -12, 64, 54, -8);
      shell(4, -12, 70, 62, -6);
      shell(40, -12, 58, 50, -4);
      shell(72, -12, 44, 38, -2);
      ctx.fillStyle = 'rgba(60,80,100,0.65)';
      ctx.fillRect(-70, -22, 140, 10);
    },

    uluru: function (ctx, env, t) {
      function shape() {
        ctx.beginPath();
        ctx.moveTo(-300, 0);
        ctx.bezierCurveTo(-260, -60, -230, -110, -170, -128);
        ctx.bezierCurveTo(-110, -146, -60, -152, 0, -150);
        ctx.bezierCurveTo(70, -148, 130, -138, 190, -112);
        ctx.bezierCurveTo(240, -90, 270, -50, 300, 0);
        ctx.closePath();
      }
      var g = ctx.createLinearGradient(0, -150, 0, 0);
      g.addColorStop(0, '#e08a54'); g.addColorStop(0.45, '#c8643a'); g.addColorStop(1, '#8a3a24');
      shape(); ctx.fillStyle = g; ctx.fill();
      ctx.save();
      shape(); ctx.clip();
      ctx.strokeStyle = 'rgba(90,35,20,0.35)'; ctx.lineWidth = 2;
      for (var i = 0; i < 22; i++) {
        var x = -280 + i * 26;
        ctx.beginPath();
        ctx.moveTo(x, -150);
        ctx.quadraticCurveTo(x + (i % 3 - 1) * 10, -70, x + (i % 2 ? 8 : -8), 0);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,190,130,0.22)';
      ctx.beginPath(); ctx.ellipse(-40, -140, 150, 22, -0.05, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#5a6a34';
      for (var k = 0; k < 14; k++) {
        ctx.beginPath(); ctx.arc(-280 + k * 42, -2, 5 + (k % 3) * 2, 0, TAU); ctx.fill();
      }
    },

    'table-mountain': function (ctx, env, t) {
      var g = ctx.createLinearGradient(0, -260, 0, 0);
      g.addColorStop(0, '#8a96a4'); g.addColorStop(0.5, '#6a7888'); g.addColorStop(1, '#4a6a4a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-520, 0);
      ctx.bezierCurveTo(-480, -120, -440, -230, -380, -252);
      ctx.lineTo(-330, -258); ctx.lineTo(-300, -252); ctx.lineTo(260, -256);
      ctx.lineTo(310, -250); ctx.lineTo(360, -254);
      ctx.bezierCurveTo(420, -230, 470, -120, 520, 0);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(40,50,60,0.3)'; ctx.lineWidth = 3;
      for (var i = 0; i < 26; i++) {
        var x = -370 + i * 29;
        ctx.beginPath(); ctx.moveTo(x, -250); ctx.lineTo(x + (i % 3 - 1) * 14, -110); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(60,110,60,0.55)';
      ctx.beginPath();
      ctx.moveTo(-520, 0); ctx.bezierCurveTo(-470, -80, -420, -120, -360, -140);
      ctx.lineTo(360, -140); ctx.bezierCurveTo(420, -120, 470, -80, 520, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      for (var k = 0; k < 12; k++) {
        var cx = -330 + k * 60 + Math.sin(t * 0.2 + k) * 6;
        ctx.beginPath(); ctx.ellipse(cx, -262 + (k % 2) * 6, 46, 16, 0, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (k = 0; k < 7; k++) {
        ctx.beginPath(); ctx.ellipse(-260 + k * 86, -244 + (k % 3) * 8, 30, 26, 0, 0, TAU); ctx.fill();
      }
    },

    fuji: function (ctx, env, t) {
      var g = ctx.createLinearGradient(0, -330, 0, 0);
      g.addColorStop(0, '#f5f8fc'); g.addColorStop(0.28, '#e8f0f8'); g.addColorStop(0.42, '#6a8aaa'); g.addColorStop(1, '#4a6a8a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-460, 0);
      ctx.bezierCurveTo(-330, -40, -170, -150, -70, -300);
      ctx.quadraticCurveTo(-50, -330, 0, -330);
      ctx.quadraticCurveTo(50, -330, 70, -300);
      ctx.bezierCurveTo(170, -150, 330, -40, 460, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-70, -300);
      ctx.quadraticCurveTo(-50, -330, 0, -330);
      ctx.quadraticCurveTo(50, -330, 70, -300);
      ctx.lineTo(96, -262); ctx.lineTo(70, -272); ctx.lineTo(52, -248); ctx.lineTo(30, -268);
      ctx.lineTo(8, -246); ctx.lineTo(-14, -270); ctx.lineTo(-38, -250); ctx.lineTo(-58, -274); ctx.lineTo(-84, -258);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(40,60,90,0.25)'; ctx.lineWidth = 2;
      for (var i = 0; i < 9; i++) {
        var x = -60 + i * 15;
        ctx.beginPath(); ctx.moveTo(x, -300 + Math.abs(i - 4) * 4); ctx.quadraticCurveTo(x * 2.2, -150, x * 4.5, -10); ctx.stroke();
      }
    },

    brandenburg: function (ctx, env, t) {
      var stone = '#c8b89a', dark = '#a89878', light = '#d8c8a8';
      ctx.fillStyle = dark; ctx.fillRect(-34, -3, 68, 3);
      ctx.fillStyle = stone; ctx.fillRect(-32, -5, 64, 2.5);
      for (var i = 0; i < 6; i++) {
        var x = -25 + i * 10;
        ctx.fillStyle = stone; ctx.fillRect(x - 1.1, -23, 2.2, 18);
        ctx.fillStyle = light; ctx.fillRect(x - 1.1, -23, 0.7, 18);
        ctx.fillStyle = dark; ctx.fillRect(x - 1.6, -23.6, 3.2, 1.2); ctx.fillRect(x - 1.6, -6.2, 3.2, 1.2);
      }
      ctx.fillStyle = stone; ctx.fillRect(-31, -29, 62, 5.6);
      ctx.fillStyle = dark; ctx.fillRect(-31, -29, 62, 1.2);
      ctx.fillStyle = light; ctx.fillRect(-31, -26.2, 62, 0.8);
      ctx.fillStyle = stone; ctx.fillRect(-22, -33, 44, 4);
      ctx.fillStyle = dark; ctx.fillRect(-22, -33, 44, 0.8);
      ctx.fillStyle = '#3a3a34';
      ctx.fillRect(-7, -38, 14, 5);
      for (var h = 0; h < 4; h++) {
        var hx = -6 + h * 3.4;
        ctx.fillRect(hx, -40.5, 2.2, 3);
        ctx.fillRect(hx + 1.6, -42, 1.2, 2);
        ctx.fillRect(hx, -37.6, 0.6, 2.4);
        ctx.fillRect(hx + 1.6, -37.6, 0.6, 2.4);
      }
      ctx.fillStyle = '#4a4a40';
      ctx.fillRect(-1.2, -44, 2.4, 6.5);
      ctx.beginPath(); ctx.arc(0, -45, 1.3, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-1, -45); ctx.lineTo(-5, -49); ctx.lineTo(-1.5, -46.5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(1, -45); ctx.lineTo(5, -49); ctx.lineTo(1.5, -46.5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#4a4a40'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(0, -50); ctx.stroke();
    },

    'times-square': function (ctx, env, t) {
      ctx.fillStyle = '#2a2f4a'; ctx.fillRect(-14, -58, 28, 58);
      ctx.fillStyle = '#343a58'; ctx.fillRect(-62, -70, 44, 70);
      ctx.fillStyle = '#2c3250'; ctx.fillRect(18, -66, 44, 66);
      function screen(x, y, w, h, c1, c2, text, fs) {
        var g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0, c1); g.addColorStop(1, c2);
        ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 0.5; ctx.strokeRect(x, y, w, h);
        if (text) {
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 ' + (fs || h * 0.42) + 'px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
        }
      }
      ctx.save();
      ctx.globalAlpha = 0.85 + 0.15 * Math.sin(t * 2.2);
      screen(-58, -64, 36, 16, '#e83a6a', '#f2a03a', 'LIVE', 8);
      screen(-58, -44, 36, 14, '#2a7ae8', '#5ad0f0', 'NEWS', 7);
      screen(-58, -26, 36, 12, '#f2c230', '#e86a2a', 'SALE', 6);
      screen(22, -60, 36, 18, '#7a3ae8', '#e83a9a', 'SHOW', 8);
      screen(22, -38, 36, 14, '#1fa86a', '#8ae03a', 'FRESH', 6.5);
      screen(22, -20, 36, 12, '#e83a3a', '#f2c230', '.us', 7);
      screen(-12, -52, 24, 20, '#e83a3a', '#f2a03a', 'TSQ', 9);
      screen(-12, -28, 24, 12, '#2a7ae8', '#7a3ae8', 'NYC', 6.5);
      ctx.restore();
      var sg = ctx.createLinearGradient(0, -12, 0, 0);
      sg.addColorStop(0, '#f04a4a'); sg.addColorStop(1, '#a81a2a');
      ctx.fillStyle = sg;
      for (var i = 0; i < 5; i++) ctx.fillRect(-16 + i * 1.2, -12 + i * 2.4, 32 - i * 2.4, 2.4);
      var rg = ctx.createRadialGradient(0, -40, 5, 0, -40, 90);
      rg.addColorStop(0, 'rgba(255,120,180,0.22)'); rg.addColorStop(1, 'rgba(255,120,180,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, -40, 90, 0, TAU); ctx.fill();
    },

    piccadilly: function (ctx, env, t) {
      ctx.fillStyle = '#3a3a48';
      ctx.beginPath();
      ctx.moveTo(-46, 0); ctx.lineTo(-46, -40); ctx.quadraticCurveTo(0, -48, 46, -40); ctx.lineTo(46, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4a4a5a'; ctx.fillRect(-46, -40, 92, 4);
      ctx.fillStyle = 'rgba(255,220,150,0.5)';
      for (var i = 0; i < 9; i++) ctx.fillRect(-40 + i * 9.4, -10, 5, 6);
      function board(x, y, w, h, c1, c2, text, fs) {
        var g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0, c1); g.addColorStop(1, c2);
        ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.5; ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = '#fff'; ctx.font = '800 ' + (fs || h * 0.45) + 'px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(text, x + w / 2, y + h / 2 + 0.4);
      }
      ctx.save();
      ctx.globalAlpha = 0.88 + 0.12 * Math.sin(t * 1.8);
      board(-42, -37, 26, 12, '#e83a5a', '#f2a03a', 'WEST END', 4.6);
      board(-42, -23, 26, 11, '#2a7ae8', '#5ad0f0', 'MUSICAL', 4.2);
      board(-13, -39, 26, 14, '#7a3ae8', '#e83a9a', 'LONDON', 5.2);
      board(-13, -23, 26, 11, '#1fa86a', '#8ae03a', '.co.uk', 4.6);
      board(16, -37, 26, 12, '#f2c230', '#e86a2a', 'SHOW', 5);
      board(16, -23, 26, 11, '#e83a3a', '#7a3ae8', 'TONIGHT', 4.2);
      ctx.restore();
      ctx.fillStyle = '#8a8f96';
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(11, -4); ctx.lineTo(17, -4); ctx.lineTo(20, 0); ctx.closePath(); ctx.fill();
      ctx.fillRect(13, -10, 2, 6);
      ctx.fillStyle = '#5a8a7a';
      ctx.beginPath(); ctx.ellipse(14, -11, 3.2, 2.2, 0, 0, TAU); ctx.fill();
      ctx.fillRect(13.4, -15, 1.2, 4);
      ctx.beginPath(); ctx.moveTo(13.4, -14); ctx.lineTo(9, -17); ctx.lineTo(13.8, -15.5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(14.6, -14); ctx.lineTo(19, -17); ctx.lineTo(14.2, -15.5); ctx.closePath(); ctx.fill();
      var rg = ctx.createRadialGradient(0, -28, 5, 0, -28, 80);
      rg.addColorStop(0, 'rgba(255,150,200,0.2)'); rg.addColorStop(1, 'rgba(255,150,200,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, -28, 80, 0, TAU); ctx.fill();
    },

    shibuya: function (ctx, env, t) {
      ctx.fillStyle = '#1a1f3a'; ctx.fillRect(-72, -62, 46, 62);
      ctx.fillStyle = '#20264a'; ctx.fillRect(-24, -54, 48, 54);
      ctx.fillStyle = '#1a1f3a'; ctx.fillRect(26, -60, 46, 60);
      function neon(x, y, w, h, c1, c2, text, fs) {
        var g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0, c1); g.addColorStop(1, c2);
        ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.5; ctx.strokeRect(x, y, w, h);
        if (text) {
          ctx.fillStyle = '#fff';
          ctx.font = '800 ' + (fs || h * 0.46) + 'px "Noto Sans CJK JP", "Segoe UI", sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
        }
      }
      ctx.save();
      ctx.globalAlpha = 0.86 + 0.14 * Math.sin(t * 2.4);
      neon(-68, -58, 38, 16, '#e83a6a', '#f2a03a', '渋谷', 8);
      neon(-68, -40, 38, 13, '#2a7ae8', '#5ad0f0', '109', 7);
      neon(-68, -25, 38, 11, '#f2c230', '#e86a2a', 'SHIBUYA', 4.2);
      neon(-20, -50, 40, 20, '#7a3ae8', '#e83a9a', 'シブヤ', 8);
      neon(-20, -28, 40, 12, '#1fa86a', '#8ae03a', '国道 1号', 5.2);
      neon(30, -56, 38, 16, '#e83a3a', '#f2c230', '東京', 8);
      neon(30, -38, 38, 13, '#2a7ae8', '#7a3ae8', 'カラオケ', 5.6);
      neon(30, -23, 38, 11, '#e83a6a', '#f2a03a', '24H', 5.4);
      ctx.restore();
      ctx.fillStyle = '#e83a3a'; ctx.fillRect(-76, -48, 4, 22);
      ctx.fillStyle = '#f2c230'; ctx.fillRect(72, -52, 4, 24);
      ctx.fillStyle = '#3ad0f0'; ctx.fillRect(-28, -46, 3, 16);
      var rg = ctx.createRadialGradient(0, -34, 5, 0, -34, 95);
      rg.addColorStop(0, 'rgba(255,90,190,0.25)'); rg.addColorStop(1, 'rgba(255,90,190,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, -34, 95, 0, TAU); ctx.fill();
    },

    'twin-towers': function (ctx, env, t) {
      function tower(cx) {
        var glass = '#b8c4d0', light = '#e0e8f0', dark = '#8a98a8';
        var segs = [[-14, 0, 28, -80], [-12, -80, 24, -150], [-9, -150, 18, -200], [-6, -200, 12, -235], [-3.5, -235, 7, -252]];
        for (var i = 0; i < segs.length; i++) {
          var s = segs[i];
          var g = ctx.createLinearGradient(cx + s[0], 0, cx + s[0] + s[2], 0);
          g.addColorStop(0, dark); g.addColorStop(0.5, glass); g.addColorStop(0.8, light); g.addColorStop(1, glass);
          ctx.fillStyle = g;
          ctx.fillRect(cx + s[0], s[3], s[2], s[1] - s[3]);
          ctx.strokeStyle = 'rgba(60,80,100,0.3)'; ctx.lineWidth = 0.5;
          for (var x = cx + s[0] + 3; x < cx + s[0] + s[2]; x += 3) {
            ctx.beginPath(); ctx.moveTo(x, s[3]); ctx.lineTo(x, s[1]); ctx.stroke();
          }
        }
        ctx.strokeStyle = '#c8d4e0'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(cx, -252); ctx.lineTo(cx, -282); ctx.stroke();
      }
      tower(-24); tower(24);
      ctx.fillStyle = '#a8b4c0'; ctx.fillRect(-16, -112, 32, 4);
      ctx.fillStyle = 'rgba(60,80,100,0.5)'; ctx.fillRect(-16, -110, 32, 1.2);
    },

    supertrees: function (ctx, env, t) {
      var xs = [-64, -34, -6, 26, 58];
      var hs = [44, 56, 50, 58, 46];
      for (var i = 0; i < xs.length; i++) {
        var x = xs[i], h = hs[i];
        ctx.fillStyle = '#4a3a5a';
        ctx.beginPath(); ctx.moveTo(x - 3, 0); ctx.lineTo(x - 1.2, -h * 0.72); ctx.lineTo(x + 1.2, -h * 0.72); ctx.lineTo(x + 3, 0); ctx.closePath(); ctx.fill();
        var cg = ctx.createLinearGradient(0, -h, 0, -h * 0.62);
        cg.addColorStop(0, '#e05ad0'); cg.addColorStop(0.5, '#8a4ae8'); cg.addColorStop(1, '#3a8ae8');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(x - 14, -h * 0.66);
        ctx.quadraticCurveTo(x - 10, -h * 0.95, x, -h);
        ctx.quadraticCurveTo(x + 10, -h * 0.95, x + 14, -h * 0.66);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.6;
        for (var k = -2; k <= 2; k++) {
          ctx.beginPath(); ctx.moveTo(x + k * 2, -h * 0.72); ctx.lineTo(x + k * 5.5, -h * 0.98); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(x - 13, -h * 0.68); ctx.lineTo(x + 13, -h * 0.68); ctx.stroke();
      }
      var rg = ctx.createRadialGradient(0, -40, 5, 0, -40, 110);
      rg.addColorStop(0, 'rgba(200,90,255,0.22)'); rg.addColorStop(1, 'rgba(200,90,255,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, -40, 110, 0, TAU); ctx.fill();
    },

    'onion-domes': function (ctx, env, t) {
      var brick = '#a83a2a', brickDark = '#7a2a20';
      function onion(cx, base, r, h) {
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.55, base);
        ctx.bezierCurveTo(cx - r * 1.25, base - h * 0.35, cx - r * 0.9, base - h * 0.72, cx, base - h);
        ctx.bezierCurveTo(cx + r * 0.9, base - h * 0.72, cx + r * 1.25, base - h * 0.35, cx + r * 0.55, base);
        ctx.closePath(); ctx.fill();
        ctx.fillRect(cx - 0.4, base - h - 3, 0.8, 3.4);
      }
      ctx.fillStyle = brick; ctx.fillRect(-9, -40, 18, 40);
      ctx.fillStyle = brickDark; ctx.fillRect(3, -40, 6, 40);
      ctx.fillStyle = '#c8a050';
      ctx.beginPath(); ctx.moveTo(-11, -40); ctx.lineTo(0, -56); ctx.lineTo(11, -40); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8b830';
      onion(0, -56, 8, 12);
      var towers = [[-30, 30, '#d8403a'], [-16, 36, '#3a9a5a'], [16, 36, '#3a6ad8'], [30, 30, '#e86aa0']];
      for (var i = 0; i < towers.length; i++) {
        var tw = towers[i];
        ctx.fillStyle = brick; ctx.fillRect(tw[0] - 5, -tw[1], 10, tw[1]);
        ctx.fillStyle = brickDark; ctx.fillRect(tw[0] + 1.5, -tw[1], 3.5, tw[1]);
        ctx.fillStyle = '#c8a050'; ctx.fillRect(tw[0] - 6, -tw[1] - 2, 12, 2.5);
        ctx.fillStyle = tw[2];
        onion(tw[0], -tw[1] - 2, 6.5, 11);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.ellipse(tw[0] - 2, -tw[1] - 8, 1.4, 3, 0.2, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = '#3a2a20'; ctx.fillRect(-3, -10, 6, 10);
    },

    'great-wall': function (ctx, env, t) {
      function wallY(x) {
        if (x < -150) { var t1 = (x + 320) / 170; return -40 + (-78 + 40) * t1 - Math.sin(t1 * Math.PI) * 18; }
        if (x < 0) { var t2 = (x + 150) / 150; return -78 + (-102 + 78) * t2 + Math.sin(t2 * Math.PI) * 4; }
        if (x < 170) { var t3 = x / 170; return -102 + (-98 + 102) * t3 - Math.sin(t3 * Math.PI) * 18; }
        var t4 = (x - 170) / 150; return -98 + (-30 + 98) * t4 - Math.sin(t4 * Math.PI) * 10;
      }
      ctx.fillStyle = '#4a6a4a';
      ctx.beginPath();
      ctx.moveTo(-340, 0);
      ctx.quadraticCurveTo(-240, -90, -150, -70);
      ctx.quadraticCurveTo(-60, -50, 0, -95);
      ctx.quadraticCurveTo(80, -140, 170, -90);
      ctx.quadraticCurveTo(260, -50, 340, 0);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#b8a888'; ctx.lineWidth = 9; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-320, -40);
      ctx.quadraticCurveTo(-240, -96, -150, -78);
      ctx.quadraticCurveTo(-60, -58, 0, -102);
      ctx.quadraticCurveTo(80, -146, 170, -98);
      ctx.quadraticCurveTo(260, -58, 320, -30);
      ctx.stroke();
      ctx.strokeStyle = '#8a7a5e'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-320, -36);
      ctx.quadraticCurveTo(-240, -92, -150, -74);
      ctx.quadraticCurveTo(-60, -54, 0, -98);
      ctx.quadraticCurveTo(80, -142, 170, -94);
      ctx.quadraticCurveTo(260, -54, 320, -26);
      ctx.stroke();
      ctx.fillStyle = '#c8b898';
      for (var i = 0; i < 34; i++) {
        var x = -320 + (i / 33) * 640;
        ctx.fillRect(x - 3, wallY(x) - 11, 6, 5);
      }
      var tws = [[-150, -78], [0, -102], [170, -98]];
      for (var k = 0; k < tws.length; k++) {
        var tx = tws[k][0], ty = tws[k][1];
        ctx.fillStyle = '#c0b090'; ctx.fillRect(tx - 11, ty - 26, 22, 26);
        ctx.fillStyle = '#8a7a5e'; ctx.fillRect(tx + 3, ty - 26, 8, 26);
        ctx.fillStyle = '#a89878';
        ctx.beginPath(); ctx.moveTo(tx - 14, ty - 26); ctx.lineTo(tx, ty - 36); ctx.lineTo(tx + 14, ty - 26); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#3a3a30'; ctx.fillRect(tx - 4, ty - 18, 8, 10);
      }
    },

    'temple-angkor': function (ctx, env, t) {
      var stone = '#6a6258', dark = '#4a443c', moss = '#4a5a3a';
      ctx.fillStyle = dark; ctx.fillRect(-80, -8, 160, 8);
      ctx.fillStyle = stone; ctx.fillRect(-74, -12, 148, 5);
      ctx.fillStyle = stone; ctx.fillRect(-60, -24, 120, 12);
      ctx.fillStyle = dark;
      for (var i = 0; i < 9; i++) ctx.fillRect(-54 + i * 13, -21, 6, 9);
      function tower(cx, base, w, h) {
        ctx.fillStyle = stone;
        ctx.beginPath();
        ctx.moveTo(cx - w / 2, base);
        ctx.quadraticCurveTo(cx - w * 0.62, base - h * 0.55, cx - w * 0.22, base - h * 0.82);
        ctx.quadraticCurveTo(cx - w * 0.1, base - h * 0.94, cx, base - h);
        ctx.quadraticCurveTo(cx + w * 0.1, base - h * 0.94, cx + w * 0.22, base - h * 0.82);
        ctx.quadraticCurveTo(cx + w * 0.62, base - h * 0.55, cx + w / 2, base);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.moveTo(cx + w * 0.05, base); ctx.quadraticCurveTo(cx + w * 0.4, base - h * 0.5, cx + w * 0.05, base - h * 0.96);
        ctx.quadraticCurveTo(cx + w * 0.62, base - h * 0.55, cx + w / 2, base); ctx.closePath(); ctx.fill();
        ctx.fillStyle = moss;
        ctx.fillRect(cx - w * 0.3, base - h * 0.3, w * 0.2, h * 0.12);
      }
      tower(-52, -12, 18, 34);
      tower(52, -12, 18, 34);
      tower(-28, -12, 20, 42);
      tower(28, -12, 20, 42);
      tower(0, -12, 26, 62);
      ctx.fillStyle = '#2a2620'; ctx.fillRect(-6, -22, 12, 14);
    },

    'temple-bali': function (ctx, env, t) {
      var brick = '#5a5650', dark = '#3e3a36', gold = '#d8a840';
      function gate(cx, dir) {
        ctx.fillStyle = brick;
        ctx.beginPath();
        ctx.moveTo(cx - 5, 0); ctx.lineTo(cx - 4, -14); ctx.lineTo(cx - 2.4, -20); ctx.lineTo(cx - 1.2, -24);
        ctx.lineTo(cx + 1.2, -24); ctx.lineTo(cx + 2.4, -20); ctx.lineTo(cx + 4, -14); ctx.lineTo(cx + 5, 0);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = dark;
        ctx.fillRect(cx + (dir > 0 ? 1 : -4), -14, 3, 14);
        ctx.fillStyle = gold;
        ctx.fillRect(cx - 2.6, -17, 5.2, 1.2);
        ctx.fillRect(cx - 1.8, -21, 3.6, 1);
        ctx.fillStyle = brick;
        ctx.fillRect(cx - 3.2, -10, 6.4, 1.4);
      }
      gate(-7, 1); gate(7, -1);
      ctx.fillStyle = '#6a665e';
      for (var i = 0; i < 4; i++) ctx.fillRect(-5 + i * 0.6, -1.5 + i * 0.4, 10 - i * 1.2, 0.6);
    },

    'spires-prague': function (ctx, env, t) {
      var stone = '#b8a890', dark = '#3a3a48';
      function spire(cx, h) {
        ctx.fillStyle = stone; ctx.fillRect(cx - 6, -h * 0.5, 12, h * 0.5);
        ctx.fillStyle = dark;
        ctx.beginPath(); ctx.moveTo(cx - 7, -h * 0.5); ctx.lineTo(cx, -h); ctx.lineTo(cx + 7, -h * 0.5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = stone;
        ctx.beginPath(); ctx.moveTo(cx - 8, -h * 0.5); ctx.lineTo(cx - 9, -h * 0.68); ctx.lineTo(cx - 5, -h * 0.5); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx + 8, -h * 0.5); ctx.lineTo(cx + 9, -h * 0.68); ctx.lineTo(cx + 5, -h * 0.5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = dark;
        ctx.beginPath(); ctx.moveTo(cx - 2.4, -h * 0.86); ctx.lineTo(cx - 3.4, -h * 0.98); ctx.lineTo(cx - 0.8, -h * 0.86); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx + 2.4, -h * 0.86); ctx.lineTo(cx + 3.4, -h * 0.98); ctx.lineTo(cx + 0.8, -h * 0.86); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#d8a840'; ctx.beginPath(); ctx.arc(cx, -h - 1, 1.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#2a2a36'; ctx.fillRect(cx - 1.6, -h * 0.4, 3.2, h * 0.12);
      }
      ctx.fillStyle = stone; ctx.fillRect(-10, -30, 20, 30);
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.moveTo(-11, -30); ctx.lineTo(0, -42); ctx.lineTo(11, -30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a2a36'; ctx.fillRect(-3, -26, 6, 12);
      spire(-16, 68); spire(16, 68);
    },

    'domes-santorini': function (ctx, env, t) {
      ctx.fillStyle = '#f7f5f0'; ctx.fillRect(-26, -10, 22, 10);
      ctx.fillStyle = '#eceae4'; ctx.fillRect(-26, -10, 22, 3);
      ctx.fillStyle = '#f7f5f0'; ctx.fillRect(4, -8, 24, 8);
      ctx.fillStyle = '#e8e6e0'; ctx.fillRect(18, -8, 10, 8);
      ctx.fillStyle = '#fbfaf6'; ctx.fillRect(-10, -16, 20, 16);
      ctx.fillStyle = '#e8e6e0'; ctx.fillRect(2, -16, 8, 16);
      ctx.fillStyle = '#2f6fd0';
      ctx.beginPath(); ctx.ellipse(0, -16, 10, 10, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#3a7fe0';
      ctx.beginPath(); ctx.ellipse(-3, -19, 4, 5, 0.2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fbfaf6'; ctx.fillRect(-0.8, -28, 1.6, 3);
      ctx.fillStyle = '#fbfaf6'; ctx.fillRect(14, -26, 6, 18);
      ctx.fillStyle = '#2f6fd0'; ctx.beginPath(); ctx.ellipse(17, -26, 4, 4, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#3a3a44'; ctx.fillRect(15.5, -22, 3, 5);
      ctx.fillStyle = '#2f6fd0'; ctx.fillRect(-4, -8, 4, 8); ctx.fillRect(8, -6, 3, 6);
      ctx.fillStyle = '#d83a8a';
      for (var i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(-20 + i * 5.5, -11 - (i % 3) * 2, 1.6, 0, TAU); ctx.fill(); }
    },

    'obelisk-ba': function (ctx, env, t) {
      var white = '#f0eee8', shadeC = '#c8c6c0';
      ctx.fillStyle = shadeC; ctx.fillRect(-8, -4, 16, 4);
      ctx.fillStyle = white; ctx.fillRect(-6, -7, 12, 3);
      ctx.fillStyle = white;
      ctx.beginPath(); ctx.moveTo(-3.2, -7); ctx.lineTo(-1.6, -60); ctx.lineTo(1.6, -60); ctx.lineTo(3.2, -7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = shadeC;
      ctx.beginPath(); ctx.moveTo(0.6, -7); ctx.lineTo(0.4, -60); ctx.lineTo(1.6, -60); ctx.lineTo(3.2, -7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = white;
      ctx.beginPath(); ctx.moveTo(-1.8, -60); ctx.lineTo(0, -67); ctx.lineTo(1.8, -60); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a3a40'; ctx.fillRect(-0.7, -14, 1.4, 2.4);
    },

    'skyscrapers-shanghai': function (ctx, env, t) {
      var glass = '#7fa8cc', light = '#c0dcf0', dark = '#4f78a0';
      ctx.fillStyle = '#b8c4d0';
      ctx.beginPath(); ctx.moveTo(-84, 0); ctx.lineTo(-78, -150); ctx.lineTo(-72, -150); ctx.lineTo(-66, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d85a8a';
      ctx.beginPath(); ctx.arc(-75, -70, 12, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(-75, -128, 8, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e8e8f0';
      ctx.beginPath(); ctx.arc(-78, -72, 4, 0, TAU); ctx.fill();
      ctx.fillRect(-76, -190, 2, 62);
      ctx.beginPath(); ctx.arc(-75, -192, 3, 0, TAU); ctx.fill();
      var jm = [[-6, 0, 34, -60], [-5, -60, 28, -110], [-4, -110, 22, -150], [-3, -150, 16, -180], [-2, -180, 10, -200], [-1, -200, 4, -215]];
      for (var i = 0; i < jm.length; i++) {
        var s = jm[i];
        ctx.fillStyle = i % 2 ? '#8fb0d0' : '#7fa0c0';
        ctx.fillRect(58 + s[0], s[3], s[2], s[1] - s[3]);
      }
      ctx.fillStyle = '#c8d8e8'; ctx.fillRect(59, -224, 2, 10);
      var g = ctx.createLinearGradient(-20, 0, 24, 0);
      g.addColorStop(0, dark); g.addColorStop(0.5, glass); g.addColorStop(1, light);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.bezierCurveTo(-20, -100, -12, -190, 2, -270);
      ctx.lineTo(10, -270);
      ctx.bezierCurveTo(20, -190, 24, -100, 22, 0);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 0.8;
      for (var k = 0; k < 5; k++) {
        ctx.beginPath();
        ctx.moveTo(-18 + k * 8, 0);
        ctx.bezierCurveTo(-16 + k * 8, -100, -8 + k * 6, -190, 3 + k * 1.4, -268);
        ctx.stroke();
      }
      ctx.fillStyle = '#6a90b8';
      ctx.beginPath();
      ctx.moveTo(104, 0); ctx.lineTo(106, -220); ctx.lineTo(116, -236); ctx.lineTo(126, -220); ctx.lineTo(128, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(200,225,245,0.8)';
      ctx.beginPath(); ctx.moveTo(111, -218); ctx.lineTo(116, -228); ctx.lineTo(121, -218); ctx.lineTo(121, -200); ctx.lineTo(111, -200); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(230,220,200,0.18)';
      ctx.fillRect(-120, -40, 280, 40);
    }
  };

  var LANDMARK_PLACE = {
    eiffel: { x: -14, z: 700, h: 300, clear: 10 },
    'golden-gate': { x: 0, z: 420, h: 110, clear: 26 },
    pyramids: { x: 30, z: 520, h: 140, clear: 16 },
    'taj-mahal': { x: 30, z: 270, h: 75, clear: 14 },
    colosseum: { x: -30, z: 210, h: 55, clear: 14 },
    'christ-redeemer': { x: -18, z: 420, h: 160, clear: 14 },
    'cn-tower': { x: 22, z: 820, h: 330, clear: 8 },
    'burj-khalifa': { x: 8, z: 1150, h: 470, clear: 10 },
    'opera-house': { x: 18, z: 270, h: 60, clear: 18 },
    uluru: { x: 0, z: 620, h: 150, clear: 22 },
    'table-mountain': { x: 0, z: 900, h: 260, clear: 24 },
    fuji: { x: 0, z: 1100, h: 330, clear: 22 },
    brandenburg: { x: -10, z: 170, h: 32, clear: 10 },
    'times-square': { x: 0, z: 190, h: 70, clear: 16 },
    piccadilly: { x: 0, z: 190, h: 42, clear: 16 },
    shibuya: { x: 0, z: 170, h: 60, clear: 18 },
    'twin-towers': { x: 12, z: 700, h: 260, clear: 10 },
    supertrees: { x: 0, z: 260, h: 55, clear: 14 },
    'onion-domes': { x: 0, z: 240, h: 60, clear: 12 },
    'great-wall': { x: 0, z: 420, h: 120, clear: 20 },
    'temple-angkor': { x: 0, z: 320, h: 65, clear: 14 },
    'temple-bali': { x: 0, z: 140, h: 24, clear: 8 },
    'spires-prague': { x: 0, z: 260, h: 70, clear: 10 },
    'domes-santorini': { x: 0, z: 130, h: 14, clear: 10 },
    'obelisk-ba': { x: 0, z: 160, h: 67, clear: 8 },
    'skyscrapers-shanghai': { x: 0, z: 680, h: 300, clear: 16 }
  };

  var HERO_BY_ID = {
    'malaysia-kl': 'twin-towers',
    'singapore-marina': 'supertrees',
    'russia-moscow': 'onion-domes',
    'china-greatwall': 'great-wall',
    'prague-oldtown': 'spires-prague',
    'santorini': 'domes-santorini',
    'buenosaires-obelisco': 'obelisk-ba',
    'china-shanghai': 'skyscrapers-shanghai',
    'cambodia-angkor': 'temple-angkor',
    'indonesia-bali': 'temple-bali'
  };

  function drawLandmark(env) {
    var lm = env.s.landmark;
    if (!lm) return;
    var fn = LANDMARKS[lm.key];
    if (!fn) return;
    var p = env.place(lm.x, lm.z);
    if (!env.visible(p.x, 620)) return;
    var ctx = env.ctx;
    ctx.save();
    ctx.translate(p.x, p.baseY);
    ctx.scale(p.k, p.k);
    fn(ctx, env, env.t, lm);
    ctx.restore();
  }

  /* ==========================================================================
     ATMOSPHERE OVERLAY
     ========================================================================== */
  function drawAtmosphere(env) {
    var ctx = env.ctx, W = env.W, H = env.H, hy = env.hy, ppd = env.ppd;
    var props = env.scene.props || [];
    var sky = env.scene.sky;
    var hg = ctx.createLinearGradient(0, hy - 3 * ppd, 0, hy + 2 * ppd);
    hg.addColorStop(0, withAlpha(env.haze, 0));
    hg.addColorStop(0.6, withAlpha(env.haze, 0.22));
    hg.addColorStop(1, withAlpha(env.haze, 0));
    ctx.fillStyle = hg;
    ctx.fillRect(0, hy - 3 * ppd, W, 5 * ppd);

    if (props.indexOf('fog') >= 0) {
      ctx.save();
      for (var i = 0; i < 5; i++) {
        var y = hy - 1.5 * ppd + i * 1.4 * ppd;
        var x = ((env.t * 6 + i * 140) % (W + 400)) - 200;
        var g = ctx.createRadialGradient(x, y, 10, x, y, 260);
        g.addColorStop(0, 'rgba(235,240,246,0.32)');
        g.addColorStop(1, 'rgba(235,240,246,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 260, y - 90, 520, 180);
      }
      ctx.restore();
    }
    if (props.indexOf('dust') >= 0) {
      var dg = ctx.createLinearGradient(0, hy - 2 * ppd, 0, hy + 6 * ppd);
      dg.addColorStop(0, 'rgba(226,190,130,0)');
      dg.addColorStop(0.5, 'rgba(226,190,130,0.2)');
      dg.addColorStop(1, 'rgba(226,190,130,0)');
      ctx.fillStyle = dg;
      ctx.fillRect(0, hy - 2 * ppd, W, 8 * ppd);
      ctx.fillStyle = 'rgba(240,214,160,0.35)';
      for (var k = 0; k < 24; k++) {
        var r = mulberry32(env.s.seed + k * 13);
        var bx = env.sx((r() * 360 + env.t * (4 + r() * 6)) % 360);
        var by = hy - 1 * ppd + r() * 8 * ppd;
        if (bx < -10 || bx > W + 10) continue;
        ctx.beginPath(); ctx.arc(bx, by, 1 + r() * 1.6, 0, TAU); ctx.fill();
      }
    }
    if (props.indexOf('wind') >= 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.4;
      for (var w = 0; w < 8; w++) {
        var r2 = mulberry32(env.s.seed + w * 29);
        var wx = ((env.t * (90 + r2() * 80) + r2() * 1200) % (W + 300)) - 150;
        var wy = hy - 2 * ppd + r2() * 10 * ppd;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + 40, wy - 8, wx + 90, wy);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (props.indexOf('snow') >= 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (var s = 0; s < 70; s++) {
        var r3 = mulberry32(env.s.seed + s * 7);
        var sx = ((r3() * W + env.t * (14 + r3() * 20)) % (W + 20)) - 10;
        var sy = ((r3() * H + env.t * (30 + r3() * 40)) % (H + 20)) - 10;
        ctx.globalAlpha = 0.4 + r3() * 0.5;
        ctx.beginPath(); ctx.arc(sx, sy, 1 + r3() * 2, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    if (sky === 'night') {
      ctx.fillStyle = 'rgba(10,14,50,0.18)';
      ctx.fillRect(0, 0, W, H);
    }
    var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.72);
    vg.addColorStop(0, 'rgba(8,6,24,0)');
    vg.addColorStop(1, 'rgba(8,6,24,0.42)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  /* ==========================================================================
     SCENE BUILDER — deterministic per location id
     ========================================================================== */
  function buildScene(loc) {
    var scene = loc.scene || {};
    var seed = hashStr(loc.id || loc.title || 'geo') % 100000;
    var rng = mulberry32(seed);
    var rb = 0;
    var lmKey = scene.landmark || HERO_BY_ID[loc.id] || null;
    if (lmKey && !LANDMARKS[lmKey]) lmKey = null;
    var lmPlace = lmKey ? LANDMARK_PLACE[lmKey] : null;
    var landmark = lmPlace ? { key: lmKey, x: lmPlace.x, z: lmPlace.z, h: lmPlace.h } : null;
    var startBearing = 0;
    if (landmark) {
      var lb = Math.atan2(landmark.x, landmark.z) * DEG;
      startBearing = normDeg(rb + lb * 0.5);
    }
    var sky = scene.sky || 'day';
    var clouds = [];
    var nClouds = sky === 'overcast' ? 20 : (sky === 'hazy' ? 8 : (sky === 'night' ? 6 : 12));
    for (var i = 0; i < nClouds; i++) {
      var puffs = [];
      var np = 5 + Math.floor(rng() * 3);
      for (var p = 0; p < np; p++) {
        puffs.push([(rng() - 0.5) * 1.0, (rng() - 0.5) * 0.22, 0.16 + rng() * 0.2, 0.09 + rng() * 0.1]);
      }
      clouds.push({
        bearing: rng() * 360,
        elev: (sky === 'overcast' ? 5 : 9) + rng() * (sky === 'overcast' ? 24 : 26),
        scale: (sky === 'overcast' ? 22 : 11) + rng() * (sky === 'overcast' ? 18 : 12),
        speed: 0.15 + rng() * 0.35,
        puffs: puffs
      });
    }
    var stars = [];
    for (var s = 0; s < 120; s++) {
      stars.push({ bearing: rng() * 360, elev: 3 + rng() * 62, r: 0.5 + rng() * 1.3, a: 0.4 + rng() * 0.6, tw: 0.5 + rng() * 1.5, ph: rng() * TAU });
    }
    var buildings = [];
    var skyline = scene.skyline || 'none';
    var cfg = SKYLINE_CFG[skyline];
    if (cfg) {
      var lmBearing = landmark ? normDeg(rb + Math.atan2(landmark.x, landmark.z) * DEG) : null;
      var lmClear = (lmPlace && lmPlace.clear) || 9;
      for (var b = 0; b < cfg.count; b++) {
        var a = (b / cfg.count) * 360 + (rng() - 0.5) * (360 / cfg.count) * 0.55;
        var r = cfg.rMin + rng() * (cfg.rMax - cfg.rMin);
        var x = Math.sin(a * RAD) * r;
        var z = Math.cos(a * RAD) * r;
        if (Math.abs(x) < ROAD_W + 4.5) x = (x < 0 ? -1 : 1) * (ROAD_W + 4.5 + rng() * 4);
        var bb = normDeg(rb + Math.atan2(x, z) * DEG);
        var bw = cfg.wMin + rng() * (cfg.wMax - cfg.wMin);
        var bh = cfg.hMin + rng() * (cfg.hMax - cfg.hMin);
        var halfAng = Math.atan2(bw / 2, Math.sqrt(x * x + z * z)) * DEG;
        if (lmBearing != null && Math.abs(wrapDeg(bb - lmBearing)) < lmClear + halfAng) continue;
        buildings.push({
          x: x, z: z,
          w: bw,
          h: bh,
          color: pick(rng, cfg.colors), roof: pick(rng, cfg.roofs),
          roofType: cfg.roofType, chimney: cfg.chimney, glass: cfg.glass,
          winW: cfg.winW, floorH: cfg.floorH, seed: rng()
        });
      }
    }
    var props = scene.props || [];
    var poles = [];
    if (props.indexOf('poles') >= 0 || props.indexOf('wires') >= 0) {
      var zs = [-210, -160, -118, -84, -56, -32, -12, 9, 27, 47, 71, 99, 133, 173, 220];
      for (var pi = 0; pi < zs.length; pi++) poles.push({ x: -(ROAD_W + 2.7), z: zs[pi] });
    }
    var instances = [];
    for (var n = 0; n < props.length; n++) {
      var name = props[n];
      if (SPECIAL_PROPS[name]) continue;
      var def = PROP_DEFS[name];
      if (!def) continue;
      var count = def.n == null ? 4 : def.n;
      for (var k = 0; k < count; k++) {
        var inst = {
          name: name, painter: def.painter || name, layer: def.layer || 'object',
          seed: Math.floor(rng() * 1e9), variant: rng(),
          size: (def.size || 5) * (1 - (def.sizeVar || 0.35) * 0.5 + rng() * (def.sizeVar || 0.35))
        };
        if (def.zone === 'sky') {
          inst.bearing = normDeg((def.b0 || 0) + (k / count) * 360 + (rng() - 0.5) * 40);
          inst.elev = (def.elev0 || 8) + rng() * ((def.elev1 || 26) - (def.elev0 || 8));
          inst.x = 0; inst.z = 100;
        } else if (def.zone === 'far') {
          inst.bearing = normDeg(rb + (def.b0 || 0) + (count > 1 ? (k / (count - 1) - 0.5) * (def.spread || 60) : 0) + (rng() - 0.5) * 8);
          inst.elev = def.elev || 0;
          inst.x = 0; inst.z = 100;
        } else if (def.zone === 'roadside') {
          var side = def.oneSide ? (def.side || 1) : (k % 2 === 0 ? 1 : -1) * (def.side || 1);
          var zAbs = (def.zMin || 6) + rng() * ((def.zMax || 60) - (def.zMin || 6));
          if (def.spreadZ) zAbs = (def.zMin || 6) + ((k + 0.5) / count) * ((def.zMax || 60) - (def.zMin || 6)) + (rng() - 0.5) * 3;
          var zz = def.both === false ? zAbs : (rng() < 0.5 ? zAbs : -zAbs);
          if (def.spreadZ) zz = zAbs;
          inst.x = side * (ROAD_W + (def.off || 2) + rng() * (def.offVar == null ? 3 : def.offVar));
          inst.z = zz;
        } else {
          var ang = rng() * 360;
          var rad = (def.rMin || 14) + rng() * ((def.rMax || 70) - (def.rMin || 14));
          var px = Math.sin(ang * RAD) * rad, pz = Math.cos(ang * RAD) * rad;
          if (Math.abs(px) < ROAD_W + 2.4) px = (px < 0 ? -1 : 1) * (ROAD_W + 2.4 + rng() * 3);
          inst.x = px; inst.z = pz;
        }
        instances.push(inst);
      }
    }
    return {
      loc: loc, scene: scene, seed: seed, rb: rb,
      landmark: landmark, buildings: buildings, poles: poles, props: instances,
      clouds: clouds, stars: stars,
      startBearing: startBearing, startPitch: 0, startFov: 88,
      sunBearing: normDeg((loc.sun === 'north' ? 0 : 180) + 22)
    };
  }

  function makeEnv(p) {
    var s = p.scene;
    var ppd = p.W / p.fov;
    var hy = p.H * 0.5 + p.pitch * ppd;
    var pal = SKY[s.scene.sky] || SKY.day;
    return {
      pano: p, ctx: p.ctx, W: p.W, H: p.H, ppd: ppd, hy: hy,
      cam: p.bearing, pitch: p.pitch, fov: p.fov, t: p.time,
      loc: s.loc, scene: s.scene, s: s, pal: pal, haze: pal.haze,
      sx: function (bearing, sway) {
        var d = wrapDeg(bearing - p.bearing);
        var x = p.W / 2 + d * ppd;
        if (sway) x += Math.sin((p.bearing + bearing) * RAD) * sway;
        return x;
      },
      rel: function (bearing) { return wrapDeg(bearing - p.bearing); },
      visible: function (x, margin) { margin = margin == null ? 120 : margin; return x > -margin && x < p.W + margin; },
      hyAt: function (vp) { return p.H * 0.5 + p.pitch * ppd * (vp == null ? 1 : vp); },
      place: function (x, z) {
        var bearing = normDeg(s.rb + Math.atan2(x, z) * DEG);
        var dist = Math.sqrt(x * x + z * z);
        if (dist < 0.6) dist = 0.6;
        return {
          bearing: bearing, dist: dist,
          baseY: hy + Math.atan(CAM_H / dist) * DEG * ppd,
          k: ppd * DEG / dist,
          x: p.W / 2 + wrapDeg(bearing - p.bearing) * ppd
        };
      }
    };
  }

  /* ==========================================================================
     PANORAMA
     ========================================================================== */
  function Panorama(canvas, opts) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.opts = opts || {};
    this.W = 0; this.H = 0; this.dpr = 1;
    this.bearing = 0; this.pitch = 0; this.fov = 88;
    this.startView = { bearing: 0, pitch: 0, fov: 88 };
    this.target = null;
    this.vel = 0;
    this.scene = null;
    this.loc = null;
    this.customImg = null;
    this.customMeta = null;
    this.time = 0;
    this.autoPan = 0;
    this.paused = false;
    this.dirty = true;
    this.lastFrame = 0;
    this.lastAmbient = 0;
    this.dragging = false;
    this.pointers = {};
    this.pinch = null;
    this.lastDrag = null;
    this.lastCompassTick = null;
    this.ambient = true;
    this._bind();
    this.resize();
    var self = this;
    this._loop = function (ts) { self._frame(ts); };
    requestAnimationFrame(this._loop);
    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(function () { self.resize(); });
      this._ro.observe(canvas);
    }
    this._onWinResize = function () { self.resize(); };
    window.addEventListener('resize', this._onWinResize);
  }

  Panorama.prototype.resize = function () {
    var c = this.canvas;
    var w = c.clientWidth || window.innerWidth || 1280;
    var h = c.clientHeight || window.innerHeight || 720;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w === this.W && h === this.H && dpr === this.dpr) return;
    this.W = w; this.H = h; this.dpr = dpr;
    c.width = Math.max(1, Math.round(w * dpr));
    c.height = Math.max(1, Math.round(h * dpr));
    this.dirty = true;
  };

  Panorama.prototype.load = function (loc) {
    this.loc = loc;
    this.customImg = null;
    this.customMeta = null;
    if (loc && loc.custom && loc.imageUrl) {
      this.loadImage(loc.imageUrl, loc);
      return;
    }
    var safe = loc || {
      id: 'placeholder', title: 'GeoExplorer', country: '', sun: 'south', driving: 'right', line: 'white',
      script: 'latin', tld: '.com', pole: 'wood', bollard: 'white', biome: 'temperate', speedUnit: 'km/h',
      scene: { sky: 'day', horizon: 'hills', skyline: 'none', road: 'asphalt', props: ['pines', 'poles'] }
    };
    this.scene = buildScene(safe);
    this.bearing = this.scene.startBearing;
    this.pitch = this.scene.startPitch;
    this.fov = this.scene.startFov;
    this.startView = { bearing: this.bearing, pitch: this.pitch, fov: this.fov };
    this.target = null;
    this.vel = 0;
    this.lastCompassTick = Math.round(this.bearing / 15);
    this.dirty = true;
    this.emitView();
    if (this.opts.onReady) this.opts.onReady(loc);
  };

  Panorama.prototype.loadImage = function (url, meta) {
    var self = this;
    var img = new Image();
    img.onload = function () {
      self.customImg = img;
      self.customMeta = meta || {};
      self.scene = null;
      self.bearing = 0; self.pitch = 0; self.fov = 90;
      self.startView = { bearing: 0, pitch: 0, fov: 90 };
      self.target = null; self.vel = 0;
      self.lastCompassTick = 0;
      self.dirty = true;
      self.emitView();
      if (self.opts.onReady) self.opts.onReady(meta);
    };
    img.onerror = function () {
      if (self.opts.onError) self.opts.onError('Could not load panorama image');
    };
    img.src = url;
  };

  Panorama.prototype.setFov = function (f) {
    this.fov = clamp(f, 30, 110);
    this.target = null;
    this.dirty = true;
    this.emitView();
  };

  Panorama.prototype.zoomBy = function (factor) {
    this.setFov(this.fov * factor);
  };

  Panorama.prototype.zoomIn = function () { this.zoomBy(0.82); };
  Panorama.prototype.zoomOut = function () { this.zoomBy(1.22); };

  Panorama.prototype.setView = function (v, animate) {
    var to = {
      bearing: v.bearing == null ? this.bearing : normDeg(v.bearing),
      pitch: v.pitch == null ? this.pitch : clamp(v.pitch, -32, 34),
      fov: v.fov == null ? this.fov : clamp(v.fov, 30, 110)
    };
    if (!animate) {
      this.bearing = to.bearing; this.pitch = to.pitch; this.fov = to.fov;
      this.target = null; this.vel = 0; this.dirty = true; this.emitView();
      return;
    }
    var from = { bearing: this.bearing, pitch: this.pitch, fov: this.fov };
    this.target = {
      from: from, to: to, dB: wrapDeg(to.bearing - from.bearing),
      start: performance.now(), dur: 520
    };
    this.vel = 0;
    this.dirty = true;
  };

  Panorama.prototype.resetView = function (animate) {
    this.setView(this.startView, animate !== false);
  };

  Panorama.prototype.nudge = function (dB, dP) {
    this.target = null;
    this.bearing = normDeg(this.bearing + dB);
    this.pitch = clamp(this.pitch + dP, -32, 34);
    this.dirty = true;
    this.emitView();
  };

  Panorama.prototype.setAutoPan = function (degPerSec) {
    this.autoPan = degPerSec || 0;
  };

  Panorama.prototype.pause = function () {
    this.paused = true;
  };

  Panorama.prototype.resume = function () {
    this.paused = false;
    this.lastFrame = performance.now();
    this.dirty = true;
  };

  Panorama.prototype.getView = function () {
    return { bearing: this.bearing, pitch: this.pitch, fov: this.fov };
  };

  Panorama.prototype.emitView = function () {
    var v = { bearing: this.bearing, pitch: this.pitch, fov: this.fov };
    if (this.opts.onView) this.opts.onView(v);
    var tick = Math.round(this.bearing / 15);
    if (this.lastCompassTick === null) this.lastCompassTick = tick;
    else if (tick !== this.lastCompassTick) {
      this.lastCompassTick = tick;
      if (this.opts.onCompass) this.opts.onCompass(this.bearing);
    }
  };

  Panorama.prototype.render = function () {
    if (!this.W || !this.H) return;
    var ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.customImg) { this.renderCustom(); return; }
    if (!this.scene) {
      ctx.fillStyle = '#0b0a1f';
      ctx.fillRect(0, 0, this.W, this.H);
      return;
    }
    var env = makeEnv(this);
    var props = env.scene.props || [];
    drawSky(env);
    drawGround(env);
    drawGroundOverlays(env);
    var hzFn = HORIZONS[env.scene.horizon] || HORIZONS.flat;
    hzFn(env);
    drawLandmark(env);
    drawSkyline(env);
    drawRoad(env);
    if (props.indexOf('guardrail') >= 0) drawGuardrail(env);
    if (props.indexOf('stone-walls') >= 0) drawStoneWalls(env);
    drawProps(env, 'object');
    if (props.indexOf('traffic') >= 0) drawTraffic(env);
    if (props.indexOf('doubledecker') >= 0) drawLaneVehicle(env, 'doubledecker');
    if (props.indexOf('jeepney') >= 0) drawLaneVehicle(env, 'jeepney');
    if (props.indexOf('roadtrain') >= 0) drawLaneVehicle(env, 'roadtrain');
    drawBollards(env);
    if (props.indexOf('snowpoles') >= 0) drawSnowPoles(env);
    drawPoles(env);
    drawProps(env, 'sky');
    drawSigns(env);
    drawAtmosphere(env);
  };

  Panorama.prototype.renderCustom = function () {
    var ctx = this.ctx, W = this.W, H = this.H, img = this.customImg;
    var ppd = W / this.fov;
    var hy = H * 0.5 + this.pitch * ppd;
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    var u0 = ((this.bearing - this.fov / 2 + 180) / 360) * iw;
    var uW = (this.fov / 360) * iw;
    var elevTop = hy / ppd, elevBot = (hy - H) / ppd;
    var v0 = ((90 - elevTop) / 180) * ih;
    var v1 = ((90 - elevBot) / 180) * ih;
    var sv0 = clamp(v0, 0, ih), sv1 = clamp(v1, 0, ih);
    ctx.fillStyle = '#0b0a1f';
    ctx.fillRect(0, 0, W, H);
    if (sv1 > sv0) {
      var dy0 = (sv0 - v0) / (v1 - v0) * H;
      var dy1 = (sv1 - v0) / (v1 - v0) * H;
      u0 = ((u0 % iw) + iw) % iw;
      var first = Math.min(uW, iw - u0);
      ctx.drawImage(img, u0, sv0, first, sv1 - sv0, 0, dy0, (first / uW) * W, dy1 - dy0);
      if (first < uW) {
        var rest = Math.min(uW - first, iw);
        ctx.drawImage(img, 0, sv0, rest, sv1 - sv0, (first / uW) * W, dy0, (rest / uW) * W, dy1 - dy0);
      }
    }
    var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.72);
    vg.addColorStop(0, 'rgba(8,6,24,0)');
    vg.addColorStop(1, 'rgba(8,6,24,0.4)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  };

  Panorama.prototype._bind = function () {
    var self = this, c = this.canvas;
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', function (e) {
      if (e.button != null && e.button !== 0) return;
      self.pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { c.setPointerCapture(e.pointerId); } catch (err) {}
      var ids = Object.keys(self.pointers);
      if (ids.length === 2) {
        var a = self.pointers[ids[0]], b = self.pointers[ids[1]];
        self.pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), fov: self.fov };
        self.dragging = false;
        return;
      }
      self.dragging = true;
      self.target = null;
      self.vel = 0;
      self.lastDrag = { x: e.clientX, y: e.clientY, t: performance.now() };
      c.classList.add('grabbing');
      if (self.opts.onInteract) self.opts.onInteract();
    });
    c.addEventListener('pointermove', function (e) {
      if (self.pointers[e.pointerId]) self.pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(self.pointers);
      if (ids.length === 2 && self.pinch) {
        var a = self.pointers[ids[0]], b = self.pointers[ids[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y);
        if (self.pinch.dist > 5) self.setFov(self.pinch.fov * self.pinch.dist / d);
        return;
      }
      if (!self.dragging || !self.lastDrag) return;
      var now = performance.now();
      var dx = e.clientX - self.lastDrag.x, dy = e.clientY - self.lastDrag.y;
      var dt = Math.max(8, now - self.lastDrag.t) / 1000;
      var ppd = self.W / self.fov;
      var dB = -dx / ppd, dP = dy / ppd;
      self.bearing = normDeg(self.bearing + dB);
      self.pitch = clamp(self.pitch + dP, -32, 34);
      self.vel = lerp(self.vel, dB / dt, 0.35);
      self.lastDrag = { x: e.clientX, y: e.clientY, t: now };
      self.dirty = true;
      self.emitView();
    });
    function end(e) {
      delete self.pointers[e.pointerId];
      if (Object.keys(self.pointers).length < 2) self.pinch = null;
      if (self.dragging) {
        self.dragging = false;
        self.lastDrag = null;
        c.classList.remove('grabbing');
        if (Math.abs(self.vel) < 6) self.vel = 0;
      }
    }
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('wheel', function (e) {
      e.preventDefault();
      var f = Math.exp(e.deltaY * 0.0012);
      self.setFov(self.fov * f);
      if (self.opts.onInteract) self.opts.onInteract();
    }, { passive: false });
  };

  Panorama.prototype._frame = function (ts) {
    var dt = Math.min(0.05, (ts - this.lastFrame) / 1000 || 0.016);
    this.lastFrame = ts;
    if (this.paused) {
      requestAnimationFrame(this._loop);
      return;
    }
    this.time += dt;
    var changed = false;
    if (this.target) {
      var tg = this.target;
      var t = clamp((ts - tg.start) / tg.dur, 0, 1);
      var e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.bearing = normDeg(tg.from.bearing + tg.dB * e);
      this.pitch = lerp(tg.from.pitch, tg.to.pitch, e);
      this.fov = lerp(tg.from.fov, tg.to.fov, e);
      if (t >= 1) {
        this.target = null;
        this.bearing = normDeg(tg.to.bearing);
        this.pitch = tg.to.pitch;
        this.fov = tg.to.fov;
      }
      changed = true;
    } else if (this.autoPan && !this.dragging) {
      this.bearing = normDeg(this.bearing + this.autoPan * dt);
      changed = true;
    }
    if (this.vel && !this.dragging) {
      this.bearing = normDeg(this.bearing + this.vel * dt);
      this.vel *= Math.pow(0.04, dt);
      if (Math.abs(this.vel) < 1.5) this.vel = 0;
      changed = true;
    }
    if (changed) { this.dirty = true; this.emitView(); }
    if (this.scene && this.ambient && ts - this.lastAmbient > 110) {
      this.lastAmbient = ts;
      this.dirty = true;
    }
    if (this.dirty) {
      this.render();
      this.dirty = false;
    }
    requestAnimationFrame(this._loop);
  };

  Panorama.prototype.destroy = function () {
    window.removeEventListener('resize', this._onWinResize);
    if (this._ro) this._ro.disconnect();
  };

  G.Panorama = {
    create: function (canvas, opts) { return new Panorama(canvas, opts); },
    LANDMARKS: LANDMARKS,
    PROP_DEFS: PROP_DEFS,
    SKY: SKY
  };
})(window.GeoOffline);
