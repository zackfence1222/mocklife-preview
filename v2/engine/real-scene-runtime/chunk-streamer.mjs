/**
 * Progressive `scene-v2.json` chunk streamer with:
 * - Immediate `base_navigable` (3-8 MB) priority load
 * - Frustum + route lookahead priority queue
 * - Per-chunk `AbortController` cancellation
 * - LOD hysteresis (`d_enter = 0.85 * d_exit`)
 * - LRU VRAM/RAM residency budget (`<= 380 MB` desktop / `<= 220 MB` mobile)
 */
import * as THREE from 'three';
import {
  DESKTOP_MEMORY_BUDGET_BYTES,
  MOBILE_MEMORY_BUDGET_BYTES,
  computeHysteresisState,
  distanceToAABB,
  selectLruEvictions,
} from './view-mode-policy.mjs';
import { disposeObjectSubtree } from './renderer-pool.mjs';

export function resolveSceneAssetUrl(baseUrl, relUrl) {
  if (!relUrl) return '';
  if (/^(data:|blob:)/i.test(relUrl)) return relUrl;
  if (typeof window !== 'undefined' && window.location?.href) {
    return new URL(relUrl, new URL(baseUrl, window.location.href)).href;
  }
  const cleanBase = String(baseUrl || '').replace(/[^/]+$/, '');
  if (relUrl.startsWith('./')) return cleanBase + relUrl.slice(2);
  if (relUrl.startsWith('/')) return relUrl;
  return cleanBase + relUrl;
}

export function estimateObjectBytes(root, fallbackBytes = 0) {
  if (!root) return Math.max(0, Number(fallbackBytes || 0));
  let bytes = 0;
  const seenGeom = new Set();
  const seenTex = new Set();
  root.traverse?.((obj) => {
    if (obj.geometry && !seenGeom.has(obj.geometry)) {
      seenGeom.add(obj.geometry);
      for (const attr of Object.values(obj.geometry.attributes || {})) {
        bytes += attr?.array?.byteLength || 0;
      }
      if (obj.geometry.index?.array) bytes += obj.geometry.index.array.byteLength;
    }
    const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
    for (const m of mats) {
      if (!m) continue;
      for (const val of Object.values(m)) {
        if (val?.isTexture) {
          const imgKey = val.image || val;
          if (!seenTex.has(imgKey)) {
            seenTex.add(imgKey);
            const w = val.image?.width || val.image?.videoWidth || 256;
            const h = val.image?.height || val.image?.videoHeight || 256;
            bytes += w * h * 4;
          }
        }
      }
    }
  });
  return Math.max(bytes, Math.max(0, Number(fallbackBytes || 0)));
}

export const AUXILIARY_HELPER_NODE_RE = /^(collision|occluder|navmesh)/i;

export function isAuxiliaryHelperNode(node) {
  if (!node) return false;
  if (AUXILIARY_HELPER_NODE_RE.test(node.name || '')) return true;
  const layer = String(node.userData?.layer || '').toLowerCase();
  return layer === 'collision' || layer === 'occluder' || layer === 'navmesh';
}

export function createChunkStreamer({
  scene,
  manifest,
  manifestUrl = './scene-v2.json',
  loaders,
  qualityTier = 'balanced',
  maxConcurrent = 3,
  debugShowColliders = false,
  onChunkLoaded = null,
  onChunkEvicted = null,
  onError = null,
} = {}) {
  const chunkGroup = new THREE.Group();
  chunkGroup.name = 'real-scene-chunks';
  scene?.add?.(chunkGroup);

  const frustum = new THREE.Frustum();
  const projScreen = new THREE.Matrix4();
  const boxHelper = new THREE.Box3();
  const lookaheadVec = new THREE.Vector3();

  let currentBudgetBytes = qualityTier === 'mobile' ? MOBILE_MEMORY_BUDGET_BYTES : DESKTOP_MEMORY_BUDGET_BYTES;
  let disposed = false;
  let accessSeq = 0;

  const rawChunks = [];
  const seenChunkIds = new Set();
  const distantById = new Map();
  for (const ch of Array.isArray(manifest?.distant_chunks) ? manifest.distant_chunks : []) {
    if (!ch?.id || !ch?.url) continue;
    distantById.set(String(ch.id), ch);
  }
  for (const ch of Array.isArray(manifest?.chunks) ? manifest.chunks : []) {
    if (!ch?.id || !ch?.url) continue;
    const id = String(ch.id);
    if (seenChunkIds.has(id)) continue;
    seenChunkIds.add(id);
    const distantMatch = distantById.get(id);
    rawChunks.push(!ch.zone && distantMatch ? { ...ch, zone: distantMatch.zone || 'distant' } : ch);
  }
  for (const ch of Array.isArray(manifest?.distant_chunks) ? manifest.distant_chunks : []) {
    if (!ch?.id || !ch?.url) continue;
    const id = String(ch.id);
    if (seenChunkIds.has(id)) continue;
    seenChunkIds.add(id);
    rawChunks.push(ch.zone ? ch : { ...ch, zone: 'distant' });
  }

  const explicitEntryIds = new Set([
    ...(Array.isArray(manifest?.entryBlock?.chunkIds) ? manifest.entryBlock.chunkIds : []),
    ...(Array.isArray(manifest?.entryChunks) ? manifest.entryChunks : []),
  ].map(String));
  const hasExplicitEntryConfig = Boolean(
    manifest?.entryBlock ||
    Array.isArray(manifest?.entryChunks) ||
    rawChunks.some((ch) => ch?.zone === 'entry' || ch?.zone === 'distant' || typeof ch?.isEntryBlock === 'boolean')
  );

  const records = new Map();
  const baseDef = manifest?.base_navigable;
  if (baseDef?.url) {
    records.set('__base__', {
      id: '__base__',
      isBase: true,
      isEntryBlock: true,
      zone: 'entry',
      url: resolveSceneAssetUrl(manifestUrl, baseDef.url),
      bytes: Number(baseDef.bytes || 0),
      estimatedBytes: Number(baseDef.bytes || 0),
      bounds: manifest?.bounds || null,
      enterDistM: Infinity,
      exitDistM: Infinity,
      stationM: 0,
      state: 'idle', // idle | loading | loaded | error
      visible: true,
      inFrustum: true,
      lastUsedAt: ++accessSeq,
      lastDistM: 0,
      loadGen: 0,
      object3D: null,
      abortController: null,
    });
  }

  for (const ch of rawChunks) {
    const id = String(ch.id);
    const exitDistM = Number.isFinite(Number(ch.exitDistM)) ? Number(ch.exitDistM) : 140;
    const enterDistM = Number.isFinite(Number(ch.enterDistM))
      ? Number(ch.enterDistM)
      : 0.85 * exitDistM;
    let isEntryBlock = null;
    if (ch.zone === 'entry' || ch.isEntryBlock === true || explicitEntryIds.has(id)) {
      isEntryBlock = true;
    } else if (ch.zone === 'distant' || ch.isEntryBlock === false || hasExplicitEntryConfig) {
      isEntryBlock = false;
    }
    records.set(id, {
      id,
      isBase: false,
      isEntryBlock,
      zone: isEntryBlock === true ? 'entry' : isEntryBlock === false ? 'distant' : 'auto',
      lod: Number(ch.lod ?? 0),
      url: resolveSceneAssetUrl(manifestUrl, ch.url),
      bytes: Number(ch.bytes || 0),
      estimatedBytes: Number(ch.bytes || 0),
      bounds: ch.bounds || null,
      enterDistM,
      exitDistM,
      stationM: Number.isFinite(Number(ch.stationM)) ? Number(ch.stationM) : null,
      state: 'idle',
      visible: false,
      inFrustum: false,
      lastUsedAt: 0,
      lastDistM: Infinity,
      loadGen: 0,
      object3D: null,
      abortController: null,
    });
  }

  function evictChunk(rec) {
    rec.loadGen++;
    if (rec.abortController) {
      const ac = rec.abortController;
      rec.abortController = null;
      ac.abort();
    }
    if (rec.object3D) {
      chunkGroup.remove(rec.object3D);
      disposeObjectSubtree(rec.object3D);
      rec.object3D = null;
    }
    rec.visible = false;
    rec.state = 'idle';
    rec.estimatedBytes = rec.bytes || 0;
    onChunkEvicted?.(rec.id);
  }

  function enforceMemoryBudget() {
    const loaded = [];
    for (const rec of records.values()) {
      if (rec.state === 'loaded' || rec.state === 'loading') {
        loaded.push({
          id: rec.id,
          isBase: rec.isBase,
          isEntryBlock: rec.isEntryBlock === true,
          bytes: rec.estimatedBytes,
          inFrustum: rec.inFrustum,
          lastDistM: rec.lastDistM,
          lastUsedAt: rec.lastUsedAt,
        });
      }
    }
    const { evictedIds } = selectLruEvictions({
      chunks: loaded,
      budgetBytes: currentBudgetBytes,
      protectIds: new Set(['__base__']),
    });
    for (const id of evictedIds) {
      const rec = records.get(id);
      if (rec) evictChunk(rec);
    }
  }

  async function startLoad(rec, { isEntryPreload = false } = {}) {
    if (disposed) return null;
    if (rec.state === 'loaded') return rec.object3D;
    if (rec.state !== 'idle') return null;

    const token = ++rec.loadGen;
    const ac = new AbortController();
    rec.state = 'loading';
    rec.abortController = ac;
    rec.lastUsedAt = ++accessSeq;
    try {
      const gltf = await loaders.loadGLB(rec.url, { signal: ac.signal });
      if (disposed || ac.signal.aborted || rec.loadGen !== token) {
        disposeObjectSubtree(gltf?.scene);
        return null;
      }
      const root = gltf.scene || new THREE.Group();
      root.name = `chunk:${rec.id}`;
      const showColliders =
        debugShowColliders === true ||
        (typeof globalThis !== 'undefined' && globalThis.__MOCKLIFE_DEBUG_COLLIDERS__ === true);
      root.traverse((obj) => {
        const isAuxNode = obj !== root && isAuxiliaryHelperNode(obj);
        if (isAuxNode && !showColliders) {
          obj.visible = false;
        }
        if (obj.isMesh) {
          obj.renderOrder = 0;
          if (obj.material) {
            obj.castShadow = (!isAuxNode || showColliders) && (rec.isBase || rec.isEntryBlock === true);
            obj.receiveShadow = !isAuxNode || showColliders;
          }
        }
      });
      rec.object3D = root;
      rec.estimatedBytes = estimateObjectBytes(root, rec.bytes);
      rec.state = 'loaded';
      rec.visible = true;
      if (rec.abortController === ac) rec.abortController = null;
      chunkGroup.add(root);
      if (!isEntryPreload) enforceMemoryBudget();
      onChunkLoaded?.(rec.id, root);
      return root;
    } catch (err) {
      if (rec.loadGen !== token) {
        // Stale rejection from an earlier aborted load — never clobber newer load state
        return null;
      }
      if (err?.name === 'AbortError' || ac.signal.aborted || disposed) {
        rec.state = 'idle';
        if (rec.abortController === ac) rec.abortController = null;
        return null;
      }
      rec.state = 'error';
      if (rec.abortController === ac) rec.abortController = null;
      onError?.(err, rec.id);
      return null;
    }
  }

  async function loadBase() {
    const baseRec = records.get('__base__');
    if (!baseRec) return null;
    return startLoad(baseRec, { isEntryPreload: true });
  }

  function isBoundsInCameraFrustum(bounds, camera) {
    if (!bounds || !camera?.projectionMatrix || !camera?.matrixWorldInverse) return true;
    const min = bounds.min || [bounds.minX ?? -50, bounds.minY ?? -50, bounds.minZ ?? -50];
    const max = bounds.max || [bounds.maxX ?? 50, bounds.maxY ?? 50, bounds.maxZ ?? 50];
    boxHelper.min.set(min[0], min[1], min[2]);
    boxHelper.max.set(max[0], max[1], max[2]);
    return frustum.intersectsBox(boxHelper);
  }

  function getEntryBlockStatus() {
    const baseRec = records.get('__base__');
    const baseLoaded = !baseRec || baseRec.state === 'loaded';
    const entryChunkIds = [];
    const distantChunkIds = [];
    const missingEntryChunkIds = [];
    let loadedEntryChunks = 0;

    for (const rec of records.values()) {
      if (rec.isBase) continue;
      if (rec.isEntryBlock === true) {
        entryChunkIds.push(rec.id);
        if (rec.state === 'loaded') loadedEntryChunks++;
        else missingEntryChunkIds.push(rec.id);
      } else {
        distantChunkIds.push(rec.id);
      }
    }

    return {
      ready: baseLoaded && missingEntryChunkIds.length === 0,
      baseLoaded,
      totalEntryChunks: entryChunkIds.length,
      loadedEntryChunks,
      entryChunkIds,
      distantChunkIds,
      missingEntryChunkIds,
    };
  }

  async function loadEntryBlock(camera = null) {
    if (disposed) return getEntryBlockStatus();
    await loadBase();

    const refPos = camera?.position || manifest?.defaultCamera?.position || [0, 0, 0];
    if (camera?.projectionMatrix && camera?.matrixWorldInverse) {
      camera.updateMatrixWorld?.();
      projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projScreen);
    }

    const entryTargets = [];
    for (const rec of records.values()) {
      if (rec.isBase) continue;
      const dist = distanceToAABB(refPos, rec.bounds);
      rec.lastDistM = dist;
      if (rec.isEntryBlock === null) {
        // Infer Entry Block vs Distant Chunks from initial camera frustum & entry distance when manifest omits explicit zone
        const inFrustum = camera ? isBoundsInCameraFrustum(rec.bounds, camera) : true;
        const inEntryZone = dist <= rec.enterDistM && inFrustum;
        rec.isEntryBlock = inEntryZone;
        rec.zone = inEntryZone ? 'entry' : 'distant';
      }
      if (rec.isEntryBlock === true) {
        rec.visible = true;
        rec.inFrustum = true;
        rec.lastUsedAt = ++accessSeq;
        entryTargets.push(rec);
      }
    }

    if (entryTargets.length > 0) {
      await Promise.all(entryTargets.map((rec) => startLoad(rec, { isEntryPreload: true })));
    }
    return getEntryBlockStatus();
  }

  function update({ camera, routeStationM = null } = {}) {
    if (disposed || !camera) return;

    camera.updateMatrixWorld?.();
    projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreen);

    const frameSeq = ++accessSeq;
    let activeDownloads = 0;
    let protectedVisibleBytes = 0;
    let allResidentBytes = 0;
    const activeInFrustumChunks = [];
    const queue = [];

    for (const rec of records.values()) {
      if (rec.state === 'loading') activeDownloads++;
      if (rec.isBase) {
        rec.lastUsedAt = frameSeq;
        if (rec.state === 'loaded' || rec.state === 'loading') {
          protectedVisibleBytes += rec.estimatedBytes;
          allResidentBytes += rec.estimatedBytes;
        }
        continue;
      }

      const dist = distanceToAABB(camera.position, rec.bounds);
      rec.lastDistM = dist;
      const inFrustum = isBoundsInCameraFrustum(rec.bounds, camera);
      rec.inFrustum = inFrustum;

      const routeLookahead =
        Number.isFinite(routeStationM) && Number.isFinite(rec.stationM)
          ? rec.stationM >= routeStationM - 8 && rec.stationM <= routeStationM + 45
          : false;

      const shouldShow = computeHysteresisState({
        distanceM: dist,
        wasVisible: rec.visible || rec.state === 'loading',
        enterDistM: rec.enterDistM,
        exitDistM: rec.exitDistM,
      });

      if (!shouldShow) {
        if (rec.state === 'loading' && rec.abortController) {
          rec.loadGen++;
          const ac = rec.abortController;
          rec.abortController = null;
          rec.state = 'idle';
          ac.abort();
          activeDownloads = Math.max(0, activeDownloads - 1);
        }
        if (rec.object3D) {
          rec.object3D.visible = false;
        }
        rec.visible = false;
        if (rec.state === 'loaded') {
          allResidentBytes += rec.estimatedBytes;
        }
        continue;
      }

      rec.visible = true;
      rec.lastUsedAt = frameSeq;
      if (rec.state === 'loaded' || rec.state === 'loading') {
        allResidentBytes += rec.estimatedBytes;
        if (inFrustum) {
          protectedVisibleBytes += rec.estimatedBytes;
          activeInFrustumChunks.push(rec);
        }
      }

      if (rec.object3D) {
        rec.object3D.visible = true;
      } else if (rec.state === 'idle') {
        camera.getWorldDirection(lookaheadVec);
        const priority = (inFrustum ? 0 : 1000) + (routeLookahead ? -250 : 0) + dist;
        queue.push({ rec, priority, dist, inFrustum });
      }
    }

    if (queue.length && activeDownloads < maxConcurrent) {
      queue.sort((a, b) => a.priority - b.priority);
      let slots = maxConcurrent - activeDownloads;
      for (const item of queue) {
        if (slots <= 0) break;
        const estBytes = Math.max(0, item.rec.estimatedBytes || item.rec.bytes || 0);
        if (item.inFrustum) {
          // Guard against mobile/desktop LRU load-evict thrash:
          // Only admit if it fits alongside base + already-visible in-frustum chunks,
          // OR if a strictly much farther non-entry in-frustum chunk can yield.
          if (protectedVisibleBytes + estBytes > currentBudgetBytes) {
            const hasStrictlyFartherTarget = activeInFrustumChunks.some(
              (other) => other.state === 'loaded' && !other.isEntryBlock && other.lastDistM > item.dist + 15
            );
            if (!hasStrictlyFartherTarget) {
              continue;
            }
          }
          protectedVisibleBytes += estBytes;
          allResidentBytes += estBytes;
        } else if (allResidentBytes + estBytes > currentBudgetBytes) {
          continue;
        } else {
          allResidentBytes += estBytes;
        }
        slots--;
        startLoad(item.rec);
      }
    }

    enforceMemoryBudget();
  }

  return {
    chunkGroup,
    loadBase,
    loadEntryBlock,
    getEntryBlockStatus,
    update,
    setQualityTier(tierId) {
      currentBudgetBytes = tierId === 'mobile' ? MOBILE_MEMORY_BUDGET_BYTES : DESKTOP_MEMORY_BUDGET_BYTES;
      enforceMemoryBudget();
    },
    getStats() {
      let loadedCount = 0;
      let loadingCount = 0;
      let totalBytes = 0;
      for (const rec of records.values()) {
        if (rec.state === 'loaded') {
          loadedCount++;
          totalBytes += rec.estimatedBytes;
        } else if (rec.state === 'loading') {
          loadingCount++;
        }
      }
      return {
        totalChunks: records.size,
        loadedCount,
        loadingCount,
        residentBytes: totalBytes,
        budgetBytes: currentBudgetBytes,
      };
    },
    dispose() {
      disposed = true;
      for (const rec of records.values()) {
        evictChunk(rec);
      }
      records.clear();
      scene?.remove?.(chunkGroup);
    },
  };
}
