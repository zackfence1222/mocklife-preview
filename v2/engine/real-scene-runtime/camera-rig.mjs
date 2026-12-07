/**
 * 1st / 3rd Person Camera Rig (`camera-rig.mjs`):
 * - PM Locked Decision #3: `defaultViewMode` ('first' for urban/old-town/heritage/natural with
 *   0 avatar occlusion; 'third' for gear-heavy expedition/diving), plus instant 1-tap toggle.
 * - Sightline wall-clip guard (`navmesh.clipSightline`) in `'third'` mode.
 * - `enterFromHeroFrame(cameraSpec)` safe forward alignment without backward wall clipping.
 * - `getCameraPose()`, `setCameraPose(pose)` navmesh-clamped, `setCruise(bool)`, `setVista(bool)`.
 */
import * as THREE from 'three';
import { resolveDefaultViewMode } from './view-mode-policy.mjs';

const EYE_HEIGHT_M = 1.62;
const DEFAULT_THIRD_ZOOM_M = 2.85;
const MIN_THIRD_ZOOM_M = 1.5;
const MAX_THIRD_ZOOM_M = 6.2;

function buildAvatarProxy() {
  const group = new THREE.Group();
  group.name = 'real-scene-participant-avatar';

  const bootMat = new THREE.MeshStandardMaterial({ color: '#2b2420', roughness: 0.88, metalness: 0.04 });
  const trouserMat = new THREE.MeshStandardMaterial({ color: '#232c35', roughness: 0.84 });
  const coatMat = new THREE.MeshStandardMaterial({ color: '#2e404d', roughness: 0.76 });
  const accentMat = new THREE.MeshStandardMaterial({ color: '#9c734b', roughness: 0.82 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#d7bfa8', roughness: 0.62 });
  const capMat = new THREE.MeshStandardMaterial({ color: '#1e252c', roughness: 0.86 });

  const fallbackRoot = new THREE.Group();
  fallbackRoot.name = 'avatar-fallback-mesh';

  // Boots flush at y = 0.000m (height 0.12m, center y = 0.06m)
  const bootGeom = new THREE.BoxGeometry(0.11, 0.12, 0.24);
  for (const sx of [-0.095, 0.095]) {
    const boot = new THREE.Mesh(bootGeom, bootMat);
    boot.position.set(sx, 0.06, -0.03);
    boot.castShadow = true;
    fallbackRoot.add(boot);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.72, 12), trouserMat);
    leg.position.set(sx, 0.48, 0);
    leg.castShadow = true;
    fallbackRoot.add(leg);
  }

  // Pelvis & tailored outdoor shell jacket
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.145, 0.18, 14), trouserMat);
  pelvis.position.set(0, 0.88, 0);
  pelvis.castShadow = true;
  fallbackRoot.add(pelvis);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.15, 0.50, 16), coatMat);
  torso.position.set(0, 1.20, 0);
  torso.scale.set(1.05, 1.0, 0.72);
  torso.castShadow = true;
  fallbackRoot.add(torso);

  // Shoulders & relaxed articulated arms
  const armGeom = new THREE.CapsuleGeometry(0.048, 0.44, 6, 10);
  for (const sx of [-0.225, 0.225]) {
    const arm = new THREE.Mesh(armGeom, coatMat);
    arm.position.set(sx, 1.15, 0.01);
    arm.rotation.z = sx < 0 ? 0.08 : -0.08;
    arm.castShadow = true;
    fallbackRoot.add(arm);
  }

  // Contoured field daypack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.40, 0.15), accentMat);
  pack.position.set(0, 1.21, 0.16);
  pack.castShadow = true;
  fallbackRoot.add(pack);

  // Neck, sculpted head & cap
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.09, 12), skinMat);
  neck.position.set(0, 1.48, 0);
  fallbackRoot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.112, 18, 14), skinMat);
  head.position.set(0, 1.61, 0);
  head.scale.set(0.94, 1.06, 0.98);
  head.castShadow = true;
  fallbackRoot.add(head);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.116, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
  cap.position.set(0, 1.625, 0);
  cap.castShadow = true;
  fallbackRoot.add(cap);

  group.add(fallbackRoot);
  return group;
}

export function computeLoadoutSensory(loadout, { place = null, experience = null, manifest = null } = {}) {
  const raw = loadout || {};
  const kind = String(
    raw.kind ||
    experience?.wardrobeKind ||
    place?.wardrobeKind ||
    manifest?.category ||
    ''
  ).toLowerCase();

  const isAlpine = kind === 'alpine' || kind === 'expedition' || String(place?.id || '').includes('everest');
  const isDive = kind === 'dive' || kind === 'diving' || String(experience?.id || '').includes('tabuhan');

  if (isAlpine) {
    const warmth = Number(raw.warmth ?? (raw.preset === 'warm' ? 0.9 : raw.preset === 'light' ? 0.55 : 0.7));
    const weightKg = Number(raw.weightKg ?? raw.totalWeightKg ?? 14);
    const windResistance = Number(raw.windResistance ?? warmth);
    const coldTremor = Math.max(0, Math.min(0.014, (1 - Math.min(1, windResistance)) * 0.015));
    const paceFactor = Math.max(0.75, Math.min(1.18, 1.08 - Math.max(0, weightKg - 10) * 0.015));
    const breathCadenceHz = Math.max(0.28, Math.min(0.65, 0.34 + (1 - paceFactor) * 0.6));
    return {
      mode: 'alpine',
      windSway: Number((0.008 * (1.2 - windResistance * 0.5)).toFixed(5)),
      coldTremor: Number(coldTremor.toFixed(5)),
      breathCadenceHz: Number(breathCadenceHz.toFixed(4)),
      buoyancyDrift: 0,
      paceFactor: Number(paceFactor.toFixed(4)),
      windDamping: Number(Math.max(0, Math.min(1, windResistance * 0.65)).toFixed(4)),
      underwaterFilterHz: null,
    };
  }

  if (isDive) {
    const finSpeed = raw.fins === 'power' ? 1.18 : raw.fins === 'agile' ? 1.08 : 1.0;
    const buoyancy = Number(raw.buoyancy ?? 0.016);
    return {
      mode: 'dive',
      windSway: 0,
      coldTremor: 0,
      breathCadenceHz: 0.24,
      buoyancyDrift: Number(Math.max(0.004, Math.min(0.03, buoyancy)).toFixed(5)),
      paceFactor: Number(finSpeed.toFixed(4)),
      windDamping: 0.2,
      underwaterFilterHz: 2400,
    };
  }

  return {
    mode: 'standard',
    windSway: 0,
    coldTremor: 0,
    breathCadenceHz: 0,
    buoyancyDrift: 0,
    paceFactor: 1.0,
    windDamping: 0,
    underwaterFilterHz: null,
  };
}

export function createCameraRig({
  scene,
  camera,
  navmesh,
  manifest = null,
  place = null,
  experience = null,
  fieldVisit = null,
  initialViewMode = null,
  loadout = null,
  loaders = null,
  avatarUrl = null,
  host = null,
  baseCanvas = null,
} = {}) {
  let viewMode = resolveDefaultViewMode({ manifest, place, experience, override: initialViewMode });
  let yawRad = Number(manifest?.defaultCamera?.yawRad ?? 0);
  let pitchRad = Number(manifest?.defaultCamera?.pitchRad ?? 0);
  let zoomM = viewMode === 'third'
    ? Math.max(MIN_THIRD_ZOOM_M, Number(manifest?.defaultCamera?.zoomM ?? DEFAULT_THIRD_ZOOM_M))
    : 0;
  const rawDefaultFov = manifest?.defaultCamera?.fov ?? manifest?.defaultCamera?.fovDeg;
  let fov = Number.isFinite(Number(rawDefaultFov)) ? Number(rawDefaultFov) : 58;

  const playerPos = new THREE.Vector3(...(manifest?.defaultCamera?.position || [0, 0, 0]));
  let routeId = manifest?.routeId || manifest?.sceneId || '';
  let stationM = 0;
  let offsetM = 0;
  let cruiseActive = false;
  let vistaActive = false;
  let walkTarget = null;
  let walkBlockedTicks = 0;
  let moveX = 0;
  let moveY = 0;
  let sprint = false;
  let walkSpeedMps = 2.6;
  let selfieMirror = false;
  let sensoryPhase = 0;
  let loadoutSensory = computeLoadoutSensory(loadout, { place, experience, manifest });
  let avatarDisposed = false;
  let glbAvatarLoaded = false;
  let pinocOverlay = null;
  let pinocRequested = false;
  let liveSpeedMps = 0;
  let lastSyncDt = 0.016;

  function ensurePinocOverlay() {
    if (avatarDisposed || pinocOverlay || pinocRequested) return;
    if (typeof window === 'undefined' || typeof document === 'undefined' || !host || typeof host.append !== 'function') return;
    pinocRequested = true;
    import('../../../assets/pinoc-avatar/pinoc-avatar-runtime.mjs').then(({ createPinocSceneOverlay, isPinocAvatarPreferred }) => {
      if (avatarDisposed || !isPinocAvatarPreferred()) return;
      pinocOverlay = createPinocSceneOverlay(host, {
        baseCanvas,
        zIndex: 2,
        onReady: () => updateCameraTransform(),
        onFallback: () => {
          pinocOverlay = null;
          updateCameraTransform();
        },
      });
    }).catch(() => {});
  }

  const avatar = buildAvatarProxy();
  avatar.visible = viewMode === 'third';
  scene?.add?.(avatar);
  if (viewMode === 'third') ensurePinocOverlay();

  // Optional articulated GLB avatar (replaces fallback silhouette cleanly while preserving y=0.00m grounding)
  const resolvedAvatarUrl = avatarUrl || manifest?.avatar?.url || null;
  if (resolvedAvatarUrl && loaders?.loadGLB) {
    loaders.loadGLB(resolvedAvatarUrl).then((gltf) => {
      if (avatarDisposed || !gltf?.scene) return;
      const model = gltf.scene;
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const height = box.max.y - box.min.y;
      if (Number.isFinite(height) && height > 0.1) {
        const targetH = Number(manifest?.avatar?.heightM) || 1.72;
        const scale = targetH / height;
        model.scale.multiplyScalar(scale);
        model.updateMatrixWorld(true);
        const scaledBox = new THREE.Box3().setFromObject(model);
        const cx = (scaledBox.min.x + scaledBox.max.x) * 0.5;
        const cz = (scaledBox.min.z + scaledBox.max.z) * 0.5;
        model.position.set(-cx, -scaledBox.min.y, -cz);
      }
      model.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      const fallback = avatar.getObjectByName('avatar-fallback-mesh');
      if (fallback) {
        avatar.remove(fallback);
        fallback.traverse?.((o) => {
          o.geometry?.dispose?.();
          o.material?.dispose?.();
        });
      }
      model.name = 'avatar-glb-mesh';
      avatar.add(model);
      glbAvatarLoaded = true;
    }).catch(() => {});
  }

  const routePoints = Array.isArray(manifest?.route) ? manifest.route : [];
  let routeCursor = 0;

  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const eyeOrigin = new THREE.Vector3();
  const desiredCam = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();

  function updateCameraTransform() {
    if (!camera) return;

    const clampedPitch = Math.max(-1.28, Math.min(1.28, pitchRad));
    pitchRad = clampedPitch;

    const cosP = Math.cos(clampedPitch);
    forward.set(
      -Math.sin(yawRad) * cosP,
      Math.sin(clampedPitch),
      -Math.cos(yawRad) * cosP
    ).normalize();

    if (viewMode === 'third' || selfieMirror) ensurePinocOverlay();
    const usePinoc = Boolean(pinocOverlay?.ready && viewMode === 'third');

    avatar.position.copy(playerPos);
    avatar.rotation.set(0, yawRad, 0);
    avatar.visible = viewMode === 'third' && !usePinoc;

    eyeOrigin.set(playerPos.x, playerPos.y + EYE_HEIGHT_M, playerPos.z);
    if (loadoutSensory.mode !== 'standard') {
      const bobY =
        Math.sin(sensoryPhase * Math.PI * 2 * (loadoutSensory.breathCadenceHz || 0.3)) *
        (loadoutSensory.buoyancyDrift || loadoutSensory.windSway || 0) * 0.5;
      const tremorX =
        Math.sin(sensoryPhase * 19.0) * (loadoutSensory.coldTremor || 0) * 0.35;
      eyeOrigin.y += bobY;
      eyeOrigin.x += tremorX;
    }

    if (viewMode === 'first') {
      // PM #3: 100% clean unobstructed eye-level view in first-person
      avatar.visible = false;
      camera.position.copy(eyeOrigin);
      lookTarget.copy(eyeOrigin).add(forward);
      camera.lookAt(lookTarget);
    } else {
      const camBack = selfieMirror ? forward.clone() : forward.clone().negate();
      const shoulderOffset = right.crossVectors(forward, up).normalize().multiplyScalar(0.18);
      desiredCam.copy(eyeOrigin)
        .addScaledVector(camBack, Math.max(MIN_THIRD_ZOOM_M, zoomM))
        .addScaledVector(up, 0.24)
        .add(shoulderOffset);

      const clipped = navmesh?.clipSightline
        ? navmesh.clipSightline(eyeOrigin, desiredCam, 0.45)
        : desiredCam;

      camera.position.copy(clipped);
      if (selfieMirror) {
        lookTarget.copy(eyeOrigin).addScaledVector(up, -0.06);
      } else {
        lookTarget.copy(eyeOrigin).addScaledVector(forward, 6.0);
      }
      camera.lookAt(lookTarget);
    }

    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix?.();
    }
    camera.updateMatrixWorld?.();

    if (pinocOverlay?.ready) {
      pinocOverlay.sync({
        visible: viewMode === 'third',
        camera,
        playerPos,
        playerYawRad: yawRad + Math.PI,
        speedMps: selfieMirror ? 0 : liveSpeedMps,
        dt: lastSyncDt,
      });
    }
  }

  const tempQuat = new THREE.Quaternion();
  const tempEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  function cancelWalkToPoint() {
    if (!walkTarget) return false;
    walkTarget = null;
    walkBlockedTicks = 0;
    return true;
  }

  function applySafePose(rawPose) {
    if (!rawPose) return;
    cancelWalkToPoint();
    if (rawPose.routeId !== undefined) routeId = String(rawPose.routeId || '');
    if (Number.isFinite(rawPose.stationM)) stationM = Number(rawPose.stationM);
    if (Number.isFinite(rawPose.offsetM)) offsetM = Number(rawPose.offsetM);
    if (Number.isFinite(rawPose.yawRad)) yawRad = Number(rawPose.yawRad);
    if (Number.isFinite(rawPose.pitchRad)) pitchRad = Number(rawPose.pitchRad);
    const rawFov = rawPose.fov ?? rawPose.fovDeg;
    if (rawFov !== null && rawFov !== undefined && rawFov !== '' && Number.isFinite(Number(rawFov))) {
      fov = Math.max(32, Math.min(95, Number(rawFov)));
    }
    if (Number.isFinite(rawPose.zoomM)) {
      if (rawPose.zoomM <= 0.1 && viewMode === 'first') {
        zoomM = 0;
      } else {
        zoomM = Math.max(MIN_THIRD_ZOOM_M, Math.min(MAX_THIRD_ZOOM_M, Number(rawPose.zoomM)));
      }
    }

    const rawPosArr = Array.isArray(rawPose.position) && rawPose.position.length === 3
      ? rawPose.position
      : (Array.isArray(rawPose.pos) && rawPose.pos.length === 3 ? rawPose.pos : null);

    const inputPos = rawPosArr
      ? [Number(rawPosArr[0]), Number(rawPosArr[1]), Number(rawPosArr[2])]
      : [playerPos.x, playerPos.y, playerPos.z];

    const clamped = navmesh?.clampPose
      ? navmesh.clampPose({ position: inputPos })
      : { position: inputPos };

    playerPos.set(clamped.position[0], clamped.position[1], clamped.position[2]);

    if (Array.isArray(rawPose.target) && rawPose.target.length === 3) {
      const dx = rawPose.target[0] - playerPos.x;
      const dy = rawPose.target[1] - (playerPos.y + EYE_HEIGHT_M);
      const dz = rawPose.target[2] - playerPos.z;
      const horiz = Math.hypot(dx, dz);
      if (horiz > 1e-4) {
        yawRad = Math.atan2(-dx, -dz);
        pitchRad = Math.atan2(dy, horiz);
      }
    } else if (!Number.isFinite(rawPose.yawRad) && !Number.isFinite(rawPose.pitchRad)) {
      const qArr = Array.isArray(rawPose.quaternion) && rawPose.quaternion.length === 4
        ? rawPose.quaternion
        : (Array.isArray(rawPose.quat) && rawPose.quat.length === 4 ? rawPose.quat : null);
      if (qArr) {
        tempQuat.set(Number(qArr[0]), Number(qArr[1]), Number(qArr[2]), Number(qArr[3])).normalize();
        tempEuler.setFromQuaternion(tempQuat, 'YXZ');
        yawRad = tempEuler.y;
        pitchRad = tempEuler.x;
      }
    }
    updateCameraTransform();
  }

  // Apply initial fieldVisit / defaultCamera safely on construction
  applySafePose(fieldVisit || manifest?.defaultCamera || { position: [0, 0, 0] });

  function enterFromHeroFrame(cameraSpec) {
    const spec = cameraSpec || fieldVisit || manifest?.defaultCamera || {};
    applySafePose(spec);
    const preserveExactPose = Boolean(
      spec?.exact === true ||
      spec?.exactPose === true ||
      spec?.microDolly === false ||
      String(spec?.token || '').startsWith('v3-shot-')
    );
    // Safe forward micro-dolly (never backward into walls!) unless exact deep-link frame is requested
    if (!preserveExactPose && navmesh?.sweep) {
      const dirX = -Math.sin(yawRad);
      const dirZ = -Math.cos(yawRad);
      const forwardProbe = navmesh.sweep(
        [playerPos.x, playerPos.y, playerPos.z],
        [dirX * 0.15, 0, dirZ * 0.15]
      );
      if (forwardProbe?.moved && !forwardProbe.blocked) {
        playerPos.set(forwardProbe.position[0], forwardProbe.position[1], forwardProbe.position[2]);
      }
    }
    updateCameraTransform();
    return getCameraPose();
  }

  function getCameraPose() {
    const q = camera?.quaternion || new THREE.Quaternion();
    return {
      routeId,
      stationM: Number(stationM.toFixed(2)),
      offsetM: Number(offsetM.toFixed(2)),
      yawRad: Number(yawRad.toFixed(5)),
      pitchRad: Number(pitchRad.toFixed(5)),
      zoomM: Number((viewMode === 'first' ? 0 : zoomM).toFixed(3)),
      fov: Number(fov.toFixed(2)),
      viewMode,
      position: [
        Number(playerPos.x.toFixed(4)),
        Number(playerPos.y.toFixed(4)),
        Number(playerPos.z.toFixed(4)),
      ],
      quaternion: [
        Number(q.x.toFixed(5)),
        Number(q.y.toFixed(5)),
        Number(q.z.toFixed(5)),
        Number(q.w.toFixed(5)),
      ],
      token: `${routeId || manifest?.sceneId || 'scene'}:${Math.round(stationM)}:${yawRad.toFixed(2)}`,
    };
  }

  function setCameraPose(pose) {
    applySafePose(pose);
    return getCameraPose();
  }

  function setViewMode(nextMode) {
    if (nextMode !== 'first' && nextMode !== 'third') return viewMode;
    viewMode = nextMode;
    selfieMirror = false;
    if (viewMode === 'third' && zoomM < MIN_THIRD_ZOOM_M) {
      zoomM = DEFAULT_THIRD_ZOOM_M;
    } else if (viewMode === 'first') {
      zoomM = 0;
    }
    updateCameraTransform();
    return viewMode;
  }

  function setVista(active) {
    vistaActive = Boolean(active);
    if (!vistaActive) return false;
    const vista = manifest?.vista || manifest?.defaultCamera;
    if (vista?.position) {
      applySafePose(vista);
    } else if (Array.isArray(vista?.target) && vista.target.length === 3) {
      applySafePose({ target: vista.target });
    } else if (Number.isFinite(vista?.yawRad) || Number.isFinite(vista?.pitchRad)) {
      applySafePose({ yawRad: vista.yawRad, pitchRad: vista.pitchRad });
    }
    return true;
  }

  function setCruise(active) {
    cruiseActive = Boolean(active);
    if (cruiseActive) {
      vistaActive = false;
      cancelWalkToPoint();
    }
    return cruiseActive;
  }

  function walkToPoint(worldPoint, options = {}) {
    const raw = Array.isArray(worldPoint)
      ? worldPoint
      : Array.isArray(worldPoint?.position)
        ? worldPoint.position
        : (worldPoint && Number.isFinite(worldPoint.x) && Number.isFinite(worldPoint.z)
            ? [worldPoint.x, Number.isFinite(worldPoint.y) ? worldPoint.y : playerPos.y, worldPoint.z]
            : null);

    if (!raw || raw.length < 3 || !raw.every((n) => Number.isFinite(Number(n)))) {
      return { active: false, reason: 'invalid-point' };
    }

    const inputPos = [Number(raw[0]), Number(raw[1]), Number(raw[2])];
    const clamped = navmesh?.clampPose ? navmesh.clampPose({ position: inputPos }) : { position: inputPos };
    const [tx, ty, tz] = clamped.position;

    walkTarget = {
      x: tx,
      y: ty,
      z: tz,
      arrivalRadiusM: Number.isFinite(Number(options.arrivalRadiusM)) ? Math.max(0.1, Number(options.arrivalRadiusM)) : 0.35,
      speedMps: Number.isFinite(Number(options.speedMps)) ? Math.max(0.4, Number(options.speedMps)) : 1.65,
      onArrive: typeof options.onArrive === 'function' ? options.onArrive : null,
      bestDistM: Math.hypot(tx - playerPos.x, tz - playerPos.z),
      stalledTimeSec: 0,
      deadBlockedTicks: 0,
      windowElapsedSec: 0,
      windowStartDistM: Math.hypot(tx - playerPos.x, tz - playerPos.z),
    };
    walkBlockedTicks = 0;
    cruiseActive = false;
    vistaActive = false;
    return { active: true, target: [tx, ty, tz] };
  }

  function look(dx, dy) {
    if (Math.abs(dx) > 0 || Math.abs(dy) > 0) {
      cancelWalkToPoint();
    }
    const sens = 0.0038;
    yawRad -= dx * sens;
    pitchRad = Math.max(-1.25, Math.min(1.25, pitchRad - dy * sens));
    updateCameraTransform();
  }

  function zoomBy(factor) {
    if (viewMode === 'first') {
      if (factor > 1.08) setViewMode('third');
      return;
    }
    zoomM = Math.max(MIN_THIRD_ZOOM_M, Math.min(MAX_THIRD_ZOOM_M, zoomM * factor));
    updateCameraTransform();
  }

  function setMoveInput(vx, vy, isSprint = false) {
    moveX = Math.max(-1, Math.min(1, Number(vx || 0)));
    moveY = Math.max(-1, Math.min(1, Number(vy || 0)));
    sprint = Boolean(isSprint);
    if (Math.hypot(moveX, moveY) > 0.05) {
      cancelWalkToPoint();
      cruiseActive = false;
      vistaActive = false;
    }
  }

  function setSelfieFraming(enabled) {
    if (enabled && viewMode === 'first') setViewMode('third');
    selfieMirror = Boolean(enabled);
    updateCameraTransform();
  }

  function update(dtSeconds = 0.016) {
    const dt = Math.min(0.1, Math.max(0.001, dtSeconds));
    lastSyncDt = dt;
    const prevX = playerPos.x;
    const prevZ = playerPos.z;
    sensoryPhase += dt;
    let vx = moveX;
    let vy = moveY;

    if (walkTarget && Math.hypot(vx, vy) <= 0.05) {
      const tx = walkTarget.x - playerPos.x;
      const tz = walkTarget.z - playerPos.z;
      const dist = Math.hypot(tx, tz);
      if (dist <= walkTarget.arrivalRadiusM) {
        const onArrive = walkTarget.onArrive;
        walkTarget = null;
        walkBlockedTicks = 0;
        liveSpeedMps = 0;
        updateCameraTransform();
        onArrive?.(getCameraPose());
        return;
      }

      const desiredYaw = Math.atan2(-tx, -tz);
      const yawDiff = Math.atan2(Math.sin(desiredYaw - yawRad), Math.cos(desiredYaw - yawRad));
      yawRad += yawDiff * Math.min(1, dt * 4.5);

      const speed = walkTarget.speedMps * (loadoutSensory.paceFactor || 1.0);
      const stepDist = Math.min(dist, speed * dt);
      const dirX = tx / dist;
      const dirZ = tz / dist;

      if (navmesh?.sweep) {
        let res = navmesh.sweep([playerPos.x, playerPos.y, playerPos.z], [dirX * stepDist, 0, dirZ * stepDist]);
        let movedDist = Math.hypot(res.position[0] - playerPos.x, res.position[2] - playerPos.z);
        let distAfter = Math.hypot(walkTarget.x - res.position[0], walkTarget.z - res.position[2]);
        let radialProgress = dist - distAfter;
        const minRadialStep = Math.min(1e-3, stepDist * 0.25);

        // If obstructed head-on or failing to beat bestDistM, probe +/-45 deg steering so corners/pillars glide naturally
        if ((res.blocked || movedDist < 1e-4 || distAfter >= walkTarget.bestDistM - minRadialStep) && stepDist > 1e-4) {
          for (const angle of [Math.PI / 4, -Math.PI / 4]) {
            const cosA = Math.cos(angle);
            const sinA = Math.sin(angle);
            const rx = dirX * cosA - dirZ * sinA;
            const rz = dirX * sinA + dirZ * cosA;
            const alt = navmesh.sweep([playerPos.x, playerPos.y, playerPos.z], [rx * stepDist, 0, rz * stepDist]);
            const altMoved = Math.hypot(alt.position[0] - playerPos.x, alt.position[2] - playerPos.z);
            if (altMoved > movedDist + 1e-4) {
              res = alt;
              movedDist = altMoved;
              distAfter = Math.hypot(walkTarget.x - res.position[0], walkTarget.z - res.position[2]);
              radialProgress = dist - distAfter;
              break;
            }
          }
        }

        playerPos.set(res.position[0], res.position[1], res.position[2]);
        stationM += movedDist;

        if (movedDist < 1e-4) {
          walkTarget.deadBlockedTicks++;
        } else {
          walkTarget.deadBlockedTicks = 0;
        }

        if (distAfter < walkTarget.bestDistM - minRadialStep && radialProgress >= minRadialStep) {
          walkTarget.bestDistM = distAfter;
          walkTarget.stalledTimeSec = 0;
          walkBlockedTicks = 0;
        } else {
          walkTarget.stalledTimeSec += dt;
          walkBlockedTicks++;
        }

        walkTarget.windowElapsedSec += dt;
        let windowStalled = false;
        if (walkTarget.windowElapsedSec >= 0.60) {
          const netWindowProgress = walkTarget.windowStartDistM - distAfter;
          if (netWindowProgress < 0.04) {
            windowStalled = true;
          } else {
            walkTarget.windowElapsedSec = 0;
            walkTarget.windowStartDistM = distAfter;
          }
        }

        if (
          walkTarget.deadBlockedTicks >= 4 ||
          (walkBlockedTicks >= 8 && walkTarget.stalledTimeSec >= 0.48) ||
          windowStalled
        ) {
          cancelWalkToPoint();
        }
      } else {
        playerPos.x += dirX * stepDist;
        playerPos.z += dirZ * stepDist;
        stationM += stepDist;
      }

      liveSpeedMps = Math.hypot(playerPos.x - prevX, playerPos.z - prevZ) / dt;
      updateCameraTransform();
      return;
    }

    if (cruiseActive && Math.hypot(vx, vy) < 0.05) {
      if (routePoints.length > 1) {
        const targetPt = routePoints[routeCursor % routePoints.length];
        const tx = targetPt[0] - playerPos.x;
        const tz = targetPt[2] - playerPos.z;
        const dist = Math.hypot(tx, tz);
        if (dist < 1.2) {
          routeCursor = (routeCursor + 1) % routePoints.length;
        } else {
          const desiredYaw = Math.atan2(-tx, -tz);
          const diff = Math.atan2(Math.sin(desiredYaw - yawRad), Math.cos(desiredYaw - yawRad));
          yawRad += diff * Math.min(1, dt * 3.5);
          vy = 0.72;
        }
      } else {
        vy = 0.65;
      }
    }

    if (Math.hypot(vx, vy) > 0.01) {
      const speed = walkSpeedMps * (loadoutSensory.paceFactor || 1.0) * (sprint ? 1.65 : 1.0);
      const fwdX = -Math.sin(yawRad);
      const fwdZ = -Math.cos(yawRad);
      const rightX = Math.cos(yawRad);
      const rightZ = -Math.sin(yawRad);

      const mag = Math.max(1, Math.hypot(vx, vy));
      const nx = (vx / mag);
      const ny = (vy / mag);
      const deltaX = (fwdX * ny + rightX * nx) * speed * dt;
      const deltaZ = (fwdZ * ny + rightZ * nx) * speed * dt;

      if (navmesh?.sweep) {
        const res = navmesh.sweep([playerPos.x, playerPos.y, playerPos.z], [deltaX, 0, deltaZ]);
        const movedDist = Math.hypot(res.position[0] - playerPos.x, res.position[2] - playerPos.z);
        playerPos.set(res.position[0], res.position[1], res.position[2]);
        stationM += movedDist;
      } else {
        playerPos.x += deltaX;
        playerPos.z += deltaZ;
        stationM += Math.hypot(deltaX, deltaZ);
      }
    }

    liveSpeedMps = Math.hypot(playerPos.x - prevX, playerPos.z - prevZ) / dt;
    updateCameraTransform();
  }

  return {
    get viewMode() { return viewMode; },
    get cruiseActive() { return cruiseActive; },
    get vistaActive() { return vistaActive; },
    get stationM() { return stationM; },
    get playerPosition() { return playerPos; },
    enterFromHeroFrame,
    getCameraPose,
    setCameraPose,
    setViewMode,
    toggleViewMode() {
      return setViewMode(viewMode === 'first' ? 'third' : 'first');
    },
    setCruise,
    setVista,
    walkToPoint,
    cancelWalkToPoint,
    isWalkingToPoint: () => Boolean(walkTarget),
    getWalkTarget: () => (walkTarget ? [walkTarget.x, walkTarget.y, walkTarget.z] : null),
    look,
    zoomBy,
    setMoveInput,
    setSelfieFraming,
    setLoadoutProfile(nextLoadout) {
      loadoutSensory = computeLoadoutSensory(nextLoadout, { place, experience, manifest });
      updateCameraTransform();
      return loadoutSensory;
    },
    getLoadoutSensoryState() {
      return { ...loadoutSensory };
    },
    update,
    dispose() {
      avatarDisposed = true;
      pinocOverlay?.destroy?.();
      pinocOverlay = null;
      scene?.remove?.(avatar);
      avatar.traverse?.((o) => {
        o.geometry?.dispose?.();
        if (Array.isArray(o.material)) o.material.forEach((m) => m?.dispose?.());
        else o.material?.dispose?.();
      });
    },
  };
}
