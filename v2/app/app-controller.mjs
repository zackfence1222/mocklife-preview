import { createStorageAdapter } from '../core/storage.mjs';
import { createRouter } from '../core/router.mjs';
import { buildGlobalDestinationRegistry } from '../destinations/index.mjs';
import { integratedSceneReadiness } from '../destinations/scene-integrations.mjs';
import { setIntegratedSceneReadiness } from '../destinations/scene-readiness.mjs';
import { createStoryRegistry } from '../registries/story-registry.mjs';
import { buildDefaultGameplayRegistry } from '../experiences/index.mjs';
import { describeAlpineLoadout, describeDiveLoadout } from '../domain/loadout-model.mjs';
import { showToast } from '../design-system/lightbox.mjs';
import {
  setSurfacePolarity,
  getSurfacePolarity,
  initThemeFromStorage,
  getThemeMode,
  setThemeMode,
  toggleThemeMode,
} from '../design-system/v3/v3-primitives.mjs';
import {
  prefetchExperienceTier1,
  runExposureRampBridge,
  beginOpticalDive,
  transitionMiniGlobeToEarth,
  transitionReversePullOut,
} from '../core/spatial-transition.mjs';
import { mountTabBar } from '../surfaces/tab-bar.mjs';
import { mountStoryFeedSurface } from '../surfaces/story-feed-surface.mjs';
import { createWorldStageController } from '../surfaces/world-stage-surface.mjs';
import { mountExperienceShell } from '../surfaces/experience-shell.mjs';
import { createPromotedStreamDriver } from '../experiences/drivers/promoted-stream-driver.mjs';
import { mountProfileSurface } from '../surfaces/profile-surface.mjs';

const DEFAULT_OPTICAL_WHISPERS = Object.freeze({
  paris: '正在推开塞纳河畔的晚风',
  'soneva-jani-water-villa': '正在推开泻湖木屋的玻璃海面',
  'hida-furukawa-station': '正在推开飞驒古川的铁道微光',
  everest: '正在推开昆布冰川的高海拔山风',
  highline: '正在推开高线公园的铁轨街谷',
  'rome-colosseum': '正在推开斗兽场二层的石券光影',
  'petra-treasury': '正在推开佩特拉蛇道的玫瑰岩壁',
  'berlin-brandenburg-gate': '正在推开巴黎广场的六柱门廊',
  'osaka-shitennoji': '正在推开四天王寺的朱漆回廊',
});

const POSE_STRING_KEYS = new Set(['routeId', 'siteKey', 'site', 'chapter', 'token', 'actionLabel']);
const POSE_NUMBER_KEYS = new Set(['stationM', 'offsetM', 'yawRad', 'pitchRad', 'zoomM', 'startFrame', 'index', 'yaw', 'pitch', 'zoomFactor']);
const POSE_BOOL_KEYS = new Set(['free']);

/**
 * Safely decodes `?pose=<base64url | json>` share payloads into a frozen `fieldVisit` object.
 * Returns `null` for empty or malformed inputs without throwing.
 */
export function decodePoseParam(rawPose) {
  if (!rawPose || typeof rawPose !== 'string') return null;
  const trimmed = rawPose.trim();
  if (!trimmed) return null;
  try {
    let parsed = null;
    if (trimmed.startsWith('{')) {
      parsed = JSON.parse(trimmed);
    } else {
      const normalized = trimmed.replace(/-/g, '+').replace(/_/g, '/');
      if (!/^[A-Za-z0-9+/=]+$/.test(normalized)) return null;
      const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
      let jsonStr = '';
      if (typeof atob === 'function') {
        const bin = atob(padded);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        jsonStr = new TextDecoder().decode(bytes);
      } else if (typeof Buffer !== 'undefined') {
        jsonStr = Buffer.from(padded, 'base64').toString('utf8');
      }
      if (jsonStr) parsed = JSON.parse(jsonStr);
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

    const clean = {};
    let hasPoseCoords = false;
    for (const [k, v] of Object.entries(parsed)) {
      if (v === undefined || v === null) continue;
      if (k === 'pos' || k === 'quat') {
        if (Array.isArray(v) && v.length > 0 && v.every((n) => typeof n === 'number' && Number.isFinite(n))) {
          clean[k] = v;
          hasPoseCoords = true;
        }
      } else if (POSE_NUMBER_KEYS.has(k)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          clean[k] = v;
          hasPoseCoords = true;
        }
      } else if (POSE_STRING_KEYS.has(k)) {
        if (typeof v === 'string' && v.trim()) {
          clean[k] = v.trim();
          if (k === 'routeId' || k === 'siteKey' || k === 'site' || k === 'chapter') hasPoseCoords = true;
        }
      } else if (POSE_BOOL_KEYS.has(k)) {
        if (typeof v === 'boolean') {
          clean[k] = v;
          hasPoseCoords = true;
        }
      }
    }
    return hasPoseCoords ? Object.freeze({ ...clean, fromPoseShare: true }) : null;
  } catch {
    return null;
  }
}

/**
 * Top-Level Application Coordinator (v3.0 Dual-Polarity & 4-Level Optical Transitions).
 * Orchestrates the 3-Layer Spatial Stage:
 *   Layer 1: `.ml-world-canvas-layer` (Persistent 3D Earth)
 *   Layer 2: `.ml-surface-layer`      (Story Feed | Spatial World Sheet | Profile Passport)
 *   Layer 3: `.ml-experience-layer`   (Unified 3D Experience Shell)
 *   Chrome : `.ml-tabbar`             (Floating Optical Glass Bottom Navigation)
 */
export function bootstrapMockLifeApp(appRoot, sceneIntegrations = null) {
  appRoot.innerHTML = `
    <div class="ml-world-canvas-layer is-inactive" data-world-layer data-stage="world"></div>
    <div class="ml-surface-layer" data-surface-layer></div>
    <div class="ml-experience-layer" data-experience-layer hidden></div>
  `;

  const worldLayer = appRoot.querySelector('[data-world-layer]');
  const surfaceLayer = appRoot.querySelector('[data-surface-layer]');
  const experienceLayer = appRoot.querySelector('[data-experience-layer]');

  const storage = createStorageAdapter();
  initThemeFromStorage(storage);

  const destinationRegistry = buildGlobalDestinationRegistry(sceneIntegrations);
  setIntegratedSceneReadiness(integratedSceneReadiness(destinationRegistry.getAll()));
  const storyRegistry = createStoryRegistry(destinationRegistry);
  const gameplayRegistry = buildDefaultGameplayRegistry();

  let activeForegroundSurface = null;
  let activeExperienceShell = null;
  let activePromotedStream = null;
  let activePortalController = null;
  let suppressPortalAbort = false;
  let pendingLoadoutOverride = null;
  let pendingFieldVisit = null;
  let pendingFromPoseShare = false;
  let pendingSharedStoryPose = null;
  let pendingTransitionCtx = null;
  let lastExperienceTransitionCtx = null;
  let lastActiveStoryId = null;
  let returnStoryContext = null;
  let activeNoteReturnOrigin = null;
  let lastProfileSection = null;
  let pendingProfileScrollTop = 0;
  let currentFeedMode = 'live';

  const router = createRouter({
    onRoute(route) {
      renderRoute(route);
    },
  });

  const startRoute = router.getCurrent();
  lastActiveStoryId = startRoute.storyId || null;
  currentFeedMode = startRoute.feedMode || 'live';

  function getReturnLabel(origin) {
    if (!origin || typeof origin !== 'object') return '返回地球';
    switch (origin.kind) {
      case 'explore':
      case 'editorial':
        return '返回探索';
      case 'note':
        return '返回手记';
      case 'profile':
        return '返回我的';
      case 'place':
        return '返回地点';
      case 'world':
      default:
        return '返回地球';
    }
  }

  function deriveExperienceReturnOrigin(route, transitionCtx, promotedStream, fallbackPlaceId) {
    if (transitionCtx?.returnOrigin && typeof transitionCtx.returnOrigin === 'object') {
      return transitionCtx.returnOrigin;
    }
    if (route?.returnTo && typeof route.returnTo === 'object') {
      return route.returnTo;
    }
    if (promotedStream) {
      return {
        kind: 'explore',
        feedMode: 'live',
        storyId: transitionCtx?.slideStoryId || promotedStream?.story?.id || route?.storyId || lastActiveStoryId || null,
      };
    }
    if (transitionCtx?.returnToExplore) {
      const mode = transitionCtx.feedMode || currentFeedMode || 'live';
      return mode === 'live'
        ? { kind: 'explore', feedMode: 'live', storyId: transitionCtx.slideStoryId || route?.storyId || lastActiveStoryId || null }
        : { kind: 'editorial', feedMode: mode, storyId: route?.storyId || null, scrollY: Number(transitionCtx.scrollY) || 0 };
    }
    if (route?.storyId) {
      return {
        kind: 'note',
        storyId: route.storyId,
        feedMode: currentFeedMode || 'live',
        readerScrollTop: Number(returnStoryContext?.readerScrollTop) || 0,
        parentReturn: activeNoteReturnOrigin,
      };
    }
    if (transitionCtx?.fromOverview) {
      return { kind: 'world' };
    }
    if (transitionCtx?.fromPlaceDetail) {
      return {
        kind: 'place',
        placeId: transitionCtx.currentPlaceId || fallbackPlaceId || null,
        sheetDetent: transitionCtx.sheetDetent || 'half',
        parentReturn: transitionCtx.parentReturn || null,
      };
    }
    return {
      kind: 'place',
      placeId: fallbackPlaceId || null,
      sheetDetent: 'half',
      parentReturn: null,
    };
  }

  function navigateToReturnOrigin(origin, { fallbackPlaceId = null, wasPromoted = false } = {}) {
    const target = origin && typeof origin === 'object' ? origin : null;
    if (target?.kind === 'explore') {
      const targetStoryId = target.storyId || lastActiveStoryId || null;
      if (targetStoryId) lastActiveStoryId = targetStoryId;
      currentFeedMode = 'live';
      returnStoryContext = null;
      activeNoteReturnOrigin = null;
      router.navigate({
        surface: 'main',
        tab: 'story',
        feedMode: 'live',
        storyId: targetStoryId,
        storyReaderOpen: false,
        readerScrollTop: 0,
        placeId: null,
        experienceId: null,
        pose: null,
        returnTo: null,
      });
      return;
    }
    if (target?.kind === 'editorial') {
      const mode = target.feedMode === 'saved' ? 'saved' : 'discover';
      currentFeedMode = mode;
      if (target.storyId) lastActiveStoryId = target.storyId;
      returnStoryContext = null;
      activeNoteReturnOrigin = null;
      router.navigate({
        surface: 'main',
        tab: 'story',
        feedMode: mode,
        storyId: target.storyId || null,
        storyReaderOpen: false,
        readerScrollTop: 0,
        placeId: null,
        experienceId: null,
        pose: null,
        returnTo: null,
      });
      const restoreY = Number(target.scrollY);
      if (Number.isFinite(restoreY) && restoreY > 0) {
        const applyScroll = () => {
          const scroller = document.querySelector('[data-v3-feed-scroll], .ml-story-surface');
          if (scroller) scroller.scrollTop = restoreY;
        };
        applyScroll();
        requestAnimationFrame(applyScroll);
      }
      return;
    }
    if (target?.kind === 'note' && target.storyId) {
      lastActiveStoryId = target.storyId;
      returnStoryContext = null;
      activeNoteReturnOrigin = target.parentReturn || null;
      router.navigate({
        surface: 'main',
        tab: 'story',
        feedMode: target.feedMode || currentFeedMode || 'live',
        storyId: target.storyId,
        storyReaderOpen: true,
        readerScrollTop: Number(target.readerScrollTop) || 0,
        placeId: null,
        experienceId: null,
        pose: null,
        returnTo: target.parentReturn || null,
      });
      return;
    }
    if (target?.kind === 'profile') {
      returnStoryContext = null;
      activeNoteReturnOrigin = null;
      lastProfileSection = target.section || lastProfileSection || null;
      pendingProfileScrollTop = Number(target.scrollY) || 0;
      router.navigate({
        surface: 'main',
        tab: 'profile',
        profileSection: target.section || lastProfileSection || null,
        placeId: null,
        experienceId: null,
        storyId: null,
        storyReaderOpen: false,
        readerScrollTop: 0,
        pose: null,
        returnTo: null,
      });
      return;
    }
    if (target?.kind === 'place' && (target.placeId || fallbackPlaceId)) {
      const pid = target.placeId || fallbackPlaceId;
      activeNoteReturnOrigin = null;
      router.navigate({
        surface: 'main',
        tab: 'world',
        placeId: pid,
        experienceId: null,
        storyId: target.parentReturn?.storyId || null,
        storyReaderOpen: false,
        readerScrollTop: 0,
        pose: null,
        sheetDetent: target.sheetDetent || 'half',
        returnTo: target.parentReturn || null,
      });
      return;
    }
    if (target?.kind === 'world') {
      returnStoryContext = null;
      activeNoteReturnOrigin = null;
      router.navigate({
        surface: 'main',
        tab: 'world',
        placeId: null,
        experienceId: null,
        storyId: null,
        storyReaderOpen: false,
        readerScrollTop: 0,
        pose: null,
        sheetDetent: typeof window !== 'undefined' && window.innerWidth < 820 ? 'peek' : 'half',
        returnTo: null,
      });
      return;
    }

    if (wasPromoted) {
      navigateToReturnOrigin({ kind: 'explore', feedMode: 'live', storyId: lastActiveStoryId });
      return;
    }
    router.navigate({
      surface: 'main',
      tab: 'world',
      placeId: fallbackPlaceId || null,
      experienceId: null,
      storyId: null,
      storyReaderOpen: false,
      readerScrollTop: 0,
      pose: null,
      sheetDetent: fallbackPlaceId ? 'half' : (typeof window !== 'undefined' && window.innerWidth < 820 ? 'peek' : 'half'),
      returnTo: null,
    });
  }

  function applySurfacePolarity(nextPolarity, { withBridge = false, portalEl = null } = {}) {
    const prev = getSurfacePolarity();
    setSurfacePolarity(nextPolarity);
    if (withBridge && prev !== nextPolarity) {
      runExposureRampBridge({ fromPolarity: prev, toPolarity: nextPolarity, portalEl });
    }
  }

  function findOriginCardRect(selector, storyId, placeId) {
    try {
      if (selector) {
        const el = surfaceLayer.querySelector(selector) || document.querySelector(selector);
        const r = el?.getBoundingClientRect?.();
        if (r && r.width > 8 && r.height > 8) return r;
      }
      if (storyId) {
        const escaped = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(storyId) : storyId;
        const el = surfaceLayer.querySelector(
          `[data-story-id="${escaped}"] .v3-spatial-portal-media, [data-story-id="${escaped}"] img, [data-story-id="${escaped}"] video, [data-story-id="${escaped}"]`,
        );
        const r = el?.getBoundingClientRect?.();
        if (r && r.width > 8 && r.height > 8) return r;
      }
      if (placeId) {
        const escaped = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(placeId) : placeId;
        const el = surfaceLayer.querySelector(
          `.ml-detail-hero img, [data-pick-place="${escaped}"] img, [data-pick-place="${escaped}"]`,
        );
        const r = el?.getBoundingClientRect?.();
        if (r && r.width > 8 && r.height > 8) return r;
      }
    } catch {}
    return null;
  }

  function findOriginMediaEl(storyId, placeId) {
    try {
      if (storyId) {
        const escaped = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(storyId) : storyId;
        const el = surfaceLayer.querySelector(`[data-story-id="${escaped}"] video, [data-story-id="${escaped}"] img`);
        if (el) return el;
      }
      if (placeId) {
        const escaped = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(placeId) : placeId;
        const el = surfaceLayer.querySelector(`.ml-detail-hero img, [data-pick-place="${escaped}"] img`);
        if (el) return el;
      }
    } catch {}
    return null;
  }

  function handleUgcPublished(newPost) {
    if (!newPost) return;
    if (typeof storyRegistry.prependUgcPost === 'function') {
      storyRegistry.prependUgcPost(newPost);
    } else if (typeof storyRegistry.addUgcPost === 'function') {
      storyRegistry.addUgcPost(newPost);
    }
    if (newPost.id) {
      lastActiveStoryId = newPost.id;
    }
    if (activeForegroundSurface?.kind === 'story') {
      activeForegroundSurface.onUgcPublished?.(newPost);
      activeForegroundSurface.refresh?.();
    }
    if (window.__mocklifeApp) {
      window.__mocklifeApp.storyCount = storyRegistry.getAll().length;
    }
  }

  const worldStage = createWorldStageController({
    worldCanvasLayer: worldLayer,
    surfaceLayer,
    destinationRegistry,
    storyRegistry,
    storage,
    onSelectPlaceRoute(placeId) {
      if (!placeId || (returnStoryContext?.placeId && placeId !== returnStoryContext.placeId)) {
        returnStoryContext = null;
      }
      router.navigate(
        {
          surface: 'main',
          tab: 'world',
          placeId,
          experienceId: null,
          storyId: null,
          returnTo: null,
          sheetDetent: placeId ? 'half' : null,
        },
        { replace: false },
      );
    },
    onReturnToOrigin(origin) {
      navigateToReturnOrigin(origin);
    },
    onReturnToStory(storyId) {
      const savedCtx = returnStoryContext;
      const targetId = storyId || savedCtx?.storyId || lastActiveStoryId || null;
      navigateToReturnOrigin(
        savedCtx?.storyReaderOpen && targetId
          ? { kind: 'note', storyId: targetId, readerScrollTop: Number(savedCtx?.readerScrollTop) || 0, feedMode: currentFeedMode }
          : { kind: currentFeedMode === 'live' ? 'explore' : 'editorial', feedMode: currentFeedMode, storyId: targetId },
      );
    },
    onEnterExperience(placeId, expId, loadoutSnapshot, fieldVisit = null, transitionCtx = null) {
      const place = placeId ? destinationRegistry.getById(placeId) : null;
      const mediaEl = transitionCtx?.mediaEl || findOriginMediaEl(null, placeId);
      const originRect = transitionCtx?.originRect || findOriginCardRect(transitionCtx?.originCardSelector, null, placeId);
      const returnOrigin = transitionCtx?.fromOverview
        ? { kind: 'world' }
        : {
            kind: 'place',
            placeId: transitionCtx?.currentPlaceId || placeId || null,
            sheetDetent: transitionCtx?.sheetDetent || 'half',
            parentReturn: transitionCtx?.parentReturn || null,
          };
      pendingLoadoutOverride = loadoutSnapshot || null;
      pendingFieldVisit = fieldVisit || null;
      pendingFromPoseShare = Boolean(fieldVisit?.fromPoseShare || transitionCtx?.fromPoseShare);
      pendingTransitionCtx = {
        ...(transitionCtx || {}),
        fromUserAction: true,
        returnOrigin,
        originRect,
        mediaEl,
        mediaUrl: transitionCtx?.mediaUrl || place?.hero?.url || '',
        focalPoint: transitionCtx?.focalPoint || place?.hero?.position || '50% 44%',
        entryMode: transitionCtx?.entryMode || (fieldVisit ? 'direct-match' : 'aperture-portal'),
      };
      router.navigate({
        surface: 'experience',
        tab: 'world',
        placeId,
        experienceId: expId || null,
        storyId: null,
        returnTo: returnOrigin,
        pose: null,
      });
    },
    onOpenStoryFromPlace(storyId, placeCtx = null) {
      lastActiveStoryId = storyId || lastActiveStoryId;
      returnStoryContext = null;
      const curRoute = router.getCurrent();
      const sourcePlaceId = placeCtx?.placeId || curRoute.placeId || null;
      const noteOrigin = sourcePlaceId
        ? {
            kind: 'place',
            placeId: sourcePlaceId,
            sheetDetent: placeCtx?.sheetDetent || curRoute.sheetDetent || 'half',
            parentReturn: placeCtx?.parentReturn || curRoute.returnTo || null,
          }
        : { kind: 'world' };
      activeNoteReturnOrigin = noteOrigin;
      router.navigate({
        surface: 'main',
        tab: 'story',
        storyId,
        storyReaderOpen: true,
        readerScrollTop: 0,
        placeId: null,
        experienceId: null,
        returnTo: noteOrigin,
      });
    },
    onSheetOcclusionChange(occluded) {
      tabBar?.setSheetOccluded?.(occluded);
    },
  });

  const tabBar = mountTabBar(appRoot, {
    activeTab: router.getCurrent().tab,
    onSelectTab(tabId) {
      const prevRoute = router.getCurrent();
      if (activeForegroundSurface?.kind === 'story') {
        lastActiveStoryId = activeForegroundSurface.getActiveStoryId?.() || lastActiveStoryId;
        if (lastActiveStoryId && prevRoute.tab === 'story' && !prevRoute.storyReaderOpen) {
          router.navigate({ storyId: lastActiveStoryId }, { replace: true, silent: true });
        }
      } else if (activeForegroundSurface?.kind === 'profile') {
        lastProfileSection = activeForegroundSurface.getActiveSection?.() || lastProfileSection;
      }
      returnStoryContext = null;
      activeNoteReturnOrigin = null;
      router.navigate({
        surface: 'main',
        tab: tabId,
        placeId: tabId === 'world' && prevRoute.tab === 'world' ? prevRoute.placeId : null,
        experienceId: null,
        storyId: tabId === 'story' ? lastActiveStoryId : null,
        profileSection: tabId === 'profile' ? lastProfileSection : null,
        storyReaderOpen: false,
        readerScrollTop: 0,
        returnTo: null,
        sheetDetent: tabId === 'world' && typeof window !== 'undefined' && window.innerWidth < 820 ? 'peek' : 'half',
      });
    },
  });

  function cleanupForeground() {
    if (activeForegroundSurface?.kind === 'story') {
      lastActiveStoryId = activeForegroundSurface.getActiveStoryId?.() || lastActiveStoryId;
    } else if (activeForegroundSurface?.kind === 'profile') {
      lastProfileSection = activeForegroundSurface.getActiveSection?.() || lastProfileSection;
    }
    activeForegroundSurface?.destroy?.();
    activeForegroundSurface = null;
  }

  function cleanupPortal() {
    if (!activePortalController) return;
    suppressPortalAbort = true;
    try {
      activePortalController.abort?.();
    } finally {
      suppressPortalAbort = false;
      activePortalController = null;
    }
  }

  function cleanupExperience() {
    activeExperienceShell?.destroy?.();
    activeExperienceShell = null;
    if (activePromotedStream) {
      try { activePromotedStream.demote?.(); } catch {}
      activePromotedStream = null;
    }
    experienceLayer.classList.remove('is-promoted-stream');
    experienceLayer.hidden = true;
  }

  function resolveExperienceAndDriver(place, experienceId) {
    if (!place?.has3DScene) return null;
    const experiences = Array.isArray(place.experiences) ? place.experiences : [];
    const exp = experienceId
      ? experiences.find(e => e.id === experienceId)
      : place.primaryExperience || experiences[0];
    if (!exp) return null;
    let driver = null;
    try {
      driver = gameplayRegistry.getDriver?.(exp.driver) || null;
    } catch {
      driver = null;
    }
    if (!driver && !experienceId) {
      for (const alt of experiences) {
        try {
          const altDriver = gameplayRegistry.getDriver?.(alt.driver) || null;
          if (altDriver) return { exp: alt, driver: altDriver };
        } catch {}
      }
    }
    return driver ? { exp, driver } : null;
  }

  function renderRoute(route) {
    // 1. Fullscreen 3D Experience Mode
    if (route.surface === 'experience') {
      const decodedPose = route.pose ? decodePoseParam(route.pose) : null;
      const place = route.placeId ? destinationRegistry.getById(route.placeId) : null;
      const storyForVisit = route.storyId ? storyRegistry.getById(route.storyId, storage) : null;
      const expFromPose = decodedPose?.routeId && Array.isArray(place?.experiences)
        ? place.experiences.find((e) => e.trailId === decodedPose.routeId || e.id === decodedPose.routeId || e.id === `trail-${decodedPose.routeId}`)?.id
        : null;
      const effectiveExpId = route.experienceId || expFromPose || storyForVisit?.primaryExperienceId || null;
      const resolved = resolveExperienceAndDriver(place, effectiveExpId);

      if (!place || !resolved) {
        if (pendingTransitionCtx?.promotedStream) {
          try { pendingTransitionCtx.promotedStream.demote?.(); } catch {}
        }
        pendingLoadoutOverride = null;
        pendingFieldVisit = null;
        pendingFromPoseShare = false;
        pendingTransitionCtx = null;
        cleanupPortal();
        if (!place) {
          showToast('未找到该三维现场，已回到「探索」信息流');
          router.navigate(
            { surface: 'main', tab: 'story', feedMode: 'live', placeId: null, experienceId: null, storyId: null, storyReaderOpen: false, pose: null, returnTo: null },
            { replace: true },
          );
        } else {
          showToast(
            place.has3DScene
              ? `「${place.shortName}」三维实景模块暂未就绪，已定位至地球档案`
              : `「${place.shortName}」暂未开放三维现场，已定位至地球档案`,
          );
          router.navigate(
            { surface: 'main', tab: 'world', placeId: place.id, experienceId: null, storyId: null, pose: null, returnTo: route.returnTo || null },
            { replace: true },
          );
        }
        return;
      }

      const transitionCtx = pendingTransitionCtx || {};
      pendingTransitionCtx = null;

      const promotedStream = (transitionCtx.promotedStream?.frame?.isConnected && activeForegroundSurface?.kind === 'story')
        ? transitionCtx.promotedStream
        : null;
      const experienceReturnOrigin = deriveExperienceReturnOrigin(route, transitionCtx, promotedStream, place.id);
      const exitLabel = getReturnLabel(experienceReturnOrigin);

      const fieldVisit = pendingFieldVisit || decodedPose || storyForVisit?.fieldVisit || null;
      const fromPoseShare = Boolean(
        pendingFromPoseShare || decodedPose || transitionCtx.fromPoseShare || fieldVisit?.fromPoseShare,
      );
      const profile = storage.loadProfile();
      const loadoutSnapshot = pendingLoadoutOverride
        || (resolved.exp.wardrobeKind === 'alpine'
          ? describeAlpineLoadout(profile).loadout
          : resolved.exp.wardrobeKind === 'dive'
            ? describeDiveLoadout(profile.diveLoadout).loadout
            : null);
      pendingLoadoutOverride = null;
      pendingFieldVisit = null;
      pendingFromPoseShare = false;

      const mediaUrl = transitionCtx.mediaUrl || storyForVisit?.frames?.[0]?.url || place.hero?.url || '';
      const focalPoint = transitionCtx.focalPoint || storyForVisit?.frames?.[0]?.position || place.hero?.position || '50% 44%';
      const entryMode = transitionCtx.entryMode || (fieldVisit ? 'direct-match' : 'aperture-portal');
      const originRect = transitionCtx.originRect || findOriginCardRect(transitionCtx.originCardSelector, route.storyId, place.id);
      const mediaEl = transitionCtx.mediaEl || findOriginMediaEl(route.storyId, place.id);

      const placeInspiration = storyRegistry.getPlaceInspiration?.(place.id) || null;
      const placeWhisper = transitionCtx.placeWhisper
        || placeInspiration?.opticalWhisper
        || placeInspiration?.whisper
        || DEFAULT_OPTICAL_WHISPERS[place.id]
        || '';

      lastExperienceTransitionCtx = {
        ...transitionCtx,
        promotedStream: null,
        returnOrigin: experienceReturnOrigin,
        fromPoseShare,
        placeWhisper,
        placeId: place.id,
        storyId: transitionCtx.slideStoryId || route.storyId || null,
        originRect,
        mediaUrl,
        focalPoint,
        entryMode,
      };

      // Tier-1 Zero-VRAM Prewarm of driver ESM & route/scene JSON (skip if already live-promoted!)
      if (!promotedStream) {
        prefetchExperienceTier1({
          experienceId: resolved.exp.id,
          driverId: resolved.driver.id,
          placeId: place.id,
          sceneId: resolved.exp.sceneId || null,
          sceneManifestUrl: resolved.exp.sceneManifestUrl || null,
          entryUrl: resolved.exp.entryUrl || null,
        });
      }

      const exitExperience = (exitInfo = {}) => {
        const wasPromoted = Boolean(activePromotedStream);
        if (activePortalController) {
          suppressPortalAbort = true;
          try {
            activePortalController.revealScene?.();
          } finally {
            suppressPortalAbort = false;
            activePortalController = null;
          }
        }

        const snapshotDataUrl = (!exitInfo?.aborted && !wasPromoted)
          ? (exitInfo?.snapshotDataUrl || exitInfo?.canvasSnapshot || null)
          : null;
        const exitTransitionCtx = lastExperienceTransitionCtx;
        lastExperienceTransitionCtx = null;

        navigateToReturnOrigin(experienceReturnOrigin, {
          fallbackPlaceId: place.id,
          wasPromoted,
        });

        const restoreY = Number(exitTransitionCtx?.scrollY);
        if (!wasPromoted && experienceReturnOrigin?.kind === 'editorial' && Number.isFinite(restoreY) && restoreY > 0) {
          const applyRestore = () => {
            const scroller = document.querySelector('[data-v3-feed-scroll], .ml-story-surface');
            if (scroller) scroller.scrollTop = restoreY;
          };
          applyRestore();
          requestAnimationFrame(applyRestore);
        }

        if (snapshotDataUrl) {
          const freshOriginRect = findOriginCardRect(
            exitTransitionCtx?.originCardSelector,
            exitTransitionCtx?.storyId,
            exitTransitionCtx?.placeId,
          ) || exitTransitionCtx?.originRect || null;
          transitionReversePullOut({
            snapshotDataUrl,
            originRect: freshOriginRect,
            scrollY: exitTransitionCtx?.scrollY ?? null,
          });
        }
      };

      cleanupPortal();
      const shouldRunDive = !promotedStream && Boolean(transitionCtx.fromUserAction || originRect || mediaUrl);
      const portal = shouldRunDive
        ? beginOpticalDive({
            sourceRect: originRect,
            mediaUrl,
            mediaEl,
            focalPoint,
            entryMode,
            placeTitle: place.shortName || place.name,
            placeWhisper,
            backLabel: exitLabel,
            onAbort() {
              if (!suppressPortalAbort) {
                exitExperience({ aborted: true });
              }
            },
          })
        : null;
      activePortalController = portal;

      applySurfacePolarity('cinema', {
        withBridge: Boolean(portal),
        portalEl: portal?.portalEl || null,
      });

      // Zero-Reload Promotion: keep live Explore 3D surface mounted underneath instead of destroying & reloading!
      if (!promotedStream) {
        cleanupForeground();
      }
      worldStage.deactivate();
      tabBar.setVisible(false);
      cleanupExperience();
      if (promotedStream) {
        activePromotedStream = promotedStream;
        experienceLayer.classList.add('is-promoted-stream');
      }
      experienceLayer.hidden = false;

      // Wrap driver.mount for legacy shells while letting experience-shell control #7 Quality-First reveal on Entry Block ready
      const effectiveDriver = promotedStream
        ? createPromotedStreamDriver(promotedStream)
        : (portal ? {
            ...resolved.driver,
            mount(stageContainer, mountCtx) {
              const shellManagesPortal = typeof mountCtx?.onEntryBlockFullQualityReady === 'function';
              let waitForFullQuality = Boolean(resolved.driver?.waitsForEntryBlockQuality || resolved.driver?.id === 'real-scene');
              let fullQualityReady = false;
              return Promise.resolve(resolved.driver.mount(stageContainer, {
                ...mountCtx,
                onEntryBlockFullQualityReady(...args) {
                  fullQualityReady = true;
                  mountCtx.onEntryBlockFullQualityReady?.(...args);
                  if (!shellManagesPortal && !portal.isRevealed?.()) {
                    portal.revealScene?.();
                  }
                },
                onFirstFrameRendered(info, ...rest) {
                  if (info?.waitForFullQuality) waitForFullQuality = true;
                  mountCtx.onFirstFrameRendered?.(info, ...rest);
                  if (!shellManagesPortal && !waitForFullQuality && !portal.isRevealed?.()) {
                    portal.revealScene?.();
                  }
                },
                onReady(...args) {
                  mountCtx.onReady?.(...args);
                  if (!shellManagesPortal && (!waitForFullQuality || fullQualityReady) && !portal.isRevealed?.()) {
                    portal.revealScene?.();
                  }
                },
              })).catch((err) => {
                if (!shellManagesPortal && !portal.isRevealed?.()) {
                  portal.revealScene?.();
                }
                throw err;
              });
            },
          } : resolved.driver);

      activeExperienceShell = mountExperienceShell(experienceLayer, {
        place,
        experience: promotedStream?.recipe?.engine === 'tabuhan-reef'
          ? { ...resolved.exp, shortTitle: 'Tabuhan 珊瑚礁', title: 'Tabuhan 珊瑚礁 · 实时潜游', defaultViewMode: 'first' }
          : resolved.exp,
        driver: effectiveDriver,
        isPromotedStream: Boolean(promotedStream),
        loadoutSnapshot,
        fieldVisit,
        fromPoseShare,
        transitionContext: lastExperienceTransitionCtx,
        portalController: portal,
        exitLabel,
        storage,
        onUgcPublished: handleUgcPublished,
        onExitToPlace: exitExperience,
        onOpenProfilePassport() {
          cleanupPortal();
          returnStoryContext = null;
          activeNoteReturnOrigin = null;
          lastExperienceTransitionCtx = null;
          router.navigate({ surface: 'main', tab: 'profile', placeId: null, experienceId: null, pose: null, returnTo: null });
        },
      });
      return;
    }

    // 2. Main 3-Tab Spatial Navigation
    cleanupPortal();
    cleanupExperience();
    tabBar.setVisible(true);
    tabBar.setActive(route.tab);

    if (route.tab === 'world') {
      const hasKnownPlace = !route.placeId
        || Boolean(destinationRegistry.getById(route.placeId))
        || Boolean(storyRegistry.getByPlace?.(route.placeId)?.length);
      if (route.placeId && !hasKnownPlace) {
        showToast('未找到该地点坐标，已回到「探索」信息流');
        router.navigate(
          { surface: 'main', tab: 'story', feedMode: 'live', placeId: null, experienceId: null, storyId: null, storyReaderOpen: false, returnTo: null },
          { replace: true },
        );
        return;
      }

      applySurfacePolarity('cinema', { withBridge: true });
      cleanupForeground();
      if (route.storyId && !returnStoryContext && !route.returnTo) {
        const st = storyRegistry.getById(route.storyId, storage);
        if (st && (!route.placeId || route.placeId === st.placeId)) {
          returnStoryContext = {
            tab: 'story',
            storyId: st.id,
            placeId: st.placeId,
            title: st.title,
            storyReaderOpen: false,
            readerScrollTop: 0,
          };
        }
      } else if (returnStoryContext?.placeId && route.placeId && route.placeId !== returnStoryContext.placeId) {
        returnStoryContext = null;
      }
      const worldReturnOrigin = route.placeId
        ? (route.returnTo || (returnStoryContext ? {
            kind: returnStoryContext.storyReaderOpen ? 'note' : 'explore',
            storyId: returnStoryContext.storyId,
            feedMode: returnStoryContext.feedMode || currentFeedMode || 'live',
            readerScrollTop: Number(returnStoryContext.readerScrollTop) || 0,
          } : null))
        : null;
      const defaultWorldDetent = typeof window !== 'undefined' && window.innerWidth < 820 ? 'peek' : 'half';
      worldStage.activate({
        placeId: route.placeId,
        detent: route.placeId ? (route.sheetDetent || 'half') : (route.sheetDetent || defaultWorldDetent),
        returnStory: returnStoryContext,
        returnOrigin: worldReturnOrigin,
      });
      return;
    }

    worldStage.deactivate();

    if (route.tab === 'profile') {
      applySurfacePolarity('paper', { withBridge: getSurfacePolarity() === 'cinema' });
      cleanupForeground();
      const targetSection = route.profileSection || lastProfileSection || null;
      const restoreProfileScroll = pendingProfileScrollTop;
      pendingProfileScrollTop = 0;
      activeForegroundSurface = mountProfileSurface(surfaceLayer, {
        destinationRegistry,
        storyRegistry,
        storage,
        initialSection: targetSection,
        initialScrollTop: restoreProfileScroll,
        onOpenStory(storyId, profileCtx = null) {
          if (!storyId) return;
          lastActiveStoryId = storyId;
          const sec = profileCtx?.section || lastProfileSection || 'saved';
          lastProfileSection = sec;
          const origin = { kind: 'profile', section: sec, scrollY: Number(profileCtx?.scrollY) || 0 };
          activeNoteReturnOrigin = origin;
          router.navigate({
            surface: 'main',
            tab: 'story',
            storyId,
            storyReaderOpen: true,
            readerScrollTop: 0,
            placeId: null,
            experienceId: null,
            returnTo: origin,
          });
        },
        onVisitPlace(placeId, profileCtx = null) {
          if (placeId) {
            const sec = profileCtx?.section || lastProfileSection || 'posts';
            lastProfileSection = sec;
            const origin = { kind: 'profile', section: sec, scrollY: Number(profileCtx?.scrollY) || 0 };
            router.navigate({
              surface: 'main',
              tab: 'world',
              placeId,
              storyId: null,
              returnTo: origin,
              sheetDetent: 'half',
            });
          } else {
            router.navigate({
              surface: 'main',
              tab: 'world',
              placeId: null,
              storyId: null,
              returnTo: null,
              sheetDetent: typeof window !== 'undefined' && window.innerWidth < 820 ? 'peek' : 'half',
            });
          }
        },
        onEnterScene(placeId, expId, snapshot, transitionCtx = null) {
          const place = placeId ? destinationRegistry.getById(placeId) : null;
          const sec = transitionCtx?.profileSection || lastProfileSection || 'posts';
          lastProfileSection = sec;
          const returnOrigin = {
            kind: 'profile',
            section: sec,
            scrollY: Number(transitionCtx?.scrollY) || 0,
          };
          pendingLoadoutOverride = snapshot || null;
          pendingFieldVisit = transitionCtx?.fieldVisit || null;
          pendingFromPoseShare = Boolean(transitionCtx?.fromPoseShare || transitionCtx?.fieldVisit);
          pendingTransitionCtx = {
            ...(transitionCtx || {}),
            fromUserAction: true,
            returnOrigin,
            originRect: transitionCtx?.originRect || findOriginCardRect(transitionCtx?.originCardSelector, null, placeId),
            mediaUrl: transitionCtx?.mediaUrl || place?.hero?.url || '',
            focalPoint: transitionCtx?.focalPoint || place?.hero?.position || '50% 44%',
            entryMode: transitionCtx?.entryMode || 'aperture-portal',
          };
          router.navigate({
            surface: 'experience',
            tab: 'profile',
            placeId,
            experienceId: expId || null,
            storyId: null,
            returnTo: returnOrigin,
            pose: null,
          });
        },
      });
      return;
    }

    // Default Tab 1: Story / Discovery / Live / Saved Feed
    if (route.storyReaderOpen && route.storyId && !storyRegistry.getById(route.storyId, storage)) {
      pendingSharedStoryPose = null;
      activeNoteReturnOrigin = null;
      showToast('未找到该篇现场手记，已回到「探索」推荐');
      router.navigate(
        { surface: 'main', tab: 'story', feedMode: 'live', storyId: null, storyReaderOpen: false, readerScrollTop: 0, placeId: null, experienceId: null, pose: null, returnTo: null },
        { replace: true },
      );
      return;
    }

    if (route.storyReaderOpen) {
      if (route.returnTo) activeNoteReturnOrigin = route.returnTo;
    } else {
      activeNoteReturnOrigin = null;
    }

    if (route.storyId && route.pose) {
      const sharedPose = decodePoseParam(route.pose);
      pendingSharedStoryPose = sharedPose
        ? { storyId: route.storyId, fieldVisit: sharedPose, rawPose: route.pose }
        : null;
    } else if (!route.storyReaderOpen) {
      pendingSharedStoryPose = null;
    }

    const activeFeedMode = route.feedMode || currentFeedMode || 'live';
    currentFeedMode = activeFeedMode;
    applySurfacePolarity(activeFeedMode === 'live' ? 'cinema' : 'paper');

    const targetStoryId = route.storyId || lastActiveStoryId || null;
    const noteBackLabel = activeNoteReturnOrigin ? getReturnLabel(activeNoteReturnOrigin) : '返回';
    if (activeForegroundSurface?.kind === 'story') {
      activeForegroundSurface.syncRouteState?.({
        storyId: targetStoryId,
        readerOpen: Boolean(route.storyReaderOpen),
        readerScrollTop: Number(route.readerScrollTop) || 0,
        readerBackLabel: noteBackLabel,
        feedMode: activeFeedMode,
      });
      return;
    }

    cleanupForeground();
    activeForegroundSurface = mountStoryFeedSurface(surfaceLayer, {
      destinationRegistry,
      storyRegistry,
      storage,
      initialStoryId: targetStoryId,
      initialReaderOpen: Boolean(route.storyReaderOpen),
      initialReaderScrollTop: Number(route.readerScrollTop) || 0,
      initialReaderBackLabel: noteBackLabel,
      initialFeedMode: activeFeedMode,
      onFeedModeChange(nextMode) {
        currentFeedMode = nextMode || 'live';
        const nextPolarity = currentFeedMode === 'live' ? 'cinema' : 'paper';
        applySurfacePolarity(nextPolarity, { withBridge: nextPolarity === 'cinema' });
      },
      onActiveStoryChange(storyId) {
        if (storyId) lastActiveStoryId = storyId;
      },
      onReaderRouteChange(storyId, isOpen, meta = {}) {
        if (storyId) lastActiveStoryId = storyId;
        if (!isOpen) {
          pendingSharedStoryPose = null;
          if (meta?.via === 'tag') {
            activeNoteReturnOrigin = null;
          } else if (activeNoteReturnOrigin) {
            const origin = activeNoteReturnOrigin;
            activeNoteReturnOrigin = null;
            navigateToReturnOrigin(origin);
            return;
          }
        }
        router.navigate({
          surface: 'main',
          tab: 'story',
          storyId,
          storyReaderOpen: Boolean(isOpen),
          readerScrollTop: 0,
          placeId: null,
          experienceId: null,
          ...(isOpen ? { returnTo: activeNoteReturnOrigin } : { pose: null, returnTo: null }),
        });
      },
      onOpenPlaceOnGlobe(placeId, fromStoryOrCtx) {
        const ctx = typeof fromStoryOrCtx === 'object' && fromStoryOrCtx
          ? fromStoryOrCtx
          : { tab: 'story', storyId: fromStoryOrCtx || null, storyReaderOpen: false, readerScrollTop: 0 };
        const fromStoryId = ctx.storyId || null;
        const place = placeId ? destinationRegistry.getById(placeId) : null;
        const feedModeNow = ctx.feedMode || currentFeedMode || 'live';
        const origin = ctx.storyReaderOpen && fromStoryId
          ? {
              kind: 'note',
              storyId: fromStoryId,
              feedMode: feedModeNow,
              readerScrollTop: Number(ctx.readerScrollTop) || 0,
              parentReturn: activeNoteReturnOrigin,
            }
          : (ctx.returnOrigin || {
              kind: feedModeNow === 'live' ? 'explore' : 'editorial',
              feedMode: feedModeNow,
              storyId: fromStoryId || lastActiveStoryId || null,
              scrollY: Number(ctx.scrollY) || 0,
            });

        if (fromStoryId) {
          lastActiveStoryId = fromStoryId;
          const st = storyRegistry.getById(fromStoryId, storage);
          returnStoryContext = {
            tab: 'story',
            storyId: st ? st.id : fromStoryId,
            placeId: st?.placeId || placeId || null,
            title: st ? st.title : '',
            feedMode: feedModeNow,
            storyReaderOpen: Boolean(ctx.storyReaderOpen),
            readerScrollTop: Number(ctx.readerScrollTop) || 0,
          };
          router.navigate(
            {
              surface: 'main',
              tab: 'story',
              feedMode: feedModeNow,
              storyId: returnStoryContext.storyId,
              storyReaderOpen: returnStoryContext.storyReaderOpen,
              readerScrollTop: returnStoryContext.readerScrollTop,
              placeId: null,
              experienceId: null,
              returnTo: ctx.storyReaderOpen ? activeNoteReturnOrigin : null,
            },
            { replace: true, silent: true },
          );
        }

        const sourceEl = ctx.sourceEl || (fromStoryId
          ? surfaceLayer.querySelector(`[data-story-id="${fromStoryId}"] .ml-mini-globe-svg, [data-story-id="${fromStoryId}"] [data-action="locate-globe"] svg`)
          : null);
        transitionMiniGlobeToEarth({
          sourceEl,
          lat: Number.isFinite(ctx.lat) ? ctx.lat : place?.lat,
          lon: Number.isFinite(ctx.lon) ? ctx.lon : place?.lon,
          targetRange: ctx.targetRange || 900000,
          worldController: worldStage,
        });

        router.navigate({
          surface: 'main',
          tab: 'world',
          placeId,
          storyId: fromStoryId,
          storyReaderOpen: false,
          readerScrollTop: 0,
          returnTo: origin,
          sheetDetent: 'half',
        });
      },
      onEnterScene(placeId, expId, fromStoryOrCtx, fieldVisit) {
        const ctx = typeof fromStoryOrCtx === 'object' && fromStoryOrCtx
          ? fromStoryOrCtx
          : { tab: 'story', storyId: fromStoryOrCtx || null, storyReaderOpen: false, readerScrollTop: 0 };
        const fromStoryId = ctx.storyId || null;
        const slideStoryId = ctx.slideStoryId || fromStoryId || lastActiveStoryId || null;
        const st = fromStoryId ? storyRegistry.getById(fromStoryId, storage) : null;
        const place = placeId ? destinationRegistry.getById(placeId) : null;
        const feedModeNow = ctx.feedMode || currentFeedMode || 'live';

        const returnOrigin = ctx.storyReaderOpen && fromStoryId
          ? {
              kind: 'note',
              storyId: fromStoryId,
              feedMode: feedModeNow,
              readerScrollTop: Number(ctx.readerScrollTop) || 0,
              parentReturn: activeNoteReturnOrigin,
            }
          : (ctx.returnOrigin || {
              kind: feedModeNow === 'live' ? 'explore' : 'editorial',
              feedMode: feedModeNow,
              storyId: slideStoryId,
              scrollY: Number(ctx.scrollY) || 0,
            });

        if (slideStoryId) {
          lastActiveStoryId = slideStoryId;
        }
        returnStoryContext = {
          tab: 'story',
          storyId: fromStoryId || slideStoryId,
          placeId: st?.placeId || placeId || null,
          title: st ? st.title : '',
          feedMode: feedModeNow,
          storyReaderOpen: Boolean(ctx.storyReaderOpen),
          readerScrollTop: Number(ctx.readerScrollTop) || 0,
        };
        router.navigate(
          {
            surface: 'main',
            tab: 'story',
            feedMode: feedModeNow,
            storyId: ctx.storyReaderOpen ? fromStoryId : slideStoryId,
            storyReaderOpen: Boolean(ctx.storyReaderOpen),
            readerScrollTop: Number(ctx.readerScrollTop) || 0,
            placeId: null,
            experienceId: null,
            returnTo: ctx.storyReaderOpen ? activeNoteReturnOrigin : null,
          },
          { replace: true, silent: true },
        );

        const sharedStoryPose = (
          pendingSharedStoryPose
          && pendingSharedStoryPose.storyId === fromStoryId
          && (!fieldVisit || fieldVisit === st?.fieldVisit)
        )
          ? pendingSharedStoryPose
          : null;
        const resolvedFieldVisit = sharedStoryPose?.fieldVisit || fieldVisit || ctx.fieldVisit || st?.fieldVisit || null;
        const isPoseShare = Boolean(sharedStoryPose || ctx.fromPoseShare || resolvedFieldVisit?.fromPoseShare);
        const originRect = ctx.originRect || findOriginCardRect(ctx.originCardSelector, slideStoryId || fromStoryId, placeId);
        const mediaEl = ctx.mediaEl || findOriginMediaEl(slideStoryId || fromStoryId, placeId);

        pendingFieldVisit = resolvedFieldVisit;
        pendingFromPoseShare = isPoseShare;
        pendingTransitionCtx = {
          fromUserAction: true,
          fromPoseShare: isPoseShare,
          promotedStream: ctx.promotedStream || null,
          returnToExplore: Boolean(ctx.returnToExplore || ctx.promotedStream || !ctx.storyReaderOpen),
          returnOrigin,
          feedMode: feedModeNow,
          slideStoryId,
          originRect,
          mediaEl,
          mediaUrl: ctx.mediaUrl || st?.frames?.[0]?.url || place?.hero?.url || '',
          focalPoint: ctx.focalPoint || st?.frames?.[0]?.position || place?.hero?.position || '50% 44%',
          entryMode: ctx.entryMode || (resolvedFieldVisit ? 'direct-match' : 'aperture-portal'),
          scrollY: Number.isFinite(ctx.scrollY) ? ctx.scrollY : null,
          originCardSelector: ctx.originCardSelector || (slideStoryId ? `[data-story-id="${slideStoryId}"]` : null),
        };

        router.navigate({
          surface: 'experience',
          tab: 'story',
          placeId,
          experienceId: expId || null,
          storyId: fromStoryId,
          returnTo: returnOrigin,
          pose: sharedStoryPose?.rawPose || null,
          storyReaderOpen: false,
          readerScrollTop: 0,
        });
      },
    });
  }

  // Initial render
  const initialRoute = router.getCurrent();
  renderRoute(initialRoute);

  // Idle-prewarm the 3D Earth when entering on Story or Profile tab so switching to World is instant
  let prewarmTimer = 0;
  let avatarPrewarmTimer = 0;
  let pinocPrewarmed = false;
  const triggerPinocPrewarm = () => {
    if (pinocPrewarmed || document.hidden) return;
    pinocPrewarmed = true;
    import('../../assets/pinoc-avatar/pinoc-avatar-runtime.mjs')
      .then((m) => m.prefetchPinocShowcaseAssets?.('fusion'))
      .catch(() => {});
  };
  const profileTabBtn = appRoot.querySelector('[data-tab="profile"]');
  if (profileTabBtn) {
    profileTabBtn.addEventListener('pointerdown', triggerPinocPrewarm, { passive: true, once: true });
    profileTabBtn.addEventListener('mouseenter', triggerPinocPrewarm, { passive: true, once: true });
  }
  if (initialRoute.surface === 'main' && initialRoute.tab !== 'world') {
    const scheduleIdle = window.requestIdleCallback || ((cb) => setTimeout(cb, 900));
    prewarmTimer = scheduleIdle(() => {
      worldStage.prewarm?.();
    }, { timeout: 1400 });
  }
  if (initialRoute.surface === 'main' && initialRoute.tab !== 'profile') {
    // Wait until home 3D stream settles before warming Tab 3 avatar in background (zero home contention)
    avatarPrewarmTimer = setTimeout(() => {
      if (document.visibilityState === 'visible') triggerPinocPrewarm();
    }, 6500);
  }

  // Expose lightweight QA & telemetry handle for automated verification
  window.__mocklifeApp = {
    version: '3.0.0-spatial-optical',
    destinationCount: destinationRegistry.getAll().length,
    playableCount: destinationRegistry.getPlayable().length,
    storyCount: storyRegistry.getAll().length,
    router,
    destinationRegistry,
    storyRegistry,
    gameplayRegistry,
    getSurfacePolarity,
    setSurfacePolarity,
    getThemeMode,
    setThemeMode,
    toggleThemeMode,
    prefetchExperienceTier1,
    decodePoseParam,
    onUgcPublished: handleUgcPublished,
  };

  return {
    destroy() {
      if (prewarmTimer) {
        (window.cancelIdleCallback || clearTimeout)(prewarmTimer);
      }
      if (avatarPrewarmTimer) {
        clearTimeout(avatarPrewarmTimer);
      }
      cleanupPortal();
      cleanupExperience();
      cleanupForeground();
      worldStage.destroy();
      tabBar.destroy();
      router.destroy();
    },
  };
}
