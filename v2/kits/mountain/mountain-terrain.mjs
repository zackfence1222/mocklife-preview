// Unified 1:1 Metric Multi-Ring Mountain Terrain Engine (mountain-terrain.mjs)
// Loads baked output of tools/mountain-forge/bake_mountain.py:
//   mountain-survey.json + inner-heights.bin + outer-heights.bin + inner-albedo.webp + outer-albedo.webp + horizon-atlas.webp
// Features:
//   - Continuous 1:1 metric height sampling with C1 smooth blend between inner high-res DEM and outer 64km massif
//   - Analytical C2 Micro-Relief ("Compress -> Reveal" foreground overlook mounds, saddles & crater rims)
//     consistently baked into BOTH physics ground(x,z) AND mesh vertices/normals (zero extra samplers!)
//   - Seamless 2-ring mesh + dynamic 2m-grid Near-Field Detail Patch tracking the climber for hyper-crisp footing
//   - Zero-pop biome PBR shader (<= 5 fragment samplers, strictly Apple Metal / iOS WebKit safe)

import { MOUNTAIN_TERRAIN_GLSL } from './mountain-biome-glsl.mjs?build=mountain-forge-13';
import { getEverestDetailAtlas } from '../../../everest-detail-atlas.mjs';

const EARTH_R_M = 6371008.8;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth01 = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
const bell = (d, r) => {
  if (d >= r) return 0;
  const u = 1 - d / r;
  return u * u * u * (u * (u * 6 - 15) + 10);
};

function roundEarthDrop(x, z) {
  const d = Math.hypot(x, z);
  const t = clamp((d - 6500) / 14000, 0, 1);
  return (d * d / (2 * EARTH_R_M)) * t * t * (3 - 2 * t);
}

async function fetchOk(url, signal, cache = 'force-cache') {
  const r = await fetch(url, { signal, cache });
  if (!r.ok) throw new Error(`地形资源加载失败 (${r.status}): ${url}`);
  return r;
}

async function loadBitmapTexture(T, url, signal, srgb = true, flipY = true) {
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const blob = await (await fetchOk(url, signal)).blob();
      let img;
      let flip = false;
      try {
        if (typeof createImageBitmap !== 'function') throw new Error('fallback');
        img = await createImageBitmap(blob, {
          imageOrientation: flipY ? 'flipY' : 'from-image',
          premultiplyAlpha: 'none',
        });
      } catch {
        if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
        const href = URL.createObjectURL(blob);
        try {
          img = new Image();
          img.src = href;
          if (typeof img.decode === 'function') {
            await img.decode();
          } else {
            await new Promise((res, rej) => {
              img.onload = res;
              img.onerror = () => rej(new Error(`纹理图像解码失败: ${url}`));
            });
          }
          flip = flipY;
        } finally {
          URL.revokeObjectURL(href);
        }
      }
      if (signal?.aborted) {
        img.close?.();
        throw new DOMException('Aborted', 'AbortError');
      }
      const low = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;
      const tex = new T.Texture(img);
      tex.flipY = flip;
      tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
      tex.anisotropy = low ? 2 : 4;
      tex.minFilter = T.LinearMipmapLinearFilter;
      tex.magFilter = T.LinearFilter;
      tex.wrapS = T.ClampToEdgeWrapping;
      tex.wrapT = T.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      return tex;
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted) throw err;
      lastErr = err;
      if (attempt < 2) await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(`纹理加载失败: ${url}`);
}

function catmull1D(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const v = 0.5 * (
    (2 * p1) +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
  // Clamp tiny spline overshoot so craters & peaks stay 100% faithful to surveyed DEM elevations
  const lo = Math.min(p1, p2) - Math.abs(p2 - p1) * 0.12;
  const hi = Math.max(p1, p2) + Math.abs(p2 - p1) * 0.12;
  return v < lo ? lo : v > hi ? hi : v;
}

function readQuantizedGrid(level, x, z) {
  if (x < level.minX || x > level.maxX || z < level.minZ || z > level.maxZ) return null;
  const cols = level.cols;
  const rows = level.rows;
  const u = ((x - level.minX) / (level.maxX - level.minX)) * (cols - 1);
  const v = ((z - level.minZ) / (level.maxZ - level.minZ)) * (rows - 1);
  const c1 = Math.min(cols - 2, Math.max(0, Math.floor(u)));
  const r1 = Math.min(rows - 2, Math.max(0, Math.floor(v)));
  const fx = u - c1;
  const fy = v - r1;
  const d = level.data;
  const c0 = Math.max(0, c1 - 1);
  const c2 = c1 + 1;
  const c3 = Math.min(cols - 1, c1 + 2);
  const r0 = Math.max(0, r1 - 1);
  const r2 = r1 + 1;
  const r3 = Math.min(rows - 1, r1 + 2);
  const o0 = r0 * cols;
  const o1 = r1 * cols;
  const o2 = r2 * cols;
  const o3 = r3 * cols;
  const row0 = catmull1D(d[o0 + c0], d[o0 + c1], d[o0 + c2], d[o0 + c3], fx);
  const row1 = catmull1D(d[o1 + c0], d[o1 + c1], d[o1 + c2], d[o1 + c3], fx);
  const row2 = catmull1D(d[o2 + c0], d[o2 + c1], d[o2 + c2], d[o2 + c3], fx);
  const row3 = catmull1D(d[o3 + c0], d[o3 + c1], d[o3 + c2], d[o3 + c3], fx);
  const q = catmull1D(row0, row1, row2, row3, fy);
  return level.minY + (clamp(q, 0, 65535) / 65535) * (level.maxY - level.minY);
}

/**
 * Compile analytical micro-relief specs anchored along the surveyed 1:1 route polyline
 * (or direct world coordinates). Supports `mound`, `saddle_wave`, `chasm_rim`, and
 * `terrace_pad` (architectural cut-and-fill level pad for grounded mountain huts & observatories).
 */
function buildMicroReliefEvaluator(specs, routeAt, sampleRaw) {
  if (!Array.isArray(specs) || !specs.length) {
    return { apply: (_x, _z, baseY) => baseY, offset: () => 0, items: [] };
  }
  const compiled = specs.map((spec) => {
    let cx, cz, fx, fz, rx, rz;
    if (Number.isFinite(spec.x) && Number.isFinite(spec.z)) {
      cx = spec.x;
      cz = spec.z;
      const yaw = spec.yaw || 0;
      fx = Math.sin(yaw);
      fz = Math.cos(yaw);
      rx = -fz;
      rz = fx;
    } else {
      const pt = routeAt(spec.stationM);
      fx = pt.tangent[0];
      fz = pt.tangent[2];
      rx = -fz;
      rz = fx;
      cx = pt.x + rx * (spec.sideM || 0);
      cz = pt.z + rz * (spec.sideM || 0);
    }
    const rA = Math.max(6, spec.radiusAlongM || 18);
    const rC = Math.max(6, spec.radiusAcrossM || 18);
    const maxR = Math.max(rA, rC) + Math.abs(spec.pitOffsetSideM || 0) + 6;
    const rawCenterY = typeof sampleRaw === 'function' ? sampleRaw(cx, cz) : NaN;
    const targetY = Number.isFinite(spec.targetY)
      ? spec.targetY
      : (Number.isFinite(rawCenterY) ? rawCenterY + (spec.heightOffsetM || 0) : NaN);
    return {
      ...spec,
      cx,
      cz,
      fx,
      fz,
      rx,
      rz,
      rA,
      rC,
      targetY,
      flatFrac: clamp(spec.flatFrac ?? 0.56, 0.25, 0.85),
      minX: cx - maxR,
      maxX: cx + maxR,
      minZ: cz - maxR,
      maxZ: cz + maxR,
    };
  });

  function apply(x, z, baseY) {
    let y = baseY;
    for (let i = 0; i < compiled.length; i++) {
      const m = compiled[i];
      if (x < m.minX || x > m.maxX || z < m.minZ || z > m.maxZ) continue;
      const dx = x - m.cx;
      const dz = z - m.cz;
      const along = dx * m.fx + dz * m.fz;
      const across = dx * m.rx + dz * m.rz;
      const dNorm = Math.hypot(along / m.rA, across / m.rC);
      if (dNorm < 1) {
        if (m.kind === 'terrace_pad') {
          if (Number.isFinite(m.targetY)) {
            const effFlat = Math.min(0.72, m.flatFrac);
            const flatW = dNorm <= effFlat
              ? 1.0
              : smooth01(1.0 - (dNorm - effFlat) / Math.max(0.18, 1.0 - effFlat));
            const maxDelta = m.maxDeltaM ?? 2.35;
            const delta = clamp(m.targetY - y, -maxDelta, maxDelta);
            y = y + delta * flatW;
          }
        } else if (m.kind === 'saddle_wave') {
          const ridge = bell(Math.abs(along), m.rA) * bell(Math.abs(across), m.rC);
          y += (m.heightM || 3.2) * ridge;
        } else {
          y += (m.heightM || 4.0) * bell(dNorm, 1);
        }
      }
      if (m.kind === 'chasm_rim' && m.pitDepthM) {
        const pAcross = across - (m.pitOffsetSideM || -11);
        const pNorm = Math.hypot(along / (m.rA * 0.85), pAcross / (m.rC * 0.80));
        if (pNorm < 1) y += m.pitDepthM * bell(pNorm, 1);
      }
    }
    return y;
  }

  return {
    apply,
    offset: (x, z) => {
      const b = typeof sampleRaw === 'function' ? sampleRaw(x, z) : 0;
      return Number.isFinite(b) ? apply(x, z, b) - b : 0;
    },
    items: compiled,
  };
}

/**
 * Open baked mountain survey & binary DEMs.
 */
export async function openMountainSurvey(surveyUrlStr, { signal, microReliefSpecs = [] } = {}) {
  const baseUrl = new URL(surveyUrlStr, import.meta.url);
  const meta = await fetchOk(baseUrl, signal).then((r) => r.json());
  const levels = await Promise.all(
    meta.levels.map(async (l) => {
      const buf = await (await fetchOk(new URL(l.heightUrl, baseUrl), signal)).arrayBuffer();
      if (buf.byteLength !== l.cols * l.rows * 2) {
        throw new Error(`DEM ${l.id} 字节长度不匹配: ${buf.byteLength}`);
      }
      return { ...l, data: new Uint16Array(buf) };
    })
  );

  function sampleRaw(x, z) {
    const inner = levels[0];
    const outer = levels[1];
    const iv = readQuantizedGrid(inner, x, z);
    if (iv !== null) {
      if (inner.edgeBlendM > 0 && outer) {
        const d = Math.min(x - inner.minX, z - inner.minZ, inner.maxX - x, inner.maxZ - z);
        if (d < inner.edgeBlendM) {
          const ov = readQuantizedGrid(outer, x, z);
          if (ov !== null) {
            const s = smooth01(d / inner.edgeBlendM);
            return ov + (iv - ov) * s;
          }
        }
      }
      return iv;
    }
    if (outer) {
      const ov = readQuantizedGrid(outer, x, z);
      if (ov !== null) return ov;
    }
    return NaN;
  }

  const pts = meta.route.points; // [x, y, z, stationM]
  const totalLengthM = meta.route.totalLengthM || (pts.at(-1)?.[3] ?? 1);

  function routeAt(stationM) {
    const s = clamp(stationM, 0, totalLengthM);
    let lo = 0;
    let hi = pts.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid][3] <= s) lo = mid;
      else hi = mid;
    }
    const a = pts[lo];
    const b = pts[Math.min(pts.length - 1, lo + 1)];
    const seg = Math.max(1e-4, b[3] - a[3]);
    const t = clamp((s - a[3]) / seg, 0, 1);
    const x = a[0] + (b[0] - a[0]) * t;
    const z = a[2] + (b[2] - a[2]) * t;
    const y = sample(x, z);
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const tz = b[2] - a[2];
    const tl = Math.hypot(tx, tz) || 1;
    return {
      x,
      y: Number.isFinite(y) ? y : a[1] + (b[1] - a[1]) * t,
      z,
      stationM: s,
      tangent: [tx / tl, ty / Math.hypot(tx, ty, tz || 1), tz / tl],
      yaw: Math.atan2(tx, tz),
    };
  }

  function stationOf(x, z) {
    let bestD2 = Infinity;
    let bestS = 0;
    let bestIdx = 0;
    for (let i = 0; i < pts.length; i++) {
      const dx = pts[i][0] - x;
      const dz = pts[i][2] - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestS = pts[i][3];
        bestIdx = i;
      }
    }
    // Fine segment projection
    const i0 = Math.max(0, bestIdx - 1);
    const i1 = Math.min(pts.length - 1, bestIdx + 1);
    let refS = bestS;
    let refD2 = bestD2;
    for (let i = i0; i < i1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const vx = b[0] - a[0];
      const vz = b[2] - a[2];
      const len2 = vx * vx + vz * vz;
      if (len2 < 1e-4) continue;
      const t = clamp(((x - a[0]) * vx + (z - a[2]) * vz) / len2, 0, 1);
      const px = a[0] + vx * t;
      const pz = a[2] + vz * t;
      const d2 = (x - px) ** 2 + (z - pz) ** 2;
      if (d2 < refD2) {
        refD2 = d2;
        refS = a[3] + (b[3] - a[3]) * t;
      }
    }
    return { stationM: refS, distM: Math.sqrt(refD2) };
  }

  const microRelief = buildMicroReliefEvaluator(microReliefSpecs, (st) => {
    // Bootstrap tangent/position using raw height before micro-relief is added
    const s = clamp(st, 0, totalLengthM);
    let lo = 0;
    let hi = pts.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid][3] <= s) lo = mid;
      else hi = mid;
    }
    const a = pts[lo];
    const b = pts[Math.min(pts.length - 1, lo + 1)];
    const seg = Math.max(1e-4, b[3] - a[3]);
    const t = clamp((s - a[3]) / seg, 0, 1);
    const tx = b[0] - a[0];
    const tz = b[2] - a[2];
    const tl = Math.hypot(tx, tz) || 1;
    return {
      x: a[0] + tx * t,
      z: a[2] + tz * t,
      tangent: [tx / tl, 0, tz / tl],
    };
  }, sampleRaw);

  function sample(x, z) {
    const base = sampleRaw(x, z);
    if (!Number.isFinite(base)) return NaN;
    return microRelief.apply(x, z, base);
  }

  function normalAt(x, z, d = 3.0) {
    const hL = sample(x - d, z);
    const hR = sample(x + d, z);
    const hN = sample(x, z - d);
    const hS = sample(x, z + d);
    if (!Number.isFinite(hL) || !Number.isFinite(hR) || !Number.isFinite(hN) || !Number.isFinite(hS)) {
      return [0, 1, 0];
    }
    const dhdx = (hR - hL) / (2 * d);
    const dhdz = (hS - hN) / (2 * d);
    const inv = 1 / Math.hypot(dhdx, 1, dhdz);
    return [-dhdx * inv, inv, -dhdz * inv];
  }

  const inner = levels[0];
  const outer = levels[1] || inner;
  const validMargin = 220;
  function valid(x, z) {
    return (
      Number.isFinite(sample(x, z)) &&
      x > outer.minX + validMargin &&
      x < outer.maxX - validMargin &&
      z > outer.minZ + validMargin &&
      z < outer.maxZ - validMargin
    );
  }

  return {
    baseUrl,
    meta,
    levels,
    sample,
    sampleRaw,
    normalAt,
    valid,
    route: pts,
    totalLengthM,
    routeAt,
    stationOf,
    microRelief,
  };
}

/**
 * Build 2-ring metric terrain meshes + dynamic 2m near-field patch + biome PBR shader.
 */
export async function buildMountainTerrain({ T, scene, survey, sky, biome, signal }) {
  const { meta, levels, baseUrl } = survey;
  const detailAtlas = getEverestDetailAtlas(T);
  const disposables = [];

  const [innerTex, outerTex, horizonTex] = await Promise.all([
    loadBitmapTexture(T, new URL(levels[0].colorUrl, baseUrl), signal, true, true),
    loadBitmapTexture(T, new URL(levels[1].colorUrl, baseUrl), signal, true, true),
    loadBitmapTexture(T, new URL(meta.horizonAtlas.url, baseUrl), signal, false, false),
  ]);
  disposables.push(innerTex, outerTex, horizonTex);

  // Publish horizon shadow atlas to sky.terrainUniforms for all terrain materials
  sky.terrainUniforms.cwmHorizonAtlas = { value: horizonTex };
  sky.terrainUniforms.cwmHorizonReady = { value: 1.0 };

  const waterBasinsVec = [];
  const waterParamsVec = [];
  const lakes = (meta.waterBasins || []).slice(0, 5);
  for (let i = 0; i < 5; i++) {
    const lk = lakes[i];
    if (lk) {
      waterBasinsVec.push(new T.Vector4(lk.x, lk.z, lk.radiusX, lk.radiusZ));
      waterParamsVec.push(new T.Vector2(lk.waterAltM, lk.rotRad || 0));
    } else {
      waterBasinsVec.push(new T.Vector4(0, 0, 1, 1));
      waterParamsVec.push(new T.Vector2(-9999, 0));
    }
  }

  const glacierBasinsVec = [];
  const glacierParamsVec = [];
  const glaciers = (meta.glacierBasins || []).slice(0, 5);
  for (let i = 0; i < 5; i++) {
    const gl = glaciers[i];
    if (gl) {
      glacierBasinsVec.push(new T.Vector4(gl.x, gl.z, gl.radiusX, gl.radiusZ));
      glacierParamsVec.push(new T.Vector2(gl.altM ?? 2400, gl.rotRad || 0));
    } else {
      glacierBasinsVec.push(new T.Vector4(0, 0, 1, 1));
      glacierParamsVec.push(new T.Vector2(99999, 0));
    }
  }

  const resolveGeologyMode = (b) => {
    if (typeof b.geologyMode === 'number') return b.geologyMode;
    if (b.geologyMode === 'alpine_metamorphic_glacier') return 2.0;
    if (b.geologyMode === 'volcanic_basalt') return 1.0;
    if (b.geologyMode === 'alpine_gneiss') return 0.0;
    return (b.volcanicMode ?? 1.0) > 0.5 ? 1.0 : 0.0;
  };
  const geologyModeNum = resolveGeologyMode(biome);
  const volcanicModeNum = geologyModeNum === 1.0 ? 1.0 : (biome.geologyMode ? 0.0 : (biome.volcanicMode ?? 1.0));

  const sharedBiomeUniforms = {
    uHorizonBounds: {
      value: new T.Vector4(meta.horizonAtlas.minX, meta.horizonAtlas.minZ, meta.horizonAtlas.spanM, 1.0),
    },
    uCloudTopY: { value: biome.cloudTopY ?? 5800.0 },
    uBiomeTreeLineM: { value: biome.treeLineM ?? 2420.0 },
    uBiomeSnowLineM: { value: biome.snowLineM ?? 2980.0 },
    uBiomePeakFireAltM: { value: biome.peakFireAltM ?? 2900.0 },
    uBiomeValleyAltM: { value: biome.valleyAltM ?? 1400.0 },
    uBiomeSnowStrength: { value: biome.snowStrength ?? 0.94 },
    uSkiSnowBoost: { value: 0.0 },
    uBiomeVolcanicMode: { value: volcanicModeNum },
    uBiomeGeologyMode: { value: geologyModeNum },
    uBiomeUrbanFoothills: { value: biome.urbanFoothills ?? 0.0 },
    uBiomeRockColor: { value: new T.Color(biome.rockColor ?? '#34302d') },
    uBiomeScoriaColor: { value: new T.Color(biome.scoriaColor ?? '#5b382a') },
    uBiomeForestColor: { value: new T.Color(biome.forestColor ?? '#2a3d28') },
    uBiomeSnowTint: { value: new T.Color(biome.snowTint ?? '#eef4fb') },
    uBiomePeakFireColor: { value: new T.Color(biome.peakFireColor ?? '#f06438') },
    uWaterBasins: { value: waterBasinsVec },
    uWaterParams: { value: waterParamsVec },
    uWaterCount: { value: lakes.length },
    uGlacierBasins: { value: glacierBasinsVec },
    uGlacierParams: { value: glacierParamsVec },
    uGlacierCount: { value: glaciers.length },
  };

  const nearPatchBounds = { value: new T.Vector4(1e9, 1e9, -1e9, -1e9) };

  // Fast spatial-culled metric distance to surveyed climbing trail polyline (for zero-sampler carved gravel footpath!)
  const routePts = survey.route || [];
  let rMinX = Infinity, rMaxX = -Infinity, rMinZ = Infinity, rMaxZ = -Infinity;
  const routeSegs = [];
  for (let i = 0; i < routePts.length - 1; i++) {
    const a = routePts[i];
    const b = routePts[i + 1];
    const ax = a[0], az = a[2], bx = b[0], bz = b[2];
    const vx = bx - ax, vz = bz - az;
    const len2 = vx * vx + vz * vz;
    if (len2 < 1e-4) continue;
    const minX = Math.min(ax, bx) - 24;
    const maxX = Math.max(ax, bx) + 24;
    const minZ = Math.min(az, bz) - 24;
    const maxZ = Math.max(az, bz) + 24;
    if (minX < rMinX) rMinX = minX;
    if (maxX > rMaxX) rMaxX = maxX;
    if (minZ < rMinZ) rMinZ = minZ;
    if (maxZ > rMaxZ) rMaxZ = maxZ;
    routeSegs.push({ ax, az, vx, vz, invLen2: 1 / len2, minX, maxX, minZ, maxZ });
  }
  function trailDistAt(x, z) {
    if (x < rMinX || x > rMaxX || z < rMinZ || z > rMaxZ || routeSegs.length === 0) return 50.0;
    let bestD2 = 2500.0; // 50^2
    for (let i = 0; i < routeSegs.length; i++) {
      const s = routeSegs[i];
      if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
      let t = ((x - s.ax) * s.vx + (z - s.az) * s.vz) * s.invLen2;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const dx = x - (s.ax + s.vx * t);
      const dz = z - (s.az + s.vz * t);
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) bestD2 = d2;
    }
    return Math.sqrt(bestD2);
  }

  // Skill v10.0 Zero-Sampler Real-DEM Multi-Scale Laplacian Concavity:
  // Positive (+0..+1) inside genuine eroded radial gullies/couloirs (where real snow fingers accumulate),
  // Negative (-1..0) on exposed lava ribs & ridge crests (where wind scours snow back to dark basalt).
  function concavityAt(x, z) {
    const h0 = survey.sampleRaw(x, z);
    if (!Number.isFinite(h0)) return 0.0;
    const d1 = 44;
    const d2 = 135;
    const a1L = survey.sampleRaw(x - d1, z);
    const a1R = survey.sampleRaw(x + d1, z);
    const a1N = survey.sampleRaw(x, z - d1);
    const a1S = survey.sampleRaw(x, z + d1);
    let lap1 = 0.0;
    if (Number.isFinite(a1L) && Number.isFinite(a1R) && Number.isFinite(a1N) && Number.isFinite(a1S)) {
      lap1 = ((a1L + a1R + a1N + a1S) * 0.25 - h0) / 7.2;
    }
    const a2L = survey.sampleRaw(x - d2, z);
    const a2R = survey.sampleRaw(x + d2, z);
    const a2N = survey.sampleRaw(x, z - d2);
    const a2S = survey.sampleRaw(x, z + d2);
    let lap2 = 0.0;
    if (Number.isFinite(a2L) && Number.isFinite(a2R) && Number.isFinite(a2N) && Number.isFinite(a2S)) {
      lap2 = ((a2L + a2R + a2N + a2S) * 0.25 - h0) / 18.0;
    }
    return clamp(lap1 * 0.56 + lap2 * 0.44, -1.0, 1.0);
  }

  function createTerrainMaterial(level, colorMap, { isNear = false, clipNear = false } = {}) {
    const mat = new T.MeshStandardMaterial({
      map: colorMap,
      roughness: 0.88,
      metalness: 0.0,
      side: T.FrontSide,
    });
    if (isNear) {
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = -1;
      mat.polygonOffsetUnits = -1;
    }
    const cacheTag = `mf-terrain-v13:${level.id}:${isNear ? 'near' : 'ring'}:${clipNear ? 'clip' : 'full'}`;
    mat.customProgramCacheKey = () => cacheTag;
    mat.onBeforeCompile = (shader) => {
      Object.assign(
        shader.uniforms,
        sky.terrainUniforms,
        detailAtlas.uniforms,
        sharedBiomeUniforms,
        {
          uLevelBounds: { value: new T.Vector4(level.minX, level.minZ, level.maxX - level.minX, level.maxZ - level.minZ) },
          uNearClip: nearPatchBounds,
        }
      );
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aTrailDist;\nattribute float aConcavity;\nvarying vec3 mfWorld; varying vec3 mfSmoothN; varying float mfTrailDist; varying float mfConcavity;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nmfWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nmfSmoothN = normalize(mat3(modelMatrix) * normal);\nmfTrailDist = aTrailDist;\nmfConcavity = aConcavity;'
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 mfWorld; varying vec3 mfSmoothN; varying float mfTrailDist; varying float mfConcavity;\nuniform vec4 uLevelBounds, uNearClip;\n${MOUNTAIN_TERRAIN_GLSL}`
        )
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
          ${clipNear ? 'if (mfWorld.x > uNearClip.x && mfWorld.z > uNearClip.y && mfWorld.x < uNearClip.z && mfWorld.z < uNearClip.w) discard;' : ''}`
        )
        .replace(
          '#include <map_fragment>',
          `vec3 mfPhotoRgb = vec3(0.5);
          #ifdef USE_MAP
            vec2 mfUV = (mfWorld.xz - uLevelBounds.xy) / uLevelBounds.zw;
            vec4 mfPhoto = texture2D(map, vec2(clamp(mfUV.x, 0.001, 0.999), clamp(1.0 - mfUV.y, 0.001, 0.999)));
            mfPhotoRgb = mfPhoto.rgb;
            diffuseColor.rgb *= mfPhoto.rgb;
          #endif`
        )
        .replace(
          '#include <lights_fragment_begin>',
          `
          MfSurfaceOut mfSurf = mfEvaluateBiomeSurface(mfWorld, normalize(mfSmoothN), mfPhotoRgb, cameraPosition, sunDir, mfTrailDist, mfConcavity);
          material.diffuseColor = mfSurf.albedoRgb;
          material.roughness = max(mfSurf.roughness, 0.0525);
          if (dot(mfSurf.normalPerturbWorld, mfSurf.normalPerturbWorld) > 1e-6) {
            normal = normalize(normal + mat3(viewMatrix) * mfSurf.normalPerturbWorld);
          }
          #include <lights_fragment_begin>`
        )
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          float mfShade = mfSunVisibility(mfWorld);
          vec3 mfPertN = normalize(normalize(mfSmoothN) + mfSurf.normalPerturbWorld * 0.98);
          float mfMicroSun = clamp(dot(mfPertN, sunDir), 0.0, 1.0);
          float mfMicroShadow = smoothstep(0.0, 0.58, 2.0 * mfSurf.ao - 0.80 + mfMicroSun * 0.92);
          float mfDirectMask = mfShade * mix(0.46, 1.0, mfMicroShadow) * mix(0.62, 1.0, mfSurf.ao);
          float mfIsSnow = clamp(mfSurf.sssTint.b * 5.2, 0.0, 1.0);
          float mfLakeCloudMask = smoothstep(uCloudSeaAltM + 180.0, uCloudSeaAltM + 950.0, cameraPosition.y) * smoothstep(0.18, 0.72, uCloudSeaOpacity) * (1.0 - smoothstep(uCloudSeaAltM - 120.0, uCloudSeaAltM + 120.0, mfWorld.y));
          float mfMatteSpec = mix(0.10, 1.0, clamp(mfIsSnow * 0.85 + mfSurf.waterMask * (1.0 - mfLakeCloudMask), 0.0, 1.0));
          reflectedLight.directDiffuse *= mfDirectMask;
          reflectedLight.directSpecular *= mfShade * mix(0.42, 1.0, mfMicroShadow) * mix(0.58, 1.0, mfSurf.ao) * mfMatteSpec;
          float mfInShadow = clamp(1.0 - mfDirectMask, 0.0, 1.0);
          // Crisp Everest-parity cool alpine shadow bounce (preserves volcanic depth without muddy darkness!)
          vec3 mfSkyBounce = mix(vec3(1.0), vec3(0.76, 0.88, 1.18), mfInShadow * (1.0 - mfSurf.rockMask * 0.35) * daylightLevel);
          reflectedLight.indirectDiffuse *= mfSurf.ao * mfSkyBounce;
          reflectedLight.indirectSpecular *= mix(0.52, 1.0, mfSurf.ao) * mfMatteSpec;
          // National-Geo Physically Balanced Sunrise Alpenglow ("Aka-Fuji / 赤富士" fiery copper-crimson on sunlit iron-oxide walls vs cobalt shadow troughs!):
          float mfLowSun = 1.0 - smoothstep(0.02, 0.32, sunDir.y);
          float mfPeakFire = smoothstep(uBiomePeakFireAltM - 480.0, uBiomePeakFireAltM + 420.0, mfWorld.y) * mfLowSun * direct;
          float mfValleyTwi = (1.0 - smoothstep(uBiomeValleyAltM, uBiomeValleyAltM + 980.0, mfWorld.y)) * mfLowSun;
          float mfSunHit = clamp(mfDirectMask * (0.28 + 0.72 * mfMicroSun), 0.0, 1.0);
          vec3 mfFireWarm = mix(vec3(1.32, 0.94, 0.78), vec3(1.96, 0.76, 0.42), mfSurf.rockMask * 0.88);
          reflectedLight.directDiffuse *= mix(vec3(1.0), mfFireWarm, mfPeakFire * 0.88);
          // Subtle warm sunlit copper-crimson scatter on iron-oxide volcanic walls catching grazing sunrise rays (ZERO darkroom tint in shadows!)
          reflectedLight.directDiffuse += material.diffuseColor * uBiomePeakFireColor * (mfPeakFire * mfSurf.rockMask * mfSunHit * 0.62);
          reflectedLight.indirectDiffuse *= mix(vec3(1.0), vec3(0.76, 0.74, 1.08), mfPeakFire * (0.28 + 0.42 * mfInShadow));
          reflectedLight.indirectDiffuse *= mix(vec3(1.0), vec3(0.62, 0.74, 1.18), mfValleyTwi * (0.45 + 0.40 * mfInShadow));
          reflectedLight.indirectDiffuse += mfSurf.sssTint * mix(vec3(0.46, 0.66, 0.94), sunlight, 0.58) * (0.28 + 0.72 * direct * mfShade);
          // Backlit Snow-Crest & Volcanic Ridge Rim Light
          vec3 mfRimV = normalize(cameraPosition - mfWorld);
          vec3 mfRimN = normalize(mfSmoothN);
          float mfRim = pow(1.0 - max(0.0, dot(mfRimN, mfRimV)), 3.2) * (0.28 + 0.72 * pow(max(0.0, dot(-mfRimV, sunDir)), 2.2));
          float mfCrestMask = smoothstep(uBiomeSnowLineM - 240.0, uBiomeSnowLineM + 260.0, mfWorld.y) * mfIsSnow;
          vec3 mfRimCol = mix(sunlight, vec3(1.42, 0.82, 0.54), mfPeakFire * 0.72);
          reflectedLight.directSpecular += sunlight * direct * mfShade * mfSurf.sparkle + mfRimCol * mfRim * mfCrestMask * direct * (0.32 + 0.68 * mfShade) * 0.58;`
        )
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight = mfAerialPerspective(outgoingLight, mfWorld, cameraPosition, mfSurf.waterMask, clamp(mfSmoothN.y, 0.0, 1.0), mfPhotoRgb);\n#include <opaque_fragment>'
        )
        .replace('#include <fog_fragment>', '');
    };
    disposables.push(mat);
    return mat;
  }

  function buildGridMesh(level, colorMap, {
    step = 1,
    targetCols = 0,
    holeBounds = null,
    clipNear = false,
    bakeTrail = false,
    subGrid = null,
    sharedMaterial = null,
    frustumCulled = false,
  } = {}) {
    const fullCols = targetCols > 0 ? Math.min(level.cols, targetCols) : Math.floor((level.cols - 1) / step) + 1;
    const fullRows = targetCols > 0 ? Math.min(level.rows, targetCols) : Math.floor((level.rows - 1) / step) + 1;
    const c0 = subGrid ? subGrid.c0 : 0;
    const c1 = subGrid ? subGrid.c1 : (fullCols - 1);
    const r0 = subGrid ? subGrid.r0 : 0;
    const r1 = subGrid ? subGrid.r1 : (fullRows - 1);
    const cols = c1 - c0 + 1;
    const rows = r1 - r0 + 1;
    const N = cols * rows;
    const pos = new Float32Array(N * 3);
    const norm = new Float32Array(N * 3);
    const uv = new Float32Array(N * 2);
    const trailD = new Float32Array(N);
    const concav = new Float32Array(N);

    const dx = (level.maxX - level.minX) / (fullCols - 1);
    const dz = (level.maxZ - level.minZ) / (fullRows - 1);

    for (let lr = 0; lr < rows; lr++) {
      const r = r0 + lr;
      const z = level.minZ + r * dz;
      const vCoord = 1 - r / (fullRows - 1);
      for (let lc = 0; lc < cols; lc++) {
        const c = c0 + lc;
        const x = level.minX + c * dx;
        const idx = lr * cols + lc;
        const y = survey.sample(x, z) - roundEarthDrop(x, z);
        const n = survey.normalAt(x, z, Math.max(4, dx * 0.65));
        pos[idx * 3] = x;
        pos[idx * 3 + 1] = Number.isFinite(y) ? y : level.minY;
        pos[idx * 3 + 2] = z;
        norm[idx * 3] = n[0];
        norm[idx * 3 + 1] = n[1];
        norm[idx * 3 + 2] = n[2];
        uv[idx * 2] = c / (fullCols - 1);
        uv[idx * 2 + 1] = vCoord;
        trailD[idx] = bakeTrail ? trailDistAt(x, z) : 50.0;
        concav[idx] = concavityAt(x, z);
      }
    }

    const indices = [];
    for (let lr = 0; lr < rows - 1; lr++) {
      const zMid = level.minZ + (r0 + lr + 0.5) * dz;
      for (let lc = 0; lc < cols - 1; lc++) {
        if (holeBounds) {
          const xMid = level.minX + (c0 + lc + 0.5) * dx;
          if (xMid > holeBounds.minX && xMid < holeBounds.maxX && zMid > holeBounds.minZ && zMid < holeBounds.maxZ) {
            continue;
          }
        }
        const a = lr * cols + lc;
        const b = a + 1;
        const d = a + cols;
        const e = d + 1;
        // Counter-clockwise winding facing +Y (upward) in right-handed Three.js (X east, Z south)
        indices.push(a, d, b, b, d, e);
      }
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.BufferAttribute(norm, 3));
    geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
    geo.setAttribute('aTrailDist', new T.BufferAttribute(trailD, 1));
    geo.setAttribute('aConcavity', new T.BufferAttribute(concav, 1));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    disposables.push(geo);

    const mat = sharedMaterial || createTerrainMaterial(level, colorMap, { isNear: false, clipNear });
    const mesh = new T.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.frustumCulled = frustumCulled;
    mesh.userData.gridCols = cols;
    mesh.userData.gridRows = rows;
    return mesh;
  }

  const group = new T.Group();
  group.name = `${meta.name} 1:1 实测山体地形`;

  const innerLevel = levels[0];
  const outerLevel = levels[1];

  // Skill v8.1 C1 Catmull-Rom High-Res Summit Crater Detail Ring (129x129 @ 13.4m over +-860m + Laplacian smoothed normals + frustum culling!)
  const CRATER_HALF = 860;
  const CRATER_HOLE = 690;
  const hasCraterRing =
    innerLevel.minX < -CRATER_HALF - 100 &&
    innerLevel.maxX > CRATER_HALF + 100 &&
    innerLevel.minZ < -CRATER_HALF - 100 &&
    innerLevel.maxZ > CRATER_HALF + 100;

  // Inner high-res mesh (241^2 = ~112k tris minus crater hole; C1 Catmull-Rom crater ring handles summit, +-225m radial patch handles foreground & midground hills!)
  const innerMesh = buildGridMesh(innerLevel, innerTex, {
    targetCols: innerLevel.cols >= 220 ? 241 : (innerLevel.cols >= 180 ? 193 : 0),
    holeBounds: hasCraterRing ? { minX: -CRATER_HOLE, maxX: CRATER_HOLE, minZ: -CRATER_HOLE, maxZ: CRATER_HOLE } : null,
    clipNear: true,
    bakeTrail: true,
  });
  innerMesh.name = 'inner-massif';
  group.add(innerMesh);

  // Skill v13.1 Full-Resolution 257x257 (250m) Outer 64 km Horizon Massif split into 4 Frustum-Culled Quadrants
  // 7.1x higher peak triangle density than legacy 97x97 (667m) -> crisp chiseled Alpine arêtes (Breithorn/Liskamm/Monte Rosa)
  // while frustum culling keeps only 1-2 visible quadrants (~35k-55k tris) on screen and shares 1 WebGL2 shader material!
  const holeMargin = 350;
  const outerHoleBounds = {
    minX: innerLevel.minX + holeMargin,
    maxX: innerLevel.maxX - holeMargin,
    minZ: innerLevel.minZ + holeMargin,
    maxZ: innerLevel.maxZ - holeMargin,
  };
  const outerTargetCols = Math.min(outerLevel.cols, 257);
  const outerHalfC = Math.floor((outerTargetCols - 1) / 2);
  const outerHalfR = Math.floor((outerTargetCols - 1) / 2);
  const outerSharedMat = createTerrainMaterial(outerLevel, outerTex, { isNear: false, clipNear: false });
  const outerQuadrants = [
    { name: 'outer-horizon-nw', c0: 0, c1: outerHalfC, r0: 0, r1: outerHalfR },
    { name: 'outer-horizon-ne', c0: outerHalfC, c1: outerTargetCols - 1, r0: 0, r1: outerHalfR },
    { name: 'outer-horizon-sw', c0: 0, c1: outerHalfC, r0: outerHalfR, r1: outerTargetCols - 1 },
    { name: 'outer-horizon-se', c0: outerHalfC, c1: outerTargetCols - 1, r0: outerHalfR, r1: outerTargetCols - 1 },
  ];
  for (const q of outerQuadrants) {
    const qMesh = buildGridMesh(outerLevel, outerTex, {
      targetCols: outerTargetCols,
      holeBounds: outerHoleBounds,
      clipNear: false,
      bakeTrail: false,
      subGrid: q,
      sharedMaterial: outerSharedMat,
      frustumCulled: true,
    });
    qMesh.name = q.name;
    qMesh.receiveShadow = false;
    group.add(qMesh);
  }

  // Exact triangle-plane height sampler of innerMesh (matching buildGridMesh diagonal (a,d,b)/(b,d,e))
  const innerPosArr = innerMesh.geometry.attributes.position.array;
  const innerMeshCols = innerMesh.userData.gridCols;
  const innerMeshRows = innerMesh.userData.gridRows;
  const innerDx = (innerLevel.maxX - innerLevel.minX) / (innerMeshCols - 1);
  const innerDz = (innerLevel.maxZ - innerLevel.minZ) / (innerMeshRows - 1);

  function sampleGridPlaneY(posArr, minX, minZ, dx, dz, cols, rows, x, z) {
    const u = clamp((x - minX) / dx, 0, cols - 1.0001);
    const v = clamp((z - minZ) / dz, 0, rows - 1.0001);
    const c0 = Math.floor(u);
    const r0 = Math.floor(v);
    const fx = u - c0;
    const fz = v - r0;
    const yA = posArr[(r0 * cols + c0) * 3 + 1];
    const yB = posArr[(r0 * cols + c0 + 1) * 3 + 1];
    const yD = posArr[((r0 + 1) * cols + c0) * 3 + 1];
    const yE = posArr[((r0 + 1) * cols + c0 + 1) * 3 + 1];
    if (fx + fz <= 1.0) {
      return yA + fx * (yB - yA) + fz * (yD - yA);
    }
    return yE + (1.0 - fx) * (yD - yE) + (1.0 - fz) * (yB - yE);
  }

  let craterPosArr = null;
  const CRATER_N = 97;
  const CRATER_STEP = (CRATER_HALF * 2) / (CRATER_N - 1); // ~17.9m silky Catmull-Rom crater rim within <=260k budget!
  if (hasCraterRing) {
    const cN = CRATER_N * CRATER_N;
    craterPosArr = new Float32Array(cN * 3);
    const cNorm = new Float32Array(cN * 3);
    const cUv = new Float32Array(cN * 2);
    const cTrail = new Float32Array(cN);
    const cConcav = new Float32Array(cN);
    const spanX = innerLevel.maxX - innerLevel.minX;
    const spanZ = innerLevel.maxZ - innerLevel.minZ;
    for (let r = 0; r < CRATER_N; r++) {
      const z = -CRATER_HALF + r * CRATER_STEP;
      for (let c = 0; c < CRATER_N; c++) {
        const x = -CRATER_HALF + c * CRATER_STEP;
        const idx = r * CRATER_N + c;
        let y = survey.sample(x, z) - roundEarthDrop(x, z);
        if (!Number.isFinite(y)) y = innerLevel.minY;
        const rimDist = Math.max(Math.abs(x), Math.abs(z));
        if (rimDist > CRATER_HOLE - 50) {
          const rimT = smooth01((rimDist - (CRATER_HOLE - 50)) / (CRATER_HALF - (CRATER_HOLE - 50)));
          const outerY = sampleGridPlaneY(innerPosArr, innerLevel.minX, innerLevel.minZ, innerDx, innerDz, innerMeshCols, innerMeshRows, x, z);
          y = y + (outerY - y) * rimT;
        }
        const n = survey.normalAt(x, z, 6.0);
        craterPosArr[idx * 3] = x;
        craterPosArr[idx * 3 + 1] = y;
        craterPosArr[idx * 3 + 2] = z;
        cNorm[idx * 3] = n[0];
        cNorm[idx * 3 + 1] = n[1];
        cNorm[idx * 3 + 2] = n[2];
        cUv[idx * 2] = (x - innerLevel.minX) / spanX;
        cUv[idx * 2 + 1] = 1 - (z - innerLevel.minZ) / spanZ;
        cTrail[idx] = trailDistAt(x, z);
        cConcav[idx] = concavityAt(x, z);
      }
    }
    // 1-pass Laplacian vertex normal smoothing across crater interior to eliminate any angular lighting creases on steep rim walls!
    const cNormSmooth = new Float32Array(cNorm);
    for (let r = 1; r < CRATER_N - 1; r++) {
      for (let c = 1; c < CRATER_N - 1; c++) {
        const i0 = (r * CRATER_N + c) * 3;
        const iL = (r * CRATER_N + c - 1) * 3;
        const iR = (r * CRATER_N + c + 1) * 3;
        const iU = ((r - 1) * CRATER_N + c) * 3;
        const iD = ((r + 1) * CRATER_N + c) * 3;
        const nx = cNorm[i0] * 0.44 + (cNorm[iL] + cNorm[iR] + cNorm[iU] + cNorm[iD]) * 0.14;
        const ny = cNorm[i0 + 1] * 0.44 + (cNorm[iL + 1] + cNorm[iR + 1] + cNorm[iU + 1] + cNorm[iD + 1]) * 0.14;
        const nz = cNorm[i0 + 2] * 0.44 + (cNorm[iL + 2] + cNorm[iR + 2] + cNorm[iU + 2] + cNorm[iD + 2]) * 0.14;
        const len = Math.hypot(nx, ny, nz) || 1;
        cNormSmooth[i0] = nx / len;
        cNormSmooth[i0 + 1] = ny / len;
        cNormSmooth[i0 + 2] = nz / len;
      }
    }
    const cIdx = [];
    for (let r = 0; r < CRATER_N - 1; r++) {
      for (let c = 0; c < CRATER_N - 1; c++) {
        const a = r * CRATER_N + c;
        cIdx.push(a, a + CRATER_N, a + 1, a + 1, a + CRATER_N, a + CRATER_N + 1);
      }
    }
    const craterGeo = new T.BufferGeometry();
    craterGeo.setAttribute('position', new T.BufferAttribute(craterPosArr, 3));
    craterGeo.setAttribute('normal', new T.BufferAttribute(cNormSmooth, 3));
    craterGeo.setAttribute('uv', new T.BufferAttribute(cUv, 2));
    craterGeo.setAttribute('aTrailDist', new T.BufferAttribute(cTrail, 1));
    craterGeo.setAttribute('aConcavity', new T.BufferAttribute(cConcav, 1));
    craterGeo.setIndex(cIdx);
    craterGeo.computeBoundingSphere();
    disposables.push(craterGeo);
    const craterMat = createTerrainMaterial(innerLevel, innerTex, { isNear: false, clipNear: true });
    craterMat.polygonOffset = true;
    craterMat.polygonOffsetFactor = -0.5;
    craterMat.polygonOffsetUnits = -1.0;
    const craterMesh = new T.Mesh(craterGeo, craterMat);
    craterMesh.name = 'summit-crater-detail-ring';
    craterMesh.receiveShadow = true;
    craterMesh.frustumCulled = true;
    group.add(craterMesh);
  }

  // Skill v13.0 Dynamic Radial-Warped Near-Field Detail Patch (81x81 covering +-225m = 450m x 450m!)
  // Gives ~2.2m crisp footing right under boots AND 4-10m real LiDAR fidelity across entire midground ridges (eliminates flat-cut 54m polygon hill crests!)
  const PATCH_N = 81;
  const PATCH_HALF = 225.0;
  const patchAxisOffsets = new Float32Array(PATCH_N);
  for (let i = 0; i < PATCH_N; i++) {
    const s = (i / (PATCH_N - 1)) * 2.0 - 1.0; // [-1..1]
    patchAxisOffsets[i] = s * (88.0 + 137.0 * s * s);
  }
  const patchPos = new Float32Array(PATCH_N * PATCH_N * 3);
  const patchNorm = new Float32Array(PATCH_N * PATCH_N * 3);
  const patchNormRaw = new Float32Array(PATCH_N * PATCH_N * 3);
  const patchUv = new Float32Array(PATCH_N * PATCH_N * 2);
  const patchTrail = new Float32Array(PATCH_N * PATCH_N);
  const patchConcav = new Float32Array(PATCH_N * PATCH_N);
  const patchIdx = [];
  for (let r = 0; r < PATCH_N - 1; r++) {
    for (let c = 0; c < PATCH_N - 1; c++) {
      const a = r * PATCH_N + c;
      patchIdx.push(a, a + PATCH_N, a + 1, a + 1, a + PATCH_N, a + PATCH_N + 1);
    }
  }
  const patchGeo = new T.BufferGeometry();
  patchGeo.setAttribute('position', new T.BufferAttribute(patchPos, 3));
  patchGeo.setAttribute('normal', new T.BufferAttribute(patchNorm, 3));
  patchGeo.setAttribute('uv', new T.BufferAttribute(patchUv, 2));
  patchGeo.setAttribute('aTrailDist', new T.BufferAttribute(patchTrail, 1));
  patchGeo.setAttribute('aConcavity', new T.BufferAttribute(patchConcav, 1));
  patchGeo.setIndex(patchIdx);
  disposables.push(patchGeo);

  const patchMat = createTerrainMaterial(innerLevel, innerTex, { isNear: true, clipNear: false });
  const patchMesh = new T.Mesh(patchGeo, patchMat);
  patchMesh.name = 'near-field-footing-patch';
  patchMesh.receiveShadow = true;
  patchMesh.frustumCulled = false;
  group.add(patchMesh);

  scene.add(group);

  function sampleInnerMeshY(x, z) {
    // Sample craterPosArr across its FULL blended span (-716..+716m) so there is ZERO discontinuity at ±600m!
    if (craterPosArr && Math.abs(x) <= CRATER_HALF - 4 && Math.abs(z) <= CRATER_HALF - 4) {
      return sampleGridPlaneY(craterPosArr, -CRATER_HALF, -CRATER_HALF, CRATER_STEP, CRATER_STEP, CRATER_N, CRATER_N, x, z);
    }
    return sampleGridPlaneY(innerPosArr, innerLevel.minX, innerLevel.minZ, innerDx, innerDz, innerMeshCols, innerMeshRows, x, z);
  }

  function renderGroundAt(x, z) {
    const exactY = survey.sample(x, z);
    if (!Number.isFinite(exactY)) return NaN;
    const curved = exactY - roundEarthDrop(x, z);
    if (x >= innerLevel.minX && x <= innerLevel.maxX && z >= innerLevel.minZ && z <= innerLevel.maxZ) {
      const innerY = sampleInnerMeshY(x, z);
      if (Number.isFinite(innerY)) return Math.min(curved, innerY);
    }
    return curved;
  }

  let lastPatchCx = NaN;
  let lastPatchCz = NaN;

  function updateNearPatch(px, pz) {
    // Only rebuild when player moves > 16 m from current patch center AND inside inner DEM bounds
    const inInner =
      px > innerLevel.minX + PATCH_HALF + 20 &&
      px < innerLevel.maxX - PATCH_HALF - 20 &&
      pz > innerLevel.minZ + PATCH_HALF + 20 &&
      pz < innerLevel.maxZ - PATCH_HALF - 20;
    if (!inInner) {
      patchMesh.visible = false;
      nearPatchBounds.value.set(1e9, 1e9, -1e9, -1e9);
      return;
    }
    patchMesh.visible = true;
    const snapX = Math.round(px / 8) * 8;
    const snapZ = Math.round(pz / 8) * 8;
    if (Math.abs(snapX - lastPatchCx) < 16 && Math.abs(snapZ - lastPatchCz) < 16) return;
    lastPatchCx = snapX;
    lastPatchCz = snapZ;

    const spanX = innerLevel.maxX - innerLevel.minX;
    const spanZ = innerLevel.maxZ - innerLevel.minZ;
    const blendStart = 178.0; // begin smooth C1 blend to innerMesh triangle plane
    const blendSpan = 24.0;   // 100% coplanar with innerMesh across [202m..225m] collar
    for (let r = 0; r < PATCH_N; r++) {
      const z = snapZ + patchAxisOffsets[r];
      const isBorderR = r === 0 || r === PATCH_N - 1;
      for (let c = 0; c < PATCH_N; c++) {
        const x = snapX + patchAxisOffsets[c];
        const isBorder = isBorderR || c === 0 || c === PATCH_N - 1;
        const idx = r * PATCH_N + c;
        const rawY = survey.sample(x, z) - roundEarthDrop(x, z);
        const rimDist = Math.max(Math.abs(x - snapX), Math.abs(z - snapZ));
        let y = Number.isFinite(rawY) ? rawY : innerLevel.minY;
        if (rimDist > blendStart) {
          const rimT = smooth01((rimDist - blendStart) / blendSpan);
          const innerY = sampleInnerMeshY(x, z);
          y = y + (innerY - y) * rimT;
        }
        if (isBorder) y -= 0.18;
        const nStep = Math.max(2.5, rimDist * 0.032);
        const n = survey.normalAt(x, z, nStep);
        patchPos[idx * 3] = x;
        patchPos[idx * 3 + 1] = y;
        patchPos[idx * 3 + 2] = z;
        patchNormRaw[idx * 3] = n[0];
        patchNormRaw[idx * 3 + 1] = n[1];
        patchNormRaw[idx * 3 + 2] = n[2];
        patchUv[idx * 2] = (x - innerLevel.minX) / spanX;
        patchUv[idx * 2 + 1] = 1 - (z - innerLevel.minZ) / spanZ;
        patchTrail[idx] = trailDistAt(x, z);
        patchConcav[idx] = concavityAt(x, z);
      }
    }
    // 1-pass Laplacian vertex normal smoothing across nearPatch interior (eliminates steep DEM triangulation creases!)
    patchNorm.set(patchNormRaw);
    for (let r = 1; r < PATCH_N - 1; r++) {
      for (let c = 1; c < PATCH_N - 1; c++) {
        const i0 = (r * PATCH_N + c) * 3;
        const iL = (r * PATCH_N + c - 1) * 3;
        const iR = (r * PATCH_N + c + 1) * 3;
        const iU = ((r - 1) * PATCH_N + c) * 3;
        const iD = ((r + 1) * PATCH_N + c) * 3;
        const nx = patchNormRaw[i0] * 0.48 + (patchNormRaw[iL] + patchNormRaw[iR] + patchNormRaw[iU] + patchNormRaw[iD]) * 0.13;
        const ny = patchNormRaw[i0 + 1] * 0.48 + (patchNormRaw[iL + 1] + patchNormRaw[iR + 1] + patchNormRaw[iU + 1] + patchNormRaw[iD + 1]) * 0.13;
        const nz = patchNormRaw[i0 + 2] * 0.48 + (patchNormRaw[iL + 2] + patchNormRaw[iR + 2] + patchNormRaw[iU + 2] + patchNormRaw[iD + 2]) * 0.13;
        const len = Math.hypot(nx, ny, nz) || 1;
        patchNorm[i0] = nx / len;
        patchNorm[i0 + 1] = ny / len;
        patchNorm[i0 + 2] = nz / len;
      }
    }
    patchGeo.attributes.position.needsUpdate = true;
    patchGeo.attributes.normal.needsUpdate = true;
    patchGeo.attributes.uv.needsUpdate = true;
    patchGeo.attributes.aTrailDist.needsUpdate = true;
    patchGeo.attributes.aConcavity.needsUpdate = true;
    patchGeo.computeBoundingSphere();

    // Clip innerMesh strictly inside ±208m where patchMesh is already 100% coplanar with innerMesh (0.000m seam!)
    nearPatchBounds.value.set(snapX - 208, snapZ - 208, snapX + 208, snapZ + 208);
  }

  function surfaceAt(x, z) {
    const y = survey.sample(x, z);
    const n = survey.normalAt(x, z, 2.5);
    if (!Number.isFinite(y)) return { id: 'rock', friction: 0.85, snow: false };
    const slopeFlat = n[1];
    if (y >= (biome.snowLineM ?? 2980) - 220 && slopeFlat > 0.56) {
      return { id: 'snow', friction: 0.78, snow: true };
    }
    if (y < (biome.treeLineM ?? 2420) && slopeFlat > 0.65) {
      return { id: 'forest', friction: 0.96, snow: false };
    }
    return { id: biome.volcanicMode > 0.5 ? 'scoria' : 'rock', friction: 0.86, snow: false };
  }

  function setSkiSnowBoost(v) {
    sharedBiomeUniforms.uSkiSnowBoost.value = clamp(Number(v) || 0, 0, 1);
  }

  return {
    group,
    updateNearPatch,
    surfaceAt,
    renderGroundAt,
    sampleInnerMeshY,
    setSkiSnowBoost,
    dispose() {
      scene.remove(group);
      for (const d of disposables) d.dispose?.();
    },
  };
}
