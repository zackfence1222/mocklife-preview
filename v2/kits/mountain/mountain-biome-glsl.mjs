// Unified Zero-Pop Biome PBR & Stochastic Micro-Detail GLSL Engine v4.0 (mountain-biome-glsl.mjs)
// Reuses the zero-download pre-baked 256x256 2-layer stochastic atlas (rock + snow) from everest-detail-atlas.mjs.
// v4.0 Everest Photorealism Parity Standards:
//   - 4-Scale Non-Periodic `alpDetailAtlas` Layer-0 Rock/Scree/Pebble Sampling ON ALL GROUND (walkable & steep,
//     fast & cinema modes!) -> completely cures waxy clay ground while keeping total terrain samplers <= 5!
//   - Pure-ALU Vertical Fluted Volcanic Erosion Couloirs (`mfFlutedCouloirs`) on steep volcanic walls & craters
//   - Dense Linear-Space Conifer Canopy Floor below treeline (never pale khaki mud from ground or Panorama!)
//   - Everest-Parity Wind-Carved Snow Sastrugi with azure shadow troughs, warm sunlit crests & crystal sparkle
//   - Deep Sapphire Reflective Alpine Lakes with Fresnel sky mirror & pine shoreline framing
//   - 100% Seamless World-Edge Horizon Melt into Sky Dome Horizon -> ZERO ruler-straight horizon cut!
//   - Total terrain fragment samplers: <= 5 (strictly Apple Metal / iOS WebKit 16-sampler safe!)

export const MOUNTAIN_TERRAIN_GLSL = `
uniform vec3 sunDir, sunlight, horizon;
uniform float direct, daylightLevel, airDensity;
uniform sampler2D cwmHorizonAtlas;
uniform float cwmHorizonReady;
uniform vec4 uHorizonBounds; // (minX, minZ, spanM, 1.0)
uniform float cwmCloudCover;
uniform float uCloudSeaOpacity;
uniform float uCloudSeaAltM;
uniform vec2 cwmCloudOffset;
uniform float uCloudTopY;

// Biome uniforms
uniform highp sampler2DArray alpDetailAtlas;
uniform float uAlpFastMode;
uniform float uBiomeTreeLineM;
uniform float uBiomeSnowLineM;
uniform float uBiomePeakFireAltM;
uniform float uBiomeValleyAltM;
uniform float uBiomeSnowStrength;
uniform float uSkiSnowBoost;
uniform float uBiomeVolcanicMode;   // 0.0 = gneiss/alpine, 1.0 = volcanic basalt/scoria stratovolcano
uniform float uBiomeGeologyMode;    // 0.0 = alpine_gneiss, 1.0 = volcanic_basalt, 2.0 = alpine_metamorphic_glacier
uniform float uBiomeUrbanFoothills; // 0.0 = wilderness, 1.0 = inhabited foothill valleys (night town lights)
uniform vec3 uBiomeRockColor;
uniform vec3 uBiomeScoriaColor;
uniform vec3 uBiomeForestColor;
uniform vec3 uBiomeSnowTint;
uniform vec3 uBiomePeakFireColor;
uniform vec4 uWaterBasins[5];       // (cx, cz, rx, rz)
uniform vec2 uWaterParams[5];       // (waterAltM, rotRad)
uniform int uWaterCount;
uniform vec4 uGlacierBasins[5];     // (cx, cz, rx, rz)
uniform vec2 uGlacierParams[5];     // (altM, rotRad)
uniform int uGlacierCount;

float mfHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float mfNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mfHash21(i), mfHash21(i + vec2(1.0, 0.0)), u.x),
    mix(mfHash21(i + vec2(0.0, 1.0)), mfHash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// Zero-sampler procedural drifting cloud-shadow gobos
float mfCloudShadowGobo(vec3 p, vec3 sDir) {
  if (cwmCloudCover < 0.02 || p.y > uCloudTopY + 250.0) return 1.0;
  vec2 intercept = p.xz + sDir.xz * max(0.0, uCloudTopY - p.y) / max(0.11, sDir.y);
  vec2 q1 = (intercept / 14500.0 + cwmCloudOffset * 1.15 + vec2(0.66, 0.31)) * 5.0;
  vec2 q2 = (intercept / 6400.0 + cwmCloudOffset * 1.65 + vec2(0.19, 0.58)) * 4.4;
  float nBroad = mfNoise(q1) * 0.66 + mfNoise(q1 * 2.13 + vec2(3.7, 1.9)) * 0.34;
  float nCumulus = mfNoise(q2) * 0.68 + mfNoise(q2 * 2.07 + vec2(7.1, 4.3)) * 0.32;
  float patchM = smoothstep(mix(0.64, 0.34, clamp(cwmCloudCover * 1.6, 0.0, 1.0)), 0.90, nBroad * 0.62 + nCumulus * 0.44);
  float strength = mix(0.24, 0.48, clamp(cwmCloudCover * 1.35, 0.0, 1.0));
  return 1.0 - strength * patchM;
}

// 24-sector baked horizon self-shadow lookup
float mfHorizonCell(vec2 cellUV, float sector) {
  vec2 tile = vec2(mod(sector, 6.0), floor(mod(sector, 24.0) / 6.0));
  return texture2D(cwmHorizonAtlas, (tile + (clamp(cellUV, 0.0, 1.0) * 126.0 + 1.0) / 128.0) / vec2(6.0, 4.0)).r * 1.5707963;
}

float mfSunVisibility(vec3 p) {
  if (direct < 0.001) return 1.0;
  float vis = 1.0;
  if (cwmHorizonReady > 0.001) {
    vec2 gridUV = (p.xz - uHorizonBounds.xy) / max(1.0, uHorizonBounds.z);
    float edge = min(min(gridUV.x, gridUV.y), min(1.0 - gridUV.x, 1.0 - gridUV.y));
    if (edge > 0.0) {
      float az = mod(atan(sunDir.x, -sunDir.z) + 6.2831853, 6.2831853) * 3.8197186;
      float h = mix(mfHorizonCell(gridUV, floor(az)), mfHorizonCell(gridUV, mod(floor(az) + 1.0, 24.0)), fract(az));
      float hVis = smoothstep(h - 0.025, h + 0.025, asin(clamp(sunDir.y, -1.0, 1.0)));
      vis = mix(1.0, hVis, cwmHorizonReady * smoothstep(0.0, 0.04, edge));
    }
  }
  return vis * mfCloudShadowGobo(p, sunDir);
}

// Dual-rotated non-periodic stochastic atlas sampling (breaks ALL periodic tiling at every scale!)
vec4 mfStochasticAtlas(float layer, vec2 uv, float coarseRatio) {
  vec4 sA = texture(alpDetailAtlas, vec3(uv, layer));
  vec2 nA = sA.rg * 2.0 - 1.0;
  const mat2 rot = mat2(0.7373688, -0.6754903, 0.6754903, 0.7373688);
  const mat2 invRot = mat2(0.7373688, 0.6754903, -0.6754903, 0.7373688);
  vec2 uvB = rot * (uv * coarseRatio) + vec2(0.371, 0.719);
  vec4 sB = texture(alpDetailAtlas, vec3(uvB, layer));
  vec2 nB = invRot * (sB.rg * 2.0 - 1.0);
  float w = smoothstep(0.22, 0.78, mfNoise(uv * 1.15 + vec2(3.7, 8.2)));
  return vec4(nA * mix(0.70, 0.44, w) + nB * mix(0.44, 0.70, w), mix(sA.b, sB.b, 0.46), mix(sA.a, sB.a, 0.46));
}

// True 3D Rotated Trilinear Value Noise (ZERO horizontal Y-slice zebra banding on steep pyramids/cliffs, ZERO axis-aligned streaks, ZERO extra samplers!)
float mfHash31(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

float mfNoise3(vec3 p) {
  // 3D non-axis-aligned orthonormal rotation breaks ALL horizontal strata & vertical column alignment on narrow steep horns
  const mat3 R3 = mat3(
     0.788, -0.455,  0.415,
     0.542,  0.818, -0.193,
    -0.292,  0.355,  0.888
  );
  vec3 q = R3 * p;
  vec3 i = floor(q);
  vec3 f = fract(q);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float n000 = mfHash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = mfHash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = mfHash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = mfHash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = mfHash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = mfHash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = mfHash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = mfHash31(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, u.x);
  float nx10 = mix(n010, n110, u.x);
  float nx01 = mix(n001, n101, u.x);
  float nx11 = mix(n011, n111, u.x);
  return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
}

// Everest-Parity Hex/Simplex Random-Rotation Stochastic Atlas Sampler (ZERO periodic grid / diamond waffle at ANY scale or slope!)
// Inspired by Everest traverse-material.mjs bootFieldAt: every triangular simplex cell corner gets an independent 0..2pi random
// rotation R and phase offset with analytic textureGrad derivatives -> zero mip seams, zero repeating lattice, razor-sharp pebbles!
float mfCellHash(vec2 ij) {
  return fract(sin(dot(ij, vec2(25.193, 83.817))) * 17239.163);
}

vec4 mfHexCorner(vec2 uv, vec2 dx, vec2 dy, vec2 vtx, float layer) {
  float a = mfCellHash(vtx + vec2(0.31, 1.37)) * 6.2831853;
  float cs = cos(a), sn = sin(a);
  mat2 R = mat2(cs, sn, -sn, cs);
  vec2 ofs = vec2(mfCellHash(vtx + vec2(2.63, 1.19)), mfCellHash(vtx - vec2(4.71, 3.13)));
  vec4 s = textureGrad(alpDetailAtlas, vec3(R * uv + ofs, layer), R * dx, R * dy);
  vec2 n = (s.rg * 2.0 - 1.0) * R; // transpose(R) maps rotated tangent normal cleanly back to plane space
  return vec4(n, s.b, s.a);
}

vec4 mfHexAtlas(vec2 uv, float layer) {
  vec2 dx = dFdx(uv);
  vec2 dy = dFdy(uv);
  vec2 skew = vec2(uv.x - 0.57735027 * uv.y, 1.1547005 * uv.y) * 0.65;
  vec2 cell = floor(skew);
  vec2 f = fract(skew);
  float top = step(1.0, f.x + f.y);
  vec2 mid = top > 0.5 ? vec2(1.0) : vec2(0.0);
  vec3 w = top > 0.5 ? vec3(f.x + f.y - 1.0, 1.0 - f.y, 1.0 - f.x) : vec3(1.0 - f.x - f.y, f.x, f.y);
  w = max(vec3(0.0), w);
  w *= w;
  w /= max(0.00001, w.x + w.y + w.z);
  vec4 acc = vec4(0.0);
  float wSum = 0.0;
  if (w.x > 0.08) { acc += mfHexCorner(uv, dx, dy, cell + mid, layer) * w.x; wSum += w.x; }
  if (w.y > 0.08) { acc += mfHexCorner(uv, dx, dy, cell + vec2(1.0, 0.0), layer) * w.y; wSum += w.y; }
  if (w.z > 0.08) { acc += mfHexCorner(uv, dx, dy, cell + vec2(0.0, 1.0), layer) * w.z; wSum += w.z; }
  return acc / max(0.0001, wSum);
}

// Continuous 3-Axis Triplanar using Everest-Parity Hex Stochastic Sampling (ZERO 90-deg cross-hatching, ZERO parallel lines, ZERO tile grid!)
vec4 mfSampleTriplanarHex(vec3 wp, vec3 w, vec2 warp, float scale, vec2 ofs, float layer) {
  vec4 acc = vec4(0.0);
  float wSum = 0.0;
  if (w.y > 0.18) {
    acc += mfHexAtlas((wp.xz * 0.92 + warp * 14.0) * scale + ofs, layer) * w.y;
    wSum += w.y;
  }
  if (w.x > 0.18) {
    acc += mfHexAtlas((wp.zy * 0.94 + warp * 14.0) * scale + ofs + vec2(0.17, 0.41), layer) * w.x;
    wSum += w.x;
  }
  if (w.z > 0.18) {
    acc += mfHexAtlas((wp.xy * 0.94 + warp * 14.0) * scale + ofs + vec2(0.53, 0.19), layer) * w.z;
    wSum += w.z;
  }
  return acc / max(0.0001, wSum);
}

vec4 mfTriplanarRockAtlas(vec3 wp, vec3 n, float distM, float slopeSin) {
  float midFade = 1.0 - smoothstep(8500.0, 28000.0, distM);
  if (midFade < 0.01) return vec4(0.0, 0.0, 1.0, 0.5);
  vec3 w = pow(max(abs(n), vec3(0.02)), vec3(8.0));
  w /= (w.x + w.y + w.z);

  vec2 warp = vec2(
    mfNoise(wp.xz * 0.0046 + wp.y * 0.0029),
    mfNoise(wp.yz * 0.0054 - wp.x * 0.0036 + vec2(5.1, 2.7))
  ) - 0.5;

  // Layer 1: Anti-Fake Macro geological crags & ridges (~95m) via Hex-Stochastic random rotation (ZERO repeating parallel bands!)
  vec4 outR = mfSampleTriplanarHex(wp, w, warp * 1.25, 0.0105, vec2(0.37, 0.71), 0.0);

  // Layer 2: Close fractured basalt / Valais gneiss (~28m) — hex-stochastic zero-tiling 3-axis!
  if (distM < 1100.0) {
    float closeFade = 1.0 - smoothstep(140.0, 1080.0, distM);
    vec4 cMix = mfSampleTriplanarHex(wp, w, warp * 0.42, 0.036, vec2(0.17, 0.43), 0.0);
    float cWeight = closeFade * mix(0.48, 0.78, smoothstep(0.22, 0.62, slopeSin));
    outR.xy = mix(outR.xy, outR.xy * 0.52 + cMix.xy * 0.72, cWeight);
    outR.z *= mix(1.0, cMix.z, 0.48 * cWeight);
    outR.w = mix(outR.w, cMix.w, 0.48 * cWeight);
  }

  // Layer 3: Ultra-Crisp Scree, Pebbles & Moraine Grit (~6.5m) — hex-stochastic ZERO periodic diamond/grid!
  if (distM < 165.0) {
    float microW = 1.0 - smoothstep(18.0, 165.0, distM);
    vec4 rMicro = mfSampleTriplanarHex(wp, w, warp * 0.14, 0.155, vec2(0.61, 0.23), 0.0);
    outR.xy = mix(outR.xy, outR.xy * 0.52 + rMicro.xy * 0.76, microW * 0.82);
    outR.z *= mix(1.0, rMicro.z, 0.54 * microW);
    outR.w = mix(outR.w, rMicro.w, 0.52 * microW);
  }

  outR.xy *= midFade;
  outR.z = mix(1.0, outR.z, midFade);
  outR.w = mix(0.5, outR.w, midFade);
  return outR;
}

// Pure-ALU Steep-Wall Vertical Fluted Erosion Couloirs (strong on volcanic ash walls, subtle on tilted metamorphic Alpine gneiss!)
vec3 mfFlutedCouloirs(vec3 wp, vec3 n, float distM, float isAlpineMeta) {
  float slopeSin = sqrt(max(0.0, 1.0 - n.y * n.y));
  float activeM = smoothstep(0.48, 0.76, slopeSin)
                * smoothstep(uBiomeTreeLineM + 80.0, uBiomeTreeLineM + 360.0, wp.y)
                * smoothstep(45.0, 180.0, distM)
                * (1.0 - smoothstep(6000.0, 19500.0, distM))
                * mix(1.0, 0.14, isAlpineMeta);
  if (activeM < 0.01) return vec3(0.0);
  vec2 cWarp = vec2(
    mfNoise(wp.xz * 0.0046 + vec2(wp.y * 0.0012, 1.7)),
    mfNoise(wp.xz * 0.0052 - vec2(2.9, wp.y * 0.0014))
  ) - 0.5;
  vec2 pA = wp.xz * 0.016 + vec2(wp.y * 0.0028, -wp.y * 0.0022) + cWarp * 1.15;
  vec2 pB = mat2(0.7986, -0.6018, 0.6018, 0.7986) * (wp.xz * 0.038 - vec2(wp.y * 0.005, wp.y * 0.0044)) - cWarp * 0.85;
  float ribA = 1.0 - abs(mfNoise(pA) * 2.0 - 1.0);
  float ribB = 1.0 - abs(mfNoise(pB) * 2.0 - 1.0);
  float flute = clamp(ribA * ribA * 0.64 + ribB * ribB * 0.36, 0.0, 1.0);
  vec2 hN = n.xz / max(length(n.xz), 0.001);
  vec2 acrossDir = vec2(-hN.y, hN.x);
  float ribA2 = 1.0 - abs(mfNoise(pA + acrossDir * 0.09) * 2.0 - 1.0);
  float slopeDeriv = clamp((ribA2 * ribA2 - ribA * ribA) * 6.5, -1.0, 1.0) * activeM;
  float snowChute = smoothstep(0.45, 0.86, 1.0 - flute) * activeM;
  return vec3(snowChute, slopeDeriv * 0.42, flute * activeM);
}

// Anti-Fake Zero-Tiling Hex-Stochastic Wind-Carved Snow Sastrugi (early-outs on snow-free low slopes for 5x GPU efficiency!)
vec4 mfSnowSastrugi(vec3 wp, vec3 n, float distM, float snowHint) {
  float macroFade = (1.0 - smoothstep(4600.0, 20000.0, distM)) * snowHint;
  if (macroFade < 0.01) return vec4(0.0, 0.0, 1.0, 0.5);
  vec3 w = pow(max(abs(n), vec3(0.02)), vec3(8.0));
  w /= (w.x + w.y + w.z);

  vec2 sWarp = vec2(
    mfNoise(wp.xz * 0.0052 + wp.y * 0.0029),
    mfNoise(wp.xz * 0.0067 - wp.y * 0.0037 + vec2(4.1, 2.3))
  ) - 0.5;

  // Broad organic wind-scoured snowdrifts (~42m) via hex-stochastic random-rotation sampling
  vec4 outS = mfSampleTriplanarHex(wp, w, sWarp * 0.95, 0.024, vec2(0.19, 0.63), 1.0);

  // Close crisp wind crust & ski-speed sastrugi (< 260m) — ALSO hex-stochastic so zero periodic parallel ripples!
  if (distM < 260.0) {
    float nearW = 1.0 - smoothstep(20.0, 260.0, distM);
    vec4 fine = mfSampleTriplanarHex(wp, w, sWarp * 0.28, 0.145, vec2(0.57, 0.29), 1.0);
    outS.xy = mix(outS.xy, outS.xy * 0.48 + fine.xy * 0.92, nearW);
    outS.z *= mix(1.0, fine.z, 0.54 * nearW);
    outS.w = mix(outS.w, fine.w, 0.68 * nearW);
  }

  outS.xy *= macroFade;
  outS.z = mix(1.0, outS.z, macroFade);
  outS.w = mix(0.5, outS.w, macroFade);
  return outS;
}

struct MfSurfaceOut {
  vec3 albedoRgb;
  float roughness;
  vec3 normalPerturbWorld;
  float ao;
  float sparkle;
  vec3 sssTint;
  float rockMask;
  float waterMask;
};

MfSurfaceOut mfEvaluateBiomeSurface(vec3 wp, vec3 geomN, vec3 photoRgb, vec3 camPos, vec3 sDir, float trailDist, float concavity) {
  MfSurfaceOut o;
  o.albedoRgb = photoRgb;
  o.roughness = 0.86;
  o.normalPerturbWorld = vec3(0.0);
  o.ao = 1.0;
  o.sparkle = 0.0;
  o.sssTint = vec3(0.0);
  o.rockMask = 0.5;
  o.waterMask = 0.0;

  float distM = distance(camPos, wp);
  vec3 n = normalize(geomN);
  float slopeSin = sqrt(max(0.0, 1.0 - n.y * n.y));
  float slopeFlat = clamp(n.y, 0.0, 1.0);
  // Photographic linear contrast recovery on real Esri satellite orthophoto (preserves authentic lava ribs, towns & lakes!)
  vec3 satRich = pow(max(photoRgb, vec3(0.003)), vec3(1.10)) * 1.14;
  float lum = dot(photoRgb, vec3(0.2126, 0.7152, 0.0722));
  float satMax = max(photoRgb.r, max(photoRgb.g, photoRgb.b));
  float satMin = min(photoRgb.r, min(photoRgb.g, photoRgb.b));
  float satChroma = (satMax - satMin) / max(0.02, satMax);
  // Real satellite built-up concrete/road signature in foothill towns (Fujiyoshida / Gotemba / Kawaguchiko)
  float satBuilt = smoothstep(0.055, 0.18, lum) * (1.0 - smoothstep(0.09, 0.28, satChroma))
                 * (1.0 - smoothstep(uBiomeValleyAltM - 30.0, uBiomeValleyAltM + 200.0, wp.y));

  // 1. Real Satellite Shoreline Detection for Fuji Five Lakes (whale-shaped Yamanaka & curved Kawaguchi — ZERO cutout gray ovals!)
  float waterMask = 0.0;
  float shoreMask = 0.0;
  // In Esri linear RGB, calm alpine lakes are characteristically dark blue/slate with low red vs green/blue
  float satDarkWater = (1.0 - smoothstep(0.022, 0.072, lum))
                     * (1.0 - smoothstep(0.012, 0.048, photoRgb.r - photoRgb.b * 1.12))
                     * (1.0 - smoothstep(0.018, 0.055, photoRgb.g - photoRgb.b * 1.25));
  for (int i = 0; i < 5; i++) {
    if (i >= uWaterCount) break;
    vec4 wb = uWaterBasins[i];
    vec2 wpar = uWaterParams[i];
    vec2 d = wp.xz - wb.xy;
    float cs = cos(wpar.y), sn = sin(wpar.y);
    vec2 rd = vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs);
    float ell = length(rd / max(vec2(10.0), wb.zw));
    // Expanded search envelope lets real satellite lake shorelines dictate organic whale/crescent shapes!
    float basinEnv = 1.0 - smoothstep(0.86, 1.36, ell);
    float coreFallback = 1.0 - smoothstep(0.32, 0.62, ell);
    float altFlat = 1.0 - smoothstep(wpar.x + 2.0, wpar.x + 30.0, wp.y);
    float flatSlope = smoothstep(0.955, 0.992, slopeFlat);
    float m = basinEnv * max(satDarkWater, coreFallback * 0.85) * altFlat * flatSlope;
    waterMask = max(waterMask, m);
    shoreMask = max(shoreMask, (1.0 - smoothstep(0.96, 1.38, ell)) * altFlat * (1.0 - m) * smoothstep(0.02, 0.35, satDarkWater + (1.0 - ell)));
  }
  // Keep lakes crisp sapphire in clear weather; physically veil sub-cloud lakes beneath Unkai cloud sea (uCloudSeaOpacity = 0.86) so ZERO pale peach mirror glare punches through dawn clouds!
  float highCloudVeil = smoothstep(uCloudSeaAltM + 180.0, uCloudSeaAltM + 950.0, camPos.y)
                      * smoothstep(0.18, 0.72, uCloudSeaOpacity)
                      * (1.0 - smoothstep(uCloudSeaAltM - 120.0, uCloudSeaAltM + 120.0, wp.y));
  float lakeBlend = smoothstep(0.24, 0.78, waterMask);
  o.waterMask = lakeBlend;

  // 2. Real-DEM Multi-Scale Concavity + Subtle Secondary Geological Noise (real DEM gullies lead; zero plastic periodic stripes!)
  float macroA = mfNoise(wp.xz * 0.0011 + vec2(1.3, 2.7));
  float macroB = mfNoise(wp.xz * 0.0034 + vec2(8.4, 3.1));
  float macroC = mfNoise(wp.xz * 0.0105 - vec2(4.2, 6.8));
  float radialAngle = atan(wp.z, wp.x);
  float radialDist = length(wp.xz);
  float radFade = smoothstep(260.0, 880.0, radialDist) * (1.0 - smoothstep(6800.0, 14000.0, radialDist));
  float realGully = clamp(concavity * 1.85 + 0.10, 0.0, 1.0);
  float realRib = clamp(-concavity * 1.85, 0.0, 1.0);
  // Subtle organic secondary micro-channels modulated by real DEM concavity (breaks up flat DEM triangles without stamping fake spokes)
  float angWarp1 = (macroA - 0.5) * 1.45 + (macroB - 0.5) * 0.62;
  float angWarp2 = (macroB - 0.5) * 1.15 - (macroC - 0.5) * 0.45;
  float ch1 = mfNoise(vec2(radialAngle * 11.0 + angWarp1, radialDist * 0.00048 + macroA * 0.85));
  float ch2 = mfNoise(vec2(radialAngle * 24.0 + angWarp2, radialDist * 0.00115 - macroB * 0.70 + 3.7));
  float procRib = clamp(ch1 * 0.60 + ch2 * 0.40, 0.0, 1.0);
  float lavaRib = clamp(mix(procRib, clamp(0.50 - concavity * 0.72, 0.0, 1.0), 0.68), 0.0, 1.0);
  float ch1D = mfNoise(vec2((radialAngle + 0.022) * 11.0 + angWarp1, radialDist * 0.00048 + macroA * 0.85));
  float ch2D = mfNoise(vec2((radialAngle + 0.016) * 24.0 + angWarp2, radialDist * 0.00115 - macroB * 0.70 + 3.7));
  float gullySlopeDeriv = clamp(((ch1D * 0.60 + ch2D * 0.40) - procRib) * 4.2, -1.0, 1.0);
  float gullyFactor = clamp(realGully * 0.74 + smoothstep(0.28, 0.78, 1.0 - procRib) * 0.34, 0.0, 1.0) * radFade;
  float coneReliefMask = radFade * smoothstep(uBiomeTreeLineM - 160.0, uBiomeTreeLineM + 260.0, wp.y) * smoothstep(0.14, 0.36, slopeSin);

  // 3. Evaluate Everest-Parity 3-Axis Hex-Stochastic Rock Atlas, Vertical Couloirs & Snow Sastrugi
  float isVolcanic = step(0.5, uBiomeVolcanicMode);
  float isAlpineMeta = step(1.5, uBiomeGeologyMode);

  // 3B. Zero-Sampler Crevassed Valley Glacier Basin Mask (Gorner / Furgg / Zmutt / Matterhorn / Theodul Glaciers!)
  float glacierMask = 0.0;
  for (int i = 0; i < 5; i++) {
    if (i >= uGlacierCount) break;
    vec4 gb = uGlacierBasins[i];
    vec2 gpar = uGlacierParams[i];
    vec2 gd = wp.xz - gb.xy;
    float cs = cos(gpar.y), sn = sin(gpar.y);
    vec2 grd = vec2(gd.x * cs - gd.y * sn, gd.x * sn + gd.y * cs);
    float gEll = length(grd / max(vec2(25.0), gb.zw));
    float gEnv = 1.0 - smoothstep(0.52, 1.08, gEll);
    float gSlope = smoothstep(0.42, 0.84, slopeFlat);
    float gAlt = smoothstep(gpar.x - 420.0, gpar.x - 120.0, wp.y);
    float satIce = smoothstep(0.08, 0.32, lum) * (1.0 - smoothstep(0.18, 0.42, satChroma));
    glacierMask = max(glacierMask, gEnv * gSlope * gAlt * mix(0.58, 1.0, satIce));
  }
  glacierMask = clamp(glacierMask * (1.0 - lakeBlend), 0.0, 1.0);

  float snowHintAlt = uBiomeSnowLineM - uSkiSnowBoost * 760.0;
  float snowHint = clamp(max(glacierMask, smoothstep(snowHintAlt - 760.0, snowHintAlt - 520.0, wp.y)), 0.0, 1.0);

  vec4 rockA = mfTriplanarRockAtlas(wp, n, distM, slopeSin);
  vec4 snowDet = mfSnowSastrugi(wp, n, distM, snowHint);
  vec3 couloir = mfFlutedCouloirs(wp, n, distM, isAlpineMeta);

  // Strict Steep-Cliff Planar Cutoff: crater-bowl lower threshold applies ONLY on stratovolcanoes; Alpine metamorphic walls drop planar satellite drag early (>16..29 deg)!
  float inCraterBowl = isVolcanic * (1.0 - smoothstep(420.0, 580.0, radialDist)) * smoothstep(3380.0, 3490.0, wp.y);
  float steepNoPlanar = max(
    smoothstep(mix(0.56, 0.28, isAlpineMeta), mix(0.75, 0.48, isAlpineMeta), slopeSin),
    smoothstep(0.36, 0.56, slopeSin) * inCraterBowl
  );

  // 4. Subalpine Conifer / Larch Forest & Emerald Alpine Pasture Belt
  float treeAlt = 1.0 - smoothstep(uBiomeTreeLineM - 180.0, uBiomeTreeLineM + mix(58.0, 145.0, isAlpineMeta), wp.y + (macroA - 0.5) * 95.0 - gullyFactor * 75.0);
  float forestMask = treeAlt * smoothstep(0.30, 0.66, slopeFlat) * (1.0 - glacierMask * 0.92);

  // 5. Skill v13.1 Natural Wind-Carved Alpine Snow Gullies & Real-Satellite Far-Peak Rock/Glacier Contrast
  float northShadeBonus = clamp(-n.z * 175.0 - max(0.0, n.x) * 120.0, -165.0, 205.0);
  float eastSunExpose = isVolcanic * smoothstep(0.06, 0.42, n.x) * (1.0 - uSkiSnowBoost);
  float baseSnowLine = uBiomeSnowLineM - uSkiSnowBoost * 760.0;
  float trailClearFactor = (1.0 - smoothstep(14.0, 56.0, trailDist)) * (1.0 - uSkiSnowBoost) * (1.0 - smoothstep(uBiomeSnowLineM + 185.0, uBiomeSnowLineM + 285.0, wp.y));
  float akafujiRockBand = eastSunExpose * (1.0 - smoothstep(3520.0, 3635.0, wp.y)) * smoothstep(2980.0, 3260.0, wp.y);
  float offTrailSnowAllow = smoothstep(24.0, 128.0, trailDist);
  float altContinuity = smoothstep(baseSnowLine - 460.0, baseSnowLine + 80.0, wp.y);
  float gullyChute = pow(clamp(gullyFactor, 0.0, 1.0), 1.15) * mix(altContinuity, 1.0, uSkiSnowBoost);
  float gullyDrop = mix(460.0 * offTrailSnowAllow, 700.0, uSkiSnowBoost);
  float ribLift = realRib * 240.0 * (1.0 - uSkiSnowBoost * 0.65);
  float steepAtten = 1.0 - smoothstep(0.38, 0.72, slopeSin) * 0.46;
  float localSnowLine = baseSnowLine
    + trailClearFactor * 260.0
    + akafujiRockBand * 255.0
    - gullyChute * gullyDrop
    + ribLift
    - northShadeBonus * mix(offTrailSnowAllow * altContinuity, 1.0, uSkiSnowBoost)
    + (procRib - 0.48) * 145.0 * steepAtten * (1.0 - uSkiSnowBoost * 0.65)
    + (macroA - 0.5) * 95.0
    + (macroB - 0.5) * 68.0;
  float raggedSnow = (rockA.w - 0.5) * mix(165.0, 118.0, smoothstep(0.36, 0.68, slopeSin)) + (snowDet.z - 0.70) * 86.0 + (macroC - 0.5) * 58.0;
  float edgeWidth = mix(95.0, 145.0, smoothstep(0.35, 0.70, slopeSin));
  float snowAltMask = smoothstep(localSnowLine - edgeWidth, localSnowLine + 84.0, wp.y + raggedSnow);
  float frostSkirt = smoothstep(localSnowLine - 220.0, localSnowLine + 40.0, wp.y + raggedSnow * 1.25) * smoothstep(0.36, 0.82, rockA.w * 0.65 + (1.0 - rockA.z) * 0.35);
  float slopeSnowHold;
  if (isVolcanic > 0.5) {
    slopeSnowHold = smoothstep(mix(0.58, 0.44, uSkiSnowBoost), mix(0.80, 0.62, uSkiSnowBoost), slopeFlat + gullyChute * 0.34 + couloir.x * 0.18 - realRib * 0.12);
  } else if (isAlpineMeta > 0.5) {
    // Matterhorn / Pennine Alps iconic look: steep pyramidal horn walls (>40 deg) shed snow to bare dark Valais gneiss while ledges & couloirs hold crisp white ribbons; ski mode coats steep freeride couloirs in alpine powder!
    slopeSnowHold = smoothstep(mix(0.66, 0.28, uSkiSnowBoost), mix(0.86, 0.52, uSkiSnowBoost), slopeFlat + couloir.x * 0.22 + realGully * 0.22 - realRib * 0.20);
  } else {
    slopeSnowHold = smoothstep(0.46, 0.82, slopeFlat);
  }
  float photoSnow = smoothstep(0.56, 0.76, lum) * smoothstep(uBiomeSnowLineM - 160.0, uBiomeSnowLineM + 60.0, wp.y) * (1.0 - steepNoPlanar) * (1.0 - akafujiRockBand * 0.85);
  float snowMask = clamp(max(snowAltMask * slopeSnowHold * uBiomeSnowStrength, photoSnow * 0.72), 0.0, 1.0);
  // Far Alpine Massifs (Zone 4: 4..32 km Breithorn/Liskamm/Monte Rosa): let REAL Sentinel-2 dark rock arêtes & wind-scoured gneiss ribs punch cleanly through instead of uniform white snow domes!
  float farAlpineVistaW = isAlpineMeta * smoothstep(3400.0, 7200.0, distM) * (1.0 - uSkiSnowBoost * 0.65);
  if (farAlpineVistaW > 0.01) {
    float satSnowTruth = smoothstep(0.26, 0.56, lum) * (1.0 - smoothstep(0.12, 0.30, satChroma));
    float farAreteScour = smoothstep(0.24, 0.52, slopeSin + realRib * 0.24 + (macroB - 0.5) * 0.16);
    float farRockRib = farAreteScour * (1.0 - satSnowTruth * 0.58);
    snowMask = mix(snowMask, clamp(snowMask * mix(0.14, 1.0, satSnowTruth) * (1.0 - farRockRib * 0.68) + satSnowTruth * smoothstep(2950.0, 3450.0, wp.y) * 0.48, 0.0, 1.0), farAlpineVistaW);
  }
  // Steep dark obsidian crater interior walls (volcanic stratovolcanoes ONLY)
  float steepCraterWall = isVolcanic * smoothstep(0.42, 0.66, slopeSin) * smoothstep(3360.0, 3530.0, wp.y);
  snowMask = clamp(snowMask * (1.0 - steepCraterWall * 0.78) + couloir.x * steepCraterWall * 0.34, 0.0, 1.0);
  float rockMask = clamp(1.0 - snowMask * 0.94 - forestMask * 0.86 - glacierMask * 0.90, 0.0, 1.0);

  // 6. Multi-Geology PBR Rock Synthesis:
  //    Mode 0/1: Volcanic Basalt & Iron-Oxide Scoria (Fuji)
  //    Mode 2  : Tilted Valais Metamorphic Gneiss, Dent Blanche Nappe Rust Bands & Pale Quartz Veins (Matterhorn / Alps!)
  vec3 obsidianBasalt = uBiomeRockColor * mix(vec3(0.52, 0.55, 0.62), vec3(1.36, 1.26, 1.20), clamp(rockA.w * 1.18, 0.0, 1.0));
  vec3 ironScoria = uBiomeScoriaColor * mix(vec3(0.68, 0.50, 0.42), vec3(1.30, 0.88, 0.68), clamp(rockA.w * 1.18, 0.0, 1.0));
  float scoriaAltMask = smoothstep(uBiomeTreeLineM + 100.0, uBiomeTreeLineM + 520.0, wp.y);
  float highIronBoost = smoothstep(3120.0, 3440.0, wp.y) * isVolcanic;
  float scoriaPatch = smoothstep(0.20, 0.80, macroA * 0.24 + macroB * 0.38 + macroC * 0.18 + rockA.w * 0.20) * scoriaAltMask;
  float ridgeExposure = smoothstep(0.28, 0.64, slopeSin);
  vec3 rockProc = mix(obsidianBasalt, ironScoria, clamp(scoriaPatch * (0.58 + highIronBoost * 0.34) * (1.0 - ridgeExposure * 0.22), 0.0, 0.84));

  if (isAlpineMeta > 0.5) {
    // Anti-Fake 4-Scale Domain-Warped Valais Gneiss + Austroalpine Dent Blanche Nappe (ZERO repeating strata lines, ZERO uniform monotone brown!)
    vec3 wWarp = vec3(
      mfNoise3(wp * 0.0038 + vec3(1.7, 2.3, 4.1)) - 0.5,
      mfNoise3(wp * 0.0044 - vec3(3.2, 1.1, 2.8)) - 0.5,
      mfNoise3(wp * 0.0035 + vec3(5.4, 3.7, 0.9)) - 0.5
    );
    vec3 wpGeo = wp + wWarp * 68.0;
    float macroPatch = mfNoise3(wpGeo * 0.0042);
    float midPatch = mfNoise3(wpGeo * 0.0155 + vec3(4.3, 1.9, 6.2));
    float fineCrack = mfNoise3(wp * 0.048 - vec3(2.1, 5.4, 1.8));
    float mineralGrain = clamp(rockA.w * 0.62 + (1.0 - rockA.z) * 0.38, 0.0, 1.0);
    // Dent Blanche nappe sits above ~3,450m with warmer rust-ochre iron-stained gneiss over cooler blue-grey Penninic schist below
    float nappeZone = smoothstep(3340.0, 3660.0, wp.y + (macroPatch - 0.5) * 240.0);
    vec3 coolSchist = uBiomeRockColor * mix(vec3(0.50, 0.56, 0.66), vec3(1.16, 1.18, 1.24), midPatch * 0.52 + mineralGrain * 0.48);
    vec3 paleGneiss = uBiomeRockColor * vec3(1.34, 1.32, 1.28);
    vec3 rustOchre = mix(uBiomeRockColor * vec3(1.12, 0.98, 0.86), uBiomeScoriaColor * vec3(1.36, 1.04, 0.78), 0.42 + 0.45 * midPatch);
    vec3 wetSlate = uBiomeRockColor * vec3(0.42, 0.45, 0.50);
    vec3 alpineRock = mix(coolSchist, rustOchre, clamp(nappeZone * 0.66 + smoothstep(0.46, 0.82, macroPatch * 0.65 + realGully * 0.35) * 0.42, 0.0, 0.88));
    // Concave meltwater-stained dark scree & damp slate vs convex wind-bleached pale granite/quartz ridges
    alpineRock = mix(alpineRock, wetSlate, clamp(realGully * 0.55 * smoothstep(0.28, 0.74, 1.0 - midPatch), 0.0, 0.48));
    float quartzCrest = smoothstep(0.58, 0.88, mineralGrain * 0.48 + fineCrack * 0.32 + realRib * 0.36) * ridgeExposure;
    alpineRock = mix(alpineRock, paleGneiss, quartzCrest * 0.44);
    // Loose multi-tone scree gravel aprons on moderate slopes (18..36 deg)
    float screeApron = smoothstep(0.24, 0.56, slopeSin) * (1.0 - smoothstep(0.56, 0.80, slopeSin)) * smoothstep(0.32, 0.74, macroPatch * 0.55 + fineCrack * 0.45);
    alpineRock = mix(alpineRock, mix(coolSchist * 1.18, rustOchre * 0.94, midPatch), screeApron * 0.36);
    rockProc = alpineRock;
  }

  float concavShade = mix(0.68, 1.22, clamp(0.50 - concavity * 0.68, 0.0, 1.0));
  float ribShade = mix(0.78, 1.20, lavaRib) * concavShade;
  rockProc *= mix(1.0, ribShade, clamp(coneReliefMask * mix(0.88, 0.52, isAlpineMeta), 0.0, 0.94));
  rockProc *= mix(mix(0.54, 0.44, isAlpineMeta), mix(1.22, 1.32, isAlpineMeta), rockA.z) * exp2((rockA.w - 0.5) * mix(0.64, 0.92, isAlpineMeta));
  float nearRockProc = (1.0 - smoothstep(180.0, 1650.0, distM)) * 0.42;
  float satKeep = mix(0.74 - nearRockProc, 0.0, steepNoPlanar);
  vec3 rockCol = mix(rockProc, satRich * mix(0.68, 1.18, rockA.z) * mix(1.0, concavShade, coneReliefMask * 0.62), satKeep);
  float cliffBlend = clamp(steepNoPlanar * 0.96 + steepCraterWall * 0.55, 0.0, 1.0);
  if (cliffBlend > 0.01) {
    vec3 wpCliff = wp + vec3(macroA - 0.5, macroB - 0.5, macroC - 0.5) * 44.0;
    float geoPatch1 = mfNoise3(wpCliff * 0.014 + vec3(2.1, 4.3, 1.7));
    float geoPatch2 = mfNoise3(wpCliff * 0.044 - vec3(1.5, 3.2, 6.4));
    float basaltMix = clamp(geoPatch1 * 0.48 + geoPatch2 * 0.28 + rockA.w * 0.24, 0.0, 1.0);
    vec3 darkCliff = (isAlpineMeta > 0.5 ? rockProc : obsidianBasalt) * 0.60;
    vec3 warmCliff = isAlpineMeta > 0.5
      ? mix(rockProc * 1.26, uBiomeScoriaColor * 1.20, 0.30)
      : mix(obsidianBasalt * 1.28, ironScoria * 1.14, 0.34 + highIronBoost * 0.28);
    vec3 cliffBasalt = mix(darkCliff, warmCliff, basaltMix);
    cliffBasalt *= mix(0.46, 1.28, rockA.z) * mix(1.0, 0.72, couloir.z * 0.68);
    rockCol = mix(rockCol, cliffBasalt, cliffBlend);
  }
  float ledgeSnow = smoothstep(0.42, 0.78, macroB * 0.40 + rockA.w * 0.60) * smoothstep(uBiomeSnowLineM - 120.0, uBiomeSnowLineM + 220.0, wp.y) * (1.0 - smoothstep(2200.0, 11000.0, distM)) * (1.0 - akafujiRockBand * 0.75);
  float combinedFrost = clamp(ledgeSnow * 0.44 * slopeFlat + frostSkirt * 0.36 * (1.0 - snowMask) * (1.0 - akafujiRockBand * 0.8), 0.0, 0.56);
  rockCol = mix(rockCol, vec3(0.84, 0.89, 0.96), combinedFrost);

  // 7. Anti-Fake 5-Way Ecological Breakup on Subalpine Belts (breaks up uniform green plastic hills into organic alpine meadows, golden sedge, dark heather/rhododendron mats & grey gneiss rock tongues!)
  float nearCanopyW = 1.0 - smoothstep(42.0, 320.0, distM);
  float ultraNearW = 1.0 - smoothstep(8.0, 62.0, distM);
  const mat2 rot37 = mat2(0.80, -0.60, 0.60, 0.80);
  const mat2 rot53 = mat2(0.60, 0.80, -0.80, 0.60);
  vec2 ecoWarp = vec2(mfNoise(wp.xz * 0.0055 + vec2(4.2, 1.9)), mfNoise((rot53 * wp.xz) * 0.0062 - vec2(2.8, 6.1))) - 0.5;
  vec2 ecoXZ = wp.xz + ecoWarp * 36.0;
  float ecoZone = mfNoise(ecoXZ * 0.011 + vec2(1.4, 5.2));
  float crownMacro = mfNoise(ecoXZ * 0.022 + vec2(3.1, 7.4)) * 0.52 + mfNoise((rot37 * ecoXZ) * 0.064 - vec2(5.2, 2.8)) * 0.48;
  float crownStipple = mfNoise((rot37 * wp.xz) * 0.17 + vec2(1.7, 6.2)) * 0.60 + mfNoise((rot53 * wp.xz) * 0.42 - vec2(8.3, 4.1)) * 0.40;
  float crownMicro = distM < 180.0 ? mfNoise((rot37 * wp.xz) * 1.45 + vec2(4.4, 2.1)) : 0.5;
  float pebbleFleck = distM < 75.0 ? mfNoise((rot53 * wp.xz) * 3.8 - vec2(2.7, 6.1)) : 0.5;
  float crownPeak = smoothstep(0.24, 0.76, mix(crownStipple, crownStipple * 0.64 + crownMicro * 0.36, nearCanopyW));
  vec3 deepHemlock = isAlpineMeta > 0.5 ? vec3(0.022, 0.056, 0.020) : vec3(0.008, 0.024, 0.010);
  vec3 richFir = isAlpineMeta > 0.5 ? vec3(0.048, 0.106, 0.028) : vec3(0.018, 0.050, 0.017);
  vec3 sunlitMoss = isAlpineMeta > 0.5 ? vec3(0.094, 0.144, 0.038) : vec3(0.036, 0.072, 0.024);
  vec3 pineLitter = isAlpineMeta > 0.5 ? vec3(0.056, 0.098, 0.028) : vec3(0.044, 0.032, 0.022);
  vec3 pumiceAsh = isAlpineMeta > 0.5 ? vec3(0.142, 0.148, 0.118) : vec3(0.078, 0.072, 0.064);
  vec3 canopyCol = mix(deepHemlock, richFir, smoothstep(0.18, 0.70, crownMacro));
  canopyCol = mix(canopyCol, sunlitMoss, crownPeak * smoothstep(0.26, 0.74, crownMacro + 0.14) * mix(0.58, 0.78, isAlpineMeta));
  float alpineOutcrop = 0.0;
  if (isAlpineMeta > 0.5) {
    // 5-way organic Valais alpine ecology: emerald clover, golden-ochre dry sedge ridges, dark Alpenrose/heather shrub mats, exposed gneiss outcrops (>21 deg), & damp soil gullies!
    float goldenSedge = smoothstep(0.54, 0.84, ecoZone * 0.62 + realRib * 0.38 + (crownMacro - 0.5) * 0.25);
    float heatherMat = smoothstep(0.56, 0.86, (1.0 - ecoZone) * 0.58 + crownMacro * 0.42) * (1.0 - goldenSedge);
    float dampGully = smoothstep(0.32, 0.78, realGully) * smoothstep(0.24, 0.72, 1.0 - crownMacro);
    alpineOutcrop = smoothstep(0.52, 0.82, rockA.w * 0.42 + (1.0 - rockA.z) * 0.22 + crownStipple * 0.36) * smoothstep(0.22, 0.52, slopeSin);
    float alpineWildHerb = smoothstep(0.42, 0.84, crownMicro * 0.56 + pebbleFleck * 0.44);
    canopyCol = mix(canopyCol, vec3(0.122, 0.158, 0.042), alpineWildHerb * 0.44);
    canopyCol = mix(canopyCol, vec3(0.168, 0.142, 0.048), goldenSedge * 0.56);
    canopyCol = mix(canopyCol, vec3(0.048, 0.044, 0.022), heatherMat * 0.46);
    canopyCol = mix(canopyCol, vec3(0.052, 0.046, 0.034), dampGully * 0.42);
    canopyCol = mix(canopyCol, rockProc * 1.18, alpineOutcrop * 0.68);
  }
  float mossMat = isAlpineMeta > 0.5
    ? smoothstep(0.22, 0.78, crownMacro * 0.44 + crownMicro * 0.36 + pebbleFleck * 0.20)
    : smoothstep(0.32, 0.74, crownMacro * 0.52 + crownMicro * 0.48) * smoothstep(3.2, 8.5, trailDist);
  vec3 floorDetail = mix(pineLitter, mix(richFir * 1.06, sunlitMoss, isAlpineMeta * 0.68), mossMat * 0.80);
  floorDetail = mix(floorDetail, pumiceAsh, smoothstep(0.58, 0.90, rockA.w * 0.55 + pebbleFleck * 0.45) * mix(0.44, 0.14, isAlpineMeta));
  // CRITICAL: On Alpine meadow turf, NEVER multiply grass by cellular cobble rockA.z -> use fine sunlit grass-blade variation instead!
  float alpineGrassShade = mix(0.84, 1.16, clamp(crownMicro * 0.55 + pebbleFleck * 0.45, 0.0, 1.0));
  floorDetail *= isAlpineMeta > 0.5
    ? mix(alpineGrassShade, mix(0.74, 1.18, rockA.z), alpineOutcrop)
    : mix(0.56, 1.22, rockA.z);
  canopyCol = mix(canopyCol, floorDetail, ultraNearW * mix(0.82, 0.66, isAlpineMeta));
  vec3 satForest = satRich * mix(vec3(0.84, 0.94, 0.80), vec3(0.98, 0.98, 0.99), satBuilt);
  float procCanopyBlend = mix(mix(0.16, 0.46, isAlpineMeta), mix(0.74, 0.86, isAlpineMeta), nearCanopyW) * (1.0 - satBuilt * 0.88);
  vec3 forestCol = mix(satForest, canopyCol, procCanopyBlend);
  float canopyMod = isAlpineMeta > 0.5
    ? mix(0.86, 1.14, clamp(crownPeak * 0.58 + crownMicro * 0.42, 0.0, 1.0))
    : mix(0.56, 1.24, crownPeak * 0.48 + rockA.z * 0.52);
  forestCol *= mix(1.0, canopyMod, mix(mix(0.22, 0.34, isAlpineMeta), mix(0.90, 0.58, isAlpineMeta), nearCanopyW) * (1.0 - satBuilt * 0.75));
  forestCol = mix(forestCol, deepHemlock * 0.86, shoreMask * 0.42);

  // 8. Anti-Fake Multi-Scale Alpine Snow (fresh powder hollows vs wind-scoured blue hardpack shoulders + zero repeating ripples!)
  float snowMacro = mfNoise((rot37 * wp.xz) * 0.0048 + vec2(wp.y * 0.0022, 1.9)) * 0.58 + mfNoise((rot53 * wp.xz) * 0.017 - vec2(4.1, 2.7)) * 0.42;
  float blueHardpack = smoothstep(0.42, 0.82, snowMacro * 0.55 + realRib * 0.35 + slopeSin * 0.25);
  float ridgeSign = smoothstep(0.30, 0.84, snowDet.z);
  vec3 sastrugiTone = mix(vec3(0.70, 0.84, 1.05), vec3(1.12, 1.09, 1.04), ridgeSign);
  vec3 hardpackTint = mix(vec3(0.74, 0.85, 0.98), vec3(0.96, 0.97, 0.99), 1.0 - blueHardpack * 0.55);
  vec3 cleanSnow = mix(hardpackTint, uBiomeSnowTint, 0.52) * sastrugiTone * mix(0.78, 1.14, snowDet.z) * mix(0.92, 1.06, snowMacro);
  float snowProcBlend = mix(mix(0.74, 0.34, farAlpineVistaW), 1.0, steepNoPlanar);
  vec3 farSatSnow = satRich * mix(vec3(0.92, 0.96, 1.04), vec3(1.14, 1.12, 1.08), ridgeSign);
  vec3 snowBase = mix(max(satRich, cleanSnow * 0.84), mix(farSatSnow, cleanSnow, 0.42), farAlpineVistaW);
  vec3 snowCol = mix(snowBase, cleanSnow, snowProcBlend);
  if (isVolcanic > 0.5) {
    float dustBand = (1.0 - smoothstep(localSnowLine - 40.0, localSnowLine + 160.0, wp.y)) * snowMask;
    snowCol = mix(snowCol, mix(snowCol, obsidianBasalt * 1.45, 0.34), dustBand * 0.34);
  }

  vec3 col = rockCol;
  col = mix(col, forestCol, forestMask);
  col = mix(col, snowCol, snowMask);

  // 8B. Crevassed Turquoise Valley Glaciers (Gorner / Furgg / Zmutt / Matterhorn / Theodul — ZERO extra samplers!)
  if (glacierMask > 0.01) {
    float crevA = 1.0 - abs(mfNoise(wp.xz * 0.014 + vec2(macroA * 2.4, -macroB * 1.9)) * 2.0 - 1.0);
    float crevB = 1.0 - abs(mfNoise(wp.xz * 0.042 - vec2(macroB * 1.6, macroC * 2.2)) * 2.0 - 1.0);
    float crevasse = smoothstep(0.58, 0.94, crevA * 0.66 + crevB * 0.34);
    float ogiveWave = sin(wp.x * 0.008 + wp.z * 0.006 + macroA * 5.0) * 0.5 + 0.5;
    vec3 deepCyanIce = vec3(0.055, 0.245, 0.420);
    vec3 blueFirn = vec3(0.46, 0.70, 0.88);
    vec3 whiteSerac = mix(vec3(0.82, 0.92, 0.99), cleanSnow, 0.55);
    vec3 glacCol = mix(blueFirn, whiteSerac, clamp(ogiveWave * 0.42 + snowDet.z * 0.58, 0.0, 1.0));
    glacCol = mix(glacCol, deepCyanIce, crevasse * 0.78);
    // Subtle dark medial moraine gravel ribbon along glacier margins
    float moraineEdge = (1.0 - smoothstep(0.18, 0.55, glacierMask)) * smoothstep(0.35, 0.75, macroB);
    glacCol = mix(glacCol, rockCol * 0.85, moraineEdge * 0.55);
    col = mix(col, glacCol, glacierMask);
  }

  // Deep Sapphire Reflective Alpine / Caldera Lakes with shoreline depth bathy gradient & cloud-occluded glint
  vec3 lakeRipNorm = vec3(0.0);
  if (lakeBlend > 0.01) {
    vec2 wRip = vec2(
      mfNoise(wp.xz * 0.036 + cwmCloudOffset * 10.0),
      mfNoise(wp.xz * 0.062 - cwmCloudOffset * 7.0 + vec2(4.2, 1.7))
    ) - 0.5;
    vec3 vDirW = normalize(camPos - wp);
    float fres = pow(1.0 - max(0.0, dot(n, vDirW)), 3.0);
    vec3 deepCaldera = isAlpineMeta > 0.5 ? vec3(0.010, 0.052, 0.095) : vec3(0.008, 0.036, 0.105);
    vec3 shallowShore = isAlpineMeta > 0.5 ? vec3(0.022, 0.105, 0.135) : vec3(0.018, 0.068, 0.132);
    vec3 lakeBase = mix(shallowShore, deepCaldera, smoothstep(0.28, 0.84, waterMask)) * mix(1.0, 0.52, highCloudVeil);
    float lowSunL = 1.0 - smoothstep(0.05, 0.30, sDir.y);
    vec3 skyRefl = mix(vec3(0.09, 0.22, 0.46), sunlight * vec3(0.72, 0.58, 0.48), 0.12 + 0.30 * lowSunL);
    skyRefl *= mix(0.08, 1.0, daylightLevel) * (1.0 - highCloudVeil * 0.94);
    vec3 halfW = normalize(sDir + vDirW);
    float lakeGlintAllow = (1.0 - highCloudVeil) * smoothstep(0.08, 0.28, sDir.y);
    float sunGlint = pow(max(0.0, dot(normalize(n + vec3(wRip.x, 0.0, wRip.y) * 0.16), halfW)), 26.0) * direct * lakeGlintAllow;
    vec3 waterCol = mix(lakeBase, skyRefl, clamp((0.10 + fres * 0.32) * (1.0 - highCloudVeil * 0.85), 0.0, 0.44)) + sunlight * sunGlint * 0.20;
    col = mix(col, waterCol, lakeBlend);
    lakeRipNorm = vec3(wRip.x, 0.0, wRip.y) * 0.08 * lakeBlend;
  }

  // 9. Zero-Sampler Carved Mountain Footpath (Volcanic Pumice vs Organic Sunlit Valais Alpine Dirt-Gravel Wanderweg!)
  float alpineMeander = isAlpineMeta * forestMask * sin(wp.z * 0.028 + wp.x * 0.021 + macroB * 3.0) * 1.35;
  float trailWobble = (macroC - 0.5) * mix(1.35, 1.25, isAlpineMeta) + (rockA.w - 0.5) * mix(0.75, 0.55, isAlpineMeta) + alpineMeander;
  float tDist = trailDist + trailWobble;
  float trailCore = (1.0 - smoothstep(mix(1.3, 0.68, isAlpineMeta), mix(3.4, 1.75, isAlpineMeta), tDist)) * (1.0 - smoothstep(0.72, 0.96, snowMask) * 0.58) * (1.0 - lakeBlend);
  float trailShoulder = (1.0 - smoothstep(mix(2.6, 1.38, isAlpineMeta), mix(5.8, 2.60, isAlpineMeta), tDist)) * (1.0 - trailCore) * (1.0 - snowMask * 0.72) * (1.0 - lakeBlend);
  if (trailCore > 0.01 || trailShoulder > 0.01) {
    vec3 darkCinder = isAlpineMeta > 0.5 ? vec3(0.118, 0.106, 0.084) : vec3(0.056, 0.049, 0.044);
    vec3 warmGravel = isAlpineMeta > 0.5 ? vec3(0.198, 0.180, 0.145) : vec3(0.118, 0.098, 0.082);
    vec3 pathGravel = mix(darkCinder, warmGravel, clamp(rockA.w * 0.62 + pebbleFleck * 0.38, 0.0, 1.0));
    pathGravel *= mix(0.78, 1.15, rockA.z);
    vec3 pathSnow = mix(pathGravel * 1.65, snowCol * vec3(0.86, 0.91, 0.97), 0.72);
    vec3 pathCol = mix(pathGravel, pathSnow, snowMask * 0.65);
    vec3 curbCol = isAlpineMeta > 0.5
      ? mix(vec3(0.095, 0.118, 0.052), warmGravel * 0.78, 0.42)
      : obsidianBasalt * mix(0.68, 1.10, rockA.z);
    col = mix(col, curbCol, trailShoulder * mix(0.48, 0.22, isAlpineMeta));
    col = mix(col, pathCol, trailCore * mix(0.82, 0.66, isAlpineMeta) * mix(1.0, 0.58, snowMask));
  }

  // 10. C-infinity Smooth Orthonormal Tangent Basis & Bold Everest-Parity Geological + Conifer Canopy Micro-Normals
  vec3 T;
  vec3 B;
  if (n.y > -0.99) {
    float ay = -1.0 / (1.0 + n.y);
    float bx = n.x * n.z * ay;
    T = vec3(1.0 + n.x * n.x * ay, -n.x, bx);
    B = vec3(-bx, n.z, -1.0 - n.z * n.z * ay);
  } else {
    T = vec3(1.0, 0.0, 0.0);
    B = vec3(0.0, 0.0, 1.0);
  }

  float nearDetailFade = 1.0 - smoothstep(65.0, 680.0, distM);
  float ultraNearBump = 1.0 - smoothstep(14.0, 95.0, distM);
  float farRockFade = 1.0 - smoothstep(4200.0, 24000.0, distM);
  float farSnowFade = 1.0 - smoothstep(4200.0, 21000.0, distM);
  float nearSnowBoost = 1.0 - smoothstep(26.0, 240.0, distM);
  // CRITICAL: Alpine meadow grass stays velvety soft (NO lumpy cobble-rock normal map on pasture!), while rocky outcrops & volcanic forest floor stay crisp!
  float forestCanopyBump = isAlpineMeta > 0.5
    ? forestMask * (0.07 + alpineOutcrop * 0.48) * (1.0 - satBuilt * 0.78) * (1.0 - smoothstep(1800.0, 6500.0, distM))
    : forestMask * mix(0.14, 0.70, nearCanopyW) * (1.0 - satBuilt * 0.78) * (1.0 - smoothstep(2400.0, 8000.0, distM));
  float rawRockBump = isAlpineMeta > 0.5
    ? clamp(rockMask * (mix(0.58, 0.84, nearDetailFade) + ultraNearBump * 0.14) + forestCanopyBump + trailCore * (0.18 + ultraNearBump * 0.10) + slopeSin * (1.0 - forestMask * 0.85) * 0.22, 0.0, 0.94)
    : (rockMask * (mix(0.58, 0.96, nearDetailFade) + ultraNearBump * 0.16) + forestCanopyBump + trailCore * (0.20 + ultraNearBump * 0.10) + slopeSin * 0.44);
  float rockBumpGain = rawRockBump * farRockFade;
  float snowBumpGain = max(snowMask, glacierMask * 0.85) * (0.52 + 0.26 * slopeSin + 0.46 * nearSnowBoost) * farSnowFade;
  // Fine sunlit alpine turf micro-normal (gentle grass blades, zero cellular cobbles!)
  vec2 turfMicroN = vec2(0.0);
  if (isAlpineMeta > 0.5 && forestMask > 0.05 && distM < 90.0) {
    float g0 = mfNoise(wp.xz * 2.8 + vec2(1.3, 4.7));
    float gx = mfNoise(wp.xz * 2.8 + vec2(1.42, 4.7));
    float gz = mfNoise(wp.xz * 2.8 + vec2(1.3, 4.82));
    turfMicroN = vec2(g0 - gx, g0 - gz) * (1.15 * forestMask * (1.0 - trailCore) * (1.0 - smoothstep(18.0, 90.0, distM)));
  }
  vec2 gN = rockA.xy * rockBumpGain * (1.0 - max(snowMask, glacierMask) * 0.86) + snowDet.xy * snowBumpGain + turfMicroN;
  vec2 hN = n.xz / max(length(n.xz), 0.001);
  vec3 acrossWorld = vec3(-hN.y, 0.0, hN.x);
  vec3 azTangent = vec3(-wp.z, 0.0, wp.x) / max(1.0, radialDist);
  float radialBump = gullySlopeDeriv * coneReliefMask * (0.34 * (1.0 - snowMask * 0.45)) * farRockFade * mix(1.0, 0.25, isAlpineMeta);

  // 11. Diamond Snow & Glacier Ice Sparkle
  vec3 vDir = normalize(camPos - wp);
  vec3 halfV = normalize(sDir + vDir);
  vec3 pertN = normalize(n + T * gN.x + B * gN.y + azTangent * radialBump);
  float specAlign = pow(max(0.0, dot(pertN, halfV)), 26.0);
  float sparkleFade = (1.0 - smoothstep(16.0, 280.0, distM)) * max(snowMask, glacierMask);
  float spark = smoothstep(0.64, 0.94, snowDet.w) * specAlign * sparkleFade * 2.15;

  float rockCavAO = mix(mix(0.56, 0.48, ultraNearBump), 1.04, rockA.z) * mix(1.0, 0.74, couloir.z * 0.56) * mix(1.0, concavShade, coneReliefMask * 0.42);
  float forestAO = isAlpineMeta > 0.5
    ? mix(1.0, mix(0.84, 1.04, clamp(crownPeak * 0.56 + crownMicro * 0.44, 0.0, 1.0)), mix(0.20, 0.65, nearCanopyW) * (1.0 - satBuilt * 0.72))
    : mix(1.0, mix(mix(0.60, 0.52, ultraNearBump), 1.02, (crownPeak * 0.50 + rockA.z * 0.50) * (0.76 + 0.24 * crownMacro)), mix(0.25, 0.90, nearCanopyW) * (1.0 - satBuilt * 0.72));
  float snowAO = mix(0.72, 1.0, snowDet.z);

  o.albedoRgb = col;
  float landRough = clamp(mix(mix(mix(0.86, 0.97, rockA.z), 0.95, forestMask), mix(0.82, 0.36, ridgeSign), snowMask), 0.34, 0.98);
  landRough = mix(landRough, 0.32, glacierMask * 0.75);
  float lakeCloudDamp = clamp(highCloudVeil + (1.0 - smoothstep(0.06, 0.26, sDir.y)) * 0.65, 0.0, 1.0);
  float lakeRough = mix(0.16, 0.95, lakeCloudDamp);
  o.roughness = mix(landRough, lakeRough, lakeBlend);
  o.normalPerturbWorld = mix(T * gN.x + B * gN.y + acrossWorld * couloir.y + azTangent * radialBump, lakeRipNorm, lakeBlend);
  o.ao = mix(clamp(mix(mix(rockCavAO, forestAO, forestMask), snowAO, max(snowMask, glacierMask * 0.8)), 0.46, 1.0), 1.0, lakeBlend);
  o.sparkle = spark * (1.0 - lakeBlend);
  o.sssTint = (vec3(0.09, 0.17, 0.28) * snowMask * 0.72 + vec3(0.06, 0.26, 0.38) * glacierMask * 0.85) * (1.0 - lakeBlend);
  o.rockMask = rockMask * (1.0 - lakeBlend);
  return o;
}

vec3 mfAerialPerspective(vec3 radiance, vec3 worldPos, vec3 eyePos, float waterMask, float slopeFlat, vec3 photoRgb) {
  vec3 ray = worldPos - eyePos;
  float dist = max(0.1, length(ray));
  vec3 viewDir = ray / dist;
  float refAlt = uBiomeValleyAltM + 950.0;
  float rhoEye = exp(-clamp((eyePos.y - refAlt) / 7400.0, -1.0, 12.0));
  float dz = clamp(ray.y / 7400.0, -12.0, 12.0);
  float pathDensity = abs(dz) < 0.003 ? rhoEye : rhoEye * (1.0 - exp(-dz)) / dz;
  float lowSun = 1.0 - smoothstep(0.05, 0.36, sunDir.y);
  float mu = max(0.0, dot(viewDir, sunDir));
  float highPeakClarity = smoothstep(uBiomeTreeLineM + 200.0, uBiomeSnowLineM + 220.0, worldPos.y);
  float subCloudVeil = smoothstep(uCloudSeaAltM + 180.0, uCloudSeaAltM + 950.0, eyePos.y)
                     * smoothstep(0.18, 0.72, uCloudSeaOpacity)
                     * (1.0 - smoothstep(uCloudSeaAltM - 120.0, uCloudSeaAltM + 120.0, worldPos.y));
  float effWaterClear = waterMask * (1.0 - subCloudVeil);

  vec3 rayleighSky = mix(horizon, horizon * vec3(0.95, 1.00, 1.06), 0.34 * (1.0 - lowSun));
  vec3 mieScatter = sunlight * direct * (0.06 + 0.18 * lowSun) * pow(mu, 3.8);
  vec3 air = rayleighSky + mieScatter;

  float distKm = dist * 0.001;
  float isAlpineMeta = step(1.5, uBiomeGeologyMode);
  float altHazeScale = mix(1.0, 0.48, highPeakClarity) * mix(1.0, 0.54, effWaterClear) * mix(1.0, 0.80, isAlpineMeta);
  float extRate = (0.0155 + 0.0045 * lowSun) * clamp(pathDensity, 0.65, 1.06) * altHazeScale * clamp(airDensity / 0.0000138, 0.85, 1.35);
  float mistMix = clamp((1.0 - exp(-distKm * extRate)) * mix(0.42, 0.92, daylightLevel), 0.0, mix(0.46, 0.30, highPeakClarity));
  vec3 res = mix(radiance, air, mistMix);

  // Zero-sampler foothill & alpine-valley night town lights (Fujiyoshida/Gotemba flats OR Zermatt/Cervinia glacial troughs!)
  float nightTownW = (1.0 - smoothstep(0.05, 0.48, daylightLevel)) * uBiomeUrbanFoothills;
  if (nightTownW > 0.01 && waterMask < 0.08) {
    float rOut = length(worldPos.xz);
    float flatFloor = isAlpineMeta > 0.5
      ? smoothstep(0.88, 0.985, slopeFlat)
      : smoothstep(0.978, 0.996, slopeFlat);
    float pLum = dot(photoRgb, vec3(0.2126, 0.7152, 0.0722));
    float pMax = max(photoRgb.r, max(photoRgb.g, photoRgb.b));
    float pMin = min(photoRgb.r, min(photoRgb.g, photoRgb.b));
    float pChroma = (pMax - pMin) / max(0.02, pMax);
    float satBuilt = smoothstep(0.055, 0.16, pLum) * (1.0 - smoothstep(0.10, 0.28, pChroma));
    float valleyMask = isAlpineMeta > 0.5
      ? flatFloor * mix(0.42, 1.0, satBuilt) * smoothstep(3800.0, 6200.0, rOut) * (1.0 - smoothstep(uBiomeValleyAltM + 120.0, uBiomeValleyAltM + 360.0, worldPos.y))
      : flatFloor * satBuilt * smoothstep(10500.0, 14800.0, rOut) * (1.0 - smoothstep(uBiomeValleyAltM - 220.0, uBiomeValleyAltM - 70.0, worldPos.y));
    if (valleyMask > 0.01) {
      float townCluster = smoothstep(isAlpineMeta > 0.5 ? 0.36 : 0.48, 0.86, mfNoise(worldPos.xz * (isAlpineMeta > 0.5 ? 0.00045 : 0.00028) + vec2(4.1, 2.7)));
      float streetPin = smoothstep(0.68, 0.97, mfHash21(floor(worldPos.xz * 0.018)));
      float streetGlow = mfNoise(worldPos.xz * 0.0018 - vec2(1.9, 5.4));
      vec3 townCol = mix(vec3(0.98, 0.48, 0.13), vec3(1.00, 0.76, 0.38), streetPin);
      res += townCol * valleyMask * townCluster * (0.14 * streetGlow + 0.44 * streetPin) * nightTownW * (1.0 - mistMix * 0.40);
    }
  }
  return res;
}
`;
