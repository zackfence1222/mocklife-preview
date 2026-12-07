import { createDisposableScope } from '../../core/disposable.mjs';
import { defineExperienceDriver } from '../../registries/gameplay-registry.mjs';
import { getTrail, isNewTrail, isLongTrail, registerRuntimeTrail } from '../../../national-trails.mjs';
import { lastSection } from '../../../trail-route.mjs';
import { createTrailAudio } from '../../../trail-audio.mjs';
import { paceProfile } from '../../../traverse-pace.mjs';
import { trailActionMarkup, makeTrailAction } from '../../../trail-play-view.mjs';
import { getParticipant } from '../../domain/loadout-model.mjs';

/**
 * Authoritative surveyed opening poses on trails whose 0 m trailhead stands behind a ridge,
 * berm, or treeline. Only applied when neither a story `fieldVisit` nor a `localStorage` walk save exists.
 */
const SCENIC_OPENING_POSES = Object.freeze({
  riffelsee: { stationM: 326, yawRad: -1.475, pitchRad: 0.02, zoomM: 3.15 },
  saolourenco: { stationM: 462, yawRad: 1.32, pitchRad: -0.045, zoomM: 3.3 },
  'constitution-gardens': { stationM: 116, yawRad: 1.26, pitchRad: 0.078, zoomM: 3.25 },
  thingvellir: { stationM: 84, yawRad: 2.38, pitchRad: 0.055, zoomM: 3.3 },
  birhakeim: { stationM: 118, yawRad: 2.09, pitchRad: 0.235, zoomM: 3.45 },
  milford: { stationM: 312, yawRad: -2.245, pitchRad: 0.085, zoomM: 3.3 },
  lowerfalls: { stationM: 372, yawRad: -2.87, pitchRad: 0.215, zoomM: 3.55 },
  rainier: { stationM: 12, yawRad: -0.62, pitchRad: 0.065, zoomM: 3.35 },
  crissy: { stationM: 18, yawRad: -2.61, pitchRad: 0.035, zoomM: 3.35 },
  whitesands: { stationM: 14, yawRad: 0.42, pitchRad: 0.02, zoomM: 3.25 },
});

/**
 * 16 Global & National 3D Field Trails Driver (Paris Île aux Cygnes, Bir-Hakeim, Anacapa,
 * High Line, Mount Rainier, Yosemite, Riffelsee Matterhorn, Dune 45, Thingvellir, etc.).
 * Mounts `openTrailWalk` directly in-document with zero iframe overhead, unified audio,
 * contextual Field Play actions (`watch / listen / frame / pace / track`), pinch-to-zoom,
 * Dual-Mode Guided Cruise + Virtual Thumb Joystick, and Vista Look actions.
 */
export const nationalTrailDriver = defineExperienceDriver({
  id: 'national-trail',
  kind: 'roam',
  title: '全球实地步道三维漫步',
  supportsGuidedCruise: true,
  supportsViewToggle: true,

  async mount(container, context) {
    const scope = createDisposableScope();
    const {
      experience,
      place,
      profile,
      fieldVisit = null,
      muted = false,
      onReady,
      onTelemetry,
      onComplete,
      onGuidedStateChange,
      onViewModeChange,
      onFieldPhotoCaptured,
    } = context;
    const trailId = experience?.trailId || 'cygnes';
    let trail = getTrail(trailId);
    if (!trail && (place || experience)) {
      const displayName = place?.name || experience?.title || trailId;
      const shortTitle = place?.shortName || experience?.shortTitle || displayName;
      trail = registerRuntimeTrail(trailId, {
        name: displayName,
        short: shortTitle,
        area: place?.countryName || '',
        walkArea: shortTitle,
        start: `${shortTitle}起点`,
        end: experience?.vistaLabel?.replace(/^看|^远望/, '') || `${shortTitle}观景处`,
        activity: place?.category === 'city' ? 'citywalk' : 'hiking',
        lat: place?.lat ?? 0,
        lon: place?.lon ?? 0,
        surface: 'gravel',
        wind: 2.2,
        vista: experience?.vistaLabel
          ? { label: experience.vistaLabel, yaw: 0, pitch: 0.05 }
          : undefined,
      });
    }
    if (!trail) throw new Error(`Unknown trail: ${trailId}`);
    const surveyElevationM = experience?.elevationM ?? place?.elevationM ?? null;
    const resolvedVistaLabel = experience?.vistaLabel || trail.vista?.label || '';

    const viewport = document.createElement('div');
    viewport.className = 'ml-trail-viewport';
    viewport.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;touch-action:none;';

    const playOverlay = document.createElement('div');
    playOverlay.className = 'ml-trail-play-overlay';
    playOverlay.innerHTML = trailActionMarkup;
    viewport.append(playOverlay);
    container.replaceChildren(viewport);

    const audio = createTrailAudio(trailId, scope.signal);
    audio.enable(!muted);
    scope.add(() => audio.dispose());

    const routeUrl = `./assets/national-trails/${trailId}/route.json`;
    const optionalPackPromise = fetch(`./assets/trail-play/${trailId}.json`, { signal: scope.signal })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);

    const [walkMod, rawRoute, pack] = await Promise.all([
      import('../../../trail-walk.mjs'),
      fetch(routeUrl, { signal: scope.signal }).then((r) => {
        if (!r.ok) throw new Error(`步道数据加载失败 (${r.status})`);
        return r.json();
      }),
      optionalPackPromise,
    ]);

    if (scope.disposed) return { destroy() {} };

    const rows = (isNewTrail(trailId) || isLongTrail(trailId))
      ? rawRoute
      : lastSection(rawRoute, trail.lengthLimitM);

    const participant = getParticipant({ bodyId: profile?.bodyId || 'agile' });
    let isGuiding = false;
    let isPaused = false;
    let completedOnce = false;
    let latestStatus = null;
    let lastReportedViewMode = null;
    let walk = null;

    const trailAction = makeTrailAction(playOverlay, {
      signal: scope.signal,
      discoveryHints: !fieldVisit,
      async activate(stepId) {
        audio.unlock();
        const fallbackTitle = latestStatus?.play?.near?.title || trail.short || trail.name;
        const res = await walk?.actOnSite?.(stepId);
        const capturedImage = res?.photoData?.image || res?.photo?.image || null;
        if (res?.ok && capturedImage) {
          onFieldPhotoCaptured?.({
            title: res?.photoData?.title || res?.photo?.title || fallbackTitle,
            image: capturedImage,
            trailId,
          });
        }
        return res;
      },
      endListen(stepId) {
        walk?.endListen?.(stepId);
      },
    });
    scope.add(() => trailAction.reset());

    walk = await walkMod.openTrailWalk(viewport, {
      id: trailId,
      route: rows,
      profile: paceProfile(participant.body),
      pack,
      fieldVisit,
      openingPose: fieldVisit ? null : (SCENIC_OPENING_POSES[trailId] || null),
      initialViewMode: experience?.defaultViewMode || context.viewMode || (fieldVisit ? null : 'first'),
      entryDolly: true,
      signal: scope.signal,
      audio,
      onUpdate(status) {
        latestStatus = status;
        if (status.viewMode && status.viewMode !== lastReportedViewMode) {
          lastReportedViewMode = status.viewMode;
          onViewModeChange?.(status.viewMode);
        }
        trailAction.sync(status, !isPaused && (status.zoom || 3) <= 17);
        const dist = Math.round(status.distance || 0);
        const rem = Math.max(0, Math.round(status.goalDistance || 0));
        const goalLabel = status.leg === 'done'
          ? '已走完往返 · 自由漫游'
          : status.leg === 'back'
            ? `返程 → ${trail.start}`
            : `前往 ${trail.end}`;
        onTelemetry?.({
          stageLabel: goalLabel,
          elevationLabel: `已走 ${dist} m`,
          elevationM: surveyElevationM,
          vistaLabel: resolvedVistaLabel,
          viewMode: status.viewMode || 'third',
          badges: [
            { label: '方向', value: goalLabel },
            { label: '距目标', value: status.leg === 'done' ? '已抵达' : `${rem} m` },
          ],
        });
        if (status.leg === 'done' && !completedOnce) {
          completedOnce = true;
          isGuiding = false;
          onGuidedStateChange?.(false);
          walk.move(0, 0, false);
          onComplete?.({
            title: `走完 ${trail.name} 往返`,
            summary: `从${trail.start}走到${trail.end}并顺利返回，累计步行 ${dist} 米。`,
            elevationM: surveyElevationM,
          });
        }
      },
      onError(msg) {
        console.warn('[NationalTrailDriver]', msg);
      },
    });

    if (scope.disposed) {
      walk.dispose();
      return { destroy() {} };
    }
    scope.add(() => {
      walk.persist?.();
      walk.dispose?.();
    });

    // Multi-pointer camera look + two-finger pinch-to-zoom on viewport
    const activePointers = new Map();
    let pinchSpan = 0;

    function pointerSpan() {
      const pts = [...activePointers.values()];
      if (pts.length < 2) return 0;
      return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }

    scope.listen(viewport, 'pointerdown', (e) => {
      if (e.target.closest?.('.ml-trail-play-overlay button')) return;
      audio.unlock();
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers.size >= 2) {
        pinchSpan = pointerSpan();
      }
      try { viewport.setPointerCapture(e.pointerId); } catch {}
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
          const factor = Math.pow(pinchSpan / nextSpan, 1.45);
          walk.zoomBy?.(Math.max(0.82, Math.min(1.22, factor)));
        }
        pinchSpan = nextSpan;
      } else {
        walk.look?.(dx, dy);
      }
    });

    for (const evName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      scope.listen(viewport, evName, (e) => {
        activePointers.delete(e.pointerId);
        pinchSpan = activePointers.size >= 2 ? pointerSpan() : 0;
      });
    }

    scope.listen(viewport, 'wheel', (e) => {
      if (isPaused) return;
      e.preventDefault();
      walk.zoomBy?.(Math.exp(Math.max(-450, Math.min(450, e.deltaY)) * 0.0035));
    }, { passive: false });

    // Smooth Guided Cruise loop: continuously steers camera & gait along `goalBearing`
    let guideRaf = 0;
    function stepGuide() {
      if (scope.disposed || !isGuiding || isPaused) return;
      if (latestStatus && latestStatus.leg !== 'done') {
        const bearing = Number.isFinite(latestStatus.goalBearing) ? latestStatus.goalBearing : latestStatus.yaw;
        const yaw = Number.isFinite(latestStatus.yaw) ? latestStatus.yaw : bearing;
        const turn = Math.atan2(Math.sin(bearing - yaw), Math.cos(bearing - yaw));
        if (Math.abs(turn) > 0.015) {
          walk.look?.(-turn * 11.5, 0);
        }
        const lateral = Math.max(-0.42, Math.min(0.42, Math.sin(turn) * 0.68));
        walk.move(lateral, 0.84, false);
      }
      guideRaf = requestAnimationFrame(stepGuide);
    }
    scope.add(() => cancelAnimationFrame(guideRaf));

    // Keyboard WASD support (strictly locked when paused or a modal/lightbox is open)
    const keys = new Set();
    function syncKeys() {
      if (isPaused) {
        walk.move(0, 0, false);
        return;
      }
      const hx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      const hy = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      if (hx || hy) {
        if (isGuiding) {
          isGuiding = false;
          cancelAnimationFrame(guideRaf);
          onGuidedStateChange?.(false);
        }
        const n = Math.max(1, Math.hypot(hx, hy));
        walk.move(hx / n, hy / n, keys.has('ShiftLeft') || keys.has('ShiftRight'));
      } else if (!isGuiding) {
        walk.move(0, 0, false);
      }
    }
    scope.listen(window, 'keydown', (e) => {
      if (isPaused || document.querySelector('.ml-modal-backdrop, .ml-lightbox')) return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
        keys.add(e.code);
        audio.unlock();
        syncKeys();
      }
    });
    scope.listen(window, 'keyup', (e) => {
      if (keys.delete(e.code)) syncKeys();
    });

    walk.resume?.();
    const initialMode = walk.getViewMode?.() || 'third';
    lastReportedViewMode = initialMode;
    onViewModeChange?.(initialMode);
    if (resolvedVistaLabel) {
      onTelemetry?.({
        stageLabel: `前往 ${trail.end}`,
        elevationLabel: '已走 0 m',
        elevationM: surveyElevationM,
        vistaLabel: resolvedVistaLabel,
        viewMode: initialMode,
      });
    }
    onReady?.();

    return {
      pause() {
        isPaused = true;
        isGuiding = false;
        keys.clear();
        activePointers.clear();
        cancelAnimationFrame(guideRaf);
        onGuidedStateChange?.(false);
        trailAction.reset();
        walk.move(0, 0, false);
        walk.pause?.();
        walk.persist?.();
      },
      resume() {
        isPaused = false;
        walk.resume?.();
      },
      setMuted(nextMuted) {
        audio.enable(!nextMuted);
      },
      getViewMode() {
        return walk.getViewMode?.() || lastReportedViewMode || 'third';
      },
      toggleViewMode() {
        audio.unlock();
        const next = walk.toggleViewMode?.() || 'third';
        lastReportedViewMode = next;
        onViewModeChange?.(next);
        return next;
      },
      toggleGuided() {
        if (isPaused) return false;
        audio.unlock();
        isGuiding = !isGuiding;
        onGuidedStateChange?.(isGuiding);
        if (isGuiding) {
          stepGuide();
        } else {
          cancelAnimationFrame(guideRaf);
          walk.move(0, 0, false);
        }
        return isGuiding;
      },
      resetPose() {
        if (isPaused) return;
        walk.lookAtVista?.();
      },
      setJoystickVector(vx, vy, sprint = false) {
        if (isPaused) return;
        audio.unlock();
        if (Math.hypot(vx, vy) > 0.05 && isGuiding) {
          isGuiding = false;
          cancelAnimationFrame(guideRaf);
          onGuidedStateChange?.(false);
        }
        walk.move(vx, vy, sprint);
      },
      getCameraPose() {
        const pose = walk.getCameraPose?.();
        return pose ? { routeId: trailId, ...pose } : null;
      },
      setCameraPose(pose) {
        return walk.setCameraPose?.(pose);
      },
      getCurrentMeta() {
        const dist = Math.round(latestStatus?.distance || 0);
        return {
          stageLabel: `${trail.short || trail.name} · 步行 ${dist} m`,
          elevationLabel: `${trail.start} → ${trail.end}`,
          elevationM: surveyElevationM,
        };
      },
      destroy() {
        scope.dispose();
        viewport.remove();
      },
    };
  },
});
