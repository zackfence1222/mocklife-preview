import { views } from '../../field-atlas/ui/locator-earth/views.mjs';
import { esc } from '../design-system/icons.mjs';

/**
 * Geodetically Accurate Orthographic Mini-Globe Locator.
 * Uses the 17 baked Natural Earth hemisphere views (`field-atlas/ui/locator-earth/*.webp`)
 * and exact WGS84 spherical-to-orthographic projection — replacing synthetic placeholder arcs.
 */
const DEG_TO_RAD = Math.PI / 180;
const CENTER = 50;
const RADIUS = 48;

const CAMERAS = views.map(([asset, lonDeg, latDeg]) => ({
  asset,
  url: `./field-atlas/ui/locator-earth/${asset}.webp`,
  lonRad: lonDeg * DEG_TO_RAD,
  cosLat: Math.cos(latDeg * DEG_TO_RAD),
  sinLat: Math.sin(latDeg * DEG_TO_RAD),
}));

const imageCache = new Map();

export function projectMiniGlobePoint(lat = 27.988, lon = 86.925) {
  const safeLat = Number.isFinite(lat) ? Math.max(-90, Math.min(90, lat)) : 27.988;
  const safeLon = Number.isFinite(lon) ? ((((lon + 180) % 360) + 360) % 360) - 180 : 86.925;
  const latRad = safeLat * DEG_TO_RAD;
  const lonRad = safeLon * DEG_TO_RAD;
  const north = Math.sin(latRad);
  const alongEquator = Math.cos(latRad);

  let bestDepth = -Infinity;
  let bestCam = CAMERAS[0];
  for (const cam of CAMERAS) {
    const eastWest = Math.cos(lonRad - cam.lonRad);
    const depth = north * cam.sinLat + alongEquator * cam.cosLat * eastWest;
    if (depth > bestDepth) {
      bestDepth = depth;
      bestCam = cam;
    }
  }

  const diff = lonRad - bestCam.lonRad;
  const east = alongEquator * Math.sin(diff);
  const up = north * bestCam.cosLat - alongEquator * bestCam.sinLat * Math.cos(diff);
  return {
    asset: bestCam.asset,
    url: bestCam.url,
    x: CENTER + RADIUS * east,
    y: CENTER - RADIUS * up,
  };
}

export function renderMiniGlobeSvg(lat = 27.988, lon = 86.925, placeName = '') {
  const proj = projectMiniGlobePoint(lat, lon);
  const x = proj.x.toFixed(2);
  const y = proj.y.toFixed(2);
  const aria = placeName ? ` aria-label="${esc(placeName)}在地球上的真实方位"` : ' aria-hidden="true"';
  return `<svg class="ml-mini-globe-svg" viewBox="0 0 100 100" width="28" height="28" focusable="false"${aria}>
    <circle cx="50" cy="50" r="48" fill="#102531"/>
    <image href="${esc(proj.url)}" x="2" y="2" width="96" height="96" preserveAspectRatio="xMidYMid slice"/>
    <circle cx="50" cy="50" r="47.5" fill="none" stroke="rgba(244, 236, 220, 0.42)" stroke-width="2.2"/>
    <g transform="translate(${x} ${y})">
      <circle r="11" fill="rgba(230, 199, 145, 0.30)"/>
      <circle r="6.2" fill="#fff8ea"/>
      <circle r="3.9" fill="#c85335"/>
    </g>
  </svg>`;
}

function loadCachedHemisphere(url) {
  if (imageCache.has(url)) return imageCache.get(url);
  const p = new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
  imageCache.set(url, p);
  return p;
}

export function drawMiniLocatorGlobe(canvas, lat = 27.988, lon = 86.925) {
  if (!canvas?.getContext) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const size = 30;
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  const ctx = canvas.getContext('2d');
  const proj = projectMiniGlobePoint(lat, lon);

  function paint(img) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2 - 1;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#112733';
    ctx.fillRect(0, 0, size, size);
    if (img) {
      ctx.drawImage(img, 0.5, 0.5, size - 1, size - 1);
    }
    const px = (proj.x / 100) * size;
    const py = (proj.y / 100) * size;
    ctx.beginPath();
    ctx.arc(px, py, 3.8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(232, 209, 167, 0.34)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py, 2.1, 0, Math.PI * 2);
    ctx.fillStyle = '#fff8ea';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py, 1.35, 0, Math.PI * 2);
    ctx.fillStyle = '#c85335';
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(244, 236, 220, 0.42)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  paint(null);
  loadCachedHemisphere(proj.url).then(paint).catch(() => {});
}
