import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const KURA_TAWHITI_CASTLE_HILL_SCENE_META = defineSceneMeta({
    slug: 'kura-tawhiti-castle-hill',
    placeId: 'kura-tawhiti-castle-hill',
    name: 'Kura Tāwhiti · 城堡山',
    shortName: '新西兰城堡山',
    geo: {
        lat: -43.2333,
        lng: 171.7167,
        elevationM: 710,
        countryCode: 'NZ',
        countryName: '新西兰',
        region: 'oceania',
        area: '南岛坎特伯雷 · Kura Tāwhiti 城堡山石灰岩巨石保护区',
    },
    assetsBase: './scenes/kura-tawhiti-castle-hill/',
    entryMode: 'iframe',
    engineKind: 'three',
    experienceIds: ['scene-kura-tawhiti-castle-hill'],
});
