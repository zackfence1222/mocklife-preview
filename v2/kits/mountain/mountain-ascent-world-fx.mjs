// Generalized 3D World Visual Effects & Landmarks for Mountain Ascents v3.0 (mountain-ascent-world-fx.mjs)
// v3.0 Everest-Parity Upgrades:
//   - Delicate translucent golden Wind-Scan Pulse Ring (Q) — zero opaque white hut clipping, auto-hidden in Panorama!
//   - Grounded Physical Trail Signpost & Basalt Cairn Wonder Markers (ZERO blurry floating white orbs!)
//   - Luminous Golden Expedition Route Ribbon (visible during 3D Flyovers & Panorama)
//   - Act 4 Pre-Dawn Night "56-Headlamp Fire Dragon (光の列)" tightly winding up the visible switchback ridge!
//   - Player Stone Cairns + Custom-Inscribed Summit Pennant / Ema Banner
// Ultra-lean draw calls, zero per-frame allocations, zero extra terrain samplers.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function makePinpointHeadlampTexture(T, size = 64) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const h = size * 0.5;
  // Razor-crisp alpine LED star-pinpoint (tight intense white core + delicate minimal halo -> ZERO giant orange balloons!)
  const g = ctx.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0.0, 'rgba(255,255,252,1.0)');
  g.addColorStop(0.08, 'rgba(255,248,225,0.96)');
  g.addColorStop(0.19, 'rgba(255,214,140,0.44)');
  g.addColorStop(0.38, 'rgba(255,170,84,0.08)');
  g.addColorStop(0.62, 'rgba(0,0,0,0.0)');
  g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeSpindriftMoteTexture(T, size = 32) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const h = size * 0.5;
  const g = ctx.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.32, 'rgba(232,242,255,0.58)');
  g.addColorStop(0.72, 'rgba(215,232,255,0.12)');
  g.addColorStop(1.0, 'rgba(210,228,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new T.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makeSummitBannerTexture(T, { title = '富士山 3,776m', inscription = '御来光破云，剑峰留念', accent = '#c92a22', emblem = 'sun_ring', flipNotch = false } = {}) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 256);

  // Tapered alpine expedition pennant:
  // Front face (flipNotch=false): hoist flush at x=0, swallowtail V-notch at fly tip x=496.
  // Back face (flipNotch=true, plane rotated 180 deg Y): hoist flush at x=512, swallowtail V-notch at fly tip x=16,
  // while text STILL renders left-to-right cleanly!
  ctx.save();
  ctx.beginPath();
  if (!flipNotch) {
    ctx.moveTo(0, 12);
    ctx.lineTo(496, 40);
    ctx.lineTo(446, 128);
    ctx.lineTo(496, 216);
    ctx.lineTo(0, 244);
  } else {
    ctx.moveTo(512, 12);
    ctx.lineTo(16, 40);
    ctx.lineTo(66, 128);
    ctx.lineTo(16, 216);
    ctx.lineTo(512, 244);
  }
  ctx.closePath();
  ctx.clip();

  const grad = ctx.createLinearGradient(flipNotch ? 512 : 0, 0, flipNotch ? 0 : 512, 256);
  grad.addColorStop(0, accent);
  grad.addColorStop(0.65, emblem === 'swiss_cross' ? '#b81d24' : '#d94826');
  grad.addColorStop(1, emblem === 'swiss_cross' ? '#8c141a' : '#f0a238');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  const isSwissCross = emblem === 'swiss_cross';
  const emblemX = flipNotch ? (isSwissCross ? 436 : 424) : (isSwissCross ? 74 : 88);
  if (isSwissCross) {
    ctx.fillStyle = 'rgba(255, 252, 246, 0.94)';
    ctx.fillRect(emblemX - 11, 128 - 34, 22, 68);
    ctx.fillRect(emblemX - 34, 128 - 11, 68, 22);
  } else {
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.34)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(emblemX, 128, 52, 0, Math.PI * 2);
    ctx.stroke();
  }

  const textX = flipNotch ? (isSwissCross ? 78 : 84) : (isSwissCross ? 132 : 34);
  ctx.fillStyle = '#fff9ee';
  ctx.font = '700 30px "Songti SC", Georgia, serif';
  ctx.fillText(title, textX, 98);

  ctx.fillStyle = '#ffebc2';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(String(inscription || '').slice(0, 16), textX, 150);
  if (String(inscription || '').length > 16) {
    ctx.fillText(String(inscription).slice(16, 32), textX, 184);
  }
  ctx.restore();

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createMountainWorldFx({ T, scene, survey, terrain = null, director, pack }) {
  const root = new T.Group();
  root.name = `${pack.name} 3D 探索特效层`;
  scene.add(root);
  const disposables = [];

  const groundAt = (x, z) => {
    const ry = terrain?.renderGroundAt?.(x, z);
    const ey = survey.sample(x, z);
    if (Number.isFinite(ry) && Number.isFinite(ey)) return Math.min(ry, ey);
    return Number.isFinite(ey) ? ey : (Number.isFinite(ry) ? ry : 2300);
  };
  const groundHighAt = (x, z) => {
    const ry = terrain?.renderGroundAt?.(x, z);
    const ey = survey.sample(x, z);
    if (Number.isFinite(ry) && Number.isFinite(ey)) return Math.max(ry, ey);
    return Number.isFinite(ey) ? ey : (Number.isFinite(ry) ? ry : 2300);
  };

  // 1. Delicate Translucent Golden Wind-Scan Pulse Ring (Q) — zero opaque white hut clipping!
  const RING_SEGS = 96;
  const ringPos = new Float32Array(RING_SEGS * 2 * 3);
  const ringIdx = [];
  for (let i = 0; i < RING_SEGS; i++) {
    const a = i * 2;
    const b = ((i + 1) % RING_SEGS) * 2;
    ringIdx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const ringGeo = new T.BufferGeometry();
  ringGeo.setAttribute('position', new T.BufferAttribute(ringPos, 3));
  ringGeo.setIndex(ringIdx);
  const ringMat = new T.MeshBasicMaterial({
    color: 0xffd97d,
    transparent: true,
    opacity: 0.0,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
  });
  const scanRingMesh = new T.Mesh(ringGeo, ringMat);
  scanRingMesh.frustumCulled = false;
  scanRingMesh.renderOrder = 4;
  scanRingMesh.visible = false;
  root.add(scanRingMesh);
  disposables.push(ringGeo, ringMat);

  // 2. Skill v11.0 Zero-Clip Luminous Golden Expedition Route Ribbon (elevated cleanly above concave mesh chords!)
  const routePts = survey.route;
  const stepStride = Math.max(1, Math.floor(routePts.length / 420));
  const ribbonVerts = [];
  const ribbonIndices = [];
  let rCount = 0;
  for (let i = 0; i < routePts.length; i += stepStride) {
    const p = routePts[i];
    const pNext = routePts[Math.min(routePts.length - 1, i + stepStride)];
    const dx = pNext[0] - p[0];
    const dz = pNext[2] - p[2];
    const len = Math.hypot(dx, dz) || 1;
    const rx = -dz / len;
    const rz = dx / len;
    // Sample max(exactY, innerMeshChordY) + 7.5m clearance so the route ribbon NEVER clips through concave volcanic slopes in Panorama!
    const yL = groundHighAt(p[0] - rx * 4.5, p[2] - rz * 4.5);
    const yC = groundHighAt(p[0], p[2]);
    const yR = groundHighAt(p[0] + rx * 4.5, p[2] + rz * 4.5);
    const y = Math.max(yL, yC, yR) + 7.5;
    const halfW = 3.8;
    ribbonVerts.push(p[0] - rx * halfW, y, p[2] - rz * halfW);
    ribbonVerts.push(p[0] + rx * halfW, y, p[2] + rz * halfW);
    if (rCount > 0) {
      const a = (rCount - 1) * 2;
      const b = rCount * 2;
      ribbonIndices.push(a, a + 1, b, b, a + 1, b + 1);
    }
    rCount++;
  }
  const ribbonGeo = new T.BufferGeometry();
  ribbonGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(ribbonVerts), 3));
  ribbonGeo.setIndex(ribbonIndices);
  const ribbonMat = new T.MeshBasicMaterial({
    color: 0xf4c868,
    transparent: true,
    opacity: 0.0,
    side: T.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const ribbonMesh = new T.Mesh(ribbonGeo, ribbonMat);
  ribbonMesh.frustumCulled = false;
  ribbonMesh.visible = false;
  root.add(ribbonMesh);
  disposables.push(ribbonGeo, ribbonMat);

  // 3. Regional Physical Trail Wonder Markers (`alpine_cairn` stone cairns for Alps/Himalaya vs `shrine_post` wooden posts for Fuji/Asia)
  const wonders = director.wonders || [];
  const isAlpineCairn = pack?.wonderMarkerStyle === 'alpine_cairn';
  const markerWoodMat = new T.MeshStandardMaterial({ color: 0x4b3626, roughness: 0.88, metalness: 0.03 });
  const markerStoneMat = new T.MeshStandardMaterial({ color: isAlpineCairn ? 0x676b72 : 0x56504b, roughness: 0.92, metalness: 0.03 });
  const markerRedMat = new T.MeshStandardMaterial({ color: 0xc8231d, roughness: 0.72, metalness: 0.04 });
  const markerCapGoldMat = new T.MeshStandardMaterial({
    color: 0xf4d084,
    emissive: new T.Color(0xd89b3c),
    emissiveIntensity: 0.55,
    roughness: 0.42,
  });
  const markerCapJadeMat = new T.MeshStandardMaterial({
    color: 0x9ce2cc,
    emissive: new T.Color(0x3ca88c),
    emissiveIntensity: 0.45,
    roughness: 0.42,
  });
  const postBaseGeo = isAlpineCairn ? new T.DodecahedronGeometry(0.32, 0) : new T.CylinderGeometry(0.18, 0.28, 0.34, 7);
  const postPoleGeo = isAlpineCairn ? new T.DodecahedronGeometry(0.22, 0) : new T.BoxGeometry(0.13, 1.12, 0.13);
  const postRoofGeo = isAlpineCairn ? new T.DodecahedronGeometry(0.14, 0) : new T.ConeGeometry(0.24, 0.18, 4);
  const postLanternGeo = isAlpineCairn ? new T.CylinderGeometry(0.12, 0.14, 0.10, 7) : new T.BoxGeometry(0.15, 0.18, 0.15);
  disposables.push(
    markerWoodMat, markerStoneMat, markerRedMat, markerCapGoldMat, markerCapJadeMat,
    postBaseGeo, postPoleGeo, postRoofGeo, postLanternGeo
  );

  const wonderMarkers = [];
  for (let i = 0; i < wonders.length; i++) {
    const w = wonders[i];
    const g = new T.Group();
    const gy = groundAt(w.x, w.z);
    g.position.set(w.x, gy - 0.06, w.z);
    g.rotation.y = (i * 1.37) % (Math.PI * 2);

    let lantern;
    if (isAlpineCairn) {
      // Stacked Valais gneiss stone cairn (Steinmannli) with subtle amber beacon collar — ZERO pagoda roofs on Alps snow peaks!
      const base = new T.Mesh(postBaseGeo, markerStoneMat);
      base.scale.set(1.15, 0.72, 1.05);
      base.position.y = 0.16;
      const mid = new T.Mesh(postPoleGeo, markerStoneMat);
      mid.scale.set(1.08, 0.78, 0.96);
      mid.position.y = 0.44;
      lantern = new T.Mesh(postLanternGeo, w.discovered ? markerCapJadeMat : markerCapGoldMat);
      lantern.position.y = 0.62;
      const cap = new T.Mesh(postRoofGeo, markerRedMat);
      cap.scale.set(1.0, 0.75, 1.0);
      cap.position.y = 0.76;
      g.add(base, mid, lantern, cap);
    } else {
      const base = new T.Mesh(postBaseGeo, markerStoneMat);
      base.position.y = 0.14;
      const pole = new T.Mesh(postPoleGeo, markerWoodMat);
      pole.position.y = 0.72;
      const roof = new T.Mesh(postRoofGeo, markerWoodMat);
      roof.position.y = 1.44;
      roof.rotation.y = Math.PI * 0.25;
      lantern = new T.Mesh(postLanternGeo, w.discovered ? markerCapJadeMat : markerCapGoldMat);
      lantern.position.y = 1.28;
      g.add(base, pole, lantern, roof);
    }
    root.add(g);
    wonderMarkers.push({ w, group: g, lantern, x: w.x, z: w.z });
  }

  // 4. Skill v12.0 Act 4 Pre-Dawn Night "96-Headlamp Star-River (光の列)" — 3-band contour-hugging bidirectional switchbacks!
  // Auto-detects the higher visible mountain flank so upslope lamps snake cleanly through the foreground gate/Torii and up the visible snow skyline (ZERO near bollard pins!).
  const nightAct = (pack.acts || []).find((a) => a.nightMode || a.isNight);
  const HEADLAMP_COUNT = 96;
  const hlPos = new Float32Array(HEADLAMP_COUNT * 3);
  const hlCol = new Float32Array(HEADLAMP_COUNT * 3);
  const hlPhase = new Float32Array(HEADLAMP_COUNT);
  const hlBoost = new Float32Array(HEADLAMP_COUNT);
  const hlMeta = [];
  const hlRange = nightAct?.headlampDragonRange;
  const act4Anchor = nightAct?.startM ?? survey.totalLengthM * 0.72;
  const hlStart = hlRange ? hlRange[0] : Math.max(0, act4Anchor - 420);
  const hlEnd = hlRange ? hlRange[1] : Math.min(survey.totalLengthM - 15, act4Anchor + 680);
  // Auto-detect which lateral flank rises higher above the route crest so upslope switchbacks stay 100% visible on any stratovolcano or ridge
  const probePt = survey.routeAt(Math.min(hlEnd, act4Anchor + 82));
  const pRx = -probePt.tangent[2];
  const pRz = probePt.tangent[0];
  const probePosY = survey.sample(probePt.x + pRx * 28, probePt.z + pRz * 28);
  const probeNegY = survey.sample(probePt.x - pRx * 28, probePt.z - pRz * 28);
  const upslopeSign = (Number.isFinite(probePosY) && Number.isFinite(probeNegY) && probePosY < probeNegY) ? -1 : 1;
  const upslopeDriftM = nightAct?.headlampUpslopeDriftM ?? 44;

  const DOWN_COUNT = 34; // Band A: 34 climbers winding up switchbacks BELOW Act 4 start (visible looking back!)
  const HERO_UP_COUNT = 36; // Band B: 36 climbers snaking UP through 9th-Station Torii & up the visible upper snow flank!
  const FAR_UP_COUNT = HEADLAMP_COUNT - DOWN_COUNT - HERO_UP_COUNT; // Band C: 26 summit-push climbers over the upper ridge
  const heroUpStart = Math.min(hlEnd - 50, act4Anchor + 26);
  const heroUpEnd = Math.min(hlEnd - 20, act4Anchor + 132);
  for (let i = 0; i < HEADLAMP_COUNT; i++) {
    let band = 0;
    let segStart = hlStart;
    let segEnd = Math.max(hlStart + 25, act4Anchor - 28);
    let segFrac = 0;
    let side = 0;
    if (i < DOWN_COUNT) {
      band = 0;
      segFrac = i / Math.max(1, DOWN_COUNT - 1);
      side = Math.sin(segFrac * Math.PI * 5.5) * 14.0 + ((i * 7) % 5 - 2) * 0.9;
    } else if (i < DOWN_COUNT + HERO_UP_COUNT) {
      band = 1;
      segStart = heroUpStart;
      segEnd = heroUpEnd;
      segFrac = (i - DOWN_COUNT) / Math.max(1, HERO_UP_COUNT - 1);
      // Pin cleanly through the foreground Torii gate (segFrac ~ 0.14..0.28 -> side ~ 0), then zigzag gracefully up the visible higher cone flank!
      const postGate = clamp((segFrac - 0.18) / 0.82, 0, 1);
      const contourDrift = upslopeSign * (postGate * postGate * (3 - 2 * postGate)) * upslopeDriftM;
      const zigzag = Math.sin(segFrac * Math.PI * 6.5) * (4.2 + 6.4 * postGate);
      const jitter = ((i * 7) % 5 - 2) * 0.65;
      side = contourDrift + zigzag + jitter;
    } else {
      band = 2;
      segStart = heroUpEnd;
      segEnd = hlEnd;
      segFrac = (i - DOWN_COUNT - HERO_UP_COUNT) / Math.max(1, FAR_UP_COUNT - 1);
      side = upslopeSign * upslopeDriftM * (1 - segFrac * 0.85) + Math.sin(segFrac * Math.PI * 6.0) * 14.5 + ((i * 7) % 5 - 2) * 0.9;
    }
    const st = segStart + (segEnd - segStart) * segFrac;
    const phase = i * 1.13;
    hlMeta.push({ band, st, side, phase, speed: band === 1 ? (0.34 + (i % 4) * 0.06) : (0.45 + (i % 4) * 0.09), segStart, segEnd });
    hlPhase[i] = phase;
    const pt = survey.routeAt(st);
    const rx = -pt.tangent[2];
    const rz = pt.tangent[0];
    const x = pt.x + rx * side;
    const z = pt.z + rz * side;
    const y = survey.sample(x, z) + 1.65;
    hlPos[i * 3] = x;
    hlPos[i * 3 + 1] = Number.isFinite(y) ? y : pt.y + 1.65;
    hlPos[i * 3 + 2] = z;

    const r = (Math.sin(i * 41.3 + 7.1) * 43758.5453) % 1;
    const f = r < 0 ? r + 1 : r;
    if (f < 0.08) {
      // Subtle crimson guide pack safety blinker
      hlCol[i * 3] = 1.0; hlCol[i * 3 + 1] = 0.26; hlCol[i * 3 + 2] = 0.14;
      hlBoost[i] = 1.08;
    } else if (f < 0.70) {
      // Iconic warm tungsten-gold alpine headlamp ribbon
      hlCol[i * 3] = 1.0; hlCol[i * 3 + 1] = 0.79; hlCol[i * 3 + 2] = 0.40;
      hlBoost[i] = 1.10 + (f * 0.24);
    } else {
      // Crisp cool-white LED headlamp
      hlCol[i * 3] = 0.88; hlCol[i * 3 + 1] = 0.95; hlCol[i * 3 + 2] = 1.0;
      hlBoost[i] = 1.04 + ((f - 0.70) * 0.26);
    }
  }
  const hlGeo = new T.BufferGeometry();
  hlGeo.setAttribute('position', new T.BufferAttribute(hlPos, 3));
  hlGeo.setAttribute('aColor', new T.BufferAttribute(hlCol, 3));
  hlGeo.setAttribute('aPhase', new T.BufferAttribute(hlPhase, 1));
  hlGeo.setAttribute('aBoost', new T.BufferAttribute(hlBoost, 1));
  const hlTex = makePinpointHeadlampTexture(T, 64);
  const hlMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: T.AdditiveBlending,
    uniforms: {
      uOpacity: { value: 0.0 },
      uTime: { value: 0.0 },
      uPixelRatio: { value: Math.min(2, typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aPhase;
      attribute float aBoost;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vColor = aColor * aBoost;
        vTwinkle = 0.82 + 0.18 * sin(uTime * 3.1 + aPhase);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(32.0, -mvPos.z);
        // Delicate photographic starlight point size (6.2..13.5px): shimmering golden star-river, NEVER fat orbs!
        float pxSize = clamp((590.0 / dist) * aBoost, 6.2, 13.5) * uPixelRatio;
        gl_PointSize = position.y < -5000.0 ? 0.0 : pxSize;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv) * 2.0;
        if (d > 1.0) discard;
        // Tight sparkling pinpoint LED core + warm soft atmospheric star-halo + subtle 4-point diffraction star
        float core = exp(-d * d * 26.0);
        float halo = exp(-d * d * 5.0) * 0.66;
        float crossRay = exp(-abs(uv.x) * 30.0) * exp(-abs(uv.y) * 5.5) * 0.34
                       + exp(-abs(uv.y) * 30.0) * exp(-abs(uv.x) * 5.5) * 0.34;
        float intensity = (core * 2.35 + halo + crossRay) * vTwinkle;
        vec3 col = mix(vColor, vec3(1.0, 0.96, 0.86), core * 0.54) * intensity;
        float alpha = clamp((core + halo * 0.90 + crossRay) * uOpacity, 0.0, 1.0);
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
  });
  const headlampRiver = new T.Points(hlGeo, hlMat);
  headlampRiver.frustumCulled = false;
  root.add(headlampRiver);

  // Subtle slender distant climber silhouettes strictly beyond 115..210m (ZERO near or mid-ground black bollards!)
  const silGeo = new T.CapsuleGeometry(0.14, 0.94, 3, 5);
  silGeo.translate(0, 0.70, 0);
  const silMat = new T.MeshStandardMaterial({ color: 0x161b26, roughness: 0.95, metalness: 0.02 });
  const headlampSilhouettes = new T.InstancedMesh(silGeo, silMat, HEADLAMP_COUNT);
  headlampSilhouettes.frustumCulled = false;
  headlampSilhouettes.visible = false;
  root.add(headlampSilhouettes);
  const silDummy = new T.Object3D();
  disposables.push(hlGeo, hlTex, hlMat, silGeo, silMat, headlampSilhouettes);

  // 5. Player-Placed Stone Cairns (stacked volcanic/alpine cairn stones)
  const cairnGroup = new T.Group();
  root.add(cairnGroup);
  const cairnMat = new T.MeshStandardMaterial({ color: 0x5c544e, roughness: 0.92, metalness: 0.02 });
  const cairnCapMat = new T.MeshStandardMaterial({ color: 0xd94b2b, roughness: 0.72, metalness: 0.05 });
  const stoneGeoA = new T.DodecahedronGeometry(0.38, 0);
  const stoneGeoB = new T.DodecahedronGeometry(0.26, 0);
  const stoneGeoC = new T.DodecahedronGeometry(0.16, 0);
  disposables.push(cairnMat, cairnCapMat, stoneGeoA, stoneGeoB, stoneGeoC);
  const renderedCairnIds = new Set();

  function syncCairns(cairns) {
    for (const c of cairns || []) {
      if (renderedCairnIds.has(c.id)) continue;
      renderedCairnIds.add(c.id);
      const g = new T.Group();
      const y = groundAt(c.x, c.z);
      g.position.set(c.x, Number.isFinite(y) ? y - 0.05 : c.y, c.z);
      const s1 = new T.Mesh(stoneGeoA, cairnMat);
      s1.scale.set(1.2, 0.65, 1.1);
      s1.position.y = 0.18;
      const s2 = new T.Mesh(stoneGeoB, cairnMat);
      s2.scale.set(1.1, 0.68, 1.0);
      s2.position.y = 0.50;
      const s3 = new T.Mesh(stoneGeoC, cairnCapMat);
      s3.scale.set(1.0, 0.72, 1.0);
      s3.position.y = 0.72;
      g.add(s1, s2, s3);
      cairnGroup.add(g);
    }
  }

  // 6. Custom-Inscribed Summit Flag / Expedition Pennant (anchored in a 7-stone volcanic rock cairn!)
  const flagGroup = new T.Group();
  flagGroup.visible = false;
  root.add(flagGroup);
  const flagRockGeo = new T.SphereGeometry(0.24, 9, 7);
  const frPos = flagRockGeo.attributes.position;
  for (let i = 0; i < frPos.count; i++) {
    const vx = frPos.getX(i), vy = frPos.getY(i), vz = frPos.getZ(i);
    const jag = 0.88 + 0.18 * Math.sin(vx * 11.3 + vz * 8.7) * Math.cos(vy * 9.5);
    frPos.setXYZ(i, vx * jag, vy * 0.78 * jag, vz * jag);
  }
  flagRockGeo.computeVertexNormals();
  const flagRockMats = [
    new T.MeshStandardMaterial({ color: 0x5d5855, roughness: 0.94, metalness: 0.03 }),
    new T.MeshStandardMaterial({ color: 0x746d67, roughness: 0.92, metalness: 0.03 }),
    new T.MeshStandardMaterial({ color: 0x4b4847, roughness: 0.95, metalness: 0.04 }),
  ];
  const flagRockMat = flagRockMats[0];
  disposables.push(flagRockMats[1], flagRockMats[2]);
  const flagRocks = [
    [0.0, 0.11, 0.0, 1.32, 0.68, 1.24, 0.3],
    [0.29, 0.08, 0.11, 0.90, 0.58, 0.84, 1.1],
    [-0.27, 0.08, 0.16, 0.86, 0.56, 0.92, 2.2],
    [0.07, 0.08, -0.29, 0.94, 0.58, 0.82, 0.7],
    [-0.21, 0.07, -0.21, 0.80, 0.52, 0.78, 1.8],
    [0.14, 0.27, -0.07, 0.68, 0.48, 0.64, 2.6],
    [-0.12, 0.29, 0.10, 0.62, 0.46, 0.60, 0.4],
  ];
  for (let i = 0; i < flagRocks.length; i++) {
    const [rx, ry, rz, sx, sy, sz, rotY] = flagRocks[i];
    const stone = new T.Mesh(flagRockGeo, flagRockMats[i % flagRockMats.length]);
    stone.position.set(rx, ry, rz);
    stone.scale.set(sx, sy, sz);
    stone.rotation.set(rotY * 0.2, rotY, rotY * 0.15);
    stone.castShadow = true;
    stone.receiveShadow = true;
    flagGroup.add(stone);
  }
  const poleGeo = new T.CylinderGeometry(0.034, 0.046, 3.25, 8);
  const poleMat = new T.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.35, metalness: 0.7 });
  const poleMesh = new T.Mesh(poleGeo, poleMat);
  poleMesh.position.y = 1.62;
  poleMesh.castShadow = true;
  flagGroup.add(poleMesh);
  // Paired back-to-back opposing FrontSide banner faces:
  // Front uses flipNotch=false; Back uses flipNotch=true so BOTH read left-to-right AND BOTH keep hoist flush at pole X=0 & swallowtail notch at fly tip +X=2.1!
  const frontBannerGeo = new T.PlaneGeometry(2.1, 1.05, 14, 4);
  frontBannerGeo.translate(1.05, 0, 0.008);
  const backBannerGeo = new T.PlaneGeometry(2.1, 1.05, 14, 4);
  backBannerGeo.rotateY(Math.PI);
  backBannerGeo.translate(1.05, 0, -0.008);
  const bannerMatFront = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.65,
    metalness: 0.05,
    side: T.FrontSide,
    transparent: true,
    alphaTest: 0.1,
  });
  const bannerMatBack = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.65,
    metalness: 0.05,
    side: T.FrontSide,
    transparent: true,
    alphaTest: 0.1,
  });
  const frontBannerMesh = new T.Mesh(frontBannerGeo, bannerMatFront);
  frontBannerMesh.position.set(0.02, 2.58, 0);
  const backBannerMesh = new T.Mesh(backBannerGeo, bannerMatBack);
  backBannerMesh.position.set(0.02, 2.58, 0);
  flagGroup.add(frontBannerMesh, backBannerMesh);
  disposables.push(flagRockMat, flagRockGeo, poleGeo, poleMat, frontBannerGeo, backBannerGeo, bannerMatFront, bannerMatBack);

  let activeFlagInscription = null;
  let bannerTexFront = null;
  let bannerTexBack = null;
  const frontBaseZ = new Float32Array(frontBannerGeo.attributes.position.count);
  for (let i = 0; i < frontBaseZ.length; i++) frontBaseZ[i] = frontBannerGeo.attributes.position.getZ(i);
  const backBaseZ = new Float32Array(backBannerGeo.attributes.position.count);
  for (let i = 0; i < backBaseZ.length; i++) backBaseZ[i] = backBannerGeo.attributes.position.getZ(i);

  function syncSummitFlag(flagData) {
    if (!flagData) {
      flagGroup.visible = false;
      return;
    }
    flagGroup.visible = true;
    const summitAct = pack.acts?.at(-1);
    const summitPt = survey.routeAt(summitAct?.goalM ?? survey.totalRouteM);
    const tx = summitPt?.tangent?.[0] ?? 0;
    const tz = summitPt?.tangent?.[2] ?? -1;
    const rx = -tz;
    const rz = tx;
    const fx = flagData.x + tx * 2.1 + rx * 1.55;
    const fz = flagData.z + tz * 2.1 + rz * 1.55;
    const y = groundAt(fx, fz);
    flagGroup.position.set(fx, Number.isFinite(y) ? y - 0.05 : flagData.y, fz);
    // Orient banner broadside to the arrival camera (extending outward-right from the pole) so inscriptions stay legible from front & back!
    flagGroup.rotation.y = Math.atan2(-rz, rx);
    if (flagData.inscription !== activeFlagInscription) {
      activeFlagInscription = flagData.inscription;
      bannerTexFront?.dispose();
      bannerTexBack?.dispose();
      const baseOpts = {
        title: `${pack.shortName} · ${Math.round(pack.summitAltM).toLocaleString()}m`,
        inscription: flagData.inscription,
        accent: pack.summitCeremony?.accentColor || '#c92a22',
        emblem: pack.summitCeremony?.emblem || 'sun_ring',
      };
      bannerTexFront = makeSummitBannerTexture(T, { ...baseOpts, flipNotch: false });
      bannerTexBack = makeSummitBannerTexture(T, { ...baseOpts, flipNotch: true });
      bannerMatFront.map = bannerTexFront;
      bannerMatFront.needsUpdate = true;
      bannerMatBack.map = bannerTexBack;
      bannerMatBack.needsUpdate = true;
    }
  }

  // 7. Skill v11.0 Everest-Parity Fine Atmospheric Spindrift & Forest Air Motes (ZERO giant circular white mist orbs!)
  // Above snowline: 140 delicate crisp wind-whipped spindrift ice-snow crystals (size 0.22m -> photo-real night/dawn depth!)
  // Below treeline (daytime ONLY): ultra-delicate sunlit forest pollen/air motes (fades cleanly to 0 at night!)
  const MIST_COUNT = 140;
  const mistPos = new Float32Array(MIST_COUNT * 3);
  const mistSeeds = new Float32Array(MIST_COUNT * 4);
  for (let i = 0; i < MIST_COUNT; i++) {
    mistSeeds[i * 4] = (Math.random() - 0.5) * 44;     // local X
    mistSeeds[i * 4 + 1] = 0.4 + Math.random() * 7.5;  // height above ground
    mistSeeds[i * 4 + 2] = (Math.random() - 0.5) * 44; // local Z
    mistSeeds[i * 4 + 3] = 0.65 + Math.random() * 0.85; // speed mult
  }
  const mistGeo = new T.BufferGeometry();
  mistGeo.setAttribute('position', new T.BufferAttribute(mistPos, 3));
  const mistTex = makeSpindriftMoteTexture(T, 32);
  const mistMat = new T.PointsMaterial({
    color: 0xeaf2ff,
    map: mistTex,
    size: 0.24,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const airMistPoints = new T.Points(mistGeo, mistMat);
  airMistPoints.frustumCulled = false;
  airMistPoints.renderOrder = 3;
  root.add(airMistPoints);
  disposables.push(mistGeo, mistTex, mistMat);

  let clock = 0;

  function updateMistLayer(playerPos, nightFactor, panoramaActive) {
    if (!playerPos || panoramaActive) {
      airMistPoints.visible = false;
      return;
    }
    const px = playerPos[0], py = playerPos[1], pz = playerPos[2];
    const treeM = pack.biome?.treeLineM ?? 2340;
    const snowM = pack.biome?.snowLineM ?? 3340;
    const daylight = 1.0 - nightFactor;
    const forestZone = (1.0 - clamp((py - (treeM - 100)) / 240, 0, 1)) * clamp((daylight - 0.22) / 0.45, 0, 1);
    const ridgeZone = clamp((py - (snowM - 220)) / 360, 0, 1);
    const activeW = Math.max(forestZone * 0.55, ridgeZone * 0.85);
    if (activeW < 0.04) {
      airMistPoints.visible = false;
      return;
    }
    airMistPoints.visible = true;
    const isRidge = ridgeZone >= forestZone;
    // Crisp tiny snow spindrift grains on upper ridge (0.20..0.28m) vs subtle sunlit forest motes (0.14m) — ZERO giant fog circles!
    mistMat.size = isRidge ? 0.24 : 0.14;
    mistMat.opacity = activeW * (isRidge ? (0.34 + 0.24 * daylight) : (0.28 * daylight));
    if (isRidge) {
      mistMat.color.setRGB(0.76 + 0.22 * daylight, 0.82 + 0.14 * daylight, 0.92 + 0.06 * daylight);
    } else {
      mistMat.color.setRGB(0.95, 0.94, 0.86);
    }
    const driftX = isRidge ? 8.2 : 0.95;
    const driftZ = isRidge ? 2.8 : 0.45;
    const span = 44;
    for (let i = 0; i < MIST_COUNT; i++) {
      const sx = mistSeeds[i * 4];
      const sy = mistSeeds[i * 4 + 1];
      const sz = mistSeeds[i * 4 + 2];
      const sp = mistSeeds[i * 4 + 3];
      const ox = ((((sx + clock * driftX * sp) + span * 0.5) % span) + span) % span - span * 0.5;
      const oz = ((((sz + clock * driftZ * sp) + span * 0.5) % span) + span) % span - span * 0.5;
      const wx = px + ox;
      const wz = pz + oz;
      const gy = survey.sample(wx, wz);
      const baseH = Number.isFinite(gy) ? gy : py;
      const hOff = isRidge ? (0.35 + (sy / 7.5) * 4.8 + Math.sin(clock * 2.2 + i) * 0.22) : (0.7 + sy * 0.55 + Math.sin(clock * 0.8 + i) * 0.35);
      mistPos[i * 3] = wx;
      mistPos[i * 3 + 1] = baseH + hOff;
      mistPos[i * 3 + 2] = wz;
    }
    mistGeo.attributes.position.needsUpdate = true;
  }

  function update(dt, { ascState, nightFactor = 0, panoramaActive = false, playerPos = null } = {}) {
    clock += Math.min(0.1, dt || 0);
    if (!ascState) return;

    // 1. Crisp Golden Wind-Scan Vertical-Beveled Wave Curtain (hidden cleanly during Panorama!)
    if (!panoramaActive && ascState.scan?.active && ascState.scan.radiusM > 0.5) {
      scanRingMesh.visible = true;
      const rOuter = ascState.scan.radiusM;
      const rInner = Math.max(0.25, rOuter - 1.45);
      const ox = ascState.scan.origin[0];
      const oz = ascState.scan.origin[2];
      const frac = clamp(ascState.scan.timer / 2.8, 0, 1);
      ringMat.opacity = Math.sin(frac * Math.PI) * 0.54;
      const curtainH = 1.35 * (0.55 + 0.45 * Math.sin(frac * Math.PI));
      for (let i = 0; i < RING_SEGS; i++) {
        const ang = (i / RING_SEGS) * Math.PI * 2;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        const ix = ox + c * rInner;
        const iz = oz + s * rInner;
        const ex = ox + c * rOuter;
        const ez = oz + s * rOuter;
        const iy = groundHighAt(ix, iz);
        const ey = groundHighAt(ex, ez);
        const k = i * 6;
        // Inner edge hovers smoothly at ground clearance; outer crest rises into a luminous golden wind curtain!
        ringPos[k] = ix;
        ringPos[k + 1] = (Number.isFinite(iy) ? iy : ascState.scan.origin[1]) + 0.48;
        ringPos[k + 2] = iz;
        ringPos[k + 3] = ex;
        ringPos[k + 4] = (Number.isFinite(ey) ? ey : ascState.scan.origin[1]) + 0.55 + curtainH;
        ringPos[k + 5] = ez;
      }
      ringGeo.attributes.position.needsUpdate = true;
    } else {
      scanRingMesh.visible = false;
    }

    // 2. Expedition Route Ribbon (subtle luminous thread during aerial 3D Flyovers or Panorama overview — ZERO terrain clipping!)
    const wantRibbon = Boolean(ascState.flyover?.active || panoramaActive);
    const targetRibOp = ascState.flyover?.active ? 0.42 : panoramaActive ? 0.56 : 0.0;
    ribbonMat.opacity += (targetRibOp - ribbonMat.opacity) * Math.min(1, dt * 6.0);
    ribbonMesh.visible = wantRibbon && ribbonMat.opacity > 0.02;

    // 3. Grounded Physical Trail Signposts (zero blurry floating spheres; lantern brightens gently on Q scan!)
    const scanGlowBoost = ascState.scan?.active ? 1.55 : 0.65;
    markerCapGoldMat.emissiveIntensity = scanGlowBoost + Math.sin(clock * 2.4) * 0.15 + nightFactor * 1.1;
    markerCapJadeMat.emissiveIntensity = 0.45 + nightFactor * 0.65;
    for (let i = 0; i < wonderMarkers.length; i++) {
      const item = wonderMarkers[i];
      const dist = playerPos ? Math.hypot(item.x - playerPos[0], item.z - playerPos[2]) : 999;
      item.group.visible = dist < 210;
      const wantMat = item.w.discovered ? markerCapJadeMat : markerCapGoldMat;
      if (item.lantern.material !== wantMat) item.lantern.material = wantMat;
    }

    // 4. Skill v12.0 Night 96-Headlamp Star-River (光の列) — 3-band contour-hugging bidirectional switchbacks with HDR ShaderMaterial!
    const wantNightLights = clamp((nightFactor - 0.38) / 0.36, 0, 1);
    hlMat.uniforms.uOpacity.value = wantNightLights * 0.98;
    hlMat.uniforms.uTime.value = clock;
    headlampRiver.visible = wantNightLights > 0.02;
    headlampSilhouettes.visible = wantNightLights > 0.02;
    if (headlampRiver.visible) {
      const px = playerPos ? playerPos[0] : 0;
      const pz = playerPos ? playerPos[2] : 0;
      for (let i = 0; i < HEADLAMP_COUNT; i++) {
        const m = hlMeta[i];
        const segSpan = Math.max(20, m.segEnd - m.segStart);
        const bob = Math.sin(clock * 3.4 + m.phase) * 0.10;
        const stWalk = m.segStart + ((m.st - m.segStart + clock * m.speed) % segSpan);
        const walkFrac = clamp((stWalk - m.segStart) / segSpan, 0, 1);
        let dynSide = m.side;
        if (m.band === 1) {
          const postGate = clamp((walkFrac - 0.18) / 0.82, 0, 1);
          const contourDrift = upslopeSign * (postGate * postGate * (3 - 2 * postGate)) * upslopeDriftM;
          const zigzag = Math.sin(walkFrac * Math.PI * 6.5) * (4.2 + 6.4 * postGate);
          const jitter = ((i * 7) % 5 - 2) * 0.65;
          dynSide = contourDrift + zigzag + jitter;
        }
        const pt = survey.routeAt(stWalk);
        const rx = -pt.tangent[2];
        const rz = pt.tangent[0];
        const x = pt.x + rx * dynSide;
        const z = pt.z + rz * dynSide;
        const distToPlayer = playerPos ? Math.hypot(x - px, z - pz) : 100;
        // Real 3D rigged NPCs handle < 24m foreground climbers; sparkling starlight ribbon begins cleanly through the 9th-Station Torii!
        if (distToPlayer < 24) {
          hlPos[i * 3] = x;
          hlPos[i * 3 + 1] = -9999;
          hlPos[i * 3 + 2] = z;
          silDummy.position.set(x, -9999, z);
          silDummy.scale.set(0.001, 0.001, 0.001);
          silDummy.updateMatrix();
          headlampSilhouettes.setMatrixAt(i, silDummy.matrix);
          continue;
        }
        const gy = survey.sample(x, z);
        const baseY = Number.isFinite(gy) ? gy : pt.y;
        // Physically grounded at forehead height (+1.65m) on visible foreground/mid switchbacks; subtle distant crest lift only past 150m
        const crestLift = m.band === 1 ? 0.0 : clamp((distToPlayer - 145) / 260, 0, 1) * 2.20;
        hlPos[i * 3] = x;
        hlPos[i * 3 + 1] = baseY + 1.65 + crestLift + bob;
        hlPos[i * 3 + 2] = z;
        // Keep slender distant silhouettes strictly >= 115m so ZERO near/mid-ground black bollard pins EVER appear!
        if (distToPlayer >= 115 && distToPlayer < 210) {
          silDummy.position.set(x, baseY - 0.12 + bob * 0.5, z);
          silDummy.rotation.set(0, Math.atan2(pt.tangent[0], pt.tangent[2]), 0);
          silDummy.scale.set(1, 1, 1);
        } else {
          silDummy.position.set(x, -9999, z);
          silDummy.scale.set(0.001, 0.001, 0.001);
        }
        silDummy.updateMatrix();
        headlampSilhouettes.setMatrixAt(i, silDummy.matrix);
      }
      hlGeo.attributes.position.needsUpdate = true;
      headlampSilhouettes.instanceMatrix.needsUpdate = true;
    }

    // 5. Sync Cairns, Atmospheric Spindrift & Summit Flag wind cloth flutter
    syncCairns(ascState.userCairns);
    syncSummitFlag(ascState.summitFlag);
    updateMistLayer(playerPos, nightFactor, panoramaActive);
    if (flagGroup.visible) {
      const fAttr = frontBannerGeo.attributes.position;
      for (let i = 0; i < fAttr.count; i++) {
        const x = fAttr.getX(i);
        const y = fAttr.getY(i);
        const flex = clamp(x / 2.1, 0, 1);
        const flutter = Math.sin(clock * 7.8 - x * 3.6 + y * 1.4) * 0.16 * flex;
        fAttr.setZ(i, frontBaseZ[i] + flutter);
      }
      fAttr.needsUpdate = true;
      const bAttr = backBannerGeo.attributes.position;
      for (let i = 0; i < bAttr.count; i++) {
        const x = bAttr.getX(i);
        const y = bAttr.getY(i);
        const flex = clamp(x / 2.1, 0, 1);
        const flutter = Math.sin(clock * 7.8 - x * 3.6 + y * 1.4) * 0.16 * flex;
        bAttr.setZ(i, backBaseZ[i] + flutter);
      }
      bAttr.needsUpdate = true;
    }
  }

  return {
    root,
    update,
    dispose() {
      scene.remove(root);
      bannerTexFront?.dispose();
      bannerTexBack?.dispose();
      for (const d of disposables) d.dispose?.();
    },
  };
}
