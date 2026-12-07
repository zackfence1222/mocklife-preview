/**
 * PM Locked Decision #4 & Polish Round 2 #3: Spatial Discovery Points & Luminous Mini Star-Ring.
 * - Reads `scene-v2.json` `discoveryPoints` (`3-5` items `{ id, title, storyHint, position: [x,y,z], radiusM?, nearRadiusM?, dwellMs?, yawRad?, pitchRad? }`).
 * - Defaults `radiusM = 5`, `nearRadiusM = Math.max(radiusM, 5)`, `dwellMs = 2000` (2.0s dwell).
 * - Renders strictly as a delicate, restrained luminous mini star-ring in air (`#e5b776` / `#f5f1e8`,
 *   NO coarse light pillars or big yellow blocks).
 * - Emits `onDiscoveryNear(point)` within `5m` for 1-line story whisper.
 * - Collects on >= 2.0s dwell inside `radiusM` OR shutter `collectActiveDiscovery()`, emitting
 *   `onDiscoveryCollected({ point, collectedIds, total, allCollected })`, `onDiscoveryProgress`,
 *   and `onDiscoveryComplete` + `'mocklife:discovery-complete'`.
 */
import * as THREE from 'three';

function normalizePoints(rawPoints, defaultDwellMs = 2000) {
  if (!Array.isArray(rawPoints)) return [];
  const out = [];
  const seen = new Set();
  for (const pt of rawPoints) {
    if (!pt || typeof pt !== 'object' || !pt.id || seen.has(pt.id)) continue;
    const pos = Array.isArray(pt.position) && pt.position.length === 3 && pt.position.every(Number.isFinite)
      ? [Number(pt.position[0]), Number(pt.position[1]), Number(pt.position[2])]
      : null;
    if (!pos) continue;
    seen.add(pt.id);
    const radiusM = Number.isFinite(Number(pt.radiusM)) && Number(pt.radiusM) > 0 ? Number(pt.radiusM) : 5.0;
    const nearRadiusM = Number.isFinite(Number(pt.nearRadiusM)) && Number(pt.nearRadiusM) > 0
      ? Number(pt.nearRadiusM)
      : Math.max(radiusM, 5.0);
    const dwellMs = Number.isFinite(Number(pt.dwellMs)) && Number(pt.dwellMs) >= 0
      ? Number(pt.dwellMs)
      : defaultDwellMs;
    out.push({
      id: String(pt.id),
      title: String(pt.title || pt.id),
      storyHint: String(pt.storyHint || ''),
      position: pos,
      radiusM,
      nearRadiusM,
      dwellMs,
      yawRad: Number.isFinite(Number(pt.yawRad)) ? Number(pt.yawRad) : null,
      pitchRad: Number.isFinite(Number(pt.pitchRad)) ? Number(pt.pitchRad) : null,
    });
  }
  return out;
}

export function createDiscoveryBeacons({
  scene = null,
  manifest = null,
  sceneId = '',
  placeId = '',
  experienceId = '',
  dwellMs = 2000,
  onDiscoveryNear = null,
  onDiscoveryCollected = null,
  onDiscoveryProgress = null,
  onDiscoveryComplete = null,
} = {}) {
  const defaultDwellMs = Number.isFinite(Number(dwellMs)) && Number(dwellMs) >= 0 ? Number(dwellMs) : 2000;
  const points = normalizePoints(manifest?.discoveryPoints, defaultDwellMs);
  const discoveredSet = new Set();
  const discoveredOrder = [];
  const dwellStartByPoint = new Map();
  const nearActiveSet = new Set();
  let lastPlayerPos = null;
  let activeNearPoint = null;
  let latestPoint = null;
  let completedFired = false;

  const group = scene ? new THREE.Group() : null;
  if (group) {
    group.name = 'real-scene-discovery-beacons';
    scene.add(group);
  }

  const visuals = new Map();
  if (group && points.length) {
    // Delicate luminous mini star-ring floating gently in air (zero coarse light pillars)
    const outerGeo = new THREE.RingGeometry(0.18, 0.196, 48);
    const innerGeo = new THREE.RingGeometry(0.088, 0.10, 36);
    const starCrossGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.075, 0, 0),
      new THREE.Vector3(0.075, 0, 0),
      new THREE.Vector3(0, -0.075, 0),
      new THREE.Vector3(0, 0.075, 0),
    ]);

    for (const pt of points) {
      const anchor = new THREE.Group();
      const baseY = pt.position[1] + 1.15;
      anchor.position.set(pt.position[0], baseY, pt.position[2]);
      anchor.userData.discoveryPoint = pt;

      const outerMat = new THREE.MeshBasicMaterial({
        color: '#e5b776',
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const innerMat = new THREE.MeshBasicMaterial({
        color: '#f5f1e8',
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const starMat = new THREE.LineBasicMaterial({
        color: '#f5f1e8',
        transparent: true,
        opacity: 0.74,
        depthWrite: false,
      });

      const outerRing = new THREE.Mesh(outerGeo, outerMat);
      outerRing.rotation.x = Math.PI * 0.18;
      outerRing.userData.discoveryPoint = pt;
      const innerRing = new THREE.Mesh(innerGeo, innerMat);
      innerRing.rotation.x = -Math.PI * 0.12;
      innerRing.userData.discoveryPoint = pt;
      const starCross = new THREE.LineSegments(starCrossGeo, starMat);
      starCross.userData.discoveryPoint = pt;

      anchor.add(outerRing, innerRing, starCross);
      group.add(anchor);

      visuals.set(pt.id, { anchor, baseY, outerMat, innerMat, starMat });
    }
  }

  function getDiscoveryProgress() {
    return {
      sceneId: sceneId || manifest?.sceneId || '',
      discoveredIds: [...discoveredOrder],
      collectedIds: [...discoveredOrder],
      total: points.length,
      latestPoint,
      activeNearPoint,
      completed: points.length > 0 && discoveredOrder.length >= points.length,
      points: points.map((p) => ({ ...p, discovered: discoveredSet.has(p.id) })),
    };
  }

  function emitComplete() {
    if (completedFired || points.length === 0) return;
    completedFired = true;
    const detail = {
      sceneId: sceneId || manifest?.sceneId || '',
      placeId: placeId || manifest?.placeId || '',
      experienceId: experienceId || manifest?.experienceId || '',
      discoveredIds: [...discoveredOrder],
      collectedIds: [...discoveredOrder],
      total: points.length,
    };
    onDiscoveryComplete?.(detail);
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('mocklife:discovery-complete', { detail }));
    }
  }

  function collectPoint(pt) {
    if (!pt || discoveredSet.has(pt.id)) return false;
    discoveredSet.add(pt.id);
    discoveredOrder.push(pt.id);
    dwellStartByPoint.delete(pt.id);
    latestPoint = pt;
    const allCollected = discoveredOrder.length >= points.length;

    const vis = visuals.get(pt.id);
    if (vis) {
      vis.outerMat.opacity = 0.22;
      vis.innerMat.opacity = 0.28;
      vis.starMat.opacity = 0.24;
    }

    onDiscoveryCollected?.({
      point: pt,
      collectedIds: [...discoveredOrder],
      total: points.length,
      allCollected,
    });

    onDiscoveryProgress?.({
      discoveredIds: [...discoveredOrder],
      total: points.length,
      latestPoint: pt,
    });

    if (allCollected) {
      emitComplete();
    }
    return true;
  }

  function collectActiveDiscovery(playerPositionOverride = null) {
    const pos = playerPositionOverride || lastPlayerPos;
    if (!points.length) {
      return { collected: false, point: null, collectedIds: [...discoveredOrder], total: 0, allCollected: false };
    }

    let target = null;
    if (pos) {
      const px = Array.isArray(pos) ? pos[0] : pos.x;
      const py = Array.isArray(pos) ? pos[1] : pos.y;
      const pz = Array.isArray(pos) ? pos[2] : pos.z;
      let bestDist = Infinity;
      for (const pt of points) {
        if (discoveredSet.has(pt.id)) continue;
        const dist = Math.hypot(px - pt.position[0], py - pt.position[1], pz - pt.position[2]);
        if (dist <= pt.nearRadiusM && dist < bestDist) {
          bestDist = dist;
          target = pt;
        }
      }
    } else if (activeNearPoint && !discoveredSet.has(activeNearPoint.id)) {
      target = activeNearPoint;
    }

    if (!target) {
      return {
        collected: false,
        point: null,
        collectedIds: [...discoveredOrder],
        total: points.length,
        allCollected: discoveredOrder.length >= points.length,
      };
    }

    collectPoint(target);
    return {
      collected: true,
      point: target,
      collectedIds: [...discoveredOrder],
      total: points.length,
      allCollected: discoveredOrder.length >= points.length,
    };
  }

  function update(playerPosition, timeSeconds = 0) {
    if (!points.length || !playerPosition) return null;
    const px = Array.isArray(playerPosition) ? playerPosition[0] : playerPosition.x;
    const py = Array.isArray(playerPosition) ? playerPosition[1] : playerPosition.y;
    const pz = Array.isArray(playerPosition) ? playerPosition[2] : playerPosition.z;
    lastPlayerPos = [px, py, pz];

    let newlyDiscovered = null;
    let nearestCandidate = null;
    let nearestDist = Infinity;

    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      const vis = visuals.get(pt.id);
      if (vis) {
        const discovered = discoveredSet.has(pt.id);
        const pulse = 0.52 + 0.24 * Math.sin(timeSeconds * 1.8 + i * 1.3);
        vis.anchor.position.y = vis.baseY + Math.sin(timeSeconds * 1.4 + i) * 0.04;
        vis.anchor.rotation.y = timeSeconds * 0.45 + i;
        vis.outerMat.opacity = discovered ? 0.20 : pulse;
        vis.innerMat.opacity = discovered ? 0.26 : Math.min(0.88, pulse + 0.16);
        vis.starMat.opacity = discovered ? 0.22 : Math.min(0.84, pulse + 0.12);
      }

      if (discoveredSet.has(pt.id)) continue;

      const dist = Math.hypot(px - pt.position[0], py - pt.position[1], pz - pt.position[2]);

      if (dist <= pt.nearRadiusM) {
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestCandidate = pt;
        }
        if (!nearActiveSet.has(pt.id)) {
          nearActiveSet.add(pt.id);
          onDiscoveryNear?.({ ...pt, point: pt, distanceM: dist });
        }
      } else if (dist > pt.nearRadiusM + 0.5) {
        nearActiveSet.delete(pt.id);
      }

      if (dist <= pt.radiusM) {
        const dwellSec = pt.dwellMs / 1000;
        if (dwellSec <= 0) {
          if (collectPoint(pt)) newlyDiscovered = pt;
        } else {
          if (!dwellStartByPoint.has(pt.id)) {
            dwellStartByPoint.set(pt.id, timeSeconds);
          } else if (timeSeconds - dwellStartByPoint.get(pt.id) >= dwellSec) {
            if (collectPoint(pt)) newlyDiscovered = pt;
          }
        }
      } else {
        dwellStartByPoint.delete(pt.id);
      }
    }

    activeNearPoint = nearestCandidate;
    return newlyDiscovered;
  }

  function checkProximity(playerPosition) {
    if (!points.length || !playerPosition) return null;
    const px = Array.isArray(playerPosition) ? playerPosition[0] : playerPosition.x;
    const py = Array.isArray(playerPosition) ? playerPosition[1] : playerPosition.y;
    const pz = Array.isArray(playerPosition) ? playerPosition[2] : playerPosition.z;
    lastPlayerPos = [px, py, pz];
    for (const pt of points) {
      if (discoveredSet.has(pt.id)) continue;
      const dist = Math.hypot(px - pt.position[0], py - pt.position[1], pz - pt.position[2]);
      if (dist <= pt.nearRadiusM && !nearActiveSet.has(pt.id)) {
        nearActiveSet.add(pt.id);
        onDiscoveryNear?.({ ...pt, point: pt, distanceM: dist });
      }
      if (dist <= pt.radiusM) {
        collectPoint(pt);
        return pt;
      }
    }
    return null;
  }

  return {
    points,
    group,
    update,
    checkProximity,
    collectActiveDiscovery,
    getNearDiscoveryPoint: () => activeNearPoint,
    getDiscoveryProgress,
    dispose() {
      if (group) {
        scene?.remove?.(group);
        const disposedGeos = new Set();
        group.traverse((obj) => {
          if (obj.geometry && !disposedGeos.has(obj.geometry)) {
            disposedGeos.add(obj.geometry);
            obj.geometry.dispose?.();
          }
          if (obj.material) obj.material.dispose?.();
        });
      }
      visuals.clear();
      dwellStartByPoint.clear();
      nearActiveSet.clear();
    },
  };
}
