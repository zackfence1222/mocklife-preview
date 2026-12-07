import { esc } from '../icons.mjs';

const THEME_STORAGE_KEY = 'mocklife.v3.theme';
const VALID_POLARITIES = new Set(['paper', 'cinema']);
const VALID_THEMES = new Set(['light', 'nocturne']);

let samplerCanvas = null;
let samplerCtx = null;

function updateThemeColorMeta() {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  const polarity = getSurfacePolarity();
  if (polarity === 'cinema') {
    meta.setAttribute('content', '#0a0c0f');
  } else {
    meta.setAttribute('content', getThemeMode() === 'nocturne' ? '#111316' : '#f7f6f2');
  }
}

export function getSurfacePolarity() {
  if (typeof document === 'undefined') return 'paper';
  const raw = document.documentElement?.dataset?.polarity;
  return VALID_POLARITIES.has(raw) ? raw : 'paper';
}

export function setSurfacePolarity(polarity) {
  const next = VALID_POLARITIES.has(polarity) ? polarity : 'paper';
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.dataset.polarity = next;
    updateThemeColorMeta();
  }
  return next;
}

export function getThemeMode() {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement?.dataset?.theme === 'nocturne' ? 'nocturne' : 'light';
}

export function setThemeMode(mode) {
  const next = VALID_THEMES.has(mode) ? mode : 'light';
  if (typeof document !== 'undefined' && document.documentElement) {
    if (next === 'nocturne') {
      document.documentElement.dataset.theme = 'nocturne';
    } else {
      delete document.documentElement.dataset.theme;
    }
    updateThemeColorMeta();
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    }
  } catch {}
  return next;
}

export function toggleThemeMode() {
  return setThemeMode(getThemeMode() === 'nocturne' ? 'light' : 'nocturne');
}

export function initThemeFromStorage(storage) {
  let saved = null;
  try {
    if (storage && typeof storage.getItem === 'function') {
      saved = storage.getItem(THEME_STORAGE_KEY);
    } else if (storage && typeof storage.getThemeMode === 'function') {
      saved = storage.getThemeMode();
    } else if (typeof window !== 'undefined' && window.localStorage) {
      saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    }
  } catch {}
  return setThemeMode(VALID_THEMES.has(saved) ? saved : 'light');
}

function srgbToLinear(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearToSrgbByte(v) {
  const clamped = Math.max(0, Math.min(1, v));
  const s = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(Math.max(0, Math.min(255, s * 255)));
}

function clampOklchChroma(r8, g8, b8, maxChroma = 0.05) {
  const r = srgbToLinear(r8);
  const g = srgbToLinear(g8);
  const b = srgbToLinear(b8);

  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  let a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  let bOk = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;

  const chroma = Math.hypot(a, bOk);
  if (chroma > maxChroma && chroma > 1e-6) {
    const scale = maxChroma / chroma;
    a *= scale;
    bOk *= scale;
  }

  const lOut = Math.pow(L + 0.3963377774 * a + 0.2158037573 * bOk, 3);
  const mOut = Math.pow(L - 0.1055613458 * a - 0.0638541728 * bOk, 3);
  const sOut = Math.pow(L - 0.0894841775 * a - 1.2914855480 * bOk, 3);

  return [
    linearToSrgbByte(4.0767416621 * lOut - 3.3077115913 * mOut + 0.2309699292 * sOut),
    linearToSrgbByte(-1.2684380046 * lOut + 2.6097574011 * mOut - 0.3413193965 * sOut),
    linearToSrgbByte(-0.0041960863 * lOut - 0.7034186147 * mOut + 1.7076147010 * sOut),
  ];
}

/**
 * Sample a 16x16 offscreen canvas of `mediaEl`, clamp OKLCH chroma <= 0.05,
 * blend into deep carbon scrim RGB, and bump `--v3-scrim-gain` to 0.84 when bright (> 0.72).
 */
export function sampleSceneScrimRgb(mediaEl, targetEl = (typeof document !== 'undefined' ? document.documentElement : null)) {
  const apply = (rgbStr, gainStr) => {
    if (targetEl?.style) {
      targetEl.style.setProperty('--v3-scene-scrim-rgb', rgbStr);
      targetEl.style.setProperty('--v3-scrim-gain', gainStr);
    }
  };

  if (!mediaEl || typeof document === 'undefined') {
    apply('10, 12, 16', '0.70');
    return { rgb: '10, 12, 16', gain: 0.7, luminance: 0, fallback: true };
  }

  try {
    if (!samplerCanvas) {
      samplerCanvas = document.createElement('canvas');
      samplerCanvas.width = 16;
      samplerCanvas.height = 16;
      samplerCtx = samplerCanvas.getContext('2d', { willReadFrequently: true });
    }
    if (!samplerCtx) throw new Error('2D context unavailable');

    samplerCtx.clearRect(0, 0, 16, 16);
    samplerCtx.drawImage(mediaEl, 0, 0, 16, 16);
    const { data } = samplerCtx.getImageData(0, 0, 16, 16);

    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 16) continue;
      sumR += data[i];
      sumG += data[i + 1];
      sumB += data[i + 2];
      count++;
    }
    if (count === 0) throw new Error('Empty media frame');

    const avgR = sumR / count;
    const avgG = sumG / count;
    const avgB = sumB / count;
    const luminance = (0.2126 * avgR + 0.7152 * avgG + 0.0722 * avgB) / 255;

    const [cr, cg, cb] = clampOklchChroma(avgR, avgG, avgB, 0.05);
    // Anchor scrim darkness around carbon (10, 12, 16) while retaining subtle scene tint
    const scrimR = Math.round(10 * 0.72 + cr * 0.28);
    const scrimG = Math.round(12 * 0.72 + cg * 0.28);
    const scrimB = Math.round(16 * 0.72 + cb * 0.28);

    const rgbStr = `${scrimR}, ${scrimG}, ${scrimB}`;
    const gain = luminance > 0.72 ? 0.84 : 0.70;
    apply(rgbStr, gain.toFixed(2));
    return { rgb: rgbStr, gain, luminance, fallback: false };
  } catch {
    apply('10, 12, 16', '0.70');
    return { rgb: '10, 12, 16', gain: 0.7, luminance: 0, fallback: true };
  }
}

export function renderProgressiveVeil({ position = 'top', heightPx = 104, className = '' } = {}) {
  const pos = position === 'bottom' ? 'bottom' : 'top';
  const height = Number.isFinite(Number(heightPx)) ? Math.max(24, Math.round(Number(heightPx))) : 104;
  const extra = className ? ` ${esc(className)}` : '';
  return `<div class="v3-progressive-veil is-${pos}${extra}" data-position="${pos}" style="height:${height}px" aria-hidden="true"><i></i><i></i></div>`;
}

export function renderNakedTabRail({ items = [], activeId = '', className = '', attrs = '' } = {}) {
  const extra = className ? ` ${esc(className)}` : '';
  const extraAttrs = attrs ? ` ${attrs}` : '';
  const buttons = (items || []).map((item) => {
    const id = String(item?.id ?? '');
    const active = id === String(activeId);
    const itemAttrs = item?.attrs ? ` ${item.attrs}` : '';
    const iconHtml = item?.iconHtml ? `<span class="v3-naked-tab-icon" aria-hidden="true">${item.iconHtml}</span>` : '';
    const badgeHtml = item?.badge != null && item.badge !== ''
      ? `<span class="v3-naked-tab-badge">${esc(item.badge)}</span>`
      : '';
    return `<button type="button" class="v3-naked-tab${active ? ' is-active' : ''}" role="tab" aria-selected="${active ? 'true' : 'false'}" data-tab-id="${esc(id)}"${itemAttrs}>${iconHtml}<span>${esc(item?.label ?? id)}</span>${badgeHtml}</button>`;
  }).join('');
  return `<div class="v3-naked-tab-rail${extra}" role="tablist"${extraAttrs}>${buttons}</div>`;
}

export function renderLiquidPill({ label = '', iconHtml = '', attrs = '', className = '', portal = false } = {}) {
  const extra = className ? ` ${esc(className)}` : '';
  const portalCls = portal ? ' is-portal' : '';
  const extraAttrs = attrs ? ` ${attrs}` : '';
  const iconPart = iconHtml ? `<span class="v3-liquid-pill-icon" aria-hidden="true">${iconHtml}</span>` : '';
  return `<button type="button" class="v3-liquid-pill${portalCls}${extra}"${extraAttrs}>${iconPart}<span>${esc(label)}</span></button>`;
}

export function renderEtchedMetaLine(parts = [], className = '') {
  const filtered = (Array.isArray(parts) ? parts : [parts])
    .map((p) => (p == null ? '' : String(p).trim()))
    .filter(Boolean);
  const extra = className ? ` ${esc(className)}` : '';
  const html = filtered
    .map((part) => `<span>${esc(part)}</span>`)
    .join('<span class="v3-etched-sep" aria-hidden="true">·</span>');
  return `<span class="v3-etched-meta-line${extra}">${html}</span>`;
}
