import { fetchOptionalJson } from '../core/optional-json.mjs';
import {
  getSceneLibraryBase,
  resolveSceneLibraryPath,
  supportsWebGPU,
} from '../core/asset-origins.mjs';
import { comparisonSubscenes, getSharpPosterURL, loadPhotoSpaces } from '../core/photo-space-assets.mjs';
import { ALL_MOUNTAIN_WALK_PARAMS } from '../registries/mountain-expeditions-registry.mjs';

const keyPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const existingPlaces = {
  'brandenburg-gate': ['berlin-brandenburg-gate', 'landmark-berlin'],
  rome: ['rome-colosseum', 'landmark-rome'],
  'osaka-shitennoji': ['osaka-shitennoji', 'landmark-osaka'],
};
const journeyDestinations = {
  everest: ['everest', 'everest-3d'],
  'maldives-r03': ['soneva-jani-water-villa', 'tabuhan-dive'],
};
const countries = {
  tabuhan: ['asia', 'ID', '印度尼西亚', 'diving'],
  'fish-quay': ['europe', 'GB', '英国', 'city'],
  ludlow: ['europe', 'GB', '英国', 'city'],
  bryga: ['europe', 'FI', '芬兰', 'city'],
  enger: ['north-america', 'US', '美国', 'hiking'],
  windberg: ['europe', 'DE', '德国', 'hiking'],
  'nanjing-east-road': ['asia', 'CN', '中国', 'city'],
  nanchang: ['asia', 'CN', '中国', 'culture'],
};

function inferRegionAndCategory(scene) {
  const lat = Number(scene?.location?.lat);
  const lon = Number(scene?.location?.lon);
  let region = 'asia';
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    if (lon < -30) region = lat >= 12 ? 'north-america' : 'south-america';
    else if (lon >= -30 && lon <= 50) region = lat >= 35 ? 'europe' : 'africa';
    else if (lon > 110 && lat < -10) region = 'oceania';
  }
  const rawCat = String(scene?.category || '').toLowerCase();
  const category = ['culture', 'city', 'mountain', 'hiking', 'wilderness', 'island', 'diving', 'polar'].includes(rawCat)
    ? rawCat
    : (/dive|reef|ocean|beach/.test(rawCat) ? 'diving' : (/mountain|peak|hike|trail/.test(rawCat) ? 'hiking' : 'city'));
  const countryName = String(scene?.region || '').split(/[·,，/]/)[0]?.trim() || '世界现场';
  return [region, '', countryName, category];
}

function normalizeJourneyPath(rawPath, id, origins = null) {
  if (typeof rawPath !== 'string') return '';
  const cleaned = rawPath.trim().replace(/^\.?\//, '').replace(/^scene-library\//, '');
  if (!cleaned.startsWith(`scenes/${id}/`) || !/^scenes\/(?:[a-z0-9-]+\/)+index\.html$/.test(cleaned)) {
    return '';
  }
  return resolveSceneLibraryPath(cleaned, origins);
}

export async function loadSceneIntegrations(origins = null) {
  const sceneBase = getSceneLibraryBase(origins);
  try {
    const params = typeof location !== 'undefined' ? new URLSearchParams(location.search || '') : null;
    const walkParam = params?.get('walk');
    const explicitExternal = Boolean(params?.get('sceneLibrary') || params?.get('photoSpaces') || params?.get('assetOrigin') || origins);
    const isStaticPages = typeof location !== 'undefined' && /\.github\.io$/i.test(location.hostname) && !explicitExternal;
    const staticDistNoExternal = !explicitExternal && typeof document !== 'undefined' && document.querySelector('meta[name="mocklife-external-assets"]')?.content === 'none';
    if (isStaticPages || staticDistNoExternal || (walkParam && (['south-col', 'ski', 'glide', 'stages'].includes(walkParam) || ALL_MOUNTAIN_WALK_PARAMS.has(walkParam)))) {
      return { available: false, sceneBase, scenes: [], journeys: {}, sharp: new Map(), comparisons: {}, origins };
    }
  } catch {}
  const [library, photoSpaces] = await Promise.all([
    fetchOptionalJson(sceneBase + 'integration.json'),
    loadPhotoSpaces(origins),
  ]);
  const valid = library?.version === 1 && Array.isArray(library.scenes);
  return {
    available: valid,
    sceneBase,
    scenes: valid ? library.scenes : [],
    journeys: valid ? library.journeys ?? {} : {},
    ...photoSpaces,
    origins,
  };
}

export function publishedSceneURL(experience, origins = null) {
  const sceneBase = experience?.sceneBase || getSceneLibraryBase(origins);
  const scene = experience.librarySceneId;
  const variant = experience.libraryVariant;
  if (scene === 'tabuhan') return sceneBase + 'scenes/tabuhan/dive.html?embed=1&product=1';
  const query = new URLSearchParams({ scene, embed: '1' });
  if (variant) query.set('variant', variant);
  return sceneBase + '_shared/webgpu/index.html?' + query;
}

function libraryExperience(scene, id, variant, sceneBase) {
  const name = scene.id === 'rome' ? (variant === 'inside' ? '斗兽场 · 看台与侧廊' : '斗兽场 · 外拱廊与街区')
    : scene.name;
  return {
    id: id || ('library-' + scene.id + (variant ? '-' + variant : '')),
    driver: 'published-scene',
    kind: 'roam',
    title: name,
    shortTitle: name,
    entryLabel: '走进' + name + ' 3D 现场',
    librarySceneId: scene.id,
    libraryVariant: variant || null,
    sceneBase,
    route: scene.route,
    avatar: scene.avatar,
    elevationM: scene.location?.elevationM,
  };
}

export function expandSceneDestinations(
  base,
  { scenes = [], sharp = new Map(), journeys = {}, comparisons = {}, origins = null, webgpu = undefined } = {},
  defineDestination,
) {
  const hasWebGPU = supportsWebGPU(webgpu);
  const sceneBase = getSceneLibraryBase(origins);
  const sharpMap = sharp instanceof Map ? sharp : new Map();

  // Additive preservation: NEVER wipe built-in 3D experiences or drop base destinations
  // when external /scene-library/ is absent or the browser does not support WebGPU.
  const places = new Map(base.map(place => [place.id, defineDestination({
    ...place,
    sharpAsset: sharpMap.get(place.id) ?? place.sharpAsset ?? null,
    sharpComparison: comparisonSubscenes(place.id, comparisons[place.id], origins) ?? place.sharpComparison ?? null,
  })]));

  // 1. Upgrade long-form journeys (Everest & Maldives R03/Soneva Host Beach) when scene-library + WebGPU are available.
  if (hasWebGPU) {
    for (const [id, [placeId, expId]] of Object.entries(journeyDestinations)) {
      const resolvedUrl = normalizeJourneyPath(journeys[id], id, origins);
      if (!resolvedUrl) continue;
      const place = places.get(placeId);
      const experience = place?.experiences.find(candidate => candidate.id === expId);
      if (!place || !experience) continue;
      const entryUrl = resolvedUrl + (id === 'everest' ? '?embedded=1' : '');
      const otherExps = place.experiences.filter(candidate => candidate.id !== expId);
      const maldivesPatch = id === 'maldives-r03' ? {
        atlasUrl: resolveSceneLibraryPath('scenes/maldives-r03/atlas.json', origins),
        hero: {
          ...place.hero,
          credit: 'MockLife · Soneva Jani R03 水屋',
          sourceUrl: resolveSceneLibraryPath('scenes/maldives-r03/journey/credits.html', origins),
        },
      } : {};
      places.set(placeId, defineDestination({
        ...place,
        ...maldivesPatch,
        experiences: [{
          ...experience,
          entryUrl,
          isSceneLibraryJourney: true,
          ...(id === 'maldives-r03' ? { subtitle: '水屋选装 → Soneva Host Beach 潜游 → 日落返航' } : {}),
        }, ...otherExps],
        primaryExperienceId: expId,
      }));
    }
  }

  // 2. Integrate all published scenes from scene-library (18 scenes).
  // Tabuhan uses WebGL2 Spark and always loads; WebGPU scenes activate when navigator.gpu is supported.
  for (const scene of scenes) {
    if (!keyPattern.test(scene?.id) || !scene.name || !Number.isFinite(scene.location?.lat) || !Number.isFinite(scene.location?.lon)) continue;
    // The villa & Soneva Host Beach are chapters of the existing villa-and-reef journey.
    if (scene.id === 'maldives-r03' || scene.id === 'soneva-host-beach') continue;
    const isWebGLScene = scene.id === 'tabuhan';
    if (!isWebGLScene && !hasWebGPU) continue;

    const [placeId, replaceId] = existingPlaces[scene.id] || [scene.id.startsWith('everest-') ? 'everest' : scene.id];
    const previous = places.get(placeId);
    const primary = libraryExperience(scene, replaceId, null, sceneBase);
    const experiences = [primary];
    if (scene.variants?.includes('inside')) experiences.push(libraryExperience(scene, null, 'inside', sceneBase));

    const resolvedCover = scene.cover ? resolveSceneLibraryPath(scene.cover, origins) : '';
    if (previous) {
      const existing = previous.experiences.filter(exp => exp.id !== replaceId && !experiences.some(e => e.id === exp.id));
      const keepPrimary = placeId === 'everest' && Boolean(previous.primaryExperienceId);
      places.set(placeId, defineDestination({
        ...previous,
        ...(scene.id === 'rome' && {
          area: '罗马 · 外拱廊与看台侧廊',
          elevationLabel: '',
          teaser: '从外拱廊走向周围街道和公园，也可进入看台侧廊俯瞰竞技场。',
          description: '场外可沿石铺路走近斗兽场拱券，回望周围街道和公园。场内经看台侧廊抵达栏杆边，俯看中央竞技场。',
        }),
        experiences: keepPrimary ? [...existing, ...experiences] : [...experiences, ...existing],
        primaryExperienceId: keepPrimary ? previous.primaryExperienceId : primary.id,
      }));
    } else {
      const [region, country, countryName, category] = countries[placeId] || inferRegionAndCategory(scene);
      const sharpForPlace = sharpMap.get(placeId) ?? null;
      const sharpPosterUrl = getSharpPosterURL(sharpForPlace, origins);
      const heroUrl = sharpPosterUrl || resolvedCover;
      const thumbUrl = resolvedCover || sharpPosterUrl;
      places.set(placeId, defineDestination({
        id: placeId,
        name: scene.name,
        region,
        country,
        countryName,
        category,
        lat: scene.location.lat,
        lon: scene.location.lon,
        area: scene.region || countryName,
        elevationM: scene.location.elevationM,
        hero: heroUrl ? { url: heroUrl, thumb: thumbUrl } : {},
        sharpAsset: sharpForPlace,
        experiences,
        primaryExperienceId: primary.id,
      }));
    }
  }

  // 3. Attach SHARP 3D Gaussian photo spaces (217 places).
  for (const [id, asset] of sharpMap) {
    let place = places.get(id);
    const destination = asset.destination;
    const posterUrl = getSharpPosterURL(asset, origins);
    if (!place && countries[id] && destination?.name && Number.isFinite(destination.lat) && Number.isFinite(destination.lon)) {
      const [region, country, countryName, category] = countries[id];
      place = defineDestination({
        id,
        region,
        country,
        countryName,
        category,
        name: destination.name,
        area: destination.area,
        lat: destination.lat,
        lon: destination.lon,
        hero: { url: posterUrl, thumb: posterUrl, credit: asset.credit, sourceUrl: asset.sourceUrl },
        sharpAsset: asset,
      });
      places.set(id, place);
    }
    if (!place || place.primaryExperience) continue;
    places.set(id, defineDestination({
      ...place,
      primaryExperienceId: 'sharp-' + id,
      experiences: [{
        id: 'sharp-' + id,
        driver: 'sharp-photo',
        kind: 'roam',
        title: place.shortName + ' · 立体照片',
        entryLabel: '环视立体照片',
        asset,
      }, ...place.experiences],
    }));
  }
  return [...places.values()];
}

export function integratedSceneReadiness(places) {
  const ready = new Map();
  for (const place of places) {
    for (const experience of place.experiences) {
      const photo = experience.driver === 'sharp-photo';
      const journey = Boolean(experience.isSceneLibraryJourney || String(experience.entryUrl || '').includes('scene-library/'));
      const builtinPlayableLandmark = experience.id === 'landmark-petra' || experience.id === 'landmark-osaka';
      if (!photo && !journey && !builtinPlayableLandmark && experience.driver !== 'published-scene') continue;
      const record = {
        ready: true,
        show3DBadge: true,
        isFull3DScene: !photo,
        status: 'ready',
        statusLabel: photo ? '立体照片' : '3D 现场',
        includeInLiveFeed: true,
        effectiveDriver: experience.driver,
        defaultViewMode: journey ? 'third' : 'first',
        discoveryPoints: [],
      };
      ready.set(experience.id, record);
      if (place.primaryExperienceId === experience.id) ready.set(place.id, record);
    }
  }
  return ready;
}
