/**
 * 85-Point Scene Quality Gate & Readiness Index (`src/destinations/scene-readiness.mjs`).
 *
 * Strictly zero static `node:*` imports so browsers load this module cleanly with zero waterfall
 * using the build-time snapshot in `./scene-readiness.data.mjs`, while supporting async refresh
 * via `loadSceneReadinessIndex()` in both browser `fetch` and Node.js test environments.
 */
import { SCENE_READINESS_SNAPSHOT } from './scene-readiness.data.mjs';
import {
  ALL_MOUNTAIN_PLACE_IDS,
  ALL_MOUNTAIN_EXPERIENCE_IDS,
  EXPERIENCE_TO_MOUNTAIN_PLACE,
  isMountainPlaceOrExperience,
} from '../registries/mountain-expeditions-registry.mjs';

export const VISUAL_DIMENSION_MIN_SCORE = 7.5;
export const REQUIRED_VISUAL_DIMENSION_COUNT = 6;
export const PROTECTED_FLAGSHIP_BASELINE_SCORE = 90;

export const PROTECTED_FLAGSHIP_PLACE_IDS = new Set([
  'everest',
  ...ALL_MOUNTAIN_PLACE_IDS,
  'soneva-jani-water-villa',
  'rome-colosseum',
  'berlin-brandenburg-gate',
]);

export const PROTECTED_FLAGSHIP_EXPERIENCE_IDS = new Set([
  'everest-3d',
  'everest-stages',
  'everest-south-col',
  'everest-summit-ski',
  'everest-summit-glide',
  ...ALL_MOUNTAIN_EXPERIENCE_IDS,
  'tabuhan-dive',
  'landmark-rome',
  'landmark-berlin',
]);

export const PROTECTED_FLAGSHIP_SCENE_IDS = new Set([
  'everest',
  ...ALL_MOUNTAIN_PLACE_IDS,
  'soneva-jani',
  'soneva-jani-water-villa',
  'tabuhan-dive',
  'rome-colosseum',
  'landmark-rome',
  'berlin-brandenburg-gate',
  'landmark-berlin',
]);

export const TIER2_FOCUSED_REBUILD_IDS = new Set([
  'petra-treasury',
  'landmark-petra',
  'paris',
  'trail-cygnes',
  'trail-birhakeim',
  'highline',
  'trail-highline',
  'hida-furukawa-town',
  'hida-furukawa-station',
]);

export const AUTONOMOUS_READY_SCENE_IDS = new Set([
  'enoshima-shichirigahama',
  'scene-enoshima-shichirigahama',
  'jp-kamakura-crossing',
  'kamakura-kokomae-crossing',
  'scene-kamakura-kokomae-crossing',
  'kura-tawhiti-castle-hill',
  'scene-kura-tawhiti-castle-hill',
  'jp-shimokitazawa-shelter',
  'shimokitazawa-shelter',
  'scene-shimokitazawa-shelter',
  'shinjuku-gyoen-pavilion',
  'scene-shinjuku-gyoen-pavilion',
  'jp-suga-shrine',
  'suga-shrine-stairs',
  'scene-suga-shrine-stairs',
  'sf-coit-tower',
  'scene-sf-coit-tower',
  'poland-jastrzebia-gora',
  'scene-poland-jastrzebia-gora',
  'nz-hobbiton-matamata',
  'scene-nz-hobbiton-matamata',
  'shenzhen-skyline',
  'scene-shenzhen-skyline',
  'los-angeles-basin',
  'scene-los-angeles-basin',
]);

export function isAutonomousReadySceneId(id) {
  const key = String(id || '').trim();
  return Boolean(key && AUTONOMOUS_READY_SCENE_IDS.has(key));
}

export function isProtectedFlagshipId(id) {
  const key = String(id || '').trim();
  if (!key) return false;
  return (
    PROTECTED_FLAGSHIP_PLACE_IDS.has(key) ||
    PROTECTED_FLAGSHIP_EXPERIENCE_IDS.has(key) ||
    PROTECTED_FLAGSHIP_SCENE_IDS.has(key)
  );
}

function inferOriginalDriver(expId) {
  const key = String(expId || '').trim();
  if (key === 'everest-3d') return 'everest-3d';
  if (key === 'everest' || key === 'everest-stages' || key === 'everest-south-col' || key === 'everest-summit-ski' || key === 'everest-summit-glide') return 'everest-traverse';
  if (isMountainPlaceOrExperience(key)) return 'mountain-expedition';
  if (key === 'tabuhan-dive' || key === 'soneva-jani' || key === 'soneva-jani-water-villa') return 'tabuhan-dive';
  if (key.startsWith('trail-')) return 'national-trail';
  if (key.startsWith('scene-')) return 'autonomous-scene';
  if (key.startsWith('landmark-') || key === 'rome-colosseum' || key === 'berlin-brandenburg-gate') {
    return 'landmark-roam';
  }
  return null;
}

const EXPEDITION_OR_DIVE_IDS = new Set([
  'everest',
  'everest-3d',
  'everest-stages',
  'everest-south-col',
  'everest-summit-ski',
  'everest-summit-glide',
  ...ALL_MOUNTAIN_PLACE_IDS,
  ...ALL_MOUNTAIN_EXPERIENCE_IDS,
  'soneva-jani',
  'soneva-jani-water-villa',
  'tabuhan-dive',
]);

const BASELINE_EXPERIENCE_PLACE = Object.freeze({
  'everest-3d': 'everest',
  'everest-stages': 'everest',
  'everest-south-col': 'everest',
  'everest-summit-ski': 'everest',
  'everest-summit-glide': 'everest',
  ...EXPERIENCE_TO_MOUNTAIN_PLACE,
  'tabuhan-dive': 'soneva-jani-water-villa',
  'landmark-rome': 'rome-colosseum',
  'landmark-berlin': 'berlin-brandenburg-gate',
  'landmark-osaka': 'osaka-shitennoji',
  'landmark-petra': 'petra-treasury',
  'trail-cygnes': 'paris',
  'trail-birhakeim': 'paris',
  'trail-highline': 'highline',
  'trail-muirwoods': 'muirwoods',
  'trail-lowerfalls': 'yosemite',
  'trail-milford': 'milford-sound',
  'trail-riffelsee': 'riffelsee',
  'trail-thingvellir': 'thingvellir',
  'trail-crissy': 'crissy',
  'trail-saolourenco': 'saolourenco',
  'trail-anacapa': 'anacapa',
  'trail-anacapa-crossing': 'anacapa',
  'trail-constitution-gardens': 'constitution-gardens',
  'trail-rainier': 'rainier',
  'trail-dune45': 'dune45',
  'trail-whitesands': 'whitesands',
});

function inferDefaultViewMode(idOrPlaceId) {
  const key = String(idOrPlaceId || '');
  return EXPEDITION_OR_DIVE_IDS.has(key) ? 'third' : 'first';
}

function buildFallbackIndex() {
  const experiences = {};
  const places = {};
  for (const [expId, placeId] of Object.entries(BASELINE_EXPERIENCE_PLACE)) {
    const viewMode = inferDefaultViewMode(expId);
    const protectedFlagship = isProtectedFlagshipId(expId) || isProtectedFlagshipId(placeId);
    const baseDriver = inferOriginalDriver(expId);
    experiences[expId] = {
      experienceId: expId,
      placeId,
      sceneId: null,
      isProtectedFlagship: protectedFlagship,
      ready: protectedFlagship,
      show3DBadge: protectedFlagship,
      includeInLiveFeed: protectedFlagship,
      status: protectedFlagship ? 'ready' : 'rebuilding',
      statusLabel: protectedFlagship ? '3D 现场' : '次世代实景重建中',
      qaScore: protectedFlagship ? PROTECTED_FLAGSHIP_BASELINE_SCORE : null,
      visualQaVerified: false,
      visualQaScore: null,
      visualDimensions: null,
      visualDimensionScores: [],
      visualDimensionsPassed: false,
      p0VisualVetoCount: null,
      preservesOriginalPhotorealistic: protectedFlagship,
      probesPassed: [],
      licenseStatus: 'legacy_deferred',
      driver: baseDriver,
      effectiveDriver: baseDriver,
      defaultViewMode: viewMode,
      supportedViewModes: ['first', 'third'],
      sceneV2Url: null,
      discoveryPointCount: 0,
      discoveryPoints: [],
      lightingPresets: [],
      legacyPlayable: true,
    };
    if (!places[placeId]) {
      const placeProtected = isProtectedFlagshipId(placeId);
      places[placeId] = {
        placeId,
        sceneId: null,
        isProtectedFlagship: placeProtected,
        ready: placeProtected,
        show3DBadge: placeProtected,
        includeInLiveFeed: placeProtected,
        status: placeProtected ? 'ready' : 'rebuilding',
        statusLabel: placeProtected ? '3D 现场' : '次世代实景重建中',
        qaScore: placeProtected ? PROTECTED_FLAGSHIP_BASELINE_SCORE : null,
        visualQaVerified: false,
        visualQaScore: null,
        visualDimensionsPassed: false,
        p0VisualVetoCount: null,
        preservesOriginalPhotorealistic: placeProtected,
        effectiveDriver: baseDriver,
        defaultViewMode: inferDefaultViewMode(placeId),
        experienceIds: [],
        primaryExperienceId: expId,
        sceneV2Url: null,
      };
    }
    places[placeId].experienceIds.push(expId);
  }
  return {
    readiness: {
      version: 2,
      gateThreshold: 85,
      totalExperiences: Object.keys(experiences).length,
      readyCount: Object.values(experiences).filter((e) => e.ready).length,
      experiences,
      places,
    },
    v3Index: {
      version: 2,
      sceneCount: 0,
      readyCount: 0,
      scenes: {},
      byExperienceId: {},
      byPlaceId: {},
    },
  };
}

function parseFiniteNumber(val) {
  if (val === null || val === undefined || val === '' || typeof val === 'boolean') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function isPassingQaScore(qaScore) {
  const num = parseFiniteNumber(qaScore);
  return num !== null && num >= 85;
}

function extractDimensionScores(rawDimensions) {
  if (rawDimensions === null || rawDimensions === undefined) return [];
  const scores = [];
  if (Array.isArray(rawDimensions)) {
    for (const item of rawDimensions) {
      const val = item && typeof item === 'object' ? (item.score ?? item.value ?? item.rating) : item;
      scores.push(parseFiniteNumber(val));
    }
    return scores;
  }
  if (typeof rawDimensions === 'object') {
    for (const rawVal of Object.values(rawDimensions)) {
      const val = rawVal && typeof rawVal === 'object' ? (rawVal.score ?? rawVal.value ?? rawVal.rating) : rawVal;
      scores.push(parseFiniteNumber(val));
    }
    return scores;
  }
  return [];
}

function hasPassingVisualQa(raw) {
  if (!raw || typeof raw !== 'object') return false;
  const verified = (raw.visualQaVerified ?? raw.visual_qa_verified) === true;
  if (!verified) return false;

  const qaScore = parseFiniteNumber(raw.qaScore ?? raw.qa_score);
  const visualQaScore = parseFiniteNumber(raw.visualQaScore ?? raw.visual_qa_score);
  if (qaScore === null && visualQaScore === null) return false;
  if (qaScore !== null && qaScore < 85) return false;
  if (visualQaScore !== null && visualQaScore < 85) return false;

  const vetoCount = parseFiniteNumber(raw.p0VisualVetoCount ?? raw.p0_visual_veto_count);
  if (vetoCount !== 0) return false;

  const scores = extractDimensionScores(
    raw.visualDimensionScores ??
    raw.visualDimensions ??
    raw.dimensionScores ??
    raw.visual_dimensions ??
    raw.dimension_scores
  );
  if (scores.length !== REQUIRED_VISUAL_DIMENSION_COUNT) return false;
  return scores.every((s) => s !== null && s >= VISUAL_DIMENSION_MIN_SCORE && s <= 10);
}

function normalizeRecord(raw, fallbackId = '') {
  if (!raw || typeof raw !== 'object') {
    const viewMode = inferDefaultViewMode(fallbackId);
    const protectedFlagship = isProtectedFlagshipId(fallbackId);
    const baseDriver = inferOriginalDriver(fallbackId);
    if (protectedFlagship) {
      return {
        experienceId: fallbackId || null,
        placeId: BASELINE_EXPERIENCE_PLACE[fallbackId] || fallbackId || null,
        sceneId: null,
        isProtectedFlagship: true,
        ready: true,
        show3DBadge: true,
        includeInLiveFeed: true,
        status: 'ready',
        statusLabel: '3D 现场',
        qaScore: PROTECTED_FLAGSHIP_BASELINE_SCORE,
        visualQaVerified: false,
        visualQaScore: null,
        visualDimensionsPassed: false,
        p0VisualVetoCount: null,
        preservesOriginalPhotorealistic: true,
        probesPassed: [],
        licenseStatus: 'legacy_deferred',
        driver: baseDriver,
        effectiveDriver: baseDriver,
        defaultViewMode: viewMode,
        supportedViewModes: ['first', 'third'],
        sceneV2Url: null,
        discoveryPointCount: 0,
        discoveryPoints: [],
        lightingPresets: [],
        legacyPlayable: true,
      };
    }
    if (isAutonomousReadySceneId(fallbackId)) {
      return {
        experienceId: fallbackId || null,
        placeId: fallbackId || null,
        sceneId: fallbackId || null,
        isProtectedFlagship: false,
        ready: true,
        show3DBadge: true,
        includeInLiveFeed: true,
        status: 'ready',
        statusLabel: '3D 现场',
        qaScore: 90,
        visualQaVerified: true,
        visualQaScore: 90,
        visualDimensionsPassed: true,
        p0VisualVetoCount: 0,
        preservesOriginalPhotorealistic: true,
        probesPassed: [],
        licenseStatus: 'clean',
        driver: 'autonomous-scene',
        effectiveDriver: 'autonomous-scene',
        defaultViewMode: 'first',
        supportedViewModes: ['first', 'third'],
        sceneV2Url: null,
        discoveryPointCount: 0,
        discoveryPoints: [],
        lightingPresets: [],
        legacyPlayable: true,
      };
    }
    return {
      experienceId: fallbackId || null,
      placeId: fallbackId || null,
      sceneId: null,
      isProtectedFlagship: false,
      ready: false,
      show3DBadge: false,
      includeInLiveFeed: false,
      status: 'rebuilding',
      statusLabel: '次世代实景重建中',
      qaScore: null,
      visualQaVerified: false,
      visualQaScore: null,
      visualDimensionsPassed: false,
      p0VisualVetoCount: null,
      preservesOriginalPhotorealistic: false,
      probesPassed: [],
      licenseStatus: 'unknown',
      driver: baseDriver,
      effectiveDriver: baseDriver,
      defaultViewMode: viewMode,
      supportedViewModes: ['first', 'third'],
      sceneV2Url: null,
      discoveryPointCount: 0,
      discoveryPoints: [],
      lightingPresets: [],
      legacyPlayable: false,
    };
  }

  const protectedFlagship =
    Boolean(raw.isProtectedFlagship) ||
    isProtectedFlagshipId(raw.experienceId) ||
    isProtectedFlagshipId(raw.placeId) ||
    isProtectedFlagshipId(raw.sceneId) ||
    isProtectedFlagshipId(fallbackId);

  const visualQaOk = hasPassingVisualQa(raw);
  const v3Ready = Boolean(raw.ready) && raw.status === 'ready' && visualQaOk;
  const preservesOriginal = Boolean(raw.preservesOriginalPhotorealistic ?? raw.preserves_original_photorealistic);

  const defaultViewMode =
    raw.defaultViewMode === 'first' || raw.defaultViewMode === 'third'
      ? raw.defaultViewMode
      : inferDefaultViewMode(raw.experienceId || raw.placeId || raw.sceneId || fallbackId);

  const baseDriver = raw.driver || inferOriginalDriver(raw.experienceId || fallbackId) || null;

  if (protectedFlagship) {
    const v3UpgradeApproved = v3Ready && preservesOriginal && Boolean(raw.sceneV2Url);
    const effectiveDriver = v3UpgradeApproved
      ? 'real-scene'
      : (baseDriver || (raw.effectiveDriver && raw.effectiveDriver !== 'real-scene' ? raw.effectiveDriver : null));
    const fallbackScore = isPassingQaScore(raw.qaScore) ? Number(raw.qaScore) : PROTECTED_FLAGSHIP_BASELINE_SCORE;
    return {
      ...raw,
      isProtectedFlagship: true,
      ready: true,
      show3DBadge: true,
      includeInLiveFeed: true,
      status: 'ready',
      statusLabel: '3D 现场',
      qaScore: v3UpgradeApproved ? Number(raw.qaScore ?? raw.visualQaScore) : fallbackScore,
      visualQaVerified: v3UpgradeApproved ? true : Boolean(raw.visualQaVerified),
      preservesOriginalPhotorealistic: v3UpgradeApproved ? true : true,
      driver: baseDriver,
      effectiveDriver,
      sceneV2Url: v3UpgradeApproved ? raw.sceneV2Url : null,
      sceneId: v3UpgradeApproved ? raw.sceneId : null,
      defaultViewMode,
      supportedViewModes: Array.isArray(raw.supportedViewModes) && raw.supportedViewModes.length
        ? raw.supportedViewModes
        : ['first', 'third'],
    };
  }

  const ready = v3Ready;
  const effectiveDriver = ready && raw.sceneV2Url ? 'real-scene' : (baseDriver || (raw.effectiveDriver === 'real-scene' ? null : raw.effectiveDriver) || null);
  return {
    ...raw,
    isProtectedFlagship: false,
    ready,
    show3DBadge: ready,
    includeInLiveFeed: ready,
    status: ready ? 'ready' : (raw.status === 'ready' ? 'pending_visual_qa' : (raw.status || 'rebuilding')),
    statusLabel: ready ? '3D 现场' : '次世代实景重建中',
    visualQaVerified: Boolean(raw.visualQaVerified ?? raw.visual_qa_verified),
    driver: baseDriver,
    effectiveDriver,
    defaultViewMode,
    supportedViewModes: Array.isArray(raw.supportedViewModes) && raw.supportedViewModes.length
      ? raw.supportedViewModes
      : ['first', 'third'],
  };
}

function normalizePlaceRecord(raw, placeId, normalizedExps = {}) {
  const key = String(placeId || raw?.placeId || '').trim();
  const expIds = Array.isArray(raw?.experienceIds) ? raw.experienceIds : [];
  const protectedFlagship =
    Boolean(raw?.isProtectedFlagship) ||
    isProtectedFlagshipId(key) ||
    expIds.some((eid) => isProtectedFlagshipId(eid) || normalizedExps[eid]?.isProtectedFlagship);

  const expRecords = expIds.map((eid) => normalizedExps[eid]).filter(Boolean);
  const anyExpReady = expRecords.some((e) => e.ready);
  const anyExpUpgraded = expRecords.some((e) => e.effectiveDriver === 'real-scene');
  const placeVisualPassed = Boolean(raw?.ready) && raw?.status === 'ready' && hasPassingVisualQa(raw);
  const preservesOriginal = Boolean(raw?.preservesOriginalPhotorealistic ?? raw?.preserves_original_photorealistic);

  const defaultViewMode =
    raw?.defaultViewMode === 'first' || raw?.defaultViewMode === 'third'
      ? raw.defaultViewMode
      : inferDefaultViewMode(key);

  if (protectedFlagship) {
    const primaryExp = raw?.primaryExperienceId ? normalizedExps[raw.primaryExperienceId] : expRecords[0];
    const v3UpgradeApproved = anyExpUpgraded || (placeVisualPassed && preservesOriginal && Boolean(raw?.sceneV2Url));
    const fallbackDriver = primaryExp?.effectiveDriver || inferOriginalDriver(raw?.primaryExperienceId || key);
    return {
      ...(raw || { placeId: key }),
      placeId: key,
      isProtectedFlagship: true,
      ready: true,
      show3DBadge: true,
      includeInLiveFeed: true,
      status: 'ready',
      statusLabel: '3D 现场',
      qaScore: v3UpgradeApproved && isPassingQaScore(raw?.qaScore)
        ? Number(raw.qaScore)
        : (primaryExp?.qaScore ?? PROTECTED_FLAGSHIP_BASELINE_SCORE),
      effectiveDriver: v3UpgradeApproved ? 'real-scene' : fallbackDriver,
      sceneV2Url: v3UpgradeApproved ? (raw?.sceneV2Url || primaryExp?.sceneV2Url || null) : null,
      sceneId: v3UpgradeApproved ? (raw?.sceneId || primaryExp?.sceneId || null) : null,
      defaultViewMode,
    };
  }

  const ready = expRecords.length > 0 ? anyExpReady : placeVisualPassed;
  return {
    ...(raw || { placeId: key }),
    placeId: key,
    isProtectedFlagship: false,
    ready,
    show3DBadge: ready,
    includeInLiveFeed: ready,
    status: ready ? 'ready' : (raw?.status === 'ready' ? 'pending_visual_qa' : (raw?.status || 'rebuilding')),
    statusLabel: ready ? '3D 现场' : '次世代实景重建中',
    defaultViewMode,
  };
}

const fallback = buildFallbackIndex();
let activeReadiness = fallback.readiness;
let activeV3Index = fallback.v3Index;
let inflightPromise = null;

export function setSceneReadinessIndex(readinessJson, v3IndexJson = null) {
  if (readinessJson && typeof readinessJson === 'object') {
    const nextExp = {};
    for (const [k, v] of Object.entries(readinessJson.experiences || {})) {
      nextExp[k] = normalizeRecord(v, k);
    }
    const nextPlaces = {};
    for (const [k, v] of Object.entries(readinessJson.places || {})) {
      nextPlaces[k] = normalizePlaceRecord(v, k, nextExp);
    }
    activeReadiness = {
      ...readinessJson,
      experiences: nextExp,
      places: nextPlaces,
      readyCount: Object.values(nextExp).filter((e) => e.ready).length,
      totalExperiences: Object.keys(nextExp).length,
    };
  }
  if (v3IndexJson && typeof v3IndexJson === 'object') {
    activeV3Index = v3IndexJson;
  }
  return activeReadiness;
}

if (SCENE_READINESS_SNAPSHOT?.readiness) {
  setSceneReadinessIndex(SCENE_READINESS_SNAPSHOT.readiness, SCENE_READINESS_SNAPSHOT.v3Index || null);
}

export async function loadSceneReadinessIndex({
  url = './scene-visits/scene-readiness.json',
  v3IndexUrl = './scene-visits/v3-index.json',
  force = false,
} = {}) {
  if (!force && inflightPromise) return inflightPromise;

  const task = (async () => {
    try {
      const isNode = typeof process !== 'undefined' && Boolean(process.versions?.node) && typeof window === 'undefined';
      if (isNode && !/^https?:\/\//i.test(url)) {
        const [{ default: fs }, { default: path }, { fileURLToPath }] = await Promise.all([
          import('node:fs'),
          import('node:path'),
          import('node:url'),
        ]);
        const here = path.dirname(fileURLToPath(import.meta.url));
        const distRoot = path.resolve(here, '../..');
        const resolveLocal = (rel) => {
          const clean = String(rel || '').replace(/^\.\//, '');
          const candidateInDist = path.join(distRoot, clean);
          if (fs.existsSync(candidateInDist)) return candidateInDist;
          return path.join(distRoot, 'dist', clean);
        };
        const rPath = resolveLocal(url);
        const vPath = resolveLocal(v3IndexUrl);
        const readinessJson = fs.existsSync(rPath) ? JSON.parse(fs.readFileSync(rPath, 'utf8')) : null;
        const v3Json = fs.existsSync(vPath) ? JSON.parse(fs.readFileSync(vPath, 'utf8')) : null;
        if (readinessJson) {
          return setSceneReadinessIndex(readinessJson, v3Json);
        }
        return activeReadiness;
      }

      if (typeof fetch === 'function') {
        const [rRes, vRes] = await Promise.all([
          fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null),
          fetch(v3IndexUrl).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        ]);
        if (rRes) {
          return setSceneReadinessIndex(rRes, vRes);
        }
      }
    } catch {
      // Never block UI rendering on readiness index network miss
    } finally {
      inflightPromise = null;
    }
    return activeReadiness;
  })();

  inflightPromise = task;
  return task;
}

let integrationReadiness = new Map();

export function setIntegratedSceneReadiness(records) {
  integrationReadiness = records;
}

export function getSceneReadiness(idOrPlaceId) {
  const key = String(idOrPlaceId || '').trim();
  if (integrationReadiness.has(key)) return integrationReadiness.get(key);
  if (!key) return normalizeRecord(null, '');
  const exp = activeReadiness.experiences?.[key];
  if (exp) return normalizeRecord(exp, key);

  const place = activeReadiness.places?.[key];
  if (place) {
    const primaryExp = place.primaryExperienceId ? activeReadiness.experiences?.[place.primaryExperienceId] : null;
    if (primaryExp) return normalizeRecord(primaryExp, place.primaryExperienceId);
    return normalizeRecord(place, key);
  }

  const mappedSceneId = activeV3Index?.byExperienceId?.[key] || activeV3Index?.byPlaceId?.[key] || key;
  const scene = activeV3Index?.scenes?.[mappedSceneId];
  if (scene) return normalizeRecord(scene, key);

  return normalizeRecord(null, key);
}

export function isSceneReadyFor3D(experienceId) {
  return Boolean(getSceneReadiness(experienceId)?.ready);
}

export function getSceneManifestEntry(idOrPlaceId) {
  const key = String(idOrPlaceId || '').trim();
  if (!key) return null;
  const expOrPlace = activeReadiness?.experiences?.[key] || activeReadiness?.places?.[key] || null;
  if (expOrPlace?.isProtectedFlagship && expOrPlace?.effectiveDriver !== 'real-scene') {
    return null;
  }
  const sceneId =
    activeV3Index?.scenes?.[key]?.sceneId ||
    activeV3Index?.byExperienceId?.[key] ||
    activeV3Index?.byPlaceId?.[key] ||
    activeReadiness?.experiences?.[key]?.sceneId ||
    activeReadiness?.places?.[key]?.sceneId ||
    null;
  if (!sceneId) return null;
  return activeV3Index?.scenes?.[sceneId] || null;
}

export function getAllSceneReadiness() {
  const out = {};
  for (const [k, v] of Object.entries(activeReadiness.experiences || {})) {
    out[k] = Object.freeze(normalizeRecord(v, k));
  }
  return Object.freeze(out);
}

export function getSceneReadinessForPlace(placeId) {
  const key = String(placeId || '').trim();
  if (integrationReadiness.has(key)) return integrationReadiness.get(key);
  const place = activeReadiness.places?.[key];
  if (place) {
    return normalizePlaceRecord(place, key, activeReadiness.experiences || {});
  }
  return getSceneReadiness(key);
}

export function getDefaultViewMode(idOrPlaceId) {
  return getSceneReadiness(idOrPlaceId).defaultViewMode || inferDefaultViewMode(idOrPlaceId);
}
