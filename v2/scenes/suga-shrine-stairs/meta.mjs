import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const SUGA_SHRINE_STAIRS_SCENE_META = defineSceneMeta({
    slug: 'suga-shrine-stairs',
    placeId: 'jp-suga-shrine',
    name: '四谷须贺神社·男坂',
    shortName: '须贺神社男坂阶梯',
    geo: {
        lat: 35.68530556,
        lng: 139.72244444,
        elevationM: 34,
        countryCode: 'JP',
        countryName: '日本',
        region: 'asia',
        area: '东京新宿区四谷 · 须贺神社男坂红色扶手阶梯',
    },
    assetsBase: './scenes/suga-shrine-stairs/',
    entryMode: 'iframe',
    engineKind: 'custom-three',
    experienceIds: ['scene-suga-shrine-stairs'],
});
