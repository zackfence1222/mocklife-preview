import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
/**
 * Soneva Jani Water Villa & Lagoon (Maldives, Noonu Atoll).
 * Geographically distinct from Tabuhan Island (Indonesia) — each has its own autonomous scene package.
 */
export const SONEVA_JANI_SCENE_META = defineSceneMeta({
    slug: 'soneva-jani',
    placeId: 'soneva-jani-water-villa',
    name: 'Soneva Jani 水上别墅',
    shortName: '马代水屋',
    geo: {
        lat: 5.7200,
        lng: 73.4140,
        elevationM: 0,
        countryCode: 'MV',
        countryName: '马尔代夫',
        region: 'asia',
        area: '诺努环礁 · Soneva Jani 泻湖水屋',
    },
    assetsBase: './scene-visits/tabuhan/journey/',
    entryMode: 'iframe',
    engineKind: 'three',
    experienceIds: ['tabuhan-dive'],
});
