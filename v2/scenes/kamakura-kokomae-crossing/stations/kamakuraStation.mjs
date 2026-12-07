import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, TOON_GRADIENT_4, } from '../shaders/animeShaders.mjs';
import { createStationSignTexture, createShopBannerTexture, createKawaraRoofTexture, } from '../utils/animeTextures.mjs';
import { createEnodenTrainSystem } from '../assets/enodenTrain.mjs';
/**
 * EN15 镰仓站始发终端 (Kamakura Terminal Station, 10.0 km)
 */
export function createKamakuraStation() {
    const group = new THREE.Group();
    group.name = 'station_en15_kamakura';
    const concreteMat = createAnimeToonMaterial({ color: 0xdadfe6, gradient: TOON_GRADIENT_3 });
    const woodMat = createAnimeToonMaterial({ color: 0x6e4f38, gradient: TOON_GRADIENT_3 });
    const redToriiMat = createAnimeToonMaterial({ color: 0xd9342b, gradient: TOON_GRADIENT_3 });
    const yellowMat = createAnimeToonMaterial({ color: 0xf7c934, gradient: TOON_GRADIENT_3 });
    const steelMat = createAnimeToonMaterial({ color: 0x99a6b5, gradient: TOON_GRADIENT_3 });
    const foliageMat = createAnimeToonMaterial({ color: 0x2f8c4a, gradient: TOON_GRADIENT_3 });
    // 1. Station ground plaza & ballast track bed
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 80), createAnimeToonMaterial({ color: 0x6b7685, gradient: TOON_GRADIENT_4 }));
    ground.rotation.x = -Math.PI * 0.5;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    group.add(ground);
    const ballast = new THREE.Mesh(new THREE.BoxGeometry(120, 0.14, 3.2), createAnimeToonMaterial({ color: 0x8a8780, gradient: TOON_GRADIENT_4 }));
    ballast.position.set(15, 0.0, 0);
    group.add(ballast);
    for (const rz of [-0.5335, 0.5335]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(120, 0.1, 0.075), steelMat);
        rail.position.set(15, 0.09, rz);
        group.add(rail);
    }
    // Terminal buffer stop (車止め)
    const buffer = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.1, 2.2), yellowMat);
    buffer.position.set(-14.5, 0.55, 0);
    addInkOutline(buffer, 0.018);
    group.add(buffer);
    // 2. U-shaped Kamakura Bay Platform + Vintage Green Timber Canopy
    const platLeft = new THREE.Mesh(new THREE.BoxGeometry(46, 0.95, 5.2), concreteMat);
    platLeft.position.set(8, 0.47, 4.4);
    platLeft.receiveShadow = true;
    addInkOutline(platLeft, 0.022);
    group.add(platLeft);
    const platEnd = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.95, 14.5), concreteMat);
    platEnd.position.set(-18.5, 0.47, 2.2);
    platEnd.receiveShadow = true;
    addInkOutline(platEnd, 0.022);
    group.add(platEnd);
    const tactile = new THREE.Mesh(new THREE.BoxGeometry(45, 0.025, 0.3), yellowMat);
    tactile.position.set(8, 0.96, 2.15);
    group.add(tactile);
    const roofMat = createAnimeToonMaterial({
        map: createKawaraRoofTexture('#1d5e3d', '#2f8258'),
        gradient: TOON_GRADIENT_3,
    });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(42, 0.24, 6.2), roofMat);
    canopy.position.set(6, 4.25, 4.2);
    canopy.rotation.x = -0.14;
    canopy.castShadow = true;
    addInkOutline(canopy, 0.024);
    group.add(canopy);
    for (let px = -12; px <= 24; px += 7.2) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.4, 8), woodMat);
        col.position.set(px, 2.6, 4.4);
        addInkOutline(col, 0.014);
        group.add(col);
    }
    const signTex = createStationSignTexture('鎌倉', 'Kamakura', 'EN15', '始発 Terminal', '和田塚');
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.4, 0.1), createAnimeToonMaterial({ map: signTex, gradient: TOON_GRADIENT_3 }));
    signBoard.position.set(-1.5, 3.25, 2.5);
    addInkOutline(signBoard, 0.015);
    group.add(signBoard);
    for (const bx of [-6, 5, 16]) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.65), woodMat);
        bench.position.set(bx, 1.18, 5.8);
        addInkOutline(bench, 0.014);
        group.add(bench);
    }
    // 3. Kamakura Ancient Capital Atmosphere: Red Komachi-dori Torii Gate & Cedar Hills
    const torii = new THREE.Group();
    torii.position.set(14, 0, -9.5);
    for (const tx of [-2.2, 2.2]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 5.4, 10), redToriiMat);
        p.position.set(tx, 2.7, 0);
        addInkOutline(p, 0.018);
        torii.add(p);
    }
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.42, 0.46), redToriiMat);
    topBar.position.set(0, 5.5, 0);
    addInkOutline(topBar, 0.02);
    torii.add(topBar);
    const subBar = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 0.3), redToriiMat);
    subBar.position.set(0, 4.5, 0);
    torii.add(subBar);
    group.add(torii);
    const hillTrees = [
        [-12, -16, 8],
        [4, -18, 10],
        [26, -15, 9],
        [36, 12, 8],
    ];
    for (const [hx, hz, r] of hillTrees) {
        const tree = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), foliageMat);
        tree.position.set(hx, r * 0.55, hz);
        addInkOutline(tree, 0.04);
        group.add(tree);
    }
    const gateBanner = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 0.14), createAnimeToonMaterial({
        map: createShopBannerTexture('江ノ電 鎌倉駅', 'ENODEN KAMAKURA', '#1e6b45', '#fffef5'),
        gradient: TOON_GRADIENT_3,
    }));
    gateBanner.position.set(-14.5, 3.6, 4.4);
    gateBanner.rotation.y = Math.PI * 0.5;
    addInkOutline(gateBanner, 0.016);
    group.add(gateBanner);
    // 4. Enoden 300-Series parked/departing gracefully from Kamakura Terminal!
    const trainSystem = createEnodenTrainSystem();
    trainSystem.state.x = 2.0;
    trainSystem.state.speed = 6.5;
    group.add(trainSystem.group);
    return {
        id: 'en15_kamakura',
        code: 'EN15',
        name: '镰仓站始发',
        jpName: '鎌倉',
        mileage: '10.0 km',
        sightline: '245° WSW（古都港湾站台顺轨望向湘南）',
        missionHint: '定格江之电 305-355 从古都镰仓复古站台启程的瞬间！',
        group,
        showOcean: false,
        showEnoshima: false,
        showFuji: false,
        defaultCamera: {
            pos: new THREE.Vector3(-15.5, 2.55, 4.2),
            target: new THREE.Vector3(14.0, 2.2, -1.2),
            fov: 42,
        },
        walkBounds: { minX: -16, maxX: 24, minZ: 2.5, maxZ: 6.2, baseY: 0.96 },
        trainSystem,
        update(dt, elapsed) {
            trainSystem.update(dt, elapsed);
        },
        triggerTrain() {
            trainSystem.triggerPass();
        },
    };
}
