import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, TOON_GRADIENT_4, } from '../shaders/animeShaders.mjs';
import { createStationSignTexture, createShopBannerTexture, } from '../utils/animeTextures.mjs';
import { createEnodenTrainSystem } from '../assets/enodenTrain.mjs';
/**
 * EN01 藤泽站高架终点站 (Fujisawa Elevated Urban Terminal, 0.0 km)
 */
export function createFujisawaStation() {
    const group = new THREE.Group();
    group.name = 'station_en01_fujisawa';
    const concreteMat = createAnimeToonMaterial({ color: 0xe3e8ef, gradient: TOON_GRADIENT_3 });
    const wallMat = createAnimeToonMaterial({ color: 0xf4f7fa, gradient: TOON_GRADIENT_3 });
    const steelMat = createAnimeToonMaterial({ color: 0x455873, gradient: TOON_GRADIENT_3 });
    const railMat = createAnimeToonMaterial({ color: 0x9aa6b5, gradient: TOON_GRADIENT_3 });
    const yellowMat = createAnimeToonMaterial({ color: 0xf7c934, gradient: TOON_GRADIENT_3 });
    const glassMat = createAnimeToonMaterial({
        color: 0x7bc2f5,
        emissive: 0x3b86cc,
        emissiveIntensity: 0.3,
        transparent: true,
        opacity: 0.65,
        gradient: TOON_GRADIENT_3,
    });
    // 1. Elevated terminal floor slab & tracks
    const floor = new THREE.Mesh(new THREE.BoxGeometry(90, 1.0, 26), createAnimeToonMaterial({ color: 0x626e7d, gradient: TOON_GRADIENT_4 }));
    floor.position.set(10, -0.5, 0);
    floor.receiveShadow = true;
    group.add(floor);
    for (const rz of [-0.5335, 0.5335]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(110, 0.1, 0.075), railMat);
        rail.position.set(16, 0.08, rz);
        group.add(rail);
    }
    // Dual bay platforms
    for (const pz of [-4.2, 4.2]) {
        const plat = new THREE.Mesh(new THREE.BoxGeometry(44, 0.96, 5.2), concreteMat);
        plat.position.set(2, 0.48, pz);
        plat.receiveShadow = true;
        addInkOutline(plat, 0.022);
        group.add(plat);
        const tactile = new THREE.Mesh(new THREE.BoxGeometry(43, 0.025, 0.3), yellowMat);
        tactile.position.set(2, 0.97, pz > 0 ? 1.95 : -1.95);
        group.add(tactile);
    }
    const concourse = new THREE.Mesh(new THREE.BoxGeometry(10, 0.96, 15.0), concreteMat);
    concourse.position.set(-22, 0.48, 0);
    concourse.receiveShadow = true;
    group.add(concourse);
    const buffer = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 2.2), yellowMat);
    buffer.position.set(-16.5, 0.55, 0);
    addInkOutline(buffer, 0.018);
    group.add(buffer);
    // 2. High Modern Arched Terminal Hall Roof Trusses & Skylight Windows
    for (let ax = -22; ax <= 22; ax += 8.8) {
        const archLeft = new THREE.Mesh(new THREE.BoxGeometry(0.42, 7.6, 0.42), steelMat);
        archLeft.position.set(ax, 3.8, -6.8);
        addInkOutline(archLeft, 0.016);
        group.add(archLeft);
        const archRight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 7.6, 0.42), steelMat);
        archRight.position.set(ax, 3.8, 6.8);
        addInkOutline(archRight, 0.016);
        group.add(archRight);
        const truss = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.45, 14.2), steelMat);
        truss.position.set(ax, 7.6, 0);
        addInkOutline(truss, 0.016);
        group.add(truss);
    }
    for (const wz of [-7.0, 7.0]) {
        const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(46, 5.2, 0.14), glassMat);
        sideGlass.position.set(0, 4.6, wz);
        group.add(sideGlass);
    }
    const roofLeft = new THREE.Mesh(new THREE.BoxGeometry(46, 0.22, 5.2), wallMat);
    roofLeft.position.set(0, 7.9, -4.4);
    group.add(roofLeft);
    const roofRight = new THREE.Mesh(new THREE.BoxGeometry(46, 0.22, 5.2), wallMat);
    roofRight.position.set(0, 7.9, 4.4);
    group.add(roofRight);
    const signTex = createStationSignTexture('藤沢', 'Fujisawa', 'EN01', '石上', '終点 Terminal');
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.4, 0.1), createAnimeToonMaterial({ map: signTex, gradient: TOON_GRADIENT_3 }));
    signBoard.position.set(-2.0, 3.4, 2.4);
    addInkOutline(signBoard, 0.015);
    group.add(signBoard);
    const archBanner = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.25, 0.14), createAnimeToonMaterial({
        map: createShopBannerTexture('江ノ電 藤沢駅 · 10.0km', 'FUJISAWA TERMINAL EN01', '#1e6b45', '#fffef5'),
        gradient: TOON_GRADIENT_3,
    }));
    archBanner.position.set(21.4, 6.4, 0);
    archBanner.rotation.y = -Math.PI * 0.5;
    addInkOutline(archBanner, 0.018);
    group.add(archBanner);
    // 3. Modern Fujisawa City Skyline outside the sunlit east portal (+X > 36)
    const cityColors = [0xeaf1f8, 0xf6f0e4, 0xdce8f5, 0xf2e9dc];
    const buildingSpecs = [
        [42, -16, 12, 22, 10],
        [54, -8, 14, 28, 12],
        [48, 16, 13, 24, 11],
        [62, 8, 16, 32, 14],
        [58, -22, 12, 18, 10],
    ];
    buildingSpecs.forEach(([bx, bz, bw, bh, bd], idx) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), createAnimeToonMaterial({
            color: cityColors[idx % cityColors.length] ?? 0xeaf1f8,
            gradient: TOON_GRADIENT_3,
        }));
        b.position.set(bx, bh * 0.5 - 6, bz);
        addInkOutline(b, 0.05);
        group.add(b);
    });
    // 4. Enoden 300-Series gliding into Fujisawa Elevated Terminal!
    const trainSystem = createEnodenTrainSystem();
    trainSystem.state.x = 8.0;
    trainSystem.state.speed = 6.2;
    group.add(trainSystem.group);
    return {
        id: 'en01_fujisawa',
        code: 'EN01',
        name: '藤泽高架终点',
        jpName: '藤沢',
        mileage: '0.0 km',
        sightline: '115° ESE（高架大厅迎接江之电进站）',
        missionHint: '定格复古江之电驶入现代高架站厅，完成 10km 圣地巡礼闭环！',
        group,
        showOcean: false,
        showEnoshima: false,
        showFuji: false,
        defaultCamera: {
            pos: new THREE.Vector3(-18.5, 2.65, 3.8),
            target: new THREE.Vector3(16.0, 2.4, -0.5),
            fov: 44,
        },
        walkBounds: { minX: -20, maxX: 20, minZ: 2.2, maxZ: 6.0, baseY: 0.97 },
        trainSystem,
        update(dt, elapsed) {
            trainSystem.update(dt, elapsed);
        },
        triggerTrain() {
            trainSystem.triggerPass();
        },
    };
}
