import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const EVEREST_SCENE_META = defineSceneMeta({
    slug: 'everest',
    placeId: 'everest',
    name: '珠穆朗玛峰',
    shortName: '珠峰南坡',
    geo: {
        lat: 27.9881,
        lng: 86.9250,
        elevationM: 8848.86,
        countryCode: 'CN',
        countryName: '中国 / 尼泊尔边境',
        region: 'asia',
        area: '喜马拉雅山脉 · 昆布冰川至峰顶',
    },
    assetsBase: './scene-visits/everest/',
    entryMode: 'module',
    engineKind: 'three',
    experienceIds: [
        'everest-south-col',
        'everest-summit-glide',
        'everest-summit-ski',
        'everest-stages',
        'everest-3d',
    ],
});
