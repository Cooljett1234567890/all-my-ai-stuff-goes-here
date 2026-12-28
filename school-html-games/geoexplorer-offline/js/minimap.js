/* ============================================================================
   GeoExplorer Offline — js/minimap.js
   Zoomable / pannable equirectangular world map drawn from GeoOffline.WORLD.
   Click to drop a pin, lock a guess, reveal an animated dashed geodesic line
   between guess and actual, with Haversine distance + GeoGuessr scoring.
   ========================================================================== */
window.GeoOffline = window.GeoOffline || {};

(function (G) {
  'use strict';

  var RAD = Math.PI / 180;
  var DEG = 180 / Math.PI;
  var TAU = Math.PI * 2;
  var PAD = 8;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function wrapLng(l) {
    l = ((l + 180) % 360 + 360) % 360 - 180;
    return l === -180 ? 180 : l;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeOutBack(t) {
    var c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  /* ==========================================================================
     G.Geo — shared geography + scoring helpers
     ========================================================================== */
  var EARTH_R = 6371.0088;
  var MAP_SCALE = 14916; // km — classic world-map scale for 5000 * e^(-10d/scale)

  function haversine(a, b) {
    if (!a || !b) return 0;
    var dLat = (b.lat - a.lat) * RAD;
    var dLng = (b.lng - a.lng) * RAD;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * EARTH_R * Math.asin(Math.min(1, Math.sqrt(s)));
  }

  function scoreFor(distKm, mapScale) {
    var s = mapScale || MAP_SCALE;
    return Math.round(5000 * Math.exp(-10 * distKm / s));
  }

  function geodesic(a, b, steps) {
    steps = steps || 64;
    var p1 = a.lat * RAD, l1 = a.lng * RAD, p2 = b.lat * RAD, l2 = b.lng * RAD;
    var v1 = [Math.cos(p1) * Math.cos(l1), Math.cos(p1) * Math.sin(l1), Math.sin(p1)];
    var v2 = [Math.cos(p2) * Math.cos(l2), Math.cos(p2) * Math.sin(l2), Math.sin(p2)];
    var dot = clamp(v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2], -1, 1);
    var om = Math.acos(dot);
    var out = [];
    for (var i = 0; i <= steps; i++) {
      var t = i / steps, x, y, z;
      if (om < 1e-6) { x = v1[0]; y = v1[1]; z = v1[2]; }
      else {
        var s1 = Math.sin((1 - t) * om) / Math.sin(om);
        var s2 = Math.sin(t * om) / Math.sin(om);
        x = v1[0] * s1 + v2[0] * s2;
        y = v1[1] * s1 + v2[1] * s2;
        z = v1[2] * s1 + v2[2] * s2;
      }
      out.push({ lat: Math.asin(clamp(z, -1, 1)) * DEG, lng: Math.atan2(y, x) * DEG });
    }
    return out;
  }

  function fmtNum(n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function formatKm(km) {
    if (km < 1) return Math.round(km * 1000) + ' m';
    if (km < 10) return (Math.round(km * 10) / 10).toFixed(1) + ' km';
    return fmtNum(km) + ' km';
  }
  function formatMiles(km) {
    var mi = km * 0.621371;
    if (mi < 1) return Math.round(mi * 5280) + ' ft';
    if (mi < 10) return (Math.round(mi * 10) / 10).toFixed(1) + ' mi';
    return fmtNum(mi) + ' mi';
  }
  function formatLatLng(lat, lng) {
    var ns = lat >= 0 ? 'N' : 'S', ew = lng >= 0 ? 'E' : 'W';
    return Math.abs(lat).toFixed(2) + '°' + ns + ', ' + Math.abs(lng).toFixed(2) + '°' + ew;
  }

  G.Geo = {
    EARTH_R: EARTH_R,
    MAP_SCALE: MAP_SCALE,
    haversine: haversine,
    score: scoreFor,
    geodesic: geodesic,
    formatKm: formatKm,
    formatMiles: formatMiles,
    formatLatLng: formatLatLng,
    formatNumber: fmtNum
  };

  /* ==========================================================================
     World data preparation
     ========================================================================== */
  var CONTINENT_COLORS = {
    'Africa': '#4b4a9c',
    'Europe': '#5566c2',
    'Asia': '#4658a8',
    'North America': '#4a6ab4',
    'South America': '#3f7a9e',
    'Oceania': '#3c8494',
    'Antarctica': '#4d5878',
    'Seven seas (open ocean)': '#4658a8'
  };

  var SHORT_NAMES = {
    'United States of America': 'UNITED STATES',
    'United Kingdom': 'UNITED KINGDOM',
    'Russian Federation': 'RUSSIA',
    'Dem. Rep. Congo': 'DR CONGO',
    'Central African Rep.': 'CENTRAL AFRICAN REP.',
    'Dominican Rep.': 'DOMINICAN REP.',
    'Eq. Guinea': 'EQ. GUINEA',
    'S. Sudan': 'S. SUDAN',
    'Bosnia and Herz.': 'BOSNIA & HERZ.',
    'Solomon Is.': 'SOLOMON IS.',
    'Fr. S. Antarctic Lands': 'FR. S. ANTARCTIC LANDS',
    'W. Sahara': 'W. SAHARA',
    'Falkland Is.': 'FALKLAND IS.',
    'N. Cyprus': 'N. CYPRUS',
    'Czechia': 'CZECHIA',
    'North Macedonia': 'N. MACEDONIA',
    'eSwatini': 'ESWATINI',
    'Timor-Leste': 'TIMOR-LESTE',
    'Trinidad and Tobago': 'TRINIDAD & TOBAGO',
    'Papua New Guinea': 'PAPUA NEW GUINEA',
    'New Zealand': 'NEW ZEALAND',
    'South Africa': 'SOUTH AFRICA',
    'Saudi Arabia': 'SAUDI ARABIA',
    'United Arab Emirates': 'UAE',
    'South Korea': 'S. KOREA',
    'North Korea': 'N. KOREA',
    'Myanmar': 'MYANMAR',
    'Ivory Coast': 'IVORY COAST',
    'Côte d\'Ivoire': 'IVORY COAST',
    'Lao PDR': 'LAOS',
    'Lao People\'s Dem. Rep.': 'LAOS',
    'Dem. Rep. Korea': 'N. KOREA',
    'Republic of Korea': 'S. KOREA',
    'Syrian Arab Republic': 'SYRIA',
    'Iran': 'IRAN',
    'Islamic Republic of Iran': 'IRAN',
    'Venezuela': 'VENEZUELA',
    'Bolivia': 'BOLIVIA',
    'Tanzania': 'TANZANIA',
    'Mozambique': 'MOZAMBIQUE',
    'Madagascar': 'MADAGASCAR',
    'Kazakhstan': 'KAZAKHSTAN',
    'Indonesia': 'INDONESIA',
    'Philippines': 'PHILIPPINES',
    'Bangladesh': 'BANGLADESH',
    'Pakistan': 'PAKISTAN',
    'Nigeria': 'NIGERIA',
    'Ethiopia': 'ETHIOPIA',
    'Argentina': 'ARGENTINA',
    'Colombia': 'COLOMBIA',
    'Greenland': 'GREENLAND',
    'Iceland': 'ICELAND',
    'Norway': 'NORWAY',
    'Sweden': 'SWEDEN',
    'Finland': 'FINLAND',
    'Germany': 'GERMANY',
    'France': 'FRANCE',
    'Spain': 'SPAIN',
    'Portugal': 'PORTUGAL',
    'Italy': 'ITALY',
    'Poland': 'POLAND',
    'Ukraine': 'UKRAINE',
    'Turkey': 'TURKEY',
    'Türkiye': 'TÜRKIYE',
    'Egypt': 'EGYPT',
    'Libya': 'LIBYA',
    'Algeria': 'ALGERIA',
    'Morocco': 'MOROCCO',
    'Mali': 'MALI',
    'Niger': 'NIGER',
    'Chad': 'CHAD',
    'Sudan': 'SUDAN',
    'Angola': 'ANGOLA',
    'Namibia': 'NAMIBIA',
    'Botswana': 'BOTSWANA',
    'Zimbabwe': 'ZIMBABWE',
    'Zambia': 'ZAMBIA',
    'Kenya': 'KENYA',
    'Somalia': 'SOMALIA',
    'Peru': 'PERU',
    'Chile': 'CHILE',
    'Brazil': 'BRAZIL',
    'Mexico': 'MEXICO',
    'Canada': 'CANADA',
    'Australia': 'AUSTRALIA',
    'India': 'INDIA',
    'China': 'CHINA',
    'Mongolia': 'MONGOLIA',
    'Japan': 'JAPAN',
    'Thailand': 'THAILAND',
    'Vietnam': 'VIETNAM',
    'Malaysia': 'MALAYSIA',
    'Afghanistan': 'AFGHANISTAN',
    'Somaliland': 'SOMALILAND',
    'Palestine': 'PALESTINE',
    'Taiwan': 'TAIWAN',
    'Antarctica': 'ANTARCTICA'
  };

  var CONTINENT_LABELS = [
    { name: 'NORTH AMERICA', lng: -100, lat: 47 },
    { name: 'SOUTH AMERICA', lng: -62, lat: -26 },
    { name: 'EUROPE', lng: 18, lat: 54 },
    { name: 'AFRICA', lng: 20, lat: 6 },
    { name: 'ASIA', lng: 92, lat: 47 },
    { name: 'OCEANIA', lng: 134, lat: -26 }
  ];
  var OCEAN_LABELS = [
    { name: 'Pacific Ocean', lng: -140, lat: -5 },
    { name: 'Pacific Ocean', lng: 170, lat: 10 },
    { name: 'Atlantic Ocean', lng: -32, lat: 28 },
    { name: 'Indian Ocean', lng: 78, lat: -28 },
    { name: 'Arctic Ocean', lng: 10, lat: 77 },
    { name: 'Southern Ocean', lng: 60, lat: -58 }
  ];

  var prepared = null;
  function prepareWorld() {
    if (prepared) return prepared;
    var raw = G.WORLD || [];
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var c = raw[i];
      var rings = c[4] || [];
      var minLng = 999, maxLng = -999, minLat = 999, maxLat = -999;
      var bestArea = -1, bestCx = 0, bestCy = 0, totalArea = 0;
      for (var r = 0; r < rings.length; r++) {
        var ring = rings[r];
        var a = 0, cx = 0, cy = 0;
        for (var p = 0; p < ring.length; p++) {
          var pt = ring[p];
          if (pt[0] < minLng) minLng = pt[0];
          if (pt[0] > maxLng) maxLng = pt[0];
          if (pt[1] < minLat) minLat = pt[1];
          if (pt[1] > maxLat) maxLat = pt[1];
          var q = ring[(p + 1) % ring.length];
          var cross = pt[0] * q[1] - q[0] * pt[1];
          a += cross;
          cx += (pt[0] + q[0]) * cross;
          cy += (pt[1] + q[1]) * cross;
        }
        a = a / 2;
        totalArea += Math.abs(a);
        if (Math.abs(a) > bestArea) {
          bestArea = Math.abs(a);
          if (Math.abs(a) > 1e-9) {
            bestCx = cx / (6 * a);
            bestCy = cy / (6 * a);
          } else {
            bestCx = (minLng + maxLng) / 2;
            bestCy = (minLat + maxLat) / 2;
          }
        }
      }
      out.push({
        name: c[0], iso: c[1], continent: c[2], subregion: c[3], rings: rings,
        bbox: [minLng, minLat, maxLng, maxLat],
        cx: bestCx, cy: bestCy,
        size: Math.sqrt(totalArea),
        color: CONTINENT_COLORS[c[2]] || '#4658a8',
        label: SHORT_NAMES[c[0]] || c[0].toUpperCase()
      });
    }
    prepared = out;
    return out;
  }

  function pointInRing(lng, lat, ring) {
    var inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if (((yi > lat) !== (yj > lat)) && (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }

  function countryAt(lng, lat) {
    var list = prepareWorld();
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (lng < c.bbox[0] || lng > c.bbox[2] || lat < c.bbox[1] || lat > c.bbox[3]) continue;
      for (var r = 0; r < c.rings.length; r++) {
        if (pointInRing(lng, lat, c.rings[r])) return c;
      }
    }
    return null;
  }

  /* ==========================================================================
     Minimap
     ========================================================================== */
  var DEFAULT_CAM = { lng: 0, lat: -3, zoom: 1 };
  var MIN_ZOOM = 1, MAX_ZOOM = 24;

  function Minimap(canvas, opts) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.opts = opts || {};
    this.W = 0; this.H = 0; this.dpr = 1;
    this.cam = { lng: DEFAULT_CAM.lng, lat: DEFAULT_CAM.lat, zoom: DEFAULT_CAM.zoom };
    this.camAnim = null;
    this.guess = null;
    this.actual = null;
    this.interactive = true;
    this.hover = null;
    this.pointers = {};
    this.drag = null;
    this.pinch = null;
    this.guessDropAt = 0;
    this.actualDropAt = 0;
    this.revealStart = 0;
    this.revealDur = 950;
    this.linePoints = null;
    this.distanceKm = 0;
    this.revealDone = null;
    this.animating = false;
    this.dirty = true;
    this.time = 0;
    this.countries = prepareWorld();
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

  Minimap.prototype.ppd = function () {
    return (this.W - PAD * 2) / 360 * this.cam.zoom;
  };

  Minimap.prototype.resize = function () {
    var c = this.canvas;
    var w = c.clientWidth || c.parentNode.clientWidth || 320;
    var h = c.clientHeight || c.parentNode.clientHeight || 220;
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    if (w === this.W && h === this.H && dpr === this.dpr) return;
    this.W = w; this.H = h; this.dpr = dpr;
    c.width = Math.max(1, Math.round(w * dpr));
    c.height = Math.max(1, Math.round(h * dpr));
    this.clampCam();
    this.dirty = true;
  };

  Minimap.prototype.clampCam = function () {
    var z = clamp(this.cam.zoom, MIN_ZOOM, MAX_ZOOM);
    this.cam.zoom = z;
    if (z <= 1.02) {
      this.cam.zoom = 1;
      this.cam.lng = DEFAULT_CAM.lng;
      this.cam.lat = DEFAULT_CAM.lat;
      return;
    }
    var ppd = this.ppd();
    var halfLat = (this.H / 2) / ppd;
    if (halfLat * 2 >= 180) this.cam.lat = DEFAULT_CAM.lat;
    else this.cam.lat = clamp(this.cam.lat, -90 + halfLat, 90 - halfLat);
    this.cam.lng = wrapLng(this.cam.lng);
  };

  Minimap.prototype.lngAt = function (sx) {
    return this.cam.lng + (sx - this.W / 2) / this.ppd();
  };
  Minimap.prototype.latAt = function (sy) {
    return this.cam.lat - (sy - this.H / 2) / this.ppd();
  };
  Minimap.prototype.sx = function (lng) {
    return this.W / 2 + (lng - this.cam.lng) * this.ppd();
  };
  Minimap.prototype.sy = function (lat) {
    return this.H / 2 - (lat - this.cam.lat) * this.ppd();
  };

  Minimap.prototype.zoomAt = function (factor, sx, sy) {
    if (sx == null) { sx = this.W / 2; sy = this.H / 2; }
    var beforeLng = this.lngAt(sx);
    var beforeLat = this.latAt(sy);
    var nz = clamp(this.cam.zoom * factor, MIN_ZOOM, MAX_ZOOM);
    if (nz === this.cam.zoom) return;
    this.cam.zoom = nz;
    var ppd = this.ppd();
    this.cam.lng = beforeLng - (sx - this.W / 2) / ppd;
    this.cam.lat = beforeLat + (sy - this.H / 2) / ppd;
    this.camAnim = null;
    this.clampCam();
    this.dirty = true;
    if (this.opts.onZoom) this.opts.onZoom(this.cam.zoom);
  };

  Minimap.prototype.zoomBy = function (factor) {
    this.zoomAt(factor, this.W / 2, this.H / 2);
  };

  Minimap.prototype.reset = function () {
    this.guess = null;
    this.actual = null;
    this.linePoints = null;
    this.distanceKm = 0;
    this.hover = null;
    this.camAnim = null;
    this.cam = { lng: DEFAULT_CAM.lng, lat: DEFAULT_CAM.lat, zoom: DEFAULT_CAM.zoom };
    this.interactive = true;
    this.animating = false;
    this.dirty = true;
    if (this.opts.onGuess) this.opts.onGuess(null);
    if (this.opts.onCoords) this.opts.onCoords(null);
  };

  Minimap.prototype.resetView = function () {
    this.camAnim = null;
    this.cam = { lng: DEFAULT_CAM.lng, lat: DEFAULT_CAM.lat, zoom: DEFAULT_CAM.zoom };
    this.dirty = true;
    if (this.opts.onZoom) this.opts.onZoom(this.cam.zoom);
  };

  Minimap.prototype.setInteractive = function (on) {
    this.interactive = !!on;
    this.canvas.style.cursor = on ? 'crosshair' : 'grab';
  };

  Minimap.prototype.getGuess = function () {
    return this.guess ? { lat: this.guess.lat, lng: this.guess.lng } : null;
  };

  Minimap.prototype.setGuess = function (lat, lng) {
    if (!this.interactive) return;
    this.guess = { lat: clamp(lat, -85, 85), lng: wrapLng(lng) };
    this.guessDropAt = performance.now();
    this.dirty = true;
    this.animating = true;
    if (this.opts.onGuess) this.opts.onGuess(this.getGuess());
  };

  Minimap.prototype.clearGuess = function () {
    if (!this.interactive) return;
    this.guess = null;
    this.dirty = true;
    if (this.opts.onGuess) this.opts.onGuess(null);
  };

  Minimap.prototype.fitTo = function (points, padFrac, dur) {
    var lngs = points.map(function (p) { return p.lng; });
    var lats = points.map(function (p) { return p.lat; });
    var minLng = Math.min.apply(null, lngs), maxLng = Math.max.apply(null, lngs);
    if (maxLng - minLng > 180) {
      lngs = lngs.map(function (l) { return l < 0 ? l + 360 : l; });
      minLng = Math.min.apply(null, lngs); maxLng = Math.max.apply(null, lngs);
    }
    var minLat = Math.min.apply(null, lats), maxLat = Math.max.apply(null, lats);
    var cLng = (minLng + maxLng) / 2;
    var cLat = (minLat + maxLat) / 2;
    var spanLng = Math.max(maxLng - minLng, 8);
    var spanLat = Math.max(maxLat - minLat, 8);
    var basePpd = (this.W - PAD * 2) / 360;
    var availW = this.W * (padFrac || 0.7);
    var availH = this.H * (padFrac || 0.7);
    var z = Math.min(availW / (spanLng * basePpd), availH / (spanLat * basePpd));
    z = clamp(z, 1, 6);
    var to;
    if (z <= 1.02) to = { lng: DEFAULT_CAM.lng, lat: DEFAULT_CAM.lat, zoom: 1 };
    else to = { lng: wrapLng(cLng), lat: clamp(cLat, -55, 70), zoom: z };
    this.camAnim = {
      from: { lng: this.cam.lng, lat: this.cam.lat, zoom: this.cam.zoom },
      to: to,
      start: performance.now(),
      dur: dur == null ? 750 : dur
    };
    // shortest path in longitude
    var d = to.lng - this.cam.lng;
    if (d > 180) this.camAnim.from.lng += 360;
    else if (d < -180) this.camAnim.from.lng -= 360;
    this.animating = true;
    this.dirty = true;
  };

  Minimap.prototype.reveal = function (actual, guess) {
    var self = this;
    this.actual = { lat: actual.lat, lng: actual.lng };
    if (guess) this.guess = { lat: guess.lat, lng: guess.lng };
    this.interactive = false;
    this.hover = null;
    this.revealStart = performance.now();
    this.actualDropAt = this.revealStart + 480;
    this.linePoints = this.guess ? geodesic(this.guess, this.actual, 72) : null;
    this.distanceKm = this.guess ? haversine(this.guess, this.actual) : 0;
    var pts = this.guess ? [this.guess, this.actual] : [this.actual];
    this.fitTo(pts, 0.66, 820);
    this.animating = true;
    this.dirty = true;
    return new Promise(function (resolve) {
      self.revealDone = resolve;
      setTimeout(function () {
        if (self.revealDone) {
          var r = self.revealDone;
          self.revealDone = null;
          r();
        }
      }, 1050);
    });
  };

  /* ---- events ------------------------------------------------------------ */

  Minimap.prototype._pos = function (e) {
    var r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  Minimap.prototype._bind = function () {
    var self = this;
    var c = this.canvas;
    c.style.touchAction = 'none';

    c.addEventListener('pointerdown', function (e) {
      if (e.button != null && e.button !== 0) return;
      var p = self._pos(e);
      self.pointers[e.pointerId] = p;
      try { c.setPointerCapture(e.pointerId); } catch (err) {}
      var ids = Object.keys(self.pointers);
      if (ids.length === 2) {
        var a = self.pointers[ids[0]], b = self.pointers[ids[1]];
        self.pinch = {
          dist: Math.hypot(a.x - b.x, a.y - b.y),
          zoom: self.cam.zoom,
          cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2
        };
        self.drag = null;
        return;
      }
      self.camAnim = null;
      self.drag = {
        x: p.x, y: p.y, moved: false,
        camLng: self.cam.lng, camLat: self.cam.lat,
        ppd: self.ppd(), pointerId: e.pointerId
      };
    });

    c.addEventListener('pointermove', function (e) {
      var p = self._pos(e);
      if (self.pointers[e.pointerId]) self.pointers[e.pointerId] = p;
      var ids = Object.keys(self.pointers);
      if (ids.length === 2 && self.pinch) {
        var a = self.pointers[ids[0]], b = self.pointers[ids[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y);
        if (self.pinch.dist > 4) {
          var f = d / self.pinch.dist;
          var target = clamp(self.pinch.zoom * f, MIN_ZOOM, MAX_ZOOM);
          self.zoomAt(target / self.cam.zoom, self.pinch.cx, self.pinch.cy);
        }
        return;
      }
      if (self.drag && self.drag.pointerId === e.pointerId) {
        var dx = p.x - self.drag.x, dy = p.y - self.drag.y;
        if (!self.drag.moved && Math.hypot(dx, dy) > 4) {
          self.drag.moved = true;
          c.style.cursor = 'grabbing';
        }
        if (self.drag.moved) {
          var ppd = self.drag.ppd;
          self.cam.lng = self.drag.camLng - dx / ppd;
          self.cam.lat = self.drag.camLat + dy / ppd;
          self.clampCam();
          self.dirty = true;
        }
        return;
      }
      // hover
      if (self.interactive) {
        var lng = wrapLng(self.lngAt(p.x));
        var lat = clamp(self.latAt(p.y), -85, 85);
        var hit = countryAt(lng, lat);
        var name = hit ? hit.name : null;
        if (name !== (self.hover && self.hover.name)) {
          self.hover = hit ? { name: hit.name, x: p.x, y: p.y, iso: hit.iso } : null;
          self.dirty = true;
          if (self.opts.onHover) self.opts.onHover(name);
        } else if (self.hover) {
          self.hover.x = p.x; self.hover.y = p.y;
          self.dirty = true;
        }
        if (self.opts.onCoords) self.opts.onCoords({ lat: lat, lng: lng, guess: self.guess });
      }
    });

    function endPointer(e) {
      var p = self._pos(e);
      delete self.pointers[e.pointerId];
      if (Object.keys(self.pointers).length < 2) self.pinch = null;
      var d = self.drag;
      if (d && d.pointerId === e.pointerId) {
        self.drag = null;
        c.style.cursor = self.interactive ? 'crosshair' : 'grab';
        if (!d.moved && self.interactive && e.type === 'pointerup') {
          var lng = wrapLng(self.lngAt(p.x));
          var lat = clamp(self.latAt(p.y), -85, 85);
          self.setGuess(lat, lng);
        }
      }
    }
    c.addEventListener('pointerup', endPointer);
    c.addEventListener('pointercancel', endPointer);
    c.addEventListener('pointerleave', function () {
      if (self.hover) { self.hover = null; self.dirty = true; if (self.opts.onHover) self.opts.onHover(null); }
    });

    c.addEventListener('wheel', function (e) {
      e.preventDefault();
      var p = self._pos(e);
      var f = Math.exp(-e.deltaY * 0.0016);
      self.zoomAt(f, p.x, p.y);
    }, { passive: false });

    c.addEventListener('dblclick', function (e) {
      e.preventDefault();
      var p = self._pos(e);
      self.zoomAt(1.7, p.x, p.y);
    });

    c.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      if (self.interactive && self.guess) self.clearGuess();
    });
  };

  /* ---- rendering --------------------------------------------------------- */

  Minimap.prototype._frame = function (ts) {
    var now = ts || performance.now();
    var active = false;
    if (this.camAnim) {
      var a = this.camAnim;
      var t = clamp((now - a.start) / a.dur, 0, 1);
      var e = easeInOut(t);
      this.cam.lng = lerp(a.from.lng, a.to.lng, e);
      this.cam.lat = lerp(a.from.lat, a.to.lat, e);
      this.cam.zoom = Math.exp(lerp(Math.log(a.from.zoom), Math.log(a.to.zoom), e));
      this.clampCam();
      this.dirty = true;
      if (t >= 1) { this.camAnim = null; this.cam = { lng: a.to.lng, lat: a.to.lat, zoom: a.to.zoom }; this.clampCam(); }
      else active = true;
    }
    if (this.linePoints && now - this.revealStart < this.revealDur + 600) {
      active = true; this.dirty = true;
    }
    if (this.guess && now - this.guessDropAt < 600) { active = true; this.dirty = true; }
    if (this.actual && now - this.actualDropAt < 700) { active = true; this.dirty = true; }
    if (this.dirty) {
      this.time = now;
      this.draw(now);
      this.dirty = false;
    }
    if (active) this.animating = true;
    else this.animating = false;
    requestAnimationFrame(this._loop);
  };

  Minimap.prototype.draw = function (now) {
    var ctx = this.ctx, W = this.W, H = this.H;
    if (!W || !H) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Ocean
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0e1a40');
    g.addColorStop(0.55, '#0b1433');
    g.addColorStop(1, '#080f27');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    var ppd = this.ppd();
    var worldW = 360 * ppd;

    // Subtle ocean glow
    var rg = ctx.createRadialGradient(W * 0.5, H * 0.45, 10, W * 0.5, H * 0.45, Math.max(W, H) * 0.75);
    rg.addColorStop(0, 'rgba(90,110,220,0.14)');
    rg.addColorStop(1, 'rgba(90,110,220,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);

    this._drawGraticule(ctx, ppd, worldW);
    this._drawCountries(ctx, ppd, worldW);
    this._drawLabels(ctx, ppd, worldW);
    this._drawPins(ctx, now, ppd, worldW);
    this._drawHover(ctx);

    // Inner border
    ctx.strokeStyle = 'rgba(170,150,255,0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, W - 1, H - 1);
  };

  Minimap.prototype._drawGraticule = function (ctx, ppd, worldW) {
    var W = this.W, H = this.H;
    ctx.save();
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = 'rgba(130,150,230,0.10)';
    ctx.beginPath();
    for (var lng = -180; lng <= 180; lng += 30) {
      var x = W / 2 + (lng - this.cam.lng) * ppd;
      for (var k = -1; k <= 1; k++) {
        var xx = x + k * worldW;
        if (xx < -1 || xx > W + 1) continue;
        ctx.moveTo(xx, 0); ctx.lineTo(xx, H);
      }
    }
    for (var lat = -60; lat <= 80; lat += 20) {
      var y = H / 2 - (lat - this.cam.lat) * ppd;
      if (y < -1 || y > H + 1) continue;
      ctx.moveTo(0, y); ctx.lineTo(W, y);
    }
    ctx.stroke();
    // Equator slightly stronger
    var ey = H / 2 - (0 - this.cam.lat) * ppd;
    if (ey > 0 && ey < H) {
      ctx.strokeStyle = 'rgba(140,160,240,0.16)';
      ctx.beginPath(); ctx.moveTo(0, ey); ctx.lineTo(W, ey); ctx.stroke();
    }
    ctx.restore();
  };

  Minimap.prototype._drawCountries = function (ctx, ppd, worldW) {
    var W = this.W, H = this.H;
    var camLng = this.cam.lng, camLat = this.cam.lat;
    var list = this.countries;
    var hoverName = this.hover ? this.hover.name : null;
    var offsets = [0, -worldW, worldW];
    ctx.lineJoin = 'round';
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      var x0 = W / 2 + (c.bbox[0] - camLng) * ppd;
      var x1 = W / 2 + (c.bbox[2] - camLng) * ppd;
      var y0 = H / 2 - (c.bbox[3] - camLat) * ppd;
      var y1 = H / 2 - (c.bbox[1] - camLat) * ppd;
      if (y1 < -4 || y0 > H + 4) continue;
      for (var o = 0; o < offsets.length; o++) {
        var off = offsets[o];
        if (x1 + off < -4 || x0 + off > W + 4) continue;
        var isHover = hoverName === c.name;
        ctx.beginPath();
        for (var r = 0; r < c.rings.length; r++) {
          var ring = c.rings[r];
          for (var p = 0; p < ring.length; p++) {
            var px = W / 2 + (ring[p][0] - camLng) * ppd + off;
            var py = H / 2 - (ring[p][1] - camLat) * ppd;
            if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
        }
        ctx.fillStyle = isHover ? '#8f7dff' : c.color;
        ctx.fill();
        ctx.strokeStyle = isHover ? 'rgba(255,255,255,0.85)' : 'rgba(185,200,255,0.32)';
        ctx.lineWidth = isHover ? 1.1 : 0.65;
        ctx.stroke();
      }
    }
  };

  Minimap.prototype._drawLabels = function (ctx, ppd, worldW) {
    var W = this.W, H = this.H;
    var camLng = this.cam.lng, camLat = this.cam.lat;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Ocean labels
    if (this.cam.zoom < 2.2) {
      ctx.font = 'italic 600 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(120,150,230,0.38)';
      for (var o = 0; o < OCEAN_LABELS.length; o++) {
        var ol = OCEAN_LABELS[o];
        var ox = W / 2 + (ol.lng - camLng) * ppd;
        var oy = H / 2 - (ol.lat - camLat) * ppd;
        if (ox < -60 || ox > W + 60 || oy < -10 || oy > H + 10) continue;
        ctx.fillText(ol.name, ox, oy);
      }
    }

    // Continent labels at low zoom
    if (this.cam.zoom < 1.45) {
      var alpha = clamp(1.45 - this.cam.zoom, 0, 0.45) * 0.85;
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(225,230,255,' + alpha.toFixed(3) + ')';
      for (var k = 0; k < CONTINENT_LABELS.length; k++) {
        var cl = CONTINENT_LABELS[k];
        var cx = W / 2 + (cl.lng - camLng) * ppd;
        var cy = H / 2 - (cl.lat - camLat) * ppd;
        if (cx < -80 || cx > W + 80 || cy < -10 || cy > H + 10) continue;
        this._spacedText(ctx, cl.name, cx, cy, 1.6);
      }
    }

    // Country labels (only once there is room for them)
    var list = this.countries;
    var showCountries = this.cam.zoom > 1.3 || H >= 170;
    if (showCountries) for (var i = 0; i < list.length; i++) {
      var c = list[i];
      var px = W / 2 + (c.cx - camLng) * ppd;
      var py = H / 2 - (c.cy - camLat) * ppd;
      if (px < -40 || px > W + 40 || py < -10 || py > H + 10) continue;
      var room = c.size * ppd;
      if (room < 30) continue;
      var fs = clamp(room * 0.14, 6.5, 11.5);
      ctx.font = '700 ' + fs.toFixed(1) + 'px "Segoe UI", system-ui, sans-serif';
      var text = c.label;
      var tw = ctx.measureText(text).width;
      if (tw > room * 1.05) continue;
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = 'rgba(8,12,34,0.72)';
      ctx.strokeText(text, px, py);
      ctx.fillStyle = this.hover && this.hover.name === c.name ? '#ffffff' : 'rgba(222,230,255,0.82)';
      ctx.fillText(text, px, py);
    }
    ctx.restore();
  };

  Minimap.prototype._spacedText = function (ctx, text, x, y, spacing) {
    var total = 0, i;
    var widths = [];
    for (i = 0; i < text.length; i++) {
      var w = ctx.measureText(text[i]).width + spacing;
      widths.push(w); total += w;
    }
    total -= spacing;
    var cx = x - total / 2;
    ctx.textAlign = 'left';
    for (i = 0; i < text.length; i++) {
      ctx.fillText(text[i], cx, y);
      cx += widths[i];
    }
    ctx.textAlign = 'center';
  };

  Minimap.prototype._drawPins = function (ctx, now, ppd, worldW) {
    var W = this.W, H = this.H;
    var camLng = this.cam.lng, camLat = this.cam.lat;

    // Geodesic line
    if (this.linePoints && this.linePoints.length > 1) {
      var prog = clamp((now - this.revealStart) / (this.revealDur * 0.72), 0, 1);
      var eased = 1 - Math.pow(1 - prog, 3);
      var pts = this.linePoints;
      var maxIdx = Math.floor(eased * (pts.length - 1));
      var offsets = [0, -worldW, worldW];
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (var o = 0; o < offsets.length; o++) {
        var off = offsets[o];
        ctx.beginPath();
        var started = false;
        for (var i = 0; i <= maxIdx; i++) {
          var x = W / 2 + (pts[i].lng - camLng) * ppd + off;
          var y = H / 2 - (pts[i].lat - camLat) * ppd;
          if (i > 0) {
            var px = W / 2 + (pts[i - 1].lng - camLng) * ppd + off;
            if (Math.abs(x - px) > worldW * 0.5) { started = false; }
          }
          if (!started) { ctx.moveTo(x, y); started = true; }
          else ctx.lineTo(x, y);
        }
        // glow pass
        ctx.strokeStyle = 'rgba(255,209,102,0.28)';
        ctx.lineWidth = 6;
        ctx.setLineDash([]);
        ctx.stroke();
        // dashed animated pass
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 6]);
        ctx.lineDashOffset = -(now * 0.035);
        ctx.stroke();
      }
      ctx.restore();

      // Distance chip near midpoint
      if (prog > 0.55) {
        var mid = pts[Math.floor(pts.length / 2)];
        var mx = W / 2 + (mid.lng - camLng) * ppd;
        var my = H / 2 - (mid.lat - camLat) * ppd;
        // pick the wrapped copy closest to the canvas center
        while (mx < 20) mx += worldW;
        while (mx > W - 20) mx -= worldW;
        if (mx > 20 && mx < W - 20 && my > 14 && my < H - 14) {
          var label = formatKm(this.distanceKm);
          ctx.save();
          ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
          var tw = ctx.measureText(label).width;
          var bw = tw + 16, bh = 20;
          var bx = clamp(mx - bw / 2, 4, W - bw - 4);
          var by = clamp(my - bh - 8, 4, H - bh - 4);
          ctx.fillStyle = 'rgba(12,10,36,0.88)';
          ctx.strokeStyle = 'rgba(255,209,102,0.7)';
          ctx.lineWidth = 1;
          this._roundRect(ctx, bx, by, bw, bh, 10);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ffe6a8';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, bx + bw / 2, by + bh / 2 + 0.5);
          ctx.restore();
        }
      }
    }

    // Guess pin
    if (this.guess) {
      var gx = W / 2 + (this.guess.lng - camLng) * ppd;
      var gy = H / 2 - (this.guess.lat - camLat) * ppd;
      var gt = clamp((now - this.guessDropAt) / 420, 0, 1);
      var gs = gt < 1 ? easeOutBack(gt) : 1;
      for (var k = -1; k <= 1; k++) {
        var xx = gx + k * worldW;
        if (xx < -20 || xx > W + 20) continue;
        this._pin(ctx, xx, gy, '#ff5ca8', '#ffd0e8', gs, 'G');
        if (gt < 1) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255,92,168,' + (0.6 * (1 - gt)).toFixed(3) + ')';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(xx, gy, 6 + gt * 22, (6 + gt * 22) * 0.42, 0, 0, TAU);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Actual pin
    if (this.actual) {
      var ax = W / 2 + (this.actual.lng - camLng) * ppd;
      var ay = H / 2 - (this.actual.lat - camLat) * ppd;
      var at = clamp((now - this.actualDropAt) / 480, 0, 1);
      if (at > 0) {
        var as = at < 1 ? easeOutBack(at) : 1;
        for (var k2 = -1; k2 <= 1; k2++) {
          var xx2 = ax + k2 * worldW;
          if (xx2 < -20 || xx2 > W + 20) continue;
          this._pin(ctx, xx2, ay, '#34d399', '#c9ffe9', as, '★');
          if (at < 1) {
            ctx.save();
            ctx.strokeStyle = 'rgba(52,211,153,' + (0.65 * (1 - at)).toFixed(3) + ')';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(xx2, ay, 6 + at * 26, (6 + at * 26) * 0.42, 0, 0, TAU);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }
  };

  Minimap.prototype._pin = function (ctx, x, y, color, light, scale, glyph) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 7, 3, 0, 0, TAU);
    ctx.fill();
    // teardrop
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-3.5, -7, -11, -11, -11, -19);
    ctx.arc(0, -19, 11, Math.PI, 0, false);
    ctx.bezierCurveTo(11, -11, 3.5, -7, 0, 0);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.stroke();
    // inner circle
    ctx.beginPath();
    ctx.arc(0, -19, 5.2, 0, TAU);
    ctx.fillStyle = light;
    ctx.fill();
    ctx.fillStyle = 'rgba(20,14,50,0.85)';
    ctx.font = '800 7px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, 0, -18.4);
    ctx.restore();
  };

  Minimap.prototype._drawHover = function (ctx) {
    if (!this.hover || this.drag) return;
    var W = this.W, H = this.H;
    var text = this.hover.name;
    ctx.save();
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    var tw = ctx.measureText(text).width;
    var bw = tw + 16, bh = 22;
    var bx = clamp(this.hover.x + 12, 4, W - bw - 4);
    var by = clamp(this.hover.y - 30, 4, H - bh - 4);
    ctx.fillStyle = 'rgba(14,11,40,0.92)';
    ctx.strokeStyle = 'rgba(160,140,255,0.5)';
    ctx.lineWidth = 1;
    this._roundRect(ctx, bx, by, bw, bh, 8);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#efeaff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + 8, by + bh / 2 + 0.5);
    ctx.restore();
  };

  Minimap.prototype._roundRect = function (ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  Minimap.prototype.destroy = function () {
    window.removeEventListener('resize', this._onWinResize);
    if (this._ro) this._ro.disconnect();
  };

  G.Minimap = {
    create: function (canvas, opts) { return new Minimap(canvas, opts); },
    countryAt: countryAt,
    DEFAULT_CAM: DEFAULT_CAM
  };
})(window.GeoOffline);
