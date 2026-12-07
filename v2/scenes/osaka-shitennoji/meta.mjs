import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const OSAKA_SHITENNOJI_SCENE_META = defineSceneMeta({
    slug: 'osaka-shitennoji',
    placeId: 'osaka-shitennoji',
    name: '大阪四天王寺五重塔',
    shortName: '四天王寺五重塔',
    geo: {
        lat: 34.6535,
        lng: 135.5167,
        elevationM: 18,
        countryCode: 'JP',
        countryName: '日本',
        region: 'asia',
        area: '大阪 · 西南庭院至五重塔石阶',
    },
    assetsBase: './scene-visits/landmarks/',
    entryMode: 'iframe',
    engineKind: 'three',
    experienceIds: ['landmark-osaka'],
});
