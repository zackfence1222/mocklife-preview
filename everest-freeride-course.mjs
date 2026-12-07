// Everest Freeride Course Engine: 4 Curated Signature Drop-In Lines,
// Sculpted Snow Kickers, Alpine Speed/Slalom Gates, Sunlit Aero Wind-Rings,
// Flow Combo Multiplier, and Local Personal Best Persistence.
// Ultra-lean GPU budget: exactly 4 frustum-culled InstancedMeshes total, 0 KB downloads, zero per-frame GC.

import { SKI_WAYPOINTS } from './everest-ski-mode.mjs';
import { GLIDE_WAYPOINTS } from './everest-glide-mode.mjs';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const PB_STORAGE_KEY = 'everest.freeride.pb.v1';
const COMBO_WINDOW_SEC = 5.2;
const MAX_MULTIPLIER = 5;

export const FREERIDE_LINES = Object.freeze([
  {
    id: 'summit-rush',
    name: '顶脊极速冲刺',
    subtitle: '8,438m 东南脊阳台粉雪碗 → 南坳 · 极速旗门与雪檐飞跃',
    mode: 'ski',
    startX: 3650,
    startZ: 2005,
    startYaw: +Math.atan2(3941 - 3650, 2952 - 2005).toFixed(4),
    targetX: 3941,
    targetZ: 2952,
    parSec: 55,
    goldScore: 3600,
  },
  {
    id: 'lhotse-powder',
    name: '洛子壁粉雪大跳台',
    subtitle: '南坳 C4 → 西冰斗 C2 · 巨型粉雪碗与 360° 空中连招',
    mode: 'ski',
    startX: 3905,
    startZ: 2975,
    startYaw: +Math.atan2(3260 - 3905, 3310 - 2975).toFixed(4),
    targetX: 892,
    targetZ: 2070,
    parSec: 95,
    goldScore: 4800,
  },
  {
    id: 'khumbu-slalom',
    name: '昆布冰塔障碍速降',
    subtitle: '二号营地 → 大本营 · 穿越冰川速降冲线',
    mode: 'ski',
    startX: 865,
    startZ: 2055,
    startYaw: +Math.atan2(-1268 - 865, 1470 - 2055).toFixed(4),
    targetX: -3954,
    targetZ: 66,
    parSec: 125,
    goldScore: 5500,
  },
  {
    id: 'everest-speedglide',
    name: '珠峰极速贴脊翼伞',
    subtitle: '8,848m 悬崖助跑 → 贴脊风环与热气流 → 大本营靶心',
    mode: 'glide',
    startX: 3488,
    startZ: 1525,
    startYaw: +Math.atan2(3941 - 3488, 2952 - 1525).toFixed(4),
    targetX: -3954,
    targetZ: 66,
    parSec: 135,
    goldScore: 5000,
  },
]);

function samplePolylineAtDist(points, distM) {
  let total = 0;
  const lens = [];
  for (let i = 0; i < points.length - 1; i++) {
    const seg = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].z - points[i].z);
    lens.push(seg);
    total += seg;
  }
  const target = clamp(distM, 0, total);
  let accum = 0;
  for (let i = 0; i < lens.length; i++) {
    const seg = lens[i];
    if (accum + seg >= target || i === lens.length - 1) {
      const t = seg > 1e-4 ? clamp((target - accum) / seg, 0, 1) : 0;
      const a = points[i], b = points[i + 1];
      const dx = b.x - a.x, dz = b.z - a.z;
      return {
        x: a.x + dx * t,
        z: a.z + dz * t,
        yaw: Math.atan2(dx, dz),
        total,
      };
    }
    accum += seg;
  }
  const last = points[points.length - 1];
  return { x: last.x, z: last.z, yaw: 0, total };
}

function sampleSlopeInfo(ground, x, z) {
  const d = 3.2;
  const hC = ground(x, z);
  const hL = ground(x - d, z), hR = ground(x + d, z);
  const hN = ground(x, z - d), hS = ground(x, z + d);
  if (!Number.isFinite(hC) || !Number.isFinite(hL) || !Number.isFinite(hR) || !Number.isFinite(hN) || !Number.isFinite(hS)) {
    return { y: hC, slope: 0, downX: 0, downZ: 1 };
  }
  const dhdx = (hR - hL) / (2 * d);
  const dhdz = (hS - hN) / (2 * d);
  const slope = Math.hypot(dhdx, dhdz);
  const inv = slope > 1e-4 ? 1 / slope : 0;
  // Downhill direction is -grad(h)
  return {
    y: hC,
    slope,
    downX: -dhdx * inv,
    downZ: -dhdz * inv,
  };
}

function findSkiableSpot(ground, baseX, baseZ, yaw, preferredOffset = 0, opts = {}) {
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const tight = Boolean(opts.tight);
  const maxSlope = opts.maxSlope ?? (tight ? 1.18 : 0.88);
  const offsets = tight
    ? [preferredOffset, 0, -4, 4, -8, 8]
    : [preferredOffset, 0, -preferredOffset, preferredOffset + 10, preferredOffset - 10, 18, -18];
  let best = null;
  for (const off of offsets) {
    const x = baseX + rx * off;
    const z = baseZ + rz * off;
    const info = sampleSlopeInfo(ground, x, z);
    if (!Number.isFinite(info.y)) continue;
    if (info.slope <= maxSlope) return { x, z, ...info };
    if (!best || info.slope < best.slope) best = { x, z, ...info };
  }
  return best;
}

function mergeSimpleGeometries(T, parts) {
  let totalVerts = 0;
  let hasColor = false;
  let hasUv = false;
  for (const p of parts) {
    const g = p.index ? p.toNonIndexed() : p;
    totalVerts += g.attributes.position.count;
    if (g.attributes.color) hasColor = true;
    if (g.attributes.uv) hasUv = true;
  }
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const col = hasColor ? new Float32Array(totalVerts * 3) : null;
  const uv = hasUv ? new Float32Array(totalVerts * 2) : null;
  let vOff = 0;
  for (const p of parts) {
    const g = p.index ? p.toNonIndexed() : p;
    if (!g.attributes.normal) g.computeVertexNormals();
    const count = g.attributes.position.count;
    pos.set(g.attributes.position.array, vOff * 3);
    norm.set(g.attributes.normal.array, vOff * 3);
    if (col) {
      if (g.attributes.color) {
        col.set(g.attributes.color.array, vOff * 3);
      } else {
        col.fill(1, vOff * 3, (vOff + count) * 3);
      }
    }
    if (uv) {
      if (g.attributes.uv) uv.set(g.attributes.uv.array, vOff * 2);
    }
    vOff += count;
    if (g !== p) g.dispose();
  }
  const merged = new T.BufferGeometry();
  merged.setAttribute('position', new T.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new T.BufferAttribute(norm, 3));
  if (col) merged.setAttribute('color', new T.BufferAttribute(col, 3));
  if (uv) merged.setAttribute('uv', new T.BufferAttribute(uv, 2));
  return merged;
}

// Sculpted concave snow-wedge kicker lip (+Z = down-slope launch direction)
function buildSnowKickerGeometry(T) {
  const halfW = 5.8;
  const zBack = -7.6;
  const zLip = 5.6;
  const zDrop = 7.4;
  const skirtY = -3.0;
  const peakH = 2.65;

  const uSteps = 7; // along length
  const vSteps = 6; // across width
  const cols = vSteps + 1;

  // Compute sculpted snow surface grid
  const topPts = [];
  const topCols = [];
  for (let iu = 0; iu <= uSteps; iu++) {
    const u = iu / uSteps;
    const isDrop = iu === uSteps;
    const z = isDrop ? zDrop : zBack + (zLip - zBack) * (iu / (uSteps - 1));
    const rampU = isDrop ? 1.0 : iu / (uSteps - 1);
    const centerH = isDrop ? skirtY : (-0.25 + peakH * Math.pow(rampU, 1.72));
    for (let iv = 0; iv <= vSteps; iv++) {
      const v = (iv / vSteps) * 2 - 1; // -1..+1
      const absV = Math.abs(v);
      const x = v * halfW * (0.86 + 0.14 * rampU);
      const bankDrop = absV > 0.68 ? Math.pow((absV - 0.68) / 0.32, 1.6) * (centerH - skirtY) : 0;
      const y = isDrop ? skirtY : (centerH - bankDrop);
      topPts.push(x, y, z);

      // Sunlit snow-white ramp + crisp glacial-cyan takeoff lip stripe for 200m readability
      const nearLip = !isDrop && rampU > 0.82 && absV < 0.72;
      const isSide = absV > 0.72 || isDrop;
      if (nearLip) {
        topCols.push(0.62, 0.92, 1.0);
      } else if (isSide) {
        topCols.push(0.72, 0.84, 0.96);
      } else {
        const lift = 0.90 + rampU * 0.10;
        topCols.push(lift * 0.96, lift * 0.98, lift);
      }
    }
  }

  const positions = [];
  const colors = [];
  const pushTri = (a, b, c) => {
    positions.push(
      topPts[a * 3], topPts[a * 3 + 1], topPts[a * 3 + 2],
      topPts[b * 3], topPts[b * 3 + 1], topPts[b * 3 + 2],
      topPts[c * 3], topPts[c * 3 + 1], topPts[c * 3 + 2],
    );
    colors.push(
      topCols[a * 3], topCols[a * 3 + 1], topCols[a * 3 + 2],
      topCols[b * 3], topCols[b * 3 + 1], topCols[b * 3 + 2],
      topCols[c * 3], topCols[c * 3 + 1], topCols[c * 3 + 2],
    );
  };

  for (let iu = 0; iu < uSteps; iu++) {
    for (let iv = 0; iv < vSteps; iv++) {
      const a = iu * cols + iv;
      const b = a + 1;
      const c = (iu + 1) * cols + iv;
      const d = c + 1;
      pushTri(a, c, b);
      pushTri(b, c, d);
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function paintGeoVertexColor(T, geo, r, g, b) {
  const count = geo.attributes.position.count;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = r;
    arr[i * 3 + 1] = g;
    arr[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new T.BufferAttribute(arr, 3));
  return geo;
}

// Paired 14m-wide, 5.6m-tall carbon/crimson alpine racing poles + base collars + finials in 1 single geometry
function buildGateFrameGeometry(T) {
  const parts = [];
  for (const sx of [-7.0, 7.0]) {
    // Carbon-fiber lower shaft deeply rooted (-2.8m) so both poles stay planted firmly on steep Himalayan slopes
    const lowerCarbon = new T.CylinderGeometry(0.16, 0.22, 4.9, 8);
    lowerCarbon.translate(sx, -0.35, 0);
    paintGeoVertexColor(T, lowerCarbon, 0.24, 0.27, 0.34);
    parts.push(lowerCarbon);

    // Matte gunmetal snow anchor collar
    const collar = new T.CylinderGeometry(0.36, 0.48, 0.55, 8);
    collar.translate(sx, 0.05, 0);
    paintGeoVertexColor(T, collar, 0.34, 0.38, 0.46);
    parts.push(collar);

    // Luminous racing-crimson upper shaft (y = 2.1..5.3m, tinted cleanly by instanceColor!)
    const upperShaft = new T.CylinderGeometry(0.15, 0.17, 3.2, 8);
    upperShaft.translate(sx, 3.7, 0);
    paintGeoVertexColor(T, upperShaft, 1.0, 1.0, 1.0);
    parts.push(upperShaft);

    // High-contrast gold-ivory racing sleeves
    for (const bandY of [2.15, 4.95]) {
      const band = new T.CylinderGeometry(0.195, 0.195, 0.26, 8);
      band.translate(sx, bandY, 0);
      paintGeoVertexColor(T, band, 1.0, 0.94, 0.78);
      parts.push(band);
    }

    // Sleek spear finial topping off cleanly at 5.6m+
    const finial = new T.ConeGeometry(0.24, 0.56, 8);
    finial.translate(sx, 5.56, 0);
    paintGeoVertexColor(T, finial, 1.0, 0.94, 0.78);
    parts.push(finial);
  }
  const merged = mergeSimpleGeometries(T, parts);
  for (const p of parts) p.dispose();
  return merged;
}

function remapPlaneUv(geo, u0, u1, v0, v1, flipU = false) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const rawU = flipU ? (1 - uv.getX(i)) : uv.getX(i);
    const rawV = uv.getY(i);
    uv.setXY(i, u0 + rawU * (u1 - u0), v0 + rawV * (v1 - v0));
  }
  uv.needsUpdate = true;
  return geo;
}

// High-visibility luminous crimson-gold arched ribbon + twin racing pennants + glowing downhill chevron markers (1 geometry!)
function buildGateBannerGeometry(T) {
  const parts = [];

  // 1. Sleek arched crimson-gold racing arch ribbon spanning the 14m opening (y = 4.95..5.60m)
  const bar = new T.PlaneGeometry(14.0, 0.88, 10, 1);
  const pos = bar.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const normX = x / 7.0;
    const arch = (1 - normX * normX) * 0.58;
    pos.setY(i, pos.getY(i) + 4.96 + arch);
  }
  bar.computeVertexNormals();
  remapPlaneUv(bar, 0.01, 0.99, 0.56, 0.98, false);
  parts.push(bar);

  // 2. Twin tapered crimson-gold racing pennants fluttering cleanly inward from each pole top
  for (const sx of [-1, 1]) {
    const pennant = new T.PlaneGeometry(2.1, 1.95, 1, 1);
    pennant.translate(sx * 5.88, 3.62, 0);
    remapPlaneUv(pennant, 0.03, 0.46, 0.04, 0.46, sx > 0);
    parts.push(pennant);
  }

  // 3. High-visibility glowing downhill chevron guide marker perched cleanly above arch center
  const topChevron = new T.PlaneGeometry(3.6, 1.65, 1, 1);
  topChevron.translate(0, 6.45, 0);
  remapPlaneUv(topChevron, 0.53, 0.97, 0.04, 0.46, false);
  parts.push(topChevron);

  // 4. Subtle inner-pole glowing guide markers so the 14m slalom gate reads crisply from 300m+ uphill
  for (const sx of [-1, 1]) {
    const sideGlow = new T.PlaneGeometry(0.95, 1.75, 1, 1);
    sideGlow.translate(sx * 6.32, 2.25, 0);
    remapPlaneUv(sideGlow, 0.53, 0.97, 0.04, 0.46, false);
    parts.push(sideGlow);
  }

  const merged = mergeSimpleGeometries(T, parts);
  for (const p of parts) p.dispose();
  return merged;
}

function makeGateBannerTexture(T) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);

  // --- REGION A (Top half, y = 0..58): Luminous crimson-gold arched racing ribbon ---
  const barGrad = ctx.createLinearGradient(0, 2, 256, 56);
  barGrad.addColorStop(0, '#c81d18');
  barGrad.addColorStop(0.28, '#f0341e');
  barGrad.addColorStop(0.50, '#ff5924');
  barGrad.addColorStop(0.72, '#f0341e');
  barGrad.addColorStop(1, '#c81d18');
  ctx.fillStyle = barGrad;
  ctx.fillRect(0, 2, 256, 54);

  // Sunlit gold upper & lower racing trims
  ctx.fillStyle = '#ffe57a';
  ctx.fillRect(0, 2, 256, 7);
  ctx.fillRect(0, 49, 256, 7);

  // Bold luminous white-gold aerodynamic chevrons pointing cleanly toward gate center
  ctx.fillStyle = 'rgba(255, 246, 206, 0.94)';
  for (let i = 0; i < 4; i++) {
    const lx = 12 + i * 26;
    ctx.beginPath();
    ctx.moveTo(lx, 12);
    ctx.lineTo(lx + 13, 29);
    ctx.lineTo(lx, 46);
    ctx.lineTo(lx + 9, 46);
    ctx.lineTo(lx + 22, 29);
    ctx.lineTo(lx + 9, 12);
    ctx.closePath();
    ctx.fill();

    const rx = 256 - lx;
    ctx.beginPath();
    ctx.moveTo(rx, 12);
    ctx.lineTo(rx - 13, 29);
    ctx.lineTo(rx, 46);
    ctx.lineTo(rx - 9, 46);
    ctx.lineTo(rx - 22, 29);
    ctx.lineTo(rx - 9, 12);
    ctx.closePath();
    ctx.fill();
  }

  // --- REGION B (Bottom-left, x = 4..122, y = 68..124): Tapered crimson-gold racing pennant ---
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(6, 70);
  ctx.lineTo(120, 82);
  ctx.lineTo(96, 97);
  ctx.lineTo(118, 114);
  ctx.lineTo(6, 122);
  ctx.closePath();
  ctx.clip();

  const penGrad = ctx.createLinearGradient(6, 70, 120, 122);
  penGrad.addColorStop(0, '#dc1f18');
  penGrad.addColorStop(0.55, '#ff4820');
  penGrad.addColorStop(1, '#ffb838');
  ctx.fillStyle = penGrad;
  ctx.fillRect(4, 68, 120, 56);

  // Crisp gold racing stripes across the pennant
  ctx.fillStyle = 'rgba(255, 242, 184, 0.92)';
  ctx.beginPath();
  ctx.moveTo(24, 68); ctx.lineTo(42, 68); ctx.lineTo(26, 124); ctx.lineTo(8, 124);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(60, 68); ctx.lineTo(74, 68); ctx.lineTo(58, 124); ctx.lineTo(44, 124);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // --- REGION C (Bottom-right, x = 134..252, y = 68..124): Subtle glowing downhill chevron marker ---
  const cx = 193, cy = 96;
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52);
  glow.addColorStop(0, 'rgba(255, 232, 148, 0.72)');
  glow.addColorStop(0.45, 'rgba(255, 118, 42, 0.34)');
  glow.addColorStop(1, 'rgba(255, 80, 24, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(134, 66, 120, 60);

  // Double luminous downward-pointing chevrons (v v) drawing the eye cleanly downhill
  for (const offsetY of [-11, 7]) {
    const yTop = cy + offsetY - 8;
    const yTip = cy + offsetY + 12;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeStyle = 'rgba(255, 196, 72, 0.68)';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(cx - 28, yTop);
    ctx.lineTo(cx, yTip);
    ctx.lineTo(cx + 28, yTop);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 250, 224, 0.98)';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(cx - 28, yTop);
    ctx.lineTo(cx, yTip);
    ctx.lineTo(cx + 28, yTop);
    ctx.stroke();
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeWindRingTexture(T) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);

  // Luminous soft golden-white aero glow band with crisp directional wind-streaks
  const bg = ctx.createLinearGradient(0, 0, 0, 64);
  bg.addColorStop(0, 'rgba(255, 240, 190, 0.18)');
  bg.addColorStop(0.5, 'rgba(255, 252, 232, 0.88)');
  bg.addColorStop(1, 'rgba(255, 240, 190, 0.18)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 64);

  // Flowing golden light chevrons scrolling cleanly around the 26m wind-ring
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  for (let i = 0; i < 4; i++) {
    const x = i * 64 + 8;
    ctx.beginPath();
    ctx.moveTo(x, 10);
    ctx.lineTo(x + 28, 32);
    ctx.lineTo(x, 54);
    ctx.lineTo(x + 14, 54);
    ctx.lineTo(x + 42, 32);
    ctx.lineTo(x + 14, 10);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(8, 1);
  tex.needsUpdate = true;
  return tex;
}

function readPbMap(storage, pbKey = PB_STORAGE_KEY) {
  try {
    const store = storage || globalThis.localStorage;
    if (!store?.getItem) return {};
    const raw = store.getItem(pbKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writePbMap(storage, map, pbKey = PB_STORAGE_KEY) {
  try {
    const store = storage || globalThis.localStorage;
    if (!store?.setItem) return false;
    store.setItem(pbKey, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function createEverestFreerideCourse(T, scene, opts = {}) {
  // Defensively support single-object call { T, scene, ground, sky, storage, config }
  if (scene === undefined && T && typeof T === 'object' && T.T && T.scene) {
    opts = T;
    scene = T.scene;
    T = T.T;
  }
  const { ground, sky, storage, config = null } = opts || {};
  const sampleGround = typeof ground === 'function' ? ground : () => 6000;
  const activeLines = (config?.lines && config.lines.length) ? config.lines : FREERIDE_LINES;
  const pbKey = config?.pbStorageKey || PB_STORAGE_KEY;
  const baseTarget = config?.baseTarget || [-3954, 66];
  const glideLineId = config?.glideLineId || 'everest-speedglide';

  const group = new T.Group();
  group.name = config?.groupName || '珠峰自由式速降赛道（雪檐跳台、极速旗门、高空风环）';
  group.visible = false;
  scene.add(group);

  const disposables = [];
  const dummy = new T.Object3D();

  // Active & passed instance colors (preallocated, zero GC!)
  const COL_GATE_POLE_ACTIVE = new T.Color(0xff3822);
  const COL_GATE_POLE_PASSED = new T.Color(0x30f0b6);
  const COL_GATE_BANNER_ACTIVE = new T.Color(0xffffff);
  const COL_GATE_BANNER_PASSED = new T.Color(0x3affc8);
  const COL_RING_ACTIVE = new T.Color(0xffca48);
  const COL_RING_PASSED = new T.Color(0x5affd0);

  // =========================================================================
  // 1. PLACE ALPINE SPEED/SLALOM GATES & NATURAL SNOW KICKERS BY METRIC DISTANCE
  //    Gate #1 is ALWAYS 48-65m directly ahead of spawn; Kicker #1 is 95-125m ahead;
  //    Gate #2 (~130m) & Gate #3 (~220m) sweep cleanly down the fall-line!
  // =========================================================================
  const gates = [];
  const kickers = [];

  const skiLineSpecs = (config?.skiLineSpecs && config.skiLineSpecs.length) ? config.skiLineSpecs : [
    {
      lineId: 'summit-rush',
      // Balcony Snow Bowl crown (3650, 2005, 8438m) -> unobstructed sweeping fall-line straight to South Col (3941, 2952)
      pts: [
        { x: 3650, z: 2005 },
        { x: 3941, z: 2952 },
      ],
      gateDists: [52, 145, 235, 335, 450, 565, 680, 795],
      kickerDists: [102, 285, 505, 735],
      slalomAmp: 8.0,
      firstKickerOffset: 6.5,
      tightGatesUpTo: 3,
      deepMaxSlope: 1.15,
    },
    {
      lineId: 'lhotse-powder',
      // Start directly at spawn (3905, 2975) -> lhotse-upper -> c3 -> face-foot -> c2
      pts: [
        { x: 3905, z: 2975 },
        ...SKI_WAYPOINTS.slice(4, 8),
      ],
      gateDists: [54, 130, 224, 520, 960, 1520, 2120, 2760, 3340],
      kickerDists: [102, 380, 820, 1360, 1950, 2580, 3140],
      slalomAmp: 13.5,
    },
    {
      lineId: 'khumbu-slalom',
      // Start directly at spawn (865, 2055) -> c1 -> khumbu-runout -> base
      pts: [
        { x: 865, z: 2055 },
        ...SKI_WAYPOINTS.slice(8, 11),
      ],
      gateDists: [56, 130, 220, 680, 1380, 2180, 3080, 4050, 4960],
      kickerDists: [104, 460, 1180, 2560, 3760, 4680],
      slalomAmp: 13.0,
    },
  ];

  for (const spec of skiLineSpecs) {
    let lineGateSeq = 0;
    const tightLimit = spec.tightGatesUpTo ?? 1;
    const deepSlope = spec.deepMaxSlope ?? 0.90;
    for (let i = 0; i < spec.gateDists.length; i++) {
      const sample = samplePolylineAtDist(spec.pts, spec.gateDists[i]);
      // Gate #1 sits dead ahead along the fall-line (zero lateral offset) for immediate frame-1 sightline!
      const sidePref = i === 0 ? 0 : (i === 1 ? -spec.slalomAmp * 0.45 : (i % 2 === 0 ? 1 : -1) * spec.slalomAmp);
      const spot = findSkiableSpot(sampleGround, sample.x, sample.z, sample.yaw, sidePref, {
        tight: i <= tightLimit,
        maxSlope: i === 0 ? 2.5 : (i <= tightLimit ? 1.45 : deepSlope),
      });
      if (!spot) continue;
      lineGateSeq += 1;
      // Tilt gate roll gently to match lateral cross-slope across the 14m opening so both poles stay planted
      const rx = Math.cos(sample.yaw), rz = -Math.sin(sample.yaw);
      const hLeft = sampleGround(spot.x + rx * 7, spot.z + rz * 7);
      const hRight = sampleGround(spot.x - rx * 7, spot.z - rz * 7);
      const crossRoll = (Number.isFinite(hLeft) && Number.isFinite(hRight))
        ? clamp(Math.atan2(hLeft - hRight, 14), -0.28, 0.28)
        : 0;
      const centerY = (Number.isFinite(hLeft) && Number.isFinite(hRight))
        ? Math.max(spot.y - 0.85, Math.min(spot.y, 0.5 * (hLeft + hRight)))
        : spot.y;
      gates.push({
        idx: gates.length,
        lineId: spec.lineId,
        lineSeq: lineGateSeq,
        x: spot.x,
        y: centerY,
        z: spot.z,
        yaw: sample.yaw,
        roll: crossRoll,
      });
    }

    for (let i = 0; i < spec.kickerDists.length; i++) {
      const sample = samplePolylineAtDist(spec.pts, spec.kickerDists[i]);
      // Kicker #1 sits 102m ahead clearly visible past Gate #1 (slightly offset on steep summit-rush bowl so tuck runs chain gates cleanly)
      const sidePref = i === 0
        ? (spec.firstKickerOffset ?? 0)
        : (i % 2 === 0 ? -1 : 1) * (spec.slalomAmp * 0.42);
      const spot = findSkiableSpot(sampleGround, sample.x, sample.z, sample.yaw, sidePref, {
        tight: i === 0,
        maxSlope: i === 0 ? 1.55 : deepSlope,
      });
      if (!spot) continue;
      // Blend corridor heading with local terrain fall-line so snow lip faces cleanly down-slope
      const fx = Math.sin(sample.yaw) * 0.74 + spot.downX * 0.26;
      const fz = Math.cos(sample.yaw) * 0.74 + spot.downZ * 0.26;
      const downYaw = Math.atan2(fx, fz);
      const pitch = clamp(Math.atan(spot.slope) * 0.46, 0, 0.38);
      kickers.push({
        idx: kickers.length,
        lineId: spec.lineId,
        x: spot.x,
        y: spot.y,
        z: spot.z,
        yaw: downYaw,
        pitch,
      });
    }
  }

  // =========================================================================
  // 2. PLACE 11 SUNLIT AERO WIND-RINGS ALONG GLIDE_WAYPOINTS CORRIDOR
  //    Ring #1 sits 155m directly ahead of launch (3488, 1525) hovering ~22m above
  //    the ridge drop-off (center AGL 48m - radius 26m = 22m), followed by Ring #2
  //    (~380m) & Ring #3 (~680m) diving toward South Col, Western Cwm & Base Camp!
  // =========================================================================
  const glideLinePts = (config?.glideLinePts && config.glideLinePts.length) ? config.glideLinePts : [
    { x: 3488, z: 1525 },
    ...GLIDE_WAYPOINTS,
  ];
  const ringSpecs = (config?.ringSpecs && config.ringSpecs.length) ? config.ringSpecs : [
    { dist: 155, agl: 48, side: 0 },     // Ring #1: 155m dead ahead, bottom rim ~22m above ridge drop-off!
    { dist: 380, agl: 132, side: 14 },   // Ring #2: ~380m exhilarating upper ridge dive
    { dist: 680, agl: 148, side: -18 },  // Ring #3: ~680m diving toward South Col
    { dist: 1180, agl: 96, side: 16 },   // Ring #4: approaching South Col (C4)
    { dist: 1750, agl: 84, side: -26 },  // Ring #5: sweeping west past South Col into Western Cwm
    { dist: 2750, agl: 86, side: 24 },   // Ring #6: upper Western Cwm canyon soar
    { dist: 3950, agl: 78, side: -28 },  // Ring #7: gliding past Camp 2
    { dist: 5350, agl: 82, side: 22 },   // Ring #8: lower Western Cwm speed corridor
    { dist: 6850, agl: 76, side: -26 },  // Ring #9: soaring above Khumbu Icefall
    { dist: 8250, agl: 62, side: 18 },   // Ring #10: Khumbu glacier approach
    { dist: 9350, agl: 46, side: 0 },    // Ring #11: final Base Camp LZ bullseye gate
  ];
  const rings = [];
  for (let i = 0; i < ringSpecs.length; i++) {
    const spec = ringSpecs[i];
    const sample = samplePolylineAtDist(glideLinePts, spec.dist);
    const rx = Math.cos(sample.yaw), rz = -Math.sin(sample.yaw);
    const x = sample.x + rx * spec.side;
    const z = sample.z + rz * spec.side;
    const gy = sampleGround(x, z);
    if (!Number.isFinite(gy)) continue;
    const agl = clamp(spec.agl, 34, 165);
    rings.push({
      idx: rings.length,
      lineId: glideLineId,
      lineSeq: rings.length + 1,
      x,
      y: gy + agl,
      z,
      yaw: sample.yaw,
      agl,
    });
  }

  // =========================================================================
  // 3. EXACTLY 4 FRUSTUM-CULLED INSTANCEDMESHES TOTAL
  // =========================================================================
  // InstancedMesh #1: Natural Snow Kickers (~18)
  const kickerGeo = buildSnowKickerGeometry(T);
  const kickerMat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.52,
    metalness: 0.04,
    emissive: new T.Color(0x0d2b3c),
    emissiveIntensity: 0.24,
  });
  disposables.push(kickerGeo, kickerMat);
  const kickerMesh = new T.InstancedMesh(kickerGeo, kickerMat, Math.max(1, kickers.length));
  kickerMesh.name = '自由式自然雪檐跳台群';
  kickerMesh.count = kickers.length;
  kickerMesh.frustumCulled = true;
  dummy.rotation.order = 'YXZ';
  for (let i = 0; i < kickers.length; i++) {
    const k = kickers[i];
    dummy.position.set(k.x, k.y, k.z);
    dummy.rotation.set(k.pitch, k.yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    kickerMesh.setMatrixAt(i, dummy.matrix);
  }
  kickerMesh.instanceMatrix.needsUpdate = true;
  if (kickers.length > 0 && typeof kickerMesh.computeBoundingSphere === 'function') {
    kickerMesh.computeBoundingSphere();
  }
  group.add(kickerMesh);

  // InstancedMesh #2 & #3: Alpine Speed/Slalom Gates (~26) — 5.6m twin carbon/crimson poles + luminous arch/pennants/chevrons
  const gateFrameGeo = buildGateFrameGeometry(T);
  const gateFrameMat = new T.MeshStandardMaterial({
    vertexColors: true,
    color: 0xffffff,
    roughness: 0.38,
    metalness: 0.22,
    emissive: new T.Color(0x3a140c),
    emissiveIntensity: 0.34,
  });
  const gateBannerTex = makeGateBannerTexture(T);
  const gateBannerGeo = buildGateBannerGeometry(T);
  const gateBannerMat = new T.MeshStandardMaterial({
    map: gateBannerTex,
    emissiveMap: gateBannerTex,
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.06,
    emissive: new T.Color(0x9a8878),
    emissiveIntensity: 0.46,
    transparent: true,
    alphaTest: 0.05,
    side: T.DoubleSide,
  });
  disposables.push(gateFrameGeo, gateFrameMat, gateBannerGeo, gateBannerMat);
  if (gateBannerTex) disposables.push(gateBannerTex);

  const gateFrameMesh = new T.InstancedMesh(gateFrameGeo, gateFrameMat, Math.max(1, gates.length));
  const gateBannerMesh = new T.InstancedMesh(gateBannerGeo, gateBannerMat, Math.max(1, gates.length));
  gateFrameMesh.name = '高山速降双杆旗门架';
  gateBannerMesh.name = '高山速降旗门横幅';
  gateFrameMesh.count = gates.length;
  gateBannerMesh.count = gates.length;
  gateFrameMesh.frustumCulled = true;
  gateBannerMesh.frustumCulled = true;

  for (let i = 0; i < gates.length; i++) {
    const g = gates[i];
    dummy.position.set(g.x, g.y, g.z);
    dummy.rotation.set(0, g.yaw, g.roll);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    gateFrameMesh.setMatrixAt(i, dummy.matrix);
    gateBannerMesh.setMatrixAt(i, dummy.matrix);
    gateFrameMesh.setColorAt(i, COL_GATE_POLE_ACTIVE);
    gateBannerMesh.setColorAt(i, COL_GATE_BANNER_ACTIVE);
  }
  gateFrameMesh.instanceMatrix.needsUpdate = true;
  gateBannerMesh.instanceMatrix.needsUpdate = true;
  if (gateFrameMesh.instanceColor) gateFrameMesh.instanceColor.needsUpdate = true;
  if (gateBannerMesh.instanceColor) gateBannerMesh.instanceColor.needsUpdate = true;
  if (gates.length > 0) {
    if (typeof gateFrameMesh.computeBoundingSphere === 'function') gateFrameMesh.computeBoundingSphere();
    if (typeof gateBannerMesh.computeBoundingSphere === 'function') gateBannerMesh.computeBoundingSphere();
  }
  group.add(gateFrameMesh, gateBannerMesh);

  // InstancedMesh #4: Sunlit Aero Wind-Rings (11, radius 26m)
  const ringGeo = new T.TorusGeometry(26, 1.35, 10, 44);
  const ringTex = makeWindRingTexture(T);
  const ringMat = new T.MeshBasicMaterial({
    map: ringTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    side: T.DoubleSide,
  });
  disposables.push(ringGeo, ringMat);
  if (ringTex) disposables.push(ringTex);

  const ringMesh = new T.InstancedMesh(ringGeo, ringMat, Math.max(1, rings.length));
  ringMesh.name = '滑翔伞金色高空加速风环群';
  ringMesh.count = rings.length;
  ringMesh.frustumCulled = true;
  ringMesh.renderOrder = 8;

  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    dummy.position.set(r.x, r.y, r.z);
    dummy.rotation.set(0, r.yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    ringMesh.setMatrixAt(i, dummy.matrix);
    ringMesh.setColorAt(i, COL_RING_ACTIVE);
  }
  ringMesh.instanceMatrix.needsUpdate = true;
  if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
  if (rings.length > 0 && typeof ringMesh.computeBoundingSphere === 'function') {
    ringMesh.computeBoundingSphere();
  }
  group.add(ringMesh);

  // =========================================================================
  // 4. FLOW COMBO, SCORING & PERSONAL BEST ENGINE
  // =========================================================================
  let pbMap = readPbMap(storage, pbKey);
  let activeLine = null;
  let runMode = 'walk';
  let score = 0;
  let multiplier = 1;
  let comboTimer = 0;
  let runTimeSec = 0;
  let maxSpeedKmh = 0;
  let bestAirSec = 0;
  let proximityActive = false;
  let sprintActive = false;
  let proxTick = 0;
  let proxStreak = 0;
  let sprintTick = 0;
  let finished = false;
  let medal = null;
  let isNewBest = false;
  let pbScore = 0;
  let popupId = 0;
  let lastPopup = null;
  let nextTargetDistM = null;
  let nextTargetLabel = null;
  let animClock = 0;

  const passedGates = new Set();
  const passedRings = new Set();
  const kickerCooldowns = new Float32Array(kickers.length);

  function refreshNextTarget(mode, px, py, pz) {
    if (!Number.isFinite(px) || !Number.isFinite(pz) || finished || mode === 'walk') {
      nextTargetDistM = null;
      nextTargetLabel = null;
      return;
    }
    if (mode === 'glide') {
      const maxDist = activeLine ? Infinity : 2600;
      let best = null;
      let bestDist = Infinity;
      for (let i = 0; i < rings.length; i++) {
        if (passedRings.has(i)) continue;
        const r = rings[i];
        const dx = r.x - px, dy = r.y - py, dz = r.z - pz;
        const fwd = dx * Math.sin(r.yaw) + dz * Math.cos(r.yaw);
        if (fwd < -25) continue;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < bestDist && dist <= maxDist) {
          bestDist = dist;
          best = r;
        }
      }
      if (best) {
        nextTargetDistM = Math.round(bestDist);
        nextTargetLabel = `风环 #${best.lineSeq}`;
      } else if (activeLine && activeLine.mode === 'glide') {
        nextTargetDistM = Math.round(Math.hypot(activeLine.targetX - px, activeLine.targetZ - pz));
        nextTargetLabel = '大本营靶心';
      } else {
        nextTargetDistM = null;
        nextTargetLabel = null;
      }
      return;
    }
    if (mode === 'ski') {
      const restrictLineId = activeLine && activeLine.mode === 'ski' ? activeLine.id : null;
      const maxDist = restrictLineId ? Infinity : 1800;
      let best = null;
      let bestDist = Infinity;
      let fallback = null;
      let fallbackDist = Infinity;
      for (let i = 0; i < gates.length; i++) {
        if (passedGates.has(i)) continue;
        const g = gates[i];
        if (restrictLineId && g.lineId !== restrictLineId) continue;
        const dx = g.x - px, dz = g.z - pz;
        const dist = Math.hypot(dx, dz);
        const fwd = dx * Math.sin(g.yaw) + dz * Math.cos(g.yaw);
        if (fwd > -12 && dist < bestDist && dist <= maxDist) {
          bestDist = dist;
          best = g;
        } else if (!restrictLineId && dist < fallbackDist && dist <= 450) {
          fallbackDist = dist;
          fallback = g;
        }
      }
      const chosen = best || fallback;
      if (chosen) {
        nextTargetDistM = Math.round(best ? bestDist : fallbackDist);
        nextTargetLabel = `旗门 #${chosen.lineSeq}`;
      } else if (restrictLineId) {
        nextTargetDistM = Math.round(Math.hypot(activeLine.targetX - px, activeLine.targetZ - pz));
        nextTargetLabel = '终点冲线';
      } else {
        nextTargetDistM = null;
        nextTargetLabel = null;
      }
      return;
    }
    nextTargetDistM = null;
    nextTargetLabel = null;
  }

  function firePopup(text, sub, tone = 'gold') {
    popupId += 1;
    lastPopup = { id: popupId, text, sub, tone };
    return lastPopup;
  }

  function bumpCombo(multStep = 1) {
    if (comboTimer > 0) {
      multiplier = clamp(multiplier + multStep, 1, MAX_MULTIPLIER);
    } else if (multStep > 1) {
      multiplier = clamp(1 + (multStep - 1), 1, MAX_MULTIPLIER);
    }
    comboTimer = COMBO_WINDOW_SEC;
    return multiplier;
  }

  function restoreAllVisualColors() {
    for (let i = 0; i < gates.length; i++) {
      gateFrameMesh.setColorAt(i, COL_GATE_POLE_ACTIVE);
      gateBannerMesh.setColorAt(i, COL_GATE_BANNER_ACTIVE);
    }
    if (gateFrameMesh.instanceColor) gateFrameMesh.instanceColor.needsUpdate = true;
    if (gateBannerMesh.instanceColor) gateBannerMesh.instanceColor.needsUpdate = true;

    for (let i = 0; i < rings.length; i++) {
      ringMesh.setColorAt(i, COL_RING_ACTIVE);
    }
    if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
  }

  function countLineProgress() {
    if (activeLine) {
      if (activeLine.mode === 'glide') {
        return { passed: passedRings.size, total: rings.length };
      }
      let passed = 0;
      let total = 0;
      for (let i = 0; i < gates.length; i++) {
        if (gates[i].lineId === activeLine.id) {
          total += 1;
          if (passedGates.has(i)) passed += 1;
        }
      }
      return { passed, total };
    }
    if (runMode === 'glide') {
      return { passed: passedRings.size, total: rings.length };
    }
    return { passed: passedGates.size, total: gates.length };
  }

  function finishRun(onEvent = null) {
    if (finished) return;
    finished = true;
    proximityActive = false;
    sprintActive = false;
    nextTargetDistM = null;
    nextTargetLabel = null;

    const lineKey = activeLine ? activeLine.id : 'freeride';
    if (activeLine && runTimeSec > 0 && runTimeSec <= activeLine.parSec) {
      const timeBonus = Math.round((activeLine.parSec - runTimeSec) * 18);
      score += timeBonus;
    }

    const goldTarget = activeLine ? activeLine.goldScore : 4500;
    const silverTarget = Math.round(goldTarget * 0.65);
    if (score >= goldTarget) medal = '金';
    else if (score >= silverTarget) medal = '银';
    else medal = '铜';

    const prevEntry = pbMap[lineKey];
    const prevBest = prevEntry?.bestScore || 0;
    isNewBest = score > prevBest;
    pbScore = Math.max(prevBest, score);
    if (isNewBest || !prevEntry) {
      pbMap[lineKey] = {
        bestScore: pbScore,
        bestTimeSec: prevEntry?.bestTimeSec ? Math.min(prevEntry.bestTimeSec, +runTimeSec.toFixed(1)) : +runTimeSec.toFixed(1),
        medal,
        maxSpeedKmh: Math.max(prevEntry?.maxSpeedKmh || 0, Math.round(maxSpeedKmh)),
      };
      writePbMap(storage, pbMap, pbKey);
    }

    const subText = `${score.toLocaleString()} 分 · ${runTimeSec.toFixed(1)}s${isNewBest ? ' · 新纪录!' : ''}`;
    firePopup(`${medal}牌冲线!`, subText, 'gold');
    onEvent?.('course-finish', {
      lineId: activeLine?.id ?? null,
      lineName: activeLine?.name ?? '自由速降',
      score,
      medal,
      isNewBest,
      pbScore,
      runTimeSec: +runTimeSec.toFixed(1),
      maxSpeedKmh: Math.round(maxSpeedKmh),
    });
  }

  function startLine(lineId = null) {
    const found = lineId ? (activeLines.find((l) => l.id === lineId) || null) : null;
    activeLine = found;
    runMode = found ? found.mode : runMode;
    score = 0;
    multiplier = 1;
    comboTimer = 0;
    runTimeSec = 0;
    maxSpeedKmh = 0;
    bestAirSec = 0;
    proximityActive = false;
    sprintActive = false;
    proxTick = 0;
    proxStreak = 0;
    sprintTick = 0;
    finished = false;
    medal = null;
    isNewBest = false;
    lastPopup = null;
    nextTargetDistM = null;
    nextTargetLabel = null;
    passedGates.clear();
    passedRings.clear();
    kickerCooldowns.fill(0);
    restoreAllVisualColors();

    const lineKey = found ? found.id : 'freeride';
    pbScore = pbMap[lineKey]?.bestScore || 0;

    if (!found) return null;

    // Compute exact startY & startYaw pointing directly toward the line's first gate/ring (or target)
    let firstX = found.targetX;
    let firstZ = found.targetZ;
    if (found.mode === 'glide') {
      if (rings.length > 0) {
        firstX = rings[0].x;
        firstZ = rings[0].z;
      }
    } else {
      const firstGate = gates.find((g) => g.lineId === found.id);
      if (firstGate) {
        firstX = firstGate.x;
        firstZ = firstGate.z;
      }
    }
    const startY = sampleGround(found.startX, found.startZ);
    const safeStartY = Number.isFinite(startY) ? startY : 7000;
    const startYaw = Math.atan2(firstX - found.startX, firstZ - found.startZ);
    refreshNextTarget(found.mode, found.startX, safeStartY, found.startZ);
    return {
      ...found,
      startY: safeStartY,
      startYaw,
    };
  }

  function stopLine() {
    startLine(null);
  }

  function notifyEvent(type, payload = {}) {
    if (type === 'finish') {
      finishRun(payload?.onEvent || null);
      return state();
    }
    if (finished) return state();

    if (type === 'ski-stomp' || type === 'ski-land') {
      const airSec = Math.max(0, Number(payload.airSec ?? payload.airTime ?? payload.airDur ?? 0) || 0);
      const spinCount = Math.max(0, Number(payload.spinCount ?? 0) || 0);
      const rawSpinDeg = Math.abs(Number(payload.spinDeg ?? payload.airSpinDeg ?? payload.spin ?? 0) || 0);
      const spinDeg = Math.max(rawSpinDeg, spinCount * 360);
      const grab = Boolean(payload.grab || payload.grabbed || (payload.grabSec || 0) > 0.18 || (payload.grabTime || 0) > 0);
      if (airSec > bestAirSec) bestAirSec = airSec;

      if (type === 'ski-land' && !payload.stomped && !payload.stomp && spinDeg < 150 && airSec <= 0.42 && !grab) {
        return state();
      }

      const mult = bumpCombo(1);
      let basePts = 220 + Math.round(airSec * 140);
      let title = '完美落地!';
      const tags = [];
      if (spinDeg >= 660) {
        basePts += 680;
        title = '720° 绝顶回转!';
      } else if (spinDeg >= 300) {
        basePts += 360;
        title = '360° 空中回转!';
      } else if (spinDeg >= 150) {
        basePts += 180;
        title = '180° 空中转体!';
      }
      if (grab) {
        basePts += 240;
        tags.push('抓板滞空');
      }
      if (airSec >= 1.2) {
        tags.push(`${airSec.toFixed(1)}s 滞空`);
      }
      const pts = basePts * mult;
      score += pts;
      const subPrefix = tags.length > 0 ? `${tags.join(' · ')} · ` : '';
      firePopup(title, `${subPrefix}+${pts} · ×${mult}`, spinDeg >= 300 ? 'epic' : 'gold');
      return state();
    }

    if (type === 'ski-carve-boost') {
      const mult = bumpCombo(1);
      const pts = 180 * mult;
      score += pts;
      firePopup('切刃弹射!', `+${pts} · ×${mult}`, 'cyan');
      return state();
    }

    if (type === 'ski-tumble') {
      comboTimer = 0;
      multiplier = 1;
      firePopup('雪坡失衡', '连招中断', 'warn');
      return state();
    }

    if (type === 'base-pop') {
      const mult = bumpCombo(2);
      const pts = 1200 * mult;
      score += pts;
      firePopup('极限跳伞连携 ×2!', `+${pts} · ×${mult} · 空中开伞`, 'epic');
      return state();
    }

    if (type === 'glide-proximity') {
      comboTimer = Math.max(comboTimer, 2.4);
      return state();
    }

    if (type === 'ski-finish-base' || (type === 'glide-landed' && payload?.atBase)) {
      if (!activeLine || Math.hypot(activeLine.targetX - baseTarget[0], activeLine.targetZ - baseTarget[1]) < 250) {
        finishRun(payload?.onEvent || null);
      }
      return state();
    }

    return state();
  }

  function update(dt, { mode = 'walk', pos = null, telemetry = null, campCover = 0, applyBoost = null, onEvent = null } = {}) {
    const step = clamp(dt || 0, 0, 0.1);
    const hideAll = campCover > 0.96 || mode === 'walk';
    group.visible = !hideAll;

    if (hideAll) {
      proximityActive = false;
      sprintActive = false;
      nextTargetDistM = null;
      nextTargetLabel = null;
      return;
    }

    // Mode-specific culling: 3 instanced draw calls in ski mode, 1 in glide mode!
    const isSki = mode === 'ski';
    const isGlide = mode === 'glide';
    kickerMesh.visible = isSki && kickers.length > 0;
    gateFrameMesh.visible = isSki && gates.length > 0;
    gateBannerMesh.visible = isSki && gates.length > 0;
    ringMesh.visible = isGlide && rings.length > 0;

    animClock += step;
    if (ringMesh.visible) {
      if (ringTex) ringTex.offset.x = (ringTex.offset.x + step * 0.42) % 1;
      const sunPulse = 0.72 + 0.12 * Math.sin(animClock * 2.8);
      ringMat.opacity = sky?.uniforms?.sunlight ? sunPulse : 0.76;
    }

    runMode = mode;
    if (!pos || finished) {
      nextTargetDistM = null;
      nextTargetLabel = null;
      return;
    }
    const px = pos[0], py = pos[1], pz = pos[2];
    if (step <= 0) {
      refreshNextTarget(mode, px, py, pz);
      return;
    }

    runTimeSec += step;

    const speedKmh = telemetry?.speedKmh ?? ((telemetry?.speedMps ?? telemetry?.airspeedMps ?? 0) * 3.6);
    if (speedKmh > maxSpeedKmh) maxSpeedKmh = speedKmh;
    const airTime = telemetry?.airTime || 0;
    if (airTime > bestAirSec) bestAirSec = airTime;

    // Combo decay timer
    if (comboTimer > 0) {
      comboTimer = Math.max(0, comboTimer - step);
      if (comboTimer === 0) multiplier = 1;
    }

    // Decrement per-kicker cooldowns
    for (let i = 0; i < kickerCooldowns.length; i++) {
      if (kickerCooldowns[i] > 0) kickerCooldowns[i] = Math.max(0, kickerCooldowns[i] - step);
    }

    // Continuous Flow tick #1: Glide Proximity Rush
    proximityActive = isGlide && (telemetry?.proximityFrac || 0) > 0.35;
    if (proximityActive) {
      comboTimer = Math.max(comboTimer, 2.4);
      proxTick += step;
      if (proxTick >= 0.9) {
        proxTick -= 0.9;
        proxStreak += 1;
        if (proxStreak % 2 === 0) multiplier = clamp(multiplier + 1, 1, MAX_MULTIPLIER);
        const pts = 120 * multiplier;
        score += pts;
        firePopup('贴脊极速!', `+${pts} · ×${multiplier}`, 'amber');
        onEvent?.('course-proximity', { points: pts, multiplier, proximityFrac: telemetry.proximityFrac });
      }
    } else {
      proxTick = 0;
      proxStreak = 0;
    }

    // Continuous Flow tick #2: Ski Extreme Sprint (>= 105 km/h)
    sprintActive = isSki && speedKmh >= 105;
    if (sprintActive) {
      comboTimer = Math.max(comboTimer, 2.4);
      sprintTick += step;
      if (sprintTick >= 1.0) {
        sprintTick -= 1.0;
        const pts = 110 * multiplier;
        score += pts;
        firePopup('破百极速!', `${Math.round(speedKmh)} km/h · +${pts} · ×${multiplier}`, 'cyan');
        onEvent?.('course-sprint', { points: pts, multiplier, speedKmh: Math.round(speedKmh) });
      }
    } else {
      sprintTick = 0;
    }

    // Collision check: Ski Kickers & Alpine Speed Gates (O(N), N <= 26)
    if (isSki) {
      const grounded = telemetry?.grounded !== false;
      if (grounded) {
        for (let i = 0; i < kickers.length; i++) {
          if (kickerCooldowns[i] > 0) continue;
          const k = kickers[i];
          const dx = px - k.x, dz = pz - k.z;
          // 6.4m radius matches the 5.8m sculpted snow ramp width physically
          if (dx * dx + dz * dz < 40.96 && Math.abs(py - k.y) < 10) {
            kickerCooldowns[i] = 3.0;
            const kickerUp = k.pitch > 0.28 ? 7.8 : 11.2;
            applyBoost?.(4.0, kickerUp, 'kicker');
            const mult = bumpCombo(1);
            const pts = 250 * mult;
            score += pts;
            const payload = { kickerIdx: i, lineId: k.lineId, points: pts, multiplier: mult, x: k.x, y: k.y, z: k.z };
            firePopup('雪檐飞跃!', `+${pts} · ×${mult}`, 'cyan');
            onEvent?.('course-kicker', payload);
            break;
          }
        }
      }

      let gateColorDirty = false;
      for (let i = 0; i < gates.length; i++) {
        if (passedGates.has(i)) continue;
        const g = gates[i];
        const dx = px - g.x, dz = pz - g.z;
        const dy = py - g.y;
        // Forgiving high-speed gate trigger: 18.0m horizontal (18^2 = 324) and airborne up to 12m over the 6.5m gate arch!
        if (dx * dx + dz * dz < 324 && dy >= -14 && dy <= 18.5) {
          passedGates.add(i);
          gateFrameMesh.setColorAt(i, COL_GATE_POLE_PASSED);
          gateBannerMesh.setColorAt(i, COL_GATE_BANNER_PASSED);
          gateColorDirty = true;

          applyBoost?.(5.5, 0, 'gate');
          const mult = bumpCombo(1);
          const pts = 350 * mult;
          score += pts;
          const prog = countLineProgress();
          const payload = {
            gateIdx: i,
            lineId: g.lineId,
            points: pts,
            multiplier: mult,
            gatesPassed: prog.passed,
            gatesTotal: prog.total,
            x: g.x,
            y: g.y,
            z: g.z,
          };
          firePopup('极速旗门!', `+${pts} · ×${mult} · ${prog.passed}/${prog.total}`, 'gold');
          onEvent?.('course-gate', payload);
        }
      }
      if (gateColorDirty) {
        if (gateFrameMesh.instanceColor) gateFrameMesh.instanceColor.needsUpdate = true;
        if (gateBannerMesh.instanceColor) gateBannerMesh.instanceColor.needsUpdate = true;
      }
    }

    // Collision check: Paraglider Sunlit Aero Wind-Rings (3D dist < 30m, O(11))
    if (isGlide) {
      let ringColorDirty = false;
      for (let i = 0; i < rings.length; i++) {
        if (passedRings.has(i)) continue;
        const r = rings[i];
        const dx = px - r.x, dy = py - r.y, dz = pz - r.z;
        if (dx * dx + dy * dy + dz * dz < 900) { // 30^2 = 900
          passedRings.add(i);
          ringMesh.setColorAt(i, COL_RING_PASSED);
          ringColorDirty = true;

          applyBoost?.(8.0, 2.8, 'ring');
          const mult = bumpCombo(1);
          const pts = 450 * mult;
          score += pts;
          const payload = {
            ringIdx: i,
            lineId: r.lineId,
            points: pts,
            multiplier: mult,
            ringsPassed: passedRings.size,
            ringsTotal: rings.length,
            x: r.x,
            y: r.y,
            z: r.z,
          };
          firePopup('风环加速!', `+${pts} · ×${mult} · ${passedRings.size}/${rings.length}`, 'amber');
          onEvent?.('course-ring', payload);
        }
      }
      if (ringColorDirty && ringMesh.instanceColor) {
        ringMesh.instanceColor.needsUpdate = true;
      }
    }

    // Check line target arrival (< 185m of curated line target -> finish run cleanly!)
    if (activeLine && !finished && runTimeSec > 3.5) {
      const distTarget = Math.hypot(px - activeLine.targetX, pz - activeLine.targetZ);
      if (distTarget < 185) {
        finishRun(onEvent);
      }
    }

    refreshNextTarget(mode, px, py, pz);
  }

  function state() {
    const prog = countLineProgress();
    return {
      activeLineId: activeLine ? activeLine.id : null,
      activeLineName: activeLine ? activeLine.name : '自由速降',
      mode: runMode,
      score,
      multiplier,
      comboFrac: +(clamp(comboTimer / COMBO_WINDOW_SEC, 0, 1)).toFixed(3),
      runTimeSec: +runTimeSec.toFixed(1),
      maxSpeedKmh: Math.round(maxSpeedKmh),
      bestAirSec: +bestAirSec.toFixed(2),
      gatesPassed: prog.passed,
      gatesTotal: prog.total,
      nextTargetDistM,
      nextTargetLabel,
      proximityActive,
      sprintActive,
      finished,
      medal,
      isNewBest,
      pbScore,
      lastPopup,
    };
  }

  function getPersonalBests() {
    return { ...pbMap };
  }

  function dispose() {
    scene.remove(group);
    kickerMesh.dispose();
    gateFrameMesh.dispose();
    gateBannerMesh.dispose();
    ringMesh.dispose();
    for (const d of disposables) d.dispose();
  }

  return {
    startLine,
    stopLine,
    notifyEvent,
    update,
    state,
    getPersonalBests,
    dispose,
    lines: activeLines,
  };
}
