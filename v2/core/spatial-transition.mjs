/**
 * MockLife v3.0 — 4-Level Spatial Optical Transition Engine.
 *
 * Implements:
 * - Tier-1 Zero-VRAM Prewarm (`prefetchExperienceTier1`)
 * - 240ms Optical Exposure-Ramp Bridge (`runExposureRampBridge`)
 * - Level 1 (340ms): Card <-> Note Detail Morph (`transitionCardToNote`, `bindNotePullDownDismiss`)
 * - Level 2 (560ms): Dual-Mode Optical Dive into 3D (`beginOpticalDive`)
 * - Level 3 (300ms): Mini-Globe -> 3D Earth Orbital Dive (`transitionMiniGlobeToEarth`)
 * - Level 4 (360-380ms): Reverse Optical Pull-Out (`transitionReversePullOut`)
 */

import {
  isMountainPlaceOrExperience,
  getMountainEntry,
} from '../registries/mountain-expeditions-registry.mjs';

const prefetchedKeys = new Set();
const prefetchedUrls = new Set();
let transitionStyleInjected = false;

const LANDMARK_SITE_BY_PLACE = Object.freeze({
  'rome-colosseum': 'rome',
  'berlin-brandenburg-gate': 'berlin',
  'osaka-shitennoji': 'osaka',
  'petra-treasury': 'petra',
});

function isReducedMotion() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function ensureTransitionStyles() {
  if (transitionStyleInjected || typeof document === 'undefined' || !document.head) return;
  if (document.querySelector('style[data-v3-spatial-transition]')) {
    transitionStyleInjected = true;
    return;
  }
  const style = document.createElement('style');
  style.dataset.v3SpatialTransition = '1';
  style.textContent = `
    .v3-portal-stage {
      position: fixed;
      inset: 0;
      z-index: 25;
      pointer-events: none;
      overflow: hidden;
      contain: layout style;
      background: transparent;
    }
    .v3-portal-frame {
      position: absolute;
      inset: 0;
      overflow: hidden;
      will-change: clip-path, transform, opacity;
      background: #0a0c0f;
    }
    .v3-portal-media {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      will-change: transform, filter, opacity;
    }
    .v3-portal-edge-softness {
      position: absolute;
      inset: 0;
      pointer-events: none;
      opacity: 0;
      will-change: opacity;
    }
    .v3-portal-iris-blur {
      position: absolute;
      inset: 0;
      pointer-events: none;
      opacity: 0;
      -webkit-backdrop-filter: blur(10px);
      backdrop-filter: blur(10px);
      will-change: opacity;
    }
    .v3-portal-aperture-ring {
      position: fixed;
      left: 50%;
      top: 50%;
      width: 20px;
      height: 20px;
      margin: -10px 0 0 -10px;
      border-radius: 999px;
      border: 1px solid rgba(250, 249, 246, 0.42);
      pointer-events: none;
      opacity: 0;
      transform: scale(0.92);
      transition: opacity 280ms ease;
    }
    .v3-portal-aperture-ring.is-breathing {
      opacity: 1;
      animation: v3-aperture-breathe 2.2s ease-in-out infinite;
    }
    @keyframes v3-aperture-breathe {
      0%, 100% { transform: scale(0.94); opacity: 0.34; }
      50% { transform: scale(1.18); opacity: 0.72; }
    }
    .v3-portal-whisper {
      position: fixed;
      left: 50%;
      bottom: calc(36px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%);
      margin: 0;
      padding: 0 20px;
      max-width: min(88vw, 440px);
      text-align: center;
      font: 500 13px/1.45 var(--v3-font-sans, -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif);
      letter-spacing: 0.04em;
      color: rgba(250, 249, 246, 0.88);
      text-shadow: 0 1px 12px rgba(0, 0, 0, 0.56);
      pointer-events: none;
      opacity: 0;
      transition: opacity 240ms ease;
    }
    .v3-portal-whisper.is-visible {
      opacity: 1;
    }
    .v3-portal-back-btn {
      position: fixed;
      top: calc(10px + env(safe-area-inset-top, 0px));
      left: 12px;
      z-index: 26;
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-width: 44px;
      min-height: 44px;
      padding: 0 10px;
      border: 0;
      background: transparent;
      color: rgba(250, 249, 246, 0.94);
      font: 500 14px/1 var(--v3-font-sans, -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif);
      text-shadow: 0 1px 10px rgba(0, 0, 0, 0.58);
      cursor: pointer;
    }
    .v3-portal-back-btn:active {
      transform: scale(0.94);
    }
    .v3-exposure-vignette {
      z-index: 24;
    }
  `;
  document.head.append(style);
  transitionStyleInjected = true;
}

function addPrefetchLink(href, as = 'fetch') {
  if (!href || prefetchedUrls.has(href) || typeof document === 'undefined' || !document.head) return;
  prefetchedUrls.add(href);
  try {
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = href;
    if (as) link.as = as;
    link.crossOrigin = 'anonymous';
    document.head.append(link);
  } catch {}
}

function normalizeRect(rect) {
  if (!rect || typeof rect !== 'object') return null;
  const left = Number(rect.left);
  const top = Number(rect.top);
  const width = Number(rect.width);
  const height = Number(rect.height);
  if (![left, top, width, height].every(Number.isFinite) || width <= 4 || height <= 4) {
    return null;
  }
  return {
    left,
    top,
    width,
    height,
    right: Number.isFinite(Number(rect.right)) ? Number(rect.right) : left + width,
    bottom: Number.isFinite(Number(rect.bottom)) ? Number(rect.bottom) : top + height,
  };
}

function parseFocalPoint(focalPoint) {
  if (typeof focalPoint === 'string' && focalPoint.trim()) {
    return focalPoint.trim();
  }
  if (focalPoint && Number.isFinite(focalPoint.x) && Number.isFinite(focalPoint.y)) {
    return `${focalPoint.x}% ${focalPoint.y}%`;
  }
  return '50% 44%';
}

function buildMediaProxyNode({ mediaUrl, mediaEl, focalPoint }) {
  const origin = parseFocalPoint(focalPoint);
  if (mediaEl && typeof HTMLVideoElement !== 'undefined' && mediaEl instanceof HTMLVideoElement && mediaEl.readyState >= 2) {
    try {
      const vw = mediaEl.videoWidth || mediaEl.clientWidth || 720;
      const vh = mediaEl.videoHeight || mediaEl.clientHeight || 1280;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(240, Math.min(960, vw));
      canvas.height = Math.max(240, Math.round(canvas.width * (vh / Math.max(1, vw))));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(mediaEl, 0, 0, canvas.width, canvas.height);
        canvas.className = 'v3-portal-media';
        canvas.style.objectPosition = origin;
        canvas.style.transformOrigin = origin;
        return canvas;
      }
    } catch {}
  }

  const src = mediaUrl || (mediaEl?.currentSrc || mediaEl?.getAttribute?.('src') || mediaEl?.poster || '');
  if (src) {
    const img = document.createElement('img');
    img.className = 'v3-portal-media';
    img.src = src;
    img.alt = '';
    img.decoding = 'async';
    img.style.objectPosition = origin;
    img.style.transformOrigin = origin;
    return img;
  }

  const fallback = document.createElement('div');
  fallback.className = 'v3-portal-media';
  fallback.style.background = 'radial-gradient(circle at 50% 42%, #1d242e 0%, #0a0c0f 85%)';
  fallback.style.transformOrigin = origin;
  return fallback;
}

function safeAnimate(el, keyframes, options) {
  if (!el || typeof el.animate !== 'function') {
    return {
      finished: Promise.resolve(),
      cancel() {},
    };
  }
  try {
    return el.animate(keyframes, options);
  } catch {
    return {
      finished: Promise.resolve(),
      cancel() {},
    };
  }
}

/**
 * Tier-1 Zero-VRAM Prewarm:
 * Prefetches ESM driver module + route.json / scene.json ONLY.
 * Strictly creates ZERO WebGL contexts ahead of time.
 */
export function prefetchExperienceTier1({
  experienceId = null,
  driverId = null,
  placeId = null,
  sceneId = null,
  sceneManifestUrl = null,
  entryUrl = null,
} = {}) {
  if (typeof navigator !== 'undefined' && navigator.connection?.saveData) {
    return Promise.resolve({ skipped: 'save-data' });
  }
  const key = `${driverId || ''}|${experienceId || ''}|${placeId || ''}|${sceneId || ''}`;
  if (prefetchedKeys.has(key)) {
    return Promise.resolve({ cached: true });
  }
  prefetchedKeys.add(key);

  const tasks = [];
  const expStr = String(experienceId || '');
  const resolvedDriver = driverId
    || (expStr.startsWith('trail-') ? 'national-trail'
      : expStr.startsWith('landmark-') ? 'landmark-roam'
        : expStr === 'everest-3d' ? 'everest-3d'
          : (expStr === 'everest-stages' || expStr === 'everest-south-col' || expStr === 'everest-summit-ski' || expStr === 'everest-summit-glide') ? 'everest-traverse'
            : isMountainPlaceOrExperience(expStr) ? 'mountain-expedition'
              : expStr === 'tabuhan-dive' ? 'tabuhan-dive'
                : null);

  if (resolvedDriver === 'national-trail') {
    const trailId = expStr.startsWith('trail-') ? expStr.slice(6) : (placeId === 'paris' ? 'cygnes' : placeId);
    if (trailId) {
      addPrefetchLink(`./assets/national-trails/${encodeURIComponent(trailId)}/route.json`, 'fetch');
      addPrefetchLink(`./assets/trail-play/${encodeURIComponent(trailId)}.json`, 'fetch');
    }
    tasks.push(import('../experiences/drivers/national-trail-driver.mjs').catch(() => {}));
    tasks.push(import('../../trail-walk.mjs').catch(() => {}));
  } else if (resolvedDriver === 'landmark-roam') {
    const siteKey = expStr.startsWith('landmark-')
      ? expStr.slice(9)
      : (LANDMARK_SITE_BY_PLACE[placeId] || 'rome');
    addPrefetchLink('./scene-visits/landmarks/index.html', 'document');
    addPrefetchLink('./scene-visits/landmarks/locations.json', 'fetch');
    addPrefetchLink(
      siteKey === 'rome'
        ? './scene-visits/landmarks/scene.json'
        : `./scene-visits/landmarks/scenes/${encodeURIComponent(siteKey)}/scene.json`,
      'fetch',
    );
    tasks.push(import('../experiences/drivers/landmark-roam-driver.mjs').catch(() => {}));
  } else if (resolvedDriver === 'everest-3d') {
    if (entryUrl) addPrefetchLink(entryUrl, 'document');
    tasks.push(import('../experiences/drivers/everest-3d-driver.mjs').catch(() => {}));
  } else if (resolvedDriver === 'everest-traverse') {
    addPrefetchLink('./assets/traverse-ground/south-col-route.json', 'fetch');
    tasks.push(import('../experiences/drivers/everest-traverse-driver.mjs').catch(() => {}));
  } else if (resolvedDriver === 'mountain-expedition') {
    const mid = getMountainEntry(expStr || placeId)?.id || placeId || 'fuji';
    addPrefetchLink(`./assets/mountains/${encodeURIComponent(mid)}/mountain-survey.json`, 'fetch');
    tasks.push(import('../experiences/drivers/mountain-expedition-driver.mjs').catch(() => {}));
  } else if (resolvedDriver === 'tabuhan-dive') {
    if (entryUrl) addPrefetchLink(entryUrl, 'document');
    tasks.push(import('../experiences/drivers/tabuhan-dive-driver.mjs').catch(() => {}));
  } else if (resolvedDriver === 'real-scene') {
    tasks.push(
      import('../destinations/scene-readiness.mjs')
        .then((mod) => {
          const entry = mod?.getSceneManifestEntry?.(experienceId || placeId)
            || mod?.getSceneReadiness?.(experienceId || placeId);
          const resolvedSceneId = sceneId || entry?.sceneId || placeId;
          const v2Url = sceneManifestUrl
            || entry?.sceneV2Url
            || (resolvedSceneId ? `./scene-visits/v3/${encodeURIComponent(resolvedSceneId)}/scene-v2.json` : '');
          if (v2Url) addPrefetchLink(v2Url, 'fetch');
        })
        .catch(() => {
          const fallbackId = sceneId || placeId;
          if (fallbackId) {
            addPrefetchLink(`./scene-visits/v3/${encodeURIComponent(fallbackId)}/scene-v2.json`, 'fetch');
          }
        }),
    );
    tasks.push(import('../experiences/drivers/real-scene-driver.mjs').catch(() => {}));
  }

  return Promise.allSettled(tasks).then(() => ({ prefetched: true, key }));
}

/**
 * 240ms Optical Exposure-Ramp Bridge:
 * Prevents harsh white-to-black pupil flash when switching Paper -> Cinema polarity.
 */
export function runExposureRampBridge({ fromPolarity = 'paper', toPolarity = 'cinema', portalEl = null } = {}) {
  if (typeof document === 'undefined' || !document.body) {
    return Promise.resolve();
  }
  if (fromPolarity === toPolarity) {
    return Promise.resolve();
  }
  ensureTransitionStyles();

  const reduced = isReducedMotion();
  const durationMs = reduced ? 180 : 240;

  // Ensure portal media (if any) sits above the vignette
  if (portalEl?.style && (!portalEl.style.zIndex || Number(portalEl.style.zIndex) <= 24)) {
    portalEl.style.zIndex = '25';
  }

  const vignette = document.createElement('div');
  vignette.className = 'v3-exposure-vignette';
  vignette.setAttribute('aria-hidden', 'true');
  vignette.style.transitionDuration = `${durationMs}ms`;
  if (toPolarity === 'paper') {
    vignette.style.background = 'radial-gradient(circle at 50% 48%, rgba(247, 246, 242, 0.16) 24%, rgba(247, 246, 242, 0.88) 100%)';
  } else {
    vignette.style.background = 'radial-gradient(circle at 50% 48%, rgba(10, 12, 15, 0) 26%, rgba(10, 12, 15, 0.92) 100%)';
  }
  document.body.append(vignette);

  return new Promise((resolve) => {
    const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn) => setTimeout(fn, 16);
    raf(() => {
      vignette.classList.add('is-active');
    });
    setTimeout(() => {
      vignette.classList.remove('is-active');
      setTimeout(() => {
        vignette.remove();
        resolve();
      }, Math.min(180, durationMs));
    }, durationMs);
  });
}

/**
 * Level 1 (340ms): Card <-> Note Detail Morph.
 * Uses `document.startViewTransition()` when appropriate or compositor WAAPI FLIP (`r: 12px -> 0px`).
 */
export function transitionCardToNote({
  sourceRect = null,
  mediaUrl = '',
  isVideo = false,
  focalPoint = '50% 50%',
  detailEl = null,
  onComplete = null,
} = {}) {
  if (typeof document === 'undefined' || !detailEl) {
    onComplete?.();
    return Promise.resolve();
  }
  ensureTransitionStyles();

  const reduced = isReducedMotion();
  const rect = normalizeRect(sourceRect);

  if (reduced) {
    const anim = safeAnimate(
      detailEl,
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: 180, easing: 'ease-out', fill: 'both' },
    );
    return anim.finished.finally(() => onComplete?.());
  }

  // If no sourceRect and browser supports View Transitions API cleanly
  if (!rect && typeof document.startViewTransition === 'function') {
    try {
      detailEl.style.opacity = '0';
      const vt = document.startViewTransition(() => {
        detailEl.style.opacity = '1';
      });
      return Promise.resolve(vt.finished).catch(() => {}).finally(() => {
        detailEl.style.opacity = '';
        onComplete?.();
      });
    } catch {
      detailEl.style.opacity = '';
    }
  }

  if (!rect) {
    const anim = safeAnimate(
      detailEl,
      [
        { opacity: 0, transform: 'translate3d(0, 18px, 0) scale(0.98)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
      ],
      { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' },
    );
    return anim.finished.finally(() => onComplete?.());
  }

  const targetMediaEl = detailEl.querySelector?.('[data-note-media], .v3-note-media, .ml-reader-bleed-hero, img, video') || null;
  const measuredTarget = normalizeRect(targetMediaEl?.getBoundingClientRect?.());
  const vw = window.innerWidth || 390;
  const vh = window.innerHeight || 844;
  const targetRect = measuredTarget || {
    left: vw >= 820 ? Math.max(0, (vw - 1160) / 2) : 0,
    top: vw >= 820 ? Math.max(0, (vh - Math.min(vh * 0.86, 780)) / 2) : 0,
    width: vw >= 820 ? Math.min(1160, vw) * 0.62 : vw,
    height: vw >= 820 ? Math.min(vh * 0.86, 780) : Math.min(460, Math.round(vh * 0.52)),
  };

  // Build WAAPI FLIP proxy for the shared media element (340ms, r: 12px -> 0px)
  const portal = document.createElement('div');
  portal.className = 'v3-portal-stage';
  portal.style.zIndex = '28';

  const frame = document.createElement('div');
  frame.className = 'v3-portal-frame';
  frame.style.left = '0';
  frame.style.top = '0';
  frame.style.width = `${targetRect.width}px`;
  frame.style.height = `${targetRect.height}px`;
  frame.style.right = 'auto';
  frame.style.bottom = 'auto';
  frame.style.background = 'transparent';

  let proxyNode;
  if (isVideo && mediaUrl) {
    const vid = document.createElement('video');
    vid.className = 'v3-portal-media';
    vid.src = mediaUrl;
    vid.muted = true;
    vid.playsInline = true;
    vid.autoplay = true;
    vid.loop = true;
    vid.style.objectPosition = parseFocalPoint(focalPoint);
    proxyNode = vid;
  } else {
    proxyNode = buildMediaProxyNode({ mediaUrl, focalPoint });
  }
  frame.append(proxyNode);
  portal.append(frame);
  document.body.append(portal);

  const sx = rect.width / Math.max(1, targetRect.width);
  const sy = rect.height / Math.max(1, targetRect.height);
  const dx = rect.left - targetRect.left;
  const dy = rect.top - targetRect.top;

  const prevDetailOpacity = detailEl.style.opacity;
  detailEl.style.opacity = '0';

  const flipAnim = safeAnimate(
    frame,
    [
      {
        transformOrigin: '0 0',
        transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
        borderRadius: '12px',
      },
      {
        transformOrigin: '0 0',
        transform: 'translate3d(0px, 0px, 0) scale(1, 1)',
        borderRadius: '0px',
      },
    ],
    {
      duration: 340,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    },
  );

  const contentAnim = safeAnimate(
    detailEl,
    [
      { opacity: 0, transform: 'translate3d(0, 20px, 0)' },
      { opacity: 1, transform: 'translate3d(0, 0, 0)' },
    ],
    {
      duration: 260,
      delay: 70,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'both',
    },
  );

  return Promise.all([flipAnim.finished, contentAnim.finished])
    .catch(() => {})
    .finally(() => {
      detailEl.style.opacity = prevDetailOpacity;
      detailEl.style.transform = '';
      portal.remove();
      onComplete?.();
    });
}

/**
 * Level 1 Interactive Dismiss:
 * 1:1 finger-tracked pull-down (`scale = 1 - dy/850`, `r: 0 -> 12px`),
 * left-edge swipe back, and `Escape` key handler.
 */
export function bindNotePullDownDismiss({
  containerEl,
  headerEl = null,
  originRectGetter = null,
  onDismiss = null,
} = {}) {
  if (!containerEl || typeof window === 'undefined') {
    return { destroy() {} };
  }

  let activePointerId = null;
  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let mode = null; // 'pull-down' | 'edge-swipe'
  let lastDx = 0;
  let lastDy = 0;
  let dismissed = false;

  const scrollerEl = containerEl.querySelector?.('[data-reader-scroller], [data-note-scroller]') || containerEl;
  const layoutScrollerEl = containerEl.querySelector?.('.v3-note-layout') || null;
  const isAtTop = () => (scrollerEl?.scrollTop || 0) <= 2 && (layoutScrollerEl?.scrollTop || 0) <= 2 && (containerEl?.scrollTop || 0) <= 2;

  function resetTransform(animate = true) {
    if (animate) {
      containerEl.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 260ms ease';
      setTimeout(() => {
        if (!dismissed) containerEl.style.transition = '';
      }, 270);
    } else {
      containerEl.style.transition = '';
    }
    containerEl.style.transform = '';
    containerEl.style.borderRadius = '';
    containerEl.style.transformOrigin = '';
  }

  function triggerDismiss(via) {
    if (dismissed) return;
    dismissed = true;
    const originRect = normalizeRect(typeof originRectGetter === 'function' ? originRectGetter() : null);
    const reduced = isReducedMotion();

    if (reduced || !originRect) {
      const anim = safeAnimate(
        containerEl,
        [
          { opacity: 1 },
          { opacity: 0, transform: 'translate3d(0, 42px, 0) scale(0.94)', borderRadius: '12px' },
        ],
        { duration: reduced ? 160 : 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
      );
      anim.finished.finally(() => onDismiss?.({ via, originRect }));
      return;
    }

    const curRect = normalizeRect(containerEl.getBoundingClientRect()) || {
      left: 0,
      top: 0,
      width: window.innerWidth || 390,
      height: window.innerHeight || 844,
    };
    const sx = originRect.width / Math.max(1, curRect.width);
    const sy = originRect.height / Math.max(1, curRect.height);
    const dx = originRect.left - curRect.left;
    const dy = originRect.top - curRect.top;

    const anim = safeAnimate(
      containerEl,
      [
        {
          transformOrigin: '0 0',
          transform: containerEl.style.transform || 'translate3d(0, 0, 0) scale(1)',
          borderRadius: containerEl.style.borderRadius || '0px',
          opacity: 1,
        },
        {
          transformOrigin: '0 0',
          transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
          borderRadius: '12px',
          opacity: 0.12,
        },
      ],
      { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
    );
    anim.finished.finally(() => onDismiss?.({ via, originRect }));
  }

  function onPointerDown(e) {
    if (dismissed || activePointerId != null) return;
    if (e.button && e.button !== 0) return;
    const inHeader = headerEl && headerEl.contains(e.target);
    const atScrollTop = isAtTop();
    const nearLeftEdge = e.clientX <= 28;
    if (!inHeader && !atScrollTop && !nearLeftEdge) return;

    activePointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    startTime = performance.now();
    mode = nearLeftEdge ? 'edge-swipe' : null;
    lastDx = 0;
    lastDy = 0;
  }

  function onPointerMove(e) {
    if (dismissed || e.pointerId !== activePointerId) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    lastDx = dx;
    lastDy = dy;

    if (!mode) {
      if (Math.hypot(dx, dy) < 8) return;
      const atScrollTop = isAtTop();
      const inHeader = headerEl && headerEl.contains(e.target);
      if (dy > 0 && dy > Math.abs(dx) * 1.15 && (atScrollTop || inHeader)) {
        mode = 'pull-down';
      } else if (startX <= 28 && dx > 0 && dx > Math.abs(dy) * 1.15) {
        mode = 'edge-swipe';
      } else {
        activePointerId = null;
        return;
      }
      containerEl.style.transition = 'none';
      containerEl.style.overflow = 'hidden';
      containerEl.style.transformOrigin = '50% 20%';
    }

    if (mode === 'pull-down') {
      const clampedDy = Math.max(0, dy);
      const scale = Math.max(0.72, 1 - clampedDy / 850);
      const radius = Math.min(12, Math.round((clampedDy / 140) * 12));
      containerEl.style.transform = `translate3d(${(dx * 0.22).toFixed(1)}px, ${clampedDy.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
      containerEl.style.borderRadius = `${radius}px`;
    } else if (mode === 'edge-swipe') {
      const clampedDx = Math.max(0, dx);
      const scale = Math.max(0.76, 1 - clampedDx / 900);
      const radius = Math.min(12, Math.round((clampedDx / 140) * 12));
      containerEl.style.transform = `translate3d(${clampedDx.toFixed(1)}px, ${(dy * 0.16).toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
      containerEl.style.borderRadius = `${radius}px`;
    }
  }

  function onPointerUp(e) {
    if (e.pointerId !== activePointerId) return;
    const currentMode = mode;
    activePointerId = null;
    mode = null;
    if (!currentMode || dismissed) return;

    const elapsed = Math.max(1, performance.now() - startTime);
    const primaryDist = currentMode === 'pull-down' ? lastDy : lastDx;
    const velocity = primaryDist / elapsed;
    const threshold = currentMode === 'pull-down' ? 110 : 92;

    if (primaryDist > threshold || (primaryDist > 42 && velocity > 0.55)) {
      triggerDismiss(currentMode);
    } else {
      resetTransform(true);
    }
  }

  function onKeyDown(e) {
    if (dismissed || e.key !== 'Escape') return;
    if (document.querySelector('.ml-lightbox, .v3-creator-drawer-backdrop')) return;
    const openMenu = containerEl.querySelector('[data-overflow-menu]:not([hidden])');
    if (openMenu) {
      e.preventDefault();
      openMenu.hidden = true;
      containerEl.querySelector('[data-action="toggle-overflow"]')?.setAttribute('aria-expanded', 'false');
      return;
    }
    e.preventDefault();
    triggerDismiss('escape');
  }

  function onTouchMove(e) {
    if (!dismissed && (mode === 'pull-down' || mode === 'edge-swipe') && e.cancelable) {
      e.preventDefault();
    }
  }

  containerEl.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  containerEl.addEventListener('touchmove', onTouchMove, { passive: false });
  window.addEventListener('keydown', onKeyDown);

  return {
    destroy() {
      dismissed = true;
      containerEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      containerEl.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}

/**
 * Level 2 (560ms): Dual-Mode Optical Dive into 3D.
 * - `t=0ms`: full-brightness portal proxy (no 0.54 dimmed wall, no progress bar)
 * - `t=30..560ms`: expands sourceRect -> fullscreen (`--v3-ease-camera-push`)
 * - `t=560ms..onFirstFrameRendered`: continuous silent linear drift + 20px breathing ring + permanent `< 返回` escape
 */
export function beginOpticalDive({
  sourceRect = null,
  mediaUrl = '',
  mediaEl = null,
  focalPoint = '50% 44%',
  entryMode = 'aperture-portal',
  placeTitle = '',
  placeWhisper = '',
  backLabel = '返回',
  onAbort = null,
} = {}) {
  if (typeof document === 'undefined' || !document.body) {
    return {
      portalEl: null,
      revealScene(onSettled) { onSettled?.(); },
      abort() { onAbort?.(); },
      isRevealed: () => true,
    };
  }
  ensureTransitionStyles();

  const reduced = isReducedMotion();
  const mode = entryMode === 'direct-match' ? 'direct-match' : 'aperture-portal';
  const origin = parseFocalPoint(focalPoint);
  const rect = normalizeRect(sourceRect) || normalizeRect(mediaEl?.getBoundingClientRect?.());

  const portalEl = document.createElement('div');
  portalEl.className = 'v3-portal-stage';
  portalEl.dataset.entryMode = mode;

  const frameEl = document.createElement('div');
  frameEl.className = 'v3-portal-frame';

  const proxyMedia = buildMediaProxyNode({ mediaUrl, mediaEl, focalPoint: origin });
  frameEl.append(proxyMedia);

  // Mode 1 subtle outer-18% radial softness vs Mode 2 expanding radial DoF iris blur + whisper
  const edgeOverlay = document.createElement('div');
  edgeOverlay.className = mode === 'direct-match' ? 'v3-portal-edge-softness' : 'v3-portal-iris-blur';
  if (mode === 'direct-match') {
    edgeOverlay.style.background = `radial-gradient(circle at ${origin}, transparent 54%, rgba(10, 12, 15, 0.16) 82%, rgba(10, 12, 15, 0.38) 100%)`;
  } else {
    edgeOverlay.style.webkitMaskImage = `radial-gradient(circle at ${origin}, transparent 32%, rgba(0,0,0,0.65) 66%, #000 100%)`;
    edgeOverlay.style.maskImage = `radial-gradient(circle at ${origin}, transparent 32%, rgba(0,0,0,0.65) 66%, #000 100%)`;
  }
  frameEl.append(edgeOverlay);

  const ringEl = document.createElement('div');
  ringEl.className = 'v3-portal-aperture-ring';
  ringEl.setAttribute('aria-hidden', 'true');

  const whisperEl = document.createElement('p');
  whisperEl.className = 'v3-portal-whisper';
  const resolvedWhisper = String(placeWhisper || '').trim()
    || (placeTitle ? `正在推开 ${placeTitle} 的这一帧` : '');
  if (resolvedWhisper) {
    whisperEl.textContent = resolvedWhisper;
  }

  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'v3-portal-back-btn';
  const resolvedBackLabel = String(backLabel || '返回').trim() || '返回';
  backBtn.setAttribute('aria-label', resolvedBackLabel);
  backBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg><span></span>`;
  backBtn.querySelector('span').textContent = resolvedBackLabel;

  portalEl.append(frameEl, ringEl, whisperEl, backBtn);
  document.body.append(portalEl);

  let settled = false;
  let aborted = false;
  let pushAnim = null;
  let mediaAnim = null;
  let driftAnim = null;
  let edgeAnim = null;
  let driftTimer = 0;

  function cleanupDom() {
    if (driftTimer) clearTimeout(driftTimer);
    pushAnim?.cancel?.();
    mediaAnim?.cancel?.();
    driftAnim?.cancel?.();
    edgeAnim?.cancel?.();
    portalEl.remove();
  }

  function abort() {
    if (settled || aborted) return;
    aborted = true;
    cleanupDom();
    onAbort?.();
  }

  backBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    abort();
  });

  const vw = window.innerWidth || 390;
  const vh = window.innerHeight || 844;
  const targetPushScale = mode === 'direct-match' ? 1.24 : 1.28;
  const targetDriftScale = mode === 'direct-match' ? 1.31 : 1.34;

  if (reduced) {
    safeAnimate(
      portalEl,
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: 180, easing: 'ease-out', fill: 'both' },
    );
    if (whisperEl.textContent) whisperEl.classList.add('is-visible');
  } else {
    // Expand container from sourceRect -> full viewport (t=30..560ms)
    if (rect) {
      const top = Math.max(0, rect.top);
      const left = Math.max(0, rect.left);
      const right = Math.max(0, vw - rect.right);
      const bottom = Math.max(0, vh - rect.bottom);
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = cx - vw / 2;
      const dy = cy - vh / 2;
      const s0 = Math.max(rect.width / Math.max(1, vw), rect.height / Math.max(1, vh), 0.15);

      pushAnim = safeAnimate(
        frameEl,
        [
          { clipPath: `inset(${top}px ${right}px ${bottom}px ${left}px round 12px)` },
          { clipPath: 'inset(0px 0px 0px 0px round 0px)' },
        ],
        {
          duration: 530,
          delay: 30,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards',
        },
      );

      mediaAnim = safeAnimate(
        proxyMedia,
        [
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${s0.toFixed(4)})` },
          { transform: `translate3d(0px, 0px, 0) scale(${targetPushScale})` },
        ],
        {
          duration: 560,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards',
        },
      );
    } else {
      mediaAnim = safeAnimate(
        proxyMedia,
        [
          { transform: 'scale(1.0)' },
          { transform: `scale(${targetPushScale})` },
        ],
        {
          duration: 560,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards',
        },
      );
    }

    edgeAnim = safeAnimate(
      edgeOverlay,
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: 520, delay: 40, easing: 'ease-out', fill: 'forwards' },
    );

    if (whisperEl.textContent) {
      setTimeout(() => {
        if (!settled && !aborted) whisperEl.classList.add('is-visible');
      }, 120);
    }

    // Continuous living cinema breath (never freezes dead on slower networks) + subtle tactile 2.5D look-around
    const onPortalPointerMove = (e) => {
      if (settled || aborted) return;
      const nx = (e.clientX / Math.max(1, vw) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, vh) - 0.5) * 2;
      frameEl.style.transform = `translate3d(${(-nx * 9).toFixed(1)}px, ${(-ny * 6).toFixed(1)}px, 0) scale(1.03)`;
    };
    frameEl.style.pointerEvents = 'auto';
    frameEl.style.transition = 'transform 220ms ease-out';
    frameEl.addEventListener('pointermove', onPortalPointerMove, { passive: true });

    driftTimer = setTimeout(() => {
      if (settled || aborted) return;
      ringEl.classList.add('is-breathing');
      driftAnim = safeAnimate(
        proxyMedia,
        [
          { transform: `scale(${targetPushScale})` },
          { transform: `scale(${targetDriftScale})` },
        ],
        {
          duration: 8200,
          direction: 'alternate',
          iterations: Infinity,
          easing: 'ease-in-out',
        },
      );
    }, 560);
  }

  function revealScene(onSettled) {
    if (settled || aborted) {
      onSettled?.();
      return;
    }
    settled = true;
    if (driftTimer) clearTimeout(driftTimer);
    ringEl.classList.remove('is-breathing');
    whisperEl.classList.remove('is-visible');
    frameEl.style.pointerEvents = 'none';
    backBtn.remove();

    const fadeMs = reduced ? 180 : 420;
    const dissolve = safeAnimate(
      portalEl,
      reduced
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [
            { opacity: 1, transform: 'scale(1)' },
            { opacity: 0, transform: 'scale(1.05)' },
          ],
      {
        duration: fadeMs,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      },
    );
    dissolve.finished.finally(() => {
      cleanupDom();
      onSettled?.();
    });
  }

  return {
    portalEl,
    revealScene,
    abort,
    isRevealed: () => settled || aborted,
  };
}

/**
 * Level 3 (300ms): Mini-Globe -> 3D Earth Orbital Dive.
 * Scales 18px mini-globe SVG (1 -> 12, 300ms) into `.ml-world-canvas-layer`
 * and triggers `flyTo` from `range * 2.1 -> targetRange`.
 */
export function transitionMiniGlobeToEarth({
  sourceEl = null,
  lat = null,
  lon = null,
  targetRange = 900000,
  worldController = null,
} = {}) {
  const reduced = isReducedMotion();

  if (sourceEl && !reduced && typeof document !== 'undefined' && document.body) {
    ensureTransitionStyles();
    const rect = normalizeRect(sourceEl.getBoundingClientRect?.());
    if (rect) {
      const worldLayer = document.querySelector('.ml-world-canvas-layer');
      const worldRect = normalizeRect(worldLayer?.getBoundingClientRect?.()) || {
        left: 0,
        top: 0,
        width: window.innerWidth || 390,
        height: window.innerHeight || 844,
      };
      const targetCx = worldRect.left + worldRect.width / 2;
      const targetCy = worldRect.top + worldRect.height * 0.44;
      const startCx = rect.left + rect.width / 2;
      const startCy = rect.top + rect.height / 2;

      const stage = document.createElement('div');
      stage.className = 'v3-portal-stage';
      stage.style.zIndex = '22';

      const clone = sourceEl.cloneNode(true);
      clone.style.cssText = `
        position: fixed;
        left: ${rect.left}px;
        top: ${rect.top}px;
        width: ${rect.width}px;
        height: ${rect.height}px;
        margin: 0;
        border-radius: 999px;
        pointer-events: none;
        will-change: transform, opacity;
      `;
      stage.append(clone);
      document.body.append(stage);

      const dx = targetCx - startCx;
      const dy = targetCy - startCy;
      const anim = safeAnimate(
        clone,
        [
          { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 0.96 },
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(12)`, opacity: 0 },
        ],
        {
          duration: 300,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards',
        },
      );
      anim.finished.finally(() => stage.remove());
    }
  }

  const ctrl = worldController?.getGlobeController?.() || worldController;
  if (ctrl && typeof ctrl.flyTo === 'function' && Number.isFinite(lat) && Number.isFinite(lon)) {
    const finalRange = Number.isFinite(targetRange) ? targetRange : 900000;
    try {
      ctrl.flyTo({ lat, lon }, finalRange * 2.1);
      setTimeout(() => {
        try {
          ctrl.flyTo({ lat, lon }, finalRange);
        } catch {}
      }, reduced ? 0 : 90);
    } catch {}
  }
}

/**
 * Level 4 (360-380ms): Reverse Optical Pull-Out (3D Scene -> Originating Card).
 * Accepts pre-pause `captureRawLiveFrame()` snapshot, plays slight `+6°` pull-back (120ms),
 * contracts snapshot into `originRect` (360-380ms), restores `scrollY`, and falls back
 * to clean dissolve when `originRect` is offscreen or missing.
 */
export function transitionReversePullOut({
  snapshotDataUrl = null,
  originRect = null,
  scrollY = null,
  onComplete = null,
} = {}) {
  if (typeof scrollY === 'number' && Number.isFinite(scrollY) && typeof document !== 'undefined') {
    const scroller = document.querySelector('[data-feed-scroller], [data-deck], .v3-feed-scroll');
    if (scroller) {
      scroller.scrollTop = scrollY;
    }
  }

  if (typeof document === 'undefined' || !document.body || !snapshotDataUrl) {
    onComplete?.();
    return Promise.resolve();
  }
  ensureTransitionStyles();

  const reduced = isReducedMotion();
  const portal = document.createElement('div');
  portal.className = 'v3-portal-stage';
  portal.style.zIndex = '25';

  const frame = document.createElement('div');
  frame.className = 'v3-portal-frame';

  let mediaNode;
  if (typeof snapshotDataUrl === 'string') {
    const img = document.createElement('img');
    img.className = 'v3-portal-media';
    img.src = snapshotDataUrl;
    img.alt = '';
    mediaNode = img;
  } else if (typeof HTMLCanvasElement !== 'undefined' && snapshotDataUrl instanceof HTMLCanvasElement) {
    mediaNode = snapshotDataUrl;
    mediaNode.className = 'v3-portal-media';
  } else {
    onComplete?.();
    return Promise.resolve();
  }

  frame.append(mediaNode);
  portal.append(frame);
  document.body.append(portal);

  const vw = window.innerWidth || 390;
  const vh = window.innerHeight || 844;
  const rect = normalizeRect(originRect);
  const isRectVisible = Boolean(
    rect
    && rect.bottom > -40
    && rect.top < vh + 40
    && rect.right > -40
    && rect.left < vw + 40,
  );

  if (reduced || !isRectVisible) {
    const dissolve = safeAnimate(
      portal,
      [{ opacity: 1 }, { opacity: 0 }],
      { duration: reduced ? 180 : 240, easing: 'ease-out', fill: 'forwards' },
    );
    return dissolve.finished.finally(() => {
      portal.remove();
      onComplete?.();
    });
  }

  // Phase 1 (120ms): optical +6° FOV pull-back before contracting into card
  const pullBack = safeAnimate(
    mediaNode,
    [
      { transform: 'scale(1.06)' },
      { transform: 'scale(1.0)' },
    ],
    { duration: 120, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
  );

  return pullBack.finished.then(() => {
    const top = Math.max(0, rect.top);
    const left = Math.max(0, rect.left);
    const right = Math.max(0, vw - rect.right);
    const bottom = Math.max(0, vh - rect.bottom);
    const dx = (rect.left + rect.width / 2) - vw / 2;
    const dy = (rect.top + rect.height / 2) - vh / 2;
    const s1 = Math.max(rect.width / Math.max(1, vw), rect.height / Math.max(1, vh), 0.14);

    const contractFrame = safeAnimate(
      frame,
      [
        { clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 },
        { clipPath: `inset(${top}px ${right}px ${bottom}px ${left}px round 12px)`, opacity: 0.16 },
      ],
      { duration: 370, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
    );

    const contractMedia = safeAnimate(
      mediaNode,
      [
        { transform: 'translate3d(0px, 0px, 0) scale(1)' },
        { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${s1.toFixed(4)})` },
      ],
      { duration: 370, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
    );

    return Promise.all([contractFrame.finished, contractMedia.finished]);
  }).catch(() => {}).finally(() => {
    portal.remove();
    onComplete?.();
  });
}
