import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const KAMAKURA_KOKOMAE_CROSSING_SCENE_META = defineSceneMeta({
    slug: 'kamakura-kokomae-crossing',
    placeId: 'jp-kamakura-crossing',
    name: '镰仓高校前一号道口',
    shortName: '镰仓高校前道口',
    geo: {
        lat: 35.306611,
        lng: 139.502083,
        elevationM: 12,
        countryCode: 'JP',
        countryName: '日本',
        region: 'asia',
        area: '神奈川县镰仓市 · 江之电镰仓高校前1号踏切',
    },
    assetsBase: './scenes/kamakura-kokomae-crossing/',
    entryMode: 'iframe',
    engineKind: 'custom-three',
    experienceIds: ['scene-kamakura-kokomae-crossing'],
});
