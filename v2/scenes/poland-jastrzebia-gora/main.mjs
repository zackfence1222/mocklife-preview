import { mountSparkDroneScene } from '../../kits/drone/spark-drone-runtime.mjs';
export const POLAND_COAST_CONFIG = {
    id: 'poland-jastrzebia-gora',
    name: '波兰 · 雅斯特任比亚古拉海岸',
    shortName: '波兰海崖小镇',
    locationLabel: '波兰 · 波罗的海北端 · 54.835°N 18.313°E',
    subtitle: '1 亿实拍航拍高斯点 · 红瓦城镇、海崖松林与波罗的海岸线',
    splatUrl: 'https://storage.googleapis.com/forge-dev-public/asundqui/rad/260217/poland-lod.rad',
    paged: true,
    quaternion: [1, 0, 0, 0],
    position: [0, 0, 0],
    scale: 0.05,
    background: '#9fd2ef',
    useSky: true,
    sunElevation: 32,
    sunAzimuth: 120,
    lodSplatScale: 1.35,
    mobileLodSplatScale: 0.9,
    cameraPosition: [43.7, -3.5, -1.7],
    cameraQuaternion: [-0.23, 0.241, 0.006, 0.943],
    baseSpeed: 8.5,
    unitMeters: 1.8,
    groundY: -12.0,
    ringRadius: 1.8,
    rings: [
        [39.0, -5.2, -9.5],
        [31.0, -6.0, -18.0],
        [21.0, -4.8, -14.0],
        [24.0, -3.5, -3.0],
        [34.0, -3.0, 4.0],
        [42.5, -3.6, -0.5],
    ],
    namedViews: [
        {
            id: 'town-overview',
            label: '小镇海崖全景',
            position: [43.7, -3.5, -1.7],
            quaternion: [-0.23, 0.241, 0.006, 0.943],
        },
        {
            id: 'rooftop-glide',
            label: '红瓦屋顶掠飞',
            position: [31.5, -5.8, -15.5],
            lookAt: [21.0, -8.5, -14.0],
        },
        {
            id: 'pine-coast',
            label: '松林海岸远眺',
            position: [23.0, -2.5, -2.0],
            lookAt: [38.0, -6.5, -10.0],
        },
    ],
    credit: '100M 航拍 3DGS · Spark 2.4 LoD',
};
const canvas = document.getElementById('viewport');
const hudRoot = document.getElementById('hud-root');
if (canvas && hudRoot) {
    void mountSparkDroneScene(POLAND_COAST_CONFIG, canvas, hudRoot);
}
