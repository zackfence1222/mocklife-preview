import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const FUJI_SCENE_META = defineSceneMeta({
    slug: 'fuji',
    placeId: 'fuji',
    name: '日本富士山',
    shortName: '富士山吉田线',
    geo: {
        lat: 35.3606,
        lng: 138.7274,
        elevationM: 3776,
        countryCode: 'JP',
        countryName: '日本',
        region: 'asia',
        area: '山梨 / 静冈 · 吉田五合目至剑峰 3,776m',
    },
    assetsBase: './assets/mountains/fuji/',
    entryMode: 'module',
    engineKind: 'three',
    experienceIds: ['fuji-yoshida', 'fuji-summit-glide', 'fuji-summit-ski'],
});
