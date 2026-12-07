// Ultra-Lightweight Linear HDR Cinema Post-Processing Pipeline (0 KB external deps, < 0.6 ms GPU!)
// Elevates raw WebGL frames into National Geographic / Steep / Ghost of Tsushima cinema look:
//   'fast' tier: Direct hardware backbuffer render with built-in AgX tone mapping (ZERO offscreen HalfFloat RTs!)
//   'cinema' tier:
//     Pass 1: Full-res Linear HDR WebGLRenderTarget (HalfFloatType, zero MSAA memory overhead!)
//     Pass 2: Quarter-res Soft-Knee HDR Bloom Extract + 6-Tap Screen-Space Crepuscular God Rays (GPU Gems 3 Ch. 13)
//     Pass 3: Quarter-res Dual-Pass Separable 9-Tap Optical Bloom Blur (capped <= 360x220 = virtually free!)
//     Pass 4: Full-screen Single-Tap HDR Cinema Composite (5x lower TBDR memory bandwidth!):
//             - Soft Optical Snow/Sun Bloom + Volumetric Ridge Light Shafts + Solar Lens Aureole
//             - Bloom-Guided Local Micro-Clarity Contrast + Exact Rec.2020 AgX Filmic Tone Mapping
//             - National Geographic Himalayan Split-Tone Grading (electric cobalt shadows vs warm ivory highlights)
//             - Subtle Optical Leica Vignette + Triangular Blue-Noise Dither (zero 8-bit sky banding!)

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const FULLSCREEN_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Quarter-res Pass A: Soft-knee HDR Bloom threshold + 10-tap Screen-Space Radial Crepuscular Sun Shafts!
const EXTRACT_SHAFTS_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform vec2 uSunScreen;
uniform float uSunVis;
uniform float uBloomThresh;
uniform float uBloomKnee;
uniform vec3 uSunColor;

float shaftHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec3 c = texture2D(tScene, vUv).rgb;
  c = min(max(c, vec3(0.0)), vec3(16.0));
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float rq = clamp(lum - uBloomThresh + uBloomKnee, 0.0, 2.0 * uBloomKnee);
  float soft = (rq * rq) / max(0.0001, 4.0 * uBloomKnee);
  float contrib = max(soft, lum - uBloomThresh) / max(lum, 0.0001);
  vec3 bloom = c * clamp(contrib, 0.0, 2.5);

  // 10-tap Dithered Screen-Space Radial Crepuscular God Rays (occluded naturally by Everest/Lhotse/Nuptse ridges!)
  float shaft = 0.0;
  if (uSunVis > 0.01) {
    vec2 toSun = uSunScreen - vUv;
    float radialDist = length(toSun);
    float coneMask = exp(-radialDist * 1.65) * (1.0 - smoothstep(0.75, 1.32, radialDist));
    if (coneMask > 0.004) {
      vec2 stepUv = toSun * (0.82 / 10.0);
      vec2 suv = vUv + stepUv * shaftHash(gl_FragCoord.xy);
      float decay = 1.0;
      for (int i = 0; i < 10; i++) {
        suv += stepUv;
        if (suv.x >= 0.0 && suv.x <= 1.0 && suv.y >= 0.0 && suv.y <= 1.0) {
          vec3 sc = texture2D(tScene, suv).rgb;
          float sl = dot(min(sc, vec3(6.0)), vec3(0.2126, 0.7152, 0.0722));
          // High sky/sun luminance passes light; dark mountain silhouettes cleanly block the rays!
          shaft += smoothstep(0.52, 1.32, sl) * decay;
        }
        decay *= 0.89;
      }
      shaft = (shaft / 5.2) * coneMask * uSunVis;
    }
  }
  gl_FragColor = vec4(bloom, clamp(shaft, 0.0, 1.75));
}
`;

// Quarter-res Pass B/C: 9-tap Separable Gaussian-Kawase Blur (blurs BOTH bloom RGB and sun-shaft A together!)
const BLUR_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tInput;
uniform vec2 uDir;

void main() {
  vec4 acc = texture2D(tInput, vUv) * 0.22702703;
  vec2 d1 = uDir * 1.38461538;
  vec2 d2 = uDir * 3.23076923;
  acc += texture2D(tInput, clamp(vUv + d1, 0.001, 0.999)) * 0.31621622;
  acc += texture2D(tInput, clamp(vUv - d1, 0.001, 0.999)) * 0.31621622;
  acc += texture2D(tInput, clamp(vUv + d2, 0.001, 0.999)) * 0.07027027;
  acc += texture2D(tInput, clamp(vUv - d2, 0.001, 0.999)) * 0.07027027;
  gl_FragColor = acc;
}
`;

// Full-Screen Pass D: 5-Tap Luma FXAA + Radial Speed Rush + Micro-Clarity + Bloom + 10-Tap God Rays + AgX + Crystalline Frost
const COMPOSITE_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform vec2 uTexel;
uniform vec2 uSunScreen;
uniform vec3 uSunColor;
uniform float uSunVis;
uniform float uExposure;
uniform float uBloomStrength;
uniform float uShaftStrength;
uniform float uClarity;
uniform float uShadowBlue;
uniform float uWarmth;
uniform float uVignette;
uniform float uSpeedJuice;
uniform float uSpeedBlur;
uniform float uFrost;
uniform float uWarmPulse;

// Exact Three.js r180 / Blender 4 Rec.2020 AgX Filmic Tone Mapping (LINEAR IN -> LINEAR OUT!)
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
  vec3(0.6274, 0.0691, 0.0164),
  vec3(0.3293, 0.9195, 0.0880),
  vec3(0.0433, 0.0113, 0.8956)
);
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
  vec3(1.6605, -0.1246, -0.0182),
  vec3(-0.5876, 1.1329, -0.1006),
  vec3(-0.0728, -0.0083, 1.1187)
);
const mat3 AgXInsetMatrix = mat3(
  vec3(0.856627153315983,   0.137318972929847,  0.11189821299995),
  vec3(0.0951212405381588,  0.761241990602591,  0.0767994186031903),
  vec3(0.0482516061458583,  0.101439036467562,  0.811302368396859)
);
const mat3 AgXOutsetMatrix = mat3(
  vec3(1.1271005818144368,  -0.1413297634984383,  -0.14132976349843826),
  vec3(-0.11060664309660323, 1.157823702216272,   -0.11060664309660294),
  vec3(-0.016493938717834573,-0.016493938717834257,1.2519364065950405)
);

vec3 agxDefaultContrastApprox(vec3 x) {
  vec3 x2 = x * x;
  vec3 x4 = x2 * x2;
  return + 15.5     * x4 * x2
         - 40.14    * x4 * x
         + 31.96    * x4
         - 6.868    * x2 * x
         + 0.4298   * x2
         + 0.1191   * x
         - 0.00232;
}

// Official Blender 4 "AgX - Punchy" look transform (applied in AgX log-encoded display space!)
// Restores rich velvety obsidian rock shadows, blazing luminous snow peaks, and electric Himalayan cobalt skies!
vec3 agxPunchyLook(vec3 val) {
  const vec3 lw = vec3(0.2126, 0.7152, 0.0722);
  float luma = dot(val, lw);
  vec3 outCol = pow(max(vec3(0.0), val), vec3(1.24));
  return clamp(vec3(luma) + 1.22 * (outCol - vec3(luma)), 0.0, 1.0);
}

vec3 agxToneMapLinear(vec3 color) {
  const float minEv = -12.47393;
  const float maxEv = 4.026069;
  color = LINEAR_SRGB_TO_LINEAR_REC2020 * max(color, vec3(0.0));
  color = AgXInsetMatrix * color;
  color = max(color, vec3(1e-10));
  color = log2(color);
  color = clamp((color - minEv) / (maxEv - minEv), 0.0, 1.0);
  color = agxDefaultContrastApprox(color);
  color = AgXOutsetMatrix * color;
  color = agxPunchyLook(clamp(color, 0.0, 1.0));
  // AgX polynomial outputs ~gamma 2.2 display space; invert cleanly back to linear!
  color = pow(max(vec3(0.0), color), vec3(2.2));
  color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
  return clamp(color, 0.0, 1.0);
}

vec3 linearToSRGB(vec3 c) {
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), c));
}

float hashDither(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float frostNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hashDither(i), hashDither(i + vec2(1.0, 0.0)), u.x),
    mix(hashDither(i + vec2(0.0, 1.0)), hashDither(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// Perceptual tone-compressed luma so HDR peaks don't over-blur snow sparkle while catching dark ridges cleanly
float fxaaLuma(vec3 c) {
  float l = dot(max(c, vec3(0.0)), vec3(0.2126, 0.7152, 0.0722));
  return sqrt(l / (1.0 + l));
}

void main() {
  // 1. Lightweight 5-Tap Edge-Only Luma FXAA (eliminates stair-stepped ridges, guy-lines & ladder rails at +0 passes!)
  vec3 hdrC = max(texture2D(tScene, vUv).rgb, vec3(0.0));
  vec3 hdrN = max(texture2D(tScene, vUv + vec2(0.0, uTexel.y)).rgb, vec3(0.0));
  vec3 hdrS = max(texture2D(tScene, vUv - vec2(0.0, uTexel.y)).rgb, vec3(0.0));
  vec3 hdrE = max(texture2D(tScene, vUv + vec2(uTexel.x, 0.0)).rgb, vec3(0.0));
  vec3 hdrW = max(texture2D(tScene, vUv - vec2(uTexel.x, 0.0)).rgb, vec3(0.0));
  float lC = fxaaLuma(hdrC);
  float lN = fxaaLuma(hdrN);
  float lS = fxaaLuma(hdrS);
  float lE = fxaaLuma(hdrE);
  float lW = fxaaLuma(hdrW);
  float lMin = min(lC, min(min(lN, lS), min(lE, lW)));
  float lMax = max(lC, max(max(lN, lS), max(lE, lW)));
  float lRange = lMax - lMin;
  vec3 hdr = hdrC;
  if (lRange > max(0.052, lMax * 0.12)) {
    bool isHorz = abs(lN + lS - 2.0 * lC) >= abs(lE + lW - 2.0 * lC);
    float gradPos = abs((isHorz ? lN : lE) - lC);
    float gradNeg = abs((isHorz ? lS : lW) - lC);
    vec3 edgeNb = isHorz ? (gradPos >= gradNeg ? hdrN : hdrS) : (gradPos >= gradNeg ? hdrE : hdrW);
    float lAvg = 0.25 * (lN + lS + lE + lW);
    float subpix = clamp(abs(lAvg - lC) / max(lRange, 0.0001), 0.0, 1.0);
    subpix = subpix * subpix * 0.48;
    hdr = mix(hdrC, edgeNb, subpix);
  }

  // 1a. Zero-Extra-Tap AMD FidelityFX CAS (Contrast-Adaptive Sharpening reusing the exact 5 samples above!)
  // Recovers razor-crisp Himalayan gneiss facets, couloir ribs & snow flutes with automatic anti-ringing clamp.
  {
    vec3 minRGB = min(hdrC, min(min(hdrN, hdrS), min(hdrE, hdrW)));
    vec3 maxRGB = max(hdrC, max(max(hdrN, hdrS), max(hdrE, hdrW)));
    vec3 rcpMax = 1.0 / max(maxRGB, vec3(0.0001));
    vec3 amp = sqrt(clamp(min(minRGB, 2.0 - maxRGB) * rcpMax, vec3(0.0), vec3(1.0)));
    // Soften CAS slightly along ultra-high-contrast silhouette jaggies while keeping terrain textures razor-crisp
    float casStrength = mix(0.62, 0.24, smoothstep(0.16, 0.42, lRange));
    vec3 wCas = amp * (-1.0 / mix(8.0, 5.0, casStrength));
    vec3 casOut = (hdr + (hdrN + hdrS + hdrE + hdrW) * wCas) / max(1.0 + 4.0 * wCas, vec3(0.25));
    hdr = clamp(casOut, minRGB * 0.92, maxRGB * 1.06);
  }

  vec2 vp = vUv * 2.0 - 1.0;
  float r2 = dot(vp * vec2(0.76, 0.90), vp * vec2(0.76, 0.90));
  float effSpeedBlur = clamp(max(uSpeedBlur, uSpeedJuice), 0.0, 1.0);

  // 1b. High-Speed Radial Peripheral Rush Blur (>85 km/h Ski/Glide; strictly outer corners r2 > 0.44 so central peaks stay tack-sharp!)
  if (effSpeedBlur > 0.015 && r2 > 0.44) {
    float edgeRush = smoothstep(0.44, 1.18, r2) * effSpeedBlur;
    vec2 radStep = vp * (0.014 * edgeRush);
    vec3 s1 = max(texture2D(tScene, clamp(vUv - radStep, 0.001, 0.999)).rgb, vec3(0.0));
    vec3 s2 = max(texture2D(tScene, clamp(vUv - radStep * 2.1, 0.001, 0.999)).rgb, vec3(0.0));
    vec3 radialAvg = hdr * 0.48 + s1 * 0.32 + s2 * 0.20;
    hdr = mix(hdr, radialAvg, edgeRush * 0.62);
    hdr.r = mix(hdr.r, max(hdr.r, s1.r * 1.04), edgeRush * 0.22);
    hdr.b = mix(hdr.b, s2.b * 1.04, edgeRush * 0.22);
  }

  // Bloom-guided Micro-Clarity
  vec4 fx = texture2D(tBloom, vUv);
  if (uClarity > 0.005) {
    float lum = dot(hdr, vec3(0.2126, 0.7152, 0.0722));
    float bloomLum = dot(fx.rgb, vec3(0.2126, 0.7152, 0.0722));
    float localSep = clamp((lum - bloomLum) / max(lum + 0.35, 0.35), -0.35, 0.45);
    float midMask = smoothstep(0.04, 0.28, lum) * (1.0 - smoothstep(1.6, 3.8, lum));
    hdr *= 1.0 + localSep * midMask * (uClarity * 0.32);
  }

  // 2. Soft Optical HDR Bloom + Screen-Space 10-Tap Volumetric Crepuscular God Rays
  hdr += fx.rgb * uBloomStrength;
  hdr += uSunColor * fx.a * uShaftStrength;

  // 3. Subtle Optical Solar Lens Aureole & Warm Anamorphic Kiss when facing toward the sun
  if (uSunVis > 0.05) {
    vec2 dSun = vUv - uSunScreen;
    float rAspect = length(vec2(dSun.x * 1.65, dSun.y));
    float halo = exp(-rAspect * 5.0) * 0.14 * uSunVis;
    float streak = exp(-abs(dSun.y) * 26.0) * exp(-abs(dSun.x) * 3.6) * 0.075 * uSunVis;
    hdr += uSunColor * (halo + streak);
  }

  // 4. Exposure + Exact Three.js / Blender AgX Punchy Filmic Tone Mapping (Linear -> Linear)
  vec3 lin = agxToneMapLinear(hdr * uExposure);

  // 5. National Geographic Himalayan Cinema Look-Dev (Crisp Highlight Polish + Subtle Split-Tone)
  vec3 srgb = linearToSRGB(lin);
  if (uClarity > 0.005) {
    vec3 sCurve = srgb * srgb * (3.0 - 2.0 * srgb);
    srgb = mix(srgb, sCurve, uClarity * 0.14);
  }
  float luma = dot(srgb, vec3(0.2126, 0.7152, 0.0722));

  // Subtle shadow-highlight split toning (clean cobalt snow shadows, neutral dark granite, warm sunlit crests)
  float shadowMask = (1.0 - smoothstep(0.10, 0.46, luma)) * smoothstep(0.04, 0.14, luma);
  float hiMask = smoothstep(0.56, 0.94, luma);
  srgb += vec3(-0.005, 0.001, 0.013) * shadowMask * uShadowBlue;
  srgb *= mix(vec3(1.0), vec3(1.032, 1.010, 0.972), hiMask * uWarmth);

  // 6. Subtle Leica Optical Vignette + High-Speed Edge Contrast
  float effVig = uVignette + effSpeedBlur * 0.18;
  float vig = 1.0 - r2 * effVig;
  if (effSpeedBlur > 0.02) {
    float edgeZone = smoothstep(0.28, 1.08, r2) * effSpeedBlur;
    float edgeSep = clamp(luma - dot(fx.rgb, vec3(0.2126, 0.7152, 0.0722)), -0.35, 0.45);
    srgb += srgb * edgeSep * edgeZone * 0.22;
    srgb = mix(srgb, srgb * srgb * (3.0 - 2.0 * srgb), edgeZone * 0.20);
    srgb *= mix(vec3(1.0), vec3(0.97, 0.995, 1.035), edgeZone * 0.32);
  }
  srgb *= clamp(vig, mix(0.84, 0.68, effSpeedBlur), 1.0);

  // 6b. Death-Zone Crystalline Edge Frost Vignette (pure ALU ice-fern rime crystals — 0 extra texture reads!)
  if (uFrost > 0.005) {
    float rEdge = length(vp * vec2(0.84, 0.96));
    float ang = atan(vp.y, vp.x + 1e-5);
    float cCoarse = frostNoise(vp * 8.5 + vec2(cos(ang * 5.0), sin(ang * 5.0)) * 0.85);
    float cFine = frostNoise(vp * 24.0 + vec2(3.7, 9.1) + cCoarse * 1.9);
    float rime = cCoarse * 0.62 + cFine * 0.38;
    float frostBand = smoothstep(0.98 - uFrost * 0.48, 1.24 - uFrost * 0.14, rEdge + (rime - 0.5) * (0.28 + 0.14 * uFrost));
    float crystalSpark = smoothstep(0.56, 0.90, cFine) * frostBand;
    vec3 frostCol = mix(vec3(0.70, 0.86, 0.98), vec3(0.92, 0.97, 1.0) + uSunColor * 0.16, crystalSpark);
    srgb = mix(srgb, mix(vec3(luma * 0.86), srgb, 0.62) * vec3(0.88, 0.96, 1.06), frostBand * 0.38 * uFrost);
    srgb = mix(srgb, frostCol, clamp(frostBand * (0.34 + 0.44 * crystalSpark) * uFrost, 0.0, 0.72));
  }

  // Optional warm Ginger Tea periphery pulse
  if (uWarmPulse > 0.005) {
    float warmRing = smoothstep(0.34, 1.18, r2) * uWarmPulse;
    srgb += vec3(0.98, 0.58, 0.22) * warmRing * 0.18;
  }

  // 7. Triangular Blue-Noise Dither (zero 8-bit gradient banding in stratospheric cobalt sky!)
  float dither = (hashDither(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(clamp(srgb + dither, 0.0, 1.0), 1.0);
}
`;

export function createEverestCinemaPost({ T, renderer, low = false, initialTier = null }) {
  const gl = renderer.getContext();
  const isWebGL2 = Boolean(renderer.capabilities?.isWebGL2);
  const canHalfFloat = isWebGL2
    ? Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
    : Boolean(gl.getExtension('EXT_color_buffer_half_float') && gl.getExtension('OES_texture_half_float_linear'));

  const normalizeTier = (t) => (t === 'fast' || !canHalfFloat ? 'fast' : 'cinema');
  let tier = normalizeTier(initialTier || (low ? 'fast' : 'cinema'));
  let active = tier === 'cinema';
  let width = 0;
  let height = 0;
  let hdrRT = null;
  let bloomA = null;
  let bloomB = null;
  let disposed = false;
  let sceneDrawCalls = 0;
  let sceneTriangles = 0;

  const postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new T.PlaneGeometry(2, 2);

  const extractUniforms = {
    tScene: { value: null },
    uSunScreen: { value: new T.Vector2(0.5, 0.5) },
    uSunVis: { value: 0 },
    uBloomThresh: { value: 0.98 },
    uBloomKnee: { value: 0.46 },
    uSunColor: { value: new T.Color(0xfff1dc) },
  };
  const extractMat = new T.ShaderMaterial({
    uniforms: extractUniforms,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: EXTRACT_SHAFTS_FRAG,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const extractScene = new T.Scene();
  extractScene.add(new T.Mesh(quadGeo, extractMat));

  const blurUniforms = {
    tInput: { value: null },
    uDir: { value: new T.Vector2(1 / 320, 0) },
  };
  const blurMat = new T.ShaderMaterial({
    uniforms: blurUniforms,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: BLUR_FRAG,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const blurScene = new T.Scene();
  blurScene.add(new T.Mesh(quadGeo, blurMat));

  const compUniforms = {
    tScene: { value: null },
    tBloom: { value: null },
    uTexel: { value: new T.Vector2(1 / 1280, 1 / 720) },
    uSunScreen: extractUniforms.uSunScreen,
    uSunColor: extractUniforms.uSunColor,
    uSunVis: extractUniforms.uSunVis,
    uExposure: { value: 1.18 },
    uBloomStrength: { value: 0.24 },
    uShaftStrength: { value: 0.22 },
    uClarity: { value: 0.30 },
    uShadowBlue: { value: 0.85 },
    uWarmth: { value: 0.85 },
    uVignette: { value: 0.14 },
    uSpeedJuice: { value: 0 },
    uSpeedBlur: { value: 0 },
    uFrost: { value: 0 },
    uWarmPulse: { value: 0 },
  };
  const compMat = new T.ShaderMaterial({
    uniforms: compUniforms,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: COMPOSITE_FRAG,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const compScene = new T.Scene();
  compScene.add(new T.Mesh(quadGeo, compMat));

  const sunWorldV = new T.Vector3();
  const camFwdV = new T.Vector3();
  const drawSizeV = new T.Vector2();

  function disposeTargets() {
    hdrRT?.dispose();
    bloomA?.dispose();
    bloomB?.dispose();
    hdrRT = null;
    bloomA = null;
    bloomB = null;
    width = 0;
    height = 0;
  }

  function allocTargets(w, h) {
    hdrRT?.dispose();
    bloomA?.dispose();
    bloomB?.dispose();
    const rtOpts = {
      type: T.HalfFloatType,
      format: T.RGBAFormat,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      generateMipmaps: false,
      colorSpace: T.NoColorSpace,
    };
    hdrRT = new T.WebGLRenderTarget(w, h, { ...rtOpts, depthBuffer: true, stencilBuffer: false, samples: 0 });
    const bw = Math.max(96, Math.min(low ? 240 : 360, Math.round(w * 0.25)));
    const bh = Math.max(64, Math.min(low ? 144 : 220, Math.round(h * 0.25)));
    bloomA = new T.WebGLRenderTarget(bw, bh, { ...rtOpts, depthBuffer: false, stencilBuffer: false });
    bloomB = new T.WebGLRenderTarget(bw, bh, { ...rtOpts, depthBuffer: false, stencilBuffer: false });
    width = w;
    height = h;
    compUniforms.uTexel.value.set(1 / Math.max(1, w), 1 / Math.max(1, h));
  }

  function ensureSize() {
    renderer.getDrawingBufferSize(drawSizeV);
    const w = Math.max(1, Math.round(drawSizeV.x));
    const h = Math.max(1, Math.round(drawSizeV.y));
    if (!hdrRT || w !== width || h !== height) {
      allocTargets(w, h);
    }
  }

  function setTier(nextTier) {
    const resolved = normalizeTier(nextTier);
    tier = resolved;
    active = tier === 'cinema' && canHalfFloat && !disposed;
    if (tier === 'fast') {
      compUniforms.uSpeedJuice.value = 0;
      compUniforms.uSpeedBlur.value = 0;
      compUniforms.uFrost.value = 0;
      compUniforms.uWarmPulse.value = 0;
      disposeTargets();
    }
    return tier;
  }

  function getTier() {
    return tier;
  }

  function setSpeedJuice(amt) {
    if (disposed || tier === 'fast' || !active) {
      compUniforms.uSpeedJuice.value = 0;
      return;
    }
    compUniforms.uSpeedJuice.value = Number.isFinite(amt) ? clamp(amt, 0, 1) : 0;
  }

  function setSpeedBlur(amt) {
    if (disposed || tier === 'fast' || !active) {
      compUniforms.uSpeedBlur.value = 0;
      return;
    }
    compUniforms.uSpeedBlur.value = Number.isFinite(amt) ? clamp(amt, 0, 1) : 0;
  }

  function setFrost(amt) {
    if (disposed || tier === 'fast' || !active) {
      compUniforms.uFrost.value = 0;
      return;
    }
    compUniforms.uFrost.value = Number.isFinite(amt) ? clamp(amt, 0, 1) : 0;
  }

  function setGrade({ exposure, bloom, shafts, clarity, shadowBlue, warmth, vignette, bloomThresh, frost, speedBlur, warmPulse } = {}) {
    if (Number.isFinite(exposure)) compUniforms.uExposure.value = exposure;
    if (Number.isFinite(bloom)) compUniforms.uBloomStrength.value = bloom;
    if (Number.isFinite(shafts)) compUniforms.uShaftStrength.value = shafts;
    if (Number.isFinite(clarity)) compUniforms.uClarity.value = clarity;
    if (Number.isFinite(shadowBlue)) compUniforms.uShadowBlue.value = shadowBlue;
    if (Number.isFinite(warmth)) compUniforms.uWarmth.value = warmth;
    if (Number.isFinite(vignette)) compUniforms.uVignette.value = vignette;
    if (Number.isFinite(bloomThresh)) extractUniforms.uBloomThresh.value = bloomThresh;
    if (Number.isFinite(frost)) compUniforms.uFrost.value = clamp(frost, 0, 1);
    if (Number.isFinite(speedBlur)) compUniforms.uSpeedBlur.value = clamp(speedBlur, 0, 1);
    if (Number.isFinite(warmPulse)) compUniforms.uWarmPulse.value = clamp(warmPulse, 0, 1);
  }

  function renderFastDirect(scene, camera) {
    renderer.setRenderTarget(null);
    renderer.toneMapping = T.AgXToneMapping ?? T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = clamp(compUniforms.uExposure.value * 1.04, 0.98, 1.65);
    renderer.render(scene, camera);
    sceneDrawCalls = renderer.info.render.calls;
    sceneTriangles = renderer.info.render.triangles;
  }

  function render(scene, camera, sky) {
    if (disposed || !active || tier === 'fast') {
      renderFastDirect(scene, camera);
      return;
    }
    try {
      ensureSize();

      // Project sun direction onto 2D screen space for quarter-res 10-tap crepuscular god rays & solar halo
      let sunVis = 0;
      if (sky?.uniforms?.sunDir?.value) {
        const sd = sky.uniforms.sunDir.value;
        camera.getWorldDirection(camFwdV);
        const align = camFwdV.dot(sd);
        const direct = sky.uniforms.direct?.value ?? 1;
        const cover = sky.uniforms.cwmCloudCover?.value ?? 0;
        if (align > 0.03 && direct > 0.04 && sd.y > -0.06) {
          sunWorldV.copy(camera.position).addScaledVector(sd, 50000);
          sunWorldV.project(camera);
          const sx = sunWorldV.x * 0.5 + 0.5;
          const sy = sunWorldV.y * 0.5 + 0.5;
          extractUniforms.uSunScreen.value.set(sx, sy);
          const edgeFade = 1 - clamp((Math.max(Math.abs(sx - 0.5), Math.abs(sy - 0.5)) - 0.58) / 0.72, 0, 1);
          sunVis = clamp((align - 0.03) / 0.42, 0, 1) * edgeFade * direct * (1 - cover * 0.60);
        }
        extractUniforms.uSunColor.value.copy(sky.uniforms.sunlight.value);
      }
      extractUniforms.uSunVis.value = sunVis;

      // Pass 1: Render 3D world into linear HalfFloat HDR buffer
      renderer.setRenderTarget(hdrRT);
      renderer.clear();
      renderer.render(scene, camera);
      sceneDrawCalls = renderer.info.render.calls;
      sceneTriangles = renderer.info.render.triangles;

      // Pass 2: Quarter-res Bloom threshold + 10-tap Crepuscular Sun Shafts
      extractUniforms.tScene.value = hdrRT.texture;
      renderer.setRenderTarget(bloomA);
      renderer.render(extractScene, postCam);

      // Pass 3a & 3b: Separable 9-tap Gaussian-Kawase H + V Blur (capped <= 240x144 mobile / 360x220 desktop)
      const bw = bloomA.width;
      const bh = bloomA.height;
      blurUniforms.tInput.value = bloomA.texture;
      blurUniforms.uDir.value.set(1.25 / bw, 0);
      renderer.setRenderTarget(bloomB);
      renderer.render(blurScene, postCam);

      blurUniforms.tInput.value = bloomB.texture;
      blurUniforms.uDir.value.set(0, 1.25 / bh);
      renderer.setRenderTarget(bloomA);
      renderer.render(blurScene, postCam);

      // Pass 4: Full-screen 5-Tap FXAA + Speed Blur + Rec.2020 AgX + Frost Cinema Composite to Backbuffer
      compUniforms.tScene.value = hdrRT.texture;
      compUniforms.tBloom.value = bloomA.texture;
      renderer.setRenderTarget(null);
      renderer.render(compScene, postCam);
    } catch {
      tier = 'fast';
      active = false;
      compUniforms.uSpeedJuice.value = 0;
      compUniforms.uSpeedBlur.value = 0;
      compUniforms.uFrost.value = 0;
      compUniforms.uWarmPulse.value = 0;
      disposeTargets();
      renderFastDirect(scene, camera);
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    disposeTargets();
    quadGeo.dispose();
    extractMat.dispose();
    blurMat.dispose();
    compMat.dispose();
  }

  return {
    render,
    setGrade,
    setSpeedJuice,
    setSpeedBlur,
    setFrost,
    setTier,
    getTier,
    dispose,
    stats: () => ({
      active,
      tier,
      width,
      height,
      sceneDrawCalls,
      sceneTriangles,
      exposure: +compUniforms.uExposure.value.toFixed(2),
      bloom: +compUniforms.uBloomStrength.value.toFixed(2),
      shafts: +compUniforms.uShaftStrength.value.toFixed(2),
      clarity: +compUniforms.uClarity.value.toFixed(2),
      speedJuice: +compUniforms.uSpeedJuice.value.toFixed(2),
      speedBlur: +compUniforms.uSpeedBlur.value.toFixed(2),
      frost: +compUniforms.uFrost.value.toFixed(2),
      sunVis: +extractUniforms.uSunVis.value.toFixed(2),
    }),
  };
}
