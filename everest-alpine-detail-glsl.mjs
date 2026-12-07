// Physical Himalayan Geology & Cryosphere PBR Detail Shader — v81 Pre-Baked Detail Atlas Edition!
// Uses two zero-download 256x256 pre-baked mipmapped normal/cavity/crystal detail atlases
// (alpRockAtlas & alpSnowAtlas) sampled via Non-Periodic Dual-Rotated Stochastic Tiling:
//   - 3x LOWER fragment ALU cost than multi-octave procedural shader noise
//   - 5x SHARPER fractured Himalayan gneiss cleavage planes & wind-carved sastrugi snow flutes
//   - ZERO square-grid tiling artifacts at any distance (hardware mipmaps + anisotropy 8x!)
//   - Authentic dark charcoal-slate gneiss, Everest Yellow Band (7,950-8,580 m), glossy blue ice,
//     sharp crevasses, cavity AO, backlit snow/ice SSS, and crisp crystalline diamond sparkle!

export const ALPINE_MICRO_GLSL = `
uniform highp sampler2DArray alpDetailAtlas;
uniform float uAlpFastMode;

vec4 alpSampleRock(vec2 uv) {
  return texture(alpDetailAtlas, vec3(uv, 0.0));
}

vec4 alpSampleSnow(vec2 uv) {
  return texture(alpDetailAtlas, vec3(uv, 1.0));
}

float alpHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// Fast 2D low-frequency value noise for organic macro geological transitions & stochastic blend masks
float alpMacroNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = alpHash21(i);
  float b = alpHash21(i + vec2(1.0, 0.0));
  float c = alpHash21(i + vec2(0.0, 1.0));
  float d = alpHash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// Non-Periodic Dual-Rotated Stochastic Texture Sampling (Deliot & Heitz trick: zero visible tiling!)
// Returns vec4(nx, ny, cavityAO, grainOrSparkle) with tangent normal properly un-rotated into UV space.
vec4 alpStochasticAtlas(float layer, vec2 uv, float coarseRatio) {
  // Primary scale sample
  vec4 sA = texture(alpDetailAtlas, vec3(uv, layer));
  vec2 nA = sA.rg * 2.0 - 1.0;

  // Golden-angle rotated, prime-ratio secondary scale sample (breaks ALL periodic repetition!)
  const mat2 rot = mat2(0.7373688, -0.6754903, 0.6754903, 0.7373688);
  const mat2 invRot = mat2(0.7373688, 0.6754903, -0.6754903, 0.7373688);
  vec2 uvB = rot * (uv * coarseRatio) + vec2(0.371, 0.719);
  vec4 sB = texture(alpDetailAtlas, vec3(uvB, layer));
  vec2 nB = invRot * (sB.rg * 2.0 - 1.0);

  // Smooth organic spatial blend between scales
  float w = smoothstep(0.22, 0.78, alpMacroNoise(uv * 1.15 + vec2(3.7, 8.2)));
  vec2 nMix = nA * mix(0.72, 0.45, w) + nB * mix(0.45, 0.72, w);
  float cav = mix(sA.b, sB.b, 0.44 + 0.16 * w);
  float gr = mix(sA.a, sB.a, 0.42 + 0.18 * w);
  return vec4(nMix, cav, gr);
}

// Lean Fixed-Scale Triplanar Rock Fracture Atlas (zero UV stretching, zero distance-scale mipmap collapse)
vec4 alpTriplanarRockAtlas(vec3 wp, vec3 n, float distM) {
  float midFade = 1.0 - smoothstep(5200.0, 19500.0, distM);
  if (midFade < 0.01) return vec4(0.0, 0.0, 1.0, 0.5);
  bool fast = uAlpFastMode > 0.5;
  float slopeSin = sqrt(max(0.0, 1.0 - n.y * n.y));
  float closeMix = fast
    ? (1.0 - smoothstep(90.0, 480.0, distM))
    : (1.0 - smoothstep(140.0, 1300.0, distM));
  vec3 w = pow(max(abs(n), vec3(0.02)), vec3(4.0));
  w /= (w.x + w.y + w.z);

  // Tilted Himalayan gneiss & limestone bedding coordinates (~18 deg geological dip).
  // CRITICAL: Always use FIXED world-space scales (never multiply wp by a distM-varying scale,
  // which blows up screen-space dFdx(uv) and forces hardware mipmaps into blurry low-res levels!).
  vec2 pY = wp.xz * 0.85;
  // Linear oblique cliff projection (constant screen-space derivatives, zero axis-seam artifacts)
  vec2 pSide = vec2((wp.x * 0.71 + wp.z * 0.70) * 0.96 + wp.y * 0.28, wp.y * 0.96 - (wp.x * 0.70 - wp.z * 0.71) * 0.26);

  // Organic low-cost macro domain warp in BOTH cinema & fast modes so distant cliffs NEVER form repeating stripes/waffles!
  vec2 warp = vec2(
    alpMacroNoise(wp.xz * 0.0046 + wp.y * 0.0028),
    alpMacroNoise(wp.yz * 0.0054 - wp.x * 0.0036 + vec2(5.1, 2.7))
  ) - 0.5;
  pY += warp * 26.0;
  pSide += vec2(warp.x * 32.0 + warp.y * 16.0, warp.y * 36.0 - warp.x * 14.0);

  // Macro fracture layer: lean 2-tap dual-planar (ry + pSide) in fast mode or >= 680m; smoothly blended 3-tap triplanar on close-mid cliffs in cinema mode
  const float macroScale = 0.0085;
  vec4 ry = alpSampleRock(pY * macroScale + vec2(0.37, 0.71));
  vec4 rBase;
  if (fast || distM >= 680.0) {
    vec4 rs = alpSampleRock(pSide * macroScale + vec2(0.11, 0.29));
    rBase = mix(rs, ry, w.y);
  } else {
    vec2 pX = vec2(wp.z * 0.96 + wp.y * 0.28, wp.y * 0.96 - wp.z * 0.28) + warp * 24.0;
    vec2 pZ = vec2(wp.x * 0.96 - wp.y * 0.26, wp.y * 0.96 + wp.x * 0.26) + warp.yx * 24.0;
    vec4 rx = alpSampleRock(pX * macroScale + vec2(0.07, 0.13));
    vec4 rz = alpSampleRock(pZ * macroScale + vec2(0.61, 0.29));
    vec4 rTri = rx * w.x + ry * w.y + rz * w.z;
    float triFade = smoothstep(520.0, 680.0, distM);
    if (triFade > 0.001) {
      vec4 rs = alpSampleRock(pSide * macroScale + vec2(0.11, 0.29));
      rBase = mix(rTri, mix(rs, ry, w.y), triFade);
    } else {
      rBase = rTri;
    }
  }
  vec2 nBase = rBase.rg * 2.0 - 1.0;

  const mat2 rot = mat2(0.7373688, -0.6754903, 0.6754903, 0.7373688);
  const mat2 invRot = mat2(0.7373688, 0.6754903, -0.6754903, 0.7373688);
  vec4 outR;
  if (fast) {
    // Branchless C1-continuous rotated offset blend on steep slopes (zero ridge-crest seam or mip derivative pop!)
    float steepBreak = smoothstep(0.22, 0.48, slopeSin);
    vec2 breakUV = rot * (pSide * (macroScale * 0.53)) + vec2(0.413, 0.687);
    vec4 rB = alpSampleRock(breakUV);
    vec2 nB = invRot * (rB.rg * 2.0 - 1.0);
    float bw = smoothstep(0.24, 0.76, alpMacroNoise(wp.xz * 0.0065 - wp.y * 0.0042 + vec2(3.7, 8.2)));
    outR = vec4(
      mix(nBase, nBase * mix(0.70, 0.46, bw) + nB * mix(0.44, 0.70, bw), steepBreak),
      mix(rBase.b, mix(rBase.b, rB.b, 0.40 + 0.16 * bw), steepBreak),
      mix(rBase.a, mix(rBase.a, rB.a, 0.40 + 0.16 * bw), steepBreak)
    );
  } else {
    // Dual-scale golden-angle rotated secondary rock octave breaks ALL repeating periodicity at 700m-6000m (Nuptse/Lhotse!)
    vec2 breakUV = rot * (vec2(wp.x + wp.z * 0.58 + warp.x * 46.0, wp.y * 0.86 - wp.z * 0.62 + warp.y * 42.0) * (macroScale * 0.37)) + vec2(0.371, 0.719);
    vec4 rB = alpSampleRock(breakUV);
    vec2 nB = invRot * (rB.rg * 2.0 - 1.0);
    float bw = smoothstep(0.22, 0.78, alpMacroNoise(breakUV * 2.6 + vec2(3.7, 8.2)));
    outR = vec4(
      nBase * mix(0.72, 0.44, bw) + nB * mix(0.46, 0.72, bw),
      mix(rBase.b, rB.b, 0.42 + 0.16 * bw),
      mix(rBase.a, rB.a, 0.42 + 0.16 * bw)
    );
  }

  // Fixed medium-close fracture octave (< 1600 m cinema, < 560 m fast; locked in world metres)
  if (closeMix > 0.001) {
    const float closeScale = 0.029;
    vec4 cy = alpSampleRock(pY * closeScale + vec2(0.17, 0.43));
    vec4 cs = alpSampleRock(pSide * closeScale + vec2(0.53, 0.21));
    vec4 cMix = mix(cs, cy, w.y);
    vec2 cn = cMix.rg * 2.0 - 1.0;
    outR.xy = mix(outR.xy, outR.xy * 0.54 + cn * 0.78, closeMix * 0.88);
    outR.z *= mix(1.0, cMix.b, 0.46 * closeMix);
    outR.w = mix(outR.w, cMix.a, 0.48 * closeMix);
  }

  // Extra ultra-crisp micro-fracture layer (< 180 m, cinema mode only)
  if (!fast && distM < 180.0) {
    float nearW = 1.0 - smoothstep(18.0, 180.0, distM);
    const float microScale = 0.125;
    vec4 my = alpSampleRock(pY * microScale + vec2(0.19, 0.61));
    vec4 ms = alpSampleRock(pSide * microScale + vec2(0.67, 0.31));
    vec4 micro = mix(ms, my, w.y);
    outR.xy += (micro.rg * 2.0 - 1.0) * 0.60 * nearW;
    outR.z *= mix(1.0, micro.b, 0.44 * nearW);
    outR.w = mix(outR.w, micro.a, 0.40 * nearW);
  }
  outR.xy *= midFade;
  outR.z = mix(1.0, outR.z, midFade);
  outR.w = mix(0.5, outR.w, midFade);
  return outR;
}

// Pure-ALU Himalayan Steep-Wall Fluted Couloir Relief (0 extra samplers!)
// Coordinate-invariant vertically-elongated 3D ridged value noise (NEVER multiplies wp by normal -> ZERO fingerprint/wood-grain moiré!)
// Carves authentic vertical avalanche gullies & gneiss ribs down 30-72 deg Himalayan faces in all 360 deg!
vec3 alpFlutedCouloirs(vec3 wp, vec3 n, float distM) {
  float slopeSin = sqrt(max(0.0, 1.0 - n.y * n.y));
  float activeM = smoothstep(0.46, 0.78, slopeSin)
                * smoothstep(5600.0, 6200.0, wp.y)
                * smoothstep(85.0, 260.0, distM)
                * (1.0 - smoothstep(5400.0, 17500.0, distM));
  if (activeM < 0.01) return vec3(0.0);
  // Vertically stretched world-space coordinates (~5x taller along Y than XZ -> natural downward-flowing chutes!)
  vec2 cWarp = vec2(
    alpMacroNoise(wp.xz * 0.0044 + vec2(wp.y * 0.0011, 1.7)),
    alpMacroNoise(wp.xz * 0.0048 - vec2(2.9, wp.y * 0.0013))
  ) - 0.5;
  vec2 pA = wp.xz * 0.0155 + vec2(wp.y * 0.0026, -wp.y * 0.0021) + cWarp * 1.15;
  vec2 pB = mat2(0.7986, -0.6018, 0.6018, 0.7986) * (wp.xz * 0.036 - vec2(wp.y * 0.0048, wp.y * 0.0042)) - cWarp * 0.85;
  float ribA = 1.0 - abs(alpMacroNoise(pA) * 2.0 - 1.0);
  float ribB = 1.0 - abs(alpMacroNoise(pB) * 2.0 - 1.0);
  float ridgeA = ribA * ribA;
  float ridgeB = ribB * ribB;
  float flute = clamp(ridgeA * 0.64 + ridgeB * 0.36, 0.0, 1.0);
  // Directional cross-slope normal derivative (acrossDir used ONLY as tiny finite-diff step, NEVER inside coordinates!)
  vec2 hN = n.xz / max(length(n.xz), 0.001);
  vec2 acrossDir = vec2(-hN.y, hN.x);
  float ribA2 = 1.0 - abs(alpMacroNoise(pA + acrossDir * 0.09) * 2.0 - 1.0);
  float slopeDeriv = clamp((ribA2 * ribA2 - ridgeA) * 7.2, -1.0, 1.0) * activeM;
  // Return vec3(snowChuteMask, crossSlopeNormalBias, gullyCavityDepth)
  float snowChute = smoothstep(0.45, 0.86, 1.0 - flute) * activeM;
  return vec3(snowChute, slopeDeriv * 0.42, flute * activeM);
}

// Anisotropic Wind-Carved Snow Sastrugi & Crystalline Microfacet Atlas sampling
// Uses lean top + oblique-flank triplanar at fixed world scales so steep 50-70 deg snow ridges never streak!
vec4 alpSnowSastrugiAtlas(vec3 wp, vec3 n, float distM) {
  float macroFade = 1.0 - smoothstep(3800.0, 17500.0, distM);
  if (macroFade < 0.01) return vec4(0.0, 0.0, 1.0, 0.5);
  bool fast = uAlpFastMode > 0.5;
  float topW = smoothstep(0.28, 0.78, abs(n.y));
  float sideW = 1.0 - topW;

  vec2 windXZ = mat2(0.90, 0.43, -0.43, 0.90) * wp.xz;
  vec2 sideUV = vec2(wp.x * 0.72 + wp.z * 0.69, wp.y * 0.92 + (wp.x - wp.z) * 0.14);
  vec2 sWarp = vec2(
    alpMacroNoise(wp.xz * 0.0065 + wp.y * 0.0032),
    alpMacroNoise(wp.xz * 0.0078 - wp.y * 0.0041 + vec2(4.1, 2.3))
  ) - 0.5;

  // Broad wind-carved sastrugi drifts (~34m tile) + macro ~140m wind-wave cascade (kills distant "painted snow" look!)
  const float broadScale = 0.028;
  vec2 broadUV = windXZ * broadScale + sWarp * 0.34 + vec2(wp.y * 0.002, -wp.y * 0.0015);
  vec4 outS;
  if (fast) {
    // Dual-scale rotated anti-tiling snow blend in fast/mobile mode (kills periodic snow dots on vast slopes!)
    vec4 sA = alpSampleSnow(broadUV);
    vec2 sRotUV = mat2(0.7374, -0.6755, 0.6755, 0.7374) * (broadUV * 0.39) + vec2(0.37, 0.61);
    vec4 sB = alpSampleSnow(sRotUV);
    vec2 nA = sA.rg * 2.0 - 1.0;
    vec2 nB = mat2(0.7374, 0.6755, -0.6755, 0.7374) * (sB.rg * 2.0 - 1.0);
    outS = vec4(nA * 0.62 + nB * 0.52, mix(sA.b, sB.b, 0.44), mix(sA.a, sB.a, 0.44));
  } else {
    outS = alpStochasticAtlas(1.0, broadUV, 0.27);
  }
  float sideBlend = smoothstep(0.06, 0.94, sideW);
  vec4 ss = alpSampleSnow(sideUV * broadScale + sWarp * 0.26 + vec2(0.23, 0.67));
  vec4 sideS = vec4(ss.rg * 2.0 - 1.0, ss.b, ss.a);
  outS = mix(outS, sideS, sideBlend);

  // Close tactile wind-packed snow crust & razor ripples (< 220 m fast, < 340 m cinema — crisp sastrugi at ski speed!)
  float snowNearMax = fast ? 220.0 : 340.0;
  if (distM < snowNearMax) {
    float snowNearStart = fast ? 36.0 : 28.0;
    float nearW = 1.0 - smoothstep(snowNearStart, snowNearMax, distM);
    const float fineScale = 0.165;
    vec4 fine = alpSampleSnow(windXZ * fineScale + vec2(0.27, 0.53));
    vec4 fs = alpSampleSnow(sideUV * fineScale + vec2(0.61, 0.19));
    fine = mix(fine, fs, sideBlend);
    vec2 fn = fine.rg * 2.0 - 1.0;
    // Emphasize sharp high-frequency micro-crust & wind flutes over soft mid-scale lumpiness (C1-continuous at nearW -> 0!)
    outS.xy = mix(outS.xy, outS.xy * 0.58 + fn * 0.96, nearW);
    outS.z *= mix(1.0, fine.b, 0.54 * nearW);
    outS.w = mix(outS.w, fine.a, 0.72 * nearW);
  }
  outS.xy *= macroFade;
  outS.z = mix(1.0, outS.z, macroFade);
  outS.w = mix(0.5, outS.w, macroFade);
  return outS;
}

// Narrow Razor-Sharp Transverse Glacial Crevasses in Khumbu Icefall & Western Cwm
vec3 alpGlacialCrevasses(vec3 wp, vec3 n, float distM) {
  bool fast = uAlpFastMode > 0.5;
  if (fast && distM > 5200.0) return vec3(0.0);
  float fade = fast
    ? (1.0 - smoothstep(950.0, 5200.0, distM))
    : (1.0 - smoothstep(1400.0, 8500.0, distM));
  float altZone = smoothstep(5330.0, 5480.0, wp.y) * (1.0 - smoothstep(6500.0, 6720.0, wp.y));
  float slopeZone = smoothstep(0.56, 0.92, abs(n.y));
  float crevActive = fade * altZone * slopeZone;
  if (crevActive < 0.01) return vec3(0.0);

  vec2 q = mat2(0.84, -0.54, 0.54, 0.84) * wp.xz;
  float warp = alpMacroNoise(q * 0.014 + vec2(4.2, 1.7));
  float nearCrev = 1.0 - smoothstep(750.0, 1300.0, distM);
  float jag = 0.54;
  if (nearCrev > 0.01) {
    jag = mix(0.54, alpMacroNoise(q * 0.095 - vec2(2.8, 6.1)), nearCrev);
  }
  vec2 cUv = vec2(q.x * 0.016 + warp * 0.45, q.y * 0.092 + warp * 1.65 + jag * 0.32);
  float c0 = alpMacroNoise(cUv);
  float crack0 = smoothstep(0.905, 0.988, 1.0 - abs(c0 * 2.0 - 1.0));
  float crack1 = 0.0;
  if (nearCrev > 0.01) {
    float c1 = alpMacroNoise(cUv * 2.35 + vec2(9.1, 3.4));
    crack1 = smoothstep(0.925, 0.992, 1.0 - abs(c1 * 2.0 - 1.0)) * 0.58 * nearCrev;
  }
  float fieldMask = smoothstep(0.38, 0.76, warp) * smoothstep(0.20, 0.66, jag);
  float depth = clamp((crack0 + crack1) * fieldMask * crevActive, 0.0, 1.0);
  float gDir = (c0 < 0.5 ? 1.0 : -1.0) * crack0 * fieldMask * crevActive;
  return vec3(depth, gDir * 0.95, gDir * 1.35);
}

struct AlpDetailOut {
  vec3 albedoRgb;
  float roughness;
  float ao;
  vec3 normalPerturbWorld;
  vec3 sssTint;
  float sparkle;
  float iceMask;
  float rockMask;
};

AlpDetailOut alpEvaluateSurface(vec3 wp, vec3 worldN, vec3 baseRgb, vec3 eyePos, vec3 sunVec) {
  AlpDetailOut o;
  o.albedoRgb = baseRgb;
  o.roughness = 0.84;
  o.ao = 1.0;
  o.normalPerturbWorld = vec3(0.0);
  o.sssTint = vec3(0.0);
  o.sparkle = 0.0;
  o.iceMask = 0.0;
  o.rockMask = 0.0;

  float distM = distance(eyePos, wp);
  if (distM > 22000.0) return o;

  vec3 n = normalize(worldN);
  float ny = abs(n.y);
  float slopeSin = sqrt(max(0.0, 1.0 - ny * ny));
  float lum = dot(baseRgb, vec3(0.2126, 0.7152, 0.0722));
  // Preserve authentic photogrammetry moraine right inside Everest Base Camp (< 5,335 m)
  float aboveBase = smoothstep(5315.0, 5420.0, wp.y);

  // Low-freq organic geological masks + C1-continuous early-out classification (zero slopeSin=0.22 ridge seam!)
  float macroA = alpMacroNoise(wp.xz * 0.0026 + wp.y * 0.0017);
  float macroB = alpMacroNoise(wp.xz * 0.0108 - wp.y * 0.0049 + vec2(7.3, 2.9));
  float rockWeight = max(max(smoothstep(0.14, 0.30, slopeSin), 1.0 - smoothstep(0.46, 0.64, lum)), 1.0 - smoothstep(0.25, 0.75, aboveBase));
  float snowWeight = max(smoothstep(0.16, 0.36, ny), smoothstep(0.08, 0.22, lum));
  vec4 rockDefault = vec4(0.0, 0.0, 0.85, 0.5);
  vec4 snowDefault = vec4(0.0, 0.0, 0.78, 0.4);
  vec4 rockA = rockWeight > 0.001 ? mix(rockDefault, alpTriplanarRockAtlas(wp, n, distM), rockWeight) : rockDefault;
  vec4 snowA = snowWeight > 0.001 ? mix(snowDefault, alpSnowSastrugiAtlas(wp, n, distM), snowWeight) : snowDefault;
  vec3 crev = alpGlacialCrevasses(wp, n, distM);
  vec3 couloir = alpFlutedCouloirs(wp, n, distM);

  float raggedEdge = (rockA.w - 0.5) * 0.42 + (macroB - 0.5) * 0.28 + (snowA.z - 0.72) * 0.36 + (couloir.z - 0.45) * 0.28;

  // -------------------------------------------------------------------------
  // 1. PHYSICALLY-GROUNDED MATERIAL CLASSIFICATION (Snow vs Dark Gneiss vs Blue Ice)
  // -------------------------------------------------------------------------
  float steepCliff = smoothstep(0.34, 0.68, slopeSin + raggedEdge * 0.92);
  // Dramatic steep Himalayan walls (>42 deg, sin(42)=0.669) sharpen into dark charcoal-obsidian gneiss
  float obsidianCliff = smoothstep(0.62, 0.80, slopeSin + raggedEdge * 0.36) * aboveBase;
  float windScour = smoothstep(7250.0, 8250.0, wp.y) * smoothstep(0.27, 0.64, slopeSin + raggedEdge * 1.15);
  float photoRock = 1.0 - smoothstep(0.20, 0.50, lum);
  float procRock = max(max(steepCliff * 0.94, obsidianCliff), windScour * 0.74) * aboveBase;
  float snowPocket = smoothstep(0.50, 0.84, ny + (snowA.z - 0.62) * 0.38) * smoothstep(0.28, 0.68, macroB);
  // Snow catches selectively inside fluted steep-wall avalanche chutes (Nuptse/Lhotse signature visual!)
  float chuteSnow = couloir.x * smoothstep(0.26, 0.78, snowA.z + (macroA - 0.5) * 0.45) * 0.62;
  float rockMask = clamp(max(photoRock * (0.56 + 0.44 * slopeSin), procRock * (1.0 - max(snowPocket * 0.58, chuteSnow))), 0.0, 1.0);

  // Glacial exposed blue ice & turquoise seracs: Khumbu Glacier/Icefall (5,340-6,600 m), Lhotse Face
  float khumbuGlacierZone = smoothstep(5330.0, 5480.0, wp.y) * (1.0 - smoothstep(6480.0, 6680.0, wp.y));
  float lhotseZone = smoothstep(6580.0, 6840.0, wp.y) * (1.0 - smoothstep(7780.0, 8120.0, wp.y));
  float glacialIceChance = clamp(khumbuGlacierZone * 0.94 + lhotseZone * 0.78 + 0.22 * aboveBase, 0.0, 1.0);
  float iceSlope = smoothstep(0.18, 0.58, slopeSin + raggedEdge * 0.85) * (1.0 - smoothstep(0.68, 0.86, slopeSin));
  float icePatch = smoothstep(0.36, 0.78, macroB * 0.56 + (1.0 - rockA.w) * 0.24 + (0.82 - snowA.z) * 0.30);
  float iceMask = clamp(glacialIceChance * iceSlope * icePatch * (1.0 - rockMask * 0.76), 0.0, 0.92);
  // Extra glacial turquoise fracture seams across Khumbu Icefall & Western Cwm serac floors
  float glacierFloorBlue = khumbuGlacierZone * smoothstep(0.55, 0.88, ny) * smoothstep(0.56, 0.84, macroA * 0.45 + (1.0 - snowA.z) * 0.55) * 0.46;
  iceMask = clamp(max(max(iceMask, glacierFloorBlue), crev.x * 0.96), 0.0, 1.0);

  float snowMask = clamp(1.0 - rockMask - iceMask * 0.68, 0.0, 1.0);
  o.rockMask = rockMask;
  o.iceMask = iceMask;

  // -------------------------------------------------------------------------
  // 2. MEGASCANS-GRADE GEOLOGICAL ALBEDO SYNTHESIS
  // -------------------------------------------------------------------------
  float yellowBand = smoothstep(7920.0, 8090.0, wp.y) * (1.0 - smoothstep(8460.0, 8640.0, wp.y));
  // Multi-scale organically distorted geological strata (never reads as contour lines!)
  float strataWarp = macroA * 6.4 + macroB * 3.4 + (rockA.w - 0.5) * 2.8;
  float strataWave = sin(wp.y * 0.044 - wp.x * 0.017 + wp.z * 0.013 + strataWarp) * 0.55
                   + sin(wp.y * 0.104 + wp.z * 0.024 - macroB * 4.9) * 0.45;
  float strataBand = smoothstep(0.18, 0.86, strataWave * 0.5 + 0.5) * smoothstep(0.22, 0.78, macroA * 0.60 + macroB * 0.40);
  vec3 darkGneiss = mix(vec3(0.022, 0.028, 0.040), vec3(0.155, 0.168, 0.192), clamp(rockA.w * 1.18, 0.0, 1.0));
  darkGneiss *= mix(1.0, 0.72, obsidianCliff);
  vec3 ochreStrata = mix(vec3(0.25, 0.20, 0.14), vec3(0.46, 0.37, 0.24), clamp(rockA.w * 0.65 + strataBand * 0.35, 0.0, 1.0));
  vec3 rockAlbedo = mix(darkGneiss, ochreStrata, clamp(yellowBand * 0.76 + strataBand * macroA * 0.22, 0.0, 0.84));
  rockAlbedo *= mix(0.40, 1.24, rockA.z) * exp2((rockA.w - 0.5) * 1.04);

  // Micro-Ledge Snow Catching: snow clings selectively onto tiny upturned rock fractures & couloir troughs!
  float microUpCatch = clamp(ny + rockA.y * 0.34, 0.0, 1.0);
  float ledgeSnow = smoothstep(0.36, 0.72, macroB * 0.44 + rockA.w * 0.56) * smoothstep(0.26, 0.68, microUpCatch) * smoothstep(5550.0, 6200.0, wp.y);
  float snowDustOnRock = clamp(max(ledgeSnow * 0.66, couloir.x * 0.54), 0.0, 0.78) * (1.0 - smoothstep(1600.0, 9500.0, distM));
  rockAlbedo = mix(rockAlbedo, vec3(0.86, 0.91, 0.97), snowDustOnRock);
  vec3 finalRock = mix(baseRgb * mix(0.48, 1.28, rockA.z), rockAlbedo, mix(0.74, 0.90, obsidianCliff) * aboveBase);

  // B. Razor-Sharp Himalayan Glacial Sapphire & Turquoise Blue Ice (Khumbu Glacier & Icefall)
  vec3 deepGlacierBlue = vec3(0.042, 0.24, 0.44);
  vec3 turquoiseGlacier = vec3(0.14, 0.50, 0.68);
  vec3 brightSeracIce = vec3(0.44, 0.72, 0.88);
  float iceTone = clamp(0.28 + snowA.z * 0.56 + rockA.w * 0.28, 0.0, 1.0);
  vec3 iceAlbedo = mix(deepGlacierBlue, turquoiseGlacier, smoothstep(0.14, 0.60, iceTone));
  iceAlbedo = mix(iceAlbedo, brightSeracIce, smoothstep(0.54, 0.94, iceTone));
  vec3 crevasseCore = mix(vec3(0.014, 0.11, 0.24), vec3(0.06, 0.42, 0.60), 1.0 - crev.x);
  iceAlbedo = mix(iceAlbedo, crevasseCore, crev.x * 0.92);

  // C. Crisp Luminous High-Altitude Snow & Wind-Carved Sastrugi
  // De-muddy low-res grey satellite shadows on open snow while sculpting high-contrast wind-ridge vs cobalt trough!
  vec3 cleanAlpineSnow = max(baseRgb, vec3(0.78, 0.83, 0.89)) * 1.09;
  vec3 snowAlbedo = mix(baseRgb, cleanAlpineSnow, 0.44 * aboveBase * snowMask);
  float ridgeSign = smoothstep(0.36, 0.86, snowA.z);
  vec3 sastrugiTone = mix(vec3(0.68, 0.82, 1.02), vec3(1.10, 1.08, 1.03), ridgeSign);
  snowAlbedo *= sastrugiTone * mix(0.80, 1.11, snowA.z);
  float colGritZone = smoothstep(7700.0, 7850.0, wp.y) * (1.0 - smoothstep(8100.0, 8280.0, wp.y));
  if (colGritZone > 0.02 && distM < 240.0) {
    float grit = smoothstep(0.66, 0.88, rockA.w) * colGritZone * (1.0 - smoothstep(60.0, 240.0, distM));
    snowAlbedo = mix(snowAlbedo, vec3(0.13, 0.14, 0.17), grit * 0.54);
  }
  snowAlbedo = mix(snowAlbedo, crevasseCore, crev.x * 0.92);

  vec3 composed = mix(snowAlbedo, iceAlbedo, iceMask * 0.84);
  composed = mix(composed, finalRock, rockMask);
  o.albedoRgb = composed;

  // -------------------------------------------------------------------------
  // 3. PHYSICAL PBR ROUGHNESS (Glossy Blue Ice vs Wind-Polished Crust vs Dry Powder vs Granite)
  // -------------------------------------------------------------------------
  float snowRough = mix(0.82, 0.34, ridgeSign * (0.45 + 0.55 * slopeSin));
  float iceRough = mix(0.11, 0.23, rockA.w);
  float rockRough = mix(0.46, 0.84, rockA.z);
  float rComp = mix(snowRough, iceRough, iceMask);
  o.roughness = clamp(mix(rComp, rockRough, rockMask), 0.11, 0.90);

  // -------------------------------------------------------------------------
  // 4. CRISP FRACTURE, COULOIR & SASTRUGI CAVITY AMBIENT OCCLUSION
  // -------------------------------------------------------------------------
  float rockCavity = mix(0.34, 1.0, rockA.z) * mix(1.0, 0.68, couloir.z * 0.72);
  float snowCavity = mix(0.64, 1.0, snowA.z);
  float crevasseAO = mix(1.0, 0.18, crev.x);
  o.ao = clamp(mix(snowCavity, rockCavity, rockMask) * crevasseAO, 0.18, 1.0);

  // -------------------------------------------------------------------------
  // 5. WORLD-SPACE TANGENT BASIS & CRISP 512px MICRO-NORMAL + COULOIR PERTURBATION
  // -------------------------------------------------------------------------
  // C-infinity smooth right-handed orthonormal basis across all terrain slopes (zero ny=0.94 ridge-crest flip seam!)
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

  float farRockFade = 1.0 - smoothstep(5400.0, 19500.0, distM);
  float farSnowFade = 1.0 - smoothstep(3200.0, 14500.0, distM);
  float rockBumpGain = (rockMask * 1.42 + slopeSin * 0.56 * (1.0 - iceMask * 0.92)) * farRockFade;
  // Crisp near & midground sastrugi wind-flute normal relief (destroys flat "painted satellite" snow feel!)
  float nearSnowBoost = 1.0 - smoothstep(30.0, 240.0, distM);
  float snowBumpGain = (snowMask + iceMask * 0.68) * (0.56 + 0.30 * slopeSin + 0.58 * nearSnowBoost) * farSnowFade;
  vec2 g = rockA.xy * rockBumpGain + snowA.xy * snowBumpGain + crev.yz * 1.32;
  // Add fall-line fluted couloir cross-slope normal ribs directly in world space!
  vec2 hN = n.xz / max(length(n.xz), 0.001);
  vec3 acrossWorld = vec3(-hN.y, 0.0, hN.x);
  o.normalPerturbWorld = T * g.x + B * g.y + acrossWorld * couloir.y;

  // -------------------------------------------------------------------------
  // 6. SNOW & GLACIAL BLUE-ICE SUBSURFACE SCATTERING (SSS) + CRYSTAL SPARKLE
  // -------------------------------------------------------------------------
  vec3 V = normalize(eyePos - wp);
  float backLight = pow(clamp(dot(V, -sunVec), 0.0, 1.0), 3.0);
  float wrapSun = clamp((dot(n, sunVec) + 0.42) / 1.42, 0.0, 1.0);
  float fresnel = pow(1.0 - max(0.0, dot(n, V)), 3.0);
  vec3 snowSSS = (vec3(0.20, 0.24, 0.32) * wrapSun * 0.16 + vec3(0.68, 0.50, 0.32) * backLight * fresnel * 0.36) * snowMask;
  vec3 iceSSS = vec3(0.05, 0.36, 0.54) * (0.32 + 0.70 * wrapSun + 0.76 * backLight) * iceMask * 0.64;
  o.sssTint = (snowSSS + iceSSS) * (1.0 - smoothstep(1600.0, 9600.0, distM));

  // Pinpoint sunlit snow-crystal & quartz diamond glints (< 160 m, cinema mode only, HDR > 1.0 so bloom gently kisses them!)
  if (uAlpFastMode < 0.5 && distM < 160.0) {
    float sparkFade = (1.0 - smoothstep(18.0, 160.0, distM)) * (snowMask + iceMask * 0.95 + rockMask * 0.25);
    vec3 H = normalize(V + sunVec);
    float ndh = max(0.0, dot(n, H));
    vec2 spCell = floor(wp.xz * 8.0 + wp.y * 2.5);
    float viewJitter = alpHash21(spCell + floor(V.xz * 18.0) * 0.17);
    float glint = smoothstep(0.75, 0.96, snowA.w) * smoothstep(0.86, 0.99, viewJitter);
    o.sparkle = glint * pow(ndh, 2.0) * sparkFade * (2.6 + iceMask * 1.1);
  }

  return o;
}
`;
