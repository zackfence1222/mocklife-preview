import { createDisposableScope } from '../../core/disposable.mjs';
import { defineExperienceDriver } from '../../registries/gameplay-registry.mjs';
import { resolveDefaultViewMode } from '../../engine/real-scene-runtime/view-mode-policy.mjs';

/**
 * Generation C Unified Real-Scene Experience Driver (`id: 'real-scene'`).
 * Zero top-level `'three'` or DOM imports so Node.js contract tests import cleanly.
 * Lazy-imports `../../engine/real-scene-runtime/index.mjs` inside `mount()`.
 */
export const realSceneDriver = defineExperienceDriver({
  id: 'real-scene',
  kind: 'roam',
  title: '次世代实景漫游',
  supportsGuidedCruise: true,
  supportsViewToggle: true,

  async mount(container, context = {}) {
    const scope = createDisposableScope();
    const {
      destination = null,
      place = null,
      experience = null,
      fieldVisit = null,
      cameraSpec = null,
      loadout = null,
      loadoutSnapshot = null,
      storage = undefined,
      qualityTier = undefined,
      viewMode = null,
      muted = undefined,
      audioMuted = undefined,
      onEntryBlockFullQualityReady = null,
      onFirstFrameRendered = null,
      onPoseChange = null,
      onDiscoveryNear = null,
      onDiscoveryCollected = null,
      onDiscoveryProgress = null,
      onDiscoveryComplete = null,
      onReady = null,
      onTelemetry = null,
      onGuidedStateChange = null,
      onViewModeChange = null,
      onError = null,
      __runtimeLoader = null,
    } = context;

    const targetPlace = destination || place;
    const sceneId = experience?.sceneId || targetPlace?.id || 'paris';
    const sceneManifestUrl =
      experience?.sceneManifestUrl ||
      context.sceneManifestUrl ||
      `./scene-visits/v3/${sceneId}/scene-v2.json`;

    const viewport = typeof document !== 'undefined' ? document.createElement('div') : null;
    if (viewport && container) {
      viewport.className = 'ml-real-scene-viewport';
      viewport.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;touch-action:none;';
      if (typeof container.replaceChildren === 'function') {
        container.replaceChildren(viewport);
      } else if (typeof container.appendChild === 'function') {
        container.appendChild(viewport);
      }
    }

    const runtimeMod = __runtimeLoader
      ? await __runtimeLoader()
      : await import('../../engine/real-scene-runtime/index.mjs');

    if (scope.disposed) {
      return createNoopController();
    }

    let isPaused = false;
    let isGuiding = false;
    let lastReportedViewMode = null;
    let latestPose = null;
    let runtime = null;

    const resolveActiveViewMode = (info) =>
      info?.viewMode ||
      runtime?.getViewMode?.() ||
      resolveDefaultViewMode({
        manifest: context.sceneManifest || null,
        place: targetPlace,
        experience,
        override: viewMode,
      });

    const syncReportedViewMode = (info) => {
      const vm = resolveActiveViewMode(info);
      if (vm && vm !== lastReportedViewMode) {
        lastReportedViewMode = vm;
        onViewModeChange?.(vm);
      }
      return vm;
    };

    const emitTelemetry = (pose, runtimeInstance) => {
      const stats = runtimeInstance?.getStats?.() || {};
      const dist = Math.round(stats.stationM || pose?.stationM || 0);
      const discovery = stats.discovery || runtimeInstance?.getDiscoveryProgress?.();
      onTelemetry?.({
        stageLabel: targetPlace?.shortName || targetPlace?.name || runtimeInstance?.manifest?.title || sceneId,
        elevationLabel: discovery?.total
          ? `${discovery.discoveredIds.length} / ${discovery.total} 机位已发现`
          : `已漫步 ${dist} m`,
        elevationM: experience?.elevationM ?? targetPlace?.elevationM ?? null,
        vistaLabel: runtimeInstance?.manifest?.vista?.label || experience?.vistaLabel || '',
        viewMode: runtimeInstance?.getViewMode?.() || lastReportedViewMode || resolveActiveViewMode(),
        discovery,
      });
    };

    runtime = await runtimeMod.mountRealScene(viewport || container, {
      sceneManifestUrl,
      sceneManifest: context.sceneManifest || null,
      destination: targetPlace,
      place: targetPlace,
      experience,
      fieldVisit,
      cameraSpec,
      loadout,
      loadoutSnapshot,
      storage,
      qualityTier,
      viewMode,
      muted,
      audioMuted,
      onEntryBlockFullQualityReady(info) {
        latestPose = info?.pose || latestPose;
        syncReportedViewMode(info);
        onEntryBlockFullQualityReady?.(info);
      },
      onFirstFrameRendered(info) {
        latestPose = info?.pose || null;
        onFirstFrameRendered?.(info);
      },
      onPoseChange(pose) {
        latestPose = pose;
        onPoseChange?.(pose);
        emitTelemetry(pose, runtime);
      },
      onDiscoveryNear(pt) {
        onDiscoveryNear?.(pt);
      },
      onDiscoveryCollected(payload) {
        onDiscoveryCollected?.(payload);
      },
      onDiscoveryProgress(progress) {
        onDiscoveryProgress?.(progress);
        emitTelemetry(latestPose, runtime);
      },
      onDiscoveryComplete(detail) {
        onDiscoveryComplete?.(detail);
      },
      onReady(info) {
        syncReportedViewMode(info);
        onReady?.(info);
      },
      onError(err) {
        onError?.(err);
      },
    });

    if (!runtime || scope.disposed) {
      runtime?.dispose?.();
      viewport?.remove?.();
      return createNoopController();
    }

    syncReportedViewMode();
    scope.add(() => runtime.dispose?.());

    // Bind pointer, pinch, wheel, keyboard, and ResizeObserver inside DisposableScope
    if (viewport && typeof window !== 'undefined') {
      const activePointers = new Map();
      let pinchSpan = 0;
      let tapStart = null;
      let pointerDragged = false;

      const pointerSpan = () => {
        const pts = [...activePointers.values()];
        if (pts.length < 2) return 0;
        return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      };

      scope.listen(viewport, 'pointerdown', (e) => {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activePointers.size === 1 && e.isPrimary !== false) {
          tapStart = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now() };
          pointerDragged = false;
        } else {
          tapStart = null;
        }
        if (activePointers.size >= 2) {
          pinchSpan = pointerSpan();
          runtime.cancelWalkToPoint?.('pinch');
        }
        try { viewport.setPointerCapture?.(e.pointerId); } catch {}
      });

      scope.listen(viewport, 'pointermove', (e) => {
        const prev = activePointers.get(e.pointerId);
        if (!prev || isPaused) return;
        const dx = e.clientX - prev.x;
        const dy = e.clientY - prev.y;
        prev.x = e.clientX;
        prev.y = e.clientY;
        if (activePointers.size >= 2) {
          const nextSpan = pointerSpan();
          if (pinchSpan > 8 && nextSpan > 8) {
            const factor = Math.pow(pinchSpan / nextSpan, 1.35);
            runtime.zoomBy?.(Math.max(0.82, Math.min(1.22, factor)));
          }
          pinchSpan = nextSpan;
        } else {
          if (tapStart && tapStart.pointerId === e.pointerId) {
            const totalMoved = Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y);
            if (totalMoved > 4) pointerDragged = true;
          }
          if (pointerDragged || Math.hypot(dx, dy) > 1.5) {
            runtime.cancelWalkToPoint?.('pointer-drag');
            runtime.look?.(dx, dy);
          }
        }
      });

      for (const evName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        scope.listen(viewport, evName, (e) => {
          const wasPrimaryTap = evName === 'pointerup' && !isPaused && tapStart && tapStart.pointerId === e.pointerId && !pointerDragged;
          const dt = tapStart ? Date.now() - tapStart.t : 9999;
          const dist = tapStart ? Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) : 9999;
          activePointers.delete(e.pointerId);
          if (tapStart && tapStart.pointerId === e.pointerId) tapStart = null;
          pinchSpan = activePointers.size >= 2 ? pointerSpan() : 0;

          if (wasPrimaryTap && dt < 320 && dist <= 5 && activePointers.size === 0) {
            const rect = viewport.getBoundingClientRect?.();
            if (rect && rect.width > 0 && rect.height > 0) {
              const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
              const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
              const picked = runtime.pickWalkablePoint?.(ndcX, ndcY);
              if (picked?.point) {
                e.stopPropagation?.();
                if (isGuiding) {
                  isGuiding = false;
                  runtime.setCruise?.(false);
                  onGuidedStateChange?.(false);
                }
                runtime.walkToPoint?.(picked.point);
              }
            }
          }
        });
      }

      scope.listen(viewport, 'wheel', (e) => {
        if (isPaused) return;
        e.preventDefault();
        runtime.zoomBy?.(Math.exp(Math.max(-450, Math.min(450, e.deltaY)) * 0.0035));
      }, { passive: false });

      const keys = new Set();
      const syncKeys = () => {
        if (isPaused) {
          runtime.setMoveInput?.(0, 0, false);
          return;
        }
        const hx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
        const hy = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
        if (hx || hy) {
          runtime.cancelWalkToPoint?.('keyboard');
          if (isGuiding) {
            isGuiding = false;
            runtime.setCruise?.(false);
            onGuidedStateChange?.(false);
          }
          const n = Math.max(1, Math.hypot(hx, hy));
          runtime.setMoveInput?.(hx / n, hy / n, keys.has('ShiftLeft') || keys.has('ShiftRight'));
        } else if (!isGuiding) {
          runtime.setMoveInput?.(0, 0, false);
        }
      };

      scope.listen(window, 'keydown', (e) => {
        if (isPaused || document.querySelector?.('.ml-modal-backdrop, .ml-lightbox')) return;
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
          keys.add(e.code);
          syncKeys();
        }
      });
      scope.listen(window, 'keyup', (e) => {
        if (keys.delete(e.code)) syncKeys();
      });

      if (typeof ResizeObserver === 'function') {
        const ro = new ResizeObserver(() => runtime.resize?.());
        ro.observe(viewport);
        scope.add(() => ro.disconnect());
      }

      const prevControl = window.webPreviewControl;
      window.webPreviewControl = {
        forceRenderFrame: () => runtime.forceRenderFrame?.(),
        setAnalogMove: (vx, vy, sprint) => runtime.setMoveInput?.(vx, vy, sprint),
      };
      scope.add(() => {
        if (prevControl === undefined) delete window.webPreviewControl;
        else window.webPreviewControl = prevControl;
      });
    }

    const controller = {
      // --- PROJECT.md Interface Contract 1 & PM Decisions #3/#4/#5 ---
      enterFromHeroFrame(spec) {
        return runtime.enterFromHeroFrame(spec);
      },
      getCameraPose() {
        return runtime.getCameraPose();
      },
      setCameraPose(pose) {
        return runtime.setCameraPose(pose);
      },
      captureRawLiveFrame() {
        return runtime.captureRawLiveFrame();
      },
      collectActiveDiscovery() {
        return runtime.collectActiveDiscovery?.() || null;
      },
      getDiscoveryProgress() {
        return runtime.getDiscoveryProgress();
      },
      getEntryBlockStatus() {
        return runtime.getEntryBlockStatus?.() || null;
      },
      walkToPoint(worldPoint, opts) {
        if (isPaused) return { active: false, reason: 'paused' };
        if (isGuiding) {
          isGuiding = false;
          runtime.setCruise?.(false);
          onGuidedStateChange?.(false);
        }
        return runtime.walkToPoint?.(worldPoint, opts) || { active: false };
      },
      walkTo(targetOrNdc, opts) {
        if (isPaused) return { active: false, reason: 'paused' };
        if (
          targetOrNdc &&
          !Array.isArray(targetOrNdc) &&
          !Array.isArray(targetOrNdc.position) &&
          targetOrNdc.z === undefined &&
          Number.isFinite(targetOrNdc.x) &&
          Number.isFinite(targetOrNdc.y)
        ) {
          const picked = runtime.pickWalkablePoint?.(targetOrNdc.x, targetOrNdc.y);
          if (!picked?.point) return { active: false, reason: 'no-walkable-point' };
          return controller.walkToPoint(picked.point, opts);
        }
        return controller.walkToPoint(targetOrNdc, opts);
      },
      cancelWalkToPoint(reason) {
        return runtime.cancelWalkToPoint?.(reason) || false;
      },
      cancelWalkTo(reason) {
        return controller.cancelWalkToPoint(reason);
      },
      isWalkingToPoint() {
        return Boolean(runtime.isWalkingToPoint?.());
      },
      pickWalkablePoint(ndcX, ndcY) {
        return runtime.pickWalkablePoint?.(ndcX, ndcY) || null;
      },
      setSelfieFraming(enabled) {
        return runtime.setSelfieFraming?.(enabled);
      },
      setLightingPreset(presetId) {
        return runtime.setLightingPreset(presetId);
      },
      setQualityTier(tier) {
        return runtime.setQualityTier(tier);
      },
      setViewMode(mode) {
        const next = runtime.setViewMode(mode);
        if (next !== lastReportedViewMode) {
          lastReportedViewMode = next;
          onViewModeChange?.(next);
        }
        return next;
      },
      setCruise(active) {
        isGuiding = Boolean(runtime.setCruise(active));
        onGuidedStateChange?.(isGuiding);
        return isGuiding;
      },
      setVista(active) {
        return runtime.setVista(active);
      },
      setAudio(enabled) {
        return runtime.setAudio(enabled);
      },
      getAudioState() {
        return runtime.getAudioState?.() || null;
      },
      setLoadoutProfile(nextLoadout) {
        return runtime.setLoadoutProfile?.(nextLoadout) || null;
      },
      getLoadoutSensoryState() {
        return runtime.getLoadoutSensoryState?.() || null;
      },
      dispose() {
        scope.dispose();
        viewport?.remove?.();
      },

      // --- experience-shell.mjs Adapter Methods ---
      pause() {
        isPaused = true;
        isGuiding = false;
        runtime.setCruise?.(false);
        onGuidedStateChange?.(false);
        runtime.pause?.();
      },
      resume() {
        isPaused = false;
        runtime.resume?.();
      },
      setMuted(nextMuted) {
        return runtime.setAudio?.(!nextMuted);
      },
      getViewMode() {
        return runtime.getViewMode?.() || lastReportedViewMode || 'first';
      },
      toggleViewMode() {
        const next = runtime.toggleViewMode?.() || 'first';
        lastReportedViewMode = next;
        onViewModeChange?.(next);
        return next;
      },
      toggleGuided() {
        if (isPaused) return false;
        isGuiding = !isGuiding;
        runtime.setCruise?.(isGuiding);
        onGuidedStateChange?.(isGuiding);
        return isGuiding;
      },
      resetPose() {
        if (isPaused) return;
        runtime.setVista?.(true);
      },
      setJoystickVector(vx, vy, sprint = false) {
        if (isPaused) return;
        if (Math.hypot(vx, vy) > 0.05) {
          runtime.cancelWalkToPoint?.('joystick');
          if (isGuiding) {
            isGuiding = false;
            runtime.setCruise?.(false);
            onGuidedStateChange?.(false);
          }
        }
        runtime.setMoveInput?.(vx, vy, sprint);
      },
      getCurrentMeta() {
        const stats = runtime.getStats?.() || {};
        const dist = Math.round(stats.stationM || 0);
        return {
          stageLabel: `${targetPlace?.shortName || targetPlace?.name || sceneId} · 步行 ${dist} m`,
          elevationLabel: stats.discovery?.total
            ? `${stats.discovery.discoveredIds.length} / ${stats.discovery.total} 机位已发现`
            : `${runtime.manifest?.title || sceneId}`,
          elevationM: experience?.elevationM ?? targetPlace?.elevationM ?? null,
        };
      },
      destroy() {
        controller.dispose();
      },
    };

    return controller;
  },
});

function createNoopController() {
  return {
    enterFromHeroFrame: () => null,
    getCameraPose: () => null,
    setCameraPose: () => null,
    captureRawLiveFrame: () => null,
    collectActiveDiscovery: () => null,
    getDiscoveryProgress: () => ({ discoveredIds: [], total: 0, latestPoint: null, completed: false }),
    getEntryBlockStatus: () => null,
    walkToPoint: () => ({ active: false }),
    walkTo: () => ({ active: false }),
    cancelWalkToPoint: () => false,
    cancelWalkTo: () => false,
    isWalkingToPoint: () => false,
    pickWalkablePoint: () => null,
    setSelfieFraming() {},
    setLightingPreset: async () => ({ changed: false }),
    setQualityTier: () => 'balanced',
    setViewMode: () => 'first',
    setCruise: () => false,
    setVista: () => false,
    setAudio: () => false,
    getAudioState: () => null,
    setLoadoutProfile: () => null,
    getLoadoutSensoryState: () => null,
    pause() {},
    resume() {},
    setMuted() {},
    getViewMode: () => 'first',
    toggleViewMode: () => 'first',
    toggleGuided: () => false,
    resetPose() {},
    setJoystickVector() {},
    getCurrentMeta: () => ({ stageLabel: '', elevationLabel: '', elevationM: null }),
    dispose() {},
    destroy() {},
  };
}
