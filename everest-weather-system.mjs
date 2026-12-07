// Real-Time Himalayan Weather Engine for Mount Everest (0 KB external downloads!)
// Features 4 live-switchable authentic mountain weather regimes:
//   1. 旗云飞雪 (banner)   — Signature Everest Summit jet-stream banner cloud + ridge spindrift + sparkling diamond-dust
//   2. 晴空澄澈 (clear)    — Crystal post-monsoon cobalt sky + subtle summit wisp + maximum 240 km clarity
//   3. 云海翻涌 (cloudsea) — Thick billowing golden-lit valley cloud ocean up to 6,620 m with peaks piercing above
//   4. 暴风白化 (blizzard) — Intense Death-Zone driving 3D snow squall, 26 m/s gusts, storm sky & compressed visibility

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const EVEREST_WEATHER_PRESETS = Object.freeze([
  {
    id: 'banner',
    label: '旗云飞雪',
    cloudCover: 0.11,
    fogMult: 1.0,
    windMps: 14,
    bannerOpacity: 0.92,
    spindriftOpacity: 0.68,
    cloudSeaOpacity: 0.78,
    cloudSeaAltM: 5860,
    snowRate: 0.42,
    frostVignette: 0.08,
    stormAudio: 0.25,
  },
  {
    id: 'clear',
    label: '晴空澄澈',
    cloudCover: 0.05,
    fogMult: 0.85,
    windMps: 8,
    bannerOpacity: 0.52,
    spindriftOpacity: 0.28,
    cloudSeaOpacity: 0.42,
    cloudSeaAltM: 5480,
    snowRate: 0.16,
    frostVignette: 0.0,
    stormAudio: 0.06,
  },
  {
    id: 'cloudsea',
    label: '云海翻涌',
    cloudCover: 0.24,
    fogMult: 1.18,
    windMps: 11,
    bannerOpacity: 0.84,
    spindriftOpacity: 0.42,
    cloudSeaOpacity: 0.96,
    cloudSeaAltM: 6480,
    snowRate: 0.24,
    frostVignette: 0.05,
    stormAudio: 0.16,
  },
  {
    id: 'blizzard',
    label: '暴风白化',
    cloudCover: 0.74,
    fogMult: 2.85,
    windMps: 26,
    bannerOpacity: 0.95,
    spindriftOpacity: 0.94,
    cloudSeaOpacity: 0.82,
    cloudSeaAltM: 7180,
    snowRate: 1.0,
    frostVignette: 0.62,
    stormAudio: 1.0,
  },
]);

function buildCloudTerrainHeightTex(T, sampleHeight) {
  const N = 160;
  const data = new Uint8Array(N * N * 4);
  const minX = 400 - 36000, minZ = 1200 - 36000, span = 72000;
  for (let j = 0; j < N; j++) {
    const z = minZ + (j / (N - 1)) * span;
    for (let i = 0; i < N; i++) {
      const x = minX + (i / (N - 1)) * span;
      const hRaw = sampleHeight ? sampleHeight(x, z) : NaN;
      // Encode elevation in [2500m..9500m] into 16-bit RG (works universally on WebGL1/2 & iOS Safari)
      const h = Number.isFinite(hRaw) ? hRaw : 4200;
      const norm = clamp((h - 2500) / 7000, 0, 1);
      const q = Math.round(norm * 65535);
      const idx = (j * N + i) * 4;
      data[idx] = (q >> 8) & 255;
      data[idx + 1] = q & 255;
      data[idx + 2] = Number.isFinite(hRaw) ? 255 : 0;
      data[idx + 3] = 255;
    }
  }
  const tex = new T.DataTexture(data, N, N, T.RGBAFormat);
  tex.minFilter = T.LinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.wrapS = T.ClampToEdgeWrapping;
  tex.wrapT = T.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function buildCloudFbmTexture(T) {
  const N = 256;
  const pxCount = N * N;
  const rBuf = new Float32Array(pxCount);
  const gBuf = new Float32Array(pxCount);
  const bBuf = new Float32Array(pxCount);
  const x0Lut = new Uint16Array(N);
  const x1Lut = new Uint16Array(N);
  const sxLut = new Float32Array(N);

  const addOctave = (out, period, amp, seed) => {
    const len = period * period;
    const g = new Float32Array(len);
    let s = seed >>> 0;
    let sum = 0;
    for (let i = 0; i < len; i++) {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      const v = s / 4294967296;
      g[i] = v;
      sum += v;
    }
    // Re-center small coarse grids so low-octave channels keep balanced ~0.5 mean
    const shift = 0.5 - sum / len;
    if (period <= 8) {
      for (let i = 0; i < len; i++) g[i] = clamp(g[i] + shift, 0, 1);
    }
    const mask = period - 1;
    const scale = period / N;
    for (let x = 0; x < N; x++) {
      const fx = x * scale;
      const ix = fx | 0;
      const tx = fx - ix;
      x0Lut[x] = ix & mask;
      x1Lut[x] = (ix + 1) & mask;
      sxLut[x] = tx * tx * (3 - 2 * tx);
    }
    for (let y = 0; y < N; y++) {
      const fy = y * scale;
      const iy = fy | 0;
      const ty = fy - iy;
      const sy = ty * ty * (3 - 2 * ty);
      const invSy = 1 - sy;
      const y0 = (iy & mask) * period;
      const y1 = ((iy + 1) & mask) * period;
      const row = y * N;
      for (let x = 0; x < N; x++) {
        const x0 = x0Lut[x];
        const x1 = x1Lut[x];
        const sx = sxLut[x];
        const a = g[y0 + x0];
        const b = g[y0 + x1];
        const c = g[y1 + x0];
        const d = g[y1 + x1];
        out[row + x] += ((a + (b - a) * sx) * invSy + (c + (d - c) * sx) * sy) * amp;
      }
    }
  };

  // R: 4-octave periodic cloud fBm (soft billowing cumulus shapes)
  addOctave(rBuf, 4, 0.54, 10139);
  addOctave(rBuf, 8, 0.259, 22447);
  addOctave(rBuf, 16, 0.124, 48857);
  addOctave(rBuf, 32, 0.060, 91303);
  // G: higher-frequency 3-octave detail wisps (directional turbulence / plume filaments)
  addOctave(gBuf, 8, 0.54, 137117);
  addOctave(gBuf, 16, 0.30, 265443);
  addOctave(gBuf, 32, 0.16, 519229);
  // B: soft broad billow mask
  addOctave(bBuf, 2, 0.65, 771883);
  addOctave(bBuf, 4, 0.35, 991421);

  const data = new Uint8Array(pxCount * 4);
  for (let i = 0; i < pxCount; i++) {
    const idx = i * 4;
    const r = rBuf[i] * 255 + 0.5;
    const g = gBuf[i] * 255 + 0.5;
    const b = bBuf[i] * 255 + 0.5;
    data[idx] = r < 0 ? 0 : r > 255 ? 255 : r | 0;
    data[idx + 1] = g < 0 ? 0 : g > 255 ? 255 : g | 0;
    data[idx + 2] = b < 0 ? 0 : b > 255 ? 255 : b | 0;
    data[idx + 3] = 255;
  }
  const tex = new T.DataTexture(data, N, N, T.RGBAFormat);
  tex.colorSpace = T.NoColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export function createEverestWeatherSystem({ T, scene, sky, survey = null, low = false }) {
  const group = new T.Group();
  group.name = '珠峰实时高山天气系统（旗云、吹雪、云海与风雪粒子）';
  scene.add(group);

  const disposables = [];
  let presetIdx = 0; // Default: 旗云飞雪 (signature Everest visual!)
  const live = { ...EVEREST_WEATHER_PRESETS[0] };

  const cloudFbmTex = buildCloudFbmTexture(T);
  disposables.push(cloudFbmTex);

  const shared = {
    uTime: { value: 0 },
    uSunDir: sky.uniforms.sunDir,
    uSunlight: sky.uniforms.sunlight,
    uHorizon: sky.uniforms.horizon,
    uZenith: sky.uniforms.zenith,
    uDirect: sky.uniforms.direct,
    uDaylight: sky.uniforms.daylightLevel,
  };

  // =========================================================================
  // 1. ICONIC EVEREST SUMMIT JET-STREAM BANNER CLOUD (珠峰旗云) + RIDGE SPINDRIFT
  //    Multi-plane volumetric sunlit snow plume streaming leeward off 8,848.86 m!
  // =========================================================================
  const plumeUniforms = {
    ...shared,
    uCloudFbm: { value: cloudFbmTex },
    uOpacity: { value: live.bannerOpacity },
    uWind: { value: live.windMps },
  };

  const plumeMat = new T.ShaderMaterial({
    uniforms: plumeUniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      uniform float uTime, uWind;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vec3 p = position;
        float dist01 = uv.x;
        // Billow & wave along the jet stream flow
        float spd = 0.55 + uWind * 0.035;
        p.y += sin(dist01 * 7.5 - uTime * spd) * (18.0 + dist01 * 95.0) * dist01;
        p.z += cos(dist01 * 5.2 - uTime * spd * 0.85) * (14.0 + dist01 * 110.0) * dist01;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime, uOpacity, uWind, uDirect, uDaylight;
      uniform vec3 uSunDir, uSunlight, uHorizon, uZenith;
      uniform sampler2D uCloudFbm;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        if (uOpacity < 0.01) discard;
        vec3 viewDir = normalize(vWorldPos - cameraPosition);
        // Dissolve plane gently when viewed edge-on while keeping near-summit plumes continuously visible!
        float grazingFade = smoothstep(0.10, 0.36, abs(dot(viewDir, normalize(vWorldNormal))));
        float camFade = smoothstep(16.0, 72.0, distance(cameraPosition, vWorldPos));
        if (grazingFade * camFade < 0.01) discard;
        float flow = uTime * (0.28 + uWind * 0.014);
        vec2 q = vec2(vUv.x * 4.2 - flow, (vUv.y - 0.5) * 3.1);
        vec4 t1 = texture2D(uCloudFbm, q * 0.25);
        vec4 t2 = texture2D(uCloudFbm, q * 0.525 + vec2(-flow * 0.1625, 0.775));
        float f = mix(t1.r, t1.b, 0.22);
        float f2 = mix(t2.g, t2.r, 0.38);
        float cloud = smoothstep(0.28, 0.82, f * 0.65 + f2 * 0.42);
        // Taper sharply at summit anchor, flare gracefully then dissolve downwind
        float xFade = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.38, 1.0, vUv.x));
        float ySpread = mix(0.26, 0.50, pow(vUv.x, 0.65));
        float yFade = 1.0 - smoothstep(ySpread * 0.35, ySpread, abs(vUv.y - 0.5));
        float alpha = cloud * xFade * yFade * camFade * grazingFade * uOpacity * 0.54;
        if (alpha < 0.006) discard;

        // Forward Mie silver-lining solar scatter + golden dawn alpenglow on summit snow plume
        float sunForward = pow(max(0.0, dot(viewDir, normalize(uSunDir))), 5.0);
        float lowSun = 1.0 - smoothstep(0.04, 0.28, uSunDir.y);
        float topLit = smoothstep(-0.35, 0.45, vUv.y - 0.5 + (f - 0.5) * 0.4);
        vec3 shadeCol = mix(uHorizon * 0.58 + uZenith * 0.25, vec3(0.95, 0.97, 1.0), 0.25);
        vec3 goldLit = mix(uSunlight, vec3(1.55, 0.80, 0.42), lowSun * 0.65);
        vec3 sunCol = goldLit * (0.90 + 1.15 * sunForward) * (0.35 + 0.65 * uDirect);
        vec3 col = mix(shadeCol, sunCol + vec3(0.22, 0.25, 0.30), topLit * 0.72 + 0.22);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  disposables.push(plumeMat);

  // Build crossed volumetric banner cloud sheets streaming ESE from Everest Summit (8,848.86m)
  const bannerGroup = new T.Group();
  bannerGroup.position.set(3457, 8846, 1328);
  bannerGroup.rotation.y = -0.34; // Streaming east-southeast into Kangshung valley
  const bannerGeoA = new T.PlaneGeometry(2500, 420, 22, 6);
  bannerGeoA.translate(1250, 45, 0);
  const bannerGeoB = new T.PlaneGeometry(2200, 340, 18, 5);
  bannerGeoB.rotateX(Math.PI * 0.36);
  bannerGeoB.translate(1100, 32, 0);
  const bannerGeoC = new T.PlaneGeometry(1800, 280, 14, 4);
  bannerGeoC.rotateX(-Math.PI * 0.28);
  bannerGeoC.translate(900, 58, 0);
  disposables.push(bannerGeoA, bannerGeoB, bannerGeoC);
  for (const bg of [bannerGeoA, bannerGeoB, bannerGeoC]) {
    bg.computeBoundingSphere();
    if (bg.boundingSphere) bg.boundingSphere.radius += 300;
    const m = new T.Mesh(bg, plumeMat);
    m.frustumCulled = true;
    m.renderOrder = 6;
    bannerGroup.add(m);
  }
  group.add(bannerGroup);

  // Near-Field Backlit Summit & SE Ridge Cornice Snow Plume (+1 draw call, 24 GPU-billboarded wisps!)
  // Streams continuously off the 8,848.86m cornice right in front of the player with zero 160m blind spot!
  const NEAR_PLUME_COUNT = 24;
  const nearBaseQuad = new T.PlaneGeometry(1, 1);
  const nearPlumeGeo = new T.InstancedBufferGeometry();
  nearPlumeGeo.index = nearBaseQuad.index;
  nearPlumeGeo.attributes.position = nearBaseQuad.attributes.position;
  nearPlumeGeo.attributes.uv = nearBaseQuad.attributes.uv;
  nearPlumeGeo.instanceCount = NEAR_PLUME_COUNT;
  const nearOrigins = new Float32Array(NEAR_PLUME_COUNT * 3);
  const nearSeeds = new Float32Array(NEAR_PLUME_COUNT * 4);
  let npRng = 884886;
  const nextNp = () => {
    npRng = (Math.imul(1664525, npRng) + 1013904223) >>> 0;
    return npRng / 4294967296;
  };
  for (let i = 0; i < NEAR_PLUME_COUNT; i++) {
    // 16 anchored right off the 8,848.86m summit cornice + 8 trailing off upper SE Ridge knife-edge
    const onRidge = i >= 16;
    const u = onRidge ? (i - 16) / 8 : i / 16;
    nearOrigins[i * 3] = onRidge ? (3462 + u * 62 + (nextNp() - 0.5) * 8) : (3457 + (nextNp() - 0.5) * 14);
    nearOrigins[i * 3 + 1] = onRidge ? (8842 - u * 28 + (nextNp() - 0.5) * 4) : (8847.5 + (nextNp() - 0.5) * 3.5);
    nearOrigins[i * 3 + 2] = onRidge ? (1334 + u * 68 + (nextNp() - 0.5) * 8) : (1328 + (nextNp() - 0.5) * 12);
    nearSeeds[i * 4] = (i / NEAR_PLUME_COUNT) + nextNp() * 0.08; // staggered phase
    nearSeeds[i * 4 + 1] = onRidge ? (46 + nextNp() * 78) : (58 + nextNp() * 145); // downwind run (m)
    nearSeeds[i * 4 + 2] = onRidge ? (6.5 + nextNp() * 7.5) : (8.0 + nextNp() * 10.5); // base billow size (m)
    nearSeeds[i * 4 + 3] = 0.78 + nextNp() * 0.52; // speed multiplier
  }
  nearPlumeGeo.setAttribute('aOrigin', new T.InstancedBufferAttribute(nearOrigins, 3));
  nearPlumeGeo.setAttribute('aSeed', new T.InstancedBufferAttribute(nearSeeds, 4));
  nearPlumeGeo.boundingSphere = new T.Sphere(new T.Vector3(3540, 8855, 1380), 380);
  disposables.push(nearBaseQuad, nearPlumeGeo);

  const nearPlumeUniforms = {
    ...shared,
    uCloudFbm: { value: cloudFbmTex },
    uOpacity: { value: Math.max(live.bannerOpacity, 0.72) },
    uWind: { value: live.windMps },
  };
  const nearPlumeMat = new T.ShaderMaterial({
    uniforms: nearPlumeUniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      attribute vec3 aOrigin;
      attribute vec4 aSeed;
      uniform float uTime, uWind;
      varying vec2 vUv;
      varying float vLife;
      varying float vPhase;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vPhase = aSeed.x * 6.28318;
        float speed = (0.14 + uWind * 0.0085) * aSeed.w;
        float life = fract(aSeed.x + uTime * speed);
        vLife = life;
        // Stream ESE along Everest jet-stream wind vector with organic leeward wave
        vec3 windDir = normalize(vec3(0.94, 0.09, 0.33));
        vec3 center = aOrigin + windDir * (life * aSeed.y);
        center.y += sin(life * 6.5 - uTime * 1.4 + vPhase) * (1.8 + life * 11.0) + life * 7.5;
        center.z += cos(life * 4.8 - uTime * 1.1 + vPhase) * (1.4 + life * 9.0);
        float sz = aSeed.z * mix(0.45, 2.35, pow(life, 0.68));
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 wp = center + camRight * (position.x * sz * 1.65) + camUp * (position.y * sz * 0.88);
        vWorldPos = wp;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime, uOpacity, uWind, uDirect, uDaylight;
      uniform vec3 uSunDir, uSunlight, uHorizon, uZenith;
      uniform sampler2D uCloudFbm;
      varying vec2 vUv;
      varying float vLife;
      varying float vPhase;
      varying vec3 vWorldPos;
      void main() {
        if (uOpacity < 0.01) discard;
        vec2 c = (vUv - 0.5) * 2.0;
        float r2 = dot(c * vec2(0.92, 1.12), c * vec2(0.92, 1.12));
        if (r2 >= 1.0) discard;
        float radial = pow(1.0 - r2, 1.65);
        float camDist = distance(cameraPosition, vWorldPos);
        float lensSoft = smoothstep(3.2, 11.5, camDist);
        float farSoft = 1.0 - smoothstep(680.0, 1380.0, camDist);
        float lifeFade = smoothstep(0.0, 0.14, vLife) * (1.0 - smoothstep(0.42, 1.0, vLife));
        vec2 fUv = vUv * vec2(1.45, 1.05) + vec2(-uTime * (0.26 + uWind * 0.012) + vPhase * 0.17, vPhase * 0.11);
        vec4 n1 = texture2D(uCloudFbm, fUv * 0.55);
        vec4 n2 = texture2D(uCloudFbm, fUv * 1.15 + vec2(0.31, -0.47));
        float wisp = smoothstep(0.22, 0.80, n1.r * 0.58 + n2.g * 0.48);
        float alpha = radial * wisp * lifeFade * lensSoft * farSoft * uOpacity * 0.46;
        if (alpha < 0.005) discard;
        // Intense forward Mie backlit golden fire along Everest's dawn summit cornice!
        vec3 viewDir = normalize(vWorldPos - cameraPosition);
        float sunForward = pow(max(0.0, dot(viewDir, normalize(uSunDir))), 5.5);
        float lowSun = 1.0 - smoothstep(0.04, 0.30, uSunDir.y);
        vec3 goldLit = mix(uSunlight, vec3(1.62, 0.82, 0.40), lowSun * 0.72);
        vec3 shadeCol = mix(uHorizon * 0.62 + uZenith * 0.24, vec3(0.90, 0.95, 1.0), 0.30);
        float topLit = smoothstep(-0.38, 0.52, c.y + (n1.r - 0.5) * 0.45);
        vec3 col = mix(shadeCol, goldLit * (0.95 + 1.65 * sunForward) * (0.38 + 0.68 * uDirect) + vec3(0.20, 0.24, 0.30), topLit * 0.76 + 0.20);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  disposables.push(nearPlumeMat);
  const nearPlumeMesh = new T.Mesh(nearPlumeGeo, nearPlumeMat);
  nearPlumeMesh.name = '近景珠峰顶冠逆光旗云吹雪';
  nearPlumeMesh.frustumCulled = false;
  nearPlumeMesh.renderOrder = 7;
  group.add(nearPlumeMesh);

  // Ridge spindrift plumes whipping off South Col, SE Ridge, and Lhotse Shoulder
  const spinUniforms = {
    ...shared,
    uCloudFbm: { value: cloudFbmTex },
    uOpacity: { value: live.spindriftOpacity },
    uWind: { value: live.windMps },
  };
  const spinMat = plumeMat.clone();
  spinMat.uniforms = spinUniforms;
  disposables.push(spinMat);

  const RIDGE_PLUMES = [
    { x: 3670, y: 8620, z: 1850, len: 680, h: 120, yaw: -0.45 },
    { x: 3941, y: 7905, z: 2952, len: 760, h: 135, yaw: -0.32 },
    { x: 2950, y: 7680, z: 3650, len: 920, h: 170, yaw: -0.58 },
    { x: 1120, y: 7340, z: 3350, len: 880, h: 165, yaw: -0.25 },
  ];
  const spinGroup = new T.Group();
  for (const rp of RIDGE_PLUMES) {
    const g = new T.PlaneGeometry(rp.len, rp.h, 12, 3);
    g.translate(rp.len * 0.5, rp.h * 0.22, 0);
    g.computeBoundingSphere();
    if (g.boundingSphere) g.boundingSphere.radius += 300;
    disposables.push(g);
    const m = new T.Mesh(g, spinMat);
    m.position.set(rp.x, rp.y, rp.z);
    m.rotation.y = rp.yaw;
    m.frustumCulled = true;
    m.renderOrder = 6;
    spinGroup.add(m);
  }
  group.add(spinGroup);

  // =========================================================================
  // 2. BILLOWING 3D HIMALAYAN VALLEY CLOUD SEA (立体云海)
  //    Terrain-clearance feathered cumulus deck that dissolves organically before
  //    touching ANY mountain wall — zero hard intersection cuts or transparent cliffs!
  // =========================================================================
  const terrainHeightTex = buildCloudTerrainHeightTex(T, survey?.sample);
  disposables.push(terrainHeightTex);

  const seaUniforms = {
    ...shared,
    uCloudFbm: { value: cloudFbmTex },
    uOpacity: { value: live.cloudSeaOpacity },
    uWind: { value: live.windMps },
    uDeckAlt: { value: live.cloudSeaAltM },
    uStormAudio: { value: live.stormAudio },
    uTerrainHeight: { value: terrainHeightTex },
  };

  const seaGeo = new T.PlaneGeometry(72000, 72000, 32, 32);
  seaGeo.rotateX(-Math.PI / 2);
  seaGeo.computeBoundingSphere();
  if (seaGeo.boundingSphere) seaGeo.boundingSphere.radius += 1200;
  const seaMat = new T.ShaderMaterial({
    uniforms: seaUniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      uniform float uTime, uWind;
      varying vec3 vWorldPos;
      varying float vBillow;
      varying float vCloudElev;
      float sHash(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
      float sNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(sHash(i),sHash(i+vec2(1.,0.)),f.x),mix(sHash(i+vec2(0.,1.)),sHash(i+vec2(1.,1.)),f.x),f.y);
      }
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec2 drift = vec2(uTime * (8.0 + uWind * 1.1), uTime * 3.5);
        float b1 = sNoise((wp.xz + drift) * 0.00028);
        float b2 = sNoise((wp.xz - drift * 0.6) * 0.00072);
        vBillow = b1 * 0.65 + b2 * 0.35;
        float billowY = (vBillow - 0.5) * 240.0;
        vCloudElev = wp.y + billowY;
        // Match roundEarth curvature of cwm-terrain so distant basins stay anchored below 8,000m giants
        float dCenter = length(wp.xz);
        float ct = clamp((dCenter - 4500.0) / 9500.0, 0.0, 1.0);
        float earthDrop = (dCenter * dCenter / (2.0 * 6371008.8)) * ct * ct * (3.0 - 2.0 * ct);
        wp.y += billowY - earthDrop;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime, uOpacity, uWind, uDirect, uDaylight, uDeckAlt, uStormAudio;
      uniform vec3 uSunDir, uSunlight, uHorizon, uZenith;
      uniform sampler2D uTerrainHeight;
      uniform sampler2D uCloudFbm;
      varying vec3 vWorldPos;
      varying float vBillow;
      varying float vCloudElev;

      void main() {
        if (uOpacity < 0.01) discard;
        // Fade cleanly when camera is beneath the cloud deck so looking up at peaks never shows a sharp overhead slice!
        float camAbove = cameraPosition.y - vWorldPos.y;
        float viewSideFade = smoothstep(-60.0, 260.0, camAbove);
        viewSideFade = mix(viewSideFade, max(viewSideFade, 0.22), smoothstep(0.6, 0.95, uStormAudio));
        if (viewSideFade < 0.01) discard;

        // Soft terrain-clearance feathering across 72 km: dissolve cloud vapor smoothly over 420m BEFORE meeting any wall!
        vec2 rawHUv = (vWorldPos.xz - vec2(-35600.0, -34800.0)) / 72000.0;
        float inHeightMap = step(0.0, rawHUv.x) * step(rawHUv.x, 1.0) * step(0.0, rawHUv.y) * step(rawHUv.y, 1.0);
        vec2 hUv = clamp(rawHUv, vec2(0.004), vec2(0.996));
        vec4 hTex = texture2D(uTerrainHeight, hUv);
        float groundH = 2500.0 + (hTex.r * 255.0 * 256.0 + hTex.g * 255.0) * (7000.0 / 65535.0);
        float clearance = vCloudElev - groundH;
        float terrainSoft = mix(1.0, smoothstep(-40.0, 420.0, clearance), hTex.b * inHeightMap);
        if (terrainSoft < 0.01) discard;

        vec2 drift = vec2(uTime * (12.0 + uWind * 1.4), uTime * 4.5);
        vec2 texUv = (vWorldPos.xz + drift) * 0.00008;
        vec4 c0 = texture2D(uCloudFbm, texUv);
        float n = c0.r * 0.74 + c0.g * 0.18 + c0.b * 0.08;
        // Sculpt directional sunlit billow slope for genuine 3D cumulus puffs!
        vec2 sunStep = normalize(uSunDir.xz + vec2(0.0001)) * 0.01125;
        vec4 cSun = texture2D(uCloudFbm, texUv + sunStep);
        float nSun = cSun.r * 0.74 + cSun.g * 0.18 + cSun.b * 0.08;
        float sunFace = clamp(0.52 + (n - nSun) * 4.8, 0.0, 1.0);

        // Keep Base Camp (-3954, 66) AND mid-Khumbu corridor (-1200, 1400) softly clear when uOpacity < 0.85
        // so skiing/gliding down Western Cwm stays crisp while outer Imja/Barun/Rongbuk/Makalu basins float in clouds!
        float distEbc = length(vWorldPos.xz - vec2(-3954.0, 66.0));
        float distKhumbu = length(vWorldPos.xz - vec2(-1200.0, 1400.0));
        float ebcClear = smoothstep(650.0, 2250.0, distEbc);
        float khumbuClear = smoothstep(820.0, 2650.0, distKhumbu);
        float corridorClose = max(smoothstep(0.84, 0.95, uOpacity), smoothstep(0.55, 0.90, uStormAudio));
        float valleyClearing = mix(ebcClear * khumbuClear, 1.0, corridorClose);

        float radialFade = 1.0 - smoothstep(22000.0, 35500.0, length(vWorldPos.xz - vec2(400.0, 1200.0)));
        float camDist = distance(cameraPosition, vWorldPos);
        float nearFade = smoothstep(90.0, 460.0, camDist);

        float threshold = mix(0.52, 0.24, uOpacity);
        float body = smoothstep(threshold, 0.86, n * 0.72 + vBillow * 0.34);
        float alpha = body * terrainSoft * viewSideFade * radialFade * nearFade * valleyClearing * uOpacity * 0.84;
        if (alpha < 0.008) discard;

        float twiAlpen = (1.0 - smoothstep(0.04, 0.24, uSunDir.y)) * smoothstep(-0.08, 0.06, uSunDir.y);
        float cloudAlpen = (1.0 - smoothstep(0.12, 0.22, uSunDir.y)) * smoothstep(0.008, 0.055, uSunDir.y);
        vec3 underCol = mix(uHorizon * 0.42 + uZenith * 0.34, vec3(0.22, 0.34, 0.56), 0.42);
        underCol = mix(underCol, vec3(0.14, 0.20, 0.40), twiAlpen * 0.48);
        // Velvety violet-indigo shadow troughs during 日落金山 (uSunDir.y < 0.22) for dramatic liquid-gold contrast
        underCol = mix(underCol, vec3(0.055, 0.036, 0.175), cloudAlpen * 0.84);
        // Brighter sunlit cumulus tops (1.28x) + rich coral-peach liquid-gold crests when uSunDir.y < 0.22
        vec3 topCol = mix(vec3(0.92, 0.96, 1.0), uSunlight * 1.28, 0.58) * (0.38 + 0.68 * uDirect);
        vec3 roseGold = vec3(1.48, 0.68, 0.44);
        topCol = mix(topCol, topCol * roseGold * 0.92 + vec3(0.18, 0.05, 0.04) * uDirect, twiAlpen * (0.55 + 0.45 * sunFace));
        vec3 coralPeach = mix(vec3(1.18, 0.38, 0.18), vec3(1.66, 0.68, 0.24), smoothstep(0.22, 0.92, sunFace));
        vec3 goldCrest = coralPeach * (0.34 + 0.78 * uDirect);
        topCol = mix(topCol, goldCrest, cloudAlpen * (0.74 + 0.26 * sunFace));

        // Stronger silver-lining forward Mie solar scatter along backlit cumulus rims
        vec3 viewDir = normalize(vWorldPos - cameraPosition);
        float muSun = max(0.0, dot(viewDir, normalize(uSunDir)));
        float mie = pow(muSun, 4.0) * 0.42 + pow(muSun, 14.0) * 0.55;
        float edgeSilver = (1.0 - smoothstep(0.12, 0.72, body)) * 0.55 + 0.45;
        float crestMix = mix(sunFace * 0.80 + 0.16, smoothstep(0.14, 0.88, sunFace) * 0.94 + 0.03, cloudAlpen);
        vec3 col = mix(underCol, topCol, crestMix);
        vec3 rimTint = mix(mix(uSunlight, roseGold, twiAlpen * 0.55), vec3(1.68, 0.72, 0.28), cloudAlpen * 0.75);
        col += rimTint * mie * edgeSilver * 0.46 * uDirect;
        float airBlend = 1.0 - exp(-camDist * 0.000028);
        vec3 hazeTint = mix(uHorizon * (0.76 + 0.24 * uDaylight), vec3(0.66, 0.24, 0.17) * (0.74 + 0.26 * uDaylight), cloudAlpen * 0.66);
        col = mix(col, hazeTint, airBlend * 0.58);

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  disposables.push(seaGeo, seaMat);

  const cloudSeaMesh = new T.Mesh(seaGeo, seaMat);
  cloudSeaMesh.position.set(400, live.cloudSeaAltM, 1200);
  cloudSeaMesh.frustumCulled = true;
  cloudSeaMesh.renderOrder = 5;
  group.add(cloudSeaMesh);

  // =========================================================================
  // 3. GPU-ANIMATED 3D WORLD-SPACE BLOWING SNOW & SUNLIT DIAMOND-DUST PARTICLES
  //    1,500 (650 mobile) crisp 3D crystals wrapping seamlessly around the camera!
  // =========================================================================
  const snowCount = low ? 650 : 1500;
  const boxX = 58, boxY = 30, boxZ = 58;
  const seeds = new Float32Array(snowCount * 3);
  const meta = new Float32Array(snowCount * 3); // size, speedMul, sparklePhase
  let sRng = 428848;
  const nextRand = () => {
    sRng = (Math.imul(1664525, sRng) + 1013904223) >>> 0;
    return sRng / 4294967296;
  };
  for (let i = 0; i < snowCount; i++) {
    seeds[i * 3] = nextRand() * boxX;
    seeds[i * 3 + 1] = nextRand() * boxY;
    seeds[i * 3 + 2] = nextRand() * boxZ;
    meta[i * 3] = 0.55 + nextRand() * 1.15;
    meta[i * 3 + 1] = 0.7 + nextRand() * 0.75;
    meta[i * 3 + 2] = nextRand() * 6.28318;
  }

  const snowGeo = new T.BufferGeometry();
  snowGeo.setAttribute('position', new T.BufferAttribute(seeds, 3));
  snowGeo.setAttribute('aMeta', new T.BufferAttribute(meta, 3));
  const snowUniforms = {
    ...shared,
    uCamPos: { value: new T.Vector3() },
    uBox: { value: new T.Vector3(boxX, boxY, boxZ) },
    uSnowRate: { value: live.snowRate },
    uWind: { value: live.windMps },
    uPixelRatio: { value: Math.min(2, globalThis.devicePixelRatio || 1) },
  };
  const snowMat = new T.ShaderMaterial({
    uniforms: snowUniforms,
    transparent: true,
    depthWrite: false,
    blending: T.NormalBlending,
    vertexShader: `
      attribute vec3 aMeta;
      uniform float uTime, uSnowRate, uWind, uPixelRatio;
      uniform vec3 uCamPos, uBox;
      varying float vAlpha;
      varying float vGlint;
      void main() {
        // Hide higher-index flakes smoothly when snowRate is low (diamond-dust mode vs full blizzard!)
        float idxFrac = fract(aMeta.z * 7.131);
        if (idxFrac > uSnowRate) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          vAlpha = 0.0;
          vGlint = 0.0;
          return;
        }
        float fallSpd = (1.35 + uSnowRate * 3.8) * aMeta.y;
        float windSpd = (2.8 + uWind * 0.58) * aMeta.y;
        vec3 drift = vec3(
          uTime * windSpd + sin(uTime * 1.8 + aMeta.z) * 1.4,
          -uTime * fallSpd + cos(uTime * 1.4 + aMeta.z * 1.7) * 0.6,
          uTime * windSpd * 0.35 + cos(uTime * 1.5 + aMeta.z) * 1.2
        );
        vec3 rel = mod(position + drift - uCamPos, uBox) - uBox * 0.5;
        vec3 wp = uCamPos + rel;
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        float depth = max(0.5, -mv.z);
        float nearFade = smoothstep(0.8, 3.2, depth);
        float farFade = 1.0 - smoothstep(14.0, 27.0, depth);
        vAlpha = nearFade * farFade * (0.28 + 0.52 * uSnowRate);
        vGlint = 0.5 + 0.5 * sin(uTime * 7.5 + aMeta.z * 5.0);
        float sz = aMeta.x * (1.8 + uSnowRate * 2.4) * uPixelRatio * (18.0 / depth);
        gl_PointSize = clamp(sz, 1.1, 7.5);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunlight, uHorizon;
      uniform float uDirect, uSnowRate;
      varying float vAlpha;
      varying float vGlint;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c);
        if (r > 0.5 || vAlpha < 0.01) discard;
        float soft = smoothstep(0.5, 0.08, r);
        vec3 col = mix(vec3(0.86, 0.92, 0.98), uSunlight * 1.25, 0.42 + 0.38 * vGlint * (1.0 - uSnowRate * 0.5));
        float a = soft * vAlpha * (0.65 + 0.35 * vGlint);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  disposables.push(snowGeo, snowMat);
  const snowPoints = new T.Points(snowGeo, snowMat);
  snowPoints.name = '3D高空吹雪与钻石冰晶粒子';
  snowPoints.frustumCulled = false;
  snowPoints.renderOrder = 10;
  group.add(snowPoints);

  function setPreset(idOrIdx) {
    const resolved = idOrIdx === 'dawn-summit' ? 'banner' : idOrIdx;
    const idx = typeof resolved === 'number'
      ? ((resolved % EVEREST_WEATHER_PRESETS.length) + EVEREST_WEATHER_PRESETS.length) % EVEREST_WEATHER_PRESETS.length
      : EVEREST_WEATHER_PRESETS.findIndex((p) => p.id === resolved);
    if (idx >= 0) presetIdx = idx;
    return EVEREST_WEATHER_PRESETS[presetIdx];
  }

  function cyclePreset() {
    return setPreset(presetIdx + 1);
  }

  function currentPreset() {
    return EVEREST_WEATHER_PRESETS[presetIdx];
  }

  let clock = 0;
  function update({ dt = 0, camera, pixelRatio = 1, snapImmediate = false, campCover = 0 } = {}) {
    const step = Math.min(0.1, Math.max(0, dt));
    clock += step;
    const target = EVEREST_WEATHER_PRESETS[presetIdx];
    const blend = snapImmediate ? 1.0 : Math.min(1.0, Math.max(step, 0.03) * 2.4);

    live.cloudCover += (target.cloudCover - live.cloudCover) * blend;
    live.fogMult += (target.fogMult - live.fogMult) * blend;
    live.windMps += (target.windMps - live.windMps) * blend;
    live.bannerOpacity += (target.bannerOpacity - live.bannerOpacity) * blend;
    live.spindriftOpacity += (target.spindriftOpacity - live.spindriftOpacity) * blend;
    live.cloudSeaOpacity += (target.cloudSeaOpacity - live.cloudSeaOpacity) * blend;
    live.cloudSeaAltM += (target.cloudSeaAltM - live.cloudSeaAltM) * blend;
    live.snowRate += (target.snowRate - live.snowRate) * blend;
    live.frostVignette += (target.frostVignette - live.frostVignette) * blend;
    live.stormAudio += (target.stormAudio - live.stormAudio) * blend;

    shared.uTime.value = clock;
    plumeUniforms.uOpacity.value = live.bannerOpacity;
    plumeUniforms.uWind.value = live.windMps;
    nearPlumeUniforms.uOpacity.value = Math.max(live.bannerOpacity, 0.74);
    nearPlumeUniforms.uWind.value = Math.max(live.windMps, 11.0);
    spinUniforms.uOpacity.value = live.spindriftOpacity;
    spinUniforms.uWind.value = live.windMps;

    const inOpaqueCamp = campCover > 0.96;
    bannerGroup.visible = !inOpaqueCamp && live.bannerOpacity > 0.01;
    spinGroup.visible = !inOpaqueCamp && live.spindriftOpacity > 0.01;
    const camPos = camera?.position;
    const nearSummit = camPos
      ? Math.hypot(camPos.x - 3457, camPos.y - 8846, camPos.z - 1328) < 1450
      : false;
    nearPlumeMesh.visible = !inOpaqueCamp && nearSummit && nearPlumeUniforms.uOpacity.value > 0.01;

    seaUniforms.uOpacity.value = live.cloudSeaOpacity;
    seaUniforms.uWind.value = live.windMps;
    seaUniforms.uDeckAlt.value = live.cloudSeaAltM;
    seaUniforms.uStormAudio.value = live.stormAudio;
    cloudSeaMesh.position.y = live.cloudSeaAltM;
    const camY = camera?.position?.y;
    const belowDeckClear = Number.isFinite(camY) && camY < live.cloudSeaAltM - 120 && live.stormAudio < 0.55;
    const campOccludesSea = campCover > 0.95 && live.cloudSeaAltM < 5380;
    cloudSeaMesh.visible = live.cloudSeaOpacity > 0.02 && !campOccludesSea && !belowDeckClear;

    if (camera?.position) snowUniforms.uCamPos.value.copy(camera.position);
    snowUniforms.uSnowRate.value = live.snowRate;
    snowUniforms.uWind.value = live.windMps;
    snowUniforms.uPixelRatio.value = Math.min(2, pixelRatio || 1);
    snowPoints.visible = live.snowRate > 0.02;

    return {
      id: target.id,
      label: target.label,
      cloudCover: live.cloudCover,
      fogMult: live.fogMult,
      windMps: live.windMps,
      frostVignette: live.frostVignette,
      stormAudio: live.stormAudio,
    };
  }

  function dispose() {
    scene.remove(group);
    for (const d of disposables) d.dispose();
  }

  return { update, setPreset, cyclePreset, currentPreset, dispose };
}
