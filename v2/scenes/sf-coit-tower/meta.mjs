import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const SF_COIT_TOWER_SCENE_META = defineSceneMeta({
    slug: 'sf-coit-tower',
    placeId: 'sf-coit-tower',
    name: '旧金山 · 科伊特塔与电报山',
    shortName: '科伊特塔航拍',
    geo: {
        lat: 37.8024,
        lng: -122.4058,
        elevationM: 85,
        countryCode: 'US',
        countryName: '美国',
        region: 'north-america',
        area: '加利福尼亚州旧金山 · 电报山科伊特塔与海湾天际',
    },
    assetsBase: './scenes/sf-coit-tower/',
    entryMode: 'iframe',
    engineKind: 'three+spark',
    experienceIds: ['scene-sf-coit-tower'],
});
