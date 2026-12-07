import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const BERLIN_BRANDENBURG_GATE_SCENE_META = defineSceneMeta({
    slug: 'berlin-brandenburg-gate',
    placeId: 'berlin-brandenburg-gate',
    name: '柏林勃兰登堡门',
    shortName: '勃兰登堡门',
    geo: {
        lat: 52.5163,
        lng: 13.3777,
        elevationM: 38,
        countryCode: 'DE',
        countryName: '德国',
        region: 'europe',
        area: '柏林 · 巴黎广场至柱廊门洞',
    },
    assetsBase: './scene-visits/landmarks/scenes/berlin/',
    entryMode: 'iframe',
    engineKind: 'three',
    experienceIds: ['landmark-berlin'],
});
