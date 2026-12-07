// Matterhorn (瑞士马特洪峰 · 赫恩利山脊 4,478m) Bespoke Swiss-Italian Alpine Landmarks Builder (matterhorn-landmarks.mjs)
// Strictly forged under Skill v13.0 Engineering & Identity Distinctiveness Standards:
//   - Single shared customProgramCacheKey (`mf-lm-shared-v13`) on all procedural PBR landmark materials (keeps total WebGL2 programs <= 85!)
//   - 100% Real CC0 PBR Subalpine Conifers (`alpine_larch.glb` + `swiss_pine.glb`) — ZERO procedural cone trees!
//   - Solid 2D Oriented Bounding Box (`registerBoxObstacle`) colliders on ALL buildings, helipad & summit plinth
//   - Zero-Bury High-Ground Terrace Grounding (`floorY = Math.max(centerY, maxY) + 0.18`) + battered Valais gneiss foundations
//   - Iconic Swiss-Italian Landmarks:
//       1. Kapelle Maria zum Schnee (Schwarzsee Whitewashed Chapel 2,580m + bell turret + Swiss flag)
//       2. Swiss Yellow Wanderweg Fingerposts & Red-White-Red (`Weiss-Rot-Weiss`) Alpine Blazes
//       3. Hörnlihütte SAC Refuge (3,260m stone & weathered larch chalet + terrace + Swiss/Valais flags + Air Zermatt 'H' Helipad)
//       4. Solvayhütte (4,003m cliff-cantilevered timber emergency bivouac + iron I-beams + rescue antenna)
//       5. Authentic Hörnli Fixed Climbing Ropes (`Fixseile`) & Forged Iron Pitons across Acts 2–5
//       6. Weathered Bronze St. Bernard Summit Cross (4,478m) & 1865 Whymper First Ascent Memorial Plaque
//       7. Animated Circling Red-and-White Air Zermatt Alpine Rescue Helicopter

import {
  applyNpcAerialFog,
} from '../../../everest-npc-models.mjs?build=everest-ascent-116';
import {
  buildAlpineConiferForest,
} from '../../kits/mountain/mountain-alpine-flora.mjs?build=mountain-forge-13';
import {
  createArchitecturalPbrLibrary,
} from '../../kits/mountain/mountain-pbr-materials.mjs?build=mountain-forge-14';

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

export function buildMatterhornLandmarks({
  T,
  pack,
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
}) {
  const root = new T.Group();
  root.name = '马特洪峰瑞士阿尔卑斯地标群';
  scene.add(root);

  const disposables = [];
  const nightGlowMats = [];
  const lanternLights = [];
  const flutteringFlags = [];
  const distanceClusters = [];
  let destroyed = false;

  const groundSafe = (x, z) => {
    const ry = renderGroundAt ? renderGroundAt(x, z) : survey.sample(x, z);
    const ey = survey.sample(x, z);
    if (Number.isFinite(ry) && Number.isFinite(ey)) return Math.min(ry, ey);
    return Number.isFinite(ey) ? ey : (Number.isFinite(ry) ? ry : 2580);
  };

  const groundHigh = (x, z) => {
    const ry = renderGroundAt ? renderGroundAt(x, z) : survey.sample(x, z);
    const ey = survey.sample(x, z);
    if (Number.isFinite(ry) && Number.isFinite(ey)) return Math.max(ry, ey);
    return Number.isFinite(ey) ? ey : (Number.isFinite(ry) ? ry : 2580);
  };

  function sampleFootprintElevation(cx, cz, yaw, halfW, halfD) {
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const ew = halfW + 0.85;
    const ed = halfD + 0.85;
    const pts = [
      [0, 0],
      [-halfW, -halfD], [halfW, -halfD], [-halfW, halfD], [halfW, halfD],
      [0, -halfD], [0, halfD], [-halfW, 0], [halfW, 0],
      [-ew, -ed], [ew, -ed], [-ew, ed], [ew, ed],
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
    if (!Number.isFinite(maxY)) maxY = Number.isFinite(centerY) ? centerY : 2580;
    if (!Number.isFinite(minY)) minY = maxY - 1.5;
    const floorY = (Number.isFinite(centerY) ? Math.max(centerY, maxY) : maxY) + 0.20;
    const plinthDepth = Math.max(6.2, (floorY - minY) + 5.2);
    return { floorY, minY, plinthDepth };
  }

  function registerFootprintObstacles(cx, cz, yaw, halfW, halfD, label, { offsetZ = 0 } = {}) {
    if (typeof registerBoxObstacle === 'function') {
      registerBoxObstacle(cx, cz, halfW, halfD, yaw, label, { offsetZ });
      return;
    }
    registerObstacle(cx, cz, Math.max(halfW, halfD) * 0.85, label);
  }

  function makeCluster(x, z, maxDist = 1150) {
    const g = new T.Group();
    root.add(g);
    distanceClusters.push({ group: g, x, z, maxDist });
    return g;
  }

  const ptOnRoute = (stationM, sideM = 0) => resolveOnRoute({ stationM, sideM });

  function makeFogMat(opts) {
    const mat = new T.MeshStandardMaterial(opts);
    applyNpcAerialFog(mat, sky, 'mf-lm-shared-v13');
    disposables.push(mat);
    return mat;
  }

  // --- Skill v14.0 Shared 512x512 Paired Albedo + BumpMap Architectural PBR Library ---
  const pbrLib = createArchitecturalPbrLibrary(T, sky, disposables, 'mf-lm-shared-v13');
  const {
    gneissMat,
    naturalRockMat,
    plasterMat,
    larchMat,
    darkWoodMat,
    slateMat,
    metalRoofMat,
    bronzeMat,
    copperMat,
    glassDarkMat,
  } = pbrLib;

  const swissFlagTex = makeCanvasTexture(T, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#d52b1e';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(w * 0.40, h * 0.19, w * 0.20, h * 0.62);
    ctx.fillRect(w * 0.19, h * 0.40, w * 0.62, h * 0.20);
  });

  const valaisFlagTex = makeCanvasTexture(T, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w * 0.5, h);
    ctx.fillStyle = '#d52b1e';
    ctx.fillRect(w * 0.5, 0, w * 0.5, h);
    const drawStar = (cx, cy, r, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? r : r * 0.42;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    };
    for (let i = 0; i < 4; i++) {
      drawStar(w * 0.24, h * (0.20 + i * 0.20), 6.5, '#d52b1e');
      drawStar(w * 0.76, h * (0.20 + i * 0.20), 6.5, '#ffffff');
    }
    for (let i = 0; i < 5; i++) {
      drawStar(w * 0.50, h * (0.14 + i * 0.18), 5.8, i % 2 === 0 ? '#d52b1e' : '#ffffff');
    }
  });

  const helipadTex = makeCanvasTexture(T, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#585e66';
    ctx.fillRect(0, 0, w, h);
    // Concrete deck expansion joints & scuff wear
    ctx.strokeStyle = 'rgba(28,32,38,0.34)';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke();
    // Crisp aviation yellow touchdown ring + dashed outer caution border
    ctx.strokeStyle = '#f2be22';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 198, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f7f7f2';
    ctx.fillRect(w * 0.31, h * 0.24, w * 0.10, h * 0.52);
    ctx.fillRect(w * 0.59, h * 0.24, w * 0.10, h * 0.52);
    ctx.fillRect(w * 0.31, h * 0.45, w * 0.38, h * 0.10);
    ctx.fillStyle = '#f2be22';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AIR ZERMATT · 3260m', w / 2, h * 0.87);
  });

  const blazeTex = makeCanvasTexture(T, 128, 96, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h * 0.33);
    ctx.fillStyle = '#d52b1e';
    ctx.fillRect(0, h * 0.33, w, h * 0.34);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, h * 0.67, w, h * 0.33);
  });

  // Authentic Swiss Alpine Chalet Mullioned Glass Window (paired with true 3D hinged shutters on buildings!)
  const chaletWindowTex = makeCanvasTexture(T, 256, 192, (ctx, w, h) => {
    ctx.fillStyle = '#3c2a1b';
    ctx.fillRect(0, 0, w, h);
    const gx = 12;
    const gw = w - 24;
    ctx.fillStyle = '#edeae0';
    ctx.fillRect(gx, 10, gw, h - 20);
    const grad = ctx.createLinearGradient(gx, 18, gx, h - 18);
    grad.addColorStop(0, '#182c42');
    grad.addColorStop(0.46, '#23384c');
    grad.addColorStop(0.76, '#4c3e30');
    grad.addColorStop(1, '#846038');
    ctx.fillStyle = grad;
    ctx.fillRect(gx + 10, 18, gw - 20, h - 36);
    ctx.fillStyle = 'rgba(195,222,248,0.18)';
    ctx.beginPath();
    ctx.moveTo(gx + 12, 18);
    ctx.lineTo(gx + gw * 0.56, 18);
    ctx.lineTo(gx + 12, h * 0.66);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#edeae0';
    ctx.fillRect(gx + Math.round(gw * 0.5) - 4, 14, 8, h - 28);
    ctx.fillRect(gx + 8, Math.round(h * 0.5) - 4, gw - 16, 8);
  });

  const shutterTex = makeCanvasTexture(T, 128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#b92620';
    ctx.fillRect(0, 0, w, h);
    // Classic Valais diagonal white stripe & dark wood louver slats
    ctx.fillStyle = '#f2efe6';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.36); ctx.lineTo(w, h * 0.48); ctx.lineTo(w, h * 0.64); ctx.lineTo(0, h * 0.52);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(32,14,10,0.52)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    for (let y = 18; y < h - 18; y += 16) {
      ctx.fillStyle = 'rgba(24,10,8,0.16)';
      ctx.fillRect(10, y, w - 20, 3);
    }
  });

  const solarPanelTex = makeCanvasTexture(T, 256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#14223b';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(175,205,235,0.45)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= w; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y <= h; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.strokeStyle = '#c8d0d8';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);
  }, { repeat: [2.0, 1.0] });

  const windsockTex = makeCanvasTexture(T, 128, 64, (ctx, w, h) => {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#e33b24' : '#f7f7f2';
      ctx.fillRect(i * (w / 5), 0, Math.ceil(w / 5) + 1, h);
    }
  });

  disposables.push(
    swissFlagTex, valaisFlagTex, helipadTex, blazeTex,
    chaletWindowTex, shutterTex, solarPanelTex, windsockTex
  );

  const ironMat = makeFogMat({ color: 0x3a3f46, roughness: 0.48, metalness: 0.76 });
  const goldMat = makeFogMat({ color: 0xd8a83c, roughness: 0.28, metalness: 0.86 });
  const ropeMat = makeFogMat({ color: 0xbda378, roughness: 0.94, metalness: 0.02 });
  const yellowSignMat = makeFogMat({ color: 0xf0be26, roughness: 0.44, metalness: 0.14 });
  const swissRedMat = makeFogMat({ color: 0xc8231d, roughness: 0.52, metalness: 0.10 });
  const swissWhiteMat = makeFogMat({ color: 0xf4f4f0, roughness: 0.56, metalness: 0.05 });
  const shutterMat = makeFogMat({ map: shutterTex, roughness: 0.62, metalness: 0.06 });
  const swissFlagMat = makeFogMat({ map: swissFlagTex, side: T.DoubleSide, roughness: 0.75 });
  const valaisFlagMat = makeFogMat({ map: valaisFlagTex, side: T.DoubleSide, roughness: 0.75 });
  const helipadMat = makeFogMat({ map: helipadTex, roughness: 0.84, metalness: 0.06 });
  const blazeMat = makeFogMat({ map: blazeTex, roughness: 0.70, metalness: 0.04 });
  const solarPanelMat = makeFogMat({ map: solarPanelTex, roughness: 0.22, metalness: 0.58 });
  const windsockMat = makeFogMat({ map: windsockTex, side: T.DoubleSide, roughness: 0.72 });
  const lichenMat = makeFogMat({ color: 0xc2d83a, roughness: 0.88, metalness: 0.02 });

  const chaletWinMat = makeFogMat({
    map: chaletWindowTex,
    emissive: 0xffa84c,
    emissiveIntensity: 0.08,
    roughness: 0.24,
    metalness: 0.28,
  });
  nightGlowMats.push({ mat: chaletWinMat, dayIntensity: 0.08, nightIntensity: 1.45 });

  const warmWindowMat = makeFogMat({
    color: 0xffd28a,
    emissive: 0xff9a38,
    emissiveIntensity: 0.24,
    roughness: 0.25,
    metalness: 0.12,
  });
  nightGlowMats.push({ mat: warmWindowMat, dayIntensity: 0.24, nightIntensity: 2.60 });

  const heliBeaconMat = makeFogMat({
    color: 0xffc642,
    emissive: 0xff8c1a,
    emissiveIntensity: 0.45,
    roughness: 0.22,
  });
  nightGlowMats.push({ mat: heliBeaconMat, dayIntensity: 0.40, nightIntensity: 3.40 });

  function addFlagpole(parent, x, y, z, height, flagTexMat, phase = 0) {
    const poleGeo = new T.CylinderGeometry(0.045, 0.065, height, 8);
    const pole = new T.Mesh(poleGeo, ironMat);
    pole.position.set(x, y + height * 0.5, z);
    const finialGeo = new T.SphereGeometry(0.11, 8, 8);
    const finial = new T.Mesh(finialGeo, goldMat);
    finial.position.set(x, y + height + 0.06, z);
    const flagGeo = new T.PlaneGeometry(1.45, 1.45, 6, 2);
    flagGeo.translate(0.74, 0, 0);
    const flag = new T.Mesh(flagGeo, flagTexMat);
    flag.position.set(x, y + height - 0.82, z);
    parent.add(pole, finial, flag);
    disposables.push(poleGeo, finialGeo, flagGeo);
    flutteringFlags.push({ mesh: flag, phase });
    return flag;
  }

  function makeSignLabelTex(topText, subText, accent = '#d52b1e') {
    const tex = makeCanvasTexture(T, 512, 144, (ctx, w, h) => {
      ctx.fillStyle = '#f2c12e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#24201c';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w - 78, 0, 78, h);
      ctx.fillStyle = accent;
      ctx.fillRect(w - 58, 22, 40, 100);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w - 58, 56, 40, 32);
      ctx.fillStyle = '#181818';
      ctx.font = 'bold 42px sans-serif';
      ctx.fillText(topText, 24, 62);
      ctx.font = '600 28px sans-serif';
      ctx.fillStyle = '#2c2924';
      ctx.fillText(subText, 24, 110);
    });
    disposables.push(tex);
    return tex;
  }

  // Skill v14.0 Multi-Blade Swiss Wanderweg Signpost (cast-iron collars, elevation plaque, dual angled arrow blades!)
  function buildWanderwegPost(parent, stationM, sideM, topText, subText, yawExtra = 0, secondBlade = null) {
    const p = ptOnRoute(stationM, sideM);
    const gy = groundHigh(p.x, p.z);
    const g = new T.Group();
    g.position.set(p.x, gy, p.z);
    g.rotation.y = p.yaw + yawExtra;

    const postGeo = new T.CylinderGeometry(0.055, 0.072, 2.95, 10);
    const post = new T.Mesh(postGeo, ironMat);
    post.position.y = 1.32;
    const baseGeo = new T.CylinderGeometry(0.28, 0.38, 0.46, 8);
    const base = new T.Mesh(baseGeo, naturalRockMat);
    base.position.y = 0.08;
    const capGeo = new T.CylinderGeometry(0.095, 0.08, 0.14, 10);
    const cap = new T.Mesh(capGeo, yellowSignMat);
    cap.position.y = 2.84;

    const addBlade = (t1, t2, yOff, rotY) => {
      const bGrp = new T.Group();
      bGrp.position.y = yOff;
      bGrp.rotation.y = rotY;
      const collarGeo = new T.CylinderGeometry(0.085, 0.085, 0.16, 8);
      const collar = new T.Mesh(collarGeo, ironMat);
      const lblTex = makeSignLabelTex(t1, t2);
      const lblMat = makeFogMat({ map: lblTex, roughness: 0.42, metalness: 0.10 });
      const bladeGeo = new T.BoxGeometry(1.22, 0.32, 0.042);
      const blade = new T.Mesh(bladeGeo, lblMat);
      blade.position.set(0.62, 0, 0);
      const tipGeo = new T.ConeGeometry(0.225, 0.25, 4);
      tipGeo.rotateZ(-Math.PI / 2);
      tipGeo.rotateX(Math.PI / 4);
      const tip = new T.Mesh(tipGeo, swissWhiteMat);
      tip.position.set(1.34, 0, 0);
      bGrp.add(collar, blade, tip);
      g.add(bGrp);
      disposables.push(collarGeo, bladeGeo, tipGeo);
    };

    addBlade(topText, subText, 2.42, 0);
    const sec = secondBlade || { top: 'Zermatt · Schwarzsee', sub: '1,620m · Bergweg', rot: Math.PI * 0.76 };
    addBlade(sec.top, sec.sub, 2.02, sec.rot ?? Math.PI * 0.76);

    g.add(post, base, cap);
    parent.add(g);
    disposables.push(postGeo, baseGeo, capGeo);
    registerObstacle(p.x, p.z, 0.44, `瑞士徒步路标 · ${topText}`);
  }

  // Skill v14.0 Forged-Bronze Swiss Panoramatafel (Circular Peak-Finder Dial on Dry-Stone Pedestal)
  function buildPanoramaDial(parent, stationM, sideM, titleLabel) {
    const p = ptOnRoute(stationM, sideM);
    const gy = groundHigh(p.x, p.z);
    const g = new T.Group();
    g.position.set(p.x, gy, p.z);
    g.rotation.y = p.yaw;

    const pedGeo = new T.CylinderGeometry(0.46, 0.62, 1.15, 8);
    const ped = new T.Mesh(pedGeo, gneissMat);
    ped.position.y = 0.52;
    const rimGeo = new T.CylinderGeometry(0.62, 0.56, 0.10, 20);
    const rim = new T.Mesh(rimGeo, bronzeMat);
    rim.position.y = 1.14;
    const dialTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#5c462a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#e5c574';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(w / 2, h / 2, 112, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(w / 2, h / 2, 68, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(w / 2 + Math.cos(a) * 28, h / 2 + Math.sin(a) * 28);
        ctx.lineTo(w / 2 + Math.cos(a) * 108, h / 2 + Math.sin(a) * 108);
        ctx.stroke();
      }
      ctx.fillStyle = '#fae6ae';
      ctx.font = 'bold 18px serif';
      ctx.textAlign = 'center';
      ctx.fillText('MONTE ROSA 4634m', w / 2, 46);
      ctx.fillText('MATTERHORN 4478m', w / 2, 224);
    });
    const dialMat = makeFogMat({ map: dialTex, roughness: 0.36, metalness: 0.72 });
    const dialGeo = new T.CylinderGeometry(0.56, 0.56, 0.04, 20);
    const dial = new T.Mesh(dialGeo, dialMat);
    dial.position.y = 1.20;
    const sightGeo = new T.BoxGeometry(0.04, 0.14, 0.92);
    const sight = new T.Mesh(sightGeo, goldMat);
    sight.position.y = 1.28;
    g.add(ped, rim, dial, sight);
    parent.add(g);
    disposables.push(pedGeo, rimGeo, dialTex, dialGeo, sightGeo);
    registerObstacle(p.x, p.z, 0.65, titleLabel || '瑞士青铜观峰盘 Panoramatafel');
  }

  // Shared deterministic 3D craggy Valais gneiss boulder geometry (indexed smooth normals + geological fracture displacement)
  function makeCraggyBoulderGeo(radius = 0.75) {
    const geo = new T.SphereGeometry(radius, 10, 8);
    const pos = geo.attributes.position;
    for (let vi = 0; vi < pos.count; vi++) {
      const vx = pos.getX(vi);
      const vy = pos.getY(vi);
      const vz = pos.getZ(vi);
      const len = Math.hypot(vx, vy, vz) || 1;
      const nx = vx / len, ny = vy / len, nz = vz / len;
      const strata = Math.sin(nx * 3.7 + ny * 5.2) * 0.14
        + Math.cos(nz * 4.3 - nx * 2.9) * 0.12
        + Math.sin((nx + nz) * 6.4 + ny * 3.1) * 0.06;
      const flatBase = ny < -0.35 ? 0.78 : 1.0;
      const rScale = (0.94 + strata) * flatBase;
      pos.setXYZ(vi, vx * rScale, vy * rScale, vz * rScale);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  let chapelBellGrp = null;

  // =========================================================================
  // 1. ACT 1A — SCHWARZSEE CHAPEL (Kapelle Maria zum Schnee, 2,580m) & MEADOW
  // =========================================================================
  {
    const pChap = ptOnRoute(24, -12.5);
    const chapYaw = pChap.yaw + Math.PI * 0.42;
    const { floorY, plinthDepth } = sampleFootprintElevation(pChap.x, pChap.z, chapYaw, 4.4, 3.6);
    const cluster = makeCluster(pChap.x, pChap.z, 1450);

    const chap = new T.Group();
    chap.position.set(pChap.x, floorY, pChap.z);
    chap.rotation.y = chapYaw;

    // Battered Valais stone plinth absorbing slope seamlessly
    const plinthGeo = new T.BoxGeometry(8.4, plinthDepth, 6.4);
    const plinth = new T.Mesh(plinthGeo, gneissMat);
    plinth.position.y = -plinthDepth * 0.5 + 0.08;
    plinth.receiveShadow = true;

    // Whitewashed Valais lime-plaster chapel nave with weathered gneiss corner quoins & base stone water-table
    const naveGeo = new T.BoxGeometry(7.2, 4.1, 5.2);
    const nave = new T.Mesh(naveGeo, plasterMat);
    nave.position.y = 2.05;
    nave.castShadow = true;
    nave.receiveShadow = true;

    const quoinGeo = new T.BoxGeometry(0.42, 4.12, 0.42);
    for (const qx of [-3.48, 3.48]) {
      for (const qz of [-2.48, 2.48]) {
        const q = new T.Mesh(quoinGeo, gneissMat);
        q.position.set(qx, 2.06, qz);
        chap.add(q);
      }
    }
    const baseSkirtGeo = new T.BoxGeometry(7.46, 0.54, 5.46);
    const baseSkirt = new T.Mesh(baseSkirtGeo, gneissMat);
    baseSkirt.position.y = 0.27;
    const corniceGeo = new T.BoxGeometry(7.56, 0.20, 5.58);
    const cornice = new T.Mesh(corniceGeo, darkWoodMat);
    cornice.position.y = 4.06;

    // Rounded polygonal sanctuary apse at back with oxidized copper finial
    const apseGeo = new T.CylinderGeometry(2.15, 2.2, 3.8, 6);
    const apse = new T.Mesh(apseGeo, plasterMat);
    apse.position.set(0, 1.90, -2.95);
    const apseBaseGeo = new T.CylinderGeometry(2.28, 2.34, 0.54, 6);
    const apseBase = new T.Mesh(apseBaseGeo, gneissMat);
    apseBase.position.set(0, 0.27, -2.95);
    const apseRoofGeo = new T.ConeGeometry(2.44, 1.68, 6);
    const apseRoof = new T.Mesh(apseRoofGeo, slateMat);
    apseRoof.position.set(0, 4.56, -2.95);

    // Steep Valais dark-slate pitched gable roof + 12 exposed larch rafter tails + copper half-round eaves gutters & downspout
    const roofSlopeGeo = new T.BoxGeometry(8.28, 0.24, 3.96);
    const roofL = new T.Mesh(roofSlopeGeo, slateMat);
    roofL.position.set(0, 5.02, 1.56);
    roofL.rotation.x = 0.68;
    const roofR = new T.Mesh(roofSlopeGeo, slateMat);
    roofR.position.set(0, 5.02, -1.56);
    roofR.rotation.x = -0.68;
    const ridgeCapGeo = new T.BoxGeometry(8.42, 0.28, 0.42);
    const ridgeCap = new T.Mesh(ridgeCapGeo, copperMat);
    ridgeCap.position.set(0, 6.26, 0);

    const chapRafterGeo = new T.BoxGeometry(0.14, 0.16, 6.28);
    for (let i = 0; i < 6; i++) {
      const rx = -3.45 + i * 1.38;
      const raf = new T.Mesh(chapRafterGeo, darkWoodMat);
      raf.position.set(rx, 3.94, 0);
      chap.add(raf);
    }
    const gutterGeo = new T.CylinderGeometry(0.085, 0.085, 8.32, 8);
    gutterGeo.rotateZ(Math.PI / 2);
    const gutterL = new T.Mesh(gutterGeo, copperMat);
    gutterL.position.set(0, 3.84, 3.12);
    const gutterR = new T.Mesh(gutterGeo, copperMat);
    gutterR.position.set(0, 3.84, -3.12);
    const downspoutGeo = new T.CylinderGeometry(0.055, 0.055, 3.86, 8);
    const downspoutL = new T.Mesh(downspoutGeo, copperMat);
    downspoutL.position.set(-3.72, 1.92, 2.74);
    const downspoutR = new T.Mesh(downspoutGeo, copperMat);
    downspoutR.position.set(-3.72, 1.92, -2.74);

    // Dark larch gable bargeboard beams along front & back facades
    const bargeGeo = new T.BoxGeometry(0.20, 0.26, 4.02);
    for (const bx of [-4.08, 4.08]) {
      const bL = new T.Mesh(bargeGeo, darkWoodMat);
      bL.position.set(bx, 4.94, 1.56);
      bL.rotation.x = 0.68;
      const bR = new T.Mesh(bargeGeo, darkWoodMat);
      bR.position.set(bx, 4.94, -1.56);
      bR.rotation.x = -0.68;
      chap.add(bL, bR);
    }

    // Gable front/back triangular infill prism neatly tucked below the dark slate eaves
    const gableGeo = new T.CylinderGeometry(2.55, 2.55, 7.18, 3);
    gableGeo.rotateZ(Math.PI / 2);
    gableGeo.rotateX(Math.PI / 6);
    const gable = new T.Mesh(gableGeo, plasterMat);
    gable.scale.set(1.0, 0.62, 1.0);
    gable.position.set(0, 4.56, 0);

    // Circular stained-glass gable rose oculus window on front facade (+X) with radial stone tracery
    const oculusRimGeo = new T.TorusGeometry(0.48, 0.085, 8, 20);
    oculusRimGeo.rotateY(Math.PI / 2);
    const oculusRim = new T.Mesh(oculusRimGeo, gneissMat);
    oculusRim.position.set(3.62, 4.82, 0);
    const oculusGlassGeo = new T.CylinderGeometry(0.43, 0.43, 0.12, 16);
    oculusGlassGeo.rotateZ(Math.PI / 2);
    const oculusGlass = new T.Mesh(oculusGlassGeo, chaletWinMat);
    oculusGlass.position.set(3.58, 4.82, 0);
    const traceryGeo = new T.BoxGeometry(0.06, 0.84, 0.045);
    for (let ti = 0; ti < 4; ti++) {
      const spoke = new T.Mesh(traceryGeo, gneissMat);
      spoke.position.set(3.66, 4.82, 0);
      spoke.rotation.x = (ti * Math.PI) / 4;
      chap.add(spoke);
    }

    // Iconic Open 4-Post Valais Timber Bell Turret (Dachreiter) exposing the swinging Bronze Bell + Copper-Capped Spire + Gilded Cross!
    const turretPedGeo = new T.BoxGeometry(1.36, 0.56, 1.36);
    const turretPed = new T.Mesh(turretPedGeo, larchMat);
    turretPed.position.set(2.15, 6.22, 0);
    const turretPostGeo = new T.BoxGeometry(0.14, 1.48, 0.14);
    for (const px of [-0.52, 0.52]) {
      for (const pz of [-0.52, 0.52]) {
        const tp = new T.Mesh(turretPostGeo, darkWoodMat);
        tp.position.set(2.15 + px, 7.18, pz);
        chap.add(tp);
      }
    }
    const turretCapGeo = new T.BoxGeometry(1.48, 0.16, 1.48);
    const turretCap = new T.Mesh(turretCapGeo, darkWoodMat);
    turretCap.position.set(2.15, 7.92, 0);
    const turretSpireGeo = new T.ConeGeometry(0.98, 2.25, 4);
    turretSpireGeo.rotateY(Math.PI / 4);
    const turretSpire = new T.Mesh(turretSpireGeo, slateMat);
    turretSpire.position.set(2.15, 9.08, 0);
    const spireFinialGeo = new T.SphereGeometry(0.12, 8, 8);
    const spireFinial = new T.Mesh(spireFinialGeo, copperMat);
    spireFinial.position.set(2.15, 10.22, 0);

    // Suspended Bronze Bell inside the open 4-post belfry (gently sways in Alpine breeze!)
    const yokeGeo = new T.BoxGeometry(0.14, 0.12, 1.06);
    const yoke = new T.Mesh(yokeGeo, darkWoodMat);
    yoke.position.set(2.15, 7.62, 0);
    chapelBellGrp = new T.Group();
    chapelBellGrp.position.set(2.15, 7.56, 0);
    const bellGeo = new T.CylinderGeometry(0.16, 0.34, 0.52, 12);
    const bell = new T.Mesh(bellGeo, bronzeMat);
    bell.position.y = -0.32;
    const bellLipGeo = new T.TorusGeometry(0.34, 0.04, 6, 14);
    bellLipGeo.rotateX(Math.PI / 2);
    const bellLip = new T.Mesh(bellLipGeo, bronzeMat);
    bellLip.position.y = -0.58;
    const clapperGeo = new T.SphereGeometry(0.075, 6, 6);
    const clapper = new T.Mesh(clapperGeo, ironMat);
    clapper.position.y = -0.64;
    chapelBellGrp.add(bell, bellLip, clapper);

    const cVGeo = new T.BoxGeometry(0.075, 0.96, 0.075);
    const cHGeo = new T.BoxGeometry(0.075, 0.075, 0.58);
    const crossV = new T.Mesh(cVGeo, goldMat);
    crossV.position.set(2.15, 10.74, 0);
    const crossH = new T.Mesh(cHGeo, goldMat);
    crossH.position.set(2.15, 10.90, 0);

    // Carved gneiss arched chapel entrance surround, double paneled oak door, forged iron hinges & handles + Timber Porch Canopy (Vordach)!
    const doorFrameGeo = new T.BoxGeometry(0.36, 2.94, 2.08);
    const doorFrame = new T.Mesh(doorFrameGeo, gneissMat);
    doorFrame.position.set(3.56, 1.47, 0);
    const doorArchGeo = new T.CylinderGeometry(1.04, 1.04, 0.38, 14, 1, false, 0, Math.PI);
    doorArchGeo.rotateZ(Math.PI / 2);
    const doorArch = new T.Mesh(doorArchGeo, gneissMat);
    doorArch.position.set(3.57, 2.88, 0);
    const doorGeo = new T.BoxGeometry(0.22, 2.58, 1.56);
    const door = new T.Mesh(doorGeo, darkWoodMat);
    door.position.set(3.64, 1.32, 0);
    const doorSeamGeo = new T.BoxGeometry(0.06, 2.54, 0.07);
    const doorSeam = new T.Mesh(doorSeamGeo, larchMat);
    doorSeam.position.set(3.75, 1.32, 0);
    const strapGeo = new T.BoxGeometry(0.06, 0.10, 1.48);
    for (const sy of [0.74, 1.88]) {
      const strap = new T.Mesh(strapGeo, ironMat);
      strap.position.set(3.76, sy, 0);
      chap.add(strap);
    }
    const handleGeo = new T.TorusGeometry(0.08, 0.02, 6, 10);
    handleGeo.rotateY(Math.PI / 2);
    for (const hz of [-0.16, 0.16]) {
      const hdl = new T.Mesh(handleGeo, ironMat);
      hdl.position.set(3.78, 1.24, hz);
      chap.add(hdl);
    }

    // Protruding Timber Porch Canopy (Vordach) + 2 Diagonal Knee-Braces sheltering entrance from snowdrift
    const porchRoofGeo = new T.BoxGeometry(1.48, 0.14, 2.68);
    const porchRoof = new T.Mesh(porchRoofGeo, slateMat);
    porchRoof.position.set(4.18, 3.68, 0);
    porchRoof.rotation.z = -0.34;
    const kneeBraceGeo = new T.BoxGeometry(0.14, 1.18, 0.14);
    for (const kz of [-1.06, 1.06]) {
      const kb = new T.Mesh(kneeBraceGeo, darkWoodMat);
      kb.position.set(4.06, 3.04, kz);
      kb.rotation.z = -0.68;
      chap.add(kb);
    }

    const lanternArmGeo = new T.BoxGeometry(0.48, 0.06, 0.06);
    const lanternArm = new T.Mesh(lanternArmGeo, ironMat);
    lanternArm.position.set(3.88, 3.16, 1.32);
    const lanternBulbGeo = new T.BoxGeometry(0.22, 0.32, 0.22);
    const lanternBulb = new T.Mesh(lanternBulbGeo, warmWindowMat);
    lanternBulb.position.set(4.06, 2.94, 1.32);
    const stepGeo = new T.BoxGeometry(1.36, 0.34, 2.48);
    const step = new T.Mesh(stepGeo, gneissMat);
    step.position.set(4.18, 0.15, 0);

    // Low Valais dry-stone churchyard perimeter curb wall + traditional Alpine wayside wooden crucifix shrine
    const curbWallGeo = new T.BoxGeometry(0.46, 0.72, 3.25);
    const curbL = new T.Mesh(curbWallGeo, gneissMat);
    curbL.position.set(5.05, 0.32, 2.38);
    const curbR = new T.Mesh(curbWallGeo, gneissMat);
    curbR.position.set(5.05, 0.32, -2.38);

    const waysideGrp = new T.Group();
    waysideGrp.position.set(5.22, 0.0, 3.68);
    const wsPostGeo = new T.BoxGeometry(0.14, 2.35, 0.14);
    const wsPost = new T.Mesh(wsPostGeo, darkWoodMat);
    wsPost.position.y = 1.18;
    const wsArmGeo = new T.BoxGeometry(0.14, 0.14, 1.02);
    const wsArm = new T.Mesh(wsArmGeo, darkWoodMat);
    wsArm.position.y = 1.88;
    const wsHoodGeo = new T.BoxGeometry(0.48, 0.09, 0.72);
    const wsHoodL = new T.Mesh(wsHoodGeo, larchMat);
    wsHoodL.position.set(0, 2.38, 0.24);
    wsHoodL.rotation.x = 0.56;
    const wsHoodR = new T.Mesh(wsHoodGeo, larchMat);
    wsHoodR.position.set(0, 2.38, -0.24);
    wsHoodR.rotation.x = -0.56;
    waysideGrp.add(wsPost, wsArm, wsHoodL, wsHoodR);

    // 3D Recessed Gothic Lancet Side Windows with Protruding Gneiss Stone Sills & Timber Frames on both flanks
    const winGeo = new T.BoxGeometry(0.96, 1.54, 0.14);
    const winSillGeo = new T.BoxGeometry(1.18, 0.14, 0.28);
    const winLintelGeo = new T.BoxGeometry(1.14, 0.16, 0.22);
    for (const sx of [-1.7, 1.1]) {
      for (const sz of [-2.62, 2.62]) {
        const outSign = sz > 0 ? 1 : -1;
        const w = new T.Mesh(winGeo, chaletWinMat);
        w.position.set(sx, 2.35, sz);
        const ws = new T.Mesh(winSillGeo, gneissMat);
        ws.position.set(sx, 1.54, sz + outSign * 0.06);
        const wl = new T.Mesh(winLintelGeo, gneissMat);
        wl.position.set(sx, 3.16, sz + outSign * 0.04);
        chap.add(w, ws, wl);
      }
    }

    // Weathered larch pilgrims' bench beside chapel
    const benchSeatGeo = new T.BoxGeometry(2.2, 0.12, 0.55);
    const benchSeat = new T.Mesh(benchSeatGeo, larchMat);
    benchSeat.position.set(1.2, 0.56, 3.45);
    const benchLegGeo = new T.BoxGeometry(0.14, 0.52, 0.48);
    const bLeg1 = new T.Mesh(benchLegGeo, darkWoodMat);
    bLeg1.position.set(0.35, 0.26, 3.45);
    const bLeg2 = new T.Mesh(benchLegGeo, darkWoodMat);
    bLeg2.position.set(2.05, 0.26, 3.45);

    // Swiss Flag proudly flying beside Schwarzsee Chapel (clean clearance from front plaster wall)
    addFlagpole(chap, 4.78, 0.0, -3.32, 5.9, swissFlagMat, 0.4);

    chap.add(
      plinth, nave, baseSkirt, cornice, apse, apseBase, apseRoof,
      roofL, roofR, ridgeCap, gutterL, gutterR, downspoutL, downspoutR,
      gable, oculusRim, oculusGlass,
      turretPed, turretCap, turretSpire, spireFinial, yoke, chapelBellGrp, crossV, crossH,
      doorFrame, doorArch, door, doorSeam, porchRoof, lanternArm, lanternBulb, step,
      curbL, curbR, waysideGrp, benchSeat, bLeg1, bLeg2
    );
    cluster.add(chap);
    disposables.push(
      plinthGeo, naveGeo, quoinGeo, baseSkirtGeo, corniceGeo, apseGeo, apseBaseGeo, apseRoofGeo,
      roofSlopeGeo, ridgeCapGeo, chapRafterGeo, gutterGeo, downspoutGeo, bargeGeo, gableGeo,
      oculusRimGeo, oculusGlassGeo, traceryGeo, turretPedGeo, turretPostGeo, turretCapGeo,
      turretSpireGeo, spireFinialGeo, yokeGeo, bellGeo, bellLipGeo, clapperGeo, cVGeo, cHGeo,
      doorFrameGeo, doorArchGeo, doorGeo, doorSeamGeo, strapGeo, handleGeo, porchRoofGeo, kneeBraceGeo,
      lanternArmGeo, lanternBulbGeo, stepGeo, curbWallGeo, wsPostGeo, wsArmGeo, wsHoodGeo,
      winGeo, winSillGeo, winLintelGeo, benchSeatGeo, benchLegGeo
    );
    registerFootprintObstacles(pChap.x, pChap.z, chapYaw, 4.3, 3.4, '黑湖雪中圣母礼拜堂');

    // Iconic Valais Sun-Darkened Wooden Hay Barn (Mazot / Stadl on Stone Mushroom Staddle Pillars "Mäuseplatten")
    // Anchors the visible rising sunlit Act 1a meadow snugly on a leveled terrace bench (ZERO tall watchtower plinth!)
    {
      const pMaz = ptOnRoute(62, -13.5);
      const mazYaw = pMaz.yaw + 0.52;
      const mBaseY = groundSafe(pMaz.x, pMaz.z) + 0.35;
      const maz = new T.Group();
      maz.position.set(pMaz.x, mBaseY, pMaz.z);
      maz.rotation.y = mazYaw;

      // Compact low dry-stone sill anchored into the gentle meadow bench (extends cleanly underground, only 0.25m visible!)
      const mPlinthGeo = new T.BoxGeometry(4.8, 2.4, 3.8);
      const mPlinth = new T.Mesh(mPlinthGeo, gneissMat);
      mPlinth.position.y = -1.12;

      // 4 Iconic Valais Staddle Pillars + Flat Circular Stone Mushroom Caps (Mäuseplatten)
      const staddleGeo = new T.CylinderGeometry(0.24, 0.28, 0.96, 7);
      const capGeo = new T.CylinderGeometry(0.68, 0.62, 0.15, 10);
      for (const sx of [-1.75, 1.75]) {
        for (const sz of [-1.35, 1.35]) {
          const st = new T.Mesh(staddleGeo, darkWoodMat);
          st.position.set(sx, 0.48, sz);
          const cap = new T.Mesh(capGeo, gneissMat);
          cap.position.set(sx, 1.00, sz);
          maz.add(st, cap);
        }
      }

      // Sun-blackened Valais larch log barn body perched on the mushroom stones
      const mBodyGeo = new T.BoxGeometry(4.6, 2.55, 3.6);
      const mBody = new T.Mesh(mBodyGeo, larchMat);
      mBody.position.y = 2.34;
      const mRoofGeo = new T.BoxGeometry(5.5, 0.22, 2.85);
      const mRL = new T.Mesh(mRoofGeo, slateMat);
      mRL.position.set(0, 4.06, 1.08);
      mRL.rotation.x = 0.44;
      const mRR = new T.Mesh(mRoofGeo, slateMat);
      mRR.position.set(0, 4.06, -1.08);
      mRR.rotation.x = -0.44;
      const mRidgeGeo = new T.BoxGeometry(5.6, 0.20, 0.30);
      const mRidge = new T.Mesh(mRidgeGeo, darkWoodMat);
      mRidge.position.set(0, 4.66, 0);
      const mDoorGeo = new T.BoxGeometry(1.15, 1.75, 0.12);
      const mDoor = new T.Mesh(mDoorGeo, darkWoodMat);
      mDoor.position.set(0, 2.09, 1.82);

      maz.add(mPlinth, mBody, mRL, mRR, mRidge, mDoor);
      cluster.add(maz);
      disposables.push(mPlinthGeo, staddleGeo, capGeo, mBodyGeo, mRoofGeo, mRidgeGeo, mDoorGeo);
      registerFootprintObstacles(pMaz.x, pMaz.z, mazYaw, 2.8, 2.3, '瓦莱干草木屋 Mazot');
    }

    // Weathered Wooden Valais Alpine Pasture Rail Fence curving past the sunlit Schwarzsee Cow Meadow!
    {
      const fPostGeo = new T.CylinderGeometry(0.065, 0.08, 1.38, 6);
      const fRailGeo = new T.BoxGeometry(0.07, 0.10, 1.0);
      const fenceStations = [
        [24, 6.4], [32, 6.2], [40, 6.5], [48, 7.0], [56, 6.8],
        [64, 6.6], [72, 7.2], [80, 7.8], [88, 8.2], [96, 8.6], [104, 8.9],
      ];
      const fPts = fenceStations.map(([st, sd]) => {
        const p = ptOnRoute(st, sd);
        return new T.Vector3(p.x, groundSafe(p.x, p.z), p.z);
      });
      for (let i = 0; i < fPts.length; i++) {
        const p = fPts[i];
        const post = new T.Mesh(fPostGeo, darkWoodMat);
        post.position.set(p.x, p.y + 0.56, p.z);
        cluster.add(post);
        if (i < fPts.length - 1) {
          const nxt = fPts[i + 1];
          const mid = p.clone().lerp(nxt, 0.5);
          const span = p.distanceTo(nxt);
          const yaw = Math.atan2(nxt.x - p.x, nxt.z - p.z);
          const pitch = -Math.atan2(nxt.y - p.y, Math.hypot(nxt.x - p.x, nxt.z - p.z));
          for (const hOff of [0.58, 1.02]) {
            const rail = new T.Mesh(fRailGeo, larchMat);
            rail.position.set(mid.x, mid.y + hOff, mid.z);
            rail.rotation.order = 'YXZ';
            rail.rotation.y = yaw;
            rail.rotation.x = pitch;
            rail.scale.z = span + 0.15;
            cluster.add(rail);
          }
        }
      }
      disposables.push(fPostGeo, fRailGeo);
    }

    const meadowRockGeo = makeCraggyBoulderGeo(0.75);

    const exactGround = (x, z) => {
      const ey = survey.sample(x, z);
      return Number.isFinite(ey) ? ey : groundSafe(x, z);
    };

    // Authentic Deep Slate-Emerald Schwarzsee ("Black Lake") Glacial Tarn nestled in the alpine meadow!
    const pTarn = ptOnRoute(44, 15.5);
    const tarnY = exactGround(pTarn.x, pTarn.z) + 0.04;
    const tarnGrp = new T.Group();
    tarnGrp.position.set(pTarn.x, tarnY, pTarn.z);
    tarnGrp.rotation.y = pTarn.yaw + 0.35;
    const tarnWaterTex = makeCanvasTexture(T, 256, 256, (ctx, w, h) => {
      const grd = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.04, w * 0.5, h * 0.5, w * 0.50);
      grd.addColorStop(0.0, '#0a222d');
      grd.addColorStop(0.55, '#113544');
      grd.addColorStop(0.84, '#244e52');
      grd.addColorStop(1.0, '#46584b');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, w, h);
      // Subtle wind-ruffled alpine water ripples
      let ws = 4478;
      const wr = () => { ws = (Math.imul(1664525, ws) + 1013904223) >>> 0; return ws / 4294967296; };
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = `rgba(175,212,226,${0.04 + wr() * 0.06})`;
        ctx.fillRect(wr() * w, wr() * h, 8 + wr() * 24, 1.2);
      }
    });
    const tarnWaterMat = makeFogMat({
      map: tarnWaterTex,
      roughness: 0.12,
      metalness: 0.42,
      emissive: 0x051520,
      emissiveIntensity: 0.12,
    });
    const tarnGeo = new T.CircleGeometry(7.0, 28);
    tarnGeo.rotateX(-Math.PI * 0.5);
    tarnGeo.scale(1.18, 1.0, 0.82);
    const tarnMesh = new T.Mesh(tarnGeo, tarnWaterMat);
    tarnMesh.position.y = 0.06;
    // Grounded natural gneiss bank rim skirt so downhill slope never shows floating water edge
    const tarnBankGeo = new T.CylinderGeometry(7.2, 8.6, 1.4, 24);
    tarnBankGeo.scale(1.18, 1.0, 0.82);
    const tarnBank = new T.Mesh(tarnBankGeo, naturalRockMat);
    tarnBank.position.y = -0.68;
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + (i % 3) * 0.09;
      const rx = Math.cos(a) * 8.1;
      const rz = Math.sin(a) * 5.6;
      const stone = new T.Mesh(meadowRockGeo, naturalRockMat);
      stone.position.set(rx, -0.06, rz);
      stone.scale.set(0.82 + (i % 3) * 0.34, 0.42 + (i % 2) * 0.22, 0.72 + ((i + 1) % 3) * 0.28);
      stone.rotation.y = a * 1.7;
      tarnGrp.add(stone);
    }
    tarnGrp.add(tarnBank, tarnMesh);
    cluster.add(tarnGrp);
    disposables.push(tarnWaterTex, tarnGeo, tarnBankGeo, meadowRockGeo);

    // Iconic Swiss Yellow Wanderweg Trail Fingerposts & Forged-Bronze Panoramatafel in Act 1a
    buildWanderwegPost(cluster, 10, 4.4, 'Hörnlihütte', '3,260m · 2h 30min', -0.45);
    buildWanderwegPost(cluster, 192, -4.6, 'Hirli · Furgg', '2,880m · 45min', 0.35);
    buildPanoramaDial(cluster, 196, 3.8, '马特洪峰观峰盘 Panoramatafel');

    // Skill v13.1 Universal Entity/Patrol/Water Zero-Clipping Clearance Guard:
    // Automatically rejects any scattered boulder/scree/prop overlapping an NPC patrol path, wildlife spawn, signpost, or alpine tarn!
    const npcExclusions = (pack?.livingWorld?.npcs || []).map((n) => ({
      stMin: (n.stationM ?? 0) - (n.walkSpanM ? n.walkSpanM * 0.55 : 0) - 3.6,
      stMax: (n.stationM ?? 0) + (n.walkSpanM ? n.walkSpanM * 0.55 : 0) + 3.6,
      side: n.sideM ?? 0,
      sidePad: 3.4,
    }));
    const wildlifeExclusions = [];
    for (const wg of (pack?.livingWorld?.wildlife || [])) {
      if (wg.kind === 'bird') continue;
      for (const inst of (wg.instances || [])) {
        wildlifeExclusions.push({ st: inst.stationM ?? 0, side: inst.sideM ?? 0, r: 3.4 });
      }
    }
    const signpostExclusions = [
      { st: 10, side: 4.4, r: 3.2 },
      { st: 192, side: -4.6, r: 3.2 },
      { st: 196, side: 3.8, r: 3.0 },
      { st: 1138, side: 4.6, r: 3.2 },
      { st: 1316, side: -6.5, r: 3.0 },
      { st: 1318, side: -4.8, r: 3.2 },
    ];
    const isInsideSchwarzseeTarn = (st, side, margin = 1.6) => {
      const ds = (st - 44) / (10.5 + margin);
      const dd = (side - 15.5) / (7.2 + margin);
      return ds * ds + dd * dd < 1.0;
    };
    const isBlockedByEntity = (st, side, extraPad = 0) => {
      if (isInsideSchwarzseeTarn(st, side, 1.8 + extraPad)) return true;
      for (let k = 0; k < npcExclusions.length; k++) {
        const e = npcExclusions[k];
        if (st >= e.stMin - extraPad && st <= e.stMax + extraPad && Math.abs(side - e.side) <= e.sidePad + extraPad) {
          return true;
        }
      }
      for (let k = 0; k < wildlifeExclusions.length; k++) {
        const e = wildlifeExclusions[k];
        if (Math.hypot(st - e.st, side - e.side) <= e.r + extraPad) return true;
      }
      for (let k = 0; k < signpostExclusions.length; k++) {
        const e = signpostExclusions[k];
        if (Math.hypot(st - e.st, side - e.side) <= e.r + extraPad) return true;
      }
      return false;
    };

    // 160 InstancedMesh Craggy Natural Valais Gneiss Meadow Boulders (breaks up hillside into authentic rocky Swiss pasture!)
    const meadowRocks = new T.InstancedMesh(meadowRockGeo, naturalRockMat, 160);
    meadowRocks.receiveShadow = true;
    meadowRocks.frustumCulled = false;
    const dummy = new T.Object3D();
    let seed = 1865;
    const rnd = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
    const rockCenters = [
      [-14, 14], [-18, -16], [34, -22], [58, -14], [74, 24], [98, -28], [116, 14],
      [138, -16], [156, 22], [178, -24], [198, 12], [224, -18],
    ];
    let rIdx = 0;
    for (let i = 0; i < 160; i++) {
      const useCluster = rnd() < 0.72;
      let st;
      let side;
      if (useCluster) {
        const [cst, csd] = rockCenters[Math.floor(rnd() * rockCenters.length)];
        st = cst + (rnd() - 0.5) * 34;
        side = csd + (rnd() - 0.5) * 20;
      } else {
        st = -22 + rnd() * 265;
        side = (rnd() > 0.5 ? 1 : -1) * (6.2 + rnd() * 54.0);
      }
      if (Math.abs(side) < 5.5) side = (side >= 0 ? 1 : -1) * (6.0 + rnd() * 8.0);
      if (st > 8 && st < 42 && side < -4 && side > -22) continue; // Keep chapel clear
      if (st > 80 && st < 104 && side < -8 && side > -22) continue; // Keep Mazot clear
      if (isBlockedByEntity(st, side, 0.8)) continue;
      const rp = ptOnRoute(st, side);
      const ry = exactGround(rp.x, rp.z);
      if (!Number.isFinite(ry)) continue;
      const sx = 0.65 + rnd() * 1.45;
      const sy = 0.34 + rnd() * 0.62;
      const sz = 0.60 + rnd() * 1.35;
      dummy.position.set(rp.x, ry + sy * 0.18 - 0.12, rp.z);
      dummy.rotation.set((rnd() - 0.5) * 0.24, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.24);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      meadowRocks.setMatrixAt(rIdx++, dummy.matrix);
    }
    meadowRocks.count = rIdx;
    meadowRocks.instanceMatrix.needsUpdate = true;
    cluster.add(meadowRocks);

    // Paired back-to-back FrontSide 8-blade Slender Alpine Grass Tuft geometry (fine blades, ZERO oversized spikes, ZERO dark backfaces!)
    const makeAlpineGrassTuftGeo = () => {
      const positions = [];
      const normals = [];
      const addBlade = (yaw, ox, oz, lean, halfW, h) => {
        const c = Math.cos(yaw);
        const s = Math.sin(yaw);
        const lx = ox - c * halfW, lz = oz - s * halfW;
        const rx = ox + c * halfW, rz = oz + s * halfW;
        const mx = ox - s * lean * 0.45, mz = oz + c * lean * 0.45, mh = h * 0.55;
        const tx = ox - s * lean, tz = oz + c * lean;
        const mw = halfW * 0.55;
        const mlx = mx - c * mw, mlz = mz - s * mw;
        const mrx = mx + c * mw, mrz = mz + s * mw;
        // Front face (2-segment subtly arched blade, upward-biased smooth normal)
        positions.push(
          lx, 0, lz, rx, 0, rz, mrx, mh, mrz,
          lx, 0, lz, mrx, mh, mrz, mlx, mh, mlz,
          mlx, mh, mlz, mrx, mh, mrz, tx, h, tz,
        );
        for (let k = 0; k < 9; k++) normals.push(-s * 0.24, 0.96, c * 0.24);
        // Back face (opposite winding, outward normal -> zero dark shadows!)
        positions.push(
          rx, 0, rz, lx, 0, lz, mlx, mh, mlz,
          rx, 0, rz, mlx, mh, mlz, mrx, mh, mrz,
          mrx, mh, mrz, mlx, mh, mlz, tx, h, tz,
        );
        for (let k = 0; k < 9; k++) normals.push(s * 0.24, 0.96, -c * 0.24);
      };
      addBlade(0.05, 0.02, 0.01, 0.14, 0.032, 0.30);
      addBlade(0.82, -0.05, 0.03, 0.17, 0.029, 0.26);
      addBlade(1.62, 0.04, -0.04, 0.15, 0.031, 0.32);
      addBlade(2.38, -0.03, -0.05, 0.18, 0.028, 0.24);
      addBlade(3.14, 0.06, 0.02, 0.16, 0.030, 0.28);
      addBlade(3.92, -0.06, -0.02, 0.15, 0.027, 0.22);
      addBlade(4.71, 0.01, 0.06, 0.17, 0.031, 0.29);
      addBlade(5.52, -0.02, -0.06, 0.14, 0.028, 0.25);
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
      return geo;
    };
    const grassTuftGeo = makeAlpineGrassTuftGeo();
    const alpineGrassMat = makeFogMat({ color: 0x3b6c28, roughness: 0.93, metalness: 0.0, side: T.FrontSide });
    const tundraGrassMat = makeFogMat({ color: 0x526434, roughness: 0.94, metalness: 0.0, side: T.FrontSide });
    disposables.push(grassTuftGeo);

    // 380 Lush 360-Degree Valais Alpine Meadow Grass Tufts (covering BOTH forward st=5..220 AND behind spawn st=-28..+4 so 180-deg orbits show rich 3D meadow grass!)
    const meadowGrass = new T.InstancedMesh(grassTuftGeo, alpineGrassMat, 380);
    meadowGrass.frustumCulled = false;
    let gIdx = 0;
    for (let i = 0; i < 380; i++) {
      let st;
      let side;
      if (i < 130) {
        // Lush 360-deg Schwarzsee meadow around & behind spawn (respects 3.2m camera/player bubble!)
        st = -28 + rnd() * 34;
        side = (rnd() - 0.5) * 44;
        if (Math.hypot(st, side) < 4.8) continue; // Keep boot & default rear camera lens crystal clear!
        if (st > -6 && st < 6 && Math.abs(side) < 3.6) continue;
      } else if (i < 245) {
        st = 5.5 + rnd() * 44;
        side = (rnd() > 0.5 ? 1 : -1) * (2.1 + rnd() * 14.5);
      } else {
        st = 34 + rnd() * 190;
        side = (rnd() > 0.5 ? 1 : -1) * (2.6 + rnd() * 22.0);
      }
      if (st > 14 && st < 34 && side < -7.5 && side > -18.5) continue; // Keep chapel interior clear
      if (isInsideSchwarzseeTarn(st, side, 0.6)) continue; // Keep lake water clear
      const gp = ptOnRoute(st, side);
      const gy = exactGround(gp.x, gp.z);
      if (!Number.isFinite(gy)) continue;
      dummy.position.set(gp.x, gy - 0.03, gp.z);
      dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
      const sc = i < 245 ? (0.82 + rnd() * 0.44) : (0.74 + rnd() * 0.44);
      dummy.scale.set(sc * (0.9 + rnd() * 0.25), sc, sc * (0.9 + rnd() * 0.25));
      dummy.updateMatrix();
      meadowGrass.setMatrixAt(gIdx++, dummy.matrix);
    }
    meadowGrass.count = gIdx;
    meadowGrass.instanceMatrix.needsUpdate = true;
    cluster.add(meadowGrass);

    // 28 Craggy Natural Valais Gneiss Trail-Border Edging Stones lining the opening Schwarzsee Wanderweg path (3..38m)
    const edgeStones = new T.InstancedMesh(meadowRockGeo, naturalRockMat, 28);
    edgeStones.frustumCulled = false;
    let eIdx = 0;
    for (let i = 0; i < 28; i++) {
      const st = 3.6 + i * 1.35 + (rnd() - 0.5) * 0.7;
      const side = (i % 2 === 0 ? 1 : -1) * (2.25 + rnd() * 1.45);
      if (isBlockedByEntity(st, side, 0.2)) continue;
      const ep = ptOnRoute(st, side);
      const ey = exactGround(ep.x, ep.z);
      if (!Number.isFinite(ey)) continue;
      dummy.position.set(ep.x, ey + 0.04, ep.z);
      dummy.rotation.set((rnd() - 0.5) * 0.25, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.25);
      dummy.scale.set(0.32 + rnd() * 0.32, 0.16 + rnd() * 0.18, 0.28 + rnd() * 0.28);
      dummy.updateMatrix();
      edgeStones.setMatrixAt(eIdx++, dummy.matrix);
    }
    edgeStones.count = eIdx;
    edgeStones.instanceMatrix.needsUpdate = true;
    cluster.add(edgeStones);

    // Low 3-Blossom Alpine Edelweiss & Blue Gentian Wildflower Clusters (natural flat cushion blossoms — ZERO white cones!)
    const makeAlpineBlossomClusterGeo = () => {
      const positions = [];
      const normals = [];
      const addBlossom = (ox, oy, oz, r) => {
        const petals = 6;
        for (let p = 0; p < petals; p++) {
          const a0 = (p / petals) * Math.PI * 2;
          const a1 = ((p + 1) / petals) * Math.PI * 2;
          const am = (a0 + a1) * 0.5;
          const p0x = ox + Math.cos(a0) * r * 0.45, p0z = oz + Math.sin(a0) * r * 0.45;
          const p1x = ox + Math.cos(a1) * r * 0.45, p1z = oz + Math.sin(a1) * r * 0.45;
          const tipX = ox + Math.cos(am) * r, tipZ = oz + Math.sin(am) * r;
          positions.push(
            ox, oy + 0.022, oz, tipX, oy, tipZ, p0x, oy + 0.010, p0z,
            ox, oy + 0.022, oz, p1x, oy + 0.010, p1z, tipX, oy, tipZ,
          );
          for (let k = 0; k < 6; k++) normals.push(0, 1, 0);
        }
      };
      addBlossom(0.0, 0.08, 0.0, 0.082);
      addBlossom(0.095, 0.062, 0.060, 0.066);
      addBlossom(-0.082, 0.068, 0.066, 0.070);
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
      return geo;
    };
    const flowerClusterGeo = makeAlpineBlossomClusterGeo();
    const edelweissMat = makeFogMat({ color: 0xf1f0e6, roughness: 0.84 });
    const gentianMat = makeFogMat({ color: 0x2049c2, roughness: 0.74 });
    const edelMesh = new T.InstancedMesh(flowerClusterGeo, edelweissMat, 140);
    const gentMesh = new T.InstancedMesh(flowerClusterGeo, gentianMat, 110);
    edelMesh.frustumCulled = false;
    gentMesh.frustumCulled = false;
    let edIdx = 0;
    for (let i = 0; i < 140; i++) {
      let st, side;
      if (i < 48) {
        st = -26 + rnd() * 32;
        side = (rnd() - 0.5) * 38;
        if (Math.hypot(st, side) < 4.5) continue;
      } else if (i < 92) {
        st = 6.5 + rnd() * 36;
        side = (rnd() > 0.5 ? 1 : -1) * (2.3 + rnd() * 9.5);
      } else {
        st = 28 + rnd() * 194;
        side = (rnd() > 0.5 ? 1 : -1) * (3.2 + rnd() * 16.0);
      }
      if (isInsideSchwarzseeTarn(st, side, 0.8)) continue;
      const fp = ptOnRoute(st, side);
      const fy = exactGround(fp.x, fp.z);
      if (!Number.isFinite(fy)) continue;
      dummy.position.set(fp.x, fy + 0.01, fp.z);
      dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.88 + rnd() * 0.55);
      dummy.updateMatrix();
      edelMesh.setMatrixAt(edIdx++, dummy.matrix);
    }
    edelMesh.count = edIdx;
    let gnIdx = 0;
    for (let i = 0; i < 110; i++) {
      let st, side;
      if (i < 38) {
        st = -26 + rnd() * 32;
        side = (rnd() - 0.5) * 38;
        if (Math.hypot(st, side) < 4.5) continue;
      } else if (i < 74) {
        st = 7.0 + rnd() * 36;
        side = (rnd() > 0.5 ? 1 : -1) * (2.4 + rnd() * 9.8);
      } else {
        st = 26 + rnd() * 196;
        side = (rnd() > 0.5 ? 1 : -1) * (3.4 + rnd() * 16.0);
      }
      if (isInsideSchwarzseeTarn(st, side, 0.8)) continue;
      const fp = ptOnRoute(st, side);
      const fy = exactGround(fp.x, fp.z);
      if (!Number.isFinite(fy)) continue;
      dummy.position.set(fp.x, fy + 0.01, fp.z);
      dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.85 + rnd() * 0.50);
      dummy.updateMatrix();
      gentMesh.setMatrixAt(gnIdx++, dummy.matrix);
    }
    gentMesh.count = gnIdx;
    edelMesh.instanceMatrix.needsUpdate = true;
    gentMesh.instanceMatrix.needsUpdate = true;
    cluster.add(edelMesh, gentMesh);
    disposables.push(flowerClusterGeo);

    // =========================================================================
    // 2. ACT 1B — HIRLI MORAINE RIDGE SIGNPOST, PANORAMATAFEL, SCREE & BLAZES
    // =========================================================================
    const pHirli = ptOnRoute(1170, 0);
    const hirliCluster = makeCluster(pHirli.x, pHirli.z, 1300);
    buildWanderwegPost(hirliCluster, 1138, 4.6, 'Hörnlihütte', '3,260m · 1h 35min', -0.4);
    buildWanderwegPost(hirliCluster, 1318, -4.8, 'Matterhorn Ostgrat', '仅限冰镐绳队', 0.35);
    buildPanoramaDial(hirliCluster, 1316, -6.5, '罗萨峰群峰观峰盘 Panoramatafel');

    // 140 Craggy Natural Valais Gneiss Scree Boulders & Slab Talus (strictly clear of ALL NPC patrol corridors & Ibex!)
    const hirliScree = new T.InstancedMesh(meadowRockGeo, naturalRockMat, 140);
    hirliScree.receiveShadow = true;
    hirliScree.frustumCulled = false;
    let hsIdx = 0;
    for (let i = 0; i < 165 && hsIdx < 140; i++) {
      const isArrivalFore = i < 78;
      const st = isArrivalFore ? (1110 + rnd() * 58) : (1152 + rnd() * 195);
      const side = isArrivalFore
        ? (rnd() < 0.80 ? (1.8 + rnd() * 9.8) : -(2.4 + rnd() * 7.2))
        : ((rnd() > 0.32 ? 1 : -1) * (2.6 + rnd() * 24.0));
      if (isBlockedByEntity(st, side, 0.8)) continue;
      const sp = ptOnRoute(st, side);
      const sy = exactGround(sp.x, sp.z);
      if (!Number.isFinite(sy)) continue;
      const sx = isArrivalFore ? (0.42 + rnd() * 1.05) : (0.55 + rnd() * 1.40);
      const sh = isArrivalFore ? (0.24 + rnd() * 0.50) : (0.30 + rnd() * 0.62);
      const sz = isArrivalFore ? (0.38 + rnd() * 1.00) : (0.50 + rnd() * 1.32);
      dummy.position.set(sp.x, sy + sh * 0.18, sp.z);
      dummy.rotation.set((rnd() - 0.5) * 0.34, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.34);
      dummy.scale.set(sx, sh, sz);
      dummy.updateMatrix();
      hirliScree.setMatrixAt(hsIdx++, dummy.matrix);
    }
    hirliScree.count = hsIdx;
    hirliScree.instanceMatrix.needsUpdate = true;
    hirliCluster.add(hirliScree);

    // 78 Hardy Alpine Tundra Grass & Cushion-Plant Tufts clinging to Hirli moraine trail edges & rock bases
    const hirliTufts = new T.InstancedMesh(grassTuftGeo, tundraGrassMat, 78);
    hirliTufts.frustumCulled = false;
    let htIdx = 0;
    for (let i = 0; i < 78; i++) {
      const isFore = i < 40;
      const st = isFore ? (1114 + rnd() * 52) : (1150 + rnd() * 155);
      const side = isFore
        ? (rnd() < 0.72 ? (1.5 + rnd() * 6.8) : -(1.6 + rnd() * 5.2))
        : ((rnd() > 0.35 ? 1 : -1) * (1.8 + rnd() * 11.5));
      const tp = ptOnRoute(st, side);
      const ty = exactGround(tp.x, tp.z);
      if (!Number.isFinite(ty)) continue;
      dummy.position.set(tp.x, ty - 0.02, tp.z);
      dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
      const sc = 0.68 + rnd() * 0.42;
      dummy.scale.set(sc, sc * 0.88, sc);
      dummy.updateMatrix();
      hirliTufts.setMatrixAt(htIdx++, dummy.matrix);
    }
    hirliTufts.count = htIdx;
    hirliTufts.instanceMatrix.needsUpdate = true;
    hirliCluster.add(hirliTufts);

    // Painted Weiss-Rot-Weiss (White-Red-White) Swiss Alpine Trail Blazes on natural trailside gneiss boulders!
    const blazeGeo = new T.PlaneGeometry(0.46, 0.32);
    const blazeStations = [
      [1134, 3.4], [1156, -4.2], [1204, 4.4], [1258, -4.5], [1302, 4.2],
      [2788, -4.2], [2898, 4.0], [2952, -3.8],
      [4245, 3.6], [4305, -3.8], [4395, 3.5],
      [4535, -3.6], [4625, 3.6], [4695, -3.5],
    ];
    for (const [st, side] of blazeStations) {
      const bp = ptOnRoute(st, side);
      const bgy = exactGround(bp.x, bp.z);
      const bCluster = makeCluster(bp.x, bp.z, 820);
      const rock = new T.Mesh(meadowRockGeo, naturalRockMat);
      rock.position.set(bp.x, bgy + 0.18, bp.z);
      rock.scale.set(0.95, 0.68, 0.84);
      rock.rotation.y = bp.yaw;
      const plate = new T.Mesh(blazeGeo, blazeMat);
      plate.position.set(bp.x - Math.sin(bp.yaw) * 0.56, bgy + 0.34, bp.z - Math.cos(bp.yaw) * 0.56);
      plate.rotation.y = bp.yaw + Math.PI;
      bCluster.add(rock, plate);
    }
    disposables.push(blazeGeo);
  }

  // =========================================================================
  // 3. ACT 2 — HÖRNLIHÜTTE SAC REFUGE (3,260m) + OPEN STEEL-TRUSS AIR ZERMATT HELIPAD
  // =========================================================================
  {
    const pHut = ptOnRoute(2852, -13.8);
    // Orient +Z panoramic sun terrace, SAC fascia banner & flags directly toward approaching climbers!
    const hutYaw = pHut.yaw - Math.PI * 0.50;
    const { floorY, plinthDepth } = sampleFootprintElevation(pHut.x, pHut.z, hutYaw, 8.2, 4.4);
    const cluster = makeCluster(pHut.x, pHut.z, 1750);

    const hut = new T.Group();
    hut.position.set(pHut.x, floorY, pHut.z);
    hut.rotation.y = hutYaw;

    // Deep battered Valais stone foundation bastion
    const fndGeo = new T.BoxGeometry(16.6, plinthDepth, 8.6);
    const fnd = new T.Mesh(fndGeo, gneissMat);
    fnd.position.y = -plinthDepth * 0.5 + 0.10;
    fnd.receiveShadow = true;

    // Lower stone story + timber belt course + upper weathered Valais larch timber story + corner timber pilasters
    const lowerGeo = new T.BoxGeometry(15.6, 2.8, 7.6);
    const lower = new T.Mesh(lowerGeo, gneissMat);
    lower.position.y = 1.40;
    lower.castShadow = true;
    lower.receiveShadow = true;

    const beltGeo = new T.BoxGeometry(16.12, 0.26, 8.12);
    const belt = new T.Mesh(beltGeo, darkWoodMat);
    belt.position.y = 2.86;

    const upperGeo = new T.BoxGeometry(15.8, 3.1, 7.8);
    const upper = new T.Mesh(upperGeo, larchMat);
    upper.position.y = 4.45;
    upper.castShadow = true;
    upper.receiveShadow = true;

    const pilasterGeo = new T.BoxGeometry(0.32, 3.14, 0.32);
    for (const px of [-7.82, 7.82]) {
      for (const pz of [-3.82, 3.82]) {
        const pil = new T.Mesh(pilasterGeo, darkWoodMat);
        pil.position.set(px, 4.45, pz);
        hut.add(pil);
      }
    }

    // Low-pitched Alpine zinc/slate metal roof with stout overhanging snow eaves, rafters, gutters & ridge beam
    const rSlabGeo = new T.BoxGeometry(17.28, 0.28, 5.02);
    const rL = new T.Mesh(rSlabGeo, metalRoofMat);
    rL.position.set(0, 6.66, 2.18);
    rL.rotation.x = 0.28;
    const rR = new T.Mesh(rSlabGeo, metalRoofMat);
    rR.position.set(0, 6.66, -2.18);
    rR.rotation.x = -0.28;
    const hRidgeGeo = new T.BoxGeometry(17.36, 0.26, 0.40);
    const hRidge = new T.Mesh(hRidgeGeo, ironMat);
    hRidge.position.set(0, 7.36, 0);

    // Roof rafters peeking under eaves + alpine snow-guard rail + brushed steel chimney flue
    const rafterGeo = new T.BoxGeometry(0.16, 0.22, 9.36);
    for (let rx = -7.2; rx <= 7.2; rx += 1.8) {
      const raf = new T.Mesh(rafterGeo, darkWoodMat);
      raf.position.set(rx, 5.96, 0);
      hut.add(raf);
    }
    const snowGuardGeo = new T.BoxGeometry(16.8, 0.14, 0.08);
    const sgFront = new T.Mesh(snowGuardGeo, ironMat);
    sgFront.position.set(0, 6.18, 4.22);
    const chimneyGeo = new T.CylinderGeometry(0.24, 0.28, 2.3, 8);
    const chimney = new T.Mesh(chimneyGeo, ironMat);
    chimney.position.set(-4.8, 7.95, -1.1);
    const chimCapGeo = new T.ConeGeometry(0.42, 0.28, 8);
    const chimCap = new T.Mesh(chimCapGeo, ironMat);
    chimCap.position.set(-4.8, 9.18, -1.1);

    // Authentic 2015 SAC Hörnlihütte Photovoltaic Solar Panel Array on sunlit roof pitch!
    const solarGeo = new T.BoxGeometry(9.6, 0.08, 2.15);
    const solar = new T.Mesh(solarGeo, solarPanelMat);
    solar.position.set(1.6, 6.84, 2.18);
    solar.rotation.x = 0.28;

    // Iconic red SAC stripe sign board ("HÖRNLIHÜTTE SAC 3,260m") on trail-facing facade + approach gable end!
    const hutSignTex = makeCanvasTexture(T, 512, 96, (ctx, w, h) => {
      ctx.fillStyle = '#24262b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#d52b1e';
      ctx.fillRect(10, 12, 72, 72);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(38, 22, 16, 52);
      ctx.fillRect(20, 40, 52, 16);
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('HÖRNLIHÜTTE SAC', 96, 48);
      ctx.font = '600 24px sans-serif';
      ctx.fillStyle = '#f2be22';
      ctx.fillText('3,260 m · ZERMATT · MATTERHORN', 96, 80);
    });
    disposables.push(hutSignTex);
    const hutSignMat = makeFogMat({ map: hutSignTex, roughness: 0.45 });
    const signGeo = new T.BoxGeometry(7.2, 1.18, 0.14);
    const signBoard = new T.Mesh(signGeo, hutSignMat);
    signBoard.position.set(0, 5.56, 3.98);
    const gableSignGeo = new T.BoxGeometry(0.14, 0.96, 5.4);
    const gableSign = new T.Mesh(gableSignGeo, hutSignMat);
    gableSign.position.set(-7.96, 5.42, 0);

    // Recessed Alpine Entry Vestibule (Windfang) & Timber Steps at Right Terrace End (+Z)
    const vestGeo = new T.BoxGeometry(2.35, 2.55, 1.12);
    const vest = new T.Mesh(vestGeo, darkWoodMat);
    vest.position.set(6.15, 1.48, 4.24);
    const vestRoofGeo = new T.BoxGeometry(2.58, 0.14, 1.38);
    const vestRoof = new T.Mesh(vestRoofGeo, metalRoofMat);
    vestRoof.position.set(6.15, 2.82, 4.30);
    vestRoof.rotation.x = 0.24;
    const vestDoorGeo = new T.BoxGeometry(1.18, 2.15, 0.12);
    const vestDoor = new T.Mesh(vestDoorGeo, larchMat);
    vestDoor.position.set(6.15, 1.32, 4.82);
    const vestKnobGeo = new T.SphereGeometry(0.065, 6, 6);
    const vestKnob = new T.Mesh(vestKnobGeo, goldMat);
    vestKnob.position.set(6.52, 1.24, 4.92);

    // Panoramic wooden sun terrace, diagonal steel deck knee-braces, steel cable railings & outdoor alpine picnic tables
    const deckGeo = new T.BoxGeometry(16.2, 0.28, 3.0);
    const deck = new T.Mesh(deckGeo, larchMat);
    deck.position.set(0, 0.16, 5.25);
    const deckBeamGeo = new T.BoxGeometry(0.24, 0.32, 3.1);
    const deckKneeGeo = new T.BoxGeometry(0.18, 2.45, 0.18);
    for (const bx of [-6.8, -3.4, 0, 3.4, 6.8]) {
      const db = new T.Mesh(deckBeamGeo, ironMat);
      db.position.set(bx, -0.06, 5.25);
      const knee = new T.Mesh(deckKneeGeo, ironMat);
      knee.position.set(bx, -1.06, 5.15);
      knee.rotation.x = 0.72;
      hut.add(db, knee);
    }
    const railTopGeo = new T.BoxGeometry(16.2, 0.11, 0.11);
    const railTop = new T.Mesh(railTopGeo, darkWoodMat);
    railTop.position.set(0, 1.26, 6.68);
    const cableGeo = new T.CylinderGeometry(0.022, 0.022, 16.2, 6);
    cableGeo.rotateZ(Math.PI / 2);
    for (const cy of [0.52, 0.84, 1.06]) {
      const cab = new T.Mesh(cableGeo, ironMat);
      cab.position.set(0, cy, 6.68);
      hut.add(cab);
    }
    const railPostGeo = new T.BoxGeometry(0.10, 1.18, 0.10);
    for (let i = -7; i <= 7; i += 2) {
      const rp = new T.Mesh(railPostGeo, ironMat);
      rp.position.set(i, 0.70, 6.68);
      hut.add(rp);
    }

    // 3D Climber Ski, Ice-Axe & Rope Gear Rack on Left Sun Terrace
    const rackGrp = new T.Group();
    rackGrp.position.set(-6.65, 0.30, 4.18);
    const rackBarGeo = new T.BoxGeometry(1.75, 0.08, 0.12);
    const rackBar = new T.Mesh(rackBarGeo, darkWoodMat);
    rackBar.position.y = 1.05;
    const skiPropGeo = new T.BoxGeometry(0.11, 1.82, 0.035);
    for (let si = 0; si < 4; si++) {
      const ski = new T.Mesh(skiPropGeo, si % 2 === 0 ? swissRedMat : yellowSignMat);
      ski.position.set(-0.62 + si * 0.34, 0.90, 0.16);
      ski.rotation.x = -0.18;
      rackGrp.add(ski);
    }
    const coilGeo = new T.TorusGeometry(0.24, 0.048, 6, 12);
    const coil = new T.Mesh(coilGeo, ropeMat);
    coil.position.set(0.68, 1.02, 0.14);
    rackGrp.add(rackBar, coil);
    hut.add(rackGrp);

    // 3 Alpine Wooden Dining Tables & Benches on the Sun Terrace
    const tblTopGeo = new T.BoxGeometry(2.1, 0.10, 0.82);
    const tblBenchGeo = new T.BoxGeometry(2.1, 0.08, 0.34);
    const tblLegGeo = new T.BoxGeometry(0.12, 0.72, 0.72);
    for (const tx of [-4.2, -0.4, 3.2]) {
      const tTop = new T.Mesh(tblTopGeo, larchMat);
      tTop.position.set(tx, 0.98, 5.42);
      const tB1 = new T.Mesh(tblBenchGeo, darkWoodMat);
      tB1.position.set(tx, 0.62, 4.74);
      const tB2 = new T.Mesh(tblBenchGeo, darkWoodMat);
      tB2.position.set(tx, 0.62, 6.10);
      const tL1 = new T.Mesh(tblLegGeo, darkWoodMat);
      tL1.position.set(tx - 0.78, 0.62, 5.42);
      const tL2 = new T.Mesh(tblLegGeo, darkWoodMat);
      tL2.position.set(tx + 0.78, 0.62, 5.42);
      hut.add(tTop, tB1, tB2, tL1, tL2);
    }

    // Authentic Mullioned Alpine Glass Windows with TRUE 3D Hinged Red-White Valais Shutters, Timber Sills & Geranium Flowerboxes!
    const wGeo = new T.BoxGeometry(1.16, 1.24, 0.14);
    const sillGeo = new T.BoxGeometry(1.42, 0.12, 0.28);
    const shutterGeo = new T.BoxGeometry(0.42, 1.22, 0.06);
    const fboxGeo = new T.BoxGeometry(1.14, 0.22, 0.26);
    const bloomGeo = new T.SphereGeometry(0.10, 6, 5);
    for (const wx of [-5.6, -2.8, 0.0, 2.8, 5.6]) {
      for (const wz of [-3.94, 3.94]) {
        const outSign = wz > 0 ? 1 : -1;
        // Skip lower right front window where entry vestibule stands
        const floors = (wz > 0 && wx > 4.5) ? [4.18] : [1.72, 4.18];
        for (const wy of floors) {
          const wMesh = new T.Mesh(wGeo, chaletWinMat);
          wMesh.position.set(wx, wy, wz);
          const sill = new T.Mesh(sillGeo, darkWoodMat);
          sill.position.set(wx, wy - 0.66, wz + outSign * 0.05);
          // Left & Right 3D angled Valais hinged shutters
          const shL = new T.Mesh(shutterGeo, shutterMat);
          shL.position.set(wx - 0.80, wy, wz + outSign * 0.08);
          shL.rotation.y = outSign * 0.18;
          const shR = new T.Mesh(shutterGeo, shutterMat);
          shR.position.set(wx + 0.80, wy, wz + outSign * 0.08);
          shR.rotation.y = -outSign * 0.18;
          hut.add(wMesh, sill, shL, shR);
          if (wz > 0 && wy > 3.0) {
            const fb = new T.Mesh(fboxGeo, darkWoodMat);
            fb.position.set(wx, wy - 0.78, wz + 0.16);
            hut.add(fb);
            for (const bx of [-0.36, 0, 0.36]) {
              const bl = new T.Mesh(bloomGeo, swissRedMat);
              bl.position.set(wx + bx, wy - 0.64, wz + 0.18);
              hut.add(bl);
            }
          }
        }
      }
    }
    // Approach gable-end shuttered alpine windows with 3D hinged shutters
    const gWinGeo = new T.BoxGeometry(0.14, 1.24, 1.16);
    const gShutterGeo = new T.BoxGeometry(0.06, 1.22, 0.42);
    for (const gz of [-1.85, 1.85]) {
      for (const gy of [1.72, 4.18]) {
        const gw = new T.Mesh(gWinGeo, chaletWinMat);
        gw.position.set(-7.94, gy, gz);
        const gsL = new T.Mesh(gShutterGeo, shutterMat);
        gsL.position.set(-8.02, gy, gz - 0.80);
        gsL.rotation.y = -0.18;
        const gsR = new T.Mesh(gShutterGeo, shutterMat);
        gsR.position.set(-8.02, gy, gz + 0.80);
        gsR.rotation.y = 0.18;
        hut.add(gw, gsL, gsR);
      }
    }

    // Twin Swiss National + Valais Canton flags flying proudly at trail-facing terrace corners!
    addFlagpole(hut, -7.5, 0.25, 6.2, 6.8, swissFlagMat, 0.8);
    addFlagpole(hut, 7.5, 0.25, 6.2, 6.4, valaisFlagMat, 2.1);

    hut.add(
      fnd, lower, belt, upper, rL, rR, hRidge, sgFront, chimney, chimCap, solar,
      signBoard, gableSign, vest, vestRoof, vestDoor, vestKnob, deck, railTop
    );
    cluster.add(hut);
    disposables.push(
      fndGeo, lowerGeo, beltGeo, upperGeo, pilasterGeo, rSlabGeo, hRidgeGeo, rafterGeo, snowGuardGeo,
      chimneyGeo, chimCapGeo, solarGeo, signGeo, gableSignGeo, vestGeo, vestRoofGeo, vestDoorGeo, vestKnobGeo,
      deckGeo, deckBeamGeo, deckKneeGeo, railTopGeo, cableGeo, railPostGeo, rackBarGeo, skiPropGeo, coilGeo,
      tblTopGeo, tblBenchGeo, tblLegGeo, wGeo, sillGeo, shutterGeo, fboxGeo, bloomGeo, gWinGeo, gShutterGeo
    );
    registerFootprintObstacles(pHut.x, pHut.z, hutYaw, 8.2, 5.8, '赫恩利山屋 Hörnlihütte');

    // Open 3D Steel Lattice Space-Frame Truss Air Zermatt 'H' Helipad + Aviation Windsock!
    const pPad = ptOnRoute(2848, 12.5);
    const { floorY: padY, plinthDepth: padDepth } = sampleFootprintElevation(pPad.x, pPad.z, pPad.yaw, 4.6, 4.6);
    const padGrp = new T.Group();
    padGrp.position.set(pPad.x, padY, pPad.z);
    padGrp.rotation.y = pPad.yaw;

    // Compact recessed stone anchor footing tucked beneath the open steel lattice truss
    const pierGeo = new T.CylinderGeometry(1.85, 2.65, Math.max(3.6, padDepth - 1.2), 8);
    const pier = new T.Mesh(pierGeo, gneissMat);
    pier.position.y = -Math.max(3.6, padDepth - 1.2) * 0.5 - 1.55;

    // Sleek cantilevered octagonal steel deck + crisp 512px concrete touchdown surface
    const padDeckGeo = new T.CylinderGeometry(4.92, 5.02, 0.32, 8);
    const padDeck = new T.Mesh(padDeckGeo, ironMat);
    padDeck.position.y = -0.14;
    const padDiscGeo = new T.CylinderGeometry(4.78, 4.78, 0.08, 16);
    const padDisc = new T.Mesh(padDiscGeo, helipadMat);
    padDisc.position.y = 0.06;

    // Lower octagonal steel compression ring + open 3D lattice truss (8 vertical columns + 16 X-brace diagonals!)
    const lowerRingGeo = new T.TorusGeometry(3.25, 0.11, 6, 8);
    lowerRingGeo.rotateX(Math.PI / 2);
    lowerRingGeo.rotateY(Math.PI / 8);
    const lowerRing = new T.Mesh(lowerRingGeo, ironMat);
    lowerRing.position.y = -2.25;
    const colGeo = new T.BoxGeometry(0.18, 2.25, 0.18);
    const xBraceGeo = new T.BoxGeometry(0.10, 3.35, 0.10);
    const strutGeo = new T.BoxGeometry(0.20, 4.25, 0.20);
    const safetyArmGeo = new T.BoxGeometry(0.08, 0.08, 1.02);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const aNext = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
      // Outer cantilevered steel truss column + angled brace to central footing
      const col = new T.Mesh(colGeo, ironMat);
      col.position.set(Math.cos(a) * 3.25, -1.15, Math.sin(a) * 3.25);
      padGrp.add(col);

      const strut = new T.Mesh(strutGeo, ironMat);
      strut.position.set(Math.cos(a) * 2.92, -2.02, Math.sin(a) * 2.92);
      strut.lookAt(Math.cos(a) * 1.30, -3.90, Math.sin(a) * 1.30);
      strut.rotateX(Math.PI / 2);
      padGrp.add(strut);

      // Diagonal X-brace connecting adjacent lattice bays
      const mx = (Math.cos(a) + Math.cos(aNext)) * 0.5 * 3.25;
      const mz = (Math.sin(a) + Math.sin(aNext)) * 0.5 * 3.25;
      const segYaw = Math.atan2(Math.cos(aNext) - Math.cos(a), Math.sin(aNext) - Math.sin(a));
      const xb1 = new T.Mesh(xBraceGeo, ironMat);
      xb1.position.set(mx, -1.15, mz);
      xb1.rotation.order = 'YXZ';
      xb1.rotation.y = segYaw;
      xb1.rotation.x = 0.74;
      padGrp.add(xb1);

      // Angled perimeter safety-mesh outrigger arm supporting outer safety rail
      const arm = new T.Mesh(safetyArmGeo, ironMat);
      arm.position.set(Math.cos(a) * 5.08, -0.02, Math.sin(a) * 5.08);
      arm.rotation.y = -a + Math.PI / 2;
      arm.rotation.x = -0.22;
      padGrp.add(arm);
    }

    // Steel perimeter safety-net rim rings (double-bar aviation safety basket)
    const safetyRimGeo = new T.TorusGeometry(5.46, 0.055, 6, 8);
    safetyRimGeo.rotateX(Math.PI / 2);
    safetyRimGeo.rotateY(Math.PI / 8);
    const safetyRim = new T.Mesh(safetyRimGeo, ironMat);
    safetyRim.position.y = 0.06;
    const safetyRimMid = new T.Mesh(safetyRimGeo, ironMat);
    safetyRimMid.scale.setScalar(0.95);
    safetyRimMid.position.y = -0.06;

    // Stalk-mounted perimeter amber landing beacons
    const beaconStalkGeo = new T.CylinderGeometry(0.04, 0.05, 0.28, 6);
    const beaconGeo = new T.SphereGeometry(0.14, 8, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const bx = Math.cos(a) * 4.62;
      const bz = Math.sin(a) * 4.62;
      const st = new T.Mesh(beaconStalkGeo, ironMat);
      st.position.set(bx, 0.16, bz);
      const b = new T.Mesh(beaconGeo, heliBeaconMat);
      b.position.set(bx, 0.32, bz);
      padGrp.add(st, b);
    }

    // Iconic Fluttering Red-and-White Air Zermatt Aviation Windsock on Steel Mast!
    const wsMastGeo = new T.CylinderGeometry(0.045, 0.065, 4.1, 8);
    const wsMast = new T.Mesh(wsMastGeo, ironMat);
    wsMast.position.set(-4.65, 2.05, 1.85);
    const wsConeGeo = new T.CylinderGeometry(0.14, 0.36, 1.85, 10, 1, true);
    wsConeGeo.rotateZ(-Math.PI / 2);
    wsConeGeo.translate(1.02, 0, 0);
    const wsCone = new T.Mesh(wsConeGeo, windsockMat);
    wsCone.position.set(-4.65, 3.88, 1.85);
    flutteringFlags.push({ mesh: wsCone, phase: 1.4 });

    padGrp.add(pier, padDeck, padDisc, lowerRing, safetyRim, safetyRimMid, wsMast, wsCone);
    cluster.add(padGrp);
    disposables.push(
      pierGeo, padDeckGeo, padDiscGeo, lowerRingGeo, colGeo, xBraceGeo, strutGeo,
      safetyArmGeo, safetyRimGeo, beaconStalkGeo, beaconGeo, wsMastGeo, wsConeGeo
    );
    registerFootprintObstacles(pPad.x, pPad.z, pPad.yaw, 5.1, 5.1, 'Air Zermatt 直升机坪');

    buildWanderwegPost(cluster, 2874, 4.5, 'Solvayhütte 4,003m', '3h 15min · 固定绳脊', -0.5);
  }

  // =========================================================================
  // 4. ACT 3 — SOLVAYHÜTTE (4,003m) CLIFF-CLINGING EMERGENCY BIVOUAC
  // =========================================================================
  {
    const pSol = ptOnRoute(4348, -8.5);
    const solYaw = pSol.yaw - Math.PI * 0.48;
    const { floorY, plinthDepth } = sampleFootprintElevation(pSol.x, pSol.z, solYaw, 2.8, 2.2);
    const cluster = makeCluster(pSol.x, pSol.z, 1500);

    const sol = new T.Group();
    sol.position.set(pSol.x, floorY, pSol.z);
    sol.rotation.y = solYaw;

    // Stone masonry cliff abutment + 3 steel cantilever I-beams + diagonal cliff steel truss brackets!
    const abutGeo = new T.BoxGeometry(5.2, plinthDepth, 3.8);
    const abut = new T.Mesh(abutGeo, gneissMat);
    abut.position.y = -plinthDepth * 0.5 + 0.06;
    const beamGeo = new T.BoxGeometry(0.24, 0.34, 6.2);
    const cliffBraceGeo = new T.BoxGeometry(0.18, 2.85, 0.18);
    for (const bx of [-1.85, 0, 1.85]) {
      const bm = new T.Mesh(beamGeo, ironMat);
      bm.position.set(bx, 0.14, 0.65);
      const cb = new T.Mesh(cliffBraceGeo, ironMat);
      cb.position.set(bx, -0.95, 2.15);
      cb.rotation.x = 0.78;
      sol.add(bm, cb);
    }

    // Grated Cantilevered Steel Balcony Deck, Pipe Handrail & Cliff Entry Steel Ladder!
    const balcGeo = new T.BoxGeometry(5.2, 0.12, 1.55);
    const balc = new T.Mesh(balcGeo, ironMat);
    balc.position.set(0, 0.32, 2.52);
    const bRailGeo = new T.BoxGeometry(5.2, 0.07, 0.07);
    const bRailTop = new T.Mesh(bRailGeo, ironMat);
    bRailTop.position.set(0, 1.32, 3.26);
    const bRailMid = new T.Mesh(bRailGeo, ironMat);
    bRailMid.position.set(0, 0.84, 3.26);
    const bPostGeo = new T.CylinderGeometry(0.035, 0.035, 1.04, 6);
    for (const px of [-2.45, -1.2, 0, 1.2, 2.45]) {
      const bp = new T.Mesh(bPostGeo, ironMat);
      bp.position.set(px, 0.84, 3.26);
      sol.add(bp);
    }
    // Steel cliff entry ladder flanking the cantilevered balcony
    const ladRailGeo = new T.CylinderGeometry(0.032, 0.032, 3.2, 6);
    const ladRungGeo = new T.CylinderGeometry(0.022, 0.022, 0.56, 6);
    ladRungGeo.rotateZ(Math.PI / 2);
    for (const lx of [2.12, 2.66]) {
      const lr = new T.Mesh(ladRailGeo, ironMat);
      lr.position.set(lx, -1.10, 3.38);
      lr.rotation.x = 0.16;
      sol.add(lr);
    }
    for (let ri = 0; ri < 9; ri++) {
      const rung = new T.Mesh(ladRungGeo, ironMat);
      rung.position.set(2.39, -2.42 + ri * 0.34, 3.16 + ri * 0.055);
      sol.add(rung);
    }

    // Compact weathered Alpine larch cabin (authentic tiny 10-bunk emergency shelter!)
    const cabGeo = new T.BoxGeometry(4.8, 2.95, 3.4);
    const cab = new T.Mesh(cabGeo, larchMat);
    cab.position.y = 1.76;
    cab.castShadow = true;

    const solRoofGeo = new T.BoxGeometry(5.45, 0.22, 4.25);
    const solRoof = new T.Mesh(solRoofGeo, metalRoofMat);
    solRoof.position.set(0, 3.45, 0);
    solRoof.rotation.x = 0.16;

    // Forged Iron Roof Storm-Straps & 4 Tensioned Steel Cliff Anchor Guy-Cables pinning Solvayhütte against 140km/h gales!
    const strapRoofGeo = new T.BoxGeometry(0.12, 0.28, 4.32);
    for (const sx of [-1.9, 0, 1.9]) {
      const sr = new T.Mesh(strapRoofGeo, ironMat);
      sr.position.set(sx, 3.48, 0);
      sr.rotation.x = 0.16;
      sol.add(sr);
    }
    const guyGeo = new T.CylinderGeometry(0.025, 0.025, 4.6, 5);
    for (const gx of [-2.42, 2.42]) {
      const gFront = new T.Mesh(guyGeo, ironMat);
      gFront.position.set(gx * 1.18, 1.68, 1.72);
      gFront.rotation.z = gx > 0 ? 0.32 : -0.32;
      const gBack = new T.Mesh(guyGeo, ironMat);
      gBack.position.set(gx * 1.18, 1.68, -1.72);
      gBack.rotation.z = gx > 0 ? 0.32 : -0.32;
      sol.add(gFront, gBack);
    }

    // Red-and-white SOS roof cross + Tilted Roof Photovoltaic Solar Panel + Emergency Red-Cross Door + Shuttered Window
    const sosGeo = new T.BoxGeometry(1.75, 0.10, 1.75);
    const sos = new T.Mesh(sosGeo, swissRedMat);
    sos.position.set(-0.85, 3.58, 0);
    sos.rotation.x = 0.16;
    const sosCrossVGeo = new T.BoxGeometry(0.38, 0.13, 1.18);
    const sosCrossV = new T.Mesh(sosCrossVGeo, swissWhiteMat);
    sosCrossV.position.set(-0.85, 3.60, 0);
    sosCrossV.rotation.x = 0.16;
    const sosCrossHGeo = new T.BoxGeometry(1.18, 0.13, 0.38);
    const sosCrossH = new T.Mesh(sosCrossHGeo, swissWhiteMat);
    sosCrossH.position.set(-0.85, 3.60, 0);
    sosCrossH.rotation.x = 0.16;

    const solSolarGeo = new T.BoxGeometry(1.85, 0.08, 1.35);
    const solSolar = new T.Mesh(solSolarGeo, solarPanelMat);
    solSolar.position.set(1.25, 3.64, 0.12);
    solSolar.rotation.x = 0.28;

    const solDoorGeo = new T.BoxGeometry(1.06, 2.18, 0.12);
    const solDoor = new T.Mesh(solDoorGeo, swissRedMat);
    solDoor.position.set(1.38, 1.44, 1.74);
    const solDoorCrossVGeo = new T.BoxGeometry(0.18, 0.56, 0.15);
    const solDoorCrossV = new T.Mesh(solDoorCrossVGeo, swissWhiteMat);
    solDoorCrossV.position.set(1.38, 1.78, 1.74);
    const solDoorCrossHGeo = new T.BoxGeometry(0.56, 0.18, 0.15);
    const solDoorCrossH = new T.Mesh(solDoorCrossHGeo, swissWhiteMat);
    solDoorCrossH.position.set(1.38, 1.78, 1.74);

    const solWinGeo = new T.BoxGeometry(1.32, 1.06, 0.14);
    const solWin = new T.Mesh(solWinGeo, chaletWinMat);
    solWin.position.set(-0.85, 1.84, 1.74);
    const solShutGeo = new T.BoxGeometry(0.38, 1.04, 0.06);
    const solShutL = new T.Mesh(solShutGeo, shutterMat);
    solShutL.position.set(-1.68, 1.84, 1.80);
    solShutL.rotation.y = 0.22;
    const solShutR = new T.Mesh(solShutGeo, shutterMat);
    solShutR.position.set(-0.02, 1.84, 1.80);
    solShutR.rotation.y = -0.22;

    // VHF Rescue Radio Dipole Antenna Mast + Cross Elements + Blinking Amber Emergency Beacon
    const mastGeo = new T.CylinderGeometry(0.035, 0.055, 4.1, 6);
    const mast = new T.Mesh(mastGeo, ironMat);
    mast.position.set(2.18, 5.25, -1.2);
    const dipGeo = new T.CylinderGeometry(0.018, 0.018, 1.35, 5);
    dipGeo.rotateZ(Math.PI / 2);
    const dip1 = new T.Mesh(dipGeo, ironMat);
    dip1.position.set(2.18, 6.25, -1.2);
    const dip2 = new T.Mesh(dipGeo, ironMat);
    dip2.position.set(2.18, 6.68, -1.2);
    dip2.rotation.y = Math.PI / 2;
    const antLightGeo = new T.SphereGeometry(0.15, 8, 8);
    const antLight = new T.Mesh(antLightGeo, heliBeaconMat);
    antLight.position.set(2.18, 7.36, -1.2);

    const solSignTex = makeCanvasTexture(T, 384, 96, (ctx, w, h) => {
      ctx.fillStyle = '#3c291b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f5f2e8';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('SOLVAYHÜTTE 4,003m', 18, 46);
      ctx.fillStyle = '#f2be22';
      ctx.font = '600 22px sans-serif';
      ctx.fillText('NOTUNTERKUNFT · EMERGENCY ONLY', 18, 80);
    });
    disposables.push(solSignTex);
    const solSignMat = makeFogMat({ map: solSignTex, roughness: 0.55 });
    const solSignGeo = new T.BoxGeometry(3.2, 0.72, 0.10);
    const solSign = new T.Mesh(solSignGeo, solSignMat);
    solSign.position.set(-0.35, 2.88, 1.76);

    sol.add(
      abut, balc, bRailTop, bRailMid, cab, solRoof, sos, sosCrossV, sosCrossH, solSolar,
      solDoor, solDoorCrossV, solDoorCrossH, solWin, solShutL, solShutR,
      mast, dip1, dip2, antLight, solSign
    );
    cluster.add(sol);
    disposables.push(
      abutGeo, beamGeo, cliffBraceGeo, balcGeo, bRailGeo, bPostGeo, ladRailGeo, ladRungGeo,
      cabGeo, solRoofGeo, strapRoofGeo, guyGeo, sosGeo, sosCrossVGeo, sosCrossHGeo, solSolarGeo,
      solDoorGeo, solDoorCrossVGeo, solDoorCrossHGeo, solWinGeo, solShutGeo, mastGeo, dipGeo, antLightGeo, solSignGeo
    );
    registerFootprintObstacles(pSol.x, pSol.z, solYaw, 2.9, 2.5, '索尔维崖棚 Solvayhütte 4,003m');
  }

  // =========================================================================
  // 5. AUTHENTIC HÖRNLI FIXED CLIMBING ROPES (FIXSEILE) & IRON PITONS (Acts 2–5)
  // =========================================================================
  {
    const pitonGeo = new T.CylinderGeometry(0.05, 0.06, 1.25, 6);
    const ringGeo = new T.TorusGeometry(0.11, 0.025, 6, 10);
    const ropeSegments = [
      { start: 2905, end: 2982, side: -2.4, step: 11 }, // Upper Hörnli lower slabs
      { start: 4235, end: 4418, side: 2.3, step: 11 },  // Moseley -> Solvay knife-edge
      { start: 4522, end: 4712, side: -2.2, step: 12 }, // Die Schulter night fixed ropes
      { start: 4856, end: 4988, side: 2.2, step: 10 },  // Das Dach (The Roof) heavy summit fixed ropes!
    ];
    for (const seg of ropeSegments) {
      const midP = ptOnRoute((seg.start + seg.end) * 0.5, seg.side);
      const rCluster = makeCluster(midP.x, midP.z, 920);
      const anchors = [];
      for (let st = seg.start; st <= seg.end; st += seg.step) {
        const rp = ptOnRoute(st, seg.side);
        const rgy = groundHigh(rp.x, rp.z);
        const stake = new T.Mesh(pitonGeo, ironMat);
        stake.position.set(rp.x, rgy + 0.48, rp.z);
        const ring = new T.Mesh(ringGeo, ironMat);
        ring.position.set(rp.x, rgy + 1.02, rp.z);
        ring.rotation.y = rp.yaw;
        rCluster.add(stake, ring);
        anchors.push(new T.Vector3(rp.x, rgy + 1.02, rp.z));
      }
      if (anchors.length >= 2) {
        // Sample catenary sag between iron pitons into a single smooth TubeGeometry!
        const curvePts = [];
        for (let i = 0; i < anchors.length - 1; i++) {
          const a = anchors[i];
          const b = anchors[i + 1];
          curvePts.push(a);
          const mid = a.clone().lerp(b, 0.5);
          mid.y -= 0.24;
          curvePts.push(mid);
        }
        curvePts.push(anchors.at(-1));
        const curve = new T.CatmullRomCurve3(curvePts);
        const ropeGeo = new T.TubeGeometry(curve, anchors.length * 4, 0.042, 5, false);
        const rope = new T.Mesh(ropeGeo, ropeMat);
        rCluster.add(rope);
        disposables.push(ropeGeo);
      }
    }
    disposables.push(pitonGeo, ringGeo);
  }

  // =========================================================================
  // 6. ACT 5 — FORGED BRONZE ST. BERNARD SUMMIT CROSS (4,478m) & MULTI-BOULDER CAIRN
  // =========================================================================
  {
    // Perched on the iconic snowy summit ridge apex directly ahead-right of the 5002.9m climber stance
    // so the default Summit Flag Ceremony frames Mont Blanc (left) + Player (center) + St. Bernard Cross (crest) + Swiss Flag (right)!
    const pEnd = ptOnRoute(5002.9, 0);
    const crossX = -8.6;
    const crossZ = 0.4;
    const crossYaw = Math.atan2(pEnd.x - crossX, pEnd.z - crossZ);
    const { floorY, plinthDepth } = sampleFootprintElevation(crossX, crossZ, crossYaw, 1.5, 1.5);
    const cluster = makeCluster(crossX, crossZ, 1900);

    const mon = new T.Group();
    mon.position.set(crossX, floorY, crossZ);
    mon.rotation.y = crossYaw;

    // Deep buried bedrock anchor + Hand-Stacked Multi-Boulder Craggy Valais Gneiss Summit Cairn!
    const anchorGeo = new T.CylinderGeometry(1.15, 1.85, plinthDepth * 0.65, 8);
    const anchor = new T.Mesh(anchorGeo, gneissMat);
    anchor.position.y = -plinthDepth * 0.32 - 0.12;
    mon.add(anchor);

    const cairnRockGeo = makeCraggyBoulderGeo(0.72);
    const cairnLayout = [
      // Lower ring of heavy gneiss boulders
      [0.0, 0.24, 0.0, 1.35, 0.82, 1.30, 0.2],
      [0.86, 0.12, 0.54, 0.96, 0.62, 0.88, 1.1],
      [-0.84, 0.14, 0.48, 0.92, 0.64, 0.90, 2.3],
      [0.72, 0.10, -0.68, 0.94, 0.58, 0.86, 3.5],
      [-0.76, 0.12, -0.64, 0.98, 0.60, 0.92, 4.7],
      [0.05, 0.08, -0.92, 0.88, 0.56, 0.82, 5.4],
      // Upper crown boulders hugging the cast-iron cross socket
      [0.42, 0.58, 0.28, 0.72, 0.48, 0.68, 0.8],
      [-0.44, 0.56, 0.24, 0.70, 0.46, 0.66, 2.9],
      [0.02, 0.62, -0.42, 0.74, 0.50, 0.68, 4.1],
    ];
    for (const [bx, by, bz, sx, sy, sz, ry] of cairnLayout) {
      const rock = new T.Mesh(cairnRockGeo, naturalRockMat);
      rock.position.set(bx, by, bz);
      rock.scale.set(sx, sy, sz);
      rock.rotation.y = ry;
      mon.add(rock);
    }

    // Heavy Forged-Iron Mounting Collar + Chamfered Bronze I-Beam St. Bernard Summit Cross (3.95m tall) with Trefoil Finials!
    const socketGeo = new T.CylinderGeometry(0.28, 0.36, 0.52, 8);
    const socket = new T.Mesh(socketGeo, ironMat);
    socket.position.y = 0.86;
    const vCoreGeo = new T.BoxGeometry(0.24, 3.92, 0.16);
    const vCore = new T.Mesh(vCoreGeo, bronzeMat);
    vCore.position.y = 2.48;
    const vFlangeGeo = new T.BoxGeometry(0.32, 3.82, 0.05);
    const vFlangeF = new T.Mesh(vFlangeGeo, bronzeMat);
    vFlangeF.position.set(0, 2.48, 0.09);
    const vFlangeB = new T.Mesh(vFlangeGeo, bronzeMat);
    vFlangeB.position.set(0, 2.48, -0.09);

    const hCoreGeo = new T.BoxGeometry(2.24, 0.24, 0.16);
    const hCore = new T.Mesh(hCoreGeo, bronzeMat);
    hCore.position.y = 3.36;
    const hFlangeGeo = new T.BoxGeometry(2.14, 0.32, 0.05);
    const hFlangeF = new T.Mesh(hFlangeGeo, bronzeMat);
    hFlangeF.position.set(0, 3.36, 0.09);
    const hFlangeB = new T.Mesh(hFlangeGeo, bronzeMat);
    hFlangeB.position.set(0, 3.36, -0.09);

    // Stepped Trefoil Architectural Finials at all 3 cross arm tips
    const finialCapGeo = new T.BoxGeometry(0.38, 0.14, 0.26);
    const finialTipGeo = new T.SphereGeometry(0.14, 8, 8);
    // Top finial
    const topCap = new T.Mesh(finialCapGeo, bronzeMat);
    topCap.position.set(0, 4.46, 0);
    const topTip = new T.Mesh(finialTipGeo, goldMat);
    topTip.position.set(0, 4.62, 0);
    mon.add(topCap, topTip);
    for (const dir of [-1, 1]) {
      const armCap = new T.Mesh(finialCapGeo, bronzeMat);
      armCap.position.set(dir * 1.14, 3.36, 0);
      armCap.rotation.z = Math.PI / 2;
      const armTip = new T.Mesh(finialTipGeo, goldMat);
      armTip.position.set(dir * 1.28, 3.36, 0);
      mon.add(armCap, armTip);
    }

    // Central Riveted Bronze Sunburst Medallion & Diagonal Gusset Plate at Intersection
    const medRingGeo = new T.TorusGeometry(0.34, 0.045, 8, 16);
    const medRing = new T.Mesh(medRingGeo, goldMat);
    medRing.position.set(0, 3.36, 0.12);
    const medRingB = new T.Mesh(medRingGeo, goldMat);
    medRingB.position.set(0, 3.36, -0.12);
    const braceGeo = new T.BoxGeometry(0.56, 0.56, 0.24);
    const brace = new T.Mesh(braceGeo, ironMat);
    brace.position.y = 3.36;
    brace.rotation.z = Math.PI / 4;

    // 4 Tensioned Galvanized Steel Storm Guy-Wires anchoring the Summit Cross into the Ridge Boulders!
    const guyWireGeo = new T.CylinderGeometry(0.018, 0.018, 2.75, 5);
    for (let gi = 0; gi < 4; gi++) {
      const a = (gi / 4) * Math.PI * 2 + Math.PI / 4;
      const gw = new T.Mesh(guyWireGeo, ironMat);
      gw.position.set(Math.cos(a) * 0.72, 1.56, Math.sin(a) * 0.72);
      gw.lookAt(Math.cos(a) * 1.38, 0.34, Math.sin(a) * 1.38);
      gw.rotateX(Math.PI / 2);
      mon.add(gw);
    }

    // Angled Dry-Stone Lectern Mounting the 1865 Edward Whymper First Ascent Bronze Commemorative Plaque
    const lecternGeo = new T.BoxGeometry(1.30, 0.74, 0.34);
    const lectern = new T.Mesh(lecternGeo, gneissMat);
    lectern.position.set(0, 0.92, 0.76);
    lectern.rotation.x = -0.32;
    const plaqueTex = makeCanvasTexture(T, 384, 192, (ctx, w, h) => {
      ctx.fillStyle = '#4a3822';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d4aa4c';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#f4dca0';
      ctx.font = 'bold 34px serif';
      ctx.fillText('MATTERHORN · 4,478 m', 26, 56);
      ctx.font = '600 22px sans-serif';
      ctx.fillText('ST. BERNHARD · CH / IT', 26, 98);
      ctx.fillStyle = '#e0c688';
      ctx.font = '500 20px sans-serif';
      ctx.fillText('ERSTBESTEIGUNG 14. JULI 1865', 26, 138);
      ctx.fillText('E. WHYMPER · P. TAUGWALDER', 26, 168);
    });
    disposables.push(plaqueTex);
    const plaqueMat = makeFogMat({ map: plaqueTex, roughness: 0.42, metalness: 0.65 });
    const plaqueGeo = new T.BoxGeometry(1.18, 0.64, 0.06);
    const plaque = new T.Mesh(plaqueGeo, plaqueMat);
    plaque.position.set(0, 0.98, 0.94);
    plaque.rotation.x = -0.32;

    mon.add(socket, vCore, vFlangeF, vFlangeB, hCore, hFlangeF, hFlangeB, medRing, medRingB, brace, lectern, plaque);
    cluster.add(mon);
    disposables.push(
      anchorGeo, cairnRockGeo, socketGeo, vCoreGeo, vFlangeGeo, hCoreGeo, hFlangeGeo,
      finialCapGeo, finialTipGeo, medRingGeo, braceGeo, guyWireGeo, lecternGeo, plaqueGeo
    );
    registerFootprintObstacles(crossX, crossZ, crossYaw, 1.45, 1.45, '马特洪峰圣伯纳德铜十字架');

    // =========================================================================
    // 6B. BESPOKE CLOSE-UP WONDER VIGNETTES (1865 Whymper Memorial & 4,000m Map-Lichen Outcrop)
    // =========================================================================
    // 1. 1865 Whymper Broken-Rope Memorial Cairn (st=4672, side=-4.8 — Act 4 Die Schulter)
    {
      const pMem = ptOnRoute(4672, -4.8);
      const mgy = groundHigh(pMem.x, pMem.z);
      const mCluster = makeCluster(pMem.x, pMem.z, 980);
      const memGrp = new T.Group();
      memGrp.position.set(pMem.x, mgy, pMem.z);
      memGrp.rotation.y = pMem.yaw + 0.35;
      const mStoneGeo = makeCraggyBoulderGeo(0.54);
      const stones = [
        [0, 0.16, 0, 1.35, 0.72, 1.25],
        [0.44, 0.12, 0.28, 0.78, 0.56, 0.72],
        [-0.38, 0.12, -0.24, 0.82, 0.52, 0.76],
        [0.02, 0.52, -0.02, 0.82, 0.54, 0.78],
        [-0.04, 0.84, 0.02, 0.48, 0.38, 0.46],
      ];
      for (const [sx, sy, sz, scx, scy, scz] of stones) {
        const stMesh = new T.Mesh(mStoneGeo, naturalRockMat);
        stMesh.position.set(sx, sy, sz);
        stMesh.scale.set(scx, scy, scz);
        memGrp.add(stMesh);
      }
      // Vintage 1865 Ash-Wood Ice Axe leaning across the memorial cairn + Coiled Hemp Rope
      const axeShaftGeo = new T.CylinderGeometry(0.028, 0.032, 1.18, 6);
      const axeShaft = new T.Mesh(axeShaftGeo, darkWoodMat);
      axeShaft.position.set(0.28, 0.56, 0.42);
      axeShaft.rotation.z = 0.48;
      axeShaft.rotation.x = -0.22;
      const axeHeadGeo = new T.BoxGeometry(0.38, 0.06, 0.04);
      const axeHead = new T.Mesh(axeHeadGeo, ironMat);
      axeHead.position.set(0.02, 1.04, 0.30);
      axeHead.rotation.z = 0.24;
      const memRopeGeo = new T.TorusGeometry(0.28, 0.042, 6, 14);
      memRopeGeo.rotateX(Math.PI / 2 - 0.18);
      const memRope = new T.Mesh(memRopeGeo, ropeMat);
      memRope.position.set(-0.26, 0.32, 0.52);
      memGrp.add(axeShaft, axeHead, memRope);
      mCluster.add(memGrp);
      disposables.push(mStoneGeo, axeShaftGeo, axeHeadGeo, memRopeGeo);
      registerObstacle(pMem.x, pMem.z, 0.85, '1865年断绳纪念石堆');
    }

    // 2. 4,000m Alpine Map-Lichen (Rhizocarpon geographicum) Geological Outcrop (st=4424, side=-4.8 — Act 3)
    {
      const pLic = ptOnRoute(4424, -4.8);
      const lgy = groundHigh(pLic.x, pLic.z);
      const lCluster = makeCluster(pLic.x, pLic.z, 920);
      const licGrp = new T.Group();
      licGrp.position.set(pLic.x, lgy, pLic.z);
      licGrp.rotation.y = pLic.yaw;
      const outcropGeo = makeCraggyBoulderGeo(1.05);
      const outcrop = new T.Mesh(outcropGeo, naturalRockMat);
      outcrop.position.y = 0.46;
      outcrop.scale.set(1.22, 0.92, 0.96);
      licGrp.add(outcrop);
      // Vivid chartreuse-yellow Map-Lichen thallus colonies crusting the sunlit rock facet
      const patchGeo = new T.CylinderGeometry(0.22, 0.24, 0.04, 9);
      const patches = [
        [0.42, 0.86, 0.62, 1.25, 0.95, 0.45, 0.35],
        [-0.36, 0.96, 0.54, 1.05, 0.85, 0.32, -0.42],
        [0.06, 1.22, 0.24, 1.40, 1.10, 0.16, 0.12],
        [0.74, 0.64, 0.34, 0.88, 0.72, 0.68, 0.58],
        [-0.64, 0.70, 0.44, 0.92, 0.78, 0.55, -0.62],
        [0.24, 0.56, 0.82, 0.76, 0.66, 0.82, 0.20],
      ];
      for (const [px, py, pz, sx, sz, rx, rz] of patches) {
        const pt = new T.Mesh(patchGeo, lichenMat);
        pt.position.set(px, py, pz);
        pt.scale.set(sx, 1.0, sz);
        pt.rotation.set(rx, px * 2.1, rz);
        licGrp.add(pt);
      }
      lCluster.add(licGrp);
      disposables.push(outcropGeo, patchGeo);
      registerObstacle(pLic.x, pLic.z, 1.15, '4,000m地图地衣岩体');
    }
  }

  // =========================================================================
  // 7. ANIMATED CIRCLING AIR ZERMATT BELL 429 ALPINE RESCUE HELICOPTER!
  // =========================================================================
  const heliRoot = new T.Group();
  heliRoot.name = 'Air Zermatt 高山救援直升机';
  // Sculpted streamlined fuselage + nose cowling + twin turbine housing
  const heliBodyGeo = new T.CapsuleGeometry(0.92, 2.85, 8, 12);
  heliBodyGeo.rotateX(Math.PI / 2);
  const heliBody = new T.Mesh(heliBodyGeo, swissRedMat);
  const heliNoseGeo = new T.SphereGeometry(0.90, 12, 10);
  const heliNose = new T.Mesh(heliNoseGeo, swissRedMat);
  heliNose.position.set(0, -0.06, 1.56);
  heliNose.scale.set(0.94, 0.82, 1.24);
  const heliStripeGeo = new T.BoxGeometry(1.90, 0.32, 2.75);
  const heliStripe = new T.Mesh(heliStripeGeo, swissWhiteMat);
  heliStripe.position.set(0, -0.10, -0.05);
  const turbineGeo = new T.BoxGeometry(1.04, 0.56, 2.15);
  const turbine = new T.Mesh(turbineGeo, swissWhiteMat);
  turbine.position.set(0, 0.92, -0.22);

  // Dark tinted curved panoramic Bell 429 cockpit glass canopy (`glassDarkMat`) + side cabin windows
  const heliCabinGeo = new T.SphereGeometry(0.86, 12, 10);
  const heliCabin = new T.Mesh(heliCabinGeo, glassDarkMat);
  heliCabin.position.set(0, 0.24, 1.62);
  heliCabin.scale.set(0.92, 0.72, 1.18);
  const sideWinGeo = new T.BoxGeometry(1.88, 0.48, 1.32);
  const sideWin = new T.Mesh(sideWinGeo, glassDarkMat);
  sideWin.position.set(0, 0.28, 0.42);

  // Tapered tail boom + horizontal stabilizers with vertical endplates + shrouded Fenestron tail fin
  const tailGeo = new T.CylinderGeometry(0.16, 0.36, 4.55, 10);
  tailGeo.rotateX(Math.PI / 2);
  const tail = new T.Mesh(tailGeo, swissRedMat);
  tail.position.set(0, 0.22, -3.55);
  const hStabGeo = new T.BoxGeometry(2.15, 0.08, 0.52);
  const hStab = new T.Mesh(hStabGeo, swissWhiteMat);
  hStab.position.set(0, 0.24, -4.35);
  const endPlateGeo = new T.BoxGeometry(0.06, 0.44, 0.42);
  const endL = new T.Mesh(endPlateGeo, swissRedMat);
  endL.position.set(-1.08, 0.24, -4.35);
  const endR = new T.Mesh(endPlateGeo, swissRedMat);
  endR.position.set(1.08, 0.24, -4.35);

  const finGeo = new T.BoxGeometry(0.16, 1.56, 0.88);
  const fin = new T.Mesh(finGeo, swissWhiteMat);
  fin.position.set(0, 0.76, -5.58);
  const fenDuctGeo = new T.TorusGeometry(0.46, 0.08, 8, 16);
  fenDuctGeo.rotateY(Math.PI / 2);
  const fenDuct = new T.Mesh(fenDuctGeo, swissRedMat);
  fenDuct.position.set(0, 0.56, -5.58);

  // Twin tubular landing skids + angled support cross-tubes + side alpine rescue winch hoist!
  const skidGeo = new T.CylinderGeometry(0.055, 0.055, 3.85, 8);
  skidGeo.rotateX(Math.PI / 2);
  const skidL = new T.Mesh(skidGeo, ironMat);
  skidL.position.set(-0.98, -1.16, 0.15);
  const skidR = new T.Mesh(skidGeo, ironMat);
  skidR.position.set(0.98, -1.16, 0.15);
  const crossTubeGeo = new T.CylinderGeometry(0.045, 0.045, 2.05, 6);
  crossTubeGeo.rotateZ(Math.PI / 2);
  for (const cz of [-0.72, 0.96]) {
    const ct = new T.Mesh(crossTubeGeo, ironMat);
    ct.position.set(0, -0.96, cz);
    heliRoot.add(ct);
  }
  const hoistGeo = new T.CylinderGeometry(0.14, 0.14, 0.48, 8);
  hoistGeo.rotateX(Math.PI / 2);
  const hoist = new T.Mesh(hoistGeo, ironMat);
  hoist.position.set(1.12, 0.64, 0.42);

  // Detailed 4-Blade Rotor Mast, Swashplate Hub & Tapered Rotor Blades
  const mastHubGeo = new T.CylinderGeometry(0.12, 0.16, 0.52, 8);
  const mastHub = new T.Mesh(mastHubGeo, ironMat);
  mastHub.position.set(0, 1.24, 0.12);
  const swashGeo = new T.CylinderGeometry(0.32, 0.28, 0.14, 10);
  const swash = new T.Mesh(swashGeo, ironMat);
  swash.position.set(0, 1.44, 0.12);
  const mainRotorGrp = new T.Group();
  mainRotorGrp.position.set(0, 1.50, 0.12);
  const bladeGeo = new T.BoxGeometry(8.6, 0.045, 0.24);
  const b1 = new T.Mesh(bladeGeo, ironMat);
  const b2 = new T.Mesh(bladeGeo, ironMat);
  b2.rotation.y = Math.PI * 0.5;
  mainRotorGrp.add(b1, b2);

  const tailRotorGeo = new T.BoxGeometry(0.06, 0.82, 0.11);
  const tailRotor = new T.Mesh(tailRotorGeo, ironMat);
  tailRotor.position.set(0.10, 0.56, -5.58);
  const strobeGeo = new T.SphereGeometry(0.18, 8, 8);
  const strobe = new T.Mesh(strobeGeo, heliBeaconMat);
  strobe.position.set(0, -0.95, 0);
  heliRoot.add(
    heliBody, heliNose, heliStripe, turbine, heliCabin, sideWin,
    tail, hStab, endL, endR, fin, fenDuct, skidL, skidR, hoist,
    mastHub, swash, mainRotorGrp, tailRotor, strobe
  );
  heliRoot.scale.setScalar(1.35);
  root.add(heliRoot);
  disposables.push(
    heliBodyGeo, heliNoseGeo, heliStripeGeo, turbineGeo, heliCabinGeo, sideWinGeo,
    tailGeo, hStabGeo, endPlateGeo, finGeo, fenDuctGeo, skidGeo, crossTubeGeo,
    hoistGeo, mastHubGeo, swashGeo, bladeGeo, tailRotorGeo, strobeGeo
  );

  // =========================================================================
  // 8. SKILL v13.1 SHARED AAA BOTANICAL FEATHERED SWISS VALAIS CONIFER FOREST
  //    (22 Hero 3D Multi-Bough Alpine Spruces/Larches/Stone Pines + 360 Organic Clustered
  //     Backdrop Conifers + 382 Slope-Aligned Ground-Contact AO Shadow Discs — ZERO toy cones!)
  // =========================================================================
  {
    const pBase = ptOnRoute(110, 0);
    const forestCluster = makeCluster(pBase.x, pBase.z, 2100);
    const exactTreeGround = (x, z) => {
      const ey = survey.sample(x, z);
      return Number.isFinite(ey) ? ey : groundSafe(x, z);
    };

    // 22 Hero 3D Draped-Bough Alpine Conifers framing Chapel, Cow Meadow flanks & Schwarzsee overlook (wide open Matterhorn sightline!)
    const heroSpots = [
      // Left foreground & behind Schwarzsee Chapel
      [6, -24.5, 1.05, 0], [18, -26.5, 1.18, 1], [34, -24.0, 1.10, 2], [46, -21.0, 1.02, 0],
      // Right foreground & beyond cow pasture / tarn
      [8, 19.5, 1.06, 2], [18, 24.5, 1.16, 0], [38, 28.5, 1.12, 1], [62, 26.0, 1.08, 2],
      // Behind spawn flanking the 180-deg Monte Rosa / Breithorn meadow vista
      [-16, -22.0, 1.14, 1], [-22, -12.5, 1.04, 2], [-18, 21.0, 1.12, 0], [-26, 12.0, 0.98, 1],
      // Mid-hillside framing Valais Mazot barn & trail ascent
      [76, -24.5, 1.12, 0], [106, -23.0, 1.06, 2], [116, -15.5, 0.94, 1],
      [88, 19.5, 1.08, 1], [114, 18.0, 1.02, 0], [136, 20.5, 0.98, 2],
      // Upper subalpine treeline edge framing Hirli climb
      [152, -19.0, 0.92, 2], [168, 18.5, 0.88, 0], [182, -16.5, 0.84, 1], [198, 16.0, 0.82, 2],
    ];

    // 11 Organic Clustered Swiss Valais Subalpine Grove Nuclei (natural overlapping forest clusters, open sunlit meadows!)
    const groves = [
      { st: -22, side: -32, rSt: 24, rSide: 22 },  // Rear-left Schwarzsee woodland
      { st: -18, side: 32, rSt: 24, rSide: 22 },   // Rear-right woodland
      { st: 12, side: -34, rSt: 28, rSide: 22 },   // Behind & left of Chapel
      { st: 56, side: -40, rSt: 34, rSide: 26 },   // Left lower hillside larch & spruce wood
      { st: 112, side: -36, rSt: 34, rSide: 24 },  // Behind Valais Mazot barn
      { st: 168, side: -30, rSt: 32, rSide: 22 },  // Upper-left treeline crest
      { st: 18, side: 36, rSt: 26, rSide: 24 },    // Right foreground flank
      { st: 76, side: 38, rSt: 34, rSide: 24 },    // Beyond cow pasture & tarn
      { st: 136, side: 34, rSt: 34, rSide: 24 },   // Mid-right pine grove
      { st: 188, side: 28, rSt: 30, rSide: 22 },   // Upper-right treeline crest
      { st: 232, side: -18, rSt: 28, rSide: 26 },  // High scattered Krummholz treeline edge
    ];

    buildAlpineConiferForest({
      T,
      sky,
      cluster: forestCluster,
      survey,
      ptOnRoute,
      groundAt: exactTreeGround,
      style: 'swiss_valais',
      heroSpots,
      groves,
      backdropCount: 360,
      minAltM: 2545,
      maxAltM: 2685,
      treelineFadeStartM: 2630,
      excludeFn: (st, side) => {
        if (Math.abs(side) < 10.5) return true; // Keep Wanderweg & hero sightline clear
        if (st > -8 && st < 46 && side < 0 && side > -22.5) return true; // Chapel clearing
        if (st > 16 && st < 66 && side > 4 && side < 26.5) return true;  // Cows & Schwarzsee Tarn clearing
        if (st > 74 && st < 108 && side < -4 && side > -24.5) return true; // Mazot clearing
        return false;
      },
      seed: 44781,
      disposables,
      nightGlowMats,
    });
  }

  // Orbit center for Air Zermatt Helicopter patrolling Mattertal / Furgg Glacier airspace
  const heliCenter = ptOnRoute(2680, 260);
  const heliOrbitR = 460;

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
      for (let i = 0; i < flutteringFlags.length; i++) {
        const f = flutteringFlags[i];
        f.mesh.rotation.y = Math.sin(clock * 3.4 + f.phase) * 0.14;
      }
      if (chapelBellGrp) {
        chapelBellGrp.rotation.x = Math.sin(clock * 1.45) * 0.12;
      }

      // Smooth Air Zermatt Alpine Helicopter patrol loop across Furgg Glacier / Hörnli valley!
      const hAng = clock * 0.11;
      const hx = heliCenter.x + Math.cos(hAng) * heliOrbitR;
      const hz = heliCenter.z + Math.sin(hAng) * heliOrbitR * 0.72;
      const hy = 3560 + Math.sin(clock * 0.24) * 55;
      const vx = -Math.sin(hAng) * heliOrbitR;
      const vz = Math.cos(hAng) * heliOrbitR * 0.72;
      heliRoot.position.set(hx, hy, hz);
      heliRoot.rotation.y = Math.atan2(vx, vz);
      heliRoot.rotation.z = -0.18;
      heliRoot.rotation.x = 0.08;
      mainRotorGrp.rotation.y = clock * 26.0;
      tailRotor.rotation.x = clock * 34.0;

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
