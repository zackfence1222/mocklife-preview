// Photorealistic 3D Alpine Touring Skis, Carbon Poles, and 18-Cell Pillowed Ram-Air Paraglider
// Built for the 1:1 metric South Col Everest scene; shares the host Three.js r180 instance.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function makeSkiTopsheetTexture(T) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1024;
  const ctx = c.getContext('2d');

  // Deep matte slate-navy alpine carbon base
  const bg = ctx.createLinearGradient(0, 0, 0, 1024);
  bg.addColorStop(0, '#16202a');
  bg.addColorStop(0.28, '#1d2a36');
  bg.addColorStop(0.68, '#141c24');
  bg.addColorStop(1, '#0e141a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 1024);

  // Subtle diagonal carbon weave
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 2;
  for (let y = -256; y < 1280; y += 10) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y + 256);
    ctx.stroke();
  }

  // Expedition vermilion-orange chevron graphics on tip & tail
  ctx.fillStyle = '#c84b2a';
  ctx.beginPath();
  ctx.moveTo(22, 130);
  ctx.lineTo(234, 80);
  ctx.lineTo(234, 215);
  ctx.lineTo(22, 275);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#e7e2d5';
  ctx.beginPath();
  ctx.moveTo(22, 286);
  ctx.lineTo(234, 228);
  ctx.lineTo(234, 252);
  ctx.lineTo(22, 310);
  ctx.closePath();
  ctx.fill();

  // Warm sand-gold alpine pinstripe along waist
  ctx.fillStyle = '#d4bc8c';
  ctx.fillRect(118, 320, 20, 420);
  ctx.fillStyle = '#c84b2a';
  ctx.fillRect(22, 820, 212, 48);

  // Subtle brushed steel edge border on left & right rails
  ctx.fillStyle = '#9aa6af';
  ctx.fillRect(0, 0, 10, 1024);
  ctx.fillRect(246, 0, 10, 1024);

  // Crisp subtle expedition marking
  ctx.save();
  ctx.translate(128, 530);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = 'rgba(244, 241, 232, 0.85)';
  ctx.font = '600 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KHUMBU 8848 · CARBON', 0, 9);
  ctx.restore();

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeSkiGeometry(T) {
  // Lofted 1.78m alpine freeride touring ski with rockered curved tip & slight twin tail
  const lengthSegs = 28;
  const positions = [];
  const uvs = [];
  const indices = [];

  const profileAt = (u) => {
    // u=0 tail (-0.82m), u=1 tip (+0.96m)
    const z = -0.82 + u * 1.78;
    // Sidecut: wider tip (0.128m), narrower waist (0.092m), medium tail (0.110m)
    const tipTaper = u > 0.88 ? Math.cos(((u - 0.88) / 0.12) * Math.PI * 0.48) : 1;
    const tailTaper = u < 0.06 ? Math.cos(((0.06 - u) / 0.06) * Math.PI * 0.44) : 1;
    const baseHalfW = (0.046 + 0.017 * Math.pow(Math.abs(u - 0.46) * 1.9, 1.85)) * Math.max(0.18, tipTaper * tailTaper);
    // Rocker + subtle camber
    const tipRocker = u > 0.78 ? Math.pow((u - 0.78) / 0.22, 2.15) * 0.125 : 0;
    const tailRocker = u < 0.12 ? Math.pow((0.12 - u) / 0.12, 2.0) * 0.032 : 0;
    const camber = Math.sin(clamp((u - 0.12) / 0.66, 0, 1) * Math.PI) * 0.008;
    const yBottom = tipRocker + tailRocker + camber;
    const thick = (0.014 - 0.008 * Math.pow(Math.abs(u - 0.46) * 1.85, 1.4)) * (0.5 + 0.5 * Math.min(tipTaper, tailTaper));
    return { z, halfW: baseHalfW, yBottom, yTop: yBottom + Math.max(0.004, thick) };
  };

  // Cross-section ring: 6 vertices per slice (top-left, top-mid, top-right, bot-right, bot-mid, bot-left)
  const ringCount = 6;
  for (let i = 0; i <= lengthSegs; i++) {
    const u = i / lengthSegs;
    const { z, halfW, yBottom, yTop } = profileAt(u);
    const bevel = halfW * 0.86;
    const ring = [
      [-bevel, yTop, z, 0.08, u],
      [0, yTop + 0.003, z, 0.5, u],
      [bevel, yTop, z, 0.92, u],
      [halfW, yBottom, z, 1.0, u],
      [0, yBottom, z, 0.5, u],
      [-halfW, yBottom, z, 0.0, u],
    ];
    for (const [x, y, zz, uu, vv] of ring) {
      positions.push(x, y, zz);
      uvs.push(uu, vv);
    }
  }
  for (let i = 0; i < lengthSegs; i++) {
    const a0 = i * ringCount;
    const b0 = (i + 1) * ringCount;
    for (let k = 0; k < ringCount; k++) {
      const k1 = (k + 1) % ringCount;
      indices.push(a0 + k, b0 + k, a0 + k1, a0 + k1, b0 + k, b0 + k1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeCanopyTexture(T) {
  // 1024x512 ripstop nylon canopy texture: U = span (-1..+1), V = chord (0=LE, 1=TE)
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Ivory alpine white main cells
  ctx.fillStyle = '#f3f0e8';
  ctx.fillRect(0, 0, 1024, 512);

  // High-visibility Himalayan signal vermilion-red leading edge sweep
  const leGrad = ctx.createLinearGradient(0, 0, 0, 210);
  leGrad.addColorStop(0, '#c7391e');
  leGrad.addColorStop(0.7, '#d94826');
  leGrad.addColorStop(1, '#c93c1f');
  ctx.fillStyle = leGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(1024, 0);
  ctx.lineTo(1024, 245);
  ctx.quadraticCurveTo(512, 130, 0, 245);
  ctx.closePath();
  ctx.fill();

  // Warm alpine gold racing stripe accent
  ctx.fillStyle = '#e5a93b';
  ctx.beginPath();
  ctx.moveTo(0, 245);
  ctx.quadraticCurveTo(512, 130, 1024, 245);
  ctx.lineTo(1024, 282);
  ctx.quadraticCurveTo(512, 166, 0, 282);
  ctx.closePath();
  ctx.fill();

  // Slate-charcoal wingtips (outer 2 cells each side)
  ctx.fillStyle = '#1e2730';
  ctx.fillRect(0, 0, 114, 512);
  ctx.fillRect(910, 0, 114, 512);

  // Subtle trailing-edge dark graphite reinforcement band
  ctx.fillStyle = 'rgba(28, 36, 44, 0.85)';
  ctx.fillRect(0, 466, 1024, 46);

  // Ripstop nylon micro-grid
  ctx.strokeStyle = 'rgba(30, 42, 54, 0.055)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 1024; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y < 512; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Crisp stitched internal rib seams for all 18 cells
  const cells = 18;
  for (let i = 0; i <= cells; i++) {
    const x = (i / cells) * 1024;
    ctx.strokeStyle = 'rgba(18, 24, 30, 0.34)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
    // Subtle cell billow ambient shading near each rib
    const g = ctx.createLinearGradient(x - 16, 0, x + 16, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(15,24,35,0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 16, 0, 32, 512);
  }

  // Subtle alpine expedition stencil in center cells
  ctx.fillStyle = 'rgba(24, 32, 42, 0.72)';
  ctx.font = '700 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('8848', 512, 345);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(24, 32, 42, 0.52)';
  ctx.fillText('EVEREST SOUTH COL', 512, 376);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildParagliderCanopyGeometry(T) {
  // 18-cell ram-air cambered airfoil wing in local wing coordinates:
  // Origin (0,0,0) = pilot harness/riser pivot; wing apex sits ~6.25m overhead (+Y), +Z = forward flight direction.
  const cells = 18;
  const subPerCell = 4;
  const spanSegs = cells * subPerCell; // 72 span columns
  const halfPts = 7; // 7 chord segments on upper surface, 7 on lower surface (clean UV seam at TE!)
  const spanHalf = 5.35; // 10.7m span
  const lineHeight = 6.25;
  const archDrop = 1.48;

  // Normalized Clark-Y style airfoil section:
  // j = 0..halfPts: upper surface LE(0) -> TE(1); j = halfPts+1..2*halfPts+1: lower surface TE(1) -> LE(0)
  const profile = [];
  for (let k = 0; k <= halfPts; k++) {
    const u = k / halfPts;
    const thick = 0.145 * (Math.sqrt(Math.max(0.0001, u)) * (1 - u) * 2.15 + Math.sin(u * Math.PI) * 0.42);
    profile.push({ cFrac: u, thick, upper: 1 });
  }
  for (let k = 0; k <= halfPts; k++) {
    const u = 1 - k / halfPts;
    const thick = -0.024 * Math.sin(u * Math.PI) + 0.018 * Math.sin(u * Math.PI) * u;
    profile.push({ cFrac: u, thick, upper: 0 });
  }

  const positions = [];
  const uvs = [];
  const ribMask = []; // 1 near internal cell seam, 0 at cell center (for sunlit translucency ribs!)
  const spanCoord = []; // physical spanNorm [-1..+1] independent of lower-surface U flip
  const indices = [];
  const lineAnchors = { A: [], B: [], C: [], brake: [] };

  const wingPoint = (spanNorm, cFrac, thick, upper) => {
    // spanNorm in [-1, 1]
    const absS = Math.abs(spanNorm);
    const ellip = Math.sqrt(Math.max(0.06, 1 - absS * absS * 0.88));
    const chord = 1.05 + 1.62 * ellip; // 2.67m center -> 1.35m tips
    const sweepBack = Math.pow(absS, 2.2) * 0.68; // slight elliptical sweep back
    // Arch curve
    const archTheta = spanNorm * 0.72; // radians
    const x = Math.sin(archTheta) * (spanHalf / Math.sin(0.72));
    const archY = lineHeight - archDrop * (1 - Math.cos(archTheta)) / (1 - Math.cos(0.72));
    // Cell pillowing (pressurized air cells bulge between ribs)
    const cellCoord = (spanNorm * 0.5 + 0.5) * cells;
    const cellLocal = cellCoord - Math.floor(cellCoord);
    const billow = Math.pow(Math.sin(clamp(cellLocal, 0, 1) * Math.PI), 0.72);
    const bulgeSign = upper ? 1 : -0.55;
    const pillow = billow * 0.095 * chord * Math.sin(clamp(cFrac, 0, 1) * Math.PI) * bulgeSign;
    // Slight nose-down trim incidence so canopy flies convincingly forward (+Z)
    const zLocal = (0.34 - cFrac) * chord - sweepBack;
    const yLocal = archY + thick * chord + pillow - zLocal * 0.06;
    const seamDist = Math.min(cellLocal, 1 - cellLocal);
    const rib = 1 - clamp(seamDist / 0.16, 0, 1);
    return { x, y: yLocal, z: zLocal, rib };
  };

  const ringStride = profile.length; // 16 vertices per span column (8 upper + 8 lower)
  for (let i = 0; i <= spanSegs; i++) {
    const uSpan = i / spanSegs;
    const spanNorm = uSpan * 2 - 1;
    for (let j = 0; j < ringStride; j++) {
      const { cFrac, thick, upper } = profile[j];
      const pt = wingPoint(spanNorm, cFrac, thick, upper);
      positions.push(pt.x, pt.y, pt.z);
      // Flip U on underside so "8848 EVEREST SOUTH COL" reads right-way-round from GoPro FPV below
      uvs.push(upper ? uSpan : 1 - uSpan, cFrac);
      ribMask.push(pt.rib);
      spanCoord.push(spanNorm);
    }
  }

  for (let i = 0; i < spanSegs; i++) {
    for (let j = 0; j < ringStride - 1; j++) {
      if (j === halfPts) continue; // skip zero-area seam bridge between upper TE and lower TE
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Record crisp line attachment tabs along cell ribs
  for (let cell = 1; cell < cells; cell += 2) {
    const spanNorm = (cell / cells) * 2 - 1;
    lineAnchors.A.push(wingPoint(spanNorm, 0.14, -0.015, 0));
    lineAnchors.B.push(wingPoint(spanNorm, 0.44, -0.018, 0));
    lineAnchors.C.push(wingPoint(spanNorm, 0.72, -0.010, 0));
    if (Math.abs(spanNorm) > 0.18) {
      lineAnchors.brake.push(wingPoint(spanNorm, 0.98, 0.0, 0));
    }
  }

  // Add dark interior leading-edge cell mouth strip for authentic open air-intake look
  const mouthGeo = new T.BufferGeometry();
  const mPos = [];
  const mIdx = [];
  const mSteps = 54;
  for (let i = 0; i <= mSteps; i++) {
    const s = (i / mSteps) * 2 - 1;
    const topLip = wingPoint(s, 0.02, 0.055, 1);
    const botLip = wingPoint(s, 0.06, -0.022, 0);
    mPos.push(topLip.x, topLip.y, topLip.z - 0.04, botLip.x, botLip.y, botLip.z - 0.04);
    if (i < mSteps) {
      const k = i * 2;
      mIdx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
  }
  mouthGeo.setAttribute('position', new T.Float32BufferAttribute(mPos, 3));
  mouthGeo.setIndex(mIdx);
  mouthGeo.computeVertexNormals();

  const wingtips = {
    left: wingPoint(1, 0.92, 0, 1),
    right: wingPoint(-1, 0.92, 0, 1),
  };

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aRib', new T.Float32BufferAttribute(ribMask, 1));
  geo.setAttribute('aSpan', new T.Float32BufferAttribute(spanCoord, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, mouthGeo, lineAnchors, wingtips };
}

export function createEverestDescentGear(T, scene) {
  const root = new T.Group();
  root.name = '珠峰速降装备（高山滑雪板 · 18气室翼伞）';
  scene.add(root);

  const ownedGeos = [];
  const ownedMats = [];
  const ownedTexs = [];
  const trackG = (g) => { ownedGeos.push(g); return g; };
  const trackM = (m) => { ownedMats.push(m); return m; };
  const trackT = (t) => { ownedTexs.push(t); return t; };

  // =========================================================================
  // 1. ALPINE TOURING SKIS + TECH BINDINGS + CARBON POLES
  // =========================================================================
  const skiGroup = new T.Group();
  skiGroup.name = '高山双板与碳纤雪杖';
  skiGroup.visible = false;
  root.add(skiGroup);

  const skiTex = trackT(makeSkiTopsheetTexture(T));
  const skiGeo = trackG(makeSkiGeometry(T));
  const skiMat = trackM(new T.MeshPhysicalMaterial({
    map: skiTex,
    roughness: 0.28,
    metalness: 0.16,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
  }));
  const bindingMetal = trackM(new T.MeshStandardMaterial({ color: 0x262c33, roughness: 0.36, metalness: 0.72 }));
  const bindingAccent = trackM(new T.MeshStandardMaterial({ color: 0xd14b27, roughness: 0.42, metalness: 0.25 }));
  const toeGeo = trackG(new T.BoxGeometry(0.068, 0.024, 0.095));
  const heelGeo = trackG(new T.BoxGeometry(0.064, 0.036, 0.11));
  const brakeGeo = trackG(new T.BoxGeometry(0.098, 0.009, 0.032));

  function makeSkiAssembly(side) {
    const g = new T.Group();
    g.name = side + 'Ski';
    const board = new T.Mesh(skiGeo, skiMat);
    board.castShadow = true;
    board.receiveShadow = true;
    g.add(board);

    const toe = new T.Mesh(toeGeo, bindingMetal);
    toe.position.set(0, 0.022, 0.115);
    const heel = new T.Mesh(heelGeo, bindingMetal);
    heel.position.set(0, 0.028, -0.135);
    const latch = new T.Mesh(brakeGeo, bindingAccent);
    latch.position.set(0, 0.044, -0.145);
    g.add(toe, heel, latch);
    skiGroup.add(g);
    return g;
  }

  const skis = { Left: makeSkiAssembly('Left'), Right: makeSkiAssembly('Right') };

  const poleShaftGeo = trackG(new T.CylinderGeometry(0.0055, 0.0072, 1.18, 8));
  const poleGripGeo = trackG(new T.CylinderGeometry(0.013, 0.012, 0.14, 10));
  const poleBasketGeo = trackG(new T.CylinderGeometry(0.042, 0.038, 0.007, 14));
  const poleShaftMat = trackM(new T.MeshStandardMaterial({ color: 0x1b2128, roughness: 0.42, metalness: 0.45 }));
  const poleGripMat = trackM(new T.MeshStandardMaterial({ color: 0x2f2822, roughness: 0.86, metalness: 0.05 }));
  const poleBasketMat = trackM(new T.MeshStandardMaterial({ color: 0xc94927, roughness: 0.62, metalness: 0.1 }));

  function makePole(side) {
    const g = new T.Group();
    g.name = side + 'SkiPole';
    // Origin at palm grip center, shaft extends along -Y
    const grip = new T.Mesh(poleGripGeo, poleGripMat);
    grip.position.set(0, -0.02, 0);
    const shaft = new T.Mesh(poleShaftGeo, poleShaftMat);
    shaft.position.set(0, -0.60, 0);
    shaft.castShadow = true;
    const basket = new T.Mesh(poleBasketGeo, poleBasketMat);
    basket.position.set(0, -1.11, 0);
    g.add(grip, shaft, basket);
    skiGroup.add(g);
    return g;
  }

  const poles = { Left: makePole('Left'), Right: makePole('Right') };

  // =========================================================================
  // 2. 18-CELL PILLOWED RAM-AIR PARAGLIDER + 40 DYNEEMA LINES + HARNESS
  // =========================================================================
  const gliderGroup = new T.Group();
  gliderGroup.name = '18气室珠峰高山滑翔翼伞';
  gliderGroup.visible = false;
  root.add(gliderGroup);

  const canopyUniforms = {
    uSunDir: { value: new T.Vector3(0.4, 0.7, 0.5).normalize() },
    uSunColor: { value: new T.Color(0xfff1dc) },
    uLeftBrake: { value: 0 },
    uRightBrake: { value: 0 },
    uInflation: { value: 1 },
    uTime: { value: 0 },
    uAirspeed: { value: 14 },
  };

  const canopyTex = trackT(makeCanopyTexture(T));
  const { geo: canopyGeo, mouthGeo, lineAnchors, wingtips } = buildParagliderCanopyGeometry(T);
  trackG(canopyGeo);
  trackG(mouthGeo);

  const canopyMat = trackM(new T.MeshStandardMaterial({
    map: canopyTex,
    roughness: 0.56,
    metalness: 0.02,
    side: T.DoubleSide,
  }));
  canopyMat.customProgramCacheKey = () => 'everest-ram-air-canopy-v2';
  canopyMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, canopyUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aRib;
        attribute float aSpan;
        uniform float uLeftBrake, uRightBrake, uInflation, uTime, uAirspeed;
        varying float vRib;
        varying vec3 vCanopyWorld;
        varying vec2 vCanopyUv;
      `)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vRib = aRib;
        vCanopyUv = uv;
        float spanS = aSpan;
        float chordT = uv.y;
        // Trailing-edge brake flap deflection
        float leftW = smoothstep(0.05, 0.75, spanS);
        float rightW = smoothstep(0.05, 0.75, -spanS);
        float te = smoothstep(0.58, 1.0, chordT);
        float brakePull = (leftW * uLeftBrake + rightW * uRightBrake) * te;
        transformed.y -= brakePull * 0.52;
        transformed.z -= brakePull * 0.24;
        // Subtle aerodynamic cloth ripple near trailing edge
        float flutter = sin(uTime * (6.5 + uAirspeed * 0.35) + spanS * 14.0) * te * 0.028 * clamp(uAirspeed / 14.0, 0.2, 1.5);
        transformed.y += flutter;
        // Wingtip dihedral breathing under airflow
        transformed.y += abs(spanS) * 0.08 * sin(uTime * 2.1);
        // Launch inflation scaling (smoothly unfolds overhead from 0 -> 1)
        float inf = clamp(uInflation, 0.08, 1.0);
        transformed.x *= mix(0.28, 1.0, inf);
        transformed.y = mix(1.5, transformed.y, inf);
        transformed.z = mix(-2.6, transformed.z, inf);
        vCanopyWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
      `);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uSunDir, uSunColor;
        varying float vRib;
        varying vec3 vCanopyWorld;
        varying vec2 vCanopyUv;
      `)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        // True ripstop nylon subsurface sun backlighting with crisp dark internal cell rib silhouettes
        vec3 viewD = normalize(cameraPosition - vCanopyWorld);
        float backGlow = pow(clamp(dot(-viewD, normalize(uSunDir)), 0.0, 1.0), 2.1);
        float rimSheen = pow(1.0 - abs(dot(normal, viewD)), 2.5);
        float skyGlow = 0.24 + 0.58 * clamp(normalize(uSunDir).y, 0.0, 1.0);
        float ribShade = mix(1.0, 0.28, smoothstep(0.32, 0.90, vRib));
        vec3 sss = diffuseColor.rgb * uSunColor * (skyGlow * 0.48 + backGlow * 1.25) * ribShade;
        reflectedLight.directDiffuse += sss;
        reflectedLight.directSpecular += uSunColor * rimSheen * (0.14 + 0.22 * backGlow);
      `);
  };

  const canopyRig = new T.Group();
  canopyRig.name = '翼伞气室总成';
  gliderGroup.add(canopyRig);

  const canopyMesh = new T.Mesh(canopyGeo, canopyMat);
  canopyMesh.castShadow = true;
  canopyMesh.receiveShadow = true;
  canopyMesh.frustumCulled = false;
  canopyRig.add(canopyMesh);

  const mouthMat = trackM(new T.MeshStandardMaterial({
    color: 0x0b1016,
    roughness: 0.95,
    metalness: 0,
    side: T.DoubleSide,
  }));
  const mouthMesh = new T.Mesh(mouthGeo, mouthMat);
  mouthMesh.frustumCulled = false;
  canopyRig.add(mouthMesh);

  // Dyneema suspension lines (A, B, C & Brake lines)
  const totalLines = lineAnchors.A.length + lineAnchors.B.length + lineAnchors.C.length + lineAnchors.brake.length;
  const linePosArr = new Float32Array(totalLines * 2 * 3);
  const lineGeo = trackG(new T.BufferGeometry());
  lineGeo.setAttribute('position', new T.BufferAttribute(linePosArr, 3).setUsage(T.DynamicDrawUsage));
  const lineMat = trackM(new T.LineBasicMaterial({ color: 0xe6e0d0, transparent: true, opacity: 0.72 }));
  const lineMesh = new T.LineSegments(lineGeo, lineMat);
  lineMesh.frustumCulled = false;
  canopyRig.add(lineMesh);

  // Twin risers & sleek ergonomic matte-charcoal/red-accented D-grip brake handles
  const riserGeo = trackG(new T.CylinderGeometry(0.011, 0.012, 0.72, 8));
  const riserMat = trackM(new T.MeshStandardMaterial({ color: 0x1e242a, roughness: 0.8, metalness: 0.1 }));
  const handleGripGeo = trackG(new T.BoxGeometry(0.09, 0.022, 0.022));
  const handleAccentGeo = trackG(new T.BoxGeometry(0.036, 0.024, 0.024));
  const handleStrapGeo = trackG(new T.BoxGeometry(0.011, 0.068, 0.005));
  const handleSwivelGeo = trackG(new T.CylinderGeometry(0.006, 0.006, 0.014, 8));
  const handleGripMat = trackM(new T.MeshStandardMaterial({ color: 0x1f242a, roughness: 0.78, metalness: 0.15 }));
  const handleAccentMat = trackM(new T.MeshStandardMaterial({ color: 0xd14222, roughness: 0.52, metalness: 0.10 }));
  const handleStrapMat = trackM(new T.MeshStandardMaterial({ color: 0x171c22, roughness: 0.88, metalness: 0.05 }));
  const handleSwivelMat = trackM(new T.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.35, metalness: 0.72 }));

  function makeBrakeHandle(side) {
    const g = new T.Group();
    g.name = side + 'BrakeHandle';
    const bar = new T.Mesh(handleGripGeo, handleGripMat);
    const accent = new T.Mesh(handleAccentGeo, handleAccentMat);
    const strapL = new T.Mesh(handleStrapGeo, handleStrapMat);
    strapL.position.set(0.028, 0.036, 0);
    strapL.rotation.z = 0.28;
    const strapR = new T.Mesh(handleStrapGeo, handleStrapMat);
    strapR.position.set(-0.028, 0.036, 0);
    strapR.rotation.z = -0.28;
    const swivel = new T.Mesh(handleSwivelGeo, handleSwivelMat);
    swivel.position.set(0, 0.068, 0);
    g.add(bar, accent, strapL, strapR, swivel);
    return g;
  }

  const riserLeft = new T.Mesh(riserGeo, riserMat);
  const riserRight = new T.Mesh(riserGeo, riserMat);
  riserLeft.position.set(0.24, 1.56, 0.02);
  riserRight.position.set(-0.24, 1.56, 0.02);
  riserLeft.rotation.z = -0.14;
  riserRight.rotation.z = 0.14;

  const toggleLeft = makeBrakeHandle('Left');
  const toggleRight = makeBrakeHandle('Right');
  toggleLeft.position.set(0.32, 1.68, 0.09);
  toggleRight.position.set(-0.32, 1.68, 0.09);
  canopyRig.add(riserLeft, riserRight, toggleLeft, toggleRight);

  // Seated Cordura alpine harness bucket under pilot hips
  const harnessMat = trackM(new T.MeshStandardMaterial({ color: 0x1a2027, roughness: 0.85, metalness: 0.06 }));
  const harnessGeo = trackG(new T.BoxGeometry(0.46, 0.34, 0.44));
  const harnessSeat = new T.Mesh(harnessGeo, harnessMat);
  harnessSeat.position.set(0, 0.78, -0.06);
  harnessSeat.rotation.x = 0.26;
  harnessSeat.castShadow = true;
  gliderGroup.add(harnessSeat);

  function updateLines(inflation, leftBrake, rightBrake, isFpv = false) {
    const inf = clamp(inflation, 0.08, 1.0);
    const fpvRiserX = 0.88;
    const fpvRiserY = 1.18;
    const fpvRiserZ = 0.42;
    const fpvRiserTilt = 0.28;
    const fpvRiserHalfLen = 0.36 * 2.15;
    const fpvTopX = fpvRiserX + fpvRiserHalfLen * Math.sin(fpvRiserTilt);
    const fpvTopY = fpvRiserY + fpvRiserHalfLen * Math.cos(fpvRiserTilt);
    const lRiser = isFpv ? [fpvTopX, fpvTopY, fpvRiserZ] : [0.28, 1.88, 0.02];
    const rRiser = isFpv ? [-fpvTopX, fpvTopY, fpvRiserZ] : [-0.28, 1.88, 0.02];
    const lToggle = isFpv
      ? [0.88, 1.02 - leftBrake * 0.20, 0.44 + leftBrake * 0.04]
      : [0.32, 1.68 - leftBrake * 0.42, 0.10 + leftBrake * 0.06];
    const rToggle = isFpv
      ? [-0.88, 1.02 - rightBrake * 0.20, 0.44 + rightBrake * 0.04]
      : [-0.32, 1.68 - rightBrake * 0.42, 0.10 + rightBrake * 0.06];
    if (isFpv) {
      // Wide peripheral cockpit risers & handles leaving >86% of central viewport unobstructed even on full banks
      riserLeft.scale.set(0.22, 2.15, 0.22);
      riserRight.scale.set(0.22, 2.15, 0.22);
      riserLeft.position.set(fpvRiserX, fpvRiserY, fpvRiserZ);
      riserRight.position.set(-fpvRiserX, fpvRiserY, fpvRiserZ);
      riserLeft.rotation.z = -fpvRiserTilt;
      riserRight.rotation.z = fpvRiserTilt;
      toggleLeft.scale.set(0.76, 0.76, 0.76);
      toggleRight.scale.set(0.76, 0.76, 0.76);
    } else {
      riserLeft.scale.set(1, 1, 1);
      riserRight.scale.set(1, 1, 1);
      riserLeft.position.set(lRiser[0] * 0.9, lRiser[1] - 0.28, lRiser[2]);
      riserRight.position.set(rRiser[0] * 0.9, rRiser[1] - 0.28, rRiser[2]);
      riserLeft.rotation.z = -0.14;
      riserRight.rotation.z = 0.14;
      toggleLeft.scale.set(1, 1, 1);
      toggleRight.scale.set(1, 1, 1);
    }
    toggleLeft.position.set(lToggle[0], lToggle[1], lToggle[2]);
    toggleRight.position.set(rToggle[0], rToggle[1], rToggle[2]);

    const fpvRotX = isFpv ? 0.13 : 0;
    const fpvCos = Math.cos(fpvRotX);
    const fpvSin = Math.sin(fpvRotX);
    const fpvOffY = isFpv ? -0.88 : 0;
    const fpvOffZ = isFpv ? 2.02 : 0;

    let idx = 0;
    const write = (p0, p1) => {
      linePosArr[idx++] = p0[0];
      linePosArr[idx++] = p0[1];
      linePosArr[idx++] = p0[2];
      linePosArr[idx++] = p1[0];
      linePosArr[idx++] = p1[1];
      linePosArr[idx++] = p1[2];
    };
    const scalePt = (pt, dyExtra = 0, dzExtra = 0) => {
      const x = pt.x * (0.28 + 0.72 * inf);
      const y0 = 1.5 + (pt.y - 1.5) * inf + dyExtra;
      const z0 = -2.6 + (pt.z + 2.6) * inf + dzExtra;
      if (!isFpv) return [x, y0, z0];
      // Apply the exact same local rotation & offset as canopyMesh/mouthMesh in FPV
      const yr = y0 * fpvCos - z0 * fpvSin + fpvOffY;
      const zr = y0 * fpvSin + z0 * fpvCos + fpvOffZ;
      return [x, yr, zr];
    };
    for (const group of [lineAnchors.A, lineAnchors.B, lineAnchors.C]) {
      for (const pt of group) {
        write(pt.x >= 0 ? lRiser : rRiser, scalePt(pt));
      }
    }
    const swivelOffY = isFpv ? 0.056 : 0.068;
    const lSwivel = [lToggle[0], lToggle[1] + swivelOffY, lToggle[2]];
    const rSwivel = [rToggle[0], rToggle[1] + swivelOffY, rToggle[2]];
    for (const pt of lineAnchors.brake) {
      const isLeft = pt.x >= 0;
      const pull = isLeft ? leftBrake : rightBrake;
      const top = scalePt(pt, -pull * 0.48, -pull * 0.22);
      write(isLeft ? lSwivel : rSwivel, top);
    }
    lineGeo.attributes.position.needsUpdate = true;
  }
  updateLines(1, 0, 0, false);

  let mode = 'walk';
  let fpvLiftSmooth = { Left: null, Right: null };
  let lastSkiTime = -1;
  const vTmp = new T.Vector3();
  const vFwd = new T.Vector3();
  const vRight = new T.Vector3();
  const vUp = new T.Vector3();
  const vSkiFwd = new T.Vector3();
  const vSkiLat = new T.Vector3();
  const vSkiUp = new T.Vector3();
  const vSkiRight = new T.Vector3();
  const mBasis = new T.Matrix4();
  const qTmp = new T.Quaternion();
  const qSki = new T.Quaternion();
  const qTilt = new T.Quaternion();

  return {
    setMode(next) {
      mode = next;
      skiGroup.visible = next === 'ski';
      gliderGroup.visible = next === 'glide';
      fpvLiftSmooth.Left = null;
      fpvLiftSmooth.Right = null;
      lastSkiTime = -1;
    },
    getBrakeToggleWorldPositions(outLeft, outRight) {
      gliderGroup.updateMatrixWorld(true);
      toggleLeft.getWorldPosition(outLeft);
      toggleRight.getWorldPosition(outRight);
    },
    getWingtipWorldPositions(outLeft, outRight) {
      gliderGroup.updateMatrixWorld(true);
      const inf = clamp(canopyUniforms.uInflation.value ?? 1, 0.08, 1.0);
      const lb = canopyUniforms.uLeftBrake.value ?? 0;
      const rb = canopyUniforms.uRightBrake.value ?? 0;
      const writeTip = (tip, brake, out) => {
        if (!out) return;
        const tx = tip.x * (0.28 + 0.72 * inf);
        const ty = 1.5 + (tip.y - brake * 0.42 - 1.5) * inf;
        const tz = -2.6 + (tip.z - brake * 0.18 + 2.6) * inf;
        out.set(tx, ty, tz).applyMatrix4(canopyMesh.matrixWorld);
      };
      writeTip(wingtips.left, lb, outLeft);
      writeTip(wingtips.right, rb, outRight);
      return { left: outLeft, right: outRight };
    },
    update({
      position,
      facing,
      skiState = null,
      glideState = null,
      bones = null,
      sky = null,
      time = 0,
      visible = true,
      isFpv = false,
      fpvEyeLift = 0,
      groundAt = null,
    }) {
      root.visible = visible;
      if (!visible || mode === 'walk') return;

      if (sky?.uniforms) {
        canopyUniforms.uSunDir.value.copy(sky.uniforms.sunDir.value);
        canopyUniforms.uSunColor.value.copy(sky.uniforms.sunlight.value);
      }

      if (mode === 'ski' && skiState) {
        const spinRad = (!isFpv ? (skiState.airSpinDeg || 0) : 0) * (Math.PI / 180);
        const skiYaw = facing + spinRad;
        const tumbling = Boolean(skiState.tumbling && !isFpv);
        const tumbleFrac = clamp(skiState.tumbleFrac || 0, 0, 1);
        const sy = Math.sin(skiYaw);
        const cy = Math.cos(skiYaw);
        const dtSki = lastSkiTime >= 0 ? clamp(time - lastSkiTime, 0, 0.1) : 0.016;
        lastSkiTime = time;
        // Build terrain-aligned ski basis (projected along ski heading + surface normal)
        const n = skiState.normal || [0, 1, 0];
        vUp.set(n[0], n[1], n[2]).normalize();
        if (!skiState.grounded) {
          vUp.lerp(vTmp.set(0, 1, 0), 0.72).normalize();
        }
        vFwd.set(sy, 0, cy);
        vFwd.addScaledVector(vUp, -vFwd.dot(vUp));
        if (vFwd.lengthSq() < 1e-4) vFwd.set(sy, 0, cy);
        vFwd.normalize();
        vRight.crossVectors(vUp, vFwd).normalize(); // local +X = skier's left

        // Apply carving edge roll around ski forward axis
        const edgeRoll = clamp((skiState.edge || 0) * 0.56, -0.62, 0.62);
        const airGrab = !skiState.grounded && Boolean(skiState.airGrab);
        const airPitch = !skiState.grounded
          ? clamp(skiState.vy * 0.04 + (airGrab ? 0.24 : 0), -0.35, 0.45)
          : 0;
        mBasis.makeBasis(vRight, vUp, vFwd);
        qTmp.setFromRotationMatrix(mBasis);
        qTilt.setFromAxisAngle(vFwd, edgeRoll);
        qTmp.premultiply(qTilt);
        if (airPitch !== 0) {
          qTilt.setFromAxisAngle(vRight, -airPitch);
          qTmp.premultiply(qTilt);
        }

        const stanceHalf = 0.155;
        const tuck = skiState.tuck || 0;
        const slopeDrop = clamp(-vFwd.y, 0, 0.85);
        for (const [side, sign] of [['Left', 1], ['Right', -1]]) {
          const ski = skis[side];
          const pole = poles[side];
          // Hide disembodied floating poles in helmet-cam FPV; show only rockered ski tips along bottom 10% edge!
          pole.visible = !isFpv;
          if (isFpv) {
            const fwdPush = 0.94;
            const sx = position[0] + vRight.x * sign * 0.175 + sy * fwdPush;
            const sz = position[2] + vRight.z * sign * 0.175 + cy * fwdPush;
            const gy = typeof groundAt === 'function' && skiState.grounded ? groundAt(sx, sz) : NaN;
            let targetLift = -0.16 + slopeDrop * 0.04 + (!skiState.grounded ? 0.04 : 0);
            if (Number.isFinite(gy)) {
              targetLift = Math.max(targetLift, gy - 0.14 - position[1]);
            }
            targetLift = clamp(targetLift, -0.20, 0.02);
            const prevLift = fpvLiftSmooth[side];
            const smoothLift = prevLift == null
              ? targetLift
              : prevLift + (targetLift - prevLift) * (1 - Math.exp(-dtSki * 14));
            fpvLiftSmooth[side] = smoothLift;
            ski.position.set(sx, position[1] + smoothLift, sz);
            qTilt.setFromAxisAngle(vRight, -0.13);
            ski.quaternion.copy(qTmp).premultiply(qTilt);
            continue;
          }
          fpvLiftSmooth[side] = null;

          let sx, sz, hasFoot = false;
          if (bones?.[side + 'Foot']) {
            bones[side + 'Foot'].getWorldPosition(vTmp);
            sx = vTmp.x;
            sz = vTmp.z;
            hasFoot = true;
          } else {
            sx = position[0] + vRight.x * sign * stanceHalf;
            sz = position[2] + vRight.z * sign * stanceHalf;
          }

          if (tumbling) {
            const tumbleY = hasFoot ? vTmp.y : position[1] + 0.14;
            ski.position.set(sx, tumbleY, sz);
            ski.quaternion.copy(qTmp);
            qTilt.setFromAxisAngle(vUp, sign * 0.42 * tumbleFrac);
            ski.quaternion.premultiply(qTilt);
            qTilt.setFromAxisAngle(vRight, (0.35 + sign * 0.25) * tumbleFrac);
            ski.quaternion.premultiply(qTilt);
          } else if (!skiState.grounded) {
            const airY = hasFoot ? vTmp.y - 0.068 : position[1] + 0.05;
            ski.position.set(sx, airY, sz);
            ski.quaternion.copy(qTmp);
            if (airGrab) {
              qTilt.setFromAxisAngle(vUp, 0.49);
              ski.quaternion.premultiply(qTilt);
              qTilt.setFromAxisAngle(vFwd, sign * 0.16);
              ski.quaternion.premultiply(qTilt);
            }
          } else if (typeof groundAt === 'function') {
            // Sample actual drawn snow mesh under each ski's footprint & lift +0.052m along normal so skis never bury in snow!
            const hC = groundAt(sx, sz);
            const hF = groundAt(sx + sy * 0.72, sz + cy * 0.72);
            const hB = groundAt(sx - sy * 0.68, sz - cy * 0.68);
            const hL = groundAt(sx + cy * 0.36, sz - sy * 0.36);
            const hR = groundAt(sx - cy * 0.36, sz + sy * 0.36);
            if (Number.isFinite(hC) && Number.isFinite(hF) && Number.isFinite(hB)) {
              vSkiFwd.set(sy * 1.40, hF - hB, cy * 1.40).normalize();
              if (Number.isFinite(hL) && Number.isFinite(hR)) {
                vSkiLat.set(cy * 0.72, hL - hR, -sy * 0.72).normalize();
              } else {
                vSkiLat.copy(vRight);
              }
              vSkiUp.crossVectors(vSkiFwd, vSkiLat).normalize();
              if (vSkiUp.y < 0) vSkiUp.negate();
              if (vSkiUp.y < 0.28) {
                vSkiUp.lerp(vUp, 0.65).normalize();
              }
              vSkiRight.crossVectors(vSkiUp, vSkiFwd).normalize();
              vSkiUp.crossVectors(vSkiFwd, vSkiRight).normalize();
              mBasis.makeBasis(vSkiRight, vSkiUp, vSkiFwd);
              qSki.setFromRotationMatrix(mBasis);
              qTilt.setFromAxisAngle(vSkiFwd, edgeRoll);
              qSki.premultiply(qTilt);
              const baseY = Math.max(hC, 0.5 * (hF + hB) + 0.01);
              const skiY = clamp(baseY, position[1] - 0.72, position[1] + 0.65);
              ski.position.set(sx + vSkiUp.x * 0.052, skiY + vSkiUp.y * 0.052, sz + vSkiUp.z * 0.052);
              ski.quaternion.copy(qSki);
            } else {
              const fallbackY = Number.isFinite(hC)
                ? clamp(hC, position[1] - 0.72, position[1] + 0.65) + 0.052
                : position[1] + 0.052;
              ski.position.set(sx, fallbackY, sz);
              ski.quaternion.copy(qTmp);
            }
          } else {
            ski.position.set(sx, position[1] + 0.052, sz);
            ski.quaternion.copy(qTmp);
          }

          if (bones?.[side + 'Hand']) {
            bones[side + 'Hand'].getWorldPosition(pole.position);
            // Anchor grip cleanly inside the palm/knuckles rather than behind the wrist cuff
            const palmRef = bones[side + 'HandMiddle1'] || bones[side + 'HandIndex1'] || bones[side + 'Hand_end'];
            if (palmRef) {
              palmRef.getWorldPosition(vTmp);
              pole.position.lerp(vTmp, 0.55);
            }
          } else {
            pole.position.set(
              position[0] + vRight.x * sign * 0.36 + vFwd.x * 0.30,
              position[1] + 0.96 - tuck * 0.22,
              position[2] + vRight.z * sign * 0.36 + vFwd.z * 0.30,
            );
          }
          // Shaft extends along -Y; high tuck & airborne jumps angle poles tightly backward along the body!
          const tuckBack = !skiState.grounded
            ? (airGrab ? 1.48 : 1.30)
            : (0.56 + tuck * 0.96);
          const flareOut = !skiState.grounded
            ? sign * (airGrab ? 0.14 : 0.20)
            : sign * (0.26 - tuck * 0.17);
          pole.quaternion.setFromEuler(new T.Euler(tuckBack, skiYaw, flareOut, 'YXZ'));
        }
      } else if (mode === 'glide' && glideState) {
        gliderGroup.position.set(position[0], position[1], position[2]);
        const yaw = glideState.yaw ?? facing;
        const roll = glideState.roll ?? 0;
        const pitch = glideState.pitch ?? 0;
        const wingLagRoll = glideState.wingRoll ?? roll;
        if (isFpv) {
          // Lock glider roll to GoPro harness camera roll & compensate steep-ridge eye lift so canopy NEVER droops across forward view!
          const fpvBank = clamp(roll * 0.30, -0.30, 0.30);
          const launchClearance = (glideState.grounded || (glideState.agl ?? 99) < 5) ? 0.92 : 0.14;
          const liftY = clamp(fpvEyeLift, 0, 4.5) + launchClearance;
          gliderGroup.rotation.set(pitch * 0.14, yaw, fpvBank, 'YXZ');
          canopyRig.position.set(0, liftY, 0);
          canopyRig.rotation.set(0, 0, 0, 'YXZ');
        } else {
          // Unified pendulum bank so risers & toggles stay locked tightly to pilot harness shoulders!
          gliderGroup.rotation.set(pitch * 0.35, yaw, roll * 0.62, 'YXZ');
          const subtleLag = clamp((wingLagRoll - roll) * 0.18, -0.14, 0.14);
          canopyRig.position.set(0, 0, 0);
          canopyRig.rotation.set(pitch * 0.12, 0, subtleLag, 'YXZ');
        }
        // Never show the blocky dark harness seat directly in front of the GoPro FPV lens
        harnessSeat.visible = !isFpv;

        const lb = clamp(glideState.leftBrake ?? 0, 0, 1);
        const rb = clamp(glideState.rightBrake ?? 0, 0, 1);
        const inf = clamp(glideState.inflation ?? 1, 0.08, 1);
        const visInf = isFpv ? Math.max(inf, 0.98) : inf;
        canopyUniforms.uLeftBrake.value = lb;
        canopyUniforms.uRightBrake.value = rb;
        canopyUniforms.uInflation.value = visInf;
        if (isFpv) {
          // Frame ONLY the top ~8% rim of the glowing 18-cell canopy cleanly above the top HUD telemetry pill
          canopyMesh.position.set(0, -0.52, 2.08);
          canopyMesh.rotation.set(0.11, 0, 0);
          mouthMesh.position.set(0, -0.52 + 1.5 * (1 - visInf), 2.08 - 2.6 * (1 - visInf));
          mouthMesh.rotation.set(0.11, 0, 0);
        } else {
          canopyMesh.position.set(0, 0, 0);
          canopyMesh.rotation.set(0, 0, 0);
          mouthMesh.position.set(0, 1.5 * (1 - visInf), -2.6 * (1 - visInf));
          mouthMesh.rotation.set(0, 0, 0);
        }
        mouthMesh.scale.set(0.28 + 0.72 * visInf, visInf, visInf);
        canopyUniforms.uTime.value = time;
        canopyUniforms.uAirspeed.value = glideState.airspeedMps ?? glideState.airspeed ?? 14;
        updateLines(visInf, lb, rb, isFpv);
      }
    },
    dispose() {
      scene.remove(root);
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
      ownedTexs.forEach((t) => t.dispose());
    },
  };
}
