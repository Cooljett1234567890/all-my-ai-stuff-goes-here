/* =========================================================================
   Roy's Pizzeria Offline  —  js/stations.js
   The four interactive stations (order, topping, baking, cutting), the
   Papa-style ticket renderer, procedural avatars and canvas pizza art.
   Exposed on window.Pizzeria.stations. No modules, no network.
   ========================================================================= */
(function () {
  'use strict';
  var P = (window.Pizzeria = window.Pizzeria || {});
  var D = P.data, E = P.engine, A = P.audio;
  var ST = (P.stations = {});
  var S = E.S;

  var TAU = Math.PI * 2;
  var PIZZA_R = 0.84;          /* pizza radius in normalized (-1..1) units */
  var TOPPING_MAX_R = 0.80;    /* toppings stay on the cheese              */
  var CLICK_MAX_R = 0.94;      /* clicks further out are ignored           */
  var CUT_R = 0.86;            /* cut lines span the whole pizza           */
  var DIAL_C = 113.1;          /* 2 * PI * 18 (dial ring circumference)    */

  var el = {};
  var current = 'order';
  var selected = null;
  var selectedLobby = null;
  var activeTopping = null;
  var uid = 0;

  var railCards = {};
  var railHintShown = false;
  var lobbyRows = {};
  var seatEls = {};
  var lobbyEmptyEl = null;
  var ovenSlots = [];
  var bowlEls = {};
  var reqRows = [];
  var miniCache = { topping: '', cut: '' };
  var cutStatEl = null;
  var lastCutCount = -1;
  var holderCache = '';
  var pulses = [];
  var topBase = null, topLayer = null, topLayerCtx = null, topLayerTicket = 0, topLayerCount = 0;
  var cutLayer = null, cutLayerCtx = null, cutLayerTicket = 0, cutLayerCook = -1;
  var panLayer = null;
  var drag = { active: false, mode: '', rect: null, sx: 0, sy: 0, cx: 0, cy: 0, ext: null, lastX: 999, lastY: 999, lastPlop: 0 };
  var bowlDrag = null;
  var stabBtns = [];
  var stationEls = {};

  var STATE_COLORS = { ordered: '#2f9bd8', building: '#2f9bd8', oven: '#f2921d', cutting: '#9a5bd6', served: '#999999' };

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function r3(v) { return Math.round(v * 1000) / 1000; }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;';
    });
  }
  function toast(text, kind) { if (P.ui && P.ui.toast) P.ui.toast(text, kind); }
  function nowMs() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

  /* ======================================================================
     EXTRA CSS (kept here so the existing stylesheet stays untouched)
     ====================================================================== */
  function injectCSS() {
    if ($('stationsExtraCss')) return;
    var st = document.createElement('style');
    st.id = 'stationsExtraCss';
    st.textContent = [
      '.ticket.railTicket{width:196px;height:67px;padding:4px 7px 5px;display:grid;grid-template-columns:58px 1fr;grid-template-rows:auto auto 1fr;column-gap:6px;align-items:center}',
      '.ticket.railTicket .tk-head{grid-column:2;grid-row:1;margin:0;padding-bottom:1px;line-height:1.1}',
      '.ticket.railTicket .tk-name{max-width:112px}',
      '.ticket.railTicket .tk-pie{grid-column:1;grid-row:1/span 3;width:58px;height:58px;margin:0}',
      '.ticket.railTicket .tk-foot{grid-column:2;grid-row:2;margin:0;padding-top:1px;line-height:1;justify-content:flex-start;gap:4px}',
      '.ticket.railTicket .tk-status{grid-column:2;grid-row:3;align-self:end;font-size:8px;font-weight:800;letter-spacing:.8px;color:#2f9bd8;padding-bottom:5px;white-space:nowrap}',
      '.ticket.railTicket .tk-patience{left:7px;right:7px;bottom:1px;height:3px}',
      '.ticket.railTicket .tk-bake,.ticket.railTicket .tk-cut{flex:0 0 auto}',
      '.ticket.full{width:100%;cursor:default;transform:none!important;padding:5px 7px 7px;box-shadow:0 2px 0 rgba(0,0,0,.18)}',
      '.ticket.full::before{display:none}',
      '.ticket.full:hover{transform:none}',
      '.ticket.full .tk-pie{width:100%;max-width:172px;height:auto;margin:2px auto 3px}',
      '.ticket.full .tk-head{padding-bottom:3px;margin-bottom:4px}',
      '.ticket.full .tk-name{max-width:120px;font-size:11px}',
      '.ticket.full .tk-dials{justify-content:space-around;padding:4px 0;gap:6px}',
      '.ticket.full .tk-dial{display:flex;align-items:center;gap:5px;font-size:9px;font-weight:800;color:#6d411c;line-height:1.15;text-align:left}',
      '.ticket.full .tk-dial b{color:#a35c10;letter-spacing:.6px;font-size:8.5px}',
      '.ticket.full .reqList{margin-top:7px;padding-top:6px;border-top:1.5px dashed #c8ad82}',
      '.reqRow.over .reqCount{color:#c0392b}',
      '.cutStat{margin-top:8px;padding:6px 8px;border-radius:8px;background:#fffdf6;border:2px solid #cbb08a;font-size:10.5px;font-weight:800;color:#6d411c;text-align:center;letter-spacing:.4px}',
      '.cutStat b{color:#9a5bd6}',
      '.seatSpot{cursor:pointer}',
      '.cust.picked{filter:drop-shadow(0 0 10px #ffe066) drop-shadow(0 6px 4px rgba(0,0,0,.28));transform:translateY(-5px)}',
      '.ovenSlot.empty .slotDial,.ovenSlot.empty canvas.slotPizza,.ovenSlot.empty .slotTicket{display:none}',
      '.slotTicket{position:absolute;left:50%;bottom:7px;transform:translateX(-50%);max-width:88%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px;font-weight:800;letter-spacing:.4px;color:#ffe9bd;background:rgba(0,0,0,.5);padding:2px 8px;border-radius:999px;pointer-events:none}',
      '.reactionItem{position:fixed;font-size:34px;line-height:1;pointer-events:none;z-index:330;animation:reactFloat 1.05s ease-out forwards;text-shadow:0 3px 6px rgba(0,0,0,.35)}',
      '@keyframes reactFloat{0%{opacity:0;transform:translate(-50%,-50%) scale(.4)}18%{opacity:1;transform:translate(-50%,-70%) scale(1.25)}100%{opacity:0;transform:translate(-50%,-190%) scale(1)}}',
      '.reportRank{padding:10px 12px;border-radius:12px;background:#fffdf6;border:3px solid #cbb08a;text-align:center;font-size:13px;color:#6d411c}',
      '.shopItem .siCost.poor{color:#c0392b}',
      '.tk-pie text{font-family:"Trebuchet MS","Segoe UI",Tahoma,Verdana,sans-serif;font-weight:800}',
      '@media (max-height:640px){.ticket.railTicket{width:178px;height:55px;grid-template-columns:46px 1fr;column-gap:5px}.ticket.railTicket .tk-pie{width:46px;height:46px}.ticket.railTicket .tk-name{max-width:96px}.ticket.railTicket .tk-status{padding-bottom:4px;font-size:7.5px}.ticket.railTicket .tk-foot{gap:3px}.ticket.railTicket .tk-meta{font-size:7.5px}.ticket.full .tk-pie{max-width:124px}.ticket.full{padding:4px 6px 5px}.ticket.full .tk-dials{padding:1px 0}.ticket.full .tk-dial{font-size:8.5px}.ticket.full .tk-dial svg{width:24px;height:24px}.sideActions{padding:6px;gap:5px}.sideActions .big{padding:9px 18px;font-size:14px}.sideActions .mini{padding:5px 10px}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ======================================================================
     TOPPING ICONS (24x24 SVG bodies, reused in tickets, bowls, req list)
     ====================================================================== */
  function toppingIconBody(tp) {
    if (!tp) return '';
    var c = tp.color, e = tp.edge;
    switch (tp.icon) {
      case 'circle':
        return '<circle cx="12" cy="12" r="9" fill="' + c + '" stroke="' + e + '" stroke-width="2"/>' +
          '<circle cx="8.5" cy="9" r="1.4" fill="' + e + '" opacity=".55"/>' +
          '<circle cx="15" cy="14.5" r="1.7" fill="' + e + '" opacity=".55"/>' +
          '<circle cx="10" cy="16" r="1.1" fill="' + e + '" opacity=".5"/>';
      case 'blob':
        return '<path d="M12 3.2c3.6 0 7.2 2.4 8 5.8.8 3.4-1.2 7.6-4.4 9.4-3.2 1.8-7.6 1.4-10-1.6C3.2 13.8 3 9.4 5 6.6 6.6 4.2 9 3.2 12 3.2z" fill="' + c + '" stroke="' + e + '" stroke-width="2"/>' +
          '<path d="M8 9c1.4-1.6 3.4-2.2 5.2-1.8" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".35"/>';
      case 'shroom':
        return '<path d="M3.5 12.5C3.5 7 7.4 4 12 4s8.5 3 8.5 8.5c0 .8-.6 1.3-1.4 1.3H4.9c-.8 0-1.4-.5-1.4-1.3z" fill="' + c + '" stroke="' + e + '" stroke-width="2"/>' +
          '<path d="M9 13.8h6v5.2c0 1-.8 1.8-1.8 1.8h-2.4c-1 0-1.8-.8-1.8-1.8v-5.2z" fill="#f6ead6" stroke="' + e + '" stroke-width="2"/>' +
          '<path d="M7.5 9.5c1.2-1.6 2.8-2.4 4.5-2.4" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".4"/>';
      case 'ring':
        return '<circle cx="12" cy="12" r="7.2" fill="none" stroke="' + e + '" stroke-width="6.4"/>' +
          '<circle cx="12" cy="12" r="7.2" fill="none" stroke="' + c + '" stroke-width="4.2"/>' +
          '<circle cx="12" cy="12" r="7.2" fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="3 5" opacity=".35"/>';
      case 'strip':
        return '<g transform="rotate(-24 12 12)"><rect x="2.2" y="8.6" width="19.6" height="6.8" rx="3.4" fill="' + c + '" stroke="' + e + '" stroke-width="2"/>' +
          '<path d="M6 12h12" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".3"/></g>';
      case 'chunk':
        return '<g transform="rotate(14 12 12)"><rect x="4.2" y="4.2" width="15.6" height="15.6" rx="4" fill="' + c + '" stroke="' + e + '" stroke-width="2"/>' +
          '<rect x="7.2" y="7.2" width="4.6" height="4.6" rx="1.4" fill="#fff" opacity=".3"/></g>';
      default:
        return '<circle cx="12" cy="12" r="8" fill="' + c + '" stroke="' + e + '" stroke-width="2"/>';
    }
  }

  function toppingIconSVG(tp, size) {
    return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" aria-hidden="true">' + toppingIconBody(tp) + '</svg>';
  }

  /* ======================================================================
     TICKET BLUEPRINT SVGs
     ====================================================================== */
  function regionLabel(region) {
    return {
      all: 'WHOLE PIZZA', left: 'LEFT HALF', right: 'RIGHT HALF', top: 'TOP HALF', bottom: 'BOTTOM HALF',
      q0: 'TOP-LEFT QUARTER', q1: 'TOP-RIGHT QUARTER', q2: 'BOTTOM-LEFT QUARTER', q3: 'BOTTOM-RIGHT QUARTER'
    }[region] || 'WHOLE PIZZA';
  }

  function bakeFracLabel(angle) {
    if (angle <= 0.3) return '1/4';
    if (angle <= 0.6) return '1/2';
    return '3/4';
  }

  function pieSVG(ticket, compact) {
    var vb = compact ? 84 : 180;
    var c = vb / 2;
    var R = compact ? 39 : 82;
    var out = [];
    out.push('<svg class="tk-pie" viewBox="0 0 ' + vb + ' ' + vb + '" width="' + (compact ? 58 : 172) + '" height="' + (compact ? 58 : 172) + '" aria-hidden="true">');
    var tints = ['#fff1cf', '#e3f1ff', '#e4f8e2', '#ffe6ee'];
    var spans = [[Math.PI, Math.PI * 1.5], [Math.PI * 1.5, TAU], [Math.PI * 0.5, Math.PI], [0, Math.PI * 0.5]];
    for (var q = 0; q < 4; q++) {
      var a0 = spans[q][0], a1 = spans[q][1];
      var x0 = (c + R * Math.cos(a0)).toFixed(2), y0 = (c + R * Math.sin(a0)).toFixed(2);
      var x1 = (c + R * Math.cos(a1)).toFixed(2), y1 = (c + R * Math.sin(a1)).toFixed(2);
      out.push('<path d="M' + c + ' ' + c + ' L' + x0 + ' ' + y0 + ' A' + R + ' ' + R + ' 0 0 1 ' + x1 + ' ' + y1 + ' Z" fill="' + tints[q] + '"/>');
    }
    out.push('<circle cx="' + c + '" cy="' + c + '" r="' + (R - (compact ? 4 : 6)) + '" fill="none" stroke="#3a6ea5" stroke-width="' + (compact ? 1 : 1.2) + '" stroke-dasharray="' + (compact ? '2 3' : '3 4') + '" opacity=".4"/>');
    out.push('<line x1="' + (c - R) + '" y1="' + c + '" x2="' + (c + R) + '" y2="' + c + '" stroke="#3a6ea5" stroke-width="1.6" stroke-dasharray="' + (compact ? '4 3' : '5 4') + '" opacity=".7"/>');
    out.push('<line x1="' + c + '" y1="' + (c - R) + '" x2="' + c + '" y2="' + (c + R) + '" stroke="#3a6ea5" stroke-width="1.6" stroke-dasharray="' + (compact ? '4 3' : '5 4') + '" opacity=".7"/>');
    out.push('<circle cx="' + c + '" cy="' + c + '" r="' + R + '" fill="none" stroke="#3a6ea5" stroke-width="' + (compact ? 3.2 : 3.4) + '"/>');

    var quadItems = [[], [], [], []];
    var recipe = ticket.recipe || [];
    for (var i = 0; i < recipe.length; i++) {
      var it = recipe[i], mask = it.mask || [0, 1, 2, 3];
      var base = Math.floor(it.count / mask.length), rem = it.count % mask.length;
      for (var mi = 0; mi < mask.length; mi++) {
        var qq = mask[mi];
        quadItems[qq].push({ tp: D.toppingById(it.id), count: base + (mi < rem ? 1 : 0) });
      }
    }
    var centers = compact ? [[25, 25], [59, 25], [25, 59], [59, 59]] : [[52, 52], [128, 52], [52, 128], [128, 128]];
    for (var q2 = 0; q2 < 4; q2++) {
      var items = quadItems[q2];
      var n = items.length;
      if (!n) continue;
      var cx = centers[q2][0], cy = centers[q2][1];
      var iconS, fontS, rowH;
      if (compact) {
        iconS = n === 1 ? 17 : n === 2 ? 14 : 11;
        fontS = n === 1 ? 14 : n === 2 ? 12 : 10;
        rowH = n === 1 ? 0 : n === 2 ? 18 : 13;
      } else {
        iconS = n === 1 ? 22 : n === 2 ? 18 : 15;
        fontS = n === 1 ? 13 : n === 2 ? 11.5 : 10;
        rowH = n === 1 ? 0 : n === 2 ? 24 : 19;
      }
      var startY = cy - (n - 1) * rowH / 2;
      for (var k = 0; k < n; k++) {
        var item = items[k], y = startY + k * rowH;
        var ix = cx - iconS * 0.62, tx = cx - iconS * 0.02;
        out.push('<g transform="translate(' + (ix - iconS / 2).toFixed(2) + ',' + (y - iconS / 2).toFixed(2) + ') scale(' + (iconS / 24).toFixed(4) + ')">' + toppingIconBody(item.tp) + '</g>');
        out.push('<text x="' + tx.toFixed(2) + '" y="' + (y + fontS * 0.36).toFixed(2) + '" font-size="' + fontS + '" fill="#3a2a1a" text-anchor="start">×' + item.count + '</text>');
      }
    }
    out.push('</svg>');
    return out.join('');
  }

  function bakeDialSVG(angle, size, cls) {
    var c = 20, r = 15, th = angle * TAU;
    var ex = c + r * Math.sin(th), ey = c - r * Math.cos(th);
    var large = th > Math.PI + 1e-6 ? 1 : 0;
    var wedge;
    if (th >= TAU - 1e-6) {
      wedge = 'M' + c + ' ' + (c - r) + ' A' + r + ' ' + r + ' 0 1 1 ' + (c - 0.01) + ' ' + (c - r) + ' Z';
    } else {
      wedge = 'M' + c + ' ' + c + ' L' + c + ' ' + (c - r) + ' A' + r + ' ' + r + ' 0 ' + large + ' 1 ' + ex.toFixed(2) + ' ' + ey.toFixed(2) + ' Z';
    }
    var out = '<svg class="' + (cls || '') + '" viewBox="0 0 40 40" width="' + size + '" height="' + size + '" aria-hidden="true">';
    out += '<circle cx="20" cy="20" r="' + r + '" fill="#fffdf4" stroke="#3a6ea5" stroke-width="2.5"/>';
    out += '<path d="' + wedge + '" fill="#f2921d" stroke="#3a6ea5" stroke-width="1.4" stroke-linejoin="round"/>';
    for (var i = 0; i < 4; i++) {
      var a = i * Math.PI / 2;
      out += '<line x1="' + (c + Math.sin(a) * 12.2).toFixed(2) + '" y1="' + (c - Math.cos(a) * 12.2).toFixed(2) + '" x2="' + (c + Math.sin(a) * 15).toFixed(2) + '" y2="' + (c - Math.cos(a) * 15).toFixed(2) + '" stroke="#3a6ea5" stroke-width="1.2" opacity=".65"/>';
    }
    out += '<circle cx="20" cy="20" r="2" fill="#3a6ea5"/>';
    out += '</svg>';
    return out;
  }

  function cutDiagramSVG(slices, size, cls) {
    var c = 20, r = 15, lines = Math.max(1, Math.round(slices / 2));
    var out = '<svg class="' + (cls || '') + '" viewBox="0 0 40 40" width="' + size + '" height="' + size + '" aria-hidden="true">';
    out += '<circle cx="20" cy="20" r="' + r + '" fill="#fffdf4" stroke="#3a6ea5" stroke-width="2.5"/>';
    for (var i = 0; i < lines; i++) {
      var a = i * Math.PI / lines;
      var dx = Math.cos(a) * r, dy = Math.sin(a) * r;
      out += '<line x1="' + (c - dx).toFixed(2) + '" y1="' + (c - dy).toFixed(2) + '" x2="' + (c + dx).toFixed(2) + '" y2="' + (c + dy).toFixed(2) + '" stroke="#3a6ea5" stroke-width="1.8" stroke-linecap="round"/>';
    }
    out += '<circle cx="20" cy="20" r="2" fill="#3a6ea5"/>';
    out += '</svg>';
    return out;
  }

  /* ======================================================================
     PROCEDURAL AVATARS
     ====================================================================== */
  function shade(hex, amt) {
    var h = String(hex || '#888888').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n)) return hex;
    var r = clamp(((n >> 16) & 255) + amt, 0, 255) | 0;
    var g = clamp(((n >> 8) & 255) + amt, 0, 255) | 0;
    var b = clamp((n & 255) + amt, 0, 255) | 0;
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function avatarSVG(cust, mood) {
    var av = (cust && cust.av) || {};
    var skin = av.skin || '#f6c8a0';
    var hair = av.hair || '#3b2b1f';
    var shirt = av.shirt || '#3fa7d6';
    var hat = av.hat || 'none';
    var acc = av.acc || 'none';
    var ink = '#2b1d10';
    var o = [];
    o.push('<svg viewBox="0 0 100 112" aria-hidden="true">');
    o.push('<path d="M12 112 C12 88 28 79 50 79 C72 79 88 88 88 112 Z" fill="' + shirt + '" stroke="' + ink + '" stroke-width="3.2" stroke-linejoin="round"/>');
    o.push('<path d="M40 80 L50 92 L60 80" fill="none" stroke="' + ink + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>');
    o.push('<rect x="42" y="66" width="16" height="16" rx="5" fill="' + shade(skin, -18) + '" stroke="' + ink + '" stroke-width="2.6"/>');
    if (hat === 'bun') o.push('<circle cx="50" cy="12" r="11" fill="' + hair + '" stroke="' + ink + '" stroke-width="3"/>');
    o.push('<circle cx="24" cy="49" r="6" fill="' + skin + '" stroke="' + ink + '" stroke-width="2.6"/>');
    o.push('<circle cx="76" cy="49" r="6" fill="' + skin + '" stroke="' + ink + '" stroke-width="2.6"/>');
    o.push('<ellipse cx="50" cy="46" rx="26" ry="28" fill="' + skin + '" stroke="' + ink + '" stroke-width="3.2"/>');
    if (hat === 'none' || hat === 'bun') {
      o.push('<path d="M24 44 C23 22 36 12 50 12 C64 12 77 22 76 44 C71 31 63 26 50 26 C37 26 29 31 24 44 Z" fill="' + hair + '" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>');
    } else if (hat === 'cap') {
      o.push('<path d="M22 40 C22 17 37 9 50 9 C64 9 78 18 78 40 Z" fill="' + shade(hair, -10) + '" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>');
      o.push('<path d="M74 34 C88 34 95 39 95 44 L72 44 Z" fill="' + shade(hair, -40) + '" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>');
      o.push('<path d="M50 9 L50 40" stroke="' + shade(hair, -35) + '" stroke-width="2" opacity=".6"/>');
      o.push('<circle cx="50" cy="13" r="3" fill="' + shade(hair, 40) + '" stroke="' + ink + '" stroke-width="1.6"/>');
    } else if (hat === 'chef') {
      o.push('<path d="M27 36 C16 36 14 23 25 21 C25 10 40 7 45 14 C49 5 64 7 64 16 C75 13 84 24 73 36 Z" fill="#ffffff" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>');
      o.push('<rect x="27" y="33" width="46" height="11" rx="3" fill="#f1f1f1" stroke="' + ink + '" stroke-width="3"/>');
      o.push('<path d="M36 38 h28" stroke="#d6d6d6" stroke-width="2" stroke-linecap="round"/>');
    } else if (hat === 'beanie') {
      o.push('<path d="M22 40 C22 16 37 8 50 8 C63 8 78 16 78 40 Z" fill="' + hair + '" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>');
      o.push('<rect x="20" y="33" width="60" height="11" rx="5.5" fill="' + shade(hair, -35) + '" stroke="' + ink + '" stroke-width="3"/>');
      o.push('<circle cx="50" cy="7" r="6" fill="' + shade(hair, 55) + '" stroke="' + ink + '" stroke-width="2.6"/>');
    }
    var browY = mood === 'angry' ? 40 : 38;
    o.push('<path d="M34 ' + browY + ' L44 ' + (mood === 'angry' ? browY + 3 : browY - 1) + '" stroke="' + ink + '" stroke-width="2.4" stroke-linecap="round"/>');
    o.push('<path d="M66 ' + browY + ' L56 ' + (mood === 'angry' ? browY + 3 : browY - 1) + '" stroke="' + ink + '" stroke-width="2.4" stroke-linecap="round"/>');
    if (acc === 'shades') {
      o.push('<rect x="31" y="42" width="17" height="11" rx="4" fill="#1c1c22" stroke="' + ink + '" stroke-width="2"/>');
      o.push('<rect x="52" y="42" width="17" height="11" rx="4" fill="#1c1c22" stroke="' + ink + '" stroke-width="2"/>');
      o.push('<path d="M48 46 h4" stroke="' + ink + '" stroke-width="2.4"/>');
      o.push('<path d="M35 45 l5 0" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>');
      o.push('<path d="M56 45 l5 0" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>');
    } else {
      o.push('<circle cx="40" cy="47" r="3.4" fill="' + ink + '"/>');
      o.push('<circle cx="60" cy="47" r="3.4" fill="' + ink + '"/>');
      o.push('<circle cx="41.2" cy="45.8" r="1.1" fill="#fff"/>');
      o.push('<circle cx="61.2" cy="45.8" r="1.1" fill="#fff"/>');
      if (acc === 'glasses') {
        o.push('<circle cx="40" cy="47" r="8" fill="rgba(255,255,255,.18)" stroke="' + ink + '" stroke-width="2.2"/>');
        o.push('<circle cx="60" cy="47" r="8" fill="rgba(255,255,255,.18)" stroke="' + ink + '" stroke-width="2.2"/>');
        o.push('<path d="M48 47 h4" stroke="' + ink + '" stroke-width="2.2"/>');
      }
    }
    o.push('<ellipse cx="33" cy="56" rx="4.5" ry="2.6" fill="#ff8a8a" opacity=".35"/>');
    o.push('<ellipse cx="67" cy="56" rx="4.5" ry="2.6" fill="#ff8a8a" opacity=".35"/>');
    if (mood === 'angry') {
      o.push('<path d="M42 63 Q50 56 58 63" fill="none" stroke="' + ink + '" stroke-width="2.8" stroke-linecap="round"/>');
    } else if (mood === 'meh') {
      o.push('<path d="M43 60 L57 60" fill="none" stroke="' + ink + '" stroke-width="2.8" stroke-linecap="round"/>');
    } else {
      o.push('<path d="M41 58 Q50 66 59 58" fill="none" stroke="' + ink + '" stroke-width="2.8" stroke-linecap="round"/>');
    }
    o.push('</svg>');
    return o.join('');
  }
  ST.avatarSVG = avatarSVG;

  function moodEmoji(mood) {
    return mood === 'angry' ? '😠' : mood === 'meh' ? '😐' : '😊';
  }

  /* ======================================================================
     TICKET RENDERER
     ====================================================================== */
  function railClass(t, card) {
    var cls = 'ticket railTicket';
    if (t.critic) cls += ' critic';
    if (t.state === 'served' || t.abandoned) cls += ' served';
    if (selected === t) cls += ' selected';
    if (card && card.patCls) cls += ' ' + card.patCls;
    return cls;
  }

  function createRailCard(t) {
    var root = document.createElement('div');
    root.className = 'ticket railTicket' + (t.critic ? ' critic' : '');
    root.setAttribute('data-num', String(t.num));
    root.innerHTML =
      '<div class="tk-head"><span class="tk-num">' + esc(t.id) + '</span><span class="tk-name">' + esc(t.customer.name) + '</span></div>' +
      pieSVG(t, true) +
      '<div class="tk-foot">' + bakeDialSVG(t.bakeAngle, 18, 'tk-bake') + cutDiagramSVG(t.cuts, 18, 'tk-cut') + '<span class="tk-meta">' + t.cuts + ' CUTS</span></div>' +
      '<div class="tk-status">BUILDING</div>' +
      '<div class="tk-patience"><i></i></div>';
    root.addEventListener('click', function () {
      if (t.state === 'served' || t.abandoned) return;
      ST.select(t);
    });
    el.railTrack.appendChild(root);
    el.railTrack.scrollLeft = el.railTrack.scrollWidth;
    return {
      root: root,
      ticket: t,
      fill: root.querySelector('.tk-patience i'),
      status: root.querySelector('.tk-status'),
      lastPct: -1, patCls: '', lastCls: '', lastStatus: ''
    };
  }

  function renderMiniTicket(t, withReqs) {
    var root = document.createElement('div');
    root.className = 'ticket full' + (t.critic ? ' critic' : '');
    var html =
      '<div class="tk-head"><span class="tk-num">' + esc(t.id) + '</span><span class="tk-name">' + esc(t.customer.name) + '</span></div>' +
      pieSVG(t, false) +
      '<div class="tk-foot tk-dials">' +
        '<span class="tk-dial">' + bakeDialSVG(t.bakeAngle, 30, 'tk-bake') + '<span><b>BAKE</b><br>' + esc(t.bakeName) + ' · ' + bakeFracLabel(t.bakeAngle) + '</span></span>' +
        '<span class="tk-dial">' + cutDiagramSVG(t.cuts, 30, 'tk-cut') + '<span><b>CUT</b><br>' + t.cuts + ' slices</span></span>' +
      '</div>';
    if (withReqs) {
      html += '<div class="reqList">';
      for (var i = 0; i < t.recipe.length; i++) {
        var it = t.recipe[i], tp = D.toppingById(it.id);
        html += '<div class="reqRow" data-idx="' + i + '">' +
          '<span class="reqIco">' + toppingIconSVG(tp, 20) + '</span>' +
          '<span class="reqName">' + esc(tp.name) + '<br><span class="reqRegion">' + regionLabel(it.region) + '</span></span>' +
          '<span class="reqCount">0/' + it.count + '</span></div>';
      }
      html += '</div>';
    }
    root.innerHTML = html;
    return root;
  }

  function buildableTicket() {
    var t = selected;
    if (!t || !t.pinned || t.abandoned) return null;
    if (t.state !== 'building' && t.state !== 'ordered') return null;
    if (!t.pizza) E.buildPizza(t);
    return t;
  }

  function cuttingTicket() {
    var t = selected;
    if (!t || !t.pinned || t.abandoned || t.state !== 'cutting' || !t.pizza) return null;
    return t;
  }

  function toppingEmptyMsg() {
    if (!selected) return 'Select a ticket to build.';
    if (selected.state === 'oven') return 'Ticket ' + selected.id + ' is in the oven.';
    if (selected.state === 'cutting') return 'Ticket ' + selected.id + ' is on the cutting board.';
    return 'Select a ticket to build.';
  }

  function cuttingEmptyMsg() {
    if (!selected) return 'Pull a pizza from the oven to cut it.';
    if (selected.state === 'oven') return 'Ticket ' + selected.id + ' is still in the oven.';
    if (selected.state === 'ordered' || selected.state === 'building') return 'Ticket ' + selected.id + ' needs toppings first.';
    return 'Pull a pizza from the oven to cut it.';
  }

  function updateReqCounts() {
    var t = buildableTicket();
    if (!t || !reqRows.length) return;
    var placed = t.pizza.toppings;
    for (var i = 0; i < reqRows.length; i++) {
      var row = reqRows[i], it = t.recipe[row.idx];
      if (!it) continue;
      var n = 0;
      for (var j = 0; j < placed.length; j++) {
        var p = placed[j];
        if (p.id === it.id && it.mask.indexOf(E.qOf(p)) >= 0) n++;
      }
      var txt = n + '/' + it.count;
      if (row.lastTxt !== txt) { row.lastTxt = txt; row.countEl.textContent = txt; }
      var cls = n === it.count ? 'done' : (n > it.count ? 'over' : '');
      if (row.lastCls !== cls) {
        row.lastCls = cls;
        row.el.classList.toggle('done', cls === 'done');
        row.el.classList.toggle('over', cls === 'over');
      }
    }
  }

  function updateCutStat() {
    var t = cuttingTicket();
    if (!t || !cutStatEl) return;
    var n = t.pizza.cuts.length, want = t.cuts / 2;
    if (n === lastCutCount && cutStatEl._want === want) return;
    lastCutCount = n;
    cutStatEl._want = want;
    cutStatEl.innerHTML = 'CUT LINES <b>' + n + ' / ' + want + '</b> &nbsp;·&nbsp; ' + t.cuts + ' SLICES';
  }

  function refreshMini() {
    var bt = buildableTicket();
    var sig = bt ? 't' + bt.num + '|' + bt.state + '|' + bt.recipe.map(function (r) { return r.id + r.region + r.count; }).join(',') : 'none';
    if (sig !== miniCache.topping) {
      miniCache.topping = sig;
      reqRows = [];
      if (bt) {
        el.toppingTicketMini.innerHTML = '';
        var card = renderMiniTicket(bt, true);
        el.toppingTicketMini.appendChild(card);
        var rows = card.querySelectorAll('.reqRow');
        for (var i = 0; i < rows.length; i++) {
          reqRows.push({
            el: rows[i],
            countEl: rows[i].querySelector('.reqCount'),
            idx: parseInt(rows[i].getAttribute('data-idx'), 10),
            lastTxt: '', lastCls: ''
          });
        }
        updateReqCounts();
      } else {
        el.toppingTicketMini.innerHTML = '<div class="empty">' + toppingEmptyMsg() + '</div>';
      }
    }

    var ct = cuttingTicket();
    var csig = ct ? 'c' + ct.num + '|' + ct.state + '|' + ct.bake + '|' + ct.cuts : 'none';
    if (csig !== miniCache.cut) {
      miniCache.cut = csig;
      cutStatEl = null;
      lastCutCount = -1;
      if (ct) {
        el.cutTicketMini.innerHTML = '';
        var ccard = renderMiniTicket(ct, false);
        var stat = document.createElement('div');
        stat.className = 'cutStat';
        ccard.appendChild(stat);
        el.cutTicketMini.appendChild(ccard);
        cutStatEl = stat;
        updateCutStat();
      } else {
        el.cutTicketMini.innerHTML = '<div class="empty">' + cuttingEmptyMsg() + '</div>';
      }
    }

    var hs = selected ? selected.id + selected.state : '';
    if (hs !== holderCache) {
      holderCache = hs;
      if (el.holderBody) {
        el.holderBody.innerHTML = '';
        if (selected) el.holderBody.appendChild(renderMiniTicket(selected, false));
      }
    }
  }

  /* ======================================================================
     CANVAS PIZZA ART
     ====================================================================== */
  function hexToRgb(col) {
    var s = String(col).trim();
    if (s.charAt(0) === '#') {
      var h = s.slice(1);
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var n = parseInt(h, 16);
      if (!isNaN(n)) return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    var m = s.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (m) return [+m[1], +m[2], +m[3]];
    return [128, 128, 128];
  }

  function mixColor(a, b, t) {
    var ca = hexToRgb(a), cb = hexToRgb(b);
    t = clamp(t, 0, 1);
    return 'rgb(' + Math.round(ca[0] + (cb[0] - ca[0]) * t) + ',' + Math.round(ca[1] + (cb[1] - ca[1]) * t) + ',' + Math.round(ca[2] + (cb[2] - ca[2]) * t) + ')';
  }

  function bakeColor(f, raw, golden, done, burnt) {
    if (f <= 0.5) return mixColor(raw, golden, f / 0.5);
    if (f <= 1.0) return mixColor(golden, done, (f - 0.5) / 0.5);
    return mixColor(done, burnt, clamp((f - 1.0) / 0.35, 0, 1));
  }

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawTopping(ctx, tp, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.save();
    ctx.translate(s * 0.14, s * 0.2);
    ctx.fillStyle = 'rgba(50,25,8,.28)';
    ctx.beginPath(); ctx.arc(0, 0, s * 0.95, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    switch (tp.icon) {
      case 'circle':
        ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fillStyle = tp.color; ctx.fill();
        ctx.lineWidth = s * 0.22; ctx.strokeStyle = tp.edge; ctx.stroke();
        ctx.fillStyle = tp.edge; ctx.globalAlpha = 0.55;
        ctx.beginPath(); ctx.arc(-s * 0.3, -s * 0.35, s * 0.16, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(s * 0.32, s * 0.18, s * 0.2, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(-s * 0.12, s * 0.42, s * 0.12, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
        break;
      case 'blob':
        ctx.beginPath();
        ctx.arc(-s * 0.32, s * 0.1, s * 0.68, 0, TAU);
        ctx.arc(s * 0.3, s * 0.22, s * 0.62, 0, TAU);
        ctx.arc(0, -s * 0.28, s * 0.66, 0, TAU);
        ctx.fillStyle = tp.color; ctx.fill();
        ctx.lineWidth = s * 0.2; ctx.strokeStyle = tp.edge; ctx.stroke();
        ctx.beginPath(); ctx.arc(-s * 0.1, -s * 0.2, s * 0.3, Math.PI * 1.05, Math.PI * 1.75);
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = s * 0.14; ctx.stroke();
        break;
      case 'shroom':
        rr(ctx, -s * 0.28, -s * 0.05, s * 0.56, s * 0.9, s * 0.2);
        ctx.fillStyle = '#f6ead6'; ctx.fill(); ctx.lineWidth = s * 0.18; ctx.strokeStyle = tp.edge; ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -s * 0.05, s, Math.PI, 0); ctx.closePath();
        ctx.fillStyle = tp.color; ctx.fill(); ctx.strokeStyle = tp.edge; ctx.lineWidth = s * 0.2; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-s * 0.55, -s * 0.2); ctx.quadraticCurveTo(-s * 0.2, -s * 0.62, s * 0.1, -s * 0.5);
        ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = s * 0.13; ctx.stroke();
        break;
      case 'ring':
        ctx.beginPath(); ctx.arc(0, 0, s * 0.72, 0, TAU);
        ctx.strokeStyle = tp.edge; ctx.lineWidth = s * 0.62; ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, s * 0.72, 0, TAU);
        ctx.strokeStyle = tp.color; ctx.lineWidth = s * 0.4; ctx.stroke();
        break;
      case 'strip':
        ctx.rotate(-0.42);
        rr(ctx, -s * 1.15, -s * 0.4, s * 2.3, s * 0.8, s * 0.4);
        ctx.fillStyle = tp.color; ctx.fill(); ctx.lineWidth = s * 0.18; ctx.strokeStyle = tp.edge; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-s * 0.7, 0); ctx.lineTo(s * 0.7, 0);
        ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = s * 0.12; ctx.stroke();
        break;
      case 'chunk':
        ctx.rotate(0.28);
        rr(ctx, -s * 0.82, -s * 0.82, s * 1.64, s * 1.64, s * 0.36);
        ctx.fillStyle = tp.color; ctx.fill(); ctx.lineWidth = s * 0.2; ctx.strokeStyle = tp.edge; ctx.stroke();
        rr(ctx, -s * 0.5, -s * 0.5, s * 0.42, s * 0.42, s * 0.12);
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
        break;
      default:
        ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fillStyle = tp.color; ctx.fill();
    }
    ctx.restore();
  }

  function drawPizzaBase(ctx, cx, cy, R, f) {
    var crustOuter = bakeColor(f, '#e9b96a', '#d18f3c', '#a8641f', '#3a2412');
    var crustInner = bakeColor(f, '#f6d79a', '#e8b05a', '#c98436', '#5a3a1e');
    var sauceCol = bakeColor(f, '#d6452f', '#c23a26', '#a52e1e', '#4a1e14');
    var cheeseCol = bakeColor(f, '#f8d35e', '#f2c24a', '#e0a030', '#7a4e1c');
    ctx.save();
    ctx.beginPath(); ctx.arc(cx + R * 0.02, cy + R * 0.035, R, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fill();
    var cg = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.3, R * 0.15, cx, cy, R);
    cg.addColorStop(0, crustInner);
    cg.addColorStop(0.76, crustInner);
    cg.addColorStop(0.9, crustOuter);
    cg.addColorStop(1, mixColor(crustOuter, '#4a2a10', 0.35));
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fillStyle = cg; ctx.fill();
    ctx.lineWidth = Math.max(2, R * 0.022); ctx.strokeStyle = mixColor(crustOuter, '#3a200c', 0.55); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.94, -2.5, -1.2);
    ctx.strokeStyle = 'rgba(255,240,200,.42)'; ctx.lineWidth = R * 0.035; ctx.lineCap = 'round'; ctx.stroke();
    var sr = R * 0.80;
    ctx.beginPath(); ctx.arc(cx, cy, sr, 0, TAU); ctx.fillStyle = sauceCol; ctx.fill();
    for (var i = 0; i < 8; i++) {
      var a = i * 0.785 + 0.3, rr2 = sr * (0.25 + (i % 3) * 0.2);
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2, sr * 0.11, 0, TAU);
      ctx.fillStyle = 'rgba(80,18,8,.16)'; ctx.fill();
    }
    var cr = R * 0.74;
    var chg = ctx.createRadialGradient(cx - cr * 0.3, cy - cr * 0.3, cr * 0.1, cx, cy, cr);
    chg.addColorStop(0, mixColor(cheeseCol, '#fff3b0', 0.45));
    chg.addColorStop(0.65, cheeseCol);
    chg.addColorStop(1, mixColor(cheeseCol, '#b87820', 0.35));
    ctx.beginPath(); ctx.arc(cx, cy, cr, 0, TAU); ctx.fillStyle = chg; ctx.fill();
    for (var j = 0; j < 10; j++) {
      var a2 = j * 0.63 + 0.5, r2 = cr * (0.15 + ((j * 37) % 10) / 14);
      ctx.beginPath(); ctx.arc(cx + Math.cos(a2) * r2, cy + Math.sin(a2) * r2, cr * (0.08 + (j % 3) * 0.025), 0, TAU);
      ctx.fillStyle = j % 2 ? 'rgba(255,245,190,.32)' : 'rgba(190,130,35,.16)'; ctx.fill();
    }
    ctx.restore();
  }

  function drawPizzaToppings(ctx, cx, cy, R, pizza) {
    if (!pizza || !pizza.toppings || !pizza.toppings.length) return;
    var unit = R / PIZZA_R;
    var tScale = R / 260;
    for (var t = 0; t < pizza.toppings.length; t++) {
      var pt = pizza.toppings[t], tp = D.toppingById(pt.id);
      if (!tp) continue;
      drawTopping(ctx, tp, cx + pt.x * unit, cy + pt.y * unit, tp.r * 2.0 * tScale);
    }
  }

  function drawPizzaBake(ctx, cx, cy, R, f) {
    ctx.save();
    if (f > 0.3) {
      var oa = Math.min(0.42, (f - 0.3) * 0.5);
      var og = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R);
      og.addColorStop(0, 'rgba(120,60,10,' + (oa * 0.45).toFixed(3) + ')');
      og.addColorStop(0.8, 'rgba(110,55,10,' + oa.toFixed(3) + ')');
      og.addColorStop(1, 'rgba(70,35,8,' + (oa * 1.1).toFixed(3) + ')');
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fillStyle = og; ctx.fill();
    }
    if (f > 1.0) {
      var ba = Math.min(0.85, (f - 1.0) / 0.3);
      for (var k = 0; k < 14; k++) {
        var a3 = k * 0.45 + 0.2, r3v = R * (0.15 + ((k * 53) % 10) / 13);
        ctx.beginPath(); ctx.arc(cx + Math.cos(a3) * r3v, cy + Math.sin(a3) * r3v, R * (0.06 + (k % 3) * 0.03), 0, TAU);
        ctx.fillStyle = 'rgba(25,12,5,' + (ba * 0.55).toFixed(3) + ')'; ctx.fill();
      }
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fillStyle = 'rgba(30,15,6,' + (ba * 0.35).toFixed(3) + ')'; ctx.fill();
    }
    ctx.restore();
  }

  function drawPizza(ctx, cx, cy, R, pizza, frac, opts) {
    var f = frac == null ? 0 : frac;
    drawPizzaBase(ctx, cx, cy, R, f);
    drawPizzaToppings(ctx, cx, cy, R, pizza);
    drawPizzaBake(ctx, cx, cy, R, f);
  }

  function drawBowl(cv, tp) {
    var ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 128, 88);
    var pts = [[38, 54, 1.0], [64, 44, 1.05], [90, 54, 0.95], [52, 34, 0.85], [78, 32, 0.9], [64, 64, 0.9]];
    for (var i = 0; i < pts.length; i++) {
      drawTopping(ctx, tp, pts[i][0], pts[i][1], tp.r * 3.1 * pts[i][2]);
    }
  }

  /* ======================================================================
     LOBBY (order station)
     ====================================================================== */
  function createLobbyRow(g) {
    var row = document.createElement('div');
    row.className = 'queueRow';
    row.innerHTML =
      '<div class="qav">' + avatarSVG(g.customer, g.mood) + '</div>' +
      '<div class="qinfo"><div class="qname">' + esc(g.customer.name) + (g.critic ? ' ★' : '') + '</div>' +
      '<div class="qpat"><i></i></div></div>';
    row.addEventListener('click', function () { selectLobby(g); });
    el.lobbyList.appendChild(row);
    lobbyRows[g._key] = {
      entry: g, row: row, fill: row.querySelector('.qpat i'), av: row.querySelector('.qav'),
      lastPct: -1, patCls: '', mood: g.mood, sel: false
    };
  }

  function updateLobbyRow(g) {
    var r = lobbyRows[g._key];
    if (!r) return;
    var frac = clamp(g.patience / g.max, 0, 1);
    var pct = Math.round(frac * 100);
    if (Math.abs(pct - r.lastPct) >= 1) { r.lastPct = pct; r.fill.style.width = pct + '%'; }
    var cls = frac < 0.25 ? 'low' : frac < 0.55 ? 'mid' : '';
    if (cls !== r.patCls) { r.patCls = cls; r.fill.className = cls; }
    var sel = selectedLobby === g;
    if (sel !== r.sel) { r.sel = sel; r.row.classList.toggle('sel', sel); }
    if (g.mood !== r.mood) { r.mood = g.mood; r.av.innerHTML = avatarSVG(g.customer, g.mood); }
  }

  function createSeat(g) {
    var spot = document.createElement('div');
    spot.className = 'seatSpot';
    spot.innerHTML = '<div class="cust bounce">' + avatarSVG(g.customer, g.mood) + '<div class="moodBubble">' + moodEmoji(g.mood) + '</div></div>';
    spot.addEventListener('click', function () { selectLobby(g); });
    el.lobbyArea.appendChild(spot);
    seatEls[g._key] = {
      entry: g, spot: spot, cust: spot.querySelector('.cust'), bubble: spot.querySelector('.moodBubble'),
      mood: g.mood, sel: false, left: ''
    };
  }

  function updateSeat(g, idx) {
    var s = seatEls[g._key];
    if (!s) return;
    var left = (8 + idx * 30) + '%';
    if (s.left !== left) { s.left = left; s.spot.style.left = left; }
    var sel = selectedLobby === g;
    if (sel !== s.sel) { s.sel = sel; s.cust.classList.toggle('picked', sel); }
    if (g.mood !== s.mood) {
      s.mood = g.mood;
      s.cust.innerHTML = avatarSVG(g.customer, g.mood) + '<div class="moodBubble">' + moodEmoji(g.mood) + '</div>';
      s.bubble = s.cust.querySelector('.moodBubble');
    }
  }

  function selectLobby(g) {
    if (S.lobby.indexOf(g) < 0) return;
    selectedLobby = g;
    A.click();
    for (var k in lobbyRows) {
      var r = lobbyRows[k], sel = r.entry === g;
      r.sel = sel; r.row.classList.toggle('sel', sel);
    }
    for (var k2 in seatEls) {
      var s = seatEls[k2], sel2 = s.entry === g;
      s.sel = sel2; s.cust.classList.toggle('picked', sel2);
    }
    refreshActions();
  }

  function syncLobby() {
    var lobby = S.lobby, i, g, k, seen = {};
    for (i = 0; i < lobby.length; i++) {
      g = lobby[i];
      if (!g._key) g._key = 'c' + (++uid);
      k = g._key;
      seen[k] = true;
      if (!lobbyRows[k]) createLobbyRow(g);
      if (!seatEls[k]) createSeat(g);
      updateLobbyRow(g);
      updateSeat(g, i);
    }
    for (k in lobbyRows) {
      if (!seen[k]) {
        var r = lobbyRows[k];
        delete lobbyRows[k];
        if (r.row.parentNode) r.row.parentNode.removeChild(r.row);
      }
    }
    for (k in seatEls) {
      if (!seen[k]) {
        var s = seatEls[k];
        delete seatEls[k];
        s.cust.classList.add('leaving');
        (function (node) {
          setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 520);
        })(s.spot);
      }
    }
    if (selectedLobby && lobby.indexOf(selectedLobby) < 0) selectedLobby = null;
    if (lobby.length === 0) {
      if (!lobbyEmptyEl) {
        lobbyEmptyEl = document.createElement('div');
        lobbyEmptyEl.className = 'empty';
        lobbyEmptyEl.textContent = 'No one at the counter yet…';
        el.lobbyList.appendChild(lobbyEmptyEl);
      }
    } else if (lobbyEmptyEl) {
      if (lobbyEmptyEl.parentNode) lobbyEmptyEl.parentNode.removeChild(lobbyEmptyEl);
      lobbyEmptyEl = null;
    }
  }

  function onTakeOrder() {
    if (!selectedLobby) return;
    var idx = S.lobby.indexOf(selectedLobby);
    if (idx < 0) { selectedLobby = null; refreshActions(); return; }
    var t = E.takeOrder(idx);
    selectedLobby = null;
    if (!t) return;
    A.click();
    ST.select(t);
    toast('Ticket ' + t.id + ' — ' + t.customer.name + ' wants ' + t.recipe.length + ' topping' + (t.recipe.length > 1 ? 's' : '') + '.', 'good');
  }

  /* ======================================================================
     TICKET RAIL
     ====================================================================== */
  function syncRail() {
    var tickets = S.tickets, i, t, card, seen = {};
    for (i = 0; i < tickets.length; i++) {
      t = tickets[i];
      card = railCards[t.num];
      if (!card) {
        card = createRailCard(t);
        railCards[t.num] = card;
      }
      seen[t.num] = true;
      var cls = railClass(t, card);
      if (card.lastCls !== cls) { card.lastCls = cls; card.root.className = cls; }
      var stTxt = t.abandoned ? 'WALKED OUT'
        : (t.state === 'ordered' || t.state === 'building') ? 'BUILDING'
        : t.state === 'oven' ? 'IN OVEN'
        : t.state === 'cutting' ? 'CUTTING'
        : 'SERVED';
      if (card.lastStatus !== stTxt) {
        card.lastStatus = stTxt;
        card.status.textContent = stTxt;
        card.status.style.color = STATE_COLORS[t.state] || '#999999';
      }
    }
    for (var k in railCards) {
      if (!seen[k]) {
        if (railCards[k].root.parentNode) railCards[k].root.parentNode.removeChild(railCards[k].root);
        delete railCards[k];
      }
    }
    var hasTickets = tickets.length > 0;
    if (railHintShown !== hasTickets) {
      railHintShown = hasTickets;
      el.railHint.style.display = hasTickets ? 'none' : '';
    }
  }

  function updatePatienceBars() {
    var i, t, card, frac, pct, cls;
    for (i = 0; i < S.tickets.length; i++) {
      t = S.tickets[i];
      card = railCards[t.num];
      if (!card) continue;
      frac = (t.state === 'served' || t.abandoned) ? 0 : (t.state === 'ordered' ? t.preFrac : t.postFrac);
      frac = clamp(frac == null ? 1 : frac, 0, 1);
      pct = Math.round(frac * 100);
      if (Math.abs(pct - card.lastPct) >= 1) {
        card.lastPct = pct;
        card.fill.style.width = pct + '%';
      }
      cls = frac < 0.25 ? 'angry' : frac < 0.5 ? 'late' : '';
      if (cls !== card.patCls) {
        card.patCls = cls;
        var full = railClass(t, card);
        card.lastCls = full;
        card.root.className = full;
      }
    }
    for (i = 0; i < S.lobby.length; i++) {
      var g = S.lobby[i], row = lobbyRows[g._key];
      if (!row) continue;
      frac = clamp(g.patience / g.max, 0, 1);
      pct = Math.round(frac * 100);
      if (Math.abs(pct - row.lastPct) >= 1) { row.lastPct = pct; row.fill.style.width = pct + '%'; }
      cls = frac < 0.25 ? 'low' : frac < 0.55 ? 'mid' : '';
      if (cls !== row.patCls) { row.patCls = cls; row.fill.className = cls; }
    }
  }

  /* ======================================================================
     OVEN (baking station)
     ====================================================================== */
  function buildOvens() {
    el.ovenGrid.innerHTML = '';
    ovenSlots = [];
    for (var i = 0; i < 4; i++) {
      var slot = document.createElement('div');
      slot.className = 'ovenSlot empty';
      slot.setAttribute('data-slot', String(i));
      slot.innerHTML =
        '<span class="slotNum">OVEN ' + (i + 1) + '</span>' +
        '<canvas class="slotPizza" width="240" height="240"></canvas>' +
        '<div class="slotDial">' +
          '<svg viewBox="0 0 46 46">' +
            '<circle cx="23" cy="23" r="18" fill="rgba(0,0,0,.5)" stroke="rgba(255,255,255,.16)" stroke-width="5"/>' +
            '<circle class="dialArc" cx="23" cy="23" r="18" fill="none" stroke="#f2921d" stroke-width="5" stroke-linecap="round" stroke-dasharray="0 113.1"/>' +
            '<circle class="dialTarget" cx="23" cy="5" r="2.4" fill="#fff" stroke="#1b1a19" stroke-width="1"/>' +
          '</svg>' +
          '<span class="dtxt">0%</span>' +
        '</div>' +
        '<span class="slotTicket"></span>';
      (function (idx) {
        slot.addEventListener('click', function () { onOvenClick(idx); });
      })(i);
      el.ovenGrid.appendChild(slot);
      var cv = slot.querySelector('canvas');
      var tc = document.createElement('canvas'); tc.width = 240; tc.height = 240;
      ovenSlots.push({
        root: slot, canvas: cv, ctx: cv.getContext('2d'),
        topCache: tc, topCtx: tc.getContext('2d'), topKey: '',
        arc: slot.querySelector('.dialArc'),
        target: slot.querySelector('.dialTarget'),
        txt: slot.querySelector('.dtxt'),
        ticketLbl: slot.querySelector('.slotTicket'),
        empty: true, stateCls: '', lastArc: -1, lastColor: '', lastTxt: '', lastTarget: -1,
        lastTicket: '', lastDrawnFrac: -1, lastDrawnToppings: -1
      });
    }
  }

  function drawPan(ctx) {
    var cx = 120, cy = 120, R = 100;
    ctx.clearRect(0, 0, 240, 240);
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.13, 0, TAU); ctx.fillStyle = '#221e1b'; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#4a433c'; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.07, 0, TAU); ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 2; ctx.stroke();
  }

  function drawOvenSlot(sl, o, frac) {
    var p = o.ticket.pizza;
    var key = o.ticket.num + ':' + (p && p.toppings ? p.toppings.length : 0);
    if (sl.topKey !== key) {
      sl.topKey = key;
      sl.topCtx.clearRect(0, 0, 240, 240);
      drawPizzaToppings(sl.topCtx, 120, 120, 100, p);
    }
    var ctx = sl.ctx;
    ctx.clearRect(0, 0, 240, 240);
    ctx.drawImage(panLayer, 0, 0);
    drawPizzaBase(ctx, 120, 120, 100, frac);
    ctx.drawImage(sl.topCache, 0, 0);
    drawPizzaBake(ctx, 120, 120, 100, frac);
  }

  function syncOvens() {
    var active = current === 'baking';
    for (var i = 0; i < 4; i++) {
      var o = S.oven[i], sl = ovenSlots[i];
      if (!sl) continue;
      if (!o) {
        if (!sl.empty) {
          sl.empty = true;
          sl.stateCls = '';
          sl.root.className = 'ovenSlot empty';
          sl.lastArc = -1; sl.lastColor = ''; sl.lastTxt = ''; sl.lastTicket = ''; sl.lastTarget = -1;
          sl.lastDrawnFrac = -1; sl.lastDrawnToppings = -1;
          sl.ticketLbl.textContent = '';
        }
        continue;
      }
      if (sl.empty) { sl.empty = false; sl.root.className = 'ovenSlot'; }
      var frac = o.cook / o.max;
      var target = o.ticket.bakeAngle;
      var stateCls = frac > 1.0 ? 'burnt' : (frac >= target - 0.045 ? 'ready' : '');
      if (sl.stateCls !== stateCls) {
        sl.stateCls = stateCls;
        sl.root.className = 'ovenSlot' + (stateCls ? ' ' + stateCls : '');
      }
      var lbl = o.ticket.id + ' · ' + o.ticket.customer.name;
      if (sl.lastTicket !== lbl) { sl.lastTicket = lbl; sl.ticketLbl.textContent = lbl; }
      if (sl.lastTarget !== target) {
        sl.lastTarget = target;
        sl.target.setAttribute('transform', 'rotate(' + (target * 360) + ' 23 23)');
      }
      var arcFrac = Math.min(1, frac);
      if (Math.abs(arcFrac - sl.lastArc) >= 0.004) {
        sl.lastArc = arcFrac;
        sl.arc.setAttribute('stroke-dasharray', (arcFrac * DIAL_C).toFixed(1) + ' ' + DIAL_C);
      }
      var col = frac > 1.0 ? '#e0433a' : frac >= target - 0.045 ? '#4fbf5a' : frac >= target - 0.16 ? '#e2b02a' : '#f2921d';
      if (col !== sl.lastColor) { sl.lastColor = col; sl.arc.setAttribute('stroke', col); }
      var txt = Math.round(frac * 100) + '%';
      if (txt !== sl.lastTxt) { sl.lastTxt = txt; sl.txt.textContent = txt; }
      if (active && !S.paused && !S.boss) {
        var topCount = o.ticket.pizza ? o.ticket.pizza.toppings.length : 0;
        if (Math.abs(frac - sl.lastDrawnFrac) >= 0.006 || topCount !== sl.lastDrawnToppings) {
          sl.lastDrawnFrac = frac;
          sl.lastDrawnToppings = topCount;
          drawOvenSlot(sl, o, frac);
        }
      }
    }
  }

  function onOvenClick(i) {
    var o = S.oven[i];
    if (!o) return;
    var t = E.takeFromOven(i);
    if (!t) return;
    if (t.abandoned || !t.pinned) {
      A.nope();
      toast('Ticket ' + t.id + ' was abandoned — pizza tossed.', 'bad');
      if (selected === t) selected = null;
      refreshSelection();
      return;
    }
    selected = t;
    show('cutting');
    refreshSelection();
    toast('Ticket ' + t.id + ' out of the oven — time to cut!', 'good');
  }

  /* ======================================================================
     TOPPING STATION
     ====================================================================== */
  function buildBowls() {
    el.bowlRack.innerHTML = '';
    bowlEls = {};
    for (var i = 0; i < D.toppings.length; i++) {
      var tp = D.toppings[i];
      var bowl = document.createElement('div');
      bowl.className = 'bowl';
      bowl.setAttribute('data-id', tp.id);
      bowl.innerHTML = '<canvas width="128" height="88"></canvas><span class="bowlLbl">' + esc(tp.name) + '</span>';
      (function (topping, node) {
        drawBowl(node.querySelector('canvas'), topping);
        node.addEventListener('pointerdown', function (e) { onBowlDown(e, topping, node); });
        node.addEventListener('pointermove', onBowlMove);
        node.addEventListener('pointerup', onBowlUp);
        node.addEventListener('pointercancel', onBowlUp);
      })(tp, bowl);
      el.bowlRack.appendChild(bowl);
      bowlEls[tp.id] = bowl;
    }
  }

  function refreshBowlsLock() {
    for (var i = 0; i < D.toppings.length; i++) {
      var tp = D.toppings[i], node = bowlEls[tp.id];
      if (!node) continue;
      var locked = tp.unlock > S.day;
      node.classList.toggle('locked', locked);
      node.title = locked ? ('Unlocks on Day ' + tp.unlock) : tp.name;
    }
  }

  function setActiveTopping(id, silent) {
    var tp = D.toppingById(id);
    if (!tp) return;
    if (tp.unlock > S.day) {
      if (!silent) { A.nope(); toast(tp.name + ' unlocks on Day ' + tp.unlock + '.', 'bad'); }
      return;
    }
    var changed = activeTopping !== id;
    activeTopping = id;
    for (var k in bowlEls) bowlEls[k].classList.toggle('active', k === id);
    if (!silent && changed) A.click();
  }

  function onBowlDown(e, tp, node) {
    e.preventDefault();
    if (tp.unlock > S.day) {
      A.nope();
      toast(tp.name + ' unlocks on Day ' + tp.unlock + '.', 'bad');
      return;
    }
    setActiveTopping(tp.id);
    bowlDrag = {
      id: tp.id,
      rect: el.toppingCanvas.getBoundingClientRect(),
      lastX: 999, lastY: 999, lastPlop: 0
    };
    try { node.setPointerCapture(e.pointerId); } catch (err) {}
  }

  function onBowlMove(e) {
    if (!bowlDrag) return;
    var r = bowlDrag.rect;
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    placeToppingAt(e.clientX, e.clientY, r, bowlDrag, false, bowlDrag.id);
  }

  function onBowlUp() { bowlDrag = null; }

  function placeToppingAt(clientX, clientY, rect, state, force, id) {
    var t = buildableTicket();
    if (!t || !id) return;
    var nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    var ny = ((clientY - rect.top) / rect.height) * 2 - 1;
    var r = Math.sqrt(nx * nx + ny * ny);
    if (r > CLICK_MAX_R) return;
    if (r > TOPPING_MAX_R) { nx *= TOPPING_MAX_R / r; ny *= TOPPING_MAX_R / r; }
    if (!force) {
      var dx = nx - state.lastX, dy = ny - state.lastY;
      var minStep = E.ueffect('mitts') > 0 ? 0.055 : 0.085;
      if (dx * dx + dy * dy < minStep * minStep) return;
    }
    state.lastX = nx; state.lastY = ny;
    t.pizza.toppings.push({ id: id, x: r3(nx), y: r3(ny) });
    var tp = D.toppingById(id);
    pulses.push({ x: nx, y: ny, t: 0, color: tp ? tp.color : '#ffffff' });
    var now = nowMs();
    if (now - state.lastPlop > (E.ueffect('mitts') > 0 ? 28 : 45)) {
      state.lastPlop = now;
      A.plop(0.9 + Math.random() * 0.3);
    }
    updateReqCounts();
  }

  function onToppingDown(e) {
    e.preventDefault();
    var t = buildableTicket();
    if (!t) { toast('Pick a ticket to build first.', 'bad'); return; }
    if (!activeTopping) { toast('Pick a topping bowl first.', 'bad'); return; }
    drag.active = true; drag.mode = 'top';
    drag.rect = el.toppingCanvas.getBoundingClientRect();
    drag.lastX = 999; drag.lastY = 999; drag.lastPlop = 0;
    try { el.toppingCanvas.setPointerCapture(e.pointerId); } catch (err) {}
    placeToppingAt(e.clientX, e.clientY, drag.rect, drag, true, activeTopping);
  }

  function onToppingMove(e) {
    if (!drag.active || drag.mode !== 'top') return;
    placeToppingAt(e.clientX, e.clientY, drag.rect, drag, false, activeTopping);
  }

  function onToppingUp() {
    if (drag.mode === 'top') { drag.active = false; drag.mode = ''; }
  }

  function onToppingClear() {
    var t = buildableTicket();
    if (!t) return;
    t.pizza.toppings.length = 0;
    pulses.length = 0;
    A.squish();
    updateReqCounts();
  }

  function onSendOven() {
    var t = buildableTicket();
    if (!t) return;
    var slot = E.freeSlot();
    if (slot < 0) {
      A.nope();
      toast('All four ovens are full!', 'bad');
      return;
    }
    if (E.putInOven(slot, t)) {
      toast('Ticket ' + t.id + ' into oven ' + (slot + 1) + '.', 'good');
      show('baking');
      refreshMini();
      refreshActions();
    }
  }

  function updatePulses(dt) {
    for (var i = pulses.length - 1; i >= 0; i--) {
      pulses[i].t += dt;
      if (pulses[i].t > 0.35) pulses.splice(i, 1);
    }
  }

  function drawToppingBase(ctx) {
    var cx = 310, cy = 310, R = 310 * PIZZA_R;
    ctx.clearRect(0, 0, 620, 620);
    drawPizza(ctx, cx, cy, R, null, 0, {});
    ctx.save();
    ctx.setLineDash([6, 9]);
    ctx.strokeStyle = 'rgba(255,255,255,.30)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 310 * 0.56, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.16)';
    ctx.beginPath();
    ctx.moveTo(cx - R * 0.74, cy); ctx.lineTo(cx + R * 0.74, cy);
    ctx.moveTo(cx, cy - R * 0.74); ctx.lineTo(cx, cy + R * 0.74);
    ctx.stroke();
    ctx.restore();
  }

  function drawToppingOnLayer(tp, pt) {
    var cx = 310, cy = 310, R = 310 * PIZZA_R, unit = R / PIZZA_R;
    drawTopping(topLayerCtx, tp, cx + pt.x * unit, cy + pt.y * unit, tp.r * 2.0 * (R / 260));
  }

  function drawToppingCanvas() {
    var ctx = el.toppingCtx;
    if (!ctx) return;
    var cx = 310, cy = 310;
    var t = buildableTicket();
    var list = t ? t.pizza.toppings : null;
    var n = list ? list.length : 0;
    if (!t) {
      if (topLayerTicket !== 0) {
        topLayerTicket = 0;
        topLayerCount = 0;
        topLayerCtx.clearRect(0, 0, 620, 620);
      }
    } else if (topLayerTicket !== t.num || n < topLayerCount) {
      topLayerTicket = t.num;
      topLayerCount = 0;
      topLayerCtx.clearRect(0, 0, 620, 620);
      for (var i = 0; i < n; i++) {
        var pt = list[i], tp = D.toppingById(pt.id);
        if (tp) drawToppingOnLayer(tp, pt);
      }
      topLayerCount = n;
    } else if (n > topLayerCount) {
      for (var j = topLayerCount; j < n; j++) {
        var pt2 = list[j], tp2 = D.toppingById(pt2.id);
        if (tp2) drawToppingOnLayer(tp2, pt2);
      }
      topLayerCount = n;
    }
    ctx.clearRect(0, 0, 620, 620);
    ctx.drawImage(topBase, 0, 0);
    if (t) ctx.drawImage(topLayer, 0, 0);
    for (var p = 0; p < pulses.length; p++) {
      var pu = pulses[p];
      var px = cx + pu.x * 310, py = cy + pu.y * 310;
      ctx.beginPath(); ctx.arc(px, py, 12 + pu.t * 90, 0, TAU);
      ctx.strokeStyle = pu.color;
      ctx.globalAlpha = Math.max(0, 1 - pu.t / 0.35) * 0.8;
      ctx.lineWidth = 4; ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (!t) {
      ctx.save();
      ctx.font = '800 26px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(255,250,232,.85)';
      ctx.strokeText('Select a ticket to start building', cx, cy);
      ctx.fillStyle = 'rgba(70,38,12,.8)';
      ctx.fillText('Select a ticket to start building', cx, cy);
      ctx.restore();
    }
  }

  /* ======================================================================
     CUTTING STATION
     ====================================================================== */
  function normFromEvent(e, rect) {
    return {
      x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
      y: ((e.clientY - rect.top) / rect.height) * 2 - 1
    };
  }

  function extendCut(x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1e-4) return null;
    dx /= len; dy /= len;
    var t0 = -(x1 * dx + y1 * dy);
    var px = x1 + t0 * dx, py = y1 + t0 * dy;
    var dist = Math.sqrt(px * px + py * py);
    if (dist >= CUT_R - 0.03) return null;
    var h = Math.sqrt(CUT_R * CUT_R - dist * dist);
    return {
      x1: r3(px - h * dx), y1: r3(py - h * dy),
      x2: r3(px + h * dx), y2: r3(py + h * dy)
    };
  }

  function drawCutLine(ctx, ln, cx, cy, half, width, color, dash) {
    ctx.save();
    if (dash) ctx.setLineDash(dash);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + ln.x1 * half, cy + ln.y1 * half);
    ctx.lineTo(cx + ln.x2 * half, cy + ln.y2 * half);
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
    if (!dash) {
      ctx.beginPath();
      ctx.moveTo(cx + ln.x1 * half - 1.5, cy + ln.y1 * half - 1.5);
      ctx.lineTo(cx + ln.x2 * half - 1.5, cy + ln.y2 * half - 1.5);
      ctx.strokeStyle = 'rgba(255,225,170,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.restore();
  }

  function drawCutCanvas() {
    var ctx = el.cutCtx;
    if (!ctx) return;
    var cx = 310, cy = 310, R = 310 * PIZZA_R;
    var t = cuttingTicket();
    if (!t) {
      cutLayerTicket = 0;
      cutLayerCook = -1;
      ctx.clearRect(0, 0, 620, 620);
      ctx.save();
      ctx.setLineDash([10, 12]);
      ctx.strokeStyle = 'rgba(120,80,40,.35)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '800 26px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(95,58,26,.7)';
      ctx.fillText('Pull a pizza from the oven to cut it', cx, cy);
      ctx.restore();
      return;
    }
    var p = t.pizza;
    var frac = p.max ? p.cook / p.max : 0;
    if (cutLayerTicket !== t.num || cutLayerCook !== p.cook) {
      cutLayerTicket = t.num;
      cutLayerCook = p.cook;
      cutLayerCtx.clearRect(0, 0, 620, 620);
      drawPizza(cutLayerCtx, cx, cy, R, p, frac, {});
    }
    ctx.clearRect(0, 0, 620, 620);
    ctx.drawImage(cutLayer, 0, 0);
    var cuts = p.cuts || [];
    for (var i = 0; i < cuts.length; i++) drawCutLine(ctx, cuts[i], cx, cy, 310, 5, 'rgba(45,24,10,.88)', null);
    if (drag.active && drag.mode === 'cut' && drag.ext) {
      drawCutLine(ctx, drag.ext, cx, cy, 310, 4, 'rgba(255,255,255,.9)', [10, 8]);
    }
  }

  function onCutDown(e) {
    e.preventDefault();
    var t = cuttingTicket();
    if (!t) { toast('Pull a pizza from the oven first.', 'bad'); return; }
    drag.active = true; drag.mode = 'cut';
    drag.rect = el.cutCanvas.getBoundingClientRect();
    var p = normFromEvent(e, drag.rect);
    drag.sx = p.x; drag.sy = p.y; drag.cx = p.x; drag.cy = p.y; drag.ext = null;
    try { el.cutCanvas.setPointerCapture(e.pointerId); } catch (err) {}
    A.tap();
  }

  function onCutMove(e) {
    if (!drag.active || drag.mode !== 'cut') return;
    var p = normFromEvent(e, drag.rect);
    drag.cx = p.x; drag.cy = p.y;
    var dx = p.x - drag.sx, dy = p.y - drag.sy;
    drag.ext = (dx * dx + dy * dy >= 0.02 * 0.02) ? extendCut(drag.sx, drag.sy, p.x, p.y) : null;
  }

  function onCutUp(e) {
    if (!drag.active || drag.mode !== 'cut') return;
    var p = normFromEvent(e, drag.rect);
    drag.cx = p.x; drag.cy = p.y;
    drag.active = false; drag.mode = '';
    var t = cuttingTicket();
    if (!t) { drag.ext = null; return; }
    var dx = p.x - drag.sx, dy = p.y - drag.sy;
    if (dx * dx + dy * dy >= 0.12 * 0.12) {
      var ext = extendCut(drag.sx, drag.sy, p.x, p.y);
      if (ext) {
        t.pizza.cuts.push(ext);
        A.slice();
        updateCutStat();
      }
    }
    drag.ext = null;
  }

  function onCutCancel() {
    if (drag.mode === 'cut') { drag.active = false; drag.mode = ''; drag.ext = null; }
  }

  function onCutReset() {
    var t = cuttingTicket();
    if (!t) return;
    t.pizza.cuts.length = 0;
    A.tap();
    updateCutStat();
  }

  function onServeClick() {
    var t = cuttingTicket();
    if (!t) return;
    var res = E.serve(t);
    if (!res) A.nope();
  }

  /* ======================================================================
     SELECTION / STATION SWITCHING / ACTIONS
     ====================================================================== */
  function stationForTicket(t) {
    if (t.state === 'ordered' || t.state === 'building') return 'topping';
    if (t.state === 'oven') return 'baking';
    if (t.state === 'cutting') return 'cutting';
    return null;
  }

  function setDisabled(node, v) { if (node && node.disabled !== v) node.disabled = v; }

  function refreshActions() {
    var b = buildableTicket(), c = cuttingTicket();
    setDisabled(el.btnTakeOrder, !(selectedLobby && S.lobby.indexOf(selectedLobby) >= 0));
    setDisabled(el.btnToppingClear, !b);
    setDisabled(el.btnSendOven, !b);
    setDisabled(el.btnCutReset, !c);
    setDisabled(el.btnServe, !c);
  }

  function refreshSelection() {
    for (var k in railCards) {
      var card = railCards[k];
      var cls = railClass(card.ticket, card);
      if (card.lastCls !== cls) { card.lastCls = cls; card.root.className = cls; }
    }
    refreshMini();
    refreshActions();
  }

  function show(name) {
    if (!stationEls[name]) return;
    current = name;
    for (var k in stationEls) stationEls[k].classList.toggle('active', k === name);
    for (var i = 0; i < stabBtns.length; i++) {
      stabBtns[i].classList.toggle('on', stabBtns[i].getAttribute('data-station') === name);
    }
    if (name === 'topping') {
      var t = selected;
      if (t && t.pinned && t.state === 'ordered' && !t.pizza) E.buildPizza(t);
      refreshMini();
    } else if (name === 'baking') {
      for (var s = 0; s < ovenSlots.length; s++) ovenSlots[s].lastDrawnFrac = -1;
    } else if (name === 'cutting') {
      refreshMini();
    }
    refreshActions();
  }
  ST.show = show;

  ST.select = function (ticket, opts) {
    if (!ticket || ticket.state === 'served' || ticket.abandoned) return;
    selected = ticket;
    if (ticket.state === 'ordered' && ticket.pinned && !ticket.pizza) E.buildPizza(ticket);
    var st = stationForTicket(ticket);
    if (st && (!opts || opts.switch !== false)) show(st);
    refreshSelection();
  };

  ST.getSelected = function () { return selected; };

  /* ======================================================================
     RESET / INIT / TICK
     ====================================================================== */
  ST.reset = function () {
    selected = null;
    selectedLobby = null;
    drag.active = false; drag.mode = ''; drag.ext = null;
    bowlDrag = null;
    pulses.length = 0;
    topLayerTicket = 0; topLayerCount = 0;
    if (topLayerCtx) topLayerCtx.clearRect(0, 0, 620, 620);
    cutLayerTicket = 0; cutLayerCook = -1;

    el.railTrack.innerHTML = '';
    railCards = {};
    railHintShown = false;
    el.railHint.style.display = '';

    el.lobbyList.innerHTML = '';
    el.lobbyArea.innerHTML = '';
    lobbyRows = {};
    seatEls = {};
    lobbyEmptyEl = null;

    miniCache.topping = '';
    miniCache.cut = '';
    reqRows = [];
    cutStatEl = null;
    lastCutCount = -1;
    holderCache = '';
    el.toppingTicketMini.innerHTML = '';
    el.cutTicketMini.innerHTML = '';
    if (el.holderBody) el.holderBody.innerHTML = '';

    for (var i = 0; i < ovenSlots.length; i++) {
      var sl = ovenSlots[i];
      sl.empty = true; sl.stateCls = '';
      sl.root.className = 'ovenSlot empty';
      sl.lastArc = -1; sl.lastColor = ''; sl.lastTxt = ''; sl.lastTarget = -1;
      sl.lastTicket = ''; sl.lastDrawnFrac = -1; sl.lastDrawnToppings = -1; sl.topKey = '';
      sl.ticketLbl.textContent = '';
      sl.ctx.clearRect(0, 0, 240, 240);
    }

    refreshBowlsLock();
    activeTopping = null;
    var first = null;
    for (var j = 0; j < D.toppings.length; j++) {
      if (D.toppings[j].unlock <= S.day) { first = D.toppings[j].id; break; }
    }
    setActiveTopping(first, true);

    refreshMini();
    refreshActions();
    syncLobby();
  };

  ST.tick = function (dt) {
    if (S.boss) return;
    if (selected && (selected.abandoned || selected.state === 'served' || !selected.pinned)) {
      selected = null;
      refreshSelection();
    }
    syncLobby();
    syncRail();
    syncOvens();
    refreshActions();
    if (S.paused) return;
    updatePatienceBars();
    refreshMini();
    if (current === 'topping') {
      updatePulses(dt);
      drawToppingCanvas();
    } else if (current === 'cutting') {
      drawCutCanvas();
    }
  };

  ST.init = function () {
    el.railTrack = $('railTrack');
    el.railHint = $('railHint');
    el.lobbyArea = $('lobbyArea');
    el.lobbyList = $('lobbyList');
    el.btnTakeOrder = $('btnTakeOrder');
    el.bowlRack = $('bowlRack');
    el.toppingCanvas = $('toppingCanvas');
    el.toppingCtx = el.toppingCanvas.getContext('2d');
    el.toppingTicketMini = $('toppingTicketMini');
    el.btnToppingClear = $('btnToppingClear');
    el.btnSendOven = $('btnSendOven');
    el.ovenGrid = $('ovenGrid');
    el.cutCanvas = $('cutCanvas');
    el.cutCtx = el.cutCanvas.getContext('2d');
    el.cutTicketMini = $('cutTicketMini');
    el.btnCutReset = $('btnCutReset');
    el.btnServe = $('btnServe');
    el.holderBody = $('holderBody');
    stationEls = { order: $('stOrder'), topping: $('stTopping'), baking: $('stBaking'), cutting: $('stCutting') };
    stabBtns = Array.prototype.slice.call(document.querySelectorAll('#stationBar .stab'));

    injectCSS();
    buildBowls();
    buildOvens();

    topBase = document.createElement('canvas'); topBase.width = 620; topBase.height = 620;
    drawToppingBase(topBase.getContext('2d'));
    topLayer = document.createElement('canvas'); topLayer.width = 620; topLayer.height = 620;
    topLayerCtx = topLayer.getContext('2d');
    cutLayer = document.createElement('canvas'); cutLayer.width = 620; cutLayer.height = 620;
    cutLayerCtx = cutLayer.getContext('2d');
    panLayer = document.createElement('canvas'); panLayer.width = 240; panLayer.height = 240;
    drawPan(panLayer.getContext('2d'));

    for (var i = 0; i < stabBtns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          A.click();
          show(btn.getAttribute('data-station'));
        });
      })(stabBtns[i]);
    }

    el.btnTakeOrder.addEventListener('click', onTakeOrder);

    el.toppingCanvas.addEventListener('pointerdown', onToppingDown);
    el.toppingCanvas.addEventListener('pointermove', onToppingMove);
    el.toppingCanvas.addEventListener('pointerup', onToppingUp);
    el.toppingCanvas.addEventListener('pointercancel', onToppingUp);
    el.btnToppingClear.addEventListener('click', onToppingClear);
    el.btnSendOven.addEventListener('click', onSendOven);

    el.cutCanvas.addEventListener('pointerdown', onCutDown);
    el.cutCanvas.addEventListener('pointermove', onCutMove);
    el.cutCanvas.addEventListener('pointerup', onCutUp);
    el.cutCanvas.addEventListener('pointercancel', onCutCancel);
    el.btnCutReset.addEventListener('click', onCutReset);
    el.btnServe.addEventListener('click', onServeClick);

    E.on('served', function (res) {
      if (selected === res.ticket) selected = null;
      refreshSelection();
    });
    E.on('walkout', function () {
      if (selectedLobby && S.lobby.indexOf(selectedLobby) < 0) selectedLobby = null;
      refreshActions();
    });

    show('order');
  };
})();
