import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const SHENZHEN_SKYLINE_SCENE_META = defineSceneMeta({
    slug: 'shenzhen-skyline',
    placeId: 'shenzhen-skyline',
    name: '深圳 · 鹏城全城高空天际线',
    shortName: '深圳全城航拍',
    geo: {
        lat: 22.5333,
        lng: 114.0550,
        elevationM: 599,
        countryCode: 'CN',
        countryName: '中国',
        region: 'asia',
        area: '广东省深圳市 · 福田 CBD、深圳湾与梧桐山全景',
    },
    assetsBase: './scenes/shenzhen-skyline/',
    entryMode: 'iframe',
    engineKind: 'custom-three',
    experienceIds: ['scene-shenzhen-skyline'],
});
