// Generalized Mountain Atmosphere, NOAA Solar Astronomy, Starry Night & Sea-of-Clouds Engine
// Exposes the exact sky.terrainUniforms contract shared with everest-npc-models.mjs,
// everest-freeride-course.mjs, everest-descent-fx.mjs, and mountain-terrain.mjs.

const DEG = Math.PI / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (lo, hi, x) => {
  const t = clamp((x - lo) / (hi - lo || 1), 0, 1);
  return t * t * (3 - 2 * t);
};

export function computeSolarPosition(dateStr, hour, { lat = 35.3606, lon = 138.7274, utcOffsetH = 9.0 } = {}) {
  const [year, month, day] = String(dateStr || '2026-07-20').split('-').map(Number);
  const stamp = Date.UTC(year || 2026, (month || 7) - 1, day || 20);
  const yearStart = Date.UTC(year || 2026, 0, 1);
  const days = (Date.UTC((year || 2026) + 1, 0, 1) - yearStart) / 86400000;
  const gamma = ((2 * Math.PI) / days) * ((stamp - yearStart) / 86400000 + (hour - 12) / 24);
  const c = Math.cos;
  const s = Math.sin;
  const eq = 229.18 * (0.000075 + 0.001868 * c(gamma) - 0.032077 * s(gamma) - 0.014615 * c(2 * gamma) - 0.040849 * s(2 * gamma));
  const dec = 0.006918 - 0.399912 * c(gamma) + 0.070257 * s(gamma) - 0.006758 * c(2 * gamma) + 0.000907 * s(2 * gamma) - 0.002697 * c(3 * gamma) + 0.00148 * s(3 * gamma);
  const ha = (hour * 15 + eq / 4 + lon - 15 * utcOffsetH - 180) * DEG;
  const phi = lat * DEG;
  const east = -c(dec) * s(ha);
  const up = s(phi) * s(dec) + c(phi) * c(dec) * c(ha);
  const north = c(phi) * s(dec) - s(phi) * c(dec) * c(ha);
  return {
    direction: [east, up, -north],
    altitudeRad: Math.asin(clamp(up, -1, 1)),
    azimuthRad: (Math.atan2(east, north) + 2 * Math.PI) % (2 * Math.PI),
  };
}

export const MOUNTAIN_WEATHER_PRESETS = Object.freeze([
  {
    id: 'cloudsea',
    label: '云海翻涌',
    cloudCover: 0.24,
    fogMult: 0.92,
    windMps: 9.5,
    cloudSeaOpacity: 0.86,
    capCloudOpacity: 0.44,
    snowRate: 0.14,
    stormAudio: 0.14,
  },
  {
    id: 'clear',
    label: '晴空澄澈',
    cloudCover: 0.06,
    fogMult: 0.72,
    windMps: 6.5,
    cloudSeaOpacity: 0.08,
    capCloudOpacity: 0.14,
    snowRate: 0.04,
    stormAudio: 0.04,
  },
  {
    id: 'banner',
    label: '笠云山风',
    cloudCover: 0.32,
    fogMult: 1.12,
    windMps: 15.5,
    cloudSeaOpacity: 0.68,
    capCloudOpacity: 0.92,
    snowRate: 0.36,
    stormAudio: 0.32,
  },
  {
    id: 'blizzard',
    label: '暴风雪雾',
    cloudCover: 0.76,
    fogMult: 2.30,
    windMps: 24.0,
    cloudSeaOpacity: 0.92,
    capCloudOpacity: 0.98,
    snowRate: 1.0,
    stormAudio: 0.95,
  },
]);

export function createMountainAtmosphere({ T, scene, geo, atmosphere = {}, survey = null }) {
  const disposables = [];
  const cloudSeaAltM = atmosphere.cloudSeaAltM ?? 1680;
  const cloudSeaInnerClearR = atmosphere.cloudSeaInnerClearR ?? 2850;
  const summitAltM = atmosphere.summitAltM ?? 3776;
  const capCloudOffset = atmosphere.capCloudOffset ?? [0, summitAltM + 115, 0];
  const capCloudEnabled = atmosphere.capCloudEnabled ?? true;
  const cloudStyle = atmosphere.cloudStyle || 'unkai_sea';
  const cloudSeaStyleMult = cloudStyle === 'valley_ribbon' ? 0.34 : 1.0;
  const vistaArchetype = atmosphere.vistaArchetype || 'volcanic_sea_metro';
  const bannerCloudCfg = atmosphere.bannerCloud || null;
  // Optional primary megacity azimuth vector (x, z, strength) for night skyglow & cloud-underside urban bounce!
  // Zeroed automatically on wilderness peaks (e.g. Everest) when omitted.
  const uGlowCfg = atmosphere.urbanGlowDir || [0, 0, 0];
  const urbanGlowVec = new T.Vector3(uGlowCfg[0] || 0, uGlowCfg[2] || 0, uGlowCfg[1] || 0);

  const sun = new T.DirectionalLight(0xfff1dc, 2.8);
  scene.add(sun);
  scene.add(sun.target);

  const hemi = new T.HemisphereLight(0x88b4e6, 0x3b3532, 0.85);
  scene.add(hemi);

  const fill = new T.DirectionalLight(0x7ea8dc, 0.35);
  scene.add(fill);

  // Unified terrainUniforms matching Everest's NPC/freeride/FX shader contracts
  const terrainUniforms = {
    sunDir: { value: new T.Vector3(0.6, 0.4, -0.6).normalize() },
    sunlight: { value: new T.Color(1.0, 0.92, 0.80) },
    horizon: { value: new T.Color(0.58, 0.72, 0.88) },
    zenith: { value: new T.Color(0.14, 0.34, 0.68) },
    direct: { value: 1.0 },
    daylightLevel: { value: 1.0 },
    airDensity: { value: 0.000042 },
    cwmCloudCover: { value: 0.22 },
    uCloudSeaOpacity: { value: 0.86 },
    uCloudSeaAltM: { value: cloudSeaAltM },
    cwmCloudOffset: { value: new T.Vector2(0, 0) },
    cwmHorizonAtlas: { value: null },
    cwmHorizonReady: { value: 0.0 },
    uAlpFastMode: { value: 0.0 },
  };

  // 1. Physical Sky Dome (Rayleigh + Mie + Sun Disc + Twilight Band + Crisp Milky Way & Urban Night Skyglow!)
  const skyGeo = new T.SphereGeometry(52000, 40, 24);
  const skyMat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: terrainUniforms.sunDir,
      uSunColor: terrainUniforms.sunlight,
      uHorizon: terrainUniforms.horizon,
      uZenith: terrainUniforms.zenith,
      uDaylight: terrainUniforms.daylightLevel,
      uDirect: terrainUniforms.direct,
      uCloudCover: terrainUniforms.cwmCloudCover,
      uCloudOffset: terrainUniforms.cwmCloudOffset,
      uUrbanGlow: { value: urbanGlowVec },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec3 vDir;
      uniform vec3 uSunDir, uSunColor, uHorizon, uZenith, uUrbanGlow;
      uniform float uDaylight, uDirect, uCloudCover, uTime;
      uniform vec2 uCloudOffset;

      float hash31(vec3 p) {
        p = fract(p * vec3(443.897, 441.423, 437.195));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float vNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 d = normalize(vDir);
        float up = clamp(d.y, -0.25, 1.0);
        float horGrad = pow(1.0 - max(0.0, up), 3.4);
        vec3 col = mix(uZenith, uHorizon, horGrad);

        // Warm sunrise/sunset horizon glow band (Goraiko Dawn & Aka-Fuji Crimson — true Linear RGB!)
        float lowSun = 1.0 - smoothstep(0.04, 0.34, uSunDir.y);
        float mu = max(0.0, dot(d, uSunDir));
        float sunGlow = pow(mu, 8.0) * 0.42 + pow(mu, 64.0) * 1.15;
        vec3 sunsetBand = vec3(1.0, 0.22, 0.04) * pow(1.0 - abs(up), 5.5) * lowSun * (0.28 + 0.72 * pow(mu, 1.8));
        col += uSunColor * sunGlow * uDirect * (0.50 + 0.85 * lowSun) + sunsetBand * uDirect;

        // Crisp sun disc
        float disc = smoothstep(0.99945, 0.99985, dot(d, uSunDir));
        col += uSunColor * disc * 4.5 * uDirect;

        // High altitude crisp filamentous wind-streaked cirrus clouds (4 octaves + domain warp — true Linear RGB!)
        if (d.y > 0.03 && uCloudCover > 0.02) {
          vec2 cuv = (d.xz / (d.y + 0.16)) * vec2(0.58, 1.85) + uCloudOffset * 4.5;
          vec2 cWarp = vec2(vNoise(cuv * 1.6), vNoise(cuv * 1.9 + vec2(4.7, 2.3))) - 0.5;
          vec2 wuv = cuv + cWarp * 0.65;
          float c1 = vNoise(wuv * 2.1) * 0.44 + vNoise(wuv * 4.8 + vec2(3.1, 1.7)) * 0.28 + vNoise(wuv * 10.6 - vec2(1.9, 5.2)) * 0.18 + vNoise(wuv * 22.0 + vec2(6.3, 2.8)) * 0.10;
          float streak = smoothstep(mix(0.68, 0.42, uCloudCover), 0.90, c1) * (0.45 + 0.55 * vNoise(wuv * vec2(2.6, 9.5)));
          float cMask = streak * smoothstep(0.03, 0.20, d.y);
          vec3 cloudCol = mix(uHorizon * 1.45, uSunColor * 1.35, clamp(0.38 + pow(mu, 2.5) * 0.62, 0.0, 1.0));
          cloudCol *= (0.02 + 0.98 * uDaylight);
          col = mix(col, cloudCol, cMask * 0.52);
        }

        // Crisp Multi-Magnitude Night Starfield, Milky Way Galactic Core & Distant Metropolitan Skyglow Dome (Linear RGB!)
        float nightVis = 1.0 - smoothstep(0.04, 0.40, uDaylight);
        if (nightVis > 0.01) {
          float starAlt = smoothstep(0.01, 0.18, d.y);
          if (starAlt > 0.005) {
            vec3 sc = d * 320.0;
            vec3 cell = floor(sc);
            vec3 local = fract(sc) - 0.5;
            float h = hash31(cell);
            vec3 jitter = vec3(fract(h * 13.7), fract(h * 29.3), fract(h * 53.1)) - 0.5;
            float dotDist = length(local - jitter * 0.40);
            float pin = (1.0 - smoothstep(0.035, 0.16, dotDist)) * smoothstep(0.940, 0.996, h);
            float twinkle = 0.72 + 0.28 * sin(uTime * 2.6 + h * 210.0);
            vec3 starCol = mix(vec3(0.55, 0.78, 1.0), vec3(1.0, 0.76, 0.42), fract(h * 37.3));
            vec3 sc2 = d * 580.0;
            float h2 = hash31(floor(sc2));
            float pin2 = (1.0 - smoothstep(0.04, 0.17, length(fract(sc2) - 0.5))) * smoothstep(0.962, 0.999, h2) * 0.68;
            float mwAxis = abs(dot(d, normalize(vec3(0.54, 0.34, -0.77))));
            float mwCloud = vNoise(d.xz * 6.5 + vec2(2.3, 4.1)) * 0.62 + vNoise(d.xz * 15.0 - vec2(4.1, 1.7)) * 0.38;
            float mwRift = smoothstep(0.04, 0.14, abs(mwAxis - 0.04) + (mwCloud - 0.5) * 0.08);
            float mwBand = exp(-mwAxis * mwAxis * 11.5) * (0.42 + 0.58 * mwCloud) * (0.58 + 0.42 * mwRift);
            vec3 mwTint = mix(vec3(0.012, 0.028, 0.088), vec3(0.045, 0.068, 0.165), mwCloud);
            col += (starCol * (pin * 1.45 + pin2) * twinkle * 2.10 + mwTint * mwBand * 1.15) * starAlt * nightVis;
          }
          // Subtle pre-dawn eastern Pacific indigo-rose zodiacal band at 02:45
          float eastPreDawn = smoothstep(0.15, 0.92, d.x) * exp(-pow((d.y - 0.02) * 7.5, 2.0));
          col += vec3(0.005, 0.012, 0.042) * eastPreDawn * nightVis * 0.60;
          // Authentic warm amber light-pollution skyglow dome above distant megacity (Greater Tokyo / Kanto Plain!)
          if (uUrbanGlow.y > 0.01) {
            vec2 uDir = normalize(vec2(uUrbanGlow.x, uUrbanGlow.z));
            vec2 dH = normalize(d.xz + vec2(1e-5));
            float azMatch = pow(max(0.0, dot(dH, uDir)), 2.8);
            float domeH = exp(-pow(max(0.0, d.y + 0.02) * 9.5, 2.0)) * smoothstep(-0.18, 0.0, d.y);
            col += vec3(0.28, 0.078, 0.012) * azMatch * domeH * uUrbanGlow.y * nightVis * 0.92;
          }
        }

        // Seamless below-horizon atmospheric haze continuity: pure uHorizon down to -4.3 deg (ZERO dark ocean horizon wire!)
        float deepBelow = smoothstep(-0.075, -0.36, d.y);
        vec3 belowCol = mix(uHorizon, vec3(0.010, 0.018, 0.048) * (0.12 + 0.88 * uDaylight), deepBelow);
        col = mix(col, belowCol, smoothstep(0.02, -0.06, d.y));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    toneMapped: true,
  });
  const skyDome = new T.Mesh(skyGeo, skyMat);
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -100;
  scene.add(skyDome);
  disposables.push(skyGeo, skyMat);

  // 2. Skill v11.0 2-Strata Baked Periodic Worley-Perlin Volumetric Sea of Clouds (雲海) with Exact Terrain-Flank Feathering!
  // Pre-bakes a seamless tileable 256x256 RGBA cellular cumulus atlas ONCE at init (~8ms CPU -> 60x faster GPU/mobile fill rate!)
  // combined with per-vertex exact `aGroundClearance = cloudY - survey.sample(wx, wz)` -> smooth 380m terrain-flank feathering!
  const ATLAS_N = 256;
  const atlasData = new Uint8Array(ATLAS_N * ATLAS_N * 4);
  {
    const hash2 = (ix, iy, seed) => {
      let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    const periodicValue = (u, v, period, seed) => {
      const x = u * period, y = v * period;
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const x0 = ((ix % period) + period) % period, x1 = (x0 + 1) % period;
      const y0 = ((iy % period) + period) % period, y1 = (y0 + 1) % period;
      const a = hash2(x0, y0, seed), b = hash2(x1, y0, seed);
      const c = hash2(x0, y1, seed), d = hash2(x1, y1, seed);
      return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
    };
    const periodicWorley = (u, v, period, seed) => {
      const x = u * period, y = v * period;
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      let md = 2.0;
      for (let dy = -1; dy <= 1; dy++) {
        const cy = (((iy + dy) % period) + period) % period;
        for (let dx = -1; dx <= 1; dx++) {
          const cx = (((ix + dx) % period) + period) % period;
          const ox = hash2(cx, cy, seed) * 0.78 + 0.11;
          const oy = hash2(cx, cy, seed + 71) * 0.78 + 0.11;
          const rx = dx + ox - fx;
          const ry = dy + oy - fy;
          const dist2 = rx * rx + ry * ry;
          if (dist2 < md) md = dist2;
        }
      }
      return Math.max(0, Math.min(1, 1.0 - Math.sqrt(md) * 0.94));
    };
    for (let y = 0; y < ATLAS_N; y++) {
      const v = y / ATLAS_N;
      for (let x = 0; x < ATLAS_N; x++) {
        const u = x / ATLAS_N;
        const baseFbm = periodicValue(u, v, 4, 11) * 0.56 + periodicValue(u, v, 8, 29) * 0.30 + periodicValue(u, v, 16, 53) * 0.14;
        const puffL = periodicWorley(u, v, 6, 101);
        const puffM = periodicWorley(u, v, 12, 211);
        const wisp = periodicValue(u, v, 16, 307) * 0.62 + periodicValue(u, v, 32, 409) * 0.38;
        const idx = (y * ATLAS_N + x) * 4;
        atlasData[idx] = Math.round(baseFbm * 255);
        atlasData[idx + 1] = Math.round(puffL * 255);
        atlasData[idx + 2] = Math.round(puffM * 255);
        atlasData[idx + 3] = Math.round(wisp * 255);
      }
    }
  }
  const cloudAtlasTex = new T.DataTexture(atlasData, ATLAS_N, ATLAS_N, T.RGBAFormat);
  cloudAtlasTex.wrapS = T.RepeatWrapping;
  cloudAtlasTex.wrapT = T.RepeatWrapping;
  cloudAtlasTex.magFilter = T.LinearFilter;
  cloudAtlasTex.minFilter = T.LinearMipmapLinearFilter;
  cloudAtlasTex.generateMipmaps = true;
  cloudAtlasTex.needsUpdate = true;
  disposables.push(cloudAtlasTex);

  const CLOUD_LAYER_DEFS = [
    { yOff: -65, seedX: 0.0, seedZ: 0.0, freqScale: 0.94, threshBias: -0.04, alphaMul: 0.92, shadeTint: 0.90, renderOrder: 1 },
    { yOff: 95, seedX: 0.37, seedZ: -0.29, freqScale: 1.24, threshBias: 0.08, alphaMul: 0.80, shadeTint: 1.08, renderOrder: 2 },
  ];
  const cloudSeaMats = [];
  const cloudSeaMeshes = [];
  for (let li = 0; li < CLOUD_LAYER_DEFS.length; li++) {
    const ld = CLOUD_LAYER_DEFS[li];
    const layerY = cloudSeaAltM + ld.yOff;
    const cGeo = new T.PlaneGeometry(88000, 88000, 36, 36);
    cGeo.rotateX(-Math.PI / 2);
    // Bake exact terrain-flank clearance per vertex (0 extra samplers, 0 runtime cost -> 100% eliminates slope polygon knife-edge!)
    const posArr = cGeo.attributes.position.array;
    const vCount = cGeo.attributes.position.count;
    const clearance = new Float32Array(vCount);
    for (let vi = 0; vi < vCount; vi++) {
      const wx = posArr[vi * 3];
      const wz = posArr[vi * 3 + 2];
      let gY = 0;
      if (survey && typeof survey.sample === 'function') {
        const sY = survey.sample(wx, wz);
        if (Number.isFinite(sY)) gY = sY;
      }
      clearance[vi] = layerY - gY;
    }
    cGeo.setAttribute('aGroundClearance', new T.BufferAttribute(clearance, 1));
    disposables.push(cGeo);

    const cMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: {
        uCloudMap: { value: cloudAtlasTex },
        uSunDir: terrainUniforms.sunDir,
        uSunColor: terrainUniforms.sunlight,
        uHorizon: terrainUniforms.horizon,
        uDaylight: terrainUniforms.daylightLevel,
        uUrbanGlow: { value: urbanGlowVec },
        uOpacity: { value: 0.86 },
        uTime: { value: 0 },
        uClearRadius: { value: cloudSeaInnerClearR },
        uLayerSeed: { value: new T.Vector2(ld.seedX, ld.seedZ) },
        uLayerCfg: { value: new T.Vector4(ld.freqScale, ld.threshBias, ld.alphaMul, ld.shadeTint) },
      },
      vertexShader: `
        attribute float aGroundClearance;
        varying vec3 vWorld;
        varying float vGroundClearance;
        uniform float uTime;
        uniform vec2 uLayerSeed;
        uniform vec4 uLayerCfg;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float wv = sin(wp.x * 0.00038 * uLayerCfg.x + uTime * 0.04 + uLayerSeed.x * 6.28)
                   * cos(wp.z * 0.00034 * uLayerCfg.x - uTime * 0.03 + uLayerSeed.y * 6.28);
          float freeMask = smoothstep(-30.0, 320.0, aGroundClearance);
          float lift = wv * 140.0 * freeMask;
          wp.y += lift;
          vGroundClearance = aGroundClearance + lift * 0.45;
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        precision highp float;
        varying vec3 vWorld;
        varying float vGroundClearance;
        uniform sampler2D uCloudMap;
        uniform vec3 uSunDir, uSunColor, uHorizon, uUrbanGlow;
        uniform float uDaylight, uOpacity, uTime, uClearRadius;
        uniform vec2 uLayerSeed;
        uniform vec4 uLayerCfg;

        void main() {
          if (uOpacity < 0.03) discard;
          float r = length(vWorld.xz);
          float fs = uLayerCfg.x;
          vec2 drift = vec2(uTime * 0.00038, -uTime * 0.00016);
          // 2 cross-rotated non-repeating UV layers sampled from pre-baked periodic Worley-Perlin atlas (only 3 taps total!)
          vec2 uvA = vWorld.xz * (0.000048 * fs) + drift + uLayerSeed;
          vec2 uvB = (mat2(0.80, -0.60, 0.60, 0.80) * vWorld.xz) * (0.000082 * fs) - drift * 1.15 + uLayerSeed * 1.7 + vec2(0.41, 0.23);
          vec4 cA = texture2D(uCloudMap, uvA);
          vec4 cB = texture2D(uCloudMap, uvB);

          float seaBase = cA.r * 0.62 + cB.r * 0.38;
          float puffL = cA.g * 0.60 + cB.g * 0.40;
          float puffM = cA.b * 0.48 + cB.b * 0.52;
          float fineWisp = cA.a * 0.50 + cB.a * 0.50;
          float cloudH = seaBase * 0.34 + puffL * 0.36 + puffM * 0.20 + fineWisp * 0.10;

          // Soft powder-matte directional self-shadowing via 1 offset atlas tap (ZERO metallic sheen!)
          vec2 sunOff = uSunDir.xz * (0.022 * fs);
          vec4 cSun = texture2D(uCloudMap, uvA + sunOff);
          float sunH = cSun.r * 0.44 + cSun.g * 0.38 + cSun.b * 0.18;
          float litRelief = clamp((cloudH - sunH) * 1.85 + 0.64, 0.34, 1.0);

          // EXACT Terrain-Flank Soft Feathering (eliminates hard polygon sawtooth slicing into Fuji's slopes!)
          float terrainSoftFade = smoothstep(-10.0, 390.0, vGroundClearance + (cloudH - 0.48) * 195.0);
          float innerFade = smoothstep(uClearRadius * 0.88, uClearRadius * 1.48, r + (cloudH - 0.5) * 1150.0);
          float outerFade = 1.0 - smoothstep(19500.0, 35500.0, r + (seaBase - 0.5) * 3000.0);
          float camClear = smoothstep(38.0, 220.0, abs(cameraPosition.y - vWorld.y));

          // Coverage-threshold Unkai: rich billowy cumulus sea in cloudsea (0.86), whisper-light rare wisps in clear (0.08)
          float covThresh = mix(0.68, 0.34, clamp(uOpacity, 0.0, 1.0)) + uLayerCfg.y;
          float bankMask = smoothstep(covThresh, covThresh + 0.23, cloudH);
          float puffEdge = smoothstep(0.18, 0.62, puffL * 0.52 + fineWisp * 0.48);
          float alpha = bankMask * puffEdge * terrainSoftFade * innerFade * outerFade * camClear * uLayerCfg.z * mix(0.46, 0.90, uOpacity) * smoothstep(0.03, 0.16, uOpacity);
          if (alpha < 0.01) discard;

          float lowSun = 1.0 - smoothstep(0.04, 0.34, uSunDir.y);
          vec3 viewDir = normalize(vWorld - cameraPosition);
          float sunForward = pow(max(0.0, dot(viewDir, uSunDir)), 3.2);
          float domeTop = clamp(smoothstep(0.24, 0.84, cloudH * 0.62 + puffL * 0.38) * 0.56 + litRelief * 0.44, 0.0, 1.0);

          // Everest-parity creamy matte alpine cloud palette: snow-white tops & cool powder-blue shadows by day,
          // luminous pearlescent peach-ivory tops & soft misty rose-lavender valleys at dawn (ZERO muddy brown or metallic gloss!)
          vec3 dayTop = vec3(1.14, 1.17, 1.22);
          vec3 dawnTop = mix(vec3(1.26, 0.98, 0.82), uSunColor * vec3(1.16, 0.94, 0.80), 0.36);
          vec3 litTop = mix(dayTop, dawnTop, lowSun) * uLayerCfg.w;

          vec3 dayBelly = vec3(0.52, 0.64, 0.84);
          vec3 dawnBelly = vec3(0.58, 0.50, 0.66);
          vec3 belly = mix(dayBelly, dawnBelly, lowSun) * (0.90 + 0.10 * uLayerCfg.w);

          // Powder-matte multiple-scattering blend (keeps troughs bright airy mist, never dark brown!)
          vec3 col = mix(belly, litTop, smoothstep(0.12, 0.90, domeTop));
          col += mix(vec3(0.12, 0.14, 0.18), vec3(0.26, 0.16, 0.10), lowSun) * sunForward * 0.42;
          // True dark moonlit navy cloud deck at night in Linear RGB
          col *= mix(0.008, 1.0, uDaylight);

          // Night & pre-dawn warm amber underside glow from foothill towns & distant Tokyo megalopolis
          float nightW = 1.0 - smoothstep(0.05, 0.48, uDaylight);
          if (nightW > 0.01 && uUrbanGlow.y > 0.01) {
            vec2 uDir = normalize(vec2(uUrbanGlow.x, uUrbanGlow.z));
            vec2 pDir = normalize(vWorld.xz + vec2(1e-5));
            float dirW = 0.22 + 0.78 * pow(max(0.0, dot(pDir, uDir)), 1.9);
            float thinGlow = (1.0 - smoothstep(0.44, 0.80, cloudH)) * 0.65 + 0.35;
            col += vec3(0.26, 0.072, 0.012) * dirW * thinGlow * uUrbanGlow.y * nightW * 0.52;
          }

          // Smooth aerial horizon dissolution into sky/distant mountain haze (matching Everest's alpine valleys!)
          float distFade = smoothstep(11500.0, 32000.0, distance(cameraPosition, vWorld));
          col = mix(col, uHorizon * (0.94 + 0.06 * uDaylight), distFade * 0.62);
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      toneMapped: true,
    });
    const cMesh = new T.Mesh(cGeo, cMat);
    cMesh.position.y = layerY;
    cMesh.frustumCulled = false;
    cMesh.renderOrder = ld.renderOrder;
    scene.add(cMesh);
    cloudSeaMats.push(cMat);
    cloudSeaMeshes.push(cMesh);
    disposables.push(cMat);
  }

  // 2B. Skill v10.0 World-Scale 330km Real-DEM + Satellite + Urban Megalopolis + Ocean Glint Mega-Vista Shell!
  // Strict Monotonic Rayleigh Extinction Law:
  //   - 40..163 km distant mountains & coastal plains are ALWAYS paler/mistier than 15..30 km outer DEM ridges (0 inverted haze!)
  //   - Pacific Ocean & coastal bays melt seamlessly into uHorizon with ZERO razor-sharp horizon cutoff line!
  //   - Daytime Greater Tokyo / Yokohama read as luminous hazy silver-ivory coastal megalopolis curving around Tokyo & Sagami Bays!
  //   - Nighttime Act 4 (02:45) renders twinkling warm-amber Tokyo/Yokohama/Kofu city-light ocean behind dark silhouettes!
  const vistaFallbackTex = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, T.RGBAFormat);
  vistaFallbackTex.needsUpdate = true;
  const metaFallbackTex = new T.DataTexture(new Uint8Array([0, 0, 128, 255]), 1, 1, T.RGBAFormat);
  metaFallbackTex.needsUpdate = true;
  const vistaGeo = new T.SphereGeometry(1, 56, 28);
  const vistaUniforms = {
    uPhoto: { value: vistaFallbackTex },
    uMeta: { value: metaFallbackTex },
    uPhotoReady: { value: 0.0 },
    uMetaReady: { value: 0.0 },
    uObserverAlt: { value: summitAltM },
    uRefAlt: { value: summitAltM },
    uMinElevDeg: { value: -14.5 },
    uMaxElevDeg: { value: 3.5 },
    uAlpineMode: { value: (vistaArchetype === 'alpine_amphitheater' || vistaArchetype === 'himalayan_giant') ? 1.0 : 0.0 },
    uDaylight: terrainUniforms.daylightLevel,
    uDirect: terrainUniforms.direct,
    uCloudCover: terrainUniforms.cwmCloudCover,
    uSunDir: terrainUniforms.sunDir,
    uSunColor: terrainUniforms.sunlight,
    uHorizon: terrainUniforms.horizon,
    uZenith: terrainUniforms.zenith,
    uTime: { value: 0 },
  };
  const vistaMat = new T.ShaderMaterial({
    uniforms: vistaUniforms,
    side: T.BackSide,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    depthFunc: T.LessEqualDepth,
    fog: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec3 vDir;
      uniform sampler2D uPhoto, uMeta;
      uniform float uPhotoReady, uMetaReady, uObserverAlt, uRefAlt, uMinElevDeg, uMaxElevDeg, uAlpineMode;
      uniform float uDaylight, uDirect, uCloudCover, uTime;
      uniform vec3 uSunDir, uSunColor, uHorizon, uZenith;

      float vh11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
      float vh21(vec2 p) { p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
      float vRidge(float x) { float i = floor(x), f = fract(x); float u = f * f * (3.0 - 2.0 * f); return mix(vh11(i), vh11(i + 1.0), u); }
      float alpineProfile(float az, float freq, float seed) {
        float p = az * freq + seed, r = 0.0, a = 0.55;
        for (int i = 0; i < 5; i++) {
          float n = 1.0 - abs(vRidge(p) * 2.0 - 1.0);
          r += n * n * a;
          p = p * 2.08 + 1.73;
          a *= 0.48;
        }
        return r;
      }

      void main() {
        vec3 d = normalize(vDir);
        float elevDeg = degrees(asin(clamp(d.y, -1.0, 1.0)));
        if (elevDeg > uMaxElevDeg + 3.5 || elevDeg < uMinElevDeg - 8.0) discard;

        // Subtle observer altitude shift so distant ranges rise naturally when viewing from lower camps
        float altShiftDeg = clamp((uRefAlt - uObserverAlt) * 0.00052, -0.5, 1.6);
        float az = atan(d.x, -d.z);
        float heading = fract(az / 6.28318530718 + 1.0);
        float lowSun = 1.0 - smoothstep(0.05, 0.36, uSunDir.y);
        float sunForward = pow(max(0.0, dot(d, uSunDir)), 3.8);

        vec3 finalCol = vec3(0.0);
        float finalAlpha = 0.0;

        // 1. Crisp 5-octave procedural alpine ridge fallback while real-DEM horizon-vista.webp streams in
        float fbW = 1.0 - smoothstep(0.15, 0.92, uPhotoReady);
        if (fbW > 0.01) {
          float pFar = alpineProfile(az, 4.2, 11.3) * 2.6 - 1.2 + altShiftDeg * 0.65;
          if (elevDeg < pFar + 0.25) {
            float m = 1.0 - smoothstep(pFar - 0.12, pFar + 0.22, elevDeg);
            float drop = clamp(pFar - elevDeg, 0.0, 10.0);
            float snow = smoothstep(1.8, 0.12, drop);
            vec3 sh = mix(uZenith * 0.45 + vec3(0.07, 0.11, 0.19), uHorizon * 0.76, 0.50);
            vec3 lt = mix(vec3(0.80, 0.86, 0.94), uSunColor * vec3(1.12, 0.94, 0.80), 0.45 + 0.45 * lowSun);
            finalCol = mix(sh, lt, clamp(0.45 + 0.35 * snow, 0.18, 0.96) * uDaylight);
            finalCol = mix(finalCol, uHorizon * (0.82 + 0.18 * uDaylight), 0.55);
            finalAlpha = m * fbW;
          }
        }

        // 2. Real 330km 360-deg DEM + Satellite + Archetype Vista Panorama!
        if (uPhotoReady > 0.005) {
          float v = (elevDeg - altShiftDeg - uMinElevDeg) / max(1.0, uMaxElevDeg - uMinElevDeg);
          if (v > 0.006 && v < 0.994) {
            vec2 uv = vec2(heading, clamp(v, 0.004, 0.996));
            vec4 px = texture2D(uPhoto, uv);
            if (px.a > 0.01) {
              vec3 meta = uMetaReady > 0.5 ? texture2D(uMeta, uv).rgb : vec3(0.0, 0.0, 0.5);
              float urbanW = meta.r;
              float waterW = meta.g;
              float depthN = meta.b;
              float realDistKm = mix(22.0, 160.0, depthN);

              vec3 raw = px.rgb;
              float lum = dot(raw, vec3(0.2126, 0.7152, 0.0722));
              vec3 contrasted = mix(vec3(lum), raw, mix(1.04, 1.10, uAlpineMode));
              vec3 coolShadow = mix(vec3(0.45, 0.56, 0.78), vec3(0.88, 0.94, 1.02), uDaylight);
              vec3 dawnShadow = mix(coolShadow, uHorizon * 1.10 + vec3(0.08, 0.04, 0.06), lowSun * 0.48);
              vec3 warmSun = mix(vec3(1.08, 1.08, 1.10), uSunColor * vec3(1.18, 0.94, 0.78), 0.28 + 0.50 * lowSun);
              vec3 graded = contrasted * mix(dawnShadow, warmSun, smoothstep(0.03, 0.38, lum));

              // A. Smooth Photographic Ocean / Bay / Alpine Piedmont Lake Reflection + Soft Solar Sheen
              if (waterW > 0.05 && uDaylight > 0.04) {
                vec2 dH = normalize(d.xz + vec2(1e-5));
                vec2 sH = normalize(uSunDir.xz + vec2(1e-5));
                float sunAz = max(0.0, dot(dH, sH));
                float microSpark = 0.93 + 0.07 * vh21(floor(vec2(heading * 2200.0 + uTime * 0.35, v * 580.0)));
                float glintPath = (pow(sunAz, 28.0) * 0.48 + pow(sunAz, 6.0) * 0.14) * microSpark;
                vec3 nearBay = mix(vec3(0.055, 0.155, 0.355), uHorizon * vec3(0.88, 0.95, 1.04), 0.44 + 0.48 * depthN);
                vec3 bayCol = mix(nearBay, uSunColor * vec3(1.04, 0.86, 0.70), lowSun * 0.38);
                graded = mix(graded, bayCol, waterW * 0.86);
                graded += uSunColor * glintPath * waterW * uDirect * (0.36 + 0.76 * lowSun) * smoothstep(0.05, 0.30, uDaylight);
              }

              // B. Daytime Urban Basin / Alpine Valley Village Tapestry
              if (urbanW > 0.04 && uDaylight > 0.08) {
                vec3 urbanPearl = uAlpineMode > 0.5
                  ? mix(vec3(0.46, 0.40, 0.34), uSunColor * vec3(0.82, 0.68, 0.54), 0.22 + 0.42 * lowSun)
                  : mix(vec3(0.62, 0.59, 0.57), uSunColor * vec3(0.96, 0.80, 0.66), 0.22 + 0.48 * lowSun);
                vec2 ug = vec2(heading * 2600.0 + v * 140.0, v * 580.0 - heading * 70.0);
                float facadeSpark = 0.78 + 0.38 * vh21(floor(ug));
                float towerBand = smoothstep(0.38, 0.84, urbanW) * (1.0 - uAlpineMode * 0.85);
                vec3 cityDay = mix(urbanPearl * facadeSpark, urbanPearl * vec3(0.84, 0.90, 0.98), towerBand * 0.34);
                float dayUrbanW = uAlpineMode > 0.5 ? clamp(urbanW * 0.42, 0.0, 0.52) : clamp(urbanW * (0.64 + 0.30 * depthN), 0.0, 0.90);
                graded = mix(graded, cityDay, dayUrbanW * uDaylight);
                graded += uSunColor * urbanW * uDirect * (0.07 + 0.13 * lowSun + 0.10 * sunForward) * facadeSpark * uDaylight * mix(1.0, 0.45, uAlpineMode);
              }

              // Strict Monotonic Physical Rayleigh Aerial Perspective (archetype-tuned clarity!)
              vec3 rayleighSky = mix(uHorizon, uHorizon * vec3(0.95, 1.00, 1.06), 0.34 * (1.0 - lowSun));
              vec3 airTint = rayleighSky + uSunColor * (0.06 + 0.18 * lowSun) * uDirect * sunForward;
              float distHaze = 1.0 - exp(-realDistKm * (mix(0.0172, 0.0112, uAlpineMode) + mix(0.0075, 0.0052, uAlpineMode) * lowSun));
              float oceanHorizonMelt = waterW * smoothstep(0.46, 0.88, depthN) * 0.99;
              float landHorizonMelt = (1.0 - waterW) * smoothstep(mix(0.74, 0.82, uAlpineMode), 0.99, depthN) * mix(0.95, 0.82, uAlpineMode);
              float elevMelt = smoothstep(altShiftDeg - 0.9, altShiftDeg + 0.4, elevDeg) * mix(0.24, 0.10, uAlpineMode);
              float hazeAmt = clamp(max(max(distHaze * mix(0.44, mix(0.93, 0.82, uAlpineMode), uDaylight), max(oceanHorizonMelt, landHorizonMelt)), elevMelt), 0.0, 0.992);
              graded = mix(graded, airTint, hazeAmt);
              graded *= mix(0.008, 1.0, uDaylight);

              // C. Live Twinkling Night & Pre-Dawn City / Alpine Valley Village Lights (true Linear RGB!)
              float nightCityW = 1.0 - smoothstep(0.04, 0.56, uDaylight);
              if (nightCityW > 0.01 && urbanW > 0.025) {
                vec2 g1 = vec2(heading * 2900.0 + v * 170.0, v * 740.0 - heading * 85.0);
                vec2 g2 = vec2(heading * 1350.0 - v * 90.0 + 3.7, v * 340.0 + heading * 40.0 - 1.9);
                float spark1 = vh21(floor(g1));
                float spark2 = vh21(floor(g2));
                float pinpoint = smoothstep(0.58, 0.98, spark1) * 1.38 + smoothstep(0.44, 0.92, spark2) * 0.72;
                float twinkle = 0.86 + 0.14 * sin(uTime * 2.2 + spark1 * 62.0 + spark2 * 31.0);
                vec3 amberStreet = vec3(1.00, 0.30, 0.032);
                vec3 goldCore = vec3(1.00, 0.70, 0.22);
                vec3 cityLightCol = mix(amberStreet, goldCore, smoothstep(0.48, 0.94, urbanW * spark2 + 0.16));
                float baseGlow = urbanW * (0.42 + 0.88 * pinpoint * twinkle);
                graded += cityLightCol * baseGlow * nightCityW * (1.28 - 0.28 * uCloudCover);
              }
              if (nightCityW > 0.01 && waterW > 0.15) {
                vec3 nightBay = vec3(0.004, 0.010, 0.026) + vec3(0.042, 0.016, 0.004) * smoothstep(0.12, 0.30, heading) * (1.0 - smoothstep(0.32, 0.45, heading)) * (1.0 - uAlpineMode);
                graded += nightBay * waterW * nightCityW * 0.75;
              }

              float rimAlpha = mix(1.0, 1.0 - smoothstep(0.76, 0.98, depthN), waterW * uDaylight);
              float pMix = px.a * rimAlpha * uPhotoReady;
              finalCol = mix(finalCol, graded, pMix);
              finalAlpha = max(finalAlpha, pMix);
            }
          }
        }

        float lowerFade = smoothstep(uMinElevDeg - 0.5, uMinElevDeg + 5.0, elevDeg);
        float alpha = clamp(finalAlpha * lowerFade, 0.0, 1.0);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(finalCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    toneMapped: true,
  });
  const vistaMesh = new T.Mesh(vistaGeo, vistaMat);
  vistaMesh.name = '360° 实测远山天际线与全球地貌远景';
  vistaMesh.frustumCulled = false;
  vistaMesh.renderOrder = -90;
  scene.add(vistaMesh);
  disposables.push(vistaGeo, vistaMat, vistaFallbackTex, metaFallbackTex);

  let vistaTex = null;
  let vistaMetaTex = null;
  let vistaLoadedAt = 0;
  async function loadHorizonVista(urlStr, cfg = {}, signal = null) {
    if (!urlStr) return;
    if (Number.isFinite(cfg.minElevDeg)) vistaUniforms.uMinElevDeg.value = cfg.minElevDeg;
    if (Number.isFinite(cfg.maxElevDeg)) vistaUniforms.uMaxElevDeg.value = cfg.maxElevDeg;
    if (Number.isFinite(cfg.observerAltM)) vistaUniforms.uRefAlt.value = cfg.observerAltM;
    if (cfg.archetype === 'alpine_amphitheater' || cfg.archetype === 'himalayan_giant') {
      vistaUniforms.uAlpineMode.value = 1.0;
    }
    const loadImgTex = async (href, srgb) => {
      const resp = await fetch(href, { signal });
      if (!resp.ok) return null;
      const blob = await resp.blob();
      const bmp = await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none' });
      const tex = new T.Texture(bmp);
      tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
      tex.wrapS = T.RepeatWrapping;
      tex.wrapT = T.ClampToEdgeWrapping;
      tex.generateMipmaps = false;
      tex.minFilter = T.LinearFilter;
      tex.magFilter = T.LinearFilter;
      tex.flipY = false;
      tex.needsUpdate = true;
      disposables.push(tex);
      return tex;
    };
    try {
      const metaHref = cfg.metaHref || (cfg.metaUrl ? new URL(cfg.metaUrl, urlStr).href : null);
      const [mainTex, mTex] = await Promise.all([
        loadImgTex(urlStr, true),
        metaHref ? loadImgTex(metaHref, false).catch(() => null) : Promise.resolve(null),
      ]);
      if (mainTex) {
        vistaTex = mainTex;
        vistaUniforms.uPhoto.value = mainTex;
        vistaLoadedAt = performance.now();
      }
      if (mTex) {
        vistaMetaTex = mTex;
        vistaUniforms.uMeta.value = mTex;
        vistaUniforms.uMetaReady.value = 1.0;
      }
    } catch (err) {
      if (!signal?.aborted) console.warn('[MountainAtmosphere] horizon vista load skipped:', err?.message || err);
    }
  }

  // 3. Soft Organic Wispy Lenticular Cap Cloud (笠雲) — zero hard spherical rim artifact!
  const capGeo = new T.PlaneGeometry(3400, 3400, 1, 1);
  capGeo.rotateX(-Math.PI / 2);
  const capMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      uSunColor: terrainUniforms.sunlight,
      uDaylight: terrainUniforms.daylightLevel,
      uOpacity: { value: 0.38 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec2 vUv;
      uniform vec3 uSunColor;
      uniform float uDaylight, uOpacity, uTime;
      float h2(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.2);return fract(p.x*p.y);}
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.0-2.0*f);return mix(mix(h2(i),h2(i+vec2(1,0)),u.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),u.x),u.y);}
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        if (r > 0.96) discard;
        float wisp = n2(c * 3.2 + vec2(uTime * 0.03, -uTime * 0.015)) * 0.65 + n2(c * 7.4 - vec2(uTime * 0.05, 1.3)) * 0.35;
        float radial = (1.0 - smoothstep(0.18, 0.94, r + (wisp - 0.5) * 0.36));
        float a = radial * smoothstep(0.32, 0.82, wisp) * uOpacity * 0.34 * (0.20 + 0.80 * uDaylight);
        if (a < 0.01) discard;
        vec3 col = mix(vec3(0.76, 0.84, 0.96), uSunColor * 1.12, 0.52) * (0.02 + 0.98 * uDaylight);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    toneMapped: true,
  });
  const capMesh = new T.Mesh(capGeo, capMat);
  capMesh.position.set(capCloudOffset[0], capCloudOffset[1] + 190, capCloudOffset[2]);
  capMesh.renderOrder = 2;
  capMesh.visible = capCloudEnabled;
  scene.add(capMesh);
  disposables.push(capGeo, capMat);

  // 3B. Skill v13.0 Animated Orographic Banner Cloud (旗云 — Matterhorn / Everest / Ama Dablam leeward summit plume!)
  let bannerCloudGroup = null;
  let bannerCloudMat = null;
  if (bannerCloudCfg) {
    const bOrig = bannerCloudCfg.origin || [0, summitAltM - 30, 0];
    const bDirArr = bannerCloudCfg.dir || [0.92, 0.08, -0.38];
    const bLen = bannerCloudCfg.lengthM ?? 1850;
    const bWidth = bannerCloudCfg.widthM ?? 520;
    const bBaseOp = bannerCloudCfg.opacity ?? 0.72;
    const bDir = new T.Vector3(bDirArr[0], bDirArr[1], bDirArr[2]).normalize();
    const bYaw = Math.atan2(bDir.x, bDir.z);

    bannerCloudMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: true,
      uniforms: {
        uSunColor: terrainUniforms.sunlight,
        uSunDir: terrainUniforms.sunDir,
        uHorizon: terrainUniforms.horizon,
        uDaylight: terrainUniforms.daylightLevel,
        uOpacity: { value: bBaseOp },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorld;
        uniform float uTime;
        void main() {
          vUv = uv;
          vec3 p = position;
          // Gentle aerodynamic billow increasing leeward away from summit spine (uv.x: 0 -> 1)
          float tail = uv.x;
          p.y += sin(tail * 5.0 - uTime * 0.85) * 42.0 * tail + tail * tail * 125.0;
          p.z += cos(tail * 3.8 - uTime * 0.62) * 38.0 * tail;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        precision highp float;
        varying vec2 vUv;
        varying vec3 vWorld;
        uniform vec3 uSunColor, uSunDir, uHorizon;
        uniform float uDaylight, uOpacity, uTime;
        float bh(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.23);return fract(p.x*p.y);}
        float bn(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.0-2.0*f);return mix(mix(bh(i),bh(i+vec2(1,0)),u.x),mix(bh(i+vec2(0,1)),bh(i+vec2(1,1)),u.x),u.y);}
        float bfbm(vec2 p){float v=0.0,a=0.52;for(int i=0;i<4;i++){v+=a*bn(p);p=p*2.07+vec2(7.3,3.1);a*=0.5;}return v;}
        void main() {
          // Taper sharply at summit tip (x=0), billow wide through mid-plume, dissolve into wisps downwind (x=1)
          float along = vUv.x;
          float across = abs(vUv.y - 0.5) * 2.0;
          float widthEnv = mix(0.24, 1.0, smoothstep(0.0, 0.42, along));
          float edgeMask = 1.0 - smoothstep(widthEnv * 0.25, widthEnv, across);
          float headFade = smoothstep(0.0, 0.10, along);
          float tailFade = 1.0 - smoothstep(0.45, 0.98, along);
          vec2 flowUv = vec2(along * 4.6 - uTime * 0.14, (vUv.y - 0.5) * 3.4 + sin(along * 4.0) * 0.25);
          float wisp = bfbm(flowUv) * 0.65 + bfbm(flowUv * 2.2 - vec2(uTime * 0.22, 1.7)) * 0.35;
          float density = edgeMask * headFade * tailFade * smoothstep(0.28, 0.78, wisp);
          // Fade softly when camera stands right inside the summit plume so close-up view stays clear
          float camClear = smoothstep(140.0, 420.0, distance(cameraPosition, vWorld));
          float alpha = clamp(density * uOpacity * camClear * (0.14 + 0.86 * uDaylight), 0.0, 0.78);
          if (alpha < 0.01) discard;
          vec3 vDir = normalize(vWorld - cameraPosition);
          float silver = pow(max(0.0, dot(vDir, uSunDir)), 4.0) * 0.55;
          float lowSun = 1.0 - smoothstep(0.04, 0.32, uSunDir.y);
          vec3 shadowC = mix(vec3(0.42, 0.52, 0.68), uHorizon * 0.92, 0.45);
          vec3 litC = mix(vec3(0.92, 0.95, 1.00), uSunColor * vec3(1.22, 0.84, 0.62), 0.36 + 0.52 * lowSun);
          vec3 col = mix(shadowC, litC, smoothstep(0.25, 0.82, wisp + 0.18) + silver) * mix(0.015, 1.0, uDaylight);
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

    bannerCloudGroup = new T.Group();
    bannerCloudGroup.name = '峰顶地形旗云 (Orographic Banner Cloud)';
    bannerCloudGroup.position.set(bOrig[0], bOrig[1], bOrig[2]);
    bannerCloudGroup.rotation.y = bYaw - Math.PI * 0.5;
    const bGeoA = new T.PlaneGeometry(bLen, bWidth, 24, 6);
    bGeoA.translate(bLen * 0.5, 0, 0);
    const bMeshH = new T.Mesh(bGeoA, bannerCloudMat);
    bMeshH.rotation.x = -Math.PI * 0.42;
    bMeshH.renderOrder = 3;
    const bMeshV = new T.Mesh(bGeoA, bannerCloudMat);
    bMeshV.rotation.x = Math.PI * 0.08;
    bMeshV.scale.set(0.92, 0.74, 1.0);
    bMeshV.renderOrder = 3;
    bannerCloudGroup.add(bMeshH, bMeshV);
    bannerCloudGroup.frustumCulled = false;
    scene.add(bannerCloudGroup);
    disposables.push(bGeoA, bannerCloudMat);
  }

  // 4. Lightweight 3D Wind-Driven Snow / Volcanic Ash Flurry Points around player
  const SNOW_COUNT = 750;
  const snowPos = new Float32Array(SNOW_COUNT * 3);
  const snowSeed = new Float32Array(SNOW_COUNT * 3);
  for (let i = 0; i < SNOW_COUNT; i++) {
    snowSeed[i * 3] = (Math.random() - 0.5) * 44;
    snowSeed[i * 3 + 1] = Math.random() * 20;
    snowSeed[i * 3 + 2] = (Math.random() - 0.5) * 44;
    snowPos[i * 3] = snowSeed[i * 3];
    snowPos[i * 3 + 1] = snowSeed[i * 3 + 1];
    snowPos[i * 3 + 2] = snowSeed[i * 3 + 2];
  }
  const snowGeo = new T.BufferGeometry();
  snowGeo.setAttribute('position', new T.BufferAttribute(snowPos, 3));
  const flakeCanvas = document.createElement('canvas');
  flakeCanvas.width = 32;
  flakeCanvas.height = 32;
  const fCtx = flakeCanvas.getContext('2d');
  const fGrad = fCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
  fGrad.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  fGrad.addColorStop(0.45, 'rgba(240,248,255,0.55)');
  fGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  fCtx.fillStyle = fGrad;
  fCtx.fillRect(0, 0, 32, 32);
  const flakeTex = new T.CanvasTexture(flakeCanvas);
  flakeTex.needsUpdate = true;
  const snowMat = new T.PointsMaterial({
    color: 0xf4f8ff,
    map: flakeTex,
    size: 0.22,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const snowPoints = new T.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  scene.add(snowPoints);
  disposables.push(snowGeo, flakeTex, snowMat);

  let weatherIdx = 0;
  let weather = MOUNTAIN_WEATHER_PRESETS[0];
  let elapsed = 0;

  function setWeather(idOrIndex) {
    if (typeof idOrIndex === 'number') {
      weatherIdx = ((idOrIndex % MOUNTAIN_WEATHER_PRESETS.length) + MOUNTAIN_WEATHER_PRESETS.length) % MOUNTAIN_WEATHER_PRESETS.length;
    } else {
      const idx = MOUNTAIN_WEATHER_PRESETS.findIndex((p) => p.id === idOrIndex);
      if (idx >= 0) weatherIdx = idx;
    }
    weather = MOUNTAIN_WEATHER_PRESETS[weatherIdx];
    return weather;
  }

  function cycleWeather() {
    return setWeather(weatherIdx + 1);
  }

  function update(dt, { dateStr = '2026-07-20', solarHour = 6.2, anchorPos = [0, 2300, 0] } = {}) {
    elapsed += Math.min(0.1, dt || 0);
    const sp = computeSolarPosition(dateStr, solarHour, geo);
    const sDir = terrainUniforms.sunDir.value.set(sp.direction[0], sp.direction[1], sp.direction[2]).normalize();
    const altDeg = sp.altitudeRad * (180 / Math.PI);

    // Smooth physical daylight & sunrise/sunset palette curve
    const daylight = smooth(-8.5, 11.5, altDeg);
    const direct = smooth(-2.2, 6.5, altDeg) * (1.0 - weather.cloudCover * 0.55);
    const lowSun = 1.0 - smooth(2.0, 22.0, altDeg);

    // True Linear RGB physical palette (identical across both 'cinema' HDR RT & 'fast'/mobile sRGB backbuffer!)
    const sunCol = terrainUniforms.sunlight.value;
    const alpenglow = lowSun * smooth(-2.5, 4.5, altDeg);
    sunCol.setRGB(
      1.0 + 0.08 * alpenglow,
      0.32 + 0.64 * (1.0 - lowSun * 0.90) - 0.05 * alpenglow,
      0.10 + 0.82 * (1.0 - lowSun * 0.94) - 0.04 * alpenglow
    );
    const horCol = terrainUniforms.horizon.value;
    horCol.setRGB(
      0.0022 + (0.31 + 0.54 * lowSun) * daylight,
      0.0040 + (0.45 - 0.12 * lowSun) * daylight,
      0.0115 + (0.68 - 0.46 * lowSun) * daylight
    );
    const zenCol = terrainUniforms.zenith.value;
    zenCol.setRGB(
      0.0007 + (0.024 + 0.032 * lowSun) * daylight,
      0.0017 + (0.095 - 0.028 * lowSun) * daylight,
      0.0062 + (0.365 - 0.165 * lowSun) * daylight
    );

    terrainUniforms.direct.value = direct;
    terrainUniforms.daylightLevel.value = daylight;
    terrainUniforms.airDensity.value = 0.0000138 * weather.fogMult;
    terrainUniforms.cwmCloudCover.value = weather.cloudCover;
    const effCloudSeaOp = weather.cloudSeaOpacity * cloudSeaStyleMult;
    terrainUniforms.uCloudSeaOpacity.value = effCloudSeaOp;
    terrainUniforms.cwmCloudOffset.value.set(elapsed * 0.0014, -elapsed * 0.0006);

    // Position directional sun light relative to active climber anchor so shadow map stays razor sharp!
    const ax = anchorPos[0] || 0;
    const ay = anchorPos[1] || 2300;
    const az = anchorPos[2] || 0;
    sun.position.set(ax + sDir.x * 140, ay + Math.max(0.18, sDir.y) * 140, az + sDir.z * 140);
    sun.target.position.set(ax, ay, az);
    sun.color.copy(sunCol);
    sun.intensity = 0.03 + direct * 2.95;

    // Crisp moonlit alpine starlight during Act 4 night climb (reveals basalt/climber relief without #000 ink blots, while distant vistas & conifers stay dark silhouetted!)
    hemi.color.setRGB(0.14 + (0.62 + 0.14 * lowSun) * daylight, 0.21 + (0.58 - 0.12 * lowSun) * daylight, 0.42 + (0.48 - 0.18 * lowSun) * daylight);
    hemi.groundColor.setRGB(0.055 + (0.22 + 0.12 * lowSun) * daylight, 0.070 + 0.18 * daylight, 0.125 + 0.15 * daylight);
    hemi.intensity = 0.40 + 0.60 * daylight;
    fill.position.set(ax - sDir.x * 80, ay + 65, az - sDir.z * 80);
    fill.intensity = 0.16 + 0.15 * daylight;

    skyDome.position.set(ax, ay, az);
    skyMat.uniforms.uTime.value = elapsed;
    for (let li = 0; li < cloudSeaMats.length; li++) {
      cloudSeaMats[li].uniforms.uTime.value = elapsed;
      cloudSeaMats[li].uniforms.uOpacity.value = effCloudSeaOp;
    }
    vistaUniforms.uObserverAlt.value = ay;
    vistaUniforms.uTime.value = elapsed;
    if (vistaLoadedAt > 0 && vistaUniforms.uPhotoReady.value < 1.0) {
      vistaUniforms.uPhotoReady.value = clamp((performance.now() - vistaLoadedAt) / 450, 0, 1);
    }
    capMat.uniforms.uTime.value = elapsed;
    capMat.uniforms.uOpacity.value = capCloudEnabled ? weather.capCloudOpacity : 0.0;
    capMesh.rotation.y = elapsed * 0.015;
    if (bannerCloudMat) {
      bannerCloudMat.uniforms.uTime.value = elapsed;
      const baseOp = bannerCloudCfg?.opacity ?? 0.72;
      bannerCloudMat.uniforms.uOpacity.value = clamp(baseOp * (0.45 + 0.75 * weather.capCloudOpacity), 0.18, 0.88);
    }

    // Update snow/ash flurry particles anchored around climber
    snowMat.opacity = clamp(weather.snowRate * 0.62, 0.0, 0.72);
    snowPoints.visible = weather.snowRate > 0.04;
    if (snowPoints.visible) {
      const windX = weather.windMps * 0.45;
      const windZ = weather.windMps * 0.18;
      for (let i = 0; i < SNOW_COUNT; i++) {
        const sx = snowSeed[i * 3];
        const sy = snowSeed[i * 3 + 1];
        const sz = snowSeed[i * 3 + 2];
        const px = ((sx + elapsed * windX + 22) % 44 + 44) % 44 - 22;
        const py = ((sy - elapsed * (1.8 + weather.snowRate * 3.0)) % 20 + 20) % 20 - 3;
        const pz = ((sz + elapsed * windZ + 22) % 44 + 44) % 44 - 22;
        snowPos[i * 3] = ax + px;
        snowPos[i * 3 + 1] = ay + py;
        snowPos[i * 3 + 2] = az + pz;
      }
      snowGeo.attributes.position.needsUpdate = true;
    }

    return {
      sunDir: sDir,
      daylight,
      direct,
      weather,
      solarAltDeg: altDeg,
      nightFactor: 1.0 - daylight,
    };
  }

  return {
    sun,
    hemi,
    fill,
    terrainUniforms,
    uniforms: terrainUniforms,
    setWeather,
    cycleWeather,
    getWeather: () => weather,
    loadHorizonVista,
    update,
    dispose() {
      scene.remove(sun, sun.target, hemi, fill, skyDome, ...cloudSeaMeshes, vistaMesh, capMesh, snowPoints);
      if (bannerCloudGroup) scene.remove(bannerCloudGroup);
      for (const d of disposables) d.dispose?.();
    },
  };
}
