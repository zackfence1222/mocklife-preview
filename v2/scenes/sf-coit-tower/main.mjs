import { mountSparkDroneScene } from '../../kits/drone/spark-drone-runtime.mjs';
export const SF_COIT_TOWER_CONFIG = {
    id: 'sf-coit-tower',
    name: '旧金山 · 科伊特塔与电报山',
    shortName: '科伊特塔',
    locationLabel: '美国 · 旧金山电报山 · 37.802°N 122.406°W',
    subtitle: '4,000 万实拍航拍高斯点 · Spark LoD 流式低空自由航拍',
    splatUrl: 'https://storage.googleapis.com/forge-dev-public/asundqui/rad/260217/coit-40m-sh1-lod.rad',
    paged: true,
    quaternion: [1, 0, 0, 0],
    position: [0, 0, 0],
    scale: 10.0,
    background: '#9ad0ec',
    useSky: true,
    sunElevation: 26,
    sunAzimuth: 145,
    lodSplatScale: 1.55,
    mobileLodSplatScale: 0.95,
    cameraPosition: [-1.45, 2.85, -0.65],
    cameraQuaternion: [-0.075, -0.902, -0.115, 0.409],
    baseSpeed: 4.2,
    unitMeters: 3.5,
    groundY: -1.8,
    ringRadius: 0.78,
    rings: [
        [1.8, 2.75, 2.2],
        [4.5, 3.3, 5.2],
        [1.2, 4.6, 8.0],
        [-3.5, 4.0, 5.5],
        [-4.2, 3.0, 1.5],
        [-1.8, 2.9, -0.1],
    ],
    namedViews: [
        {
            id: 'tower-front',
            label: '科伊特塔全景',
            position: [-1.45, 2.85, -0.65],
            quaternion: [-0.075, -0.902, -0.115, 0.409],
        },
        {
            id: 'hill-overlook',
            label: '电报山高点',
            position: [4.2, 4.8, 6.2],
            lookAt: [0.0, 2.2, 2.0],
        },
        {
            id: 'street-low',
            label: '树梢低空掠飞',
            position: [-3.8, 2.6, 3.2],
            lookAt: [1.5, 2.5, 4.5],
        },
    ],
    credit: '3DGS 实拍采集 · Spark 2.4 LoD',
};
const canvas = document.getElementById('viewport');
const hudRoot = document.getElementById('hud-root');
if (canvas && hudRoot) {
    void mountSparkDroneScene(SF_COIT_TOWER_CONFIG, canvas, hudRoot);
}
