import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const MATTERHORN_SCENE_META = defineSceneMeta({
    slug: 'matterhorn',
    placeId: 'matterhorn',
    name: '瑞士马特洪峰',
    shortName: '马特洪峰赫恩利脊',
    geo: {
        lat: 45.976615,
        lng: 7.657639,
        elevationM: 4478,
        countryCode: 'CH',
        countryName: '瑞士 / 意大利',
        region: 'europe',
        area: '瓦莱州采尔马特 · 黑湖至赫恩利刀脊 4,478m',
    },
    assetsBase: './assets/mountains/matterhorn/',
    entryMode: 'module',
    engineKind: 'three',
    experienceIds: ['matterhorn-hornli', 'matterhorn-summit-glide', 'matterhorn-summit-ski'],
});
