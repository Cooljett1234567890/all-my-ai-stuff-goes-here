import * as THREE from './vendor/three.module.min.js';

/**
 * TokenConstellation3D
 * Movie-quality interactive 3D WebGL neural constellation for AI Token Center.
 * Built from scratch with Three.js r170, custom GLSL shaders, Bezier plasma
 * packet streams, orbiting model satellites, and a damped spherical camera.
 */

const PLATFORM_SPECS = [
  {
    id: 'antigravity',
    name: 'Antigravity',
    color: '#22d3ee',
    rx: 4.35,
    rz: 4.05,
    incX: 0.16,
    incZ: -0.10,
    phase: 0.08,
    speed: 0.072,
    archY: 1.55,
    swirl: 1.15,
    ringTiltX: 1.18,
    ringTiltZ: 0.24,
  },
  {
    id: 'capy',
    name: 'Capy',
    color: '#fb923c',
    rx: 5.35,
    rz: 4.95,
    incX: -0.20,
    incZ: 0.14,
    phase: 1.33,
    speed: 0.058,
    archY: 1.95,
    swirl: -1.25,
    ringTiltX: 1.32,
    ringTiltZ: -0.30,
  },
  {
    id: 'codex',
    name: 'Codex',
    color: '#34d399',
    rx: 6.25,
    rz: 5.82,
    incX: 0.22,
    incZ: 0.16,
    phase: 2.59,
    speed: 0.049,
    archY: 2.25,
    swirl: 1.35,
    ringTiltX: 1.12,
    ringTiltZ: 0.36,
  },
  {
    id: 'pi',
    name: 'Pi',
    color: '#a78bfa',
    rx: 7.15,
    rz: 6.62,
    incX: -0.17,
    incZ: -0.19,
    phase: 3.85,
    speed: 0.042,
    archY: 2.45,
    swirl: -1.4,
    ringTiltX: 1.28,
    ringTiltZ: -0.22,
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    color: '#60a5fa',
    rx: 8.05,
    rz: 7.45,
    incX: 0.14,
    incZ: -0.14,
    phase: 5.10,
    speed: 0.036,
    archY: 2.65,
    swirl: 1.5,
    ringTiltX: 1.22,
    ringTiltZ: 0.28,
  },
];

const CAMERA_PRESETS = {
  orbital: { radius: 15.2, phi: 1.06, theta: 0.55, target: [0, -0.2, 0] },
  core: { radius: 5.7, phi: 1.22, theta: null, target: [0, 0, 0] },
  top: { radius: 17.4, phi: 0.24, theta: null, target: [0, 0, 0] },
  cinematic: { radius: 12.2, phi: 1.34, theta: null, target: [0, 0.15, 0] },
};

const CORE_COLOR = '#22d3ee';
const STREAM_PACKETS_TOTAL = 620;
const SURGE_PACKETS_TOTAL = 260;
const BRIDGE_SEGMENTS = 48;
const SATELLITE_MAX = 8;
const SATELLITE_TRAIL_POINTS = 24;
const STAR_COUNT = 920;

const STYLE_TAG_ID = 'tc3d-constellation-styles';

function fmtTokens(n) {
  const v = Number(n || 0);
  if (v >= 1e9) return (v / 1e9).toFixed(2) + 'B';
  if (v >= 1e6) return (v / 1e6).toFixed(2) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(1) + 'K';
  return String(Math.round(v));
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function shortestAngleDelta(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function resolvePlatformIdFromModel(model) {
  if (!model) return 'antigravity';
  const list = Array.isArray(model.platforms) ? model.platforms : [];
  for (const p of list) {
    const k = String(p || '').toLowerCase();
    if (k.includes('antigravity') || k.includes('agy')) return 'antigravity';
    if (k.includes('capy')) return 'capy';
    if (k.includes('codex') || k.includes('openai')) return 'codex';
    if (k.includes('opencode')) return 'opencode';
    if (k === 'pi' || k.includes('nim') || k.includes('router')) return 'pi';
  }
  const n = String(model.name || '').toLowerCase();
  if (n.includes('antigravity')) return 'antigravity';
  if (n.includes('capy')) return 'capy';
  if (n.includes('codex')) return 'codex';
  if (n.includes('opencode')) return 'opencode';
  if (n.includes('(pi)') || n.includes('nim') || n.includes('router')) return 'pi';
  return 'antigravity';
}

function ensureOverlayStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_TAG_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_TAG_ID;
  style.textContent = `
    .tc3d-root {
      position: relative;
      width: 100%;
      height: 100%;
      overflow: hidden;
      user-select: none;
      -webkit-user-select: none;
      touch-action: none;
      background:
        radial-gradient(62% 58% at 50% 47%, rgba(34, 211, 238, 0.085) 0%, rgba(167, 139, 250, 0.045) 38%, rgba(5, 8, 17, 0.0) 76%),
        radial-gradient(120% 95% at 50% 100%, rgba(11, 18, 36, 0.72) 0%, rgba(5, 8, 17, 0.96) 72%);
    }
    .tc3d-canvas {
      display: block;
      width: 100%;
      height: 100%;
      outline: none;
      cursor: grab;
    }
    .tc3d-canvas.tc3d-dragging { cursor: grabbing; }
    .tc3d-canvas.tc3d-pointer { cursor: pointer; }

    .tc3d-overlay {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
      z-index: 4;
    }

    .tc3d-anchor {
      position: absolute;
      top: 0;
      left: 0;
      pointer-events: auto;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 5px 10px 5px 7px;
      border-radius: 999px;
      background: rgba(7, 11, 22, 0.76);
      border: 1px solid rgba(255, 255, 255, 0.14);
      box-shadow:
        0 6px 22px rgba(0, 0, 0, 0.55),
        inset 0 1px 0 rgba(255, 255, 255, 0.08);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      color: #eef3ff;
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
      white-space: nowrap;
      will-change: transform, opacity;
      transition: border-color 0.18s ease, box-shadow 0.18s ease, background 0.18s ease;
    }
    .tc3d-anchor:hover,
    .tc3d-anchor.tc3d-hovered {
      background: rgba(12, 19, 36, 0.92);
      border-color: var(--tc3d-accent, #22d3ee);
      box-shadow:
        0 8px 26px rgba(0, 0, 0, 0.65),
        0 0 18px var(--tc3d-glow, rgba(34, 211, 238, 0.35)),
        inset 0 1px 0 rgba(255, 255, 255, 0.16);
    }
    .tc3d-anchor.tc3d-selected {
      background: rgba(13, 22, 42, 0.94);
      border-color: var(--tc3d-accent, #22d3ee);
      box-shadow:
        0 10px 30px rgba(0, 0, 0, 0.72),
        0 0 24px var(--tc3d-glow, rgba(34, 211, 238, 0.48)),
        inset 0 0 0 1px rgba(255, 255, 255, 0.12);
    }

    .tc3d-logo-wrap {
      width: 19px;
      height: 19px;
      border-radius: 6px;
      display: grid;
      place-items: center;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.1);
      overflow: hidden;
      flex-shrink: 0;
      position: relative;
    }
    .tc3d-logo-img {
      width: 15px;
      height: 15px;
      object-fit: contain;
      display: block;
    }
    .tc3d-logo-fallback {
      display: none;
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 9px;
      font-weight: 800;
      color: var(--tc3d-accent, #22d3ee);
      line-height: 1;
    }
    .tc3d-logo-wrap.tc3d-img-missing .tc3d-logo-img { display: none; }
    .tc3d-logo-wrap.tc3d-img-missing .tc3d-logo-fallback { display: block; }

    .tc3d-meta {
      display: flex;
      align-items: baseline;
      gap: 6px;
      line-height: 1.1;
    }
    .tc3d-name {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.02em;
      color: #f1f5ff;
    }
    .tc3d-tok {
      font-family: 'JetBrains Mono', 'Fira Code', ui-monospace, monospace;
      font-size: 10.5px;
      font-weight: 700;
      color: var(--tc3d-accent, #22d3ee);
      font-variant-numeric: tabular-nums;
    }
    .tc3d-live-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #34d399;
      box-shadow: 0 0 8px #34d399;
      display: none;
      flex-shrink: 0;
      animation: tc3dPulse 1.5s ease-in-out infinite;
    }
    .tc3d-anchor.tc3d-active .tc3d-live-dot { display: inline-block; }

    @keyframes tc3dPulse {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(0.7); opacity: 0.45; }
    }

    .tc3d-fallback {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 14px;
      padding: 20px;
      color: #c8d6f0;
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      background: radial-gradient(circle at 50% 45%, rgba(34, 211, 238, 0.12), rgba(6, 9, 18, 0.96) 72%);
    }
    .tc3d-fallback-ring {
      width: 96px;
      height: 96px;
      border-radius: 50%;
      border: 1.5px solid rgba(34, 211, 238, 0.55);
      box-shadow: 0 0 32px rgba(34, 211, 238, 0.25), inset 0 0 24px rgba(167, 139, 250, 0.25);
      display: grid;
      place-items: center;
      font-size: 13px;
      font-weight: 800;
      color: #22d3ee;
    }
    .tc3d-fallback-grid {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px;
      max-width: 540px;
    }
    .tc3d-fallback-chip {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 6px 11px;
      border-radius: 999px;
      background: rgba(13, 18, 30, 0.88);
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: #eef3ff;
      font-size: 11px;
      cursor: pointer;
    }
    .tc3d-fallback-chip:hover {
      border-color: var(--tc3d-accent, #22d3ee);
    }
  `;
  document.head.appendChild(style);
}

function createRadialGlowTexture(stops, size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ---------- CUSTOM GLSL SHADERS ----------

const CORE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uEnergy;
  uniform float uSurge;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    float wave = sin(position.y * 5.2 - uTime * 2.4) * cos(position.x * 4.4 + uTime * 1.7);
    float disp = (wave * 0.022 * (0.65 + uEnergy * 0.7)) + (uSurge * 0.065 * sin(position.z * 7.0 + uTime * 9.0));
    vec3 displaced = position + normal * disp;
    vec4 worldPosition = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const CORE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uEnergy;
  uniform float uSurge;
  uniform float uHover;
  uniform vec3 uColorCyan;
  uniform vec3 uColorViolet;
  uniform vec3 uColorDeep;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise3d(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x),
        f.y
      ),
      mix(
        mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x),
        f.y
      ),
      f.z
    );
  }

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 smoothN = normalize(vWorldNormal);
    vec3 flatN = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
    vec3 N = normalize(mix(smoothN, flatN, 0.36));

    float ndotv = clamp(dot(smoothN, viewDir), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.15);
    float rimTight = pow(1.0 - ndotv, 4.8);

    float n1 = noise3d(vLocalPos * 2.8 + vec3(uTime * 0.32, -uTime * 0.48, uTime * 0.24));
    float n2 = noise3d(vLocalPos * 6.2 - vec3(uTime * 0.62, uTime * 0.28, -uTime * 0.41));
    float plasma = n1 * 0.6 + n2 * 0.4;

    // Fine crystalline plasma filaments rather than broad stripes
    float veinA = smoothstep(0.82, 0.995, abs(sin(vLocalPos.y * 9.0 - uTime * 2.6 + plasma * 5.2)));
    float veinB = smoothstep(0.85, 0.995, abs(sin(atan(vLocalPos.z, vLocalPos.x) * 6.0 + uTime * 1.4 + n1 * 3.2)));

    // Subtle geometric facet specular catch-light
    vec3 lightDir = normalize(vec3(0.45, 0.85, 0.6));
    vec3 halfVec = normalize(lightDir + viewDir);
    float facetSpec = pow(max(dot(flatN, halfVec), 0.0), 32.0);

    vec3 energyTint = mix(uColorCyan, uColorViolet, clamp(0.28 + 0.55 * (sin(plasma * 4.8 + uTime * 0.8) * 0.5 + 0.5), 0.0, 1.0));
    vec3 col = uColorDeep * 0.72;
    col += energyTint * pow(plasma, 1.65) * (0.28 + uEnergy * 0.22);
    col += uColorCyan * veinA * (0.48 + uEnergy * 0.26);
    col += uColorViolet * veinB * 0.34;
    col += mix(uColorViolet, uColorCyan, 0.64) * fresnel * (1.55 + uEnergy * 0.45 + uHover * 0.45);
    col += vec3(0.86, 0.99, 1.0) * rimTight * (1.15 + uSurge * 1.3 + uHover * 0.4);
    col += mix(uColorCyan, vec3(1.0), 0.62) * facetSpec * 0.52;

    // Surge flash
    col += mix(uColorCyan, vec3(0.95, 0.99, 1.0), 0.5) * uSurge * (0.38 + fresnel * 0.95);

    float alpha = clamp(0.90 + fresnel * 0.10, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

const KERNEL_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec3 vPos;
  void main() {
    vPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const KERNEL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSurge;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec3 vPos;

  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(dot(normalize(vNormal), V), 0.0, 1.0);
    float pulse = 0.5 + 0.5 * sin(uTime * 3.2 + vPos.y * 5.0 + vPos.x * 4.0);
    vec3 col = mix(uColorB, uColorA, 0.55 + 0.35 * pulse);
    col = mix(col, vec3(0.96, 0.99, 1.0), pow(ndv, 1.4) * 0.72 + uSurge * 0.4);
    float glow = (0.72 + 0.28 * pulse + uSurge * 0.7);
    gl_FragColor = vec4(col * glow, 0.92);
  }
`;

const PLANET_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PLANET_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uHighlight;
  uniform float uActive;
  uniform float uDim;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 2.35);
    float crispEdge = pow(1.0 - ndv, 5.6);

    // Physically motivated illumination from the Central Neural Core at origin
    vec3 toCore = normalize(-vWorldPos + vec3(0.0001));
    float coreDiff = max(dot(N, toCore), 0.0);
    vec3 halfCore = normalize(toCore + V);
    float coreSpec = pow(max(dot(N, halfCore), 0.0), 44.0);

    // Subtle studio glass top glint
    vec3 topLight = normalize(vec3(0.28, 0.92, 0.42));
    float topSpec = pow(max(dot(N, normalize(topLight + V)), 0.0), 64.0);

    // Delicate micro-etched holographic globe grid (subtle near center, illuminated near rim)
    vec3 pNorm = normalize(vLocalPos);
    float lon = atan(pNorm.z, pNorm.x);
    float lat = asin(clamp(pNorm.y, -1.0, 1.0));
    float latLine = pow(max(0.0, 1.0 - abs(sin(lat * 6.0))), 26.0);
    float lonLine = pow(max(0.0, 1.0 - abs(sin(lon * 6.0 + uTime * 0.25))), 26.0);
    float holoGrid = max(latLine, lonLine) * (0.28 + fresnel * 0.72);

    // Subtle internal glass shimmer + sleek equatorial band
    float shimmer = 0.5 + 0.5 * sin(pNorm.x * 5.0 + pNorm.y * 4.0 - uTime * (1.2 + uActive * 1.4));
    float eqGlow = exp(-abs(pNorm.y) * 9.5);

    vec3 obsidian = vec3(0.022, 0.032, 0.068) + uColor * (0.04 + shimmer * 0.03);
    vec3 col = obsidian;
    col += uColor * holoGrid * (0.26 + uHighlight * 0.34 + uActive * 0.16);
    col += uColor * eqGlow * (0.22 + uActive * 0.22 + uHighlight * 0.26);
    col += mix(uColor, vec3(0.32, 0.90, 1.0), 0.32) * coreDiff * 0.24;
    col += uColor * fresnel * (1.65 + uHighlight * 0.95 + uActive * 0.38);
    col += mix(uColor, vec3(1.0), 0.76) * crispEdge * (1.05 + uHighlight * 0.65);
    col += vec3(0.78, 0.97, 1.0) * coreSpec * 0.72;
    col += vec3(1.0) * topSpec * 0.48;

    col *= mix(1.0, 0.55, uDim);
    gl_FragColor = vec4(col, 0.96);
  }
`;

const PACKET_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aAlpha;

  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPos.z, 1.0);
    gl_PointSize = clamp(aSize * uPixelRatio * (235.0 / dist), 2.0, 48.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const PACKET_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.004) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * d * 32.0);
    float mid = exp(-d * d * 9.5);
    float halo = pow(clamp(1.0 - d * 2.0, 0.0, 1.0), 1.9);
    vec3 col = vColor * (halo * 0.95 + mid * 1.15) + mix(vColor, vec3(1.0), 0.82) * core * 1.65;
    float alpha = clamp((halo * 0.62 + mid * 0.58 + core * 0.95) * vAlpha, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

const BRIDGE_VERTEX_SHADER = /* glsl */ `
  attribute float aProgress;
  attribute float aCross;
  varying float vProgress;
  varying float vCross;
  void main() {
    vProgress = aProgress;
    vCross = aCross;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BRIDGE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uOpacity;
  uniform float uSurge;
  uniform vec3 uColorStart;
  uniform vec3 uColorEnd;

  varying float vProgress;
  varying float vCross;

  void main() {
    // Gaussian laser core + lush volumetric plasma sheath across ribbon width
    float c2 = vCross * vCross;
    float spine = exp(-c2 * 18.0);
    float sheath = exp(-c2 * 2.9) * 0.52;
    float profile = spine + sheath;

    // Multiple traveling plasma waves streaming from planet (0) -> core (1)
    float pulse1 = pow(0.5 + 0.5 * sin(vProgress * 20.0 - uTime * (3.2 + uSpeed * 4.8)), 5.0);
    float pulse2 = pow(0.5 + 0.5 * sin(vProgress * 10.0 - uTime * (1.9 + uSpeed * 3.0) + 1.8), 3.0);
    float endFade = smoothstep(0.0, 0.09, vProgress) * smoothstep(1.0, 0.88, vProgress);

    vec3 baseCol = mix(uColorStart, uColorEnd, pow(vProgress, 1.6));
    vec3 hotCol = mix(baseCol, vec3(0.95, 0.99, 1.0), 0.68);
    vec3 col = baseCol * (sheath * (0.9 + pulse2 * 0.55) + spine * 0.85)
             + hotCol * spine * (0.65 + pulse1 * 1.15 + uSurge * 1.25);

    float alpha = clamp((0.34 + pulse1 * 0.44 + pulse2 * 0.24 + uSurge * 0.55) * profile * uOpacity * endFade, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

const PULSE_RING_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PULSE_RING_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uProgress;
  uniform float uOpacity;
  uniform float uSharpness;

  varying vec2 vUv;

  void main() {
    if (uOpacity <= 0.004) discard;
    float r = length(vUv);
    if (r > 1.0) discard;

    float ringR = mix(0.24, 0.93, uProgress);
    float dist = r - ringR;
    float sharp = exp(-pow(dist * uSharpness, 2.0));
    float halo = exp(-pow(dist * (uSharpness * 0.28), 2.0)) * 0.34;
    float wake = smoothstep(ringR - 0.14, ringR, r) * (1.0 - smoothstep(ringR, ringR + 0.02, r)) * 0.14;
    float outerMask = smoothstep(1.0, 0.92, r);

    vec3 col = mix(uColor, vec3(0.94, 0.99, 1.0), sharp * 0.65);
    float alpha = clamp((sharp * 0.92 + halo + wake) * uOpacity * outerMask, 0.0, 0.92);
    gl_FragColor = vec4(col, alpha);
  }
`;

const GRID_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const GRID_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSurge;
  varying vec3 vWorldPos;

  float hexDist(vec2 p) {
    p = abs(p);
    float c = dot(p, normalize(vec2(1.0, 1.7320508)));
    return max(c, p.x);
  }

  float hexEdge(vec2 uv) {
    vec2 r = vec2(1.0, 1.7320508);
    vec2 h = r * 0.5;
    vec2 a = mod(uv, r) - h;
    vec2 b = mod(uv - h, r) - h;
    vec2 gv = dot(a, a) < dot(b, b) ? a : b;
    float d = 0.5 - hexDist(gv);
    float fw = max(fwidth(d), 0.002);
    return 1.0 - smoothstep(0.0, fw * 1.45 + 0.012, d);
  }

  void main() {
    vec2 xz = vWorldPos.xz;
    float r = length(xz);
    float fade = exp(-r * r * 0.0044) * smoothstep(27.0, 10.0, r);
    if (fade < 0.004) discard;

    // Polar range rings
    float ringFreq = 0.42;
    float ringCoord = r * ringFreq;
    float ringFract = abs(fract(ringCoord - 0.5) - 0.5);
    float ringFw = max(fwidth(ringCoord), 0.002);
    float rings = 1.0 - smoothstep(0.0, ringFw * 1.4 + 0.015, ringFract);

    // Major rings every 2nd step
    float majorCoord = r * (ringFreq * 0.5);
    float majorFract = abs(fract(majorCoord - 0.5) - 0.5);
    float majorFw = max(fwidth(majorCoord), 0.002);
    float majorRings = 1.0 - smoothstep(0.0, majorFw * 1.8 + 0.018, majorFract);

    // 12 radial compass spokes
    float angle = atan(xz.y, xz.x);
    float spokeCoord = (angle / 6.2831853 + 0.5) * 12.0;
    float spokeFract = abs(fract(spokeCoord - 0.5) - 0.5);
    float spokeFw = max(fwidth(spokeCoord), 0.002);
    float spokes = (1.0 - smoothstep(0.0, spokeFw * 1.35 + 0.008, spokeFract)) * smoothstep(1.3, 3.6, r);

    // Subtle hex micro-lattice
    float hex = hexEdge(xz * 0.58) * smoothstep(1.8, 4.5, r) * smoothstep(18.0, 7.0, r);

    // Slow outward radar telemetry sweep
    float sweepR = mod(uTime * 2.4, 22.0);
    float sweep = exp(-pow((r - sweepR) * 0.9, 2.0)) * smoothstep(20.0, 2.0, r);

    // Surge wave from core
    float surgeGlow = uSurge * exp(-r * 0.16) * 0.55;

    vec3 cyan = vec3(0.13, 0.83, 0.93);
    vec3 violet = vec3(0.55, 0.42, 0.96);
    vec3 deepBlue = vec3(0.18, 0.34, 0.62);

    vec3 col = vec3(0.0);
    col += deepBlue * hex * 0.24;
    col += mix(deepBlue, cyan, 0.48) * rings * 0.28;
    col += mix(cyan, violet, 0.32) * majorRings * 0.42;
    col += deepBlue * spokes * 0.32;
    col += cyan * sweep * (0.20 + majorRings * 0.5 + hex * 0.32);
    col += cyan * surgeGlow;

    float alpha = clamp((hex * 0.14 + rings * 0.24 + majorRings * 0.34 + spokes * 0.20 + sweep * 0.26 + surgeGlow * 0.45) * fade, 0.0, 0.85);
    gl_FragColor = vec4(col, alpha);
  }
`;

const STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aPhase;

  uniform float uTime;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    float twinkle = 0.62 + 0.38 * sin(uTime * 1.15 + aPhase);
    vAlpha = twinkle;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPos.z, 1.0);
    gl_PointSize = clamp(aSize * uPixelRatio * (150.0 / dist), 1.2, 8.5);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float soft = pow(clamp(1.0 - d * 2.0, 0.0, 1.0), 2.2);
    gl_FragColor = vec4(vColor, soft * vAlpha * 0.82);
  }
`;

export class TokenConstellation3D {
  constructor(containerEl, callbacks = {}) {
    if (!containerEl) {
      throw new Error('TokenConstellation3D requires a valid containerEl');
    }

    ensureOverlayStyles();

    this.containerEl = containerEl;
    this.callbacks = {
      onSelectPlatform: typeof callbacks.onSelectPlatform === 'function' ? callbacks.onSelectPlatform : null,
      onHoverNode: typeof callbacks.onHoverNode === 'function' ? callbacks.onHoverNode : null,
    };

    this.destroyed = false;
    this.webglAvailable = false;
    this.autoOrbit = true;
    this.preset = 'orbital';
    this.focusedPlatformId = null;
    this.hoveredInfo = null;
    this.hoveredAnchorId = null;

    // Telemetry state
    this.dashboardData = null;
    this.hasReceivedFirstData = false;
    this.prevTotalTokens = null;
    this.prevPlatformTokens = new Map();
    this.coreStats = {
      tokens: 0,
      api_cost_usd: 0,
      bots: 0,
      active: 0,
    };

    // Animation & surge state
    this.elapsed = 0;
    this.lastFrameTime = performance.now();
    this.rafId = null;
    this.coreSurge = 0.25;
    this.coreEnergy = 0.45;
    this.coreHover = 0;
    this.shockwaveProgress = 1.0;

    // Camera spherical controller state
    this.sphericalCurrent = {
      radius: CAMERA_PRESETS.orbital.radius,
      phi: CAMERA_PRESETS.orbital.phi,
      theta: CAMERA_PRESETS.orbital.theta,
    };
    this.sphericalTarget = { ...this.sphericalCurrent };
    this.lookAtCurrent = new THREE.Vector3(...CAMERA_PRESETS.orbital.target);
    this.lookAtTarget = new THREE.Vector3(...CAMERA_PRESETS.orbital.target);
    this.lastUserInteractAt = -10;

    // Pointer / touch tracking
    this.isDragging = false;
    this.activePointers = new Map();
    this.pinchPrevDist = 0;
    this.pointerDownPos = { x: 0, y: 0 };
    this.pointerLastPos = { x: 0, y: 0 };
    this.dragDistance = 0;
    this.pointerNdc = new THREE.Vector2(-99, -99);
    this.pointerScreen = { x: 0, y: 0, clientX: 0, clientY: 0 };
    this.pointerInside = false;

    // Reusable scratch vectors (zero per-frame allocation)
    this._v0 = new THREE.Vector3();
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._v4 = new THREE.Vector3();
    this._v5 = new THREE.Vector3();
    this._proj = new THREE.Vector3();
    this._colorA = new THREE.Color();
    this._colorB = new THREE.Color();
    this._coreCyan = new THREE.Color('#22d3ee');
    this._coreWhite = new THREE.Color('#eefcff');

    // Prepare root wrapper inside containerEl
    this.rootEl = document.createElement('div');
    this.rootEl.className = 'tc3d-root';
    this.containerEl.appendChild(this.rootEl);

    const rect = this._getViewportSize();
    this.width = rect.width;
    this.height = rect.height;

    // Initialize WebGL renderer with graceful fallback
    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        stencil: false,
      });
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.setSize(this.width, this.height, false);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.18;
      this.renderer.setClearColor(0x050811, 0);
      this.renderer.domElement.className = 'tc3d-canvas';
      this.rootEl.appendChild(this.renderer.domElement);
      this.webglAvailable = true;
    } catch (err) {
      this._buildFallbackView(err);
      return;
    }

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x050811, 0.0145);

    this.camera = new THREE.PerspectiveCamera(44, this.width / Math.max(this.height, 1), 0.1, 160);
    this.raycaster = new THREE.Raycaster();

    // Shared procedural glow textures
    this.textures = {
      coreAura: createRadialGlowTexture([
        [0.0, 'rgba(235, 253, 255, 0.96)'],
        [0.16, 'rgba(34, 211, 238, 0.72)'],
        [0.42, 'rgba(139, 92, 246, 0.28)'],
        [0.72, 'rgba(34, 211, 238, 0.06)'],
        [1.0, 'rgba(5, 8, 17, 0.0)'],
      ], 256),
      planetGlow: createRadialGlowTexture([
        [0.0, 'rgba(255, 255, 255, 0.95)'],
        [0.24, 'rgba(255, 255, 255, 0.48)'],
        [0.58, 'rgba(255, 255, 255, 0.12)'],
        [1.0, 'rgba(255, 255, 255, 0.0)'],
      ], 192),
      spark: createRadialGlowTexture([
        [0.0, 'rgba(255, 255, 255, 1.0)'],
        [0.35, 'rgba(180, 245, 255, 0.6)'],
        [1.0, 'rgba(34, 211, 238, 0.0)'],
      ], 64),
    };

    // Build all 3D visual subsystems
    this.hitTargets = [];
    this.platforms = new Map();
    this.platformList = [];
    this.satellites = [];

    this._buildLights();
    this._buildBackdropGridAndStars();
    this._buildNeuralCore();
    this._buildPlatforms();
    this._buildPacketSystems();
    this._buildSatellitePool();
    this._buildOverlayAnchors();

    // Bind input & ResizeObserver
    this._bindEvents();

    // Compute and render an immediate crisp first frame synchronously
    this._applyCameraFromSpherical();
    this._stepSimulation(0.016, true);
    this.renderer.render(this.scene, this.camera);

    // Start animation loop
    this.lastFrameTime = performance.now();
    this._animate = this._animate.bind(this);
    this.rafId = requestAnimationFrame(this._animate);
  }

  _getViewportSize() {
    const w = this.containerEl.clientWidth || this.rootEl.clientWidth || 640;
    const h = this.containerEl.clientHeight || this.rootEl.clientHeight || 420;
    return { width: Math.max(w, 120), height: Math.max(h, 120) };
  }

  // ---------- SCENE CONSTRUCTION ----------

  _buildLights() {
    const hemi = new THREE.HemisphereLight(0x88c8ff, 0x0a1022, 0.65);
    this.scene.add(hemi);

    this.coreLight = new THREE.PointLight(0x22d3ee, 4.2, 26, 1.5);
    this.coreLight.position.set(0, 0, 0);
    this.scene.add(this.coreLight);

    const rimLight = new THREE.DirectionalLight(0xa78bfa, 1.15);
    rimLight.position.set(-10, 12, -8);
    this.scene.add(rimLight);

    const keyLight = new THREE.DirectionalLight(0x9be9ff, 1.0);
    keyLight.position.set(9, 14, 10);
    this.scene.add(keyLight);
  }

  _buildBackdropGridAndStars() {
    // 1. Receding dark perspective polar + hex telemetry grid at y = -4.2
    const gridGeo = new THREE.PlaneGeometry(58, 58, 1, 1);
    gridGeo.rotateX(-Math.PI / 2);
    this.gridUniforms = {
      uTime: { value: 0 },
      uSurge: { value: 0 },
    };
    const gridMat = new THREE.ShaderMaterial({
      uniforms: this.gridUniforms,
      vertexShader: GRID_VERTEX_SHADER,
      fragmentShader: GRID_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.gridMesh = new THREE.Mesh(gridGeo, gridMat);
    this.gridMesh.position.y = -4.2;
    this.scene.add(this.gridMesh);

    // 2. Multi-depth starfield dust particles
    const starPositions = new Float32Array(STAR_COUNT * 3);
    const starColors = new Float32Array(STAR_COUNT * 3);
    const starSizes = new Float32Array(STAR_COUNT);
    const starPhases = new Float32Array(STAR_COUNT);

    const palette = [
      new THREE.Color('#dceeff'),
      new THREE.Color('#9be8ff'),
      new THREE.Color('#c4b5fd'),
      new THREE.Color('#7dd3fc'),
      new THREE.Color('#ffffff'),
    ];

    // Deterministic pseudo-random for tasteful, repeatable starfield
    let seed = 133742;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < STAR_COUNT; i++) {
      const r = 14.5 + Math.pow(rand(), 0.72) * 38.0;
      const theta = rand() * Math.PI * 2;
      const u = rand() * 2 - 1;
      const phi = Math.acos(clamp(u, -1, 1));
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi) * 0.78;
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = palette[Math.floor(rand() * palette.length)];
      const bright = 0.45 + rand() * 0.55;
      starColors[i * 3] = c.r * bright;
      starColors[i * 3 + 1] = c.g * bright;
      starColors[i * 3 + 2] = c.b * bright;

      starSizes[i] = 0.45 + Math.pow(rand(), 2.4) * 2.15;
      starPhases[i] = rand() * Math.PI * 2;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));

    this.starUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
    };

    const starMat = new THREE.ShaderMaterial({
      uniforms: this.starUniforms,
      vertexShader: STAR_VERTEX_SHADER,
      fragmentShader: STAR_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.starField = new THREE.Points(starGeo, starMat);
    this.scene.add(this.starField);
  }

  _buildNeuralCore() {
    this.coreGroup = new THREE.Group();
    this.scene.add(this.coreGroup);

    // 1. Volumetric radial aura sprites behind the core
    const outerAuraMat = new THREE.SpriteMaterial({
      map: this.textures.coreAura,
      color: 0xffffff,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.coreOuterAura = new THREE.Sprite(outerAuraMat);
    this.coreOuterAura.scale.set(9.4, 9.4, 1);
    this.coreGroup.add(this.coreOuterAura);

    const innerAuraMat = new THREE.SpriteMaterial({
      map: this.textures.coreAura,
      color: 0x99f6ff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.coreInnerAura = new THREE.Sprite(innerAuraMat);
    this.coreInnerAura.scale.set(4.5, 4.5, 1);
    this.coreGroup.add(this.coreInnerAura);

    // 2. Inner molten plasma kernel
    this.kernelUniforms = {
      uTime: { value: 0 },
      uSurge: { value: 0 },
      uColorA: { value: new THREE.Color('#22d3ee') },
      uColorB: { value: new THREE.Color('#a78bfa') },
    };
    const kernelGeo = new THREE.SphereGeometry(0.62, 32, 32);
    const kernelMat = new THREE.ShaderMaterial({
      uniforms: this.kernelUniforms,
      vertexShader: KERNEL_VERTEX_SHADER,
      fragmentShader: KERNEL_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.coreKernel = new THREE.Mesh(kernelGeo, kernelMat);
    this.coreGroup.add(this.coreKernel);

    // 3. Faceted Obsidian + Fresnel Energy Icosahedron Core
    this.coreUniforms = {
      uTime: { value: 0 },
      uEnergy: { value: this.coreEnergy },
      uSurge: { value: this.coreSurge },
      uHover: { value: 0 },
      uColorCyan: { value: new THREE.Color('#22d3ee') },
      uColorViolet: { value: new THREE.Color('#a78bfa') },
      uColorDeep: { value: new THREE.Color('#060c1c') },
    };
    const icoGeo = new THREE.IcosahedronGeometry(1.16, 2);
    const icoMat = new THREE.ShaderMaterial({
      uniforms: this.coreUniforms,
      vertexShader: CORE_VERTEX_SHADER,
      fragmentShader: CORE_FRAGMENT_SHADER,
      transparent: true,
    });
    this.coreIco = new THREE.Mesh(icoGeo, icoMat);
    this.coreGroup.add(this.coreIco);

    // Subtle crisp facet edges over the inner core
    const innerEdgeGeo = new THREE.EdgesGeometry(icoGeo, 1);
    const innerEdgeMat = new THREE.LineBasicMaterial({
      color: 0x38e8ff,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.coreInnerWire = new THREE.LineSegments(innerEdgeGeo, innerEdgeMat);
    this.coreInnerWire.scale.setScalar(1.012);
    this.coreIco.add(this.coreInnerWire);

    // 4. Outer Translucent Geodesic Wireframe Shell (rotates in reverse)
    this.coreOuterCageGroup = new THREE.Group();
    const cageGeo = new THREE.IcosahedronGeometry(1.52, 2);
    const cageEdges = new THREE.EdgesGeometry(cageGeo, 1);
    const cageMat = new THREE.LineBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.30,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.coreCageLines = new THREE.LineSegments(cageEdges, cageMat);
    this.coreOuterCageGroup.add(this.coreCageLines);

    // Vertex nodes on the geodesic shell
    const cageVerts = cageGeo.attributes.position.array;
    const uniqueVerts = [];
    const seen = new Set();
    for (let i = 0; i < cageVerts.length; i += 3) {
      const key = `${Math.round(cageVerts[i] * 100)},${Math.round(cageVerts[i + 1] * 100)},${Math.round(cageVerts[i + 2] * 100)}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueVerts.push(cageVerts[i], cageVerts[i + 1], cageVerts[i + 2]);
      }
    }
    cageGeo.dispose();

    const cageNodeGeo = new THREE.BufferGeometry();
    cageNodeGeo.setAttribute('position', new THREE.Float32BufferAttribute(uniqueVerts, 3));
    const cageNodeMat = new THREE.PointsMaterial({
      map: this.textures.spark,
      color: 0xa5f3fc,
      size: 0.14,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.coreCageNodes = new THREE.Points(cageNodeGeo, cageNodeMat);
    this.coreOuterCageGroup.add(this.coreCageNodes);
    this.coreGroup.add(this.coreOuterCageGroup);

    // 5. Three Precision-Tilted Metallic/Emissive Gyroscope Telemetry Rings
    this.gyroRings = [];

    // Ring 1: Inner electric-cyan metallic gimbal with dual incandescent arcs
    const ring1 = new THREE.Group();
    ring1.rotation.set(0.46, 0.15, 0.28);
    const r1Base = new THREE.Mesh(
      new THREE.TorusGeometry(1.88, 0.017, 12, 128),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.95,
        metalness: 0.86,
        roughness: 0.22,
      })
    );
    ring1.add(r1Base);
    const r1ArcMat = new THREE.MeshBasicMaterial({
      color: 0x7df9ff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const r1ArcA = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.032, 10, 56, Math.PI * 0.52), r1ArcMat);
    const r1ArcB = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.032, 10, 56, Math.PI * 0.52), r1ArcMat);
    r1ArcB.rotation.z = Math.PI;
    ring1.add(r1ArcA, r1ArcB);
    this.coreGroup.add(ring1);
    this.gyroRings.push({ group: ring1, rx: 0.12, ry: 0.34, rz: 0.52 });

    // Ring 2: Mid violet telemetry compass ring with 32 radial HUD tick marks
    const ring2 = new THREE.Group();
    ring2.rotation.set(-0.68, 0.22, 0.54);
    const r2Base = new THREE.Mesh(
      new THREE.TorusGeometry(2.24, 0.014, 12, 128),
      new THREE.MeshStandardMaterial({
        color: 0xc4b5fd,
        emissive: 0x8b5cf6,
        emissiveIntensity: 0.85,
        metalness: 0.82,
        roughness: 0.26,
      })
    );
    ring2.add(r2Base);

    const tickPositions = [];
    const tickCount = 32;
    for (let i = 0; i < tickCount; i++) {
      const a = (i / tickCount) * Math.PI * 2;
      const major = i % 4 === 0;
      const rIn = major ? 2.11 : 2.16;
      const rOut = major ? 2.36 : 2.30;
      tickPositions.push(Math.cos(a) * rIn, Math.sin(a) * rIn, 0);
      tickPositions.push(Math.cos(a) * rOut, Math.sin(a) * rOut, 0);
    }
    const tickGeo = new THREE.BufferGeometry();
    tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(tickPositions, 3));
    const tickMat = new THREE.LineBasicMaterial({
      color: 0xa78bfa,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    ring2.add(new THREE.LineSegments(tickGeo, tickMat));
    this.coreGroup.add(ring2);
    this.gyroRings.push({ group: ring2, rx: -0.22, ry: -0.28, rz: -0.38 });

    // Ring 3: Outer silver-cyan calibration ring with 4 diamond pips
    const ring3 = new THREE.Group();
    ring3.rotation.set(1.24, -0.32, -0.22);
    const r3Base = new THREE.Mesh(
      new THREE.TorusGeometry(2.60, 0.011, 10, 144),
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.45,
        metalness: 0.9,
        roughness: 0.18,
      })
    );
    ring3.add(r3Base);

    const pipGeo = new THREE.OctahedronGeometry(0.055, 0);
    const pipMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.92,
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const pip = new THREE.Mesh(pipGeo, pipMat);
      pip.position.set(Math.cos(a) * 2.60, Math.sin(a) * 2.60, 0);
      ring3.add(pip);
    }
    this.coreGroup.add(ring3);
    this.gyroRings.push({ group: ring3, rx: 0.09, ry: -0.18, rz: 0.21 });

    // 6. Subtle vertical polar energy filament anchoring core to the telemetry grid
    const axisPositions = new Float32Array([0, -4.15, 0, 0, -1.6, 0, 0, 1.6, 0, 0, 3.0, 0]);
    const axisColors = new Float32Array([
      0.06, 0.45, 0.58, 0.13, 0.83, 0.93,
      0.13, 0.83, 0.93, 0.04, 0.25, 0.38,
    ]);
    const axisGeo = new THREE.BufferGeometry();
    axisGeo.setAttribute('position', new THREE.BufferAttribute(axisPositions, 3));
    axisGeo.setAttribute('color', new THREE.BufferAttribute(axisColors, 3));
    const axisMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.coreGroup.add(new THREE.LineSegments(axisGeo, axisMat));

    // 7. Expanding Equatorial Shockwave Ring (razor-thin soft GLSL plasma ripple)
    const shockGeo = new THREE.PlaneGeometry(13.0, 13.0, 1, 1);
    shockGeo.rotateX(-Math.PI / 2);
    this.shockwaveUniforms = {
      uColor: { value: new THREE.Color('#38e8ff') },
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uSharpness: { value: 46.0 },
    };
    this.shockwaveMat = new THREE.ShaderMaterial({
      uniforms: this.shockwaveUniforms,
      vertexShader: PULSE_RING_VERTEX_SHADER,
      fragmentShader: PULSE_RING_FRAGMENT_SHADER,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shockwaveRing = new THREE.Mesh(shockGeo, this.shockwaveMat);
    this.coreGroup.add(this.shockwaveRing);

    // 8. Core invisible hit sphere for raycasting
    const coreHit = new THREE.Mesh(
      new THREE.SphereGeometry(1.68, 16, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    coreHit.userData = { hitType: 'core', id: 'core' };
    this.coreGroup.add(coreHit);
    this.hitTargets.push(coreHit);
  }

  _computeOrbitPosition(spec, angle, outVec) {
    const x0 = Math.cos(angle) * spec.rx;
    const z0 = Math.sin(angle) * spec.rz;

    // Apply X inclination
    const cosX = Math.cos(spec.incX);
    const sinX = Math.sin(spec.incX);
    const y1 = -z0 * sinX;
    const z1 = z0 * cosX;

    // Apply Z inclination
    const cosZ = Math.cos(spec.incZ);
    const sinZ = Math.sin(spec.incZ);
    const x2 = x0 * cosZ - y1 * sinZ;
    const y2 = x0 * sinZ + y1 * cosZ;

    outVec.set(x2, y2, z1);
    return outVec;
  }

  _buildPlatforms() {
    const sphereGeo = new THREE.SphereGeometry(1, 36, 36);
    const eqRingGeo = new THREE.TorusGeometry(1.48, 0.024, 12, 76);
    const outerHairlineGeo = new THREE.TorusGeometry(1.76, 0.009, 8, 76);
    const activePulseGeo = new THREE.PlaneGeometry(5.6, 5.6, 1, 1);
    const reticleArcGeo = new THREE.TorusGeometry(1.94, 0.022, 8, 22, Math.PI * 0.28);
    const hitGeo = new THREE.SphereGeometry(1, 14, 14);

    // Pre-build shared index buffer for dynamic camera-facing Bezier plasma ribbons
    const ribbonVertCount = (BRIDGE_SEGMENTS + 1) * 2;
    const ribbonIndices = [];
    for (let i = 0; i < BRIDGE_SEGMENTS; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      ribbonIndices.push(a, b, c, b, d, c);
    }
    const ribbonProgress = new Float32Array(ribbonVertCount);
    const ribbonCross = new Float32Array(ribbonVertCount);
    for (let i = 0; i <= BRIDGE_SEGMENTS; i++) {
      const u = i / BRIDGE_SEGMENTS;
      ribbonProgress[i * 2] = u;
      ribbonProgress[i * 2 + 1] = u;
      ribbonCross[i * 2] = -1.0;
      ribbonCross[i * 2 + 1] = 1.0;
    }

    for (const spec of PLATFORM_SPECS) {
      const color = new THREE.Color(spec.color);

      // 1. Glowing elliptical orbit track line
      const orbitSegs = 160;
      const orbitPts = new Float32Array(orbitSegs * 3);
      const tmp = new THREE.Vector3();
      for (let i = 0; i < orbitSegs; i++) {
        const a = (i / orbitSegs) * Math.PI * 2;
        this._computeOrbitPosition(spec, a, tmp);
        orbitPts[i * 3] = tmp.x;
        orbitPts[i * 3 + 1] = tmp.y;
        orbitPts[i * 3 + 2] = tmp.z;
      }
      const orbitGeo = new THREE.BufferGeometry();
      orbitGeo.setAttribute('position', new THREE.BufferAttribute(orbitPts, 3));
      const orbitMat = new THREE.LineBasicMaterial({
        color: color,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const orbitLine = new THREE.LineLoop(orbitGeo, orbitMat);
      this.scene.add(orbitLine);

      // 2. Planet group
      const group = new THREE.Group();
      this.scene.add(group);

      // Glassy dark-core sphere with custom Fresnel rim shader
      const uniforms = {
        uTime: { value: 0 },
        uColor: { value: color.clone() },
        uHighlight: { value: 0 },
        uActive: { value: 0 },
        uDim: { value: 0 },
      };
      const planetMat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: PLANET_VERTEX_SHADER,
        fragmentShader: PLANET_FRAGMENT_SHADER,
        transparent: true,
      });
      const sphereMesh = new THREE.Mesh(sphereGeo, planetMat);
      group.add(sphereMesh);

      // Crisp glowing equatorial ring assembly
      const ringGroup = new THREE.Group();
      ringGroup.rotation.set(spec.ringTiltX, 0, spec.ringTiltZ);

      const eqRingMat = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const eqRing = new THREE.Mesh(eqRingGeo, eqRingMat);
      ringGroup.add(eqRing);

      const hairMat = new THREE.MeshBasicMaterial({
        color: color.clone().lerp(new THREE.Color('#ffffff'), 0.35),
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const hairRing = new THREE.Mesh(outerHairlineGeo, hairMat);
      ringGroup.add(hairRing);

      // Two opposing luminous orbit pips riding the equatorial ring
      const nodeGeo = new THREE.OctahedronGeometry(0.06, 0);
      const nodeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const pip1 = new THREE.Mesh(nodeGeo, nodeMat);
      pip1.position.set(1.48, 0, 0);
      const pip2 = new THREE.Mesh(nodeGeo, nodeMat);
      pip2.position.set(-1.48, 0, 0);
      ringGroup.add(pip1, pip2);

      group.add(ringGroup);

      // Soft volumetric atmospheric glow sprite
      const auraMat = new THREE.SpriteMaterial({
        map: this.textures.planetGlow,
        color: color,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const auraSprite = new THREE.Sprite(auraMat);
      auraSprite.scale.set(3.9, 3.9, 1);
      group.add(auraSprite);

      // Active pulsing dual ethereal GLSL halo rings (visible when active > 0)
      const activeHalo1Uniforms = {
        uColor: { value: color.clone() },
        uProgress: { value: 0 },
        uOpacity: { value: 0 },
        uSharpness: { value: 38.0 },
      };
      const activeHalo1Mat = new THREE.ShaderMaterial({
        uniforms: activeHalo1Uniforms,
        vertexShader: PULSE_RING_VERTEX_SHADER,
        fragmentShader: PULSE_RING_FRAGMENT_SHADER,
        transparent: true,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const activeHalo1 = new THREE.Mesh(activePulseGeo, activeHalo1Mat);
      group.add(activeHalo1);

      const activeHalo2Uniforms = {
        uColor: { value: color.clone().lerp(new THREE.Color('#ffffff'), 0.35) },
        uProgress: { value: 0.5 },
        uOpacity: { value: 0 },
        uSharpness: { value: 42.0 },
      };
      const activeHalo2Mat = new THREE.ShaderMaterial({
        uniforms: activeHalo2Uniforms,
        vertexShader: PULSE_RING_VERTEX_SHADER,
        fragmentShader: PULSE_RING_FRAGMENT_SHADER,
        transparent: true,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const activeHalo2 = new THREE.Mesh(activePulseGeo, activeHalo2Mat);
      group.add(activeHalo2);

      // Precision 4-segment hover / selection reticle (billboarded to camera)
      const reticleGroup = new THREE.Group();
      const reticleMat = new THREE.MeshBasicMaterial({
        color: color.clone().lerp(new THREE.Color('#ffffff'), 0.45),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      for (let i = 0; i < 4; i++) {
        const arc = new THREE.Mesh(reticleArcGeo, reticleMat);
        arc.rotation.z = i * (Math.PI * 0.5) + 0.22;
        reticleGroup.add(arc);
      }
      group.add(reticleGroup);

      // Generous invisible raycast hit sphere
      const hitMesh = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
      hitMesh.scale.setScalar(1.65);
      hitMesh.userData = { hitType: 'platform', id: spec.id };
      group.add(hitMesh);
      this.hitTargets.push(hitMesh);

      // 3. Curved 3D Quadratic Bezier Volumetric Plasma Ribbon connecting Planet -> Core
      const bridgePositions = new Float32Array(ribbonVertCount * 3);
      const bridgeGeo = new THREE.BufferGeometry();
      bridgeGeo.setIndex(ribbonIndices);
      bridgeGeo.setAttribute('position', new THREE.BufferAttribute(bridgePositions, 3));
      bridgeGeo.setAttribute('aProgress', new THREE.BufferAttribute(ribbonProgress, 1));
      bridgeGeo.setAttribute('aCross', new THREE.BufferAttribute(ribbonCross, 1));

      const bridgeUniforms = {
        uTime: { value: 0 },
        uSpeed: { value: 0.35 },
        uOpacity: { value: 0.85 },
        uSurge: { value: 0 },
        uColorStart: { value: color.clone() },
        uColorEnd: { value: new THREE.Color('#22d3ee') },
      };
      const bridgeMat = new THREE.ShaderMaterial({
        uniforms: bridgeUniforms,
        vertexShader: BRIDGE_VERTEX_SHADER,
        fragmentShader: BRIDGE_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const bridgeMesh = new THREE.Mesh(bridgeGeo, bridgeMat);
      bridgeMesh.frustumCulled = false;
      this.scene.add(bridgeMesh);

      const initialPos = new THREE.Vector3();
      this._computeOrbitPosition(spec, spec.phase, initialPos);
      group.position.copy(initialPos);

      const entry = {
        id: spec.id,
        name: spec.name,
        colorHex: spec.color,
        color,
        spec,
        group,
        sphereMesh,
        uniforms,
        ringGroup,
        eqRingMat,
        hairMat,
        auraSprite,
        auraMat,
        activeHalo1,
        activeHalo1Uniforms,
        activeHalo2,
        activeHalo2Uniforms,
        reticleGroup,
        reticleMat,
        hitMesh,
        orbitLine,
        orbitMat,
        bridgeMesh,
        bridgePositions,
        bridgeGeo,
        bridgeUniforms,
        // Live Bezier control points (updated every frame)
        p0: initialPos.clone(),
        p1: new THREE.Vector3(),
        p2: new THREE.Vector3(0, 0, 0),
        // Orbit & telemetry state
        angle: spec.phase,
        currentRadius: 0.44,
        targetRadius: 0.44,
        tokens: 0,
        api_cost_usd: 0,
        actual_usd: 0,
        bots: 0,
        active: 0,
        sharePct: 20,
        logoUrl: null,
        highlight: 0,
        surge: 0,
        pulsePhase: spec.phase * 0.7,
        anchorEl: null,
        anchorTokEl: null,
        anchorImgEl: null,
        anchorLogoWrap: null,
      };

      this.platforms.set(spec.id, entry);
      this.platformList.push(entry);
    }
  }

  _buildPacketSystems() {
    const total = STREAM_PACKETS_TOTAL + SURGE_PACKETS_TOTAL;
    this.packetPositions = new Float32Array(total * 3);
    this.packetColors = new Float32Array(total * 3);
    this.packetSizes = new Float32Array(total);
    this.packetAlphas = new Float32Array(total);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.packetPositions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.packetColors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.packetSizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.packetAlphas, 1));

    this.packetUniforms = {
      uPixelRatio: { value: this.pixelRatio },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.packetUniforms,
      vertexShader: PACKET_VERTEX_SHADER,
      fragmentShader: PACKET_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.packetPoints = new THREE.Points(geo, mat);
    this.packetPoints.frustumCulled = false;
    this.scene.add(this.packetPoints);

    // Initialize continuous ambient stream packets across the 5 platforms
    this.streamPackets = [];
    const perPlatform = Math.floor(STREAM_PACKETS_TOTAL / this.platformList.length);
    for (let i = 0; i < STREAM_PACKETS_TOTAL; i++) {
      const pIdx = Math.min(Math.floor(i / perPlatform), this.platformList.length - 1);
      const plat = this.platformList[pIdx];
      const rankInPlat = (i % perPlatform) / perPlatform;
      this.streamPackets.push({
        platformId: plat.id,
        rank: rankInPlat,
        t: Math.random(),
        speedMul: 0.72 + Math.random() * 0.62,
        baseSize: 0.24 + Math.random() * 0.28,
        spiralPhase: Math.random() * Math.PI * 2,
        spiralRadius: 0.04 + Math.random() * 0.17,
        spiralFreq: 5.5 + Math.random() * 5.0,
      });
    }

    // Initialize surge packet pool (dormant until token burns trigger surge!)
    this.surgePackets = [];
    for (let i = 0; i < SURGE_PACKETS_TOTAL; i++) {
      this.surgePackets.push({
        active: false,
        platformId: 'antigravity',
        t: 0,
        speed: 0.85,
        size: 0.42,
        spiralPhase: 0,
        spiralRadius: 0.12,
      });
    }
    this.surgeCursor = 0;
  }

  _buildSatellitePool() {
    const octGeo = new THREE.OctahedronGeometry(1, 0);
    const octWireGeo = new THREE.EdgesGeometry(octGeo, 1);
    const hitGeo = new THREE.SphereGeometry(1, 10, 10);

    for (let i = 0; i < SATELLITE_MAX; i++) {
      const group = new THREE.Group();
      group.visible = false;
      this.scene.add(group);

      const coreMat = new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.85,
      });
      const coreMesh = new THREE.Mesh(octGeo, coreMat);
      group.add(coreMesh);

      const wireMat = new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const wireMesh = new THREE.LineSegments(octWireGeo, wireMat);
      wireMesh.scale.setScalar(1.18);
      group.add(wireMesh);

      const glowMat = new THREE.SpriteMaterial({
        map: this.textures.planetGlow,
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const glowSprite = new THREE.Sprite(glowMat);
      glowSprite.scale.set(4.2, 4.2, 1);
      group.add(glowSprite);

      const hitMesh = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
      hitMesh.scale.setScalar(2.4);
      hitMesh.userData = { hitType: 'satellite', index: i };
      group.add(hitMesh);
      this.hitTargets.push(hitMesh);

      // Delicate fading orbital trail in world space
      const trailPositions = new Float32Array(SATELLITE_TRAIL_POINTS * 3);
      const trailColors = new Float32Array(SATELLITE_TRAIL_POINTS * 3);
      const trailGeo = new THREE.BufferGeometry();
      trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
      trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
      const trailMat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const trailLine = new THREE.Line(trailGeo, trailMat);
      trailLine.visible = false;
      trailLine.frustumCulled = false;
      this.scene.add(trailLine);

      this.satellites.push({
        index: i,
        active: false,
        platformId: 'antigravity',
        id: '',
        name: '',
        tokens: 0,
        api_cost_usd: 0,
        colorHex: '#22d3ee',
        color: new THREE.Color('#22d3ee'),
        group,
        coreMesh,
        coreMat,
        wireMat,
        glowMat,
        hitMesh,
        trailLine,
        trailGeo,
        trailPositions,
        trailColors,
        trailInitialized: false,
        orbitRadius: 1.25,
        orbitAngle: (i / SATELLITE_MAX) * Math.PI * 2,
        orbitSpeed: 1.05 + (i % 4) * 0.24,
        tiltX: 0.4 + (i % 3) * 0.35,
        tiltZ: -0.35 + (i % 4) * 0.28,
        scale: 0.11,
      });
    }
  }

  _buildOverlayAnchors() {
    this.overlayEl = document.createElement('div');
    this.overlayEl.className = 'tc3d-overlay';
    this.rootEl.appendChild(this.overlayEl);

    for (const plat of this.platformList) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'tc3d-anchor';
      el.style.setProperty('--tc3d-accent', plat.colorHex);
      el.style.setProperty('--tc3d-glow', `${plat.colorHex}55`);
      el.setAttribute('aria-label', `Focus ${plat.name}`);

      const logoWrap = document.createElement('span');
      logoWrap.className = 'tc3d-logo-wrap';

      const img = document.createElement('img');
      img.className = 'tc3d-logo-img';
      img.alt = plat.name;
      img.decoding = 'async';
      img.dataset.attempt = '0';
      img.src = `./static/logos/${plat.id}.svg`;
      img.addEventListener('error', () => {
        const attempt = Number(img.dataset.attempt || '0');
        if (attempt === 0) {
          img.dataset.attempt = '1';
          img.src = `./static/logos/${plat.id}.png`;
        } else {
          logoWrap.classList.add('tc3d-img-missing');
        }
      });
      img.addEventListener('load', () => {
        logoWrap.classList.remove('tc3d-img-missing');
      });

      const fallback = document.createElement('span');
      fallback.className = 'tc3d-logo-fallback';
      fallback.textContent = plat.name.slice(0, 2).toUpperCase();

      logoWrap.appendChild(img);
      logoWrap.appendChild(fallback);

      const meta = document.createElement('span');
      meta.className = 'tc3d-meta';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'tc3d-name';
      nameSpan.textContent = plat.name;

      const tokSpan = document.createElement('span');
      tokSpan.className = 'tc3d-tok';
      tokSpan.textContent = '--';

      meta.appendChild(nameSpan);
      meta.appendChild(tokSpan);

      const liveDot = document.createElement('span');
      liveDot.className = 'tc3d-live-dot';

      el.appendChild(logoWrap);
      el.appendChild(meta);
      el.appendChild(liveDot);

      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const nextId = this.focusedPlatformId === plat.id ? null : plat.id;
        this.focusPlatform(nextId);
        if (this.callbacks.onSelectPlatform) {
          this.callbacks.onSelectPlatform(nextId);
        }
      });

      el.addEventListener('pointerenter', (ev) => {
        this.hoveredAnchorId = plat.id;
        const rect = this.rootEl.getBoundingClientRect();
        this._emitHover({
          type: 'platform',
          id: plat.id,
          name: plat.name,
          tokens: plat.tokens,
          api_cost_usd: plat.api_cost_usd,
          bots: plat.bots,
          active: plat.active,
          color: plat.colorHex,
          screenX: clamp(ev.clientX - rect.left, 0, this.width),
          screenY: clamp(ev.clientY - rect.top, 0, this.height),
          clientX: ev.clientX,
          clientY: ev.clientY,
        });
      });

      el.addEventListener('pointermove', (ev) => {
        if (this.hoveredAnchorId !== plat.id) return;
        const rect = this.rootEl.getBoundingClientRect();
        this._emitHover({
          type: 'platform',
          id: plat.id,
          name: plat.name,
          tokens: plat.tokens,
          api_cost_usd: plat.api_cost_usd,
          bots: plat.bots,
          active: plat.active,
          color: plat.colorHex,
          screenX: clamp(ev.clientX - rect.left, 0, this.width),
          screenY: clamp(ev.clientY - rect.top, 0, this.height),
          clientX: ev.clientX,
          clientY: ev.clientY,
        });
      });

      el.addEventListener('pointerleave', () => {
        if (this.hoveredAnchorId === plat.id) {
          this.hoveredAnchorId = null;
          this._emitHover(null);
        }
      });

      this.overlayEl.appendChild(el);
      plat.anchorEl = el;
      plat.anchorTokEl = tokSpan;
      plat.anchorImgEl = img;
      plat.anchorLogoWrap = logoWrap;
    }
  }

  _buildFallbackView() {
    const fb = document.createElement('div');
    fb.className = 'tc3d-fallback';
    fb.innerHTML = `
      <div class="tc3d-fallback-ring">CORE</div>
      <div style="font-size:11px;color:#8493b2;text-align:center;">
        3D WebGL unavailable on this display — interactive 2D neural telemetry active
      </div>
      <div class="tc3d-fallback-grid"></div>
    `;
    const grid = fb.querySelector('.tc3d-fallback-grid');
    this.fallbackChips = new Map();
    for (const spec of PLATFORM_SPECS) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'tc3d-fallback-chip';
      chip.style.setProperty('--tc3d-accent', spec.color);
      chip.innerHTML = `<span style="width:8px;height:8px;border-radius:50%;background:${spec.color};box-shadow:0 0 8px ${spec.color}"></span><strong>${spec.name}</strong><span class="tc3d-fb-tok" style="color:${spec.color}">--</span>`;
      chip.addEventListener('click', () => {
        const nextId = this.focusedPlatformId === spec.id ? null : spec.id;
        this.focusedPlatformId = nextId;
        if (this.callbacks.onSelectPlatform) this.callbacks.onSelectPlatform(nextId);
      });
      grid.appendChild(chip);
      this.fallbackChips.set(spec.id, chip);
    }
    this.fallbackCoreEl = fb.querySelector('.tc3d-fallback-ring');
    this.rootEl.appendChild(fb);
  }

  // ---------- EVENTS & CAMERA INTERACTION ----------

  _bindEvents() {
    const dom = this.renderer.domElement;

    this._onPointerDown = (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      dom.setPointerCapture(e.pointerId);
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 1) {
        this.isDragging = true;
        this.dragDistance = 0;
        this.pointerDownPos.x = e.clientX;
        this.pointerDownPos.y = e.clientY;
        this.pointerLastPos.x = e.clientX;
        this.pointerLastPos.y = e.clientY;
        dom.classList.add('tc3d-dragging');
      } else if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        this.pinchPrevDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      }
      this.lastUserInteractAt = this.elapsed;
    };

    this._onPointerMove = (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointerInside = true;
      this.pointerScreen.x = clamp(e.clientX - rect.left, 0, this.width);
      this.pointerScreen.y = clamp(e.clientY - rect.top, 0, this.height);
      this.pointerScreen.clientX = e.clientX;
      this.pointerScreen.clientY = e.clientY;
      this.pointerNdc.x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      this.pointerNdc.y = -((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;

      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (this.pinchPrevDist > 0) {
          const delta = this.pinchPrevDist - dist;
          this.sphericalTarget.radius = clamp(this.sphericalTarget.radius + delta * 0.03, 4.2, 27.5);
        }
        this.pinchPrevDist = dist;
        this.lastUserInteractAt = this.elapsed;
        return;
      }

      if (this.isDragging) {
        const dx = e.clientX - this.pointerLastPos.x;
        const dy = e.clientY - this.pointerLastPos.y;
        this.pointerLastPos.x = e.clientX;
        this.pointerLastPos.y = e.clientY;
        this.dragDistance += Math.hypot(dx, dy);

        this.sphericalTarget.theta -= dx * 0.0068;
        this.sphericalTarget.phi = clamp(this.sphericalTarget.phi - dy * 0.0056, 0.14, Math.PI * 0.485);
        this.lastUserInteractAt = this.elapsed;
        if (this.preset === 'cinematic') {
          this.preset = 'orbital';
        }
      } else if (!this.hoveredAnchorId) {
        this._performHoverRaycast();
      }
    };

    this._onPointerUp = (e) => {
      this.activePointers.delete(e.pointerId);
      if (dom.hasPointerCapture && dom.hasPointerCapture(e.pointerId)) {
        try { dom.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      }
      if (this.activePointers.size < 2) {
        this.pinchPrevDist = 0;
      }
      if (this.activePointers.size === 0 && this.isDragging) {
        this.isDragging = false;
        dom.classList.remove('tc3d-dragging');
        if (this.dragDistance < 6) {
          this._handleCanvasClick(e);
        }
      }
    };

    this._onPointerLeave = () => {
      this.pointerInside = false;
      this.pointerNdc.set(-99, -99);
      if (!this.hoveredAnchorId) {
        this._emitHover(null);
      }
    };

    this._onWheel = (e) => {
      e.preventDefault();
      const delta = clamp(e.deltaY, -160, 160);
      const zoomFactor = 1 + delta * 0.00125;
      this.sphericalTarget.radius = clamp(this.sphericalTarget.radius * zoomFactor, 4.2, 27.5);
      this.lastUserInteractAt = this.elapsed;
    };

    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('pointermove', this._onPointerMove);
    dom.addEventListener('pointerup', this._onPointerUp);
    dom.addEventListener('pointercancel', this._onPointerUp);
    dom.addEventListener('pointerleave', this._onPointerLeave);
    dom.addEventListener('wheel', this._onWheel, { passive: false });

    this._onWindowResize = () => this.resize();
    window.addEventListener('resize', this._onWindowResize);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.containerEl);
    }
  }

  _performHoverRaycast() {
    if (!this.webglAvailable || this.isDragging) return;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitTargets, false);

    if (!hits.length) {
      this.renderer.domElement.classList.remove('tc3d-pointer');
      this._emitHover(null);
      return;
    }

    const hitObj = hits[0].object;
    const ud = hitObj.userData || {};
    this.renderer.domElement.classList.add('tc3d-pointer');

    if (ud.hitType === 'platform') {
      const plat = this.platforms.get(ud.id);
      if (plat) {
        this._emitHover({
          type: 'platform',
          id: plat.id,
          name: plat.name,
          tokens: plat.tokens,
          api_cost_usd: plat.api_cost_usd,
          bots: plat.bots,
          active: plat.active,
          color: plat.colorHex,
          screenX: this.pointerScreen.x,
          screenY: this.pointerScreen.y,
          clientX: this.pointerScreen.clientX,
          clientY: this.pointerScreen.clientY,
        });
        return;
      }
    } else if (ud.hitType === 'satellite') {
      const sat = this.satellites[ud.index];
      if (sat && sat.active) {
        this._emitHover({
          type: 'satellite',
          id: sat.id,
          name: sat.name,
          tokens: sat.tokens,
          api_cost_usd: sat.api_cost_usd,
          bots: 0,
          active: 0,
          color: sat.colorHex,
          screenX: this.pointerScreen.x,
          screenY: this.pointerScreen.y,
          clientX: this.pointerScreen.clientX,
          clientY: this.pointerScreen.clientY,
        });
        return;
      }
    } else if (ud.hitType === 'core') {
      this._emitHover({
        type: 'core',
        id: 'core',
        name: 'Neural Core Reactor',
        tokens: this.coreStats.tokens,
        api_cost_usd: this.coreStats.api_cost_usd,
        bots: this.coreStats.bots,
        active: this.coreStats.active,
        color: CORE_COLOR,
        screenX: this.pointerScreen.x,
        screenY: this.pointerScreen.y,
        clientX: this.pointerScreen.clientX,
        clientY: this.pointerScreen.clientY,
      });
      return;
    }

    this._emitHover(null);
  }

  _emitHover(info) {
    const prev = this.hoveredInfo;
    if (!info && !prev) return;
    this.hoveredInfo = info;

    // Reflect hover state onto HTML anchors
    for (const plat of this.platformList) {
      if (plat.anchorEl) {
        const isHov = Boolean(info && info.type === 'platform' && info.id === plat.id);
        plat.anchorEl.classList.toggle('tc3d-hovered', isHov);
      }
    }

    if (this.callbacks.onHoverNode) {
      this.callbacks.onHoverNode(info);
    }
  }

  _handleCanvasClick(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitTargets, false);

    if (hits.length) {
      const ud = hits[0].object.userData || {};
      if (ud.hitType === 'platform' && this.platforms.has(ud.id)) {
        const nextId = this.focusedPlatformId === ud.id ? null : ud.id;
        this.focusPlatform(nextId);
        if (this.callbacks.onSelectPlatform) this.callbacks.onSelectPlatform(nextId);
        return;
      }
      if (ud.hitType === 'satellite') {
        const sat = this.satellites[ud.index];
        if (sat && sat.active) {
          this.focusPlatform(sat.platformId);
          if (this.callbacks.onSelectPlatform) this.callbacks.onSelectPlatform(sat.platformId);
          return;
        }
      }
      if (ud.hitType === 'core') {
        this.focusedPlatformId = null;
        this._syncAnchorSelection();
        this.setCameraPreset('core');
        if (this.callbacks.onSelectPlatform) this.callbacks.onSelectPlatform(null);
        return;
      }
    }

    // Clicked empty space
    if (this.focusedPlatformId !== null) {
      this.focusPlatform(null);
    }
    if (this.callbacks.onSelectPlatform) {
      this.callbacks.onSelectPlatform(null);
    }
  }

  // ---------- PUBLIC API ----------

  update(dashboardData) {
    if (this.destroyed || !dashboardData) return;
    this.dashboardData = dashboardData;

    const summary = dashboardData.summary || {};
    const totalTokens = Number(summary.total_tokens || 0);
    const activeBots = Number(summary.active_bots || 0);
    const totalBots = Number(summary.total_bots || 0);
    const apiCost = Number(summary.api_cost_usd || 0);

    this.coreStats.tokens = totalTokens;
    this.coreStats.api_cost_usd = apiCost;
    this.coreStats.bots = totalBots;
    this.coreStats.active = activeBots;

    if (!this.webglAvailable) {
      if (this.fallbackCoreEl) this.fallbackCoreEl.textContent = fmtTokens(totalTokens);
      for (const p of (dashboardData.platforms || [])) {
        const chip = this.fallbackChips && this.fallbackChips.get(p.id);
        if (chip) {
          const tokEl = chip.querySelector('.tc3d-fb-tok');
          if (tokEl) tokEl.textContent = fmtTokens(p.tokens);
        }
      }
      return;
    }

    // Core activity energy scalar [0.35 .. 1.35]
    this.coreEnergy = clamp(0.35 + Math.min(activeBots, 8) * 0.11 + Math.log10(totalTokens + 1e5) * 0.03, 0.35, 1.35);

    // Detect token burn surge!
    const surgingPlatforms = [];
    const totalIncreased = this.prevTotalTokens !== null && totalTokens > this.prevTotalTokens;

    const incomingPlatforms = Array.isArray(dashboardData.platforms) ? dashboardData.platforms : [];
    const seenIds = new Set();
    let maxShare = 1;

    for (const p of incomingPlatforms) {
      if (!p || !this.platforms.has(p.id)) continue;
      seenIds.add(p.id);
      const entry = this.platforms.get(p.id);
      const nextTokens = Number(p.tokens || 0);
      const prevTokens = this.prevPlatformTokens.get(p.id);

      if (prevTokens !== undefined && nextTokens > prevTokens) {
        surgingPlatforms.push({ id: p.id, delta: nextTokens - prevTokens });
      }
      this.prevPlatformTokens.set(p.id, nextTokens);

      entry.tokens = nextTokens;
      entry.api_cost_usd = Number(p.api_cost_usd || 0);
      entry.actual_usd = Number(p.actual_usd || 0);
      entry.bots = Number(p.bots || 0);
      entry.active = Number(p.active || 0);
      entry.sharePct = Number(p.share_pct || 0);
      if (entry.sharePct > maxShare) maxShare = entry.sharePct;

      // Smooth log-scaled planet size: bigger token burners dominate cleanly
      const logVal = Math.log10(Math.max(0, nextTokens) + 1e5);
      entry.targetRadius = clamp(0.32 + (logVal - 5.0) * 0.125, 0.30, 0.90);

      // Update logo if server provided an explicit logo path
      if (p.logo && entry.anchorImgEl && entry.logoUrl !== p.logo) {
        entry.logoUrl = p.logo;
        entry.anchorImgEl.dataset.attempt = '1';
        entry.anchorImgEl.src = p.logo;
      }

      // Update HTML anchor label
      if (entry.anchorTokEl) {
        entry.anchorTokEl.textContent = fmtTokens(nextTokens);
      }
      if (entry.anchorEl) {
        entry.anchorEl.classList.toggle('tc3d-active', entry.active > 0);
      }
    }

    // Ensure non-present platforms still show formatted 0 cleanly
    for (const entry of this.platformList) {
      if (!seenIds.has(entry.id) && entry.anchorTokEl && entry.anchorTokEl.textContent === '--') {
        entry.anchorTokEl.textContent = '0';
      }
    }

    // Update top 8 orbiting model satellites
    this._updateSatellites(Array.isArray(dashboardData.models) ? dashboardData.models : []);

    // Trigger dramatic high-energy packet burst when tokens increase!
    if (totalIncreased || surgingPlatforms.length > 0) {
      const targets = surgingPlatforms.length > 0
        ? surgingPlatforms
        : this.platformList
            .filter((p) => p.tokens > 0)
            .sort((a, b) => b.tokens - a.tokens)
            .slice(0, 2)
            .map((p) => ({ id: p.id, delta: Math.max(1, totalTokens - (this.prevTotalTokens || 0)) }));
      this._triggerTokenSurge(targets);
    } else if (!this.hasReceivedFirstData && totalTokens > 0) {
      // Initial entry flare so the constellation wakes up with life on first payload
      this.hasReceivedFirstData = true;
      const topPlats = [...this.platformList]
        .filter((p) => p.tokens > 0)
        .sort((a, b) => b.tokens - a.tokens)
        .slice(0, 3)
        .map((p) => ({ id: p.id, delta: p.tokens }));
      this._triggerTokenSurge(topPlats, 0.65);
    }

    if (totalTokens > 0) {
      this.hasReceivedFirstData = true;
    }
    this.prevTotalTokens = totalTokens;
  }

  _updateSatellites(models) {
    const topModels = [...models]
      .filter((m) => m && Number(m.total || 0) > 0)
      .sort((a, b) => Number(b.total || 0) - Number(a.total || 0))
      .slice(0, SATELLITE_MAX);

    const maxTok = Math.max(1, ...topModels.map((m) => Number(m.total || 0)));
    const hostCounts = new Map();

    for (let i = 0; i < SATELLITE_MAX; i++) {
      const sat = this.satellites[i];
      const model = topModels[i];

      if (!model) {
        sat.active = false;
        sat.group.visible = false;
        sat.trailLine.visible = false;
        continue;
      }

      const hostId = resolvePlatformIdFromModel(model);
      const host = this.platforms.get(hostId) || this.platformList[0];
      const slot = hostCounts.get(host.id) || 0;
      hostCounts.set(host.id, slot + 1);

      const changedHost = sat.platformId !== host.id || !sat.active;
      sat.active = true;
      sat.platformId = host.id;
      sat.id = `model:${model.name || i}`;
      sat.name = String(model.name || `Model ${i + 1}`);
      sat.tokens = Number(model.total || 0);
      sat.api_cost_usd = Number(model.cost_usd || 0);

      // Luminous crystalline tint anchored to host platform color, brightened toward white-cyan
      sat.color.copy(host.color).lerp(this._coreWhite, 0.28 + (slot % 2) * 0.14);
      sat.colorHex = '#' + sat.color.getHexString();
      sat.coreMat.color.copy(sat.color);
      sat.glowMat.color.copy(host.color);

      const rel = Math.pow(clamp(sat.tokens / maxTok, 0.05, 1.0), 0.32);
      sat.scale = 0.085 + rel * 0.075;
      sat.group.scale.setScalar(sat.scale);

      sat.orbitRadius = Math.max(host.targetRadius * 2.1, 0.92) + slot * 0.34;
      sat.orbitSpeed = (slot % 2 === 0 ? 1 : -1) * (0.95 + (i % 4) * 0.22);
      sat.tiltX = 0.35 + slot * 0.48 + (i % 2) * 0.2;
      sat.tiltZ = -0.32 + slot * 0.36;

      if (changedHost) {
        sat.orbitAngle = (slot * 2.15 + i * 0.85) % (Math.PI * 2);
        sat.trailInitialized = false;
      }

      sat.group.visible = true;
      sat.trailLine.visible = true;
    }
  }

  _triggerTokenSurge(targets, strength = 1.0) {
    this.coreSurge = Math.min(1.5, this.coreSurge + 0.95 * strength);
    this.shockwaveProgress = 0.0;

    const countPerTarget = Math.max(12, Math.floor((36 * strength) / Math.max(targets.length, 1)));
    for (const item of targets) {
      const plat = this.platforms.get(item.id);
      if (!plat) continue;
      plat.surge = Math.min(1.4, plat.surge + 1.05 * strength);

      for (let k = 0; k < countPerTarget; k++) {
        const pkt = this.surgePackets[this.surgeCursor];
        this.surgeCursor = (this.surgeCursor + 1) % SURGE_PACKETS_TOTAL;
        pkt.active = true;
        pkt.platformId = plat.id;
        pkt.t = -(k * 0.018) - Math.random() * 0.03;
        pkt.speed = 0.72 + Math.random() * 0.58;
        pkt.size = 0.34 + Math.random() * 0.28;
        pkt.spiralPhase = Math.random() * Math.PI * 2;
        pkt.spiralRadius = 0.05 + Math.random() * 0.14;
      }
    }
  }

  setCameraPreset(preset) {
    const key = CAMERA_PRESETS[preset] ? preset : 'orbital';
    const cfg = CAMERA_PRESETS[key];
    this.preset = key;
    this.focusedPlatformId = null;
    this._syncAnchorSelection();

    this.sphericalTarget.radius = cfg.radius;
    this.sphericalTarget.phi = cfg.phi;
    if (cfg.theta !== null) {
      const delta = shortestAngleDelta(this.sphericalCurrent.theta, cfg.theta);
      this.sphericalTarget.theta = this.sphericalCurrent.theta + delta;
    }
    this.lookAtTarget.set(cfg.target[0], cfg.target[1], cfg.target[2]);

    if (key === 'cinematic') {
      this.autoOrbit = true;
    }
  }

  focusPlatform(platformId) {
    if (!platformId || !this.platforms.has(platformId)) {
      this.focusedPlatformId = null;
      this._syncAnchorSelection();
      this.setCameraPreset('orbital');
      return;
    }

    this.focusedPlatformId = platformId;
    this.preset = 'focus';
    this._syncAnchorSelection();

    const plat = this.platforms.get(platformId);
    // Compute flattering azimuth framing the platform in foreground with Core in background!
    const outwardTheta = Math.atan2(plat.p0.x, plat.p0.z) + 0.42;
    const delta = shortestAngleDelta(this.sphericalCurrent.theta, outwardTheta);
    this.sphericalTarget.theta = this.sphericalCurrent.theta + delta;
    this.sphericalTarget.phi = 1.14;
    this.sphericalTarget.radius = clamp(plat.targetRadius * 5.2 + 3.4, 4.8, 7.2);
    this.lookAtTarget.copy(plat.p0);

    // Subtle visual confirmation pulse
    plat.surge = Math.min(1.0, plat.surge + 0.55);
  }

  setAutoOrbit(enabled) {
    this.autoOrbit = Boolean(enabled);
  }

  _syncAnchorSelection() {
    for (const plat of this.platformList) {
      if (plat.anchorEl) {
        plat.anchorEl.classList.toggle('tc3d-selected', this.focusedPlatformId === plat.id);
      }
    }
  }

  resize() {
    if (this.destroyed || !this.webglAvailable) return;
    const { width, height } = this._getViewportSize();
    if (width === this.width && height === this.height) return;

    this.width = width;
    this.height = height;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    this.camera.aspect = width / Math.max(height, 1);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(width, height, false);

    if (this.packetUniforms) this.packetUniforms.uPixelRatio.value = this.pixelRatio;
    if (this.starUniforms) this.starUniforms.uPixelRatio.value = this.pixelRatio;
  }

  // ---------- SIMULATION & RENDER LOOP ----------

  _animate(now) {
    if (this.destroyed) return;
    this.rafId = requestAnimationFrame(this._animate);

    const rawDt = (now - this.lastFrameTime) * 0.001;
    this.lastFrameTime = now;
    const dt = clamp(rawDt, 0.001, 0.05);

    this._stepSimulation(dt, false);
    this.renderer.render(this.scene, this.camera);
  }

  _stepSimulation(dt, immediate) {
    this.elapsed += dt;
    const t = this.elapsed;

    // 1. Decay surge & shockwave smoothly
    this.coreSurge = Math.max(0, this.coreSurge - dt * 1.15);
    const coreIsHovered = this.hoveredInfo && this.hoveredInfo.type === 'core';
    this.coreHover += ((coreIsHovered ? 1 : 0) - this.coreHover) * (1 - Math.exp(-8 * dt));

    // 2. Animate Neural Core Reactor
    this.coreUniforms.uTime.value = t;
    this.coreUniforms.uEnergy.value = this.coreEnergy;
    this.coreUniforms.uSurge.value = this.coreSurge;
    this.coreUniforms.uHover.value = this.coreHover;

    this.kernelUniforms.uTime.value = t;
    this.kernelUniforms.uSurge.value = this.coreSurge;

    this.coreIco.rotation.y += dt * (0.24 + this.coreEnergy * 0.14 + this.coreSurge * 0.4);
    this.coreIco.rotation.x += dt * 0.085;
    this.coreOuterCageGroup.rotation.y -= dt * (0.16 + this.coreEnergy * 0.08);
    this.coreOuterCageGroup.rotation.z += dt * 0.065;

    for (const gyro of this.gyroRings) {
      const mul = 1 + this.coreSurge * 1.15;
      gyro.group.rotation.x += dt * gyro.rx * mul;
      gyro.group.rotation.y += dt * gyro.ry * mul;
      gyro.group.rotation.z += dt * gyro.rz * mul;
    }

    const auraBreath = 1 + Math.sin(t * 2.1) * 0.055 + this.coreSurge * 0.24;
    this.coreInnerAura.scale.set(4.5 * auraBreath, 4.5 * auraBreath, 1);
    this.coreInnerAura.material.opacity = clamp(0.64 + Math.sin(t * 2.1) * 0.08 + this.coreSurge * 0.28, 0, 1);
    this.coreOuterAura.scale.set(9.4 * (1 + this.coreSurge * 0.14), 9.4 * (1 + this.coreSurge * 0.14), 1);
    this.coreLight.intensity = 3.8 + Math.sin(t * 2.5) * 0.45 + this.coreSurge * 4.2;

    if (this.shockwaveProgress < 1.0) {
      this.shockwaveProgress = Math.min(1.0, this.shockwaveProgress + dt * 0.85);
      const easeOut = 1 - Math.pow(1 - this.shockwaveProgress, 2.6);
      this.shockwaveUniforms.uProgress.value = easeOut;
      this.shockwaveUniforms.uOpacity.value = Math.sin(this.shockwaveProgress * Math.PI) * 0.82;
    } else {
      this.shockwaveUniforms.uOpacity.value = 0;
    }

    // 3. Backdrop grid & starfield drift
    this.gridUniforms.uTime.value = t;
    this.gridUniforms.uSurge.value = this.coreSurge;
    this.starUniforms.uTime.value = t;
    this.starField.rotation.y += dt * 0.011;
    this.starField.rotation.x = Math.sin(t * 0.06) * 0.03;

    // 4. Update 5 Orbital Platform Planets & Bezier Energy Bridges
    const radiusLerp = immediate ? 1 : 1 - Math.exp(-4.5 * dt);
    const hlLerp = immediate ? 1 : 1 - Math.exp(-9.0 * dt);

    for (const plat of this.platformList) {
      const isFocused = this.focusedPlatformId === plat.id;
      const isHovered = Boolean(
        (this.hoveredInfo && this.hoveredInfo.type === 'platform' && this.hoveredInfo.id === plat.id) ||
        this.hoveredAnchorId === plat.id
      );
      const isDimmed = this.focusedPlatformId !== null && !isFocused;

      // Advance orbital motion (gentle slowdown while focused so framing stays rock-steady)
      const activeBoost = plat.active > 0 ? 1.32 : 1.0;
      const focusFactor = isFocused ? 0.25 : 1.0;
      plat.angle += dt * plat.spec.speed * activeBoost * focusFactor;
      this._computeOrbitPosition(plat.spec, plat.angle, plat.p0);

      // Subtle vertical float harmonic
      plat.p0.y += Math.sin(t * 1.15 + plat.spec.phase * 2.0) * 0.09;
      plat.group.position.copy(plat.p0);

      // Smooth radius scaling
      plat.currentRadius += (plat.targetRadius - plat.currentRadius) * radiusLerp;
      plat.group.scale.setScalar(plat.currentRadius);
      // Keep hit sphere generous for small planets
      plat.hitMesh.scale.setScalar(Math.max(1.55, 0.78 / Math.max(plat.currentRadius, 0.2)));

      // Smooth highlight & surge decay
      const hlTarget = isFocused ? 1.0 : (isHovered ? 0.85 : 0.0);
      plat.highlight += (hlTarget - plat.highlight) * hlLerp;
      plat.surge = Math.max(0, plat.surge - dt * 1.25);

      // Update planet Fresnel shader uniforms
      plat.uniforms.uTime.value = t;
      plat.uniforms.uHighlight.value = clamp(plat.highlight + plat.surge * 0.7, 0, 1.5);
      plat.uniforms.uActive.value = plat.active > 0 ? 1.0 : 0.0;
      plat.uniforms.uDim.value = isDimmed ? 0.65 : 0.0;

      // Spin planet equatorial rings smoothly
      plat.ringGroup.rotation.z += dt * (0.48 + (plat.active > 0 ? 0.45 : 0) + plat.surge * 0.9);
      plat.eqRingMat.opacity = clamp((0.68 + plat.highlight * 0.28 + plat.surge * 0.25) * (isDimmed ? 0.45 : 1.0), 0, 1);
      plat.hairMat.opacity = clamp((0.26 + plat.highlight * 0.34) * (isDimmed ? 0.35 : 1.0), 0, 1);

      // Orbit line highlight
      plat.orbitMat.opacity = clamp(
        (0.15 + plat.highlight * 0.38 + plat.surge * 0.22) * (isDimmed ? 0.42 : 1.0),
        0.04,
        0.72
      );

      // Atmospheric aura sprite
      const glowScale = 3.8 + plat.highlight * 0.95 + plat.surge * 1.25 + (plat.active > 0 ? Math.sin(t * 3.2 + plat.pulsePhase) * 0.28 : 0);
      plat.auraSprite.scale.set(glowScale, glowScale, 1);
      plat.auraMat.opacity = clamp((0.38 + plat.highlight * 0.24 + plat.surge * 0.34) * (isDimmed ? 0.42 : 1.0), 0, 0.95);

      // Active pulsing ethereal halos (when active > 0)
      if (plat.active > 0) {
        plat.pulsePhase = (plat.pulsePhase + dt * 0.52) % 1.0;
        const pA = plat.pulsePhase;
        const pB = (plat.pulsePhase + 0.5) % 1.0;

        plat.activeHalo1.visible = true;
        plat.activeHalo1.lookAt(this.camera.position);
        plat.activeHalo1Uniforms.uProgress.value = pA;
        plat.activeHalo1Uniforms.uOpacity.value = Math.sin(pA * Math.PI) * 0.72 * (isDimmed ? 0.35 : 1.0);

        plat.activeHalo2.visible = true;
        plat.activeHalo2.lookAt(this.camera.position);
        plat.activeHalo2Uniforms.uProgress.value = pB;
        plat.activeHalo2Uniforms.uOpacity.value = Math.sin(pB * Math.PI) * 0.56 * (isDimmed ? 0.35 : 1.0);
      } else {
        plat.activeHalo1.visible = false;
        plat.activeHalo2.visible = false;
      }

      // Targeting reticle (billboards smoothly to camera)
      if (plat.highlight > 0.02) {
        plat.reticleGroup.visible = true;
        plat.reticleGroup.lookAt(this.camera.position);
        plat.reticleGroup.rotateZ(t * 0.55);
        const rs = 1.0 + (1 - plat.highlight) * 0.28;
        plat.reticleGroup.scale.setScalar(rs);
        plat.reticleMat.opacity = plat.highlight * 0.85;
      } else {
        plat.reticleGroup.visible = false;
      }

      // Update live Quadratic Bezier Energy Bridge control point P1
      // Midpoint arches gracefully upward + swirls tangentially into the Core!
      this._v0.set(-plat.p0.z, 0, plat.p0.x).normalize();
      plat.p1.set(
        plat.p0.x * 0.52 + this._v0.x * plat.spec.swirl,
        plat.p0.y * 0.45 + plat.spec.archY + Math.sin(t * 0.9 + plat.spec.phase) * 0.22,
        plat.p0.z * 0.52 + this._v0.z * plat.spec.swirl
      );

      // Update camera-facing volumetric Bezier ribbon vertices in-place (zero allocations)
      const bArr = plat.bridgePositions;
      const shareFactor = clamp(plat.sharePct / 100, 0.08, 1.0);
      const baseHalfW = 0.075 + Math.pow(shareFactor, 0.5) * 0.095 + plat.highlight * 0.04 + plat.surge * 0.065;
      const camPos = this.camera.position;

      for (let i = 0; i <= BRIDGE_SEGMENTS; i++) {
        const u = i / BRIDGE_SEGMENTS;
        const inv = 1 - u;
        const a = inv * inv;
        const b = 2 * inv * u;
        const bx = a * plat.p0.x + b * plat.p1.x;
        const by = a * plat.p0.y + b * plat.p1.y;
        const bz = a * plat.p0.z + b * plat.p1.z;

        // Tangent B'(u)
        this._v1.set(
          2 * inv * (plat.p1.x - plat.p0.x) - 2 * u * plat.p1.x,
          2 * inv * (plat.p1.y - plat.p0.y) - 2 * u * plat.p1.y,
          2 * inv * (plat.p1.z - plat.p0.z) - 2 * u * plat.p1.z
        ).normalize();

        // View direction from curve point to camera
        this._v2.set(camPos.x - bx, camPos.y - by, camPos.z - bz).normalize();
        // Perpendicular billboard width vector
        this._v3.crossVectors(this._v1, this._v2);
        if (this._v3.lengthSq() < 1e-5) {
          this._v3.set(0, 1, 0);
        } else {
          this._v3.normalize();
        }

        const taper = 0.38 + 0.62 * Math.sin(u * Math.PI);
        const hw = baseHalfW * taper;
        const ox = this._v3.x * hw;
        const oy = this._v3.y * hw;
        const oz = this._v3.z * hw;

        const idxL = i * 6;
        bArr[idxL] = bx - ox;
        bArr[idxL + 1] = by - oy;
        bArr[idxL + 2] = bz - oz;
        bArr[idxL + 3] = bx + ox;
        bArr[idxL + 4] = by + oy;
        bArr[idxL + 5] = bz + oz;
      }
      plat.bridgeGeo.attributes.position.needsUpdate = true;

      const bridgeSpeed = 0.30 + shareFactor * 0.95 + (plat.active > 0 ? 0.35 : 0);
      const bridgeOpacity = clamp((0.52 + Math.pow(shareFactor, 0.5) * 0.45 + plat.highlight * 0.32) * (isDimmed ? 0.28 : 1.0), 0.16, 1.0);

      plat.bridgeUniforms.uTime.value = t;
      plat.bridgeUniforms.uSpeed.value = bridgeSpeed;
      plat.bridgeUniforms.uOpacity.value = bridgeOpacity;
      plat.bridgeUniforms.uSurge.value = plat.surge;
    }

    // 5. Update 680 Luminous Token Packets streaming along Bezier curves!
    this._updatePackets(dt, t);

    // 6. Update Orbiting Top-8 Model Satellites & Trails
    this._updateSatellitesMotion(dt, t);

    // 7. Smooth Damped Spherical Camera Controller
    this._updateCamera(dt, t, immediate);

    // 8. Project 2D Crisp HTML Floating Label Anchors (depth-faded behind core)
    this._updateOverlayAnchors();
  }

  _evalBezierAndOffset(plat, u, spiralPhase, spiralRadius, spiralFreq, outVec) {
    const inv = 1 - u;
    const a = inv * inv;
    const b = 2 * inv * u;

    // Position on quadratic Bezier (P2 = 0,0,0)
    const bx = a * plat.p0.x + b * plat.p1.x;
    const by = a * plat.p0.y + b * plat.p1.y;
    const bz = a * plat.p0.z + b * plat.p1.z;

    // Tangent B'(u) = 2(1-u)(P1 - P0) + 2u(0 - P1)
    this._v1.set(
      2 * inv * (plat.p1.x - plat.p0.x) - 2 * u * plat.p1.x,
      2 * inv * (plat.p1.y - plat.p0.y) - 2 * u * plat.p1.y,
      2 * inv * (plat.p1.z - plat.p0.z) - 2 * u * plat.p1.z
    ).normalize();

    // Build orthonormal basis around tangent for helical energy spread
    this._v2.set(0, 1, 0);
    if (Math.abs(this._v1.y) > 0.94) this._v2.set(1, 0, 0);
    this._v3.crossVectors(this._v1, this._v2).normalize();
    this._v4.crossVectors(this._v3, this._v1).normalize();

    const env = Math.sin(u * Math.PI);
    const ang = u * spiralFreq + spiralPhase;
    const r = spiralRadius * env;
    const ox = (this._v3.x * Math.cos(ang) + this._v4.x * Math.sin(ang)) * r;
    const oy = (this._v3.y * Math.cos(ang) + this._v4.y * Math.sin(ang)) * r;
    const oz = (this._v3.z * Math.cos(ang) + this._v4.z * Math.sin(ang)) * r;

    outVec.set(bx + ox, by + oy, bz + oz);
    return outVec;
  }

  _updatePackets(dt, t) {
    const pos = this.packetPositions;
    const col = this.packetColors;
    const sizes = this.packetSizes;
    const alphas = this.packetAlphas;

    // Continuous stream packets
    for (let i = 0; i < STREAM_PACKETS_TOTAL; i++) {
      const p = this.streamPackets[i];
      const plat = this.platforms.get(p.platformId);
      const share = clamp((plat ? plat.sharePct : 10) / 100, 0.04, 1.0);
      const isDimmed = this.focusedPlatformId !== null && this.focusedPlatformId !== p.platformId;

      // Active packet density scales cleanly with platform share (minimum 38% visible so every platform looks alive)
      const densityCutoff = clamp(0.38 + Math.pow(share, 0.52) * 0.62 + (plat.active > 0 ? 0.14 : 0), 0.38, 1.0);
      const speed = (0.18 + Math.pow(share, 0.55) * 0.38 + (plat.active > 0 ? 0.14 : 0) + plat.surge * 0.35) * p.speedMul;

      p.t += dt * speed;
      if (p.t >= 1.0) p.t -= 1.0;

      const idx = i * 3;
      if (p.rank > densityCutoff) {
        alphas[i] = 0;
        continue;
      }

      this._evalBezierAndOffset(plat, p.t, p.spiralPhase + t * 1.4, p.spiralRadius, p.spiralFreq, this._v5);
      pos[idx] = this._v5.x;
      pos[idx + 1] = this._v5.y;
      pos[idx + 2] = this._v5.z;

      // Preserve vivid platform brand color along most of the stream, heating to white-cyan at Core absorption
      const coreMix = Math.pow(p.t, 3.2) * 0.68;
      this._colorA.copy(plat.color).lerp(this._coreWhite, coreMix);
      col[idx] = this._colorA.r;
      col[idx + 1] = this._colorA.g;
      col[idx + 2] = this._colorA.b;

      const env = Math.sin(p.t * Math.PI);
      const absorptionFlare = 1.0 + Math.pow(p.t, 4.5) * 0.72;
      sizes[i] = p.baseSize * (0.85 + Math.pow(share, 0.5) * 0.65 + plat.highlight * 0.32) * absorptionFlare;
      alphas[i] = clamp(env * (0.76 + share * 0.34 + plat.highlight * 0.24) * (isDimmed ? 0.26 : 1.0), 0, 1);
    }

    // High-energy Surge Packets
    for (let j = 0; j < SURGE_PACKETS_TOTAL; j++) {
      const idxP = STREAM_PACKETS_TOTAL + j;
      const idx = idxP * 3;
      const sp = this.surgePackets[j];

      if (!sp.active) {
        alphas[idxP] = 0;
        continue;
      }

      sp.t += dt * sp.speed;
      if (sp.t >= 1.0) {
        sp.active = false;
        alphas[idxP] = 0;
        continue;
      }
      if (sp.t < 0) {
        alphas[idxP] = 0;
        continue;
      }

      const plat = this.platforms.get(sp.platformId) || this.platformList[0];
      this._evalBezierAndOffset(plat, sp.t, sp.spiralPhase + t * 3.0, sp.spiralRadius, 8.5, this._v5);
      pos[idx] = this._v5.x;
      pos[idx + 1] = this._v5.y;
      pos[idx + 2] = this._v5.z;

      this._colorA.copy(plat.color).lerp(this._coreWhite, 0.45 + sp.t * 0.52);
      col[idx] = this._colorA.r;
      col[idx + 1] = this._colorA.g;
      col[idx + 2] = this._colorA.b;

      const env = Math.sin(sp.t * Math.PI);
      sizes[idxP] = sp.size * (1.0 + Math.sin(sp.t * Math.PI) * 0.55);
      alphas[idxP] = clamp(env * 1.15, 0, 1);
    }

    const attrs = this.packetPoints.geometry.attributes;
    attrs.position.needsUpdate = true;
    attrs.aColor.needsUpdate = true;
    attrs.aSize.needsUpdate = true;
    attrs.aAlpha.needsUpdate = true;
  }

  _updateSatellitesMotion(dt, t) {
    for (const sat of this.satellites) {
      if (!sat.active) continue;
      const host = this.platforms.get(sat.platformId);
      if (!host) continue;

      const isDimmed = this.focusedPlatformId !== null && this.focusedPlatformId !== host.id;
      sat.orbitAngle += dt * sat.orbitSpeed;

      // Local inclined micro-orbit around host planet
      const lx0 = Math.cos(sat.orbitAngle) * sat.orbitRadius;
      const lz0 = Math.sin(sat.orbitAngle) * sat.orbitRadius;

      const cosX = Math.cos(sat.tiltX);
      const sinX = Math.sin(sat.tiltX);
      const ly1 = -lz0 * sinX;
      const lz1 = lz0 * cosX;

      const cosZ = Math.cos(sat.tiltZ);
      const sinZ = Math.sin(sat.tiltZ);
      const lx = lx0 * cosZ - ly1 * sinZ;
      const ly = lx0 * sinZ + ly1 * cosZ;

      const wx = host.p0.x + lx;
      const wy = host.p0.y + ly;
      const wz = host.p0.z + lz1;

      sat.group.position.set(wx, wy, wz);
      sat.group.rotation.y += dt * 1.85;
      sat.group.rotation.x += dt * 1.15;

      const alphaFactor = isDimmed ? 0.30 : 1.0;
      sat.coreMat.opacity = 0.86 * alphaFactor;
      sat.wireMat.opacity = 0.92 * alphaFactor;
      sat.glowMat.opacity = (0.58 + 0.16 * Math.sin(t * 3.0 + sat.index)) * alphaFactor;

      // Update trailing orbital ribbon (analytical past-angle trace so trail hugs planet cleanly!)
      const tPos = sat.trailPositions;
      const tCol = sat.trailColors;
      const dirSign = Math.sign(sat.orbitSpeed) || 1;
      for (let k = 0; k < SATELLITE_TRAIL_POINTS; k++) {
        const frac = k / (SATELLITE_TRAIL_POINTS - 1);
        const pastAngle = sat.orbitAngle - dirSign * frac * 1.35;

        const px0 = Math.cos(pastAngle) * sat.orbitRadius;
        const pz0 = Math.sin(pastAngle) * sat.orbitRadius;
        const py1 = -pz0 * sinX;
        const pz1 = pz0 * cosX;
        const px = px0 * cosZ - py1 * sinZ;
        const py = px0 * sinZ + py1 * cosZ;

        const idx = k * 3;
        tPos[idx] = host.p0.x + px;
        tPos[idx + 1] = host.p0.y + py;
        tPos[idx + 2] = host.p0.z + pz1;

        const fade = Math.pow(1 - frac, 2.0) * alphaFactor;
        tCol[idx] = sat.color.r * fade;
        tCol[idx + 1] = sat.color.g * fade;
        tCol[idx + 2] = sat.color.b * fade;
      }
      sat.trailGeo.attributes.position.needsUpdate = true;
      sat.trailGeo.attributes.color.needsUpdate = true;
    }
  }

  _updateCamera(dt, t, immediate) {
    // If focused on a platform, track its smooth orbital position
    if (this.focusedPlatformId && this.platforms.has(this.focusedPlatformId)) {
      const plat = this.platforms.get(this.focusedPlatformId);
      this.lookAtTarget.copy(plat.p0);
    }

    // Smooth auto-orbit (pauses briefly after user interaction)
    const idleFor = t - this.lastUserInteractAt;
    if (this.autoOrbit && !this.isDragging && idleFor > 2.2) {
      if (this.preset === 'cinematic') {
        this.sphericalTarget.theta += dt * 0.165;
        this.sphericalTarget.phi = 1.24 + Math.sin(t * 0.28) * 0.22;
        this.sphericalTarget.radius = 12.2 + Math.cos(t * 0.21) * 1.65;
      } else if (this.focusedPlatformId) {
        this.sphericalTarget.theta += dt * 0.095;
      } else {
        this.sphericalTarget.theta += dt * 0.11;
      }
    }

    // Clamp bounds safely so we never clip inside the Core or beneath the grid
    this.sphericalTarget.phi = clamp(this.sphericalTarget.phi, 0.14, Math.PI * 0.485);
    this.sphericalTarget.radius = clamp(this.sphericalTarget.radius, 4.2, 27.5);

    const k = immediate ? 1 : 1 - Math.exp(-5.4 * dt);
    this.sphericalCurrent.radius += (this.sphericalTarget.radius - this.sphericalCurrent.radius) * k;
    this.sphericalCurrent.phi += (this.sphericalTarget.phi - this.sphericalCurrent.phi) * k;
    this.sphericalCurrent.theta += (this.sphericalTarget.theta - this.sphericalCurrent.theta) * k;
    this.lookAtCurrent.lerp(this.lookAtTarget, k);

    this._applyCameraFromSpherical();
  }

  _applyCameraFromSpherical() {
    const { radius, phi, theta } = this.sphericalCurrent;
    const sinPhi = Math.sin(phi);
    this.camera.position.set(
      this.lookAtCurrent.x + radius * sinPhi * Math.sin(theta),
      this.lookAtCurrent.y + radius * Math.cos(phi),
      this.lookAtCurrent.z + radius * sinPhi * Math.cos(theta)
    );
    this.camera.lookAt(this.lookAtCurrent);
    this.camera.updateMatrixWorld();
  }

  _updateOverlayAnchors() {
    if (!this.overlayEl) return;
    const camPos = this.camera.position;
    const coreDist = camPos.length();
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const halfH = this.height * 0.5;
    const focalLen = halfH / Math.tan(fovRad * 0.5);

    for (const plat of this.platformList) {
      const el = plat.anchorEl;
      if (!el) continue;

      this._proj.copy(plat.p0);
      this._proj.project(this.camera);

      // Hide if behind camera clipping plane
      if (this._proj.z > 1.0 || this._proj.z < -1.0) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        continue;
      }

      const sx = (this._proj.x * 0.5 + 0.5) * this.width;
      const sy = (-this._proj.y * 0.5 + 0.5) * this.height;
      const dist = camPos.distanceTo(plat.p0);
      const projectedRadiusPx = clamp((plat.currentRadius * 1.52 * focalLen) / Math.max(dist, 0.5), 14, 175);

      // Keep anchor neatly above the planet's equatorial halo
      const anchorX = clamp(sx, 60, this.width - 60);
      const anchorY = clamp(sy - projectedRadiusPx - 10, 32, this.height - 14);

      // Depth-fade cleanly when orbiting behind the Neural Core silhouette
      const behindCore = dist > coreDist + 0.5;
      this._v0.copy(plat.p0).sub(camPos).normalize();
      this._v1.copy(camPos).negate().normalize();
      const alignCore = this._v0.dot(this._v1);
      const behindCoreSilhouette = behindCore && alignCore > 0.986;

      const isFocused = this.focusedPlatformId === plat.id;
      const isHovered = this.hoveredAnchorId === plat.id || (this.hoveredInfo && this.hoveredInfo.id === plat.id);

      let opacity = 0.97;
      let scale = 1.0;
      if (isFocused || isHovered) {
        opacity = 1.0;
        scale = 1.04;
      } else if (behindCoreSilhouette) {
        opacity = 0.32;
        scale = 0.87;
      } else if (behindCore) {
        const depthFade = clamp(1 - (dist - coreDist) / 26.0, 0.72, 0.90);
        opacity = depthFade;
        scale = 0.92 + (depthFade - 0.72) * 0.35;
      }

      if (this.focusedPlatformId && !isFocused && !isHovered) {
        opacity *= 0.55;
      }

      el.style.transform = `translate3d(${anchorX.toFixed(1)}px, ${anchorY.toFixed(1)}px, 0) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
      el.style.opacity = opacity.toFixed(3);
      el.style.pointerEvents = opacity > 0.2 ? 'auto' : 'none';
      el.style.zIndex = String(Math.max(1, Math.round(1000 - dist * 20) + (isFocused || isHovered ? 500 : 0)));
    }
  }

  // ---------- CLEANUP ----------

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    if (this._onWindowResize) {
      window.removeEventListener('resize', this._onWindowResize);
    }

    if (this.webglAvailable && this.renderer && this.renderer.domElement) {
      const dom = this.renderer.domElement;
      dom.removeEventListener('pointerdown', this._onPointerDown);
      dom.removeEventListener('pointermove', this._onPointerMove);
      dom.removeEventListener('pointerup', this._onPointerUp);
      dom.removeEventListener('pointercancel', this._onPointerUp);
      dom.removeEventListener('pointerleave', this._onPointerLeave);
      dom.removeEventListener('wheel', this._onWheel);
    }

    if (this.scene) {
      const geometries = new Set();
      const materials = new Set();
      this.scene.traverse((obj) => {
        if (obj.geometry) geometries.add(obj.geometry);
        if (obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => materials.add(m));
          } else {
            materials.add(obj.material);
          }
        }
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    }

    if (this.textures) {
      Object.values(this.textures).forEach((tex) => tex && tex.dispose && tex.dispose());
    }

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }

    if (this.rootEl && this.rootEl.parentNode) {
      this.rootEl.parentNode.removeChild(this.rootEl);
    }

    this.platforms.clear();
    this.platformList = [];
    this.satellites = [];
    this.hitTargets = [];
  }
}
