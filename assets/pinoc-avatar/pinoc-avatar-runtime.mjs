/**
 * Unified PINOC / Fusion v1 3DGS Avatar Runtime for MockLife.
 *
 * Extracted losslessly from `codex/pinoc-avatar-showcase` (2026-11-27 one-photo head-body fusion):
 * - `mountPinocShowcase(host, opts)`: Full interactive 3DGS stage for Tab 3 Passport & preview.
 * - `createPinocSceneOverlay(host, opts)`: Camera-synchronized transparent 3DGS character layer
 *   that seamlessly drives real-time idle/walk/run/turn locomotion over Three.js 3D scenes with
 *   automatic WebGL2 / context-loss fallback and shutter Polaroid compositing.
 */
import { Animation, Character, OrbitControls, Scene } from './runtime/engine.mjs';
import { Color, Mat4, Quat, Vec3 } from './runtime/playcanvas.mjs';
import { createContactShade } from './runtime/shade.mjs';

export const PINOC_PREF_KEY = 'mocklife.v3.avatar_engine';

const BASE_URL = new URL('./', import.meta.url);
const MODEL_URLS = Object.freeze({
  fusion: new URL('./models/fusion.vsplat', BASE_URL).href,
  original: new URL('./models/original.vsplat', BASE_URL).href,
});
const CLIP_URLS = Object.freeze({
  walk: new URL('./clips/walk.glb', BASE_URL).href,
  run: new URL('./clips/run.glb', BASE_URL).href,
  turn: new URL('./clips/turn.glb', BASE_URL).href,
});
const POSTER_URLS = Object.freeze({
  paper: new URL('./pinoc-poster.webp', BASE_URL).href,
  nocturne: new URL('./pinoc-poster-dark.webp', BASE_URL).href,
});

const bufferCache = new Map();
const blobUrlCache = new Map();
let showcasePrefetchStarted = false;

/**
 * Low-priority background warmer for Tab 3 Pinoc 3D avatar.
 * Skips on Save-Data / 2G connections; warms only the initial orbit pose (`turn.glb` + active `.vsplat`).
 */
export function prefetchPinocShowcaseAssets(variant = 'fusion') {
  if (showcasePrefetchStarted || typeof window === 'undefined' || !supportsPinocWebGL2()) return;
  try {
    const conn = navigator?.connection || navigator?.mozConnection || navigator?.webkitConnection || null;
    const eff = String(conn?.effectiveType || '').toLowerCase();
    if (conn?.saveData || eff === 'slow-2g' || eff === '2g') return;
  } catch {}
  showcasePrefetchStarted = true;
  const target = variant === 'original' ? 'original' : 'fusion';
  // Warm model + minimal turn clip in parallel into memory/HTTP cache
  fetchCachedBytes(MODEL_URLS[target], 'low').catch(() => {});
  fetchCachedClipUrl('turn', 'low').catch(() => {});
  // Preload poster image into memory cache
  if (typeof Image === 'function') {
    const img = new Image();
    img.decoding = 'async';
    img.src = POSTER_URLS.paper;
  }
}

export function getAvatarEnginePreference() {
  try {
    const raw = typeof window !== 'undefined' && window.localStorage
      ? window.localStorage.getItem(PINOC_PREF_KEY)
      : null;
    if (raw === 'legacy' || raw === 'pinoc') return raw;
  } catch {}
  return 'pinoc';
}

export function setAvatarEnginePreference(mode) {
  const next = mode === 'legacy' ? 'legacy' : 'pinoc';
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PINOC_PREF_KEY, next);
    }
    window.dispatchEvent(new CustomEvent('mocklife:avatar-engine-change', { detail: { mode: next } }));
  } catch {}
  return next;
}

export function supportsPinocWebGL2() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (typeof window.WebGL2RenderingContext !== 'function') return false;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_lose_context');
    ext?.loseContext?.();
    return true;
  } catch {
    return false;
  }
}

export function isPinocAvatarPreferred() {
  return getAvatarEnginePreference() === 'pinoc' && supportsPinocWebGL2();
}

export function resolveDefaultSceneVariant(requested = 'auto') {
  if (requested === 'fusion' || requested === 'original') return requested;
  try {
    const mem = Number(navigator?.deviceMemory || 0);
    const coarse = Boolean(window?.matchMedia?.('(pointer: coarse)')?.matches);
    if (mem > 0 && mem <= 4) return 'original';
    if (coarse && typeof window !== 'undefined' && window.innerWidth < 460 && mem > 0 && mem < 6) {
      return 'original';
    }
  } catch {}
  return 'fusion';
}

async function fetchCachedBytes(url, priority = 'auto') {
  if (bufferCache.has(url)) {
    const ab = await bufferCache.get(url);
    return new Uint8Array(ab);
  }
  const p = fetch(url, { cache: 'force-cache', priority }).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status} loading ${url}`);
    return r.arrayBuffer();
  });
  bufferCache.set(url, p);
  try {
    const ab = await p;
    return new Uint8Array(ab);
  } catch (err) {
    bufferCache.delete(url);
    throw err;
  }
}

async function fetchCachedClipUrl(name, priority = 'auto') {
  const url = CLIP_URLS[name];
  if (!url) throw new Error(`Unknown clip: ${name}`);
  if (blobUrlCache.has(url)) return blobUrlCache.get(url);
  const bytes = await fetchCachedBytes(url, priority);
  const blobUrl = URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' }));
  blobUrlCache.set(url, blobUrl);
  return blobUrl;
}

function captureTorsoReference(actor) {
  try {
    const arm = actor.armature;
    const spine = arm.rigBoneNames.indexOf('spine_04');
    if (spine < 0) return null;
    const bind = arm.getBoneWorldMatrix(spine);
    if (!bind) return null;
    return {
      spine,
      forward: new Mat4().copy(bind).invert().transformVector(new Vec3(1, 0, 0)),
    };
  } catch {
    return null;
  }
}

function measureHeadingDeg(actor, ref) {
  if (!actor || !ref) return 0;
  try {
    const m = actor.armature.getBoneWorldMatrix(ref.spine);
    if (!m) return 0;
    const worldForward = m.transformVector(ref.forward);
    return Math.atan2(-worldForward.z, worldForward.x) * (180 / Math.PI);
  } catch {
    return 0;
  }
}

function getBonePos(actor, name) {
  try {
    const a = actor.armature;
    const id = a.rigBoneNames.indexOf(name);
    if (id < 0) return null;
    const m = a.getBoneWorldMatrix(id)?.data;
    return m ? [m[12], m[13], m[14]] : null;
  } catch {
    return null;
  }
}

function syncSplatSort(scene, actor, uploadCenters = true) {
  if (!scene?.app || !actor?.splat?.asset?.resource) return;
  try {
    const resource = actor.splat.asset.resource;
    const centers = uploadCenters ? actor.splat.posedCenters() : null;
    const director = scene.app.renderer?.gsplatDirector;
    for (const view of director?.camerasMap?.values() ?? []) {
      for (const layer of view.layersMap?.values() ?? []) {
        const manager = layer.gsplatManager;
        if (!manager?.cpuSorter) continue;
        if (uploadCenters && centers) {
          manager.cpuSorter.setCenters(resource.id, null);
          manager.cpuSorter.setCenters(resource.id, centers);
        }
        manager.sortNeeded = true;
      }
    }
  } catch {}
}

function normalizeAngleRad(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

/**
 * Full interactive standalone PINOC 3DGS Showcase (used in Tab 3 Passport & Avatar Studio).
 */
export async function mountPinocShowcase(host, {
  initialVariant = 'fusion',
  initialMode = 'orbit',
  initialCrop = 'body',
  theme = 'paper',
  showControls = true,
  maxPixelRatio = null,
  onState,
  onReady,
  onError,
} = {}) {
  if (!host || !supportsPinocWebGL2()) {
    onError?.(new Error('WebGL2 unavailable'));
    return null;
  }

  let disposed = false;
  const cleanupFns = [];
  const listen = (el, ev, fn, opts) => {
    el.addEventListener(ev, fn, opts);
    cleanupFns.push(() => el.removeEventListener(ev, fn, opts));
  };

  const wrap = document.createElement('div');
  wrap.className = 'pinoc-showcase-wrap';
  wrap.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;border-radius:inherit;touch-action:none;';

  // Instant zero-blank studio poster (5.6 KB WebP) crossfaded seamlessly into live 3DGS canvas
  const posterEl = document.createElement('img');
  posterEl.className = 'pinoc-poster-img';
  posterEl.alt = '';
  posterEl.setAttribute('aria-hidden', 'true');
  posterEl.decoding = 'async';
  posterEl.src = theme === 'nocturne' ? POSTER_URLS.nocturne : POSTER_URLS.paper;
  posterEl.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:50% 50%;z-index:1;pointer-events:none;transition:opacity 280ms ease;opacity:1;';

  const canvas = document.createElement('canvas');
  canvas.dataset.pinocShowcase = '1';
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;z-index:2;opacity:0;transition:opacity 280ms ease;';
  canvas.setAttribute('aria-label', '三维真人融合数字分身，拖动旋转，滚轮或双指缩放');

  const statusEl = document.createElement('div');
  statusEl.style.cssText = 'position:absolute;left:50%;bottom:8px;transform:translateX(-50%);pointer-events:none;font:500 10.5px/1.2 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;padding:3px 8px;border-radius:999px;background:rgba(20,22,25,0.48);color:rgba(250,249,246,0.9);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);z-index:3;white-space:nowrap;opacity:0;transition:opacity 200ms ease;';
  statusEl.hidden = true;

  wrap.append(posterEl, canvas, statusEl);

  let controlsRoot = null;
  if (showControls) {
    controlsRoot = document.createElement('div');
    controlsRoot.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:4;';
    controlsRoot.innerHTML = `
      <div style="position:absolute;top:10px;right:10px;display:flex;gap:5px;pointer-events:auto">
        <button type="button" data-pinoc-crop="toggle" style="appearance:none;border:1px solid rgba(128,128,128,0.22);background:rgba(248,247,242,0.78);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:#1f2320;font-size:11px;font-weight:600;padding:4px 9px;border-radius:999px;cursor:pointer">看脸</button>
        <button type="button" data-pinoc-variant="toggle" style="appearance:none;border:1px solid rgba(128,128,128,0.22);background:rgba(248,247,242,0.78);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:#1f2320;font-size:11px;font-weight:600;padding:4px 9px;border-radius:999px;cursor:pointer">融合 v1</button>
      </div>
      <div data-pinoc-motions style="position:absolute;left:50%;bottom:10px;transform:translateX(-50%);display:flex;gap:3px;padding:3px;border-radius:999px;background:rgba(248,247,242,0.78);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(128,128,128,0.18);pointer-events:auto;max-width:calc(100% - 16px);overflow-x:auto;scrollbar-width:none">
        <button type="button" data-pinoc-mode="orbit" aria-pressed="true" style="appearance:none;border:0;background:#1f2421;color:#f8f7f2;font-size:11px;font-weight:600;padding:4px 9px;border-radius:999px;cursor:pointer;white-space:nowrap">环绕</button>
        <button type="button" data-pinoc-mode="idle" aria-pressed="false" style="appearance:none;border:0;background:transparent;color:#4a504b;font-size:11px;font-weight:600;padding:4px 9px;border-radius:999px;cursor:pointer;white-space:nowrap">待机</button>
        <button type="button" data-pinoc-mode="walk" aria-pressed="false" style="appearance:none;border:0;background:transparent;color:#4a504b;font-size:11px;font-weight:600;padding:4px 9px;border-radius:999px;cursor:pointer;white-space:nowrap">走路</button>
        <button type="button" data-pinoc-mode="run" aria-pressed="false" style="appearance:none;border:0;background:transparent;color:#4a504b;font-size:11px;font-weight:600;padding:4px 9px;border-radius:999px;cursor:pointer;white-space:nowrap">跑步</button>
        <button type="button" data-pinoc-mode="turn" aria-pressed="false" style="appearance:none;border:0;background:transparent;color:#4a504b;font-size:11px;font-weight:600;padding:4px 9px;border-radius:999px;cursor:pointer;white-space:nowrap">右转</button>
      </div>
    `;
    wrap.append(controlsRoot);
  }

  host.replaceChildren(wrap);

  let scene = null;
  let orbit = null;
  let contact = null;
  const models = {};
  const torsoRefs = new WeakMap();
  const clips = {};
  let active = null;
  let variant = initialVariant === 'original' ? 'original' : 'fusion';
  let mode = initialMode;
  let framing = initialCrop === 'face' ? 'face' : 'body';
  let time = 0;
  let live = true;
  let frontHeading = 0;
  let lastSortAt = 0;
  let switchingVariant = false;

  const cameraPresets = {
    body: { y: 0.92, distance: 3.58, pitch: 3 },
    face: { y: 1.70, distance: 0.66, pitch: 0 },
  };

  function resolveBgColor(tMode) {
    return tMode === 'nocturne'
      ? { r: 21 / 255, g: 24 / 255, b: 30 / 255, a: 1 }
      : { r: 242 / 255, g: 241 / 255, b: 236 / 255, a: 1 };
  }

  function applyTheme(tMode) {
    const bg = resolveBgColor(tMode);
    if (scene?.cameraEntity?.camera) {
      scene.cameraEntity.camera.clearColor = new Color(bg.r, bg.g, bg.b, bg.a);
    }
    if (posterEl?.isConnected) {
      posterEl.src = tMode === 'nocturne' ? POSTER_URLS.nocturne : POSTER_URLS.paper;
    }
  }

  function destroy() {
    if (disposed) return;
    disposed = true;
    cleanupFns.forEach((fn) => { try { fn(); } catch {} });
    cleanupFns.length = 0;
    try {
      Object.values(models).forEach((m) => m?.destroy?.());
    } catch {}
    try {
      scene?.destroy?.();
    } catch {}
    scene = null;
    orbit = null;
    active = null;
    wrap.remove();
  }

  function updateUiButtons() {
    if (!controlsRoot) return;
    for (const btn of controlsRoot.querySelectorAll('[data-pinoc-mode]')) {
      const on = btn.dataset.pinocMode === mode;
      btn.setAttribute('aria-pressed', String(on));
      btn.style.background = on ? '#1f2421' : 'transparent';
      btn.style.color = on ? '#f8f7f2' : '#4a504b';
    }
    const cropBtn = controlsRoot.querySelector('[data-pinoc-crop]');
    if (cropBtn) cropBtn.textContent = framing === 'face' ? '看全身' : '看脸';
    const varBtn = controlsRoot.querySelector('[data-pinoc-variant]');
    if (varBtn) varBtn.textContent = switchingVariant ? '切换中…' : (variant === 'fusion' ? '融合 v1' : 'PINOC 原版');
  }

  async function ensureClipLoaded(name) {
    if (!CLIP_URLS[name]) return null;
    if (clips[name]) return clips[name];
    const clipUrl = await fetchCachedClipUrl(name);
    if (disposed || !scene || scene.destroyed) return null;
    const anim = await Animation.loadGlb(scene, clipUrl, name);
    if (anim && !disposed) clips[name] = anim;
    return anim;
  }

  function applyPose(nextMode, seconds) {
    if (!active) return;
    mode = nextMode;
    time = seconds;
    const arm = active.armature;
    const still = mode === 'idle' || mode === 'orbit';
    const clipName = still ? 'turn' : mode;
    if (!clips[clipName]) return;
    if (active.currentAnimationName !== clipName) {
      active.playAnimation(clipName, { loop: true, rootMotion: false });
      arm.endCrossfade();
    }
    active.playbackSpeed = 0;
    active.animationTime = still ? 0 : (Math.max(0, seconds) * 30) % Math.max(1, clips[clipName].numFrames - 1);
    arm.forcePoseRefresh();
    const feet = ['foot_l', 'foot_r'].map((n) => getBonePos(active, n));
    if (contact && feet.every(Boolean)) {
      contact(feet.map(([x, y, z]) => [x, Math.max(0, y - 0.075), z]));
    }
  }

  function setCamera(crop, { yaw, relative = false } = {}) {
    if (!orbit || !active) return;
    framing = crop === 'face' ? 'face' : 'body';
    const p = cameraPresets[framing];
    const neck = getBonePos(active, 'neck_01');
    const [tx, ty, tz] = framing === 'face' && neck
      ? [neck[0], neck[1] + p.y - 1.55, neck[2]]
      : [0, p.y, 0];
    orbit.target.set(tx, ty, tz);
    orbit.distance = p.distance;
    orbit.pitch = p.pitch;
    if (yaw !== undefined) {
      const h = relative ? measureHeadingDeg(active, torsoRefs.get(active)) : frontHeading;
      orbit.yaw = yaw + 90 + h;
    }
    orbit.update();
    syncSplatSort(scene, active);
  }

  async function ensureVariantLoaded(name) {
    if (models[name]) return models[name];
    const bytes = await fetchCachedBytes(MODEL_URLS[name]);
    if (disposed || !scene || scene.destroyed) return null;
    const actor = await Character.loadVsplat(scene, bytes, { name });
    if (disposed || !scene || scene.destroyed) {
      actor?.destroy?.();
      return null;
    }
    actor.disableAutoUpdate();
    const ref = captureTorsoReference(actor);
    if (ref) torsoRefs.set(actor, ref);
    actor.setActive(false);
    models[name] = actor;
    return actor;
  }

  async function selectVariant(name) {
    const target = name === 'original' ? 'original' : 'fusion';
    if (switchingVariant) return;
    switchingVariant = true;
    updateUiButtons();
    try {
      const actor = await ensureVariantLoaded(target);
      if (!actor || disposed) return;
      active?.setActive(false);
      active = actor;
      variant = target;
      active.setActive(true);
      applyPose(mode, time);
      frontHeading = measureHeadingDeg(active, torsoRefs.get(active));
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!disposed) syncSplatSort(scene, active);
      }));
    } finally {
      switchingVariant = false;
      updateUiButtons();
    }
  }

  try {
    const bg = resolveBgColor(theme);
    const defaultCap = showControls ? 2.2 : 1.75;
    const resolvedDpr = Number.isFinite(maxPixelRatio)
      ? Math.max(1, Math.min(maxPixelRatio, window.devicePixelRatio || 1))
      : Math.min(Math.max(window.devicePixelRatio || 1, 1.25), defaultCap);
    scene = await Scene.create(canvas, {
      backend: 'webgl',
      preserveDrawingBuffer: true,
      antialias: true,
      depth: true,
      fov: 33,
      maxPixelRatio: resolvedDpr,
      bgColor: bg,
    });
    if (disposed) {
      scene?.destroy?.();
      return null;
    }
    orbit = new OrbitControls({
      yaw: 90,
      pitch: 3,
      distance: 3.58,
      target: { x: 0, y: 0.92, z: 0 },
      distanceRange: [0.35, 6.8],
      pitchRange: [-60, 72],
    });
    orbit.attach({ canvas, cameraEntity: scene.cameraEntity });
    scene.start();
    contact = createContactShade(scene.app, 2, 0.34);

    // Load only the initial required clip (`turn.glb`, 452 KB) alongside the active variant.
    // Skips 1.92 MB of unused walk/run GLBs until explicitly requested.
    const initialClipNames = mode === 'walk' || mode === 'run' ? ['turn', mode] : ['turn'];
    await Promise.all([
      ensureVariantLoaded(variant),
      Promise.all(initialClipNames.map((name) => ensureClipLoaded(name))),
    ]);
    if (disposed || !scene || scene.destroyed) {
      destroy();
      return null;
    }

    active = models[variant];
    active.setActive(true);
    applyPose('idle', 0);
    frontHeading = measureHeadingDeg(active, torsoRefs.get(active));
    applyPose(mode, 0);
    setCamera(framing, { yaw: 0 });
    updateUiButtons();

    listen(canvas, 'pointerdown', () => {
      if (mode === 'orbit') {
        mode = 'idle';
        applyPose('idle', 0);
        updateUiButtons();
      }
    }, { capture: true });
    listen(canvas, 'wheel', () => {
      if (mode === 'orbit') {
        mode = 'idle';
        applyPose('idle', 0);
        updateUiButtons();
      }
    }, { passive: true, capture: true });
    listen(canvas, 'webglcontextlost', (e) => {
      e.preventDefault();
      onError?.(new Error('WebGL context lost'));
    });

    if (controlsRoot) {
      listen(controlsRoot, 'click', async (e) => {
        const modeBtn = e.target.closest('[data-pinoc-mode]');
        if (modeBtn) {
          const next = modeBtn.dataset.pinocMode;
          if (CLIP_URLS[next] && !clips[next]) {
            await ensureClipLoaded(next).catch(() => {});
            if (disposed) return;
          }
          applyPose(next, 0);
          if (Object.hasOwn(clips, next)) {
            setCamera('body', { yaw: next === 'turn' ? 12 : 28, relative: true });
          } else {
            setCamera(framing, { yaw: 0 });
          }
          live = true;
          updateUiButtons();
          return;
        }
        if (e.target.closest('[data-pinoc-crop]')) {
          const nextCrop = framing === 'face' ? 'body' : 'face';
          if (nextCrop === 'face' && mode === 'orbit') {
            applyPose('idle', 0);
          }
          setCamera(nextCrop, nextCrop === 'face' ? { yaw: 0 } : {});
          updateUiButtons();
          return;
        }
        if (e.target.closest('[data-pinoc-variant]')) {
          selectVariant(variant === 'fusion' ? 'original' : 'fusion');
        }
      });
    }

    scene.app.on('update', (dt) => {
      if (disposed || !active) return;
      const elapsed = Math.min(dt, 0.10);
      const now = performance.now();
      if (live) {
        if (mode === 'orbit') {
          orbit.yaw += elapsed * 13;
          time += elapsed;
          if (now - lastSortAt > 85) {
            lastSortAt = now;
            syncSplatSort(scene, active, false);
          }
        } else if (Object.hasOwn(clips, mode)) {
          applyPose(mode, time + elapsed);
          if (now - lastSortAt > 65) {
            lastSortAt = now;
            syncSplatSort(scene, active);
          }
        }
      }
      if (live && Object.hasOwn(clips, mode) && framing === 'face') {
        const neck = getBonePos(active, 'neck_01');
        if (neck) orbit.target.set(neck[0], neck[1] + cameraPresets.face.y - 1.55, neck[2]);
      }
      orbit.update();
    });

    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (disposed) return;
      syncSplatSort(scene, active);
      statusEl.style.display = 'none';
      statusEl.remove();
      canvas.style.opacity = '1';
      posterEl.style.opacity = '0';
      setTimeout(() => {
        try { posterEl.remove(); } catch {}
      }, 320);
      wrap.dataset.ready = 'true';
      onState?.({ state: 'ready', variant, mode, framing, splats: active?.splat?.asset?.resource?.numSplats || 0 });
      onReady?.();
    }));

    return {
      canvas,
      setTheme: applyTheme,
      setMode: async (next) => {
        if (CLIP_URLS[next] && !clips[next]) {
          await ensureClipLoaded(next).catch(() => {});
          if (disposed) return;
        }
        applyPose(next, 0);
        if (Object.hasOwn(clips, next)) {
          setCamera('body', { yaw: next === 'turn' ? 12 : 28, relative: true });
        } else {
          setCamera(framing, { yaw: 0 });
        }
        live = true;
        updateUiButtons();
      },
      setCrop: (next) => {
        const targetCrop = next === 'face' ? 'face' : 'body';
        if (targetCrop === 'face' && mode === 'orbit') {
          applyPose('idle', 0);
        }
        setCamera(targetCrop, targetCrop === 'face' ? { yaw: 0 } : {});
        updateUiButtons();
      },
      setVariant: (next) => selectVariant(next),
      getState: () => ({ mode, framing, variant }),
      setLoadout: () => {},
      destroy,
    };
  } catch (err) {
    destroy();
    onError?.(err);
    return null;
  }
}

/**
 * Synchronized Transparent 3DGS Avatar Overlay for Three.js 3D Scenes.
 *
 * Mounts a transparent PlayCanvas canvas over the host scene and mirrors Three.js camera
 * projection + player transform + locomotion every frame, keeping all existing scene physics,
 * navmesh, footprints, audio, and UI 100% intact.
 */
export function createPinocSceneOverlay(host, {
  baseCanvas = null,
  variant = 'auto',
  zIndex = 2,
  facingOffsetDeg = 0,
  scale = 1,
  shadowStrength = 0.30,
  tint = null,
  tintStrength = 0,
  onReady,
  onFallback,
} = {}) {
  if (!host || !isPinocAvatarPreferred()) {
    onFallback?.('disabled-or-unsupported');
    return null;
  }

  let disposed = false;
  let ready = false;
  let active = null;
  let scene = null;
  let contact = null;
  const clips = {};
  const clipHeadings = {};
  let torsoRef = null;
  let frontHeadingDeg = 0;
  let currentMode = 'idle';
  let animTime = 0;
  let lastSortAt = 0;
  let lastCamYaw = NaN;
  let lastVisible = false;
  let suspended = false;
  let currentTint = tint;
  let currentTintStrength = tintStrength;
  let initializedTransform = false;
  let lastYDeg = NaN;
  let lastScale = 1;
  let lastCamSig = [NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN];
  let settleFrames = 0;
  let flushTimer = 0;

  const pcQuat = new Quat();
  const invRotQuat = new Quat();
  const relCamQuat = new Quat();
  const relCamPos = new Vec3();
  const canvas = document.createElement('canvas');
  canvas.dataset.pinocOverlay = 'loading';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = `position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:${zIndex};background:transparent;`;

  if (baseCanvas && baseCanvas.parentElement === host) {
    baseCanvas.insertAdjacentElement('afterend', canvas);
  } else {
    host.append(canvas);
  }

  const resolvedVariant = resolveDefaultSceneVariant(variant);
  const isCoarse = Boolean(window?.matchMedia?.('(pointer: coarse)')?.matches);

  function clearTransparent() {
    try {
      const gl = scene?.graphicsDevice?.gl;
      if (gl) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      }
    } catch {}
  }

  function hasPendingOrReadySort() {
    const director = scene?.app?.renderer?.gsplatDirector;
    for (const view of director?.camerasMap?.values() ?? []) {
      for (const layer of view.layersMap?.values() ?? []) {
        const m = layer.gsplatManager;
        if (m?.hasPendingSort || (m?.sortNeeded && (!m.cpuSorter || m.cpuSorter.jobsInFlight === 0))) {
          return true;
        }
      }
    }
    return false;
  }

  let flushing = false;
  let pendingSortFlushes = 0;
  function scheduleFlush(delayMs = 16) {
    if (flushTimer || disposed) return;
    flushTimer = window.setTimeout(() => {
      flushTimer = 0;
      if (flushing || disposed || !ready || !lastVisible || !scene?.app || scene.destroyed) return;
      if (scene.app.renderNextFrame || hasPendingOrReadySort()) {
        flushing = true;
        try {
          scene.app.render();
          scene.app.renderNextFrame = false;
        } catch {} finally {
          flushing = false;
        }
      }
    }, delayMs);
  }

  function requestDraw(frames = 1) {
    settleFrames = Math.max(settleFrames, frames);
    if (scene?.app && !scene.destroyed) {
      scene.app.renderNextFrame = true;
    }
  }

  function applyTintInternal(color, strength) {
    const changed = !currentTint
      || Math.abs((currentTint[0] ?? currentTint.r ?? 1) - (color?.[0] ?? color?.r ?? 1)) > 0.01
      || Math.abs((currentTint[1] ?? currentTint.g ?? 1) - (color?.[1] ?? color?.g ?? 1)) > 0.01
      || Math.abs((currentTint[2] ?? currentTint.b ?? 1) - (color?.[2] ?? color?.b ?? 1)) > 0.01
      || Math.abs(currentTintStrength - strength) > 0.01;
    currentTint = color;
    currentTintStrength = strength;
    if (!active || !color || !(strength > 0)) return false;
    if (!changed && initializedTransform) return false;
    try {
      active.setTint(Math.max(0, Math.min(0.45, strength)), {
        r: color[0] ?? color.r ?? 1,
        g: color[1] ?? color.g ?? 1,
        b: color[2] ?? color.b ?? 1,
      });
      requestDraw(1);
      return true;
    } catch {
      return false;
    }
  }

  function applyLocomotion(speedMps, turnRate, dt, forceClip = null, forceRefresh = false) {
    if (!active) return false;
    const targetMode = forceClip && (forceClip === 'idle' || clips[forceClip])
      ? forceClip
      : (speedMps > 2.25
        ? 'run'
        : (speedMps > 0.065
          ? 'walk'
          : (Math.abs(turnRate || 0) > 0.45 ? 'turn' : 'idle')));

    const arm = active.armature;
    const isStill = targetMode === 'idle';
    const clipName = isStill ? 'turn' : targetMode;
    const clip = clips[clipName];
    if (!clip) return false;

    const clipChanged = active.currentAnimationName !== clipName;
    const modeChanged = currentMode !== targetMode;
    if (isStill && !clipChanged && !modeChanged && !forceRefresh) {
      return false;
    }

    if (clipChanged) {
      active.playAnimation(clipName, { loop: true, rootMotion: false });
      arm.endCrossfade();
      if (currentMode === 'idle' && !isStill) animTime = 0;
    }
    currentMode = targetMode;
    active.playbackSpeed = 0;
    if (isStill) {
      active.animationTime = 0;
    } else {
      const rate = targetMode === 'run'
        ? Math.max(0.75, Math.min(1.55, speedMps / 3.0))
        : (targetMode === 'walk'
          ? Math.max(0.55, Math.min(1.65, speedMps / 1.32))
          : 1.0);
      animTime += Math.min(0.08, Math.max(0, dt || 0.016)) * rate;
      active.animationTime = (animTime * 30) % Math.max(1, clip.numFrames - 1);
    }
    arm.forcePoseRefresh();
    return true;
  }

  function sync(frame = {}) {
    if (disposed || !ready || !scene || !active || scene.destroyed) return;
    const vis = frame.visible !== false;
    if (!vis) {
      if (lastVisible) {
        lastVisible = false;
        active.setActive(false);
        if (contact) contact([[0, 10, 0], [0, 10, 0]]);
        clearTransparent();
        if (scene.app) {
          scene.app.autoRender = false;
          scene.app.renderNextFrame = false;
        }
        suspended = true;
        canvas.style.opacity = '0';
      }
      return;
    }

    let needsRender = settleFrames > 0;
    let becameVisible = false;
    if (!lastVisible) {
      lastVisible = true;
      becameVisible = true;
      suspended = false;
      canvas.style.opacity = '1';
      active.setActive(true);
      lastSortAt = 0;
      settleFrames = 1;
      needsRender = true;
    }

    // Player-origin & player-heading relative space:
    // Keep actor FOREVER at position (0, 0, 0) & rotation (0, 0, 0) (matching standalone PINOC viewer!)
    // and transform the PlayCanvas camera by R_y(-yDeg) * (camPos - playerPos, camQuat).
    // This guarantees 100% bit-exact projection + zero float32 jitter + 360-degree depth-accurate CPU splat sorting!
    const pos = frame.playerPos;
    const px = Array.isArray(pos) ? pos[0] : (pos?.x ?? 0);
    const py = Array.isArray(pos) ? pos[1] : (pos?.y ?? 0);
    const pz = Array.isArray(pos) ? pos[2] : (pos?.z ?? 0);

    if (!initializedTransform) {
      active.setPosition(0, 0, 0);
      active.setRotation(0, 0, 0);
      initializedTransform = true;
      needsRender = true;
    }

    const yawRad = Number(frame.playerYawRad) || 0;
    const extraOffset = Number.isFinite(frame.facingOffsetDeg) ? frame.facingOffsetDeg : facingOffsetDeg;
    const activeHeading = clipHeadings[active.currentAnimationName] ?? frontHeadingDeg;
    const yDeg = (yawRad * 180) / Math.PI - 90 - activeHeading + extraOffset;
    if (!Number.isFinite(lastYDeg) || Math.abs(yDeg - lastYDeg) > 0.04) {
      lastYDeg = yDeg;
      needsRender = true;
    }
    invRotQuat.setFromEulerAngles(0, -yDeg, 0);

    // 1. Mirror Three.js camera 1:1 into actor-local PlayCanvas camera space
    const camEntity = scene.cameraEntity;
    const camComp = camEntity?.camera;
    if (camEntity && camComp) {
      const threeCam = frame.camera;
      let cx = 0, cy = 0, cz = 0, qx = 0, qy = 0, qz = 0, qw = 1, fovVal = camComp.fov;
      let hasCam = false;
      if (threeCam) {
        const p = threeCam.position;
        const q = threeCam.quaternion;
        relCamPos.set(p.x - px, p.y - py, p.z - pz);
        invRotQuat.transformVector(relCamPos, relCamPos);
        pcQuat.set(q.x, q.y, q.z, q.w);
        relCamQuat.mul2(invRotQuat, pcQuat);
        cx = relCamPos.x; cy = relCamPos.y; cz = relCamPos.z;
        qx = relCamQuat.x; qy = relCamQuat.y; qz = relCamQuat.z; qw = relCamQuat.w;
        fovVal = Number.isFinite(threeCam.fov) ? threeCam.fov : camComp.fov;
        hasCam = true;
      } else if (frame.cameraPos && frame.cameraQuat) {
        relCamPos.set(frame.cameraPos[0] - px, frame.cameraPos[1] - py, frame.cameraPos[2] - pz);
        invRotQuat.transformVector(relCamPos, relCamPos);
        pcQuat.set(frame.cameraQuat[0], frame.cameraQuat[1], frame.cameraQuat[2], frame.cameraQuat[3]);
        relCamQuat.mul2(invRotQuat, pcQuat);
        cx = relCamPos.x; cy = relCamPos.y; cz = relCamPos.z;
        qx = relCamQuat.x; qy = relCamQuat.y; qz = relCamQuat.z; qw = relCamQuat.w;
        fovVal = Number.isFinite(frame.fovDeg) ? frame.fovDeg : camComp.fov;
        hasCam = true;
      }
      if (hasCam) {
        const camDiff = Math.abs(cx - lastCamSig[0]) + Math.abs(cy - lastCamSig[1]) + Math.abs(cz - lastCamSig[2])
          + Math.abs(qx - lastCamSig[3]) + Math.abs(qy - lastCamSig[4]) + Math.abs(qz - lastCamSig[5]) + Math.abs(qw - lastCamSig[6])
          + Math.abs(fovVal - lastCamSig[7]) * 0.1;
        if (!Number.isFinite(camDiff) || camDiff > 0.0008 || becameVisible) {
          camEntity.setPosition(cx, cy, cz);
          relCamQuat.set(qx, qy, qz, qw);
          camEntity.setRotation(relCamQuat);
          if (Math.abs(camComp.fov - fovVal) > 0.02) camComp.fov = fovVal;
          camComp.nearClip = 0.05;
          camComp.farClip = 80;
          lastCamSig = [cx, cy, cz, qx, qy, qz, qw, fovVal];
          needsRender = true;
        }
      }
    }

    const s = Number.isFinite(frame.scale) ? frame.scale : scale;
    if (s !== lastScale) {
      active.setScale(s, s, s);
      lastScale = s;
      needsRender = true;
    }

    if (frame.tint && Number.isFinite(frame.tintStrength)) {
      if (applyTintInternal(frame.tint, frame.tintStrength)) needsRender = true;
    }

    // 3. Drive locomotion clips (skipped when idle & unchanged -> 0% CPU bone refresh!)
    const speedMps = Number(frame.speedMps) || 0;
    const poseUpdated = applyLocomotion(speedMps, frame.turnRate || 0, frame.dt || 0.016, frame.forceClip || null, becameVisible);
    if (poseUpdated) needsRender = true;

    // 4. Ground contact shadow directly beneath both feet at local ground plane y = 0
    if (contact && shadowStrength > 0 && (poseUpdated || becameVisible || settleFrames > 0)) {
      const fl = getBonePos(active, 'foot_l');
      const fr = getBonePos(active, 'foot_r');
      if (fl && fr) {
        contact([
          [fl[0], Math.max(0, fl[1] - 0.075), fl[2], 0],
          [fr[0], Math.max(0, fr[1] - 0.075), fr[2], 0],
        ]);
      }
    }

    if (!needsRender) {
      if (frame.immediate && (scene.app?.renderNextFrame || hasPendingOrReadySort())) {
        renderNow();
      }
      return;
    }

    // 5. Upload skinned centers only when skeleton pose or visibility changed;
    // camera-only rotations are detected automatically by PlayCanvas testCameraMovedForSort().
    const now = performance.now();
    const camYaw = camEntity ? Math.atan2(camEntity.forward.x, camEntity.forward.z) : 0;
    const camDelta = Number.isFinite(lastCamYaw) ? Math.abs(normalizeAngleRad(camYaw - lastCamYaw)) : Math.PI;
    const isMoving = speedMps > 0.065 || currentMode !== 'idle';
    if (becameVisible || lastSortAt === 0 || (poseUpdated && isMoving && now - lastSortAt > 65)) {
      lastSortAt = now;
      lastCamYaw = camYaw;
      syncSplatSort(scene, active, true);
    } else if (camDelta > 0.06) {
      lastCamYaw = camYaw;
    }

    if (settleFrames > 0) settleFrames--;
    if (scene.app) {
      scene.app.autoRender = false;
      pendingSortFlushes = Math.max(pendingSortFlushes, 2);
      if (frame.immediate) {
        try {
          scene.app.render();
          scene.app.renderNextFrame = false;
        } catch {}
      } else {
        scene.app.renderNextFrame = true;
        if (becameVisible || camDelta > 0.25) {
          scheduleFlush(20);
        }
      }
    }
  }

  function renderNow() {
    if (disposed || !ready || !scene?.app || scene.destroyed || !lastVisible) return;
    try {
      scene.app.render();
      scene.app.renderNextFrame = false;
    } catch {}
  }

  function destroy() {
    if (disposed) return;
    disposed = true;
    ready = false;
    pendingSortFlushes = 0;
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = 0;
    }
    try {
      if (window.__mocklifePinocOverlay === api) window.__mocklifePinocOverlay = null;
    } catch {}
    try { active?.destroy?.(); } catch {}
    try { scene?.destroy?.(); } catch {}
    active = null;
    scene = null;
    contact = null;
    canvas.remove();
  }

  const api = {
    canvas,
    get ready() { return ready; },
    get variant() { return resolvedVariant; },
    sync,
    renderNow,
    setTint: applyTintInternal,
    destroy,
  };

  try {
    window.__mocklifePinocOverlay = api;
  } catch {}

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    ready = false;
    canvas.dataset.pinocOverlay = 'lost';
    canvas.style.opacity = '0';
    onFallback?.('webglcontextlost');
  });

  // Async background init (never blocks host scene boot)
  (async () => {
    try {
      scene = await Scene.create(canvas, {
        backend: 'webgl',
        preserveDrawingBuffer: true,
        antialias: false,
        depth: true,
        subPixelCull: false,
        fov: 52,
        near: 0.08,
        far: 500,
        maxPixelRatio: Math.min(window.devicePixelRatio || 1, isCoarse ? 1.0 : 1.25),
        bgColor: { r: 0, g: 0, b: 0, a: 0 },
      });
      if (disposed || !scene || scene.destroyed) {
        scene?.destroy?.();
        return;
      }
      if (scene.cameraEntity?.camera) {
        scene.cameraEntity.camera.clearColor = new Color(0, 0, 0, 0);
      }
      scene.start();
      if (scene.app) {
        scene.app.autoRender = false;
        scene.app.scene?.on?.('gsplat:sorted', () => {
          if (!disposed && ready && lastVisible && scene?.app && !scene.destroyed) {
            scene.app.renderNextFrame = true;
            if (pendingSortFlushes > 0) {
              pendingSortFlushes--;
              scheduleFlush(16);
            }
          }
        });
        scene.app.on('update', () => {
          if (disposed || !ready || !lastVisible || !scene?.app || scene.destroyed) return;
          if (hasPendingOrReadySort()) {
            scene.app.renderNextFrame = true;
          }
        });
      }
      if (shadowStrength > 0) {
        contact = createContactShade(scene.app, 2, shadowStrength);
      }

      const [modelBytes, clipEntries] = await Promise.all([
        fetchCachedBytes(MODEL_URLS[resolvedVariant]),
        Promise.all(Object.keys(CLIP_URLS).map(async (name) => {
          const url = await fetchCachedClipUrl(name);
          if (disposed || !scene || scene.destroyed) return [name, null];
          const anim = await Animation.loadGlb(scene, url, name);
          return [name, anim];
        })),
      ]);
      if (disposed || !scene || scene.destroyed) {
        destroy();
        return;
      }
      for (const [name, anim] of clipEntries) {
        if (anim) clips[name] = anim;
      }

      active = await Character.loadVsplat(scene, modelBytes, { name: resolvedVariant });
      if (disposed || !scene || scene.destroyed) {
        active?.destroy?.();
        destroy();
        return;
      }
      active.disableAutoUpdate();
      torsoRef = captureTorsoReference(active);
      active.setActive(true);
      for (const clipName of ['walk', 'run', 'turn']) {
        if (!clips[clipName]) continue;
        active.playAnimation(clipName, { loop: true, rootMotion: false });
        active.armature.endCrossfade();
        active.playbackSpeed = 0;
        active.animationTime = 0;
        active.armature.forcePoseRefresh();
        clipHeadings[clipName] = measureHeadingDeg(active, torsoRef);
      }
      frontHeadingDeg = clipHeadings.turn ?? clipHeadings.walk ?? 0;
      if (currentTint && currentTintStrength > 0) {
        applyTintInternal(currentTint, currentTintStrength);
      }
      applyLocomotion(0, 0, 0, 'idle');
      syncSplatSort(scene, active);

      ready = true;
      canvas.dataset.pinocOverlay = 'ready';
      canvas.dataset.pinocVariant = resolvedVariant;
      canvas.dataset.pinocSplats = String(active?.splat?.asset?.resource?.numSplats || 0);
      onReady?.(api);
    } catch (err) {
      if (!disposed) {
        console.warn('[PinocOverlay] Falling back to legacy avatar:', err);
        canvas.dataset.pinocOverlay = 'fallback';
        canvas.style.opacity = '0';
        destroy();
        onFallback?.(err?.message || 'load-failed');
      }
    }
  })();

  return api;
}

/**
 * Composite any live PINOC overlay canvas found in a document onto a 2D capture canvas.
 */
export function compositePinocOverlayOntoContext(ctx, width, height, doc = document) {
  if (!ctx || !doc) return false;
  const overlays = doc.querySelectorAll('canvas[data-pinoc-overlay="ready"]');
  let drawn = false;
  for (const ov of overlays) {
    if (ov.style.opacity === '0' || !ov.width || !ov.height) continue;
    try {
      ctx.drawImage(ov, 0, 0, width, height);
      drawn = true;
    } catch {}
  }
  return drawn;
}
