import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const PETRA_TREASURY_SCENE_META = defineSceneMeta({
    slug: 'petra-treasury',
    placeId: 'petra-treasury',
    name: '佩特拉卡兹尼神殿',
    shortName: '佩特拉神殿',
    geo: {
        lat: 30.3220,
        lng: 35.4516,
        elevationM: 895,
        countryCode: 'JO',
        countryName: '约旦',
        region: 'asia',
        area: '佩特拉峡谷 · 玫瑰岩壁前庭',
    },
    assetsBase: './scene-visits/landmarks/',
    entryMode: 'iframe',
    engineKind: 'three',
    experienceIds: ['landmark-petra'],
});
