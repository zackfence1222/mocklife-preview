import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const NZ_HOBBITON_MATAMATA_SCENE_META = defineSceneMeta({
    slug: 'nz-hobbiton-matamata',
    placeId: 'nz-hobbiton-matamata',
    name: '新西兰 · 玛塔玛塔绿丘村落',
    shortName: '玛塔玛塔绿丘村',
    geo: {
        lat: -37.8721,
        lng: 175.6829,
        elevationM: 122,
        countryCode: 'NZ',
        countryName: '新西兰',
        region: 'oceania',
        area: '北岛怀卡托 · 玛塔玛塔绿丘田园山谷',
    },
    assetsBase: './scenes/nz-hobbiton-matamata/',
    entryMode: 'iframe',
    engineKind: 'three+spark',
    experienceIds: ['scene-nz-hobbiton-matamata'],
});
