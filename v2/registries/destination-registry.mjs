/**
 * Declarative Destination Registry.
 * Adding a new global destination or 3D scene requires registering one manifest object —
 * Globe markers, Discovery Sheet search/filters, Place Detail, Wardrobe, and Passport all update automatically.
 */
const REGION_LABELS = Object.freeze({
  all: '全球',
  asia: '亚洲',
  europe: '欧洲',
  'north-america': '北美洲',
  'south-america': '南美洲',
  africa: '非洲',
  oceania: '大洋洲',
  polar: '极地',
});

const CATEGORY_LABELS = Object.freeze({
  all: '全部主题',
  mountain: '高山与雪线',
  island: '海岛与珊瑚礁',
  diving: '深潜与水域',
  culture: '古迹与人文',
  city: '城市漫步',
  hiking: '国家步道',
  wilderness: '旷野自然',
  polar: '极地冰川',
});

const CATEGORY_TO_KIND = Object.freeze({
  mountain: 'mountain',
  island: 'island',
  diving: 'diving',
  culture: 'city',
  city: 'city',
  hiking: 'hiking',
  wilderness: 'wilderness',
  polar: 'polar',
});

const CATEGORY_TO_GROUP = Object.freeze({
  mountain: 'mountain',
  island: 'water',
  diving: 'dive',
  culture: 'culture',
  city: 'city',
  hiking: 'hike',
  wilderness: 'nature',
  polar: 'nature',
});

const PROTOTYPE_COPY_RE = /筹备|虚拟路线构想|用于体验全球地点|本版可查看|本版开放地点预览/;

export function sanitizeEditorialCopy(text) {
  if (!text) return '';
  const cleaned = String(text)
    .split(/(?<=[。！？；\n])/)
    .map((s) => s.trim())
    .filter((s) => s && !PROTOTYPE_COPY_RE.test(s))
    .join('');
  return cleaned.replace(/^[，、；：\s]+/, '').trim();
}

export function defineDestination(raw) {
  if (!raw?.id || !raw?.name) {
    throw new Error(`Invalid destination manifest: missing id or name (${JSON.stringify(raw)})`);
  }
  const experiences = Array.isArray(raw.experiences) ? raw.experiences : [];
  const primaryExperience = (raw.primaryExperienceId && experiences.find((e) => e.id === raw.primaryExperienceId)) || experiences[0] || null;
  const has3DScene = experiences.length > 0;
  const region = REGION_LABELS[raw.region] ? raw.region : 'asia';
  const category = CATEGORY_LABELS[raw.category] ? raw.category : 'culture';
  const kind = raw.kind || CATEGORY_TO_KIND[category] || 'wilderness';
  const group = raw.group || CATEGORY_TO_GROUP[category] || 'nature';
  const elevationM = Number.isFinite(raw.elevationM)
    ? Number(raw.elevationM)
    : (Number.isFinite(primaryExperience?.elevationM) ? Number(primaryExperience.elevationM) : null);

  const cleanTeaser = sanitizeEditorialCopy(raw.teaser) || sanitizeEditorialCopy(raw.subtitle) || sanitizeEditorialCopy(raw.summary) || '';
  const cleanDescription = sanitizeEditorialCopy(raw.description) || cleanTeaser;

  const searchTokens = [
    raw.id,
    raw.name,
    raw.shortName,
    raw.countryName,
    raw.country,
    raw.area,
    cleanTeaser,
    cleanDescription,
    CATEGORY_LABELS[category],
    REGION_LABELS[region],
    ...(Array.isArray(raw.aliases) ? raw.aliases : []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return Object.freeze({
    id: raw.id,
    name: raw.name,
    shortName: raw.shortName || raw.name,
    lat: Number(raw.lat) || 0,
    lon: Number(raw.lon) || 0,
    region,
    regionLabel: REGION_LABELS[region] || '全球',
    country: raw.country || '',
    countryName: raw.countryName || raw.area || '',
    area: raw.area || raw.regionText || '',
    category,
    categoryLabel: raw.categoryLabel || CATEGORY_LABELS[category] || '探索',
    kind,
    group,
    previewProfile: raw.previewProfile || null,
    teaser: cleanTeaser,
    description: cleanDescription,
    elevationM,
    elevationLabel: raw.elevationLabel || (Number.isFinite(elevationM) ? `${elevationM.toLocaleString('en-US')} m` : ''),
    hero: Object.freeze({
      url: raw.hero?.url || raw.heroImage || raw.photo || '',
      thumb: raw.hero?.thumb || raw.photoThumb || raw.hero?.url || raw.heroImage || raw.photo || '',
      position: raw.hero?.position || '50% 50%',
      alt: raw.hero?.alt || raw.name,
      credit: raw.hero?.credit || raw.photoCredit || '',
      sourceUrl: raw.hero?.sourceUrl || raw.sourceUrl || '',
    }),
    hasMapPack: Boolean(raw.hasMapPack),
    atlasUrl: raw.atlasUrl ?? '',
    sharpAsset: raw.sharpAsset ?? null,
    sharpComparison: raw.sharpComparison ?? null,
    comparisons: Array.isArray(raw.comparisons) ? raw.comparisons : [],
    has3DScene,
    experiences: Object.freeze(experiences.map((exp) => Object.freeze({ ...exp }))),
    primaryExperience,
    primaryExperienceId: primaryExperience?.id || null,
    requiresWardrobe: Boolean(primaryExperience?.wardrobeKind),
    wardrobeKind: primaryExperience?.wardrobeKind || null,
    // Compatibility fields expected by world-orbit-v63.mjs & destination-view.mjs
    visible: true,
    playable: has3DScene,
    continent: region,
    regionCode: region,
    continentName: REGION_LABELS[region] || '全球',
    photo: raw.hero?.thumb || raw.hero?.url || raw.heroImage || raw.photo || '',
    searchTokens,
  });
}

export function createDestinationRegistry(initialDestinations = []) {
  const byId = new Map();

  function register(manifest) {
    const normalized = manifest.searchTokens ? manifest : defineDestination(manifest);
    byId.set(normalized.id, normalized);
    return normalized;
  }

  for (const item of initialDestinations) register(item);

  function getAll() {
    return [...byId.values()];
  }

  function getById(id) {
    return byId.get(id) || null;
  }

  function getPlayable() {
    return getAll().filter((p) => p.has3DScene);
  }

  function filter({ query = '', region = 'all', category = 'all', only3D = false, ids = null } = {}) {
    const q = String(query || '').trim().toLowerCase();
    const idSet = Array.isArray(ids) && ids.length ? new Set(ids) : null;
    const matched = getAll().filter((place) => {
      if (idSet && !idSet.has(place.id)) return false;
      if (only3D && !place.has3DScene) return false;
      if (region && region !== 'all' && place.region !== region) return false;
      if (category && category !== 'all' && place.category !== category) return false;
      if (q && !place.searchTokens.includes(q)) return false;
      return true;
    });

    // Sort: 3D playable scenes first, then places with pilgrimage comparisons & rich hero imagery
    matched.sort((a, b) => {
      if (a.has3DScene !== b.has3DScene) return a.has3DScene ? -1 : 1;
      if ((a.comparisons.length > 0) !== (b.comparisons.length > 0)) return a.comparisons.length > 0 ? -1 : 1;
      if (Boolean(a.hero.url) !== Boolean(b.hero.url)) return a.hero.url ? -1 : 1;
      return a.id.localeCompare(b.id);
    });
    return matched;
  }

  return {
    REGION_LABELS,
    CATEGORY_LABELS,
    register,
    getAll,
    getById,
    getPlayable,
    getMap: () => byId,
    filter,
  };
}
