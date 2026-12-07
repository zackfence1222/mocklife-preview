/**
 * Generation C Unified Real-Scene Runtime Orchestrator (`src/engine/real-scene-runtime/index.mjs`).
 * Unifies shared Three.js r180 renderer, chunk streaming, multi-level BVH capsule navmesh,
 * baked GI + lighting presets + planar mirror water, optional SparkJS splats, discovery beacons,
 * 1st/3rd camera rig, and HRTF spatial audio.
 */
import * as THREE from 'three';
import { acquireRenderer, applyQualityTier, detectDefaultQualityTier, disposeScene } from './renderer-pool.mjs';
import { createAssetLoaders } from './asset-loaders.mjs';
import { createChunkStreamer } from './chunk-streamer.mjs';
import { createLightingAndWater } from './lighting-and-water.mjs';
import { createSplatLayer } from './splat-layer.mjs';
import { createCapsuleNavmesh } from './capsule-navmesh.mjs';
import { createDiscoveryBeacons } from './discovery-beacons.mjs';
import { createCameraRig } from './camera-rig.mjs';
import { createSpatialAudio } from './spatial-audio.mjs';

export async function mountRealScene(container, options = {}) {
  const {
    sceneManifestUrl = './scene-v2.json',
    sceneManifest = null,
    destination = null,
    place = null,
    experience = null,
    fieldVisit = null,
    cameraSpec = null,
    loadout = null,
    loadoutSnapshot = null,
    storage = undefined,
    qualityTier: requestedTier = detectDefaultQualityTier(),
    viewMode: initialViewMode = null,
    muted = undefined,
    audioMuted = undefined,
    ktx2LoaderUrl = 'three/addons/loaders/KTX2Loader.js',
    ktx2TranscoderPath = undefined,
    debugShowColliders = false,
    onEntryBlockFullQualityReady = null,
    onFirstFrameRendered = null,
    onPoseChange = null,
    onDiscoveryNear = null,
    onDiscoveryCollected = null,
    onDiscoveryProgress = null,
    onDiscoveryComplete = null,
    onReady = null,
    onError = null,
  } = options;

  let disposed = false;
  let paused = false;
  let qualityTier = requestedTier;
  let rafId = 0;
  let lastFrameMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let lastPoseEmitMs = 0;
  let firstFrameFired = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.25, 40000);
  const abortController = new AbortController();

  const pool = acquireRenderer(container, {
    qualityTier,
    onContextLost: () => {
      paused = true;
      onError?.(new Error('WebGL context lost'));
    },
    onContextRestored: () => {
      paused = false;
      renderSync();
    },
  });

  const loaders = await createAssetLoaders({
    renderer: pool.renderer,
    ktx2LoaderUrl,
    ktx2TranscoderPath,
  });
  const manifest = sceneManifest || await loaders.fetchJson(sceneManifestUrl, { signal: abortController.signal });
  if (disposed) {
    loaders.dispose();
    pool.release();
    return null;
  }

  camera.near = Math.max(0.15, Number(manifest?.defaultCamera?.near) || 0.25);
  camera.far = Math.max(24000, Number(manifest?.defaultCamera?.far) || 40000);
  camera.updateProjectionMatrix();

  const lightingAndWater = createLightingAndWater({
    scene,
    renderer: pool.renderer,
    manifest,
    manifestUrl: sceneManifestUrl,
    loaders,
    qualityTier,
  });

  const navmesh = createCapsuleNavmesh({
    manifest,
    manifestUrl: sceneManifestUrl,
    loaders,
  });

  const chunkStreamer = createChunkStreamer({
    scene,
    manifest,
    manifestUrl: sceneManifestUrl,
    loaders,
    qualityTier,
    debugShowColliders,
    onChunkLoaded(_id, root) {
      lightingAndWater.applyToObject(root);
    },
    onError(err, id) {
      onError?.(err, { chunkId: id });
    },
  });

  const splatLayer = createSplatLayer({
    scene,
    renderer: pool.renderer,
    manifest,
    manifestUrl: sceneManifestUrl,
  });

  const discoveryBeacons = createDiscoveryBeacons({
    scene,
    manifest,
    sceneId: manifest.sceneId,
    placeId: manifest.placeId || destination?.id || place?.id || '',
    experienceId: manifest.experienceId || experience?.id || '',
    onDiscoveryNear,
    onDiscoveryCollected,
    onDiscoveryProgress,
    onDiscoveryComplete,
  });

  const activeLoadout = loadout || loadoutSnapshot || null;

  const cameraRig = createCameraRig({
    scene,
    camera,
    navmesh,
    manifest,
    place: destination || place,
    experience,
    fieldVisit: cameraSpec || fieldVisit,
    initialViewMode,
    loadout: activeLoadout,
    loaders,
    host: container,
    baseCanvas: pool.canvas,
  });

  const spatialAudio = createSpatialAudio({
    manifest,
    manifestUrl: sceneManifestUrl,
    muted,
    audioMuted,
    storage,
  });
  spatialAudio.setLoadoutSensory(cameraRig.getLoadoutSensoryState());

  function syncViewportSize() {
    const sized = pool.resize(container?.clientWidth || 960, container?.clientHeight || 540);
    camera.aspect = sized.width / Math.max(1, sized.height);
    camera.updateProjectionMatrix();
  }
  syncViewportSize();

  function renderSync() {
    if (disposed) return;
    lightingAndWater.update(camera, 0, qualityTier);
    pool.renderer.render(scene, camera);
  }

  try {
    await Promise.all([
      lightingAndWater.init({ signal: abortController.signal }),
      navmesh.init({ signal: abortController.signal }),
      chunkStreamer.loadBase(),
      splatLayer.init().catch((err) => onError?.(err)),
    ]);

    if (disposed) {
      return null;
    }

    if (cameraSpec || fieldVisit) {
      cameraRig.enterFromHeroFrame(cameraSpec || fieldVisit);
    } else {
      cameraRig.setCameraPose(manifest?.defaultCamera || cameraRig.getCameraPose());
    }
    camera.updateMatrixWorld?.();

    // PM Decision #7 Quality-First Reveal: await 100% full-quality Entry Block (geometry, high-res textures,
    // GI lightmaps & planar water reflections) BEFORE firing onEntryBlockFullQualityReady / onFirstFrameRendered / onReady.
    await chunkStreamer.loadEntryBlock(camera);
  } catch (err) {
    if (!disposed) onError?.(err);
  }

  if (disposed) {
    return null;
  }

  discoveryBeacons.update(cameraRig.playerPosition, 0);

  // Initial synchronous render on full-quality Entry Block -> fires onEntryBlockFullQualityReady, onFirstFrameRendered & onReady
  renderSync();
  spatialAudio.fadeIn(480);
  if (!firstFrameFired) {
    firstFrameFired = true;
    const entryBlock = chunkStreamer.getEntryBlockStatus();
    const readyInfo = {
      sceneId: manifest.sceneId,
      viewMode: cameraRig.viewMode,
      entryBlockReady: entryBlock.ready,
      entryBlock,
      pose: cameraRig.getCameraPose(),
    };
    onEntryBlockFullQualityReady?.(readyInfo);
    onFirstFrameRendered?.(readyInfo);
    onReady?.(readyInfo);
  }

  const pickRaycaster = new THREE.Raycaster();
  const ndcVec = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const planeHitVec = new THREE.Vector3();
  const hitWorldNormal = new THREE.Vector3();
  const hitNormalMat = new THREE.Matrix3();

  function pickWalkablePoint(ndcX, ndcY) {
    if (disposed || !Number.isFinite(Number(ndcX)) || !Number.isFinite(Number(ndcY))) return null;
    ndcVec.set(Number(ndcX), Number(ndcY));
    camera.updateMatrixWorld?.();
    pickRaycaster.setFromCamera(ndcVec, camera);
    pickRaycaster.far = 65;

    // 1. Check discovery luminous mini star-rings first
    if (discoveryBeacons.group) {
      const beaconHits = pickRaycaster.intersectObject(discoveryBeacons.group, true);
      if (beaconHits.length > 0) {
        const dp = beaconHits[0].object?.userData?.discoveryPoint;
        if (dp?.position) {
          return { point: [...dp.position], source: 'beacon', discoveryPoint: dp };
        }
      }
    }

    // 2. Check walkable surface meshes (floors, stairs, plazas with upward normals)
    if (chunkStreamer.chunkGroup) {
      const meshHits = pickRaycaster.intersectObject(chunkStreamer.chunkGroup, true);
      for (const hit of meshHits) {
        if (!hit.face || hit.distance > 55) continue;
        hitNormalMat.getNormalMatrix(hit.object.matrixWorld);
        hitWorldNormal.copy(hit.face.normal).applyMatrix3(hitNormalMat).normalize();
        if (hitWorldNormal.y >= 0.55) {
          const clamped = navmesh.clampPose({ position: [hit.point.x, hit.point.y, hit.point.z] });
          return { point: clamped.position, source: 'surface', distanceM: hit.distance };
        }
      }
    }

    // 3. Fallback: intersect horizontal deck plane at player Y if pointing downward into walkable navmesh
    if (pickRaycaster.ray.direction.y < -0.04) {
      groundPlane.constant = -cameraRig.playerPosition.y;
      const hitPt = pickRaycaster.ray.intersectPlane(groundPlane, planeHitVec);
      if (hitPt) {
        const dist = hitPt.distanceTo(cameraRig.playerPosition);
        if (dist <= 45) {
          const fy = navmesh.sampleFloorY?.(hitPt.x, hitPt.z, cameraRig.playerPosition.y);
          if (fy !== null && fy !== undefined) {
            const clamped = navmesh.clampPose({ position: [hitPt.x, fy, hitPt.z] });
            return { point: clamped.position, source: 'navmesh-plane', distanceM: dist };
          }
        }
      }
    }

    return null;
  }

  function tick(now) {
    if (disposed) return;
    rafId = requestAnimationFrame(tick);
    if (paused) return;

    const dt = Math.min(0.1, Math.max(0.001, (now - lastFrameMs) / 1000));
    lastFrameMs = now;

    cameraRig.update(dt);
    chunkStreamer.update({ camera, routeStationM: cameraRig.stationM, now });
    discoveryBeacons.update(cameraRig.playerPosition, now / 1000);
    lightingAndWater.update(camera, dt, qualityTier);
    spatialAudio.updateListener(camera);
    pool.renderer.render(scene, camera);

    if (now - lastPoseEmitMs >= 110) {
      lastPoseEmitMs = now;
      onPoseChange?.(cameraRig.getCameraPose());
    }
  }
  rafId = requestAnimationFrame(tick);

  function captureRawLiveFrame() {
    if (disposed) return null;
    // Collect any nearby discovery point on shutter press (PM Polish Round 2 #3)
    const collectedDiscovery = discoveryBeacons.collectActiveDiscovery(cameraRig.playerPosition);
    // Synchronous render pass immediately before readback (before any pause) so preserveDrawingBuffer=false stays crisp
    renderSync();
    const baseCanvas = pool.canvas;
    let outCanvas = baseCanvas;
    const pinocCanvas = container?.querySelector?.('canvas[data-pinoc-overlay="ready"]');
    if (pinocCanvas && pinocCanvas.style.opacity !== '0' && pinocCanvas.width > 0 && pinocCanvas.height > 0 && typeof document !== 'undefined') {
      try {
        const comp = document.createElement('canvas');
        comp.width = baseCanvas.width || 960;
        comp.height = baseCanvas.height || 540;
        const ctx = comp.getContext('2d');
        if (ctx) {
          ctx.drawImage(baseCanvas, 0, 0, comp.width, comp.height);
          ctx.drawImage(pinocCanvas, 0, 0, comp.width, comp.height);
          outCanvas = comp;
        }
      } catch {}
    }
    let dataUrl = '';
    try {
      dataUrl = outCanvas.toDataURL('image/png');
    } catch {
      try {
        dataUrl = outCanvas.toDataURL('image/jpeg', 0.92);
      } catch {
        dataUrl = '';
      }
    }
    return {
      dataUrl,
      width: outCanvas.width || 960,
      height: outCanvas.height || 540,
      pose: cameraRig.getCameraPose(),
      collectedDiscovery,
      canvas: outCanvas,
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    abortController.abort();
    if (rafId) cancelAnimationFrame(rafId);

    discoveryBeacons.dispose();
    cameraRig.dispose();
    splatLayer.dispose();
    chunkStreamer.dispose();
    lightingAndWater.dispose();
    navmesh.dispose();
    spatialAudio.dispose();
    loaders.dispose();
    disposeScene(scene);
    pool.release();
  }

  return {
    manifest,
    scene,
    camera,
    canvas: pool.canvas,
    enterFromHeroFrame(spec) {
      const pose = cameraRig.enterFromHeroFrame(spec);
      renderSync();
      spatialAudio.fadeIn(480);
      return pose;
    },
    getCameraPose() {
      return cameraRig.getCameraPose();
    },
    setCameraPose(pose) {
      const next = cameraRig.setCameraPose(pose);
      renderSync();
      return next;
    },
    captureRawLiveFrame,
    collectActiveDiscovery() {
      return discoveryBeacons.collectActiveDiscovery(cameraRig.playerPosition);
    },
    getDiscoveryProgress() {
      return discoveryBeacons.getDiscoveryProgress();
    },
    getEntryBlockStatus() {
      return chunkStreamer.getEntryBlockStatus();
    },
    walkToPoint(worldPoint, opts) {
      spatialAudio.unlock();
      return cameraRig.walkToPoint(worldPoint, opts);
    },
    cancelWalkToPoint(reason) {
      return cameraRig.cancelWalkToPoint(reason);
    },
    isWalkingToPoint() {
      return cameraRig.isWalkingToPoint();
    },
    pickWalkablePoint,
    setLightingPreset(presetId) {
      return lightingAndWater.setLightingPreset(presetId).then((res) => {
        renderSync();
        return res;
      });
    },
    setQualityTier(nextTier) {
      qualityTier = nextTier;
      applyQualityTier(nextTier, container);
      chunkStreamer.setQualityTier(nextTier);
      syncViewportSize();
      return qualityTier;
    },
    setViewMode(mode) {
      const next = cameraRig.setViewMode(mode);
      renderSync();
      return next;
    },
    getViewMode() {
      return cameraRig.viewMode;
    },
    toggleViewMode() {
      const next = cameraRig.toggleViewMode();
      renderSync();
      return next;
    },
    setCruise(active) {
      return cameraRig.setCruise(active);
    },
    setVista(active) {
      const ok = cameraRig.setVista(active);
      renderSync();
      return ok;
    },
    setAudio(enabled) {
      const nextMuted = !Boolean(enabled);
      spatialAudio.setMuted(nextMuted);
      return !nextMuted;
    },
    getAudioState() {
      return spatialAudio.getAudioState();
    },
    setLoadoutProfile(nextLoadout) {
      const sensory = cameraRig.setLoadoutProfile(nextLoadout);
      spatialAudio.setLoadoutSensory(sensory);
      renderSync();
      return sensory;
    },
    getLoadoutSensoryState() {
      return cameraRig.getLoadoutSensoryState();
    },
    setWaterUniforms(opts) {
      lightingAndWater.setWaterUniforms(opts);
      renderSync();
    },
    setSelfieFraming(enabled) {
      cameraRig.setSelfieFraming(enabled);
      renderSync();
    },
    look(dx, dy) {
      cameraRig.look(dx, dy);
    },
    zoomBy(factor) {
      cameraRig.zoomBy(factor);
    },
    setMoveInput(vx, vy, sprint) {
      spatialAudio.unlock();
      cameraRig.setMoveInput(vx, vy, sprint);
    },
    resize: syncViewportSize,
    forceRenderFrame: renderSync,
    pause() {
      paused = true;
      spatialAudio.setPaused(true);
    },
    resume() {
      paused = false;
      lastFrameMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      spatialAudio.setPaused(false);
    },
    getStats() {
      return {
        sceneId: manifest.sceneId,
        qualityTier,
        viewMode: cameraRig.viewMode,
        stationM: cameraRig.stationM,
        chunks: chunkStreamer.getStats(),
        entryBlock: chunkStreamer.getEntryBlockStatus(),
        walkingToPoint: cameraRig.isWalkingToPoint(),
        discovery: discoveryBeacons.getDiscoveryProgress(),
        splats: splatLayer.getState(),
        activeLightingPresetId: lightingAndWater.getActiveLightingPresetId(),
      };
    },
    dispose,
  };
}
