import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const LOS_ANGELES_BASIN_SCENE_META = defineSceneMeta({
    slug: 'los-angeles-basin',
    placeId: 'los-angeles-basin',
    name: '洛杉矶 · 洛城全境高空天际线',
    shortName: '洛杉矶全城航拍',
    geo: {
        lat: 34.0505,
        lng: -118.2545,
        elevationM: 335,
        countryCode: 'US',
        countryName: '美国',
        region: 'north-america',
        area: '加利福尼亚州洛杉矶 · 市中心 DTLA、好莱坞山与圣莫尼卡湾',
    },
    assetsBase: './scenes/los-angeles-basin/',
    entryMode: 'iframe',
    engineKind: 'custom-three',
    experienceIds: ['scene-los-angeles-basin'],
});
