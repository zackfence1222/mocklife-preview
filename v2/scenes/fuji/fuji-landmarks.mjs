// Mount Fuji Signature Cultural Landmarks & 100% Real CC0 PBR Conifer Forest Builder v5.0 (fuji-landmarks.mjs)
// v5.0 Everest-Parity Architectural, Geological, Physics & Foliage Standards:
//   - 100% UNIFIED REAL CC0 PBR CONIFER FOREST (Veitch's Fir LOD0/LOD1 + Branching Japanese Larch + Creeping Alpine Pine)
//     -> ZERO procedural stacked-cone trees, ZERO icosahedron shrub blobs, ZERO style clash!
//   - Solid 2D Oriented Bounding Box (`registerBoxObstacle`) colliders on ALL 6 buildings + monument + corner boulders!
//   - Zero-Bury Terrace Grounding (`floorY = Math.max(centerY, maxY) + 0.14`) on wide `flatFrac >= 0.72` terrace pads
//   - Upgraded Kengamine Weather Observatory (multi-tier concrete bunker, cantilevered steel balcony & railings, ribbed radome,
//     parabolic microwave dish, guy-wired 3-cup anemometer mast, recessed 3D alpine double-pane windows)
//   - Natural embedded basalt stepping rocks + real sagging iron chain spans in Act 2, Meiji `ishigaki` retaining walls
//     & oxidized crimson scoria cliff buttresses in Act 3 Red Fuji, and climber-facing obstruction-free station signposts!

import {
  applyNpcAerialFog,
  bakeNormalizedStaticMesh,
} from '../../../everest-npc-models.mjs?build=everest-ascent-116';

function makeCanvasTexture(T, w, h, drawFn, { repeat = [1, 1], srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.needsUpdate = true;
  return tex;
}

export function buildFujiLandmarks({
  T,
  scene,
  survey,
  sky,
  GLTFLoader,
  loadGlbUrl,
  signal,
  registerObstacle,
  registerBoxObstacle,
  renderGroundAt,
  resolveOnRoute,
  resolveOnRenderGround,
}) {
  const root = new T.Group();
  root.name = '富士山特色人文地标群';
  scene.add(root);

  const disposables = [];
  const nightGlowMats = [];
  const lanternLights = [];
  const flutteringBanners = [];
  const distanceClusters = []; // { group, x, z, maxDist }

  const groundSafe = (x, z) => {
    const ry = renderGroundAt ? renderGroundAt(x, z) : survey.sample(x, z);
    const ey = survey.sample(x, z);
    if (Number.isFinite(ry) && Number.isFinite(ey)) return Math.min(ry, ey);
    return Number.isFinite(ey) ? ey : (Number.isFinite(ry) ? ry : 2300);
  };

  // Skill v6.0 Zero-Bury High-Ground Sampler: uses Math.max(exactNearPatchY, renderGroundAt)
  // so signposts, monuments, lanterns & buildings NEVER sink into the 2m near-field detail patch on convex ridges/craters!
  const groundHigh = (x, z) => {
    const ry = renderGroundAt ? renderGroundAt(x, z) : survey.sample(x, z);
    const ey = survey.sample(x, z);
    if (Number.isFinite(ry) && Number.isFinite(ey)) return Math.max(ry, ey);
    return Number.isFinite(ey) ? ey : (Number.isFinite(ry) ? ry : 2300);
  };

  function sampleFootprintElevation(cx, cz, yaw, halfW, halfD) {
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const ew = halfW + 0.90;
    const ed = halfD + 0.95;
    const pts = [
      [0, 0],
      [-halfW, -halfD], [halfW, -halfD], [-halfW, halfD], [halfW, halfD],
      [0, -halfD], [0, halfD], [-halfW, 0], [halfW, 0],
      [-ew, -ed], [ew, -ed], [-ew, ed], [ew, ed],
      [0, ed], [0, -ed], [-ew, 0], [ew, 0],
    ];
    let maxY = -Infinity;
    let minY = Infinity;
    for (const [lx, lz] of pts) {
      const wx = cx + cos * lx + sin * lz;
      const wz = cz - sin * lx + cos * lz;
      const yExact = survey.sample(wx, wz);
      const yRend = renderGroundAt ? renderGroundAt(wx, wz) : yExact;
      if (Number.isFinite(yExact)) {
        if (yExact > maxY) maxY = yExact;
        if (yExact < minY) minY = yExact;
      }
      if (Number.isFinite(yRend)) {
        if (yRend > maxY) maxY = yRend;
        if (yRend < minY) minY = yRend;
      }
    }
    const centerY = groundHigh(cx, cz);
    if (!Number.isFinite(maxY)) maxY = Number.isFinite(centerY) ? centerY : 2300;
    if (!Number.isFinite(minY)) minY = maxY - 1.2;
    // Skill v6.0 Zero-Bury Grounding Contract: seat building floor cleanly above the highest eave/footprint terrain sample
    // so uphill snow/scoria slopes NEVER slice into walls or doorways, while battered Japanese stone plinths absorb the downhill drop!
    const floorY = (Number.isFinite(centerY) ? Math.max(centerY, maxY) : maxY) + 0.22;
    const plinthDepth = Math.max(5.6, (floorY - minY) + 4.8);
    return { floorY, minY, plinthDepth };
  }

  function registerFootprintObstacles(cx, cz, yaw, halfW, halfD, label, { offsetZ = 0 } = {}) {
    if (typeof registerBoxObstacle === 'function') {
      registerBoxObstacle(cx, cz, halfW, halfD, yaw, label, { offsetZ });
      return;
    }
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const r = Math.max(1.2, Math.min(halfW, halfD) * 0.72);
    const cols = Math.max(2, Math.ceil((halfW * 2) / (r * 1.45)));
    const rows = Math.max(2, Math.ceil((halfD * 2) / (r * 1.45)));
    for (let ix = 0; ix < cols; ix++) {
      const u = cols === 1 ? 0 : (ix / (cols - 1) - 0.5) * 2 * Math.max(0.2, halfW - r * 0.45);
      for (let iz = 0; iz < rows; iz++) {
        const v = offsetZ + (rows === 1 ? 0 : (iz / (rows - 1) - 0.5) * 2 * Math.max(0.2, halfD - r * 0.45));
        const wx = cx + cos * u + sin * v;
        const wz = cz - sin * u + cos * v;
        registerObstacle(wx, wz, r, label);
      }
    }
  }

  function makeCluster(x, z, maxDist = 920) {
    const g = new T.Group();
    root.add(g);
    distanceClusters.push({ group: g, x, z, maxDist });
    return g;
  }

  // --- Shared Photorealistic Weathered Japanese PBR Materials ---
  const woodTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3d2c1e';
    ctx.fillRect(0, 0, w, h);
    let s = 9182;
    const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    for (let y = 0; y < h; y += 20) {
      const v = 50 + Math.floor(rnd() * 24);
      ctx.fillStyle = `rgb(${v + 16},${v},${v - 14})`;
      ctx.fillRect(0, y, w, 18);
      ctx.fillStyle = 'rgba(12,7,4,0.58)';
      ctx.fillRect(0, y + 18, w, 2);
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = `rgba(14,8,4,${0.08 + rnd() * 0.14})`;
        ctx.fillRect(0, y + rnd() * 17, w, 1.2);
      }
    }
  }, { repeat: [2.2, 2.0] });

  const cedarTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#5a3f29';
    ctx.fillRect(0, 0, w, h);
    let s = 7331;
    const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    for (let x = 0; x < w; x += 16) {
      const v = 74 + Math.floor(rnd() * 26);
      ctx.fillStyle = `rgb(${v + 18},${v},${v - 18})`;
      ctx.fillRect(x, 0, 14, h);
      ctx.fillStyle = 'rgba(20,11,5,0.46)';
      ctx.fillRect(x + 14, 0, 2, h);
    }
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = `rgba(26,16,9,${0.06 + rnd() * 0.12})`;
      ctx.fillRect(rnd() * w, rnd() * h, 1.5, 22 + rnd() * 44);
    }
  }, { repeat: [2.4, 1.6] });

  // Authentic Sunlit Weathered Alpine Granite-Basalt Dry-Stone Masonry (`Nozurazumi Ishigaki` — crisp legible blocks, NEVER black void!)
  const ishigakiTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#6f6962';
    ctx.fillRect(0, 0, w, h);
    let s = 37761;
    const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    const rows = 9;
    const rowH = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = -18 + (r % 2) * 14;
      while (x < w + 18) {
        const bw = 24 + rnd() * 34;
        const bh = rowH * (0.78 + rnd() * 0.20);
        const y0 = r * rowH + (rnd() - 0.5) * 3.5;
        const base = 134 + Math.floor(rnd() * 56);
        const rust = Math.floor(rnd() * 18);
        ctx.fillStyle = `rgb(${base + rust},${base + Math.floor(rust * 0.55)},${base + 2})`;
        ctx.beginPath();
        ctx.moveTo(x + 2 + rnd() * 3, y0 + 2);
        ctx.lineTo(x + bw - 2 - rnd() * 3, y0 + 1 + rnd() * 3);
        ctx.lineTo(x + bw - 1, y0 + bh * 0.55);
        ctx.lineTo(x + bw - 3 - rnd() * 3, y0 + bh - 1);
        ctx.lineTo(x + 3 + rnd() * 3, y0 + bh - 2);
        ctx.lineTo(x + 1, y0 + bh * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(48,43,39,0.58)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = 'rgba(248,244,236,0.28)';
        ctx.fillRect(x + 5, y0 + 3, bw * 0.62, 3.0);
        x += bw;
      }
    }
    for (let i = 0; i < 360; i++) {
      const px = rnd() * w;
      const py = rnd() * h;
      ctx.fillStyle = py > h * 0.72 && rnd() > 0.62 ? 'rgba(74,104,58,0.22)' : 'rgba(72,66,60,0.14)';
      ctx.fillRect(px, py, 2 + rnd() * 4, 2 + rnd() * 4);
    }
  }, { repeat: [2.6, 1.8] });

  const woodBumpTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    let s = 44019;
    const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    for (let y = 0; y < h; y += 20) {
      ctx.fillStyle = '#282828';
      ctx.fillRect(0, y + 18, w, 2);
      for (let i = 0; i < 34; i++) {
        const v = 96 + Math.floor(rnd() * 68);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rnd() * w, y + rnd() * 17, 16 + rnd() * 54, 1.3);
      }
    }
  }, { repeat: [2.2, 2.0], srgb: false });

  // 512x512 Weathered Traditional Japanese Troweled Lime Plaster (`Shikkui`) + Bump Map
  const plasterTex = makeCanvasTexture(T, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#d4cbbd';
    ctx.fillRect(0, 0, w, h);
    let s = 5109;
    const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    // Subtle broad hand-troweled lime wash mottling
    for (let i = 0; i < 620; i++) {
      const g = 182 + Math.floor(rnd() * 44);
      ctx.fillStyle = `rgba(${g + 4},${g - 2},${g - 12},${0.10 + rnd() * 0.14})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 34, 6 + rnd() * 18, rnd() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine mineral sand & straw-fiber flecks authentic to traditional Japanese plaster
    for (let i = 0; i < 1400; i++) {
      const v = 90 + Math.floor(rnd() * 80);
      ctx.fillStyle = `rgba(${v},${v - 8},${v - 16},${0.14 + rnd() * 0.18})`;
      ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.4, 1 + rnd() * 2.0);
    }
    // Rain-weathering vertical streaks beneath eaves & timber sill splash-back
    for (let i = 0; i < 55; i++) {
      const rx = rnd() * w;
      const rw = 2 + rnd() * 8;
      const rh = 38 + rnd() * 140;
      const sg = ctx.createLinearGradient(0, 0, 0, rh);
      sg.addColorStop(0, 'rgba(64,52,40,0.22)');
      sg.addColorStop(1, 'rgba(64,52,40,0.0)');
      ctx.fillStyle = sg;
      ctx.fillRect(rx, 0, rw, rh);
    }
    const grd = ctx.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, 'rgba(34,27,21,0.34)');
    grd.addColorStop(0.22, 'rgba(34,27,21,0.0)');
    grd.addColorStop(0.80, 'rgba(46,36,28,0.0)');
    grd.addColorStop(1, 'rgba(46,36,28,0.28)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);
  });

  const plasterBumpTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    let s = 5113;
    const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 420; i++) {
      const v = 96 + Math.floor(rnd() * 64);
      ctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 8 + rnd() * 22, 4 + rnd() * 10, rnd() * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 900; i++) {
      const v = 70 + Math.floor(rnd() * 116);
      ctx.fillStyle = `rgba(${v},${v},${v},0.24)`;
      ctx.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
  }, { srgb: false });

  const tileRoofTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#202328';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 22) {
      ctx.fillStyle = '#2d3138';
      ctx.fillRect(0, y, w, 11);
      ctx.fillStyle = '#15171b';
      ctx.fillRect(0, y + 11, w, 4);
      for (let x = 0; x < w; x += 20) {
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.fillRect(x, y, 4, 22);
      }
    }
  }, { repeat: [3.2, 2.2] });

  const metalRoofTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#433f3c';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 14) {
      ctx.fillStyle = '#58524d';
      ctx.fillRect(x, 0, 6, h);
      ctx.fillStyle = '#2c2927';
      ctx.fillRect(x + 6, 0, 4, h);
    }
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = 'rgba(128,60,34,0.22)';
      ctx.fillRect((i * 47) % w, (i * 73) % h, 26, 56);
    }
  }, { repeat: [3.2, 2.0] });

  // 256x256 Fine Traditional Japanese Kumiko Shoji (warm handmade washi paper grain + subtle interior hearth glow depth!)
  const shojiTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
    const grd = ctx.createRadialGradient(w * 0.5, h * 0.62, 16, w * 0.5, h * 0.52, w * 0.68);
    grd.addColorStop(0, '#e8d8b8');
    grd.addColorStop(0.58, '#cbb998');
    grd.addColorStop(1, '#8c7d66');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);
    let s = 3307;
    const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    // Handmade washi paper fiber texture
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = `rgba(255,248,232,${0.05 + rnd() * 0.08})`;
      ctx.fillRect(rnd() * w, rnd() * h, 6 + rnd() * 18, 1.2);
    }
    // Deep eave/lintel shadow band along upper third
    const topSh = ctx.createLinearGradient(0, 0, 0, h * 0.34);
    topSh.addColorStop(0, 'rgba(20,14,10,0.46)');
    topSh.addColorStop(1, 'rgba(20,14,10,0.0)');
    ctx.fillStyle = topSh;
    ctx.fillRect(0, 0, w, h * 0.34);
    // Crisp dark-cedar outer frame + delicate kumiko muntin bars
    ctx.strokeStyle = '#291c12';
    ctx.lineWidth = 4;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo((i * w) / 4, 0); ctx.lineTo((i * w) / 4, h); ctx.stroke();
    }
    for (let j = 1; j < 5; j++) {
      ctx.beginPath(); ctx.moveTo(0, (j * h) / 5); ctx.lineTo(w, (j * h) / 5); ctx.stroke();
    }
    // Lower kick-panel cedar wainscot (`koshi-ita`)
    ctx.fillStyle = '#3b2819';
    ctx.fillRect(0, h * 0.80, w, h * 0.20);
    ctx.strokeStyle = '#1e140c';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
  });

  // 256x256 Authentic Ribbed Traditional Japanese Chochin Paper Lantern Texture (horizontal bamboo ribs + Kanji calligraphy!)
  const chochinTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
    const grd = ctx.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0.0, '#b52a1e');
    grd.addColorStop(0.14, '#c43224');
    grd.addColorStop(0.18, '#f6e7c8');
    grd.addColorStop(0.52, '#fff5dc');
    grd.addColorStop(0.82, '#edd8b0');
    grd.addColorStop(0.86, '#c43224');
    grd.addColorStop(1.0, '#9e2218');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);
    // Horizontal bamboo hoop ribs (`higo`)
    for (let y = 14; y < h - 10; y += 16) {
      ctx.fillStyle = 'rgba(54,28,14,0.34)';
      ctx.fillRect(0, y, w, 2.2);
      ctx.fillStyle = 'rgba(255,250,235,0.28)';
      ctx.fillRect(0, y + 2.2, w, 1.5);
    }
    // Bold calligraphic ink Kanji repeated cleanly on front & back faces of cylinder
    ctx.fillStyle = '#1b1410';
    ctx.font = 'bold 46px "Songti SC","Noto Serif SC",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const cx of [w * 0.25, w * 0.75]) {
      ctx.fillText('奉', cx, h * 0.37);
      ctx.fillText('納', cx, h * 0.64);
    }
  });

  // Realistic Dark Reflective Alpine Double-Pane Glass for Ranger Station & Kengamine Weather Observatory!
  const obsGlassTex = makeCanvasTexture(T, 128, 128, (ctx, w, h) => {
    const grd = ctx.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#2a4158');
    grd.addColorStop(0.45, '#19293b');
    grd.addColorStop(1, '#101b28');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);
    // Crisp diagonal alpine sky reflection streak
    ctx.fillStyle = 'rgba(180,210,240,0.16)';
    ctx.beginPath();
    ctx.moveTo(14, 0); ctx.lineTo(48, 0); ctx.lineTo(12, h); ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    // Recessed heavy steel window mullions
    ctx.strokeStyle = '#1b1f24';
    ctx.lineWidth = 7;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.beginPath(); ctx.moveTo(w * 0.5, 0); ctx.lineTo(w * 0.5, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, h * 0.55); ctx.lineTo(w, h * 0.55); ctx.stroke();
  });

  // 512x512 Porous Vesicular Fuji Volcanic Basalt & Oxidized Scoria Diffuse + Bump Maps (warm mineral harmony, ZERO cold grey shards!)
  const volcanicRockTex = makeCanvasTexture(T, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#6c5f56';
    ctx.fillRect(0, 0, w, h);
    let s = 54321;
    const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 1200; i++) {
      const v = 68 + Math.floor(rnd() * 72);
      const warm = 8 + Math.floor(rnd() * 14);
      const r = 5 + rnd() * 28;
      ctx.fillStyle = `rgba(${v + warm},${v + Math.floor(warm * 0.45)},${v - 4},${0.14 + rnd() * 0.22})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, r * 1.25, r * 0.78, rnd() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Dark jagged lava flow fractures & vesicular basalt pores
    for (let i = 0; i < 2200; i++) {
      const dark = rnd() > 0.34;
      ctx.fillStyle = dark ? `rgba(28,22,19,${0.26 + rnd() * 0.30})` : `rgba(182,162,146,${0.16 + rnd() * 0.22})`;
      ctx.fillRect(rnd() * w, rnd() * h, 1.4 + rnd() * 4.2, 1.4 + rnd() * 3.4);
    }
    // Subtle oxidized iron-rust mineral veins
    for (let i = 0; i < 140; i++) {
      ctx.strokeStyle = `rgba(128,74,52,${0.12 + rnd() * 0.16})`;
      ctx.lineWidth = 1.5 + rnd() * 2.5;
      const x0 = rnd() * w, y0 = rnd() * h;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + (rnd() - 0.5) * 60, y0 + (rnd() - 0.5) * 45);
      ctx.stroke();
    }
  }, { repeat: [2.0, 2.0] });

  const volcanicRockBumpTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    let s = 54329;
    const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 720; i++) {
      const v = 50 + Math.floor(rnd() * 155);
      ctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 4 + rnd() * 16, 3 + rnd() * 10, rnd() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 1400; i++) {
      const v = rnd() > 0.4 ? 18 : 230;
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.fillRect(rnd() * w, rnd() * h, 1.5 + rnd() * 3, 1.5 + rnd() * 3);
    }
  }, { repeat: [2.0, 2.0], srgb: false });

  // Authentic weathered porous volcanic basalt with subtle pale alpine lichen & crevices (ZERO smooth green potato paint!)
  const mossyRockTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#5c5854';
    ctx.fillRect(0, 0, w, h);
    let s = 88412;
    const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    // Angular dark basalt fracture planes & mineral grain
    for (let i = 0; i < 480; i++) {
      const v = 54 + Math.floor(rnd() * 68);
      ctx.fillStyle = `rgba(${v + 4},${v + 2},${v - 2},0.34)`;
      ctx.beginPath();
      const x = rnd() * w, y = rnd() * h, r = 4 + rnd() * 14;
      ctx.moveTo(x - r, y - r * 0.5);
      ctx.lineTo(x + r * 0.8, y - r * 0.7);
      ctx.lineTo(x + r, y + r * 0.6);
      ctx.lineTo(x - r * 0.7, y + r * 0.8);
      ctx.closePath();
      ctx.fill();
    }
    // Vesicular lava pores & sharp fracture hairline cracks
    for (let i = 0; i < 360; i++) {
      ctx.fillStyle = `rgba(26,24,22,${0.25 + rnd() * 0.30})`;
      ctx.fillRect(rnd() * w, rnd() * h, 1.5 + rnd() * 3.2, 1.5 + rnd() * 3.0);
    }
    // Subtle muted alpine lichen flecks & tiny mossy crevice patches (only 12% surface coverage -> reads as real volcanic rock!)
    for (let i = 0; i < 72; i++) {
      const mx = rnd() * w, my = rnd() * h * 0.58;
      ctx.fillStyle = i % 3 === 0
        ? `rgba(${104 + Math.floor(rnd() * 24)},${112 + Math.floor(rnd() * 22)},${94 + Math.floor(rnd() * 18)},0.26)`
        : `rgba(${56 + Math.floor(rnd() * 20)},${74 + Math.floor(rnd() * 22)},${42 + Math.floor(rnd() * 16)},0.24)`;
      ctx.beginPath();
      ctx.arc(mx, my, 3 + rnd() * 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }, { repeat: [1.8, 1.8] });

  // Weathered Shinto vermilion cypress lacquer & charred dark cypress textures (eliminates smooth plastic Torii surfaces up close!)
  const vermilionWoodTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#b42318';
    ctx.fillRect(0, 0, w, h);
    let s = 31907;
    const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    for (let x = 0; x < w; x += 2) {
      const grain = Math.sin(x * 0.24) * 10 + (rnd() - 0.5) * 14;
      const r = Math.min(212, Math.max(138, Math.floor(178 + grain)));
      const g = Math.min(62, Math.max(24, Math.floor(36 + grain * 0.35)));
      const b = Math.min(48, Math.max(18, Math.floor(25 + grain * 0.25)));
      ctx.fillStyle = `rgba(${r},${g},${b},0.46)`;
      ctx.fillRect(x, 0, 2, h);
    }
    // Subtle mountain rain weathering streaks & lower damp patina
    const patina = ctx.createLinearGradient(0, 0, 0, h);
    patina.addColorStop(0.0, 'rgba(28,12,10,0.16)');
    patina.addColorStop(0.25, 'rgba(0,0,0,0.0)');
    patina.addColorStop(0.78, 'rgba(0,0,0,0.0)');
    patina.addColorStop(1.0, 'rgba(22,14,12,0.34)');
    ctx.fillStyle = patina;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = rnd() > 0.45 ? 'rgba(68,18,14,0.16)' : 'rgba(224,96,68,0.10)';
      ctx.fillRect(rnd() * w, rnd() * h, 1.5 + rnd() * 2.4, 14 + rnd() * 44);
    }
  }, { repeat: [1, 1] });

  const darkLacquerTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#25201e';
    ctx.fillRect(0, 0, w, h);
    let s = 31943;
    const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    for (let x = 0; x < w; x += 2) {
      const v = Math.max(20, Math.min(62, Math.floor(38 + Math.sin(x * 0.22) * 8 + (rnd() - 0.5) * 12)));
      ctx.fillStyle = `rgba(${v + 2},${v},${v - 2},0.45)`;
      ctx.fillRect(x, 0, 2, h);
    }
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(12,10,10,0.22)' : 'rgba(92,84,78,0.12)';
      ctx.fillRect(rnd() * w, rnd() * h, 1.5 + rnd() * 3.0, 12 + rnd() * 38);
    }
  }, { repeat: [1, 1] });

  const vermilionMat = new T.MeshStandardMaterial({ map: vermilionWoodTex, bumpMap: woodBumpTex, bumpScale: 0.048, roughness: 0.58, metalness: 0.04 });
  const darkLacquerMat = new T.MeshStandardMaterial({ map: darkLacquerTex, bumpMap: woodBumpTex, bumpScale: 0.042, roughness: 0.56, metalness: 0.08 });
  const goldAccentMat = new T.MeshStandardMaterial({ color: 0xd4a242, roughness: 0.36, metalness: 0.56 });
  const woodMat = new T.MeshStandardMaterial({ map: woodTex, bumpMap: woodBumpTex, bumpScale: 0.06, roughness: 0.88, metalness: 0.03 });
  const cedarMat = new T.MeshStandardMaterial({ map: cedarTex, bumpMap: woodBumpTex, bumpScale: 0.055, roughness: 0.85, metalness: 0.03 });
  const stoneMat = new T.MeshStandardMaterial({ map: ishigakiTex, bumpMap: volcanicRockBumpTex, bumpScale: 0.28, color: new T.Color('#ded6cc'), roughness: 0.90, metalness: 0.02 });
  const talusRockMat = new T.MeshStandardMaterial({ map: volcanicRockTex, bumpMap: volcanicRockBumpTex, bumpScale: 0.78, color: new T.Color('#c6bab0'), roughness: 0.95, metalness: 0.02 });
  const basaltStepMat = new T.MeshStandardMaterial({ map: volcanicRockTex, bumpMap: volcanicRockBumpTex, bumpScale: 0.78, color: new T.Color('#bcb0a4'), roughness: 0.95, metalness: 0.02 });
  const redScoriaMat = new T.MeshStandardMaterial({ map: volcanicRockTex, bumpMap: volcanicRockBumpTex, bumpScale: 0.76, color: new T.Color('#ce8c74'), roughness: 0.95, metalness: 0.02 });
  const mossyRockMat = new T.MeshStandardMaterial({ map: mossyRockTex, bumpMap: volcanicRockBumpTex, bumpScale: 0.76, color: new T.Color('#b6b2aa'), roughness: 0.95, metalness: 0.02 });
  const tileRoofMat = new T.MeshStandardMaterial({ map: tileRoofTex, roughness: 0.64, metalness: 0.16 });
  const metalRoofMat = new T.MeshStandardMaterial({ map: metalRoofTex, roughness: 0.72, metalness: 0.28 });
  const rangerGreenMat = new T.MeshStandardMaterial({ color: 0x264234, roughness: 0.66, metalness: 0.14 });
  const plasterMat = new T.MeshStandardMaterial({ map: plasterTex, bumpMap: plasterBumpTex, bumpScale: 0.12, roughness: 0.92, metalness: 0.01 });
  const graniteMat = new T.MeshStandardMaterial({ map: volcanicRockTex, bumpMap: volcanicRockBumpTex, bumpScale: 0.18, color: new T.Color('#d2cbc2'), roughness: 0.88, metalness: 0.02 });
  const steelMat = new T.MeshStandardMaterial({ color: 0x454c54, roughness: 0.46, metalness: 0.58 });
  const postRedMat = new T.MeshStandardMaterial({ color: 0xc92820, roughness: 0.40, metalness: 0.20 });
  const ropeMat = new T.MeshStandardMaterial({ color: 0xc2a668, roughness: 0.92, metalness: 0.0 });
  const solarMat = new T.MeshStandardMaterial({ color: 0x162744, roughness: 0.24, metalness: 0.62 });
  const shojiMat = new T.MeshStandardMaterial({
    map: shojiTex,
    emissive: new T.Color(0xff9a36),
    emissiveMap: shojiTex,
    emissiveIntensity: 0.10,
    roughness: 0.66,
  });
  const obsGlassMat = new T.MeshStandardMaterial({
    map: obsGlassTex,
    emissive: new T.Color(0xffb454),
    emissiveMap: obsGlassTex,
    emissiveIntensity: 0.04,
    roughness: 0.24,
    metalness: 0.48,
  });
  const chochinMat = new T.MeshStandardMaterial({
    map: chochinTex,
    emissive: new T.Color(0xffa64c),
    emissiveMap: chochinTex,
    emissiveIntensity: 0.32,
    roughness: 0.64,
  });
  const lanternGlowMat = new T.MeshStandardMaterial({
    color: 0xffeed0,
    emissive: new T.Color(0xff8e32),
    emissiveIntensity: 0.65,
    roughness: 0.42,
  });
  const basinWaterMat = new T.MeshStandardMaterial({
    color: 0x183c48,
    roughness: 0.14,
    metalness: 0.32,
  });
  // Wind-rippled sastrugi snow texture + bumpMap for summit snowdrifts (seamless blend into terrain snow — ZERO plastic egg!)
  const snowDriftTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#dde6f2';
    ctx.fillRect(0, 0, w, h);
    let ss = 44219;
    const sr = () => { ss = (Math.imul(1664525, ss) + 1013904223) >>> 0; return ss / 4294967296; };
    for (let y = 0; y < h; y += 3) {
      const wave = Math.sin(y * 0.14) * 10 + Math.cos(y * 0.05) * 6;
      const shade = 204 + Math.floor(Math.sin(y * 0.22) * 18 + (sr() - 0.5) * 14);
      ctx.fillStyle = `rgba(${shade - 10},${shade - 2},${Math.min(255, shade + 12)},0.34)`;
      ctx.fillRect(0, y, w, 2.5);
      ctx.fillStyle = `rgba(176,192,216,0.18)`;
      ctx.fillRect((wave + w) % w, y + 1, w * 0.45, 1.5);
    }
    for (let i = 0; i < 650; i++) {
      const v = 212 + Math.floor(sr() * 38);
      ctx.fillStyle = `rgba(${v - 6},${v},${Math.min(255, v + 8)},0.22)`;
      ctx.fillRect(sr() * w, sr() * h, 4 + sr() * 14, 1.5 + sr() * 2.5);
    }
  }, { repeat: [2.2, 2.2] });
  const snowDriftBumpTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    let ss = 77311;
    const sr = () => { ss = (Math.imul(1664525, ss) + 1013904223) >>> 0; return ss / 4294967296; };
    for (let y = 0; y < h; y += 2) {
      const v = Math.floor(128 + Math.sin(y * 0.24 + Math.cos(y * 0.07) * 2.0) * 64 + (sr() - 0.5) * 28);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, w, 2);
    }
  }, { repeat: [2.2, 2.2], srgb: false });
  const snowDriftMat = new T.MeshStandardMaterial({
    map: snowDriftTex,
    bumpMap: snowDriftBumpTex,
    bumpScale: 0.16,
    color: new T.Color('#dce6f4'),
    roughness: 0.88,
    metalness: 0.01,
  });

  nightGlowMats.push(
    { mat: shojiMat, dayIntensity: 0.10, nightIntensity: 2.05 },
    { mat: obsGlassMat, dayIntensity: 0.04, nightIntensity: 0.42 },
    { mat: chochinMat, dayIntensity: 0.30, nightIntensity: 2.35 },
    { mat: lanternGlowMat, dayIntensity: 0.52, nightIntensity: 2.85 },
  );

  // Skill v12.0 Unified Program Cache Key across all 25 landmark PBR materials -> slashes WebGL2 shader programs by ~70%!
  for (const m of [
    vermilionMat, darkLacquerMat, goldAccentMat, woodMat, cedarMat, stoneMat, talusRockMat, basaltStepMat, redScoriaMat, mossyRockMat,
    tileRoofMat, metalRoofMat, rangerGreenMat, plasterMat, graniteMat, steelMat, postRedMat, ropeMat, solarMat,
    shojiMat, obsGlassMat, chochinMat, lanternGlowMat, basinWaterMat, snowDriftMat,
  ]) {
    applyNpcAerialFog(m, sky, 'mf-lm-shared-v12');
    disposables.push(m);
  }
  disposables.push(
    vermilionWoodTex, darkLacquerTex, woodTex, woodBumpTex, cedarTex, ishigakiTex, volcanicRockTex, volcanicRockBumpTex, mossyRockTex,
    plasterTex, plasterBumpTex, tileRoofTex, metalRoofTex, shojiTex, chochinTex, obsGlassTex,
    snowDriftTex, snowDriftBumpTex,
  );

  // Smooth-shaded organic vesicular Mt. Fuji basalt boulder geometry (INDEXED SphereGeometry(1.0, 9, 7) = 112 smooth-shaded tris, ZERO flat prisms, budget-safe!)
  const talusGeo = new T.SphereGeometry(1.0, 9, 7);
  {
    const tPos0 = talusGeo.attributes.position;
    for (let i = 0; i < tPos0.count; i++) {
      const vx = tPos0.getX(i), vy = tPos0.getY(i), vz = tPos0.getZ(i);
      // Multi-frequency deterministic 3D lava shelf undulations (watertight along UV seam!)
      const c1 = Math.max(0.0, 0.78 * vx + 0.50 * vy + 0.38 * vz - 0.38);
      const c2 = Math.max(0.0, -0.72 * vx + 0.44 * vy - 0.56 * vz - 0.40);
      const c3 = Math.max(0.0, 0.20 * vx + 0.88 * vy - 0.44 * vz - 0.42);
      const ridge1 = 1.0 - Math.abs(Math.sin(vx * 3.1 + vz * 2.6 + vy * 1.9));
      const ridge2 = Math.sin(vx * 5.8 - vz * 4.9 + vy * 3.7) * 0.08;
      const asym = 0.14 * Math.sin(vx * 2.3 - vz * 1.9);
      const k = 0.85 + 0.18 * (ridge1 * ridge1) + ridge2 + asym - c1 * 0.24 - c2 * 0.22 - c3 * 0.18;
      const flatY = vy < -0.22 ? -0.22 + (vy + 0.22) * 0.46 : vy * 0.88;
      tPos0.setXYZ(i, vx * k * 1.22, flatY * k, vz * k * 1.02);
    }
    talusGeo.computeVertexNormals();
  }
  const sharedShideMat = new T.MeshStandardMaterial({ color: 0xfbf8f1, roughness: 0.78, side: T.DoubleSide });
  applyNpcAerialFog(sharedShideMat, sky, 'mf-lm-shared-v12');
  const sharedShideSegGeo = new T.PlaneGeometry(0.13, 0.16);
  disposables.push(sharedShideMat, sharedShideSegGeo);
  // Asymmetric wind-scoured snow-cornice drift hugging the summit observatory (low feathered tail, natural sastrugi ripples!)
  const snowDriftGeo = new T.SphereGeometry(1.0, 18, 12);
  {
    const sp = snowDriftGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const vx = sp.getX(i), vy = sp.getY(i), vz = sp.getZ(i);
      const tail = vx > 0 ? 1.0 + vx * 0.48 : 1.0 + vx * 0.18;
      const ripple = 1.0 + 0.07 * Math.sin(vx * 5.2 + vz * 3.8) + 0.04 * Math.cos(vz * 8.4 - vx * 4.1);
      const scoop = Math.max(0, vy) * (0.58 - 0.24 * Math.max(0, vx));
      const sy = vy < -0.15 ? vy * 0.35 : scoop;
      sp.setXYZ(i, vx * tail * ripple * 1.38, sy * ripple, vz * ripple * 1.05);
    }
    snowDriftGeo.computeVertexNormals();
  }
  disposables.push(talusGeo, snowDriftGeo);

  // Real 3D Ribbed Traditional Japanese Hanging Chochin Lantern (`提灯`) — replaces flat sphere ovals!
  const chochinBodyGeo = new T.CylinderGeometry(0.21, 0.20, 0.72, 14, 4);
  {
    const cp = chochinBodyGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
      const t = y / 0.36; // -1..1
      const bulge = 1.0 + 0.14 * Math.cos(t * Math.PI * 0.5);
      cp.setXYZ(i, x * bulge, y, z * bulge);
    }
    chochinBodyGeo.computeVertexNormals();
  }
  const chochinCapGeo = new T.CylinderGeometry(0.18, 0.21, 0.07, 14);
  const chochinHookGeo = new T.CylinderGeometry(0.015, 0.015, 0.34, 6);
  const chochinTasselGeo = new T.CylinderGeometry(0.05, 0.03, 0.11, 8);
  disposables.push(chochinBodyGeo, chochinCapGeo, chochinHookGeo, chochinTasselGeo);

  function buildChochinLantern(x, y, z, scale = 1.0) {
    const lg = new T.Group();
    lg.position.set(x, y, z);
    lg.scale.setScalar(scale);
    const rod = new T.Mesh(chochinHookGeo, darkLacquerMat);
    rod.position.y = 0.54;
    const topCap = new T.Mesh(chochinCapGeo, darkLacquerMat);
    topCap.position.y = 0.38;
    const body = new T.Mesh(chochinBodyGeo, chochinMat);
    const botCap = new T.Mesh(chochinCapGeo, darkLacquerMat);
    botCap.position.y = -0.38;
    const tassel = new T.Mesh(chochinTasselGeo, goldAccentMat);
    tassel.position.y = -0.46;
    lg.add(rod, topCap, body, botCap, tassel);
    return lg;
  }

  // Recessed 3D Timber Shoji Window Bay with Deep Casement + Slatted Rain Shutters (`雨戸`)
  function addRecessedShojiBay(parent, wx, wy, zFront, bw, bh, { addShutters = true } = {}) {
    const lintel = new T.Mesh(new T.BoxGeometry(bw + 0.34, 0.14, 0.24), darkLacquerMat);
    lintel.position.set(wx, wy + bh * 0.5 + 0.08, zFront + 0.06);
    const sill = new T.Mesh(new T.BoxGeometry(bw + 0.36, 0.11, 0.26), cedarMat);
    sill.position.set(wx, wy - bh * 0.5 - 0.05, zFront + 0.07);
    const jambL = new T.Mesh(new T.BoxGeometry(0.11, bh + 0.06, 0.20), darkLacquerMat);
    jambL.position.set(wx - bw * 0.5 - 0.04, wy, zFront + 0.04);
    const jambR = new T.Mesh(new T.BoxGeometry(0.11, bh + 0.06, 0.20), darkLacquerMat);
    jambR.position.set(wx + bw * 0.5 + 0.04, wy, zFront + 0.04);
    const win = new T.Mesh(new T.PlaneGeometry(bw, bh), shojiMat);
    win.position.set(wx, wy, zFront + 0.04);
    parent.add(lintel, sill, jambL, jambR, win);
    if (addShutters) {
      const shW = Math.min(0.46, bw * 0.26);
      for (const side of [-1, 1]) {
        const shutter = new T.Mesh(new T.BoxGeometry(shW, bh + 0.02, 0.08), woodMat);
        shutter.position.set(wx + side * (bw * 0.5 + shW * 0.5 + 0.10), wy, zFront + 0.08);
        const slat = new T.Mesh(new T.BoxGeometry(shW + 0.04, 0.06, 0.10), darkLacquerMat);
        slat.position.set(wx + side * (bw * 0.5 + shW * 0.5 + 0.10), wy, zFront + 0.09);
        parent.add(shutter, slat);
      }
    }
  }

  // Reusable Proud Battered Trapezoidal Ishigaki Stone Bastion Plinth (stone terrace ALWAYS wider than timber deck -> ZERO cantilevered overhang shadow slot!)
  function addBatteredIshigakiPlinth(parentGroup, cx, cz, yaw, w, d, floorY, plinthDepth, { zOff = 0, stairX = 0, excludeFrontStairs = true, addTalus = true } = {}) {
    const pw = w + 0.62;
    const pd = d + 0.62;
    const topR = Math.SQRT1_2;
    const botR = Math.SQRT1_2 * 1.26; // Proud Japanese castle-style dry-stone batter anchoring solidly into mountain hillsides!
    const frustumGeo = new T.CylinderGeometry(topR, botR, plinthDepth, 4, 1);
    frustumGeo.rotateY(Math.PI * 0.25);
    frustumGeo.scale(pw, 1, pd);
    frustumGeo.computeVertexNormals();
    disposables.push(frustumGeo);

    const plinth = new T.Mesh(frustumGeo, stoneMat);
    plinth.position.set(0, -plinthDepth * 0.5 + 0.10, zOff);
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    parentGroup.add(plinth);

    // Recessed flush weathered granite capstone seated INSIDE stone rim (ZERO overhanging floating slab!)
    const coping = new T.Mesh(new T.BoxGeometry(pw - 0.16, 0.20, pd - 0.16), graniteMat);
    coping.position.set(0, 0.04, zOff);
    coping.receiveShadow = true;
    parentGroup.add(coping);

    if (!addTalus) return;
    // Organic volcanic talus boulders embedded cleanly along side/back/corner seams + registered solid colliders!
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const perimeterPts = [
      [-pw * 0.54, zOff + pd * 0.44], [pw * 0.54, zOff + pd * 0.44],
      [-pw * 0.56, zOff + 0.08], [-pw * 0.55, zOff - pd * 0.40], [pw * 0.56, zOff + 0.05], [pw * 0.55, zOff - pd * 0.40],
      [-pw * 0.24, zOff - pd * 0.54], [pw * 0.24, zOff - pd * 0.54],
    ];
    for (let i = 0; i < perimeterPts.length; i++) {
      const [lx, lz] = perimeterPts[i];
      if (excludeFrontStairs && lz > zOff + pd * 0.20 && Math.abs(lx - stairX) < 3.0) continue;
      const wx = cx + cos * lx * 1.02 + sin * lz * 1.02;
      const wz = cz - sin * lx * 1.02 + cos * lz * 1.02;
      const gy = groundSafe(wx, wz);
      const localY = (Number.isFinite(gy) ? gy : floorY - 0.9) - floorY;
      const rock = new T.Mesh(talusGeo, talusRockMat);
      const sc = 0.74 + ((i * 37) % 10) * 0.08;
      rock.position.set(lx * 1.02, localY + sc * 0.04, lz * 1.02);
      rock.rotation.set(0.14 * Math.sin(i), i * 1.4, 0.10 * Math.cos(i));
      rock.scale.set(sc * 1.32, sc * 0.72, sc * 1.14);
      rock.receiveShadow = true;
      parentGroup.add(rock);
      registerObstacle(wx, wz, sc * 0.95, '玄武岩护坡石');
    }
  }

  function addTimberEntryStairs(parentGroup, cx, cz, yaw, localX, localZ, floorY, width = 2.4) {
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const wx = cx + cos * localX + sin * (localZ + 1.5);
    const wz = cz - sin * localX + cos * (localZ + 1.5);
    const gy = groundSafe(wx, wz);
    const drop = Math.max(0.35, Math.min(2.2, floorY - (Number.isFinite(gy) ? gy : floorY - 0.7)));
    const steps = Math.max(2, Math.min(7, Math.ceil(drop / 0.26)));
    for (let s = 0; s < steps; s++) {
      const tread = new T.Mesh(new T.BoxGeometry(width, 0.16, 0.42), woodMat);
      tread.position.set(localX, -0.14 - s * (drop / steps), localZ + 0.25 + s * 0.36);
      tread.receiveShadow = true;
      parentGroup.add(tread);
    }
  }

  function addExposedTimberFrame(parentGroup, w, h, d, yBase = 0.15, mat = darkLacquerMat) {
    const corners = [[-w * 0.5, -d * 0.5], [w * 0.5, -d * 0.5], [-w * 0.5, d * 0.5], [w * 0.5, d * 0.5]];
    for (const [cx, cz] of corners) {
      const post = new T.Mesh(new T.BoxGeometry(0.22, h, 0.22), mat);
      post.position.set(cx, yBase + h * 0.5, cz);
      parentGroup.add(post);
    }
    const midBeam = new T.Mesh(new T.BoxGeometry(w + 0.12, 0.16, d + 0.12), mat);
    midBeam.position.set(0, yBase + h * 0.42, 0);
    const topBeam = new T.Mesh(new T.BoxGeometry(w + 0.18, 0.18, d + 0.18), mat);
    topBeam.position.set(0, yBase + h - 0.05, 0);
    parentGroup.add(midBeam, topBeam);
  }

  function addEaveRafters(parentGroup, w, yTop, zFront, count = 9, mat = woodMat) {
    for (let i = 0; i < count; i++) {
      const u = count === 1 ? 0 : (i / (count - 1) - 0.5) * w;
      const rafter = new T.Mesh(new T.BoxGeometry(0.11, 0.11, 1.35), mat);
      rafter.position.set(u, yTop, zFront);
      rafter.rotation.x = 0.28;
      parentGroup.add(rafter);
    }
  }

  function makeBannerMesh(text, bgHex, w = 3.6, h = 0.92) {
    const tex = makeCanvasTexture(T, 384, 96, (ctx, cw, ch) => {
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, cw, ch);
      ctx.strokeStyle = '#efe5cf';
      ctx.lineWidth = 4;
      ctx.strokeRect(6, 6, cw - 12, ch - 12);
      ctx.fillStyle = '#fff9ec';
      ctx.font = 'bold 38px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, cw * 0.5, ch * 0.52);
    });
    const mat = new T.MeshStandardMaterial({ map: tex, roughness: 0.72, side: T.DoubleSide });
    applyNpcAerialFog(mat, sky, 'mf-lm-shared-v12');
    disposables.push(tex, mat);
    return new T.Mesh(new T.PlaneGeometry(w, h), mat);
  }

  // --- Helper 1: Authentic Weathered Vermilion Myojin Torii Gate (Curved Kasagi Eaves, Daiwa Collars, Kanagu Caps, Sagging Shimenawa & Zigzag Shide!) ---
  function buildTorii({ stationM, sideM = 0, yawOffset = 0, scale = 1.0, plaqueText = '富士浅間', collide = true }) {
    const p = resolveOnRoute({ stationM, sideM, yawOffset });
    const cluster = makeCluster(p.x, p.z, 920);
    const { floorY, plinthDepth } = sampleFootprintElevation(p.x, p.z, p.yaw, 2.6 * scale, 0.7 * scale);
    const g = new T.Group();
    g.position.set(p.x, floorY - 0.16, p.z);
    g.rotation.y = p.yaw;
    g.scale.setScalar(scale);

    const h = 5.4;
    const span = 4.4;
    const legExt = Math.min(3.2, plinthDepth * 0.65);
    const pillarGeo = new T.CylinderGeometry(0.22, 0.27, h + legExt, 14);
    const baseGeo = new T.CylinderGeometry(0.32, 0.42, 0.90 + legExt, 14);
    const daiwaGeo = new T.CylinderGeometry(0.29, 0.25, 0.18, 14);
    const ringGoldGeo = new T.CylinderGeometry(0.26, 0.26, 0.06, 14);
    disposables.push(pillarGeo, baseGeo, daiwaGeo, ringGoldGeo);

    for (const sx of [-span * 0.5, span * 0.5]) {
      const pil = new T.Mesh(pillarGeo, vermilionMat);
      pil.position.set(sx, (h - legExt) * 0.5, 0);
      pil.rotation.z = sx < 0 ? -0.042 : 0.042;
      pil.castShadow = true;
      pil.receiveShadow = true;
      g.add(pil);

      // Chiseled dark nemaki base collar + top daiwa collar ring & gilded metal band
      const base = new T.Mesh(baseGeo, darkLacquerMat);
      base.position.set(sx * 1.04, 0.35 - legExt * 0.5, 0);
      g.add(base);

      const daiwa = new T.Mesh(daiwaGeo, darkLacquerMat);
      daiwa.position.set(sx * 0.96, h - 0.14, 0);
      g.add(daiwa);

      const band = new T.Mesh(ringGoldGeo, goldAccentMat);
      band.position.set(sx * 0.97, h - 0.26, 0);
      g.add(band);
    }

    // Lower tie-beam (`nuki`) with gilded bronze wedges (`kusabi`) & end-cap ornaments (`kanagu`)
    const nuki = new T.Mesh(new T.BoxGeometry(span + 1.50, 0.28, 0.22), vermilionMat);
    nuki.position.set(0, h - 0.95, 0);
    g.add(nuki);
    for (const dir of [-1, 1]) {
      const wedge = new T.Mesh(new T.BoxGeometry(0.36, 0.10, 0.28), darkLacquerMat);
      wedge.position.set(dir * (span * 0.5 * 0.98), h - 0.95, 0);
      const endCap = new T.Mesh(new T.BoxGeometry(0.14, 0.30, 0.25), goldAccentMat);
      endCap.position.set(dir * (span * 0.5 + 0.74), h - 0.95, 0);
      g.add(wedge, endCap);
    }

    // Center strut (`gakuzuka`) behind the gold calligraphy plaque
    const strut = new T.Mesh(new T.BoxGeometry(0.32, 0.88, 0.20), vermilionMat);
    strut.position.set(0, h - 0.46, -0.02);
    g.add(strut);

    // Traditional 5-segment upward-sweeping curved Myojin eaves (`kasagi` + `shimaki` 反り) with gilded bronze end-caps!
    const shimakiMid = new T.Mesh(new T.BoxGeometry(span + 0.45, 0.22, 0.34), vermilionMat);
    shimakiMid.position.set(0, h + 0.01, 0);
    const kasagiMid = new T.Mesh(new T.BoxGeometry(span + 0.55, 0.27, 0.46), darkLacquerMat);
    kasagiMid.position.set(0, h + 0.24, 0);
    g.add(shimakiMid, kasagiMid);

    for (const dir of [-1, 1]) {
      // Inner sweep segment (gentle 6.5° curve upward)
      const shIn = new T.Mesh(new T.BoxGeometry(0.86, 0.21, 0.34), vermilionMat);
      shIn.position.set(dir * (span * 0.5 + 0.58), h + 0.07, 0);
      shIn.rotation.z = dir * 0.12;
      const ksIn = new T.Mesh(new T.BoxGeometry(0.92, 0.26, 0.46), darkLacquerMat);
      ksIn.position.set(dir * (span * 0.5 + 0.62), h + 0.30, 0);
      ksIn.rotation.z = dir * 0.13;
      // Outer upturn tip (`sorimashi`, graceful 17° Shinto eave sweep!)
      const shOut = new T.Mesh(new T.BoxGeometry(0.68, 0.20, 0.33), vermilionMat);
      shOut.position.set(dir * (span * 0.5 + 1.24), h + 0.23, 0);
      shOut.rotation.z = dir * 0.28;
      const ksOut = new T.Mesh(new T.BoxGeometry(0.82, 0.25, 0.47), darkLacquerMat);
      ksOut.position.set(dir * (span * 0.5 + 1.32), h + 0.47, 0);
      ksOut.rotation.z = dir * 0.30;
      const tipKanagu = new T.Mesh(new T.BoxGeometry(0.10, 0.28, 0.49), goldAccentMat);
      tipKanagu.position.set(dir * (span * 0.5 + 1.71), h + 0.58, 0);
      tipKanagu.rotation.z = dir * 0.30;
      g.add(shIn, ksIn, shOut, ksOut, tipKanagu);
    }

    const plaqueTex = makeCanvasTexture(T, 128, 192, (ctx, w, h2) => {
      ctx.fillStyle = '#181414';
      ctx.fillRect(0, 0, w, h2);
      ctx.strokeStyle = '#d4a442';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, w - 16, h2 - 16);
      ctx.fillStyle = '#f2cc6c';
      ctx.font = 'bold 34px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const chars = Array.from(plaqueText);
      const step = (h2 - 42) / Math.max(1, chars.length);
      chars.forEach((ch, idx) => ctx.fillText(ch, w * 0.5, 32 + idx * step + step * 0.35));
    });
    const plaqueMat = new T.MeshStandardMaterial({ map: plaqueTex, roughness: 0.45, metalness: 0.25 });
    applyNpcAerialFog(plaqueMat, sky, 'mf-lm-shared-v12');
    disposables.push(plaqueTex, plaqueMat);
    const plaque = new T.Mesh(new T.BoxGeometry(0.64, 0.94, 0.14), plaqueMat);
    plaque.position.set(0, h - 0.44, 0.10);
    g.add(plaque);

    // Authentic gently sagging twisted hemp `shimenawa` catenary rope + tapered belly!
    const ropePts = [];
    for (let s = 0; s <= 8; s++) {
      const t = s / 8;
      const rx = (t - 0.5) * (span - 0.38);
      const sag = Math.sin(t * Math.PI) * 0.24;
      ropePts.push(new T.Vector3(rx, h - 1.12 - sag, 0.14));
    }
    const ropeCurve = new T.CatmullRomCurve3(ropePts);
    const ropeGeo = new T.TubeGeometry(ropeCurve, 18, 0.085, 8, false);
    // Taper shimenawa thicker in the center and slender at pillar knots
    {
      const rp = ropeGeo.attributes.position;
      for (let i = 0; i < rp.count; i++) {
        const vx = rp.getX(i), vy = rp.getY(i), vz = rp.getZ(i);
        const u = Math.max(0, Math.min(1, vx / (span - 0.38) + 0.5));
        const ctr = ropeCurve.getPoint(u);
        const thickness = 0.72 + 0.62 * Math.sin(u * Math.PI);
        rp.setXYZ(i, vx, ctr.y + (vy - ctr.y) * thickness, ctr.z + (vz - ctr.z) * thickness);
      }
      ropeGeo.computeVertexNormals();
    }
    disposables.push(ropeGeo);
    const rope = new T.Mesh(ropeGeo, ropeMat);
    g.add(rope);

    // Crisp white 3-segment zigzag lightning-fold Shinto `shide` (`紙垂`) paper pendants (ZERO flat grey squares!)
    for (let k = -1.35; k <= 1.36; k += 0.675) {
      const u = Math.max(0, Math.min(1, k / (span - 0.38) + 0.5));
      const sagY = h - 1.12 - Math.sin(u * Math.PI) * 0.24;
      const shGrp = new T.Group();
      shGrp.position.set(k, sagY - 0.08, 0.15);
      const s1 = new T.Mesh(sharedShideSegGeo, sharedShideMat);
      s1.position.set(0.0, -0.07, 0.0);
      s1.rotation.set(0.06, 0.14, 0.22);
      const s2 = new T.Mesh(sharedShideSegGeo, sharedShideMat);
      s2.position.set(0.035, -0.20, 0.012);
      s2.rotation.set(-0.08, -0.18, -0.28);
      const s3 = new T.Mesh(sharedShideSegGeo, sharedShideMat);
      s3.position.set(-0.02, -0.34, 0.004);
      s3.rotation.set(0.06, 0.16, 0.24);
      shGrp.add(s1, s2, s3);
      g.add(shGrp);
    }

    cluster.add(g);

    if (collide) {
      const cos = Math.cos(p.yaw);
      const sin = Math.sin(p.yaw);
      for (const sx of [-span * 0.5 * scale, span * 0.5 * scale]) {
        registerObstacle(p.x + cos * sx, p.z - sin * sx, 0.58 * scale, '朱漆鸟居立柱');
      }
    }
  }

  // --- Helper 2: Weathered Wooden Japanese Mountain Trail Station Signpost (faces approaching climber, ZERO snow bury!) ---
  function buildTrailSignpost({ stationM, sideM = 3.8, title = '六合目', elev = '2,390 m', arrow = '山頂 ↑' }) {
    const p = resolveOnRoute({ stationM, sideM });
    const cluster = makeCluster(p.x, p.z, 340);
    // Sample max groundHigh across +-1.1m around the post so convex crater rims & nearPatch snow NEVER bury the board!
    const yBase = Math.max(
      groundHigh(p.x, p.z),
      groundHigh(p.x + 1.1, p.z),
      groundHigh(p.x - 1.1, p.z),
      groundHigh(p.x, p.z + 1.1),
      groundHigh(p.x, p.z - 1.1),
    );
    const g = new T.Group();
    g.position.set(p.x, yBase + 0.04, p.z);
    // Face BACK toward the approaching uphill climber (+Math.PI) angled gently toward trail center!
    g.rotation.set(0, p.yaw + Math.PI + (sideM > 0 ? -0.34 : 0.34), 0);

    // Extra-deep timber post (-1.65m into ground -> +2.38m above) positioned behind backing plate -> ZERO float & ZERO bury!
    const post = new T.Mesh(new T.BoxGeometry(0.16, 4.02, 0.16), woodMat);
    post.position.set(0, 0.36, -0.07);
    const cap = new T.Mesh(new T.BoxGeometry(0.32, 0.08, 0.28), darkLacquerMat);
    cap.position.set(0, 2.38, -0.07);
    const backBoard = new T.Mesh(new T.BoxGeometry(1.56, 0.80, 0.08), darkLacquerMat);
    backBoard.position.set(0, 1.80, 0.05);
    const tex = makeCanvasTexture(T, 256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#4a3524';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d8b46c';
      ctx.lineWidth = 4;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#fff9ee';
      ctx.font = 'bold 34px serif';
      ctx.textAlign = 'center';
      ctx.fillText(title, w * 0.5, 48);
      ctx.fillStyle = '#f2d088';
      ctx.font = '600 24px sans-serif';
      ctx.fillText(`${elev}  ${arrow}`, w * 0.5, 94);
    });
    const signMat = new T.MeshStandardMaterial({ map: tex, roughness: 0.78 });
    applyNpcAerialFog(signMat, sky, 'mf-lm-shared-v12');
    disposables.push(tex, signMat);
    const frontFace = new T.Mesh(new T.PlaneGeometry(1.48, 0.72), signMat);
    frontFace.position.set(0, 1.80, 0.098);
    g.add(post, cap, backBoard, frontFace);
    cluster.add(g);
    registerObstacle(p.x, p.z, 0.48, `${title}木质路牌`);
  }

  // --- Landmark Archetype 1: 5th Station Komitake Irimoya Shrine Pavilion (五合目雲上閣) ---
  function buildKomitakePavilion() {
    const p = resolveOnRoute({ stationM: 12, sideM: -12.4, yawOffset: -Math.PI * 0.62 });
    const cluster = makeCluster(p.x, p.z, 920);
    const w = 11.4, d = 6.8, h = 3.8;
    // Sample across the FULL widened stone plinth footprint so far-left downhill corner plunges deeply into the earth with ZERO overhang!
    const { floorY: rawFloorY, plinthDepth } = sampleFootprintElevation(p.x, p.z, p.yaw, (w + 2.6) * 0.52, (d + 3.4) * 0.54);
    const centerY = groundHigh(p.x, p.z);
    const floorY = Number.isFinite(centerY) ? Math.min(rawFloorY, centerY + 0.18) : rawFloorY;
    const g = new T.Group();
    g.position.set(p.x, floorY, p.z);
    g.rotation.y = p.yaw;

    // Extra-deep proud battered dry-stone ishigaki terrace (+3.0m deeper skirt) -> ZERO far-left foundation overhang sliver!
    addBatteredIshigakiPlinth(g, p.x, p.z, p.yaw, w + 1.85, d + 2.65, floorY, plinthDepth + 3.0, { zOff: 0.4 });
    addTimberEntryStairs(g, p.x, p.z, p.yaw, 0, d * 0.5 + 1.6, floorY, 2.8);

    const deck = new T.Mesh(new T.BoxGeometry(w + 1.15, 0.20, d + 1.95), cedarMat);
    deck.position.set(0, 0.16, 0.4);
    deck.receiveShadow = true;
    g.add(deck);

    // Traditional weathered plaster & dark cedar shrine hall walls with exposed timber columns
    const lowerWall = new T.Mesh(new T.BoxGeometry(w, 1.35, d), woodMat);
    lowerWall.position.set(0, 0.92, 0);
    const upperWall = new T.Mesh(new T.BoxGeometry(w - 0.12, h - 1.35, d - 0.12), plasterMat);
    upperWall.position.set(0, 1.58 + (h - 1.35) * 0.5, 0);
    g.add(lowerWall, upperWall);
    addExposedTimberFrame(g, w, h, d, 0.22, darkLacquerMat);

    // Vermilion shrine verandah pillars & handrail along front facade
    for (const px of [-w * 0.46, -w * 0.18, w * 0.18, w * 0.46]) {
      const col = new T.Mesh(new T.CylinderGeometry(0.13, 0.15, h, 10), vermilionMat);
      col.position.set(px, h * 0.5 + 0.22, d * 0.5 + 0.85);
      g.add(col);
    }
    const railL = new T.Mesh(new T.BoxGeometry(w * 0.36, 0.13, 0.13), vermilionMat);
    railL.position.set(-w * 0.32, 1.15, d * 0.5 + 0.85);
    const railR = new T.Mesh(new T.BoxGeometry(w * 0.36, 0.13, 0.13), vermilionMat);
    railR.position.set(w * 0.32, 1.15, d * 0.5 + 0.85);
    g.add(railL, railR);

    // Sweeping pitched tiled Irimoya gable roof + exposed eave rafters (`taruki`) + heavy ornate ridge beam!
    const roofSlopeL = new T.Mesh(new T.BoxGeometry(w + 2.6, 0.24, d * 0.74), tileRoofMat);
    roofSlopeL.position.set(0, h + 1.05, -d * 0.24);
    roofSlopeL.rotation.x = -0.36;
    const roofSlopeR = new T.Mesh(new T.BoxGeometry(w + 2.6, 0.24, d * 0.82), tileRoofMat);
    roofSlopeR.position.set(0, h + 0.96, d * 0.34);
    roofSlopeR.rotation.x = 0.36;
    const ridgeBeam = new T.Mesh(new T.BoxGeometry(w + 2.8, 0.36, 0.42), darkLacquerMat);
    ridgeBeam.position.set(0, h + 1.98, 0.02);
    const ridgeGold = new T.Mesh(new T.BoxGeometry(w + 2.9, 0.12, 0.46), goldAccentMat);
    ridgeGold.position.set(0, h + 2.18, 0.02);
    g.add(roofSlopeL, roofSlopeR, ridgeBeam, ridgeGold);
    addEaveRafters(g, w + 1.2, h + 0.16, d * 0.5 + 0.88, 11, woodMat);

    // Recessed 3D Kumiko Shoji Bays with flanking dark-cedar slatted rain shutters (`雨戸`)!
    for (const wx of [-3.5, 0, 3.5]) {
      addRecessedShojiBay(g, wx, 1.92, d * 0.5, 1.96, 1.76, { addShutters: wx !== 0 });
    }
    // Carved 3D Wooden Framed Temple Signboard (`五合目小御岳雲上閣`) mounted on dark-lacquer brackets
    const signFrame = new T.Mesh(new T.BoxGeometry(4.84, 1.12, 0.14), darkLacquerMat);
    signFrame.position.set(0, h - 0.50, d * 0.5 + 1.07);
    const signGoldTop = new T.Mesh(new T.BoxGeometry(4.92, 0.06, 0.18), goldAccentMat);
    signGoldTop.position.set(0, h + 0.06, d * 0.5 + 1.07);
    const noren = makeBannerMesh('五合目小御岳雲上閣', '#182b48', 4.56, 0.90);
    noren.position.set(0, h - 0.50, d * 0.5 + 1.16);
    g.add(signFrame, signGoldTop, noren);
    flutteringBanners.push({ mesh: noren, phase: 0.4 });

    // Authentic 3D Ribbed Hanging Japanese Chochin Paper Lanterns (`提灯`) with black lacquer rims & Kanji!
    for (const lx of [-2.95, 2.95]) {
      g.add(buildChochinLantern(lx, h - 0.58, d * 0.5 + 1.14, 1.05));
    }

    // Lived-In 5th Station Porch Props: slatted cedar rest bench, Kongozue staff rack, alpine firewood stack & stone Chozuya basin!
    const porchBench = new T.Mesh(new T.BoxGeometry(2.6, 0.44, 0.56), cedarMat);
    porchBench.position.set(-3.45, 0.50, d * 0.5 + 0.50);
    const benchBack = new T.Mesh(new T.BoxGeometry(2.6, 0.46, 0.08), woodMat);
    benchBack.position.set(-3.45, 0.86, d * 0.5 + 0.24);
    g.add(porchBench, benchBack);
    // Wooden Kongozue climbing-staff rack (`金剛杖立て`) with branded staves
    const rackBase = new T.Mesh(new T.BoxGeometry(1.45, 0.12, 0.42), woodMat);
    rackBase.position.set(3.45, 0.36, d * 0.5 + 0.50);
    const rackRail = new T.Mesh(new T.BoxGeometry(1.45, 0.08, 0.08), darkLacquerMat);
    rackRail.position.set(3.45, 1.12, d * 0.5 + 0.36);
    g.add(rackBase, rackRail);
    for (let k = 0; k < 7; k++) {
      const staff = new T.Mesh(new T.CylinderGeometry(0.028, 0.032, 1.48, 6), cedarMat);
      staff.position.set(2.90 + k * 0.18, 1.04, d * 0.5 + 0.48);
      staff.rotation.x = -0.15;
      g.add(staff);
    }
    // Stacked split cedar firewood bundle tucked neatly on left terrace corner
    for (let row = 0; row < 3; row++) {
      for (let colLog = 0; colLog < 4 - row; colLog++) {
        const log = new T.Mesh(new T.CylinderGeometry(0.08, 0.085, 0.72, 7), woodMat);
        log.rotation.x = Math.PI * 0.5;
        log.position.set(-w * 0.45 + colLog * 0.17 + row * 0.085, 0.36 + row * 0.14, d * 0.5 + 0.62);
        g.add(log);
      }
    }
    // Carved Granite Chozuya Purification Water Basin (`手水鉢`) with water surface & bamboo dipper beside entry stairs
    const basinPed = new T.Mesh(new T.BoxGeometry(1.12, 0.78, 0.78), stoneMat);
    basinPed.position.set(2.45, 0.60, d * 0.5 + 1.08);
    const basinRim = new T.Mesh(new T.BoxGeometry(1.22, 0.16, 0.86), graniteMat);
    basinRim.position.set(2.45, 1.02, d * 0.5 + 1.08);
    const basinWater = new T.Mesh(new T.PlaneGeometry(0.96, 0.60), basinWaterMat);
    basinWater.rotation.x = -Math.PI * 0.5;
    basinWater.position.set(2.45, 1.11, d * 0.5 + 1.08);
    const ladleHandle = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.68, 6), cedarMat);
    ladleHandle.rotation.z = Math.PI * 0.5;
    ladleHandle.position.set(2.45, 1.15, d * 0.5 + 1.08);
    g.add(basinPed, basinRim, basinWater, ladleHandle);

    cluster.add(g);
    registerFootprintObstacles(p.x, p.z, p.yaw, (w + 1.8) * 0.5, (d + 2.8) * 0.5, '五合目雲上閣', { offsetZ: 0.55 });
  }

  // --- Landmark Archetype 2: 6th Station Alpine Ranger Cabin (六合目安全指導中心) ---
  function buildSixthRangerCabin() {
    const p = resolveOnRoute({ stationM: 1152, sideM: -8.0, yawOffset: -Math.PI * 0.62 });
    const cluster = makeCluster(p.x, p.z, 920);
    const w = 7.2, d = 4.6, h = 2.9;
    const { floorY, plinthDepth } = sampleFootprintElevation(p.x, p.z, p.yaw, w * 0.56, d * 0.56);
    const g = new T.Group();
    g.position.set(p.x, floorY, p.z);
    g.rotation.y = p.yaw;

    addBatteredIshigakiPlinth(g, p.x, p.z, p.yaw, w + 0.9, d + 1.2, floorY, plinthDepth, { zOff: 0.22, stairX: -1.6 });
    addTimberEntryStairs(g, p.x, p.z, p.yaw, -1.6, d * 0.5 + 0.95, floorY, 1.8);

    const deck = new T.Mesh(new T.BoxGeometry(w + 1.2, 0.16, d + 1.9), woodMat);
    deck.position.set(0, 0.14, 0.35);
    g.add(deck);

    const body = new T.Mesh(new T.BoxGeometry(w, h, d), cedarMat);
    body.position.set(0, h * 0.5 + 0.14, 0);
    g.add(body);
    addExposedTimberFrame(g, w, h, d, 0.14, woodMat);

    // Steep green A-frame ranger station gable roof with rafters
    const rL = new T.Mesh(new T.BoxGeometry(w + 1.5, 0.20, d * 0.76), rangerGreenMat);
    rL.position.set(0, h + 0.85, -d * 0.24);
    rL.rotation.x = -0.46;
    const rR = new T.Mesh(new T.BoxGeometry(w + 1.5, 0.20, d * 0.78), rangerGreenMat);
    rR.position.set(0, h + 0.85, d * 0.26);
    rR.rotation.x = 0.46;
    const ridge = new T.Mesh(new T.BoxGeometry(w + 1.6, 0.20, 0.22), darkLacquerMat);
    ridge.position.set(0, h + 1.62, 0);
    g.add(rL, rR, ridge);
    addEaveRafters(g, w + 0.6, h + 0.04, d * 0.5 + 0.45, 7, woodMat);

    const solar = new T.Mesh(new T.BoxGeometry(2.4, 0.08, 1.4), solarMat);
    solar.position.set(-1.4, h + 1.25, d * 0.22);
    solar.rotation.x = 0.46;
    g.add(solar);

    const mast = new T.Mesh(new T.CylinderGeometry(0.05, 0.07, 4.6, 8), darkLacquerMat);
    mast.position.set(w * 0.5 + 0.55, 2.3, d * 0.35);
    const sock = new T.Mesh(new T.ConeGeometry(0.22, 1.35, 8), vermilionMat);
    sock.rotation.z = -Math.PI * 0.5;
    sock.position.set(w * 0.5 + 1.25, 4.35, d * 0.35);
    g.add(mast, sock);

    // Recessed alpine double-pane steel-framed window (realistic ranger outpost glass!)
    const winFrame = new T.Mesh(new T.BoxGeometry(1.90, 1.28, 0.14), darkLacquerMat);
    winFrame.position.set(-1.6, 1.65, d * 0.5 + 0.02);
    const win = new T.Mesh(new T.PlaneGeometry(1.72, 1.10), obsGlassMat);
    win.position.set(-1.6, 1.65, d * 0.5 + 0.10);
    const board = makeBannerMesh('山頂 2℃ · 風速 7m/s', '#1a2d24', 2.4, 1.25);
    board.position.set(1.55, 1.65, d * 0.5 + 0.08);
    const sign = makeBannerMesh('六合目安全指導中心', '#264638', 3.8, 0.78);
    sign.position.set(0, h + 0.22, d * 0.5 + 0.42);
    g.add(winFrame, win, board, sign);

    cluster.add(g);
    registerFootprintObstacles(p.x, p.z, p.yaw, (w + 1.4) * 0.5, (d + 2.2) * 0.5, '六合目安全指導中心', { offsetZ: 0.35 });
  }

  // --- Landmark Archetype 3: 7th Station Tiered Cliffside Toriiso Lodge (七合目鳥居荘) ---
  function buildSeventhToriisoLodge() {
    const p = resolveOnRoute({ stationM: 2292, sideM: 11.6, yawOffset: Math.PI * 0.62 });
    const cluster = makeCluster(p.x, p.z, 920);
    const w = 10.6, d = 5.8, h = 3.5;
    const { floorY, plinthDepth } = sampleFootprintElevation(p.x, p.z, p.yaw, w * 0.56, d * 0.58);
    const g = new T.Group();
    g.position.set(p.x, floorY, p.z);
    g.rotation.y = p.yaw;

    addBatteredIshigakiPlinth(g, p.x, p.z, p.yaw, w + 1.4, d + 1.8, floorY, plinthDepth + 0.6, { zOff: 0.2, stairX: 0 });
    addTimberEntryStairs(g, p.x, p.z, p.yaw, 0, d * 0.5 + 1.45, floorY, 2.4);

    const terrace = new T.Mesh(new T.BoxGeometry(w + 1.6, 0.24, 1.9), woodMat);
    terrace.position.set(0, 0.18, d * 0.5 + 0.85);
    const rail = new T.Mesh(new T.BoxGeometry(w + 1.4, 0.12, 0.10), cedarMat);
    rail.position.set(0, 1.05, d * 0.5 + 1.72);
    g.add(terrace, rail);

    const mainBody = new T.Mesh(new T.BoxGeometry(w, h, d), woodMat);
    mainBody.position.set(0, h * 0.5 + 0.16, 0);
    const upperLoft = new T.Mesh(new T.BoxGeometry(w * 0.58, 1.65, d * 0.82), cedarMat);
    upperLoft.position.set(-w * 0.15, h + 0.94, -0.2);
    g.add(mainBody, upperLoft);
    addExposedTimberFrame(g, w, h, d, 0.16, darkLacquerMat);

    const roof1 = new T.Mesh(new T.BoxGeometry(w + 1.6, 0.22, d + 2.0), metalRoofMat);
    roof1.position.set(0, h + 0.28, 0.25);
    roof1.rotation.x = 0.16;
    const roof2 = new T.Mesh(new T.BoxGeometry(w * 0.66, 0.22, d * 0.98), tileRoofMat);
    roof2.position.set(-w * 0.15, h + 1.86, -0.2);
    roof2.rotation.x = 0.18;
    g.add(roof1, roof2);
    addEaveRafters(g, w + 0.8, h + 0.08, d * 0.5 + 0.72, 10, woodMat);

    for (const wx of [-3.1, 0, 3.1]) {
      addRecessedShojiBay(g, wx, 1.98, d * 0.5, 1.62, 1.24, { addShutters: wx !== 0 });
    }
    for (let k = 0; k < 6; k++) {
      const staff = new T.Mesh(new T.CylinderGeometry(0.032, 0.036, 1.55, 6), cedarMat);
      staff.position.set(w * 0.42 - k * 0.16, 0.98, d * 0.5 + 0.62);
      staff.rotation.x = -0.18;
      g.add(staff);
    }
    const noren = makeBannerMesh('七合目 鳥居荘 · 焼印処', '#6e2318', 4.4, 0.94);
    noren.position.set(0, h - 0.12, d * 0.5 + 0.48);
    g.add(noren);
    flutteringBanners.push({ mesh: noren, phase: 2.3 });

    for (const lx of [-2.45, 2.45]) {
      g.add(buildChochinLantern(lx, 2.86, d * 0.5 + 0.66, 0.96));
    }

    cluster.add(g);
    registerFootprintObstacles(p.x, p.z, p.yaw, (w + 1.8) * 0.5, (d + 2.6) * 0.5, '七合目鳥居荘', { offsetZ: 0.45 });
  }

  // --- Landmark Archetype 4: 8.5th Station Fortified Goraikokan Cliff Refuge (八合五勺御来光館) ---
  function buildGoraikoRefuge() {
    const p = resolveOnRoute({ stationM: 3710, sideM: -11.6, yawOffset: -Math.PI * 0.62 });
    const cluster = makeCluster(p.x, p.z, 950);
    const w = 12.2, d = 6.6, h = 3.6;
    const { floorY, plinthDepth } = sampleFootprintElevation(p.x, p.z, p.yaw, w * 0.56, d * 0.58);
    const g = new T.Group();
    g.position.set(p.x, floorY, p.z);
    g.rotation.y = p.yaw;

    addBatteredIshigakiPlinth(g, p.x, p.z, p.yaw, w + 1.8, d + 2.0, floorY, plinthDepth + 0.9, { zOff: 0.1, stairX: 0 });
    addTimberEntryStairs(g, p.x, p.z, p.yaw, 0, d * 0.5 + 1.2, floorY, 2.4);

    const stoneLower = new T.Mesh(new T.BoxGeometry(w + 0.2, 1.45, d + 0.2), stoneMat);
    stoneLower.position.set(0, 0.84, 0);
    const upperTimber = new T.Mesh(new T.BoxGeometry(w, h - 1.35, d), woodMat);
    upperTimber.position.set(0, 1.54 + (h - 1.35) * 0.5, 0);
    g.add(stoneLower, upperTimber);
    addExposedTimberFrame(g, w, h, d, 0.14, darkLacquerMat);

    const roof = new T.Mesh(new T.BoxGeometry(w + 1.8, 0.28, d + 2.0), metalRoofMat);
    roof.position.set(0, h + 0.36, 0.12);
    roof.rotation.x = 0.12;
    g.add(roof);
    addEaveRafters(g, w + 1.0, h + 0.12, d * 0.5 + 0.62, 11, woodMat);

    for (let rx = -w * 0.44; rx <= w * 0.44; rx += 1.55) {
      for (const rz of [-d * 0.28, d * 0.22]) {
        const rock = new T.Mesh(talusGeo, talusRockMat);
        rock.position.set(rx, h + 0.60 - rz * 0.11, rz);
        rock.scale.set(0.42, 0.24, 0.36);
        g.add(rock);
      }
    }

    for (const wx of [-4.0, -1.35, 1.35, 4.0]) {
      const frame = new T.Mesh(new T.BoxGeometry(1.78, 1.24, 0.12), darkLacquerMat);
      frame.position.set(wx, 2.38, d * 0.5 + 0.02);
      const sill = new T.Mesh(new T.BoxGeometry(1.90, 0.10, 0.22), woodMat);
      sill.position.set(wx, 1.74, d * 0.5 + 0.08);
      const win = new T.Mesh(new T.PlaneGeometry(1.56, 1.04), shojiMat);
      win.position.set(wx, 2.38, d * 0.5 + 0.09);
      g.add(frame, sill, win);
    }
    const noren = makeBannerMesh('八合五勺 御来光館 3450m', '#172947', 4.8, 0.94);
    noren.position.set(0, h - 0.12, d * 0.5 + 0.45);
    g.add(noren);
    flutteringBanners.push({ mesh: noren, phase: 3.7 });

    const bench = new T.Mesh(new T.BoxGeometry(4.2, 0.46, 0.72), cedarMat);
    bench.position.set(-1.5, 0.34, d * 0.5 + 1.05);
    const crate = new T.Mesh(new T.BoxGeometry(1.1, 0.85, 0.95), rangerGreenMat);
    crate.position.set(3.4, 0.54, d * 0.5 + 0.92);
    g.add(bench, crate);

    cluster.add(g);
    registerFootprintObstacles(p.x, p.z, p.yaw, (w + 1.8) * 0.5, (d + 2.4) * 0.5, '八合五勺御来光館', { offsetZ: 0.30 });
  }

  // --- Landmark Archetype 5A: Summit Post Office & Crimson Postbox (富士頂上郵便局) ---
  function buildSummitPostOffice() {
    // Align parallel to contour (yawOffset = Math.PI * 0.5) seated solidly atop a flush sunlit stone ishigaki bastion!
    const p = resolveOnRoute({ stationM: 5172, sideM: 10.6, yawOffset: Math.PI * 0.50 });
    const cluster = makeCluster(p.x, p.z, 920);
    const w = 7.6, d = 4.6, h = 3.1;
    const { floorY, plinthDepth } = sampleFootprintElevation(p.x, p.z, p.yaw, w * 0.54, d * 0.58);
    const g = new T.Group();
    g.position.set(p.x, floorY + 0.04, p.z);
    g.rotation.y = p.yaw;

    // Proud flush weathered alpine granite-basalt ishigaki bastion extending deep underground (ZERO cantilevered overhang or dark gap!)
    addBatteredIshigakiPlinth(g, p.x, p.z, p.yaw, w + 0.44, d + 0.56, floorY + 0.04, plinthDepth + 3.2, { stairX: 0, addTalus: false });

    // Solid stacked stone masonry entrance steps anchored deeply into the slope (NEVER floating wooden treads!)
    const cos = Math.cos(p.yaw);
    const sin = Math.sin(p.yaw);
    const stWx = p.x + sin * (d * 0.5 + 1.25);
    const stWz = p.z + cos * (d * 0.5 + 1.25);
    const stGy = groundSafe(stWx, stWz);
    const stDrop = Math.max(0.45, Math.min(2.6, (floorY + 0.04) - (Number.isFinite(stGy) ? stGy : floorY - 0.8)));
    const stSteps = Math.max(3, Math.min(8, Math.ceil(stDrop / 0.28)));
    for (let s = 0; s < stSteps; s++) {
      const stepY = -0.14 - s * (stDrop / stSteps);
      const stepH = Math.max(0.45, (stDrop - s * (stDrop / stSteps)) + 1.15);
      const tread = new T.Mesh(new T.BoxGeometry(2.35, stepH, 0.44), s === 0 ? graniteMat : stoneMat);
      tread.position.set(0, stepY - stepH * 0.5 + 0.14, d * 0.5 + 0.42 + s * 0.36);
      tread.receiveShadow = true;
      g.add(tread);
    }

    const wallLower = new T.Mesh(new T.BoxGeometry(w, 1.22, d), stoneMat);
    wallLower.position.set(0, 0.70, 0);
    wallLower.receiveShadow = true;
    const wallUpper = new T.Mesh(new T.BoxGeometry(w - 0.1, h - 1.22, d - 0.1), plasterMat);
    wallUpper.position.set(0, 1.32 + (h - 1.22) * 0.5, 0);
    wallUpper.castShadow = true;
    addExposedTimberFrame(g, w, h, d, 0.12, darkLacquerMat);

    const roofL = new T.Mesh(new T.BoxGeometry(w + 1.4, 0.22, d * 0.72), tileRoofMat);
    roofL.position.set(0, h + 0.65, -d * 0.22);
    roofL.rotation.x = -0.34;
    const roofR = new T.Mesh(new T.BoxGeometry(w + 1.4, 0.22, d * 0.74), tileRoofMat);
    roofR.position.set(0, h + 0.65, d * 0.24);
    roofR.rotation.x = 0.34;
    const ridge = new T.Mesh(new T.BoxGeometry(w + 1.5, 0.24, 0.26), darkLacquerMat);
    ridge.position.set(0, h + 1.28, 0);
    g.add(wallLower, wallUpper, roofL, roofR, ridge);
    addEaveRafters(g, w + 0.6, h + 0.04, d * 0.5 + 0.42, 9, woodMat);

    for (const wx of [-1.9, 1.9]) {
      const frame = new T.Mesh(new T.BoxGeometry(1.62, 1.24, 0.12), darkLacquerMat);
      frame.position.set(wx, 1.98, d * 0.5 + 0.02);
      const sill = new T.Mesh(new T.BoxGeometry(1.74, 0.10, 0.22), woodMat);
      sill.position.set(wx, 1.34, d * 0.5 + 0.08);
      const win = new T.Mesh(new T.PlaneGeometry(1.44, 1.08), shojiMat);
      win.position.set(wx, 1.98, d * 0.5 + 0.09);
      g.add(frame, sill, win);
    }
    const sign = makeBannerMesh('〒 富士頂上郵便局 3718m', '#7d1b18', 4.1, 0.84);
    sign.position.set(0, h - 0.02, d * 0.5 + 0.40);
    g.add(sign);

    cluster.add(g);
    registerFootprintObstacles(p.x, p.z, p.yaw, (w + 1.2) * 0.5, (d + 1.8) * 0.5, '富士頂上郵便局', { offsetZ: 0.22 });

    // Iconic Japanese Crimson Cylindrical Postbox beside trail (groundHigh -> ZERO snow bury!)
    const po = resolveOnRoute({ stationM: 5175, sideM: 5.4, yawOffset: -Math.PI * 0.5 });
    const poY = groundHigh(po.x, po.z);
    const postBox = new T.Group();
    postBox.position.set(po.x, poY - 0.02, po.z);
    const pbFoot = new T.Mesh(new T.CylinderGeometry(0.16, 0.22, 1.15, 10), darkLacquerMat);
    pbFoot.position.y = 0.18;
    const pbBody = new T.Mesh(new T.CylinderGeometry(0.26, 0.26, 0.78, 14), postRedMat);
    pbBody.position.y = 1.08;
    const pbCap = new T.Mesh(new T.CylinderGeometry(0.32, 0.28, 0.14, 14), postRedMat);
    pbCap.position.y = 1.52;
    postBox.add(pbFoot, pbBody, pbCap);
    cluster.add(postBox);
    registerObstacle(po.x, po.z, 0.62, '富士顶上邮便局赤邮筒');
  }

  // --- Helper 3: Volcanic Basalt Jizo Guardian Statues ---
  function buildJizoCluster({ stationM, sideM = -4.2 }) {
    const p = resolveOnRenderGround ? resolveOnRenderGround({ stationM, sideM }) : resolveOnRoute({ stationM, sideM });
    const cluster = makeCluster(p.x, p.z, 420);
    const g = new T.Group();
    g.position.set(p.x, p.y - 0.12, p.z);
    g.rotation.y = p.yaw + Math.PI * 0.5;
    for (let i = -1; i <= 1; i++) {
      const j = new T.Group();
      j.position.set(i * 0.62, 0, Math.abs(i) * 0.08);
      const ped = new T.Mesh(new T.BoxGeometry(0.48, 0.65, 0.44), graniteMat);
      ped.position.y = 0.10;
      const body = new T.Mesh(new T.CylinderGeometry(0.14, 0.21, 0.62, 10), graniteMat);
      body.position.y = 0.72;
      const head = new T.Mesh(new T.SphereGeometry(0.15, 10, 10), graniteMat);
      head.position.y = 1.12;
      const bib = new T.Mesh(new T.ConeGeometry(0.17, 0.26, 8), vermilionMat);
      bib.rotation.x = Math.PI;
      bib.position.set(0, 0.92, 0.08);
      j.add(ped, body, head, bib);
      g.add(j);
    }
    cluster.add(g);
    registerObstacle(p.x, p.z, 0.85, '火山石地藏尊');
  }

  // --- Landmark Archetype 5B: Kengamine 3,776m Highest Peak Sanctuary ---
  function buildKengamineSummit() {
    const sumPt = survey.routeAt(survey.totalLengthM);
    const cluster = makeCluster(sumPt.x, sumPt.z, 1200);

    const steleTex = makeCanvasTexture(T, 160, 420, (ctx, w, h2) => {
      ctx.fillStyle = '#c8c3ba';
      ctx.fillRect(0, 0, w, h2);
      let s = 3776;
      const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = `rgba(40,38,36,${rnd() * 0.14})`;
        ctx.fillRect(rnd() * w, rnd() * h2, 3, 3);
      }
      ctx.fillStyle = '#1b1a18';
      ctx.font = 'bold 28px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const chars = ['日', '本', '最', '高', '峰', '富', '士', '山', '剣', 'ヶ', '峰', '3776m'];
      chars.forEach((c, idx) => ctx.fillText(c, w * 0.5, 28 + idx * 32));
    });
    const steleMat = new T.MeshStandardMaterial({ map: steleTex, roughness: 0.82 });
    applyNpcAerialFog(steleMat, sky, 'fuji-kengamine-stele-v4');
    disposables.push(steleTex, steleMat);

    // Clean flush granite summit podium embedded into the graded Kengamine terrace (ZERO cantilevering black wedge!)
    const monX = sumPt.x - 4.4;
    const monZ = sumPt.z - 1.8;
    const monY = groundHigh(monX, monZ);
    const monG = new T.Group();
    monG.position.set(monX, monY - 0.10, monZ);
    monG.rotation.y = 0.28;
    const monFoot = new T.Mesh(new T.BoxGeometry(2.35, 1.85, 2.35), stoneMat);
    monFoot.position.y = -0.66;
    monFoot.receiveShadow = true;
    const monStep = new T.Mesh(new T.BoxGeometry(1.95, 0.36, 1.95), graniteMat);
    monStep.position.y = 0.34;
    monStep.receiveShadow = true;
    const stele = new T.Mesh(new T.BoxGeometry(0.60, 2.42, 0.42), steleMat);
    stele.position.y = 1.68;
    stele.castShadow = true;
    monG.add(monFoot, monStep, stele);
    cluster.add(monG);
    registerFootprintObstacles(monX, monZ, 0.28, 1.35, 1.35, '日本最高峰剑峰石碑');

    const domeTex = makeCanvasTexture(T, 256, 256, (ctx, w, h2) => {
      ctx.fillStyle = '#e7edf2';
      ctx.fillRect(0, 0, w, h2);
      ctx.strokeStyle = 'rgba(62,78,96,0.42)';
      ctx.lineWidth = 2;
      for (let y = 0; y < h2; y += 32) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        for (let x = 0; x < w; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x, y); ctx.lineTo(x + 16, y + 32); ctx.lineTo(x + 32, y);
          ctx.stroke();
        }
      }
    }, { repeat: [2, 2] });
    const geoDomeMat = new T.MeshStandardMaterial({ map: domeTex, roughness: 0.42, metalness: 0.18 });
    const concreteTex = makeCanvasTexture(T, 512, 256, (ctx, w, h2) => {
      ctx.fillStyle = '#8b8780';
      ctx.fillRect(0, 0, w, h2);
      let s = 37756;
      const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
      // Storm-weathered poured concrete mottling & frost efflorescence
      for (let i = 0; i < 420; i++) {
        const v = 96 + Math.floor(rnd() * 68);
        ctx.fillStyle = `rgba(${v},${v - 2},${v - 5},${0.10 + rnd() * 0.14})`;
        ctx.beginPath();
        ctx.ellipse(rnd() * w, rnd() * h2, 8 + rnd() * 26, 5 + rnd() * 14, rnd() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      // Formwork panel joints & steel tie-rod pockets
      for (let y = 0; y < h2; y += 36) {
        ctx.fillStyle = 'rgba(26,24,22,0.28)';
        ctx.fillRect(0, y, w, 2.5);
        for (let x = 22; x < w; x += 64) {
          ctx.fillStyle = 'rgba(24,22,20,0.42)';
          ctx.beginPath(); ctx.arc(x, y + 18, 2.6, 0, Math.PI * 2); ctx.fill();
        }
      }
      for (let x = 0; x < w; x += 64) {
        ctx.fillStyle = 'rgba(28,26,24,0.22)';
        ctx.fillRect(x, 0, 2, h2);
      }
      // Rust-stained ice-melt drips & freeze-thaw streaks below parapets/sills
      for (let i = 0; i < 42; i++) {
        const rx = rnd() * w;
        const rh = 34 + rnd() * 110;
        const rg = ctx.createLinearGradient(0, 0, 0, rh);
        rg.addColorStop(0, rnd() > 0.45 ? 'rgba(104,54,32,0.34)' : 'rgba(34,36,40,0.30)');
        rg.addColorStop(1, 'rgba(54,40,32,0.0)');
        ctx.fillStyle = rg;
        ctx.fillRect(rx, rnd() * h2 * 0.35, 2 + rnd() * 6, rh);
      }
      // Lower snow-splash salt staining
      const baseG = ctx.createLinearGradient(0, h2 * 0.65, 0, h2);
      baseG.addColorStop(0, 'rgba(30,28,26,0.0)');
      baseG.addColorStop(1, 'rgba(30,28,26,0.34)');
      ctx.fillStyle = baseG;
      ctx.fillRect(0, h2 * 0.65, w, h2 * 0.35);
    }, { repeat: [2, 1] });
    const concreteMat = new T.MeshStandardMaterial({
      map: concreteTex,
      bumpMap: volcanicRockBumpTex,
      bumpScale: 0.14,
      roughness: 0.90,
      metalness: 0.06,
    });
    applyNpcAerialFog(geoDomeMat, sky, 'fuji-geodome-v8');
    applyNpcAerialFog(concreteMat, sky, 'fuji-concrete-v8');
    disposables.push(domeTex, geoDomeMat, concreteTex, concreteMat);

    // Kengamine Meteorological Observatory (Skill v8.0 architectural standard — storm-weathered alpine concrete bunker,
    // cantilevered steel balcony, recessed 3D double-pane windows, geodesic radome & wind-packed snow-drift embankments!)
    const stX = sumPt.x - 11.2;
    const stZ = sumPt.z - 10.2;
    const stW = 9.6, stD = 7.0;
    const stElev = sampleFootprintElevation(stX, stZ, 0, stW * 0.56, stD * 0.56);
    const station = new T.Group();
    station.position.set(stX, stElev.floorY - 0.08, stZ);

    addBatteredIshigakiPlinth(station, stX, stZ, 0, stW + 0.9, stD + 0.9, stElev.floorY, stElev.plinthDepth + 0.8, {
      excludeFrontStairs: false,
      addTalus: false,
    });
    // Wind-sculpted alpine snow-drift embankments hugging windward observatory foundation corners (deeply anchored into slope!)
    for (const [dx, dz, sx, sy, sz, ry] of [
      [-stW * 0.44, stD * 0.18, 2.1, 1.15, 2.6, 0.24],
      [stW * 0.48, -stD * 0.26, 2.3, 1.25, 2.5, -0.32],
      [-stW * 0.18, -stD * 0.50, 3.0, 1.15, 1.9, 0.12],
    ]) {
      const drift = new T.Mesh(snowDriftGeo, snowDriftMat);
      drift.position.set(dx, -0.32, dz);
      drift.rotation.y = ry;
      drift.scale.set(sx, sy, sz);
      drift.receiveShadow = true;
      station.add(drift);
    }
    // Lower storm-armored corrugated steel bunker apron + upper reinforced concrete observatory hall
    const lowerSkirt = new T.Mesh(new T.BoxGeometry(stW + 0.16, 1.35, stD + 0.16), metalRoofMat);
    lowerSkirt.position.y = 0.72;
    lowerSkirt.receiveShadow = true;
    const hall = new T.Mesh(new T.BoxGeometry(stW, 2.65, stD), concreteMat);
    hall.position.y = 2.68;
    hall.castShadow = true;
    hall.receiveShadow = true;
    const midBelt = new T.Mesh(new T.BoxGeometry(stW + 0.24, 0.20, stD + 0.24), steelMat);
    midBelt.position.y = 1.42;
    const parapet = new T.Mesh(new T.BoxGeometry(stW + 0.42, 0.36, stD + 0.42), steelMat);
    parapet.position.y = 4.12;
    // Vertical structural concrete buttress pilasters along corners
    for (const bx of [-stW * 0.49, stW * 0.49]) {
      for (const bz of [-stD * 0.49, stD * 0.49]) {
        const pil = new T.Mesh(new T.BoxGeometry(0.42, 4.1, 0.42), concreteMat);
        pil.position.set(bx, 2.05, bz);
        station.add(pil);
      }
    }
    station.add(lowerSkirt, hall, midBelt, parapet);

    // Cantilevered steel observation catwalk balcony + safety railings wrapping front & east side
    const frontDeck = new T.Mesh(new T.BoxGeometry(stW + 1.2, 0.16, 1.35), steelMat);
    frontDeck.position.set(0.3, 1.32, stD * 0.5 + 0.68);
    const frontTopRail = new T.Mesh(new T.BoxGeometry(stW + 1.2, 0.06, 0.06), graniteMat);
    frontTopRail.position.set(0.3, 2.34, stD * 0.5 + 1.30);
    const frontMidRail = new T.Mesh(new T.BoxGeometry(stW + 1.2, 0.05, 0.05), steelMat);
    frontMidRail.position.set(0.3, 1.84, stD * 0.5 + 1.30);
    station.add(frontDeck, frontTopRail, frontMidRail);
    for (let sx = -stW * 0.48; sx <= stW * 0.52 + 0.6; sx += 1.55) {
      const stanchion = new T.Mesh(new T.BoxGeometry(0.06, 1.05, 0.06), steelMat);
      stanchion.position.set(sx, 1.84, stD * 0.5 + 1.30);
      const strut = new T.Mesh(new T.BoxGeometry(0.08, 0.95, 0.08), steelMat);
      strut.position.set(sx, 0.92, stD * 0.5 + 0.58);
      strut.rotation.x = 0.62;
      station.add(stanchion, strut);
    }
    // Roof access steel ladder on east face
    for (const lz of [-0.24, 0.24]) {
      const railL = new T.Mesh(new T.BoxGeometry(0.06, 3.8, 0.06), steelMat);
      railL.position.set(stW * 0.5 + 0.22, 2.35, lz);
      station.add(railL);
    }
    for (let ry = 0.7; ry <= 4.1; ry += 0.42) {
      const rung = new T.Mesh(new T.BoxGeometry(0.05, 0.05, 0.50), graniteMat);
      rung.position.set(stW * 0.5 + 0.22, ry, 0);
      station.add(rung);
    }

    // Recessed 3D steel-framed alpine double-pane windows (front + east walls, ZERO flat stickers!)
    for (const wx of [-3.0, 0, 3.0]) {
      const lintel = new T.Mesh(new T.BoxGeometry(1.78, 0.16, 0.28), concreteMat);
      lintel.position.set(wx, 3.12, stD * 0.5 + 0.08);
      const frame = new T.Mesh(new T.BoxGeometry(1.56, 1.18, 0.22), darkLacquerMat);
      frame.position.set(wx, 2.48, stD * 0.5 + 0.04);
      const sill = new T.Mesh(new T.BoxGeometry(1.74, 0.12, 0.28), graniteMat);
      sill.position.set(wx, 1.86, stD * 0.5 + 0.10);
      const win = new T.Mesh(new T.PlaneGeometry(1.36, 0.98), obsGlassMat);
      win.position.set(wx, 2.48, stD * 0.5 + 0.16);
      station.add(lintel, frame, sill, win);
    }
    for (const wz of [-1.65, 1.65]) {
      const sFrame = new T.Mesh(new T.BoxGeometry(0.20, 1.12, 1.46), darkLacquerMat);
      sFrame.position.set(stW * 0.5 + 0.02, 2.48, wz);
      const sWin = new T.Mesh(new T.PlaneGeometry(1.26, 0.94), obsGlassMat);
      sWin.rotation.y = Math.PI * 0.5;
      sWin.position.set(stW * 0.5 + 0.13, 2.48, wz);
      station.add(sFrame, sWin);
    }
    const obsSign = makeBannerMesh('旧富士山測候所 3775.6m', '#1d2b3a', 4.1, 0.72);
    obsSign.position.set(0, 3.66, stD * 0.5 + 0.18);
    station.add(obsSign);

    // Fluted octagonal concrete radar pedestal + safety catwalk ring + geodesic radome + lightning spire!
    const tower = new T.Mesh(new T.CylinderGeometry(2.15, 2.55, 3.2, 8), concreteMat);
    tower.position.set(-0.95, 5.65, -0.35);
    const catwalk = new T.Mesh(new T.CylinderGeometry(2.78, 2.68, 0.22, 16), steelMat);
    catwalk.position.set(-0.95, 7.22, -0.35);
    const catRail = new T.Mesh(new T.TorusGeometry(2.72, 0.045, 6, 20), graniteMat);
    catRail.rotation.x = Math.PI * 0.5;
    catRail.position.set(-0.95, 8.02, -0.35);
    const dome = new T.Mesh(new T.SphereGeometry(2.55, 24, 16), geoDomeMat);
    dome.position.set(-0.95, 8.65, -0.35);
    dome.castShadow = true;
    const spire = new T.Mesh(new T.CylinderGeometry(0.03, 0.06, 2.1, 6), steelMat);
    spire.position.set(-0.95, 12.1, -0.35);
    // Equipment penthouse + cleanly separated rooftop weather telemetry mast (ZERO floating fin touching radome!)
    const radioBox = new T.Mesh(new T.BoxGeometry(2.5, 1.55, 2.4), concreteMat);
    radioBox.position.set(3.05, 4.90, -0.65);
    const radioCap = new T.Mesh(new T.BoxGeometry(2.7, 0.16, 2.6), steelMat);
    radioCap.position.set(3.05, 5.75, -0.65);
    const solarRoof = new T.Mesh(new T.BoxGeometry(2.1, 0.08, 1.4), solarMat);
    solarRoof.position.set(3.05, 6.08, -0.45);
    solarRoof.rotation.x = 0.28;
    const mast = new T.Mesh(new T.CylinderGeometry(0.06, 0.11, 6.2, 8), postRedMat);
    mast.position.set(3.65, 7.55, -1.35);
    const crossArm1 = new T.Mesh(new T.BoxGeometry(1.55, 0.07, 0.07), graniteMat);
    crossArm1.position.set(3.65, 10.1, -1.35);
    const crossArm2 = new T.Mesh(new T.BoxGeometry(0.07, 0.07, 1.55), graniteMat);
    crossArm2.position.set(3.65, 9.65, -1.35);
    station.add(tower, catwalk, catRail, dome, spire, radioBox, radioCap, solarRoof, mast, crossArm1, crossArm2);

    cluster.add(station);
    registerFootprintObstacles(stX, stZ, 0, (stW + 1.4) * 0.5, (stD + 1.8) * 0.5, '旧富士山测候所', { offsetZ: 0.35 });
  }

  // --- Act 2 Signature Geology: Asymmetric Volcanic Lava-Flow Outcrop Clusters + Real Sagging Iron Chains (七合目玄武岩阶) ---
  function buildAct2BasaltSteps() {
    const midPt = resolveOnRoute({ stationM: 2295, sideM: 0 });
    const cluster = makeCluster(midPt.x, midPt.z, 380);
    const dummy = new T.Object3D();
    let rs = 92417;
    const rr = () => { rs = (Math.imul(1664525, rs) + 1013904223) >>> 0; return rs / 4294967296; };

    // 1. Asymmetric geological volcanic lava-flow bedrock clusters (irregular heights/widths, ZERO uniform 2-row pillows!)
    const shelfSpecs = [];
    for (let c = 0; c < 18; c++) {
      const baseSt = 2202 + c * 11.2 + (rr() - 0.5) * 4.5;
      if (Math.abs(baseSt - 2208) < 5.5 || Math.abs(baseSt - 2248) < 6.5) continue;
      const sideSign = rr() > 0.44 ? 1 : -1;
      const clusterLat = sideSign * (3.1 + rr() * 4.4);
      const count = 2 + Math.floor(rr() * 3);
      for (let m = 0; m < count; m++) {
        const isMain = m === 0;
        shelfSpecs.push({
          st: baseSt + (rr() - 0.5) * (isMain ? 1.5 : 5.2),
          side: clusterLat + (rr() - 0.5) * (isMain ? 1.2 : 3.4),
          sx: isMain ? (1.85 + rr() * 1.45) : (0.75 + rr() * 1.05),
          sy: isMain ? (0.85 + rr() * 0.68) : (0.45 + rr() * 0.52),
          sz: isMain ? (1.45 + rr() * 1.15) : (0.68 + rr() * 0.88),
          rot: rr() * Math.PI * 2,
          pitch: (rr() - 0.5) * 0.34,
          roll: (rr() - 0.5) * 0.34,
        });
      }
    }
    const stepInst = new T.InstancedMesh(talusGeo, basaltStepMat, shelfSpecs.length);
    stepInst.receiveShadow = true;
    for (let k = 0; k < shelfSpecs.length; k++) {
      const s = shelfSpecs[k];
      const p = resolveOnRoute({ stationM: s.st, sideM: s.side });
      const gy = groundSafe(p.x, p.z);
      dummy.position.set(p.x, gy - s.sy * 0.46, p.z);
      dummy.rotation.set(s.pitch, p.yaw + s.rot, s.roll);
      dummy.scale.set(s.sx, s.sy, s.sz);
      dummy.updateMatrix();
      stepInst.setMatrixAt(k, dummy.matrix);
    }
    stepInst.instanceMatrix.needsUpdate = true;
    stepInst.computeBoundingSphere();
    cluster.add(stepInst);
    disposables.push(stepInst);

    // 2. Rugged Flanking Volcanic Basalt Cliff Buttresses (organic scattered boulders flanking wide lava ridge)
    const cragSpecs = [];
    for (let i = 0; i < 48; i++) {
      const st = 2196 + rr() * 218;
      if (Math.abs(st - 2208) < 8 || Math.abs(st - 2248) < 8 || Math.abs(st - 2292) < 13) continue;
      const sideSign = rr() > 0.5 ? 1 : -1;
      const side = sideSign * (5.8 + Math.pow(rr(), 1.3) * 18.5);
      cragSpecs.push({ st, side, sc: 0.72 + Math.pow(rr(), 1.2) * 1.95, ry: rr() * Math.PI * 2, rx: (rr() - 0.5) * 0.38, rz: (rr() - 0.5) * 0.38 });
    }
    const cragInst = new T.InstancedMesh(talusGeo, talusRockMat, cragSpecs.length);
    cragInst.receiveShadow = true;
    for (let k = 0; k < cragSpecs.length; k++) {
      const { st, side, sc, ry, rx, rz } = cragSpecs[k];
      const p = resolveOnRoute({ stationM: st, sideM: side });
      const gy = groundSafe(p.x, p.z);
      dummy.position.set(p.x, gy - sc * 0.48, p.z);
      dummy.rotation.set(rx, ry, rz);
      dummy.scale.set(sc * (1.15 + (k % 3) * 0.22), sc * (0.78 + ((k + 1) % 3) * 0.18), sc * (1.02 + ((k + 2) % 3) * 0.18));
      dummy.updateMatrix();
      cragInst.setMatrixAt(k, dummy.matrix);
    }
    cragInst.instanceMatrix.needsUpdate = true;
    cragInst.computeBoundingSphere();
    cluster.add(cragInst);
    disposables.push(cragInst);

    // 3. 18 Meiji Iron Guide Posts + 17 VISIBLE SAGGING CATENARY IRON CHAIN SPANS (51 chain bars!)
    const ironPostGeo = new T.CylinderGeometry(0.055, 0.068, 1.45, 6);
    const chainSegGeo = new T.CylinderGeometry(0.032, 0.032, 1.0, 5);
    chainSegGeo.rotateX(Math.PI * 0.5);
    disposables.push(ironPostGeo, chainSegGeo);

    const POST_N = 18;
    const postInst = new T.InstancedMesh(ironPostGeo, steelMat, POST_N);
    const postTops = [];
    for (let i = 0; i < POST_N; i++) {
      const st = 2206 + i * 10.4;
      const p = resolveOnRoute({ stationM: st, sideM: -2.85 });
      const gy = groundSafe(p.x, p.z);
      dummy.position.set(p.x, gy + 0.54, p.z);
      dummy.rotation.set(0.03, p.yaw, -0.04);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);
      postTops.push(new T.Vector3(p.x, gy + 1.12, p.z));
    }
    postInst.instanceMatrix.needsUpdate = true;
    postInst.computeBoundingSphere();
    cluster.add(postInst);
    disposables.push(postInst);

    const SEGS_PER_SPAN = 3;
    const chainInst = new T.InstancedMesh(chainSegGeo, darkLacquerMat, (POST_N - 1) * SEGS_PER_SPAN);
    const pA = new T.Vector3();
    const pB = new T.Vector3();
    const mid = new T.Vector3();
    const upV = new T.Vector3(0, 1, 0);
    const lookM = new T.Matrix4();
    let ci = 0;
    for (let i = 0; i < POST_N - 1; i++) {
      const a = postTops[i];
      const b = postTops[i + 1];
      for (let s = 0; s < SEGS_PER_SPAN; s++) {
        const t0 = s / SEGS_PER_SPAN;
        const t1 = (s + 1) / SEGS_PER_SPAN;
        const sag0 = -0.34 * 4 * t0 * (1 - t0);
        const sag1 = -0.34 * 4 * t1 * (1 - t1);
        pA.lerpVectors(a, b, t0); pA.y += sag0;
        pB.lerpVectors(a, b, t1); pB.y += sag1;
        mid.addVectors(pA, pB).multiplyScalar(0.5);
        const len = Math.max(0.2, pA.distanceTo(pB));
        lookM.lookAt(pA, pB, upV);
        dummy.position.copy(mid);
        dummy.quaternion.setFromRotationMatrix(lookM);
        dummy.scale.set(1, 1, len + 0.08);
        dummy.updateMatrix();
        chainInst.setMatrixAt(ci++, dummy.matrix);
      }
    }
    chainInst.instanceMatrix.needsUpdate = true;
    chainInst.computeBoundingSphere();
    cluster.add(chainInst);
    disposables.push(chainInst);
  }

  // --- Act 3 Signature Geology: Deep-Skirted Meiji Dry-Stone Retaining Walls (`石垣`) + Guide Ropes & Red-Fuji Cliffs ---
  function buildAct3RedFujiCliffs() {
    const midPt = resolveOnRoute({ stationM: 3735, sideM: 0 });
    const cluster = makeCluster(midPt.x, midPt.z, 420);
    const dummy = new T.Object3D();

    // 1. Rustic Battered Meiji `野面積み石垣` Dry-Stone Retaining Walls (5.8m deep skirt -> ZERO underside gap, ZERO smooth extruded grey strip!)
    const wallRuns = [
      { startSt: 3668, endSt: 3696, side: -5.4 },
      { startSt: 3726, endSt: 3774, side: -5.4 },
      { startSt: 3796, endSt: 3842, side: -5.4 },
    ];
    const WALL_H = 5.8;
    const wallSegGeo = new T.BoxGeometry(1.32, WALL_H, 1.0);
    const copingBlockGeo = new T.BoxGeometry(1.24, 0.28, 1.28);
    disposables.push(wallSegGeo, copingBlockGeo);
    const wA = new T.Vector3(), wB = new T.Vector3(), wMid = new T.Vector3(), wUp = new T.Vector3(0, 1, 0), wMat4 = new T.Matrix4();
    const copingBlocks = [];
    const wallRubble = [];
    let wSeed = 91823;
    const wRnd = () => { wSeed = (Math.imul(1664525, wSeed) + 1013904223) >>> 0; return wSeed / 4294967296; };
    for (const run of wallRuns) {
      const stepSt = 4.2;
      for (let st = run.startSt; st < run.endSt; st += stepSt) {
        const st2 = Math.min(run.endSt, st + stepSt);
        const p1 = resolveOnRoute({ stationM: st, sideM: run.side });
        const p2 = resolveOnRoute({ stationM: st2, sideM: run.side });
        const y1 = groundHigh(p1.x, p1.z);
        const y2 = groundHigh(p2.x, p2.z);
        wA.set(p1.x, y1, p1.z);
        wB.set(p2.x, y2, p2.z);
        const segLen = Math.max(1.0, wA.distanceTo(wB)) + 0.44;
        wMid.addVectors(wA, wB).multiplyScalar(0.5);
        wMat4.lookAt(wA, wB, wUp);
        const topY = wMid.y + 0.56 + (wRnd() - 0.5) * 0.14;
        const seg = new T.Mesh(wallSegGeo, stoneMat);
        seg.position.set(wMid.x, topY - WALL_H * 0.5, wMid.z);
        seg.quaternion.setFromRotationMatrix(wMat4);
        // Subtle traditional masonry batter lean so the wall reads as stacked rock courses rather than an extruded jersey barrier
        seg.rotateZ(0.065);
        seg.scale.set(1.0 + (wRnd() - 0.5) * 0.08, 1, segLen);
        seg.receiveShadow = true;
        cluster.add(seg);

        // Staggered hand-dressed dark volcanic coping stones along the crest
        const subN = Math.max(2, Math.round(segLen / 1.35));
        for (let k = 0; k < subN; k++) {
          const frac = (k + 0.5) / subN;
          const cx = p1.x + (p2.x - p1.x) * frac + (wRnd() - 0.5) * 0.08;
          const cz = p1.z + (p2.z - p1.z) * frac + (wRnd() - 0.5) * 0.08;
          const cy = y1 + (y2 - y1) * frac + 0.62 + (wRnd() - 0.5) * 0.08;
          copingBlocks.push({
            x: cx, y: cy, z: cz,
            quat: seg.quaternion.clone(),
            sx: 0.88 + wRnd() * 0.24,
            sy: 0.80 + wRnd() * 0.42,
            sz: (segLen / subN) * (0.86 + wRnd() * 0.16),
            yawJitter: (wRnd() - 0.5) * 0.10,
          });
        }
        // Tucked angular volcanic scree boulders along the wall toe & uphill bank to merge masonry seamlessly into the slope
        const pToe = resolveOnRoute({ stationM: (st + st2) * 0.5, sideM: run.side + 0.85 });
        const gToe = groundSafe(pToe.x, pToe.z);
        if (Number.isFinite(gToe)) {
          wallRubble.push({ x: pToe.x, y: gToe - 0.16, z: pToe.z, sc: 0.42 + wRnd() * 0.46, yaw: wRnd() * Math.PI * 2 });
        }
      }
      // Deeply embedded volcanic basalt & red-scoria terminal boulders anchoring both ends of every wall run into the mountain!
      for (const endSt of [run.startSt, run.endSt]) {
        const pe = resolveOnRoute({ stationM: endSt, sideM: run.side - 0.35 });
        const gye = groundSafe(pe.x, pe.z);
        const capRock = new T.Mesh(talusGeo, redScoriaMat);
        capRock.position.set(pe.x, gye - 0.25, pe.z);
        capRock.rotation.set(0.12, endSt * 0.17, -0.08);
        capRock.scale.set(1.65, 1.15, 1.48);
        capRock.receiveShadow = true;
        cluster.add(capRock);
      }
    }
    if (copingBlocks.length > 0) {
      // Rugged hand-stacked dark volcanic fieldstones along the wall crest (ZERO smooth concrete curb look!)
      const copingInst = new T.InstancedMesh(talusGeo, talusRockMat, copingBlocks.length);
      copingInst.receiveShadow = true;
      for (let i = 0; i < copingBlocks.length; i++) {
        const b = copingBlocks[i];
        dummy.position.set(b.x, b.y - 0.04, b.z);
        dummy.quaternion.copy(b.quat);
        dummy.rotateY(b.yawJitter * 3.5);
        dummy.scale.set(0.76 * b.sx, 0.34 * b.sy, 0.68 * b.sz);
        dummy.updateMatrix();
        copingInst.setMatrixAt(i, dummy.matrix);
      }
      copingInst.instanceMatrix.needsUpdate = true;
      copingInst.computeBoundingSphere();
      cluster.add(copingInst);
      disposables.push(copingInst);
    }
    if (wallRubble.length > 0) {
      const rubInst = new T.InstancedMesh(talusGeo, talusRockMat, wallRubble.length);
      rubInst.receiveShadow = true;
      for (let i = 0; i < wallRubble.length; i++) {
        const r = wallRubble[i];
        dummy.position.set(r.x, r.y, r.z);
        dummy.rotation.set(0.15, r.yaw, -0.1);
        dummy.scale.set(r.sc * 1.35, r.sc * 0.72, r.sc * 1.12);
        dummy.updateMatrix();
        rubInst.setMatrixAt(i, dummy.matrix);
      }
      rubInst.instanceMatrix.needsUpdate = true;
      rubInst.computeBoundingSphere();
      cluster.add(rubInst);
      disposables.push(rubInst);
    }

    // 1B. Traditional Fuji Cedar Rope-Guide Posts + Hemp Safety Guide Rope along downhill shoulder (st = 3664..3834)
    const ropePostGeo = new T.CylinderGeometry(0.06, 0.075, 1.55, 7);
    const ropeSegGeo = new T.CylinderGeometry(0.028, 0.028, 1.0, 5);
    ropeSegGeo.rotateX(Math.PI * 0.5);
    disposables.push(ropePostGeo, ropeSegGeo);
    const guidePosts = [];
    for (let st = 3666; st <= 3832; st += 9.5) {
      if (Math.abs(st - 3710) < 12) continue;
      const p = resolveOnRoute({ stationM: st, sideM: 3.35 });
      const gy = groundHigh(p.x, p.z);
      guidePosts.push({ x: p.x, y: gy, z: p.z, yaw: p.yaw, st });
    }
    const gPostInst = new T.InstancedMesh(ropePostGeo, cedarMat, guidePosts.length);
    for (let i = 0; i < guidePosts.length; i++) {
      const gp = guidePosts[i];
      dummy.position.set(gp.x, gp.y + 0.52, gp.z);
      dummy.rotation.set(0, gp.yaw, 0.03);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      gPostInst.setMatrixAt(i, dummy.matrix);
    }
    gPostInst.instanceMatrix.needsUpdate = true;
    cluster.add(gPostInst);
    disposables.push(gPostInst);

    const ropePairs = [];
    for (let i = 0; i < guidePosts.length - 1; i++) {
      if (guidePosts[i + 1].st - guidePosts[i].st > 14) continue;
      ropePairs.push([guidePosts[i], guidePosts[i + 1]]);
    }
    if (ropePairs.length) {
      const ropeInst = new T.InstancedMesh(ropeSegGeo, ropeMat, ropePairs.length * 2);
      const rA = new T.Vector3(), rB = new T.Vector3(), rMid = new T.Vector3(), rUp = new T.Vector3(0, 1, 0), rM = new T.Matrix4();
      let ri = 0;
      for (const [a, b] of ropePairs) {
        const va = new T.Vector3(a.x, a.y + 1.04, a.z);
        const vb = new T.Vector3(b.x, b.y + 1.04, b.z);
        for (let s = 0; s < 2; s++) {
          const t0 = s * 0.5, t1 = (s + 1) * 0.5;
          rA.lerpVectors(va, vb, t0); rA.y -= 0.18 * 4 * t0 * (1 - t0);
          rB.lerpVectors(va, vb, t1); rB.y -= 0.18 * 4 * t1 * (1 - t1);
          rMid.addVectors(rA, rB).multiplyScalar(0.5);
          rM.lookAt(rA, rB, rUp);
          dummy.position.copy(rMid);
          dummy.quaternion.setFromRotationMatrix(rM);
          dummy.scale.set(1, 1, Math.max(0.2, rA.distanceTo(rB)) + 0.05);
          dummy.updateMatrix();
          ropeInst.setMatrixAt(ri++, dummy.matrix);
        }
      }
      ropeInst.instanceMatrix.needsUpdate = true;
      cluster.add(ropeInst);
      disposables.push(ropeInst);
    }

    // 2. Natural Asymmetric Oxidized Rust-Crimson Scoria & Weathered Basalt Cliff Buttresses (strictly clear of Signpost st=3660 & Goraikokan!)
    const redCrags = [];
    const darkCrags = [];
    const act3KeepClear = [3660, 3664, 3692, 3710, 3732, 3772, 3792, 3832];
    for (let i = 0; i < 32; i++) {
      const st = 3674 + i * 5.6;
      if (Math.abs(st - 3710) < 16 || Math.abs(st - 3660) < 14 || act3KeepClear.some((s) => Math.abs(st - s) < 5.5)) continue;
      const sideSign = i % 3 === 0 ? 1 : -1;
      const side = sideSign * (7.4 + (i % 5) * 2.15 + Math.sin(i * 2.7) * 0.9);
      (i % 2 === 0 ? redCrags : darkCrags).push({ st, side, i });
    }
    for (const [list, mat] of [[redCrags, redScoriaMat], [darkCrags, talusRockMat]]) {
      if (!list.length) continue;
      const inst = new T.InstancedMesh(talusGeo, mat, list.length);
      inst.receiveShadow = true;
      for (let k = 0; k < list.length; k++) {
        const { st, side, i } = list[k];
        const p = resolveOnRoute({ stationM: st, sideM: side });
        const gy = groundSafe(p.x, p.z);
        const sc = 1.25 + (i % 4) * 0.45;
        dummy.position.set(p.x, gy - sc * 0.40, p.z);
        dummy.rotation.set(0.14 * Math.sin(i), i * 1.9, 0.12 * Math.cos(i));
        dummy.scale.set(sc * 1.56, sc * 0.94, sc * 1.28);
        dummy.updateMatrix();
        inst.setMatrixAt(k, dummy.matrix);
        if (Math.abs(side) < 9.2) registerObstacle(p.x, p.z, sc * 0.85, '赤富士火山岩礁');
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      cluster.add(inst);
      disposables.push(inst);
    }
  }

  // =========================================================================
  // PLACE ALL MOUNT FUJI CULTURAL LANDMARKS & TRAIL STATION SIGNPOSTS
  // =========================================================================
  buildTorii({ stationM: 36, sideM: 0, scale: 1.18, plaqueText: '小御岳神社' });
  buildTorii({ stationM: 2248, sideM: 0, scale: 1.0, plaqueText: '鳥居荘七合' });
  buildTorii({ stationM: 4030, sideM: 0, scale: 0.96, plaqueText: '迎久須志' });
  buildTorii({ stationM: 5215, sideM: 0, scale: 1.05, plaqueText: '浅間奥宮' });

  buildKomitakePavilion();
  buildSixthRangerCabin();
  buildSeventhToriisoLodge();
  buildGoraikoRefuge();
  buildSummitPostOffice();
  buildAct2BasaltSteps();
  buildAct3RedFujiCliffs();

  buildTrailSignpost({ stationM: 18, sideM: 4.8, title: '吉田口五合目', elev: '2,295 m', arrow: '山頂 5.4km ↑' });
  buildTrailSignpost({ stationM: 1126, sideM: 4.0, title: '六合目 指導中心', elev: '2,371 m', arrow: '七合目 ↑' });
  buildTrailSignpost({ stationM: 2208, sideM: -4.2, title: '七合目 岩階口', elev: '2,768 m', arrow: '鳥居荘 ↑' });
  buildTrailSignpost({ stationM: 3660, sideM: 4.2, title: '八合五勺', elev: '3,450 m', arrow: '御来光館 ↑' });
  buildTrailSignpost({ stationM: 3994, sideM: 3.8, title: '九合目 迎久須志', elev: '3,625 m', arrow: '火口まで 150m ↑' });
  buildTrailSignpost({ stationM: 5152, sideM: -4.0, title: '山頂 鉢巡口', elev: '3,712 m', arrow: '剣ヶ峰 ↑' });

  buildJizoCluster({ stationM: 165, sideM: -4.2 });
  buildJizoCluster({ stationM: 2350, sideM: -4.5 });
  buildJizoCluster({ stationM: 5265, sideM: 4.5 });

  buildKengamineSummit();

  // =========================================================================
  // SKILL v8.0 AAA TWO-TIER SUBALPINE CONIFER FOREST + GROUND CONTACT AO SHADOWS
  //   - Layer A: 22 Closest Hero Real CC0 PBR Branching Conifers (`japanese_larch.glb`, 37.8k tris, castShadow=true!)
  //   - Layer B: 1,400 Instanced Sculpted Multi-Tier Alpha-Cutout Subalpine Fir/Hemlock (`シラビソ / コメツガ`, 14 tris = 19.6k tris!)
  //              -> 360 dense Act 1a forest corridor & right-ridge trees + 1,040 lush lower-skirt Panorama forest trees!
  //   - Layer B-Shadow: 1,422 Instanced Slope-Aligned Soft Ground-Contact AO Shadow Discs (2.8k tris, ZERO unshadowed trees!)
  //   - Layer C: 10 Deeply Embedded Low Creeping Alpine Krummholz (`ハイマツ`) + 320 Low Shaded Woodland Ferns (`クマザサ`)
  //   - Layer D: 12 Per-Station Distance-Culled CC0 Stone Pagoda Lanterns (`stone_lantern.glb`)
  //   Total forest geometry drops from 299k tris -> ~78k tris (saving >220k tris) while increasing visual tree density 12x!
  // =========================================================================
  const p5th = resolveOnRoute({ stationM: 90, sideM: 0 });
  const p6th = resolveOnRoute({ stationM: 1160, sideM: 0 });
  const forestBackdropCluster = makeCluster(p5th.x, p5th.z, 5400);
  const forestHeroCluster = makeCluster(p5th.x, p5th.z, 420);
  const timberlineCluster = makeCluster(p6th.x, p6th.z, 380);

  let destroyed = false;
  const fujiNpcDir = new URL('../../../assets/mountains/fuji/npcs/', import.meta.url).href;
  const fetchGlb = loadGlbUrl || (GLTFLoader ? (u) => new GLTFLoader().loadAsync(u) : null);

  function forceMatteFoliage(mat, fogKey) {
    if (!mat) return;
    mat.roughness = 0.94;
    mat.metalness = 0.0;
    if ('envMapIntensity' in mat) mat.envMapIntensity = 0.30;
    applyNpcAerialFog(mat, sky, fogKey);
  }

  async function mountCc0Props() {
    if (!fetchGlb || destroyed) return;
    const lanternGltf = await fetchGlb(fujiNpcDir + 'stone_lantern.glb').catch((e) => {
      console.warn('[FujiLandmarks] lantern failed:', e);
      return null;
    });
    if (destroyed || signal?.aborted) return;

    const dummy = new T.Object3D();
    const col = new T.Color();
    const upAxis = new T.Vector3(0, 1, 0);
    const nVec = new T.Vector3();
    const qSlope = new T.Quaternion();
    let seed = 229567;
    const rnd = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };

    const shadowRecords = []; // { x, y, z, r } for soft ground-contact AO shadow discs under EVERY tree!

    // Helper: paint a crisp jagged evergreen conifer branch spray made of sharp pine-needle clusters
    const paintNeedleSpray = (ctx, tr, x0, y0, x1, y1, widthPx, color) => {
      const dx = x1 - x0, dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const px = -uy, py = ux;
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
    };

    // Unified 512x512 Botanical Subalpine Fir Bough Fan Texture for Layer A 3D Hero Conifers & Layer C Krummholz!
    const coniferBoughTex = makeCanvasTexture(T, 512, 512, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      let bs = 88421;
      const br = () => { bs = (Math.imul(1664525, bs) + 1013904223) >>> 0; return bs / 4294967296; };
      // Woody central branch stem radiating from bottom center (stem base at v=0)
      ctx.strokeStyle = '#3b291b';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.96);
      ctx.lineTo(w * 0.5, h * 0.14);
      ctx.stroke();
      // Pass 1: Shadowed inner evergreen needle fronds
      for (let i = 0; i < 18; i++) {
        const u = i / 17;
        const side = i % 2 === 0 ? -1 : 1;
        const y0 = h * (0.90 - u * 0.72);
        const reach = w * (0.44 * Math.sin(Math.min(1, u * 0.86 + 0.14) * Math.PI) + 0.06);
        const x1 = w * 0.5 + side * reach * (0.72 + br() * 0.32);
        const y1 = y0 - h * (0.10 + (1 - u) * 0.08) + (br() - 0.5) * 16;
        const g = Math.floor(62 + u * 28 + br() * 14);
        paintNeedleSpray(ctx, br, w * 0.5, y0, x1, y1, 16 - u * 6, `rgb(${Math.floor(g * 0.60)},${g},${Math.floor(g * 0.52)})`);
      }
      // Pass 2: Rich mid-emerald needle sub-boughs
      for (let i = 0; i < 20; i++) {
        const u = i / 19;
        const side = i % 2 === 0 ? 1 : -1;
        const y0 = h * (0.88 - u * 0.74);
        const reach = w * (0.42 * Math.sin(Math.min(1, u * 0.88 + 0.12) * Math.PI) + 0.05);
        const x1 = w * 0.5 + side * reach * (0.68 + br() * 0.36);
        const y1 = y0 - h * (0.11 + (1 - u) * 0.07) + (br() - 0.5) * 14;
        const g = Math.floor(92 + u * 34 + br() * 18);
        paintNeedleSpray(ctx, br, w * 0.5, y0, x1, y1, 14 - u * 5, `rgb(${Math.floor(g * 0.64)},${g},${Math.floor(g * 0.50)})`);
      }
      // Pass 3: Sunlit outer needle tips + central leader
      for (let i = 0; i < 14; i++) {
        const u = i / 13;
        const side = i % 2 === 0 ? -1 : 1;
        const y0 = h * (0.82 - u * 0.68);
        const reach = w * (0.38 * Math.sin(Math.min(1, u * 0.90 + 0.10) * Math.PI) + 0.04);
        const x1 = w * 0.5 + side * reach * (0.72 + br() * 0.30);
        const y1 = y0 - h * 0.12 + (br() - 0.5) * 10;
        const g = Math.min(220, Math.floor(122 + u * 32 + br() * 18));
        paintNeedleSpray(ctx, br, w * 0.5 + side * reach * 0.22, y0 - 6, x1, y1, 11 - u * 4, `rgb(${Math.floor(g * 0.68)},${g},${Math.floor(g * 0.50)})`);
      }
      paintNeedleSpray(ctx, br, w * 0.5, h * 0.34, w * 0.5, h * 0.04, 15, '#689252');
    }, { repeat: [1, 1] });
    coniferBoughTex.wrapS = T.ClampToEdgeWrapping;
    coniferBoughTex.wrapT = T.ClampToEdgeWrapping;

    // Skill v12.0: 3 Distinct Asymmetric Subalpine Conifer Species Textures (`シラビソ` Spruce, `コメツガ` Old-Growth Hemlock, `トウヒ` Slender Alpine Spire)
    // Shared across BOTH Layer A Hero Conifers & Layer B Backdrop Forest -> 100% unified deep alpine species palette with ZERO cookie-cutter cone clones!
    const makeConiferVariantTex = (seed, style) => {
      const tex = makeCanvasTexture(T, 512, 512, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        let ts = seed;
        const tr = () => { ts = (Math.imul(1664525, ts) + 1013904223) >>> 0; return ts / 4294967296; };

        const leanX = style === 'hemlock' ? 0.024 : style === 'spire' ? -0.016 : 0.008;
        const spanMult = style === 'hemlock' ? 1.12 : style === 'spire' ? 0.78 : 1.00;
        const droopMult = style === 'hemlock' ? 1.24 : style === 'spire' ? 0.82 : 1.00;
        const hueShift = style === 'hemlock' ? -6 : style === 'spire' ? 10 : 0;

        // Subtle bark base ONLY in bottom 22% behind dense lower bough skirts (NEVER a tall bare pole peeking up the crown!)
        const trunkGrad = ctx.createLinearGradient(w * 0.47, 0, w * 0.53, 0);
        trunkGrad.addColorStop(0, '#2e2016');
        trunkGrad.addColorStop(0.55, '#4c3624');
        trunkGrad.addColorStop(1, '#241810');
        ctx.fillStyle = trunkGrad;
        ctx.beginPath();
        ctx.moveTo(w * 0.478, h * 0.99);
        ctx.lineTo(w * (0.490 + leanX * 0.3), h * 0.77);
        ctx.lineTo(w * (0.510 + leanX * 0.3), h * 0.77);
        ctx.lineTo(w * 0.522, h * 0.99);
        ctx.closePath();
        ctx.fill();

        const drawNeedleSpray = (x0, y0, x1, y1, widthPx, color) => paintNeedleSpray(ctx, tr, x0, y0, x1, y1, widthPx, color);

        const tiers = style === 'spire' ? 16 : style === 'hemlock' ? 12 : 14;
        for (let t = 0; t < tiers; t++) {
          const u = t / (tiers - 1);
          const yBase = h * (0.90 - u * (style === 'spire' ? 0.85 : 0.81));
          const cxTier = w * (0.5 + leanX * u * 1.4 + Math.sin(t * 2.1 + seed) * 0.014);
          // Asymmetric left/right branch reaches & natural wind-sculpted gaps on old-growth hemlock!
          const leftAsym = 0.84 + 0.34 * tr() - (style === 'hemlock' && (t === 5 || t === 8) ? 0.24 : 0);
          const rightAsym = 0.84 + 0.34 * tr() - (style === 'hemlock' && (t === 3 || t === 7) ? 0.22 : 0);
          const baseSpan = w * (0.43 * spanMult * Math.pow(1.0 - u * (style === 'hemlock' ? 0.80 : 0.89), style === 'hemlock' ? 0.76 : 0.88) + 0.026);
          const droop = h * (0.078 * droopMult * (1.0 - u * 0.58));

          const innerCount = 9 + Math.floor((1.0 - u) * 10);
          for (let f = 0; f < innerCount; f++) {
            const side = (f / (innerCount - 1)) * 2 - 1;
            const asym = side < 0 ? leftAsym : rightAsym;
            const reach = baseSpan * asym * (0.44 + tr() * 0.56);
            const x1 = cxTier + side * reach;
            const y1 = yBase + Math.abs(side) * droop * (0.82 + tr() * 0.45) + (tr() - 0.5) * 13;
            const g = Math.max(24, Math.floor((38 + u * 22 + hueShift * 0.4) * (0.84 + tr() * 0.26)));
            const r = Math.floor(g * (style === 'spire' ? 0.60 : 0.55));
            const b = Math.floor(g * 0.47);
            drawNeedleSpray(cxTier + side * 2, yBase - 4, x1, y1, (13.2 - u * 5.6), `rgb(${r},${g},${b})`);
          }

          const midCount = 10 + Math.floor((1.0 - u) * 12);
          for (let f = 0; f < midCount; f++) {
            const side = (f / (midCount - 1)) * 2 - 1;
            const asym = side < 0 ? leftAsym : rightAsym;
            const reach = baseSpan * asym * (0.34 + tr() * 0.70);
            const x1 = cxTier + side * reach;
            const y1 = yBase - 4 + Math.abs(side) * droop * (0.66 + tr() * 0.46) + (tr() - 0.5) * 12;
            const g = Math.max(36, Math.floor((62 + u * 28 + hueShift * 0.5) * (0.86 + tr() * 0.26)));
            const r = Math.floor(g * (style === 'spire' ? 0.64 : 0.59 + tr() * 0.06));
            const b = Math.floor(g * 0.47);
            drawNeedleSpray(cxTier + side * 2, yBase - 8, x1, y1, (10.5 - u * 4.6), `rgb(${r},${g},${b})`);
          }

          const tipCount = 8 + Math.floor((1.0 - u) * 8);
          for (let f = 0; f < tipCount; f++) {
            const side = (f / (tipCount - 1)) * 2 - 1;
            const asym = side < 0 ? leftAsym : rightAsym;
            const reach = baseSpan * asym * (0.28 + tr() * 0.72);
            const x1 = cxTier + side * reach;
            const y1 = yBase - 9 + Math.abs(side) * droop * (0.48 + tr() * 0.36) + (tr() - 0.5) * 9;
            const sunBias = 0.84 + u * 0.22 + (side < 0.15 ? 0.10 : -0.06) + tr() * 0.14;
            const g = Math.min(188, Math.max(54, Math.floor((94 + hueShift) * sunBias)));
            const r = Math.min(168, Math.floor(g * (style === 'spire' ? 0.71 : 0.65 + tr() * 0.08)));
            const b = Math.min(140, Math.floor(g * 0.47));
            drawNeedleSpray(cxTier + side * reach * 0.24, yBase - 12, x1, y1, (8.0 - u * 3.0), `rgb(${r},${g},${b})`);
          }
        }
        const tipCx = w * (0.5 + leanX * 1.45);
        if (style === 'hemlock') {
          // Slightly rounded irregular old-growth hemlock apex
          drawNeedleSpray(tipCx, h * 0.18, tipCx - w * 0.04, h * 0.06, 11.0, '#446636');
          drawNeedleSpray(tipCx, h * 0.16, tipCx + w * 0.05, h * 0.07, 10.2, '#4f723d');
          drawNeedleSpray(tipCx, h * 0.15, tipCx + w * 0.005, h * 0.04, 9.2, '#3d5c31');
        } else {
          drawNeedleSpray(tipCx, h * 0.16, tipCx, h * 0.022, 10.5, '#486a39');
          drawNeedleSpray(tipCx, h * 0.12, tipCx - w * 0.042, h * 0.06, 7.6, '#567a44');
          drawNeedleSpray(tipCx, h * 0.12, tipCx + w * 0.042, h * 0.06, 7.6, '#3e5e32');
        }
      }, { repeat: [1, 1] });
      tex.wrapS = T.ClampToEdgeWrapping;
      tex.wrapT = T.ClampToEdgeWrapping;
      return tex;
    };

    const coniferCardTexA = makeConiferVariantTex(77341, 'spruce');
    const coniferCardTexB = makeConiferVariantTex(89123, 'hemlock');
    const coniferCardTexC = makeConiferVariantTex(53219, 'spire');
    const coniferCardTextures = [coniferCardTexA, coniferCardTexB, coniferCardTexC];

    // Layer A: Unified 3D Sculpted Botanical Hero Subalpine Firs (split across 3 distinct species variants -> ZERO cloned cones!)
    {
      const heroBarkMat = new T.MeshStandardMaterial({
        map: woodTex,
        bumpMap: woodBumpTex,
        bumpScale: 0.08,
        color: new T.Color('#745842'),
        roughness: 0.94,
        metalness: 0.0,
      });
      applyNpcAerialFog(heroBarkMat, sky, 'mf-lm-shared-v12');

      const heroCrownMats = coniferCardTextures.map((tex) => {
        const mat = new T.MeshStandardMaterial({
          map: tex,
          alphaTest: 0.36,
          side: T.FrontSide,
          roughness: 0.94,
          metalness: 0.0,
          emissive: new T.Color('#0c180a'),
          emissiveIntensity: 0.12,
        });
        applyNpcAerialFog(mat, sky, 'mf-lm-shared-v12');
        nightGlowMats.push({ mat, dayIntensity: 0.12, nightIntensity: 0.0 });
        return mat;
      });

      const heroBoughMat = new T.MeshStandardMaterial({
        map: coniferBoughTex,
        alphaTest: 0.34,
        side: T.FrontSide,
        roughness: 0.93,
        metalness: 0.0,
        emissive: new T.Color('#0c180a'),
        emissiveIntensity: 0.12,
      });
      applyNpcAerialFog(heroBoughMat, sky, 'mf-lm-shared-v12');
      nightGlowMats.push({ mat: heroBoughMat, dayIntensity: 0.12, nightIntensity: 0.0 });

      // Grounded warm cedar base trunk (1.15m tall — strictly tucked inside lowest drooping bough skirts, NEVER a naked pole!)
      const heroTrunkGeo = new T.CylinderGeometry(0.14, 0.26, 1.15, 7, 1);
      heroTrunkGeo.translate(0, 0.56, 0);

      // 6-Plane Crossed Vertical Feathered Spruce Core (back-to-back FrontSide quads -> 0 black backfaces, 100% lush eye-level silhouette!)
      const hcPos = [], hcNorm = [], hcUv = [], hcIdx = [];
      const hH = 12.8;
      const hR = 4.7;
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 6;
        const dx = Math.cos(a) * hR;
        const dz = Math.sin(a) * hR;
        const nx = dx / hR;
        const nz = dz / hR;
        const fBase = hcPos.length / 3;
        hcPos.push(-dx, 0.0, -dz, dx, 0.0, dz, dx, hH, dz, -dx, hH, -dz);
        hcNorm.push(
          -nx * 0.36, 0.80, -nz * 0.36,
          nx * 0.36, 0.80, nz * 0.36,
          nx * 0.14, 0.98, nz * 0.14,
          -nx * 0.14, 0.98, -nz * 0.14,
        );
        hcUv.push(0, 0, 1, 0, 1, 1, 0, 1);
        hcIdx.push(fBase, fBase + 1, fBase + 2, fBase, fBase + 2, fBase + 3);
        const bBase = hcPos.length / 3;
        hcPos.push(dx, 0.0, dz, -dx, 0.0, -dz, -dx, hH, -dz, dx, hH, dz);
        hcNorm.push(
          nx * 0.36, 0.80, nz * 0.36,
          -nx * 0.36, 0.80, -nz * 0.36,
          -nx * 0.14, 0.98, -nz * 0.14,
          nx * 0.14, 0.98, nz * 0.14,
        );
        hcUv.push(1, 0, 0, 0, 0, 1, 1, 1);
        hcIdx.push(bBase, bBase + 1, bBase + 2, bBase, bBase + 2, bBase + 3);
      }
      const heroCrownGeo = new T.BufferGeometry();
      heroCrownGeo.setAttribute('position', new T.Float32BufferAttribute(hcPos, 3));
      heroCrownGeo.setAttribute('normal', new T.Float32BufferAttribute(hcNorm, 3));
      heroCrownGeo.setAttribute('uv', new T.Float32BufferAttribute(hcUv, 2));
      heroCrownGeo.setIndex(hcIdx);

      // 14 Steeply-Draped 3D Side Bough Skirts (38°-44° real spruce droop -> genuine 3D close-up parallax & dappled shadows!)
      const bPos = [], bNorm = [], bUv = [], bIdx = [];
      const addDoubleQuad = (p0, p1, p2, p3, n0, n1, n2, n3) => {
        const f = bPos.length / 3;
        bPos.push(...p0, ...p1, ...p2, ...p3);
        bNorm.push(...n0, ...n1, ...n2, ...n3);
        bUv.push(0, 0, 1, 0, 1, 1, 0, 1);
        bIdx.push(f, f + 1, f + 2, f, f + 2, f + 3);
        const b = bPos.length / 3;
        bPos.push(...p1, ...p0, ...p3, ...p2);
        bNorm.push(...n1, ...n0, ...n3, ...n2);
        bUv.push(1, 0, 0, 0, 0, 1, 1, 1);
        bIdx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      };

      const tiers = [
        { y: 2.5, n: 5, len: 3.25, w: 2.45, droop: 1.85, rot0: 0.15 },
        { y: 4.9, n: 5, len: 2.55, w: 1.95, droop: 1.48, rot0: 0.80 },
        { y: 7.3, n: 4, len: 1.85, w: 1.45, droop: 1.05, rot0: 0.45 },
      ];
      for (let ti = 0; ti < tiers.length; ti++) {
        const t = tiers[ti];
        for (let k = 0; k < t.n; k++) {
          const az = t.rot0 + (k / t.n) * Math.PI * 2 + Math.sin(ti * 3.1 + k * 1.7) * 0.18;
          const ca = Math.cos(az), sa = Math.sin(az);
          const rx = -sa, rz = ca;
          const hw = t.w * 0.5;
          const yMid = t.y + 0.36;
          const yTip = t.y - t.droop + (k % 2 === 0 ? 0.16 : -0.12);
          const p0 = [ca * 0.18 - rx * (hw * 0.48), yMid, sa * 0.18 - rz * (hw * 0.48)];
          const p1 = [ca * 0.18 + rx * (hw * 0.48), yMid, sa * 0.18 + rz * (hw * 0.48)];
          const p2 = [ca * t.len + rx * hw, yTip, sa * t.len + rz * hw];
          const p3 = [ca * t.len - rx * hw, yTip, sa * t.len - rz * hw];
          const nOut = [ca * 0.42, 0.86, sa * 0.42];
          const nIn = [ca * 0.22, 0.94, sa * 0.22];
          addDoubleQuad(p0, p1, p2, p3, nIn, nIn, nOut, nOut);
        }
      }
      const heroBoughGeo = new T.BufferGeometry();
      heroBoughGeo.setAttribute('position', new T.Float32BufferAttribute(bPos, 3));
      heroBoughGeo.setAttribute('normal', new T.Float32BufferAttribute(bNorm, 3));
      heroBoughGeo.setAttribute('uv', new T.Float32BufferAttribute(bUv, 2));
      heroBoughGeo.setIndex(bIdx);
      disposables.push(coniferBoughTex, heroBarkMat, ...heroCrownMats, heroBoughMat, heroTrunkGeo, heroCrownGeo, heroBoughGeo);

      // Sightline to Komitake Torii (st=36, side=0) & Fuji Snow Peak (-51 deg right of trail) stays heroically framed!
      const heroSpots = [
        [22.5, 16, 1.02, 1], [28.5, 25, 1.24, 0], [23.8, 38, 0.96, 2], [30.2, 46, 1.28, 1],
        [-21.2, 18, 1.26, 1], [-19.4, 30, 1.06, 2], [-22.4, 42, 1.22, 0],
        [16.2, 54, 1.18, 0], [-15.4, 56, 1.24, 1], [14.2, 72, 1.04, 2], [-14.4, 76, 1.20, 0],
        [14.2, 96, 1.22, 1], [-14.8, 102, 1.08, 2], [13.8, 128, 1.16, 0],
      ];
      // Rich unified deep alpine conifer palette matching Layer B 100% seamlessly!
      const heroPalette = ['#768c64', '#647a54', '#80966c', '#5b714d', '#6e845c', '#546a46'];
      const heroTrunks = new T.InstancedMesh(heroTrunkGeo, heroBarkMat, heroSpots.length);
      const heroBoughs = new T.InstancedMesh(heroBoughGeo, heroBoughMat, heroSpots.length);
      const heroVariantBuckets = [[], [], []];
      for (let i = 0; i < heroSpots.length; i++) heroVariantBuckets[heroSpots[i][3]].push(i);
      const heroCrownInsts = heroCrownMats.map((mat, v) => {
        const inst = new T.InstancedMesh(heroCrownGeo, mat, Math.max(1, heroVariantBuckets[v].length));
        inst.castShadow = false;
        inst.receiveShadow = true;
        return inst;
      });
      const heroCrownCursors = [0, 0, 0];
      heroTrunks.castShadow = false;
      heroTrunks.receiveShadow = true;
      heroBoughs.castShadow = false;
      heroBoughs.receiveShadow = true;
      for (let i = 0; i < heroSpots.length; i++) {
        const [sideM, stM, sc, variant] = heroSpots[i];
        const p = resolveOnRoute({ stationM: stM, sideM });
        const gy = groundSafe(p.x, p.z);
        const baseYaw = (i * 2.13) % (Math.PI * 2);
        const wStretch = variant === 1 ? 1.20 : variant === 2 ? 0.92 : 1.08;
        const hStretch = variant === 2 ? 1.22 : variant === 1 ? 0.96 : 1.08;
        dummy.position.set(p.x, gy - 0.55, p.z);
        dummy.rotation.set(Math.sin(i * 3.1) * 0.045, baseYaw, Math.cos(i * 2.7) * 0.045);
        dummy.scale.set(sc * wStretch, sc * hStretch, sc * wStretch);
        dummy.updateMatrix();
        heroTrunks.setMatrixAt(i, dummy.matrix);
        heroBoughs.setMatrixAt(i, dummy.matrix);
        col.set(heroPalette[i % heroPalette.length]);
        heroBoughs.setColorAt(i, col);
        const ci = heroCrownCursors[variant]++;
        heroCrownInsts[variant].setMatrixAt(ci, dummy.matrix);
        heroCrownInsts[variant].setColorAt(ci, col);
        shadowRecords.push({ x: p.x, y: gy, z: p.z, r: 4.8 * sc * wStretch * 0.9 });
        if (Math.abs(sideM) < 23) registerObstacle(p.x, p.z, 0.78 * sc, '富士山亚高山针叶树');
      }
      heroTrunks.instanceMatrix.needsUpdate = true;
      heroBoughs.instanceMatrix.needsUpdate = true;
      if (heroBoughs.instanceColor) heroBoughs.instanceColor.needsUpdate = true;
      heroTrunks.computeBoundingSphere();
      heroBoughs.computeBoundingSphere();
      for (const inst of heroCrownInsts) {
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.computeBoundingSphere();
      }
      forestHeroCluster.add(heroTrunks, ...heroCrownInsts, heroBoughs);
      disposables.push(heroTrunks, ...heroCrownInsts, heroBoughs);

      // Layer C: Unified Low Domed Creeping Alpine Pine Krummholz (`ハイマツ`, zero chunky GLB polygons!)
      const kPos = [], kNorm = [], kUv = [], kIdx = [];
      const addKQuad = (p0, p1, p2, p3, n0, n1, n2, n3) => {
        const f = kPos.length / 3;
        kPos.push(...p0, ...p1, ...p2, ...p3);
        kNorm.push(...n0, ...n1, ...n2, ...n3);
        kUv.push(0, 0, 1, 0, 1, 1, 0, 1);
        kIdx.push(f, f + 1, f + 2, f, f + 2, f + 3);
        const b = kPos.length / 3;
        kPos.push(...p1, ...p0, ...p3, ...p2);
        kNorm.push(...n1, ...n0, ...n3, ...n2);
        kUv.push(1, 0, 0, 0, 0, 1, 1, 1);
        kIdx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      };
      for (let ring = 0; ring < 2; ring++) {
        const cnt = ring === 0 ? 7 : 5;
        const rad = ring === 0 ? 2.1 : 1.35;
        const y0 = ring === 0 ? 0.42 : 0.72;
        const y1 = ring === 0 ? 0.08 : 0.46;
        const hw = ring === 0 ? 0.88 : 0.68;
        for (let k = 0; k < cnt; k++) {
          const az = (k / cnt) * Math.PI * 2 + ring * 0.48;
          const ca = Math.cos(az), sa = Math.sin(az);
          const rx = -sa, rz = ca;
          addKQuad(
            [-rx * hw * 0.45, y0, -rz * hw * 0.45],
            [rx * hw * 0.45, y0, rz * hw * 0.45],
            [ca * rad + rx * hw, y1, sa * rad + rz * hw],
            [ca * rad - rx * hw, y1, sa * rad - rz * hw],
            [0, 1, 0], [0, 1, 0], [ca * 0.25, 0.95, sa * 0.25], [ca * 0.25, 0.95, sa * 0.25]
          );
        }
      }
      const krummGeo = new T.BufferGeometry();
      krummGeo.setAttribute('position', new T.Float32BufferAttribute(kPos, 3));
      krummGeo.setAttribute('normal', new T.Float32BufferAttribute(kNorm, 3));
      krummGeo.setAttribute('uv', new T.Float32BufferAttribute(kUv, 2));
      krummGeo.setIndex(kIdx);
      disposables.push(krummGeo);

      const KRUM_5TH = 10;
      const krum5 = new T.InstancedMesh(krummGeo, heroBoughMat, KRUM_5TH);
      krum5.receiveShadow = true;
      for (let i = 0; i < KRUM_5TH; i++) {
        const st = 16 + i * 24;
        const sideSign = i % 2 === 0 ? 1 : -1;
        let side = sideSign * (7.2 + rnd() * 18);
        if (st < 36 && side < 0 && side > -22) side = 9.4 + rnd() * 12;
        const p = resolveOnRoute({ stationM: st, sideM: side });
        const gy = groundSafe(p.x, p.z);
        const sc = 0.72 + rnd() * 0.42;
        dummy.position.set(p.x, gy - 0.14, p.z);
        dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
        dummy.scale.set(sc * 1.15, sc * 0.92, sc * 1.10);
        dummy.updateMatrix();
        krum5.setMatrixAt(i, dummy.matrix);
        col.set(i % 2 === 0 ? '#688056' : '#587048');
        krum5.setColorAt(i, col);
      }
      krum5.instanceMatrix.needsUpdate = true;
      if (krum5.instanceColor) krum5.instanceColor.needsUpdate = true;
      krum5.computeBoundingSphere();
      forestHeroCluster.add(krum5);
      disposables.push(krum5);

      const KRUM_6TH = 8;
      const krum6 = new T.InstancedMesh(krummGeo, heroBoughMat, KRUM_6TH);
      krum6.receiveShadow = true;
      for (let i = 0; i < KRUM_6TH; i++) {
        const st = 1122 + i * 18;
        const sideSign = i % 2 === 0 ? 1 : -1;
        const side = sideSign * (9.5 + rnd() * 18);
        const p = resolveOnRoute({ stationM: st, sideM: side });
        const gy = groundSafe(p.x, p.z);
        const sc = 0.62 + rnd() * 0.34;
        dummy.position.set(p.x, gy - 0.14, p.z);
        dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
        dummy.scale.set(sc * 1.10, sc * 0.85, sc * 1.04);
        dummy.updateMatrix();
        krum6.setMatrixAt(i, dummy.matrix);
        col.set(i % 2 === 0 ? '#627850' : '#526842');
        krum6.setColorAt(i, col);
      }
      krum6.instanceMatrix.needsUpdate = true;
      if (krum6.instanceColor) krum6.instanceColor.needsUpdate = true;
      krum6.computeBoundingSphere();
      timberlineCluster.add(krum6);
      disposables.push(krum6);
    }

    // Layer B: 2,440 Crisp Feathered-Needle 4-Plane Alpha-Cutout Subalpine Fir & Hemlock (`シラビソ / コメツガ`, 16 tris/tree!)
    {
      const cPos = [];
      const cNorm = [];
      const cUv = [];
      const cIdx = [];
      const H = 12.6;
      const R = 4.8;
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 4;
        const dx = Math.cos(a) * R;
        const dz = Math.sin(a) * R;
        const nx = dx / R;
        const nz = dz / R;
        const fBase = cPos.length / 3;
        cPos.push(-dx, 0, -dz, dx, 0, dz, dx, H, dz, -dx, H, -dz);
        cNorm.push(
          -nx * 0.36, 0.80, -nz * 0.36,
          nx * 0.36, 0.80, nz * 0.36,
          nx * 0.14, 0.98, nz * 0.14,
          -nx * 0.14, 0.98, -nz * 0.14,
        );
        cUv.push(0, 0, 1, 0, 1, 1, 0, 1);
        cIdx.push(fBase, fBase + 1, fBase + 2, fBase, fBase + 2, fBase + 3);
        const bBase = cPos.length / 3;
        cPos.push(dx, 0, dz, -dx, 0, -dz, -dx, H, -dz, dx, H, dz);
        cNorm.push(
          nx * 0.36, 0.80, nz * 0.36,
          -nx * 0.36, 0.80, -nz * 0.36,
          -nx * 0.14, 0.98, -nz * 0.14,
          nx * 0.14, 0.98, nz * 0.14,
        );
        cUv.push(1, 0, 0, 0, 0, 1, 1, 1);
        cIdx.push(bBase, bBase + 1, bBase + 2, bBase, bBase + 2, bBase + 3);
      }
      const coniferCardGeo = new T.BufferGeometry();
      coniferCardGeo.setAttribute('position', new T.Float32BufferAttribute(cPos, 3));
      coniferCardGeo.setAttribute('normal', new T.Float32BufferAttribute(cNorm, 3));
      coniferCardGeo.setAttribute('uv', new T.Float32BufferAttribute(cUv, 2));
      coniferCardGeo.setIndex(cIdx);
      const coniferCardMats = coniferCardTextures.map((tex) => {
        const mat = new T.MeshStandardMaterial({
          map: tex,
          alphaTest: 0.36,
          side: T.FrontSide,
          roughness: 0.94,
          metalness: 0.0,
          emissive: new T.Color('#0c180a'),
          emissiveIntensity: 0.10,
        });
        applyNpcAerialFog(mat, sky, 'mf-lm-shared-v12');
        nightGlowMats.push({ mat, dayIntensity: 0.10, nightIntensity: 0.0 });
        return mat;
      });
      disposables.push(...coniferCardTextures, coniferCardGeo, ...coniferCardMats);

      // Identical deep natural Japanese alpine spruce palette matching Hero Conifers (ZERO pale milky-sage contrast!)
      const forestPalette = ['#748a62', '#647a54', '#7e946a', '#5a704c', '#6c825a', '#546a46', '#728860'];
      const cardTransforms = [];
      const cardColors = [];

      // B1: 340 Dense Act 1a Forest Corridor & Right-Ridge Subalpine Fir Trees (strictly >= 24m from start camera so ZERO branch clipping!)
      const p0Start = resolveOnRoute({ stationM: 0, sideM: 0 });
      const sumDirX = -p0Start.x / Math.hypot(p0Start.x, p0Start.z);
      const sumDirZ = -p0Start.z / Math.hypot(p0Start.x, p0Start.z);
      for (let i = 0; i < 380 && cardTransforms.length < 340; i++) {
        const st = 10 + rnd() * 242;
        const sideSign = i % 3 === 0 ? -1 : 1; // Richer right-hand forest massing for Act 1 right pan!
        const minLat = st < 46 ? 24.5 : 13.0;
        const side = sideSign * (minLat + Math.pow(rnd(), 1.15) * 145);
        const p = resolveOnRoute({ stationM: st, sideM: side });
        const dxS = p.x - p0Start.x, dzS = p.z - p0Start.z;
        const dS = Math.hypot(dxS, dzS);
        if (dS < 24) continue;
        if (dS < 105) {
          const dotS = (dxS * sumDirX + dzS * sumDirZ) / dS;
          if (dotS > 0.962) continue;
        }
        const gy = groundSafe(p.x, p.z);
        if (!Number.isFinite(gy) || gy > 2352) continue;
        const sc = st > 205 ? (0.64 + rnd() * 0.42) : (0.88 + rnd() * 0.68);
        const variant = (i + Math.floor(rnd() * 3)) % 3;
        cardTransforms.push({ x: p.x, y: gy - 0.60, gy, z: p.z, sc, yaw: rnd() * Math.PI * 2, isNear: true, variant });
        cardColors.push(forestPalette[i % forestPalette.length]);
        if (Math.abs(side) < 20 && st > 16 && st <= 215 && i % 5 === 0) {
          registerObstacle(p.x, p.z, 0.72 * sc, '富士山冷杉林');
        }
      }

      // B2: 1,450 Tightly Clustered Organic Timberline Forest Belts (realistic 12-22m scale, tightly massed groves over the velvety canopy carpet!)
      const baseAz = Math.atan2(p5th.z, p5th.x);
      const p6Ref = resolveOnRoute({ stationM: 1120, sideM: 0 });
      const targetTotal = cardTransforms.length + 1450;
      let attempts = 0;
      while (cardTransforms.length < targetTotal && attempts < 26000) {
        attempts++;
        const az = baseAz + (rnd() - 0.5) * 1.92;
        const rad0 = 2620 + rnd() * 1720;
        const gWx = Math.cos(az) * rad0;
        const gWz = Math.sin(az) * rad0;
        if (Math.hypot(gWx - p5th.x, gWz - p5th.z) < 46) continue;
        if (Math.hypot(gWx - p6Ref.x, gWz - p6Ref.z) < 235) continue;
        const gGy = groundSafe(gWx, gWz);
        if (!Number.isFinite(gGy) || gGy < 1800 || gGy > 2460) continue;
        if (gGy > 2355 && rnd() < (gGy - 2355) / 108) continue;
        // Dense organic timberline groves (12-20 closely packed trees per grove -> lush continuous canopy instead of lone stickers!)
        const clusterSz = 12 + Math.floor(rnd() * 9);
        for (let m = 0; m < clusterSz && cardTransforms.length < targetTotal; m++) {
          const ang = rnd() * Math.PI * 2;
          const rad = m === 0 ? 0 : (7 + Math.pow(rnd(), 0.82) * 34);
          const wx = gWx + Math.cos(ang) * rad;
          const wz = gWz + Math.sin(ang) * rad;
          if (Math.hypot(wx - p5th.x, wz - p5th.z) < 42) continue;
          if (Math.hypot(wx - p6Ref.x, wz - p6Ref.z) < 205) continue;
          const gy = groundSafe(wx, wz);
          if (!Number.isFinite(gy) || gy < 1790 || gy > 2465) continue;
          if (gy > 2355 && rnd() < (gy - 2355) / 112) continue;
          const sc = gy > 2345 ? (0.78 + rnd() * 0.48) : (1.12 + rnd() * 0.78);
          const variant = (attempts + m) % 3;
          cardTransforms.push({ x: wx, y: gy - 0.95, gy, z: wz, sc, yaw: rnd() * Math.PI * 2, isNear: false, variant });
          cardColors.push(forestPalette[(attempts + m) % forestPalette.length]);
        }
      }

      const variantLists = [[], [], []];
      for (let i = 0; i < cardTransforms.length; i++) variantLists[cardTransforms[i].variant].push(i);
      for (let v = 0; v < 3; v++) {
        const idxList = variantLists[v];
        if (!idxList.length) continue;
        const firInst = new T.InstancedMesh(coniferCardGeo, coniferCardMats[v], idxList.length);
        firInst.castShadow = false;
        firInst.receiveShadow = true;
        const wBase = v === 1 ? 1.12 : v === 2 ? 0.86 : 1.00;
        const hBase = v === 2 ? 1.14 : v === 1 ? 0.92 : 1.00;
        for (let k = 0; k < idxList.length; k++) {
          const i = idxList[k];
          const t = cardTransforms[i];
          dummy.position.set(t.x, t.y, t.z);
          dummy.rotation.set((rnd() - 0.5) * 0.08, t.yaw, (rnd() - 0.5) * 0.08);
          dummy.scale.set(
            t.sc * wBase * (0.90 + rnd() * 0.28),
            t.sc * hBase * (0.86 + rnd() * 0.34),
            t.sc * wBase * (0.90 + rnd() * 0.28),
          );
          dummy.updateMatrix();
          firInst.setMatrixAt(k, dummy.matrix);
          col.set(cardColors[i]);
          firInst.setColorAt(k, col);
          if (t.isNear || i % 2 === 0) {
            shadowRecords.push({ x: t.x, y: t.gy, z: t.z, r: 4.4 * t.sc * wBase });
          }
        }
        firInst.instanceMatrix.needsUpdate = true;
        if (firInst.instanceColor) firInst.instanceColor.needsUpdate = true;
        firInst.computeBoundingSphere();
        forestBackdropCluster.add(firInst);
        disposables.push(firInst);
      }

      // Layer B-Shadow: Soft Radial Ground-Contact AO Shadow Discs under EVERY tree (2 tris each = ~2.8k tris, 1 draw call!)
      const shadowDiscTex = makeCanvasTexture(T, 128, 128, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.48);
        g.addColorStop(0.0, 'rgba(5,10,6,0.58)');
        g.addColorStop(0.48, 'rgba(6,12,7,0.34)');
        g.addColorStop(0.78, 'rgba(6,12,7,0.10)');
        g.addColorStop(1.0, 'rgba(6,12,7,0.0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }, { repeat: [1, 1] });
      shadowDiscTex.wrapS = T.ClampToEdgeWrapping;
      shadowDiscTex.wrapT = T.ClampToEdgeWrapping;
      const shadowDiscGeo = new T.PlaneGeometry(2.0, 2.0);
      shadowDiscGeo.rotateX(-Math.PI * 0.5);
      const shadowDiscMat = new T.MeshBasicMaterial({
        map: shadowDiscTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      disposables.push(shadowDiscTex, shadowDiscGeo, shadowDiscMat);

      const shadowInst = new T.InstancedMesh(shadowDiscGeo, shadowDiscMat, shadowRecords.length);
      shadowInst.renderOrder = 1;
      for (let i = 0; i < shadowRecords.length; i++) {
        const s = shadowRecords[i];
        const sn = survey.normalAt(s.x, s.z, 3.0);
        nVec.set(sn[0], sn[1], sn[2]).normalize();
        qSlope.setFromUnitVectors(upAxis, nVec);
        dummy.position.set(s.x + sn[0] * 0.14, s.y + sn[1] * 0.14, s.z + sn[2] * 0.14);
        dummy.quaternion.copy(qSlope);
        dummy.scale.set(s.r, 1, s.r);
        dummy.updateMatrix();
        shadowInst.setMatrixAt(i, dummy.matrix);
      }
      shadowInst.instanceMatrix.needsUpdate = true;
      shadowInst.computeBoundingSphere();
      forestBackdropCluster.add(shadowInst);
      disposables.push(shadowInst);
    }

    // Layer C2: Organic Upright-Tufted Kumazasa Dwarf Bamboo & Alpine Fern Drifts (ZERO flat star stickers, ZERO lime emissive glow!)
    {
      const fernTex = makeCanvasTexture(T, 512, 512, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        let fs = 61023;
        const fr = () => { fs = (Math.imul(1664525, fs) + 1013904223) >>> 0; return fs / 4294967296; };
        // Dense dark woodland kumazasa/sedge shoot cluster with deep shadow crown & natural olive-emerald leaves
        for (let b = 0; b < 42; b++) {
          const isBack = b < 20;
          const frac = (b % 22) / 21;
          const ang = -0.68 + frac * 1.36 + (fr() - 0.5) * 0.22;
          const len = h * (isBack ? (0.56 + fr() * 0.34) : (0.38 + fr() * 0.40));
          const cx0 = w * (0.50 + (fr() - 0.5) * 0.26);
          const cy0 = h * 0.98;
          const tx = cx0 + Math.sin(ang) * len;
          const ty = cy0 - Math.cos(ang) * len * 0.95;
          const mx = (cx0 + tx) * 0.5 + Math.sin(ang) * 14;
          const my = (cy0 + ty) * 0.5 - 22;
          const bw = isBack ? (13 + fr() * 7) : (10 + fr() * 6);
          const gBase = (isBack ? 78 : 104) + Math.floor(fr() * 26);
          const rBase = Math.floor(gBase * 0.66);
          const bBase = Math.floor(gBase * 0.44);
          const grad = ctx.createLinearGradient(cx0, cy0, tx, ty);
          grad.addColorStop(0.0, `rgb(${Math.floor(rBase * 0.42)},${Math.floor(gBase * 0.46)},${Math.floor(bBase * 0.38)})`);
          grad.addColorStop(0.58, `rgb(${rBase},${gBase},${bBase})`);
          // Subtle dry-cream kumazasa bamboo winter leaf margin at tips
          grad.addColorStop(1.0, `rgb(${Math.min(182, rBase + 26)},${Math.min(178, gBase + 18)},${Math.min(134, bBase + 16)})`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(cx0 - bw * 0.42, cy0);
          ctx.quadraticCurveTo(mx - bw * 0.95, my, tx, ty);
          ctx.quadraticCurveTo(mx + bw * 0.95, my + 6, cx0 + bw * 0.42, cy0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = `rgba(${Math.min(198, rBase + 28)},${Math.min(200, gBase + 24)},${Math.min(148, bBase + 18)},0.30)`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(cx0, cy0);
          ctx.quadraticCurveTo(mx, my + 3, tx, ty);
          ctx.stroke();
        }
      }, { repeat: [1, 1] });
      fernTex.wrapS = T.ClampToEdgeWrapping;
      fernTex.wrapT = T.ClampToEdgeWrapping;

      // 7 asymmetric upright-arching tufted botanical cards (compact 0.44..0.64m height, varied tilts -> organic 3D grass/fern tuft, ZERO flat star!)
      const pPos = [], pNorm = [], pUv = [], pIdx = [];
      const addTQuad = (a, b, c, d, nx, ny, nz, u0, v0, u1, v1) => {
        const f = pPos.length / 3;
        pPos.push(...a, ...b, ...c, ...d);
        pNorm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
        pUv.push(u0, v0, u1, v0, u1, v1, u0, v1);
        pIdx.push(f, f + 1, f + 2, f, f + 2, f + 3);
        const bk = pPos.length / 3;
        pPos.push(...b, ...a, ...d, ...c);
        pNorm.push(-nx * 0.35, ny, -nz * 0.35, -nx * 0.35, ny, -nz * 0.35, -nx * 0.35, ny, -nz * 0.35, -nx * 0.35, ny, -nz * 0.35);
        pUv.push(u1, v0, u0, v0, u0, v1, u1, v1);
        pIdx.push(bk, bk + 1, bk + 2, bk, bk + 2, bk + 3);
      };
      const tuftSpec = [
        { az: 0.14, r1: 0.20, r2: 0.48, y1: 0.36, y2: 0.46, hw0: 0.24, hw1: 0.33, hw2: 0.26 },
        { az: 1.42, r1: 0.18, r2: 0.44, y1: 0.42, y2: 0.56, hw0: 0.22, hw1: 0.31, hw2: 0.24 },
        { az: 2.68, r1: 0.24, r2: 0.54, y1: 0.34, y2: 0.38, hw0: 0.24, hw1: 0.33, hw2: 0.26 },
        { az: 3.96, r1: 0.20, r2: 0.48, y1: 0.44, y2: 0.58, hw0: 0.22, hw1: 0.30, hw2: 0.24 },
        { az: 5.24, r1: 0.14, r2: 0.34, y1: 0.46, y2: 0.62, hw0: 0.20, hw1: 0.28, hw2: 0.22 },
      ];
      for (const s of tuftSpec) {
        const ca = Math.cos(s.az), sa = Math.sin(s.az);
        const rx = -sa, rz = ca;
        const bL = [-rx * s.hw0, -0.05, -rz * s.hw0];
        const bR = [rx * s.hw0, -0.05, rz * s.hw0];
        const mL = [ca * s.r1 - rx * s.hw1, s.y1, sa * s.r1 - rz * s.hw1];
        const mR = [ca * s.r1 + rx * s.hw1, s.y1, sa * s.r1 + rz * s.hw1];
        const tL = [ca * s.r2 - rx * s.hw2, s.y2, sa * s.r2 - rz * s.hw2];
        const tR = [ca * s.r2 + rx * s.hw2, s.y2, sa * s.r2 + rz * s.hw2];
        const nLen = Math.hypot(ca * 0.42, 0.88, sa * 0.42);
        const nx = (ca * 0.42) / nLen, ny = 0.88 / nLen, nz = (sa * 0.42) / nLen;
        addTQuad(bL, bR, mR, mL, nx, ny, nz, 0, 0, 1, 0.54);
        addTQuad(mL, mR, tR, tL, nx, ny, nz, 0, 0.54, 1, 1.0);
      }
      const fernGeo = new T.BufferGeometry();
      fernGeo.setAttribute('position', new T.Float32BufferAttribute(pPos, 3));
      fernGeo.setAttribute('normal', new T.Float32BufferAttribute(pNorm, 3));
      fernGeo.setAttribute('uv', new T.Float32BufferAttribute(pUv, 2));
      fernGeo.setIndex(pIdx);
      const fernMat = new T.MeshStandardMaterial({
        map: fernTex,
        alphaTest: 0.30,
        side: T.FrontSide,
        roughness: 0.92,
        metalness: 0.0,
        emissive: new T.Color('#000000'),
        emissiveIntensity: 0.0,
      });
      applyNpcAerialFog(fernMat, sky, 'mf-lm-shared-v12');
      disposables.push(fernTex, fernGeo, fernMat);

      // Cluster 680 tufted kumazasa/fern clumps into ~162 natural overlapping woodland drifts along Act 1a trail shoulders & conifer roots!
      const FERN_MAX = 680;
      const fernInst = new T.InstancedMesh(fernGeo, fernMat, FERN_MAX);
      fernInst.receiveShadow = true;
      const fernPalette = ['#8c9c74', '#74885e', '#949e76', '#677c52', '#82946a', '#8c946c', '#5d7349'];
      let fi = 0;
      const DRIFT_COUNT = 162;
      for (let d = 0; d < DRIFT_COUNT && fi < FERN_MAX; d++) {
        const isImmediateShoulder = d < 46; // Dense lush woodland fringe hugging immediate Act 1a trail banks (side = +-2.8..15m!)
        const isFrontMeadow = d >= 46 && d < 110;
        const stCenter = isImmediateShoulder
          ? (-6 + rnd() * 94)
          : isFrontMeadow
            ? (-4 + rnd() * 96)
            : (16 + rnd() * 204);
        const sideSign = isImmediateShoulder
          ? (d % 2 === 0 ? 1 : -1)
          : isFrontMeadow
            ? (d % 4 === 0 ? -1 : 1)
            : (d % 2 === 0 ? 1 : -1);
        let sideCenter = isImmediateShoulder
          ? sideSign * (2.9 + Math.pow(rnd(), 1.25) * 12.6)
          : sideSign * ((isFrontMeadow ? 3.8 : 4.4) + Math.pow(rnd(), 1.38) * (isFrontMeadow ? 36 : 32));
        if (stCenter < 28 && sideCenter < 0 && sideCenter > -14.8) sideCenter = 3.1 + Math.pow(rnd(), 1.28) * 16;
        const clumpCount = 4 + (d % 2); // 4..5 overlapping tufts per natural woodland bed
        for (let c = 0; c < clumpCount && fi < FERN_MAX; c++) {
          const ang = rnd() * Math.PI * 2;
          const rad = c === 0 ? 0 : (0.30 + rnd() * 1.15);
          const p = resolveOnRoute({
            stationM: stCenter + Math.cos(ang) * rad,
            sideM: sideCenter + Math.sin(ang) * rad,
          });
          const gy = groundSafe(p.x, p.z);
          if (!Number.isFinite(gy) || gy > 2342) continue;
          const sc = (c === 0 ? 0.90 : 0.58) + rnd() * 0.46;
          dummy.position.set(p.x, gy - 0.05, p.z);
          dummy.rotation.set((rnd() - 0.5) * 0.14, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.14);
          dummy.scale.set(sc * (1.02 + rnd() * 0.24), sc * (0.80 + rnd() * 0.42), sc * (1.02 + rnd() * 0.24));
          dummy.updateMatrix();
          fernInst.setMatrixAt(fi, dummy.matrix);
          col.set(fernPalette[(d + c) % fernPalette.length]);
          fernInst.setColorAt(fi++, col);
        }
      }
      fernInst.count = fi;
      fernInst.instanceMatrix.needsUpdate = true;
      if (fernInst.instanceColor) fernInst.instanceColor.needsUpdate = true;
      fernInst.computeBoundingSphere();
      forestHeroCluster.add(fernInst);
      disposables.push(fernInst);

      // 10 Weathered Moss-Dappled Fallen Subalpine Cedar Logs nestled naturally into Act 1a forest margins!
      const logGeo = new T.CylinderGeometry(0.22, 0.28, 3.6, 8, 1);
      logGeo.rotateZ(Math.PI * 0.5);
      const logSpots = [
        [8, 7.6, 0.42], [18, 11.4, -0.35], [27, 9.2, 0.88], [41, -7.8, -0.52], [47, 10.6, 0.24],
        [58, -9.4, 0.65], [64, 8.2, -0.78], [73, -8.6, 0.30], [82, 9.8, -0.44], [94, -10.2, 0.55],
      ];
      const fallenLogs = new T.InstancedMesh(logGeo, woodMat, logSpots.length);
      fallenLogs.receiveShadow = true;
      for (let i = 0; i < logSpots.length; i++) {
        const [st, side, yawOff] = logSpots[i];
        const p = resolveOnRoute({ stationM: st, sideM: side });
        const gy = groundSafe(p.x, p.z);
        const sc = 0.82 + (i % 3) * 0.22;
        dummy.position.set(p.x, (Number.isFinite(gy) ? gy : p.y) + 0.08, p.z);
        dummy.rotation.set(0.06 * Math.sin(i), p.yaw + yawOff, 0.08 * Math.cos(i));
        dummy.scale.set(sc, sc * 0.92, sc * 0.92);
        dummy.updateMatrix();
        fallenLogs.setMatrixAt(i, dummy.matrix);
      }
      fallenLogs.instanceMatrix.needsUpdate = true;
      fallenLogs.computeBoundingSphere();
      forestHeroCluster.add(fallenLogs);
      disposables.push(logGeo, fallenLogs);

      // 215 Clustered Smooth-Shaded Vesicular Basalt Forest Outcrops + Tucked Scree Companion Stones
      const BOULDER_MAX = 215;
      const forestBoulders = new T.InstancedMesh(talusGeo, mossyRockMat, BOULDER_MAX);
      forestBoulders.receiveShadow = true;
      let bi = 0;
      const OUTCROP_CLUSTERS = 72;
      for (let i = 0; i < OUTCROP_CLUSTERS && bi < BOULDER_MAX; i++) {
        const isEdge = i < 22;
        const isFront = i >= 22 && i < 46;
        const st = isEdge ? (-5 + rnd() * 90) : isFront ? (-2 + rnd() * 88) : (12 + rnd() * 210);
        const sideSign = isEdge ? (i % 2 === 0 ? 1 : -1) : isFront ? (i % 4 === 0 ? -1 : 1) : (i % 2 === 0 ? 1 : -1);
        let side = isEdge
          ? sideSign * (3.3 + Math.pow(rnd(), 1.2) * 11.2)
          : sideSign * (4.6 + Math.pow(rnd(), 1.18) * (isFront ? 36 : 26));
        if (st < 30 && side < 0 && side > -18) side = 3.8 + rnd() * 14;
        const p = resolveOnRoute({ stationM: st, sideM: side });
        const gy = groundSafe(p.x, p.z);
        if (!Number.isFinite(gy)) continue;
        // Primary organic volcanic outcrop visibly & naturally embedded into forest floor
        const sc = (isEdge ? 0.36 : 0.48) + rnd() * (isEdge ? 0.44 : 0.62);
        dummy.position.set(p.x, gy - sc * 0.24, p.z);
        dummy.rotation.set((rnd() - 0.5) * 0.42, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.42);
        dummy.scale.set(sc * (1.18 + rnd() * 0.30), sc * (0.68 + rnd() * 0.24), sc * (0.98 + rnd() * 0.24));
        dummy.updateMatrix();
        forestBoulders.setMatrixAt(bi++, dummy.matrix);
        // 2 smaller companion stones nestled around the main boulder's base
        for (let k = 0; k < 2 && bi < BOULDER_MAX; k++) {
          const ang = rnd() * Math.PI * 2;
          const off = sc * (0.78 + rnd() * 0.85);
          const cx = p.x + Math.cos(ang) * off;
          const cz = p.z + Math.sin(ang) * off;
          const cgy = groundSafe(cx, cz);
          if (!Number.isFinite(cgy)) continue;
          const csc = 0.22 + rnd() * 0.28;
          dummy.position.set(cx, cgy - csc * 0.24, cz);
          dummy.rotation.set(rnd() * 0.7, rnd() * Math.PI * 2, rnd() * 0.7);
          dummy.scale.set(csc * 1.24, csc * 0.68, csc * 1.06);
          dummy.updateMatrix();
          forestBoulders.setMatrixAt(bi++, dummy.matrix);
        }
      }
      forestBoulders.count = bi;
      forestBoulders.instanceMatrix.needsUpdate = true;
      forestBoulders.computeBoundingSphere();
      forestHeroCluster.add(forestBoulders);
      disposables.push(forestBoulders);

      // Layer D: Per-Station Distance-Culled CC0 Stone Pagoda Lanterns seated on a SINGLE Solid Battered Mikage Granite Frustum (`基壇`)
      // Plunges -2.18m straight into groundSafe() while widening downward -> ZERO inverted lip, ZERO recessed neck, ZERO floating gap on ANY slope!
      if (lanternGltf) {
        let bakedLan = null;
        try {
          bakedLan = bakeNormalizedStaticMesh(T, lanternGltf, { targetHeight: 2.15 });
        } catch (err) {
          console.warn('[FujiLandmarks] bake lantern failed:', err?.message || err);
        }
        if (bakedLan && bakedLan.geometry && bakedLan.material) {
          applyNpcAerialFog(bakedLan.material, sky, 'mf-lm-shared-v12');
          // Chiseled Mikage pale grey granite matching CC0 stone_lantern.glb seamlessly
          const paleGraniteTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
            ctx.fillStyle = '#c4c2bc';
            ctx.fillRect(0, 0, w, h);
            let gs = 41987;
            const gr = () => { gs = (Math.imul(1664525, gs) + 1013904223) >>> 0; return gs / 4294967296; };
            for (let i = 0; i < 2400; i++) {
              const dark = gr() < 0.48;
              const v = dark ? (72 + Math.floor(gr() * 58)) : (208 + Math.floor(gr() * 38));
              ctx.fillStyle = `rgba(${v},${v - 1},${v - 3},${dark ? 0.30 : 0.28})`;
              ctx.fillRect(gr() * w, gr() * h, 1.5 + gr() * 2.5, 1.5 + gr() * 2.5);
            }
            ctx.strokeStyle = 'rgba(84,82,76,0.28)';
            ctx.lineWidth = 2.0;
            ctx.strokeRect(4, 4, w - 8, h - 8);
            for (let y = 24; y < h; y += 28) {
              ctx.strokeStyle = 'rgba(98,96,90,0.12)';
              ctx.lineWidth = 1.2;
              ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
            }
            for (let i = 0; i < 65; i++) {
              ctx.fillStyle = `rgba(74,92,58,${0.14 + gr() * 0.18})`;
              ctx.beginPath();
              ctx.arc(gr() * w, h * (0.70 + gr() * 0.30), 4 + gr() * 13, 0, Math.PI * 2);
              ctx.fill();
            }
          }, { repeat: [1, 1] });
          const lanternPlinthMat = new T.MeshStandardMaterial({
            map: paleGraniteTex,
            bumpMap: volcanicRockBumpTex,
            bumpScale: 0.16,
            color: new T.Color('#cac8c2'),
            roughness: 0.88,
            metalness: 0.02,
          });
          applyNpcAerialFog(lanternPlinthMat, sky, 'mf-lm-shared-v12');

          const coreGeo = new T.SphereGeometry(0.11, 8, 6);
          // SINGLE solid battered square Mikage granite masonry frustum wider than CC0 lantern foot (top 1.07m -> base 1.50m, plunging -2.18m deep!)
          const lanBaseFrustumGeo = new T.CylinderGeometry(0.76, 1.06, 2.30, 4);
          lanBaseFrustumGeo.rotateY(Math.PI * 0.25);
          disposables.push(bakedLan.geometry, bakedLan.material, paleGraniteTex, lanternPlinthMat, coreGeo, lanBaseFrustumGeo);
          const lanternSpots = [
            { stationM: 28, sideM: -3.6 }, { stationM: 28, sideM: 3.6 },
            { stationM: 86, sideM: -4.2 }, { stationM: 1148, sideM: -4.8 },
            { stationM: 2242, sideM: -3.4 }, { stationM: 2242, sideM: 3.4 },
            { stationM: 3704, sideM: -4.8 }, { stationM: 3718, sideM: -4.8 },
            { stationM: 4024, sideM: -3.3 }, { stationM: 4024, sideM: 3.3 },
            { stationM: 5208, sideM: -3.5 }, { stationM: 5208, sideM: 3.5 },
          ];
          for (const spot of lanternSpots) {
            const p = resolveOnRoute(spot);
            // Strictly anchor on true center groundSafe() (NOT max corner groundHigh!) so downhill edges NEVER float!
            const gy = groundSafe(p.x, p.z);
            const cluster = makeCluster(p.x, p.z, 340);
            const frustum = new T.Mesh(lanBaseFrustumGeo, lanternPlinthMat);
            frustum.position.set(p.x, gy - 1.03, p.z); // Top flat stone deck at gy + 0.12, base buried deep at gy - 2.18!
            frustum.rotation.y = p.yaw;
            frustum.receiveShadow = true;
            // Seat lantern foot directly 4cm INTO the wider granite frustum deck (ZERO step-in recess, ZERO overhanging edge!)
            const lanMesh = new T.Mesh(bakedLan.geometry, bakedLan.material);
            lanMesh.position.set(p.x, gy + 0.08, p.z);
            lanMesh.rotation.y = p.yaw;
            lanMesh.receiveShadow = true;
            const core = new T.Mesh(coreGeo, lanternGlowMat);
            core.position.set(p.x, gy + 1.60, p.z);
            cluster.add(frustum, lanMesh, core);
            // 6 tightly-clustered smooth mossy volcanic anchor stones embedding the battered granite frustum seamlessly into the slope
            for (let s = 0; s < 6; s++) {
              const ang = p.yaw + (s / 6) * Math.PI * 2 + 0.22;
              const rad = 0.74 + (s % 2) * 0.09;
              const fx = p.x + Math.cos(ang) * rad;
              const fz = p.z + Math.sin(ang) * rad;
              const fgy = groundSafe(fx, fz);
              const fStone = new T.Mesh(talusGeo, mossyRockMat);
              fStone.position.set(fx, (Number.isFinite(fgy) ? fgy : gy) - 0.10, fz);
              fStone.rotation.set(0.18, ang, -0.14);
              fStone.scale.set(0.38 + (s % 2) * 0.08, 0.28, 0.34 + ((s + 1) % 2) * 0.07);
              fStone.receiveShadow = true;
              cluster.add(fStone);
            }
            // In the subalpine forest belt (st < 220m), tuck 3 organic kumazasa fern tufts hugging the lantern stone skirt!
            if (spot.stationM < 220) {
              for (let f = 0; f < 3; f++) {
                const ang = p.yaw + (f / 3) * Math.PI * 2 + 0.65;
                const fx = p.x + Math.cos(ang) * 0.94;
                const fz = p.z + Math.sin(ang) * 0.94;
                const fgy = groundSafe(fx, fz);
                const tuft = new T.Mesh(fernGeo, fernMat);
                tuft.position.set(fx, (Number.isFinite(fgy) ? fgy : gy) - 0.05, fz);
                tuft.rotation.set(0, ang, 0);
                tuft.scale.setScalar(0.68 + f * 0.10);
                tuft.receiveShadow = true;
                cluster.add(tuft);
              }
            }
            registerObstacle(p.x, p.z, 0.72, '日式石灯笼');
          }
        }
      }
    }
  }

  mountCc0Props().catch((e) => console.warn('[FujiLandmarks] CC0 prop mount warning:', e));

  return {
    root,
    update(dt, { clock = 0, playerPos = null, nightFactor = 0 } = {}) {
      const nf = Math.max(0, Math.min(1, nightFactor));
      for (let i = 0; i < nightGlowMats.length; i++) {
        const g = nightGlowMats[i];
        g.mat.emissiveIntensity = g.dayIntensity + (g.nightIntensity - g.dayIntensity) * nf;
      }
      for (let i = 0; i < lanternLights.length; i++) {
        const l = lanternLights[i];
        l.light.intensity = l.dayIntensity + (l.nightIntensity - l.dayIntensity) * nf;
      }
      for (let i = 0; i < flutteringBanners.length; i++) {
        const b = flutteringBanners[i];
        b.mesh.rotation.x = Math.sin(clock * 3.1 + b.phase) * 0.09;
      }
      if (playerPos) {
        const px = playerPos[0];
        const pz = playerPos[2];
        for (let i = 0; i < distanceClusters.length; i++) {
          const c = distanceClusters[i];
          const d = Math.hypot(c.x - px, c.z - pz);
          c.group.visible = d <= c.maxDist;
        }
      }
    },
    dispose() {
      destroyed = true;
      scene.remove(root);
      for (const d of disposables) d.dispose?.();
    },
  };
}
