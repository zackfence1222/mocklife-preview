import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const ENOSHIMA_SHICHIRIGAHAMA_SCENE_META = defineSceneMeta({
    slug: 'enoshima-shichirigahama',
    placeId: 'enoshima-shichirigahama',
    name: '江之岛 & 七里滨海岸',
    shortName: '江之岛七里滨',
    geo: {
        lat: 35.2998,
        lng: 139.4803,
        elevationM: 59,
        countryCode: 'JP',
        countryName: '日本',
        region: 'asia',
        area: '神奈川县 · 江之岛弁天桥、仲见世通与七里滨海岸',
    },
    assetsBase: './scenes/enoshima-shichirigahama/',
    entryMode: 'iframe',
    engineKind: 'custom-three',
    experienceIds: ['scene-enoshima-shichirigahama'],
});
