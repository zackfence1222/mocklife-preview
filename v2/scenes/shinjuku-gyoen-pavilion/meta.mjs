import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const SHINJUKU_GYOEN_PAVILION_SCENE_META = defineSceneMeta({
    slug: 'shinjuku-gyoen-pavilion',
    placeId: 'shinjuku-gyoen-pavilion',
    name: '新宿御苑·木质凉亭',
    shortName: '新宿御苑凉亭',
    geo: {
        lat: 35.6852,
        lng: 139.7100,
        elevationM: 32,
        countryCode: 'JP',
        countryName: '日本',
        region: 'asia',
        area: '东京新宿区 · 新宿御苑日本庭园池畔东屋',
    },
    assetsBase: './scenes/shinjuku-gyoen-pavilion/',
    entryMode: 'iframe',
    engineKind: 'custom-three',
    experienceIds: ['scene-shinjuku-gyoen-pavilion'],
});
