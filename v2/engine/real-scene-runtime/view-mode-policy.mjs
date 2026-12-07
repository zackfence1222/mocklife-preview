/**
 * Pure Node-testable policy & math helpers shared by `real-scene-runtime` and `tests/real-scene-runtime.test.mjs`.
 * Zero browser, DOM, or `'three'` imports.
 */

import {
  ALL_MOUNTAIN_PLACE_IDS,
  ALL_MOUNTAIN_EXPERIENCE_IDS,
} from '../../registries/mountain-expeditions-registry.mjs';

export const DEFAULT_CAPSULE_RADIUS = 0.25;
export const DEFAULT_STEP_HEIGHT = 0.24;
export const DEFAULT_HEAD_CLEARANCE = 1.95;
export const DESKTOP_MEMORY_BUDGET_BYTES = 380 * 1024 * 1024;
export const MOBILE_MEMORY_BUDGET_BYTES = 220 * 1024 * 1024;

const EXPEDITION_OR_DIVE_IDS = new Set([
  'everest',
  'everest-3d',
  'everest-stages',
  'everest-south-col',
  ...ALL_MOUNTAIN_PLACE_IDS,
  ...ALL_MOUNTAIN_EXPERIENCE_IDS,
  'soneva-jani',
  'soneva-jani-water-villa',
  'tabuhan-dive',
]);

export function resolveDefaultViewMode({ manifest = null, place = null, experience = null, override = null } = {}) {
  if (override === 'first' || override === 'third') return override;
  if (manifest?.defaultViewMode === 'first' || manifest?.defaultViewMode === 'third') {
    return manifest.defaultViewMode;
  }
  const driver = String(experience?.driver || '');
  const wardrobeKind = String(experience?.wardrobeKind || place?.wardrobeKind || '');
  const category = String(manifest?.category || place?.category || '');
  const ids = [experience?.id, place?.id, manifest?.sceneId, manifest?.placeId, manifest?.experienceId]
    .filter(Boolean)
    .map(String);

  if (
    driver === 'everest-3d' ||
    driver === 'everest-traverse' ||
    driver === 'mountain-expedition' ||
    driver === 'tabuhan-dive' ||
    wardrobeKind === 'alpine' ||
    wardrobeKind === 'dive' ||
    category === 'expedition' ||
    category === 'diving' ||
    ids.some((id) => EXPEDITION_OR_DIVE_IDS.has(id))
  ) {
    return 'third';
  }
  return 'first';
}

/**
 * LOD / Chunk Hysteresis (`d_enter = 0.85 * d_exit` default per Probe 08).
 * Prevents thrashing when camera hovers near chunk load boundary.
 */
export function computeHysteresisState({ distanceM, wasVisible = false, enterDistM, exitDistM }) {
  const exit = Number.isFinite(exitDistM) && exitDistM > 0 ? exitDistM : 120;
  const enter = Number.isFinite(enterDistM) && enterDistM > 0 ? Math.min(enterDistM, exit) : 0.85 * exit;
  if (wasVisible) {
    return distanceM <= exit;
  }
  return distanceM <= enter;
}

export function distanceToAABB(point, bounds) {
  if (!bounds) return 0;
  const px = Array.isArray(point) ? point[0] : point.x;
  const py = Array.isArray(point) ? point[1] : point.y;
  const pz = Array.isArray(point) ? point[2] : point.z;

  const min = bounds.min || [bounds.minX ?? -Infinity, bounds.minY ?? -Infinity, bounds.minZ ?? -Infinity];
  const max = bounds.max || [bounds.maxX ?? Infinity, bounds.maxY ?? Infinity, bounds.maxZ ?? Infinity];

  const dx = Math.max(min[0] - px, 0, px - max[0]);
  const dy = Math.max(min[1] - py, 0, py - max[1]);
  const dz = Math.max(min[2] - pz, 0, pz - max[2]);
  return Math.hypot(dx, dy, dz);
}

/**
 * Pure LRU eviction planner enforcing desktop (380 MB) / mobile (220 MB) residency caps.
 * Never evicts `protectIds` (e.g. `base_navigable`), prefers evicting off-frustum chunks first.
 */
export function selectLruEvictions({ chunks = [], budgetBytes = DESKTOP_MEMORY_BUDGET_BYTES, protectIds = new Set() }) {
  let totalBytes = 0;
  const evictable = [];

  for (const ch of chunks) {
    const bytes = Math.max(0, Number(ch.bytes || 0));
    totalBytes += bytes;
    if (!protectIds.has(ch.id) && !ch.isBase) {
      evictable.push(ch);
    }
  }

  if (totalBytes <= budgetBytes) {
    return { evictedIds: [], remainingBytes: totalBytes };
  }

  // Sort order under budget pressure:
  // 1) Off-frustum chunks first (`inFrustum: false` before `true`)
  // 2) Non-entry chunks before `isEntryBlock` chunks (protect Entry Block ahead of distant chunks)
  // 3) For `inFrustum` chunks: farthest `lastDistM` first (descending), tie-breaking by oldest `lastUsedAt`
  // 4) For off-frustum chunks: oldest `lastUsedAt` first (ascending), tie-breaking by farthest `lastDistM`
  evictable.sort((a, b) => {
    const af = a.inFrustum ? 1 : 0;
    const bf = b.inFrustum ? 1 : 0;
    if (af !== bf) return af - bf;

    const ae = a.isEntryBlock ? 1 : 0;
    const be = b.isEntryBlock ? 1 : 0;
    if (ae !== be) return ae - be;

    const ad = Number.isFinite(a.lastDistM) ? a.lastDistM : 0;
    const bd = Number.isFinite(b.lastDistM) ? b.lastDistM : 0;
    if (af === 1 && bd !== ad) return bd - ad;

    const usedDiff = (a.lastUsedAt ?? 0) - (b.lastUsedAt ?? 0);
    if (usedDiff !== 0) return usedDiff;
    return bd - ad;
  });

  const evictedIds = [];
  for (const ch of evictable) {
    if (totalBytes <= budgetBytes) break;
    const bytes = Math.max(0, Number(ch.bytes || 0));
    totalBytes -= bytes;
    evictedIds.push(ch.id);
  }

  return { evictedIds, remainingBytes: Math.max(0, totalBytes) };
}

function pointInTriangleXZ(px, pz, a, b, c) {
  const v0x = c[0] - a[0];
  const v0z = c[2] - a[2];
  const v1x = b[0] - a[0];
  const v1z = b[2] - a[2];
  const v2x = px - a[0];
  const v2z = pz - a[2];

  const dot00 = v0x * v0x + v0z * v0z;
  const dot01 = v0x * v1x + v0z * v1z;
  const dot02 = v0x * v2x + v0z * v2z;
  const dot11 = v1x * v1x + v1z * v1z;
  const dot12 = v1x * v2x + v1z * v2z;

  const denom = dot00 * dot11 - dot01 * dot01;
  if (Math.abs(denom) < 1e-10) return null;
  const inv = 1 / denom;
  const u = (dot11 * dot02 - dot01 * dot12) * inv;
  const v = (dot00 * dot12 - dot01 * dot02) * inv;
  const w = 1 - u - v;
  const eps = -1e-4;
  if (u >= eps && v >= eps && w >= eps) {
    return w * a[1] + v * b[1] + u * c[1];
  }
  return null;
}

function closestPointOnSegmentXZ(px, pz, x1, z1, x2, z2) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-10) return { x: x1, z: z1, distSq: (px - x1) ** 2 + (pz - z1) ** 2 };
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / lenSq));
  const cx = x1 + t * dx;
  const cz = z1 + t * dz;
  return { x: cx, z: cz, distSq: (px - cx) ** 2 + (pz - cz) ** 2 };
}

function segmentsIntersectXZ(ax, az, bx, bz, cx, cz, dx, dz) {
  const ccw = (p1x, p1z, p2x, p2z, p3x, p3z) => (p3z - p1z) * (p2x - p1x) - (p2z - p1z) * (p3x - p1x);
  const d1 = ccw(ax, az, bx, bz, cx, cz);
  const d2 = ccw(ax, az, bx, bz, dx, dz);
  const d3 = ccw(cx, cz, dx, dz, ax, az);
  const d4 = ccw(cx, cz, dx, dz, bx, bz);
  if (((d1 > 1e-8 && d2 < -1e-8) || (d1 < -1e-8 && d2 > 1e-8)) &&
      ((d3 > 1e-8 && d4 < -1e-8) || (d3 < -1e-8 && d4 > 1e-8))) {
    return true;
  }
  return false;
}

/**
 * Multi-level 3D spatial-hashed navmesh index supporting stacked decks (e.g. y=0m & y=+9m),
 * walkable polygons/triangles, slabs, ceiling undersides, and wall AABBs/segments.
 */
export function createSpatialHashNavmesh({
  floors = [],
  walls = [],
  ceilings = [],
  cellSize = 2.5,
  bandHeight = 2.5,
} = {}) {
  const floorCells = new Map();
  const wallCells = new Map();
  const ceilingCells = new Map();

  function key(ix, iy, iz) {
    return `${ix}|${iy}|${iz}`;
  }

  function insertIntoMap(map, minX, minY, minZ, maxX, maxY, maxZ, item) {
    const ix0 = Math.floor(minX / cellSize);
    const ix1 = Math.floor(maxX / cellSize);
    const iy0 = Math.floor(minY / bandHeight);
    const iy1 = Math.floor(maxY / bandHeight);
    const iz0 = Math.floor(minZ / cellSize);
    const iz1 = Math.floor(maxZ / cellSize);
    for (let ix = ix0; ix <= ix1; ix++) {
      for (let iy = iy0; iy <= iy1; iy++) {
        for (let iz = iz0; iz <= iz1; iz++) {
          const k = key(ix, iy, iz);
          let bucket = map.get(k);
          if (!bucket) {
            bucket = [];
            map.set(k, bucket);
          }
          bucket.push(item);
        }
      }
    }
  }

  const allFloors = [];
  for (const f of floors) {
    if (f.a && f.b && f.c) {
      const minX = Math.min(f.a[0], f.b[0], f.c[0]);
      const maxX = Math.max(f.a[0], f.b[0], f.c[0]);
      const minY = Math.min(f.a[1], f.b[1], f.c[1]);
      const maxY = Math.max(f.a[1], f.b[1], f.c[1]);
      const minZ = Math.min(f.a[2], f.b[2], f.c[2]);
      const maxZ = Math.max(f.a[2], f.b[2], f.c[2]);
      const entry = { kind: 'tri', a: f.a, b: f.b, c: f.c, minX, maxX, minY, maxY, minZ, maxZ };
      allFloors.push(entry);
      insertIntoMap(floorCells, minX, minY, minZ, maxX, maxY, maxZ, entry);
    } else if (Number.isFinite(f.minX) && Number.isFinite(f.maxX) && Number.isFinite(f.minZ) && Number.isFinite(f.maxZ)) {
      const y = Number(f.y ?? 0);
      const minY = Number.isFinite(f.minY) ? f.minY : y;
      const maxY = Number.isFinite(f.maxY) ? f.maxY : y;
      const entry = { kind: 'slab', minX: f.minX, maxX: f.maxX, minZ: f.minZ, maxZ: f.maxZ, y, minY, maxY };
      allFloors.push(entry);
      insertIntoMap(floorCells, f.minX, minY, f.minZ, f.maxX, maxY, f.maxZ, entry);
    }
  }

  for (const w of walls) {
    if (Number.isFinite(w.x1) && Number.isFinite(w.z1) && Number.isFinite(w.x2) && Number.isFinite(w.z2)) {
      const minX = Math.min(w.x1, w.x2);
      const maxX = Math.max(w.x1, w.x2);
      const minZ = Math.min(w.z1, w.z2);
      const maxZ = Math.max(w.z1, w.z2);
      const minY = Number.isFinite(w.minY) ? w.minY : -1000;
      const maxY = Number.isFinite(w.maxY) ? w.maxY : 1000;
      const entry = { kind: 'seg', x1: w.x1, z1: w.z1, x2: w.x2, z2: w.z2, minY, maxY, thickness: w.thickness ?? 0 };
      insertIntoMap(wallCells, minX - 0.5, minY, minZ - 0.5, maxX + 0.5, maxY, maxZ + 0.5, entry);
    } else if (Number.isFinite(w.minX) && Number.isFinite(w.maxX) && Number.isFinite(w.minZ) && Number.isFinite(w.maxZ)) {
      const minY = Number.isFinite(w.minY) ? w.minY : -1000;
      const maxY = Number.isFinite(w.maxY) ? w.maxY : 1000;
      const entry = { kind: 'box', minX: w.minX, maxX: w.maxX, minY, maxY, minZ: w.minZ, maxZ: w.maxZ };
      insertIntoMap(wallCells, w.minX - 0.5, minY, w.minZ - 0.5, w.maxX + 0.5, maxY, w.maxZ + 0.5, entry);
    }
  }

  for (const c of ceilings) {
    if (c.a && c.b && c.c) {
      const minX = Math.min(c.a[0], c.b[0], c.c[0]);
      const maxX = Math.max(c.a[0], c.b[0], c.c[0]);
      const minY = Math.min(c.a[1], c.b[1], c.c[1]);
      const maxY = Math.max(c.a[1], c.b[1], c.c[1]);
      const minZ = Math.min(c.a[2], c.b[2], c.c[2]);
      const maxZ = Math.max(c.a[2], c.b[2], c.c[2]);
      const entry = { kind: 'tri', a: c.a, b: c.b, c: c.c };
      insertIntoMap(ceilingCells, minX, minY, minZ, maxX, maxY, maxZ, entry);
    } else if (Number.isFinite(c.minX) && Number.isFinite(c.maxX) && Number.isFinite(c.minZ) && Number.isFinite(c.maxZ)) {
      const y = Number(c.y ?? 2.5);
      const entry = { kind: 'slab', minX: c.minX, maxX: c.maxX, minZ: c.minZ, maxZ: c.maxZ, y };
      insertIntoMap(ceilingCells, c.minX, y - 0.1, c.minZ, c.maxX, y + 0.1, c.maxZ, entry);
    }
  }

  function queryMap(map, minX, minY, minZ, maxX, maxY, maxZ) {
    const out = new Set();
    const ix0 = Math.floor(minX / cellSize);
    const ix1 = Math.floor(maxX / cellSize);
    const iy0 = Math.floor(minY / bandHeight);
    const iy1 = Math.floor(maxY / bandHeight);
    const iz0 = Math.floor(minZ / cellSize);
    const iz1 = Math.floor(maxZ / cellSize);
    for (let ix = ix0; ix <= ix1; ix++) {
      for (let iy = iy0; iy <= iy1; iy++) {
        for (let iz = iz0; iz <= iz1; iz++) {
          const bucket = map.get(key(ix, iy, iz));
          if (!bucket) continue;
          for (const item of bucket) out.add(item);
        }
      }
    }
    return [...out];
  }

  function sampleFloorY(x, z, refY, stepHeight = DEFAULT_STEP_HEIGHT, maxStepDown = 0.65) {
    const candidates = queryMap(floorCells, x - 0.05, refY - maxStepDown - 0.5, z - 0.05, x + 0.05, refY + stepHeight + 0.5, z + 0.05);
    let bestY = null;
    let bestDiff = Infinity;
    for (const f of candidates) {
      let fy = null;
      if (f.kind === 'slab') {
        if (x >= f.minX - 1e-4 && x <= f.maxX + 1e-4 && z >= f.minZ - 1e-4 && z <= f.maxZ + 1e-4) {
          fy = f.y;
        }
      } else {
        fy = pointInTriangleXZ(x, z, f.a, f.b, f.c);
      }
      if (fy === null) continue;
      if (fy > refY + stepHeight + 1e-4 || fy < refY - maxStepDown - 1e-4) continue;
      const diff = Math.abs(fy - refY);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestY = fy;
      }
    }
    return bestY;
  }

  function hasHeadClearance(x, footY, z, radius = DEFAULT_CAPSULE_RADIUS, headClearance = DEFAULT_HEAD_CLEARANCE) {
    const minCheckY = footY + 0.25;
    const maxCheckY = footY + headClearance;
    const effR = Math.max(0, radius - 1e-4);
    const effRSq = effR * effR;
    const candidates = queryMap(
      ceilingCells,
      x - radius,
      minCheckY - 0.2,
      z - radius,
      x + radius,
      maxCheckY + 0.2,
      z + radius
    );
    for (const c of candidates) {
      if (c.kind === 'slab') {
        const cx = Math.max(c.minX, Math.min(x, c.maxX));
        const cz = Math.max(c.minZ, Math.min(z, c.maxZ));
        const distSq = (x - cx) * (x - cx) + (z - cz) * (z - cz);
        if (distSq < effRSq) {
          if (c.y > footY + 0.2 && c.y < footY + headClearance - 1e-4) {
            return false;
          }
        }
      } else {
        const cy = pointInTriangleXZ(x, z, c.a, c.b, c.c);
        if (cy !== null && cy > footY + 0.2 && cy < footY + headClearance - 1e-4) {
          return false;
        }
      }
    }
    // Also check underside of overlapping upper walls/slabs that act as low soffits using exact circle-vs-AABB/seg
    const upperWalls = queryMap(wallCells, x - radius, minCheckY, z - radius, x + radius, maxCheckY, z + radius);
    for (const w of upperWalls) {
      if (!(w.minY <= footY + headClearance - 1e-4 && w.maxY >= footY + 0.25)) continue;
      if (w.kind === 'box') {
        const cx = Math.max(w.minX, Math.min(x, w.maxX));
        const cz = Math.max(w.minZ, Math.min(z, w.maxZ));
        const distSq = (x - cx) * (x - cx) + (z - cz) * (z - cz);
        if (distSq < effRSq) {
          return false;
        }
      } else if (w.kind === 'seg' && w.minY > footY + 0.25) {
        const effSegR = Math.max(0, radius + (w.thickness || 0) * 0.5 - 1e-4);
        const closest = closestPointOnSegmentXZ(x, z, w.x1, w.z1, w.x2, w.z2);
        if (closest.distSq < effSegR * effSegR) {
          return false;
        }
      }
    }
    return true;
  }

  function resolveWallCollisions(x, footY, z, radius = DEFAULT_CAPSULE_RADIUS, stepHeight = DEFAULT_STEP_HEIGHT, headClearance = DEFAULT_HEAD_CLEARANCE) {
    const capMinY = footY + stepHeight + 0.02;
    const capMaxY = footY + headClearance - 0.04;
    const candidates = queryMap(wallCells, x - radius - 0.35, capMinY, z - radius - 0.35, x + radius + 0.35, capMaxY, z + radius + 0.35)
      .filter((w) => w.maxY > capMinY && w.minY < capMaxY);

    let rx = x;
    let rz = z;
    let collided = false;
    let hitNormalX = 0;
    let hitNormalZ = 0;

    for (let pass = 0; pass < 8; pass++) {
      let passMoved = false;
      for (const w of candidates) {
        if (w.kind === 'box') {
          const cx = Math.max(w.minX, Math.min(rx, w.maxX));
          const cz = Math.max(w.minZ, Math.min(rz, w.maxZ));
          const dx = rx - cx;
          const dz = rz - cz;
          const distSq = dx * dx + dz * dz;
          if (distSq < radius * radius - 1e-6) {
            collided = true;
            passMoved = true;
            const dist = Math.sqrt(distSq);
            if (dist > 1e-6) {
              const nx = dx / dist;
              const nz = dz / dist;
              const push = radius - dist;
              rx += nx * push;
              rz += nz * push;
              hitNormalX = nx;
              hitNormalZ = nz;
            } else {
              // Inside box: push out toward nearest face
              const penLeft = Math.abs(rx - w.minX);
              const penRight = Math.abs(w.maxX - rx);
              const penTop = Math.abs(rz - w.minZ);
              const penBot = Math.abs(w.maxZ - rz);
              const minPen = Math.min(penLeft, penRight, penTop, penBot);
              if (minPen === penLeft) { rx = w.minX - radius; hitNormalX = -1; hitNormalZ = 0; }
              else if (minPen === penRight) { rx = w.maxX + radius; hitNormalX = 1; hitNormalZ = 0; }
              else if (minPen === penTop) { rz = w.minZ - radius; hitNormalX = 0; hitNormalZ = -1; }
              else { rz = w.maxZ + radius; hitNormalX = 0; hitNormalZ = 1; }
            }
          }
        } else if (w.kind === 'seg') {
          const effRadius = radius + (w.thickness || 0) * 0.5;
          const closest = closestPointOnSegmentXZ(rx, rz, w.x1, w.z1, w.x2, w.z2);
          if (closest.distSq < effRadius * effRadius - 1e-6) {
            collided = true;
            passMoved = true;
            const dist = Math.sqrt(closest.distSq);
            if (dist > 1e-6) {
              const nx = (rx - closest.x) / dist;
              const nz = (rz - closest.z) / dist;
              const push = effRadius - dist;
              rx += nx * push;
              rz += nz * push;
              hitNormalX = nx;
              hitNormalZ = nz;
            } else {
              const sdx = w.x2 - w.x1;
              const sdz = w.z2 - w.z1;
              const slen = Math.hypot(sdx, sdz) || 1;
              const nx = -sdz / slen;
              const nz = sdx / slen;
              rx += nx * effRadius;
              rz += nz * effRadius;
              hitNormalX = nx;
              hitNormalZ = nz;
            }
          }
        }
      }
      if (!passMoved) break;
    }

    // Verify no residual penetration (pinch between walls narrower than 2 * capsuleRadius)
    let pinched = false;
    for (const w of candidates) {
      if (w.kind === 'box') {
        const cx = Math.max(w.minX, Math.min(rx, w.maxX));
        const cz = Math.max(w.minZ, Math.min(rz, w.maxZ));
        const distSq = (rx - cx) * (rx - cx) + (rz - cz) * (rz - cz);
        const minAllow = Math.max(0, radius - 1e-3);
        if (distSq < minAllow * minAllow) {
          pinched = true;
          break;
        }
      } else if (w.kind === 'seg') {
        const effRadius = radius + (w.thickness || 0) * 0.5;
        const minAllow = Math.max(0, effRadius - 1e-3);
        const closest = closestPointOnSegmentXZ(rx, rz, w.x1, w.z1, w.x2, w.z2);
        if (closest.distSq < minAllow * minAllow) {
          pinched = true;
          break;
        }
      }
    }

    return { x: rx, z: rz, collided, pinched, normalX: hitNormalX, normalZ: hitNormalZ };
  }

  function crossesWallSegment(x0, z0, x1, z1, footY, stepHeight = DEFAULT_STEP_HEIGHT, headClearance = DEFAULT_HEAD_CLEARANCE) {
    const capMinY = footY + stepHeight + 0.02;
    const capMaxY = footY + headClearance - 0.04;
    const minX = Math.min(x0, x1) - 0.1;
    const maxX = Math.max(x0, x1) + 0.1;
    const minZ = Math.min(z0, z1) - 0.1;
    const maxZ = Math.max(z0, z1) + 0.1;
    const candidates = queryMap(wallCells, minX, capMinY, minZ, maxX, capMaxY, maxZ);
    for (const w of candidates) {
      if (w.kind !== 'seg' || w.maxY <= capMinY || w.minY >= capMaxY) continue;
      if (segmentsIntersectXZ(x0, z0, x1, z1, w.x1, w.z1, w.x2, w.z2)) {
        return true;
      }
    }
    return false;
  }

  function clampPosition(pos, {
    capsuleRadius = DEFAULT_CAPSULE_RADIUS,
    stepHeight = DEFAULT_STEP_HEIGHT,
    headClearance = DEFAULT_HEAD_CLEARANCE,
  } = {}) {
    let x = Number(pos?.[0] ?? pos?.x ?? 0);
    let y = Number(pos?.[1] ?? pos?.y ?? 0);
    let z = Number(pos?.[2] ?? pos?.z ?? 0);

    // Find closest walkable floor globally if outside immediate cell
    let fy = sampleFloorY(x, z, y, 2.0, 2.0);
    if (fy === null && allFloors.length) {
      let bestDist = Infinity;
      let bestCoord = [x, y, z];
      for (const f of allFloors) {
        if (f.kind === 'slab') {
          const cx = Math.max(f.minX, Math.min(x, f.maxX));
          const cz = Math.max(f.minZ, Math.min(z, f.maxZ));
          const d = Math.hypot(cx - x, f.y - y, cz - z);
          if (d < bestDist) {
            bestDist = d;
            bestCoord = [cx, f.y, cz];
          }
        } else {
          const cx = (f.a[0] + f.b[0] + f.c[0]) / 3;
          const cy = (f.a[1] + f.b[1] + f.c[1]) / 3;
          const cz = (f.a[2] + f.b[2] + f.c[2]) / 3;
          const d = Math.hypot(cx - x, cy - y, cz - z);
          if (d < bestDist) {
            bestDist = d;
            bestCoord = [cx, cy, cz];
          }
        }
      }
      [x, fy, z] = bestCoord;
    }
    const finalY = fy !== null ? fy : y;
    const pushed = resolveWallCollisions(x, finalY, z, capsuleRadius, stepHeight, headClearance);
    return [pushed.x, finalY, pushed.z];
  }

  return {
    floorCount: allFloors.length,
    sampleFloorY,
    hasHeadClearance,
    resolveWallCollisions,
    crossesWallSegment,
    clampPosition,
    sweep(position, delta, opts = {}) {
      return capsuleSweep3D({
        navmesh: this,
        position,
        delta,
        ...opts,
      });
    },
  };
}

/**
 * Multi-level 3D Capsule Sweep (`radius=0.25m`, `stepHeight=0.24m`, `headClearance=1.95m`).
 * Supports sub-stepping, floor-band separation on dual-deck bridges, ceiling block, and wall slide.
 */
export function capsuleSweep3D({
  navmesh = null,
  floors = null,
  walls = null,
  ceilings = null,
  position = [0, 0, 0],
  delta = [0, 0, 0],
  capsuleRadius = DEFAULT_CAPSULE_RADIUS,
  stepHeight = DEFAULT_STEP_HEIGHT,
  headClearance = DEFAULT_HEAD_CLEARANCE,
  maxStepDown = 0.65,
} = {}) {
  const index = navmesh || createSpatialHashNavmesh({ floors: floors || [], walls: walls || [], ceilings: ceilings || [] });

  let px = Array.isArray(position) ? position[0] : position.x;
  let py = Array.isArray(position) ? position[1] : position.y;
  let pz = Array.isArray(position) ? position[2] : position.z;

  const dx = Array.isArray(delta) ? delta[0] : delta.x;
  const dy = Array.isArray(delta) ? delta[1] : delta.y;
  const dz = Array.isArray(delta) ? delta[2] : delta.z;

  const totalHoriz = Math.hypot(dx, dz);
  if (totalHoriz < 1e-6) {
    const stayY = index.floorCount > 0 ? index.sampleFloorY(px, pz, py + dy, stepHeight, maxStepDown) : py + dy;
    return {
      position: [px, stayY !== null ? stayY : py, pz],
      moved: false,
      blocked: false,
      slid: false,
      blockedReason: null,
    };
  }

  const substeps = Math.max(1, Math.ceil(totalHoriz / 0.06));
  const stepX = dx / substeps;
  const stepZ = dz / substeps;
  let moved = false;
  let slid = false;
  let blocked = false;
  let blockedReason = null;

  for (let i = 0; i < substeps; i++) {
    let candX = px + stepX;
    let candZ = pz + stepZ;

    // 1. Resolve lateral wall collision with radius = 0.25m & wall slide
    const wallRes = index.resolveWallCollisions(candX, py, candZ, capsuleRadius, stepHeight, headClearance);
    if (wallRes.collided) {
      candX = wallRes.x;
      candZ = wallRes.z;
      slid = true;
    }
    if (wallRes.pinched || index.crossesWallSegment?.(px, pz, candX, candZ, py, stepHeight, headClearance)) {
      blocked = true;
      blockedReason = 'wall-pinch';
      break;
    }

    // 2. Check walkable floor within [py - maxStepDown, py + stepHeight]
    let nextY = py;
    if (index.floorCount > 0) {
      const fy = index.sampleFloorY(candX, candZ, py, stepHeight, maxStepDown);
      if (fy === null) {
        // Try sliding along X or Z alone before rejecting step (only on axes with actual motion)
        const slideX = Math.abs(stepX) > 1e-6 ? index.sampleFloorY(px + stepX, pz, py, stepHeight, maxStepDown) : null;
        const slideZ = Math.abs(stepZ) > 1e-6 ? index.sampleFloorY(px, pz + stepZ, py, stepHeight, maxStepDown) : null;
        if (slideX !== null && index.hasHeadClearance(px + stepX, slideX, pz, capsuleRadius, headClearance)) {
          const wX = index.resolveWallCollisions(px + stepX, slideX, pz, capsuleRadius, stepHeight, headClearance);
          const fwx = index.sampleFloorY(wX.x, wX.z, py, stepHeight, maxStepDown);
          if (fwx !== null) {
            px = wX.x;
            py = fwx;
            pz = wX.z;
            moved = true;
            slid = true;
            continue;
          }
        }
        if (slideZ !== null && index.hasHeadClearance(px, slideZ, pz + stepZ, capsuleRadius, headClearance)) {
          const wZ = index.resolveWallCollisions(px, slideZ, pz + stepZ, capsuleRadius, stepHeight, headClearance);
          const fwz = index.sampleFloorY(wZ.x, wZ.z, py, stepHeight, maxStepDown);
          if (fwz !== null) {
            px = wZ.x;
            py = fwz;
            pz = wZ.z;
            moved = true;
            slid = true;
            continue;
          }
        }
        blocked = true;
        blockedReason = 'no-walkable-floor-or-step-too-high';
        break;
      }
      nextY = fy;
    }

    // 3. Check 1.95m head clearance at candidate position
    if (!index.hasHeadClearance(candX, nextY, candZ, capsuleRadius, headClearance)) {
      blocked = true;
      blockedReason = 'head-clearance';
      break;
    }

    if (Math.hypot(candX - px, candZ - pz) > 1e-5 || Math.abs(nextY - py) > 1e-5) {
      moved = true;
    } else if (wallRes.collided) {
      blocked = true;
      blockedReason = 'wall';
      break;
    }

    px = candX;
    py = nextY;
    pz = candZ;
  }

  return {
    position: [px, py, pz],
    moved,
    blocked,
    slid,
    blockedReason,
  };
}
