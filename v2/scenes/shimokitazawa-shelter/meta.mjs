import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const SHIMOKITAZAWA_SHELTER_SCENE_META = defineSceneMeta({
    slug: 'shimokitazawa-shelter',
    placeId: 'jp-shimokitazawa-shelter',
    name: '下北泽 SHELTER 地下街区',
    shortName: '下北泽 SHELTER',
    geo: {
        lat: 35.661528,
        lng: 139.669417,
        elevationM: 38,
        countryCode: 'JP',
        countryName: '日本',
        region: 'asia',
        area: '东京世田谷区 · 北泽二丁目 SHELTER 地下 Livehouse',
    },
    assetsBase: './scenes/shimokitazawa-shelter/',
    entryMode: 'iframe',
    engineKind: 'custom-three',
    experienceIds: ['scene-shimokitazawa-shelter'],
});
