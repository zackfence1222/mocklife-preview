import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
/**
 * Tabuhan Island Coral Reef Dive (Banyuwangi, East Java, Indonesia).
 * Independently packaged and geographically separated from Maldives Soneva Jani.
 */
export const TABUHAN_SCENE_META = defineSceneMeta({
    slug: 'tabuhan',
    placeId: 'tabuhan',
    name: '塔布汉岛珊瑚礁',
    shortName: '塔布汉岛潜游',
    geo: {
        lat: -8.0358,
        lng: 114.4422,
        elevationM: -8.5,
        countryCode: 'ID',
        countryName: '印度尼西亚',
        region: 'asia',
        area: '东爪哇外南梦 · 巴厘海峡塔布汉岛珊瑚礁',
    },
    assetsBase: './scene-visits/tabuhan/',
    entryMode: 'iframe',
    engineKind: 'three+spark',
    experienceIds: ['tabuhan-reef-dive'],
});
