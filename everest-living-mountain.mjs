/**
 * Everest Living Mountain & Environmental Storytelling Engine (everest-living-mountain.mjs)
 * Build 107 — Organic Silhouettes, Zero-Sampler Aerial Fog, 8-Point Slope Grounding,
 *             Curious Guide Choughs, Reactive Marmots & Off-Trail Breadcrumb Flags.
 *
 * Multiplies authentic Himalayan ecological vitality & historical exploration density by 5x
 * while keeping GPU overhead ultra-lean (InstancedMesh + merged vertex-colored PBR,
 * ZERO extra terrain fragment samplers, strict Apple Silicon <= 14/16 compliance).
 */

import {
  loadNpcAsset,
  loadClimberPbrTextures,
  applyNpcAerialFog,
  createClimberNpcMaterial,
  createHikerNpcMaterial,
  bakeNormalizedStaticMesh,
  applyYakGaitMaterial,
  buildYakSaddleGearGeo,
  createRiggedNpcInstance,
} from './everest-npc-models.mjs?build=everest-ascent-116';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function hash3(x, y, z) {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
  const n000 = hash3(ix, iy, iz), n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz), n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1), n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1), n111 = hash3(ix + 1, iy + 1, iz + 1);
  const nx00 = n000 + (n100 - n000) * ux, nx10 = n010 + (n110 - n010) * ux;
  const nx01 = n001 + (n101 - n001) * ux, nx11 = n011 + (n111 - n011) * ux;
  const nxy0 = nx00 + (nx10 - nx00) * uy, nxy1 = nx01 + (nx11 - nx01) * uy;
  return nxy0 + (nxy1 - nxy0) * uz;
}

function mergeColoredGeos(T, parts, { includeUv = false, includeTintMask = false } = {}) {
  let totalVerts = 0;
  const expanded = [];
  for (let p = 0; p < parts.length; p++) {
    const part = parts[p];
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    if (part.matrix) g.applyMatrix4(part.matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    const count = g.attributes.position.count;
    expanded.push({
      g,
      color: part.useVertexColors ? null : new T.Color(part.color ?? 0xffffff),
      tintMask: Number.isFinite(part.tintMask) ? part.tintMask : 0.0,
      count,
    });
    totalVerts += count;
  }
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  const uvArr = includeUv ? new Float32Array(totalVerts * 2) : null;
  const tintArr = includeTintMask ? new Float32Array(totalVerts) : null;
  let off = 0;
  for (let i = 0; i < expanded.length; i++) {
    const { g, color, tintMask, count } = expanded[i];
    pos.set(g.attributes.position.array, off * 3);
    norm.set(g.attributes.normal.array, off * 3);
    if (color === null && g.attributes.color) {
      col.set(g.attributes.color.array, off * 3);
    } else {
      const c = color || { r: 1, g: 1, b: 1 };
      for (let k = 0; k < count; k++) {
        const idx = (off + k) * 3;
        col[idx] = c.r;
        col[idx + 1] = c.g;
        col[idx + 2] = c.b;
      }
    }
    if (uvArr) {
      if (g.attributes.uv) {
        uvArr.set(g.attributes.uv.array, off * 2);
      } else {
        for (let k = 0; k < count; k++) {
          uvArr[(off + k) * 2] = 0.5;
          uvArr[(off + k) * 2 + 1] = 0.5;
        }
      }
    }
    if (tintArr) {
      tintArr.fill(tintMask, off, off + count);
    }
    off += count;
    g.dispose();
  }
  const uniqueSrc = new Set();
  for (let p = 0; p < parts.length; p++) {
    if (parts[p].disposeSource !== false) uniqueSrc.add(parts[p].geo);
  }
  uniqueSrc.forEach((srcGeo) => srcGeo.dispose());
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(norm, 3));
  out.setAttribute('color', new T.BufferAttribute(col, 3));
  if (uvArr) out.setAttribute('uv', new T.BufferAttribute(uvArr, 2));
  if (tintArr) out.setAttribute('aTintMask', new T.BufferAttribute(tintArr, 1));
  out.computeBoundingSphere();
  return out;
}

function makeMat4(T, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new T.Matrix4();
  const q = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'));
  m.compose(new T.Vector3(x, y, z), q, new T.Vector3(sx, sy, sz));
  return m;
}

/**
 * Attach zero-sampler Himalayan aerial perspective fog matching sky.terrainUniforms
 * so Act 4 dark boulders, shelter crags, yaks, and crew blend seamlessly into twilight/night air.
 */
function applyAlpineAerialFog(mat, sky, cacheKey, extraCompile = null) {
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (sh) => {
    if (sky?.terrainUniforms) {
      Object.assign(sh.uniforms, sky.terrainUniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 lmWorldPos;')
        .replace('#include <worldpos_vertex>', `
          #include <worldpos_vertex>
          vec4 lmWp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            lmWp = instanceMatrix * lmWp;
          #endif
          lmWp = modelMatrix * lmWp;
          lmWorldPos = lmWp.xyz;
        `);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 lmWorldPos;
          uniform vec3 horizon;
          uniform float daylightLevel, airDensity;
        `)
        .replace('#include <opaque_fragment>', `
          float lmDist = distance(cameraPosition, lmWorldPos);
          float lmTrans = exp(-lmDist * airDensity * 0.85);
          outgoingLight = mix(horizon * (0.72 + 0.28 * daylightLevel), outgoingLight, lmTrans);
          #include <opaque_fragment>
        `)
        .replace('#include <fog_fragment>', '');
    }
    if (extraCompile) extraCompile(sh);
  };
  return mat;
}

export function createLivingMountain({ T, scene, trip, ground, sky = null, onAmbientCue = null, GLTFLoader = null, signal = null }) {
  const root = new T.Group();
  root.name = 'everest-living-mountain';
  scene.add(root);

  let disposed = false;
  const ownedGeos = [];
  const ownedMats = [];
  const ownedTex = [];
  const riggedNpcHandles = [];
  const ownGeo = (g) => { ownedGeos.push(g); return g; };
  const ownMat = (m) => { ownedMats.push(m); return m; };
  const ownTex = (t) => { ownedTex.push(t); return t; };

  const gRoute = trip?.g || null;
  const routeLen = Number.isFinite(gRoute?.lengthM) ? gRoute.lengthM : 14677.5;

  function safeGround(x, z, fallback = 5256) {
    const h = ground?.(x, z);
    return Number.isFinite(h) ? h : fallback;
  }

  /**
   * 8-point downhill perimeter sampler: returns the lowest ground elevation around (x, z)
   * at radius r so NO boulder, stupa, tent, or shelter crag ever floats on 20-30 deg slopes!
   */
  function minGroundAround(x, z, r, fallback = 5256) {
    let minY = safeGround(x, z, fallback);
    if (r <= 0.05) return minY;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const h = ground?.(x + Math.cos(a) * r, z + Math.sin(a) * r);
      if (Number.isFinite(h) && h < minY) minY = h;
    }
    return minY;
  }

  function resolvePoint(stationM, sideM = 0) {
    const st = clamp(stationM, 0, routeLen);
    const pt = gRoute?.at?.(st) || { x: 0, y: 5256, z: 0, yaw: 0 };
    const ahead = gRoute?.at?.(Math.min(routeLen, st + 12)) || pt;
    const back = gRoute?.at?.(Math.max(0, st - 12)) || pt;
    let fx = ahead.x - back.x;
    let fz = ahead.z - back.z;
    const fl = Math.hypot(fx, fz);
    if (fl > 1e-4) { fx /= fl; fz /= fl; }
    else { fx = Math.sin(pt.yaw || 0); fz = Math.cos(pt.yaw || 0); }
    const rx = fz;
    const rz = -fx;
    const x = pt.x + rx * sideM;
    const z = pt.z + rz * sideM;
    const gy = ground?.(x, z);
    const y = Number.isFinite(gy) ? gy : (pt.y || 5256);
    return { x, y, z, fx, fz, rx, rz, yaw: Math.atan2(fx, fz), stationM: st, sideM };
  }

  // Reusable scratch objects (zero per-frame GC!)
  const tmpObj = new T.Object3D();
  const tmpColor = new T.Color();
  const tmpEuler = new T.Euler(0, 0, 0, 'YXZ');
  const tmpAxisY = new T.Vector3(0, 1, 0);
  const tmpVecA = new T.Vector3();
  const tmpVecB = new T.Vector3();
  const tmpQuat = new T.Quaternion();

  // Shared zero-sampler PBR materials with Himalayan aerial perspective fog
  const propMat = ownMat(applyAlpineAerialFog(new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.80,
    metalness: 0.10,
  }), sky, 'everest-living-prop-v2'));

  const metalPropMat = ownMat(applyAlpineAerialFog(new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.36,
    metalness: 0.68,
  }), sky, 'everest-living-metal-v2'));

  const clothUniforms = { uTime: { value: 0 }, uWind: { value: 10 } };
  const clothMat = ownMat(applyAlpineAerialFog(new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.02,
    side: T.DoubleSide,
  }), sky, 'everest-living-cloth-v2', (sh) => {
    sh.uniforms.uClothTime = clothUniforms.uTime;
    sh.uniforms.uClothWind = clothUniforms.uWind;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uClothTime, uClothWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float pin = clamp(uv.x, 0.0, 1.0);
        float ph = position.x * 3.1 + position.z * 2.7 + position.y * 1.9 + uv.x * 4.2;
        float sway = (0.042 + uClothWind * 0.0044) * pin * sin(uClothTime * (4.8 + uClothWind * 0.18) + ph);
        transformed.x += sway;
        transformed.z += sway * 0.72;
        transformed.y += sway * 0.18;`);
  }));

  // Soft radial puff texture for juniper incense smoke, yak breath, and beacon glows (1 tiny 64px canvas)
  function makePuffTexture(innerRgba, midRgba) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, innerRgba);
    grad.addColorStop(0.45, midRgba);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    return ownTex(tex);
  }
  const smokeTex = makePuffTexture('rgba(248,244,234,0.74)', 'rgba(222,226,232,0.30)');
  const beaconGlowTex = makePuffTexture('rgba(255,228,145,0.96)', 'rgba(255,156,56,0.36)');

  // =========================================================================
  // 1. ANIMATED HIMALAYAN BIRDS (Sleek Tapered Airfoils + 5 Curious Guide Choughs)
  // =========================================================================
  function buildBirdGeometry(wingspan, bodyLen, bodyColor, beakColor, tipColor) {
    // Streamlined fuselage + swept tapered airfoil wings (zero boxy paddles!)
    const body = new T.SphereGeometry(bodyLen * 0.17, 7, 5);
    body.scale(0.86, 0.78, 2.65);
    const head = new T.SphereGeometry(bodyLen * 0.135, 7, 5);
    const beak = new T.ConeGeometry(bodyLen * 0.052, bodyLen * 0.34, 5);
    beak.rotateX(Math.PI * 0.5);
    // Flared wedge tail fan
    const tail = new T.ConeGeometry(bodyLen * 0.20, bodyLen * 0.44, 4);
    tail.rotateX(-Math.PI * 0.5);
    tail.scale(1.0, 0.12, 1.0);
    // Tapered airfoil inner wings (flat teardrop cross-section)
    const wingLIn = new T.ConeGeometry(bodyLen * 0.21, wingspan * 0.34, 4);
    wingLIn.rotateZ(Math.PI * 0.5);
    wingLIn.scale(1.0, 0.12, 0.85);
    const wingRIn = new T.ConeGeometry(bodyLen * 0.21, wingspan * 0.34, 4);
    wingRIn.rotateZ(-Math.PI * 0.5);
    wingRIn.scale(1.0, 0.12, 0.85);
    // Swept pointed primary feathers outer tips
    const wingLOut = new T.ConeGeometry(bodyLen * 0.145, wingspan * 0.30, 4);
    wingLOut.rotateZ(Math.PI * 0.5);
    wingLOut.scale(1.0, 0.09, 0.72);
    const wingROut = new T.ConeGeometry(bodyLen * 0.145, wingspan * 0.30, 4);
    wingROut.rotateZ(-Math.PI * 0.5);
    wingROut.scale(1.0, 0.09, 0.72);

    const merged = mergeColoredGeos(T, [
      { geo: body, color: bodyColor, matrix: makeMat4(T, 0, 0, 0) },
      { geo: head, color: bodyColor, matrix: makeMat4(T, 0, bodyLen * 0.07, bodyLen * 0.42) },
      { geo: beak, color: beakColor, matrix: makeMat4(T, 0, bodyLen * 0.04, bodyLen * 0.66) },
      { geo: tail, color: bodyColor, matrix: makeMat4(T, 0, 0.01, -bodyLen * 0.52) },
      { geo: wingLIn, color: bodyColor, matrix: makeMat4(T, -wingspan * 0.14, 0.02, 0.05, 0, 0.18, 0.06) },
      { geo: wingRIn, color: bodyColor, matrix: makeMat4(T, wingspan * 0.14, 0.02, 0.05, 0, -0.18, -0.06) },
      { geo: wingLOut, color: tipColor, matrix: makeMat4(T, -wingspan * 0.36, 0.045, -0.05, 0, 0.34, 0.14) },
      { geo: wingROut, color: tipColor, matrix: makeMat4(T, wingspan * 0.36, 0.045, -0.05, 0, -0.34, -0.14) },
    ]);
    [body, head, beak, tail, wingLIn, wingRIn, wingLOut, wingROut].forEach((g) => g.dispose());
    return ownGeo(merged);
  }

  const birdUniforms = { uBirdTime: { value: 0 } };
  function makeBirdMat(flapFreq, flapAmp) {
    return ownMat(applyAlpineAerialFog(new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.06,
      side: T.DoubleSide,
    }), sky, `everest-bird-flap-v2-${flapFreq.toFixed(1)}`, (sh) => {
      sh.uniforms.uBirdTime = birdUniforms.uBirdTime;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          uniform float uBirdTime;
          attribute float aBirdPhase;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float wx = abs(position.x);
          if (wx > 0.07) {
            float cyc = uBirdTime * ${flapFreq.toFixed(2)} + aBirdPhase;
            float glide = smoothstep(-0.35, 0.55, sin(uBirdTime * 0.55 + aBirdPhase * 1.7));
            float flap = sin(cyc) * ${(flapAmp).toFixed(3)} * (0.26 + 0.74 * glide);
            transformed.y += flap * wx * wx * 1.42;
            transformed.z -= abs(flap) * wx * 0.14;
          }`);
    }));
  }

  // 52 Circling Alpine Choughs + 14 Reactive Ground Choughs + 5 Curious Overlook Guide Choughs = 71 instances (1 Draw Call!)
  const choughGeo = buildBirdGeometry(0.95, 0.48, 0x181c24, 0xf2bf2c, 0x262c38);
  const choughMat = makeBirdMat(9.6, 0.85);
  const CIRCLING_CHOUGH_ZONES = [
    { stationM: 64, sideM: 25, count: 12, radiusMin: 16, radiusMax: 48, altMin: 12, altMax: 34, speed: 0.34 },
    { stationM: 3045, sideM: 18, count: 10, radiusMin: 18, radiusMax: 54, altMin: 14, altMax: 38, speed: 0.32 },
    { stationM: 8115, sideM: 10, count: 12, radiusMin: 24, radiusMax: 68, altMin: 16, altMax: 46, speed: 0.28 },
    { stationM: 10340, sideM: 14, count: 8, radiusMin: 20, radiusMax: 52, altMin: 16, altMax: 42, speed: 0.30 },
    { stationM: 12660, sideM: 18, count: 10, radiusMin: 22, radiusMax: 56, altMin: 13, altMax: 36, speed: 0.33 },
  ];
  const choughData = [];
  for (let z = 0; z < CIRCLING_CHOUGH_ZONES.length; z++) {
    const cfg = CIRCLING_CHOUGH_ZONES[z];
    const center = resolvePoint(cfg.stationM, cfg.sideM);
    for (let i = 0; i < cfg.count; i++) {
      const f = i / cfg.count;
      const seed = z * 31.7 + i * 7.13;
      choughData.push({
        kind: 'circle',
        cx: center.x,
        cy: center.y,
        cz: center.z,
        radius: cfg.radiusMin + (cfg.radiusMax - cfg.radiusMin) * ((i * 0.6180339) % 1),
        alt: cfg.altMin + (cfg.altMax - cfg.altMin) * ((i * 0.381966) % 1),
        speed: cfg.speed * (0.82 + 0.38 * ((i * 0.73) % 1)) * (i % 2 === 0 ? 1 : -1),
        phase: f * Math.PI * 2 + seed,
        bobAmp: 1.4 + 2.0 * ((i * 0.47) % 1),
        scale: 0.90 + 0.22 * ((i * 0.29) % 1),
      });
    }
  }
  const GROUND_BIRD_SPOTS = [
    { stationM: 18, sideM: 6.5 }, { stationM: 28, sideM: -7.2 }, { stationM: 42, sideM: 14.0 },
    { stationM: 60, sideM: 22.0 }, { stationM: 68, sideM: 28.0 }, { stationM: 88, sideM: 18.0 },
    { stationM: 108, sideM: -19.0 }, { stationM: 3060, sideM: 20.0 }, { stationM: 8092, sideM: -8.0 },
    { stationM: 8112, sideM: -12.5 }, { stationM: 8145, sideM: -22.0 }, { stationM: 8220, sideM: 28.0 },
    { stationM: 12650, sideM: 19.0 }, { stationM: 12664, sideM: 23.0 },
  ];
  for (let i = 0; i < GROUND_BIRD_SPOTS.length; i++) {
    const pt = resolvePoint(GROUND_BIRD_SPOTS[i].stationM, GROUND_BIRD_SPOTS[i].sideM);
    choughData.push({
      kind: 'ground',
      homeX: pt.x,
      homeY: pt.y + 0.16,
      homeZ: pt.z,
      yaw: (i * 1.9) % (Math.PI * 2),
      phase: i * 2.17,
      scale: 0.92 + (i % 3) * 0.08,
      startledTimer: 0,
      escapeDirX: Math.cos(i * 2.3),
      escapeDirZ: Math.sin(i * 2.3),
    });
  }
  // 5 Curious Guide Choughs (1 per daylight act: beckon players naturally toward off-axis overlooks!)
  const GUIDE_CHOUGH_SPECS = [
    { from: [48, 8.0], to: [64, 24.5] },      // Act 1A -> Puja Overlook
    { from: [3046, 8.0], to: [3064, 21.5] },  // Act 1B -> Sherpa Serac Overlook
    { from: [8198, 12.0], to: [8226, 30.5] }, // Act 2  -> Nuptse Echo Promontory
    { from: [10366, 7.5], to: [10382, 18.5] },// Act 3  -> Upper Balcony Prayer Flags
    { from: [14346, 0.8], to: [14358, 2.8] }, // Act 5  -> Balcony AWS Weather Station
  ];
  for (let i = 0; i < GUIDE_CHOUGH_SPECS.length; i++) {
    const a = resolvePoint(GUIDE_CHOUGH_SPECS[i].from[0], GUIDE_CHOUGH_SPECS[i].from[1]);
    const b = resolvePoint(GUIDE_CHOUGH_SPECS[i].to[0], GUIDE_CHOUGH_SPECS[i].to[1]);
    choughData.push({
      kind: 'guide',
      ax: a.x, ay: a.y + 0.18, az: a.z,
      bx: b.x, by: b.y + 0.26, bz: b.z,
      yaw: Math.atan2(b.x - a.x, b.z - a.z),
      phase: 3.1 + i * 1.7,
      scale: 1.04,
      guideProgress: 0, // 0 = perched at trailside, 0..1 = swooping to overlook, 1 = waiting at overlook
      guiding: false,
    });
  }

  const choughPhases = new Float32Array(choughData.length);
  for (let i = 0; i < choughData.length; i++) choughPhases[i] = choughData[i].phase;
  choughGeo.setAttribute('aBirdPhase', new T.InstancedBufferAttribute(choughPhases, 1));
  const choughMesh = new T.InstancedMesh(choughGeo, choughMat, choughData.length);
  choughMesh.name = 'himalayan-alpine-choughs';
  choughMesh.frustumCulled = false;
  choughMesh.castShadow = false;
  root.add(choughMesh);

  // 8 Himalayan Griffon Vultures (2.85m wingspan) + 9 High-Altitude Bar-Headed Geese (2 DCs)
  const griffonGeo = buildBirdGeometry(2.85, 1.05, 0x5c4a38, 0xd8c89e, 0x26201a);
  const griffonMat = makeBirdMat(3.4, 0.34);
  const griffonZones = [
    { stationM: 75, sideM: 20, count: 4, rMin: 55, rMax: 125, aMin: 42, aMax: 95 },
    { stationM: 3040, sideM: -10, count: 2, rMin: 60, rMax: 130, aMin: 50, aMax: 105 },
    { stationM: 8140, sideM: 12, count: 2, rMin: 75, rMax: 155, aMin: 58, aMax: 115 },
  ];
  const griffonData = [];
  for (let z = 0; z < griffonZones.length; z++) {
    const cfg = griffonZones[z];
    const center = resolvePoint(cfg.stationM, cfg.sideM);
    for (let i = 0; i < cfg.count; i++) {
      griffonData.push({
        cx: center.x, cy: center.y, cz: center.z,
        radius: cfg.rMin + (cfg.rMax - cfg.rMin) * ((i * 0.67 + z * 0.23) % 1),
        alt: cfg.aMin + (cfg.aMax - cfg.aMin) * ((i * 0.43 + z * 0.31) % 1),
        speed: (0.11 + 0.04 * (i % 3)) * (i % 2 === 0 ? 1 : -1),
        phase: i * 1.9 + z * 2.5,
      });
    }
  }
  const griffonPhases = new Float32Array(griffonData.length);
  for (let i = 0; i < griffonData.length; i++) griffonPhases[i] = griffonData[i].phase;
  griffonGeo.setAttribute('aBirdPhase', new T.InstancedBufferAttribute(griffonPhases, 1));
  const griffonMesh = new T.InstancedMesh(griffonGeo, griffonMat, griffonData.length);
  griffonMesh.name = 'himalayan-griffon-vultures';
  griffonMesh.frustumCulled = false;
  griffonMesh.castShadow = false;
  root.add(griffonMesh);

  const gooseGeo = buildBirdGeometry(1.55, 0.72, 0xcbd3dc, 0xe8a838, 0x3b444e);
  const gooseMat = makeBirdMat(6.8, 0.62);
  const goosePhases = new Float32Array(9);
  for (let i = 0; i < 9; i++) goosePhases[i] = i * 0.75;
  gooseGeo.setAttribute('aBirdPhase', new T.InstancedBufferAttribute(goosePhases, 1));
  const gooseMesh = new T.InstancedMesh(gooseGeo, gooseMat, 9);
  gooseMesh.name = 'bar-headed-geese-v-flock';
  gooseMesh.frustumCulled = false;
  gooseMesh.castShadow = false;
  root.add(gooseMesh);
  const gooseCenters = [resolvePoint(8120, 0), resolvePoint(14460, 0)];

  // =========================================================================
  // 2. ORGANIC SHAGGY HIMALAYAN YAK CARAVAN + CRESCENT HORNS + BREATH PUFFS
  // =========================================================================
  function buildYakGeometry() {
    // Rounded barrel torso, domed shoulder hump, draped shaggy fleece skirt, sculpted head & curved crescent horns
    const barrelChest = new T.CapsuleGeometry(0.45, 1.05, 6, 10);
    barrelChest.rotateX(Math.PI * 0.5);
    const hump = new T.SphereGeometry(0.44, 9, 7);
    const rearHaunch = new T.SphereGeometry(0.42, 8, 6);
    const shaggySkirt = new T.CylinderGeometry(0.48, 0.44, 0.56, 10);
    shaggySkirt.scale(0.95, 1.0, 1.85);
    const neck = new T.CylinderGeometry(0.28, 0.36, 0.48, 8);
    const skull = new T.SphereGeometry(0.25, 8, 6);
    const snout = new T.CylinderGeometry(0.11, 0.18, 0.34, 7);
    snout.rotateX(Math.PI * 0.5);
    // Curved crescent horns (lower outward sweep + upper inward-pointing ivory tips!)
    const hornBase = new T.CylinderGeometry(0.036, 0.056, 0.34, 6);
    const hornTip = new T.ConeGeometry(0.036, 0.36, 6);
    const ear = new T.SphereGeometry(0.075, 5, 4);
    const tassel = new T.SphereGeometry(0.095, 6, 5);
    const bell = new T.ConeGeometry(0.065, 0.14, 6);
    const upperLeg = new T.CylinderGeometry(0.11, 0.085, 0.46, 6);
    const lowerLeg = new T.CylinderGeometry(0.075, 0.062, 0.44, 6);
    const hoof = new T.CylinderGeometry(0.068, 0.078, 0.08, 6);
    const tail = new T.ConeGeometry(0.12, 0.72, 7);
    tail.rotateX(Math.PI);
    const cargoDrum = new T.CylinderGeometry(0.22, 0.22, 0.68, 10);
    cargoDrum.rotateX(Math.PI * 0.5);
    const saddleBlanket = new T.CylinderGeometry(0.48, 0.48, 0.78, 10, 1, false, -Math.PI * 0.42, Math.PI * 0.84);
    saddleBlanket.rotateX(Math.PI * 0.5);

    const merged = mergeColoredGeos(T, [
      { geo: barrelChest, color: 0x1e1917, matrix: makeMat4(T, 0, 1.12, 0.02, 0, 0, 0, 0.96, 1.04, 1.0) },
      { geo: hump, color: 0x26201d, matrix: makeMat4(T, 0, 1.54, 0.38, 0, 0, 0, 0.84, 0.72, 1.08) },
      { geo: rearHaunch, color: 0x1b1614, matrix: makeMat4(T, 0, 1.14, -0.58, 0, 0, 0, 0.92, 0.96, 1.05) },
      { geo: shaggySkirt, color: 0x151110, matrix: makeMat4(T, 0, 0.76, -0.02) },
      { geo: neck, color: 0x201a17, matrix: makeMat4(T, 0, 1.24, 0.82, 0.68, 0, 0) },
      { geo: skull, color: 0x231c19, matrix: makeMat4(T, 0, 1.22, 1.08, 0.25, 0, 0, 0.92, 0.96, 1.12) },
      { geo: snout, color: 0x2b2320, matrix: makeMat4(T, 0, 1.10, 1.28, 0.32, 0, 0) },
      // Left crescent horn
      { geo: hornBase, color: 0xdfd6c1, matrix: makeMat4(T, -0.26, 1.36, 1.08, 0.14, 0, 1.02) },
      { geo: hornTip, color: 0xeae2cf, matrix: makeMat4(T, -0.42, 1.56, 1.14, 0.28, 0, 0.26) },
      // Right crescent horn
      { geo: hornBase, color: 0xdfd6c1, matrix: makeMat4(T, 0.26, 1.36, 1.08, 0.14, 0, -1.02) },
      { geo: hornTip, color: 0xeae2cf, matrix: makeMat4(T, 0.42, 1.56, 1.14, 0.28, 0, -0.26) },
      { geo: ear, color: 0x1e1815, matrix: makeMat4(T, -0.24, 1.24, 0.98, 0, 0, 0.4, 1.3, 0.6, 0.8) },
      { geo: ear, color: 0x1e1815, matrix: makeMat4(T, 0.24, 1.24, 0.98, 0, 0, -0.4, 1.3, 0.6, 0.8) },
      // Traditional Sherpa crimson forehead tassel & brass neck bell
      { geo: tassel, color: 0xd9342b, matrix: makeMat4(T, 0, 1.38, 1.18) },
      { geo: bell, color: 0xdfa22a, matrix: makeMat4(T, 0, 0.92, 0.98, 0.18, 0, 0) },
      // 4 articulated legs + dark hooves
      { geo: upperLeg, color: 0x181412, matrix: makeMat4(T, -0.28, 0.60, 0.56) },
      { geo: lowerLeg, color: 0x1d1816, matrix: makeMat4(T, -0.28, 0.24, 0.58) },
      { geo: hoof, color: 0x0d0b0a, matrix: makeMat4(T, -0.28, 0.04, 0.59) },
      { geo: upperLeg, color: 0x181412, matrix: makeMat4(T, 0.28, 0.60, 0.56) },
      { geo: lowerLeg, color: 0x1d1816, matrix: makeMat4(T, 0.28, 0.24, 0.58) },
      { geo: hoof, color: 0x0d0b0a, matrix: makeMat4(T, 0.28, 0.04, 0.59) },
      { geo: upperLeg, color: 0x181412, matrix: makeMat4(T, -0.28, 0.60, -0.58) },
      { geo: lowerLeg, color: 0x1d1816, matrix: makeMat4(T, -0.28, 0.24, -0.60) },
      { geo: hoof, color: 0x0d0b0a, matrix: makeMat4(T, -0.28, 0.04, -0.61) },
      { geo: upperLeg, color: 0x181412, matrix: makeMat4(T, 0.28, 0.60, -0.58) },
      { geo: lowerLeg, color: 0x1d1816, matrix: makeMat4(T, 0.28, 0.24, -0.60) },
      { geo: hoof, color: 0x0d0b0a, matrix: makeMat4(T, 0.28, 0.04, -0.61) },
      // Bushy hanging yak tail
      { geo: tail, color: 0x141110, matrix: makeMat4(T, 0, 0.80, -0.98, 0.28, 0, 0) },
      // Woven Tibetan saddle blanket + twin cobalt cargo barrels
      { geo: saddleBlanket, color: 0x9b3628, matrix: makeMat4(T, 0, 1.18, -0.06, 0, 0, Math.PI * 0.5, 1.02, 1.02, 1.0) },
      { geo: cargoDrum, color: 0x1c62a8, matrix: makeMat4(T, -0.56, 1.32, -0.06, 0, 0, 0.18) },
      { geo: cargoDrum, color: 0x1c62a8, matrix: makeMat4(T, 0.56, 1.32, -0.06, 0, 0, -0.18) },
    ]);
    [barrelChest, hump, rearHaunch, shaggySkirt, neck, skull, snout, hornBase, hornTip, ear, tassel, bell, upperLeg, lowerLeg, hoof, tail, cargoDrum, saddleBlanket].forEach((g) => g.dispose());
    return ownGeo(merged);
  }
  const yakGeo = buildYakGeometry();
  const yakMat = ownMat(applyAlpineAerialFog(new T.MeshStandardMaterial({
    vertexColors: true, roughness: 0.88, metalness: 0.04,
  }), sky, 'everest-living-yak-v2'));
  const yakCount = 7;
  const yakMesh = new T.InstancedMesh(yakGeo, yakMat, yakCount);
  yakMesh.name = 'ebc-yak-pack-caravan-fallback';
  yakMesh.frustumCulled = false;
  yakMesh.castShadow = true;
  yakMesh.receiveShadow = true;
  yakMesh.visible = false;
  root.add(yakMesh);

  let yakMode = 'loading'; // 'loading' | 'pbr' | 'fallback'
  let yakPbrMesh = null;
  let yakGearMesh = null;
  const yakTimeUniform = { value: 0 };

  // Shifted caravan loop strictly clear of Base Camp tents on gentle moraine (station 36..136, side +14..+24!)
  const yakPathPts = [];
  const YAK_WAYPOINTS = [
    [36, 17], [48, 16], [62, 14], [80, 15], [98, 17], [118, 19], [134, 16],
    [128, 24], [108, 25], [86, 24], [64, 24], [46, 22], [36, 20],
  ];
  for (let i = 0; i < YAK_WAYPOINTS.length; i++) {
    yakPathPts.push(resolvePoint(YAK_WAYPOINTS[i][0], YAK_WAYPOINTS[i][1]));
  }
  function sampleYakLoop(u) {
    const n = yakPathPts.length;
    const t = (((u % 1) + 1) % 1) * n;
    const i0 = Math.floor(t) % n;
    const i1 = (i0 + 1) % n;
    const f = t - Math.floor(t);
    const a = yakPathPts[i0], b = yakPathPts[i1];
    const x = a.x + (b.x - a.x) * f;
    const z = a.z + (b.z - a.z) * f;
    const y = safeGround(x, z, a.y);
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const rx = fz, rz = -fx;
    // Terrain slope pitch & roll so all 4 hooves sit solidly on moraine hills
    const yFwd = safeGround(x + fx * 0.85, z + fz * 0.85, y);
    const yBack = safeGround(x - fx * 0.85, z - fz * 0.85, y);
    const yLeft = safeGround(x + rx * 0.45, z + rz * 0.45, y);
    const yRight = safeGround(x - rx * 0.45, z - rz * 0.45, y);
    const pitch = clamp(-Math.atan2(yFwd - yBack, 1.7), -0.34, 0.34);
    const roll = clamp(Math.atan2(yLeft - yRight, 0.9), -0.28, 0.28);
    return { x, y, z, yaw, fx, fz, pitch, roll };
  }
  const yakStates = Array.from({ length: yakCount }, (_, i) => ({
    u: i * 0.048,
    speed: 0.0045,
    scale: 0.94 + (i % 3) * 0.08,
    phase: i * 1.35,
  }));

  if (!signal?.aborted) {
    loadNpcAsset('yak', GLTFLoader).then((gltf) => {
      if (disposed || signal?.aborted) return;
      const baked = bakeNormalizedStaticMesh(T, gltf, { targetHeight: 1.56 });
      const phases = new Float32Array(yakCount);
      for (let i = 0; i < yakCount; i++) phases[i] = yakStates[i].phase;
      baked.geometry.setAttribute('aYakPhase', new T.InstancedBufferAttribute(phases, 1));
      applyYakGaitMaterial(baked.material, sky, yakTimeUniform, 'everest-living-yak-pbr-v3');
      yakPbrMesh = new T.InstancedMesh(ownGeo(baked.geometry), ownMat(baked.material), yakCount);
      yakPbrMesh.name = 'ebc-yak-pack-caravan';
      yakPbrMesh.frustumCulled = false;
      yakPbrMesh.castShadow = true;
      yakPbrMesh.receiveShadow = true;
      root.add(yakPbrMesh);

      const gearGeo = ownGeo(buildYakSaddleGearGeo(T, baked.size));
      const gearMat = ownMat(applyNpcAerialFog(new T.MeshStandardMaterial({
        vertexColors: true, roughness: 0.86, metalness: 0.08, side: T.DoubleSide,
      }), sky, 'everest-living-yak-gear-v3'));
      yakGearMesh = new T.InstancedMesh(gearGeo, gearMat, yakCount);
      yakGearMesh.name = 'ebc-yak-pack-caravan-gear';
      yakGearMesh.frustumCulled = false;
      yakGearMesh.castShadow = true;
      yakGearMesh.receiveShadow = true;
      root.add(yakGearMesh);

      yakMesh.visible = false;
      yakMode = 'pbr';
      didInitMatrices = false;
    }).catch(() => {
      if (!disposed) yakMode = 'fallback';
    });
  } else {
    yakMode = 'fallback';
  }

  // Frosty yak nostril breath puffs (14 lightweight sprites pooled around Base Camp yaks!)
  const yakBreathSprites = [];
  for (let i = 0; i < yakCount * 2; i++) {
    const sp = new T.Sprite(ownMat(new T.SpriteMaterial({
      map: smokeTex, color: 0xf4f8fc, transparent: true, opacity: 0.0, depthWrite: false,
    })));
    sp.visible = false;
    root.add(sp);
    yakBreathSprites.push({ sprite: sp, yakIdx: i % yakCount, phase: (i / (yakCount * 2)) });
  }

  // =========================================================================
  // 2b. 6 REACTIVE HIMALAYAN MARMOTS AROUND BASE CAMP MORAINE BOULDERS (1 DC!)
  // =========================================================================
  function buildMarmotGeometry() {
    const body = new T.CapsuleGeometry(0.13, 0.22, 5, 8);
    const head = new T.SphereGeometry(0.095, 7, 5);
    const muzzle = new T.SphereGeometry(0.055, 5, 4);
    const tail = new T.CylinderGeometry(0.032, 0.042, 0.20, 5);
    const ear = new T.SphereGeometry(0.028, 4, 4);
    const merged = mergeColoredGeos(T, [
      { geo: body, color: 0x9b7248, matrix: makeMat4(T, 0, 0.22, 0, 0.14, 0, 0, 1.0, 1.0, 0.92) },
      { geo: head, color: 0x7c5a39, matrix: makeMat4(T, 0, 0.44, 0.05) },
      { geo: muzzle, color: 0xc2a37a, matrix: makeMat4(T, 0, 0.42, 0.12) },
      { geo: ear, color: 0x5c422a, matrix: makeMat4(T, -0.068, 0.50, 0.02) },
      { geo: ear, color: 0x5c422a, matrix: makeMat4(T, 0.068, 0.50, 0.02) },
      { geo: tail, color: 0x3b2c20, matrix: makeMat4(T, 0, 0.10, -0.16, -0.95, 0, 0) },
    ]);
    [body, head, muzzle, tail, ear].forEach((g) => g.dispose());
    return ownGeo(merged);
  }
  const marmotGeo = buildMarmotGeometry();
  const marmotMat = ownMat(applyAlpineAerialFog(new T.MeshStandardMaterial({
    vertexColors: true, roughness: 0.9, metalness: 0.02,
  }), sky, 'everest-living-marmot-v1'));
  const MARMOT_SPOTS = [
    [22, 8.5], [36, -10.5], [52, 16.5], [72, -13.0], [96, 15.0], [124, -12.0],
  ];
  const marmotData = MARMOT_SPOTS.map(([st, sd], idx) => {
    const pt = resolvePoint(st, sd);
    return {
      x: pt.x, y: pt.y, z: pt.z,
      yaw: pt.yaw + (idx % 2 ? 1.1 : -1.1),
      phase: idx * 1.9,
      alertTimer: 0,
      hiddenFrac: 0,
    };
  });
  const marmotMesh = new T.InstancedMesh(marmotGeo, marmotMat, marmotData.length);
  marmotMesh.name = 'himalayan-marmots-fallback';
  marmotMesh.frustumCulled = false;
  marmotMesh.castShadow = false;
  marmotMesh.visible = false;
  root.add(marmotMesh);

  let marmotMode = 'loading'; // 'loading' | 'pbr' | 'fallback'
  let marmotPbrMesh = null;
  if (!signal?.aborted) {
    loadNpcAsset('marmot', GLTFLoader).then((gltf) => {
      if (disposed || signal?.aborted) return;
      const baked = bakeNormalizedStaticMesh(T, gltf, { targetHeight: 0.48 });
      applyNpcAerialFog(baked.material, sky, 'everest-living-marmot-pbr-v1');
      marmotPbrMesh = new T.InstancedMesh(ownGeo(baked.geometry), ownMat(baked.material), marmotData.length);
      marmotPbrMesh.name = 'himalayan-marmots';
      marmotPbrMesh.frustumCulled = false;
      marmotPbrMesh.castShadow = true;
      marmotPbrMesh.receiveShadow = true;
      root.add(marmotPbrMesh);
      marmotMesh.visible = false;
      marmotMode = 'pbr';
      didInitMatrices = false;
    }).catch(() => {
      if (!disposed) marmotMode = 'fallback';
    });
  } else {
    marmotMode = 'fallback';
  }

  // =========================================================================
  // 3. REALISTIC OPEN-SOURCE PBR EXPEDITION CREW (HIKERS, MEDIC, PILGRIM, MOUNTAINEERS)
  // =========================================================================
  function buildCrewGeometry() {
    // Fallback watertight procedural mountaineer (used ONLY if GLB fetch fails offline)
    const boot = new T.BoxGeometry(0.11, 0.14, 0.24);
    const leg = new T.CapsuleGeometry(0.088, 0.56, 5, 7);
    const parkaTorso = new T.CapsuleGeometry(0.21, 0.34, 6, 9);
    const hoodCollar = new T.CylinderGeometry(0.145, 0.175, 0.13, 8);
    const packBody = new T.CapsuleGeometry(0.155, 0.36, 5, 8);
    const packRoll = new T.CylinderGeometry(0.068, 0.068, 0.34, 7);
    packRoll.rotateZ(Math.PI * 0.5);
    const face = new T.SphereGeometry(0.112, 7, 6);
    const helmet = new T.SphereGeometry(0.138, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.64);
    const goggles = new T.BoxGeometry(0.175, 0.062, 0.065);
    const arm = new T.CapsuleGeometry(0.068, 0.38, 5, 7);
    const glove = new T.SphereGeometry(0.056, 5, 4);
    const pole = new T.CylinderGeometry(0.011, 0.009, 1.24, 5);
    const axeShaft = new T.CylinderGeometry(0.014, 0.014, 0.62, 5);
    const merged = mergeColoredGeos(T, [
      { geo: boot, color: 0x161a20, tintMask: 0, matrix: makeMat4(T, -0.105, 0.07, 0.04) },
      { geo: boot, color: 0x161a20, tintMask: 0, matrix: makeMat4(T, 0.105, 0.07, 0.04) },
      { geo: leg, color: 0x222933, tintMask: 0, matrix: makeMat4(T, -0.105, 0.45, 0) },
      { geo: leg, color: 0x222933, tintMask: 0, matrix: makeMat4(T, 0.105, 0.45, 0) },
      { geo: parkaTorso, color: 0xffffff, tintMask: 1, matrix: makeMat4(T, 0, 1.06, 0, 0.05, 0, 0, 1.04, 1.0, 0.80) },
      { geo: hoodCollar, color: 0xf0f0f0, tintMask: 1, matrix: makeMat4(T, 0, 1.38, -0.02) },
      { geo: packBody, color: 0x2f3b4a, tintMask: 0, matrix: makeMat4(T, 0, 1.12, -0.23, 0.06, 0, 0, 1.05, 1.0, 0.72) },
      { geo: packRoll, color: 0xc29238, tintMask: 0, matrix: makeMat4(T, 0, 1.41, -0.25) },
      { geo: axeShaft, color: 0xadb8c4, tintMask: 0, matrix: makeMat4(T, 0.11, 1.16, -0.34, 0, 0, -0.24) },
      { geo: face, color: 0x2b3038, tintMask: 0, matrix: makeMat4(T, 0, 1.52, 0.02) },
      { geo: helmet, color: 0xeef3f8, tintMask: 0, matrix: makeMat4(T, 0, 1.54, 0.01, -0.08, 0, 0) },
      { geo: goggles, color: 0x111722, tintMask: 0, matrix: makeMat4(T, 0, 1.54, 0.11) },
      { geo: arm, color: 0xffffff, tintMask: 1, matrix: makeMat4(T, -0.25, 1.04, 0.07, -0.42, 0, 0.18) },
      { geo: arm, color: 0xffffff, tintMask: 1, matrix: makeMat4(T, 0.25, 1.04, 0.07, -0.42, 0, -0.18) },
      { geo: glove, color: 0x191d24, tintMask: 0, matrix: makeMat4(T, -0.31, 0.85, 0.19) },
      { geo: glove, color: 0x191d24, tintMask: 0, matrix: makeMat4(T, 0.31, 0.85, 0.19) },
      { geo: pole, color: 0x8c97a4, tintMask: 0, matrix: makeMat4(T, -0.32, 0.60, 0.21, 0.08, 0, 0) },
      { geo: pole, color: 0x8c97a4, tintMask: 0, matrix: makeMat4(T, 0.32, 0.60, 0.21, 0.08, 0, 0) },
    ], { includeTintMask: true });
    [boot, leg, parkaTorso, hoodCollar, packBody, packRoll, face, helmet, goggles, arm, glove, pole, axeShaft].forEach((g) => g.dispose());
    return ownGeo(merged);
  }
  const crewGeo = buildCrewGeometry();
  const crewMat = ownMat(applyAlpineAerialFog(new T.MeshStandardMaterial({
    vertexColors: true, roughness: 0.72, metalness: 0.08,
  }), sky, 'everest-living-crew-v2', (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aTintMask;')
      .replace('#include <color_vertex>', `
        #if defined( USE_COLOR_ALPHA )
          vColor = vec4( 1.0 );
        #elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
          vColor = vec3( 1.0 );
        #endif
        #ifdef USE_COLOR
          vColor *= color;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor.xyz *= mix( vec3( 1.0 ), instanceColor.xyz, clamp( aTintMask, 0.0, 1.0 ) );
        #endif
      `);
  }));

  const CREW_SPECS = [
    // Act 1A: Base Camp living expedition hub (6 realistic distinct characters)
    { stationM: 42, sideM: 16, patrolM: 18, speed: 0.85, color: 0xd88c28, role: 'yak-herder', kind: 'hiker-rigged', jacketHex: 0xd88c28 },
    { stationM: 64, sideM: 22.5, patrolM: 0, speed: 0, color: 0xc29e74, role: 'puja-pilgrim', kind: 'winter-visitor' },
    { stationM: 46, sideM: -14, patrolM: 0, speed: 0, color: 0x265f44, role: 'camp-medic', kind: 'medic' },
    { stationM: 74, sideM: -9.5, patrolM: 0, speed: 0, color: 0x2f8a58, role: 'camp-trekker', kind: 'hiker-pack' },
    { stationM: 88, sideM: 8, patrolM: 22, speed: 0.78, color: 0xd43528, role: 'porter', kind: 'hiker-rigged', jacketHex: null },
    { stationM: 126, sideM: -6, patrolM: 14, speed: 0.72, color: 0x288d7c, role: 'scout', kind: 'climber-rigged', suitHex: 0x288d7c },
    // Act 1B: Khumbu Icefall Doctors & queued climbers (relocated cleanly off sheer serac wall!)
    { stationM: 2992, sideM: -2.4, patrolM: 0, speed: 0, color: 0xe67222, role: 'icefall-doctor', kind: 'climber-rigged', suitHex: 0xe67222 },
    { stationM: 3007, sideM: 4.5, patrolM: 5, speed: 0.5, color: 0xe2a024, role: 'icefall-doctor', kind: 'climber-rigged', suitHex: 0xe2a024 },
    { stationM: 3036, sideM: 8.5, patrolM: 16, speed: 0.62, color: 0x2b6eb8, role: 'climber', kind: 'climber-rigged', suitHex: 0x2b6eb8 },
    { stationM: 3060, sideM: 20.5, patrolM: 0, speed: 0, color: 0xc93a2b, role: 'lookout', kind: 'climber-rigged', suitHex: null },
    // Act 2: Western Cwm Camp 2 & ascent train (c2-sherpa relocated onto flat -10.5 snow apron!)
    { stationM: 8044, sideM: -7.5, patrolM: 26, speed: 0.74, color: 0xd94330, role: 'cwm-climber', kind: 'climber-rigged', suitHex: null },
    { stationM: 8112, sideM: -10.5, patrolM: 8, speed: 0.52, color: 0xe2a024, role: 'c2-sherpa', kind: 'climber-rigged', suitHex: 0xe2a024 },
    { stationM: 8170, sideM: 6.5, patrolM: 28, speed: 0.68, color: 0x2b6eb8, role: 'cwm-porter', kind: 'climber-rigged', suitHex: 0x2b6eb8 },
    { stationM: 8220, sideM: 29.0, patrolM: 0, speed: 0, color: 0x288d7c, role: 'nuptse-gazer', kind: 'climber-rigged', suitHex: 0x288d7c },
    // Act 3: Lhotse Wall ascenders (2 crew)
    { stationM: 10296, sideM: 2.2, patrolM: 18, speed: 0.34, color: 0xe04832, role: 'wall-climber', kind: 'climber-rigged', suitHex: null },
    { stationM: 10366, sideM: 8.5, patrolM: 10, speed: 0.42, color: 0xe2a024, role: 'wall-sherpa', kind: 'climber-rigged', suitHex: 0xe2a024 },
    // Act 4: South Col Night summit-push team (2 crew)
    { stationM: 12622, sideM: -7.5, patrolM: 6, speed: 0.38, color: 0xe2a024, role: 'c4-prep', kind: 'climber-rigged', suitHex: 0xe2a024, nightLamp: true },
    { stationM: 12775, sideM: 4.5, patrolM: 22, speed: 0.42, color: 0xd93c34, role: 'c4-climber', kind: 'climber-rigged', suitHex: null, nightLamp: true },
    // Act 5: Dawn Ridge summit push (2 crew hugging knife-edge ridge)
    { stationM: 14380, sideM: -1.8, patrolM: 24, speed: 0.40, color: 0xe8442e, role: 'ridge-climber', kind: 'climber-rigged', suitHex: null },
    { stationM: 14510, sideM: 1.8, patrolM: 22, speed: 0.36, color: 0xe2a024, role: 'summit-push', kind: 'climber-rigged', suitHex: 0xe2a024 },
  ];
  const crewData = CREW_SPECS.map((s, idx) => ({
    ...s,
    anchor: resolvePoint(s.stationM, s.sideM),
    phase: idx * 1.47,
  }));
  const crewMesh = new T.InstancedMesh(crewGeo, crewMat, crewData.length);
  crewMesh.name = 'everest-expedition-crew-fallback';
  crewMesh.frustumCulled = false;
  crewMesh.castShadow = true;
  crewMesh.receiveShadow = true;
  crewMesh.visible = false;
  for (let i = 0; i < crewData.length; i++) {
    crewMesh.setColorAt(i, tmpColor.setHex(crewData[i].color));
  }
  if (crewMesh.instanceColor) crewMesh.instanceColor.needsUpdate = true;
  root.add(crewMesh);

  let crewMode = 'loading'; // 'loading' | 'pbr' | 'fallback'
  const crewPbrGroup = new T.Group();
  crewPbrGroup.name = 'everest-expedition-crew';
  root.add(crewPbrGroup);
  const crewPbrEntries = new Array(crewData.length).fill(null);

  if (!signal?.aborted) {
    Promise.all([
      loadNpcAsset('hiker-rigged', GLTFLoader),
      loadNpcAsset('hiker-pack', GLTFLoader),
      loadNpcAsset('winter-visitor', GLTFLoader),
      loadNpcAsset('medic', GLTFLoader),
      loadNpcAsset('climber-rigged', GLTFLoader),
      loadClimberPbrTextures(T),
    ]).then(([hikerRiggedGltf, hikerPackGltf, visitorGltf, medicGltf, climberRiggedGltf, climberTex]) => {
      if (disposed || signal?.aborted) return;

      // Bake shared static Base Camp specialist geometries (1 geometry + 1 material each)
      const bakedPack = bakeNormalizedStaticMesh(T, hikerPackGltf, { targetHeight: 1.78 });
      applyNpcAerialFog(bakedPack.material, sky, 'everest-npc-hiker-pack-v1');
      ownGeo(bakedPack.geometry); ownMat(bakedPack.material);

      const bakedVisitor = bakeNormalizedStaticMesh(T, visitorGltf, { targetHeight: 1.68 });
      applyNpcAerialFog(bakedVisitor.material, sky, 'everest-npc-winter-visitor-v1');
      ownGeo(bakedVisitor.geometry); ownMat(bakedVisitor.material);

      const bakedMedic = bakeNormalizedStaticMesh(T, medicGltf, { targetHeight: 1.76 });
      applyNpcAerialFog(bakedMedic.material, sky, 'everest-npc-medic-v1');
      ownGeo(bakedMedic.geometry); ownMat(bakedMedic.material);

      // Find source PBR material on rigged hiker for jacket-recolor variants
      let hikerSrcMat = null;
      hikerRiggedGltf.scene.traverse((o) => { if (!hikerSrcMat && o.isMesh) hikerSrcMat = Array.isArray(o.material) ? o.material[0] : o.material; });
      const hikerMatCache = new Map();
      const getHikerMat = (hex) => {
        const key = String(hex ?? 'orig');
        if (!hikerMatCache.has(key)) {
          hikerMatCache.set(key, ownMat(createHikerNpcMaterial(T, hikerSrcMat, { sky, jacketHex: hex, cacheTag: 'living' })));
        }
        return hikerMatCache.get(key);
      };

      // Shared photorealistic 8000m down-suit materials per expedition color variant
      const climberMatCache = new Map();
      const getClimberMat = (hex) => {
        const key = String(hex ?? 'orig');
        if (!climberMatCache.has(key)) {
          climberMatCache.set(key, ownMat(createClimberNpcMaterial(T, climberTex, { sky, suitHex: hex, cacheTag: 'living' })));
        }
        return climberMatCache.get(key);
      };

      const headlampMat = ownMat(new T.SpriteMaterial({
        map: beaconGlowTex, color: 0xfff2d2, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.88,
      }));

      for (let i = 0; i < crewData.length; i++) {
        const c = crewData[i];
        const isMoving = c.patrolM > 0 && c.speed > 0;
        let entry = null;

        if (c.kind === 'hiker-rigged') {
          const handle = createRiggedNpcInstance(T, hikerRiggedGltf, {
            targetHeight: 1.77,
            material: getHikerMat(c.jacketHex ?? null),
            pose: isMoving ? 'walk' : 'idle',
            phaseOffset: c.phase,
          });
          handle.root.name = `npc-${c.role}`;
          riggedNpcHandles.push(handle);
          crewPbrGroup.add(handle.root);
          entry = { root: handle.root, handle, rigged: true, animScale: 1.12 };
        } else if (c.kind === 'hiker-pack' || c.kind === 'winter-visitor' || c.kind === 'medic') {
          const baked = c.kind === 'hiker-pack' ? bakedPack : c.kind === 'winter-visitor' ? bakedVisitor : bakedMedic;
          const mesh = new T.Mesh(baked.geometry, baked.material);
          mesh.name = `npc-${c.role}`;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          crewPbrGroup.add(mesh);
          entry = { root: mesh, handle: null, rigged: false, animScale: 1.0 };
        } else {
          const handle = createRiggedNpcInstance(T, climberRiggedGltf, {
            targetHeight: 1.78,
            material: getClimberMat(c.suitHex ?? null),
            pose: isMoving ? 'walk' : 'idle',
            phaseOffset: c.phase,
          });
          handle.root.name = `npc-${c.role}`;
          if (c.nightLamp) {
            const lamp = new T.Sprite(headlampMat);
            lamp.position.set(0, 1.62, 0.16);
            lamp.scale.set(0.75, 0.75, 1);
            handle.root.add(lamp);
          }
          riggedNpcHandles.push(handle);
          crewPbrGroup.add(handle.root);
          entry = { root: handle.root, handle, rigged: true, animScale: 0.92 };
        }

        entry.root.visible = false;
        crewPbrEntries[i] = entry;
      }

      crewMesh.visible = false;
      crewMode = 'pbr';
      didInitMatrices = false;
    }).catch(() => {
      if (!disposed) crewMode = 'fallback';
    });
  } else {
    crewMode = 'fallback';
  }

  // =========================================================================
  // 4. DISTANT B3 RESCUE / SUPPLY HELICOPTER IN LOWER KHUMBU (< 6,600m)
  // =========================================================================
  const heliGroup = new T.Group();
  heliGroup.name = 'khumbu-b3-helicopter';
  const heliFuseGeo = ownGeo(mergeColoredGeos(T, [
    { geo: new T.SphereGeometry(1.15, 10, 8), color: 0xd93228, matrix: makeMat4(T, 0, 0, 0.2, 0, 0, 0, 0.95, 0.82, 1.65) },
    { geo: new T.BoxGeometry(1.1, 0.65, 1.1), color: 0x1b2d42, matrix: makeMat4(T, 0, 0.14, 1.35) },
    { geo: new T.CylinderGeometry(0.14, 0.28, 4.4, 7), color: 0xf4f5f7, matrix: makeMat4(T, 0, 0.25, -2.9, Math.PI * 0.5, 0, 0) },
    { geo: new T.BoxGeometry(0.12, 1.05, 0.65), color: 0xd93228, matrix: makeMat4(T, 0, 0.55, -5.0) },
    { geo: new T.CylinderGeometry(0.045, 0.045, 3.2, 6), color: 0x2b313a, matrix: makeMat4(T, -0.82, -0.92, 0.2, Math.PI * 0.5, 0, 0) },
    { geo: new T.CylinderGeometry(0.045, 0.045, 3.2, 6), color: 0x2b313a, matrix: makeMat4(T, 0.82, -0.92, 0.2, Math.PI * 0.5, 0, 0) },
  ]));
  const heliBody = new T.Mesh(heliFuseGeo, propMat);
  heliGroup.add(heliBody);
  const rotorGeo = ownGeo(new T.BoxGeometry(8.8, 0.05, 0.24));
  const rotorMat = ownMat(new T.MeshBasicMaterial({ color: 0x22262e, transparent: true, opacity: 0.58 }));
  const mainRotor = new T.Mesh(rotorGeo, rotorMat);
  mainRotor.position.set(0, 1.15, 0.15);
  heliGroup.add(mainRotor);
  const heliStrobeMat = ownMat(new T.SpriteMaterial({ map: beaconGlowTex, color: 0xff4433, blending: T.AdditiveBlending, depthWrite: false }));
  const heliStrobe = new T.Sprite(heliStrobeMat);
  heliStrobe.position.set(0, 1.12, -5.0);
  heliStrobe.scale.set(2.0, 2.0, 1);
  heliGroup.add(heliStrobe);
  root.add(heliGroup);
  const heliEbcCenter = resolvePoint(90, -25);
  const heliCwmCenter = resolvePoint(8120, -40);

  // =========================================================================
  // 5. ENVIRONMENTAL STORYTELLING SET-PIECES (8-Point Grounded + Snow-Capped Gneiss!)
  // =========================================================================
  const staticRockParts = [];
  const staticMetalParts = [];
  const staticClothParts = [];
  const animatedSpinners = [];
  const animatedBeacons = [];
  const smokeColumns = [];
  const solidColliders = [];

  function addStaticBox(target, cx, cy, cz, sx, sy, sz, color, rx = 0, ry = 0, rz = 0) {
    target.push({ geo: new T.BoxGeometry(sx, sy, sz), color, matrix: makeMat4(T, cx, cy, cz, rx, ry, rz) });
  }
  function addStaticCyl(target, cx, cy, cz, rt, rb, h, segs, color, rx = 0, ry = 0, rz = 0) {
    target.push({ geo: new T.CylinderGeometry(rt, rb, h, segs), color, matrix: makeMat4(T, cx, cy, cz, rx, ry, rz) });
  }

  /**
   * Sculpted stratified snow-capped Himalayan gneiss boulder/crag (indexed SphereGeometry(1, 14, 10)
   * with smooth vertex normals, angular fractured strata, flared rooted bottom skirt & wind-drifted snow cap).
   * Always rooted deeply below minGroundAround so ZERO corners float on steep slopes!
   */
  function addDisplacedGneissCrag(cx, cz, radius, { sx = 1.15, sy = 1.0, sz = 0.95, ry = 0, snowBias = 0.64, seed = 1.0, baseHex = 0x2d333c, buryM = 0.82, fallbackY = 5256 } = {}) {
    const geo = new T.SphereGeometry(1.0, 18, 13);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const n1 = 1 - Math.abs(noise3(x * 1.55 + seed * 3.1, y * 2.4 + 1.2, z * 1.55 - seed * 2.3) * 2 - 1);
      const n2 = 1 - Math.abs(noise3(x * 3.4 - seed * 1.7, y * 4.2 + 4.5, z * 3.4 + 0.8) * 2 - 1);
      // Angular Himalayan sedimentary bedding planes & cleavage ledges
      const strata = Math.sin(y * 6.4 + x * 2.1 + seed) * 0.085 + Math.cos(z * 4.2 - y * 3.1) * 0.05;
      const flatTop = y > 0.42 ? 1.0 - (y - 0.42) * 0.28 : 1.0;
      const disp = (0.72 + n1 * n1 * 0.38 + n2 * 0.16 + strata) * flatTop;
      x *= disp * radius * sx;
      y *= disp * radius * sy;
      z *= disp * radius * sz;
      // Tapered vertical bedrock shaft extending straight down into steep terrain so zero ledges ever overhang or float
      if (y < -radius * sy * 0.08) {
        const below = (-radius * sy * 0.08 - y) / Math.max(0.2, radius * sy);
        const taper = Math.max(0.72, 1.0 - below * 0.14);
        x *= taper;
        z *= taper;
        y -= below * radius * sy * 1.15;
      }
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    const norm = geo.attributes.normal;
    const cols = new Float32Array(pos.count * 3);
    const baseCol = new T.Color(baseHex);
    const darkCol = baseCol.clone().multiplyScalar(0.58);
    const ochreCol = new T.Color(0x4a453e);
    const snowCol = new T.Color(0xdbe5ef);
    const tmpC = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const ny = norm.getY(i);
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      const grain = noise3(px * 2.1 + seed, py * 2.6, pz * 2.1);
      const band = Math.sin(py * 4.5 + seed) * 0.5 + 0.5;
      const snowMix = clamp((ny + (grain - 0.5) * 0.20 - snowBias) / 0.24, 0, 0.92);
      tmpC.copy(darkCol).lerp(baseCol, 0.35 + grain * 0.65).lerp(ochreCol, band * 0.20).lerp(snowCol, snowMix);
      cols[i * 3] = tmpC.r;
      cols[i * 3 + 1] = tmpC.g;
      cols[i * 3 + 2] = tmpC.b;
    }
    geo.setAttribute('color', new T.BufferAttribute(cols, 3));
    const minY = minGroundAround(cx, cz, radius * Math.max(sx, sz) * 1.12, fallbackY);
    const cy = minY + radius * sy * 0.54 - buryM;
    staticRockParts.push({
      geo,
      useVertexColors: true,
      matrix: makeMat4(T, cx, cy, cz, 0, ry, 0),
    });
    return { minY, topY: cy + radius * sy * 0.86 };
  }

  // Helper: 5-color Tibetan prayer-flag string sagging between two world points
  const LUNGTA_COLORS = [0x2268c8, 0xf2f4f7, 0xd8322b, 0x268e4a, 0xebb624];
  function addPrayerFlagLine(ax, ay, az, bx, by, bz, flags = 10, sag = 0.65) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.5) return;
    const yaw = Math.atan2(dx, dz);
    for (let i = 1; i < flags; i++) {
      const t = i / flags;
      const px = ax + dx * t;
      const pz = az + dz * t;
      const py = ay + dy * t - Math.sin(t * Math.PI) * sag - 0.14;
      staticClothParts.push({
        geo: new T.PlaneGeometry(0.28, 0.32, 2, 2),
        color: LUNGTA_COLORS[i % LUNGTA_COLORS.length],
        matrix: makeMat4(T, px, py, pz, 0, yaw + Math.PI * 0.5, 0),
      });
    }
  }

  // Helper: Diegetic off-trail bamboo flag breadcrumbs (curved line of slender red-tipped wands pulling eye naturally!)
  function addBreadcrumbTrail(stationFrom, sideFrom, stationTo, sideTo, count = 4, flagHex = 0xd93a2b) {
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1);
      const curve = Math.sin(t * Math.PI) * 1.4;
      const st = stationFrom + (stationTo - stationFrom) * t;
      const sd = sideFrom + (sideTo - sideFrom) * t + curve * Math.sign(sideTo - sideFrom || 1);
      const pt = resolvePoint(st, sd);
      const y = safeGround(pt.x, pt.z, pt.y);
      const lean = ((i % 2) ? 0.08 : -0.07);
      addStaticCyl(staticRockParts, pt.x, y + 0.62, pt.z, 0.016, 0.022, 1.55, 5, 0x7c5a36, lean, pt.yaw, -lean * 0.7);
      // Pennant pinned at uv.x = 0 right onto the bamboo wand
      const g = new T.PlaneGeometry(0.32, 0.17, 2, 1);
      g.translate(0.16, 0, 0);
      staticClothParts.push({
        geo: g,
        color: i === count ? 0xebb624 : flagHex,
        matrix: makeMat4(T, pt.x, y + 1.24, pt.z, 0, pt.yaw + 0.4, 0),
      });
    }
  }

  // Helper: Crossed red-black hazard bamboo wands (Blocked Old Routes!)
  function addBlockedCrossWands(pt, count = 3, spreadM = 2.6) {
    for (let i = 0; i < count; i++) {
      const off = (i - (count - 1) * 0.5) * spreadM;
      const x = pt.x + pt.rx * off;
      const z = pt.z + pt.rz * off;
      const y = safeGround(x, z, pt.y);
      addStaticCyl(staticRockParts, x, y + 0.85, z, 0.024, 0.028, 2.25, 5, 0x7c5a36, 0.08, pt.yaw, 0.42);
      addStaticCyl(staticRockParts, x, y + 0.85, z, 0.024, 0.028, 2.25, 5, 0x7c5a36, -0.06, pt.yaw, -0.42);
      const gR = new T.PlaneGeometry(0.42, 0.24, 2, 1);
      gR.translate(0.21, 0, 0);
      const gB = new T.PlaneGeometry(0.38, 0.22, 2, 1);
      gB.translate(0.19, 0, 0);
      staticClothParts.push({ geo: gR, color: 0xd82820, matrix: makeMat4(T, x + pt.rx * 0.34, y + 1.56, z + pt.rz * 0.34, 0, pt.yaw, 0.12) });
      staticClothParts.push({ geo: gB, color: 0x1c1e24, matrix: makeMat4(T, x - pt.rx * 0.34, y + 1.44, z - pt.rz * 0.34, 0, pt.yaw + Math.PI, -0.10) });
    }
  }

  // Helper: Terrain-draped storm-collapsed expedition tent (angular broken-pole tarp creases, zero round-ball dome!)
  function addTornTent(pt, yawOffset = 0.4, tiltZ = 0.24, tint = 0xc98a26) {
    const x = pt.x, z = pt.z;
    const yaw = pt.yaw + yawOffset;
    const cy0 = safeGround(x, z, pt.y);
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const tarpW = 2.75, tarpD = 1.95;
    const tarpGeo = new T.PlaneGeometry(tarpW, tarpD, 10, 7);
    tarpGeo.rotateX(-Math.PI / 2);
    const pos = tarpGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const baseC = new T.Color(tint);
    const shadowC = baseC.clone().multiplyScalar(0.50);
    const frostC = new T.Color(0xd6e1ee);
    const tmpC = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i), lz = pos.getZ(i);
      const u = lx / (tarpW * 0.5);
      const v = lz / (tarpD * 0.5);
      // Asymmetric storm-twisted quadrilateral outline (angular torn corners, never circular)
      const jitter = 1.0 + Math.sin(u * 2.4 - v * 1.9 + yaw) * 0.08;
      const slx = lx * jitter;
      const slz = lz * (0.94 + Math.cos(u * 1.8 + yaw) * 0.10);
      const wx = x + slx * cosY - slz * sinY;
      const wz = z + slx * sinY + slz * cosY;
      const gy = safeGround(wx, wz, cy0);
      const edgeDist = Math.min(1 - Math.abs(u), 1 - Math.abs(v));
      // Collapsed A-frame pole ridge running diagonally across the tarp with sharp fabric folds
      const ridgeAxis = Math.abs(v + u * 0.24);
      const ridge = Math.max(0, 1 - ridgeAxis * 1.55) * Math.max(0, 1 - Math.abs(u) * 1.08);
      const fold = (Math.abs(Math.sin(slx * 4.6 + slz * 2.9 + yaw)) - 0.5) * 0.11 * Math.max(0.15, ridge);
      const lift = edgeDist <= 0.04 ? -0.22 : (edgeDist < 0.18 ? -0.06 + ridge * 0.14 : 0.03 + ridge * 0.36 + fold);
      pos.setXYZ(i, wx - x, gy - cy0 + lift, wz - z);
      const frostMix = clamp((0.28 - edgeDist) * 1.35 + (noise3(wx * 1.8, gy, wz * 1.8) - 0.44) * 0.40, 0.06, 0.58);
      tmpC.copy(shadowC).lerp(baseC, 0.30 + ridge * 0.70).lerp(frostC, frostMix);
      cols[i * 3] = tmpC.r;
      cols[i * 3 + 1] = tmpC.g;
      cols[i * 3 + 2] = tmpC.b;
    }
    tarpGeo.setAttribute('color', new T.BufferAttribute(cols, 3));
    tarpGeo.computeVertexNormals();
    staticRockParts.push({ geo: tarpGeo, useVertexColors: true, matrix: makeMat4(T, x, cy0, z, 0, 0, 0) });

    // 2 snapped bent aluminum tent poles resting low across the collapsed tarp
    const p1x = x + 0.48 * cosY, p1z = z + 0.48 * sinY;
    const p2x = x - 0.52 * cosY, p2z = z - 0.52 * sinY;
    addStaticCyl(staticMetalParts, p1x, safeGround(p1x, p1z, cy0) + 0.28, p1z, 0.018, 0.020, 1.55, 5, 0x9aa6b4, 0.68, yaw + 0.25, 0.84);
    addStaticCyl(staticMetalParts, p2x, safeGround(p2x, p2z, cy0) + 0.22, p2z, 0.018, 0.020, 1.38, 5, 0x8994a2, -0.62, yaw + 1.05, -0.78);
    // 2 corner anchor rocks pinning the wind-torn corners
    for (const [ox, oz] of [[-1.18, -0.82], [1.18, 0.80]]) {
      const rx = x + ox * cosY - oz * sinY;
      const rz = z + ox * sinY + oz * cosY;
      addStaticBox(staticRockParts, rx, minGroundAround(rx, rz, 0.25, cy0) + 0.04, rz, 0.34, 0.22, 0.28, 0x454d58, 0.14, yaw + ox, 0.10);
    }
    // Wind-frayed ripstop ribbons fluttering from the broken pole apex
    for (let k = 0; k < 2; k++) {
      const fx = x + (k - 0.5) * 0.45 * cosY;
      const fz = z + (k - 0.5) * 0.45 * sinY;
      const strip = new T.PlaneGeometry(0.68, 0.22, 3, 1);
      strip.translate(0.34, 0, 0);
      staticClothParts.push({
        geo: strip,
        color: k === 1 ? 0xa6701c : tint,
        matrix: makeMat4(T, fx, safeGround(fx, fz, cy0) + 0.36 + k * 0.07, fz, 0.08, yaw + k * 0.45, 0.12),
      });
    }
    // 3 snow-dusted abandoned O2 bottles nestled into the slope beside the bivouac
    for (let b = 0; b < 3; b++) {
      const bx = x + Math.cos(yaw + b * 2.1) * (1.65 + b * 0.28);
      const bz = z + Math.sin(yaw + b * 2.1) * (1.65 + b * 0.28);
      const by = minGroundAround(bx, bz, 0.32, cy0);
      addStaticCyl(staticMetalParts, bx, by + 0.02, bz, 0.085, 0.085, 0.58, 8, b === 0 ? 0xb88424 : 0x734a32, Math.PI * 0.47, yaw + b * 1.3, 0.10);
    }
    solidColliders.push({ x, z, r: 1.35 });
  }

  // Helper: Dignified Respectful Fallen-Climber Silent Tribute Alcove (ZERO gore, serene reverence, 8-point grounded!)
  function addSilentTributeAlcove(pt, bootHex = 0x3b8c52, jacketHex = 0x9e322e) {
    const x = pt.x, z = pt.z, yaw = pt.yaw;
    const minY = minGroundAround(x, z, 1.2, pt.y);
    const y = Math.min(pt.y, minY + 0.10);
    // Protective snow-capped displaced gneiss overhang behind alcove
    addDisplacedGneissCrag(x - pt.fx * 1.8, z - pt.fz * 1.8, 1.55, { sx: 1.35, sy: 1.05, sz: 0.90, ry: yaw, seed: x * 0.07, buryM: 0.85, fallbackY: y });
    addDisplacedGneissCrag(x - pt.fx * 1.2 + pt.rx * 1.2, z - pt.fz * 1.2 + pt.rz * 1.2, 0.95, { sx: 1.1, sy: 0.88, sz: 0.95, ry: yaw + 0.6, seed: z * 0.09, buryM: 0.58, fallbackY: y });
    // Frosted resting expedition pack & curled down-jacket silhouette tucked peacefully at base of stone
    const pX = x - pt.fx * 0.58, pZ = z - pt.fz * 0.58;
    const pY = safeGround(pX, pZ, y);
    staticRockParts.push({ geo: new T.SphereGeometry(0.42, 8, 6), color: jacketHex, matrix: makeMat4(T, pX, pY + 0.18, pZ, 0.1, yaw, 0.14, 1.18, 0.56, 1.48) });
    staticRockParts.push({ geo: new T.SphereGeometry(0.36, 7, 5), color: 0xdce6f0, matrix: makeMat4(T, pX - pt.fx * 0.08, pY + 0.28, pZ - pt.fz * 0.08, 0, yaw, 0, 1.12, 0.42, 1.25) });
    // Distinctive frosted mountaineering boots resting calmly beside the pack
    const b1X = x + pt.rx * 0.30, b1Z = z + pt.rz * 0.30;
    const b2X = x + pt.rx * 0.54, b2Z = z + pt.rz * 0.54;
    addStaticBox(staticRockParts, b1X, safeGround(b1X, b1Z, y) + 0.10, b1Z, 0.18, 0.22, 0.36, bootHex, 0.10, yaw + 0.25, 0.14);
    addStaticBox(staticRockParts, b2X, safeGround(b2X, b2Z, y) + 0.10, b2Z, 0.18, 0.22, 0.36, bootHex, 0.08, yaw - 0.18, -0.12);
    // Upright planted steel ice axe + fluttering white Tibetan khata silk scarf (pinned at uv.x = 0!)
    const axX = x - pt.rx * 0.60, axZ = z - pt.rz * 0.60;
    const axY = safeGround(axX, axZ, y);
    addStaticCyl(staticMetalParts, axX, axY + 0.40, axZ, 0.022, 0.022, 1.05, 6, 0x9aa7b5, 0.08, yaw, -0.10);
    addStaticBox(staticMetalParts, axX, axY + 0.90, axZ, 0.34, 0.048, 0.04, 0xcbd4de, 0, yaw + 0.3, 0.05);
    const khata = new T.PlaneGeometry(0.72, 0.18, 4, 1);
    khata.translate(0.36, 0, 0);
    staticClothParts.push({ geo: khata, color: 0xf4f6f9, matrix: makeMat4(T, axX, axY + 0.78, axZ, 0, yaw + 0.4, -0.10) });
    // Small respectful stacked tribute stones right in front
    const stX = x + pt.fx * 0.68, stZ = z + pt.fz * 0.68;
    const stY = safeGround(stX, stZ, y);
    addStaticCyl(staticRockParts, stX, stY + 0.10, stZ, 0.26, 0.32, 0.22, 7, 0x4b535f, 0, 0.3, 0);
    addStaticCyl(staticRockParts, stX, stY + 0.26, stZ, 0.16, 0.22, 0.16, 7, 0x5c6573, 0, 1.1, 0);
    // Subtle reverent candle glint (toned down to 0.36m — never a glowing orb!)
    const sp = new T.Sprite(ownMat(new T.SpriteMaterial({
      map: beaconGlowTex, color: 0xffd288, transparent: true, opacity: 0.42,
      blending: T.AdditiveBlending, depthWrite: false,
    })));
    sp.position.set(stX, stY + 0.44, stZ);
    sp.scale.set(0.36, 0.36, 1);
    root.add(sp);
    animatedBeacons.push({ sprite: sp, baseScale: 0.36, freq: 1.4, phase: x * 0.05, minAlpha: 0.16, maxAlpha: 0.42 });
    solidColliders.push({ x: x - pt.fx * 1.5, z: z - pt.fz * 1.5, r: 1.8 });
  }

  // --- SET-PIECE A1: ACT 1A PUJA STONE CHORTEN ALTAR ATOP +6.0m OVERLOOK RIDGE (64, +25) ---
  {
    const pt = resolvePoint(64, 25);
    const baseY = minGroundAround(pt.x, pt.z, 1.35, pt.y);
    // Deeply-footed stepped stone stupa plinth + whitewashed dome + gilded Tibetan spire
    addStaticBox(staticRockParts, pt.x, baseY + 0.12, pt.z, 2.35, 1.15, 2.35, 0x525861, 0, pt.yaw, 0);
    addStaticBox(staticRockParts, pt.x, baseY + 0.92, pt.z, 1.65, 0.56, 1.65, 0xdce0e4, 0, pt.yaw, 0);
    addStaticCyl(staticRockParts, pt.x, baseY + 1.52, pt.z, 0.52, 0.72, 0.76, 10, 0xe8e6df, 0, 0, 0);
    addStaticCyl(staticMetalParts, pt.x, baseY + 2.36, pt.z, 0.05, 0.28, 0.95, 8, 0xdca834, 0, 0, 0);
    // Tall central prayer-flag pole rising 7.0m above the +6.0m ridge (unmistakable organic Weenie from spawn!)
    addStaticCyl(staticRockParts, pt.x, baseY + 3.45, pt.z, 0.045, 0.068, 7.0, 7, 0x7c5c3a, 0, 0, 0);
    const dirs = [[1, 0.3], [-1, 0.4], [0.25, 1], [-0.35, -1]];
    for (let d = 0; d < dirs.length; d++) {
      const ex = pt.x + dirs[d][0] * 7.5;
      const ez = pt.z + dirs[d][1] * 7.5;
      const ey = safeGround(ex, ez, baseY - 1.0) + 0.5;
      addDisplacedGneissCrag(ex, ez, 0.52, { sx: 1.2, sy: 0.75, sz: 1.0, ry: d, seed: 10 + d, buryM: 0.35, fallbackY: ey });
      addPrayerFlagLine(pt.x, baseY + 6.5, pt.z, ex, ey, ez, 11, 0.72);
    }
    // Juniper incense brazier + taller sunlit 26m smoke column (14 warm wisps visible across Base Camp!)
    const brX = pt.x - pt.rx * 2.1, brZ = pt.z - pt.rz * 2.1;
    const brY = minGroundAround(brX, brZ, 0.55, pt.y);
    addStaticCyl(staticRockParts, brX, brY + 0.30, brZ, 0.42, 0.54, 0.96, 8, 0x464b52, 0, 0, 0);
    const smokePuffs = [];
    for (let s = 0; s < 14; s++) {
      const sp = new T.Sprite(ownMat(new T.SpriteMaterial({
        map: smokeTex, color: 0xfaf5eb, transparent: true, opacity: 0.48, depthWrite: false,
      })));
      root.add(sp);
      smokePuffs.push({ sprite: sp, phase: s / 14 });
    }
    smokeColumns.push({ x: brX, y: brY + 0.82, z: brZ, heightM: 26, puffs: smokePuffs });
    solidColliders.push({ x: pt.x, z: pt.z, r: 1.5 });
    // Diegetic bamboo flag breadcrumbs leading gently from EBC trail up to the Puja Overlook!
    addBreadcrumbTrail(44, 6, 64, 22, 4, 0xd93a2b);
  }

  // --- SET-PIECE A2: BASE CAMP COMMS/MEDICAL DOME + SPINNING ANEMOMETER + O2 & BARREL YARD ---
  {
    const pt = resolvePoint(44, -16);
    const baseY = minGroundAround(pt.x, pt.z, 2.35, pt.y);
    const dome = new T.SphereGeometry(2.38, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.58);
    staticRockParts.push({ geo: dome, color: 0xe6a622, matrix: makeMat4(T, pt.x, baseY - 0.18, pt.z, 0, pt.yaw, 0, 1.05, 0.88, 1.05) });
    addStaticBox(staticRockParts, pt.x + pt.rx * 2.1, baseY + 1.05, pt.z + pt.rz * 2.1, 0.55, 0.16, 0.12, 0xd82a22, 0, pt.yaw, 0);
    addStaticBox(staticRockParts, pt.x + pt.rx * 2.1, baseY + 1.05, pt.z + pt.rz * 2.1, 0.16, 0.55, 0.12, 0xd82a22, 0, pt.yaw, 0);
    for (let i = 0; i < 4; i++) {
      const bx = pt.x + pt.fx * (2.6 + i * 0.62) - pt.rx * 1.4;
      const bz = pt.z + pt.fz * (2.6 + i * 0.62) - pt.rz * 1.4;
      const by = minGroundAround(bx, bz, 0.3, pt.y);
      addStaticCyl(staticMetalParts, bx, by + 0.36, bz, 0.28, 0.28, 0.92, 9, i % 2 ? 0x1e60a8 : 0xdc9e24, 0, 0, 0);
    }
    const solX = pt.x - pt.fx * 2.8, solZ = pt.z - pt.fz * 2.8;
    const solY = safeGround(solX, solZ, pt.y);
    addStaticBox(staticMetalParts, solX, solY + 0.92, solZ, 1.6, 0.08, 1.0, 0x1a3860, 0.45, pt.yaw, 0);
    addStaticCyl(staticMetalParts, solX, solY + 0.42, solZ, 0.06, 0.07, 1.0, 6, 0x697480);
    const wxX = pt.x + pt.fx * 2.8 + pt.rx * 1.2, wxZ = pt.z + pt.fz * 2.8 + pt.rz * 1.2;
    const wxY = safeGround(wxX, wxZ, pt.y);
    addStaticCyl(staticMetalParts, wxX, wxY + 1.80, wxZ, 0.035, 0.05, 3.85, 6, 0xb8c2cc);
    const spinGrp = new T.Group();
    spinGrp.position.set(wxX, wxY + 3.72, wxZ);
    const armGeo = ownGeo(mergeColoredGeos(T, [
      { geo: new T.BoxGeometry(0.68, 0.03, 0.03), color: 0xd0d8e0, matrix: makeMat4(T, 0, 0, 0) },
      { geo: new T.BoxGeometry(0.03, 0.03, 0.68), color: 0xd0d8e0, matrix: makeMat4(T, 0, 0, 0) },
      { geo: new T.SphereGeometry(0.065, 6, 5), color: 0xd83428, matrix: makeMat4(T, 0.34, 0, 0) },
      { geo: new T.SphereGeometry(0.065, 6, 5), color: 0x262c34, matrix: makeMat4(T, -0.34, 0, 0) },
      { geo: new T.SphereGeometry(0.065, 6, 5), color: 0x262c34, matrix: makeMat4(T, 0, 0, 0.34) },
      { geo: new T.SphereGeometry(0.065, 6, 5), color: 0x262c34, matrix: makeMat4(T, 0, 0, -0.34) },
    ]));
    spinGrp.add(new T.Mesh(armGeo, metalPropMat));
    root.add(spinGrp);
    animatedSpinners.push({ obj: spinGrp, speedMult: 1.0 });
    solidColliders.push({ x: pt.x, z: pt.z, r: 2.4 });
  }

  // --- SET-PIECE A3: KHUMBU MEMORIAL CHORTEN + 1953 VINTAGE ICE AXE + 2023 BLOCKED KETTLE POND ---
  {
    const mem = resolvePoint(84, 26);
    const memY = minGroundAround(mem.x, mem.z, 1.1, mem.y);
    addDisplacedGneissCrag(mem.x, mem.z, 0.98, { sx: 1.2, sy: 0.85, sz: 1.1, ry: 0.4, seed: 21, buryM: 0.55, fallbackY: memY });
    addStaticBox(staticRockParts, mem.x, memY + 1.22, mem.z, 0.96, 0.72, 0.96, 0x4b5260, 0, 1.2, 0);
    addStaticBox(staticMetalParts, mem.x - mem.rx * 0.68, memY + 0.82, mem.z - mem.rz * 0.68, 0.56, 0.38, 0.06, 0x9b7a44, -0.15, mem.yaw + 1.5, 0);
    addStaticCyl(staticMetalParts, mem.x + mem.fx * 0.55, memY + 1.52, mem.z + mem.fz * 0.55, 0.025, 0.028, 1.18, 6, 0xa8b3bf, 0.05, mem.yaw, 0.14);
    addStaticBox(staticMetalParts, mem.x + mem.fx * 0.55, memY + 2.06, mem.z + mem.fz * 0.55, 0.38, 0.055, 0.045, 0xd0d8e0, 0, mem.yaw, 0.14);
    addPrayerFlagLine(mem.x, memY + 1.88, mem.z, mem.x - mem.fx * 4.5, safeGround(mem.x - mem.fx * 4.5, mem.z - mem.fz * 4.5, memY) + 0.6, mem.z - mem.fz * 4.5, 7, 0.45);
    solidColliders.push({ x: mem.x, z: mem.z, r: 1.2 });

    // 1953 Vintage Wooden Ice Axe & Brass Canteen (Act 1A station 58, side -18)
    const v53 = resolvePoint(58, -18);
    addDisplacedGneissCrag(v53.x, v53.z, 0.68, { sx: 1.25, sy: 0.68, sz: 1.05, ry: 0.8, seed: 25, buryM: 0.35, fallbackY: v53.y });
    addStaticCyl(staticRockParts, v53.x, v53.y + 0.88, v53.z, 0.026, 0.028, 1.08, 6, 0x7a4e2a, 0.12, v53.yaw, -0.22);
    addStaticBox(staticMetalParts, v53.x + 0.06, v53.y + 1.38, v53.z, 0.38, 0.055, 0.045, 0x7d6552, 0, v53.yaw, -0.22);
    addStaticCyl(staticMetalParts, v53.x + 0.48, safeGround(v53.x + 0.48, v53.z + 0.32, v53.y) + 0.12, v53.z + 0.32, 0.11, 0.11, 0.24, 8, 0xb88f46, 0.3, 0.4, 0.2);

    // 2023 Subsided Glacial Kettle Pond & Blocked Old Route Stakes (station 112, side -26 -> pit -39)
    const blk1a = resolvePoint(112, -26);
    addBlockedCrossWands(blk1a, 3, 2.8);
    addBreadcrumbTrail(102, -8, 112, -24, 3, 0xe89c28);
    const pitPt = resolvePoint(112, -39);
    const pondGeo = ownGeo(new T.CircleGeometry(7.0, 18));
    pondGeo.rotateX(-Math.PI * 0.5);
    const pondMat = ownMat(applyAlpineAerialFog(new T.MeshStandardMaterial({
      color: 0x2a7d96, roughness: 0.12, metalness: 0.24, transparent: true, opacity: 0.84,
    }), sky, 'everest-living-pond-v1'));
    const pond = new T.Mesh(pondGeo, pondMat);
    pond.position.set(pitPt.x, pitPt.y + 1.45, pitPt.z);
    root.add(pond);
  }

  // --- SET-PIECE B: ACT 1B 2024 COLLAPSED ALUMINUM LADDER (2983, -16 -> -21) + SHERPA SHRINE ---
  {
    const blk1b = resolvePoint(2983, -16);
    addBlockedCrossWands(blk1b, 3, 2.4);
    addBreadcrumbTrail(2985, -4, 2983, -14, 3, 0xd82820);
    // Snapped twisted aluminum ladder spanning dramatically from (2983, -16) into crevasse at (2983, -21)!
    const pit1b = resolvePoint(2983, -20.5);
    const lYaw = blk1b.yaw + Math.PI * 0.5;
    for (let rail = -1; rail <= 1; rail += 2) {
      addStaticCyl(staticMetalParts, pit1b.x + blk1b.fx * rail * 0.24, pit1b.y + 0.55, pit1b.z + blk1b.fz * rail * 0.24, 0.032, 0.032, 4.8, 6, 0xc8d2dc, 0.72, lYaw, 0.14);
    }
    for (let r = 0; r < 9; r++) {
      const f = (r - 4) * 0.44;
      addStaticCyl(staticMetalParts, pit1b.x + blk1b.rx * f * 0.68, pit1b.y + 0.55 - f * 0.72, pit1b.z + blk1b.rz * f * 0.68, 0.02, 0.02, 0.50, 5, 0xd8e0e8, Math.PI * 0.5, blk1b.yaw, 0);
    }

    // Icefall Fallen Sherpa Prayer Shrine atop +5.8m Serac Shoulder Overlook (3064, +22)
    const sh1b = resolvePoint(3064, 22);
    addDisplacedGneissCrag(sh1b.x, sh1b.z, 0.85, { sx: 1.25, sy: 0.78, sz: 1.1, ry: 0.5, seed: 31, baseHex: 0x5c7a96, buryM: 0.48, fallbackY: sh1b.y });
    addStaticCyl(staticRockParts, sh1b.x, sh1b.y + 1.9, sh1b.z, 0.035, 0.045, 4.1, 6, 0x7c5a36);
    addPrayerFlagLine(sh1b.x, sh1b.y + 3.8, sh1b.z, sh1b.x - sh1b.rx * 6.0, safeGround(sh1b.x - sh1b.rx * 6.0, sh1b.z - sh1b.rz * 6.0, sh1b.y) + 0.5, sh1b.z - sh1b.rz * 6.0, 9, 0.55);
    addPrayerFlagLine(sh1b.x, sh1b.y + 3.8, sh1b.z, sh1b.x + sh1b.fx * 6.0, safeGround(sh1b.x + sh1b.fx * 6.0, sh1b.z + sh1b.fz * 6.0, sh1b.y) + 0.5, sh1b.z + sh1b.fz * 6.0, 9, 0.55);
    addBreadcrumbTrail(3044, 6, 3062, 20, 3, 0xebb624);

    // Lost Crampon & Cracked Goggles glinting in sapphire ice nearby
    const crPt = resolvePoint(3052, 14);
    addStaticBox(staticMetalParts, crPt.x, crPt.y + 0.06, crPt.z, 0.16, 0.08, 0.34, 0xd8a828, 0.1, crPt.yaw + 0.7, 0.15);
    addStaticBox(staticRockParts, crPt.x + 0.45, safeGround(crPt.x + 0.45, crPt.z - 0.25, crPt.y) + 0.07, crPt.z - 0.25, 0.22, 0.11, 0.12, 0xdf4e24, 0.2, crPt.yaw, 0.1);
  }

  // --- SET-PIECE C: ACT 2 WESTERN CWM (FLAT -14.5 HELIPAD + 1996 TENT + NUPTSE PROMONTORY) ---
  {
    addBlockedCrossWands(resolvePoint(8062, -22), 3, 2.6);
    addTornTent(resolvePoint(8148, -28), 0.65, 0.24, 0xd89b22);
    addBreadcrumbTrail(8140, -10, 8148, -26, 3, 0xe89c28);

    // Camp 2 Helipad centered squarely on the flat elevated snow terrace (8115, -20.0) with vertex-draped H-bars
    const hel = resolvePoint(8115, -20.0);
    const addConformingBar = (cx, cz, lenX, lenZ, yaw) => {
      const segX = Math.max(2, Math.ceil(lenX / 0.55));
      const segZ = Math.max(2, Math.ceil(lenZ / 0.55));
      const g = new T.BoxGeometry(lenX, 0.20, lenZ, segX, 1, segZ);
      const pos = g.attributes.position;
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i);
        const ly = pos.getY(i);
        const lz = pos.getZ(i);
        const wx = cx + lx * cosY + lz * sinY;
        const wz = cz - lx * sinY + lz * cosY;
        const gy = safeGround(wx, wz, hel.y);
        pos.setXYZ(i, wx, gy + (ly > 0 ? 0.055 : -0.14), wz);
      }
      pos.needsUpdate = true;
      g.computeVertexNormals();
      staticRockParts.push({ geo: g, color: 0xeb5e22, matrix: new T.Matrix4() });
    };
    addConformingBar(hel.x - hel.rx * 1.4, hel.z - hel.rz * 1.4, 0.45, 3.6, hel.yaw);
    addConformingBar(hel.x + hel.rx * 1.4, hel.z + hel.rz * 1.4, 0.45, 3.6, hel.yaw);
    addConformingBar(hel.x, hel.z, 2.8, 0.45, hel.yaw);

    // Windsock pole + uv.x-pinned flapping windsock (swapped UVs so pole hoop stays 100% locked!)
    const wsX = hel.x - hel.rx * 3.8, wsZ = hel.z - hel.rz * 3.8;
    const wsY = safeGround(wsX, wsZ, hel.y);
    addStaticCyl(staticMetalParts, wsX, wsY + 1.75, wsZ, 0.04, 0.055, 3.85, 6, 0xcad2dc);
    const sock = new T.CylinderGeometry(0.13, 0.32, 1.55, 8, 3, true);
    // Remap UVs so uv.x = 0 at the bottom wide hoop (mounted to pole) and uv.x = 1 at narrow tail!
    const sUv = sock.attributes.uv;
    for (let i = 0; i < sUv.count; i++) {
      const uOld = sUv.getX(i), vOld = sUv.getY(i);
      sUv.setXY(i, vOld, uOld);
    }
    sock.rotateZ(-Math.PI * 0.5);
    sock.translate(0.78, 0, 0);
    staticClothParts.push({ geo: sock, color: 0xf05c1c, matrix: makeMat4(T, wsX, wsY + 3.55, wsZ, 0, hel.yaw, -0.10) });

    // Nuptse Echo Promontory (+6.0m Overlook, 8226, +32): Abandoned Sled + Logbook Tin + Prayer Flags
    const nup = resolvePoint(8226, 32);
    const nupY = minGroundAround(nup.x, nup.z, 1.1, nup.y);
    addStaticBox(staticRockParts, nup.x, nupY + 0.14, nup.z, 0.78, 0.18, 1.75, 0xb8362a, 0.06, nup.yaw + 0.5, 0.10);
    addStaticBox(staticMetalParts, nup.x + 0.85, safeGround(nup.x + 0.85, nup.z + 0.45, nupY) + 0.09, nup.z + 0.45, 0.36, 0.14, 0.28, 0xadb8c4, 0, nup.yaw, 0.06);
    const pX = nup.x - 1.1, pZ = nup.z - 0.8;
    const pY = safeGround(pX, pZ, nupY);
    addStaticCyl(staticMetalParts, pX, pY + 1.40, pZ, 0.04, 0.05, 3.05, 6, 0xbac4cf);
    addPrayerFlagLine(pX, pY + 2.8, pZ, nup.x + 3.2, safeGround(nup.x + 3.2, nup.z + 2.4, nupY) + 0.4, nup.z + 2.4, 8, 0.45);
    addBreadcrumbTrail(8200, 10, 8224, 30, 4, 0xebb624);
  }

  // --- SET-PIECE D: ACT 3 LHOTSE WALL (GROUNDED HIGH-ALTITUDE BIVY CACHE 10250/-5.8 + ROCKFALL 10290/-8.5) ---
  {
    const bivy = resolvePoint(10250, -5.8);
    const packX = bivy.x, packZ = bivy.z;
    const packY = safeGround(packX, packZ, bivy.y);
    // Sculpted expedition pack (rounded burnt-orange body + dark top lid cap + horizontal sleeping pad + planted ice axe)
    staticRockParts.push({
      geo: new T.CapsuleGeometry(0.21, 0.32, 6, 10),
      color: 0xa83e26,
      matrix: makeMat4(T, packX, packY + 0.28, packZ, 0.08, bivy.yaw + 0.35, -0.05, 1.08, 1.0, 0.78),
    });
    staticRockParts.push({
      geo: new T.CylinderGeometry(0.19, 0.21, 0.11, 10),
      color: 0x2a323e,
      matrix: makeMat4(T, packX, packY + 0.54, packZ, 0.08, bivy.yaw + 0.35, -0.05, 1.06, 1.0, 0.78),
    });
    staticRockParts.push({
      geo: new T.CylinderGeometry(0.082, 0.082, 0.44, 8),
      color: 0xc6983c,
      matrix: makeMat4(T, packX - bivy.fx * 0.26, packY + 0.085, packZ - bivy.fz * 0.26, 0.04, bivy.yaw + 0.35, Math.PI * 0.48),
    });
    // Planted brushed-steel ice axe (shaft + cross pick head) beside pack
    const axeX = packX + bivy.rx * 0.34, axeZ = packZ + bivy.rz * 0.34;
    const axeY = safeGround(axeX, axeZ, packY);
    addStaticCyl(staticMetalParts, axeX, axeY + 0.40, axeZ, 0.017, 0.019, 0.90, 6, 0xa8b4c2, 0.08, bivy.yaw, 0.16);
    addStaticBox(staticMetalParts, axeX + bivy.rx * 0.06, axeY + 0.84, axeZ + bivy.rz * 0.06, 0.24, 0.032, 0.032, 0xb8c4d0, 0, bivy.yaw + 0.25, -0.14);
    // 3 expedition O2 canisters (1 ochre-gold + 2 steel-blue) seated clearly on open snow AWAY from cairn (sideM <= -6.1)
    const o2Offsets = [
      [-0.46, 0.26, 0xd09a2a, 0.30, 0.14],
      [-0.78, -0.06, 0x3b76a8, 1.25, 0.10],
      [-0.42, -0.42, 0x3b76a8, 2.15, -0.12],
    ];
    for (let b = 0; b < o2Offsets.length; b++) {
      const [ou, ov, hex, yawOff, leanX] = o2Offsets[b];
      const bx = packX + bivy.rx * ou + bivy.fx * ov;
      const bz = packZ + bivy.rz * ou + bivy.fz * ov;
      const by = safeGround(bx, bz, packY);
      // Standing/leaning O2 cylinder with brass valve collar so all 3 are 100% readable & snow-grounded from every angle
      addStaticCyl(staticMetalParts, bx, by + 0.24, bz, 0.082, 0.082, 0.52, 8, hex, leanX, bivy.yaw + yawOff, 0.08);
      addStaticCyl(staticMetalParts, bx, by + 0.51, bz, 0.032, 0.042, 0.065, 6, 0xc8ccd2, leanX, bivy.yaw + yawOff, 0.08);
    }
    solidColliders.push({ x: bivy.x, z: bivy.z, r: 0.95 });
    const rf = resolvePoint(10290, -8.5);
    addBlockedCrossWands(rf, 2, 2.2);
    for (let r = 0; r < 5; r++) {
      const rx = rf.x + (r - 2) * 1.05, rz = rf.z + ((r * 37) % 5 - 2) * 0.85;
      addDisplacedGneissCrag(rx, rz, 0.38 + (r % 3) * 0.14, { sx: 1.18, sy: 0.66, sz: 0.96, ry: r * 1.1, seed: 40 + r, baseHex: 0x6f624c, snowBias: 0.94, buryM: 0.20, fallbackY: rf.y });
    }
    const ub = resolvePoint(10382, 19);
    addStaticCyl(staticRockParts, ub.x, ub.y + 1.45, ub.z, 0.035, 0.045, 3.15, 6, 0x7c5a36);
    addPrayerFlagLine(ub.x, ub.y + 2.85, ub.z, ub.x - ub.rx * 5.0, safeGround(ub.x - ub.rx * 5.0, ub.z - ub.rz * 5.0, ub.y) + 0.5, ub.z - ub.rz * 5.0, 8, 0.48);
  }

  // --- SET-PIECE E: ACT 4 SOUTH COL (GROUNDED O2 CACHE 12632/+9.5 + SILENT TRIBUTE 12642/-9.5) ---
  {
    const o2Center = resolvePoint(12632, 9.5);
    const o2BaseY = minGroundAround(o2Center.x, o2Center.z, 1.5, o2Center.y);
    const O2_COLS = [0xd4a428, 0x4f7d58, 0x3b6c94, 0x9b5a34, 0xc49424];
    for (let i = 0; i < 14; i++) {
      const a = i * 2.39996;
      const dist = 0.75 + Math.sqrt(i) * 0.95;
      const ox = o2Center.x + Math.cos(a) * dist;
      const oz = o2Center.z + Math.sin(a) * dist;
      const oy = minGroundAround(ox, oz, 0.36, o2BaseY);
      addStaticCyl(staticMetalParts, ox, oy + 0.02, oz, 0.085, 0.085, 0.62, 7, O2_COLS[i % O2_COLS.length], Math.PI * 0.47, a, 0.12);
    }
    const bY = minGroundAround(o2Center.x, o2Center.z, 0.45, o2BaseY);
    addStaticCyl(staticMetalParts, o2Center.x, bY + 0.85, o2Center.z, 0.04, 0.055, 1.95, 6, 0xa8b4c0);
    // Crisp emergency beacon (toned down to 1.15m so it reads like a real strobe, not a giant halo!)
    const bSp = new T.Sprite(ownMat(new T.SpriteMaterial({
      map: beaconGlowTex, color: 0xff9e32, transparent: true, opacity: 0.85,
      blending: T.AdditiveBlending, depthWrite: false,
    })));
    bSp.position.set(o2Center.x, bY + 1.85, o2Center.z);
    bSp.scale.set(1.15, 1.15, 1);
    root.add(bSp);
    animatedBeacons.push({ sprite: bSp, baseScale: 1.15, freq: 3.2, phase: 0.4, minAlpha: 0.14, maxAlpha: 0.85 });

    // South Col Respectful Fallen Climber Silent Tribute Alcove on solid Camp 4 shelf (12642, -9.5)
    addSilentTributeAlcove(resolvePoint(12642, -9.5), 0x2f7d4c, 0x9c2e2b);
  }

  // --- SET-PIECE F: ACT 5 SOUTHEAST RIDGE (SAFE CREST AWS 14358/+2.8 + CORNICE + SILENT NICHE) ---
  {
    const aws = resolvePoint(14358, 2.8);
    const awsY = safeGround(aws.x, aws.z, aws.y);
    // Central aluminum mast anchored deeply into the ridge rock/snow
    const mastTopY = awsY + 3.85;
    addStaticCyl(staticMetalParts, aws.x, awsY + 1.75, aws.z, 0.046, 0.056, 4.2, 7, 0xd0d8e0);
    // 3 Individually Grounded Tripod Legs (each foot computed from exact safeGround(lx, lz) - 0.18!)
    const hubY = awsY + 1.65;
    for (let leg = 0; leg < 3; leg++) {
      const a = (leg * Math.PI * 2) / 3 + aws.yaw;
      const fx = aws.x + Math.cos(a) * 0.92;
      const fz = aws.z + Math.sin(a) * 0.92;
      const fy = safeGround(fx, fz, awsY) - 0.18;
      tmpVecA.set(aws.x, hubY, aws.z);
      tmpVecB.set(fx, fy, fz);
      const seg = tmpVecB.clone().sub(tmpVecA);
      const len = seg.length();
      const mid = tmpVecA.clone().add(tmpVecB).multiplyScalar(0.5);
      tmpQuat.setFromUnitVectors(tmpAxisY, seg.clone().normalize());
      const m = new T.Matrix4().compose(mid, tmpQuat, new T.Vector3(1, 1, 1));
      staticMetalParts.push({ geo: new T.CylinderGeometry(0.022, 0.026, len, 5), color: 0xb8c2cc, matrix: m });
    }
    addStaticBox(staticMetalParts, aws.x, awsY + 1.80, aws.z + 0.34, 0.88, 0.065, 0.58, 0x1a3b68, 0.58, aws.yaw, 0);
    addStaticBox(staticMetalParts, aws.x, awsY + 1.18, aws.z - 0.16, 0.36, 0.44, 0.26, 0xe2e6eb, 0, aws.yaw, 0);
    addStaticBox(staticMetalParts, aws.x, awsY + 3.30, aws.z, 1.32, 0.042, 0.042, 0xcad3dc, 0, aws.yaw, 0);
    const awsSpin = new T.Group();
    awsSpin.position.set(aws.x, mastTopY + 0.04, aws.z);
    const awsSpinGeo = ownGeo(mergeColoredGeos(T, [
      { geo: new T.BoxGeometry(0.60, 0.028, 0.028), color: 0xdce4ec, matrix: makeMat4(T, 0, 0, 0) },
      { geo: new T.BoxGeometry(0.028, 0.028, 0.60), color: 0xdce4ec, matrix: makeMat4(T, 0, 0, 0) },
      { geo: new T.SphereGeometry(0.058, 6, 5), color: 0xe64828, matrix: makeMat4(T, 0.30, 0, 0) },
      { geo: new T.SphereGeometry(0.058, 6, 5), color: 0x262c34, matrix: makeMat4(T, -0.30, 0, 0) },
      { geo: new T.SphereGeometry(0.058, 6, 5), color: 0x262c34, matrix: makeMat4(T, 0, 0, 0.30) },
      { geo: new T.SphereGeometry(0.058, 6, 5), color: 0x262c34, matrix: makeMat4(T, 0, 0, -0.30) },
    ]));
    awsSpin.add(new T.Mesh(awsSpinGeo, metalPropMat));
    root.add(awsSpin);
    animatedSpinners.push({ obj: awsSpin, speedMult: 2.1 });
    // Crisp 0.22m telemetry LED (never an oversized green blob!)
    const awsLed = new T.Sprite(ownMat(new T.SpriteMaterial({
      map: beaconGlowTex, color: 0x62ff9e, transparent: true, opacity: 0.88,
      blending: T.AdditiveBlending, depthWrite: false,
    })));
    awsLed.position.set(aws.x, awsY + 3.42, aws.z);
    awsLed.scale.set(0.22, 0.22, 1);
    root.add(awsLed);
    animatedBeacons.push({ sprite: awsLed, baseScale: 0.22, freq: 4.5, phase: 1.2, minAlpha: 0.12, maxAlpha: 0.88 });
    solidColliders.push({ x: aws.x, z: aws.z, r: 0.95 });

    // Kangshung Cornice Edge Hazard Stakes (safe ridge side -3.2!)
    addBlockedCrossWands(resolvePoint(14415, -3.2), 2, 1.9);

    // High Ridge Sunrise Respectful Silent Tribute Niche (safe ridge side +3.5!)
    addSilentTributeAlcove(resolvePoint(14535, 3.5), 0xc87424, 0x294b78);
  }

  // --- SET-PIECE G: MULTI-FACETED SNOW-CAPPED GNEISS WINDBREAK SHELTER CRAGS (ZERO FLOATING!) ---
  const SHELTER_CRAG_ANCHORS = [
    [10234, -7.5], [10345, 4.0], [12608, -4.5], [14455, -3.6],
  ];
  for (let i = 0; i < SHELTER_CRAG_ANCHORS.length; i++) {
    const pt = resolvePoint(SHELTER_CRAG_ANCHORS[i][0], SHELTER_CRAG_ANCHORS[i][1]);
    const sideDir = Math.sign(pt.sideM || 1);
    const rx = pt.x + pt.rx * sideDir * 2.2;
    const rz = pt.z + pt.rz * sideDir * 2.2;
    // Deeply rooted -0.88m below 8-point minGroundAround with displaced dark Himalayan gneiss & light frost!
    addDisplacedGneissCrag(rx, rz, 2.05, {
      sx: 1.24, sy: 1.18, sz: 0.94, ry: pt.yaw + 0.35 * i,
      seed: 60 + i * 7.3, baseHex: 0x2d333c, snowBias: 0.84, buryM: 0.88, fallbackY: pt.y,
    });
    addDisplacedGneissCrag(rx + pt.fx * 1.45, rz + pt.fz * 1.45, 1.25, {
      sx: 1.08, sy: 0.92, sz: 0.88, ry: pt.yaw - 0.55,
      seed: 90 + i * 5.1, baseHex: 0x353d49, snowBias: 0.86, buryM: 0.72, fallbackY: pt.y,
    });
    solidColliders.push({ x: rx, z: rz, r: 2.05 });
  }

  // Compile all static storytelling props into just 3 single Draw Calls!
  if (staticRockParts.length > 0) {
    const m = new T.Mesh(ownGeo(mergeColoredGeos(T, staticRockParts)), propMat);
    m.name = 'living-mountain-story-props';
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    root.add(m);
  }
  if (staticMetalParts.length > 0) {
    const m = new T.Mesh(ownGeo(mergeColoredGeos(T, staticMetalParts)), metalPropMat);
    m.name = 'living-mountain-metal-relics';
    m.castShadow = false;
    m.receiveShadow = true;
    m.frustumCulled = false;
    root.add(m);
  }
  if (staticClothParts.length > 0) {
    const m = new T.Mesh(ownGeo(mergeColoredGeos(T, staticClothParts, { includeUv: true })), clothMat);
    m.name = 'living-mountain-flags-and-fabric';
    m.castShadow = false;
    m.frustumCulled = false;
    root.add(m);
  }

  // =========================================================================
  // 6. PER-FRAME LIVING SIMULATION (Zero GC, Night Roosting, Camera Clearance)
  // =========================================================================
  let clockSec = 0;
  let didInitMatrices = false;
  let nextChoughCueAt = 7.5;
  let nextYakBellAt = 4.2;
  let nextHeliCueAt = 16.0;
  let nextMarmotCueAt = 0;

  function update({
    dt = 0,
    pos = null,
    windMps = 10,
    flyoverActive = false,
    descentMode = 'walk',
    solarHour = 8.0,
    camera = null,
  } = {}) {
    const stepDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
    clockSec += stepDt;
    birdUniforms.uBirdTime.value = clockSec;
    clothUniforms.uTime.value = clockSec;
    clothUniforms.uWind.value = Number.isFinite(windMps) ? windMps : 10;

    const px = Number.isFinite(pos?.[0]) ? pos[0] : 0;
    const py = Number.isFinite(pos?.[1]) ? pos[1] : 5256;
    const pz = Number.isFinite(pos?.[2]) ? pos[2] : 0;
    const isNightSky = Number.isFinite(solarHour) && (solarHour < 5.35 || solarHour > 19.3);
    const shouldUpload = !didInitMatrices || stepDt > 0;

    // 1. Update 71 Alpine Choughs (Roost cleanly during dark pre-dawn Act 4 night skies!)
    choughMesh.visible = !isNightSky;
    let nearChough = false;
    if (!isNightSky && shouldUpload) {
      const camX = camera?.position?.x;
      const camY = camera?.position?.y;
      const camZ = camera?.position?.z;
      const hasCam = Number.isFinite(camX) && Number.isFinite(camY) && Number.isFinite(camZ);

      for (let i = 0; i < choughData.length; i++) {
        const b = choughData[i];
        if (b.kind === 'circle') {
          const d2 = (b.cx - px) * (b.cx - px) + (b.cz - pz) * (b.cz - pz);
          if (d2 > 420 * 420) {
            tmpObj.position.set(0, -9999, 0);
            tmpObj.scale.set(0.001, 0.001, 0.001);
            tmpObj.updateMatrix();
            choughMesh.setMatrixAt(i, tmpObj.matrix);
            continue;
          }
          if (d2 < 140 * 140) nearChough = true;
          const ang = b.phase + clockSec * b.speed;
          const x = b.cx + Math.cos(ang) * b.radius;
          const z = b.cz + Math.sin(ang) * b.radius;
          const y = b.cy + b.alt + Math.sin(clockSec * 0.9 + b.phase) * b.bobAmp;
          const dirSign = b.speed >= 0 ? 1 : -1;
          const vx = -Math.sin(ang) * dirSign;
          const vz = Math.cos(ang) * dirSign;
          tmpObj.position.set(x, y, z);
          tmpEuler.set(0.06 * Math.cos(clockSec * 0.9 + b.phase), Math.atan2(vx, vz), -0.34 * dirSign);
          tmpObj.quaternion.setFromEuler(tmpEuler);
          tmpObj.scale.setScalar(b.scale);
          tmpObj.updateMatrix();
          choughMesh.setMatrixAt(i, tmpObj.matrix);
        } else if (b.kind === 'guide') {
          const dxA = b.ax - px, dzA = b.az - pz;
          const d2A = dxA * dxA + dzA * dzA;
          if (d2A > 240 * 240) {
            tmpObj.position.set(0, -9999, 0);
            tmpObj.scale.set(0.001, 0.001, 0.001);
            tmpObj.updateMatrix();
            choughMesh.setMatrixAt(i, tmpObj.matrix);
            continue;
          }
          if (!b.guiding && !flyoverActive && d2A < 14 * 14) {
            b.guiding = true;
            onAmbientCue?.('chough', { volume: 0.65 });
          }
          if (b.guiding && b.guideProgress < 1) {
            b.guideProgress = Math.min(1, b.guideProgress + stepDt * 0.24);
          } else if (b.guiding && b.guideProgress >= 1 && d2A > 65 * 65) {
            b.guiding = false;
            b.guideProgress = 0;
          }
          const u = b.guideProgress;
          if (u > 0 && u < 1) {
            const arc = Math.sin(u * Math.PI);
            const x = b.ax + (b.bx - b.ax) * u + Math.sin(u * Math.PI * 2) * 1.4;
            const z = b.az + (b.bz - b.az) * u + Math.cos(u * Math.PI * 2) * 1.4;
            const y = b.ay + (b.by - b.ay) * u + arc * 6.5;
            tmpObj.position.set(x, y, z);
            tmpEuler.set(-0.18 * Math.cos(u * Math.PI), b.yaw, 0.22 * Math.sin(u * Math.PI * 2));
            tmpObj.quaternion.setFromEuler(tmpEuler);
            tmpObj.scale.setScalar(b.scale);
          } else {
            const atB = u >= 1;
            const hx = atB ? b.bx : b.ax, hy = atB ? b.by : b.ay, hz = atB ? b.bz : b.az;
            const hop = Math.max(0, Math.sin(clockSec * 4.8 + b.phase));
            const hopH = hop > 0.85 ? (hop - 0.85) * 1.2 : 0;
            tmpObj.position.set(hx, hy + hopH, hz);
            tmpEuler.set(0.18, b.yaw + Math.sin(clockSec * 0.9 + b.phase) * 0.45, 0);
            tmpObj.quaternion.setFromEuler(tmpEuler);
            tmpObj.scale.setScalar(b.scale * 0.94);
          }
          tmpObj.updateMatrix();
          choughMesh.setMatrixAt(i, tmpObj.matrix);
        } else {
          const dx = b.homeX - px, dz = b.homeZ - pz;
          const d2 = dx * dx + dz * dz;
          if (d2 > 220 * 220) {
            tmpObj.position.set(0, -9999, 0);
            tmpObj.scale.set(0.001, 0.001, 0.001);
            tmpObj.updateMatrix();
            choughMesh.setMatrixAt(i, tmpObj.matrix);
            continue;
          }
          if (b.startledTimer <= 0 && !flyoverActive && d2 < 7.5 * 7.5) {
            b.startledTimer = 11.5;
            const dist = Math.max(0.1, Math.hypot(dx, dz));
            b.escapeDirX = dx / dist;
            b.escapeDirZ = dz / dist;
            onAmbientCue?.('chough', { volume: 0.68 });
          }
          if (b.startledTimer > 0) {
            b.startledTimer = Math.max(0, b.startledTimer - stepDt);
            const u = 1 - b.startledTimer / 11.5;
            const arc = Math.sin(u * Math.PI);
            const orbit = u * Math.PI * 2.0;
            let x = b.homeX + b.escapeDirX * arc * 16 + Math.cos(orbit) * arc * 6;
            let z = b.homeZ + b.escapeDirZ * arc * 16 + Math.sin(orbit) * arc * 6;
            let y = b.homeY + arc * 14 + Math.sin(clockSec * 4.5 + b.phase) * 0.4;
            // Enforce >= 6.5m clearance from camera lens so startled birds never clip frame edges!
            if (hasCam) {
              const cdx = x - camX, cdy = y - camY, cdz = z - camZ;
              const cDist = Math.hypot(cdx, cdy, cdz);
              if (cDist < 6.5 && cDist > 0.01) {
                const push = (6.5 - cDist) / cDist;
                x += cdx * push;
                y += Math.max(0.4, cdy * push);
                z += cdz * push;
              }
            }
            tmpObj.position.set(x, y, z);
            tmpEuler.set(-0.22 * Math.cos(u * Math.PI), Math.atan2(b.escapeDirX, b.escapeDirZ) + orbit * 0.4, 0.32);
            tmpObj.quaternion.setFromEuler(tmpEuler);
            tmpObj.scale.setScalar(b.scale);
          } else {
            const hop = Math.max(0, Math.sin(clockSec * 5.2 + b.phase * 3.1));
            const hopH = hop > 0.85 ? (hop - 0.85) * 1.4 : 0;
            const peck = Math.sin(clockSec * 2.4 + b.phase) > 0.65 ? 0.42 : 0;
            tmpObj.position.set(b.homeX + Math.sin(clockSec * 0.4 + b.phase) * 0.45, b.homeY + hopH, b.homeZ + Math.cos(clockSec * 0.4 + b.phase) * 0.45);
            tmpEuler.set(peck, b.yaw + Math.sin(clockSec * 0.6 + b.phase) * 0.55, 0);
            tmpObj.quaternion.setFromEuler(tmpEuler);
            tmpObj.scale.setScalar(b.scale * 0.88);
          }
          tmpObj.updateMatrix();
          choughMesh.setMatrixAt(i, tmpObj.matrix);
        }
      }
      choughMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Update 8 Himalayan Griffon Vultures (daylight only)
    griffonMesh.visible = !isNightSky;
    if (!isNightSky && shouldUpload) {
      for (let i = 0; i < griffonData.length; i++) {
        const r = griffonData[i];
        const d2 = (r.cx - px) * (r.cx - px) + (r.cz - pz) * (r.cz - pz);
        if (d2 > 680 * 680) {
          tmpObj.position.set(0, -9999, 0);
          tmpObj.scale.set(0.001, 0.001, 0.001);
          tmpObj.updateMatrix();
          griffonMesh.setMatrixAt(i, tmpObj.matrix);
          continue;
        }
        const ang = r.phase + clockSec * r.speed;
        const dirSign = r.speed >= 0 ? 1 : -1;
        tmpObj.position.set(
          r.cx + Math.cos(ang) * r.radius,
          r.cy + r.alt + Math.sin(clockSec * 0.45 + r.phase) * 4.5,
          r.cz + Math.sin(ang) * r.radius
        );
        tmpEuler.set(0.04, Math.atan2(-Math.sin(ang) * dirSign, Math.cos(ang) * dirSign), -0.24 * dirSign);
        tmpObj.quaternion.setFromEuler(tmpEuler);
        tmpObj.scale.setScalar(1.0);
        tmpObj.updateMatrix();
        griffonMesh.setMatrixAt(i, tmpObj.matrix);
      }
      griffonMesh.instanceMatrix.needsUpdate = true;
    }

    // 3. Update 9 Bar-Headed Geese V-Formation (daylight high skies only)
    const activeGooseCenter = py > 7400 ? gooseCenters[1] : gooseCenters[0];
    const gDist2 = (activeGooseCenter.x - px) * (activeGooseCenter.x - px) + (activeGooseCenter.z - pz) * (activeGooseCenter.z - pz);
    const showGeese = !isNightSky && py > 6100 && gDist2 < 900 * 900;
    gooseMesh.visible = showGeese;
    if (showGeese && shouldUpload) {
      const ang = clockSec * 0.055;
      const leadX = activeGooseCenter.x + Math.cos(ang) * 210;
      const leadZ = activeGooseCenter.z + Math.sin(ang) * 210;
      const leadY = activeGooseCenter.y + 118 + Math.sin(clockSec * 0.25) * 14;
      const fx = -Math.sin(ang), fz = Math.cos(ang);
      const rx = -fz, rz = fx;
      const yaw = Math.atan2(fx, fz);
      for (let i = 0; i < 9; i++) {
        const rank = Math.ceil(i / 2);
        const side = i === 0 ? 0 : (i % 2 === 1 ? 1 : -1);
        tmpObj.position.set(
          leadX - fx * rank * 2.6 + rx * side * rank * 2.4,
          leadY + Math.sin(clockSec * 2.1 + i * 0.8) * 0.35,
          leadZ - fz * rank * 2.6 + rz * side * rank * 2.4
        );
        tmpEuler.set(0, yaw, 0);
        tmpObj.quaternion.setFromEuler(tmpEuler);
        tmpObj.scale.setScalar(1.0);
        tmpObj.updateMatrix();
        gooseMesh.setMatrixAt(i, tmpObj.matrix);
      }
      gooseMesh.instanceMatrix.needsUpdate = true;
    }

    // 4. Update 7 Himalayan Yak Caravan (CC0 PBR Yak + Tibetan Pack Gear + GPU Gait + Frosty Breath!)
    const yakDist2 = (yakPathPts[0].x - px) * (yakPathPts[0].x - px) + (yakPathPts[0].z - pz) * (yakPathPts[0].z - pz);
    const showYaks = yakDist2 < 360 * 360;
    yakTimeUniform.value = clockSec;
    yakMesh.visible = showYaks && yakMode === 'fallback';
    if (yakPbrMesh) yakPbrMesh.visible = showYaks && yakMode === 'pbr';
    if (yakGearMesh) yakGearMesh.visible = showYaks && yakMode === 'pbr';
    let yakNearestDist = Infinity;
    const yakPosCache = showYaks ? new Array(yakCount) : null;
    if (showYaks) {
      for (let i = 0; i < yakCount; i++) {
        const yk = yakStates[i];
        yk.u = (yk.u + stepDt * yk.speed) % 1;
        const p = sampleYakLoop(yk.u);
        yakPosCache[i] = p;
        const d = Math.hypot(p.x - px, p.z - pz);
        if (d < yakNearestDist) yakNearestDist = d;
        if (shouldUpload) {
          const stride = Math.sin(clockSec * 4.35 + yk.phase);
          tmpObj.position.set(p.x, p.y + (yakMode === 'pbr' ? Math.abs(stride) * 0.018 : Math.abs(stride) * 0.038), p.z);
          tmpEuler.set(p.pitch + stride * 0.018, p.yaw, p.roll + Math.cos(clockSec * 4.35 + yk.phase) * 0.024);
          tmpObj.quaternion.setFromEuler(tmpEuler);
          tmpObj.scale.setScalar(yk.scale);
          tmpObj.updateMatrix();
          if (yakMode === 'pbr' && yakPbrMesh && yakGearMesh) {
            yakPbrMesh.setMatrixAt(i, tmpObj.matrix);
            yakGearMesh.setMatrixAt(i, tmpObj.matrix);
          } else if (yakMode === 'fallback') {
            yakMesh.setMatrixAt(i, tmpObj.matrix);
          }
        }
      }
      if (shouldUpload) {
        if (yakMode === 'pbr' && yakPbrMesh && yakGearMesh) {
          yakPbrMesh.instanceMatrix.needsUpdate = true;
          yakGearMesh.instanceMatrix.needsUpdate = true;
        } else if (yakMode === 'fallback') {
          yakMesh.instanceMatrix.needsUpdate = true;
        }
      }
    }
    for (let i = 0; i < yakBreathSprites.length; i++) {
      const yb = yakBreathSprites[i];
      if (!showYaks || yakMode === 'loading' || yakNearestDist > 120) {
        yb.sprite.visible = false;
        continue;
      }
      const yp = yakPosCache[yb.yakIdx];
      const u = (yb.phase + clockSec * 0.42) % 1;
      yb.sprite.visible = true;
      yb.sprite.position.set(
        yp.x + yp.fx * (1.08 + u * 0.62),
        yp.y + 0.92 + u * 0.52,
        yp.z + yp.fz * (1.08 + u * 0.62)
      );
      const sc = 0.22 + u * 0.58;
      yb.sprite.scale.set(sc, sc, 1);
      yb.sprite.material.opacity = Math.sin(u * Math.PI) * 0.32;
    }

    // 4b. Update 6 Reactive Base Camp Himalayan Marmots (scurry + whistle when approached < 11m!)
    const showMarmots = py < 5600 && !isNightSky;
    marmotMesh.visible = showMarmots && marmotMode === 'fallback';
    if (marmotPbrMesh) marmotPbrMesh.visible = showMarmots && marmotMode === 'pbr';
    if (showMarmots && marmotMode !== 'loading' && shouldUpload) {
      const targetMarmot = marmotMode === 'pbr' ? marmotPbrMesh : marmotMesh;
      for (let i = 0; i < marmotData.length; i++) {
        const m = marmotData[i];
        const dx = m.x - px, dz = m.z - pz;
        const d2 = dx * dx + dz * dz;
        if (d2 > 180 * 180) {
          tmpObj.position.set(0, -9999, 0);
          tmpObj.scale.set(0.001, 0.001, 0.001);
          tmpObj.updateMatrix();
          targetMarmot.setMatrixAt(i, tmpObj.matrix);
          continue;
        }
        const close = !flyoverActive && d2 < 11.0 * 11.0;
        if (close && m.alertTimer <= 0) {
          m.alertTimer = 7.5;
          if (clockSec >= nextMarmotCueAt && descentMode === 'walk') {
            onAmbientCue?.('marmot', { volume: 0.62 });
            nextMarmotCueAt = clockSec + 6.5;
          }
        }
        if (m.alertTimer > 0) m.alertTimer = Math.max(0, m.alertTimer - stepDt);
        const wantHide = close ? 1.0 : (m.alertTimer > 2.5 ? 1.0 : 0.0);
        m.hiddenFrac += (wantHide - m.hiddenFrac) * Math.min(1, stepDt * 4.5 + 0.08);
        const lookBob = Math.sin(clockSec * 2.2 + m.phase) * 0.018;
        const turnHead = Math.sin(clockSec * 1.1 + m.phase) * 0.42;
        tmpObj.position.set(m.x, m.y - m.hiddenFrac * 0.42 + lookBob, m.z);
        tmpEuler.set(m.hiddenFrac * 0.45, m.yaw + turnHead, 0);
        tmpObj.quaternion.setFromEuler(tmpEuler);
        const sc = Math.max(0.01, 1.0 - m.hiddenFrac * 0.82);
        tmpObj.scale.setScalar(sc);
        tmpObj.updateMatrix();
        targetMarmot.setMatrixAt(i, tmpObj.matrix);
      }
      targetMarmot.instanceMatrix.needsUpdate = true;
    }

    // 5. Update 20 Realistic PBR Expedition Crew (Rigged Walk Cycles + Specialist Base Camp Cast)
    crewMesh.visible = crewMode === 'fallback';
    if (crewMode === 'pbr') {
      for (let i = 0; i < crewData.length; i++) {
        const entry = crewPbrEntries[i];
        if (!entry) continue;
        const c = crewData[i];
        const dx = c.anchor.x - px, dz = c.anchor.z - pz;
        const d2 = dx * dx + dz * dz;
        if (d2 > 340 * 340) {
          entry.root.visible = false;
          continue;
        }
        entry.root.visible = true;
        const isPatrolling = c.patrolM > 0 && c.speed > 0;
        if (shouldUpload || d2 < 90 * 90) {
          let cx = c.anchor.x, cy = c.anchor.y, cz = c.anchor.z, cyaw = c.anchor.yaw;
          let swayZ = 0, leanX = 0;
          if (isPatrolling) {
            const angFreq = c.speed / Math.max(4, c.patrolM);
            const osc = Math.sin(clockSec * angFreq + c.phase);
            const velCos = Math.cos(clockSec * angFreq + c.phase);
            const velSign = velCos >= 0 ? 1 : -1;
            const sNow = clamp(c.stationM + osc * c.patrolM * 0.5, 0, routeLen);
            const pt = resolvePoint(sNow, c.sideM);
            cx = pt.x; cy = pt.y; cz = pt.z;
            cyaw = velSign >= 0 ? pt.yaw : pt.yaw + Math.PI;
            leanX = 0.04;
          } else {
            cyaw = c.anchor.yaw + Math.sin(clockSec * 0.42 + c.phase) * 0.28;
            swayZ = Math.sin(clockSec * 1.45 + c.phase) * 0.012;
          }
          entry.root.position.set(cx, cy, cz);
          entry.root.rotation.set(leanX, cyaw, swayZ, 'YXZ');
        }
        if (entry.rigged && entry.handle && d2 < 145 * 145) {
          const animDt = isPatrolling ? stepDt * clamp(c.speed * entry.animScale, 0.45, 1.35) : stepDt;
          entry.handle.update(animDt, clockSec, isPatrolling && stepDt > 0);
        }
      }
    } else if (crewMode === 'fallback' && shouldUpload) {
      for (let i = 0; i < crewData.length; i++) {
        const c = crewData[i];
        const dx = c.anchor.x - px, dz = c.anchor.z - pz;
        if (dx * dx + dz * dz > 340 * 340) {
          tmpObj.position.set(0, -9999, 0);
          tmpObj.scale.set(0.001, 0.001, 0.001);
          tmpObj.updateMatrix();
          crewMesh.setMatrixAt(i, tmpObj.matrix);
          continue;
        }
        let cx = c.anchor.x, cy = c.anchor.y, cz = c.anchor.z, cyaw = c.anchor.yaw;
        let bob = 0, lean = 0;
        if (c.patrolM > 0 && c.speed > 0) {
          const osc = Math.sin(clockSec * (c.speed / Math.max(4, c.patrolM)) + c.phase);
          const velSign = Math.cos(clockSec * (c.speed / Math.max(4, c.patrolM)) + c.phase) >= 0 ? 1 : -1;
          const sNow = clamp(c.stationM + osc * c.patrolM * 0.5, 0, routeLen);
          const pt = resolvePoint(sNow, c.sideM);
          cx = pt.x; cy = pt.y; cz = pt.z;
          cyaw = velSign >= 0 ? pt.yaw : pt.yaw + Math.PI;
          bob = Math.abs(Math.sin(clockSec * 5.2 + c.phase)) * 0.055;
          lean = 0.07;
        } else {
          cyaw = c.anchor.yaw + Math.sin(clockSec * 0.45 + c.phase) * 0.35;
          bob = Math.sin(clockSec * 2.1 + c.phase) * 0.012;
        }
        tmpObj.position.set(cx, cy + bob, cz);
        tmpEuler.set(lean, cyaw, Math.sin(clockSec * 2.6 + c.phase) * 0.022);
        tmpObj.quaternion.setFromEuler(tmpEuler);
        tmpObj.scale.setScalar(1.0);
        tmpObj.updateMatrix();
        crewMesh.setMatrixAt(i, tmpObj.matrix);
      }
      crewMesh.instanceMatrix.needsUpdate = true;
    }

    // 6. Update Distant Khumbu B3 Helicopter (< 6,650m daylight only)
    const showHeli = py < 6650 && !flyoverActive && !isNightSky;
    heliGroup.visible = showHeli;
    if (showHeli) {
      const hCenter = py > 6050 ? heliCwmCenter : heliEbcCenter;
      const ang = clockSec * 0.095 + 1.1;
      const hx = hCenter.x + Math.cos(ang) * 290;
      const hz = hCenter.z + Math.sin(ang) * 210;
      const hy = hCenter.y + 115 + Math.sin(ang * 2.0) * 18;
      const vx = -Math.sin(ang) * 290;
      const vz = Math.cos(ang) * 210;
      heliGroup.position.set(hx, hy, hz);
      heliGroup.rotation.set(0.08, Math.atan2(vx, vz), -0.18, 'YXZ');
      mainRotor.rotation.y += stepDt * 34;
      heliStrobe.material.opacity = Math.sin(clockSec * 8.5) > 0.55 ? 0.92 : 0.1;
      if (clockSec >= nextHeliCueAt && descentMode === 'walk') {
        const hd = Math.hypot(hx - px, hz - pz);
        if (hd < 320) {
          onAmbientCue?.('helicopter', { volume: clamp(1 - hd / 340, 0.12, 0.48) });
          nextHeliCueAt = clockSec + 32;
        }
      }
    }

    // 7. Update Spinning Anemometers, Crisp Beacons & Tall Sunlit Juniper Incense Smoke Column
    const spinRate = (3.5 + (Number.isFinite(windMps) ? windMps : 10) * 0.55) * stepDt;
    for (let i = 0; i < animatedSpinners.length; i++) {
      animatedSpinners[i].obj.rotation.y += spinRate * animatedSpinners[i].speedMult;
    }
    for (let i = 0; i < animatedBeacons.length; i++) {
      const b = animatedBeacons[i];
      const pulse = 0.5 + 0.5 * Math.sin(clockSec * b.freq + b.phase);
      b.sprite.material.opacity = b.minAlpha + (b.maxAlpha - b.minAlpha) * pulse;
      const sc = b.baseScale * (0.88 + 0.24 * pulse);
      b.sprite.scale.set(sc, sc, 1);
    }
    for (let c = 0; c < smokeColumns.length; c++) {
      const col = smokeColumns[c];
      const d2 = (col.x - px) * (col.x - px) + (col.z - pz) * (col.z - pz);
      const vis = d2 < 460 * 460;
      for (let s = 0; s < col.puffs.length; s++) {
        const pf = col.puffs[s];
        pf.sprite.visible = vis;
        if (!vis) continue;
        const u = (pf.phase + clockSec * 0.072) % 1;
        const drift = u * u * (3.6 + (Number.isFinite(windMps) ? windMps : 8) * 0.22);
        pf.sprite.position.set(
          col.x + drift * 0.72 + Math.sin(clockSec * 0.85 + s * 1.4) * u * 1.5,
          col.y + u * col.heightM,
          col.z - drift * 0.42 + Math.cos(clockSec * 0.75 + s * 1.1) * u * 1.3
        );
        const sc = 1.6 + u * 7.4;
        pf.sprite.scale.set(sc, sc, 1);
        pf.sprite.material.opacity = Math.sin(u * Math.PI) * 0.48;
      }
    }

    // 8. Ambient Living Audio Triggers (Yak bells + Alpine Chough calls)
    if (!flyoverActive && descentMode === 'walk') {
      if (yakNearestDist < 68 && clockSec >= nextYakBellAt) {
        onAmbientCue?.('yakBell', { volume: clamp(1 - yakNearestDist / 72, 0.14, 0.62) });
        nextYakBellAt = clockSec + 5.5 + ((clockSec * 7.3) % 5.5);
      }
      if (!isNightSky && nearChough && clockSec >= nextChoughCueAt) {
        onAmbientCue?.('chough', { volume: 0.42 });
        nextChoughCueAt = clockSec + 11.5 + ((clockSec * 5.7) % 9.0);
      }
    }
    didInitMatrices = true;
  }

  function solidAt(x, z) {
    for (let i = 0; i < solidColliders.length; i++) {
      const s = solidColliders[i];
      const dx = x - s.x, dz = z - s.z;
      if (dx * dx + dz * dz < s.r * s.r) return true;
    }
    return false;
  }

  function stats() {
    return {
      choughs: choughData.length,
      griffons: griffonData.length,
      geese: 9,
      yaks: yakCount,
      yakMode,
      marmots: marmotData.length,
      marmotMode,
      crew: crewData.length,
      crewMode,
      colliders: solidColliders.length,
    };
  }

  function resnapBaseCamp() {
    for (let i = 0; i < YAK_WAYPOINTS.length; i++) {
      yakPathPts[i] = resolvePoint(YAK_WAYPOINTS[i][0], YAK_WAYPOINTS[i][1]);
    }
    for (let i = 0; i < MARMOT_SPOTS.length && i < marmotData.length; i++) {
      const pt = resolvePoint(MARMOT_SPOTS[i][0], MARMOT_SPOTS[i][1]);
      marmotData[i].x = pt.x;
      marmotData[i].y = pt.y;
      marmotData[i].z = pt.z;
    }
    for (let i = 0; i < crewData.length; i++) {
      if (crewData[i].stationM < 300) {
        crewData[i].anchor = resolvePoint(crewData[i].stationM, crewData[i].sideM);
      }
    }
    for (let i = 0; i < smokeColumns.length; i++) {
      const col = smokeColumns[i];
      if (col.y < 5500) {
        col.y = safeGround(col.x, col.z, col.y - 0.82) + 0.82;
      }
    }
    didInitMatrices = false;
  }

  function dispose() {
    disposed = true;
    for (let i = 0; i < riggedNpcHandles.length; i++) riggedNpcHandles[i].dispose();
    riggedNpcHandles.length = 0;
    scene.remove(root);
    for (let i = 0; i < ownedGeos.length; i++) ownedGeos[i].dispose();
    for (let i = 0; i < ownedMats.length; i++) ownedMats[i].dispose();
    for (let i = 0; i < ownedTex.length; i++) ownedTex[i].dispose();
  }

  return { update, solidAt, resnapBaseCamp, stats, dispose };
}
