import { createDisposableScope } from '../core/disposable.mjs';
import { icon, esc } from '../design-system/icons.mjs';
import { mountSpatialSheet } from '../design-system/spatial-sheet.mjs';
import { renderNakedTabRail, renderEtchedMetaLine } from '../design-system/v3/v3-primitives.mjs';
import { renderPlaceDetailIntoSheet } from './place-detail-panel.mjs';
import { defineDestination } from '../registries/destination-registry.mjs';
import * as sceneReadinessMod from '../destinations/scene-readiness.mjs';
import { createWorldCreatorController } from './world-creator-sheet.mjs';
import { prefetchExperienceTier1 } from '../core/spatial-transition.mjs';

const THEME_RAIL_ITEMS = Object.freeze([
  { id: 'all', label: '全部', attrs: 'data-world-theme="all"' },
  { id: 'culture', label: '古迹', attrs: 'data-world-theme="culture"' },
  { id: 'city', label: '城市', attrs: 'data-world-theme="city"' },
  { id: 'nature', label: '山野', attrs: 'data-world-theme="nature"' },
  { id: 'ocean', label: '海岛', attrs: 'data-world-theme="ocean"' },
  { id: 'polar', label: '极地', attrs: 'data-world-theme="polar"' },
]);

const THEME_CATEGORY_MAP = Object.freeze({
  culture: new Set(['culture']),
  city: new Set(['city']),
  nature: new Set(['mountain', 'hiking', 'wilderness']),
  ocean: new Set(['island', 'diving']),
  polar: new Set(['polar']),
});

const CURATED_TOP_ORDER = new Map([
  ['soneva-jani-water-villa', 0],
  ['petra-treasury', 1],
  ['rome-colosseum', 2],
  ['everest', 3],
  ['paris', 4],
  ['berlin-brandenburg-gate', 5],
  ['highline', 6],
  ['osaka-shitennoji', 7],
  ['hida-furukawa-station', 8],
]);

const DISCOVERY_PAGE_SIZE = 60;

function formatOrbitalTelemetry(lon, lat, rangeM, compact = false) {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  const digits = compact ? 1 : 2;
  const coord = `${Math.abs(lat).toFixed(digits)}°${ns} · ${Math.abs(lon).toFixed(digits)}°${ew}`;
  if (!Number.isFinite(rangeM)) return coord;
  const altStr = rangeM >= 1000000
    ? `${Math.round(rangeM / 1000).toLocaleString('en-US')} km`
    : rangeM >= 10000
      ? `${(rangeM / 1000).toFixed(0)} km`
      : `${(rangeM / 1000).toFixed(1)} km`;
  return compact ? `${Math.abs(lat).toFixed(1)}°${ns} ${Math.abs(lon).toFixed(1)}°${ew} · ${altStr}` : `${coord} · ${altStr}`;
}

function getPlaceReadiness(placeId) {
  if (!placeId) return { ready: false, show3DBadge: false, statusLabel: '3D 制作中' };
  if (String(placeId).startsWith('ugc-')) {
    return { ready: true, show3DBadge: true, statusLabel: '共创 3D 现场', qaScore: 91 };
  }
  try {
    if (sceneReadinessMod?.getSceneReadinessForPlace) {
      return sceneReadinessMod.getSceneReadinessForPlace(placeId);
    }
    if (sceneReadinessMod?.getSceneReadiness) {
      return sceneReadinessMod.getSceneReadiness(placeId);
    }
  } catch {}
  return { ready: false, show3DBadge: false, statusLabel: '3D 制作中' };
}

function isFull3DPlace(place) {
  if (!place?.has3DScene) return false;
  const r = getPlaceReadiness(place.id);
  return Boolean(r?.ready && r?.isFull3DScene !== false && place.primaryExperience?.driver !== 'sharp-photo');
}

/**
 * Tab 2: Persistent 3D World Stage + Zero-Box Spatial Discovery Sheet (Cinema #0A0C0F).
 * - Mobile opens in `peek` detent (`74%` unobstructed 3D Earth) when `placeId == null`
 * - Minimal bottom sheet: 1 search input + 6-theme single-row `V3NakedTabRail` + unified place list (no continent split or duplicate 3D shelf)
 * - Marks `>=85` quality-passing 3D scenes with warm amber pulse (`#e5b776`) & lights up user footprints
 *   as a personal starlight constellation; tapping/zooming deeply smoothly dives into 3D
 */
export function createWorldStageController({
  worldCanvasLayer,
  surfaceLayer,
  destinationRegistry,
  storyRegistry,
  storage,
  onSelectPlaceRoute,
  onReturnToStory,
  onReturnToOrigin,
  onEnterExperience,
  onOpenStoryFromPlace,
  onSheetOcclusionChange,
} = {}) {
  const scope = createDisposableScope();
  worldCanvasLayer.dataset.stage = 'world';

  let globeCtrl = null;
  let globePromise = null;
  let globeFailed = false;
  let isStageActive = false;
  let selectedPlaceId = null;
  let activeReturnStory = null;
  let activeReturnOrigin = null;
  let activeUiScope = null;
  let uiWrapEl = null;
  let spatialSheet = null;
  let detailSubController = null;
  let loadMoreObserver = null;
  let savedDiscoveryScrollTop = 0;
  let visibleLimit = DISCOVERY_PAGE_SIZE;
  let livePose = { lon: 86.93, lat: 27.99, range: 13800000 };
  let telemetryActiveTimer = 0;
  let constellationRaf = 0;
  let markerObserver = null;
  let constellationSvg = null;
  let manualZoomArmed = false;
  let lastAutoDiveAt = 0;
  let readinessLoaded = false;

  const filters = {
    query: '',
    theme: 'all', // 'all' | 'culture' | 'city' | 'nature' | 'ocean' | 'polar'
  };

  const worldCreator = createWorldCreatorController({
    destinationRegistry,
    getLivePose: () => livePose,
    onStateChange() {
      updateWorldCreatorBtn();
    },
    onPublishedPlace(dest) {
      if (dest) {
        globeCtrl?.addPoint?.(dest);
        syncExploreLightDomains();
        scheduleMarkerSync();
      }
      if (!selectedPlaceId && spatialSheet) {
        renderDiscoveryResultsOnly(spatialSheet.bodySlot);
      }
      updateTelemetryHUD();
    },
    onFocusPublishedPlace(dest) {
      if (!dest?.id) return;
      filters.query = '';
      filters.theme = 'all';
      selectPlace(dest.id, { fly: true, detent: 'half', pushRoute: true });
    },
  });
  worldCreator.hydratePublishedPlaces();

  const virtualPlaceCache = new Map();
  const virtualSearchBlobMap = new WeakMap();
  let curatedVirtualList = null;

  function synthesizeVirtualPlaceFromStory(lead) {
    if (!lead?.placeId) return null;
    if (virtualPlaceCache.has(lead.placeId)) return virtualPlaceCache.get(lead.placeId);
    const lane = lead.vibeLane || '';
    const destCat = lane === '运动圣地'
      ? (/潜|海|浪|岛/.test(`${lead.title} ${lead.placeName}`) ? 'diving' : 'mountain')
      : lane === '古迹与博物馆'
        ? 'culture'
        : 'city';
    const heroFrame = lead.frames?.[0] || lead.media?.find((m) => m.kind === 'image') || {};
    const synthesized = defineDestination({
      id: lead.placeId,
      name: lead.placeName || lead.title,
      shortName: lead.placeName || lead.title,
      lat: Number.isFinite(lead.lat) ? lead.lat : 35.68,
      lon: Number.isFinite(lead.lon) ? lead.lon : 139.76,
      region: lead.region || 'asia',
      countryName: lead.countryName || '',
      category: destCat,
      categoryLabel: lead.format || lead.vibeLane || '风物图鉴',
      teaser: lead.title,
      description: lead.voiceNote || lead.dek || '',
      hero: {
        url: heroFrame.url || '',
        alt: heroFrame.alt || lead.placeName || lead.title,
        position: lead.focalPoint || heroFrame.position || '50% 45%',
        credit: lead.provenance?.credit || heroFrame.credit || '',
        sourceUrl: lead.provenance?.sourceUrl || '',
      },
      experiences: [],
    });
    virtualSearchBlobMap.set(synthesized, [
      lead.title,
      lead.placeName,
      lead.countryName,
      lead.vibeLane,
      ...(lead.tags || []),
      lead.voiceNote,
      lead.dek,
    ].filter(Boolean).join(' ').toLowerCase());
    virtualPlaceCache.set(lead.placeId, synthesized);
    return synthesized;
  }

  function getCuratedVirtualPlaces() {
    if (curatedVirtualList) return curatedVirtualList;
    const out = [];
    const seen = new Set();
    const allStories = storyRegistry?.getV3FeedNotes
      ? storyRegistry.getV3FeedNotes(storage)
      : (storyRegistry?.getAll?.() || []);
    for (const s of allStories) {
      if (!s?.placeId || !String(s.placeId).startsWith('curated-')) continue;
      if (seen.has(s.placeId) || destinationRegistry.getById(s.placeId)) continue;
      seen.add(s.placeId);
      const vp = synthesizeVirtualPlaceFromStory(s);
      if (vp) out.push(vp);
    }
    curatedVirtualList = out;
    return out;
  }

  function resolvePlaceById(placeId) {
    if (!placeId) return null;
    const nativePlace = destinationRegistry.getById(placeId);
    if (nativePlace) return nativePlace;
    if (virtualPlaceCache.has(placeId)) return virtualPlaceCache.get(placeId);
    const matchedStories = storyRegistry?.getByPlace?.(placeId, storage) || [];
    return matchedStories[0] ? synthesizeVirtualPlaceFromStory(matchedStories[0]) : null;
  }

  function focusGlobeOnPlace(ctrl, placeId) {
    if (!ctrl || !placeId) return;
    if (destinationRegistry.getById(placeId)) {
      const ok = ctrl.select?.(placeId, { detail: true });
      if (ok !== false) return;
    }
    const p = resolvePlaceById(placeId);
    if (p && Number.isFinite(p.lat) && Number.isFinite(p.lon)) {
      ctrl.flyTo?.({ lon: p.lon, lat: p.lat }, 850000);
    }
  }

  function collectFootprintPlaceIds() {
    const ordered = [];
    const seen = new Set();
    const pushId = (id) => {
      if (id && typeof id === 'string' && !seen.has(id)) {
        seen.add(id);
        ordered.push(id);
      }
    };
    try {
      for (const s of storage?.loadPassportStamps?.() || []) {
        pushId(typeof s === 'string' ? s : s?.placeId);
      }
      for (const j of storage?.loadJournals?.() || []) {
        pushId(j?.placeId);
      }
      if (typeof window !== 'undefined' && window.localStorage) {
        const rawDiscovery = window.localStorage.getItem('mocklife.v3.discovery_stamps');
        if (rawDiscovery) {
          const parsed = JSON.parse(rawDiscovery);
          if (parsed && typeof parsed === 'object') {
            for (const [k, v] of Object.entries(parsed)) {
              pushId(v?.placeId || k);
            }
          }
        }
        const rawPassport = window.localStorage.getItem('mocklife.v2.passport');
        if (rawPassport) {
          const parsedP = JSON.parse(rawPassport);
          if (Array.isArray(parsedP?.visited)) parsedP.visited.forEach(pushId);
          if (Array.isArray(parsedP?.stamps)) parsedP.stamps.forEach((s) => pushId(typeof s === 'string' ? s : s?.placeId));
        }
      }
    } catch {}
    return ordered;
  }

  function refreshReadinessOnce() {
    if (readinessLoaded) return;
    readinessLoaded = true;
    const loader = sceneReadinessMod?.loadSceneReadinessIndex
      ? sceneReadinessMod.loadSceneReadinessIndex().catch(() => null)
      : (typeof fetch === 'function'
          ? fetch('./scene-visits/scene-readiness.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
          : Promise.resolve(null));
    Promise.resolve(loader).then(() => {
      if (scope.disposed || !isStageActive) return;
      syncExploreLightDomains();
      decorateGlobeMarkers();
      if (!selectedPlaceId && spatialSheet) {
        renderDiscoveryResultsOnly(spatialSheet.bodySlot);
      }
    });
  }

  function hasActiveDiscoveryFilter() {
    return Boolean(filters.query.trim() || filters.theme !== 'all');
  }

  function scoreQueryMatch(place, q) {
    if (!q) return 0;
    const name = String(place.name || '').toLowerCase();
    const shortName = String(place.shortName || '').toLowerCase();
    const country = String(place.countryName || '').toLowerCase();
    const teaser = String(place.teaser || '').toLowerCase();
    if (shortName === q || name === q) return 100;
    if (shortName.startsWith(q) || name.startsWith(q)) return 80;
    if (shortName.includes(q) || name.includes(q)) return 60;
    if (country.includes(q)) return 40;
    if (teaser.includes(q)) return 25;
    return 10;
  }

  function matchesActiveTheme(place) {
    if (filters.theme === 'all') return true;
    const allowedCats = THEME_CATEGORY_MAP[filters.theme];
    return allowedCats ? allowedCats.has(place.category) : true;
  }

  function getFilteredPlaces() {
    const q = filters.query.trim().toLowerCase();
    const base = destinationRegistry.filter({
      query: filters.query,
      category: 'all',
      only3D: false,
      region: 'all',
    });

    const filtered = base.filter(matchesActiveTheme);

    // Include deduplicated curated-200 story places during search so Tab 1 & Tab 2 search match 100%
    if (q) {
      const seenNames = new Set(filtered.map((p) => String(p.shortName || p.name || '').toLowerCase()));
      for (const vp of getCuratedVirtualPlaces()) {
        if (!matchesActiveTheme(vp)) continue;
        const blob = virtualSearchBlobMap.get(vp) || `${vp.name} ${vp.teaser} ${vp.countryName}`.toLowerCase();
        if (!blob.includes(q)) continue;
        const key = String(vp.shortName || vp.name || '').toLowerCase();
        if (seenNames.has(key)) continue;
        seenNames.add(key);
        filtered.push(vp);
      }
    }

    // Unified natural ranking: search relevance -> UGC -> ready 3D (curated order) -> global places -> rebuilding last
    filtered.sort((a, b) => {
      if (q) {
        const scoreDiff = scoreQueryMatch(b, q) - scoreQueryMatch(a, q);
        if (scoreDiff !== 0) return scoreDiff;
      }
      const aUgc = String(a.id).startsWith('ugc-');
      const bUgc = String(b.id).startsWith('ugc-');
      if (aUgc !== bUgc) return aUgc ? -1 : 1;
      const aReadiness = a.has3DScene ? getPlaceReadiness(a.id) : null;
      const bReadiness = b.has3DScene ? getPlaceReadiness(b.id) : null;
      const aFull3D = Boolean(aReadiness?.ready && aReadiness?.isFull3DScene !== false && a.primaryExperience?.driver !== 'sharp-photo');
      const bFull3D = Boolean(bReadiness?.ready && bReadiness?.isFull3DScene !== false && b.primaryExperience?.driver !== 'sharp-photo');
      if (aFull3D !== bFull3D) return aFull3D ? -1 : 1;
      const aReady = Boolean(a.has3DScene && aReadiness?.ready);
      const bReady = Boolean(b.has3DScene && bReadiness?.ready);
      if (aReady !== bReady) return aReady ? -1 : 1;
      if (aReady && bReady) {
        const aRank = CURATED_TOP_ORDER.has(a.id) ? CURATED_TOP_ORDER.get(a.id) : 99;
        const bRank = CURATED_TOP_ORDER.has(b.id) ? CURATED_TOP_ORDER.get(b.id) : 99;
        if (aRank !== bRank) return aRank - bRank;
      }
      const aRebuilding = Boolean(a.has3DScene && !aReady);
      const bRebuilding = Boolean(b.has3DScene && !bReady);
      if (aRebuilding !== bRebuilding) return aRebuilding ? 1 : -1;
      return 0;
    });
    return filtered;
  }

  function syncGlobeFilter(matchedList = null) {
    if (!globeCtrl?.setFilter) return;
    if (!hasActiveDiscoveryFilter()) {
      globeCtrl.setFilter(null);
      return;
    }
    const list = matchedList || getFilteredPlaces();
    globeCtrl.setFilter(list.map((p) => p.id));
  }

  function setTelemetryActive(active) {
    const el = surfaceLayer.querySelector('.v3-world-telemetry');
    if (!el) return;
    clearTimeout(telemetryActiveTimer);
    if (active) {
      el.classList.add('is-active');
      telemetryActiveTimer = setTimeout(() => {
        el.classList.remove('is-active');
      }, 900);
    } else {
      el.classList.remove('is-active');
    }
  }

  function updateWorldCreatorBtn() {
    const btn = surfaceLayer.querySelector('[data-world-create]');
    if (!btn) return;
    const summary = worldCreator.getHudSummary();
    const compact = typeof window !== 'undefined' && window.innerWidth <= 430;
    const labelText = compact ? summary.shortLabel : summary.label;
    btn.classList.toggle('has-attention', Boolean(summary.hasAttention));
    btn.innerHTML = summary.hasAttention
      ? `<span class="v3-world-create-dot" aria-hidden="true"></span><span>${esc(labelText)}</span>`
      : `${icon('plus', 14)}<span>${esc(labelText)}</span>`;
  }

  function buildSchemeCExploreSpots() {
    const spots = [];
    const seen = new Set();
    const footprintIds = collectFootprintPlaceIds();
    for (const pid of footprintIds) {
      if (spots.length >= 20 || seen.has(pid)) continue;
      const p = resolvePlaceById(pid);
      if (p && Number.isFinite(p.lat) && Number.isFinite(p.lon)) {
        seen.add(pid);
        spots.push({ id: pid, lat: p.lat, lon: p.lon, explored: true, weight: 1.0 });
      }
    }
    // Include published community Co-Create worlds as explored amber light domains
    for (const p of destinationRegistry.getAll()) {
      if (spots.length >= 22) break;
      if (String(p.id).startsWith('ugc-') && !seen.has(p.id) && Number.isFinite(p.lat) && Number.isFinite(p.lon)) {
        seen.add(p.id);
        spots.push({ id: p.id, lat: p.lat, lon: p.lon, explored: true, weight: 1.0 });
      }
    }
    // Mark remaining walkable 3D flagship/library worlds with subtle warm portal beacons through the mist
    const playableSorted = [...destinationRegistry.getPlayable()].sort((a, b) => Number(isFull3DPlace(b)) - Number(isFull3DPlace(a)));
    for (const p of playableSorted) {
      if (spots.length >= 24) break;
      if (!seen.has(p.id) && isFull3DPlace(p) && Number.isFinite(p.lat) && Number.isFinite(p.lon)) {
        seen.add(p.id);
        spots.push({ id: p.id, lat: p.lat, lon: p.lon, explored: false, weight: 0.42 });
      }
    }
    return spots;
  }

  function syncExploreLightDomains() {
    if (!globeCtrl?.setExploreSpots) return;
    globeCtrl.setExploreSpots(buildSchemeCExploreSpots());
  }

  function getPlaceBackLabel(origin) {
    if (!origin || typeof origin !== 'object') return null;
    if (origin.kind === 'explore' || origin.kind === 'editorial') return '返回探索';
    if (origin.kind === 'note') return '返回手记';
    if (origin.kind === 'profile') return '返回我的';
    return null;
  }

  function updateTelemetryHUD() {
    const coordsEl = surfaceLayer.querySelector('[data-world-telemetry-coords]');
    const overviewBtn = surfaceLayer.querySelector('[data-world-overview]');
    const returnStoryBtn = surfaceLayer.querySelector('[data-return-story]');
    const compact = typeof window !== 'undefined' && window.innerWidth <= 430;
    if (coordsEl) {
      const baseText = formatOrbitalTelemetry(livePose.lon, livePose.lat, livePose.range, compact);
      const footprints = collectFootprintPlaceIds();
      const domainLabel = compact
        ? `${footprints.length} 光域`
        : `${footprints.length} 处光域已点亮`;
      coordsEl.innerHTML = footprints.length
        ? `${esc(baseText)} · <span class="v3-footprint-star" data-footprint-star="true" data-visited="true" style="display:inline-flex;align-items:center;gap:4px;color:var(--v3-signal-3d)"><span class="v3-portal-dot" aria-hidden="true"></span><span>${domainLabel}</span></span>`
        : `${esc(baseText)}`;
    }
    if (overviewBtn) {
      overviewBtn.hidden = !(livePose.range < 9600000 || selectedPlaceId);
    }
    if (returnStoryBtn) {
      // Never render a competing top-right back pill when Place Detail already carries the single top-left return pill
      returnStoryBtn.hidden = Boolean(selectedPlaceId) || !(activeReturnOrigin || activeReturnStory);
    }
    updateWorldCreatorBtn();
  }

  function ensureConstellationOverlay() {
    if (constellationSvg?.isConnected) return constellationSvg;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'v3-globe-constellation');
    svg.setAttribute('aria-hidden', 'true');
    worldCanvasLayer.append(svg);
    constellationSvg = svg;
    return svg;
  }

  function parseTransformPoint(el) {
    const t = el.style.transform || '';
    const m = t.match(/translate3d\(([-\d.]+)px,\s*([-\d.]+)px/);
    if (!m) return null;
    return { x: Number(m[1]) + 22, y: Number(m[2]) + 22 };
  }

  function decorateGlobeMarkers() {
    if (!isStageActive) return;
    const footprintIds = collectFootprintPlaceIds();
    const footprintSet = new Set(footprintIds);
    const points = worldCanvasLayer.querySelectorAll('[data-world-point]');
    const coordsByPlaceId = new Map();

    for (const btn of points) {
      const pid = btn.dataset.worldPoint;
      const place = destinationRegistry.getById(pid);
      const ready = isFull3DPlace(place);
      const isFootprint = footprintSet.has(pid);

      if (ready) {
        btn.dataset.v3Ready = '1';
        btn.dataset.ready3d = 'true';
        btn.setAttribute('data-ready-3d', 'true');
      } else {
        delete btn.dataset.v3Ready;
        delete btn.dataset.ready3d;
        btn.removeAttribute('data-ready-3d');
      }

      if (isFootprint) {
        btn.dataset.v3Footprint = '1';
        btn.dataset.footprintStar = '1';
        btn.dataset.visited = 'true';
        if (btn.style.visibility !== 'hidden') {
          const pt = parseTransformPoint(btn);
          if (pt) coordsByPlaceId.set(pid, pt);
        }
      } else {
        delete btn.dataset.v3Footprint;
        delete btn.dataset.footprintStar;
        delete btn.dataset.visited;
      }
    }

    const svg = ensureConstellationOverlay();
    const orderedPts = footprintIds.map((id) => coordsByPlaceId.get(id)).filter(Boolean);
    if (orderedPts.length < 2) {
      if (svg.childElementCount) svg.innerHTML = '';
      return;
    }
    const ptsAttr = orderedPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    svg.innerHTML = `
      <polyline points="${ptsAttr}" fill="none" stroke="rgba(229, 183, 118, 0.36)" stroke-width="1" stroke-dasharray="3 4" stroke-linecap="round" stroke-linejoin="round" />
      ${orderedPts.map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2" fill="rgba(245, 241, 232, 0.72)" />`).join('')}
    `;
  }

  function scheduleMarkerSync() {
    if (constellationRaf || !isStageActive) return;
    constellationRaf = requestAnimationFrame(() => {
      constellationRaf = 0;
      decorateGlobeMarkers();
    });
  }

  function diveIntoPlaceScene(place, { fromOverview = false } = {}) {
    if (!place?.has3DScene || !place.primaryExperience) return false;
    const now = Date.now();
    if (now - lastAutoDiveAt < 1200) return false;
    lastAutoDiveAt = now;
    manualZoomArmed = false;
    const exp = place.primaryExperience;
    const hasOpenDetail = !fromOverview && Boolean(selectedPlaceId && selectedPlaceId === place.id && detailSubController);
    onEnterExperience?.(place.id, exp.id, null, null, {
      mediaUrl: place.hero?.url || '',
      focalPoint: place.hero?.position || '50% 44%',
      entryMode: 'aperture-portal',
      originCardSelector: `.ml-detail-hero, [data-pick-place="${place.id}"]`,
      fromPlaceDetail: hasOpenDetail,
      fromOverview: !hasOpenDetail,
      currentPlaceId: hasOpenDetail ? place.id : null,
      sheetDetent: spatialSheet?.getDetent?.() || 'half',
      parentReturn: hasOpenDetail ? activeReturnOrigin : null,
    });
    return true;
  }

  function syncTabBarOcclusion() {
    if (!isStageActive || !spatialSheet) {
      onSheetOcclusionChange?.(false);
      return;
    }
    const mobile = window.innerWidth < 820;
    onSheetOcclusionChange?.(mobile && spatialSheet.getDetent() === 'full');
    globeCtrl?.setViewportOffset?.(computeSafeViewportOffset());
  }

  function computeSafeViewportOffset() {
    if (typeof window === 'undefined') return { x: 0, y: 0 };
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w >= 820) {
      return { x: Math.round(Math.min(184, w * 0.12)), y: 0 };
    }
    const detent = spatialSheet?.getDetent?.() || 'peek';
    if (detent === 'half') {
      return { x: 0, y: -Math.round(h * 0.20) };
    }
    if (detent === 'peek') {
      return { x: 0, y: -Math.round(h * 0.06) };
    }
    return { x: 0, y: 0 };
  }

  function renderFallbackEarthMap() {
    if (worldCanvasLayer.querySelector('[data-fallback-map]')) return;
    const fallback = document.createElement('div');
    fallback.dataset.fallbackMap = 'true';
    fallback.style.cssText = 'position:absolute;inset:0;overflow:hidden;display:grid;place-items:center;background:#0a0c0f;';
    fallback.innerHTML = `
      <img src="./assets/world/earth-blue-marble-2048.webp" alt="全球卫星底图" style="width:100%;height:100%;object-fit:cover;opacity:0.68;filter:saturate(1.06) contrast(1.04)">
    `;
    worldCanvasLayer.prepend(fallback);
  }

  function ensureGlobeMounted() {
    if (globeCtrl) return Promise.resolve(globeCtrl);
    if (globePromise) return globePromise;
    if (globeFailed) return Promise.resolve(null);

    worldCanvasLayer.dataset.stage = 'world';
    globePromise = import('../../world-orbit-v63.mjs')
      .then(async ({ mountContinuousWorld }) => {
        if (scope.disposed) return null;
        const allPlaces = destinationRegistry.getAll();
        const ctrl = await mountContinuousWorld(worldCanvasLayer, {
          points: allPlaces,
          selectedId: selectedPlaceId || 'everest',
          hasPassport: true,
          initialStage: 'world',
          viewportOffset: () => computeSafeViewportOffset(),
          isCreditsVisible: () => false,
          labelObstacles: () => {
            const rects = [];
            if (spatialSheet) rects.push(spatialSheet.getObstacleRect());
            const topBar = surfaceLayer.querySelector('.v3-world-hud-top');
            if (topBar) rects.push(topBar.getBoundingClientRect());
            return rects;
          },
          onSelect(id) {
            selectPlace(id, { fly: false, detent: 'half', pushRoute: true });
          },
          onRegion(group) {
            if (group?.region) {
              if (group.region === 'north-america' || group.region === 'south-america') {
                filters.rail = 'americas';
                filters.region = 'all';
              } else if (group.region === 'oceania' || group.region === 'polar') {
                filters.rail = 'ocean-polar';
                filters.region = 'all';
              } else if (group.region === 'asia' || group.region === 'europe' || group.region === 'africa') {
                filters.rail = group.region;
                filters.region = 'all';
              } else {
                filters.rail = 'all';
                filters.region = group.region;
              }
              visibleLimit = DISCOVERY_PAGE_SIZE;
              selectedPlaceId = null;
              renderSheetMode();
              spatialSheet?.setDetent('half');
            }
          },
          onView(info) {
            if (info?.view && Number.isFinite(info.view.lat) && Number.isFinite(info.view.lon)) {
              livePose = {
                lon: info.view.lon,
                lat: info.view.lat,
                range: info.view.range ?? info.view.height ?? livePose.range,
              };
              const isMoving = Boolean(info.view.flight || info.view.presentationProgress?.camera?.moving);
              setTelemetryActive(isMoving);
              updateTelemetryHUD();
              scheduleMarkerSync();
              if (manualZoomArmed && !info.view.flight && livePose.range <= 240000 && selectedPlaceId) {
                const p = destinationRegistry.getById(selectedPlaceId);
                if (isFull3DPlace(p)) diveIntoPlaceScene(p);
              }
            }
          },
          onState(info) {
            if (info?.state === 'error' && !info.recoverable) {
              globeFailed = true;
              renderFallbackEarthMap();
            }
          },
        });
        globeCtrl = ctrl;
        globeCtrl?.setPassport?.(true);
        globeCtrl?.setViewportOffset?.(computeSafeViewportOffset());
        syncGlobeFilter();
        syncExploreLightDomains();
        if (!isStageActive) {
          globeCtrl?.hibernate?.() ?? globeCtrl?.pause?.();
        } else if (selectedPlaceId) {
          focusGlobeOnPlace(globeCtrl, selectedPlaceId);
        }
        scheduleMarkerSync();
        return globeCtrl;
      })
      .catch((err) => {
        console.warn('[WorldStage] WebGL globe fallback:', err);
        globeFailed = true;
        renderFallbackEarthMap();
        return null;
      })
      .finally(() => {
        globePromise = null;
      });

    return globePromise;
  }

  function bindLazyImages(container) {
    for (const frame of container.querySelectorAll('.ml-media-frame')) {
      const img = frame.querySelector('img');
      if (!img) continue;
      if (img.complete && img.naturalWidth > 0) frame.classList.add('is-loaded');
      else {
        img.addEventListener('load', () => frame.classList.add('is-loaded'), { once: true });
        img.addEventListener('error', () => frame.classList.add('is-loaded'), { once: true });
      }
    }
  }

  function renderPlaceRowsHtml(slice) {
    const footprints = new Set(collectFootprintPlaceIds());
    return slice.map((p) => {
      const countryPart = p.countryName && !String(p.shortName || '').startsWith(p.countryName) ? p.countryName : '';
      const isReady3D = isFull3DPlace(p);
      const isVisited = footprints.has(p.id);
      const isCommunity = String(p.id).startsWith('ugc-');
      const subText = [countryPart, p.teaser || p.categoryLabel].filter(Boolean).join(' · ');
      return `
      <button type="button" class="ml-place-row" data-pick-place="${esc(p.id)}">
        <div class="ml-place-row-thumb ml-media-frame">
          ${p.hero.thumb ? `<img src="${esc(p.hero.thumb)}" alt="" loading="lazy" decoding="async">` : ''}
        </div>
        <div class="ml-place-row-info">
          <div class="ml-place-row-title">
            <strong>${esc(p.shortName)}</strong>
            ${isReady3D ? `<span class="v3-portal-dot" data-ready-3d="true" title="可漫游 3D 现场"></span>` : ''}
            ${isCommunity ? `<span style="font:var(--v3-type-etched);color:var(--v3-signal-3d)">共创</span>` : ''}
            ${isVisited ? `<span data-footprint-star="true" data-visited="true" style="font:var(--v3-type-etched);color:var(--v3-signal-3d)">已印章</span>` : ''}
          </div>
          ${subText ? `<span class="ml-place-row-sub">${esc(subText)}</span>` : ''}
        </div>
        <span style="color:var(--v3-ink-3);flex:none">${icon('chevronRight', 15)}</span>
      </button>
    `;
    }).join('');
  }

  function renderDiscoveryResultsOnly(bodySlot) {
    loadMoreObserver?.disconnect();
    loadMoreObserver = null;
    const resultsBox = bodySlot.querySelector('[data-discovery-results]');
    if (!resultsBox) return;

    const matched = getFilteredPlaces();
    syncGlobeFilter(matched);
    if (!matched.length) {
      const cleanQuery = filters.query.trim();
      resultsBox.innerHTML = `
        <div class="v3-empty-whisper">
          ${icon('compass', 24)}
          <strong>这片坐标还在地图之外</strong>
          <p>试试“珠峰”、“水屋”、“罗马”、“爱乐之城”，或由你上传实拍图共创这处新世界。</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:6px">
            <button type="button" class="v3-tonal-cta is-accent" data-open-creator-query="${esc(cleanQuery)}">${icon('plus', 14)}<span>共创「${esc(cleanQuery || '新地点')}」</span></button>
            <button type="button" class="v3-tonal-cta" data-reset-discovery>展开全部地点</button>
          </div>
        </div>
      `;
      return;
    }

    const visibleSlice = matched.slice(0, visibleLimit);
    const remaining = Math.max(0, matched.length - visibleSlice.length);
    const queryText = filters.query.trim();

    resultsBox.innerHTML = `
      ${queryText ? `<div class="v3-world-search-meta">${renderEtchedMetaLine([`找到 ${matched.length} 处`])}</div>` : ''}
      <div class="ml-place-list" data-place-list>
        ${renderPlaceRowsHtml(visibleSlice)}
      </div>
      <div data-load-more-wrap ${remaining > 0 ? '' : 'hidden'} style="padding:12px 0 6px;text-align:center">
        <button type="button" class="v3-tonal-cta" data-load-more>
          展开其余 ${remaining} 处
        </button>
      </div>
    `;

    bindLazyImages(resultsBox);

    function appendNextBatch() {
      if (visibleLimit >= matched.length) return;
      const prevEnd = visibleLimit;
      visibleLimit = Math.min(matched.length, visibleLimit + DISCOVERY_PAGE_SIZE);
      const nextSlice = matched.slice(prevEnd, visibleLimit);
      const listEl = resultsBox.querySelector('[data-place-list]');
      const wrapEl = resultsBox.querySelector('[data-load-more-wrap]');
      const btnEl = resultsBox.querySelector('[data-load-more]');
      if (listEl && nextSlice.length) {
        listEl.insertAdjacentHTML('beforeend', renderPlaceRowsHtml(nextSlice));
        bindLazyImages(listEl);
      }
      const left = Math.max(0, matched.length - visibleLimit);
      if (wrapEl) wrapEl.hidden = left <= 0;
      if (btnEl && left > 0) btnEl.textContent = `展开其余 ${left} 处`;
      if (left <= 0) {
        loadMoreObserver?.disconnect();
        loadMoreObserver = null;
      }
    }

    resultsBox.querySelector('[data-load-more]')?.addEventListener('click', appendNextBatch);

    const sentinel = resultsBox.querySelector('[data-load-more-wrap]');
    if (sentinel && remaining > 0 && typeof IntersectionObserver !== 'undefined') {
      loadMoreObserver = new IntersectionObserver((entries) => {
        if (entries.some((en) => en.isIntersecting)) {
          appendNextBatch();
        }
      }, { root: bodySlot, rootMargin: '280px' });
      loadMoreObserver.observe(sentinel);
    }
  }

  function renderDiscoveryMode() {
    detailSubController?.destroy?.();
    detailSubController = null;
    if (!spatialSheet) return;

    const { headerSlot, bodySlot } = spatialSheet;

    headerSlot.innerHTML = `
      <div class="v3-world-search-row">
        <label class="v3-world-search-box">
          ${icon('search', 15)}
          <input type="search" data-world-search placeholder="搜地点、电影或动漫巡礼…" value="${esc(filters.query)}" autocomplete="off">
          <button type="button" data-clear-query ${filters.query ? '' : 'hidden'} aria-label="清空搜索" style="color:var(--v3-ink-3);padding:4px">${icon('close', 14)}</button>
        </label>
      </div>
      <div class="v3-world-theme-wrap">
        ${renderNakedTabRail({ items: THEME_RAIL_ITEMS, activeId: filters.theme, className: 'has-baseline v3-world-theme-rail' })}
      </div>
    `;

    bodySlot.innerHTML = `<div data-discovery-results></div>`;
    renderDiscoveryResultsOnly(bodySlot);

    const searchInput = headerSlot.querySelector('[data-world-search]');
    const clearBtn = headerSlot.querySelector('[data-clear-query]');

    function syncDiscoveryHeaderState() {
      for (const b of headerSlot.querySelectorAll('[data-world-theme]')) {
        const active = b.dataset.worldTheme === filters.theme;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      if (clearBtn) clearBtn.hidden = !filters.query;
    }

    searchInput?.addEventListener('focus', () => {
      if (spatialSheet.getDetent() === 'peek') spatialSheet.setDetent('full');
    });

    searchInput?.addEventListener('input', () => {
      filters.query = searchInput.value;
      visibleLimit = DISCOVERY_PAGE_SIZE;
      if (clearBtn) clearBtn.hidden = !filters.query;
      renderDiscoveryResultsOnly(bodySlot);
    });

    headerSlot.onclick = (e) => {
      if (e.target.closest('[data-clear-query]')) {
        filters.query = '';
        visibleLimit = DISCOVERY_PAGE_SIZE;
        if (searchInput) {
          searchInput.value = '';
          searchInput.focus();
        }
        if (clearBtn) clearBtn.hidden = true;
        renderDiscoveryResultsOnly(bodySlot);
        return;
      }
      const themeBtn = e.target.closest('[data-world-theme]');
      if (themeBtn) {
        const nextTheme = themeBtn.dataset.worldTheme || 'all';
        filters.theme = nextTheme;
        visibleLimit = DISCOVERY_PAGE_SIZE;
        savedDiscoveryScrollTop = 0;
        bodySlot.scrollTop = 0;
        syncDiscoveryHeaderState();
        renderDiscoveryResultsOnly(bodySlot);
        if (nextTheme === 'all') {
          globeCtrl?.setMode?.('overview');
        }
      }
    };

    bodySlot.onclick = (e) => {
      const openCreatorBtn = e.target.closest('[data-open-creator-query]');
      if (openCreatorBtn) {
        worldCreator.open({ prefillName: openCreatorBtn.dataset.openCreatorQuery || '', prefillPose: livePose });
        return;
      }
      if (e.target.closest('[data-reset-discovery]')) {
        filters.query = '';
        filters.theme = 'all';
        visibleLimit = DISCOVERY_PAGE_SIZE;
        savedDiscoveryScrollTop = 0;
        bodySlot.scrollTop = 0;
        if (searchInput) searchInput.value = '';
        syncDiscoveryHeaderState();
        renderDiscoveryResultsOnly(bodySlot);
        globeCtrl?.setMode?.('overview');
        return;
      }
      const pick = e.target.closest('[data-pick-place]');
      if (pick) {
        selectPlace(pick.dataset.pickPlace, { fly: true, detent: 'half', pushRoute: true });
      }
    };

    if (savedDiscoveryScrollTop > 0) {
      bodySlot.scrollTop = savedDiscoveryScrollTop;
    }
  }

  function renderSheetMode() {
    loadMoreObserver?.disconnect();
    loadMoreObserver = null;
    if (!spatialSheet) return;
    const place = selectedPlaceId ? resolvePlaceById(selectedPlaceId) : null;
    updateTelemetryHUD();
    if (!place) {
      renderDiscoveryMode();
      return;
    }

    detailSubController?.destroy?.();
    spatialSheet.headerSlot.onclick = null;
    spatialSheet.bodySlot.onclick = null;
    detailSubController = renderPlaceDetailIntoSheet({
      headerSlot: spatialSheet.headerSlot,
      bodySlot: spatialSheet.bodySlot,
      place,
      destinationRegistry,
      storyRegistry,
      storage,
      backLabel: getPlaceBackLabel(activeReturnOrigin),
      onBackToList() {
        if (activeReturnOrigin) {
          const origin = activeReturnOrigin;
          activeReturnOrigin = null;
          activeReturnStory = null;
          if (onReturnToOrigin) {
            onReturnToOrigin(origin);
          } else {
            onReturnToStory?.(origin.storyId || null);
          }
          return;
        }
        selectedPlaceId = null;
        activeReturnStory = null;
        renderDiscoveryMode();
        spatialSheet?.setDetent(window.innerWidth < 820 ? 'peek' : 'half');
        updateTelemetryHUD();
        onSelectPlaceRoute?.(null);
      },
      onSelectNearbyPlace(nextPlaceId) {
        selectPlace(nextPlaceId, { fly: true, detent: 'half', pushRoute: true });
      },
      onEnterExperience(placeId, expId, loadoutSnapshot, fieldVisit, transitionCtx) {
        onEnterExperience?.(placeId, expId, loadoutSnapshot, fieldVisit, {
          ...(transitionCtx || {}),
          fromPlaceDetail: true,
          currentPlaceId: place.id,
          sheetDetent: spatialSheet?.getDetent?.() || 'half',
          parentReturn: activeReturnOrigin,
        });
      },
      onOpenStory(storyId) {
        onOpenStoryFromPlace?.(storyId, {
          placeId: place.id,
          sheetDetent: spatialSheet?.getDetent?.() || 'half',
          parentReturn: activeReturnOrigin,
        });
      },
    });
  }

  const prewarmedEarthPlaceIds = new Set();

  function prewarmSelectedPlace(place) {
    if (!place || !place.has3DScene) return;
    if (prewarmedEarthPlaceIds.has(place.id)) return;
    prewarmedEarthPlaceIds.add(place.id);
    const exp = place.primaryExperience || place.experiences?.[0] || null;
    if (exp) {
      prefetchExperienceTier1({
        experienceId: exp.id,
        driverId: exp.driver,
        placeId: place.id,
        entryUrl: exp.entryUrl || null,
      }).catch(() => {});
    }
  }

  function selectPlace(placeId, { fly = true, detent = 'half', pushRoute = false } = {}) {
    const place = placeId ? resolvePlaceById(placeId) : null;
    if (!selectedPlaceId && place && spatialSheet) {
      savedDiscoveryScrollTop = spatialSheet.bodySlot.scrollTop;
    }
    const prevPlaceId = selectedPlaceId;
    selectedPlaceId = place ? place.id : null;
    if (!selectedPlaceId || (prevPlaceId && selectedPlaceId !== prevPlaceId)) {
      activeReturnStory = null;
      activeReturnOrigin = null;
    }
    if (place) {
      livePose = { lon: place.lon, lat: place.lat, range: livePose.range };
      prewarmSelectedPlace(place);
    }
    if (spatialSheet && detent) {
      spatialSheet.setDetent(detent, { notify: false });
    }
    globeCtrl?.setViewportOffset?.(computeSafeViewportOffset());
    if (fly && place && globeCtrl) {
      focusGlobeOnPlace(globeCtrl, place.id);
    }
    if (spatialSheet) {
      renderSheetMode();
      syncTabBarOcclusion();
    }
    if (pushRoute) {
      onSelectPlaceRoute?.(selectedPlaceId);
    }
    scheduleMarkerSync();
  }

  function activate({ placeId = null, detent = null, returnStory = null, returnOrigin = null } = {}) {
    const normalizedPlaceId = placeId && resolvePlaceById(placeId) ? placeId : null;
    const defaultMobile = typeof window !== 'undefined' && window.innerWidth < 820 ? 'peek' : 'half';
    const targetDetent = normalizedPlaceId ? (detent || 'half') : (detent || defaultMobile);
    const nextOrigin = returnOrigin || (returnStory ? { kind: returnStory.storyReaderOpen ? 'note' : 'explore', storyId: returnStory.storyId, feedMode: returnStory.feedMode || 'live', readerScrollTop: returnStory.readerScrollTop || 0 } : null);
    const originChanged = JSON.stringify(nextOrigin || null) !== JSON.stringify(activeReturnOrigin || null);
    activeReturnStory = returnStory || null;
    activeReturnOrigin = normalizedPlaceId ? nextOrigin : null;
    manualZoomArmed = false;

    if (isStageActive && spatialSheet && uiWrapEl?.isConnected) {
      if (normalizedPlaceId !== selectedPlaceId || (normalizedPlaceId && originChanged)) {
        if (!selectedPlaceId && normalizedPlaceId) {
          savedDiscoveryScrollTop = spatialSheet.bodySlot.scrollTop;
        }
        selectedPlaceId = normalizedPlaceId;
        if (selectedPlaceId) {
          const p = resolvePlaceById(selectedPlaceId);
          if (p) {
            livePose = { lon: p.lon, lat: p.lat, range: livePose.range };
            prewarmSelectedPlace(p);
          }
          globeCtrl?.setViewportOffset?.(computeSafeViewportOffset());
          focusGlobeOnPlace(globeCtrl, selectedPlaceId);
        } else if (livePose.range < 4500000) {
          globeCtrl?.setMode?.('overview');
        }
        renderSheetMode();
      } else {
        updateTelemetryHUD();
      }
      if (targetDetent && spatialSheet.getDetent() !== targetDetent) {
        spatialSheet.setDetent(targetDetent);
      }
      syncTabBarOcclusion();
      syncExploreLightDomains();
      scheduleMarkerSync();
      return;
    }

    isStageActive = true;
    worldCanvasLayer.dataset.stage = 'world';
    worldCanvasLayer.classList.remove('is-inactive');
    worldCanvasLayer.inert = false;
    selectedPlaceId = normalizedPlaceId;
    if (selectedPlaceId) {
      const p = resolvePlaceById(selectedPlaceId);
      if (p) {
        livePose = { lon: p.lon, lat: p.lat, range: 850000 };
        prewarmSelectedPlace(p);
      }
    }

    const alreadyHadCtrl = Boolean(globeCtrl);
    ensureGlobeMounted().then((ctrl) => {
      if (!isStageActive) return;
      ctrl?.wake?.() ?? ctrl?.resume?.();
      ctrl?.setViewportOffset?.(computeSafeViewportOffset());
      syncExploreLightDomains();
      if (alreadyHadCtrl && selectedPlaceId) {
        focusGlobeOnPlace(ctrl, selectedPlaceId);
      } else if (alreadyHadCtrl && !selectedPlaceId && livePose.range < 4500000) {
        ctrl?.setMode?.('overview');
      }
      scheduleMarkerSync();
    });

    activeUiScope?.dispose();
    activeUiScope = createDisposableScope();

    const uiWrap = document.createElement('div');
    uiWrapEl = uiWrap;
    uiWrap.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
    uiWrap.innerHTML = `
      <div class="v3-world-hud-top">
        <div class="v3-world-telemetry v3-etched-meta-line is-over-media" aria-live="polite">
          <span data-world-telemetry-coords>${esc(formatOrbitalTelemetry(livePose.lon, livePose.lat, livePose.range, window.innerWidth <= 430))}</span>
        </div>
        <div class="v3-world-tools">
          <button type="button" class="v3-world-hud-pill" data-return-story hidden title="返回来源页">
            ${icon('back', 14)}
            <span>返回</span>
          </button>
          <button type="button" class="v3-world-hud-pill" data-world-overview title="回到全球全景" hidden>
            ${icon('compass', 14)}
            <span>全景</span>
          </button>
          <button type="button" class="v3-world-create-btn" data-world-create title="上传地点与实拍图，参与共创 3D 世界">
            ${icon('plus', 14)}
            <span>共创</span>
          </button>
        </div>
      </div>
    `;
    surfaceLayer.replaceChildren(uiWrap);

    spatialSheet = mountSpatialSheet(uiWrap, {
      initialDetent: targetDetent,
      polarity: 'cinema',
      ariaLabel: '全球地点探索面板',
      onDetentChange() {
        syncTabBarOcclusion();
      },
    });
    activeUiScope.listen(spatialSheet.element, 'transitionend', (ev) => {
      if (ev.target === spatialSheet?.element && ev.propertyName === 'transform') {
        globeCtrl?.setViewportOffset?.(computeSafeViewportOffset());
      }
    });

    markerObserver?.disconnect();
    markerObserver = new MutationObserver(() => scheduleMarkerSync());
    markerObserver.observe(worldCanvasLayer, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });

    activeUiScope.listen(worldCanvasLayer, 'wheel', () => {
      manualZoomArmed = true;
      setTelemetryActive(true);
    }, { passive: true });
    activeUiScope.listen(worldCanvasLayer, 'pointerdown', () => {
      manualZoomArmed = true;
      setTelemetryActive(true);
    });
    activeUiScope.listen(worldCanvasLayer, 'click', (ev) => {
      const ptBtn = ev.target.closest('[data-world-point].selected');
      if (!ptBtn) return;
      const p = destinationRegistry.getById(ptBtn.dataset.worldPoint);
      if (p?.has3DScene && getPlaceReadiness(p.id).ready) {
        diveIntoPlaceScene(p, { fromOverview: !selectedPlaceId || spatialSheet?.getDetent?.() === 'peek' });
      }
    });

    activeUiScope.add(() => {
      clearTimeout(telemetryActiveTimer);
      cancelAnimationFrame(constellationRaf);
      constellationRaf = 0;
      markerObserver?.disconnect();
      markerObserver = null;
      constellationSvg?.remove();
      constellationSvg = null;
      loadMoreObserver?.disconnect();
      loadMoreObserver = null;
      detailSubController?.destroy?.();
      detailSubController = null;
      spatialSheet?.destroy();
      spatialSheet = null;
      uiWrapEl = null;
      onSheetOcclusionChange?.(false);
    });

    activeUiScope.listen(window, 'keydown', (e) => {
      if (e.key !== 'Escape' || !isStageActive || !selectedPlaceId) return;
      if (document.querySelector('.v3-wc-backdrop, .v3-atelier-backdrop, .v3-note-detail, .ml-lightbox')) return;
      if (activeReturnOrigin) {
        const origin = activeReturnOrigin;
        activeReturnOrigin = null;
        activeReturnStory = null;
        if (onReturnToOrigin) onReturnToOrigin(origin);
        else onReturnToStory?.(origin.storyId || null);
        return;
      }
      selectedPlaceId = null;
      activeReturnStory = null;
      renderDiscoveryMode();
      spatialSheet?.setDetent(window.innerWidth < 820 ? 'peek' : 'half');
      updateTelemetryHUD();
      onSelectPlaceRoute?.(null);
    });

    activeUiScope.listen(window, 'resize', () => {
      syncTabBarOcclusion();
      updateTelemetryHUD();
      scheduleMarkerSync();
    });

    activeUiScope.listen(uiWrap, 'click', (e) => {
      if (e.target.closest('[data-world-create]')) {
        worldCreator.open({ prefillPose: livePose });
        return;
      }
      if (e.target.closest('[data-return-story]')) {
        const origin = activeReturnOrigin;
        const storyId = origin?.storyId || activeReturnStory?.storyId || null;
        activeReturnOrigin = null;
        activeReturnStory = null;
        if (origin && onReturnToOrigin) onReturnToOrigin(origin);
        else onReturnToStory?.(storyId);
        return;
      }
      if (e.target.closest('[data-world-overview]')) {
        selectedPlaceId = null;
        activeReturnStory = null;
        activeReturnOrigin = null;
        manualZoomArmed = false;
        renderDiscoveryMode();
        globeCtrl?.setMode?.('overview');
        if (spatialSheet && window.innerWidth < 820) {
          spatialSheet.setDetent('peek');
        }
        updateTelemetryHUD();
        onSelectPlaceRoute?.(null);
      }
    });

    renderSheetMode();
    syncTabBarOcclusion();
    refreshReadinessOnce();
    scheduleMarkerSync();
  }

  function deactivate() {
    isStageActive = false;
    manualZoomArmed = false;
    worldCreator.close();
    onSheetOcclusionChange?.(false);
    loadMoreObserver?.disconnect();
    loadMoreObserver = null;
    activeUiScope?.dispose();
    activeUiScope = null;
    if (globeCtrl?.hibernate) {
      globeCtrl.hibernate();
    } else {
      globeCtrl?.pause?.();
    }
    worldCanvasLayer.classList.add('is-inactive');
    worldCanvasLayer.inert = true;
  }

  return {
    activate,
    deactivate,
    selectPlace,
    prewarm() {
      if (!navigator.connection?.saveData) {
        import('../../world-orbit-v63.mjs').catch(() => {});
      }
    },
    destroy() {
      deactivate();
      worldCreator.destroy();
      globeCtrl?.destroy?.();
      globeCtrl = null;
      scope.dispose();
    },
  };
}
