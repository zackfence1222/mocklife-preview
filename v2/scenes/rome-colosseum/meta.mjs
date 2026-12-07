import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const ROME_COLOSSEUM_SCENE_META = defineSceneMeta({
    slug: 'rome-colosseum',
    placeId: 'rome-colosseum',
    name: '罗马斗兽场',
    shortName: '罗马斗兽场',
    geo: {
        lat: 41.8902,
        lng: 12.4922,
        elevationM: 24,
        countryCode: 'IT',
        countryName: '意大利',
        region: 'europe',
        area: '罗马 · 竞技场看台侧廊',
    },
    assetsBase: './scene-visits/landmarks/',
    entryMode: 'iframe',
    engineKind: 'three',
    experienceIds: ['landmark-rome'],
});
