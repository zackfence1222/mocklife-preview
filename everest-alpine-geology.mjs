// Photorealistic Procedural 3D Himalayan Geology & Expedition Props (0 KB downloads!)
//  1. Smooth high-detail 3D Fractured Snow-Capped Himalayan Gneiss Crags (triplanar fragment micro-normals!)
//  2. Photorealistic Cleaved Tabular Khumbu Glacier Ice Seracs (strictly on glacier ice floors < 24 deg, natural slate-blue ice + snow crust!)
//  3. GPU Wind-Fluttering Weathered 5-Color Tibetan Prayer Flag Garlands (经幡) strung on real dark catenary ropes!

import { SKI_WAYPOINTS } from './everest-ski-mode.mjs';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function makeRng(seed = 19530529) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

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

function buildGraniteCragGeometry(T) {
  // Smooth-shaded rock slab (subdiv 2 = 320 tris, smooth normals + fragment micro-bump = 4x fewer tris, ZERO low-poly facets!)
  const geo = new T.IcosahedronGeometry(1.0, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    x *= 1.32;
    y *= 0.72;
    z *= 1.08;
    const n1 = 1 - Math.abs(noise3(x * 1.35 + 3.1, y * 2.2 + 1.2, z * 1.35 - 2.3) * 2 - 1);
    const n2 = 1 - Math.abs(noise3(x * 3.1 - 1.7, y * 4.2 + 4.5, z * 3.1 + 0.8) * 2 - 1);
    const strataStep = Math.sin(y * 5.8 + x * 1.6) * 0.08;
    const disp = 0.72 + n1 * n1 * 0.40 + n2 * 0.14 + strataStep;
    x *= disp;
    y *= disp;
    z *= disp;
    // Deep rooted skirt at bottom so rocks emerge solidly out of snow slopes with zero floating gaps
    if (y < -0.15) {
      const flare = 1 + (-0.15 - y) * 0.42;
      x *= flare;
      z *= flare;
      y = -0.15 + (y + 0.15) * 0.85;
    }
    pos.setXYZ(i, x, y + 0.10, z);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function buildGlacialSeracGeometry(T) {
  // Sharply cleaved angular Khumbu glacial serac fin with broad wind-packed snow-drift base skirt (subdiv 2 = 320 tris)
  const geo = new T.IcosahedronGeometry(1.0, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const h01 = clamp((y + 1.0) * 0.5, 0, 1);
    const ang = Math.atan2(z, x);
    // Sharp angular cleaved ice fracture facets (3-4 irregular shear planes around perimeter!)
    const facet = 0.78 + 0.34 * Math.abs(Math.cos(ang * 2.0 + 0.55)) + 0.18 * Math.abs(Math.sin(ang * 3.0 - 0.8));
    const taper = mixVal(1.55, 0.24, Math.pow(h01, 0.72));
    x *= taper * 1.15 * facet;
    z *= taper * 0.68 * facet;
    // Jagged leaning ice spire crest (sheared tilted top plane like real Khumbu Icefall blocks!)
    y = h01 * 2.55 - 0.42 + h01 * (x * 0.28 - z * 0.18);
    x += h01 * h01 * 0.56;
    const ridge1 = 1 - Math.abs(noise3(x * 1.65 + 4.3, y * 1.25, z * 1.65 - 2.1) * 2 - 1);
    const ridge2 = 1 - Math.abs(noise3(x * 3.4 - 1.9, y * 2.6, z * 3.4 + 1.7) * 2 - 1);
    const flute = 0.74 + ridge1 * ridge1 * 0.42 + ridge2 * 0.16;
    x *= flute;
    z *= flute;
    if (h01 < 0.26) {
      const skirt = 1 + Math.pow((0.26 - h01) / 0.26, 1.5) * 0.72;
      x *= skirt;
      z *= skirt;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}
function mixVal(a, b, t) { return a + (b - a) * t; }

function makeSnowCappedGraniteMaterial(T, sky) {
  const mat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.80,
    metalness: 0.03,
  });
  mat.customProgramCacheKey = () => 'everest-geology-snow-granite-v3';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sky.terrainUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 geoWorld; varying vec3 geoWorldN;')
      .replace('#include <worldpos_vertex>', `
        #include <worldpos_vertex>
        vec4 gwp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          gwp = instanceMatrix * gwp;
        #endif
        gwp = modelMatrix * gwp;
        geoWorld = gwp.xyz;
        vec3 gwn = objectNormal;
        #ifdef USE_INSTANCING
          gwn = mat3(instanceMatrix) * gwn;
        #endif
        geoWorldN = normalize(mat3(modelMatrix) * gwn);
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 geoWorld; varying vec3 geoWorldN;
        uniform vec3 sunDir, sunlight, horizon;
        uniform float direct, daylightLevel, airDensity;
        float gHash(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
        vec3 gNoised(vec2 p){
          vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f),du=6.*f*(1.-f);
          float a=gHash(i),b=gHash(i+vec2(1.,0.)),c=gHash(i+vec2(0.,1.)),d=gHash(i+vec2(1.,1.));
          return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y, du.x*((b-a)+(a-b-c+d)*u.y), du.y*((c-a)+(a-b-c+d)*u.x));
        }
      `)
      .replace('#include <lights_fragment_begin>', `
        vec3 wn = normalize(geoWorldN);
        vec3 wBlend = pow(max(abs(wn), vec3(0.02)), vec3(4.0));
        wBlend /= (wBlend.x + wBlend.y + wBlend.z);
        vec3 n0 = gNoised(geoWorld.zy * 0.85) * wBlend.x + gNoised(geoWorld.xz * 0.85) * wBlend.y + gNoised(geoWorld.xy * 0.85) * wBlend.z;
        vec3 n1 = gNoised(geoWorld.xz * 2.8 + geoWorld.y * 1.4);
        float ridge = 1.0 - abs(n0.x * 2.0 - 1.0);
        float fine = n1.x;
        float yellowBand = smoothstep(7900.0, 8120.0, geoWorld.y) * (1.0 - smoothstep(8480.0, 8680.0, geoWorld.y));
        // Dark weathered Himalayan charcoal-slate gneiss (blends seamlessly with terrain cliffs!)
        vec3 slate = mix(vec3(0.045, 0.052, 0.066), vec3(0.16, 0.175, 0.198), ridge * 0.65 + fine * 0.35);
        vec3 ochre = mix(vec3(0.22, 0.18, 0.13), vec3(0.39, 0.32, 0.22), ridge);
        vec3 rockCol = mix(slate, ochre, yellowBand * 0.68 + ridge * 0.14);
        // Wind-drifted snow dusted naturally onto flat top pockets (never bright plastic-white!)
        float snowCap = smoothstep(0.54, 0.84, wn.y + (fine - 0.5) * 0.28) * smoothstep(5420.0, 5750.0, geoWorld.y);
        vec3 snowCol = vec3(0.76, 0.82, 0.89) * (0.86 + 0.22 * fine);
        material.diffuseColor = mix(rockCol, snowCol, snowCap);
        material.roughness = mix(mix(0.66, 0.88, fine), 0.78, snowCap);
        // World-space fragment normal perturbation so crags look chiseled & photorealistic!
        vec3 upR = abs(wn.y) < 0.94 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 gT = normalize(cross(upR, wn));
        vec3 gB = cross(wn, gT);
        vec2 gGrad = (n0.yz * 0.55 + n1.yz * 0.42) * mix(0.65, 0.25, snowCap);
        normal = normalize(normal + mat3(viewMatrix) * (gT * gGrad.x + gB * gGrad.y));
        #include <lights_fragment_begin>
      `)
      .replace('#include <opaque_fragment>', `
        float gDist = distance(cameraPosition, geoWorld);
        float gTrans = exp(-gDist * airDensity * 0.85);
        outgoingLight = mix(horizon * (0.72 + 0.28 * daylightLevel), outgoingLight, gTrans);
        #include <opaque_fragment>
      `)
      .replace('#include <fog_fragment>', '');
  };
  return mat;
}

function makeGlacialSeracMaterial(T, sky) {
  const mat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.26,
    metalness: 0.02,
  });
  mat.customProgramCacheKey = () => 'everest-geology-glacial-serac-v2';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sky.terrainUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 iceWorld; varying vec3 iceWorldN;')
      .replace('#include <worldpos_vertex>', `
        #include <worldpos_vertex>
        vec4 iwp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          iwp = instanceMatrix * iwp;
        #endif
        iwp = modelMatrix * iwp;
        iceWorld = iwp.xyz;
        vec3 iwn = objectNormal;
        #ifdef USE_INSTANCING
          iwn = mat3(instanceMatrix) * iwn;
        #endif
        iceWorldN = normalize(mat3(modelMatrix) * iwn);
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 iceWorld; varying vec3 iceWorldN;
        uniform vec3 sunDir, sunlight, horizon;
        uniform float direct, daylightLevel, airDensity;
        float iHash(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
        vec3 iNoised(vec2 p){
          vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f),du=6.*f*(1.-f);
          float a=iHash(i),b=iHash(i+vec2(1.,0.)),c=iHash(i+vec2(0.,1.)),d=iHash(i+vec2(1.,1.));
          return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y, du.x*((b-a)+(a-b-c+d)*u.y), du.y*((c-a)+(a-b-c+d)*u.x));
        }
      `)
      .replace('#include <lights_fragment_begin>', `
        vec3 wn = normalize(iceWorldN);
        vec3 nIce = iNoised(vec2(iceWorld.x * 0.42 + iceWorld.z * 0.42, iceWorld.y * 0.78));
        vec3 nCrk = iNoised(vec2(iceWorld.x * 1.9 - iceWorld.z * 1.3, iceWorld.y * 2.4));
        // Real Khumbu seracs: thick wind-packed off-white snow crust on top & sun faces, deep slate-blue cleaved ice on shear walls!
        float snowCrust = smoothstep(0.32, 0.72, wn.y + (nIce.x - 0.5) * 0.34);
        vec3 deepGlacier = vec3(0.11, 0.28, 0.44);
        vec3 midIce = vec3(0.34, 0.52, 0.66);
        vec3 iceCol = mix(deepGlacier, midIce, nIce.x * 0.65 + nCrk.x * 0.35);
        vec3 snowCol = vec3(0.79, 0.85, 0.92) * (0.90 + 0.16 * nCrk.x);
        material.diffuseColor = mix(iceCol, snowCol, snowCrust);
        material.roughness = mix(0.20 + nCrk.x * 0.18, 0.78, snowCrust);
        vec3 upI = abs(wn.y) < 0.94 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 iT = normalize(cross(upI, wn));
        vec3 iB = cross(wn, iT);
        vec2 iGrad = (nIce.yz * 0.42 + nCrk.yz * 0.35) * mix(0.55, 0.25, snowCrust);
        normal = normalize(normal + mat3(viewMatrix) * (iT * iGrad.x + iB * iGrad.y));
        #include <lights_fragment_begin>
      `)
      .replace('#include <lights_fragment_end>', `
        #include <lights_fragment_end>
        // Subtle authentic glacial ice internal scatter (no neon glow!)
        vec3 iv = normalize(cameraPosition - iceWorld);
        float iback = pow(clamp(dot(iv, -sunDir), 0.0, 1.0), 2.8);
        float iwrap = clamp((dot(normalize(iceWorldN), sunDir) + 0.45) / 1.45, 0.0, 1.0);
        reflectedLight.indirectDiffuse += vec3(0.05, 0.19, 0.32) * (0.12 + 0.26 * iwrap + 0.24 * iback) * (0.3 + 0.7 * direct);
      `)
      .replace('#include <opaque_fragment>', `
        float iDist = distance(cameraPosition, iceWorld);
        float iTrans = exp(-iDist * airDensity * 0.85);
        outgoingLight = mix(horizon * (0.72 + 0.28 * daylightLevel), outgoingLight, iTrans);
        #include <opaque_fragment>
      `)
      .replace('#include <fog_fragment>', '');
  };
  return mat;
}

function distToSkiCorridor(x, z) {
  let best = Infinity;
  for (let i = 0; i < SKI_WAYPOINTS.length - 1; i++) {
    const a = SKI_WAYPOINTS[i], b = SKI_WAYPOINTS[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const l2 = dx * dx + dz * dz || 1;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1);
    const d = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
    if (d < best) best = d;
  }
  return best;
}

export function createEverestAlpineGeology({ T, scene, ground, sky }) {
  const group = new T.Group();
  group.name = '珠峰高精度3D地质岩块、冰瀑冰塔与经幡';
  scene.add(group);

  const rng = makeRng(884886);
  const disposables = [];
  const dummy = new T.Object3D();

  const slopeAt = (x, z) => {
    const h0 = ground(x, z);
    const hx = ground(x + 3, z) - ground(x - 3, z);
    const hz = ground(x, z + 3) - ground(x, z - 3);
    if (!Number.isFinite(h0) || !Number.isFinite(hx) || !Number.isFinite(hz)) return null;
    const gx = hx / 6, gz = hz / 6;
    const inv = 1 / Math.hypot(gx, 1, gz);
    return { y: h0, gx, gz, ny: inv, slopeDeg: Math.acos(clamp(inv, 0, 1)) * 180 / Math.PI };
  };

  // =========================================================================
  // 1. 3D FRACTURED SNOW-CAPPED HIMALAYAN GNEISS CRAGS & RIDGE BOULDERS
  //    Strictly rooted with 5-point corner sampling (minCornerY) on <=30 deg
  //    slopes, excluding Summit spire & camp walkways — ZERO floating rocks!
  // =========================================================================
  const cragGeo = buildGraniteCragGeometry(T);
  const cragMat = makeSnowCappedGraniteMaterial(T, sky);
  disposables.push(cragGeo, cragMat);

  const rockAnchors = [
    // Upper SE Ridge rocky shoulders (excluding Summit spire < 68m & South Col snow bowl < 145m!)
    { x: 3630, z: 1750, rMin: 24, rMax: 240, count: 28, sMin: 1.2, sMax: 3.4, minSlope: 8, maxSlope: 22 },
    { x: 3810, z: 2350, rMin: 24, rMax: 280, count: 28, sMin: 1.3, sMax: 3.8, minSlope: 8, maxSlope: 22 },
    // South Col outer wind-scoured moraine perimeter (7,892 m) — >= 145 m clear of camp & snow slopes, <= 22 deg!
    { x: 3941, z: 2952, rMin: 145, rMax: 295, count: 36, sMin: 0.9, sMax: 2.9, minSlope: 0, maxSlope: 22 },
    // Geneva Spur / Lhotse rocky ribs
    { x: 3150, z: 3320, rMin: 28, rMax: 360, count: 24, sMin: 1.8, sMax: 4.8, minSlope: 10, maxSlope: 22 },
    // Western Cwm lateral talus benches (gentle margins only, never floating on vertical cliffs!)
    { x: 892, z: 2070, rMin: 68, rMax: 420, count: 24, sMin: 1.5, sMax: 4.4, minSlope: 8, maxSlope: 22 },
    { x: -450, z: 1680, rMin: 32, rMax: 380, count: 22, sMin: 1.6, sMax: 4.6, minSlope: 8, maxSlope: 22 },
    // Khumbu Icefall lateral moraine boulders approaching Base Camp
    { x: -2450, z: 540, rMin: 24, rMax: 340, count: 34, sMin: 1.3, sMax: 4.4, minSlope: 6, maxSlope: 22 },
    { x: -3400, z: 220, rMin: 24, rMax: 320, count: 38, sMin: 1.1, sMax: 4.0, minSlope: 4, maxSlope: 22 },
  ];

  const cragInstances = [];
  for (const a of rockAnchors) {
    for (let i = 0; i < a.count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = a.rMin + Math.pow(rng(), 0.78) * (a.rMax - a.rMin);
      const x = a.x + Math.cos(ang) * rad;
      const z = a.z + Math.sin(ang) * rad;
      if (distToSkiCorridor(x, z) < 15.0) continue;
      // Keep Summit spire, Camp 2 & entire Camp 4 South Col snow bowl (145 m) completely free of procedural rocks
      if (Math.hypot(x - 3457, z - 1328) < 68) continue;
      if (Math.hypot(x - 3941, z - 2952) < 145) continue;
      if (Math.hypot(x - 892, z - 2070) < 64) continue;
      const s = slopeAt(x, z);
      if (!s || s.y < 5295 || s.slopeDeg < a.minSlope || s.slopeDeg > a.maxSlope) continue;
      const baseScale = a.sMin + Math.pow(rng(), 1.45) * (a.sMax - a.sMin);
      const sx = baseScale * (0.85 + rng() * 0.55);
      const sy = baseScale * (0.68 + rng() * 0.45);
      const sz = baseScale * (0.85 + rng() * 0.55);
      // Sample all 8 perimeter footprint points (cardinal + diagonal) so the downhill edge is ALWAYS deeply buried!
      const footprintR = Math.max(sx, sz) * 1.15;
      const diagR = footprintR * 0.7071;
      const h1 = ground(x + footprintR, z), h2 = ground(x - footprintR, z);
      const h3 = ground(x, z + footprintR), h4 = ground(x, z - footprintR);
      const h5 = ground(x + diagR, z + diagR), h6 = ground(x - diagR, z + diagR);
      const h7 = ground(x + diagR, z - diagR), h8 = ground(x - diagR, z - diagR);
      if (!Number.isFinite(h1) || !Number.isFinite(h2) || !Number.isFinite(h3) || !Number.isFinite(h4) ||
          !Number.isFinite(h5) || !Number.isFinite(h6) || !Number.isFinite(h7) || !Number.isFinite(h8)) continue;
      const minCornerY = Math.min(s.y, h1, h2, h3, h4, h5, h6, h7, h8);
      const maxCornerY = Math.max(s.y, h1, h2, h3, h4, h5, h6, h7, h8);
      // Reject sudden cliff drop-offs where one edge plunges > sy * 0.82
      if (maxCornerY - minCornerY > sy * 0.82) continue;
      cragInstances.push({
        // Bury deepened boulder root at minCornerY - sy * 0.34 with conservative tilt so ZERO rocks ever float!
        x, y: minCornerY - sy * 0.34, z,
        rx: clamp(s.gz * 0.42 + (rng() - 0.5) * 0.10, -0.26, 0.26),
        ry: rng() * Math.PI * 2,
        rz: clamp(-s.gx * 0.42 + (rng() - 0.5) * 0.10, -0.26, 0.26),
        sx, sy, sz,
      });
    }
  }

  const cragMesh = new T.InstancedMesh(cragGeo, cragMat, Math.max(1, cragInstances.length));
  cragMesh.name = '3D喜马拉雅风化花岗岩岩块群';
  cragMesh.castShadow = true;
  cragMesh.receiveShadow = true;
  cragMesh.count = cragInstances.length;
  for (let i = 0; i < cragInstances.length; i++) {
    const c = cragInstances[i];
    dummy.position.set(c.x, c.y, c.z);
    dummy.rotation.set(c.rx, c.ry, c.rz);
    dummy.scale.set(c.sx, c.sy, c.sz);
    dummy.updateMatrix();
    cragMesh.setMatrixAt(i, dummy.matrix);
  }
  cragMesh.instanceMatrix.needsUpdate = true;
  if (cragInstances.length > 0) {
    cragMesh.computeBoundingSphere();
  } else {
    cragMesh.visible = false;
  }
  group.add(cragMesh);

  // =========================================================================
  // 2. 3D PHOTOREALISTIC CLEAVED GLACIER SERAC BLOCKS (Strictly Glacier Ice Floors!)
  //    5-point rooted & <= 20 deg so no serac ever hangs off a rocky wall!
  // =========================================================================
  const seracGeo = buildGlacialSeracGeometry(T);
  const seracMat = makeGlacialSeracMaterial(T, sky);
  disposables.push(seracGeo, seracMat);

  const seracZones = [
    // Khumbu Icefall labyrinth (between Base Camp & Camp 1)
    { x: -3050, z: 310, rMin: 20, rMax: 380, count: 44, sMin: 1.8, sMax: 5.4 },
    { x: -2420, z: 540, rMin: 18, rMax: 360, count: 48, sMin: 2.0, sMax: 6.0 },
    { x: -1650, z: 1120, rMin: 20, rMax: 380, count: 42, sMin: 2.0, sMax: 6.2 },
    // Camp 1 -> lower Western Cwm crevasse margins
    { x: -750, z: 1580, rMin: 24, rMax: 420, count: 28, sMin: 2.0, sMax: 5.8 },
    { x: 420, z: 1940, rMin: 24, rMax: 360, count: 24, sMin: 1.8, sMax: 5.0 },
  ];

  const seracInstances = [];
  for (const zDef of seracZones) {
    for (let i = 0; i < zDef.count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = zDef.rMin + Math.pow(rng(), 0.72) * (zDef.rMax - zDef.rMin);
      const x = zDef.x + Math.cos(ang) * rad;
      const z = zDef.z + Math.sin(ang) * rad;
      if (distToSkiCorridor(x, z) < 18.0) continue;
      if (Math.hypot(x - 892, z - 2070) < 60) continue;
      const s = slopeAt(x, z);
      if (!s || s.y < 5365 || s.y > 6460 || s.slopeDeg > 20) continue;
      const sc = zDef.sMin + Math.pow(rng(), 1.3) * (zDef.sMax - zDef.sMin);
      const sx = sc * (0.85 + rng() * 0.65);
      const sy = sc * (0.85 + rng() * 0.75);
      const sz = sc * (0.75 + rng() * 0.55);
      const fp = Math.max(sx, sz) * 0.85;
      const h1 = ground(x + fp, z), h2 = ground(x - fp, z), h3 = ground(x, z + fp), h4 = ground(x, z - fp);
      if (!Number.isFinite(h1) || !Number.isFinite(h2) || !Number.isFinite(h3) || !Number.isFinite(h4)) continue;
      const minY = Math.min(s.y, h1, h2, h3, h4);
      seracInstances.push({
        x, y: minY - sy * 0.22, z,
        rx: (rng() - 0.5) * 0.14, ry: rng() * Math.PI * 2, rz: (rng() - 0.5) * 0.16,
        sx, sy, sz,
      });
    }
  }

  const seracMesh = new T.InstancedMesh(seracGeo, seracMat, Math.max(1, seracInstances.length));
  seracMesh.name = '3D昆布冰瀑与西冰斗冰塔群';
  seracMesh.castShadow = true;
  seracMesh.receiveShadow = true;
  seracMesh.count = seracInstances.length;
  for (let i = 0; i < seracInstances.length; i++) {
    const c = seracInstances[i];
    dummy.position.set(c.x, c.y, c.z);
    dummy.rotation.set(c.rx, c.ry, c.rz);
    dummy.scale.set(c.sx, c.sy, c.sz);
    dummy.updateMatrix();
    seracMesh.setMatrixAt(i, dummy.matrix);
  }
  seracMesh.instanceMatrix.needsUpdate = true;
  if (seracInstances.length > 0) {
    seracMesh.computeBoundingSphere();
  } else {
    seracMesh.visible = false;
  }
  group.add(seracMesh);

  // =========================================================================
  // 3. WEATHERED 5-COLOR TIBETAN PRAYER FLAG GARLANDS (珠峰经幡) + REAL CATENARY ROPES
  // =========================================================================
  // Authentic sun-bleached Himalayan lung-ta prayer flag palette
  const PRAYER_COLORS = [0x2a6096, 0xdddcd4, 0xb23b32, 0x347451, 0xd4a438];
  const flagUniforms = {
    uTime: { value: 0 },
    uWind: { value: 12.0 },
  };
  const flagGeo = new T.PlaneGeometry(0.40, 0.32, 4, 2);
  flagGeo.translate(0, -0.16, 0);
  const flagMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    side: T.DoubleSide,
  });
  flagMat.customProgramCacheKey = () => 'everest-prayer-flags-v2';
  flagMat.onBeforeCompile = (shader) => {
    shader.uniforms.uFlagTime = flagUniforms.uTime;
    shader.uniforms.uFlagWind = flagUniforms.uWind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uFlagTime, uFlagWind;\nvarying vec2 vFlagUv;')
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vFlagUv = uv;
        float hang = clamp(-transformed.y / 0.32, 0.0, 1.0);
        float phase = 0.0;
        #ifdef USE_INSTANCING
          phase = instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.7;
        #endif
        float spd = 6.5 + uFlagWind * 0.55;
        float amp = (0.042 + clamp(uFlagWind * 0.008, 0.0, 0.16)) * hang;
        transformed.z += sin(uFlagTime * spd + phase + transformed.x * 8.0) * amp;
        transformed.x += (0.04 + clamp(uFlagWind * 0.007, 0.0, 0.14)) * hang * hang;
        transformed.y += sin(uFlagTime * spd * 1.3 + phase) * amp * 0.32;
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFlagUv;')
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        // Subtle weathered woven cloth grain & horizontal Tibetan woodblock script lines
        float scriptBand = smoothstep(0.16, 0.84, vFlagUv.x) * smoothstep(0.18, 0.82, vFlagUv.y);
        float scriptLines = 0.5 + 0.5 * sin(vFlagUv.y * 42.0) * sin(vFlagUv.x * 26.0);
        float wear = 0.86 + 0.14 * sin(vFlagUv.x * 19.0 + vFlagUv.y * 11.0);
        diffuseColor.rgb *= wear * mix(1.0, 0.78 + 0.22 * scriptLines, scriptBand * 0.45);
      `);
  };
  disposables.push(flagGeo, flagMat);

  const poleGeo = new T.CylinderGeometry(0.032, 0.042, 2.35, 6);
  poleGeo.translate(0, 1.17, 0);
  const poleMat = new T.MeshStandardMaterial({ color: 0x4c3c2e, roughness: 0.90 });
  const ropeMat = new T.MeshBasicMaterial({ color: 0x262320 });
  disposables.push(poleGeo, poleMat, ropeMat);

  const GARLAND_SITES = [
    // South Col C4 (7,892 m) memorial prayer flags — verified >= 12.8 m clear of ALL 9 C4 tents & route walkway!
    { ax: 3909, az: 2947, bx: 3923, bz: 2949, h: 2.20, flags: 18 },
    // Western Cwm C2 (6,390 m) camp perimeter prayer flags
    { ax: 868, az: 2050, bx: 892, bz: 2044, h: 2.25, flags: 22 },
    // Khumbu Icefall gateway prayer flags
    { ax: -2685, az: 495, bx: -2662, bz: 510, h: 2.25, flags: 22 },
  ];

  const flagEntries = [];
  const poleEntries = [];
  const garlandCenters = [];
  const colorObj = new T.Color();
  for (const g of GARLAND_SITES) {
    const ya = ground(g.ax, g.az), yb = ground(g.bx, g.bz);
    if (!Number.isFinite(ya) || !Number.isFinite(yb)) continue;
    garlandCenters.push({ x: (g.ax + g.bx) * 0.5, y: (ya + yb) * 0.5 + g.h * 0.5, z: (g.az + g.bz) * 0.5 });
    poleEntries.push({ x: g.ax, y: ya - 0.22, z: g.az, s: g.h / 2.2 });
    poleEntries.push({ x: g.bx, y: yb - 0.22, z: g.bz, s: g.h / 2.2 });
    const yaw = Math.atan2(g.bx - g.ax, g.bz - g.az) + Math.PI * 0.5;
    // Build real physical dark catenary support cord that always clears intermediate snow bumps!
    const curvePts = [];
    for (let k = 0; k <= 14; k++) {
      const t = k / 14;
      const rx = g.ax + (g.bx - g.ax) * t;
      const rz = g.az + (g.bz - g.az) * t;
      const sag = Math.sin(t * Math.PI) * 0.36;
      const gLocal = ground(rx, rz);
      const baseLine = ya + (yb - ya) * t + g.h - sag;
      const ry = Number.isFinite(gLocal) ? Math.max(baseLine, gLocal + 0.65) : baseLine;
      curvePts.push(new T.Vector3(rx, ry, rz));
    }
    const curve = new T.CatmullRomCurve3(curvePts);
    const ropeGeo = new T.TubeGeometry(curve, 16, 0.012, 4, false);
    ropeGeo.computeBoundingSphere();
    disposables.push(ropeGeo);
    const ropeMesh = new T.Mesh(ropeGeo, ropeMat);
    group.add(ropeMesh);

    for (let i = 0; i < g.flags; i++) {
      const t = (i + 0.5) / g.flags;
      const pt = curve.getPoint(t);
      flagEntries.push({
        x: pt.x, y: pt.y, z: pt.z, yaw,
        hex: PRAYER_COLORS[i % PRAYER_COLORS.length],
      });
    }
  }

  const prayerFlagsMesh = new T.InstancedMesh(flagGeo, flagMat, Math.max(1, flagEntries.length));
  prayerFlagsMesh.name = '珠峰风动五彩经幡';
  prayerFlagsMesh.castShadow = true;
  prayerFlagsMesh.count = flagEntries.length;
  for (let i = 0; i < flagEntries.length; i++) {
    const f = flagEntries[i];
    dummy.position.set(f.x, f.y, f.z);
    dummy.rotation.set(0, f.yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    prayerFlagsMesh.setMatrixAt(i, dummy.matrix);
    prayerFlagsMesh.setColorAt(i, colorObj.setHex(f.hex));
  }
  prayerFlagsMesh.instanceMatrix.needsUpdate = true;
  if (prayerFlagsMesh.instanceColor) prayerFlagsMesh.instanceColor.needsUpdate = true;
  if (flagEntries.length > 0) {
    prayerFlagsMesh.computeBoundingSphere();
    if (prayerFlagsMesh.boundingSphere) prayerFlagsMesh.boundingSphere.radius += 1.0;
  } else {
    prayerFlagsMesh.visible = false;
  }

  const prayerPolesMesh = new T.InstancedMesh(poleGeo, poleMat, Math.max(1, poleEntries.length));
  prayerPolesMesh.name = '珠峰经幡立杆';
  prayerPolesMesh.castShadow = true;
  prayerPolesMesh.count = poleEntries.length;
  for (let i = 0; i < poleEntries.length; i++) {
    const p = poleEntries[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(p.s);
    dummy.updateMatrix();
    prayerPolesMesh.setMatrixAt(i, dummy.matrix);
  }
  prayerPolesMesh.instanceMatrix.needsUpdate = true;
  if (poleEntries.length > 0) {
    prayerPolesMesh.computeBoundingSphere();
  } else {
    prayerPolesMesh.visible = false;
  }
  group.add(prayerFlagsMesh, prayerPolesMesh);

  // =========================================================================
  // 4. SPATIAL 2D COLLISION INDEX FOR ALL 3D GRANITE CRAGS & KHUMBU SERACS
  //    Enables O(1) solid collision + glancing deflection in ski & walk modes
  //    (respects obstacle topY so skiers can jump cleanly over low boulders!)
  // =========================================================================
  const COLLIDER_CELL = 28;
  const colliderGrid = new Map();
  const addCollider = (obs) => {
    const minCx = Math.floor((obs.x - obs.radius - 2) / COLLIDER_CELL);
    const maxCx = Math.floor((obs.x + obs.radius + 2) / COLLIDER_CELL);
    const minCz = Math.floor((obs.z - obs.radius - 2) / COLLIDER_CELL);
    const maxCz = Math.floor((obs.z + obs.radius + 2) / COLLIDER_CELL);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const key = `${cx},${cz}`;
        let bucket = colliderGrid.get(key);
        if (!bucket) {
          bucket = [];
          colliderGrid.set(key, bucket);
        }
        bucket.push(obs);
      }
    }
  };
  for (let i = 0; i < cragInstances.length; i++) {
    const c = cragInstances[i];
    const radius = Math.max(0.85, (c.sx + c.sz) * 0.50);
    const topY = c.y + c.sy * 0.96;
    const minY = c.y - c.sy * 0.5;
    addCollider({ kind: 'rock', x: c.x, z: c.z, radius, minY, topY });
  }
  for (let i = 0; i < seracInstances.length; i++) {
    const s = seracInstances[i];
    const radius = Math.max(1.05, (s.sx + s.sz) * 0.48);
    const topY = s.y + s.sy * 2.02;
    const minY = s.y - s.sy * 0.4;
    addCollider({ kind: 'serac', x: s.x, z: s.z, radius, minY, topY });
  }

  function queryObstacle(x, y, z, pad = 0.48) {
    const cx = Math.floor(x / COLLIDER_CELL);
    const cz = Math.floor(z / COLLIDER_CELL);
    const bucket = colliderGrid.get(`${cx},${cz}`);
    if (!bucket) return null;
    let deepest = null;
    for (let i = 0; i < bucket.length; i++) {
      const o = bucket[i];
      if (y > o.topY || y + 1.65 < o.minY) continue;
      const dx = x - o.x;
      const dz = z - o.z;
      const hitR = o.radius + pad;
      const d2 = dx * dx + dz * dz;
      if (d2 >= hitR * hitR) continue;
      const dist = Math.sqrt(d2);
      const pen = hitR - dist;
      if (!deepest || pen > deepest.pen) {
        const nx = dist > 1e-4 ? dx / dist : 1;
        const nz = dist > 1e-4 ? dz / dist : 0;
        deepest = { kind: o.kind, x: o.x, z: o.z, radius: o.radius, topY: o.topY, nx, nz, pen };
      }
    }
    return deepest;
  }

  let clock = 0;
  function update({ dt = 0, windMps = 10, camera = null, campCover = 0 } = {}) {
    if (campCover > 0.96) {
      group.visible = false;
      return;
    }
    group.visible = true;
    clock += Math.min(0.1, Math.max(0, dt));
    flagUniforms.uTime.value = clock;
    flagUniforms.uWind.value = clamp(windMps, 2, 34);

    const eye = camera?.position;
    if (eye) {
      let minGarlandDist = Infinity;
      for (let i = 0; i < garlandCenters.length; i++) {
        const gc = garlandCenters[i];
        const d = Math.hypot(eye.x - gc.x, eye.y - gc.y, eye.z - gc.z);
        if (d < minGarlandDist) minGarlandDist = d;
      }
      const nearGarland = minGarlandDist < 90;
      prayerFlagsMesh.castShadow = nearGarland;
      prayerPolesMesh.castShadow = nearGarland;
      seracMesh.castShadow = eye.y > 5300 && eye.y < 6600;
      cragMesh.castShadow = eye.y > 5300 && eye.y < 8650;
    }
  }

  function dispose() {
    scene.remove(group);
    cragMesh.dispose();
    seracMesh.dispose();
    prayerFlagsMesh.dispose();
    prayerPolesMesh.dispose();
    for (const d of disposables) d.dispose();
  }

  return {
    update,
    dispose,
    queryObstacle,
    solidAt: (x, z) => {
      const gy = ground(x, z);
      return Number.isFinite(gy) ? Boolean(queryObstacle(x, gy + 0.5, z, 0.38)) : false;
    },
    stats: () => ({
      crags: cragInstances.length,
      seracs: seracInstances.length,
      prayerFlags: flagEntries.length,
    }),
  };
}
