/**
 * AI Token Center — Enterprise HiDPI Data Visualization Library
 * Pure vanilla ES Module · Zero external dependencies · Leak-free live SSE updates
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const STYLE_ID = 'tc-charts-enterprise-styles';

const PLATFORM_CANONICAL = {
  antigravity: { id: 'antigravity', name: 'Antigravity', color: '#22d3ee' },
  capy:        { id: 'capy',        name: 'Capy',        color: '#fb923c' },
  pi:          { id: 'pi',          name: 'Pi',          color: '#a78bfa' },
  codex:       { id: 'codex',       name: 'Codex',       color: '#34d399' },
  opencode:    { id: 'opencode',    name: 'OpenCode',    color: '#60a5fa' },
};

const CANONICAL_ORDER = ['antigravity', 'capy', 'pi', 'codex', 'opencode'];

const FALLBACK_COLORS = [
  '#22d3ee',
  '#fb923c',
  '#a78bfa',
  '#34d399',
  '#60a5fa',
  '#fbbf24',
  '#fb7185',
  '#38bdf8',
];

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const INSTANCE_MAP = new WeakMap();
let _uidCounter = 0;

function nextUid(prefix) {
  _uidCounter += 1;
  return `${prefix}-${_uidCounter}`;
}

/* ============================================================================
 * Public Formatting Helpers
 * ========================================================================== */

export function fmtTokens(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return '0';
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9)  return `${sign}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6)  return `${sign}${(abs / 1e6).toFixed(abs >= 1e8 ? 1 : 2)}M`;
  if (abs >= 1e3)  return `${sign}${(abs / 1e3).toFixed(1)}K`;
  return `${sign}${Math.round(abs)}`;
}

export function fmtMoney(v) {
  const num = Number(v);
  if (!Number.isFinite(num)) return '$0.00';
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}$${formatted}`;
}

function fmtAxisTokens(n) {
  const num = Number(n);
  if (!Number.isFinite(num) || Math.abs(num) < 1e-6) return '0';
  const abs = Math.abs(num);
  const clean = (val, decimals) => {
    const s = val.toFixed(decimals);
    return s.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
  };
  if (abs >= 1e12) return `${clean(abs / 1e12, 2)}T`;
  if (abs >= 1e9)  return `${clean(abs / 1e9, 2)}B`;
  if (abs >= 1e6)  return `${clean(abs / 1e6, 1)}M`;
  if (abs >= 1e3)  return `${clean(abs / 1e3, 1)}K`;
  return String(Math.round(abs));
}

/* ============================================================================
 * Internal Utilities
 * ========================================================================== */

function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (ch) => (
    ch === '&' ? '&amp;' :
    ch === '<' ? '&lt;' :
    ch === '>' ? '&gt;' :
    ch === '"' ? '&quot;' : '&#39;'
  ));
}

function parseHexRgb(color) {
  if (typeof color !== 'string') return [34, 211, 238];
  const hex = color.trim().replace(/^#/, '');
  if (hex.length === 3) {
    return [
      parseInt(hex[0] + hex[0], 16),
      parseInt(hex[1] + hex[1], 16),
      parseInt(hex[2] + hex[2], 16),
    ];
  }
  if (hex.length === 6) {
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }
  return [34, 211, 238];
}

function hexToRgba(color, alpha) {
  if (typeof color === 'string' && !color.trim().startsWith('#')) {
    return color;
  }
  const [r, g, b] = parseHexRgb(color);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function lightenColor(color, factor = 0.32) {
  const [r, g, b] = parseHexRgb(color);
  const lr = Math.min(255, Math.round(r + (255 - r) * factor));
  const lg = Math.min(255, Math.round(g + (255 - g) * factor));
  const lb = Math.min(255, Math.round(b + (255 - b) * factor));
  return `rgb(${lr}, ${lg}, ${lb})`;
}

function lerpColorHex(hexA, hexB, t) {
  const ct = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = parseHexRgb(hexA);
  const [r2, g2, b2] = parseHexRgb(hexB);
  const r = Math.round(r1 + (r2 - r1) * ct);
  const g = Math.round(g1 + (g2 - g1) * ct);
  const b = Math.round(b1 + (b2 - b1) * ct);
  return `rgb(${r}, ${g}, ${b})`;
}

function parseLocalDate(dateStr) {
  if (!dateStr) return null;
  const s = String(dateStr).trim();
  const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]) - 1;
    const d = Number(isoMatch[3]);
    const dt = new Date(y, m, d);
    if (!Number.isNaN(dt.getTime())) return dt;
  }
  const mdMatch = s.match(/^(\d{1,2})-(\d{1,2})$/);
  if (mdMatch) {
    const now = new Date();
    const dt = new Date(now.getFullYear(), Number(mdMatch[1]) - 1, Number(mdMatch[2]));
    if (!Number.isNaN(dt.getTime())) return dt;
  }
  return null;
}

function formatDateShort(dateStr, fallbackIdx = 0) {
  const dt = parseLocalDate(dateStr);
  if (dt) return `${MONTHS_SHORT[dt.getMonth()]} ${dt.getDate()}`;
  const raw = String(dateStr ?? '').trim();
  return raw || `D${fallbackIdx + 1}`;
}

function formatDateLong(dateStr, fallbackIdx = 0) {
  const dt = parseLocalDate(dateStr);
  if (dt) return `${DAYS_SHORT[dt.getDay()]}, ${MONTHS_SHORT[dt.getMonth()]} ${dt.getDate()}`;
  return formatDateShort(dateStr, fallbackIdx);
}

function niceScale(maxVal, targetTicks = 4) {
  if (!Number.isFinite(maxVal) || maxVal <= 0) {
    return { max: 100, step: 25, ticks: [0, 25, 50, 75, 100] };
  }
  const roughStep = maxVal / Math.max(2, targetTicks);
  const pow10 = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const norm = roughStep / pow10;
  let mult;
  if (norm <= 1) mult = 1;
  else if (norm <= 1.5) mult = 1.5;
  else if (norm <= 2) mult = 2;
  else if (norm <= 2.5) mult = 2.5;
  else if (norm <= 5) mult = 5;
  else mult = 10;

  const step = mult * pow10;
  const max = Math.ceil((maxVal * 1.04) / step) * step;
  const ticks = [];
  const count = Math.min(8, Math.round(max / step));
  for (let i = 0; i <= count; i += 1) {
    ticks.push(i * step);
  }
  return { max: ticks[ticks.length - 1] || max, step, ticks };
}

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) el.setAttribute(k, String(v));
  }
  return el;
}

function polarToCartesian(cx, cy, radius, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArc(cx, cy, radius, startDeg, endDeg) {
  const sweep = endDeg - startDeg;
  if (Math.abs(sweep) < 0.01) {
    const p = polarToCartesian(cx, cy, radius, startDeg);
    return `M ${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
  }
  const start = polarToCartesian(cx, cy, radius, startDeg);
  const end = polarToCartesian(cx, cy, radius, endDeg);
  const largeArc = Math.abs(sweep) > 180 ? 1 : 0;
  const sweepFlag = sweep >= 0 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} ${sweepFlag} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function drawTopRoundedRect(ctx, x, y, w, h, radius) {
  const r = Math.max(0, Math.min(radius, w / 2, h));
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + r);
  if (r > 0) {
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  } else {
    ctx.lineTo(x + w, y);
  }
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}

function monotoneCubicPath(pts) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  if (pts.length === 2) {
    return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)} L ${pts[1].x.toFixed(2)} ${pts[1].y.toFixed(2)}`;
  }

  const n = pts.length;
  const dx = new Array(n - 1);
  const dy = new Array(n - 1);
  const m = new Array(n - 1);
  for (let i = 0; i < n - 1; i += 1) {
    dx[i] = pts[i + 1].x - pts[i].x || 1;
    dy[i] = pts[i + 1].y - pts[i].y;
    m[i] = dy[i] / dx[i];
  }

  const tangents = new Array(n);
  tangents[0] = m[0];
  tangents[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i += 1) {
    if (m[i - 1] * m[i] <= 0) {
      tangents[i] = 0;
    } else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      tangents[i] = (w1 + w2) / (w1 / m[i - 1] + w2 / m[i]);
    }
  }

  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const h = dx[i] / 3;
    const cp1x = pts[i].x + h;
    const cp1y = pts[i].y + tangents[i] * h;
    const cp2x = pts[i + 1].x - h;
    const cp2y = pts[i + 1].y - tangents[i + 1] * h;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${pts[i + 1].x.toFixed(2)} ${pts[i + 1].y.toFixed(2)}`;
  }
  return d;
}

function getColorForPlatform(id, explicitColor, idx = 0) {
  if (explicitColor && typeof explicitColor === 'string') return explicitColor;
  const key = String(id || '').toLowerCase().trim();
  if (PLATFORM_CANONICAL[key]) return PLATFORM_CANONICAL[key].color;
  return FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
}

function getNameForPlatform(id, explicitName) {
  if (explicitName && typeof explicitName === 'string') return explicitName;
  const key = String(id || '').toLowerCase().trim();
  if (PLATFORM_CANONICAL[key]) return PLATFORM_CANONICAL[key].name;
  return key ? key.charAt(0).toUpperCase() + key.slice(1) : 'Platform';
}

function cleanupExisting(containerEl, expectedType) {
  const prev = INSTANCE_MAP.get(containerEl);
  if (!prev) return null;
  if (prev.type === expectedType && prev.root && containerEl.contains(prev.root)) {
    return prev;
  }
  try {
    prev.destroy?.();
  } catch (_) {
    // ignore cleanup errors on detached nodes
  }
  INSTANCE_MAP.delete(containerEl);
  return null;
}

/* ============================================================================
 * Self-Contained Scoped Stylesheet (Injected Once)
 * ========================================================================== */

function ensureStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .tc-chart-root, .tc-chart-root * {
      box-sizing: border-box;
    }
    .tc-chart-root {
      --tc-mono: var(--font-mono, var(--mono, 'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace));
      --tc-sans: var(--font-sans, var(--sans, 'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif));
      --tc-text: var(--text-primary, var(--text, #eef3ff));
      --tc-muted: var(--text-muted, var(--muted, #8493b2));
      --tc-border: rgba(255, 255, 255, 0.08);
      --tc-surface: rgba(13, 18, 29, 0.72);
      width: 100%;
      max-width: 100%;
      color: var(--tc-text);
      font-family: var(--tc-sans);
      position: relative;
      user-select: none;
    }

    /* ---- 1. Stacked Daily Burn Chart ---- */
    .tc-burn-root {
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-width: 0;
    }
    .tc-burn-legend {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      min-height: 24px;
    }
    .tc-burn-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 9px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.08);
      color: var(--tc-text);
      font-family: var(--tc-mono);
      font-size: 11px;
      line-height: 1.3;
      cursor: pointer;
      transition: background 140ms ease, border-color 140ms ease, opacity 160ms ease, transform 120ms ease;
      font-variant-numeric: tabular-nums;
      outline: none;
    }
    .tc-burn-pill:hover {
      background: rgba(255, 255, 255, 0.07);
      border-color: rgba(255, 255, 255, 0.18);
    }
    .tc-burn-pill.is-hidden {
      opacity: 0.36;
      border-style: dashed;
    }
    .tc-burn-pill.is-hidden .tc-burn-pill-name {
      text-decoration: line-through;
    }
    .tc-burn-dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      flex-shrink: 0;
    }
    .tc-burn-pill-val {
      color: var(--tc-muted);
      font-size: 10px;
    }
    .tc-burn-stage {
      position: relative;
      width: 100%;
      height: 224px;
      min-height: 170px;
      overflow: hidden;
      border-radius: 10px;
    }
    .tc-burn-canvas {
      display: block;
      width: 100%;
      height: 100%;
      cursor: crosshair;
      touch-action: pan-y;
    }
    .tc-burn-tooltip {
      position: absolute;
      top: 0;
      left: 0;
      z-index: 20;
      pointer-events: none;
      min-width: 184px;
      max-width: 248px;
      padding: 10px 12px;
      border-radius: 11px;
      background: rgba(10, 14, 24, 0.88);
      backdrop-filter: blur(14px) saturate(140%);
      -webkit-backdrop-filter: blur(14px) saturate(140%);
      border: 1px solid rgba(255, 255, 255, 0.14);
      box-shadow:
        0 14px 36px rgba(0, 0, 0, 0.55),
        0 0 0 1px rgba(34, 211, 238, 0.08) inset;
      font-family: var(--tc-mono);
      font-size: 11px;
      font-variant-numeric: tabular-nums;
      opacity: 0;
      transform: translate3d(0, 0, 0) scale(0.97);
      transition: opacity 120ms ease, transform 120ms cubic-bezier(0.22, 1, 0.36, 1);
      will-change: transform, opacity;
    }
    .tc-burn-tooltip.is-visible {
      opacity: 1;
      transform: translate3d(var(--tx, 0px), var(--ty, 0px), 0) scale(1);
    }
    .tc-tt-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding-bottom: 6px;
      margin-bottom: 6px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .tc-tt-date {
      font-weight: 700;
      color: var(--tc-text);
      letter-spacing: 0.02em;
    }
    .tc-tt-tag {
      font-size: 9.5px;
      color: var(--tc-muted);
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }
    .tc-tt-rows {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .tc-tt-row {
      display: grid;
      grid-template-columns: auto 1fr auto auto;
      align-items: center;
      gap: 7px;
      line-height: 1.3;
    }
    .tc-tt-name {
      color: #cbd5e1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .tc-tt-val {
      color: var(--tc-text);
      font-weight: 600;
      text-align: right;
    }
    .tc-tt-pct {
      color: var(--tc-muted);
      font-size: 10px;
      min-width: 34px;
      text-align: right;
    }
    .tc-tt-foot {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin-top: 7px;
      padding-top: 6px;
      border-top: 1px solid rgba(255, 255, 255, 0.09);
      font-weight: 700;
    }
    .tc-tt-foot-lbl {
      color: var(--tc-muted);
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }
    .tc-tt-foot-val {
      color: #22d3ee;
      font-size: 12px;
    }

    /* ---- 2. Segmented SVG Donut Chart ---- */
    .tc-donut-root {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 20px;
      width: 100%;
      min-width: 0;
    }
    .tc-donut-root.is-stacked {
      flex-direction: column;
      gap: 10px;
    }
    .tc-donut-stage {
      flex: 0 0 auto;
      width: min(204px, 100%);
      aspect-ratio: 1 / 1;
      position: relative;
      display: grid;
      place-items: center;
    }
    .tc-donut-root.is-stacked .tc-donut-stage {
      width: min(172px, 100%);
    }
    .tc-donut-root.is-stacked .tc-donut-row {
      padding: 4px 7px;
      font-size: 11px;
    }
    .tc-donut-svg {
      width: 100%;
      height: 100%;
      overflow: visible;
      display: block;
    }
    .tc-donut-slice {
      cursor: pointer;
      transform-origin: 110px 110px;
      transition:
        stroke-dasharray 540ms cubic-bezier(0.22, 1, 0.36, 1),
        stroke-dashoffset 540ms cubic-bezier(0.22, 1, 0.36, 1),
        stroke-width 180ms cubic-bezier(0.22, 1, 0.36, 1),
        opacity 180ms ease,
        transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .tc-donut-slice.is-hovered {
      transform: scale(1.032);
    }
    .tc-donut-slice.is-dimmed {
      opacity: 0.28;
    }
    .tc-donut-center-label {
      font-family: var(--tc-mono);
      font-size: 10px;
      font-weight: 600;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      fill: var(--tc-muted);
      transition: fill 150ms ease;
    }
    .tc-donut-center-val {
      font-family: var(--tc-mono);
      font-weight: 800;
      fill: var(--tc-text);
      font-variant-numeric: tabular-nums;
    }
    .tc-donut-center-sub {
      font-family: var(--tc-mono);
      font-size: 10.5px;
      font-weight: 600;
      fill: var(--tc-muted);
      font-variant-numeric: tabular-nums;
    }
    .tc-donut-legend {
      flex: 1 1 170px;
      min-width: 0;
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .tc-donut-row {
      display: grid;
      grid-template-columns: 18px minmax(0, 1fr) auto auto;
      align-items: center;
      gap: 8px;
      padding: 6px 8px;
      border-radius: 8px;
      border: 1px solid transparent;
      background: rgba(255, 255, 255, 0.015);
      cursor: pointer;
      transition: background 140ms ease, border-color 140ms ease, opacity 160ms ease, transform 140ms ease;
      font-family: var(--tc-mono);
      font-size: 11.5px;
      font-variant-numeric: tabular-nums;
    }
    .tc-donut-row:hover,
    .tc-donut-row.is-hovered {
      background: rgba(255, 255, 255, 0.065);
      border-color: rgba(255, 255, 255, 0.13);
      transform: translateX(2px);
    }
    .tc-donut-row.is-dimmed {
      opacity: 0.42;
    }
    .tc-donut-row.is-zero {
      opacity: 0.48;
    }
    .tc-donut-swatch {
      width: 16px;
      height: 16px;
      display: grid;
      place-items: center;
      flex-shrink: 0;
    }
    .tc-donut-swatch img {
      width: 15px;
      height: 15px;
      object-fit: contain;
      border-radius: 3px;
      display: block;
    }
    .tc-donut-dot {
      width: 8px;
      height: 8px;
      border-radius: 999px;
    }
    .tc-donut-name {
      font-family: var(--tc-sans);
      font-weight: 600;
      font-size: 12px;
      color: var(--tc-text);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .tc-donut-val {
      color: var(--tc-text);
      font-weight: 700;
      text-align: right;
      white-space: nowrap;
    }
    .tc-donut-pct {
      color: var(--tc-muted);
      font-size: 10.5px;
      min-width: 44px;
      text-align: right;
      padding: 1px 5px;
      border-radius: 5px;
      background: rgba(255, 255, 255, 0.04);
      white-space: nowrap;
    }

    /* ---- 3. Cache Efficiency Telemetry Arc Gauge ---- */
    .tc-gauge-root {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      width: 100%;
      min-width: 0;
    }
    .tc-gauge-stage {
      width: min(232px, 100%);
      aspect-ratio: 260 / 206;
      position: relative;
    }
    .tc-gauge-svg {
      width: 100%;
      height: 100%;
      display: block;
      overflow: visible;
    }
    .tc-gauge-kicker {
      font-family: var(--tc-mono);
      font-size: 9.5px;
      font-weight: 600;
      letter-spacing: 0.13em;
      text-transform: uppercase;
      fill: var(--tc-muted);
    }
    .tc-gauge-val {
      font-family: var(--tc-mono);
      font-size: 38px;
      font-weight: 800;
      fill: var(--tc-text);
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.02em;
    }
    .tc-gauge-pct-unit {
      font-family: var(--tc-mono);
      font-size: 18px;
      font-weight: 700;
      fill: #34d399;
    }
    .tc-gauge-scale-lbl {
      font-family: var(--tc-mono);
      font-size: 9.5px;
      fill: rgba(132, 147, 178, 0.68);
      font-variant-numeric: tabular-nums;
    }
    .tc-gauge-status {
      font-family: var(--tc-mono);
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }
    .tc-gauge-metrics {
      width: 100%;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .tc-gauge-card {
      background: rgba(255, 255, 255, 0.025);
      border: 1px solid rgba(255, 255, 255, 0.075);
      border-radius: 10px;
      padding: 9px 11px;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .tc-gauge-card-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
    }
    .tc-gauge-card-lbl {
      font-family: var(--tc-mono);
      font-size: 9.5px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--tc-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .tc-gauge-chip {
      font-family: var(--tc-mono);
      font-size: 9.5px;
      font-weight: 700;
      padding: 1px 5px;
      border-radius: 4px;
      background: rgba(52, 211, 153, 0.14);
      color: #34d399;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .tc-gauge-card-val {
      font-family: var(--tc-mono);
      font-size: 16px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .tc-gauge-card-val.is-saved {
      color: #34d399;
    }
    .tc-gauge-card-val.is-raw {
      color: #cbd5e1;
    }
    .tc-gauge-subbar {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 5px;
      padding: 7px 11px;
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid rgba(255, 255, 255, 0.06);
      font-family: var(--tc-mono);
      font-size: 10.5px;
      font-variant-numeric: tabular-nums;
    }
    .tc-gauge-subbar-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .tc-gauge-ratio-track {
      width: 100%;
      height: 4px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.07);
      overflow: hidden;
      display: flex;
    }
    .tc-gauge-ratio-saved {
      height: 100%;
      background: linear-gradient(90deg, #22d3ee, #34d399);
      transition: width 420ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .tc-gauge-ratio-paid {
      height: 100%;
      background: #fbbf24;
      opacity: 0.85;
      transition: width 420ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    /* ---- 4. Inline KPI Sparkline ---- */
    .tc-spark-root {
      width: 100%;
      height: 100%;
      min-height: 18px;
      display: block;
      position: relative;
      overflow: hidden;
    }
    .tc-spark-svg {
      display: block;
      width: 100%;
      height: 100%;
      overflow: visible;
    }
  `;
  document.head.appendChild(style);
}

/* ============================================================================
 * 1. STACKED DAILY TOKEN BURN CHART (HiDPI Canvas + Glassmorphic Tooltip)
 * ========================================================================== */

function normalizeBurnData(dailyData, platformsInput) {
  const rawDays = Array.isArray(dailyData) ? dailyData.slice(-14) : [];

  // Normalize platform catalog from array, object map, or canonical default
  const platformMap = new Map();
  const addPlatform = (id, meta, idx) => {
    const key = String(id || '').toLowerCase().trim();
    if (!key) return;
    if (!platformMap.has(key)) {
      platformMap.set(key, {
        id: key,
        name: getNameForPlatform(key, meta?.name || meta?.label),
        color: getColorForPlatform(key, meta?.color, idx),
        daily: (meta && typeof meta.daily === 'object' && meta.daily) ? meta.daily : null,
      });
    } else if (meta) {
      const existing = platformMap.get(key);
      if (meta.color) existing.color = meta.color;
      if (meta.name || meta.label) existing.name = meta.name || meta.label;
      if (meta.daily && typeof meta.daily === 'object') existing.daily = meta.daily;
    }
  };

  if (Array.isArray(platformsInput) && platformsInput.length > 0) {
    platformsInput.forEach((p, idx) => {
      if (typeof p === 'string') addPlatform(p, null, idx);
      else if (p && typeof p === 'object') addPlatform(p.id || p.key || p.name, p, idx);
    });
  } else if (platformsInput && typeof platformsInput === 'object' && !Array.isArray(platformsInput)) {
    Object.entries(platformsInput).forEach(([k, v], idx) => {
      addPlatform(k, typeof v === 'object' ? v : { name: String(v) }, idx);
    });
  } else {
    CANONICAL_ORDER.forEach((id, idx) => addPlatform(id, PLATFORM_CANONICAL[id], idx));
  }

  // Discover any extra platform keys embedded in dailyData
  const RESERVED_DAY_KEYS = new Set([
    'date', 'day', 'label', 'tokens', 'total', 'value', 'cost', 'cost_usd',
    'platforms', 'by_platform', 'byPlatform', 'breakdown', 'series',
  ]);

  let hasAnyBreakdown = false;

  const extractedDays = rawDays.map((d, idx) => {
    const dateKey = String(d?.date ?? d?.day ?? d?.label ?? `day-${idx}`);
    const nested = d?.platforms || d?.by_platform || d?.byPlatform || d?.breakdown || d?.series;
    const perPlat = {};
    let sumKnown = 0;

    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      for (const [k, val] of Object.entries(nested)) {
        const pid = String(k).toLowerCase().trim();
        const num = Math.max(0, Number(val) || 0);
        if (!platformMap.has(pid) && num > 0) {
          addPlatform(pid, null, platformMap.size);
        }
        perPlat[pid] = (perPlat[pid] || 0) + num;
        sumKnown += num;
        if (num > 0) hasAnyBreakdown = true;
      }
    } else if (d && typeof d === 'object') {
      // Check flat platform keys on day object
      for (const [k, val] of Object.entries(d)) {
        if (RESERVED_DAY_KEYS.has(k)) continue;
        const pid = String(k).toLowerCase().trim();
        if (typeof val === 'number' && Number.isFinite(val)) {
          if (platformMap.has(pid) || PLATFORM_CANONICAL[pid]) {
            if (!platformMap.has(pid)) addPlatform(pid, null, platformMap.size);
            const num = Math.max(0, val);
            perPlat[pid] = (perPlat[pid] || 0) + num;
            sumKnown += num;
            if (num > 0) hasAnyBreakdown = true;
          }
        }
      }
    }

    // Also inspect platform.daily maps if day lacked inline breakdown
    if (sumKnown === 0) {
      for (const [pid, pmeta] of platformMap.entries()) {
        if (pmeta.daily && dateKey in pmeta.daily) {
          const num = Math.max(0, Number(pmeta.daily[dateKey]) || 0);
          perPlat[pid] = num;
          sumKnown += num;
          if (num > 0) hasAnyBreakdown = true;
        }
      }
    }

    const declaredTotal = Math.max(0, Number(d?.total ?? d?.tokens ?? d?.value ?? 0) || 0);
    return {
      date: dateKey,
      shortDate: formatDateShort(dateKey, idx),
      longDate: formatDateLong(dateKey, idx),
      perPlat,
      sumKnown,
      declaredTotal,
    };
  });

  // Decide final series list
  let series;
  if (hasAnyBreakdown) {
    // Check whether any day has meaningful unattributed remainder beyond known platforms
    let hasRemainder = false;
    extractedDays.forEach((day) => {
      const rem = day.declaredTotal - day.sumKnown;
      if (rem > Math.max(100, day.declaredTotal * 0.005)) {
        day.perPlat.other = (day.perPlat.other || 0) + rem;
        hasRemainder = true;
      }
    });
    if (hasRemainder && !platformMap.has('other')) {
      platformMap.set('other', { id: 'other', name: 'Other', color: '#94a3b8', daily: null });
    }
    series = Array.from(platformMap.values());
  } else {
    // Clean single-series fallback when only aggregate daily totals are available
    series = [{ id: 'total', name: 'Total Burn', color: '#22d3ee', daily: null }];
    extractedDays.forEach((day) => {
      day.perPlat = { total: day.declaredTotal };
    });
  }

  // Compute 14-day per-series sums & day totals
  const seriesTotals = {};
  series.forEach((s) => { seriesTotals[s.id] = 0; });

  const days = extractedDays.map((day) => {
    const values = {};
    let total = 0;
    series.forEach((s) => {
      const v = Math.max(0, Number(day.perPlat[s.id]) || 0);
      values[s.id] = v;
      seriesTotals[s.id] += v;
      total += v;
    });
    return {
      date: day.date,
      shortDate: day.shortDate,
      longDate: day.longDate,
      values,
      total,
    };
  });

  const grandTotal = days.reduce((acc, d) => acc + d.total, 0);
  return { days, series, seriesTotals, grandTotal, hasAnyBreakdown };
}

export function renderStackedBurnChart(containerEl, dailyData, platforms) {
  if (!containerEl || typeof document === 'undefined') return;
  ensureStyles();

  const normalized = normalizeBurnData(dailyData, platforms);
  const existing = cleanupExisting(containerEl, 'stacked-burn');

  if (existing) {
    existing.update(normalized);
    return;
  }

  const ac = new AbortController();
  const { signal } = ac;

  const root = document.createElement('div');
  root.className = 'tc-chart-root tc-burn-root';

  const legendEl = document.createElement('div');
  legendEl.className = 'tc-burn-legend';

  const stageEl = document.createElement('div');
  stageEl.className = 'tc-burn-stage';

  const canvas = document.createElement('canvas');
  canvas.className = 'tc-burn-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Stacked daily token burn chart');

  const tooltipEl = document.createElement('div');
  tooltipEl.className = 'tc-burn-tooltip';

  stageEl.appendChild(canvas);
  stageEl.appendChild(tooltipEl);
  root.appendChild(legendEl);
  root.appendChild(stageEl);

  containerEl.innerHTML = '';
  containerEl.appendChild(root);

  const state = {
    type: 'stacked-burn',
    root,
    data: normalized,
    hiddenIds: new Set(),
    hoverIndex: -1,
    highlightPlatformId: null,
    pointerX: 0,
    pointerY: 0,
    width: 0,
    height: 0,
    dpr: 1,
    animProgress: 0,
    animStart: 0,
    animDuration: 420,
    crosshairX: null,
    targetCrosshairX: null,
    rafId: 0,
    layout: null,
    lastDataSig: '',
  };

  function dataSignature(norm) {
    return `${norm.grandTotal}|${norm.days.map((d) => `${d.date}:${d.total}`).join(',')}|${norm.series.map((s) => `${s.id}:${norm.seriesTotals[s.id]}`).join(',')}`;
  }

  function getVisibleSeries() {
    return state.data.series.filter((s) => !state.hiddenIds.has(s.id));
  }

  function getDayVisibleTotal(day, visSeries) {
    let t = 0;
    for (let i = 0; i < visSeries.length; i += 1) {
      t += day.values[visSeries[i].id] || 0;
    }
    return t;
  }

  function getLegendItems() {
    const { series, seriesTotals } = state.data;
    return series.filter((s) => seriesTotals[s.id] > 0 || Boolean(PLATFORM_CANONICAL[s.id]) || series.length <= 5);
  }

  function renderLegend() {
    const { seriesTotals } = state.data;
    const legendItems = getLegendItems();
    const existingPills = Array.from(legendEl.children);
    const sameOrder = existingPills.length === legendItems.length &&
      legendItems.every((s, idx) => existingPills[idx]?.dataset?.pid === s.id);

    if (sameOrder) {
      legendItems.forEach((s, idx) => {
        const btn = existingPills[idx];
        btn.classList.toggle('is-hidden', state.hiddenIds.has(s.id));
        const valEl = btn.querySelector('.tc-burn-pill-val');
        if (valEl) valEl.textContent = fmtTokens(seriesTotals[s.id] || 0);
      });
      return;
    }

    legendEl.innerHTML = '';
    legendItems.forEach((s) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tc-burn-pill${state.hiddenIds.has(s.id) ? ' is-hidden' : ''}`;
      btn.dataset.pid = s.id;
      btn.innerHTML = `
        <span class="tc-burn-dot" style="background:${escHtml(s.color)};box-shadow:0 0 8px ${hexToRgba(s.color, 0.65)}"></span>
        <span class="tc-burn-pill-name">${escHtml(s.name)}</span>
        <span class="tc-burn-pill-val">${escHtml(fmtTokens(seriesTotals[s.id] || 0))}</span>
      `;
      legendEl.appendChild(btn);
    });
  }

  // O(1) delegated legend event listeners (zero listener accumulation across SSE ticks)
  legendEl.addEventListener('click', (ev) => {
    const btn = ev.target instanceof Element ? ev.target.closest('.tc-burn-pill') : null;
    const pid = btn?.dataset?.pid;
    if (!pid) return;
    const legendItems = getLegendItems();
    if (state.hiddenIds.has(pid)) {
      state.hiddenIds.delete(pid);
    } else {
      const visibleCount = legendItems.filter((item) => !state.hiddenIds.has(item.id)).length;
      if (visibleCount <= 1) {
        state.hiddenIds.clear();
      } else {
        state.hiddenIds.add(pid);
      }
    }
    renderLegend();
    startAnimation(240);
    updateTooltip();
  }, { signal });

  legendEl.addEventListener('pointerover', (ev) => {
    const btn = ev.target instanceof Element ? ev.target.closest('.tc-burn-pill') : null;
    const pid = btn?.dataset?.pid;
    const next = pid && !state.hiddenIds.has(pid) ? pid : null;
    if (state.highlightPlatformId !== next) {
      state.highlightPlatformId = next;
      scheduleDraw();
    }
  }, { signal });

  legendEl.addEventListener('pointerleave', () => {
    if (state.highlightPlatformId !== null) {
      state.highlightPlatformId = null;
      scheduleDraw();
    }
  }, { signal });

  function measureCanvas() {
    const rect = stageEl.getBoundingClientRect();
    const w = Math.max(220, Math.floor(rect.width || stageEl.clientWidth || containerEl.clientWidth || 480));
    const h = Math.max(170, Math.floor(rect.height || stageEl.clientHeight || 224));
    const dpr = Math.min(3, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    if (w !== state.width || h !== state.height || dpr !== state.dpr) {
      state.width = w;
      state.height = h;
      state.dpr = dpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
  }

  function startAnimation(duration = 420) {
    state.animProgress = 0;
    state.animStart = performance.now();
    state.animDuration = duration;
    scheduleDraw();
  }

  function scheduleDraw() {
    if (state.rafId) return;
    state.rafId = requestAnimationFrame(tick);
  }

  function tick(now) {
    state.rafId = 0;
    let needsMore = false;

    if (state.animProgress < 1) {
      const elapsed = now - state.animStart;
      const t = Math.min(1, Math.max(0, elapsed / state.animDuration));
      state.animProgress = 1 - Math.pow(1 - t, 3);
      if (t < 1) needsMore = true;
    }

    if (state.targetCrosshairX !== null) {
      if (state.crosshairX === null) {
        state.crosshairX = state.targetCrosshairX;
      } else {
        const diff = state.targetCrosshairX - state.crosshairX;
        if (Math.abs(diff) > 0.35) {
          state.crosshairX += diff * 0.28;
          needsMore = true;
        } else {
          state.crosshairX = state.targetCrosshairX;
        }
      }
    } else {
      state.crosshairX = null;
    }

    draw();
    if (needsMore) {
      state.rafId = requestAnimationFrame(tick);
    }
  }

  function draw() {
    measureCanvas();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width: W, height: H, dpr } = state;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const { days } = state.data;
    const visSeries = getVisibleSeries();
    const dayTotals = days.map((d) => getDayVisibleTotal(d, visSeries));
    const maxVal = dayTotals.length ? Math.max(...dayTotals) : 0;
    const isEmpty = days.length === 0 || maxVal <= 0;

    const scale = niceScale(isEmpty ? 100e6 : maxVal, 4);
    const monoFont = "'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

    ctx.font = `500 10.5px ${monoFont}`;
    const maxLabelW = scale.ticks.reduce((mx, tk) => Math.max(mx, ctx.measureText(fmtAxisTokens(tk)).width), 24);

    const padTop = 16;
    const padBottom = 28;
    const padRight = 12;
    const padLeft = Math.ceil(maxLabelW) + 14;
    const plotW = Math.max(40, W - padLeft - padRight);
    const plotH = Math.max(40, H - padTop - padBottom);
    const baseY = padTop + plotH;

    // 1. Horizontal dotted Y-axis gridlines & labels
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = `500 10.5px ${monoFont}`;

    scale.ticks.forEach((tk, idx) => {
      const ratio = scale.max > 0 ? tk / scale.max : 0;
      const y = Math.round(baseY - ratio * plotH) + 0.5;

      ctx.save();
      ctx.beginPath();
      if (idx === 0) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.13)';
        ctx.setLineDash([2, 4]);
      }
      ctx.lineWidth = 1;
      ctx.moveTo(padLeft, y);
      ctx.lineTo(W - padRight, y);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = idx === 0 ? 'rgba(148, 163, 184, 0.65)' : 'rgba(132, 147, 178, 0.85)';
      ctx.fillText(fmtAxisTokens(tk), padLeft - 8, y);
    });

    if (isEmpty) {
      state.layout = null;
      ctx.save();
      ctx.fillStyle = 'rgba(132, 147, 178, 0.72)';
      ctx.font = `600 11px ${monoFont}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('AWAITING DAILY TOKEN TELEMETRY', padLeft + plotW / 2, padTop + plotH / 2);
      ctx.restore();
      return;
    }

    const n = days.length;
    const slotW = plotW / n;
    const barW = Math.min(36, Math.max(7, Math.floor(slotW * 0.58)));
    const slotCenters = days.map((_, i) => padLeft + slotW * (i + 0.5));

    state.layout = { padLeft, padRight, padTop, padBottom, plotW, plotH, baseY, slotW, barW, slotCenters };

    // 2. Hover column luminous backdrop & vertical precision crosshair
    if (state.hoverIndex >= 0 && state.hoverIndex < n) {
      const cx = state.crosshairX ?? slotCenters[state.hoverIndex];
      const colLeft = cx - Math.max(barW * 0.72, slotW * 0.42);
      const colW = Math.max(barW * 1.44, slotW * 0.84);

      const auraGrad = ctx.createLinearGradient(0, padTop, 0, baseY);
      auraGrad.addColorStop(0, 'rgba(34, 211, 238, 0.08)');
      auraGrad.addColorStop(0.65, 'rgba(34, 211, 238, 0.045)');
      auraGrad.addColorStop(1, 'rgba(34, 211, 238, 0.01)');
      ctx.fillStyle = auraGrad;
      ctx.fillRect(Math.max(padLeft, colLeft), padTop, Math.min(colW, W - padRight - Math.max(padLeft, colLeft)), plotH);

      const lineX = Math.round(cx) + 0.5;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.5)';
      ctx.lineWidth = 1;
      ctx.moveTo(lineX, padTop);
      ctx.lineTo(lineX, baseY);
      ctx.stroke();
      ctx.restore();

      // Top anchor node on crosshair
      ctx.save();
      ctx.beginPath();
      ctx.arc(lineX, padTop + 2, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#22d3ee';
      ctx.fill();
      ctx.restore();
    }

    // 3. Stacked Bars
    const anim = state.animProgress;
    const segGap = 1.5;

    for (let i = 0; i < n; i += 1) {
      const day = days[i];
      const cx = slotCenters[i];
      const barX = Math.round(cx - barW / 2);
      const isHoveredDay = state.hoverIndex === i;
      const dayDim = state.hoverIndex >= 0 && !isHoveredDay ? 0.44 : 1;

      // Gather non-zero segments for this day
      const segs = [];
      for (let sIdx = 0; sIdx < visSeries.length; sIdx += 1) {
        const s = visSeries[sIdx];
        const v = day.values[s.id] || 0;
        if (v > 0) segs.push({ series: s, val: v });
      }
      if (!segs.length) continue;

      // Compute height budget strictly inside [padTop, baseY] so tiny slices never push above grid top
      const daySum = segs.reduce((acc, item) => acc + item.val, 0);
      const targetStackH = Math.min(plotH, Math.max(segs.length === 1 ? 2.5 : segs.length * 2, (daySum / scale.max) * plotH * anim));
      const totalGap = segs.length > 1 ? Math.min((segs.length - 1) * segGap, targetStackH * 0.25) : 0;
      const effGap = segs.length > 1 ? totalGap / (segs.length - 1) : 0;
      const availH = Math.max(1.5, targetStackH - totalGap);
      const minSegH = Math.min(1.8, availH / segs.length);
      const rawHeights = segs.map((item) => Math.max(minSegH, (item.val / daySum) * availH));
      const rawSum = rawHeights.reduce((a, b) => a + b, 0);
      const hScale = rawSum > 0 ? availH / rawSum : 1;

      let cursorY = baseY;
      for (let k = 0; k < segs.length; k += 1) {
        const { series: s } = segs[k];
        const isTop = k === segs.length - 1;
        const drawH = Math.max(1.2, rawHeights[k] * hScale);
        const topY = Math.max(padTop, cursorY - drawH);
        const clampedH = Math.max(1, cursorY - topY);
        const radius = isTop ? Math.min(4.5, barW * 0.28, clampedH * 0.65) : 0;

        let alpha = dayDim;
        if (state.highlightPlatformId && state.highlightPlatformId !== s.id) {
          alpha *= 0.2;
        }

        ctx.save();
        ctx.globalAlpha = alpha;

        // Subtle outer glow on topmost segment of hovered day
        if (isHoveredDay && isTop) {
          ctx.shadowColor = hexToRgba(s.color, 0.55);
          ctx.shadowBlur = 12;
          ctx.shadowOffsetY = -1;
        }

        const grad = ctx.createLinearGradient(0, topY, 0, cursorY);
        grad.addColorStop(0, hexToRgba(s.color, isHoveredDay ? 0.98 : 0.92));
        grad.addColorStop(0.55, hexToRgba(s.color, isHoveredDay ? 0.84 : 0.72));
        grad.addColorStop(1, hexToRgba(s.color, isHoveredDay ? 0.62 : 0.48));

        drawTopRoundedRect(ctx, barX, topY, barW, clampedH, radius);
        ctx.fillStyle = grad;
        ctx.fill();

        // Crisp luminous top specular highlight (subtle top-glow edge)
        ctx.shadowBlur = 0;
        if (clampedH >= 3) {
          ctx.save();
          drawTopRoundedRect(ctx, barX, topY, barW, clampedH, radius);
          ctx.clip();
          const rimGrad = ctx.createLinearGradient(0, topY, 0, topY + Math.min(6, clampedH));
          rimGrad.addColorStop(0, lightenColor(s.color, isHoveredDay ? 0.52 : 0.36));
          rimGrad.addColorStop(1, hexToRgba(s.color, 0));
          ctx.fillStyle = rimGrad;
          ctx.fillRect(barX, topY, barW, Math.min(4, clampedH));
          ctx.restore();
        }

        ctx.restore();
        cursorY = topY - effGap;
      }
    }

    // 4. Clean X-axis Date Labels (anti-collision stride + highlight hovered date)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const minLabelSpacing = 54;
    const stride = Math.max(1, Math.ceil(minLabelSpacing / Math.max(1, slotW)));

    for (let i = 0; i < n; i += 1) {
      const isHovered = i === state.hoverIndex;
      const isEdge = i === 0 || i === n - 1;
      const isRegularTick = i % stride === 0;
      const tooCloseToLast = i !== n - 1 && (n - 1 - i) * slotW < minLabelSpacing * 0.75;
      const showLabel = isHovered || (isEdge && !isHovered) || (isRegularTick && !tooCloseToLast);
      if (!showLabel) continue;

      // Avoid drawing a regular label right on top of the hovered label
      if (!isHovered && state.hoverIndex >= 0 && Math.abs(i - state.hoverIndex) * slotW < minLabelSpacing * 0.72) {
        continue;
      }

      const cx = slotCenters[i];
      ctx.font = isHovered ? `700 10.5px ${monoFont}` : `500 10px ${monoFont}`;
      ctx.fillStyle = isHovered ? '#eef3ff' : 'rgba(132, 147, 178, 0.85)';

      // Clamp edge labels so first/last never clip past canvas edges
      const txt = days[i].shortDate;
      const tw = ctx.measureText(txt).width;
      const clampedX = Math.max(padLeft + tw / 2, Math.min(W - padRight - tw / 2, cx));
      ctx.fillText(txt, clampedX, baseY + 8);
    }
  }

  function updateTooltip() {
    const idx = state.hoverIndex;
    const { days } = state.data;
    if (idx < 0 || idx >= days.length || !state.layout) {
      tooltipEl.classList.remove('is-visible');
      return;
    }

    const day = days[idx];
    const visSeries = getVisibleSeries();
    const total = getDayVisibleTotal(day, visSeries);

    const rows = visSeries
      .map((s) => ({ series: s, val: day.values[s.id] || 0 }))
      .filter((r) => r.val > 0)
      .sort((a, b) => b.val - a.val);

    const rowsHtml = rows.length
      ? rows.map(({ series: s, val }) => {
        const pct = total > 0 ? (val / total) * 100 : 0;
        return `
          <div class="tc-tt-row">
            <span class="tc-burn-dot" style="background:${escHtml(s.color)};box-shadow:0 0 7px ${hexToRgba(s.color, 0.7)}"></span>
            <span class="tc-tt-name">${escHtml(s.name)}</span>
            <span class="tc-tt-val">${escHtml(fmtTokens(val))}</span>
            <span class="tc-tt-pct">${pct.toFixed(0)}%</span>
          </div>
        `;
      }).join('')
      : '<div style="color:#8493b2;padding:2px 0;">No token activity</div>';

    tooltipEl.innerHTML = `
      <div class="tc-tt-head">
        <span class="tc-tt-date">${escHtml(day.longDate)}</span>
        <span class="tc-tt-tag">${rows.length > 1 ? `${rows.length} sources` : 'Daily'}</span>
      </div>
      <div class="tc-tt-rows">${rowsHtml}</div>
      <div class="tc-tt-foot">
        <span class="tc-tt-foot-lbl">Total Burn</span>
        <span class="tc-tt-foot-val">${escHtml(fmtTokens(total))}</span>
      </div>
    `;

    // Position tooltip cleanly inside stageEl without ever overflowing
    const stageW = state.width || stageEl.clientWidth;
    const stageH = state.height || stageEl.clientHeight;
    const ttW = tooltipEl.offsetWidth || 204;
    const ttH = tooltipEl.offsetHeight || 110;
    const anchorX = state.layout.slotCenters[idx];

    let tx = anchorX + 14;
    if (tx + ttW > stageW - 8) {
      tx = anchorX - ttW - 14;
    }
    tx = Math.max(8, Math.min(stageW - ttW - 8, tx));

    let ty = Math.max(8, Math.min(stageH - ttH - 8, (state.pointerY || stageH * 0.25) - ttH * 0.45));

    tooltipEl.style.setProperty('--tx', `${Math.round(tx)}px`);
    tooltipEl.style.setProperty('--ty', `${Math.round(ty)}px`);
    tooltipEl.classList.add('is-visible');
  }

  function handlePointer(ev) {
    if (!state.layout || !state.data.days.length) return;
    const rect = canvas.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    state.pointerX = x;
    state.pointerY = y;

    const { padLeft, plotW, slotW, slotCenters } = state.layout;
    if (x < padLeft - 8 || x > padLeft + plotW + 8) {
      if (state.hoverIndex !== -1) {
        state.hoverIndex = -1;
        state.targetCrosshairX = null;
        updateTooltip();
        scheduleDraw();
      }
      return;
    }

    const idx = Math.max(0, Math.min(state.data.days.length - 1, Math.floor((x - padLeft) / slotW)));
    state.hoverIndex = idx;
    state.targetCrosshairX = slotCenters[idx];
    updateTooltip();
    scheduleDraw();
  }

  canvas.addEventListener('pointermove', handlePointer, { signal });
  canvas.addEventListener('pointerdown', handlePointer, { signal });
  canvas.addEventListener('pointerleave', () => {
    state.hoverIndex = -1;
    state.targetCrosshairX = null;
    updateTooltip();
    scheduleDraw();
  }, { signal });

  let ro = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => {
      scheduleDraw();
      if (state.hoverIndex >= 0) updateTooltip();
    });
    ro.observe(stageEl);
  }

  state.update = (nextNorm) => {
    const sig = dataSignature(nextNorm);
    const firstOrChanged = sig !== state.lastDataSig;
    state.data = nextNorm;
    state.lastDataSig = sig;
    if (!firstOrChanged) return;
    if (state.hoverIndex >= nextNorm.days.length) {
      state.hoverIndex = -1;
      state.targetCrosshairX = null;
    }
    renderLegend();
    // Smooth in-place redraw on live SSE updates (no jarring re-zero animation)
    state.animProgress = 1;
    scheduleDraw();
    if (state.hoverIndex >= 0) updateTooltip();
  };

  state.destroy = () => {
    ac.abort();
    if (ro) ro.disconnect();
    if (state.rafId) cancelAnimationFrame(state.rafId);
  };

  INSTANCE_MAP.set(containerEl, state);

  state.lastDataSig = dataSignature(normalized);
  renderLegend();
  startAnimation(440);
}

/* ============================================================================
 * 2. ANIMATED SVG SEGMENTED DONUT CHART (viewBox="0 0 220 220")
 * ========================================================================== */

function normalizeSlices(slicesInput) {
  const raw = Array.isArray(slicesInput) ? slicesInput : [];
  const list = raw.map((item, idx) => {
    const id = String(item?.id ?? item?.key ?? item?.name ?? item?.label ?? `slice-${idx}`).toLowerCase().trim();
    const label = String(item?.label ?? item?.name ?? getNameForPlatform(id)).trim();
    const value = Math.max(0, Number(item?.value ?? item?.tokens ?? item?.amount ?? 0) || 0);
    const color = getColorForPlatform(id, item?.color, idx);
    const logo = item?.logo || item?.icon || '';
    const sublabel = item?.sublabel || item?.meta || '';
    return { id, label, value, color, logo, sublabel };
  });

  const total = list.reduce((sum, s) => sum + s.value, 0);
  return {
    total,
    slices: list.map((s) => ({
      ...s,
      pct: total > 0 ? (s.value / total) * 100 : 0,
    })),
  };
}

function computeDonutArcs(activeSlices, total, radius) {
  const C = 2 * Math.PI * radius;
  const n = activeSlices.length;
  if (n === 0 || total <= 0) return { arcs: [], strokeWidth: 16, linecap: 'round', circumference: C };

  if (n === 1) {
    return {
      circumference: C,
      strokeWidth: 16,
      linecap: 'butt',
      arcs: [{ slice: activeSlices[0], dash: C, offset: 0 }],
    };
  }

  let strokeWidth = n <= 8 ? 16 : Math.max(10, 16 - (n - 8) * 0.9);
  let gap = n <= 7 ? 6.5 : 4;
  let linecap = 'round';
  let capPad = strokeWidth + gap;
  let minSlot = capPad + 1.8;

  // If too many tiny slices for round caps, gracefully switch to butt caps with crisp gap
  if (n * minSlot > C * 0.88) {
    linecap = 'butt';
    gap = 2.5;
    capPad = gap;
    minSlot = gap + 2;
  }

  // Water-filling slot allocation guarantees exact uniform gaps and zero overlap
  const locked = new Array(n).fill(false);
  const slots = new Array(n).fill(0);

  for (let pass = 0; pass < n; pass += 1) {
    let lockedSpace = 0;
    let unlockedVal = 0;
    for (let i = 0; i < n; i += 1) {
      if (locked[i]) lockedSpace += minSlot;
      else unlockedVal += activeSlices[i].value;
    }
    const remC = Math.max(0, C - lockedSpace);
    let newlyLocked = false;
    for (let i = 0; i < n; i += 1) {
      if (locked[i]) {
        slots[i] = minSlot;
      } else {
        const share = unlockedVal > 0 ? (activeSlices[i].value / unlockedVal) * remC : remC / n;
        if (share < minSlot) {
          locked[i] = true;
          slots[i] = minSlot;
          newlyLocked = true;
        } else {
          slots[i] = share;
        }
      }
    }
    if (!newlyLocked) break;
  }

  let cursor = 0;
  const arcs = activeSlices.map((slice, i) => {
    const slot = slots[i];
    const dash = Math.max(1.5, slot - capPad);
    const startDist = cursor + capPad / 2;
    cursor += slot;
    return {
      slice,
      dash,
      offset: -startDist,
    };
  });

  return { arcs, strokeWidth, linecap, circumference: C };
}

function centerValFontSize(text) {
  const len = String(text || '').length;
  if (len <= 6) return 26;
  if (len <= 8) return 22;
  if (len <= 10) return 18.5;
  return 15.5;
}

function truncateText(text, maxLen = 16) {
  const s = String(text || '');
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

export function renderDonutChart(containerEl, slices, opts = {}) {
  if (!containerEl || typeof document === 'undefined') return;
  ensureStyles();

  const {
    centerLabel = 'TOTAL',
    centerValue,
    formatVal = fmtTokens,
  } = opts || {};

  const norm = normalizeSlices(slices);
  const existing = cleanupExisting(containerEl, 'donut');

  if (existing) {
    existing.update(norm, { centerLabel, centerValue, formatVal });
    return;
  }

  const uid = nextUid('tc-donut');
  const ac = new AbortController();
  const { signal } = ac;

  const root = document.createElement('div');
  root.className = 'tc-chart-root tc-donut-root';

  const stage = document.createElement('div');
  stage.className = 'tc-donut-stage';

  const svg = createSvgEl('svg', {
    class: 'tc-donut-svg',
    viewBox: '0 0 220 220',
    role: 'img',
    'aria-label': centerLabel || 'Distribution donut chart',
  });

  const defs = createSvgEl('defs');
  const glowFilter = createSvgEl('filter', {
    id: `${uid}-glow`,
    x: '-35%',
    y: '-35%',
    width: '170%',
    height: '170%',
  });
  glowFilter.appendChild(createSvgEl('feGaussianBlur', { stdDeviation: '3.6', result: 'blur' }));
  const merge = createSvgEl('feMerge');
  merge.appendChild(createSvgEl('feMergeNode', { in: 'blur' }));
  merge.appendChild(createSvgEl('feMergeNode', { in: 'SourceGraphic' }));
  glowFilter.appendChild(merge);
  defs.appendChild(glowFilter);
  svg.appendChild(defs);

  // Outer track & subtle inner precision ring
  const trackRing = createSvgEl('circle', {
    cx: 110, cy: 110, r: 82,
    fill: 'none',
    stroke: 'rgba(255, 255, 255, 0.048)',
    'stroke-width': 16,
  });
  const innerTickRing = createSvgEl('circle', {
    cx: 110, cy: 110, r: 64,
    fill: 'none',
    stroke: 'rgba(148, 163, 184, 0.14)',
    'stroke-width': 1,
    'stroke-dasharray': '1.5 6.5',
  });

  const arcsGroup = createSvgEl('g', { transform: 'rotate(-90 110 110)' });

  const centerGroup = createSvgEl('g', { 'text-anchor': 'middle' });
  const centerLblEl = createSvgEl('text', { class: 'tc-donut-center-label', x: 110, y: 90 });
  const centerValEl = createSvgEl('text', { class: 'tc-donut-center-val', x: 110, y: 117 });
  const centerSubEl = createSvgEl('text', { class: 'tc-donut-center-sub', x: 110, y: 136 });
  centerGroup.appendChild(centerLblEl);
  centerGroup.appendChild(centerValEl);
  centerGroup.appendChild(centerSubEl);

  svg.appendChild(trackRing);
  svg.appendChild(innerTickRing);
  svg.appendChild(arcsGroup);
  svg.appendChild(centerGroup);

  stage.appendChild(svg);

  const legendEl = document.createElement('div');
  legendEl.className = 'tc-donut-legend';

  root.appendChild(stage);
  root.appendChild(legendEl);

  containerEl.innerHTML = '';
  containerEl.appendChild(root);

  const state = {
    type: 'donut',
    root,
    data: norm,
    opts: { centerLabel, centerValue, formatVal },
    hoveredId: null,
    arcEls: new Map(),
    rowEls: new Map(),
    lastSig: '',
    rafId: 0,
  };

  function donutSig(nData, o) {
    const fmt = typeof o.formatVal === 'function' ? o.formatVal : fmtTokens;
    let fmtTag = '';
    try { fmtTag = String(fmt(1234.5)); } catch (_) { fmtTag = ''; }
    const base = `${nData.total}|${o.centerLabel}|${o.centerValue ?? ''}|${fmtTag}`;
    return `${base}|${nData.slices.map((s) => `${s.id}:${s.label}:${s.value}:${s.color}:${s.logo}:${s.sublabel}`).join(';')}`;
  }

  function updateCenterReadout() {
    const { data, opts: o, hoveredId } = state;
    const fmt = typeof o.formatVal === 'function' ? o.formatVal : fmtTokens;
    const active = hoveredId ? data.slices.find((s) => s.id === hoveredId) : null;

    if (active) {
      const valStr = fmt(active.value);
      centerLblEl.textContent = truncateText(active.label, 15);
      centerLblEl.style.fill = active.color;
      centerValEl.textContent = valStr;
      centerValEl.setAttribute('font-size', String(centerValFontSize(valStr)));
      centerSubEl.textContent = active.sublabel
        ? `${active.pct.toFixed(1)}% · ${truncateText(active.sublabel, 10)}`
        : `${active.pct.toFixed(1)}% share`;
      centerSubEl.style.fill = '#cbd5e1';
    } else {
      const valStr = o.centerValue !== undefined && o.centerValue !== null && o.centerValue !== ''
        ? String(o.centerValue)
        : fmt(data.total);
      centerLblEl.textContent = truncateText(o.centerLabel || 'TOTAL', 16);
      centerLblEl.style.fill = '';
      centerValEl.textContent = data.total > 0 || o.centerValue ? valStr : '0';
      centerValEl.setAttribute('font-size', String(centerValFontSize(valStr)));
      const activeCount = data.slices.filter((s) => s.value > 0).length;
      centerSubEl.textContent = data.total > 0
        ? `${activeCount} active ${activeCount === 1 ? 'source' : 'sources'}`
        : 'NO DATA';
      centerSubEl.style.fill = '';
    }
  }

  function applyHoverState(targetId) {
    state.hoveredId = targetId;
    const hasHover = targetId !== null;
    const baseSW = state.baseStrokeWidth || 16;

    for (const [id, circle] of state.arcEls.entries()) {
      const isHit = id === targetId;
      circle.classList.toggle('is-hovered', isHit);
      circle.classList.toggle('is-dimmed', hasHover && !isHit);
      circle.setAttribute('stroke-width', String(isHit ? baseSW + 4 : baseSW));
      circle.setAttribute('filter', isHit ? `url(#${uid}-glow)` : '');
    }

    for (const [id, row] of state.rowEls.entries()) {
      const isHit = id === targetId;
      row.classList.toggle('is-hovered', isHit);
      row.classList.toggle('is-dimmed', hasHover && !isHit);
    }

    updateCenterReadout();
  }

  function renderSlicesAndLegend(animateEntry) {
    const { data, opts: o } = state;
    const fmt = typeof o.formatVal === 'function' ? o.formatVal : fmtTokens;
    const activeSlices = data.slices.filter((s) => s.value > 0);
    const { arcs, strokeWidth, linecap, circumference } = computeDonutArcs(activeSlices, data.total, 82);
    state.baseStrokeWidth = strokeWidth;
    trackRing.setAttribute('stroke-width', String(strokeWidth));

    // Reconcile SVG arc circles in place so live SSE updates animate smoothly
    const nextIds = new Set(arcs.map((a) => a.slice.id));
    for (const [id, el] of state.arcEls.entries()) {
      if (!nextIds.has(id)) {
        el.remove();
        state.arcEls.delete(id);
      }
    }

    const pendingTargets = [];

    arcs.forEach(({ slice, dash, offset }) => {
      let circle = state.arcEls.get(slice.id);
      const isNew = !circle;
      if (isNew) {
        circle = createSvgEl('circle', {
          class: 'tc-donut-slice',
          'data-slice-id': slice.id,
          cx: 110,
          cy: 110,
          r: 82,
          fill: 'none',
          stroke: slice.color,
          'stroke-width': strokeWidth,
          'stroke-linecap': linecap,
          'stroke-dasharray': animateEntry ? `0 ${circumference.toFixed(2)}` : `${dash.toFixed(2)} ${(circumference - dash).toFixed(2)}`,
          'stroke-dashoffset': offset.toFixed(2),
        });
        arcsGroup.appendChild(circle);
        state.arcEls.set(slice.id, circle);
      } else {
        circle.setAttribute('stroke', slice.color);
        circle.setAttribute('stroke-linecap', linecap);
        if (state.hoveredId !== slice.id) {
          circle.setAttribute('stroke-width', String(strokeWidth));
        }
      }

      pendingTargets.push({
        circle,
        dashArray: `${dash.toFixed(2)} ${(circumference - dash).toFixed(2)}`,
        dashOffset: offset.toFixed(2),
        isNew,
      });
    });

    if (animateEntry && pendingTargets.length) {
      if (state.rafId) cancelAnimationFrame(state.rafId);
      state.rafId = requestAnimationFrame(() => {
        state.rafId = requestAnimationFrame(() => {
          state.rafId = 0;
          pendingTargets.forEach(({ circle, dashArray, dashOffset }) => {
            circle.setAttribute('stroke-dasharray', dashArray);
            circle.setAttribute('stroke-dashoffset', dashOffset);
          });
        });
      });
    } else {
      pendingTargets.forEach(({ circle, dashArray, dashOffset }) => {
        circle.setAttribute('stroke-dasharray', dashArray);
        circle.setAttribute('stroke-dashoffset', dashOffset);
      });
    }

    // Reconcile compact crisp legend rows in place (preserves hover seamlessly during 1.5s SSE ticks)
    const existingRows = Array.from(legendEl.children);
    const sameRows = data.slices.length > 0 &&
      existingRows.length === data.slices.length &&
      data.slices.every((slice, idx) => (
        existingRows[idx]?.dataset?.sliceId === slice.id &&
        (existingRows[idx]?.dataset?.logo || '') === (slice.logo || '')
      ));

    if (!data.slices.length) {
      legendEl.innerHTML = '<div style="font-family:var(--tc-mono);font-size:11px;color:var(--tc-muted);text-align:center;padding:8px 0;">No breakdown data</div>';
      state.rowEls.clear();
    } else if (sameRows) {
      data.slices.forEach((slice, idx) => {
        const row = existingRows[idx];
        row.classList.toggle('is-zero', slice.value <= 0);
        row.dataset.interactive = slice.value > 0 ? '1' : '0';
        const nameEl = row.querySelector('.tc-donut-name');
        const valEl = row.querySelector('.tc-donut-val');
        const pctEl = row.querySelector('.tc-donut-pct');
        if (nameEl) nameEl.textContent = slice.label;
        if (valEl) valEl.textContent = fmt(slice.value);
        if (pctEl) {
          pctEl.textContent = `${slice.pct.toFixed(1)}%`;
          pctEl.style.color = slice.value > 0 ? slice.color : '';
          pctEl.style.background = slice.value > 0 ? hexToRgba(slice.color, 0.11) : '';
        }
        state.rowEls.set(slice.id, row);
      });
    } else {
      legendEl.innerHTML = '';
      state.rowEls.clear();
      data.slices.forEach((slice) => {
        const row = document.createElement('div');
        row.className = `tc-donut-row${slice.value <= 0 ? ' is-zero' : ''}`;
        row.dataset.sliceId = slice.id;
        row.dataset.logo = slice.logo || '';
        row.dataset.interactive = slice.value > 0 ? '1' : '0';

        const swatch = document.createElement('span');
        swatch.className = 'tc-donut-swatch';

        const dotFallback = () => {
          swatch.innerHTML = `<span class="tc-donut-dot" style="background:${escHtml(slice.color)};box-shadow:0 0 8px ${hexToRgba(slice.color, 0.7)}"></span>`;
        };

        if (slice.logo) {
          const img = document.createElement('img');
          img.src = slice.logo;
          img.alt = slice.label;
          img.onerror = dotFallback;
          swatch.appendChild(img);
        } else {
          dotFallback();
        }

        const nameEl = document.createElement('span');
        nameEl.className = 'tc-donut-name';
        nameEl.textContent = slice.label;

        const valEl = document.createElement('span');
        valEl.className = 'tc-donut-val';
        valEl.textContent = fmt(slice.value);

        const pctEl = document.createElement('span');
        pctEl.className = 'tc-donut-pct';
        pctEl.textContent = `${slice.pct.toFixed(1)}%`;
        if (slice.value > 0) {
          pctEl.style.color = slice.color;
          pctEl.style.background = hexToRgba(slice.color, 0.11);
        }

        row.appendChild(swatch);
        row.appendChild(nameEl);
        row.appendChild(valEl);
        row.appendChild(pctEl);

        legendEl.appendChild(row);
        state.rowEls.set(slice.id, row);
      });
    }

    if (state.hoveredId && !nextIds.has(state.hoveredId)) {
      state.hoveredId = null;
    }
    applyHoverState(state.hoveredId);
  }

  // O(1) delegated pointer handlers on SVG ring & legend (zero listener leaks on SSE updates)
  arcsGroup.addEventListener('pointerover', (ev) => {
    const el = ev.target instanceof Element ? ev.target.closest('.tc-donut-slice') : null;
    const id = el?.getAttribute('data-slice-id');
    if (id && id !== state.hoveredId) applyHoverState(id);
  }, { signal });

  arcsGroup.addEventListener('pointerleave', () => {
    if (state.hoveredId !== null) applyHoverState(null);
  }, { signal });

  arcsGroup.addEventListener('click', (ev) => {
    const el = ev.target instanceof Element ? ev.target.closest('.tc-donut-slice') : null;
    const id = el?.getAttribute('data-slice-id');
    if (id) applyHoverState(state.hoveredId === id ? null : id);
  }, { signal });

  legendEl.addEventListener('pointerover', (ev) => {
    const row = ev.target instanceof Element ? ev.target.closest('.tc-donut-row') : null;
    if (!row || row.dataset.interactive !== '1') return;
    const id = row.dataset.sliceId;
    if (id && id !== state.hoveredId) applyHoverState(id);
  }, { signal });

  legendEl.addEventListener('pointerleave', () => {
    if (state.hoveredId !== null) applyHoverState(null);
  }, { signal });

  legendEl.addEventListener('click', (ev) => {
    const row = ev.target instanceof Element ? ev.target.closest('.tc-donut-row') : null;
    if (!row || row.dataset.interactive !== '1') return;
    const id = row.dataset.sliceId;
    if (id) applyHoverState(state.hoveredId === id ? null : id);
  }, { signal });

  function updateLayoutMode() {
    const w = containerEl.clientWidth || root.clientWidth || 420;
    root.classList.toggle('is-stacked', w < 385);
  }

  let ro = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(updateLayoutMode);
    ro.observe(containerEl);
  }
  updateLayoutMode();

  state.update = (nextNorm, nextOpts) => {
    const sig = donutSig(nextNorm, nextOpts);
    if (sig === state.lastSig) return;
    state.data = nextNorm;
    state.opts = nextOpts;
    state.lastSig = sig;
    renderSlicesAndLegend(false);
  };

  state.destroy = () => {
    ac.abort();
    if (ro) ro.disconnect();
    if (state.rafId) cancelAnimationFrame(state.rafId);
  };

  INSTANCE_MAP.set(containerEl, state);

  state.lastSig = donutSig(norm, state.opts);
  renderSlicesAndLegend(true);
}

/* ============================================================================
 * 3. PRECISION 270-DEGREE CACHE EFFICIENCY TELEMETRY ARC GAUGE
 * ========================================================================== */

function normalizeGaugeInput(input = {}) {
  const rawPct = Number(input?.cacheHitPct ?? input?.cache_hit_pct ?? 0);
  const pct = Number.isFinite(rawPct) ? Math.max(0, Math.min(100, rawPct)) : 0;
  const saved = Math.max(0, Number(input?.cacheSavedUsd ?? input?.cache_saved_usd ?? 0) || 0);
  const apiCostRaw = input?.apiCostUsd ?? input?.api_cost_usd;
  const hasApiCost = apiCostRaw !== undefined && apiCostRaw !== null && Number.isFinite(Number(apiCostRaw));
  const apiCost = hasApiCost ? Math.max(0, Number(apiCostRaw)) : 0;

  const rawUncached = input?.uncachedUsd ?? input?.uncached_usd;
  const uncached = (rawUncached !== undefined && rawUncached !== null && Number.isFinite(Number(rawUncached)) && Number(rawUncached) > 0)
    ? Number(rawUncached)
    : (saved + apiCost);

  const reductionPct = uncached > 0 ? Math.max(0, Math.min(99.9, (saved / uncached) * 100)) : 0;
  return { pct, saved, uncached, apiCost, hasApiCost, reductionPct };
}

function gaugeStatusBadge(pct, uncached) {
  if (pct <= 0 && uncached <= 0) return { text: 'NO TELEMETRY', color: '#8493b2', bg: 'rgba(132,147,178,0.12)' };
  if (pct >= 80) return { text: 'OPTIMAL CACHE', color: '#34d399', bg: 'rgba(52,211,153,0.14)' };
  if (pct >= 55) return { text: 'HEALTHY HIT', color: '#22d3ee', bg: 'rgba(34,211,238,0.14)' };
  if (pct >= 25) return { text: 'WARMING UP', color: '#fbbf24', bg: 'rgba(251,191,36,0.14)' };
  return { text: 'LOW CACHE', color: '#fb7185', bg: 'rgba(251,113,133,0.14)' };
}

export function renderCacheGauge(containerEl, data = {}) {
  if (!containerEl || typeof document === 'undefined') return;
  ensureStyles();

  const norm = normalizeGaugeInput(data);
  const existing = cleanupExisting(containerEl, 'cache-gauge');

  if (existing) {
    existing.update(norm);
    return;
  }

  const uid = nextUid('tc-gauge');
  const CX = 130;
  const CY = 118;
  const R = 84;
  const START_DEG = 135;
  const SWEEP_DEG = 270;
  const END_DEG = START_DEG + SWEEP_DEG;
  const TICK_COUNT = 36; // 37 ticks total (0..36), major every 9 (25%)

  const root = document.createElement('div');
  root.className = 'tc-chart-root tc-gauge-root';

  const stage = document.createElement('div');
  stage.className = 'tc-gauge-stage';

  const svg = createSvgEl('svg', {
    class: 'tc-gauge-svg',
    viewBox: '0 0 260 206',
    role: 'img',
    'aria-label': `Cache hit rate ${norm.pct.toFixed(1)}%`,
  });

  const defs = createSvgEl('defs');

  // Cyan -> Teal -> Emerald arc gradient
  const arcGrad = createSvgEl('linearGradient', {
    id: `${uid}-arc`,
    x1: '12%', y1: '85%', x2: '88%', y2: '15%',
  });
  arcGrad.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#22d3ee' }));
  arcGrad.appendChild(createSvgEl('stop', { offset: '52%', 'stop-color': '#2dd4bf' }));
  arcGrad.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#34d399' }));
  defs.appendChild(arcGrad);

  // Soft bloom filter for active arc aura & endpoint beacon
  const arcGlow = createSvgEl('filter', {
    id: `${uid}-glow`,
    x: '-35%', y: '-35%', width: '170%', height: '170%',
  });
  arcGlow.appendChild(createSvgEl('feGaussianBlur', { stdDeviation: '4.5', result: 'b' }));
  const gm = createSvgEl('feMerge');
  gm.appendChild(createSvgEl('feMergeNode', { in: 'b' }));
  gm.appendChild(createSvgEl('feMergeNode', { in: 'SourceGraphic' }));
  arcGlow.appendChild(gm);
  defs.appendChild(arcGlow);

  svg.appendChild(defs);

  // Precision outer calibration ticks
  const ticksGroup = createSvgEl('g');
  const tickEls = [];
  for (let i = 0; i <= TICK_COUNT; i += 1) {
    const frac = i / TICK_COUNT;
    const deg = START_DEG + frac * SWEEP_DEG;
    const isMajor = i % 9 === 0;
    const rIn = R + 12;
    const rOut = R + (isMajor ? 18.5 : 15.5);
    const p1 = polarToCartesian(CX, CY, rIn, deg);
    const p2 = polarToCartesian(CX, CY, rOut, deg);
    const line = createSvgEl('line', {
      x1: p1.x.toFixed(2),
      y1: p1.y.toFixed(2),
      x2: p2.x.toFixed(2),
      y2: p2.y.toFixed(2),
      stroke: 'rgba(148, 163, 184, 0.2)',
      'stroke-width': isMajor ? '1.6' : '1',
      'stroke-linecap': 'round',
    });
    ticksGroup.appendChild(line);
    tickEls.push({ el: line, frac, isMajor });
  }
  svg.appendChild(ticksGroup);

  // Subtle 0% and 100% endpoint scale markers
  const pZero = polarToCartesian(CX, CY, R + 21, START_DEG + 4);
  const pFull = polarToCartesian(CX, CY, R + 21, END_DEG - 4);
  const lbl0 = createSvgEl('text', {
    class: 'tc-gauge-scale-lbl',
    x: (pZero.x - 4).toFixed(1),
    y: (pZero.y + 10).toFixed(1),
    'text-anchor': 'middle',
  });
  lbl0.textContent = '0%';
  const lbl100 = createSvgEl('text', {
    class: 'tc-gauge-scale-lbl',
    x: (pFull.x + 2).toFixed(1),
    y: (pFull.y + 10).toFixed(1),
    'text-anchor': 'middle',
  });
  lbl100.textContent = '100%';
  svg.appendChild(lbl0);
  svg.appendChild(lbl100);

  // Background track arc
  const trackPath = createSvgEl('path', {
    d: describeArc(CX, CY, R, START_DEG, END_DEG),
    fill: 'none',
    stroke: 'rgba(255, 255, 255, 0.068)',
    'stroke-width': 13,
    'stroke-linecap': 'round',
  });
  svg.appendChild(trackPath);

  // Under-glow arc + crisp foreground value arc
  const glowPath = createSvgEl('path', {
    d: '',
    fill: 'none',
    stroke: `url(#${uid}-arc)`,
    'stroke-width': 15,
    'stroke-linecap': 'round',
    opacity: '0.28',
    filter: `url(#${uid}-glow)`,
  });
  const valuePath = createSvgEl('path', {
    d: '',
    fill: 'none',
    stroke: `url(#${uid}-arc)`,
    'stroke-width': 13,
    'stroke-linecap': 'round',
  });
  svg.appendChild(glowPath);
  svg.appendChild(valuePath);

  // Glowing endpoint beacon dot
  const beaconGroup = createSvgEl('g', { opacity: '0' });
  const beaconHalo = createSvgEl('circle', {
    r: 10.5,
    fill: 'rgba(52, 211, 153, 0.24)',
    filter: `url(#${uid}-glow)`,
  });
  const beaconRing = createSvgEl('circle', {
    r: 6.2,
    fill: '#0b111e',
    stroke: '#34d399',
    'stroke-width': 2.2,
  });
  const beaconCore = createSvgEl('circle', {
    r: 2.8,
    fill: '#ffffff',
  });
  beaconGroup.appendChild(beaconHalo);
  beaconGroup.appendChild(beaconRing);
  beaconGroup.appendChild(beaconCore);
  svg.appendChild(beaconGroup);

  // Center telemetry typography
  const kickerEl = createSvgEl('text', {
    class: 'tc-gauge-kicker',
    x: CX,
    y: CY - 26,
    'text-anchor': 'middle',
  });
  kickerEl.textContent = 'CACHE HIT RATE';

  const valTextEl = createSvgEl('text', {
    class: 'tc-gauge-val',
    x: CX,
    y: CY + 14,
    'text-anchor': 'middle',
  });
  const valNumSpan = createSvgEl('tspan');
  const valPctSpan = createSvgEl('tspan', { class: 'tc-gauge-pct-unit', dx: '2' });
  valPctSpan.textContent = '%';
  valTextEl.appendChild(valNumSpan);
  valTextEl.appendChild(valPctSpan);

  // Status pill tucked in lower arc opening
  const badgeRect = createSvgEl('rect', {
    x: CX - 56,
    y: CY + 34,
    width: 112,
    height: 20,
    rx: 10,
    fill: 'rgba(52, 211, 153, 0.14)',
  });
  const badgeText = createSvgEl('text', {
    class: 'tc-gauge-status',
    x: CX,
    y: CY + 47.5,
    'text-anchor': 'middle',
    fill: '#34d399',
  });

  svg.appendChild(kickerEl);
  svg.appendChild(valTextEl);
  svg.appendChild(badgeRect);
  svg.appendChild(badgeText);

  stage.appendChild(svg);

  // Compact sub-metrics strip
  const metricsEl = document.createElement('div');
  metricsEl.className = 'tc-gauge-metrics';
  metricsEl.innerHTML = `
    <div class="tc-gauge-card">
      <div class="tc-gauge-card-top">
        <span class="tc-gauge-card-lbl">Cache Saved</span>
        <span class="tc-gauge-chip" data-role="saved-chip"></span>
      </div>
      <div class="tc-gauge-card-val is-saved" data-role="saved-val">$0.00</div>
    </div>
    <div class="tc-gauge-card">
      <div class="tc-gauge-card-top">
        <span class="tc-gauge-card-lbl">Uncached Raw</span>
      </div>
      <div class="tc-gauge-card-val is-raw" data-role="raw-val">$0.00</div>
    </div>
  `;

  const subbarEl = document.createElement('div');
  subbarEl.className = 'tc-gauge-subbar';
  subbarEl.innerHTML = `
    <div class="tc-gauge-subbar-row">
      <span style="color:var(--tc-muted);text-transform:uppercase;letter-spacing:0.08em;font-size:9.5px;">Effective API Cost</span>
      <span data-role="api-val" style="color:#fbbf24;font-weight:700;">$0.00</span>
    </div>
    <div class="tc-gauge-ratio-track">
      <div class="tc-gauge-ratio-saved" data-role="bar-saved" style="width:0%"></div>
      <div class="tc-gauge-ratio-paid" data-role="bar-paid" style="width:0%"></div>
    </div>
  `;

  root.appendChild(stage);
  root.appendChild(metricsEl);
  root.appendChild(subbarEl);

  containerEl.innerHTML = '';
  containerEl.appendChild(root);

  const savedValEl = metricsEl.querySelector('[data-role="saved-val"]');
  const savedChipEl = metricsEl.querySelector('[data-role="saved-chip"]');
  const rawValEl = metricsEl.querySelector('[data-role="raw-val"]');
  const apiValEl = subbarEl.querySelector('[data-role="api-val"]');
  const barSavedEl = subbarEl.querySelector('[data-role="bar-saved"]');
  const barPaidEl = subbarEl.querySelector('[data-role="bar-paid"]');

  const state = {
    type: 'cache-gauge',
    root,
    currentPct: 0,
    targetPct: norm.pct,
    fromPct: 0,
    animStart: 0,
    animDuration: 620,
    rafId: 0,
    lastSig: '',
  };

  function paintGauge(pct) {
    const clamped = Math.max(0, Math.min(100, pct));
    const frac = clamped / 100;
    const sweep = frac * SWEEP_DEG;

    valNumSpan.textContent = clamped.toFixed(1);

    if (sweep >= 0.4) {
      const endAngle = START_DEG + sweep;
      const d = describeArc(CX, CY, R, START_DEG, endAngle);
      valuePath.setAttribute('d', d);
      glowPath.setAttribute('d', d);

      const tip = polarToCartesian(CX, CY, R, endAngle);
      const tipColor = lerpColorHex('#22d3ee', '#34d399', frac);
      beaconGroup.setAttribute('transform', `translate(${tip.x.toFixed(2)}, ${tip.y.toFixed(2)})`);
      beaconGroup.setAttribute('opacity', '1');
      beaconRing.setAttribute('stroke', tipColor);
      beaconHalo.setAttribute('fill', tipColor);
      beaconHalo.setAttribute('fill-opacity', '0.28');
      valPctSpan.style.fill = tipColor;
    } else {
      valuePath.setAttribute('d', '');
      glowPath.setAttribute('d', '');
      beaconGroup.setAttribute('opacity', '0');
      valPctSpan.style.fill = '#8493b2';
    }

    // Illuminate ticks up to current angle
    for (let i = 0; i < tickEls.length; i += 1) {
      const tk = tickEls[i];
      if (frac > 0 && tk.frac <= frac + 0.005) {
        const c = lerpColorHex('#22d3ee', '#34d399', tk.frac);
        tk.el.setAttribute('stroke', c);
        tk.el.setAttribute('stroke-opacity', tk.isMajor ? '0.92' : '0.52');
      } else {
        tk.el.setAttribute('stroke', 'rgba(148, 163, 184, 0.22)');
        tk.el.setAttribute('stroke-opacity', tk.isMajor ? '0.45' : '0.24');
      }
    }
  }

  function updateMetrics(nData) {
    svg.setAttribute('aria-label', `Cache hit rate ${nData.pct.toFixed(1)}%`);

    const st = gaugeStatusBadge(nData.pct, nData.uncached);
    badgeRect.setAttribute('fill', st.bg);
    badgeText.setAttribute('fill', st.color);
    badgeText.textContent = st.text;

    savedValEl.textContent = fmtMoney(nData.saved);
    rawValEl.textContent = fmtMoney(nData.uncached);

    if (nData.reductionPct > 0.1) {
      savedChipEl.textContent = `-${nData.reductionPct.toFixed(0)}%`;
      savedChipEl.style.display = '';
    } else {
      savedChipEl.style.display = 'none';
    }

    if (nData.hasApiCost) {
      subbarEl.style.display = '';
      apiValEl.textContent = fmtMoney(nData.apiCost);
      const denom = Math.max(0.0001, nData.uncached || (nData.saved + nData.apiCost));
      const savedW = nData.uncached > 0 ? Math.min(100, (nData.saved / denom) * 100) : 0;
      const paidW = nData.uncached > 0 ? Math.min(100 - savedW, (nData.apiCost / denom) * 100) : 0;
      barSavedEl.style.width = `${savedW.toFixed(1)}%`;
      barPaidEl.style.width = `${paidW.toFixed(1)}%`;
    } else {
      subbarEl.style.display = 'none';
    }
  }

  function animateTo(nextPct, duration = 520) {
    if (state.rafId) cancelAnimationFrame(state.rafId);
    state.fromPct = state.currentPct;
    state.targetPct = nextPct;
    state.animStart = performance.now();
    state.animDuration = duration;

    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - state.animStart) / state.animDuration));
      const eased = 1 - Math.pow(1 - t, 3);
      state.currentPct = state.fromPct + (state.targetPct - state.fromPct) * eased;
      paintGauge(state.currentPct);
      if (t < 1) {
        state.rafId = requestAnimationFrame(step);
      } else {
        state.rafId = 0;
        state.currentPct = state.targetPct;
        paintGauge(state.currentPct);
      }
    };
    state.rafId = requestAnimationFrame(step);
  }

  function gaugeSig(nData) {
    return `${nData.pct.toFixed(2)}|${nData.saved.toFixed(2)}|${nData.uncached.toFixed(2)}|${nData.apiCost.toFixed(2)}|${nData.hasApiCost}`;
  }

  state.update = (nextNorm) => {
    const sig = gaugeSig(nextNorm);
    if (sig === state.lastSig) return;
    state.lastSig = sig;
    updateMetrics(nextNorm);
    animateTo(nextNorm.pct, 360);
  };

  state.destroy = () => {
    if (state.rafId) cancelAnimationFrame(state.rafId);
  };

  INSTANCE_MAP.set(containerEl, state);

  state.lastSig = gaugeSig(norm);
  updateMetrics(norm);
  paintGauge(0);
  animateTo(norm.pct, 660);
}

/* ============================================================================
 * 4. INLINE KPI SPARKLINE (Crisp Monotone SVG + Area Gradient + Live Dot)
 * ========================================================================== */

function normalizeSparkValues(values) {
  if (!Array.isArray(values)) return [];
  return values
    .map((v) => {
      if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
      if (v && typeof v === 'object') {
        const cand = Number(v.value ?? v.tokens ?? v.total ?? v.y ?? 0);
        return Number.isFinite(cand) ? cand : 0;
      }
      const num = Number(v);
      return Number.isFinite(num) ? num : 0;
    });
}

export function renderSparkline(containerEl, values, color = '#22d3ee') {
  if (!containerEl || typeof document === 'undefined') return;
  ensureStyles();

  const nums = normalizeSparkValues(values);
  const strokeColor = (typeof color === 'string' && color.trim()) ? color.trim() : '#22d3ee';
  const existing = cleanupExisting(containerEl, 'sparkline');

  if (existing) {
    existing.update(nums, strokeColor);
    return;
  }

  const uid = nextUid('tc-spark');
  const ac = new AbortController();
  const { signal } = ac;

  const root = document.createElement('div');
  root.className = 'tc-chart-root tc-spark-root';

  const svg = createSvgEl('svg', {
    class: 'tc-spark-svg',
    viewBox: '0 0 120 34',
    preserveAspectRatio: 'none',
    role: 'img',
    'aria-label': 'Trend sparkline',
  });

  const defs = createSvgEl('defs');
  const grad = createSvgEl('linearGradient', {
    id: `${uid}-fill`,
    x1: '0', y1: '0', x2: '0', y2: '1',
  });
  const stopTop = createSvgEl('stop', { offset: '0%', 'stop-color': strokeColor, 'stop-opacity': '0.32' });
  const stopMid = createSvgEl('stop', { offset: '70%', 'stop-color': strokeColor, 'stop-opacity': '0.07' });
  const stopBot = createSvgEl('stop', { offset: '100%', 'stop-color': strokeColor, 'stop-opacity': '0' });
  grad.appendChild(stopTop);
  grad.appendChild(stopMid);
  grad.appendChild(stopBot);
  defs.appendChild(grad);
  svg.appendChild(defs);

  const areaPath = createSvgEl('path', { fill: `url(#${uid}-fill)`, stroke: 'none' });
  const linePath = createSvgEl('path', {
    fill: 'none',
    stroke: strokeColor,
    'stroke-width': '1.6',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  });
  const hoverLine = createSvgEl('line', {
    stroke: hexToRgba(strokeColor, 0.4),
    'stroke-width': '1',
    'stroke-dasharray': '2 2',
    opacity: '0',
  });
  const endHalo = createSvgEl('circle', { r: '4.2', fill: strokeColor, 'fill-opacity': '0.26', opacity: '0' });
  const endDot = createSvgEl('circle', { r: '2', fill: strokeColor, stroke: '#07090f', 'stroke-width': '0.85', opacity: '0' });

  svg.appendChild(areaPath);
  svg.appendChild(linePath);
  svg.appendChild(hoverLine);
  svg.appendChild(endHalo);
  svg.appendChild(endDot);

  root.appendChild(svg);
  containerEl.innerHTML = '';
  containerEl.appendChild(root);

  const state = {
    type: 'sparkline',
    root,
    nums,
    color: strokeColor,
    pts: [],
    w: 120,
    h: 34,
    hoverIdx: -1,
    lastSig: '',
  };

  function sparkSig(arr, col, w, h) {
    return `${col}|${w}x${h}|${arr.join(',')}`;
  }

  function redraw(force = false) {
    const rect = root.getBoundingClientRect();
    const w = Math.max(48, Math.round(rect.width || root.clientWidth || containerEl.clientWidth || 96));
    const h = Math.max(18, Math.round(rect.height || root.clientHeight || containerEl.clientHeight || 26));
    const sig = sparkSig(state.nums, state.color, w, h);
    if (!force && sig === state.lastSig) return;
    state.lastSig = sig;
    state.w = w;
    state.h = h;

    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    stopTop.setAttribute('stop-color', state.color);
    stopMid.setAttribute('stop-color', state.color);
    stopBot.setAttribute('stop-color', state.color);
    linePath.setAttribute('stroke', state.color);
    hoverLine.setAttribute('stroke', hexToRgba(state.color, 0.45));
    endHalo.setAttribute('fill', state.color);
    endDot.setAttribute('fill', state.color);

    const padX = 4;
    const padTop = 3;
    const padBot = 3;
    const innerW = Math.max(10, w - padX * 2);
    const innerH = Math.max(8, h - padTop - padBot);

    if (!state.nums.length) {
      // Subtle idle flatline
      const midY = (padTop + innerH * 0.65).toFixed(2);
      areaPath.setAttribute('d', '');
      linePath.setAttribute('d', `M ${padX} ${midY} L ${w - padX} ${midY}`);
      linePath.setAttribute('stroke-dasharray', '2 3');
      linePath.setAttribute('stroke-opacity', '0.35');
      endHalo.setAttribute('opacity', '0');
      endDot.setAttribute('opacity', '0');
      state.pts = [];
      return;
    }

    linePath.removeAttribute('stroke-dasharray');
    linePath.setAttribute('stroke-opacity', '1');

    const series = state.nums.length === 1 ? [state.nums[0], state.nums[0]] : state.nums;
    const min = Math.min(...series);
    const max = Math.max(...series);
    const span = max - min;

    const pts = series.map((v, idx) => {
      const x = padX + (idx / (series.length - 1)) * innerW;
      const normY = span > 1e-9 ? (v - min) / span : 0.5;
      const y = padTop + (1 - normY) * innerH;
      return { x, y, v };
    });
    state.pts = pts;

    const curveD = monotoneCubicPath(pts);
    const baseY = h - 1;
    const first = pts[0];
    const last = pts[pts.length - 1];
    const areaD = `${curveD} L ${last.x.toFixed(2)} ${baseY} L ${first.x.toFixed(2)} ${baseY} Z`;

    linePath.setAttribute('d', curveD);
    areaPath.setAttribute('d', areaD);

    positionDot(state.hoverIdx >= 0 && state.hoverIdx < pts.length ? state.hoverIdx : pts.length - 1, state.hoverIdx >= 0);
  }

  function positionDot(idx, showGuide) {
    if (!state.pts.length) return;
    const p = state.pts[Math.max(0, Math.min(state.pts.length - 1, idx))];
    endHalo.setAttribute('cx', p.x.toFixed(2));
    endHalo.setAttribute('cy', p.y.toFixed(2));
    endHalo.setAttribute('opacity', '1');
    endDot.setAttribute('cx', p.x.toFixed(2));
    endDot.setAttribute('cy', p.y.toFixed(2));
    endDot.setAttribute('opacity', '1');

    if (showGuide) {
      hoverLine.setAttribute('x1', p.x.toFixed(2));
      hoverLine.setAttribute('x2', p.x.toFixed(2));
      hoverLine.setAttribute('y1', '2');
      hoverLine.setAttribute('y2', String(state.h - 1));
      hoverLine.setAttribute('opacity', '1');
    } else {
      hoverLine.setAttribute('opacity', '0');
    }
  }

  root.addEventListener('pointermove', (ev) => {
    if (!state.pts.length) return;
    const rect = root.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < state.pts.length; i += 1) {
      const dist = Math.abs(state.pts[i].x - x);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    state.hoverIdx = best;
    positionDot(best, true);
  }, { signal });

  root.addEventListener('pointerleave', () => {
    state.hoverIdx = -1;
    positionDot(state.pts.length - 1, false);
  }, { signal });

  let ro = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => redraw(false));
    ro.observe(root);
  }

  state.update = (nextNums, nextColor) => {
    state.nums = nextNums;
    state.color = nextColor;
    redraw(false);
  };

  state.destroy = () => {
    ac.abort();
    if (ro) ro.disconnect();
  };

  INSTANCE_MAP.set(containerEl, state);
  redraw(true);
}
