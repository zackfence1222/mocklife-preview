import { mountSparkDroneScene } from '../../kits/drone/spark-drone-runtime.mjs';
export const NZ_HOBBITON_CONFIG = {
    id: 'nz-hobbiton-matamata',
    name: '新西兰 · 玛塔玛塔绿丘村落',
    shortName: '绿丘村落',
    locationLabel: '新西兰 · 北岛怀卡托 · 37.872°S 175.683°E',
    subtitle: '2,400 万实景高斯点 · 翠绿山丘、圆门木屋与花园小径低空穿行',
    splatUrl: 'https://storage.googleapis.com/forge-dev-public/asundqui/rad/260219/tijerin_w6_hobbiton-lod.rad',
    paged: true,
    quaternion: [1, 0, 0, 0],
    position: [0, 0, 0],
    scale: 1.0,
    background: '#a8dcf5',
    useSky: true,
    sunElevation: 28,
    sunAzimuth: 135,
    lodSplatScale: 1.3,
    mobileLodSplatScale: 0.9,
    cameraPosition: [0.0, 1.35, 3.9],
    cameraQuaternion: [-0.04, 0.0, 0.0, 0.999],
    baseSpeed: 2.8,
    unitMeters: 2.2,
    groundY: -1.5,
    ringRadius: 0.58,
    rings: [
        [0.0, 1.65, 1.1],
        [-2.2, 2.4, -1.2],
        [1.6, 2.8, -3.5],
        [3.8, 2.5, 0.5],
        [2.2, 2.0, 3.6],
        [-1.8, 1.8, 2.8],
    ],
    namedViews: [
        {
            id: 'valley-entry',
            label: '山谷入口低空',
            position: [0.0, 1.35, 3.9],
            quaternion: [-0.04, 0.0, 0.0, 0.999],
        },
        {
            id: 'hill-crest',
            label: '山丘高点俯瞰',
            position: [2.4, 3.4, -2.4],
            lookAt: [-0.5, 1.1, 0.8],
        },
        {
            id: 'garden-lane',
            label: '花园小径穿行',
            position: [-2.4, 1.7, 2.2],
            lookAt: [0.6, 1.4, -0.8],
        },
    ],
    credit: '24M 实景 3DGS · Spark 2.4 LoD',
};
const canvas = document.getElementById('viewport');
const hudRoot = document.getElementById('hud-root');
if (canvas && hudRoot) {
    void mountSparkDroneScene(NZ_HOBBITON_CONFIG, canvas, hudRoot);
}
