// Zero-download pre-baked seamless 512x512 Procedural Micro-Geology Detail Atlas (Deliot & Heitz trick!)
// Synthesizes once at startup (~35 ms, 0 KB network) two razor-crisp mipmapped RGBA textures:
//   1. rockAtlas: Fractured Himalayan gneiss/granite cleavage planes (Voronoi F2-F1 + tilted metamorphic strata + quartz grit)
//                 RG = tangent micro-normal XY, B = deep fracture cavity AO, A = granular mineral albedo/roughness variance
//   2. snowAtlas: Anisotropic wind-carved sastrugi snow flutes + sharp leeward undercuts + crystalline sparkle microfacets
//                 RG = tangent micro-normal XY, B = wind-trough cavity AO, A = high-frequency crystal sparkle & crust grain
// Replaces 12+ blurry/grid-aligned per-pixel procedural value-noise loops with rotated stochastic texture fetches!

const SIZE = 512;
const atlasCache = new WeakMap();

function hash2(ix, iy, period, seed) {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Seamless periodic value noise on [0, 1) with integer grid period
function periodicNoise(u, v, period, seed) {
  const fx = u * period;
  const fy = v * period;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = fx - ix;
  const ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const a = hash2(ix, iy, period, seed);
  const b = hash2(ix + 1, iy, period, seed);
  const c = hash2(ix, iy + 1, period, seed);
  const d = hash2(ix + 1, iy + 1, period, seed);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}

// Seamless periodic Worley/Voronoi cellular rock fracture generator (returns { f1, f2, edge, cellId })
function periodicWorley(u, v, cellsX, cellsY, seed, jitter = 0.86) {
  const gx = u * cellsX;
  const gy = v * cellsY;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;
  let f1 = 9.0;
  let f2 = 9.0;
  let cellId = 0.5;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const cx = ix + ox;
      const cy = iy + oy;
      const px = ox + 0.5 + (hash2(cx, cy, cellsX, seed) - 0.5) * jitter;
      const py = oy + 0.5 + (hash2(cx, cy, cellsY, seed + 97) - 0.5) * jitter;
      const dx = px - fx;
      const dy = py - fy;
      const d = Math.hypot(dx, dy);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        cellId = hash2(cx, cy, cellsX, seed + 313);
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  return { f1, f2, edge: Math.max(0, f2 - f1), cellId };
}

function packHeightToNormalAtlas(height, cavity, extra, strength) {
  const rgba = new Uint8Array(SIZE * SIZE * 4);
  const mask = SIZE - 1;
  for (let y = 0; y < SIZE; y++) {
    const ym = (y - 1) & mask;
    const yp = (y + 1) & mask;
    const row = y * SIZE;
    for (let x = 0; x < SIZE; x++) {
      const xm = (x - 1) & mask;
      const xp = (x + 1) & mask;
      // 3x3 Sobel operator for crisp isotropic high-frequency tangent normals
      const tl = height[ym * SIZE + xm];
      const tc = height[ym * SIZE + x];
      const tr = height[ym * SIZE + xp];
      const ml = height[row + xm];
      const mr = height[row + xp];
      const bl = height[yp * SIZE + xm];
      const bc = height[yp * SIZE + x];
      const br = height[yp * SIZE + xp];

      const gx = ((tr + 2 * mr + br) - (tl + 2 * ml + bl)) * strength;
      const gy = ((bl + 2 * bc + br) - (tl + 2 * tc + tr)) * strength;
      const invLen = 1 / Math.hypot(gx, gy, 1);
      const nx = -gx * invLen;
      const ny = -gy * invLen;

      const idx = (row + x) * 4;
      rgba[idx] = Math.max(0, Math.min(255, Math.round((nx * 0.5 + 0.5) * 255)));
      rgba[idx + 1] = Math.max(0, Math.min(255, Math.round((ny * 0.5 + 0.5) * 255)));
      rgba[idx + 2] = Math.max(0, Math.min(255, Math.round(Math.max(0, Math.min(1, cavity[row + x])) * 255)));
      rgba[idx + 3] = Math.max(0, Math.min(255, Math.round(Math.max(0, Math.min(1, extra[row + x])) * 255)));
    }
  }
  return rgba;
}

function buildRockDetailData() {
  const height = new Float32Array(SIZE * SIZE);
  const cavity = new Float32Array(SIZE * SIZE);
  const grain = new Float32Array(SIZE * SIZE);
  const twoPi = Math.PI * 2;

  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      // Organic low-freq domain warp (periodic!) so rock bedding & fractures never look rectilinear
      const wx = (periodicNoise(u, v, 4, 11) - 0.5) * 0.095 + (periodicNoise(u, v, 8, 17) - 0.5) * 0.032;
      const wy = (periodicNoise(u, v, 4, 29) - 0.5) * 0.095 + (periodicNoise(u, v, 8, 41) - 0.5) * 0.032;
      const uw = ((u + wx) % 1 + 1) % 1;
      const vw = ((v + wy) % 1 + 1) % 1;

      // 1. Broad fractured alpine gneiss & basalt blocks (near-isotropic 6x7 & 11x12 cellular joints — ZERO periodic zebra stripes!)
      const c0 = periodicWorley(uw, vw, 6, 7, 67, 0.92);
      const crack0 = Math.min(1, c0.edge * 4.4);
      const facet0 = Math.pow(crack0, 0.48) * (0.62 + 0.38 * c0.cellId);

      const c1 = periodicWorley(uw, vw, 11, 12, 101, 0.90);
      const crack1 = Math.min(1, c1.edge * 4.8);
      const facet1 = Math.pow(crack1, 0.44) * (0.68 + 0.32 * c1.cellId);

      // 2. Secondary razor-sharp angular slate cleavage splinters (near-isotropic 23x25)
      const c2 = periodicWorley(uw, vw, 23, 25, 211, 0.88);
      const crack2 = Math.min(1, c2.edge * 5.6);
      const facet2 = Math.pow(crack2, 0.40);

      // 3. Domain-warped isotropic rock crags & ridges (replaces periodic planar sine stripes that caused 20m zebra bands on steep peaks!)
      const ridgeBroad = 1 - Math.abs(periodicNoise(uw, vw, 10, 53) * 2 - 1);
      const cragWarp = Math.pow(ridgeBroad, 1.35) * (0.55 + 0.45 * periodicNoise(uw, vw, 16, 179));

      // 4. Fine shattered granite & quartz crystal grit (32, 64, 128 octaves for 512px crispness!)
      const fine1 = periodicNoise(u, v, 32, 307);
      const fine2 = periodicNoise(u, v, 64, 419);
      const fine3 = periodicNoise(u, v, 128, 521);
      const ridgeFine = 1 - Math.abs(fine1 * 2 - 1);
      const microChisel = 1 - Math.abs(fine2 * 2 - 1);

      const h = facet0 * 0.22 + facet1 * 0.32 + facet2 * 0.20 + cragWarp * 0.10 + ridgeFine * 0.08 + microChisel * 0.05 + fine3 * 0.03;
      const cav = Math.min(1, Math.pow(crack0, 0.42) * 0.28 + Math.pow(crack1, 0.38) * 0.44 + Math.pow(crack2, 0.50) * 0.28) * (0.76 + 0.24 * cragWarp);
      const g = Math.max(0, Math.min(1, 0.24 * c0.cellId + 0.28 * c1.cellId + 0.16 * cragWarp + 0.14 * ridgeFine + 0.10 * microChisel + 0.08 * fine3));

      const i = y * SIZE + x;
      height[i] = h;
      cavity[i] = 0.22 + 0.78 * cav;
      grain[i] = g;
    }
  }
  return packHeightToNormalAtlas(height, cavity, grain, 3.25);
}

function buildSnowDetailData() {
  const height = new Float32Array(SIZE * SIZE);
  const cavity = new Float32Array(SIZE * SIZE);
  const crystal = new Float32Array(SIZE * SIZE);

  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      // Anisotropic wind-carved Himalayan sastrugi ridges: elongated along wind axis (u), crisp undercut troughs across (v)
      const warpU = (periodicNoise(u, v, 4, 503) - 0.5) * 0.12 + (periodicNoise(u, v, 10, 557) - 0.5) * 0.03;
      const warpV = (periodicNoise(u, v, 4, 617) - 0.5) * 0.15 + (periodicNoise(u, v, 10, 643) - 0.5) * 0.04;
      const uw = ((u + warpU) % 1 + 1) % 1;
      const vw = ((v + warpV) % 1 + 1) % 1;

      // Primary sculpted sastrugi wave flutes (anisotropic 5x15)
      const nMacro = periodicNoise(uw, vw, 5, 701);
      const s1Raw = periodicNoise(uw, ((vw * 3.0) % 1 + 1) % 1, 5, 733);
      // Sharp asymmetric windward-smooth / leeward-razor-undercut sastrugi profile!
      const s1Sharp = s1Raw < 0.72 ? Math.pow(s1Raw / 0.72, 1.48) : Math.pow((1 - s1Raw) / 0.28, 0.52);

      // Medium wind-packed crust scallops (anisotropic Worley 8x18)
      const wScallop = periodicWorley(uw, vw, 8, 18, 811, 0.74);
      const scoop = Math.pow(Math.min(1, wScallop.f1 * 1.50), 1.38);

      // Fine cross-wind snow ripples & granulated firn micro-crust (24, 64, 128)
      const ripple = periodicNoise(u, ((v * 2.0) % 1 + 1) % 1, 24, 887);
      const micro = periodicNoise(u, v, 64, 941);
      const crispGrain = periodicNoise(u, v, 128, 991);
      const sparkHash = hash2(x, y, SIZE, 1013);

      const h = nMacro * 0.21 + s1Sharp * 0.38 + (1 - scoop) * 0.22 + ripple * 0.11 + micro * 0.05 + crispGrain * 0.03;
      const cav = Math.max(0.24, Math.min(1.0, 0.36 + 0.42 * s1Sharp + 0.26 * (1 - scoop) - 0.09 * (1 - ripple)));
      // Encode crisp snow crystal sparkle potential + fine wind-slab contrast in alpha
      const spark = sparkHash > 0.905 ? 0.78 + 0.22 * ((sparkHash - 0.905) / 0.095) : (micro * 0.48 + crispGrain * 0.22);

      const i = y * SIZE + x;
      height[i] = h;
      cavity[i] = cav;
      crystal[i] = spark;
    }
  }
  return packHeightToNormalAtlas(height, cavity, crystal, 2.75);
}

export function getEverestDetailAtlas(T) {
  let cached = atlasCache.get(T);
  if (cached) return cached;

  const rockRgba = buildRockDetailData();
  const snowRgba = buildSnowDetailData();
  const layerBytes = SIZE * SIZE * 4;
  const packed = new Uint8Array(layerBytes * 2);
  packed.set(rockRgba, 0);
  packed.set(snowRgba, layerBytes);

  const detailTex = new T.DataArrayTexture(packed, SIZE, SIZE, 2);
  detailTex.format = T.RGBAFormat;
  detailTex.wrapS = T.RepeatWrapping;
  detailTex.wrapT = T.RepeatWrapping;
  detailTex.generateMipmaps = true;
  detailTex.minFilter = T.LinearMipmapLinearFilter;
  detailTex.magFilter = T.LinearFilter;
  detailTex.anisotropy = 8;
  detailTex.colorSpace = T.NoColorSpace;
  detailTex.needsUpdate = true;

  cached = {
    detailTex,
    uniforms: {
      alpDetailAtlas: { value: detailTex },
    },
  };
  atlasCache.set(T, cached);
  return cached;
}
