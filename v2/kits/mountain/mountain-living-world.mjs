// Generalized Living Mountain & Environmental Storytelling Engine v2.0 (mountain-living-world.mjs)
// Reuses everest-npc-models.mjs (single Three.js instance, CC0 PBR GLB cache, character-space
// bone posing, GPU quadruped gait, zero-sampler aerial fog) to populate ANY mountain with:
//   - Real CC0 PBR GLB quadruped wildlife (slope-aligned hooves + reactive alert/turn/gait + distance culling!)
//   - Real CC0 PBR GLB circling mountain raptors/birds guiding player toward vistas & thermals
//   - 20+ role-matched rigged & static CC0/PR7 human NPCs (distance-culled + local shadow-culled for <250k tri budget!)
//   - Textured organic volcanic/alpine boulders seated via terrain.renderGroundAt() -> ZERO floating rocks!
//   - Off-trail curiosity breadcrumbs, weathered trail signs, historic memorials, closed-trail barriers
//   - Pluggable cultural/architectural landmark builder (e.g. Fuji Torii, Mountain Huts, Lanterns, Forest)
//   - Fast spatial obstacle collider obstacleAt(x, z, radius) shared by walking & 60Hz skiing!

import {
  loadClimberPbrTextures,
  applyNpcAerialFog,
  createClimberNpcMaterial,
  createHikerNpcMaterial,
  bakeNormalizedStaticMesh,
  applyYakGaitMaterial,
  createRiggedNpcInstance,
} from '../../../everest-npc-models.mjs?build=everest-ascent-116';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function makeBoulderTexture(T, baseHex = '#746c65', scoriaHex = '#926754') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  // Layered weathered basalt mineral facets & porous volcanic scoria cavities (calibrated for linear-space PBR!)
  let seed = 42197;
  const rnd = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 420; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const r = 4 + rnd() * 18;
    ctx.fillStyle = i % 3 === 0 ? scoriaHex : (i % 2 === 0 ? 'rgba(54,48,44,0.28)' : 'rgba(196,188,178,0.24)');
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.25, r * 0.72, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 640; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    ctx.fillStyle = rnd() > 0.45 ? 'rgba(232,226,218,0.22)' : 'rgba(34,29,26,0.26)';
    ctx.fillRect(x, y, 2 + rnd() * 3.5, 1.5 + rnd() * 2.5);
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makeBoulderBumpTexture(T) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  let seed = 88213;
  const rnd = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 480; i++) {
    const v = 55 + Math.floor(rnd() * 145);
    ctx.fillStyle = `rgba(${v},${v},${v},0.30)`;
    ctx.beginPath();
    ctx.ellipse(rnd() * 256, rnd() * 256, 4 + rnd() * 16, 2.5 + rnd() * 9, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 900; i++) {
    const v = rnd() > 0.42 ? 26 : 226;
    ctx.fillStyle = `rgba(${v},${v},${v},0.34)`;
    ctx.fillRect(rnd() * 256, rnd() * 256, 1.5 + rnd() * 3, 1.5 + rnd() * 2.5);
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.NoColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createMountainLivingWorld({
  T,
  scene,
  survey,
  terrain = null,
  sky,
  pack,
  GLTFLoader,
  signal,
  onAmbientCue = null,
}) {
  const root = new T.Group();
  root.name = `${pack.name} 鲜活生态与人文场景`;
  scene.add(root);

  const disposables = [];
  const obstacles = []; // { x, z, r, label }
  const boxObstacles = []; // { cx, cz, halfW, halfD, cos, sin, offsetZ, maxR, label }
  const riggedInstances = []; // { inst, moving, root, x, z }
  const staticNpcs = []; // { mesh, x, z }
  const walkers = []; // { root, inst, baseStation, spanM, speedMps, sideM, phase }
  const quadrupedGaitUniforms = [];
  const reactiveAnimals = []; // { mesh, baseX, baseZ, baseY, baseYaw, alertRadiusM, kind, phase, curYaw, tiltQ }
  const soaringBirds = []; // { mesh, cx, cz, altM, radiusM, speed, phase }

  const UP = new T.Vector3(0, 1, 0);
  const tmpNorm = new T.Vector3();
  const tmpYawQ = new T.Quaternion();

  function renderGroundAt(x, z) {
    if (terrain && typeof terrain.renderGroundAt === 'function') {
      const ry = terrain.renderGroundAt(x, z);
      if (Number.isFinite(ry)) return ry;
    }
    return survey.sample(x, z);
  }

  function resolveOnRoute(spec, { useRenderGround = false } = {}) {
    const sampleY = useRenderGround ? renderGroundAt : (x, z) => survey.sample(x, z);
    if (Number.isFinite(spec.x) && Number.isFinite(spec.z)) {
      const y = sampleY(spec.x, spec.z);
      return { x: spec.x, y: Number.isFinite(y) ? y : 2500, z: spec.z, yaw: spec.yaw ?? 0 };
    }
    const pt = survey.routeAt(spec.stationM || 0);
    const rx = -pt.tangent[2];
    const rz = pt.tangent[0];
    const x = pt.x + rx * (spec.sideM || 0);
    const z = pt.z + rz * (spec.sideM || 0);
    const y = sampleY(x, z);
    return {
      x,
      y: Number.isFinite(y) ? y : pt.y,
      z,
      yaw: spec.yaw ?? (pt.yaw + (spec.yawOffset || 0)),
    };
  }

  function computeSlopeTiltQuat(x, z, strength = 0.78) {
    const n = survey.normalAt(x, z, 2.6);
    tmpNorm.set(n[0], Math.max(0.55, n[1]), n[2]).normalize();
    const full = new T.Quaternion().setFromUnitVectors(UP, tmpNorm);
    const q = new T.Quaternion();
    q.slerp(full, clamp(strength, 0, 1));
    return q;
  }

  function registerObstacle(x, z, r, label = '岩石') {
    obstacles.push({ x, z, r: Math.max(0.4, r), label });
  }

  // Exact 2D Oriented Bounding Box collider matching Three.js Object3D.rotation.y = yaw
  // Forward local->world: wx = cx + cos*lx + sin*lz, wz = cz - sin*lx + cos*lz
  // Inverse world->local: lx = cos*(x-cx) - sin*(z-cz), lz = sin*(x-cx) + cos*(z-cz)
  function registerBoxObstacle(cx, cz, halfW, halfD, yaw = 0, label = '建筑', { offsetZ = 0 } = {}) {
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const hw = Math.max(0.6, halfW);
    const hd = Math.max(0.6, halfD);
    // Shift box center into world space if local offsetZ is non-zero
    const wcx = cx + sin * offsetZ;
    const wcz = cz + cos * offsetZ;
    boxObstacles.push({
      cx: wcx,
      cz: wcz,
      halfW: hw,
      halfD: hd,
      cos,
      sin,
      maxR: Math.hypot(hw, hd) + 1.5,
      label,
    });
  }

  function isInsideBox(x, z, margin = 0.35) {
    for (let i = 0; i < boxObstacles.length; i++) {
      const b = boxObstacles[i];
      const dx = x - b.cx;
      const dz = z - b.cz;
      if (dx * dx + dz * dz > (b.maxR + margin) * (b.maxR + margin)) continue;
      const lx = b.cos * dx - b.sin * dz;
      const lz = b.sin * dx + b.cos * dz;
      if (Math.abs(lx) < b.halfW + margin && Math.abs(lz) < b.halfD + margin) return true;
    }
    return false;
  }

  // 2D ray-vs-OBB slab intersection test for occluding distant landmark badges behind foreground huts/pavilions
  function rayHitsBuilding(x0, z0, x1, z1, maxDistM = 140) {
    const rdx = x1 - x0;
    const rdz = z1 - z0;
    const rayLen = Math.hypot(rdx, rdz);
    if (rayLen < 1.0) return false;
    const ux = rdx / rayLen;
    const uz = rdz / rayLen;
    const tLimit = Math.min(rayLen, maxDistM);

    for (let i = 0; i < boxObstacles.length; i++) {
      const b = boxObstacles[i];
      const ox = x0 - b.cx;
      const oz = z0 - b.cz;
      // Skip buildings far behind or beyond maxDistM
      const proj = -(ox * ux + oz * uz);
      if (proj < -b.maxR || proj > tLimit + b.maxR) continue;
      // Transform ray origin & direction into box local frame
      const lox = b.cos * ox - b.sin * oz;
      const loz = b.sin * ox + b.cos * oz;
      const ldx = b.cos * ux - b.sin * uz;
      const ldz = b.sin * ux + b.cos * uz;
      let tMin = 0.5;
      let tMax = tLimit;
      const hw = b.halfW + 1.25;
      const hd = b.halfD + 1.25;
      if (Math.abs(ldx) < 1e-6) {
        if (Math.abs(lox) > hw) continue;
      } else {
        let t1 = (-hw - lox) / ldx;
        let t2 = (hw - lox) / ldx;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }
      if (Math.abs(ldz) < 1e-6) {
        if (Math.abs(loz) > hd) continue;
      } else {
        let t1 = (-hd - loz) / ldz;
        let t2 = (hd - loz) / ldz;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }
      if (tMax >= tMin && tMin <= tLimit) return true;
    }
    return false;
  }

  function obstacleAt(x, z, probeR = 0.65) {
    let best = null;
    // 1. Exact 2D Oriented Bounding Boxes (buildings, huts, observatories, monuments)
    for (let i = 0; i < boxObstacles.length; i++) {
      const b = boxObstacles[i];
      const dx = x - b.cx;
      const dz = z - b.cz;
      const bound = b.maxR + probeR;
      if (dx * dx + dz * dz > bound * bound) continue;
      const lx = b.cos * dx - b.sin * dz;
      const lz = b.sin * dx + b.cos * dz;
      const cxClamped = clamp(lx, -b.halfW, b.halfW);
      const czClamped = clamp(lz, -b.halfD, b.halfD);
      const ex = lx - cxClamped;
      const ez = lz - czClamped;
      const d2 = ex * ex + ez * ez;
      if (d2 < probeR * probeR) {
        let lnx = 0;
        let lnz = 0;
        let pen = 0;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          lnx = ex / d;
          lnz = ez / d;
          pen = probeR - d;
        } else {
          // Point is strictly inside box: push out along shallowest axis
          const penX = b.halfW - Math.abs(lx) + probeR;
          const penZ = b.halfD - Math.abs(lz) + probeR;
          if (penX < penZ) {
            lnx = lx >= 0 ? 1 : -1;
            pen = penX;
          } else {
            lnz = lz >= 0 ? 1 : -1;
            pen = penZ;
          }
        }
        // Transform push-out normal back to world space
        const wnx = b.cos * lnx + b.sin * lnz;
        const wnz = -b.sin * lnx + b.cos * lnz;
        if (!best || pen > best.penetration) {
          best = { hit: true, nx: wnx, nz: wnz, penetration: pen, label: b.label, isBox: true };
        }
      }
    }
    // 2. Circular obstacles (boulders, torii pillars, lanterns, fir trunks, barriers)
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      const dx = x - o.x;
      const dz = z - o.z;
      const minD = o.r + probeR;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD) {
        const d = Math.sqrt(d2) || 0.001;
        const pen = minD - d;
        if (!best || pen > best.penetration) {
          best = {
            hit: true,
            nx: dx / d,
            nz: dz / d,
            penetration: pen,
            label: o.label,
            isBox: false,
          };
        }
      }
    }
    return best;
  }

  // 1. Build Off-Trail Breadcrumb Stakes & Closed-Trail Hazard Barriers (seated via renderGroundAt!)
  const lw = pack.livingWorld || {};
  const stakeMat = new T.MeshStandardMaterial({ color: 0xc93a28, roughness: 0.72, metalness: 0.05 });
  const woodMat = new T.MeshStandardMaterial({ color: 0x5d4634, roughness: 0.88, metalness: 0.02 });
  const ropeMat = new T.MeshStandardMaterial({ color: 0xdfc16a, roughness: 0.85, metalness: 0.02 });
  applyNpcAerialFog(stakeMat, sky, 'mf-lw-stake');
  applyNpcAerialFog(woodMat, sky, 'mf-lw-wood');
  applyNpcAerialFog(ropeMat, sky, 'mf-lw-rope');
  disposables.push(stakeMat, woodMat, ropeMat);

  const stakeGeo = new T.CylinderGeometry(0.055, 0.075, 1.55, 7);
  const stakeTipGeo = new T.CylinderGeometry(0.062, 0.062, 0.28, 7);
  disposables.push(stakeGeo, stakeTipGeo);

  const breadcrumbSpecs = lw.breadcrumbs || [];
  if (breadcrumbSpecs.length > 0) {
    const postInst = new T.InstancedMesh(stakeGeo, woodMat, breadcrumbSpecs.length);
    const tipInst = new T.InstancedMesh(stakeTipGeo, stakeMat, breadcrumbSpecs.length);
    const dummy = new T.Object3D();
    for (let i = 0; i < breadcrumbSpecs.length; i++) {
      const p = resolveOnRoute(breadcrumbSpecs[i], { useRenderGround: true });
      dummy.position.set(p.x, p.y + 0.58, p.z);
      dummy.rotation.set(Math.sin(i * 3.7) * 0.04, p.yaw, Math.cos(i * 2.1) * 0.04);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p.x, p.y + 1.22, p.z);
      dummy.updateMatrix();
      tipInst.setMatrixAt(i, dummy.matrix);
    }
    postInst.instanceMatrix.needsUpdate = true;
    tipInst.instanceMatrix.needsUpdate = true;
    postInst.castShadow = false;
    root.add(postInst, tipInst);
    disposables.push(postInst, tipInst);
  }

  for (const bar of lw.closedTrails || []) {
    const p = resolveOnRoute(bar, { useRenderGround: true });
    const g = new T.Group();
    g.position.set(p.x, p.y - 0.12, p.z);
    g.rotation.y = p.yaw;
    const postL = new T.Mesh(new T.CylinderGeometry(0.07, 0.08, 1.75, 7), woodMat);
    postL.position.set(-1.35, 0.72, 0);
    const postR = new T.Mesh(new T.CylinderGeometry(0.07, 0.08, 1.75, 7), woodMat);
    postR.position.set(1.35, 0.72, 0);
    const rail = new T.Mesh(new T.BoxGeometry(3.0, 0.16, 0.09), stakeMat);
    rail.position.set(0, 1.12, 0);
    const rail2 = new T.Mesh(new T.BoxGeometry(2.9, 0.11, 0.07), ropeMat);
    rail2.position.set(0, 0.70, 0);
    g.add(postL, postR, rail, rail2);
    root.add(g);
    registerObstacle(p.x, p.z, 1.35, bar.label || '封闭旧路护栏');
  }

  // 2. Scatter Smooth-Shaded Organic Vesicular Basalt / Alpine Boulders seated strictly on renderGroundAt() -> ZERO flat-shaded low-poly prisms!
  const boulderSpecs = lw.boulders || [];
  if (boulderSpecs.length > 0) {
    // Indexed SphereGeometry(1.0, 9, 7) shares vertices across triangles -> smooth shaded organic volcanic lava boulders within 260k tri budget!
    const bGeo = new T.SphereGeometry(1.0, 9, 7);
    const posAttr = bGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);
      // Organic multi-frequency lava shelf & ridge undulations (deterministic purely in 3D so UV seam stays 100% watertight!)
      const c1 = Math.max(0.0, 0.78 * vx + 0.50 * vy + 0.38 * vz - 0.38);
      const c2 = Math.max(0.0, -0.72 * vx + 0.44 * vy - 0.54 * vz - 0.40);
      const c3 = Math.max(0.0, 0.18 * vx + 0.86 * vy - 0.46 * vz - 0.42);
      const r1 = 1.0 - Math.abs(Math.sin(vx * 3.1 + vy * 2.4 + vz * 2.0));
      const r2 = Math.sin(vx * 5.7 - vz * 4.9 + vy * 3.8) * 0.08;
      const rScale = 0.85 + 0.16 * (r1 * r1) + r2 - c1 * 0.24 - c2 * 0.22 - c3 * 0.18;
      const yFlat = vy < -0.15 ? -0.15 + (vy + 0.15) * 0.48 : vy * 0.84;
      posAttr.setXYZ(i, vx * rScale, yFlat * rScale, vz * rScale);
    }
    bGeo.computeVertexNormals();
    const bTex = makeBoulderTexture(T, '#847c74', '#9e7662');
    const bBumpTex = makeBoulderBumpTexture(T);
    const bMat = new T.MeshStandardMaterial({
      map: bTex,
      bumpMap: bBumpTex,
      bumpScale: 0.72,
      color: new T.Color('#d8d1c8'),
      roughness: 0.95,
      metalness: 0.02,
    });
    applyNpcAerialFog(bMat, sky, 'mf-lw-shared-v12');
    const bInst = new T.InstancedMesh(bGeo, bMat, boulderSpecs.length);
    bInst.castShadow = false;
    bInst.receiveShadow = true;
    const dummy = new T.Object3D();
    for (let i = 0; i < boulderSpecs.length; i++) {
      const b = boulderSpecs[i];
      const p = resolveOnRoute(b, { useRenderGround: true });
      const r = b.radiusM || 1.5;
      dummy.position.set(p.x, p.y - r * 0.44, p.z);
      dummy.rotation.set(0.14 * Math.sin(i * 1.9), i * 1.73, 0.12 * Math.cos(i * 2.3));
      dummy.scale.set(r * 1.22, r * 0.82, r * 1.04);
      dummy.updateMatrix();
      bInst.setMatrixAt(i, dummy.matrix);
      if (b.collide !== false) {
        registerObstacle(p.x, p.z, r * 0.85, b.label || '火山巨岩');
      }
    }
    bInst.instanceMatrix.needsUpdate = true;
    bInst.computeBoundingSphere();
    root.add(bInst);
    disposables.push(bGeo, bTex, bBumpTex, bMat, bInst);
  }

  // 2B. Auto-Generated Trailside Organic Volcanic Basalt Scree & Weathered Switchback Guide Posts (per-Act culled!)
  const actScreeGroups = []; // { group, x, z, maxDist }
  const actsList = pack.acts || [];
  if (actsList.length > 0) {
    // Indexed SphereGeometry(0.42, 6, 5) = smooth-shaded weathered volcanic basalt cobbles (48 tris -> ZERO flat crystals, budget-safe!)
    const cobbleGeo = new T.SphereGeometry(0.42, 6, 5);
    const cPos = cobbleGeo.attributes.position;
    for (let i = 0; i < cPos.count; i++) {
      const vx = cPos.getX(i), vy = cPos.getY(i), vz = cPos.getZ(i);
      const cl1 = Math.max(0, 0.78 * vx + 0.52 * vy + 0.36 * vz - 0.18);
      const cl2 = Math.max(0, -0.72 * vx + 0.44 * vy - 0.54 * vz - 0.20);
      const ridge = 1.0 - Math.abs(Math.sin(vx * 6.8 + vz * 5.4 + vy * 3.2));
      const bump = 0.86 + 0.18 * (ridge * ridge) - cl1 * 0.30 - cl2 * 0.26;
      cPos.setXYZ(i, vx * bump * 1.22, (vy < -0.10 ? vy * 0.48 : vy * 0.76) * bump, vz * bump * 0.98);
    }
    cobbleGeo.computeVertexNormals();
    const cobbleTex = makeBoulderTexture(T, '#8e867e', '#a47c68');
    const cobbleBumpTex = makeBoulderBumpTexture(T);
    const cobbleMat = new T.MeshStandardMaterial({
      map: cobbleTex,
      bumpMap: cobbleBumpTex,
      bumpScale: 0.74,
      color: new T.Color('#ded8d0'),
      roughness: 0.95,
      metalness: 0.02,
    });
    applyNpcAerialFog(cobbleMat, sky, 'mf-lw-shared-v12');
    const bollardGeo = new T.CylinderGeometry(0.052, 0.068, 1.08, 6);
    const bollardCapGeo = new T.CylinderGeometry(0.058, 0.058, 0.16, 6);
    const bollardBandMat = new T.MeshStandardMaterial({ color: 0xe6c878, roughness: 0.65, metalness: 0.05 });
    applyNpcAerialFog(bollardBandMat, sky, 'mf-lw-shared-v12');
    disposables.push(cobbleGeo, cobbleTex, cobbleBumpTex, cobbleMat, bollardGeo, bollardCapGeo, bollardBandMat);

    let sSeed = 377609;
    const sRnd = () => { sSeed = (Math.imul(1664525, sSeed) + 1013904223) >>> 0; return sSeed / 4294967296; };
    const dummy = new T.Object3D();
    const cCol = new T.Color();
    // Linear-safe weathered volcanic basalt & frost-dusted alpine rock tints (catches headlamp & starlight cleanly -> ZERO #000 ink blots!)
    const screePalette = ['#b4aca4', '#c6a28e', '#a49e98', '#cca894', '#bab2aa'];
    const alpineScreePalette = ['#c4c4cc', '#d4d6de', '#b6b8c4', '#dce0ea', '#c8cad4'];
    const snowLineM = pack.biome?.snowLineM ?? 3020;

    for (let aIdx = 0; aIdx < actsList.length; aIdx++) {
      const act = actsList[aIdx];
      const st0 = Math.max(0, (act.startM || 0) - 22);
      const st1 = Math.min(survey.totalLengthM, (act.goalM || 200) + 32);
      const midPt = survey.routeAt((st0 + st1) * 0.5);
      const actGrp = new T.Group();
      root.add(actGrp);
      actScreeGroups.push({ group: actGrp, x: midPt.x, z: midPt.z, maxDist: 340 });

      // 108 clustered angular volcanic basalt scree rocks per Act (richer 6th/7th station volcanic talus slopes!)
      const COB_N = 108;
      const cobInst = new T.InstancedMesh(cobbleGeo, cobbleMat, COB_N);
      cobInst.receiveShadow = true;
      for (let i = 0; i < COB_N; i++) {
        // Group stones into organic geological clusters (3 stones per cluster -> real talus pockets!)
        const isClusterChild = (i % 3) !== 0;
        const baseSt = isClusterChild ? (st0 + sRnd() * Math.max(10, st1 - st0)) : (st0 + sRnd() * Math.max(10, st1 - st0));
        const st = baseSt;
        const sideSign = i % 2 === 0 ? 1 : -1;
        const side = sideSign * (2.2 + Math.pow(sRnd(), 1.25) * 22.0);
        const p = resolveOnRoute({ stationM: st, sideM: side }, { useRenderGround: true });
        const sc = (i % 3 === 0 ? 0.65 : 0.36) + Math.pow(sRnd(), 1.55) * 1.48;
        dummy.position.set(p.x, p.y - sc * 0.20, p.z);
        dummy.rotation.set(sRnd() * 0.35, sRnd() * Math.PI * 2, sRnd() * 0.35);
        dummy.scale.set(sc * (0.88 + sRnd() * 0.44), sc * (0.56 + sRnd() * 0.38), sc * (0.88 + sRnd() * 0.44));
        dummy.updateMatrix();
        cobInst.setMatrixAt(i, dummy.matrix);
        const pal = p.y > snowLineM - 80 ? alpineScreePalette : screePalette;
        cCol.set(pal[i % pal.length]);
        cobInst.setColorAt(i, cCol);
      }
      cobInst.instanceMatrix.needsUpdate = true;
      if (cobInst.instanceColor) cobInst.instanceColor.needsUpdate = true;
      actGrp.add(cobInst);
      disposables.push(cobInst);

      // 16 weathered wooden trail-side switchback guide bollards flanking the footpath every ~15m!
      const BOL_N = 16;
      const bolPost = new T.InstancedMesh(bollardGeo, woodMat, BOL_N);
      const bolCap = new T.InstancedMesh(bollardCapGeo, bollardBandMat, BOL_N);
      for (let i = 0; i < BOL_N; i++) {
        const frac = (i + 0.5) / BOL_N;
        const st = st0 + 12 + frac * Math.max(20, st1 - st0 - 24);
        const side = (i % 2 === 0 ? 1 : -1) * (2.9 + (i % 3) * 0.35);
        const p = resolveOnRoute({ stationM: st, sideM: side }, { useRenderGround: true });
        dummy.position.set(p.x, p.y + 0.42, p.z);
        dummy.rotation.set((sRnd() - 0.5) * 0.08, p.yaw, (sRnd() - 0.5) * 0.08);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bolPost.setMatrixAt(i, dummy.matrix);
        dummy.position.set(p.x, p.y + 0.84, p.z);
        dummy.updateMatrix();
        bolCap.setMatrixAt(i, dummy.matrix);
      }
      bolPost.instanceMatrix.needsUpdate = true;
      bolCap.instanceMatrix.needsUpdate = true;
      actGrp.add(bolPost, bolCap);
      disposables.push(bolPost, bolCap);
    }
  }

  // Shared URL-keyed GLB loader cache with retry
  const loader = GLTFLoader ? new GLTFLoader() : null;
  const glbCache = new Map();
  let activeGlbLoads = 0;
  const glbWaitQueue = [];
  const MAX_GLB_CONCURRENCY = 2;
  const acquireGlbSlot = () => (
    activeGlbLoads < MAX_GLB_CONCURRENCY
      ? (activeGlbLoads++, Promise.resolve())
      : new Promise((resolve) => glbWaitQueue.push(resolve))
  );
  const releaseGlbSlot = () => {
    const next = glbWaitQueue.shift();
    if (next) next();
    else activeGlbLoads = Math.max(0, activeGlbLoads - 1);
  };
  function loadGlbUrl(url) {
    if (!loader || !url) return Promise.resolve(null);
    if (!glbCache.has(url)) {
      const attemptLoad = async () => {
        await acquireGlbSlot();
        try {
          let lastErr;
          for (let a = 0; a < 2; a++) {
            try {
              return await loader.loadAsync(url);
            } catch (err) {
              lastErr = err;
              if (a === 0) await new Promise((r) => setTimeout(r, 250));
            }
          }
          glbCache.delete(url);
          throw lastErr;
        } finally {
          releaseGlbSlot();
        }
      };
      glbCache.set(url, attemptLoad());
    }
    return glbCache.get(url);
  }

  // 3. Custom Mountain Landmarks Hook
  let customLandmarks = null;
  if (typeof pack.buildCustomLandmarks === 'function') {
    customLandmarks = pack.buildCustomLandmarks({
      T,
      pack,
      scene: root,
      survey,
      terrain,
      sky,
      GLTFLoader,
      loadGlbUrl,
      signal,
      registerObstacle,
      registerBoxObstacle,
      renderGroundAt,
      resolveOnRoute: (spec) => resolveOnRoute(spec, { useRenderGround: false }),
      resolveOnRenderGround: (spec) => resolveOnRoute(spec, { useRenderGround: true }),
    });
  }

  // 4. Async Load ALL Real CC0 PBR GLB Wildlife & Role-Matched Human NPCs
  let destroyed = false;

  async function mountPbrEntities() {
    if (!loader || destroyed) return;

    const baseEverestNpcDir = new URL('../../../assets/everest-npcs/', import.meta.url).href;
    const mountainNpcDir = pack.npcAssetBaseUrl
      ? new URL(pack.npcAssetBaseUrl, import.meta.url).href
      : baseEverestNpcDir;

    function resolveModelUrl(fileOrSpec) {
      if (fileOrSpec.startsWith('http') || fileOrSpec.startsWith('./') || fileOrSpec.startsWith('../')) {
        return new URL(fileOrSpec, import.meta.url).href;
      }
      if (fileOrSpec.startsWith('shared:')) {
        return baseEverestNpcDir + fileOrSpec.slice(7);
      }
      return mountainNpcDir + fileOrSpec;
    }

    // 4A. Mount Wildlife (Slope-aligned Quadrupeds with GPU gait + Soaring Raptors)
    const wildlifeGroups = lw.wildlife || [];
    const wildlifeUrls = [...new Set(wildlifeGroups.map((w) => w.model))];
    const wildlifePromises = wildlifeUrls.map(async (modelKey) => {
      try {
        const gltf = await loadGlbUrl(resolveModelUrl(modelKey));
        return [modelKey, gltf];
      } catch (err) {
        console.warn(`[LivingWorld] Wildlife GLB load failed (${modelKey}):`, err?.message || err);
        return [modelKey, null];
      }
    });
    const wildlifeMap = new Map(await Promise.all(wildlifePromises));
    if (destroyed || signal?.aborted) return;

    for (const groupSpec of wildlifeGroups) {
      const gltf = wildlifeMap.get(groupSpec.model);
      if (!gltf) continue;
      let baked;
      try {
        baked = bakeNormalizedStaticMesh(T, gltf, {
          targetHeight: groupSpec.heightM || 1.2,
        });
      } catch (err) {
        console.warn(`[LivingWorld] bake wildlife failed (${groupSpec.id}):`, err?.message || err);
        continue;
      }
      if (!baked || !baked.geometry || !baked.material) continue;
      if (groupSpec.rotY) {
        baked.geometry.rotateY(groupSpec.rotY);
        baked.geometry.computeBoundingBox();
        baked.geometry.computeBoundingSphere();
      }
      if (groupSpec.coatRecolor === 'brown_swiss') {
        const mats = Array.isArray(baked.material) ? baked.material : [baked.material];
        for (const m of mats) {
          const img = m.map?.image;
          if (img && img.width && img.height && typeof document !== 'undefined') {
            try {
              const cv = document.createElement('canvas');
              cv.width = img.width;
              cv.height = img.height;
              const ctx = cv.getContext('2d', { willReadFrequently: true });
              ctx.drawImage(img, 0, 0);
              const idata = ctx.getImageData(0, 0, cv.width, cv.height);
              const px = idata.data;
              for (let p = 0; p < px.length; p += 4) {
                const r = px[p] / 255, g = px[p + 1] / 255, b = px[p + 2] / 255;
                const lum = r * 0.299 + g * 0.587 + b * 0.114;
                const sat = Math.max(r, g, b) - Math.min(r, g, b);
                // Remap black-and-white Holstein coat pixels into authentic Braunvieh (Swiss Brown Cattle) warm fawn-chestnut!
                if (sat < 0.14) {
                  // Preserve dark hooves/eyes (<0.08) and softly map black/white piebald patches to rich chestnut-tan variation
                  if (lum < 0.08) {
                    px[p] = Math.round(r * 255 * 0.95);
                    px[p + 1] = Math.round(g * 255 * 0.85);
                    px[p + 2] = Math.round(b * 255 * 0.78);
                  } else {
                    const t = Math.min(1, Math.max(0, (lum - 0.10) / 0.88));
                    // Warm Braunvieh coat: deep walnut-chestnut (#6a4932) -> warm alpine fawn (#a88462)
                    px[p] = Math.round(104 + t * 68);
                    px[p + 1] = Math.round(72 + t * 62);
                    px[p + 2] = Math.round(48 + t * 50);
                  }
                }
              }
              ctx.putImageData(idata, 0, 0);
              const nextTex = new T.CanvasTexture(cv);
              nextTex.flipY = m.map.flipY;
              nextTex.colorSpace = T.SRGBColorSpace;
              nextTex.wrapS = m.map.wrapS;
              nextTex.wrapT = m.map.wrapT;
              nextTex.needsUpdate = true;
              m.map = nextTex;
              m.needsUpdate = true;
              disposables.push(nextTex);
            } catch {
              if (m.color) m.color.setHex(0x9a7554);
            }
          } else if (m.color) {
            m.color.setHex(0x9a7554);
          }
        }
      }
      disposables.push(baked.geometry, baked.material);

      const instances = groupSpec.instances || [];
      if (instances.length === 0) continue;

      if (groupSpec.gait === 'quadruped') {
        const timeUniform = { value: 0 };
        quadrupedGaitUniforms.push(timeUniform);
        const vCount = baked.geometry.attributes.position.count;
        baked.geometry.setAttribute('aYakPhase', new T.BufferAttribute(new Float32Array(vCount), 1));
        applyYakGaitMaterial(baked.material, sky, timeUniform, `mf-wl-gait:${groupSpec.id}`);
      } else {
        applyNpcAerialFog(baked.material, sky, `mf-wl-static:${groupSpec.id}`);
      }

      // Optional declarative Skill v14.0 authentic Alpine Ibex sweeping ridged scimitar horns (attached to exact runtime skull brow!)
      let ibexHornGeo = null;
      let ibexHornMat = null;
      if (groupSpec.hornStyle === 'alpine_ibex_scimitar') {
        const posAttr = baked.geometry.attributes.position;
        baked.geometry.computeBoundingBox();
        const bb = baked.geometry.boundingBox;
        const hTot = Math.max(0.4, bb.max.y - bb.min.y);
        const yCut = bb.min.y + hTot * 0.82;
        let sumZ = 0, sumY = 0, cnt = 0;
        let frontZ = 0, frontCnt = 0;
        for (let vi = 0; vi < posAttr.count; vi++) {
          const vy = posAttr.getY(vi);
          if (vy >= yCut) {
            const vz = posAttr.getZ(vi);
            sumZ += vz;
            sumY += vy;
            cnt++;
            if (vy >= bb.min.y + hTot * 0.90) {
              frontZ += vz;
              frontCnt++;
            }
          }
        }
        const browY = cnt > 0 ? (sumY / cnt) - hTot * 0.045 : bb.max.y * 0.86;
        const browZ = frontCnt > 0 ? (frontZ / frontCnt) : (cnt > 0 ? sumZ / cnt : hTot * 0.34);
        const fwdSign = browZ >= 0 ? 1 : -1;
        // Build a pair of sweeping, backward-arching, transversally ridged Alpine Ibex scimitar horns!
        const hornPos = [];
        const hornNorm = [];
        const segs = 16;
        const radSegs = 7;
        for (const sideSign of [-1, 1]) {
          const pts = [];
          for (let s = 0; s <= segs; s++) {
            const t = s / segs;
            // Dramatic upward -> backward -> gentle outward scimitar arc characteristic of mature Capra ibex!
            const arcAng = t * 2.15;
            const hx = sideSign * (0.048 + Math.pow(t, 1.15) * 0.24) * hTot;
            const hy = browY + (Math.sin(arcAng * 0.82) * 0.36 + t * 0.14 - t * t * 0.16) * hTot;
            const hz = browZ - fwdSign * (Math.pow(t, 1.25) * 0.56) * hTot;
            // Authentic ridged transverse growth knobs along outer arch
            const knot = 1.0 + 0.16 * Math.pow(Math.max(0, Math.sin(t * Math.PI * 11.0)), 2.0) * (1 - t * 0.55);
            const r = (0.046 * (1 - t * 0.78) + 0.006) * hTot * knot;
            pts.push({ p: new T.Vector3(hx, hy, hz), r });
          }
          const rings = [];
          for (let s = 0; s <= segs; s++) {
            const cur = pts[s].p;
            const tang = (s < segs ? pts[s + 1].p.clone().sub(cur) : cur.clone().sub(pts[s - 1].p)).normalize();
            const ref = Math.abs(tang.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0);
            const binorm = new T.Vector3().crossVectors(tang, ref).normalize();
            const normV = new T.Vector3().crossVectors(binorm, tang).normalize();
            const ring = [];
            for (let k = 0; k < radSegs; k++) {
              const a = (k / radSegs) * Math.PI * 2;
              const ca = Math.cos(a), sa = Math.sin(a);
              const off = binorm.clone().multiplyScalar(ca * pts[s].r * 0.82).addScaledVector(normV, sa * pts[s].r * 1.12);
              ring.push({ v: cur.clone().add(off), n: off.clone().normalize() });
            }
            rings.push(ring);
          }
          for (let s = 0; s < segs; s++) {
            for (let k = 0; k < radSegs; k++) {
              const kn = (k + 1) % radSegs;
              const a = rings[s][k], b = rings[s][kn], c = rings[s + 1][kn], d = rings[s + 1][k];
              hornPos.push(
                a.v.x, a.v.y, a.v.z, b.v.x, b.v.y, b.v.z, c.v.x, c.v.y, c.v.z,
                a.v.x, a.v.y, a.v.z, c.v.x, c.v.y, c.v.z, d.v.x, d.v.y, d.v.z,
              );
              hornNorm.push(
                a.n.x, a.n.y, a.n.z, b.n.x, b.n.y, b.n.z, c.n.x, c.n.y, c.n.z,
                a.n.x, a.n.y, a.n.z, c.n.x, c.n.y, c.n.z, d.n.x, d.n.y, d.n.z,
              );
            }
          }
        }
        ibexHornGeo = new T.BufferGeometry();
        ibexHornGeo.setAttribute('position', new T.Float32BufferAttribute(hornPos, 3));
        ibexHornGeo.setAttribute('normal', new T.Float32BufferAttribute(hornNorm, 3));
        ibexHornMat = new T.MeshStandardMaterial({ color: 0x3b332c, roughness: 0.78, metalness: 0.08 });
        applyNpcAerialFog(ibexHornMat, sky, 'mf-lm-shared-v13');
        disposables.push(ibexHornGeo, ibexHornMat);
      }

      for (let i = 0; i < instances.length; i++) {
        const inst = instances[i];
        const mesh = new T.Mesh(baked.geometry, baked.material);
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        const sc = inst.scale || 1.0;
        mesh.scale.setScalar(sc);
        if (ibexHornGeo && ibexHornMat) {
          const horns = new T.Mesh(ibexHornGeo, ibexHornMat);
          mesh.add(horns);
        }

        if (groupSpec.kind === 'bird') {
          const p = resolveOnRoute(inst);
          const altM = p.y + (inst.aglM || 32);
          mesh.position.set(p.x, altM, p.z);
          root.add(mesh);
          soaringBirds.push({
            mesh,
            cx: p.x,
            cz: p.z,
            altM,
            radiusM: inst.orbitRadiusM || 42,
            speed: inst.orbitSpeed || 0.24,
            phase: i * 1.9,
          });
        } else {
          // Anchor directly to exact survey.sample DEM height (always matches the ±225m nearPatch whenever player is within culling range -> ZERO convex-ridge burial!)
          const pExact = resolveOnRoute(inst, { useRenderGround: false });
          const baseY = pExact.y;
          const tiltQ = computeSlopeTiltQuat(pExact.x, pExact.z, 0.72);
          mesh.position.set(pExact.x, baseY - 0.02, pExact.z);
          tmpYawQ.setFromAxisAngle(UP, pExact.yaw);
          mesh.quaternion.copy(tiltQ).multiply(tmpYawQ);
          root.add(mesh);
          reactiveAnimals.push({
            mesh,
            baseX: pExact.x,
            baseY: baseY - 0.02,
            baseZ: pExact.z,
            baseYaw: pExact.yaw,
            curYaw: pExact.yaw,
            tiltQ,
            alertRadiusM: inst.alertRadiusM || 14,
            kind: groupSpec.id,
            cueText: inst.cueText || groupSpec.cueText || null,
            cueFired: false,
            phase: i * 2.3,
          });
        }
      }
    }

    // 4B. Mount Role-Matched PBR Human NPCs (Distance & Shadow Culled for < 250k tri budget!)
    const npcSpecs = lw.npcs || [];
    if (npcSpecs.length === 0) return;

    const climberTex = await loadClimberPbrTextures(T).catch(() => null);
    const npcModelKeys = [...new Set(npcSpecs.map((n) => n.model))];
    const npcLoaded = new Map(
      await Promise.all(
        npcModelKeys.map(async (k) => {
          try {
            const gltf = await loadGlbUrl(resolveModelUrl(k));
            return [k, gltf];
          } catch (err) {
            console.warn(`[LivingWorld] NPC GLB load failed (${k}):`, err?.message || err);
            return [k, null];
          }
        })
      )
    );
    if (destroyed || signal?.aborted) return;

    const staticNpcCache = new Map();
    const firstMeshMaterialOf = (gltf) => {
      let found = null;
      gltf.scene.traverse((o) => {
        if (!found && o.isMesh && o.material) {
          found = Array.isArray(o.material) ? o.material[0] : o.material;
        }
      });
      return found;
    };

    const OUTFIT_PALETTES = {
      swiss_alpinist: ['#c81d25', '#1d5fa7', '#1f7a8c', '#d98a1c', '#2b4f3a', '#8c2d38'],
      pilgrim_hike: ['#3f6d9e', '#d95738', '#4d7c5d', '#b87d32', '#6b5b7a', '#2c4c6b'],
      expedition_down: ['#d95738', '#e6a82e', '#1f648e', '#c93b2b', '#4d7a4a', '#9c3e26'],
    };
    const stylePalette = OUTFIT_PALETTES[lw.outfitStyle] || OUTFIT_PALETTES.pilgrim_hike;

    for (let i = 0; i < npcSpecs.length; i++) {
      const spec = npcSpecs[i];
      const gltf = npcLoaded.get(spec.model);
      if (!gltf) continue;
      const isClimberRig = spec.model.includes('npc-climber-rigged');
      const isHikerRig = spec.model.includes('npc-hiker-rigged');
      const p = resolveOnRoute(spec, { useRenderGround: false });
      const regionalTint = spec.tintHex || stylePalette[i % stylePalette.length];

      if (isClimberRig || isHikerRig) {
        let mat = null;
        if (isClimberRig && climberTex) {
          mat = createClimberNpcMaterial(T, climberTex, {
            sky,
            suitHex: regionalTint,
            cacheTag: `mf-cl-${i}`,
          });
        } else {
          const srcMat = firstMeshMaterialOf(gltf);
          if (srcMat) {
            mat = createHikerNpcMaterial(T, srcMat, {
              sky,
              jacketHex: regionalTint,
              cacheTag: `mf-hk-${i}`,
            });
          }
        }
        if (mat) disposables.push(mat);

        const inst = createRiggedNpcInstance(T, gltf, {
          targetHeight: spec.heightM || 1.72,
          material: mat || null,
          pose: spec.walkSpanM ? 'walk' : (spec.pose || 'idle'),
          phaseOffset: i * 0.43,
        });
        if (!inst) continue;
        inst.root.position.set(p.x, p.y, p.z);
        inst.root.rotation.y = p.yaw;
        const skinnedMeshes = [];
        inst.root.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = false;
            skinnedMeshes.push(o);
          }
        });
        inst.root.visible = false;
        root.add(inst.root);
        const rec = { inst, moving: Boolean(spec.walkSpanM > 0), root: inst.root, meshes: skinnedMeshes, x: p.x, z: p.z };
        riggedInstances.push(rec);
        if (spec.walkSpanM > 0) {
          walkers.push({
            rec,
            root: inst.root,
            inst,
            baseStation: spec.stationM || 0,
            spanM: spec.walkSpanM,
            speedMps: spec.walkSpeedMps || 1.15,
            sideM: spec.sideM || 0,
            phase: i * 1.7,
          });
        }
      } else {
        let baked = staticNpcCache.get(spec.model);
        if (!baked) {
          try {
            baked = bakeNormalizedStaticMesh(T, gltf, { targetHeight: 1.72 });
            if (baked) {
              disposables.push(baked.geometry, baked.material);
              applyNpcAerialFog(baked.material, sky, 'mf-lw-shared-v12');
              staticNpcCache.set(spec.model, baked);
            }
          } catch (err) {
            console.warn(`[LivingWorld] bake static NPC failed (${spec.model}):`, err?.message || err);
            continue;
          }
        }
        if (!baked) continue;
        const mat = spec.tintHex ? baked.material.clone() : baked.material;
        if (spec.tintHex) {
          mat.color.lerp(new T.Color(spec.tintHex), 0.22);
          applyNpcAerialFog(mat, sky, 'mf-lw-shared-v12');
          disposables.push(mat);
        }
        const mesh = new T.Mesh(baked.geometry, mat);
        const hScale = (spec.heightM || 1.72) / 1.72;
        mesh.scale.setScalar(hScale);
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        mesh.position.set(p.x, p.y, p.z);
        mesh.rotation.y = p.yaw + (spec.rotY || 0);
        mesh.visible = false;
        root.add(mesh);
        staticNpcs.push({ mesh, x: p.x, z: p.z });
      }
    }
  }

  mountPbrEntities().catch((e) => console.warn('[LivingWorld] async mount warning:', e));

  let clock = 0;

  function update(dt, { playerPos = null, nightFactor = 0 } = {}) {
    const step = clamp(dt || 0, 0, 0.1);
    clock += step;

    for (let i = 0; i < quadrupedGaitUniforms.length; i++) {
      quadrupedGaitUniforms[i].value = clock;
    }

    const px = playerPos ? playerPos[0] : 0;
    const pz = playerPos ? playerPos[2] : 0;

    // Distance-cull & patrol rigged NPCs (dramatically reduces per-frame triangles during Ski & upper Acts!)
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      const wave = Math.sin(clock * (w.speedMps / Math.max(4, w.spanM)) + w.phase);
      const dir = Math.cos(clock * (w.speedMps / Math.max(4, w.spanM)) + w.phase) >= 0 ? 1 : -1;
      const st = w.baseStation + wave * w.spanM;
      const pt = survey.routeAt(st);
      const rx = -pt.tangent[2];
      const rz = pt.tangent[0];
      const x = pt.x + rx * w.sideM;
      const z = pt.z + rz * w.sideM;
      const y = survey.sample(x, z);
      w.root.position.set(x, Number.isFinite(y) ? y : pt.y, z);
      w.root.rotation.y = dir > 0 ? pt.yaw : pt.yaw + Math.PI;
      w.rec.x = x;
      w.rec.z = z;
    }

    for (let i = 0; i < riggedInstances.length; i++) {
      const r = riggedInstances[i];
      const d = playerPos ? Math.hypot(r.x - px, r.z - pz) : 0;
      const vis = d <= 185;
      r.root.visible = vis;
      if (vis) {
        r.inst.update(step, clock, r.moving);
        const wantShadow = d <= 34;
        for (let m = 0; m < r.meshes.length; m++) r.meshes[m].castShadow = wantShadow;
      }
    }

    for (let i = 0; i < staticNpcs.length; i++) {
      const s = staticNpcs[i];
      const d = playerPos ? Math.hypot(s.x - px, s.z - pz) : 0;
      s.mesh.visible = d <= 185;
      s.mesh.castShadow = d <= 34;
    }

    // Reactive slope-aligned wildlife with distance & shadow culling
    for (let i = 0; i < reactiveAnimals.length; i++) {
      const a = reactiveAnimals[i];
      const dx = px - a.baseX;
      const dz = pz - a.baseZ;
      const d = playerPos ? Math.hypot(dx, dz) : 0;
      const vis = d <= 220;
      a.mesh.visible = vis;
      a.mesh.castShadow = d <= 34;
      if (!vis) continue;

      let targetYaw = a.baseYaw + Math.sin(clock * 0.45 + a.phase) * 0.14;
      if (playerPos && d < a.alertRadiusM) {
        targetYaw = Math.atan2(dx, dz);
        if (!a.cueFired && a.cueText && onAmbientCue) {
          a.cueFired = true;
          onAmbientCue(a.cueText);
        }
      }
      const diff = ((targetYaw - a.curYaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      a.curYaw += diff * Math.min(1, step * 2.8);
      tmpYawQ.setFromAxisAngle(UP, a.curYaw);
      a.mesh.quaternion.copy(a.tiltQ).multiply(tmpYawQ);
    }

    // Soaring mountain hawks circling sunlit thermals & viewpoints
    for (let i = 0; i < soaringBirds.length; i++) {
      const b = soaringBirds[i];
      const d = playerPos ? Math.hypot(b.cx - px, b.cz - pz) : 0;
      const vis = d <= 420;
      b.mesh.visible = vis;
      if (!vis) continue;
      const ang = clock * b.speed + b.phase;
      const x = b.cx + Math.cos(ang) * b.radiusM;
      const z = b.cz + Math.sin(ang) * b.radiusM;
      const y = b.altM + Math.sin(ang * 2.0) * 4.5;
      b.mesh.position.set(x, y, z);
      b.mesh.rotation.y = -ang;
      b.mesh.rotation.z = 0.22;
    }

    if (playerPos) {
      for (let i = 0; i < actScreeGroups.length; i++) {
        const scg = actScreeGroups[i];
        scg.group.visible = Math.hypot(scg.x - px, scg.z - pz) <= scg.maxDist;
      }
    }

    customLandmarks?.update?.(step, { clock, playerPos, nightFactor });
  }

  return {
    root,
    obstacleAt,
    isInsideBox,
    rayHitsBuilding,
    update,
    dispose() {
      destroyed = true;
      customLandmarks?.dispose?.();
      scene.remove(root);
      for (const d of disposables) d.dispose?.();
    },
  };
}
