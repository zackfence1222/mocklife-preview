// Shared Reusable AAA Botanical Feathered Alpine Conifer Forest & Ground-Contact AO Shadow Factory (Skill v13.1)
// Extracts Fuji's blind-critic-proven 3-species multi-tier feathered conifer & slope-aligned contact-shadow system
// into a parameterized global mountain engine module so ANY mountain worldwide (Alps, Rockies, Japan, Andes, Himalayas)
// renders tall, lush, non-cloned subalpine conifer woods (10–17 m) with ZERO miniature stacked-cone toy trees!

import { applyNpcAerialFog } from '../../../everest-npc-models.mjs?build=everest-ascent-116';

function makeCanvasTex(T, w, h, drawFn) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.ClampToEdgeWrapping;
  tex.wrapT = T.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function paintNeedleSpray(ctx, tr, x0, y0, x1, y1, widthPx, color) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.4, widthPx * 0.24);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  const steps = Math.max(5, Math.floor(len / 5.5));
  for (let s = 0; s <= steps; s++) {
    const frac = s / steps;
    const bx = x0 + dx * frac;
    const by = y0 + dy * frac;
    const env = Math.sin(Math.min(1, frac * 0.92 + 0.08) * Math.PI);
    const nLen = widthPx * (0.45 + 0.85 * env) * (0.72 + tr() * 0.55);
    for (const dir of [-1, 1]) {
      const tipX = bx + ux * (nLen * 0.68) + px * (dir * nLen * 0.82) + (tr() - 0.5) * 3.5;
      const tipY = by + uy * (nLen * 0.68) + py * (dir * nLen * 0.82) + nLen * 0.22;
      const baseW = Math.max(1.5, nLen * 0.22);
      ctx.beginPath();
      ctx.moveTo(bx - ux * baseW, by - uy * baseW);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(bx + ux * baseW * 1.4, by + uy * baseW * 1.4);
      ctx.closePath();
      ctx.fill();
    }
  }
}

const STYLE_PRESETS = {
  swiss_valais: [
    // 0: Alpine Norway Spruce (Picea abies) — rich deep emerald-pine draped boughs
    { seed: 71865, shape: 'spruce', rMul: 0.58, gBase: 68, bMul: 0.48, spanMult: 0.96, droopMult: 1.12, leanX: 0.008 },
    // 1: Swiss Stone Pine (Pinus cembra / Arve) — broad irregular wind-sculpted dark olive alpine crown
    { seed: 84478, shape: 'broad', rMul: 0.62, gBase: 72, bMul: 0.46, spanMult: 1.14, droopMult: 1.20, leanX: 0.022 },
    // 2: European Larch (Larix decidua) — tall graceful Valais conifer with sunlit warm yellow-olive needles
    { seed: 53260, shape: 'spire', rMul: 0.78, gBase: 86, bMul: 0.42, spanMult: 0.84, droopMult: 0.92, leanX: -0.015 },
  ],
  subalpine_fir: [
    { seed: 77341, shape: 'spruce', rMul: 0.57, gBase: 62, bMul: 0.47, spanMult: 1.00, droopMult: 1.00, leanX: 0.008 },
    { seed: 89123, shape: 'broad', rMul: 0.59, gBase: 64, bMul: 0.47, spanMult: 1.12, droopMult: 1.24, leanX: 0.024 },
    { seed: 53219, shape: 'spire', rMul: 0.64, gBase: 72, bMul: 0.47, spanMult: 0.78, droopMult: 0.82, leanX: -0.016 },
  ],
};

function buildSpeciesTexture(T, spec) {
  return makeCanvasTex(T, 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    let ts = spec.seed;
    const tr = () => { ts = (Math.imul(1664525, ts) + 1013904223) >>> 0; return ts / 4294967296; };

    const { shape, rMul, gBase, bMul, spanMult, droopMult, leanX } = spec;

    // Grounded bark trunk strictly in bottom 22% behind drooping lower boughs
    const trunkGrad = ctx.createLinearGradient(w * 0.47, 0, w * 0.53, 0);
    trunkGrad.addColorStop(0, '#2e2016');
    trunkGrad.addColorStop(0.55, '#523b27');
    trunkGrad.addColorStop(1, '#241810');
    ctx.fillStyle = trunkGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.476, h * 0.99);
    ctx.lineTo(w * (0.489 + leanX * 0.3), h * 0.76);
    ctx.lineTo(w * (0.511 + leanX * 0.3), h * 0.76);
    ctx.lineTo(w * 0.524, h * 0.99);
    ctx.closePath();
    ctx.fill();

    const tiers = shape === 'spire' ? 16 : shape === 'broad' ? 12 : 14;
    for (let t = 0; t < tiers; t++) {
      const u = t / (tiers - 1);
      const yBase = h * (0.90 - u * (shape === 'spire' ? 0.85 : 0.81));
      const cxTier = w * (0.5 + leanX * u * 1.4 + Math.sin(t * 2.1 + spec.seed) * 0.014);
      const leftAsym = 0.84 + 0.34 * tr() - (shape === 'broad' && (t === 5 || t === 8) ? 0.22 : 0);
      const rightAsym = 0.84 + 0.34 * tr() - (shape === 'broad' && (t === 3 || t === 7) ? 0.20 : 0);
      const baseSpan = w * (0.43 * spanMult * Math.pow(1.0 - u * (shape === 'broad' ? 0.80 : 0.89), shape === 'broad' ? 0.76 : 0.88) + 0.026);
      const droop = h * (0.078 * droopMult * (1.0 - u * 0.58));

      // Pass 1: shadowed inner evergreen fronds
      const innerCount = 9 + Math.floor((1.0 - u) * 10);
      for (let f = 0; f < innerCount; f++) {
        const side = (f / (innerCount - 1)) * 2 - 1;
        const asym = side < 0 ? leftAsym : rightAsym;
        const reach = baseSpan * asym * (0.44 + tr() * 0.56);
        const x1 = cxTier + side * reach;
        const y1 = yBase + Math.abs(side) * droop * (0.82 + tr() * 0.45) + (tr() - 0.5) * 13;
        const g = Math.max(26, Math.floor((gBase * 0.62 + u * 22) * (0.84 + tr() * 0.26)));
        paintNeedleSpray(ctx, tr, cxTier + side * 2, yBase - 4, x1, y1, 13.2 - u * 5.6, `rgb(${Math.floor(g * rMul)},${g},${Math.floor(g * bMul)})`);
      }

      // Pass 2: rich mid-foliage boughs
      const midCount = 10 + Math.floor((1.0 - u) * 12);
      for (let f = 0; f < midCount; f++) {
        const side = (f / (midCount - 1)) * 2 - 1;
        const asym = side < 0 ? leftAsym : rightAsym;
        const reach = baseSpan * asym * (0.34 + tr() * 0.70);
        const x1 = cxTier + side * reach;
        const y1 = yBase - 4 + Math.abs(side) * droop * (0.66 + tr() * 0.46) + (tr() - 0.5) * 12;
        const g = Math.max(38, Math.floor((gBase + u * 28) * (0.86 + tr() * 0.26)));
        const r = Math.min(210, Math.floor(g * (rMul + 0.04 + tr() * 0.05)));
        paintNeedleSpray(ctx, tr, cxTier + side * 2, yBase - 8, x1, y1, 10.5 - u * 4.6, `rgb(${r},${g},${Math.floor(g * bMul)})`);
      }

      // Pass 3: sunlit outer needle tips
      const tipCount = 8 + Math.floor((1.0 - u) * 8);
      for (let f = 0; f < tipCount; f++) {
        const side = (f / (tipCount - 1)) * 2 - 1;
        const asym = side < 0 ? leftAsym : rightAsym;
        const reach = baseSpan * asym * (0.28 + tr() * 0.72);
        const x1 = cxTier + side * reach;
        const y1 = yBase - 9 + Math.abs(side) * droop * (0.48 + tr() * 0.36) + (tr() - 0.5) * 9;
        const sunBias = 0.86 + u * 0.24 + (side < 0.15 ? 0.10 : -0.05) + tr() * 0.14;
        const g = Math.min(205, Math.max(58, Math.floor((gBase * 1.48) * sunBias)));
        const r = Math.min(198, Math.floor(g * (rMul + 0.10 + tr() * 0.06)));
        paintNeedleSpray(ctx, tr, cxTier + side * reach * 0.24, yBase - 12, x1, y1, 8.0 - u * 3.0, `rgb(${r},${g},${Math.floor(g * bMul)})`);
      }
    }

    const tipCx = w * (0.5 + leanX * 1.45);
    const tipG = Math.min(175, Math.floor(gBase * 1.42));
    const tipCol = `rgb(${Math.floor(tipG * (rMul + 0.06))},${tipG},${Math.floor(tipG * bMul)})`;
    if (shape === 'broad') {
      paintNeedleSpray(ctx, tr, tipCx, h * 0.18, tipCx - w * 0.045, h * 0.06, 11.0, tipCol);
      paintNeedleSpray(ctx, tr, tipCx, h * 0.16, tipCx + w * 0.05, h * 0.07, 10.2, tipCol);
      paintNeedleSpray(ctx, tr, tipCx, h * 0.15, tipCx + w * 0.005, h * 0.04, 9.2, tipCol);
    } else {
      paintNeedleSpray(ctx, tr, tipCx, h * 0.16, tipCx, h * 0.022, 10.5, tipCol);
      paintNeedleSpray(ctx, tr, tipCx, h * 0.12, tipCx - w * 0.042, h * 0.06, 7.6, tipCol);
      paintNeedleSpray(ctx, tr, tipCx, h * 0.12, tipCx + w * 0.042, h * 0.06, 7.6, tipCol);
    }
  });
}

function buildBoughFanTex(T, style) {
  const isValais = style === 'swiss_valais';
  return makeCanvasTex(T, 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    let bs = 88421;
    const br = () => { bs = (Math.imul(1664525, bs) + 1013904223) >>> 0; return bs / 4294967296; };
    ctx.strokeStyle = '#3b291b';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.96);
    ctx.lineTo(w * 0.5, h * 0.14);
    ctx.stroke();
    for (let i = 0; i < 18; i++) {
      const u = i / 17;
      const side = i % 2 === 0 ? -1 : 1;
      const y0 = h * (0.90 - u * 0.72);
      const reach = w * (0.44 * Math.sin(Math.min(1, u * 0.86 + 0.14) * Math.PI) + 0.06);
      const x1 = w * 0.5 + side * reach * (0.72 + br() * 0.32);
      const y1 = y0 - h * (0.10 + (1 - u) * 0.08) + (br() - 0.5) * 16;
      const g = Math.floor((isValais ? 70 : 62) + u * 28 + br() * 14);
      paintNeedleSpray(ctx, br, w * 0.5, y0, x1, y1, 16 - u * 6, `rgb(${Math.floor(g * 0.64)},${g},${Math.floor(g * 0.48)})`);
    }
    for (let i = 0; i < 20; i++) {
      const u = i / 19;
      const side = i % 2 === 0 ? 1 : -1;
      const y0 = h * (0.88 - u * 0.74);
      const reach = w * (0.42 * Math.sin(Math.min(1, u * 0.88 + 0.12) * Math.PI) + 0.05);
      const x1 = w * 0.5 + side * reach * (0.68 + br() * 0.36);
      const y1 = y0 - h * (0.11 + (1 - u) * 0.07) + (br() - 0.5) * 14;
      const g = Math.floor((isValais ? 102 : 92) + u * 34 + br() * 18);
      paintNeedleSpray(ctx, br, w * 0.5, y0, x1, y1, 14 - u * 5, `rgb(${Math.floor(g * 0.68)},${g},${Math.floor(g * 0.48)})`);
    }
    for (let i = 0; i < 14; i++) {
      const u = i / 13;
      const side = i % 2 === 0 ? -1 : 1;
      const y0 = h * (0.82 - u * 0.68);
      const reach = w * (0.38 * Math.sin(Math.min(1, u * 0.90 + 0.10) * Math.PI) + 0.04);
      const x1 = w * 0.5 + side * reach * (0.72 + br() * 0.30);
      const y1 = y0 - h * 0.12 + (br() - 0.5) * 10;
      const g = Math.min(220, Math.floor((isValais ? 132 : 122) + u * 32 + br() * 18));
      paintNeedleSpray(ctx, br, w * 0.5 + side * reach * 0.22, y0 - 6, x1, y1, 11 - u * 4, `rgb(${Math.floor(g * 0.72)},${g},${Math.floor(g * 0.46)})`);
    }
    paintNeedleSpray(ctx, br, w * 0.5, h * 0.34, w * 0.5, h * 0.04, 15, isValais ? '#789d56' : '#689252');
  });
}

function buildCrossedCrownGeo(T, planes, heightM, radiusM) {
  const pos = [];
  const norm = [];
  const uv = [];
  const idx = [];
  for (let k = 0; k < planes; k++) {
    const a = (k * Math.PI) / planes;
    const dx = Math.cos(a) * radiusM;
    const dz = Math.sin(a) * radiusM;
    const nx = dx / radiusM;
    const nz = dz / radiusM;
    const fBase = pos.length / 3;
    pos.push(-dx, 0.0, -dz, dx, 0.0, dz, dx, heightM, dz, -dx, heightM, -dz);
    norm.push(
      -nx * 0.36, 0.80, -nz * 0.36,
      nx * 0.36, 0.80, nz * 0.36,
      nx * 0.14, 0.98, nz * 0.14,
      -nx * 0.14, 0.98, -nz * 0.14,
    );
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(fBase, fBase + 1, fBase + 2, fBase, fBase + 2, fBase + 3);
    const bBase = pos.length / 3;
    pos.push(dx, 0.0, dz, -dx, 0.0, -dz, -dx, heightM, -dz, dx, heightM, dz);
    norm.push(
      nx * 0.36, 0.80, nz * 0.36,
      -nx * 0.36, 0.80, -nz * 0.36,
      -nx * 0.14, 0.98, -nz * 0.14,
      nx * 0.14, 0.98, nz * 0.14,
    );
    uv.push(1, 0, 0, 0, 0, 1, 1, 1);
    idx.push(bBase, bBase + 1, bBase + 2, bBase, bBase + 2, bBase + 3);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

function buildDrapedBoughsGeo(T) {
  const pos = [];
  const norm = [];
  const uv = [];
  const idx = [];
  const addDoubleQuad = (p0, p1, p2, p3, n0, n1, n2, n3) => {
    const f = pos.length / 3;
    pos.push(...p0, ...p1, ...p2, ...p3);
    norm.push(...n0, ...n1, ...n2, ...n3);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(f, f + 1, f + 2, f, f + 2, f + 3);
    const b = pos.length / 3;
    pos.push(...p1, ...p0, ...p3, ...p2);
    norm.push(...n1, ...n0, ...n3, ...n2);
    uv.push(1, 0, 0, 0, 0, 1, 1, 1);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  const tiers = [
    { y: 2.5, n: 5, len: 3.15, w: 2.35, droop: 1.75, rot0: 0.15 },
    { y: 4.9, n: 5, len: 2.45, w: 1.88, droop: 1.40, rot0: 0.80 },
    { y: 7.2, n: 4, len: 1.80, w: 1.40, droop: 1.00, rot0: 0.45 },
  ];
  for (let ti = 0; ti < tiers.length; ti++) {
    const t = tiers[ti];
    for (let k = 0; k < t.n; k++) {
      const az = t.rot0 + (k / t.n) * Math.PI * 2 + Math.sin(ti * 3.1 + k * 1.7) * 0.18;
      const ca = Math.cos(az);
      const sa = Math.sin(az);
      const rx = -sa;
      const rz = ca;
      const hw = t.w * 0.5;
      const yMid = t.y + 0.34;
      const yTip = t.y - t.droop + (k % 2 === 0 ? 0.15 : -0.12);
      const p0 = [ca * 0.18 - rx * (hw * 0.48), yMid, sa * 0.18 - rz * (hw * 0.48)];
      const p1 = [ca * 0.18 + rx * (hw * 0.48), yMid, sa * 0.18 + rz * (hw * 0.48)];
      const p2 = [ca * t.len + rx * hw, yTip, sa * t.len + rz * hw];
      const p3 = [ca * t.len - rx * hw, yTip, sa * t.len - rz * hw];
      const nOut = [ca * 0.42, 0.86, sa * 0.42];
      const nIn = [ca * 0.22, 0.94, sa * 0.22];
      addDoubleQuad(p0, p1, p2, p3, nIn, nIn, nOut, nOut);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

/**
 * Builds an AAA multi-species feathered alpine conifer grove with 3D draped hero trees,
 * dense feathered backdrop groves, and slope-aligned ground-contact AO shadow discs under every tree.
 */
export function buildAlpineConiferForest({
  T,
  sky,
  cluster,
  survey,
  ptOnRoute,
  groundAt,
  style = 'swiss_valais',
  heroSpots = [],
  groves = [],
  backdropCount = 340,
  minAltM = 2000,
  maxAltM = 2700,
  treelineFadeStartM = 2620,
  excludeFn = null,
  seed = 18653,
  disposables = [],
  nightGlowMats = [],
}) {
  const specs = STYLE_PRESETS[style] || STYLE_PRESETS.swiss_valais;
  const fogKey = `mf-flora-${style}-v13`;

  const speciesTextures = specs.map((sp) => buildSpeciesTexture(T, sp));
  const boughTex = buildBoughFanTex(T, style);

  const shadowTex = makeCanvasTex(T, 128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.04, w * 0.5, h * 0.5, w * 0.49);
    g.addColorStop(0.0, 'rgba(10,16,8,0.62)');
    g.addColorStop(0.52, 'rgba(12,20,10,0.34)');
    g.addColorStop(1.0, 'rgba(12,20,10,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  const crownMats = speciesTextures.map((tex) => {
    const mat = new T.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.35,
      side: T.FrontSide,
      roughness: 0.94,
      metalness: 0.0,
      emissive: new T.Color('#0c180a'),
      emissiveIntensity: 0.10,
    });
    applyNpcAerialFog(mat, sky, fogKey);
    nightGlowMats.push({ mat, dayIntensity: 0.10, nightIntensity: 0.0 });
    return mat;
  });

  const boughMat = new T.MeshStandardMaterial({
    map: boughTex,
    alphaTest: 0.34,
    side: T.FrontSide,
    roughness: 0.93,
    metalness: 0.0,
    emissive: new T.Color('#0c180a'),
    emissiveIntensity: 0.10,
  });
  applyNpcAerialFog(boughMat, sky, fogKey);
  nightGlowMats.push({ mat: boughMat, dayIntensity: 0.10, nightIntensity: 0.0 });

  const trunkMat = new T.MeshStandardMaterial({
    color: new T.Color('#5a422e'),
    roughness: 0.95,
    metalness: 0.0,
  });
  applyNpcAerialFog(trunkMat, sky, fogKey);

  const shadowMat = new T.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });

  const heroTrunkGeo = new T.CylinderGeometry(0.14, 0.25, 1.25, 7, 1);
  heroTrunkGeo.translate(0, 0.60, 0);
  const heroCrownGeo = buildCrossedCrownGeo(T, 6, 12.6, 4.5);
  const heroBoughGeo = buildDrapedBoughsGeo(T);
  const backdropCrownGeo = buildCrossedCrownGeo(T, 3, 12.2, 4.3);
  const shadowDiscGeo = new T.PlaneGeometry(1, 1);
  shadowDiscGeo.rotateX(-Math.PI * 0.5);

  disposables.push(
    ...speciesTextures, boughTex, shadowTex,
    ...crownMats, boughMat, trunkMat, shadowMat,
    heroTrunkGeo, heroCrownGeo, heroBoughGeo, backdropCrownGeo, shadowDiscGeo,
  );

  let s = seed >>> 0;
  const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };

  const dummy = new T.Object3D();
  const col = new T.Color();
  const upAxis = new T.Vector3(0, 1, 0);
  const nVec = new T.Vector3();
  const qSlope = new T.Quaternion();
  const shadowRecords = [];

  const palette = style === 'swiss_valais'
    ? ['#8ca06e', '#768d5e', '#9fb074', '#698055', '#829968', '#a8b470']
    : ['#768c64', '#647a54', '#80966c', '#5b714d', '#6e845c', '#546a46'];

  // Layer A: Closest Hero 3D Multi-Bough Conifers (exact placements framing trail & landmarks)
  if (heroSpots.length > 0) {
    const heroBuckets = [[], [], []];
    const heroTrunks = new T.InstancedMesh(heroTrunkGeo, trunkMat, heroSpots.length);
    const heroBoughs = new T.InstancedMesh(heroBoughGeo, boughMat, heroSpots.length);
    heroTrunks.frustumCulled = false;
    heroBoughs.frustumCulled = false;

    const resolvedHero = [];
    for (let i = 0; i < heroSpots.length; i++) {
      const [st, side, scRaw, vIdxRaw] = heroSpots[i];
      const p = ptOnRoute(st, side);
      const y = groundAt(p.x, p.z);
      if (!Number.isFinite(y)) continue;
      const vIdx = (vIdxRaw ?? (i % 3)) % 3;
      const sc = scRaw || 1.0;
      const yaw = rnd() * Math.PI * 2;
      resolvedHero.push({ x: p.x, y, z: p.z, sc, yaw, vIdx, colorHex: palette[i % palette.length] });
      heroBuckets[vIdx].push(resolvedHero.length - 1);
    }

    for (let i = 0; i < resolvedHero.length; i++) {
      const h = resolvedHero[i];
      dummy.position.set(h.x, h.y - 0.34, h.z);
      dummy.rotation.set((rnd() - 0.5) * 0.05, h.yaw, (rnd() - 0.5) * 0.05);
      dummy.scale.set(h.sc, h.sc, h.sc);
      dummy.updateMatrix();
      heroTrunks.setMatrixAt(i, dummy.matrix);
      heroBoughs.setMatrixAt(i, dummy.matrix);
      col.set(h.colorHex);
      heroBoughs.setColorAt(i, col);
      shadowRecords.push({ x: h.x, y: h.y, z: h.z, r: 7.4 * h.sc });
    }
    heroTrunks.count = resolvedHero.length;
    heroBoughs.count = resolvedHero.length;
    heroTrunks.instanceMatrix.needsUpdate = true;
    heroBoughs.instanceMatrix.needsUpdate = true;
    if (heroBoughs.instanceColor) heroBoughs.instanceColor.needsUpdate = true;
    cluster.add(heroTrunks, heroBoughs);

    for (let v = 0; v < 3; v++) {
      const bucket = heroBuckets[v];
      if (!bucket.length) continue;
      const inst = new T.InstancedMesh(heroCrownGeo, crownMats[v], bucket.length);
      inst.frustumCulled = false;
      for (let bi = 0; bi < bucket.length; bi++) {
        const h = resolvedHero[bucket[bi]];
        dummy.position.set(h.x, h.y - 0.36, h.z);
        dummy.rotation.set(0, h.yaw, 0);
        dummy.scale.set(h.sc * (0.94 + rnd() * 0.14), h.sc, h.sc * (0.94 + rnd() * 0.14));
        dummy.updateMatrix();
        inst.setMatrixAt(bi, dummy.matrix);
        col.set(h.colorHex);
        inst.setColorAt(bi, col);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      cluster.add(inst);
    }
  }

  // Layer B: Dense Organic Clustered Feathered Backdrop Conifer Groves (3 distinct botanical species)
  const bgBuckets = [[], [], []];
  let placed = 0;
  let attempts = 0;
  while (placed < backdropCount && attempts < backdropCount * 14) {
    attempts++;
    let st;
    let side;
    if (groves.length > 0 && rnd() < 0.86) {
      const g = groves[Math.floor(rnd() * groves.length)];
      const a = rnd() * Math.PI * 2;
      const r = Math.pow(rnd(), 0.72);
      st = g.st + Math.cos(a) * g.rSt * r;
      side = g.side + Math.sin(a) * g.rSide * r;
    } else {
      st = -42 + rnd() * 340;
      side = (rnd() > 0.48 ? 1 : -1) * (13.0 + rnd() * 78.0);
    }
    if (excludeFn && excludeFn(st, side)) continue;
    const p = ptOnRoute(st, side);
    const y = groundAt(p.x, p.z);
    if (!Number.isFinite(y) || y < minAltM || y > maxAltM) continue;
    const altShrink = Math.max(0.54, 1.0 - Math.max(0, y - treelineFadeStartM) / 105);
    const sc = (0.72 + rnd() * 0.62) * altShrink;
    const vIdx = Math.floor(rnd() * 3);
    bgBuckets[vIdx].push({
      x: p.x,
      y,
      z: p.z,
      sc,
      yaw: rnd() * Math.PI * 2,
      leanX: (rnd() - 0.5) * 0.06,
      leanZ: (rnd() - 0.5) * 0.06,
      colorHex: palette[Math.floor(rnd() * palette.length)],
    });
    shadowRecords.push({ x: p.x, y, z: p.z, r: 6.8 * sc });
    placed++;
  }

  for (let v = 0; v < 3; v++) {
    const list = bgBuckets[v];
    if (!list.length) continue;
    const inst = new T.InstancedMesh(backdropCrownGeo, crownMats[v], list.length);
    inst.frustumCulled = false;
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      dummy.position.set(t.x, t.y - 0.42, t.z);
      dummy.rotation.set(t.leanX, t.yaw, t.leanZ);
      dummy.scale.set(t.sc * (0.90 + rnd() * 0.22), t.sc, t.sc * (0.90 + rnd() * 0.22));
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      col.set(t.colorHex);
      inst.setColorAt(i, col);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    cluster.add(inst);
  }

  // Layer C: Slope-Aligned Soft Ground-Contact AO Shadow Discs under EVERY tree (ZERO floating trees!)
  if (shadowRecords.length > 0) {
    const shadowMesh = new T.InstancedMesh(shadowDiscGeo, shadowMat, shadowRecords.length);
    shadowMesh.frustumCulled = false;
    shadowMesh.renderOrder = 1;
    for (let i = 0; i < shadowRecords.length; i++) {
      const sr = shadowRecords[i];
      const n = survey?.normalAt ? survey.normalAt(sr.x, sr.z, 3.0) : [0, 1, 0];
      nVec.set(n[0], Math.max(0.45, n[1]), n[2]).normalize();
      qSlope.setFromUnitVectors(upAxis, nVec);
      dummy.position.set(sr.x, sr.y + 0.14, sr.z);
      dummy.quaternion.copy(qSlope);
      dummy.scale.set(sr.r, 1, sr.r);
      dummy.updateMatrix();
      shadowMesh.setMatrixAt(i, dummy.matrix);
    }
    shadowMesh.instanceMatrix.needsUpdate = true;
    cluster.add(shadowMesh);
  }

  return { heroCount: heroSpots.length, backdropCount: placed, shadowCount: shadowRecords.length };
}
