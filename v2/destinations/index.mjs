/**
 * Master Destination Loader.
 * Unifies the 6 Featured 3D Scenes, 14 National/World 3D Field Trails, and 190 Global Atlas Destinations
 * into one clean, globally unlocked DestinationRegistry (210 total destinations, 20 with 3D live scenes).
 */
import { WORLD_PLACES, getExplorationProgress } from '../../world-catalog.mjs';
import { getDiscoveryCover } from '../../destination-discovery.mjs';
import { getTrail, routeAtPin, alternateTrail } from '../../national-trails.mjs';
import { comparisons as ALL_COMPARISONS } from '../../field-atlas/media/comparisons.mjs';
import { createDestinationRegistry, defineDestination } from '../registries/destination-registry.mjs';
import { FEATURED_3D_MANIFESTS } from './featured-3d.manifest.mjs';
import { expandSceneDestinations } from './scene-integrations.mjs';

function mapKindToCategory(place) {
  const kind = place.kind || place.activityType || '';
  if (kind === 'mountain') return 'mountain';
  if (kind === 'diving') return 'diving';
  if (kind === 'island') return 'island';
  if (kind === 'polar') return 'polar';
  if (kind === 'hiking') return 'hiking';
  if (kind === 'wilderness') return 'wilderness';
  if (kind === 'city' && place.capability === 'field-walk') return 'city';
  if (/寺|馆|神社|古|桥|城|书店|剧院|文化/.test(place.name + ' ' + (place.interestLabel || ''))) return 'culture';
  if (kind === 'city') return 'city';
  return 'wilderness';
}

// Authoritative orthometric/surveyed elevations extracted from dist/assets/national-trails/*/route.json
const TRAIL_SURVEY_ELEVATIONS = Object.freeze({
  riffelsee: { elevationM: 2757, label: '湖岸 · 2,757 m' },
  rainier: { elevationM: 2186, label: '山脊 · 2,186 m' },
  lowerfalls: { elevationM: 1225, label: '谷底 · 1,225 m' },
  whitesands: { elevationM: 1216, label: '沙丘 · 1,216 m' },
  dune45: { elevationM: 697, label: '沙脊 · 697 m' },
  thingvellir: { elevationM: 136, label: '裂谷崖顶 · 136 m' },
  anacapa: { elevationM: 76, label: '海岬灵感角 · 76 m' },
  'anacapa-crossing': { elevationM: 76, label: '横岛高点 · 76 m' },
  saolourenco: { elevationM: 75, label: '火山海崖 · 75 m' },
  muirwoods: { elevationM: 52, label: '红木溪谷 · 52 m' },
  birhakeim: { elevationM: 37, label: '桥廊 · 37 m' },
  cygnes: { elevationM: 36, label: '河心步道 · 36 m' },
  highline: { elevationM: 12, label: '高架花园 · 12 m' },
  crissy: { elevationM: 4, label: '海湾岸线 · 4 m' },
  'constitution-gardens': { elevationM: 3, label: '湖畔 · 3 m' },
  milford: { elevationM: 2, label: '峡湾潮间 · 2 m' },
});

const CLEAN_SHORT_NAMES = Object.freeze({
  anacapa: '东阿纳卡帕岛',
  paris: '巴黎天鹅岛与铁桥',
  'milford-sound': '米尔福德峡湾',
  'constitution-gardens': '华盛顿宪法花园',
});

export function buildGlobalDestinationRegistry(integrations = null) {
  const unlocked = getExplorationProgress([], { passport: true, highAltitudeMeters: 8000 });
  const manifests = [];
  const seenIds = new Set();

  for (const raw of unlocked.places || WORLD_PLACES) {
    seenIds.add(raw.id);
    const placeComparisons = ALL_COMPARISONS[raw.id] || [];

    // 1. Explicit Featured 3D Manifests (Everest, Soneva Water Villa & Reef, 4 World Landmarks)
    if (Object.hasOwn(FEATURED_3D_MANIFESTS, raw.id)) {
      const featured = FEATURED_3D_MANIFESTS[raw.id];
      manifests.push(defineDestination({
        id: raw.id,
        kind: raw.kind,
        group: raw.group,
        previewProfile: raw.previewProfile,
        ...featured,
        comparisons: featured.comparisons?.length ? featured.comparisons : placeComparisons,
      }));
      continue;
    }

    // 2. 14 Playable 3D Field Trails (Paris Cygnes/Bir-Hakeim, Anacapa, High Line, Rainier, Yosemite, Riffelsee, etc.)
    // On Anacapa, lead with Inspiration Point (`anacapa`) as primary experience and `anacapa-crossing` as full-island traverse.
    const primaryTrailId = raw.id === 'anacapa' ? 'anacapa' : routeAtPin(raw.id);
    const primaryTrail = getTrail(primaryTrailId);
    const cover = getDiscoveryCover(raw);
    const experiences = [];
    const primaryElev = primaryTrailId ? TRAIL_SURVEY_ELEVATIONS[primaryTrailId] : null;

    const cleanTrailTitle = (t) => (t === '优胜美地下瀑布' ? '优胜美地 · 下瀑布' : t);
    if (primaryTrail) {
      experiences.push({
        id: `trail-${primaryTrailId}`,
        driver: 'national-trail',
        trailId: primaryTrailId,
        kind: 'roam',
        shortTitle: cleanTrailTitle(primaryTrail.name || primaryTrail.short),
        title: `${cleanTrailTitle(primaryTrail.name)} · 实地漫步`,
        subtitle: `${primaryTrail.start} → ${primaryTrail.end} · 支持摇杆漫步与现场取景`,
        entryLabel: `走进${primaryTrail.short || primaryTrail.name} 3D 步道`,
        elevationM: primaryElev?.elevationM ?? null,
      });
      const altId = alternateTrail(primaryTrailId);
      const altTrail = altId ? getTrail(altId) : null;
      const altElev = altId ? TRAIL_SURVEY_ELEVATIONS[altId] : null;
      if (altTrail) {
        experiences.push({
          id: `trail-${altId}`,
          driver: 'national-trail',
          trailId: altId,
          kind: 'roam',
          shortTitle: altTrail.name || altTrail.short,
          title: `${altTrail.name} · 路线漫步`,
          subtitle: `${altTrail.start} → ${altTrail.end}`,
          entryLabel: `走进${altTrail.short || altTrail.name} 3D 步道`,
          elevationM: altElev?.elevationM ?? primaryElev?.elevationM ?? null,
        });
      }
    }

    const heroUrl = cover?.largePath || cover?.path || raw.photo || '';
    const thumbUrl = cover?.path || raw.photo || heroUrl;
    const rawElevM = Number.isFinite(raw.elevationM) ? raw.elevationM : (primaryElev?.elevationM ?? null);

    manifests.push(defineDestination({
      id: raw.id,
      name: raw.name,
      shortName: CLEAN_SHORT_NAMES[raw.id] || raw.shortName || raw.name,
      lat: raw.lat,
      lon: raw.lon,
      region: raw.continent || raw.regionCode || 'asia',
      country: raw.country || '',
      countryName: raw.countryName || '',
      area: raw.region || raw.parentCity || raw.countryName || '',
      category: mapKindToCategory(raw),
      kind: raw.kind || raw.activityType || '',
      group: raw.group || '',
      previewProfile: raw.previewProfile || null,
      categoryLabel: raw.interestLabel || raw.experienceLabel || raw.experienceType || '',
      elevationM: rawElevM,
      elevationLabel: raw.elevationLabel || primaryElev?.label || (Number.isFinite(rawElevM) ? `${rawElevM.toLocaleString('en-US')} m` : ''),
      teaser: raw.teaser || raw.subtitle || cover?.subject || '',
      description: raw.description || raw.subtitle || cover?.subject || '',
      hero: {
        url: heroUrl,
        thumb: thumbUrl,
        position: cover?.position || '50% 50%',
        alt: cover?.subject || raw.name,
        credit: cover?.author ? `${cover.author}${cover.license ? ' · ' + cover.license : ''}` : (raw.photoCredit || ''),
        sourceUrl: cover?.sourceUrl || raw.sourceUrl || '',
      },
      hasMapPack: true,
      comparisons: placeComparisons,
      aliases: raw.searchAliases || [],
      experiences,
    }));
  }

  // 3. Also register any standalone entries in FEATURED_3D_MANIFESTS not present in legacy WORLD_PLACES
  for (const [id, featured] of Object.entries(FEATURED_3D_MANIFESTS)) {
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    manifests.push(defineDestination({
      id,
      ...featured,
      comparisons: featured.comparisons || ALL_COMPARISONS[id] || [],
    }));
  }

  return createDestinationRegistry(integrations ? expandSceneDestinations(
    manifests, integrations, defineDestination,
  ) : manifests);
}
