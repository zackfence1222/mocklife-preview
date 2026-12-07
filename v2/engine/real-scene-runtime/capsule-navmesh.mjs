/**
 * Multi-level 3D spatial-hashed Polygon/BVH Capsule Sweep Navmesh
 * (`radius = 0.25m`, `stepHeight = 0.24m`, `headClearance = 1.95m`).
 * Supports dual-deck bridges/viaducts (e.g. y=0m & y=+9m), stairs, open plazas,
 * wall slide, sightline clipping, and `clampPose`.
 */
import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import {
  DEFAULT_CAPSULE_RADIUS,
  DEFAULT_HEAD_CLEARANCE,
  DEFAULT_STEP_HEIGHT,
  capsuleSweep3D,
  createSpatialHashNavmesh,
} from './view-mode-policy.mjs';
import { resolveSceneAssetUrl } from './chunk-streamer.mjs';
import { disposeObjectSubtree } from './renderer-pool.mjs';

function extractTrianglesFromMesh(mesh, floors, walls, ceilings) {
  const geom = mesh.geometry;
  const posAttr = geom?.attributes?.position;
  if (!posAttr) return;

  mesh.updateMatrixWorld(true);
  const mat = mesh.matrixWorld;
  const index = geom.index;
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const edge1 = new THREE.Vector3();
  const edge2 = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const seenWallSegs = new Set();

  const pushWallSeg = (p1, p2, minY, maxY) => {
    const horizLen = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    if (horizLen <= 1e-4) return;
    const q = (n) => Math.round(n * 1000);
    const aKey = `${q(p1.x)},${q(p1.z)}`;
    const bKey = `${q(p2.x)},${q(p2.z)}`;
    const segKey = aKey <= bKey ? `${aKey}|${bKey}|${q(minY)}|${q(maxY)}` : `${bKey}|${aKey}|${q(minY)}|${q(maxY)}`;
    if (seenWallSegs.has(segKey)) return;
    seenWallSegs.add(segKey);
    walls.push({
      kind: 'seg',
      x1: p1.x,
      z1: p1.z,
      x2: p2.x,
      z2: p2.z,
      minY,
      maxY,
    });
  };

  const triCount = index ? Math.floor(index.count / 3) : Math.floor(posAttr.count / 3);
  for (let t = 0; t < triCount; t++) {
    const i0 = index ? index.getX(t * 3) : t * 3;
    const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    vA.fromBufferAttribute(posAttr, i0).applyMatrix4(mat);
    vB.fromBufferAttribute(posAttr, i1).applyMatrix4(mat);
    vC.fromBufferAttribute(posAttr, i2).applyMatrix4(mat);

    edge1.subVectors(vB, vA);
    edge2.subVectors(vC, vA);
    normal.crossVectors(edge1, edge2);
    if (normal.lengthSq() <= 1e-12) continue;
    normal.normalize();

    if (normal.y >= 0.65) {
      floors.push({ a: [vA.x, vA.y, vA.z], b: [vB.x, vB.y, vB.z], c: [vC.x, vC.y, vC.z] });
    } else if (normal.y <= -0.5) {
      ceilings.push({ a: [vA.x, vA.y, vA.z], b: [vB.x, vB.y, vB.z], c: [vC.x, vC.y, vC.z] });
    } else {
      const minY = Math.min(vA.y, vB.y, vC.y);
      const maxY = Math.max(vA.y, vB.y, vC.y);
      // Emit exact 2D wall segments along triangle horizontal span edges (never giant XZ AABBs)
      pushWallSeg(vA, vB, minY, maxY);
      pushWallSeg(vB, vC, minY, maxY);
      pushWallSeg(vC, vA, minY, maxY);
    }
  }
}

export function createCapsuleNavmesh({ manifest, manifestUrl = './scene-v2.json', loaders } = {}) {
  const navCfg = manifest?.navmesh || {};
  const capsuleRadius = Number(navCfg.capsuleRadius ?? DEFAULT_CAPSULE_RADIUS);
  const stepHeight = Number(navCfg.stepHeight ?? DEFAULT_STEP_HEIGHT);
  const headClearance = Number(navCfg.headClearance ?? DEFAULT_HEAD_CLEARANCE);

  const colliderMeshes = [];
  const colliderMeshSet = new Set();
  const accumulatedFloors = [...(navCfg.floors || [])];
  const accumulatedWalls = [...(navCfg.walls || [])];
  const accumulatedCeilings = [...(navCfg.ceilings || [])];

  let spatialIndex = createSpatialHashNavmesh({
    floors: accumulatedFloors,
    walls: accumulatedWalls,
    ceilings: accumulatedCeilings,
  });
  const navRoots = [];
  const raycaster = new THREE.Raycaster();
  raycaster.firstHitOnly = true;

  function rebuildFromMeshes(root, extraFloors = [], extraWalls = [], extraCeilings = []) {
    if (Array.isArray(extraFloors) && extraFloors.length) accumulatedFloors.push(...extraFloors);
    if (Array.isArray(extraWalls) && extraWalls.length) accumulatedWalls.push(...extraWalls);
    if (Array.isArray(extraCeilings) && extraCeilings.length) accumulatedCeilings.push(...extraCeilings);

    root?.traverse?.((obj) => {
      if (!obj.isMesh || !obj.geometry || colliderMeshSet.has(obj)) return;
      if (!obj.geometry.boundsTree) {
        obj.geometry.boundsTree = new MeshBVH(obj.geometry, { maxLeafSize: 12, indirect: true });
      }
      obj.raycast = acceleratedRaycast;
      colliderMeshSet.add(obj);
      colliderMeshes.push(obj);
      extractTrianglesFromMesh(obj, accumulatedFloors, accumulatedWalls, accumulatedCeilings);
    });

    spatialIndex = createSpatialHashNavmesh({
      floors: accumulatedFloors,
      walls: accumulatedWalls,
      ceilings: accumulatedCeilings,
    });
  }

  async function init({ signal } = {}) {
    if (!navCfg.url || !loaders) return;
    const url = resolveSceneAssetUrl(manifestUrl, navCfg.url);
    if (url.endsWith('.json')) {
      const data = await loaders.fetchJson(url, { signal }).catch(() => null);
      if (data) {
        if (Array.isArray(data.floors)) accumulatedFloors.push(...data.floors);
        if (Array.isArray(data.walls)) accumulatedWalls.push(...data.walls);
        if (Array.isArray(data.ceilings)) accumulatedCeilings.push(...data.ceilings);
        spatialIndex = createSpatialHashNavmesh({
          floors: accumulatedFloors,
          walls: accumulatedWalls,
          ceilings: accumulatedCeilings,
        });
      }
      return;
    }

    const gltf = await loaders.loadGLB(url, { signal }).catch(() => null);
    if (gltf?.scene) {
      navRoots.push(gltf.scene);
      rebuildFromMeshes(gltf.scene);
    }
  }

  function sweep(position, delta) {
    return capsuleSweep3D({
      navmesh: spatialIndex,
      position,
      delta,
      capsuleRadius,
      stepHeight,
      headClearance,
    });
  }

  function clampPose(pose) {
    const rawPos = pose?.position || [0, 0, 0];
    const clamped = spatialIndex.clampPosition(rawPos, {
      capsuleRadius,
      stepHeight,
      headClearance,
    });
    return { ...pose, position: clamped };
  }

  function clipSightline(originVec, targetVec, minDistance = 0.35) {
    if (!colliderMeshes.length) return targetVec.clone();
    const dir = targetVec.clone().sub(originVec);
    const maxDist = dir.length();
    if (maxDist <= minDistance) return targetVec.clone();
    dir.normalize();
    raycaster.set(originVec, dir);
    raycaster.far = maxDist;
    const hits = raycaster.intersectObjects(colliderMeshes, false);
    if (hits.length > 0 && hits[0].distance < maxDist) {
      const safeDist = Math.max(minDistance, hits[0].distance - 0.18);
      return originVec.clone().addScaledVector(dir, safeDist);
    }
    return targetVec.clone();
  }

  return {
    capsuleRadius,
    stepHeight,
    headClearance,
    init,
    registerCollisionRoot: rebuildFromMeshes,
    sweep,
    clampPose,
    clipSightline,
    sampleFloorY(x, z, refY) {
      return spatialIndex.sampleFloorY(x, z, refY, stepHeight);
    },
    getStats() {
      return {
        floorCount: accumulatedFloors.length,
        wallCount: accumulatedWalls.length,
        ceilingCount: accumulatedCeilings.length,
        colliderMeshCount: colliderMeshes.length,
      };
    },
    dispose() {
      colliderMeshes.length = 0;
      colliderMeshSet.clear();
      while (navRoots.length) {
        disposeObjectSubtree(navRoots.pop());
      }
    },
  };
}
