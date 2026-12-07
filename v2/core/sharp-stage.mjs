import { getSharpURL } from './photo-space-assets.mjs';

const DEG_PER_RAD = 180 / Math.PI;

function clamp(value, min = -1, max = 1) {
  return Math.min(max, Math.max(min, value));
}

async function fetchAsset(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('HTTP ' + response.status + ' for ' + url.pathname);
  return response;
}

function positionFraction(value) {
  return value?.endsWith('%') ? clamp(parseFloat(value) / 100, 0, 1) : 0.5;
}

function resizeCamera(state) {
  const { host, poster, photo, renderer, camera } = state;
  const width = host.clientWidth;
  const height = host.clientHeight;
  if (!width || !height) return false;

  const highResolution = Math.max(photo.width, photo.height) >= 3840;
  const renderEdge = highResolution ? 3840 : 1440;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, highResolution && width >= 720 ? 2 : 1.5,
    renderEdge / Math.max(width, height));
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height, false);

  // Match CSS object-fit: cover using the source camera's focal length and the poster's crop.
  const [posterX, posterY] = getComputedStyle(poster).objectPosition.split(/\s+/);
  const aspect = width / height;
  const cropWidth = Math.min(photo.width, photo.height * aspect);
  const cropHeight = Math.min(photo.height, photo.width / aspect);
  const slackX = photo.width - cropWidth;
  const slackY = photo.height - cropHeight;
  camera.setViewOffset(
    photo.width, photo.height,
    slackX * positionFraction(posterX), slackY * positionFraction(posterY),
    cropWidth, cropHeight,
  );

  const angleRoom = slack => Math.atan(slack * 0.5 / photo.focal);
  state.maxYaw = state.orbitLimits?.yaw ?? clamp(angleRoom(slackX) * 0.66, 0.05, 0.13);
  state.maxPitch = state.orbitLimits?.pitch ?? clamp(angleRoom(slackY) * 0.46, 0.035, 0.075);
  state.slide.dataset.spatialMaxYawDeg = (state.maxYaw * DEG_PER_RAD).toFixed(1);
  return true;
}

function poseCamera(state, x, y) {
  const { camera, photo } = state;
  const yaw = x * state.maxYaw;
  const pitch = y * state.maxPitch;
  const baseline = Math.min(3, photo.pivotDepth * 0.045);
  camera.position.set(x * baseline, y * baseline * 0.55, 0);
  camera.rotation.set(pitch, -yaw, 0, 'YXZ');
  camera.updateMatrixWorld();
  state.yawDeg = yaw * DEG_PER_RAD;
  state.pitchDeg = pitch * DEG_PER_RAD;
}

function loadSpark() {
  return Promise.all([import('three'), import('@sparkjsdev/spark')]);
}

/**
 * Owns the active feed slide's one WebGL stage. The feed supplies pointer deltas in CSS px
 * and controls which poster is active. A hidden or invalid stage leaves the DOM poster visible.
 */
export function createSharpStageManager() {
  let active = null;
  let failedSlide = null;
  let retiringRenderer = Promise.resolve();

  function teardownAll() {
    const state = active;
    failedSlide = null;
    if (!state) return;
    active = null;
    state.abort.abort();
    cancelAnimationFrame(state.raf);
    state.resizeObserver?.disconnect();
    document.removeEventListener('visibilitychange', state.onVisibility);
    state.canvas?.removeEventListener('webglcontextlost', state.onContextLost);
    state.canvas?.remove();
    state.slide.classList.remove('is-spatial-ready');
    delete state.slide.dataset.spatialYawDeg;
    delete state.slide.dataset.spatialPitchDeg;
    delete state.slide.dataset.spatialMaxYawDeg;

    if (!state.renderer) return;
    const disposeRenderer = () => {
      state.mesh.dispose();
      state.spark?.dispose();
      state.renderer.dispose();
      state.renderer.forceContextLoss();
    };
    // Let an already submitted GPU readback finish before destroying its context.
    if (state.frame) {
      retiringRenderer = state.frame.then(disposeRenderer, disposeRenderer);
    } else {
      disposeRenderer();
    }
  }

  function fallback(state, error) {
    if (active !== state) return;
    console.warn('Spatial photo unavailable for ' + state.storyId, error);
    teardownAll();
    failedSlide = state.slide;
    state.onError?.(error);
  }

  function scheduleFrame(state) {
    if (active !== state || !state.mesh || state.raf || state.frame || document.hidden) return;
    state.raf = requestAnimationFrame(now => {
      state.raf = 0;
      const frame = renderFrame(state, now);
      state.frame = frame;
      frame.catch(error => fallback(state, error)).finally(() => {
        state.frame = null;
        if (state.needsResize || state.x !== state.targetX || state.y !== state.targetY) {
          scheduleFrame(state);
        }
      });
    });
  }

  async function renderFrame(state, now) {
    const { renderer, scene, spark, camera, canvas, slide } = state;
    if (state.needsResize) {
      state.needsResize = false;
      if (!resizeCamera(state)) return;
      // Sync Spark's render dimensions before its first asynchronous splat sort.
      renderer.render(scene, camera);
    }

    const step = state.reducedMotion ? 1 : 1 - Math.exp(-clamp(now - state.lastFrame, 16, 75) / 42);
    state.lastFrame = now;
    const settle = (current, target) => Math.abs(target - current) < 0.005
      ? target
      : current + (target - current) * step;
    state.x = settle(state.x, state.targetX);
    state.y = settle(state.y, state.targetY);
    poseCamera(state, state.x, state.y);
    await spark.update({ scene, camera });
    if (active !== state || document.hidden) return;

    renderer.render(scene, camera);
    slide.dataset.spatialYawDeg = state.yawDeg.toFixed(1);
    slide.dataset.spatialPitchDeg = state.pitchDeg.toFixed(1);
    canvas.classList.add('is-ready');
    slide.classList.add('is-spatial-ready');
    if (!state.ready) {
      state.ready = true;
      state.onReady?.();
    }
  }

  async function mount(state) {
    const photo = state.asset;
    const url = new URL(getSharpURL(photo), location.href);
    const [fileBytes, [THREE, { SparkRenderer, SplatMesh }]] = await Promise.all([
      fetchAsset(url, state.abort.signal).then(async response => new Uint8Array(await response.arrayBuffer())),
      loadSpark(),
    ]);
    if (active !== state) return;
    if (fileBytes.byteLength < 64 || fileBytes[0] !== 0x1f || fileBytes[1] !== 0x8b) {
      throw new Error('Invalid SPZ payload (expected gzipped Gaussian binary)');
    }

    const mesh = new SplatMesh({ fileBytes, fileType: 'spz', editable: false, raycastable: false });
    try {
      await mesh.initialized;
      await retiringRenderer;
      if (active !== state) return;
      if (mesh.numSplats !== photo.count) throw new Error('Unexpected SHARP Gaussian count');

      const canvas = document.createElement('canvas');
      canvas.className = 'v3-spatial-photo-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      state.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
      state.canvas = canvas;
      state.mesh = mesh;
      state.photo = photo;
      state.scene = new THREE.Scene();
      state.camera = new THREE.PerspectiveCamera(
        2 * Math.atan(photo.height / (2 * photo.focal)) * DEG_PER_RAD,
        photo.width / photo.height, 0.015, Math.max(1000, photo.pivotDepth * 16),
      );
      state.spark = new SparkRenderer({
        renderer: state.renderer, autoUpdate: false, enableLod: false,
      });
      // SHARP predicts +Z forward and +Y down. Three.js uses -Z forward and +Y up.
      mesh.rotation.x = Math.PI;
      state.scene.add(mesh, state.spark);
      state.host.append(canvas);

      state.onContextLost = () => fallback(state, new Error('WebGL context lost'));
      canvas.addEventListener('webglcontextlost', state.onContextLost);
      state.onVisibility = () => scheduleFrame(state);
      document.addEventListener('visibilitychange', state.onVisibility);
      state.resizeObserver = new ResizeObserver(() => {
        state.needsResize = true;
        scheduleFrame(state);
      });
      state.resizeObserver.observe(state.host);
      scheduleFrame(state);
    } finally {
      if (!state.mesh) mesh.dispose();
    }
  }

  return {
    focusSlide(slide, { storyId, asset, onReady, onError, orbitLimits } = {}) {
      if ((active?.slide === slide && active?.storyId === storyId) || (slide && failedSlide === slide)) return;
      teardownAll();
      if (!slide || !asset) return;
      const host = slide.querySelector('[data-spatial-photo-host]');
      const poster = slide.querySelector('[data-sharp-poster], .v3-stream-column img');
      if (!host || !poster) return;

      const state = {
        slide, host, poster, storyId, asset, onReady, onError, orbitLimits, abort: new AbortController(),
        x: 0, y: 0, targetX: 0, targetY: 0, yawDeg: 0, pitchDeg: 0,
        maxYaw: 0, maxPitch: 0, raf: 0, lastFrame: 0, needsResize: true,
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      };
      active = state;
      mount(state).catch(error => fallback(state, error));
    },
    nudgeOrbit(dx, dy, viewportWidth = 0) {
      if (!active || !Number.isFinite(dx) || !Number.isFinite(dy)) return false;
      const width = Math.max(280, viewportWidth || active.host.clientWidth || 390);
      active.targetX = clamp(active.targetX - dx / (width * 0.34));
      active.targetY = clamp(active.targetY + dy / (width * 0.42));
      scheduleFrame(active);
      return true;
    },
    // The last drag target is already the resting camera angle.
    endOrbit() {},
    getCameraState() {
      if (!active) return null;
      return {
        yawDeg: active.yawDeg,
        pitchDeg: active.pitchDeg,
        maxYawDeg: active.maxYaw * DEG_PER_RAD,
        maxPitchDeg: active.maxPitch * DEG_PER_RAD,
        targetX: active.targetX,
        targetY: active.targetY,
        meshReady: active.canvas?.classList.contains('is-ready') ?? false,
      };
    },
    resetOrbit() {
      if (!active) return;
      active.targetX = 0;
      active.targetY = 0;
      scheduleFrame(active);
    },
    destroy: teardownAll,
    teardownAll,
  };
}

export function createSharpFeedViewer() {
  const left = createSharpStageManager();
  const right = createSharpStageManager();
  let current = null;

  function clear() {
    current?.slide.classList.remove('is-pair-ready');
    current = null;
    left.teardownAll();
    right.teardownAll();
  }

  return {
    show(slide, { asset, pair, orientation, onError } = {}) {
      if (current?.slide === slide && current?.orientation === orientation) return;
      clear();
      if (!slide || (!asset && !pair)) return;
      const request = current = { slide, orientation, paired: Boolean(pair) };
      if (!pair) {
        left.focusSlide(slide, {
          storyId: slide.dataset.storyId,
          asset,
          onError(error) {
            if (current !== request) return;
            current = null;
            onError?.(error);
          },
        });
        return;
      }
      const orbitLimits = { yaw: .065, pitch: .045 };
      let ready = 0;
      for (const [side, stage] of [['work', left], ['real', right]]) {
        const pane = slide.querySelector(`[data-sharp-side="${side}"]`);
        stage.focusSlide(pane, {
          storyId: slide.dataset.storyId,
          asset: pair[side][orientation],
          orbitLimits,
          onReady() {
            ready++;
            if (current === request && ready === 2) slide.classList.add('is-pair-ready');
          },
          onError(error) {
            if (current !== request) return;
            slide.classList.remove('is-pair-ready');
            left.teardownAll();
            right.teardownAll();
            current = null;
            onError?.(error);
          },
        });
      }
    },
    drag(slide, dx, dy) {
      if (current?.slide !== slide || (current.paired && !slide.classList.contains('is-pair-ready'))) return;
      left.nudgeOrbit(dx, dy, slide.clientWidth);
      if (current.paired) right.nudgeOrbit(dx, dy, slide.clientWidth);
    },
    isActiveOn(slide) {
      return Boolean(slide && current?.slide === slide);
    },
    clear,
  };
}
