import { TokenConstellation3D } from './scene3d.js';
import {
  renderStackedBurnChart,
  renderDonutChart,
  renderCacheGauge,
  renderSparkline,
  fmtTokens as chartFmtTokens,
  fmtMoney as chartFmtMoney,
} from './charts.js';

/* ==========================================================================
   CONSTANTS & FALLBACK MAPS
   ========================================================================== */

const PLATFORM_META = {
  antigravity: { name: 'Antigravity', color: '#22d3ee', logo: './static/logos/antigravity.svg' },
  capy:        { name: 'Capy',        color: '#fb923c', logo: './static/logos/capy.svg' },
  codex:       { name: 'Codex',       color: '#34d399', logo: './static/logos/codex.svg' },
  pi:          { name: 'Pi',          color: '#a78bfa', logo: './static/logos/pi.svg' },
  opencode:    { name: 'OpenCode',    color: '#60a5fa', logo: './static/logos/opencode.svg' },
};

const VIEW_LABELS = {
  overview: 'Command Deck',
  fleet:    'Live Fleet',
  finops:   'FinOps & ROI',
  models:   'Model Matrix',
};

const VIEW_ORDER = ['overview', 'fleet', 'finops', 'models'];

/* ==========================================================================
   APPLICATION STATE
   ========================================================================== */

const state = {
  data: null,
  pendingData: null,
  activeView: 'overview',
  paused: false,
  sseStatus: 'connecting', // 'live' | 'paused' | 'reconnecting' | 'connecting'

  // 3D Constellation State
  scene3d: null,
  cameraPreset: 'orbital',
  autoOrbit: true,
  focusedPlatform: null,
  hoveredNodeSig: null,

  // Analytics & DOM Render Signature Cache (prevents unnecessary DOM churn / hover flicker)
  donutMode: 'tokens', // 'tokens' | 'cost'
  chartSigs: {
    stackedBurn: '',
    donut: '',
    cacheGauge: '',
    sparkTokens: '',
    sparkApi: '',
    sparkSpend: '',
    sparkFleet: '',
  },
  domSigs: {
    dock: '',
    platformStrip: '',
    topModels: '',
    fleetContent: '',
  },

  // Live Fleet Filters
  fleetPlatform: 'all',
  fleetStatus: 'all',
  fleetSearch: '',
  fleetModelFilter: '',
  fleetSort: 'recent',
  fleetViewMode: 'grid',
  fleetLimit: 60,

  // FinOps Filters
  rateCardSearch: '',

  // Model Matrix Filters & Sort
  matrixSearch: '',
  matrixProvider: 'all',
  matrixPlatform: 'all',
  matrixSortKey: 'total',
  matrixSortDir: 'desc',

  // Bot Inspector Drawer
  drawerBotId: null,
  drawerStepsSig: '',
  drawerFetchInFlight: false,
  drawerLastFetchAt: 0,

  // Command Palette
  cmdkOpen: false,
  cmdkQuery: '',
  cmdkItems: [],
  cmdkActiveIdx: 0,
};

let eventSource = null;
let sseReconnectTimer = null;
let resizeObserver = null;
const numberAnimations = new Map();
const lastAnimatedValues = new Map();

/* ==========================================================================
   DEFENSIVE FORMATTERS & HELPERS
   ========================================================================== */

function safeNum(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function fmtTokens(n) {
  const num = safeNum(n, 0);
  try {
    return chartFmtTokens(num);
  } catch (_) {
    if (num >= 1e9) return `${(num / 1e9).toFixed(2)}B`;
    if (num >= 1e6) return `${(num / 1e6).toFixed(1)}M`;
    if (num >= 1e3) return `${(num / 1e3).toFixed(1)}K`;
    return String(Math.round(num));
  }
}

function fmtMoney(v) {
  const num = safeNum(v, 0);
  try {
    return chartFmtMoney(num);
  } catch (_) {
    return `$${num.toFixed(2)}`;
  }
}

function fmtMoneyCompact(v) {
  const num = safeNum(v, 0);
  if (Math.abs(num) >= 10000) return `$${(num / 1000).toFixed(1)}K`;
  return `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtInt(n) {
  return Math.round(safeNum(n, 0)).toLocaleString('en-US');
}

function fmtRate(v) {
  const num = safeNum(v, 0);
  if (num === 0) return '$0.00';
  if (num < 0.01) return `$${num.toFixed(4)}`;
  if (num < 1) return `$${num.toFixed(3)}`;
  return `$${num.toFixed(2)}`;
}

function fmtPct(v, digits = 1) {
  return `${safeNum(v, 0).toFixed(digits)}%`;
}

function fmtAge(ageSec) {
  const s = Math.max(0, Math.floor(safeNum(ageSec, 0)));
  if (s >= 9000000) return '—';
  if (s < 15) return 'just now';
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function fmtClock(tsStr) {
  if (!tsStr) return '--:--:--';
  const m = String(tsStr).match(/(\d{2}:\d{2}:\d{2})/);
  return m ? m[1] : String(tsStr).slice(-8);
}

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getPlatformMeta(pid) {
  const key = String(pid || '').toLowerCase().trim();
  return PLATFORM_META[key] || {
    name: pid ? String(pid).charAt(0).toUpperCase() + String(pid).slice(1) : 'Unknown',
    color: '#22d3ee',
    logo: './static/logos/default.svg',
  };
}

function parseModelAndProvider(rawName, explicitBase, explicitProv) {
  const name = String(rawName || 'Unknown').trim();
  if (explicitBase && explicitProv) {
    return { base: explicitBase, provider: explicitProv };
  }
  const match = name.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (match) {
    return {
      base: explicitBase || match[1].trim() || name,
      provider: explicitProv || match[2].trim(),
    };
  }
  return { base: explicitBase || name, provider: explicitProv || '' };
}

function resolveModelLogo(modelObjOrName) {
  if (modelObjOrName && typeof modelObjOrName === 'object') {
    if (modelObjOrName.logo) return modelObjOrName.logo;
    if (modelObjOrName.model_logo) return modelObjOrName.model_logo;
  }
  const s = String(typeof modelObjOrName === 'string' ? modelObjOrName : (modelObjOrName?.name || modelObjOrName?.model || '')).toLowerCase();
  if (s.includes('gemini') || s.includes('neon') || s.includes('carbon') || s.includes('helium') || s.includes('hydrogen')) return './static/logos/gemini.svg';
  if (s.includes('claude') || s.includes('opus') || s.includes('sonnet') || s.includes('haiku')) return './static/logos/claude.svg';
  if (s.includes('deepseek')) return './static/logos/deepseek.svg';
  if (s.includes('gpt') || s.includes('codex') || s.includes('luna') || s.includes('openai')) return './static/logos/openai.svg';
  if (s.includes('glm')) return './static/logos/glm.svg';
  if (s.includes('kimi')) return './static/logos/kimi.svg';
  if (s.includes('particle')) return './static/logos/particle.svg';
  if (s.includes('nemotron') || s.includes('nvidia')) return './static/logos/nvidia.svg';
  return './static/logos/default.svg';
}

function renderLogoWell(src, alt, color = '#22d3ee', sizeClass = '', extraClass = '') {
  const initials = String(alt || '?').replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'AI';
  const safeSrc = escHtml(src || './static/logos/default.svg');
  const safeAlt = escHtml(alt || 'Logo');
  return `
    <span class="logo-well ${sizeClass} ${extraClass}" style="--well-color:${escHtml(color)}">
      <img src="${safeSrc}" alt="${safeAlt}" loading="lazy"
           onerror="this.style.display='none';this.nextElementSibling.style.display='inline';" />
      <span class="logo-fallback" style="display:none">${escHtml(initials)}</span>
    </span>
  `;
}

function renderStateBadge(botState) {
  const st = String(botState || 'idle').toLowerCase();
  const map = {
    active: { cls: 'is-active', dot: 'dot-emerald', label: 'Active' },
    recent: { cls: 'is-recent', dot: 'dot-cyan', label: 'Recent' },
    idle:   { cls: 'is-idle',   dot: 'dot-muted', label: 'Idle' },
    killed: { cls: 'is-killed', dot: 'dot-rose', label: 'Stopped' },
  };
  const cfg = map[st] || map.idle;
  return `<span class="state-badge ${cfg.cls}"><span class="status-dot ${cfg.dot}"></span>${cfg.label}</span>`;
}

function showToast(msg) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast-item';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 2400);
}

/* ==========================================================================
   ANIMATED ODOMETER NUMBER ROLLING
   ========================================================================== */

function animateNumber(el, key, targetVal, formatter, duration = 620) {
  if (!el) return;
  const target = safeNum(targetVal, 0);
  const prev = lastAnimatedValues.get(key);

  if (prev !== undefined && Math.abs(prev - target) < 1e-6) {
    // Only write if skeleton is still inside
    if (el.querySelector('.skeleton-inline')) {
      el.textContent = formatter(target);
    }
    return;
  }

  const prevFrame = numberAnimations.get(key);
  if (prevFrame) cancelAnimationFrame(prevFrame);

  const startVal = prev !== undefined ? prev : target * 0.88;
  const startTime = performance.now();
  const actualDuration = prev !== undefined ? duration : 460;

  const step = (now) => {
    const t = Math.min(1, (now - startTime) / actualDuration);
    const eased = 1 - Math.pow(1 - t, 3);
    const current = startVal + (target - startVal) * eased;
    el.textContent = formatter(t >= 1 ? target : current);
    if (t < 1) {
      numberAnimations.set(key, requestAnimationFrame(step));
    } else {
      numberAnimations.delete(key);
      lastAnimatedValues.set(key, target);
    }
  };

  lastAnimatedValues.set(key, target);
  numberAnimations.set(key, requestAnimationFrame(step));
}

/* ==========================================================================
   DATA NORMALIZATION (DEFENSIVE CONTRACT GUARD)
   ========================================================================== */

function normalizeDashboard(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw.summary || {};

  const inputTokens = safeNum(s.input_tokens);
  const cacheTokens = safeNum(s.cache_read_tokens);
  const outputTokens = safeNum(s.output_tokens);
  const totalTokens = safeNum(s.total_tokens, inputTokens + cacheTokens + outputTokens);
  const apiCost = safeNum(s.api_cost_usd);
  const cacheSaved = safeNum(s.cache_saved_usd);
  const uncachedApiCost = safeNum(s.uncached_api_cost_usd, apiCost + cacheSaved);
  const actualPlan = safeNum(s.actual_plan_usd, 20);
  const actualSpend = safeNum(s.actual_spend_usd, actualPlan);
  const daysActive = Math.max(1, safeNum(s.days_active, 1));
  const projectedMonthly = safeNum(s.projected_monthly_usd, (apiCost / daysActive) * 30);
  const projectedAnnualSavings = safeNum(
    s.projected_annual_savings_usd,
    Math.max(0, (projectedMonthly - actualSpend) * 12)
  );
  const roiMultiple = safeNum(s.roi_multiple, actualSpend > 0 ? apiCost / actualSpend : 0);
  const cacheHitPct = safeNum(
    s.cache_hit_pct,
    (inputTokens + cacheTokens) > 0 ? (cacheTokens / (inputTokens + cacheTokens)) * 100 : 0
  );
  const tokensPerDayAvg = safeNum(s.tokens_per_day_avg, totalTokens / daysActive);

  const platforms = (Array.isArray(raw.platforms) ? raw.platforms : []).map((p) => {
    const id = String(p.id || 'unknown').toLowerCase();
    const meta = getPlatformMeta(id);
    const inp = safeNum(p.input);
    const cache = safeNum(p.cache);
    const out = safeNum(p.output);
    const tokens = safeNum(p.tokens, inp + cache + out);
    const pApi = safeNum(p.api_cost_usd);
    const pSaved = safeNum(p.saved_usd);
    const pUncached = safeNum(p.uncached_cost_usd, pApi + pSaved);
    return {
      ...p,
      id,
      name: p.name || meta.name,
      plan: p.plan || 'Standard Plan',
      logo: p.logo || meta.logo,
      color: p.color || meta.color,
      bots: safeNum(p.bots),
      active: safeNum(p.active),
      recent: safeNum(p.recent),
      tokens,
      input: inp,
      cache,
      output: out,
      share_pct: safeNum(p.share_pct, totalTokens > 0 ? (tokens / totalTokens) * 100 : 0),
      cache_hit_pct: safeNum(p.cache_hit_pct, (inp + cache) > 0 ? (cache / (inp + cache)) * 100 : 0),
      api_cost_usd: pApi,
      uncached_cost_usd: pUncached,
      saved_usd: pSaved || Math.max(0, pUncached - pApi),
      actual_usd: safeNum(p.actual_usd),
    };
  });

  const models = (Array.isArray(raw.models) ? raw.models : []).map((m) => {
    const parsed = parseModelAndProvider(m.name, m.base_model, m.provider);
    const inp = safeNum(m.input);
    const cache = safeNum(m.cache);
    const out = safeNum(m.output);
    const total = safeNum(m.total, inp + cache + out);
    const cost = safeNum(m.cost_usd);
    const saved = safeNum(m.saved_usd);
    const uncached = safeNum(m.uncached_cost_usd, cost + saved);
    return {
      ...m,
      name: m.name || `${parsed.base}${parsed.provider ? ` (${parsed.provider})` : ''}`,
      base_model: parsed.base,
      provider: parsed.provider || 'Direct',
      logo: resolveModelLogo(m),
      provider_logo: m.provider_logo || '',
      tier: m.tier || 'default',
      platforms: Array.isArray(m.platforms) ? m.platforms : [],
      total,
      input: inp,
      cache,
      output: out,
      cache_hit_pct: safeNum(m.cache_hit_pct, (inp + cache) > 0 ? (cache / (inp + cache)) * 100 : 0),
      cost_usd: cost,
      uncached_cost_usd: uncached,
      saved_usd: saved,
      effective_per_1m_usd: safeNum(m.effective_per_1m_usd, total > 0 ? (cost / total) * 1e6 : 0),
      share_pct: safeNum(m.share_pct, totalTokens > 0 ? (total / totalTokens) * 100 : 0),
    };
  });

  const bots = (Array.isArray(raw.bots) ? raw.bots : []).map((b) => {
    const pid = String(b.platform || 'unknown').toLowerCase();
    const pmeta = getPlatformMeta(pid);
    const parsed = parseModelAndProvider(b.model, null, b.provider);
    const tok = b.tokens || {};
    const inp = safeNum(tok.input);
    const cache = safeNum(tok.cache);
    const out = safeNum(tok.output);
    const tot = safeNum(tok.total, inp + cache + out);
    return {
      ...b,
      id: String(b.id || b.raw_id || Math.random()),
      raw_id: String(b.raw_id || b.id || ''),
      platform: pid,
      platform_name: b.platform_name || pmeta.name,
      platform_logo: b.platform_logo || pmeta.logo,
      platform_color: pmeta.color,
      model_logo: b.model_logo || resolveModelLogo(b.model),
      title: b.title || 'Untitled Session',
      state: String(b.state || 'idle').toLowerCase(),
      what_doing: b.what_doing || 'Idle session',
      model: b.model || 'Unknown',
      base_model: parsed.base,
      provider: b.provider || parsed.provider || '',
      is_subagent: Boolean(b.is_subagent),
      step_count: safeNum(b.step_count),
      last_ts: safeNum(b.last_ts),
      age_sec: safeNum(b.age_sec, 9999999),
      tokens: { total: tot, input: inp, cache, output: out },
      api_cost_usd: safeNum(b.api_cost_usd),
      actual_cost_usd: safeNum(b.actual_cost_usd),
    };
  });

  const daily = (Array.isArray(raw.daily) ? raw.daily : []).map((d) => ({
    date: String(d.date || ''),
    tokens: safeNum(d.tokens),
    by_platform: d.by_platform && typeof d.by_platform === 'object' ? d.by_platform : {},
  }));

  const rateCard = (Array.isArray(raw.rate_card) ? raw.rate_card : []).map((r) => ({
    model: String(r.model || 'Unknown'),
    logo: r.logo || resolveModelLogo(r.model),
    input_per_1m: safeNum(r.input_per_1m),
    cache_per_1m: safeNum(r.cache_per_1m),
    output_per_1m: safeNum(r.output_per_1m),
    source: String(r.source || 'reference'),
    tokens: safeNum(r.tokens),
    cost_usd: safeNum(r.cost_usd),
  }));

  return {
    ...raw,
    generated_at: raw.generated_at || '',
    summary: {
      ...s,
      total_bots: safeNum(s.total_bots, bots.length),
      active_bots: safeNum(s.active_bots, bots.filter((b) => b.state === 'active').length),
      recent_bots: safeNum(s.recent_bots, bots.filter((b) => b.state === 'recent').length),
      total_tokens: totalTokens,
      input_tokens: inputTokens,
      cache_read_tokens: cacheTokens,
      output_tokens: outputTokens,
      today_tokens: safeNum(s.today_tokens),
      cache_hit_pct: cacheHitPct,
      api_cost_usd: apiCost,
      uncached_api_cost_usd: uncachedApiCost,
      cache_saved_usd: cacheSaved,
      actual_spend_usd: actualSpend,
      actual_plan_usd: actualPlan,
      roi_multiple: roiMultiple,
      projected_monthly_usd: projectedMonthly,
      projected_annual_savings_usd: projectedAnnualSavings,
      days_active: daysActive,
      tokens_per_day_avg: tokensPerDayAvg,
      capy_last_sync: s.capy_last_sync || raw.capy_ledger?.updated_at || '',
      capy_source: s.capy_source || raw.capy_ledger?.source || 'api.capy.ai/api/v1',
    },
    platforms,
    models,
    daily,
    bots,
    rate_card: rateCard,
  };
}

/* ==========================================================================
   3D CONSTELLATION ENGINE LIFECYCLE (INIT ONCE, UPDATE ONLY)
   ========================================================================== */

function initScene3D() {
  const mountEl = document.getElementById('scene3d-mount');
  const stageEl = document.getElementById('stage-3d');
  const fallbackEl = document.getElementById('scene3d-fallback');
  if (!mountEl) return;

  try {
    state.scene3d = new TokenConstellation3D(mountEl, {
      onSelectPlatform: (platformIdOrNull) => {
        applyFocusedPlatform(platformIdOrNull, false);
      },
      onHoverNode: (infoOrNull) => {
        renderScene3DTooltip(infoOrNull);
      },
    });

    if (typeof ResizeObserver !== 'undefined' && stageEl) {
      resizeObserver = new ResizeObserver(() => {
        if (state.activeView === 'overview') {
          try {
            state.scene3d?.resize();
          } catch (_) {
            // ignore transient layout errors
          }
        }
      });
      resizeObserver.observe(stageEl);
    }
  } catch (err) {
    console.warn('[AI TOKEN CENTER] 3D scene fallback:', err);
    fallbackEl?.classList.remove('hidden');
  }
}

function applyFocusedPlatform(platformIdOrNull, syncToScene = true) {
  const next = platformIdOrNull || null;
  state.focusedPlatform = next;

  if (syncToScene) {
    try {
      state.scene3d?.focusPlatform(next);
    } catch (_) {
      // ignore
    }
  }

  // Update Hero Focus Chip
  const chip = document.getElementById('hero-focus-chip');
  const label = document.getElementById('hero-focus-label');
  if (chip && label) {
    if (next) {
      const p = state.data?.platforms?.find((x) => x.id === next);
      const meta = getPlatformMeta(next);
      label.textContent = `Focused: ${p?.name || meta.name}`;
      const dot = chip.querySelector('.focus-dot');
      if (dot) {
        dot.style.background = p?.color || meta.color;
        dot.style.boxShadow = `0 0 9px ${p?.color || meta.color}`;
      }
      chip.classList.remove('hidden');
    } else {
      chip.classList.add('hidden');
    }
  }

  // Sync Platform Dock active class
  document.querySelectorAll('#stage-platform-dock .dock-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.platform === next);
  });

  // Sync Platform Strip highlight
  document.querySelectorAll('#platform-strip .platform-card').forEach((card) => {
    card.classList.toggle('is-focused', card.dataset.platform === next);
  });
}

function renderScene3DTooltip(info) {
  const tt = document.getElementById('scene3d-tooltip');
  const stage = document.getElementById('stage-3d');
  if (!tt || !stage) return;

  if (!info) {
    tt.classList.remove('visible');
    tt.setAttribute('aria-hidden', 'true');
    state.hoveredNodeSig = null;
    return;
  }

  // Enrich from live dashboard payload
  let logo = info.logo || '';
  let color = info.color || '#22d3ee';
  let subtitle = '';
  let sharePct = null;

  if (info.type === 'platform') {
    const plat = state.data?.platforms?.find((p) => p.id === info.id);
    const meta = getPlatformMeta(info.id);
    logo = plat?.logo || meta.logo;
    color = plat?.color || color || meta.color;
    subtitle = plat?.plan || 'AI Platform';
    sharePct = plat?.share_pct ?? null;
  } else if (info.type === 'satellite') {
    const modelObj = state.data?.models?.find((m) => m.name === info.name || m.base_model === info.name);
    logo = modelObj?.logo || resolveModelLogo(info.name);
    subtitle = modelObj?.provider ? `Model · ${modelObj.provider}` : 'Model Node';
  } else if (info.type === 'core') {
    subtitle = 'Multi-Provider Neural Core';
  }

  const tokens = safeNum(info.tokens);
  const apiVal = safeNum(info.api_cost_usd ?? info.cost_usd ?? info.cost);
  const bots = safeNum(info.bots);
  const active = safeNum(info.active);

  const sig = `${info.type}|${info.id}|${info.name}|${tokens}|${apiVal}|${bots}|${active}`;
  if (state.hoveredNodeSig !== sig) {
    state.hoveredNodeSig = sig;
    const iconHtml = logo
      ? `<span class="tt-logo"><img src="${escHtml(logo)}" alt="" onerror="this.style.display='none'" /></span>`
      : `<span class="tt-dot" style="background:${escHtml(color)};box-shadow:0 0 10px ${escHtml(color)}"></span>`;

    const botRowHtml = (info.type === 'platform' || info.type === 'core')
      ? `
        <div>
          <div class="tt-metric-label">Fleet</div>
          <div class="tt-metric-val">${fmtInt(bots)} <span class="text-muted">bots</span></div>
        </div>
        <div>
          <div class="tt-metric-label">Active Now</div>
          <div class="tt-metric-val ${active > 0 ? 'text-emerald' : 'text-muted'}">${fmtInt(active)} live</div>
        </div>`
      : (sharePct !== null ? `
        <div>
          <div class="tt-metric-label">Share</div>
          <div class="tt-metric-val text-cyan">${fmtPct(sharePct)}</div>
        </div>` : '');

    tt.innerHTML = `
      <div class="tt-head">
        ${iconHtml}
        <div>
          <div class="tt-name">${escHtml(info.name || info.label || 'Node')}</div>
          ${subtitle ? `<div class="tt-sub">${escHtml(subtitle)}</div>` : ''}
        </div>
      </div>
      <div class="tt-grid tabular-nums">
        <div>
          <div class="tt-metric-label">Tokens</div>
          <div class="tt-metric-val" style="color:${escHtml(color)}">${fmtTokens(tokens)}</div>
        </div>
        <div>
          <div class="tt-metric-label">API Value</div>
          <div class="tt-metric-val text-amber">${fmtMoney(apiVal)}</div>
        </div>
        ${botRowHtml}
      </div>
    `;
  }

  tt.classList.add('visible');
  tt.setAttribute('aria-hidden', 'false');

  // Position cleanly clamped inside the 3D stage
  const stageW = stage.clientWidth || 800;
  const stageH = stage.clientHeight || 500;
  const ttW = tt.offsetWidth || 236;
  const ttH = tt.offsetHeight || 126;
  const rawX = safeNum(info.screenX ?? info.x, stageW / 2);
  const rawY = safeNum(info.screenY ?? info.y, stageH / 2);

  let x = rawX + 18;
  let y = rawY - ttH / 2;

  if (x + ttW > stageW - 16) x = rawX - ttW - 18;
  if (x < 14) x = 14;
  if (y < 14) y = 14;
  if (y + ttH > stageH - 14) y = stageH - ttH - 14;

  tt.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
}

/* ==========================================================================
   SHELL, TOPBAR & SIDEBAR RENDERING
   ========================================================================== */

function updateConnectionUI() {
  const pill = document.getElementById('sse-status-pill');
  const dot = document.getElementById('sse-dot');
  const label = document.getElementById('sse-label');
  const sbDot = document.getElementById('sb-conn-dot');
  const sbState = document.getElementById('sb-sse-state');

  if (!pill || !dot || !label) return;

  pill.classList.remove('is-paused', 'is-error');
  dot.classList.remove('dot-emerald', 'dot-amber', 'dot-rose');
  sbDot?.classList.remove('dot-emerald', 'dot-amber', 'dot-rose');

  if (state.paused) {
    pill.classList.add('is-paused');
    dot.classList.add('dot-amber');
    sbDot?.classList.add('dot-amber');
    label.textContent = 'PAUSED';
    if (sbState) {
      sbState.textContent = 'Paused';
      sbState.className = 'text-amber';
    }
  } else if (state.sseStatus === 'live') {
    dot.classList.add('dot-emerald');
    sbDot?.classList.add('dot-emerald');
    label.textContent = 'STREAMING LIVE';
    if (sbState) {
      sbState.textContent = 'Connected';
      sbState.className = 'text-emerald';
    }
  } else if (state.sseStatus === 'reconnecting') {
    pill.classList.add('is-error');
    dot.classList.add('dot-rose');
    sbDot?.classList.add('dot-rose');
    label.textContent = 'RECONNECTING';
    if (sbState) {
      sbState.textContent = 'Reconnecting';
      sbState.className = 'text-rose';
    }
  } else {
    dot.classList.add('dot-amber');
    sbDot?.classList.add('dot-amber');
    label.textContent = 'CONNECTING';
    if (sbState) {
      sbState.textContent = 'Connecting';
      sbState.className = 'text-amber';
    }
  }

  // Pause button visual state
  const pauseText = document.getElementById('btn-pause-text');
  const pauseIcon = document.getElementById('btn-pause-icon');
  if (pauseText && pauseIcon) {
    pauseText.textContent = state.paused ? 'Resume' : 'Pause';
    pauseIcon.innerHTML = state.paused
      ? '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M4.5 3.2L12.8 8l-8.3 4.8V3.2z"/></svg>'
      : '<svg viewBox="0 0 16 16" fill="currentColor"><rect x="4" y="3" width="2.8" height="10" rx="0.8"/><rect x="9.2" y="3" width="2.8" height="10" rx="0.8"/></svg>';
  }
}

function renderShellMetrics(data) {
  const s = data.summary;

  // Topbar live rolling total burn ticker
  animateNumber(
    document.getElementById('ticker-total-tokens'),
    'ticker-total',
    s.total_tokens,
    (v) => fmtInt(v),
    680
  );

  // SSE clock
  const clockEl = document.getElementById('sse-clock');
  if (clockEl) clockEl.textContent = fmtClock(data.generated_at);

  // Capy auto-sync status pill & sidebar footer
  const syncShort = s.capy_last_sync ? fmtClock(s.capy_last_sync) : 'Auto 60s';
  const capyPill = document.getElementById('capy-sync-pill');
  const capyPillText = document.getElementById('capy-sync-pill-text');
  if (capyPillText) capyPillText.textContent = 'Capy Sync: Auto 60s';
  if (capyPill) {
    capyPill.title = s.capy_last_sync
      ? `Capy cloud billing auto-syncs every 60s · Last synced: ${s.capy_last_sync}`
      : 'Capy cloud billing auto-syncs every 60s';
  }

  const sbCapy = document.getElementById('sb-capy-sync');
  if (sbCapy) sbCapy.textContent = s.capy_last_sync ? `60s · ${syncShort.slice(0, 5)}` : 'Auto 60s';

  const sbActive = document.getElementById('sb-active-bots');
  const sbTotal = document.getElementById('sb-total-bots');
  if (sbActive) sbActive.textContent = fmtInt(s.active_bots);
  if (sbTotal) sbTotal.textContent = fmtInt(s.total_bots);

  // Sidebar Nav Badges
  const fleetBadge = document.getElementById('nav-badge-fleet');
  if (fleetBadge) {
    fleetBadge.textContent = s.active_bots > 0
      ? `${fmtInt(s.active_bots)} / ${fmtInt(s.total_bots)}`
      : fmtInt(s.total_bots);
    fleetBadge.classList.toggle('nav-badge-live', s.active_bots > 0);
  }

  const finopsBadge = document.getElementById('nav-badge-finops');
  if (finopsBadge) finopsBadge.textContent = `${s.roi_multiple.toFixed(1)}x`;

  const modelsBadge = document.getElementById('nav-badge-models');
  if (modelsBadge) modelsBadge.textContent = fmtInt(data.models.length);
}

/* ==========================================================================
   VIEW 1: COMMAND DECK RENDERING
   ========================================================================== */

function renderCommandDeck(data) {
  const s = data.summary;

  // 1. Hero HUD Counters
  animateNumber(
    document.getElementById('hero-total-tokens'),
    'hero-total',
    s.total_tokens,
    (v) => fmtTokens(v),
    720
  );

  const heroApi = document.getElementById('hero-sub-api');
  const heroPaid = document.getElementById('hero-sub-paid');
  const heroRoi = document.getElementById('hero-sub-roi');
  if (heroApi) heroApi.textContent = fmtMoney(s.api_cost_usd);
  if (heroPaid) heroPaid.textContent = fmtMoney(s.actual_spend_usd);
  if (heroRoi) heroRoi.textContent = `${s.roi_multiple.toFixed(1)}x`;

  // 2. Hero Bottom Platform Quick-Focus Dock (signature-gated for flicker-free hover)
  const dockEl = document.getElementById('stage-platform-dock');
  if (dockEl) {
    const dockSig = `${state.focusedPlatform || ''}|${data.platforms.map((p) => `${p.id}:${p.tokens}:${p.active}`).join(',')}`;
    if (state.domSigs.dock !== dockSig) {
      state.domSigs.dock = dockSig;
      dockEl.innerHTML = data.platforms.map((p) => {
        const isActiveFocus = state.focusedPlatform === p.id;
        return `
          <button class="dock-pill ${isActiveFocus ? 'active' : ''}" type="button"
                  data-platform="${escHtml(p.id)}" style="--plat-color:${escHtml(p.color)}"
                  title="Focus ${escHtml(p.name)} in 3D (${fmtTokens(p.tokens)} tokens)">
            <span class="dock-logo-wrap">
              <img src="${escHtml(p.logo)}" alt="${escHtml(p.name)}" onerror="this.style.display='none'" />
              ${p.active > 0 ? '<span class="dock-active-dot"></span>' : ''}
            </span>
            <span class="dock-copy">
              <span class="dock-name">${escHtml(p.name)}</span>
              <span class="dock-tok tabular-nums">${fmtTokens(p.tokens)}</span>
            </span>
          </button>
        `;
      }).join('');
    }
  }

  // 3. 4 Executive KPI Glass Cards
  renderKpiCards(data);

  // 4. 5-Column Platform Fleet Strip
  renderPlatformStrip(data);

  // 5. 3-Panel Analytics Charts
  renderAnalyticsCharts(data);

  // 6. Top 10 Models Leaderboard
  renderTopModelsLeaderboard(data);
}

function renderKpiCards(data) {
  const s = data.summary;

  // KPI 1: Total Tokens Burned
  animateNumber(
    document.getElementById('kpi-tokens-val'),
    'kpi-tokens',
    s.total_tokens,
    (v) => fmtTokens(v),
    650
  );
  const kpiToday = document.getElementById('kpi-tokens-today');
  const kpiDays = document.getElementById('kpi-tokens-days');
  if (kpiToday) kpiToday.textContent = `+${fmtTokens(s.today_tokens)}`;
  if (kpiDays) kpiDays.textContent = fmtInt(s.days_active);

  const totComp = Math.max(1, s.input_tokens + s.cache_read_tokens + s.output_tokens);
  const inPct = (s.input_tokens / totComp) * 100;
  const cachePct = (s.cache_read_tokens / totComp) * 100;
  const outPct = (s.output_tokens / totComp) * 100;

  const compIn = document.getElementById('kpi-comp-in');
  const compCache = document.getElementById('kpi-comp-cache');
  const compOut = document.getElementById('kpi-comp-out');
  const compLeg = document.getElementById('kpi-comp-legend');
  if (compIn) compIn.style.width = `${inPct.toFixed(1)}%`;
  if (compCache) compCache.style.width = `${cachePct.toFixed(1)}%`;
  if (compOut) compOut.style.width = `${outPct.toFixed(1)}%`;
  if (compLeg) {
    compLeg.innerHTML = `
      <span><strong class="text-cyan">In</strong> ${inPct.toFixed(1)}%</span>
      <span><strong class="text-violet">Cache</strong> ${cachePct.toFixed(1)}%</span>
      <span><strong class="text-emerald">Out</strong> ${outPct.toFixed(1)}%</span>
    `;
  }

  // KPI 2: Est. API Market Value
  animateNumber(
    document.getElementById('kpi-api-val'),
    'kpi-api',
    s.api_cost_usd,
    (v) => fmtMoney(v),
    650
  );
  const kpiUncached = document.getElementById('kpi-api-uncached');
  const kpiSaved = document.getElementById('kpi-api-saved');
  if (kpiUncached) kpiUncached.textContent = fmtMoney(s.uncached_api_cost_usd);
  if (kpiSaved) kpiSaved.textContent = fmtMoney(s.cache_saved_usd);

  // KPI 3: Actual Spend & ROI
  const kpiSpendVal = document.getElementById('kpi-spend-val');
  if (kpiSpendVal) kpiSpendVal.textContent = `${fmtMoney(s.actual_spend_usd)}/mo`;
  const kpiRoiBadge = document.getElementById('kpi-roi-badge');
  if (kpiRoiBadge) kpiRoiBadge.textContent = `${s.roi_multiple.toFixed(1)}x ROI`;
  const kpiProj = document.getElementById('kpi-spend-projected');
  const kpiAnnual = document.getElementById('kpi-spend-annual');
  if (kpiProj) kpiProj.textContent = fmtMoney(s.projected_monthly_usd);
  if (kpiAnnual) kpiAnnual.textContent = `${fmtMoneyCompact(s.projected_annual_savings_usd)}/yr`;

  // KPI 4: Active Fleet & Efficiency
  const kpiActive = document.getElementById('kpi-fleet-active');
  const kpiTotal = document.getElementById('kpi-fleet-total');
  const kpiDot = document.getElementById('kpi-fleet-dot');
  const kpiCache = document.getElementById('kpi-fleet-cache');
  const kpiRecent = document.getElementById('kpi-fleet-recent');
  const kpiAvg = document.getElementById('kpi-fleet-avg');
  if (kpiActive) kpiActive.textContent = fmtInt(s.active_bots);
  if (kpiTotal) kpiTotal.textContent = fmtInt(s.total_bots);
  if (kpiDot) {
    kpiDot.className = `status-dot ${s.active_bots > 0 ? 'dot-emerald' : 'dot-muted'}`;
  }
  if (kpiCache) kpiCache.textContent = fmtPct(s.cache_hit_pct);
  if (kpiRecent) kpiRecent.textContent = fmtInt(s.recent_bots);
  if (kpiAvg) kpiAvg.textContent = fmtTokens(s.tokens_per_day_avg);

  // Sparklines (signature-gated so we don't churn SVG on unchanged data)
  const dailyVals = data.daily.map((d) => d.tokens);
  const sparkTokensEl = document.getElementById('kpi-tokens-spark');
  const sparkApiEl = document.getElementById('kpi-api-spark');
  const sparkSpendEl = document.getElementById('kpi-spend-spark');
  const sparkFleetEl = document.getElementById('kpi-fleet-spark');

  const dailySig = dailyVals.join(',');
  if (dailyVals.length >= 2) {
    if (state.chartSigs.sparkTokens !== dailySig) {
      state.chartSigs.sparkTokens = dailySig;
      try { renderSparkline(sparkTokensEl, dailyVals, '#22d3ee'); } catch (_) {}
    }

    const blendedRate = s.total_tokens > 0 ? s.api_cost_usd / s.total_tokens : 0;
    const dailyCostVals = dailyVals.map((v) => Number((v * blendedRate).toFixed(3)));
    const apiSig = dailyCostVals.join(',');
    if (state.chartSigs.sparkApi !== apiSig) {
      state.chartSigs.sparkApi = apiSig;
      try { renderSparkline(sparkApiEl, dailyCostVals, '#fbbf24'); } catch (_) {}
    }

    // Cumulative API value curve for ROI / value accumulation sparkline
    let running = 0;
    const cumVals = dailyCostVals.map((v) => {
      running += v;
      return Number(running.toFixed(2));
    });
    const spendSig = cumVals.join(',');
    if (state.chartSigs.sparkSpend !== spendSig) {
      state.chartSigs.sparkSpend = spendSig;
      try { renderSparkline(sparkSpendEl, cumVals, '#34d399'); } catch (_) {}
    }

    // Platform active + velocity profile for fleet sparkline
    const recentSlice = dailyVals.slice(-7);
    const fleetSig = `${recentSlice.join(',')}|${s.active_bots}`;
    if (state.chartSigs.sparkFleet !== fleetSig) {
      state.chartSigs.sparkFleet = fleetSig;
      try { renderSparkline(sparkFleetEl, recentSlice, '#a78bfa'); } catch (_) {}
    }
  }
}

function renderPlatformStrip(data) {
  const strip = document.getElementById('platform-strip');
  if (!strip) return;

  const stripSig = `${state.focusedPlatform || ''}|${data.platforms.map((p) => `${p.id}:${p.tokens}:${p.bots}:${p.active}:${p.api_cost_usd}:${p.actual_usd}`).join(',')}`;
  if (state.domSigs.platformStrip === stripSig) return;
  state.domSigs.platformStrip = stripSig;

  strip.innerHTML = data.platforms.map((p) => {
    const isFocused = state.focusedPlatform === p.id;
    const paidHtml = p.actual_usd <= 0
      ? '<span class="plat-paid-free">Paid $0.00</span>'
      : `<span class="plat-paid-usd">Paid ${fmtMoney(p.actual_usd)}</span>`;

    return `
      <article class="platform-card glass-surface ${isFocused ? 'is-focused' : ''}"
               data-platform="${escHtml(p.id)}" style="--plat-color:${escHtml(p.color)}"
               tabindex="0" role="button" aria-label="Inspect ${escHtml(p.name)} fleet">
        <div class="plat-card-head">
          ${renderLogoWell(p.logo, p.name, p.color)}
          <div class="plat-head-copy">
            <div class="plat-name-row">
              <span class="plat-title">${escHtml(p.name)}</span>
              <span class="share-badge tabular-nums">${fmtPct(p.share_pct)}</span>
            </div>
            <div class="plat-plan">${escHtml(p.plan)}</div>
          </div>
        </div>

        <div class="plat-tok-row tabular-nums">
          <span class="plat-tokens">${fmtTokens(p.tokens)}</span>
          <span class="plat-cache-mini">${fmtPct(p.cache_hit_pct, 0)} cache</span>
        </div>

        <div class="plat-bar-track">
          <div class="plat-bar-fill" style="width:${Math.max(2, Math.min(100, p.share_pct)).toFixed(1)}%"></div>
        </div>

        <div class="plat-bots-row tabular-nums">
          <span class="status-dot ${p.active > 0 ? 'dot-emerald' : 'dot-muted'}"></span>
          <span>${p.active > 0 ? `<strong class="text-emerald">${fmtInt(p.active)} active</strong> · ` : ''}${fmtInt(p.bots)} bots</span>
        </div>

        <div class="plat-finops-foot tabular-nums">
          <span class="plat-api-val">API ${fmtMoney(p.api_cost_usd)}</span>
          ${paidHtml}
        </div>
      </article>
    `;
  }).join('');
}

function renderAnalyticsCharts(data) {
  const s = data.summary;

  // 1. Stacked Multi-Platform Daily Burn
  const burnEl = document.getElementById('chart-stacked-burn');
  const rangeEl = document.getElementById('burn-date-range');
  const burnLegendEl = document.getElementById('burn-legend');

  if (data.daily.length > 0) {
    const firstDate = data.daily[0].date;
    const lastDate = data.daily[data.daily.length - 1].date;
    const peak = Math.max(...data.daily.map((d) => d.tokens), 0);
    if (rangeEl) rangeEl.textContent = `${firstDate} → ${lastDate} · ${data.daily.length} days`;
    if (burnLegendEl) {
      burnLegendEl.innerHTML = `<span class="meta-pill tabular-nums">Peak Day: <strong class="text-cyan">${fmtTokens(peak)}</strong></span>`;
    }
  } else if (rangeEl) {
    rangeEl.textContent = 'Awaiting daily telemetry';
  }

  const stackedSig = JSON.stringify({
    d: data.daily.map((d) => [d.date, d.tokens, d.by_platform]),
    p: data.platforms.map((p) => [p.id, p.color]),
  });
  if (burnEl && state.chartSigs.stackedBurn !== stackedSig) {
    state.chartSigs.stackedBurn = stackedSig;
    try {
      renderStackedBurnChart(burnEl, data.daily, data.platforms);
    } catch (err) {
      console.warn('[charts] renderStackedBurnChart failed:', err);
    }
  }

  // 2. Provider Share Donut (By Tokens vs By API Value)
  const donutEl = document.getElementById('chart-donut');
  const isCostMode = state.donutMode === 'cost';
  const slices = data.platforms.map((p) => ({
    label: p.name,
    value: isCostMode ? p.api_cost_usd : p.tokens,
    color: p.color,
    logo: p.logo,
  }));
  const donutSig = `${state.donutMode}|${slices.map((sl) => `${sl.label}:${sl.value}`).join(',')}`;
  if (donutEl && state.chartSigs.donut !== donutSig) {
    state.chartSigs.donut = donutSig;
    try {
      renderDonutChart(donutEl, slices, {
        centerLabel: isCostMode ? 'API VALUE' : 'TOTAL TOKENS',
        centerValue: isCostMode ? fmtMoney(s.api_cost_usd) : fmtTokens(s.total_tokens),
        formatVal: isCostMode ? fmtMoney : fmtTokens,
      });
    } catch (err) {
      console.warn('[charts] renderDonutChart failed:', err);
    }
  }

  // 3. Prompt Cache Efficiency Gauge
  const gaugeEl = document.getElementById('chart-cache-gauge');
  const cachePill = document.getElementById('cache-hit-pill');
  if (cachePill) cachePill.textContent = `${fmtPct(s.cache_hit_pct)} HIT`;

  const gaugeSig = `${s.cache_hit_pct.toFixed(1)}|${s.cache_saved_usd.toFixed(2)}|${s.uncached_api_cost_usd.toFixed(2)}|${s.api_cost_usd.toFixed(2)}`;
  if (gaugeEl && state.chartSigs.cacheGauge !== gaugeSig) {
    state.chartSigs.cacheGauge = gaugeSig;
    try {
      renderCacheGauge(gaugeEl, {
        cacheHitPct: s.cache_hit_pct,
        cacheSavedUsd: s.cache_saved_usd,
        uncachedUsd: s.uncached_api_cost_usd,
        apiCostUsd: s.api_cost_usd,
      });
    } catch (err) {
      console.warn('[charts] renderCacheGauge failed:', err);
    }
  }
}

function renderTopModelsLeaderboard(data) {
  const container = document.getElementById('top-models-list');
  if (!container) return;

  const top10 = [...data.models]
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  const lbSig = top10.map((m) => `${m.name}:${m.total}:${m.cost_usd}:${m.cache}`).join('|');
  if (state.domSigs.topModels === lbSig) return;
  state.domSigs.topModels = lbSig;

  if (!top10.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-title">No model telemetry recorded yet</div>
        <div class="empty-state-sub">Model lanes will populate automatically as sessions emit token usage.</div>
      </div>
    `;
    return;
  }

  const maxTok = Math.max(1, top10[0].total);

  container.innerHTML = top10.map((m, idx) => {
    const outerWidth = Math.max(4, (m.total / maxTok) * 100);
    const sum = Math.max(1, m.input + m.cache + m.output);
    const inW = (m.input / sum) * 100;
    const cacheW = (m.cache / sum) * 100;
    const outW = (m.output / sum) * 100;

    return `
      <div class="lb-row" data-model-name="${escHtml(m.base_model)}" role="button" tabindex="0"
           title="Inspect ${escHtml(m.name)} in Model Matrix">
        <span class="lb-rank tabular-nums">${String(idx + 1).padStart(2, '0')}</span>

        <div class="lb-identity">
          ${renderLogoWell(m.logo, m.base_model, '#22d3ee', 'logo-well-sm')}
          <div class="lb-names">
            <div class="lb-model-line">
              <span class="model-base-name">${escHtml(m.base_model)}</span>
              <span class="provider-badge">(${escHtml(m.provider)})</span>
            </div>
            <div class="lb-platforms">
              <span>${escHtml(m.platforms.join(' · ') || 'Local')}</span>
            </div>
          </div>
        </div>

        <div class="lb-bar-cell">
          <div class="stacked-bar-track">
            <div class="stacked-bar-inner" style="width:${outerWidth.toFixed(1)}%">
              <div class="comp-in" style="width:${inW.toFixed(1)}%" title="Input: ${fmtTokens(m.input)}"></div>
              <div class="comp-cache" style="width:${cacheW.toFixed(1)}%" title="Cache Read: ${fmtTokens(m.cache)}"></div>
              <div class="comp-out" style="width:${outW.toFixed(1)}%" title="Output: ${fmtTokens(m.output)}"></div>
            </div>
          </div>
          <div class="stacked-bar-meta tabular-nums">
            <span>In ${fmtTokens(m.input)} · Cache ${fmtTokens(m.cache)}</span>
            <span>Out ${fmtTokens(m.output)}</span>
          </div>
        </div>

        <span class="lb-cache-pill tabular-nums">${fmtPct(m.cache_hit_pct, 0)} hit</span>
        <span class="lb-tok tabular-nums">${fmtTokens(m.total)}</span>
        <span class="lb-cost tabular-nums">${fmtMoney(m.cost_usd)}</span>
      </div>
    `;
  }).join('');
}

/* ==========================================================================
   VIEW 2: LIVE FLEET (ALL BOTS & CLOUD THREADS)
   ========================================================================== */

function getFilteredBots(data) {
  const q = state.fleetSearch.trim().toLowerCase();
  const mf = state.fleetModelFilter.trim().toLowerCase();

  let list = data.bots.filter((b) => {
    if (state.fleetPlatform !== 'all' && b.platform !== state.fleetPlatform) return false;
    if (state.fleetStatus === 'subagent') {
      if (!b.is_subagent) return false;
    } else if (state.fleetStatus !== 'all' && b.state !== state.fleetStatus) {
      return false;
    }
    if (mf) {
      const hayM = `${b.model} ${b.base_model} ${b.provider}`.toLowerCase();
      if (!hayM.includes(mf)) return false;
    }
    if (q) {
      const hay = `${b.title} ${b.what_doing} ${b.model} ${b.provider} ${b.platform_name} ${b.id} ${b.raw_id}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const stateRank = { active: 0, recent: 1, idle: 2, killed: 3 };
  list = [...list];
  if (state.fleetSort === 'recent') {
    list.sort((a, b) => b.last_ts - a.last_ts);
  } else if (state.fleetSort === 'tokens') {
    list.sort((a, b) => b.tokens.total - a.tokens.total || b.last_ts - a.last_ts);
  } else if (state.fleetSort === 'cost') {
    list.sort((a, b) => b.api_cost_usd - a.api_cost_usd || b.tokens.total - a.tokens.total);
  } else if (state.fleetSort === 'active') {
    list.sort((a, b) => (stateRank[a.state] ?? 9) - (stateRank[b.state] ?? 9) || b.last_ts - a.last_ts);
  }
  return list;
}

function renderFleetView(data) {
  const bots = data.bots;

  // Platform Filter Pills (with real logos!)
  const platPillsEl = document.getElementById('fleet-platform-pills');
  if (platPillsEl) {
    const platCounts = {};
    for (const b of bots) {
      platCounts[b.platform] = (platCounts[b.platform] || 0) + 1;
    }
    const items = [
      `<button class="filter-pill ${state.fleetPlatform === 'all' ? 'active' : ''}" type="button" data-fleet-plat="all">
        <span>All Platforms</span><span class="pill-cnt">${fmtInt(bots.length)}</span>
      </button>`,
      ...data.platforms.map((p) => `
        <button class="filter-pill ${state.fleetPlatform === p.id ? 'active' : ''}" type="button" data-fleet-plat="${escHtml(p.id)}">
          <img src="${escHtml(p.logo)}" alt="" onerror="this.style.display='none'" />
          <span>${escHtml(p.name)}</span>
          <span class="pill-cnt">${fmtInt(platCounts[p.id] ?? p.bots)}</span>
        </button>
      `),
    ];
    platPillsEl.innerHTML = items.join('');
  }

  // Status Filter Pills
  const statusPillsEl = document.getElementById('fleet-status-pills');
  if (statusPillsEl) {
    const scoped = state.fleetPlatform === 'all' ? bots : bots.filter((b) => b.platform === state.fleetPlatform);
    const counts = {
      all: scoped.length,
      active: scoped.filter((b) => b.state === 'active').length,
      recent: scoped.filter((b) => b.state === 'recent').length,
      idle: scoped.filter((b) => b.state === 'idle').length,
      subagent: scoped.filter((b) => b.is_subagent).length,
    };
    const defs = [
      { id: 'all', label: 'All' },
      { id: 'active', label: 'Active', dot: 'dot-emerald' },
      { id: 'recent', label: 'Recent', dot: 'dot-cyan' },
      { id: 'idle', label: 'Idle', dot: 'dot-muted' },
      { id: 'subagent', label: 'Subagents' },
    ];
    statusPillsEl.innerHTML = defs.map((d) => `
      <button class="filter-pill ${state.fleetStatus === d.id ? 'active' : ''}" type="button" data-fleet-status="${d.id}">
        ${d.dot ? `<span class="status-dot ${d.dot}"></span>` : ''}
        <span>${d.label}</span>
        <span class="pill-cnt">${fmtInt(counts[d.id])}</span>
      </button>
    `).join('');
  }

  // Active secondary filter strip (e.g. model jump filter)
  const activeFilterStrip = document.getElementById('fleet-active-filters');
  if (activeFilterStrip) {
    if (state.fleetModelFilter) {
      activeFilterStrip.classList.remove('hidden');
      activeFilterStrip.innerHTML = `
        <span class="text-muted">Active Filter:</span>
        <span class="filter-tag">
          Model: ${escHtml(state.fleetModelFilter)}
          <button type="button" id="clear-fleet-model-filter" aria-label="Remove model filter">×</button>
        </span>
      `;
    } else {
      activeFilterStrip.classList.add('hidden');
      activeFilterStrip.innerHTML = '';
    }
  }

  const filtered = getFilteredBots(data);
  const shown = filtered.slice(0, state.fleetLimit);

  const countMeta = document.getElementById('fleet-count-meta');
  if (countMeta) {
    countMeta.textContent = `Showing ${fmtInt(shown.length)} of ${fmtInt(filtered.length)} matching (${fmtInt(data.summary.total_bots)} total)`;
  }

  const contentEl = document.getElementById('fleet-content');
  const pagEl = document.getElementById('fleet-pagination');
  if (!contentEl) return;

  const fleetSig = `${state.fleetViewMode}|${filtered.length}|${shown.map((b) => `${b.id}:${b.state}:${b.tokens.total}:${b.age_sec}:${b.what_doing}`).join('|')}`;
  if (state.domSigs.fleetContent === fleetSig) return;
  state.domSigs.fleetContent = fleetSig;

  if (!shown.length) {
    contentEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-title">No bots match your current filters</div>
        <div class="empty-state-sub">Try clearing the search query or switching platform / status filters.</div>
      </div>
    `;
    pagEl?.classList.add('hidden');
    return;
  }

  if (state.fleetViewMode === 'grid') {
    contentEl.innerHTML = `
      <div class="fleet-grid">
        ${shown.map((b) => renderBotCard(b)).join('')}
      </div>
    `;
  } else {
    contentEl.innerHTML = `
      <article class="panel glass-surface" style="padding:0;overflow:hidden">
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Session / Thread</th>
                <th>Status</th>
                <th>Live Telemetry</th>
                <th>Model (Provider)</th>
                <th class="num">Age</th>
                <th class="num">Tokens</th>
                <th class="num">API Value</th>
              </tr>
            </thead>
            <tbody>
              ${shown.map((b) => renderBotTableRow(b)).join('')}
            </tbody>
          </table>
        </div>
      </article>
    `;
  }

  // Pagination footer
  if (pagEl) {
    const remaining = filtered.length - shown.length;
    if (remaining > 0) {
      pagEl.classList.remove('hidden');
      pagEl.innerHTML = `
        <button class="glass-btn glass-btn-accent" type="button" data-fleet-more="60">
          Load 60 More (${fmtInt(remaining)} remaining)
        </button>
        <button class="glass-btn" type="button" data-fleet-more="all">
          Show All ${fmtInt(filtered.length)}
        </button>
      `;
    } else {
      pagEl.classList.add('hidden');
      pagEl.innerHTML = '';
    }
  }
}

function renderBotCard(b) {
  const modelDisplay = b.provider
    ? `${escHtml(b.base_model)} <span class="provider-badge">(${escHtml(b.provider)})</span>`
    : escHtml(b.model);

  return `
    <article class="bot-card glass-surface state-${escHtml(b.state)}"
             data-bot-id="${escHtml(b.id)}" style="--plat-color:${escHtml(b.platform_color)}"
             role="button" tabindex="0">
      <div class="bot-card-head">
        <div class="bot-card-id">
          <div class="dual-logo-stack">
            ${renderLogoWell(b.platform_logo, b.platform_name, b.platform_color, 'logo-well-sm')}
            ${renderLogoWell(b.model_logo, b.base_model, '#94a3b8', 'logo-well-xs', 'logo-secondary')}
          </div>
          <div class="bot-title-wrap">
            <div class="bot-title">${escHtml(b.title)}</div>
            <div class="bot-sub-tags">
              <span class="mono-sm text-secondary">${modelDisplay}</span>
              ${b.is_subagent ? '<span class="subagent-tag">SUBAGENT</span>' : ''}
            </div>
          </div>
        </div>
        ${renderStateBadge(b.state)}
      </div>

      <div class="bot-telemetry-box">${escHtml(b.what_doing)}</div>

      <div class="bot-card-foot tabular-nums">
        <div>
          <div class="bot-tok-main">${fmtTokens(b.tokens.total)} <span class="text-muted" style="font-size:10px;font-weight:500">tok</span></div>
          <div class="bot-tok-split">In ${fmtTokens(b.tokens.input)} · Cache ${fmtTokens(b.tokens.cache)} · Out ${fmtTokens(b.tokens.output)}</div>
        </div>
        <div class="bot-foot-right">
          <div class="bot-cost-val">${fmtMoney(b.api_cost_usd)}</div>
          <div class="bot-age">${fmtAge(b.age_sec)}${b.step_count > 0 ? ` · ${fmtInt(b.step_count)} steps` : ''}</div>
        </div>
      </div>
    </article>
  `;
}

function renderBotTableRow(b) {
  return `
    <tr class="clickable-row" data-bot-id="${escHtml(b.id)}">
      <td>
        <div class="cell-entity">
          <div class="dual-logo-stack">
            ${renderLogoWell(b.platform_logo, b.platform_name, b.platform_color, 'logo-well-xs')}
            ${renderLogoWell(b.model_logo, b.base_model, '#94a3b8', 'logo-well-xs', 'logo-secondary')}
          </div>
          <div>
            <div class="cell-entity-title">${escHtml(b.title)}</div>
            <div class="cell-entity-sub">${escHtml(b.platform_name)}${b.is_subagent ? ' · SUBAGENT' : ''}${b.step_count > 0 ? ` · ${fmtInt(b.step_count)} steps` : ''}</div>
          </div>
        </div>
      </td>
      <td>${renderStateBadge(b.state)}</td>
      <td><div class="table-activity-snippet" title="${escHtml(b.what_doing)}">${escHtml(b.what_doing)}</div></td>
      <td>
        <span class="text-primary" style="font-weight:600">${escHtml(b.base_model)}</span>
        ${b.provider ? `<span class="provider-badge" style="margin-left:5px">(${escHtml(b.provider)})</span>` : ''}
      </td>
      <td class="num">${fmtAge(b.age_sec)}</td>
      <td class="num"><strong class="text-cyan">${fmtTokens(b.tokens.total)}</strong></td>
      <td class="num"><strong class="text-amber">${fmtMoney(b.api_cost_usd)}</strong></td>
    </tr>
  `;
}

/* ==========================================================================
   VIEW 3: FINOPS & ROI ECONOMICS
   ========================================================================== */

function renderFinopsView(data) {
  const s = data.summary;

  // Executive Savings Hero Banner
  const paidEl = document.getElementById('finops-hero-paid');
  const projEl = document.getElementById('finops-hero-projected');
  const annualEl = document.getElementById('finops-hero-annual');
  const roiEl = document.getElementById('finops-hero-roi');

  if (paidEl) paidEl.textContent = `${fmtMoney(s.actual_spend_usd)}/mo`;
  if (projEl) projEl.textContent = `${fmtMoney(s.projected_monthly_usd)}/mo`;
  if (annualEl) annualEl.textContent = `${fmtMoneyCompact(s.projected_annual_savings_usd)}/yr`;
  if (roiEl) roiEl.textContent = `${s.roi_multiple.toFixed(1)}x`;

  // 3-Layer Visual Cost Comparison Bars
  const barsEl = document.getElementById('finops-compare-bars');
  if (barsEl) {
    const maxUsd = Math.max(1, s.uncached_api_cost_usd, s.api_cost_usd, s.actual_spend_usd);
    const rows = [
      {
        label: 'Actual Out-of-Pocket Paid',
        val: s.actual_spend_usd,
        pct: Math.max(2, (s.actual_spend_usd / maxUsd) * 100),
        grad: 'linear-gradient(90deg, #10b981, #34d399)',
        textCls: 'text-emerald',
      },
      {
        label: 'Net Cached API Value',
        val: s.api_cost_usd,
        pct: Math.max(3, (s.api_cost_usd / maxUsd) * 100),
        grad: 'linear-gradient(90deg, #06b6d4, #fbbf24)',
        textCls: 'text-amber',
      },
      {
        label: 'Uncached Raw API Value',
        val: s.uncached_api_cost_usd,
        pct: 100,
        grad: 'linear-gradient(90deg, #8b5cf6, #f43f5e)',
        textCls: 'text-violet',
      },
    ];
    barsEl.innerHTML = rows.map((r) => `
      <div class="compare-row">
        <span class="compare-label">${r.label}</span>
        <div class="compare-track">
          <div class="compare-fill" style="width:${r.pct.toFixed(1)}%;background:${r.grad}"></div>
        </div>
        <span class="compare-val tabular-nums ${r.textCls}">${fmtMoney(r.val)}</span>
      </div>
    `).join('');
  }

  // Mini FinOps KPI strip inside Hero
  const heroMetricsEl = document.getElementById('finops-hero-metrics');
  if (heroMetricsEl) {
    const netObservedSavings = Math.max(0, s.api_cost_usd - s.actual_spend_usd);
    const totalAvoided = Math.max(0, s.uncached_api_cost_usd - s.actual_spend_usd);
    heroMetricsEl.innerHTML = `
      <div class="hero-mini-stat">
        <div class="hero-mini-label">Observed API Value</div>
        <div class="hero-mini-val text-amber">${fmtMoney(s.api_cost_usd)}</div>
      </div>
      <div class="hero-mini-stat">
        <div class="hero-mini-label">Prompt Cache Saved</div>
        <div class="hero-mini-val text-violet">${fmtMoney(s.cache_saved_usd)}</div>
      </div>
      <div class="hero-mini-stat">
        <div class="hero-mini-label">Net Plan Arbitrage</div>
        <div class="hero-mini-val text-emerald">${fmtMoney(netObservedSavings)}</div>
      </div>
      <div class="hero-mini-stat">
        <div class="hero-mini-label">Total Cost Avoided</div>
        <div class="hero-mini-val text-cyan">${fmtMoney(totalAvoided)}</div>
      </div>
      <div class="hero-mini-stat">
        <div class="hero-mini-label">Telemetry Window</div>
        <div class="hero-mini-val">${fmtInt(s.days_active)}d · ${fmtTokens(s.tokens_per_day_avg)}/d</div>
      </div>
    `;
  }

  // Platform Economics Breakdown Table
  const tbody = document.getElementById('finops-platform-tbody');
  const tfoot = document.getElementById('finops-platform-tfoot');
  if (tbody && tfoot) {
    let sumTok = 0, sumUncached = 0, sumSaved = 0, sumApi = 0, sumPaid = 0;

    tbody.innerHTML = data.platforms.map((p) => {
      const netSav = p.api_cost_usd - p.actual_usd;
      sumTok += p.tokens;
      sumUncached += p.uncached_cost_usd;
      sumSaved += p.saved_usd;
      sumApi += p.api_cost_usd;
      sumPaid += p.actual_usd;

      return `
        <tr class="clickable-row" data-jump-plat="${escHtml(p.id)}">
          <td>
            <div class="cell-entity">
              ${renderLogoWell(p.logo, p.name, p.color, 'logo-well-xs')}
              <span class="cell-entity-title">${escHtml(p.name)}</span>
            </div>
          </td>
          <td>${escHtml(p.plan)}</td>
          <td class="num"><strong class="text-primary">${fmtTokens(p.tokens)}</strong></td>
          <td class="num"><span class="text-violet">${fmtPct(p.cache_hit_pct)}</span></td>
          <td class="num">${fmtMoney(p.uncached_cost_usd)}</td>
          <td class="num"><span class="text-cyan">${fmtMoney(p.saved_usd)}</span></td>
          <td class="num"><strong class="text-amber">${fmtMoney(p.api_cost_usd)}</strong></td>
          <td class="num">${p.actual_usd <= 0 ? '<span class="text-emerald">$0.00</span>' : fmtMoney(p.actual_usd)}</td>
          <td class="num"><strong class="${netSav >= 0 ? 'text-emerald' : 'text-rose'}">${netSav >= 0 ? '+' : ''}${fmtMoney(netSav)}</strong></td>
        </tr>
      `;
    }).join('');

    const totalNet = sumApi - sumPaid;
    tfoot.innerHTML = `
      <tr>
        <td colspan="2">TOTAL ACROSS ALL 5 PLATFORMS</td>
        <td class="num">${fmtTokens(sumTok)}</td>
        <td class="num text-violet">${fmtPct(s.cache_hit_pct)}</td>
        <td class="num">${fmtMoney(sumUncached)}</td>
        <td class="num text-cyan">${fmtMoney(sumSaved)}</td>
        <td class="num text-amber">${fmtMoney(sumApi)}</td>
        <td class="num">${fmtMoney(sumPaid)}</td>
        <td class="num text-emerald">${totalNet >= 0 ? '+' : ''}${fmtMoney(totalNet)}</td>
      </tr>
    `;
  }

  // Live LiteLLM Rate Card Table
  renderRateCardTable(data);

  // Capy Live Cloud Sync Status Card
  const capyCard = document.getElementById('capy-sync-status-card');
  if (capyCard) {
    const capyPlat = data.platforms.find((p) => p.id === 'capy');
    const capyLogo = capyPlat?.logo || './static/logos/capy.svg';
    capyCard.innerHTML = `
      <div class="capy-sync-head">
        <div class="capy-sync-id">
          ${renderLogoWell(capyLogo, 'Capy', '#fb923c', 'logo-well-sm')}
          <div>
            <h3 class="panel-title">CAPY CLOUD TELEMETRY</h3>
            <div class="panel-sub">Automated systemd timer bridge</div>
          </div>
        </div>
        <span class="auto-sync-badge">
          <span class="status-dot dot-emerald"></span>
          AUTO 60s
        </span>
      </div>

      <div class="capy-kv-list">
        <div class="capy-kv">
          <span>Background Daemon</span>
          <strong class="text-emerald">capy-sync.timer · Active</strong>
        </div>
        <div class="capy-kv">
          <span>Last Cloud Sync</span>
          <strong>${escHtml(s.capy_last_sync || 'Waiting for sync…')}</strong>
        </div>
        <div class="capy-kv">
          <span>API Source</span>
          <strong class="text-orange">${escHtml(s.capy_source || 'api.capy.ai/api/v1')}</strong>
        </div>
        <div class="capy-kv">
          <span>Capy Tokens Tracked</span>
          <strong class="text-cyan">${fmtTokens(capyPlat?.tokens || 0)}</strong>
        </div>
        <div class="capy-kv">
          <span>Cloud Threads &amp; Captains</span>
          <strong>${fmtInt(capyPlat?.bots || 0)} (${fmtInt(capyPlat?.active || 0)} active)</strong>
        </div>
        <div class="capy-kv">
          <span>Cloud Credits Charged</span>
          <strong class="text-emerald">${fmtMoney(capyPlat?.actual_usd || 0)} (Free Tier)</strong>
        </div>
      </div>
    `;
  }
}

function renderRateCardTable(data) {
  const tbody = document.getElementById('finops-ratecard-tbody');
  const countEl = document.getElementById('rate-card-count');
  if (!tbody) return;

  const q = state.rateCardSearch.trim().toLowerCase();
  const rows = data.rate_card.filter((r) => {
    if (!q) return true;
    return `${r.model} ${r.source}`.toLowerCase().includes(q);
  });

  if (countEl) countEl.textContent = `${fmtInt(rows.length)} models`;

  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:24px" class="text-muted">No matching rate card entries</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map((r) => {
    const isLite = r.source.toLowerCase().includes('litellm') || r.source.toLowerCase().includes('t3');
    return `
      <tr>
        <td>
          <div class="cell-entity">
            ${renderLogoWell(r.logo, r.model, '#22d3ee', 'logo-well-xs')}
            <span class="cell-entity-title">${escHtml(r.model)}</span>
          </div>
        </td>
        <td class="num text-cyan">${fmtRate(r.input_per_1m)}</td>
        <td class="num text-violet">${fmtRate(r.cache_per_1m)}</td>
        <td class="num text-emerald">${fmtRate(r.output_per_1m)}</td>
        <td><span class="source-badge ${isLite ? 'source-litellm' : 'source-fallback'}">${escHtml(r.source)}</span></td>
      </tr>
    `;
  }).join('');
}

/* ==========================================================================
   VIEW 4: MODEL INTELLIGENCE MATRIX
   ========================================================================== */

function renderModelsView(data) {
  const models = data.models;

  // Populate platform select options once/dynamically without losing selection
  const platSelect = document.getElementById('matrix-platform-filter');
  if (platSelect) {
    const platNames = Array.from(new Set(models.flatMap((m) => m.platforms))).sort();
    const sig = platNames.join('|');
    if (platSelect.dataset.sig !== sig) {
      platSelect.dataset.sig = sig;
      const cur = state.matrixPlatform;
      platSelect.innerHTML = `<option value="all">All Platforms</option>` +
        platNames.map((pn) => `<option value="${escHtml(pn)}">${escHtml(pn)}</option>`).join('');
      platSelect.value = platNames.includes(cur) ? cur : 'all';
    }
  }

  // Provider Filter Pills
  const provPills = document.getElementById('matrix-provider-pills');
  if (provPills) {
    const provCounts = new Map();
    for (const m of models) {
      provCounts.set(m.provider, (provCounts.get(m.provider) || 0) + 1);
    }
    const sortedProvs = Array.from(provCounts.entries()).sort((a, b) => b[1] - a[1]);
    provPills.innerHTML = [
      `<button class="filter-pill ${state.matrixProvider === 'all' ? 'active' : ''}" type="button" data-matrix-prov="all">
        <span>All Providers</span><span class="pill-cnt">${fmtInt(models.length)}</span>
      </button>`,
      ...sortedProvs.map(([prov, cnt]) => `
        <button class="filter-pill ${state.matrixProvider === prov ? 'active' : ''}" type="button" data-matrix-prov="${escHtml(prov)}">
          <span>${escHtml(prov)}</span><span class="pill-cnt">${fmtInt(cnt)}</span>
        </button>
      `),
    ].join('');
  }

  // Filter & Sort models
  const q = state.matrixSearch.trim().toLowerCase();
  let filtered = models.filter((m) => {
    if (state.matrixProvider !== 'all' && m.provider !== state.matrixProvider) return false;
    if (state.matrixPlatform !== 'all' && !m.platforms.includes(state.matrixPlatform)) return false;
    if (q) {
      const hay = `${m.name} ${m.base_model} ${m.provider} ${m.platforms.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const dir = state.matrixSortDir === 'asc' ? 1 : -1;
  const key = state.matrixSortKey;
  filtered = [...filtered].sort((a, b) => {
    if (key === 'name') {
      return a.name.localeCompare(b.name) * dir;
    }
    return (safeNum(a[key]) - safeNum(b[key])) * dir;
  });

  // Update Sort Header Indicators
  document.querySelectorAll('#matrix-thead th.sortable').forEach((th) => {
    const isThis = th.dataset.sort === key;
    th.classList.toggle('active-sort', isThis);
    const ind = th.querySelector('.sort-ind');
    if (ind) ind.textContent = isThis ? (state.matrixSortDir === 'asc' ? '▲' : '▼') : '';
  });

  // Summary Strip
  const totalTok = filtered.reduce((acc, m) => acc + m.total, 0);
  const totalCost = filtered.reduce((acc, m) => acc + m.cost_usd, 0);
  const totalSaved = filtered.reduce((acc, m) => acc + m.saved_usd, 0);
  const effPer1M = totalTok > 0 ? (totalCost / totalTok) * 1e6 : 0;

  const summaryStrip = document.getElementById('matrix-summary-strip');
  if (summaryStrip) {
    summaryStrip.innerHTML = `
      <div class="matrix-stat-card glass-surface">
        <div class="matrix-stat-label">Model (Provider) Lanes</div>
        <div class="matrix-stat-val tabular-nums">${fmtInt(filtered.length)}</div>
      </div>
      <div class="matrix-stat-card glass-surface">
        <div class="matrix-stat-label">Matched Token Volume</div>
        <div class="matrix-stat-val text-cyan tabular-nums">${fmtTokens(totalTok)}</div>
      </div>
      <div class="matrix-stat-card glass-surface">
        <div class="matrix-stat-label">Blended Effective $/1M</div>
        <div class="matrix-stat-val text-violet tabular-nums">${fmtRate(effPer1M)}</div>
      </div>
      <div class="matrix-stat-card glass-surface">
        <div class="matrix-stat-label">Est. API Value (Saved)</div>
        <div class="matrix-stat-val text-amber tabular-nums">${fmtMoney(totalCost)} <span class="mono-sm text-emerald">(+${fmtMoney(totalSaved)})</span></div>
      </div>
    `;
  }

  const countMeta = document.getElementById('matrix-count-meta');
  if (countMeta) countMeta.textContent = `${fmtInt(filtered.length)} of ${fmtInt(models.length)} lanes`;

  const tbody = document.getElementById('matrix-tbody');
  if (!tbody) return;

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:34px" class="text-muted">No model lanes match your current filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((m) => {
    const platChips = m.platforms.map((plName) => {
      const pid = plName.toLowerCase();
      const meta = getPlatformMeta(pid);
      return `<span class="mini-plat-chip"><img src="${escHtml(meta.logo)}" alt="" onerror="this.style.display='none'" />${escHtml(plName)}</span>`;
    }).join('');

    return `
      <tr class="clickable-row" data-matrix-model="${escHtml(m.base_model)}" title="View bots running ${escHtml(m.base_model)}">
        <td>
          <div class="cell-entity">
            ${renderLogoWell(m.logo, m.base_model, '#22d3ee', 'logo-well-sm')}
            <div>
              <div class="lb-model-line">
                <span class="cell-entity-title">${escHtml(m.base_model)}</span>
                <span class="provider-badge">(${escHtml(m.provider)})</span>
              </div>
              <div class="cell-entity-sub">${fmtPct(m.share_pct)} of total burn</div>
            </div>
          </div>
        </td>
        <td><div class="platform-chip-row">${platChips || '<span class="text-muted">—</span>'}</div></td>
        <td class="num text-cyan">${fmtTokens(m.input)}</td>
        <td class="num text-violet">${fmtTokens(m.cache)}</td>
        <td class="num text-emerald">${fmtTokens(m.output)}</td>
        <td class="num">
          <div class="cache-hit-cell">
            <span>${fmtPct(m.cache_hit_pct)}</span>
            <div class="cache-mini-track">
              <div class="cache-mini-fill" style="width:${Math.min(100, m.cache_hit_pct).toFixed(1)}%"></div>
            </div>
          </div>
        </td>
        <td class="num"><strong class="text-primary">${fmtTokens(m.total)}</strong></td>
        <td class="num">${fmtRate(m.effective_per_1m_usd)}</td>
        <td class="num">
          <strong class="text-amber">${fmtMoney(m.cost_usd)}</strong>
          ${m.saved_usd > 0 ? `<div class="cell-entity-sub text-emerald">saved ${fmtMoney(m.saved_usd)}</div>` : ''}
        </td>
      </tr>
    `;
  }).join('');
}

/* ==========================================================================
   SLIDE-OVER BOT TELEMETRY INSPECTOR DRAWER
   ========================================================================== */

function openBotDrawer(botId) {
  state.drawerBotId = botId;
  state.drawerStepsSig = '';
  state.drawerLastFetchAt = 0;

  const backdrop = document.getElementById('drawer-backdrop');
  const drawer = document.getElementById('bot-drawer');
  backdrop?.classList.add('open');
  backdrop?.setAttribute('aria-hidden', 'false');
  drawer?.classList.add('open');
  drawer?.setAttribute('aria-hidden', 'false');

  renderBotDrawerMeta();
  fetchBotSteps(botId, true);
}

function closeBotDrawer() {
  state.drawerBotId = null;
  state.drawerStepsSig = '';

  const backdrop = document.getElementById('drawer-backdrop');
  const drawer = document.getElementById('bot-drawer');
  backdrop?.classList.remove('open');
  backdrop?.setAttribute('aria-hidden', 'true');
  drawer?.classList.remove('open');
  drawer?.setAttribute('aria-hidden', 'true');
}

function renderBotDrawerMeta() {
  if (!state.drawerBotId || !state.data) return;
  const bot = state.data.bots.find((b) => b.id === state.drawerBotId);
  if (!bot) return;

  const logosEl = document.getElementById('drawer-logos');
  const titleEl = document.getElementById('drawer-title');
  const badgesEl = document.getElementById('drawer-badges');
  const idEl = document.getElementById('drawer-id-text');
  const actEl = document.getElementById('drawer-activity-box');
  const metaRow = document.getElementById('drawer-meta-row');
  const wfEl = document.getElementById('drawer-waterfall');
  const costBar = document.getElementById('drawer-cost-bar');

  if (logosEl) {
    logosEl.innerHTML = `
      <div class="dual-logo-stack">
        ${renderLogoWell(bot.platform_logo, bot.platform_name, bot.platform_color)}
        ${renderLogoWell(bot.model_logo, bot.base_model, '#94a3b8', 'logo-well-xs', 'logo-secondary')}
      </div>
    `;
  }
  if (titleEl) titleEl.textContent = bot.title;
  if (badgesEl) {
    badgesEl.innerHTML = `
      ${renderStateBadge(bot.state)}
      <span class="provider-badge">${escHtml(bot.base_model)}${bot.provider ? ` (${escHtml(bot.provider)})` : ''}</span>
      ${bot.is_subagent ? '<span class="subagent-tag">SUBAGENT</span>' : ''}
    `;
  }
  if (idEl) idEl.textContent = bot.id;
  if (actEl) actEl.textContent = bot.what_doing;
  if (metaRow) {
    metaRow.innerHTML = `
      <span>Platform: <strong class="text-primary">${escHtml(bot.platform_name)}</strong></span>
      <span>Updated: <strong class="text-cyan">${fmtAge(bot.age_sec)}</strong></span>
      <span>Steps: <strong class="text-primary">${fmtInt(bot.step_count)}</strong></span>
    `;
  }

  const inPlusCache = bot.tokens.input + bot.tokens.cache;
  const botCachePct = inPlusCache > 0 ? (bot.tokens.cache / inPlusCache) * 100 : 0;

  if (wfEl) {
    wfEl.innerHTML = `
      <div class="wf-cell">
        <div class="wf-label">Total Tokens</div>
        <div class="wf-val text-cyan">${fmtTokens(bot.tokens.total)}</div>
        <div class="wf-sub">${fmtInt(bot.tokens.total)} exact</div>
      </div>
      <div class="wf-cell">
        <div class="wf-label">Uncached Input</div>
        <div class="wf-val">${fmtTokens(bot.tokens.input)}</div>
        <div class="wf-sub">${fmtInt(bot.tokens.input)} prompt</div>
      </div>
      <div class="wf-cell">
        <div class="wf-label">Cache Read</div>
        <div class="wf-val text-violet">${fmtTokens(bot.tokens.cache)}</div>
        <div class="wf-sub">${fmtPct(botCachePct)} cache hit</div>
      </div>
      <div class="wf-cell">
        <div class="wf-label">Output Tokens</div>
        <div class="wf-val text-emerald">${fmtTokens(bot.tokens.output)}</div>
        <div class="wf-sub">${fmtInt(bot.tokens.output)} generated</div>
      </div>
    `;
  }

  if (costBar) {
    costBar.innerHTML = `
      <span>Est. API Cost: <strong class="text-amber">${fmtMoney(bot.api_cost_usd)}</strong></span>
      <span>Actual Spend: <strong class="text-emerald">${fmtMoney(bot.actual_cost_usd)}</strong></span>
    `;
  }
}

async function fetchBotSteps(botId, forceLoading = false) {
  if (!botId || state.drawerFetchInFlight) return;
  const timelineEl = document.getElementById('drawer-timeline');
  const statusEl = document.getElementById('drawer-steps-status');
  if (!timelineEl) return;

  if (forceLoading) {
    timelineEl.innerHTML = `<div class="skeleton-row"></div><div class="skeleton-row"></div><div class="skeleton-row"></div>`;
  }

  state.drawerFetchInFlight = true;
  if (statusEl) statusEl.textContent = 'Syncing…';

  try {
    let payload;
    if (state.demoMode) {
      payload = { id: botId, steps: getDemoStepsForBot(botId) };
    } else {
      const res = await fetch(`./api/bot/${encodeURIComponent(botId)}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      payload = await res.json();
    }
    if (state.drawerBotId !== botId) return; // user closed or switched

    const steps = Array.isArray(payload.steps) ? payload.steps : [];
    const sig = JSON.stringify(steps.map((st) => [st.step, st.type, st.tokens, st.summary, st.created_at]));

    if (statusEl) statusEl.textContent = `Live · ${fmtInt(steps.length)} events`;
    state.drawerLastFetchAt = Date.now();

    if (sig === state.drawerStepsSig) return;
    state.drawerStepsSig = sig;

    if (!steps.length) {
      timelineEl.innerHTML = `<div class="text-muted mono-sm" style="padding:12px 0">No step events recorded for this session.</div>`;
      return;
    }

    timelineEl.innerHTML = steps.map((st, idx) => {
      const stepLabel = st.step !== undefined && st.step !== '' && st.step !== null
        ? `#${st.step}`
        : `#${steps.length - idx}`;
      const tokPart = safeNum(st.tokens) > 0 ? `${fmtTokens(st.tokens)} tok` : '';
      const costPart = safeNum(st.cost_usd) > 0 ? ` · ${fmtMoney(st.cost_usd)}` : '';
      const modelPart = st.model ? `<span class="provider-badge">${escHtml(st.model)}</span>` : '';

      return `
        <div class="tl-item">
          <div class="tl-head">
            <div class="tl-head-left">
              <span class="tl-step">${escHtml(stepLabel)}</span>
              ${st.type ? `<span class="tl-type">${escHtml(st.type)}</span>` : ''}
              ${modelPart}
            </div>
            ${(tokPart || costPart) ? `<span class="tl-metrics tabular-nums">${tokPart}${costPart}</span>` : ''}
          </div>
          <div class="tl-summary">${escHtml(st.summary || 'Event recorded')}</div>
          ${st.created_at ? `<div class="tl-ts">${escHtml(st.created_at)}</div>` : ''}
        </div>
      `;
    }).join('');
  } catch (err) {
    if (state.drawerBotId === botId) {
      if (statusEl) statusEl.textContent = 'Offline';
      if (forceLoading) {
        timelineEl.innerHTML = `<div class="text-muted mono-sm" style="padding:10px 0">Unable to load session steps (${escHtml(err.message)}).</div>`;
      }
    }
  } finally {
    state.drawerFetchInFlight = false;
  }
}

/* ==========================================================================
   ⌘K COMMAND PALETTE
   ========================================================================== */

function openCommandPalette() {
  state.cmdkOpen = true;
  state.cmdkActiveIdx = 0;

  const backdrop = document.getElementById('cmdk-backdrop');
  const input = document.getElementById('cmdk-input');
  backdrop?.classList.add('open');
  backdrop?.setAttribute('aria-hidden', 'false');

  if (input) {
    input.value = state.cmdkQuery;
    renderCommandPaletteResults();
    requestAnimationFrame(() => {
      input.focus();
      input.select();
    });
  }
}

function closeCommandPalette() {
  state.cmdkOpen = false;
  const backdrop = document.getElementById('cmdk-backdrop');
  backdrop?.classList.remove('open');
  backdrop?.setAttribute('aria-hidden', 'true');
}

function buildCommandPaletteItems(query) {
  const q = query.trim().toLowerCase();
  const data = state.data;
  const items = [];

  const matches = (text) => !q || String(text || '').toLowerCase().includes(q);

  // 1. Views & Quick Actions
  const navItems = [
    { group: 'Navigation & Actions', title: 'Command Deck', sub: '3D Constellation, KPIs & Analytics', meta: 'View 1', iconType: 'nav', run: () => switchView('overview') },
    { group: 'Navigation & Actions', title: 'Live Fleet', sub: 'Browse all live agents & cloud threads', meta: 'View 2', iconType: 'nav', run: () => switchView('fleet') },
    { group: 'Navigation & Actions', title: 'FinOps & ROI Economics', sub: 'Billing arbitrage, cache savings & rate cards', meta: 'View 3', iconType: 'nav', run: () => switchView('finops') },
    { group: 'Navigation & Actions', title: 'Model Intelligence Matrix', sub: 'Sortable Model (Provider) telemetry table', meta: 'View 4', iconType: 'nav', run: () => switchView('models') },
    { group: 'Navigation & Actions', title: state.paused ? 'Resume Live SSE Stream' : 'Pause Live SSE Stream', sub: 'Toggle real-time telemetry updates', meta: 'Action', iconType: 'act', run: () => togglePause() },
    { group: 'Navigation & Actions', title: 'Toggle 3D Auto-Orbit', sub: 'Start or stop constellation orbital drift', meta: '3D', iconType: 'act', run: () => toggleAutoOrbit() },
    { group: 'Navigation & Actions', title: 'Reset 3D Constellation View', sub: 'Return to Orbital camera & clear focus', meta: '3D', iconType: 'act', run: () => resetCameraView() },
    { group: 'Navigation & Actions', title: 'Refresh Telemetry Now', sub: 'Fetch fresh snapshot from localhost API', meta: 'Action', iconType: 'act', run: () => manualRefresh() },
  ];

  for (const item of navItems) {
    if (matches(`${item.title} ${item.sub} ${item.meta}`)) items.push(item);
  }

  if (data) {
    // 2. Platforms
    for (const p of data.platforms) {
      if (matches(`${p.name} ${p.id} ${p.plan} platform`)) {
        items.push({
          group: 'Platforms',
          title: p.name,
          sub: `${p.plan} · ${fmtInt(p.bots)} bots (${fmtInt(p.active)} active)`,
          meta: fmtTokens(p.tokens),
          logo: p.logo,
          run: () => jumpToPlatformFleet(p.id),
        });
      }
    }

    // 3. Models (up to 8 matches)
    let mCount = 0;
    for (const m of data.models) {
      if (mCount >= 8) break;
      if (matches(`${m.name} ${m.base_model} ${m.provider} ${m.platforms.join(' ')}`)) {
        items.push({
          group: 'Models',
          title: m.base_model,
          sub: `(${m.provider}) · ${m.platforms.join(', ')}`,
          meta: `${fmtTokens(m.total)} · ${fmtMoney(m.cost_usd)}`,
          logo: m.logo,
          run: () => jumpToModelMatrix(m.base_model),
        });
        mCount++;
      }
    }

    // 4. Bots (up to 10 matches)
    let bCount = 0;
    for (const b of data.bots) {
      if (bCount >= 10) break;
      if (matches(`${b.title} ${b.what_doing} ${b.model} ${b.platform_name} ${b.id}`)) {
        items.push({
          group: 'Live Fleet Sessions',
          title: b.title,
          sub: `${b.platform_name} · ${b.base_model} · ${b.state.toUpperCase()}`,
          meta: fmtTokens(b.tokens.total),
          logo: b.platform_logo,
          run: () => {
            openBotDrawer(b.id);
          },
        });
        bCount++;
      }
    }
  }

  return items;
}

function renderCommandPaletteResults() {
  const resultsEl = document.getElementById('cmdk-results');
  const countEl = document.getElementById('cmdk-count');
  const clearBtn = document.getElementById('cmdk-clear');
  if (!resultsEl) return;

  clearBtn?.classList.toggle('hidden', !state.cmdkQuery);

  const items = buildCommandPaletteItems(state.cmdkQuery);
  state.cmdkItems = items;
  if (state.cmdkActiveIdx >= items.length) state.cmdkActiveIdx = Math.max(0, items.length - 1);

  if (countEl) countEl.textContent = `${fmtInt(items.length)} result${items.length === 1 ? '' : 's'}`;

  if (!items.length) {
    resultsEl.innerHTML = `<div class="empty-state" style="border:none;background:transparent"><div class="empty-state-title">No matching commands or telemetry</div><div class="empty-state-sub">Try searching a platform, model, provider, or session title.</div></div>`;
    return;
  }

  let html = '';
  let lastGroup = '';
  items.forEach((item, idx) => {
    if (item.group !== lastGroup) {
      lastGroup = item.group;
      html += `<div class="cmdk-group-label">${escHtml(item.group)}</div>`;
    }
    const iconHtml = item.logo
      ? `<span class="cmdk-item-icon"><img src="${escHtml(item.logo)}" alt="" onerror="this.style.display='none'" /></span>`
      : `<span class="cmdk-item-icon">${item.iconType === 'nav' ? '◈' : '⚡'}</span>`;

    html += `
      <button class="cmdk-item ${idx === state.cmdkActiveIdx ? 'active' : ''}" type="button"
              role="option" aria-selected="${idx === state.cmdkActiveIdx}" data-cmdk-idx="${idx}">
        <div class="cmdk-item-left">
          ${iconHtml}
          <div style="min-width:0">
            <div class="cmdk-item-title">${escHtml(item.title)}</div>
            <div class="cmdk-item-sub">${escHtml(item.sub)}</div>
          </div>
        </div>
        <span class="cmdk-item-meta tabular-nums">${escHtml(item.meta)}</span>
      </button>
    `;
  });

  resultsEl.innerHTML = html;
}

function moveCommandPaletteSelection(delta) {
  if (!state.cmdkItems.length) return;
  state.cmdkActiveIdx = (state.cmdkActiveIdx + delta + state.cmdkItems.length) % state.cmdkItems.length;
  const items = document.querySelectorAll('#cmdk-results .cmdk-item');
  items.forEach((el, idx) => {
    const active = idx === state.cmdkActiveIdx;
    el.classList.toggle('active', active);
    el.setAttribute('aria-selected', String(active));
    if (active) el.scrollIntoView({ block: 'nearest' });
  });
}

function executeCommandPaletteItem(idx) {
  const item = state.cmdkItems[idx];
  if (!item) return;
  closeCommandPalette();
  item.run();
}

/* ==========================================================================
   NAVIGATION & CROSS-VIEW ACTIONS
   ========================================================================== */

function switchView(viewId) {
  if (!VIEW_LABELS[viewId]) return;
  state.activeView = viewId;

  document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewId);
  });

  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `view-${viewId}`);
  });

  const crumb = document.getElementById('breadcrumb-view');
  if (crumb) crumb.textContent = VIEW_LABELS[viewId];

  closeBotDrawer();
  closeMobileSidebar();

  if (state.data) {
    renderActiveView(state.data);
  }

  if (viewId === 'overview') {
    requestAnimationFrame(() => {
      try { state.scene3d?.resize(); } catch (_) {}
    });
  }
}

function jumpToPlatformFleet(platformId) {
  state.fleetPlatform = platformId;
  state.fleetStatus = 'all';
  state.fleetModelFilter = '';
  state.fleetLimit = 60;
  switchView('fleet');
}

function jumpToModelMatrix(modelBaseName) {
  state.matrixSearch = modelBaseName || '';
  state.matrixProvider = 'all';
  state.matrixPlatform = 'all';
  const input = document.getElementById('matrix-search');
  const clearBtn = document.getElementById('matrix-search-clear');
  if (input) input.value = state.matrixSearch;
  clearBtn?.classList.toggle('hidden', !state.matrixSearch);
  switchView('models');
}

function jumpToModelFleet(modelBaseName) {
  state.fleetPlatform = 'all';
  state.fleetStatus = 'all';
  state.fleetModelFilter = modelBaseName || '';
  state.fleetLimit = 60;
  switchView('fleet');
}

function openMobileSidebar() {
  document.getElementById('sidebar')?.classList.add('open');
  document.getElementById('sidebar-backdrop')?.classList.add('open');
}

function closeMobileSidebar() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebar-backdrop')?.classList.remove('open');
}

function togglePause() {
  state.paused = !state.paused;
  updateConnectionUI();
  if (!state.paused && state.pendingData) {
    const fresh = state.pendingData;
    state.pendingData = null;
    applyDashboardPayload(fresh);
  }
  showToast(state.paused ? 'Live SSE stream paused' : 'Live SSE stream resumed');
}

function toggleAutoOrbit() {
  state.autoOrbit = !state.autoOrbit;
  const btn = document.getElementById('btn-auto-orbit');
  btn?.classList.toggle('active', state.autoOrbit);
  try {
    state.scene3d?.setAutoOrbit(state.autoOrbit);
  } catch (_) {}
}

function setCameraPreset(preset) {
  state.cameraPreset = preset;
  document.querySelectorAll('.cam-preset-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.preset === preset);
  });
  try {
    state.scene3d?.setCameraPreset(preset);
  } catch (_) {}
}

function resetCameraView() {
  applyFocusedPlatform(null, true);
  setCameraPreset('orbital');
  state.autoOrbit = true;
  document.getElementById('btn-auto-orbit')?.classList.add('active');
  try {
    state.scene3d?.setAutoOrbit(true);
  } catch (_) {}
}

/* ==========================================================================
   MASTER RENDER & STREAM ENGINE
   ========================================================================== */

function renderActiveView(data) {
  if (state.activeView === 'overview') {
    renderCommandDeck(data);
  } else if (state.activeView === 'fleet') {
    renderFleetView(data);
  } else if (state.activeView === 'finops') {
    renderFinopsView(data);
  } else if (state.activeView === 'models') {
    renderModelsView(data);
  }
}

function applyDashboardPayload(rawPayload) {
  const data = normalizeDashboard(rawPayload);
  if (!data) return;

  const isFirstPayload = !state.data;
  state.data = data;

  if (isFirstPayload) {
    document.body.classList.remove('is-loading');
  }

  // Always keep 3D engine fed (never recreate!)
  try {
    state.scene3d?.update(data);
  } catch (err) {
    console.warn('[scene3d] update warning:', err);
  }

  renderShellMetrics(data);
  renderActiveView(data);

  // If Inspector Drawer is open, refresh bot metrics + step timeline
  if (state.drawerBotId) {
    renderBotDrawerMeta();
    if (Date.now() - state.drawerLastFetchAt > 2500) {
      fetchBotSteps(state.drawerBotId, false);
    }
  }

  // If Command Palette is open, refresh counts subtly
  if (state.cmdkOpen) {
    renderCommandPaletteResults();
  }
}

let demoRaw = null;
let demoTimer = null;

function getDemoStepsForBot(botId) {
  if (demoRaw?.demo_steps?.[botId]) return demoRaw.demo_steps[botId];
  const bot = state.data?.bots?.find((b) => b.id === botId);
  const m = bot?.model || 'Gemini Neon (Antigravity)';
  return [
    { step: 14, type: 'PLANNER_RESPONSE', model: m, tokens: 184200, cost_usd: 0.09, created_at: new Date().toISOString(), summary: bot?.what_doing || 'Streaming telemetry checkpoint completed.' },
    { step: 13, type: 'TOOL_CALL', model: m, tokens: 96400, cost_usd: 0.04, created_at: new Date(Date.now() - 45000).toISOString(), summary: 'Verified test suite and benchmarked latency across local workers.' },
    { step: 12, type: 'PLANNER_RESPONSE', model: m, tokens: 112800, cost_usd: 0.05, created_at: new Date(Date.now() - 120000).toISOString(), summary: 'Drafted modular architecture and dispatched parallel subagents.' },
    { step: 11, type: 'USER_INPUT', model: '', tokens: 0, cost_usd: 0, created_at: new Date(Date.now() - 240000).toISOString(), summary: `Task: ${bot?.title || 'Example Agent Run'}` },
  ];
}

async function startDemoMode() {
  state.demoMode = true;
  state.sseStatus = 'live';
  const hostEl = document.querySelector('.conn-host');
  const subEl = document.querySelector('.conn-sub');
  if (hostEl) hostEl.textContent = 'GITHUB PAGES DEMO';
  if (subEl) subEl.textContent = 'Interactive Example Telemetry';

  const res = await fetch('./static/demo-data.json', { cache: 'no-store' });
  demoRaw = await res.json();
  applyDashboardPayload(structuredClone(demoRaw));
  updateConnectionUI();

  const sseLabel = document.getElementById('sse-label');
  if (sseLabel) sseLabel.textContent = 'DEMO LIVE';

  if (demoTimer) clearInterval(demoTimer);
  demoTimer = setInterval(() => {
    if (state.paused || !demoRaw) return;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const deltaIn = Math.floor(8000 + Math.random() * 24000);
    const deltaCache = Math.floor(140000 + Math.random() * 260000);
    const deltaOut = Math.floor(1800 + Math.random() * 5200);
    const deltaTot = deltaIn + deltaCache + deltaOut;

    demoRaw.generated_at = nowStr;
    demoRaw.summary.total_tokens += deltaTot;
    demoRaw.summary.input_tokens += deltaIn;
    demoRaw.summary.cache_read_tokens += deltaCache;
    demoRaw.summary.output_tokens += deltaOut;
    demoRaw.summary.today_tokens += deltaTot;

    // Tick the active demo bot & its platform so 3D constellation fires particle surges
    const activeBot = demoRaw.bots[Math.floor(Math.random() * Math.min(3, demoRaw.bots.length))];
    if (activeBot) {
      activeBot.tokens.total += deltaTot;
      activeBot.tokens.input += deltaIn;
      activeBot.tokens.cache += deltaCache;
      activeBot.tokens.output += deltaOut;
      activeBot.step_count += 1;
      activeBot.age_sec = Math.floor(Math.random() * 12);
      const plat = demoRaw.platforms.find((p) => p.id === activeBot.platform);
      if (plat) {
        plat.tokens += deltaTot;
        plat.input += deltaIn;
        plat.cache += deltaCache;
        plat.output += deltaOut;
      }
      const node = demoRaw.topology?.nodes?.find((n) => n.id === activeBot.platform);
      if (node) node.tokens += deltaTot;
    }
    if (demoRaw.topology?.core) demoRaw.topology.core.total_tokens = demoRaw.summary.total_tokens;
    if (demoRaw.daily?.length) demoRaw.daily[demoRaw.daily.length - 1].tokens += deltaTot;

    applyDashboardPayload(structuredClone(demoRaw));
    const lbl = document.getElementById('sse-label');
    if (lbl && !state.paused) lbl.textContent = 'DEMO LIVE';
  }, 3500);
}

async function fetchDashboardSnapshot() {
  const res = await fetch('./api/dashboard', { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function manualRefresh() {
  const btn = document.getElementById('btn-refresh');
  btn?.classList.add('is-spinning');
  try {
    const raw = await fetchDashboardSnapshot();
    applyDashboardPayload(raw);
    showToast('Telemetry snapshot refreshed');
  } catch (err) {
    showToast(`Refresh failed: ${err.message}`);
  } finally {
    setTimeout(() => btn?.classList.remove('is-spinning'), 420);
  }
}

function connectSSE() {
  if (sseReconnectTimer) {
    clearTimeout(sseReconnectTimer);
    sseReconnectTimer = null;
  }
  if (eventSource) {
    try { eventSource.close(); } catch (_) {}
    eventSource = null;
  }

  state.sseStatus = state.data ? 'reconnecting' : 'connecting';
  updateConnectionUI();

  try {
    eventSource = new EventSource('./api/stream');

    eventSource.onopen = () => {
      state.sseStatus = 'live';
      updateConnectionUI();
    };

    eventSource.onmessage = (ev) => {
      state.sseStatus = 'live';
      updateConnectionUI();
      try {
        const parsed = JSON.parse(ev.data);
        if (state.paused) {
          state.pendingData = parsed;
          const clockEl = document.getElementById('sse-clock');
          if (clockEl && parsed.generated_at) clockEl.textContent = fmtClock(parsed.generated_at);
        } else {
          applyDashboardPayload(parsed);
        }
      } catch (err) {
        console.warn('[SSE] parse error:', err);
      }
    };

    eventSource.addEventListener('ping', (ev) => {
      state.sseStatus = 'live';
      updateConnectionUI();
      try {
        const hb = JSON.parse(ev.data);
        const clockEl = document.getElementById('sse-clock');
        if (clockEl && hb.t) clockEl.textContent = fmtClock(hb.t);
      } catch (_) {}
    });

    eventSource.onerror = () => {
      state.sseStatus = 'reconnecting';
      updateConnectionUI();
      if (eventSource && eventSource.readyState === EventSource.CLOSED) {
        sseReconnectTimer = setTimeout(connectSSE, 3000);
      }
    };
  } catch (err) {
    console.warn('[SSE] init failed:', err);
    state.sseStatus = 'reconnecting';
    updateConnectionUI();
    sseReconnectTimer = setTimeout(connectSSE, 4000);
  }
}

/* ==========================================================================
   EVENT BINDINGS (MOUNTED ONCE — NEVER BREAKS INPUT FOCUS)
   ========================================================================== */

function bindEvents() {
  // Sidebar navigation
  document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  document.getElementById('mobile-menu-btn')?.addEventListener('click', openMobileSidebar);
  document.getElementById('sidebar-close-btn')?.addEventListener('click', closeMobileSidebar);
  document.getElementById('sidebar-backdrop')?.addEventListener('click', closeMobileSidebar);

  // Topbar controls
  document.getElementById('cmdk-trigger')?.addEventListener('click', openCommandPalette);
  document.getElementById('btn-pause')?.addEventListener('click', togglePause);
  document.getElementById('btn-refresh')?.addEventListener('click', manualRefresh);

  // 3D Hero Stage Controls
  document.querySelectorAll('.cam-preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => setCameraPreset(btn.dataset.preset));
  });
  document.getElementById('btn-auto-orbit')?.addEventListener('click', toggleAutoOrbit);
  document.getElementById('btn-reset-cam')?.addEventListener('click', resetCameraView);
  document.getElementById('hero-focus-clear')?.addEventListener('click', () => applyFocusedPlatform(null, true));

  // Platform Dock clicks (delegated)
  document.getElementById('stage-platform-dock')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.dock-pill[data-platform]');
    if (!btn) return;
    const pid = btn.dataset.platform;
    applyFocusedPlatform(state.focusedPlatform === pid ? null : pid, true);
  });

  // Platform Fleet Strip clicks -> jump straight to Live Fleet filtered by platform
  document.getElementById('platform-strip')?.addEventListener('click', (e) => {
    const card = e.target.closest('.platform-card[data-platform]');
    if (!card) return;
    jumpToPlatformFleet(card.dataset.platform);
  });
  document.getElementById('platform-strip')?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest('.platform-card[data-platform]');
    if (!card) return;
    e.preventDefault();
    jumpToPlatformFleet(card.dataset.platform);
  });

  // Donut Mode Segmented Toggle
  document.querySelectorAll('.donut-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode;
      if (state.donutMode === mode) return;
      state.donutMode = mode;
      document.querySelectorAll('.donut-mode-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.mode === mode);
      });
      if (state.data) renderAnalyticsCharts(state.data);
    });
  });

  // Top Models Leaderboard -> Model Matrix
  document.getElementById('btn-goto-matrix')?.addEventListener('click', () => {
    state.matrixSearch = '';
    const input = document.getElementById('matrix-search');
    if (input) input.value = '';
    document.getElementById('matrix-search-clear')?.classList.add('hidden');
    switchView('models');
  });

  document.getElementById('top-models-list')?.addEventListener('click', (e) => {
    const row = e.target.closest('.lb-row[data-model-name]');
    if (!row) return;
    jumpToModelMatrix(row.dataset.modelName);
  });
  document.getElementById('top-models-list')?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const row = e.target.closest('.lb-row[data-model-name]');
    if (!row) return;
    e.preventDefault();
    jumpToModelMatrix(row.dataset.modelName);
  });

  // ===== VIEW 2: LIVE FLEET CONTROLS =====
  document.getElementById('fleet-platform-pills')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-fleet-plat]');
    if (!btn) return;
    state.fleetPlatform = btn.dataset.fleetPlat;
    state.fleetLimit = 60;
    if (state.data) renderFleetView(state.data);
  });

  document.getElementById('fleet-status-pills')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-fleet-status]');
    if (!btn) return;
    state.fleetStatus = btn.dataset.fleetStatus;
    state.fleetLimit = 60;
    if (state.data) renderFleetView(state.data);
  });

  const fleetSearch = document.getElementById('fleet-search');
  const fleetSearchClear = document.getElementById('fleet-search-clear');
  fleetSearch?.addEventListener('input', (e) => {
    state.fleetSearch = e.target.value;
    state.fleetLimit = 60;
    fleetSearchClear?.classList.toggle('hidden', !state.fleetSearch);
    if (state.data) renderFleetView(state.data);
  });
  fleetSearchClear?.addEventListener('click', () => {
    state.fleetSearch = '';
    if (fleetSearch) fleetSearch.value = '';
    fleetSearchClear.classList.add('hidden');
    if (state.data) renderFleetView(state.data);
    fleetSearch?.focus();
  });

  document.getElementById('fleet-sort')?.addEventListener('change', (e) => {
    state.fleetSort = e.target.value;
    if (state.data) renderFleetView(state.data);
  });

  document.querySelectorAll('.fleet-view-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.fleetViewMode = btn.dataset.mode;
      document.querySelectorAll('.fleet-view-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.mode === state.fleetViewMode);
      });
      if (state.data) renderFleetView(state.data);
    });
  });

  document.getElementById('fleet-active-filters')?.addEventListener('click', (e) => {
    if (e.target.closest('#clear-fleet-model-filter')) {
      state.fleetModelFilter = '';
      if (state.data) renderFleetView(state.data);
    }
  });

  document.getElementById('fleet-content')?.addEventListener('click', (e) => {
    const target = e.target.closest('[data-bot-id]');
    if (!target) return;
    openBotDrawer(target.dataset.botId);
  });
  document.getElementById('fleet-content')?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const target = e.target.closest('[data-bot-id]');
    if (!target) return;
    e.preventDefault();
    openBotDrawer(target.dataset.botId);
  });

  document.getElementById('fleet-pagination')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-fleet-more]');
    if (!btn) return;
    const val = btn.dataset.fleetMore;
    state.fleetLimit = val === 'all' ? 10000 : state.fleetLimit + Number(val);
    if (state.data) renderFleetView(state.data);
  });

  // ===== VIEW 3: FINOPS CONTROLS =====
  document.getElementById('finops-platform-tbody')?.addEventListener('click', (e) => {
    const row = e.target.closest('[data-jump-plat]');
    if (!row) return;
    jumpToPlatformFleet(row.dataset.jumpPlat);
  });

  document.getElementById('rate-card-search')?.addEventListener('input', (e) => {
    state.rateCardSearch = e.target.value;
    if (state.data) renderRateCardTable(state.data);
  });

  // ===== VIEW 4: MODEL MATRIX CONTROLS =====
  const matrixSearch = document.getElementById('matrix-search');
  const matrixSearchClear = document.getElementById('matrix-search-clear');
  matrixSearch?.addEventListener('input', (e) => {
    state.matrixSearch = e.target.value;
    matrixSearchClear?.classList.toggle('hidden', !state.matrixSearch);
    if (state.data) renderModelsView(state.data);
  });
  matrixSearchClear?.addEventListener('click', () => {
    state.matrixSearch = '';
    if (matrixSearch) matrixSearch.value = '';
    matrixSearchClear.classList.add('hidden');
    if (state.data) renderModelsView(state.data);
    matrixSearch?.focus();
  });

  document.getElementById('matrix-platform-filter')?.addEventListener('change', (e) => {
    state.matrixPlatform = e.target.value;
    if (state.data) renderModelsView(state.data);
  });

  document.getElementById('matrix-provider-pills')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-matrix-prov]');
    if (!btn) return;
    state.matrixProvider = btn.dataset.matrixProv;
    if (state.data) renderModelsView(state.data);
  });

  document.getElementById('matrix-thead')?.addEventListener('click', (e) => {
    const th = e.target.closest('th.sortable[data-sort]');
    if (!th) return;
    const nextKey = th.dataset.sort;
    if (state.matrixSortKey === nextKey) {
      state.matrixSortDir = state.matrixSortDir === 'desc' ? 'asc' : 'desc';
    } else {
      state.matrixSortKey = nextKey;
      state.matrixSortDir = nextKey === 'name' ? 'asc' : 'desc';
    }
    if (state.data) renderModelsView(state.data);
  });

  document.getElementById('matrix-tbody')?.addEventListener('click', (e) => {
    const row = e.target.closest('tr[data-matrix-model]');
    if (!row) return;
    jumpToModelFleet(row.dataset.matrixModel);
  });

  // ===== BOT INSPECTOR DRAWER =====
  document.getElementById('drawer-close')?.addEventListener('click', closeBotDrawer);
  document.getElementById('drawer-backdrop')?.addEventListener('click', closeBotDrawer);
  document.getElementById('drawer-steps-refresh')?.addEventListener('click', () => {
    if (state.drawerBotId) {
      state.drawerStepsSig = '';
      fetchBotSteps(state.drawerBotId, true);
    }
  });
  document.getElementById('drawer-copy-id')?.addEventListener('click', async () => {
    const idText = document.getElementById('drawer-id-text')?.textContent || '';
    const btn = document.getElementById('drawer-copy-id');
    if (!idText || idText === '--') return;
    try {
      await navigator.clipboard.writeText(idText);
      if (btn) btn.textContent = 'Copied!';
      showToast('Session ID copied to clipboard');
      setTimeout(() => { if (btn) btn.textContent = 'Copy'; }, 1600);
    } catch (_) {
      showToast(idText);
    }
  });

  // ===== COMMAND PALETTE =====
  document.getElementById('cmdk-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'cmdk-backdrop') closeCommandPalette();
  });

  const cmdkInput = document.getElementById('cmdk-input');
  cmdkInput?.addEventListener('input', (e) => {
    state.cmdkQuery = e.target.value;
    state.cmdkActiveIdx = 0;
    renderCommandPaletteResults();
  });

  document.getElementById('cmdk-clear')?.addEventListener('click', () => {
    state.cmdkQuery = '';
    if (cmdkInput) cmdkInput.value = '';
    state.cmdkActiveIdx = 0;
    renderCommandPaletteResults();
    cmdkInput?.focus();
  });

  document.getElementById('cmdk-results')?.addEventListener('click', (e) => {
    const item = e.target.closest('.cmdk-item[data-cmdk-idx]');
    if (!item) return;
    executeCommandPaletteItem(Number(item.dataset.cmdkIdx));
  });

  document.getElementById('cmdk-results')?.addEventListener('mousemove', (e) => {
    const item = e.target.closest('.cmdk-item[data-cmdk-idx]');
    if (!item) return;
    const idx = Number(item.dataset.cmdkIdx);
    if (idx !== state.cmdkActiveIdx) {
      state.cmdkActiveIdx = idx;
      document.querySelectorAll('#cmdk-results .cmdk-item').forEach((el, i) => {
        el.classList.toggle('active', i === idx);
        el.setAttribute('aria-selected', String(i === idx));
      });
    }
  });

  // ===== GLOBAL KEYBOARD SHORTCUTS =====
  document.addEventListener('keydown', (e) => {
    const tag = (e.target?.tagName || '').toLowerCase();
    const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;

    // Cmd+K / Ctrl+K toggles Command Palette
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (state.cmdkOpen) closeCommandPalette();
      else openCommandPalette();
      return;
    }

    // Command Palette key handling
    if (state.cmdkOpen) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeCommandPalette();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        moveCommandPaletteSelection(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        moveCommandPaletteSelection(-1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        executeCommandPaletteItem(state.cmdkActiveIdx);
      }
      return;
    }

    // Escape closes Bot Drawer or Mobile Sidebar
    if (e.key === 'Escape') {
      if (state.drawerBotId) {
        closeBotDrawer();
        return;
      }
      closeBotDrawer();
  closeMobileSidebar();
      return;
    }

    // Ignore view shortcuts while typing in inputs
    if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === '/') {
      e.preventDefault();
      openCommandPalette();
      return;
    }

    const idx = Number(e.key) - 1;
    if (idx >= 0 && idx < VIEW_ORDER.length) {
      switchView(VIEW_ORDER[idx]);
    }
  });
}

/* ==========================================================================
   BOOT SEQUENCE
   ========================================================================== */

async function boot() {
  bindEvents();
  initScene3D();
  updateConnectionUI();

  const forceDemo = new URLSearchParams(window.location.search).get('demo') === '1';
  const isLocal = !forceDemo && ['127.0.0.1', 'localhost'].includes(window.location.hostname);
  if (!isLocal) {
    await startDemoMode();
    return;
  }

  // Parallel fast initial snapshot + live SSE subscription
  try {
    const initial = await fetchDashboardSnapshot();
    applyDashboardPayload(initial);
    connectSSE();
  } catch (err) {
    console.warn('[boot] Local backend unavailable, switching to Demo Mode:', err);
    await startDemoMode();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
