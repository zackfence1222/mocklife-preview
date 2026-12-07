// Shared Procedural Paired PBR Architectural Material Factory (Skill v14.0)
// Generates crisp 512x512 paired Albedo + BumpMap procedural textures for global mountain landmarks
// (Valais gneiss masonry, aged lime plaster, weathered larch/cedar timber, split slate shingles,
// standing-seam zinc roofing, hammered alpine bronze, fractured natural rock) while sharing a single
// WebGL2 `customProgramCacheKey` (`mf-lm-shared-v13`) so total shader programs stay <= 85!

import {
  applyNpcAerialFog,
} from '../../../everest-npc-models.mjs?build=everest-ascent-116';

function makeSeededRnd(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createPairedCanvasTextures(T, size, drawPairFn, { repeat = [1, 1], disposables = null } = {}) {
  const cCol = document.createElement('canvas');
  const cBmp = document.createElement('canvas');
  cCol.width = cBmp.width = size;
  cCol.height = cBmp.height = size;
  const ctxCol = cCol.getContext('2d');
  const ctxBmp = cBmp.getContext('2d');
  ctxBmp.fillStyle = '#808080';
  ctxBmp.fillRect(0, 0, size, size);

  drawPairFn(ctxCol, ctxBmp, size, size);

  const map = new T.CanvasTexture(cCol);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(repeat[0], repeat[1]);
  map.needsUpdate = true;

  const bumpMap = new T.CanvasTexture(cBmp);
  bumpMap.colorSpace = T.NoColorSpace;
  bumpMap.wrapS = bumpMap.wrapT = T.RepeatWrapping;
  bumpMap.repeat.set(repeat[0], repeat[1]);
  bumpMap.needsUpdate = true;

  if (disposables) disposables.push(map, bumpMap);
  return { map, bumpMap };
}

export function createArchitecturalPbrLibrary(T, sky, disposables = [], cacheKey = 'mf-lm-shared-v13') {
  const makeMat = (opts) => {
    const mat = new T.MeshStandardMaterial(opts);
    applyNpcAerialFog(mat, sky, cacheKey);
    disposables.push(mat);
    return mat;
  };

  // 1. 512x512 Valais Cut Gneiss Stone Masonry (beveled stone blocks + recessed dark mortar grooves + quartz grain)
  const gneissPair = createPairedCanvasTextures(T, 512, (col, bmp, w, h) => {
    const rnd = makeSeededRnd(42191);
    col.fillStyle = '#484b52';
    col.fillRect(0, 0, w, h);
    bmp.fillStyle = '#282828';
    bmp.fillRect(0, 0, w, h);
    const rows = 14;
    const bh = h / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * bh;
      let x = (r % 2) * -28;
      while (x < w + 16) {
        const bw = 42 + Math.floor(rnd() * 58);
        const shade = 78 + Math.floor(rnd() * 48);
        const warm = Math.floor(rnd() * 14) - 5;
        col.fillStyle = `rgb(${shade + warm},${shade + 2},${shade + 7})`;
        col.fillRect(x + 3, y + 3, bw - 5, bh - 5);
        // Subtle sunlit top bevel & dark bottom recess
        col.fillStyle = 'rgba(235,238,244,0.18)';
        col.fillRect(x + 4, y + 3, bw - 7, 3);
        col.fillStyle = 'rgba(18,20,24,0.34)';
        col.fillRect(x + 4, y + bh - 5, bw - 7, 3);

        const bVal = 152 + Math.floor(rnd() * 72);
        bmp.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
        bmp.fillRect(x + 4, y + 4, bw - 7, bh - 7);
        // Internal mineral cleavage flecks
        for (let k = 0; k < 14; k++) {
          const px = x + 6 + rnd() * Math.max(4, bw - 12);
          const py = y + 6 + rnd() * Math.max(4, bh - 12);
          const sw = 2 + rnd() * 7;
          const sh = 1.5 + rnd() * 4;
          col.fillStyle = rnd() > 0.45 ? 'rgba(218,220,225,0.16)' : 'rgba(26,28,34,0.22)';
          col.fillRect(px, py, sw, sh);
          const bv = rnd() > 0.5 ? 220 : 108;
          bmp.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
          bmp.fillRect(px, py, sw, sh);
        }
        x += bw;
      }
    }
  }, { repeat: [2.4, 2.0], disposables });

  // 2. 512x512 Aged Alpine Limewash Plaster (hand-troweled stucco waves + subtle damp base patina)
  const plasterPair = createPairedCanvasTextures(T, 512, (col, bmp, w, h) => {
    const rnd = makeSeededRnd(81239);
    const bg = col.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, '#ede5d7');
    bg.addColorStop(0.74, '#e3dac8');
    bg.addColorStop(0.91, '#cabfae');
    bg.addColorStop(1.0, '#9b9387');
    col.fillStyle = bg;
    col.fillRect(0, 0, w, h);
    bmp.fillStyle = '#848484';
    bmp.fillRect(0, 0, w, h);

    for (let i = 0; i < 420; i++) {
      const rx = rnd() * w, ry = rnd() * h;
      const rw = 16 + rnd() * 48, rh = 8 + rnd() * 24;
      const s = 194 + Math.floor(rnd() * 44);
      col.fillStyle = `rgba(${s},${s - 6},${s - 16},0.22)`;
      col.fillRect(rx, ry, rw, rh);
      const bv = 104 + Math.floor(rnd() * 54);
      bmp.fillStyle = `rgba(${bv},${bv},${bv},0.24)`;
      bmp.fillRect(rx, ry, rw, rh);
    }
    for (let i = 0; i < 1600; i++) {
      const rx = rnd() * w, ry = rnd() * h;
      const bv = rnd() > 0.5 ? 168 : 96;
      col.fillStyle = rnd() > 0.5 ? 'rgba(244,238,228,0.16)' : 'rgba(130,122,110,0.14)';
      col.fillRect(rx, ry, 2 + rnd() * 5, 2 + rnd() * 5);
      bmp.fillStyle = `rgba(${bv},${bv},${bv},0.26)`;
      bmp.fillRect(rx, ry, 2 + rnd() * 4, 2 + rnd() * 4);
    }
    // Delicate rain wash patina under eaves & ground splash
    for (let i = 0; i < 64; i++) {
      const sx = rnd() * w;
      col.fillStyle = 'rgba(104,98,88,0.10)';
      col.fillRect(sx, 0, 2 + rnd() * 5, 36 + rnd() * 78);
      col.fillRect(sx, h - (34 + rnd() * 62), 3 + rnd() * 8, 64);
    }
  }, { repeat: [1.0, 1.0], disposables });

  // 3. 512x512 Sun-Darkened Valais Larch Timber Planks (rich horizontal grain + dark chamfered seams + wood knots)
  const larchPair = createPairedCanvasTextures(T, 512, (col, bmp, w, h) => {
    const rnd = makeSeededRnd(33917);
    col.fillStyle = '#4e3522';
    col.fillRect(0, 0, w, h);
    bmp.fillStyle = '#242424';
    bmp.fillRect(0, 0, w, h);
    const plankH = 32;
    for (let y = 0; y < h; y += plankH) {
      const v = 64 + Math.floor(rnd() * 34);
      col.fillStyle = `rgb(${v + 28},${v + 7},${v - 13})`;
      col.fillRect(0, y + 1, w, plankH - 3);
      const bv = 158 + Math.floor(rnd() * 36);
      bmp.fillStyle = `rgb(${bv},${bv},${bv})`;
      bmp.fillRect(0, y + 2, w, plankH - 4);
      // Fine longitudinal grain streaks
      for (let g = 0; g < 38; g++) {
        const gy = y + 2 + rnd() * (plankH - 5);
        col.fillStyle = rnd() > 0.45 ? 'rgba(22,12,6,0.22)' : 'rgba(165,122,78,0.14)';
        col.fillRect(0, gy, w, 1 + rnd() * 1.8);
        const gb = rnd() > 0.5 ? 196 : 112;
        bmp.fillStyle = `rgba(${gb},${gb},${gb},0.32)`;
        bmp.fillRect(0, gy, w, 1.2);
      }
      // Subtle timber knots
      if (rnd() > 0.45) {
        const kx = 28 + rnd() * (w - 56);
        const ky = y + plankH * 0.5;
        col.fillStyle = 'rgba(28,16,8,0.52)';
        col.beginPath(); col.ellipse(kx, ky, 9, 4.5, 0, 0, Math.PI * 2); col.fill();
        bmp.fillStyle = '#484848';
        bmp.beginPath(); bmp.ellipse(kx, ky, 8, 4, 0, 0, Math.PI * 2); bmp.fill();
      }
      // Deep plank joint groove
      col.fillStyle = 'rgba(18,10,5,0.72)';
      col.fillRect(0, y + plankH - 2, w, 2);
      bmp.fillStyle = '#181818';
      bmp.fillRect(0, y + plankH - 2, w, 3);
    }
  }, { repeat: [2.2, 2.0], disposables });

  // 4. 512x512 Overlapping Split Valais Slate Shingles
  const slatePair = createPairedCanvasTextures(T, 512, (col, bmp, w, h) => {
    const rnd = makeSeededRnd(61013);
    col.fillStyle = '#2d323b';
    col.fillRect(0, 0, w, h);
    bmp.fillStyle = '#262626';
    bmp.fillRect(0, 0, w, h);
    const rows = 16;
    const rh = h / rows;
    const cols = 10;
    const cw = w / cols;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + (r % 2) * (cw * 0.5);
        const v = 46 + Math.floor(rnd() * 28);
        col.fillStyle = `rgb(${v},${v + 4},${v + 11})`;
        col.fillRect(x + 2, y + 2, cw - 4, rh - 3);
        // Bright beveled bottom shingle lip catching alpine sun
        col.fillStyle = 'rgba(180,192,208,0.16)';
        col.fillRect(x + 3, y + rh - 4, cw - 6, 2);
        const bv = 138 + Math.floor(rnd() * 68);
        bmp.fillStyle = `rgb(${bv},${bv},${bv})`;
        bmp.fillRect(x + 2, y + 2, cw - 4, rh - 4);
        bmp.fillStyle = '#181818';
        bmp.fillRect(x, y + rh - 2, cw, 2.5);
      }
    }
  }, { repeat: [2.4, 2.2], disposables });

  // 5. 512x512 Brushed Alpine Standing-Seam Zinc Metal Roof
  const zincPair = createPairedCanvasTextures(T, 512, (col, bmp, w, h) => {
    const rnd = makeSeededRnd(77419);
    col.fillStyle = '#4e5662';
    col.fillRect(0, 0, w, h);
    bmp.fillStyle = '#707070';
    bmp.fillRect(0, 0, w, h);
    const ribStep = 32;
    for (let x = 0; x < w; x += ribStep) {
      const v = 74 + Math.floor(rnd() * 14);
      col.fillStyle = `rgb(${v},${v + 6},${v + 14})`;
      col.fillRect(x + 4, 0, ribStep - 6, h);
      // Raised crisp standing seam rib
      col.fillStyle = '#8b95a4';
      col.fillRect(x, 0, 3, h);
      col.fillStyle = '#252a32';
      col.fillRect(x + 3, 0, 2, h);
      bmp.fillStyle = '#f2f2f2';
      bmp.fillRect(x, 0, 3, h);
      bmp.fillStyle = '#303030';
      bmp.fillRect(x + 3, 0, 2, h);
    }
    // Subtle wind-scoured snow weathering streaks
    for (let i = 0; i < 220; i++) {
      col.fillStyle = 'rgba(215,224,235,0.06)';
      col.fillRect(rnd() * w, rnd() * h, 2, 18 + rnd() * 55);
    }
  }, { repeat: [3.0, 2.0], disposables });

  // 6. 512x512 Fractured Natural Valais Gneiss Rock (boulders, cairns, outcrops — ZERO mortar!)
  const naturalRockPair = createPairedCanvasTextures(T, 512, (col, bmp, w, h) => {
    const rnd = makeSeededRnd(91871);
    col.fillStyle = '#5f6369';
    col.fillRect(0, 0, w, h);
    bmp.fillStyle = '#808080';
    bmp.fillRect(0, 0, w, h);
    for (let i = 0; i < 820; i++) {
      const rx = rnd() * w, ry = rnd() * h;
      const radX = 8 + rnd() * 34, radY = 4 + rnd() * 16;
      const ang = rnd() * Math.PI;
      const shade = 52 + Math.floor(rnd() * 82);
      const warm = Math.floor(rnd() * 14) - 6;
      col.fillStyle = `rgba(${shade + warm},${shade + 1},${shade + 5},0.34)`;
      col.beginPath(); col.ellipse(rx, ry, radX, radY, ang, 0, Math.PI * 2); col.fill();
      const bv = 48 + Math.floor(rnd() * 165);
      bmp.fillStyle = `rgba(${bv},${bv},${bv},0.34)`;
      bmp.beginPath(); bmp.ellipse(rx, ry, radX, radY, ang, 0, Math.PI * 2); bmp.fill();
    }
    // Crisp quartz feldspar speckles + dark fracture lines
    for (let i = 0; i < 1400; i++) {
      const bright = rnd() > 0.40;
      const rx = rnd() * w, ry = rnd() * h;
      col.fillStyle = bright ? 'rgba(204,207,212,0.22)' : 'rgba(22,24,28,0.32)';
      col.fillRect(rx, ry, 1.5 + rnd() * 6, 1.5 + rnd() * 4.5);
      const bv = bright ? 225 : 28;
      bmp.fillStyle = `rgba(${bv},${bv},${bv},0.38)`;
      bmp.fillRect(rx, ry, 1.5 + rnd() * 5, 1.5 + rnd() * 4);
    }
    // Delicate natural alpine olive-gold rock lichen accents
    for (let i = 0; i < 85; i++) {
      col.fillStyle = 'rgba(132,144,72,0.20)';
      col.beginPath(); col.arc(rnd() * w, rnd() * h, 3 + rnd() * 8, 0, Math.PI * 2); col.fill();
    }
  }, { repeat: [1.6, 1.6], disposables });

  // 7. 512x512 Hammered Weathered Alpine Bronze (summit crosses, plaques, Panoramatafel dials)
  const bronzePair = createPairedCanvasTextures(T, 512, (col, bmp, w, h) => {
    const rnd = makeSeededRnd(55109);
    col.fillStyle = '#755a36';
    col.fillRect(0, 0, w, h);
    bmp.fillStyle = '#848484';
    bmp.fillRect(0, 0, w, h);
    for (let i = 0; i < 650; i++) {
      const rx = rnd() * w, ry = rnd() * h, rad = 4 + rnd() * 14;
      const verdigris = rnd() < 0.16;
      col.fillStyle = verdigris
        ? 'rgba(72,118,98,0.18)'
        : (rnd() > 0.5 ? 'rgba(156,122,74,0.20)' : 'rgba(54,39,22,0.22)');
      col.beginPath(); col.arc(rx, ry, rad, 0, Math.PI * 2); col.fill();
      const bv = 95 + Math.floor(rnd() * 80);
      bmp.fillStyle = `rgba(${bv},${bv},${bv},0.28)`;
      bmp.beginPath(); bmp.arc(rx, ry, rad, 0, Math.PI * 2); bmp.fill();
    }
  }, { repeat: [1.4, 1.4], disposables });

  return {
    gneissMat: makeMat({ map: gneissPair.map, bumpMap: gneissPair.bumpMap, bumpScale: 0.045, roughness: 0.88, metalness: 0.06 }),
    naturalRockMat: makeMat({ map: naturalRockPair.map, bumpMap: naturalRockPair.bumpMap, bumpScale: 0.055, roughness: 0.92, metalness: 0.05 }),
    plasterMat: makeMat({ map: plasterPair.map, bumpMap: plasterPair.bumpMap, bumpScale: 0.022, roughness: 0.85, metalness: 0.02 }),
    larchMat: makeMat({ map: larchPair.map, bumpMap: larchPair.bumpMap, bumpScale: 0.036, roughness: 0.82, metalness: 0.05 }),
    darkWoodMat: makeMat({ map: larchPair.map, bumpMap: larchPair.bumpMap, bumpScale: 0.028, color: 0x7a6048, roughness: 0.86, metalness: 0.05 }),
    slateMat: makeMat({ map: slatePair.map, bumpMap: slatePair.bumpMap, bumpScale: 0.042, roughness: 0.74, metalness: 0.16 }),
    metalRoofMat: makeMat({ map: zincPair.map, bumpMap: zincPair.bumpMap, bumpScale: 0.032, roughness: 0.46, metalness: 0.54 }),
    bronzeMat: makeMat({ map: bronzePair.map, bumpMap: bronzePair.bumpMap, bumpScale: 0.024, roughness: 0.38, metalness: 0.78 }),
    copperMat: makeMat({ color: 0x5c7f6e, bumpMap: bronzePair.bumpMap, bumpScale: 0.018, roughness: 0.48, metalness: 0.68 }),
    glassDarkMat: makeMat({ color: 0x162536, roughness: 0.14, metalness: 0.78 }),
  };
}
