import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createWebGPUSceneRenderer, splitOversizedInstancedMeshesForWebGL2 } from '../_helpers/webgpu-renderer.mjs';
import { createTerrainAndRoads, getHillY } from './assets/terrainAndRoads.mjs';
import { createCrossingSignalSystem } from './assets/crossingSignals.mjs';
import { createEnodenTrainSystem } from './assets/enodenTrain.mjs';
import { createOceanAndSkySystem } from './assets/oceanAndSky.mjs';
import { createHillsideAndProps } from './assets/hillsideAndProps.mjs';
import { createGameplayActorsSystem } from './assets/gameplayActors.mjs';
import { createCoastalCorridor } from './assets/coastalCorridor.mjs';
import { CrossingAudioEngine } from './utils/audioEngine.mjs';
// Phase 1–3 Multi-Station Modules (10.0 km Enoden Pilgrimage Line)
import { createKamakuraStation } from './stations/kamakuraStation.mjs';
import { createShichirigahamaStation } from './stations/shichirigahamaStation.mjs';
import { createKoshigoeStation } from './stations/koshigoeStation.mjs';
import { createEnoshimaStation } from './stations/enoshimaStation.mjs';
import { createFujisawaStation } from './stations/fujisawaStation.mjs';
// ============================================================================
// Station Order (East Kamakura EN15 -> West Fujisawa EN01, 10.0 km)
// ============================================================================
const STATION_ORDER = [
    'en15_kamakura',
    'en09_shichirigahama',
    'en08_kamakurakokomae',
    'en07_koshigoe',
    'en06_enoshima',
    'en01_fujisawa',
];
function isStationId(value) {
    return value !== undefined && STATION_ORDER.includes(value);
}
function isTimePresetKey(value) {
    return value === 'afternoon' || value === 'morning' || value === 'sunset';
}
function isRideViewMode(value) {
    return value === 'cab' || value === 'window' || value === 'chase';
}
function isRideSpeedTierKey(value) {
    return value === 1 || value === 2 || value === 4;
}
// ============================================================================
// Named Cameras for EN08 (Kamakura-Kōkō-Mae Hero Crossing) + Other 5 Stations
// ============================================================================
const STATION_CAMERAS = {
    en08_kamakurakokomae: [
        { id: 'iconic_slamdunk', label: '经典名场面', pos: new THREE.Vector3(-1.8, 2.75, 15.8), target: new THREE.Vector3(2.4, 1.25, -18.0), fov: 38 },
        { id: 'crossing_closeup', label: '红白栏杆特写', pos: new THREE.Vector3(-1.6, 1.78, 7.8), target: new THREE.Vector3(2.1, 1.75, 1.2), fov: 42 },
        { id: 'enoden_passing', label: '江之电掠海', pos: new THREE.Vector3(-2.6, 2.15, 10.4), target: new THREE.Vector3(3.2, 1.55, -14.0), fov: 38 },
        { id: 'route134_side', label: '134公路侧望', pos: new THREE.Vector3(-18.5, 2.3, -6.4), target: new THREE.Vector3(6.5, 1.7, -2.5), fov: 45 },
        { id: 'look_back_hill', label: '回望坡道', pos: new THREE.Vector3(2.2, 1.7, -4.8), target: new THREE.Vector3(-0.3, 3.0, 22.0), fov: 48 },
        { id: 'overview_coastal', label: '湘南全景', pos: new THREE.Vector3(-17.5, 14.5, 13.5), target: new THREE.Vector3(5.0, 0.0, -14.0), fov: 46 },
    ],
    en15_kamakura: [
        { id: 'kamakura_platform', label: '古都站台启程', pos: new THREE.Vector3(-15.5, 2.55, 4.2), target: new THREE.Vector3(14.0, 2.2, -1.2), fov: 42 },
        { id: 'kamakura_torii', label: '小町通红鸟居', pos: new THREE.Vector3(2.5, 2.35, -4.5), target: new THREE.Vector3(14.0, 2.9, -9.5), fov: 46 },
    ],
    en09_shichirigahama: [
        { id: 'shichiri_fuji', label: '海堤→江之岛+富士山', pos: new THREE.Vector3(-922.0, 2.55, -14.8), target: new THREE.Vector3(-120.0, 8.0, -320.0), fov: 46 },
        { id: 'shichiri_station', label: '七里滨站台', pos: new THREE.Vector3(-892.0, 2.3, -4.5), target: new THREE.Vector3(-910.0, 2.0, 2.0), fov: 44 },
    ],
    en07_koshigoe: [
        { id: 'koshigoe_street', label: '併用轨道纵深', pos: new THREE.Vector3(778.0, 1.85, 4.55), target: new THREE.Vector3(825.0, 2.1, -0.5), fov: 40 },
        { id: 'koshigoe_closeup', label: '电车贴身商店街', pos: new THREE.Vector3(792.0, 1.8, 4.4), target: new THREE.Vector3(806.0, 2.0, -1.5), fov: 46 },
    ],
    en06_enoshima: [
        { id: 'enoshima_bridge', label: '389m 弁天桥入口', pos: new THREE.Vector3(1398.6, 2.35, -18.0), target: new THREE.Vector3(1400.0, 3.8, -88.0), fov: 44 },
        { id: 'enoshima_torii', label: '直达青铜鸟居与岛猫', pos: new THREE.Vector3(1398.5, 1.85, -390.0), target: new THREE.Vector3(1400.0, 2.6, -412.0), fov: 46 },
        { id: 'enoshima_lookback', label: '展望台回望湘南', pos: new THREE.Vector3(1404.0, 11.5, -402.0), target: new THREE.Vector3(1400.0, 3.0, -330.0), fov: 48 },
    ],
    en01_fujisawa: [
        { id: 'fujisawa_hall', label: '高架大厅进站', pos: new THREE.Vector3(-18.5, 2.65, 3.8), target: new THREE.Vector3(16.0, 2.4, -0.5), fov: 44 },
        { id: 'fujisawa_sign', label: '终点站牌留念', pos: new THREE.Vector3(-10.0, 2.2, -3.2), target: new THREE.Vector3(2.0, 2.8, 2.2), fov: 45 },
    ],
};
// ============================================================================
// Calibrated Anime Time-of-Day Lighting & Palette Presets
// ============================================================================
const TIME_PRESETS = {
    afternoon: {
        label: '盛夏午后',
        sunDir: new THREE.Vector3(0.42, 0.54, -0.73).normalize(),
        sunColor: 0xfff8e6,
        sunIntensity: 2.35,
        hemiSky: 0x74c6ff,
        hemiGround: 0x5c7aa8,
        hemiIntensity: 1.15,
        rimColor: 0xb8eeff,
        rimIntensity: 0.55,
        fogColor: 0xbbe8ff,
        fogDensity: 0.00048,
        skyZenith: '#146be0',
        skyMid: '#4eb6ff',
        skyHorizon: '#d4f5ff',
        sunHalo: '#ffe8a8',
        cloudTop: '#ffffff',
        cloudMid: '#e8f6ff',
        cloudShadow: '#9bcaf2',
        oceanShallow: '#38e6ed',
        oceanMid: '#1ca6f2',
        oceanDeep: '#1878d9',
        oceanSparkle: '#fffde8',
    },
    morning: {
        label: '清晨海风',
        sunDir: new THREE.Vector3(-0.55, 0.44, -0.71).normalize(),
        sunColor: 0xfffdf2,
        sunIntensity: 2.05,
        hemiSky: 0x9ce2ff,
        hemiGround: 0x6e90b8,
        hemiIntensity: 1.25,
        rimColor: 0xd9f7ff,
        rimIntensity: 0.6,
        fogColor: 0xd6f4ff,
        fogDensity: 0.00052,
        skyZenith: '#288df0',
        skyMid: '#74d0ff',
        skyHorizon: '#e4fbff',
        sunHalo: '#fff5cf',
        cloudTop: '#ffffff',
        cloudMid: '#edf9ff',
        cloudShadow: '#abd8f7',
        oceanShallow: '#52e8ec',
        oceanMid: '#24b2f0',
        oceanDeep: '#1d82db',
        oceanSparkle: '#ffffff',
    },
    sunset: {
        label: '湘南黄昏',
        sunDir: new THREE.Vector3(0.56, 0.17, -0.81).normalize(),
        sunColor: 0xffa65e,
        sunIntensity: 2.45,
        hemiSky: 0x7e6bb8,
        hemiGround: 0x69456b,
        hemiIntensity: 1.05,
        rimColor: 0xffb878,
        rimIntensity: 0.8,
        fogColor: 0xffb38a,
        fogDensity: 0.0006,
        skyZenith: '#263075',
        skyMid: '#7f5499',
        skyHorizon: '#ff9657',
        sunHalo: '#ffae63',
        cloudTop: '#ffe9cf',
        cloudMid: '#f2b199',
        cloudShadow: '#886094',
        oceanShallow: '#ff9a5c',
        oceanMid: '#4f6eb8',
        oceanDeep: '#2e4585',
        oceanSparkle: '#ffe299',
    },
};
const RIDE_SPEED_TIERS = {
    1: { mps: 9.7, kmh: 35, label: '1× 实速' },
    2: { mps: 28.0, kmh: 100, label: '2× 观光' },
    4: { mps: 72.0, kmh: 260, label: '4× 快进' },
};
function getEnRouteLandmarkName(worldX) {
    if (worldX < -830)
        return 'EN09 七里滨冲浪海滩 & 站台 (-0.90 km)';
    if (worldX < -650)
        return '七里滨海滨停车场 & 露营冲浪车队';
    if (worldX < -420)
        return '七里滨海岸阶梯 & 海滨度假别墅群';
    if (worldX < -80)
        return '湘南黑松林 & 国道134号观海公路';
    if (worldX < 38)
        return 'EN08 镰仓高校前 1号踏切（红白栏杆叮叮叮！）';
    if (worldX < 130)
        return '镰仓高校前观海站台 (EN08)';
    if (worldX < 390)
        return '湘南崖壁观海轨廊 & 山坡海景民居';
    if (worldX < 520)
        return '小动岬 (小動岬) 悬崖红鸟居';
    if (worldX < 700)
        return '腰越渔港防波堤灯塔 & 摇曳渔船队';
    if (worldX < 895)
        return 'EN07 腰越昭和商店街 · 180m 路面併用轨道';
    if (worldX < 1120)
        return '片濑海滨民居街区';
    if (worldX < 1195)
        return '境川 48m 绿色钢桁铁桥 (境川鉄橋)';
    return '洲鼻通 & EN06 江之岛站 / 389m 弁天跨海桥';
}
function getResponsiveFov(baseFov) {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    return aspect < 0.85 ? Math.min(64, baseFov + 14) : baseFov;
}
function requireEl(id) {
    const el = document.getElementById(id);
    if (!el) {
        throw new Error(`Missing required DOM element: #${id}`);
    }
    return el;
}
// ============================================================================
// Async WebGPU-First Bootstrap (automatic WebGL2 fallback)
// ============================================================================
async function boot() {
    const container = requireEl('canvas-container');
    const { renderer, backend, isWebGPU } = await createWebGPUSceneRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        toneMappingExposure: 1.08,
        shadowMapEnabled: true,
    });
    container.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0xbbe8ff, 0.00048);
    scene.fog = fog;
    const camera = new THREE.PerspectiveCamera(getResponsiveFov(38), window.innerWidth / window.innerHeight, 0.2, 4600);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxDistance = 88;
    controls.minDistance = 2.5;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.rotateSpeed = 0.78;
    controls.touches = {
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
    };
    // ============================================================================
    // Multi-Channel Anime Lighting Rig
    // ============================================================================
    const sunLight = new THREE.DirectionalLight(0xfff8e6, 2.35);
    sunLight.position.set(34, 44, -58);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 160;
    const d = 42;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.035;
    scene.add(sunLight);
    scene.add(sunLight.target);
    const hemiLight = new THREE.HemisphereLight(0x74c6ff, 0x5c7aa8, 1.15);
    scene.add(hemiLight);
    const rimLight = new THREE.DirectionalLight(0xb8eeff, 0.55);
    rimLight.position.set(-28, 14, 34);
    scene.add(rimLight);
    // ============================================================================
    // Shared Sky/Ocean Backdrop + Unified Continuous 4-Station Shonan Coastal World
    // ============================================================================
    const oceanAndSky = createOceanAndSkySystem();
    scene.add(oceanAndSky.group);
    const coastalWorldGroup = new THREE.Group();
    coastalWorldGroup.name = 'unified_continuous_shonan_world';
    scene.add(coastalWorldGroup);
    const terrainAndRoads = createTerrainAndRoads();
    const crossingSignals = createCrossingSignalSystem();
    const enodenTrain = createEnodenTrainSystem();
    const hillsideAndProps = createHillsideAndProps();
    const gameplayActors = createGameplayActorsSystem();
    const coastalCorridor = createCoastalCorridor();
    const en08Group = new THREE.Group();
    en08Group.name = 'station_en08_kamakurakokomae';
    en08Group.add(terrainAndRoads, crossingSignals.group, enodenTrain.group, hillsideAndProps.group, gameplayActors.group);
    coastalWorldGroup.add(en08Group, coastalCorridor.group);
    const en08Station = {
        id: 'en08_kamakurakokomae',
        code: 'EN08',
        name: '镰仓高校前平交道',
        jpName: '鎌倉高校前 1号踏切',
        mileage: '4.7 km',
        worldX: 0,
        isContinuousCoastal: true,
        sightline: '205°–235° SSW（坡道→平交道+海面+江之岛）',
        missionHint: '避开游客与汽车，在江之电车头过中线、海风吹起发丝的 0.5 秒内按快门！',
        group: en08Group,
        showOcean: true,
        showEnoshima: true,
        showFuji: true,
        walkBounds: { minX: -2.95, maxX: 2.95, minZ: 3.65, maxZ: 23.5, baseY: null },
        trainSystem: enodenTrain,
        update() { },
        triggerTrain() {
            enodenTrain.triggerPass();
        },
    };
    const shichiriStation = createShichirigahamaStation();
    const koshigoeStation = createKoshigoeStation();
    const enoshimaStation = createEnoshimaStation();
    const kamakuraStation = createKamakuraStation();
    const fujisawaStation = createFujisawaStation();
    coastalWorldGroup.add(shichiriStation.group, koshigoeStation.group, enoshimaStation.group);
    kamakuraStation.group.visible = false;
    fujisawaStation.group.visible = false;
    scene.add(kamakuraStation.group, fujisawaStation.group);
    if (!isWebGPU) {
        splitOversizedInstancedMeshesForWebGL2(scene, 160);
    }
    const STATIONS = {
        en15_kamakura: kamakuraStation,
        en09_shichirigahama: shichiriStation,
        en08_kamakurakokomae: en08Station,
        en07_koshigoe: koshigoeStation,
        en06_enoshima: enoshimaStation,
        en01_fujisawa: fujisawaStation,
    };
    let currentStationId = 'en08_kamakurakokomae';
    const audioEngine = new CrossingAudioEngine();
    // ============================================================================
    // Pilgrimage Stamp Book Storage
    // ============================================================================
    const STORAGE_KEY = 'enoden_pilgrimage_stamps_v1';
    let stampBook = {};
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                stampBook = parsed;
            }
        }
    }
    catch {
        stampBook = {};
    }
    const stampBtnEl = requireEl('btn-stamp-book');
    const sbProgressEl = requireEl('sb-progress');
    const sbGridEl = requireEl('sb-grid');
    const stampModalEl = requireEl('stamp-modal');
    function saveStamp(stationId, score, grade, dataUrl) {
        const prev = stampBook[stationId];
        if (!prev || score >= prev.score) {
            stampBook[stationId] = { score, grade, thumb: dataUrl, ts: Date.now() };
        }
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(stampBook));
        }
        catch {
            const current = stampBook[stationId];
            if (current)
                current.thumb = dataUrl;
        }
        refreshStampUI();
    }
    function refreshStampUI() {
        const count = STATION_ORDER.filter((id) => Boolean(stampBook[id])).length;
        stampBtnEl.textContent = count === 6 ? '巡礼制霸 6/6 ★' : `巡礼手账 ${count}/6`;
        sbProgressEl.textContent = count === 6 ? '全线 10km 制霸 6 / 6 ★' : `已集章 ${count} / 6`;
        document.querySelectorAll('.route-stop').forEach((btn) => {
            const id = btn.dataset.station;
            btn.classList.toggle('active', id === currentStationId);
            btn.classList.toggle('stamped', isStationId(id) && Boolean(stampBook[id]));
        });
        sbGridEl.innerHTML = STATION_ORDER.map((id) => {
            const st = STATIONS[id];
            const rec = stampBook[id];
            return `
        <div class="sb-card">
          <div class="sb-card-thumb">
            ${rec && rec.thumb ? `<img src="${rec.thumb}" alt="${st.name}" />` : `<span>待打卡 · ${st.code}</span>`}
          </div>
          ${rec ? `<div class="sb-stamp-seal"><span>${st.code}</span><span>${rec.grade} 済</span></div>` : ''}
          <div class="sb-card-meta">
            <span>${st.code} ${st.name}</span>
            <span>${rec ? `${rec.score}分` : st.mileage}</span>
          </div>
          <div class="sb-card-sub">${st.sightline}</div>
          <button class="pill-btn ${id === currentStationId ? 'primary' : ''}" data-jump-station="${id}">
            ${id === currentStationId ? '当前所在站' : '乘江之电前往'}
          </button>
        </div>
      `;
        }).join('');
        sbGridEl.querySelectorAll('[data-jump-station]').forEach((btn) => {
            btn.addEventListener('click', () => {
                stampModalEl.classList.add('hidden');
                const target = btn.dataset.jumpStation;
                if (isStationId(target)) {
                    travelToStation(target, true);
                }
            });
        });
    }
    // ============================================================================
    // Station Switching + Cinematic Enoden Window Ride Transition
    // ============================================================================
    const badgeJpEl = requireEl('badge-jp');
    const badgeCnEl = requireEl('badge-cn');
    const badgeSightlineEl = requireEl('badge-sightline');
    const cameraButtonsEl = requireEl('camera-buttons');
    const rideOverlayEl = requireEl('ride-overlay');
    const rideDestCodeEl = requireEl('ride-dest-code');
    const rideDestTitleEl = requireEl('ride-dest-title');
    const rideDestSubEl = requireEl('ride-dest-sub');
    const rideProgressFillEl = requireEl('ride-progress-fill');
    let rideTimer = null;
    let pendingStationId = null;
    const rideHudEl = requireEl('ride-hud');
    const rhOdometerEl = requireEl('rh-odometer');
    const rhLandmarkEl = requireEl('rh-landmark');
    const ride3D = {
        active: false,
        x: 0,
        targetX: 0,
        targetStationId: 'en08_kamakurakokomae',
        dir: 1,
        speedTier: 2,
        viewMode: 'cab',
        lookYaw: 0,
        lookPitch: 0,
    };
    document.querySelectorAll('#ride-speed-buttons .seg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const tier = Number(btn.dataset.speed);
            if (!isRideSpeedTierKey(tier))
                return;
            ride3D.speedTier = tier;
            document.querySelectorAll('#ride-speed-buttons .seg-btn').forEach((b) => {
                b.classList.toggle('active', Number(b.dataset.speed) === tier);
            });
        });
    });
    let camTransition = null;
    let photoMode = false;
    let bestScore = 0;
    function startReal3DRide(fromX, targetStationId) {
        const st = STATIONS[targetStationId];
        if (!st.isContinuousCoastal)
            return;
        if (photoMode)
            togglePhotoMode(false);
        setWalkMode(false);
        controls.enabled = false;
        camTransition = null;
        coastalWorldGroup.visible = true;
        kamakuraStation.group.visible = false;
        fujisawaStation.group.visible = false;
        oceanAndSky.ocean.visible = true;
        oceanAndSky.mountFuji.visible = true;
        oceanAndSky.enoshima.visible = false;
        ride3D.active = true;
        ride3D.x = fromX;
        ride3D.targetX = st.worldX ?? 0;
        ride3D.targetStationId = targetStationId;
        ride3D.dir = ride3D.targetX >= ride3D.x ? 1 : -1;
        ride3D.lookYaw = 0;
        ride3D.lookPitch = 0;
        document.body.classList.add('riding-3d');
        rideHudEl.classList.remove('hidden');
        audioEngine.playTrainChime();
    }
    function finishReal3DRide() {
        if (!ride3D.active)
            return;
        ride3D.active = false;
        ride3D.lookYaw = 0;
        ride3D.lookPitch = 0;
        document.body.classList.remove('riding-3d');
        rideHudEl.classList.add('hidden');
        controls.enabled = true;
        activateStationImmediate(ride3D.targetStationId);
    }
    document.querySelectorAll('#ride-view-buttons .seg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const mode = btn.dataset.rideView;
            if (!isRideViewMode(mode))
                return;
            ride3D.viewMode = mode;
            ride3D.lookYaw = 0;
            ride3D.lookPitch = 0;
            document.querySelectorAll('#ride-view-buttons .seg-btn').forEach((b) => {
                b.classList.toggle('active', b.dataset.rideView === mode);
            });
        });
    });
    requireEl('btn-ride-arrive').addEventListener('click', finishReal3DRide);
    function activateStationImmediate(stationId) {
        currentStationId = stationId;
        const st = STATIONS[stationId];
        const isCoastal = Boolean(st.isContinuousCoastal);
        coastalWorldGroup.visible = isCoastal;
        kamakuraStation.group.visible = stationId === 'en15_kamakura';
        fujisawaStation.group.visible = stationId === 'en01_fujisawa';
        oceanAndSky.ocean.visible = st.showOcean;
        oceanAndSky.enoshima.visible = st.showEnoshima;
        oceanAndSky.mountFuji.visible = st.showFuji;
        if (isCoastal) {
            enodenTrain.setCycleCenter(st.worldX ?? 0);
        }
        badgeJpEl.textContent = `${st.jpName} · ${st.code} · ${st.mileage}`;
        badgeCnEl.textContent = st.name;
        badgeSightlineEl.textContent = `视线: ${st.sightline}`;
        const cams = STATION_CAMERAS[stationId];
        cameraButtonsEl.innerHTML = cams
            .map((c, i) => `<button class="cam-btn ${i === 0 ? 'active' : ''}" data-cam="${c.id}">${c.label}</button>`)
            .join('');
        cameraButtonsEl.querySelectorAll('.cam-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const camId = btn.dataset.cam;
                if (camId)
                    switchCamera(camId);
            });
        });
        if (photoMode)
            togglePhotoMode(false);
        setWalkMode(false);
        const firstCam = cams[0];
        if (firstCam) {
            switchCamera(firstCam.id, true);
        }
        const wb = st.walkBounds;
        playerState.x = (wb.minX + wb.maxX) * 0.5;
        playerState.z = wb.minZ + (wb.maxZ - wb.minZ) * 0.55;
        playerState.yaw = 0;
        playerState.pitch = -0.04;
        st.triggerTrain();
        refreshStampUI();
    }
    function travelToStation(stationId, withRideAnim = true) {
        if (stationId === currentStationId)
            return;
        const fromSt = STATIONS[currentStationId];
        const toSt = STATIONS[stationId];
        if (withRideAnim && fromSt.isContinuousCoastal && toSt.isContinuousCoastal) {
            startReal3DRide(fromSt.worldX ?? 0, stationId);
            return;
        }
        if (!withRideAnim) {
            activateStationImmediate(stationId);
            return;
        }
        pendingStationId = stationId;
        rideDestCodeEl.textContent = `${toSt.code} · ${toSt.mileage}`;
        rideDestTitleEl.textContent = `下一站：${toSt.name}`;
        rideDestSubEl.textContent = `拍摄视线: ${toSt.sightline}`;
        rideProgressFillEl.style.width = '0%';
        rideOverlayEl.classList.remove('hidden');
        audioEngine.playTrainChime();
        let pct = 0;
        if (rideTimer)
            clearInterval(rideTimer);
        rideTimer = setInterval(() => {
            pct += 8;
            rideProgressFillEl.style.width = `${Math.min(100, pct)}%`;
            if (pct >= 100) {
                if (rideTimer)
                    clearInterval(rideTimer);
                rideTimer = null;
                rideOverlayEl.classList.add('hidden');
                if (pendingStationId) {
                    activateStationImmediate(pendingStationId);
                }
            }
        }, 95);
    }
    requireEl('btn-skip-ride').addEventListener('click', () => {
        if (rideTimer) {
            clearInterval(rideTimer);
            rideTimer = null;
        }
        rideOverlayEl.classList.add('hidden');
        if (pendingStationId)
            activateStationImmediate(pendingStationId);
    });
    document.querySelectorAll('.route-stop').forEach((btn) => {
        btn.addEventListener('click', () => {
            const id = btn.dataset.station;
            if (isStationId(id)) {
                travelToStation(id, true);
            }
        });
    });
    // ============================================================================
    // Bounded First-Person Photographer Controller
    // ============================================================================
    const playerState = {
        x: -1.45,
        z: 14.2,
        yaw: -0.07,
        pitch: -0.055,
        bobPhase: 0,
        keys: { w: false, a: false, s: false, d: false, q: false, e: false },
        joyX: 0,
        joyY: 0,
        pinchDist: 0,
        freeRoamActive: false,
        boundaryToastTimer: 0,
    };
    const boundaryToastEl = requireEl('boundary-toast');
    function showBoundaryToast(msg) {
        boundaryToastEl.textContent = msg;
        boundaryToastEl.classList.remove('hidden');
        playerState.boundaryToastTimer = 1.6;
    }
    function getStationGroundY(z) {
        const st = STATIONS[currentStationId];
        if (st.walkBounds.baseY === null)
            return getHillY(z);
        return st.walkBounds.baseY;
    }
    function applyPlayerCameraTransform() {
        const eyeY = getStationGroundY(playerState.z) + 1.62 + Math.sin(playerState.bobPhase) * 0.03;
        camera.position.set(playerState.x, eyeY, playerState.z);
        const dir = new THREE.Vector3(-Math.sin(playerState.yaw) * Math.cos(playerState.pitch), Math.sin(playerState.pitch), -Math.cos(playerState.yaw) * Math.cos(playerState.pitch));
        const lookTarget = camera.position.clone().addScaledVector(dir, 24.0);
        camera.lookAt(lookTarget);
        controls.target.copy(lookTarget);
    }
    function updateBoundedMovement(dt) {
        const wb = STATIONS[currentStationId].walkBounds;
        const k = playerState.keys;
        const moveFwd = (k.w ? 1 : 0) - (k.s ? 1 : 0) - playerState.joyY;
        const moveRight = (k.d ? 1 : 0) - (k.a ? 1 : 0) + playerState.joyX;
        const zoomDir = (k.q ? 1 : 0) - (k.e ? 1 : 0);
        if (zoomDir !== 0 && (photoMode || playerState.freeRoamActive)) {
            camera.fov = THREE.MathUtils.clamp(camera.fov + zoomDir * 24 * dt, 24, 66);
            camera.updateProjectionMatrix();
        }
        if (Math.abs(moveFwd) > 0.05 || Math.abs(moveRight) > 0.05) {
            if (!playerState.freeRoamActive && !photoMode) {
                setWalkMode(true);
            }
            const forward = new THREE.Vector3(-Math.sin(playerState.yaw), 0, -Math.cos(playerState.yaw));
            const right = new THREE.Vector3(Math.cos(playerState.yaw), 0, -Math.sin(playerState.yaw));
            const delta = new THREE.Vector3()
                .addScaledVector(forward, moveFwd)
                .addScaledVector(right, moveRight);
            const mag = Math.min(1.0, delta.length());
            if (mag > 0.02) {
                delta.normalize().multiplyScalar(4.4 * mag * dt);
                const nextX = playerState.x + delta.x;
                const nextZ = playerState.z + delta.z;
                if (nextZ < wb.minZ) {
                    showBoundaryToast(currentStationId === 'en08_kamakurakokomae'
                        ? '已到达道口安全线（止まれ），请勿跨越红白栏杆！'
                        : '已到达当前站点安全取景边界！');
                }
                else if (nextZ > wb.maxZ || nextX < wb.minX || nextX > wb.maxX) {
                    showBoundaryToast('已到达安全步行区边缘');
                }
                playerState.x = THREE.MathUtils.clamp(nextX, wb.minX, wb.maxX);
                playerState.z = THREE.MathUtils.clamp(nextZ, wb.minZ, wb.maxZ);
                playerState.bobPhase += dt * 9.5 * mag;
            }
        }
        if (playerState.boundaryToastTimer > 0) {
            playerState.boundaryToastTimer -= dt;
            if (playerState.boundaryToastTimer <= 0) {
                boundaryToastEl.classList.add('hidden');
            }
        }
        if (photoMode || playerState.freeRoamActive) {
            applyPlayerCameraTransform();
        }
    }
    // ============================================================================
    // True Multi-Touch Controller: Simultaneous Joystick + Right-Thumb Aim + Pinch Zoom
    // ============================================================================
    const activeCanvasPointers = new Map();
    let lastTapTime = 0;
    const joyContainer = requireEl('touch-joystick');
    const joyBase = requireEl('joy-base');
    const joyKnob = requireEl('joy-knob');
    let joyPointerId = null;
    const joyMaxR = 30;
    function getPinchDistance() {
        const pts = Array.from(activeCanvasPointers.values());
        const p0 = pts[0];
        const p1 = pts[1];
        if (!p0 || !p1)
            return 0;
        return Math.hypot(p0.x - p1.x, p0.y - p1.y);
    }
    renderer.domElement.addEventListener('pointerdown', (e) => {
        if (!photoMode && !playerState.freeRoamActive && !ride3D.active)
            return;
        if (e.pointerId === joyPointerId)
            return;
        activeCanvasPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activeCanvasPointers.size === 2 && !ride3D.active) {
            playerState.pinchDist = getPinchDistance();
        }
        else if (activeCanvasPointers.size === 1) {
            const now = performance.now();
            if (now - lastTapTime < 280 && e.pointerType === 'touch') {
                if (ride3D.active) {
                    ride3D.lookYaw = 0;
                    ride3D.lookPitch = 0;
                }
                else {
                    camera.fov = getResponsiveFov(38);
                    camera.updateProjectionMatrix();
                }
            }
            lastTapTime = now;
        }
    });
    window.addEventListener('pointermove', (e) => {
        if (!photoMode && !playerState.freeRoamActive && !ride3D.active)
            return;
        if (e.pointerId === joyPointerId)
            return;
        const prev = activeCanvasPointers.get(e.pointerId);
        if (!prev)
            return;
        const dx = e.clientX - prev.x;
        const dy = e.clientY - prev.y;
        activeCanvasPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (ride3D.active && activeCanvasPointers.size === 1) {
            const sens = e.pointerType === 'touch' ? 0.0032 : 0.0024;
            ride3D.lookYaw = THREE.MathUtils.clamp(ride3D.lookYaw - dx * sens, -0.55, 0.55);
            ride3D.lookPitch = THREE.MathUtils.clamp(ride3D.lookPitch - dy * sens * 0.85, -0.24, 0.28);
            return;
        }
        if (activeCanvasPointers.size === 1) {
            const sens = e.pointerType === 'touch' ? 0.0042 : 0.0032;
            playerState.yaw = playerState.yaw - dx * sens;
            playerState.pitch = THREE.MathUtils.clamp(playerState.pitch - dy * sens * 0.9, -0.45, 0.5);
        }
        else if (activeCanvasPointers.size === 2) {
            const dist = getPinchDistance();
            if (playerState.pinchDist > 0) {
                const diff = playerState.pinchDist - dist;
                camera.fov = THREE.MathUtils.clamp(camera.fov + diff * 0.085, 24, 66);
                camera.updateProjectionMatrix();
            }
            playerState.pinchDist = dist;
        }
    });
    function releaseCanvasPointer(e) {
        if (activeCanvasPointers.has(e.pointerId)) {
            activeCanvasPointers.delete(e.pointerId);
            if (activeCanvasPointers.size < 2)
                playerState.pinchDist = 0;
        }
    }
    window.addEventListener('pointerup', releaseCanvasPointer);
    window.addEventListener('pointercancel', releaseCanvasPointer);
    renderer.domElement.addEventListener('wheel', (e) => {
        if (!photoMode && !playerState.freeRoamActive)
            return;
        e.preventDefault();
        camera.fov = THREE.MathUtils.clamp(camera.fov + e.deltaY * 0.025, 24, 66);
        camera.updateProjectionMatrix();
    }, { passive: false });
    function updateJoystickFromPoint(clientX, clientY) {
        const rect = joyBase.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > joyMaxR) {
            dx = (dx / dist) * joyMaxR;
            dy = (dy / dist) * joyMaxR;
        }
        joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
        playerState.joyX = dx / joyMaxR;
        playerState.joyY = dy / joyMaxR;
    }
    joyContainer.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        joyPointerId = e.pointerId;
        joyContainer.setPointerCapture(e.pointerId);
        joyBase.classList.add('active');
        updateJoystickFromPoint(e.clientX, e.clientY);
    });
    joyContainer.addEventListener('pointermove', (e) => {
        if (e.pointerId !== joyPointerId)
            return;
        e.preventDefault();
        e.stopPropagation();
        updateJoystickFromPoint(e.clientX, e.clientY);
    });
    function resetJoystick(e) {
        if (e.pointerId !== joyPointerId)
            return;
        joyPointerId = null;
        joyBase.classList.remove('active');
        joyKnob.style.transform = 'translate(0px, 0px)';
        playerState.joyX = 0;
        playerState.joyY = 0;
    }
    joyContainer.addEventListener('pointerup', resetJoystick);
    joyContainer.addEventListener('pointercancel', resetJoystick);
    // ============================================================================
    // Time-of-Day & Camera Preset Controllers
    // ============================================================================
    let currentTimeKey = 'afternoon';
    function applyTimePreset(key) {
        const p = TIME_PRESETS[key];
        currentTimeKey = key;
        sunLight.position.copy(p.sunDir).multiplyScalar(80);
        sunLight.color.setHex(p.sunColor);
        sunLight.intensity = p.sunIntensity;
        hemiLight.color.setHex(p.hemiSky);
        hemiLight.groundColor.setHex(p.hemiGround);
        hemiLight.intensity = p.hemiIntensity;
        rimLight.color.setHex(p.rimColor);
        rimLight.intensity = p.rimIntensity;
        fog.color.setHex(p.fogColor);
        fog.density = p.fogDensity;
        const su = oceanAndSky.skyMat.uniforms;
        su.uSunDir.value.copy(p.sunDir);
        su.uZenithColor.value.set(p.skyZenith);
        su.uMidSkyColor.value.set(p.skyMid);
        su.uHorizonColor.value.set(p.skyHorizon);
        su.uSunHaloColor.value.set(p.sunHalo);
        su.uCloudTint.value.set(p.cloudTop);
        su.uCloudMid.value.set(p.cloudMid);
        su.uCloudShadow.value.set(p.cloudShadow);
        const ou = oceanAndSky.oceanMat.uniforms;
        ou.uSunDir.value.copy(p.sunDir);
        ou.uShallowColor.value.set(p.oceanShallow);
        ou.uMidColor.value.set(p.oceanMid);
        ou.uDeepColor.value.set(p.oceanDeep);
        ou.uSparkleColor.value.set(p.oceanSparkle);
        ou.uHorizonColor.value.set(p.skyHorizon);
        document.querySelectorAll('#time-buttons .seg-btn').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.time === key);
        });
    }
    function switchCamera(presetId, instant = false) {
        const list = STATION_CAMERAS[currentStationId];
        const preset = list.find((c) => c.id === presetId) ?? list[0];
        if (!preset)
            return;
        if (photoMode)
            togglePhotoMode(false);
        setWalkMode(false);
        controls.enabled = true;
        document.querySelectorAll('#camera-buttons .cam-btn').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.cam === preset.id);
        });
        const targetFov = getResponsiveFov(preset.fov);
        if (instant) {
            camTransition = null;
            camera.position.copy(preset.pos);
            controls.target.copy(preset.target);
            camera.fov = targetFov;
            camera.updateProjectionMatrix();
            controls.update();
            return;
        }
        camTransition = {
            startPos: camera.position.clone(),
            endPos: preset.pos.clone(),
            startTarget: controls.target.clone(),
            endTarget: preset.target.clone(),
            startFov: camera.fov,
            endFov: targetFov,
            t: 0,
            duration: 0.85,
        };
    }
    // ============================================================================
    // Gameplay A: 【名场面定格拍照】 Multi-Station Evaluator & Stamp Unlock
    // ============================================================================
    const viewfinderEl = requireEl('viewfinder');
    const vfReticleEl = requireEl('vf-reticle');
    const vfHintEl = requireEl('vf-timing-hint');
    const vfFocalEl = requireEl('vf-focal');
    const vfBestEl = requireEl('vf-best-score');
    const condTouristEl = requireEl('cond-tourist');
    const condCarEl = requireEl('cond-car');
    const condWindEl = requireEl('cond-wind');
    const condTrainEl = requireEl('cond-train');
    const statusDotEl = requireEl('train-status-dot');
    const statusTextEl = requireEl('train-status-text');
    const shutterFlashEl = requireEl('shutter-flash');
    const snapshotModal = requireEl('snapshot-modal');
    const snapshotImg = requireEl('snapshot-img');
    const snapshotTitle = requireEl('snapshot-title');
    const snapshotScore = requireEl('snapshot-score');
    const snapshotBreakdown = requireEl('snapshot-breakdown');
    const snapshotDownload = requireEl('snapshot-download');
    function projectToScreen(worldPos) {
        const p = worldPos.clone().project(camera);
        return {
            x: p.x,
            y: p.y,
            inFront: p.z >= -1 && p.z <= 1,
            inCenterFrame: p.z >= -1 && p.z <= 1 && Math.abs(p.x) < 0.72 && Math.abs(p.y) < 0.78,
        };
    }
    function evaluateShotConditions() {
        camera.updateMatrixWorld();
        if (currentStationId === 'en08_kamakurakokomae') {
            const blockingTourists = [];
            for (const t of gameplayActors.getTouristPositions()) {
                const proj = projectToScreen(t.pos);
                const dist = camera.position.distanceTo(t.pos);
                if (proj.inCenterFrame && dist > 1.2 && dist < 24.0)
                    blockingTourists.push(t.name);
            }
            const blockingCars = [];
            for (const v of hillsideAndProps.getVehiclePositions()) {
                const proj = projectToScreen(v.pos);
                if (proj.inFront &&
                    Math.abs(proj.x) < 0.62 &&
                    Math.abs(proj.y) < 0.65 &&
                    Math.abs(v.pos.x) < 11.5) {
                    blockingCars.push(v.name);
                }
            }
            const nose = enodenTrain.getNoseMetrics();
            return {
                isCrossingMode: true,
                touristClear: blockingTourists.length === 0,
                blockingTourists,
                carClear: blockingCars.length === 0,
                blockingCars,
                windPeak: gameplayActors.windState.isPeak,
                windStrength: gameplayActors.windState.strength,
                trainVisible: enodenTrain.group.visible,
                timeOffsetSec: nose.timeOffsetSec,
                absOffset: Math.abs(nose.timeOffsetSec),
                inDecisiveWindow: nose.inDecisiveWindow,
            };
        }
        const st = STATIONS[currentStationId];
        const activeTrain = st.isContinuousCoastal && st.id !== 'en06_enoshima' ? enodenTrain : st.trainSystem;
        let trainInFrame = false;
        if (activeTrain && activeTrain.group.visible) {
            const tp = activeTrain.group.position.clone().add(new THREE.Vector3(0, 2.0, 0));
            const proj = projectToScreen(tp);
            trainInFrame = proj.inFront && Math.abs(proj.x) < 0.85;
        }
        return {
            isCrossingMode: false,
            hasTrain: Boolean(activeTrain),
            trainInFrame,
            station: st,
        };
    }
    function togglePhotoMode(forceState) {
        photoMode = typeof forceState === 'boolean' ? forceState : !photoMode;
        viewfinderEl.classList.toggle('hidden', !photoMode);
        document.body.classList.toggle('photo-active', photoMode);
        const btn = requireEl('btn-photo-mode');
        btn.classList.toggle('active-on', photoMode);
        btn.textContent = photoMode ? '退出拍照模式' : '名场面定格拍照';
        if (photoMode) {
            playerState.freeRoamActive = true;
            controls.enabled = false;
            camTransition = null;
            if (currentStationId === 'en08_kamakurakokomae') {
                playerState.x = -1.45;
                playerState.z = 14.2;
                playerState.yaw = -0.07;
                playerState.pitch = -0.055;
                camera.fov = getResponsiveFov(38);
            }
            else {
                const def = STATION_CAMERAS[currentStationId][0];
                const wb = STATIONS[currentStationId].walkBounds;
                if (def) {
                    playerState.x = THREE.MathUtils.clamp(def.pos.x, wb.minX, wb.maxX);
                    playerState.z = THREE.MathUtils.clamp(def.pos.z, wb.minZ, wb.maxZ);
                    const lookDir = def.target.clone().sub(def.pos).normalize();
                    playerState.yaw = Math.atan2(-lookDir.x, -lookDir.z);
                    playerState.pitch = Math.asin(THREE.MathUtils.clamp(lookDir.y, -0.45, 0.45));
                    camera.fov = getResponsiveFov(def.fov);
                }
            }
            camera.updateProjectionMatrix();
            applyPlayerCameraTransform();
            if (!audioEngine.enabled) {
                audioEngine.toggle();
                syncAudioButtons();
            }
            STATIONS[currentStationId].triggerTrain();
        }
        else {
            setWalkMode(false);
            controls.enabled = true;
        }
    }
    function captureSnapshot() {
        audioEngine.playShutter();
        shutterFlashEl.classList.add('flash');
        setTimeout(() => shutterFlashEl.classList.remove('flash'), 60);
        renderer.render(scene, camera);
        const dataUrl = renderer.domElement.toDataURL('image/png');
        snapshotImg.src = dataUrl;
        snapshotDownload.href = dataUrl;
        snapshotDownload.download = `${currentStationId}-anime-postcard.png`;
        const ev = evaluateShotConditions();
        const st = STATIONS[currentStationId];
        let totalScore = 88;
        let grade = 'S';
        let title = `${st.code} ${st.name} · ${TIME_PRESETS[currentTimeKey].label}`;
        if (ev.isCrossingMode) {
            let trainPts = 0;
            let trainLabel = '未拍到江之电';
            if (ev.trainVisible) {
                if (ev.absOffset <= 0.25) {
                    trainPts = 40;
                    trainLabel = `精准 0.5s 内! (${ev.timeOffsetSec >= 0 ? '+' : ''}${ev.timeOffsetSec.toFixed(2)}s)`;
                }
                else if (ev.absOffset <= 0.65) {
                    trainPts = 28;
                    trainLabel = `差一点 (${ev.timeOffsetSec >= 0 ? '晚' : '早'} ${ev.absOffset.toFixed(2)}s)`;
                }
                else if (ev.absOffset <= 1.6) {
                    trainPts = 14;
                    trainLabel = `偏移 ${ev.absOffset.toFixed(2)}s`;
                }
                else {
                    trainPts = 5;
                    trainLabel = '车头距中线较远';
                }
            }
            const windPts = ev.windPeak ? 20 : ev.windStrength > 0.42 ? 12 : 4;
            const windLabel = ev.windPeak ? '海风发丝飞扬 ✓' : '风势尚未到峰值';
            const touristPts = ev.touristClear ? 20 : 0;
            const touristLabel = ev.touristClear
                ? '完美避开游客 ✓'
                : `乱入: ${ev.blockingTourists[0] ?? '游客'}`;
            const carPts = ev.carClear ? 20 : 0;
            const carLabel = ev.carClear ? '完美避开汽车 ✓' : `乱入: ${ev.blockingCars[0] ?? '汽车'}`;
            totalScore = trainPts + windPts + touristPts + carPts;
            grade =
                totalScore >= 95
                    ? 'S+'
                    : totalScore >= 80
                        ? 'S'
                        : totalScore >= 60
                            ? 'A'
                            : totalScore >= 40
                                ? 'B'
                                : 'C';
            if (totalScore >= 95)
                title = '《灌篮高手》决定性瞬间 · 完美复刻!';
            snapshotBreakdown.innerHTML = `
        <div class="bd-row ${trainPts >= 35 ? 'pass' : 'fail'}"><span>江之电车头中线</span><span>${trainLabel} (+${trainPts})</span></div>
        <div class="bd-row ${windPts >= 20 ? 'pass' : 'fail'}"><span>海风吹起发丝</span><span>${windLabel} (+${windPts})</span></div>
        <div class="bd-row ${touristPts > 0 ? 'pass' : 'fail'}"><span>避开乱入游客</span><span>${touristLabel} (+${touristPts})</span></div>
        <div class="bd-row ${carPts > 0 ? 'pass' : 'fail'}"><span>避开乱入汽车</span><span>${carLabel} (+${carPts})</span></div>
      `;
        }
        else {
            const landmarkPts = 50;
            const trainPts = ev.hasTrain ? (ev.trainInFrame ? 40 : 18) : 40;
            const timeBonus = currentTimeKey === 'sunset' ? 10 : 8;
            totalScore = Math.min(100, landmarkPts + trainPts + timeBonus);
            grade = totalScore >= 95 ? 'S+' : totalScore >= 82 ? 'S' : 'A';
            snapshotBreakdown.innerHTML = `
        <div class="bd-row pass"><span>圣地地标构图</span><span>${st.code} ${st.name} ✓ (+${landmarkPts})</span></div>
        <div class="bd-row ${trainPts >= 35 ? 'pass' : 'fail'}"><span>${ev.hasTrain ? '江之电入画' : '岛屿与海景'}</span><span>${ev.hasTrain ? (ev.trainInFrame ? '江之电完美入镜 ✓' : '等待列车进场') : '弁天桥与海烛灯塔 ✓'} (+${trainPts})</span></div>
        <div class="bd-row pass"><span>巡礼印章解锁</span><span>${st.code} 駅スタンプ 済 ✓</span></div>
        <div class="bd-row pass"><span>湘南光影氛围</span><span>${TIME_PRESETS[currentTimeKey].label} (+${timeBonus})</span></div>
      `;
        }
        if (totalScore > bestScore) {
            bestScore = totalScore;
            vfBestEl.textContent = `最佳: ${bestScore}分`;
        }
        saveStamp(currentStationId, totalScore, grade, dataUrl);
        snapshotTitle.textContent = title;
        snapshotScore.textContent = `${grade} · ${totalScore}分`;
        snapshotModal.classList.remove('hidden');
    }
    // ============================================================================
    // UI Event Bindings
    // ============================================================================
    document.querySelectorAll('#time-buttons .seg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const key = btn.dataset.time;
            if (isTimePresetKey(key)) {
                applyTimePreset(key);
            }
        });
    });
    const walkModeBtn = requireEl('btn-walk-mode');
    function setWalkMode(enabled) {
        playerState.freeRoamActive = enabled;
        document.body.classList.toggle('walk-touch-active', enabled);
        walkModeBtn.classList.toggle('active-on', enabled);
        walkModeBtn.textContent = enabled ? '退出步行' : '坡道步行';
        if (enabled) {
            controls.enabled = false;
            camTransition = null;
            const wb = STATIONS[currentStationId].walkBounds;
            playerState.x = THREE.MathUtils.clamp(playerState.x, wb.minX, wb.maxX);
            playerState.z = THREE.MathUtils.clamp(playerState.z, wb.minZ, wb.maxZ);
            camera.fov = getResponsiveFov(42);
            camera.updateProjectionMatrix();
            applyPlayerCameraTransform();
        }
        else if (!photoMode) {
            controls.enabled = true;
        }
    }
    walkModeBtn.addEventListener('click', () => setWalkMode(!playerState.freeRoamActive));
    requireEl('btn-call-train').addEventListener('click', () => {
        const st = STATIONS[currentStationId];
        if (st.isContinuousCoastal) {
            enodenTrain.triggerPass();
        }
        else {
            st.triggerTrain();
        }
    });
    requireEl('btn-scenic-ride').addEventListener('click', () => {
        const startX = currentStationId === 'en06_enoshima' ? 1380 : -900;
        const targetId = currentStationId === 'en06_enoshima' ? 'en09_shichirigahama' : 'en06_enoshima';
        startReal3DRide(startX, targetId);
    });
    stampBtnEl.addEventListener('click', () => {
        refreshStampUI();
        stampModalEl.classList.remove('hidden');
    });
    requireEl('stamp-close').addEventListener('click', () => {
        stampModalEl.classList.add('hidden');
    });
    requireEl('btn-next-station').addEventListener('click', () => {
        stampModalEl.classList.add('hidden');
        const idx = STATION_ORDER.indexOf(currentStationId);
        const nextId = STATION_ORDER[(idx + 1) % STATION_ORDER.length];
        if (nextId) {
            travelToStation(nextId, true);
        }
    });
    const audioBtn = requireEl('btn-audio');
    const vfAudioBtn = requireEl('btn-vf-audio');
    function syncAudioButtons() {
        const on = audioEngine.enabled;
        audioBtn.textContent = on ? '关闭道口铃声' : '开启道口铃声';
        audioBtn.classList.toggle('active-on', on);
        vfAudioBtn.textContent = on ? '铃声开' : '铃声关';
        vfAudioBtn.classList.toggle('active-on', on);
    }
    audioBtn.addEventListener('click', () => {
        audioEngine.toggle();
        syncAudioButtons();
    });
    vfAudioBtn.addEventListener('click', () => {
        audioEngine.toggle();
        syncAudioButtons();
    });
    requireEl('btn-vf-train').addEventListener('click', () => STATIONS[currentStationId].triggerTrain());
    requireEl('btn-exit-photo').addEventListener('click', () => togglePhotoMode(false));
    requireEl('btn-photo-mode').addEventListener('click', () => togglePhotoMode());
    requireEl('btn-shutter').addEventListener('click', captureSnapshot);
    requireEl('btn-zoom-in').addEventListener('click', () => {
        camera.fov = THREE.MathUtils.clamp(camera.fov - 5, 24, 66);
        camera.updateProjectionMatrix();
    });
    requireEl('btn-zoom-out').addEventListener('click', () => {
        camera.fov = THREE.MathUtils.clamp(camera.fov + 5, 24, 66);
        camera.updateProjectionMatrix();
    });
    requireEl('snapshot-retry').addEventListener('click', () => {
        snapshotModal.classList.add('hidden');
        if (!photoMode)
            togglePhotoMode(true);
        STATIONS[currentStationId].triggerTrain();
    });
    requireEl('snapshot-close').addEventListener('click', () => {
        snapshotModal.classList.add('hidden');
    });
    requireEl('btn-toggle-hud').addEventListener('click', () => {
        document.body.classList.toggle('hud-clean');
    });
    window.addEventListener('keydown', (e) => {
        const key = e.key.toLowerCase();
        if (key === 'w' || e.code === 'ArrowUp')
            playerState.keys.w = true;
        if (key === 's' || e.code === 'ArrowDown')
            playerState.keys.s = true;
        if (key === 'a' || e.code === 'ArrowLeft')
            playerState.keys.a = true;
        if (key === 'd' || e.code === 'ArrowRight')
            playerState.keys.d = true;
        if (key === 'q')
            playerState.keys.q = true;
        if (key === 'e')
            playerState.keys.e = true;
        if (e.code === 'Space') {
            e.preventDefault();
            captureSnapshot();
        }
        else if (key === 'h') {
            document.body.classList.toggle('hud-clean');
        }
        else if (e.key === 'Escape') {
            snapshotModal.classList.add('hidden');
            stampModalEl.classList.add('hidden');
            if (photoMode)
                togglePhotoMode(false);
        }
    });
    window.addEventListener('keyup', (e) => {
        const key = e.key.toLowerCase();
        if (key === 'w' || e.code === 'ArrowUp')
            playerState.keys.w = false;
        if (key === 's' || e.code === 'ArrowDown')
            playerState.keys.s = false;
        if (key === 'a' || e.code === 'ArrowLeft')
            playerState.keys.a = false;
        if (key === 'd' || e.code === 'ArrowRight')
            playerState.keys.d = false;
        if (key === 'q')
            playerState.keys.q = false;
        if (key === 'e')
            playerState.keys.e = false;
    });
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
    // Initialize default EN08 station + afternoon anime palette
    applyTimePreset('afternoon');
    activateStationImmediate('en08_kamakurakokomae');
    window.__KAMAKURA_APP__ = {
        travelToStation,
        activateStationImmediate,
        switchCamera,
        applyTimePreset,
        togglePhotoMode,
        captureSnapshot,
        getStats: () => {
            const renderInfo = renderer.info.render;
            return {
                station: currentStationId,
                stamps: Object.keys(stampBook).length,
                drawCalls: renderInfo.drawCalls ?? renderInfo.calls ?? 0,
                backend,
            };
        },
    };
    // ============================================================================
    // Main 60fps Animation Loop
    // ============================================================================
    const clock = new THREE.Clock();
    function animate() {
        requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.elapsedTime;
        oceanAndSky.update(elapsed, camera.position.x);
        const st = STATIONS[currentStationId];
        if (ride3D.active) {
            const tier = RIDE_SPEED_TIERS[ride3D.speedTier];
            ride3D.x += ride3D.dir * tier.mps * dt;
            enodenTrain.setRidePosition(ride3D.x, ride3D.dir, elapsed);
            const bob = Math.sin(elapsed * 14.0) * 0.025;
            let basePos;
            let baseTarget;
            let baseFov = 46;
            if (ride3D.viewMode === 'cab') {
                basePos = new THREE.Vector3(ride3D.x + ride3D.dir * 11.4, 2.75 + bob, 0);
                baseTarget = new THREE.Vector3(ride3D.x + ride3D.dir * 65.0, 2.0, -2.5);
            }
            else if (ride3D.viewMode === 'window') {
                basePos = new THREE.Vector3(ride3D.x, 2.55 + bob, -1.55);
                baseTarget = new THREE.Vector3(ride3D.x + ride3D.dir * 32.0, 1.4, -48.0);
            }
            else {
                basePos = new THREE.Vector3(ride3D.x - ride3D.dir * 24.5, 8.2, -7.8);
                baseTarget = new THREE.Vector3(ride3D.x + ride3D.dir * 26.0, 2.1, -3.2);
                baseFov = 48;
            }
            const lookVec = baseTarget.clone().sub(basePos);
            const baseDist = lookVec.length();
            lookVec.normalize();
            const baseYaw = Math.atan2(-lookVec.x, -lookVec.z);
            const basePitch = Math.asin(THREE.MathUtils.clamp(lookVec.y, -0.85, 0.85));
            const finalYaw = baseYaw + ride3D.lookYaw;
            const finalPitch = THREE.MathUtils.clamp(basePitch + ride3D.lookPitch, -0.65, 0.55);
            const finalDir = new THREE.Vector3(-Math.sin(finalYaw) * Math.cos(finalPitch), Math.sin(finalPitch), -Math.cos(finalYaw) * Math.cos(finalPitch));
            camera.position.copy(basePos);
            camera.lookAt(basePos.clone().addScaledVector(finalDir, baseDist));
            camera.fov = getResponsiveFov(baseFov);
            camera.updateProjectionMatrix();
            const officialKm = Math.max(0, 4.7 - ride3D.x / 1000).toFixed(2);
            rhOdometerEl.textContent = `江ノ電 305 · ${tier.kmh} km/h · 里程 ${officialKm} km`;
            rhLandmarkEl.textContent = `正在经过：${getEnRouteLandmarkName(ride3D.x)}`;
            if ((ride3D.dir > 0 && ride3D.x >= ride3D.targetX) ||
                (ride3D.dir < 0 && ride3D.x <= ride3D.targetX)) {
                finishReal3DRide();
            }
        }
        else {
            if (camTransition && !photoMode && !playerState.freeRoamActive) {
                camTransition.t += dt / camTransition.duration;
                const k = Math.min(1, camTransition.t);
                const ease = 1 - Math.pow(1 - k, 3);
                camera.position.lerpVectors(camTransition.startPos, camTransition.endPos, ease);
                controls.target.lerpVectors(camTransition.startTarget, camTransition.endTarget, ease);
                camera.fov = THREE.MathUtils.lerp(camTransition.startFov, camTransition.endFov, ease);
                camera.updateProjectionMatrix();
                if (k >= 1)
                    camTransition = null;
            }
            updateBoundedMovement(dt);
            if (!photoMode && !playerState.freeRoamActive) {
                controls.update();
                const minGroundY = getStationGroundY(camera.position.z) + 0.65;
                if (camera.position.y < minGroundY)
                    camera.position.y = minGroundY;
            }
        }
        if (coastalWorldGroup.visible) {
            enodenTrain.update(dt, elapsed);
            const nose = enodenTrain.getNoseMetrics();
            crossingSignals.update(dt, elapsed, enodenTrain.state);
            hillsideAndProps.update(dt);
            gameplayActors.update(dt, elapsed, nose.noseX, enodenTrain.group.visible);
            coastalCorridor.update(elapsed);
            enoshimaStation.update(dt, elapsed);
        }
        else {
            st.update(dt, elapsed);
        }
        const activeSunDir = TIME_PRESETS[currentTimeKey].sunDir;
        const focusX = camera.position.x;
        sunLight.target.position.set(focusX, 0, -5);
        sunLight.position.set(focusX + activeSunDir.x * 80, activeSunDir.y * 80, -5 + activeSunDir.z * 80);
        const crossingWarn = coastalWorldGroup.visible && enodenTrain.state.warningActive && Math.abs(camera.position.x) < 95;
        audioEngine.update(elapsed, crossingWarn);
        statusDotEl.classList.toggle('warning', crossingWarn);
        if (currentStationId === 'en08_kamakurakokomae') {
            const ts = enodenTrain.state;
            statusTextEl.textContent =
                ts.phase === 'approaching'
                    ? '叮叮叮… 红白栏杆落下，江之电 305-355 接近中'
                    : ts.phase === 'passing'
                        ? '江之电 305-355 正驶过镰仓高校前平交道!'
                        : ts.phase === 'departing'
                            ? '江之电驶离道口，红白栏杆缓缓升起'
                            : '海风轻拂 · 等待下一班江之电列车';
        }
        else {
            statusTextEl.textContent = st.missionHint;
        }
        if (photoMode) {
            const ev = evaluateShotConditions();
            const eqFocal = Math.round((38 / camera.fov) * 38);
            vfFocalEl.textContent = `${eqFocal}mm · f/2.8`;
            if (ev.isCrossingMode) {
                condTouristEl.style.display = '';
                condCarEl.style.display = '';
                condWindEl.style.display = '';
                condTrainEl.style.display = '';
                condTouristEl.className = `cond-pill ${ev.touristClear ? 'ok' : 'warn'}`;
                condTouristEl.textContent = ev.touristClear ? '游客避让 ✓' : '游客乱入!';
                condCarEl.className = `cond-pill ${ev.carClear ? 'ok' : 'warn'}`;
                condCarEl.textContent = ev.carClear ? '汽车避让 ✓' : '汽车乱入!';
                condWindEl.className = `cond-pill ${ev.windPeak ? 'gold' : 'wait'}`;
                condWindEl.textContent = ev.windPeak ? '海风吹起发丝 ★' : '海风酝酿中…';
                if (ev.inDecisiveWindow) {
                    condTrainEl.className = 'cond-pill gold';
                    condTrainEl.textContent = '★ 车头中线 0.5s! ★';
                    vfReticleEl.classList.add('locked');
                    vfHintEl.classList.add('hot');
                    vfHintEl.textContent = '★ 决定性瞬间！快按快门定格！ ★';
                }
                else if (enodenTrain.state.warningActive && ev.trainVisible && ev.timeOffsetSec < 0) {
                    condTrainEl.className = 'cond-pill wait';
                    condTrainEl.textContent = `距中线 ${Math.abs(ev.timeOffsetSec).toFixed(1)}s`;
                    vfReticleEl.classList.remove('locked');
                    vfHintEl.classList.remove('hot');
                    vfHintEl.textContent = '叮叮叮… 盯紧海平面中线，避开游客与汽车！';
                }
                else {
                    condTrainEl.className = 'cond-pill wait';
                    condTrainEl.textContent = '等待下一班江之电';
                    vfReticleEl.classList.remove('locked');
                    vfHintEl.classList.remove('hot');
                    const isTouchUI = window.innerWidth <= 768 ||
                        window.innerHeight <= 500 ||
                        window.matchMedia('(pointer: coarse)').matches;
                    vfHintEl.textContent = isTouchUI
                        ? '拖动左下摇杆走位，等待江之电进场'
                        : '使用 WASD 调整机位，等待江之电进场';
                }
            }
            else {
                condTouristEl.style.display = 'none';
                condCarEl.style.display = 'none';
                condWindEl.style.display = '';
                condTrainEl.style.display = '';
                condWindEl.className = 'cond-pill ok';
                condWindEl.textContent = `${st.code} ${st.name} ✓`;
                const ready = !ev.hasTrain || ev.trainInFrame;
                condTrainEl.className = `cond-pill ${ready ? 'gold' : 'wait'}`;
                condTrainEl.textContent = ready ? '★ 最佳构图! 按快门集章 ★' : '等待江之电入画…';
                vfReticleEl.classList.toggle('locked', ready);
                vfHintEl.classList.toggle('hot', ready);
                vfHintEl.textContent = st.missionHint;
            }
        }
        renderer.render(scene, camera);
    }
    animate();
}
void boot();
