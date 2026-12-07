import { defineSceneMeta } from '../../runtime/scene-contract.mjs';
export const POLAND_JASTRZEBIA_GORA_SCENE_META = defineSceneMeta({
    slug: 'poland-jastrzebia-gora',
    placeId: 'poland-jastrzebia-gora',
    name: '波兰 · 雅斯特任比亚古拉海岸',
    shortName: '波兰海崖小镇',
    geo: {
        lat: 54.8350,
        lng: 18.3125,
        elevationM: 33,
        countryCode: 'PL',
        countryName: '波兰',
        region: 'europe',
        area: '滨海省波罗的海北端 · 雅斯特任比亚古拉海崖与红瓦小镇',
    },
    assetsBase: './scenes/poland-jastrzebia-gora/',
    entryMode: 'iframe',
    engineKind: 'three+spark',
    experienceIds: ['scene-poland-jastrzebia-gora'],
});
