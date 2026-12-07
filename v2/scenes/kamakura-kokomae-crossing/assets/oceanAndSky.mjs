import * as THREE from 'three/webgpu';
import { createAnimeSkyMaterial, createAnimeOceanMaterial, createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, } from '../shaders/animeShaders.mjs';
/**
 * Builds distant Enoshima Island (江之岛) with the iconic Sea Candle Lighthouse
 * positioned cleanly in the right-front coastal vista (+X, -Z).
 */
function buildEnoshimaIsland() {
    const island = new THREE.Group();
    island.name = 'enoshima_island';
    // Aerial-perspective shifted anime coastal greens & cliff blues
    const foliageMat = createAnimeToonMaterial({
        color: 0x3f8885,
        emissive: 0x2a6994,
        emissiveIntensity: 0.28,
        gradient: TOON_GRADIENT_3,
    });
    const cliffMat = createAnimeToonMaterial({
        color: 0x5d7a94,
        emissive: 0x2f5a87,
        emissiveIntensity: 0.24,
        gradient: TOON_GRADIENT_3,
    });
    const townMat = createAnimeToonMaterial({
        color: 0xd9e8f5,
        emissive: 0x5c8ab5,
        emissiveIntensity: 0.25,
        gradient: TOON_GRADIENT_3,
    });
    const lighthouseMat = createAnimeToonMaterial({
        color: 0xf7fbff,
        emissive: 0x8cc0eb,
        emissiveIntensity: 0.2,
        gradient: TOON_GRADIENT_3,
    });
    // Main layered island silhouette hills
    const mainHill = new THREE.Mesh(new THREE.ConeGeometry(44, 24, 9), foliageMat);
    mainHill.position.set(0, 10, 0);
    mainHill.scale.set(1.55, 1.0, 0.95);
    island.add(mainHill);
    const westRidge = new THREE.Mesh(new THREE.ConeGeometry(34, 19, 8), foliageMat);
    westRidge.position.set(-28, 7.5, 6);
    westRidge.scale.set(1.3, 1.0, 0.9);
    island.add(westRidge);
    const eastHeadland = new THREE.Mesh(new THREE.ConeGeometry(28, 15, 7), cliffMat);
    eastHeadland.position.set(34, 5.5, -5);
    eastHeadland.scale.set(1.25, 0.95, 0.85);
    island.add(eastHeadland);
    // Coastal cliff base
    const baseCliff = new THREE.Mesh(new THREE.CylinderGeometry(58, 66, 5.5, 12), cliffMat);
    baseCliff.position.set(0, 1.5, 0);
    baseCliff.scale.set(1.25, 1.0, 0.72);
    island.add(baseCliff);
    // Subtle harbor town cluster at island foot
    for (let i = -2; i <= 2; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.8 + (i % 2) * 1.4, 4.0), townMat);
        b.position.set(18 + i * 6.5, 4.5, 18);
        island.add(b);
    }
    // Iconic Enoshima Sea Candle (江の島シーキャンドル) Observation Lighthouse Tower
    const candleGroup = new THREE.Group();
    candleGroup.position.set(-4, 20.5, 0);
    const towerCore = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.4, 16.0, 8), lighthouseMat);
    towerCore.position.y = 8.0;
    addInkOutline(towerCore, 0.25, 0x26486e);
    candleGroup.add(towerCore);
    const obsDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 2.6, 2.8, 10), lighthouseMat);
    obsDeck.position.y = 14.2;
    addInkOutline(obsDeck, 0.28, 0x26486e);
    candleGroup.add(obsDeck);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.85, 4.5, 6), lighthouseMat);
    spire.position.y = 17.8;
    candleGroup.add(spire);
    // Soft lighthouse beacon glint
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfff8cf }));
    beacon.position.y = 15.8;
    candleGroup.add(beacon);
    island.add(candleGroup);
    // Placed right-front (+X, -Z) so it frames cleanly on the right horizon from the iconic crossing view!
    island.position.set(155, -4.6, -265);
    island.rotation.y = -0.35;
    return island;
}
/**
 * Builds distant snow-capped Mount Fuji (富士山) at ~298° WNW across Sagami Bay,
 * visible on clear days from Shichirigahama (EN09) & Enoshima Observatory (EN06).
 */
function buildMountFuji() {
    const fuji = new THREE.Group();
    fuji.name = 'mount_fuji_horizon';
    // Aerial-perspective indigo-blue volcanic cone + crisp white snow cap
    const baseMat = createAnimeToonMaterial({
        color: 0x5c85b8,
        emissive: 0x4b7cb5,
        emissiveIntensity: 0.38,
        gradient: TOON_GRADIENT_3,
    });
    const snowMat = createAnimeToonMaterial({
        color: 0xf7fcff,
        emissive: 0xbadff7,
        emissiveIntensity: 0.35,
        gradient: TOON_GRADIENT_3,
    });
    // Wide graceful Fuji volcanic slope (truncated cone for flat summit crater)
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(11, 135, 68, 24), baseMat);
    cone.position.y = 32;
    fuji.add(cone);
    // Crisp anime snow cap crowning the upper third of Mount Fuji
    const snowCap = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 62, 28, 24), snowMat);
    snowCap.position.y = 53.5;
    fuji.add(snowCap);
    // Positioned WNW across Sagami Bay at true 1:1 grand horizon scale
    fuji.scale.setScalar(2.6);
    fuji.position.set(1750, -14.0, -1680);
    return fuji;
}
/**
 * Stylized animated anime seagulls gliding over the Shonan coastline.
 */
function buildSeagulls() {
    const flock = new THREE.Group();
    const wingMat = new THREE.MeshBasicMaterial({ color: 0xfffef8, side: THREE.DoubleSide });
    const birds = [];
    for (let i = 0; i < 7; i++) {
        const bird = new THREE.Group();
        const leftWing = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.16), wingMat);
        leftWing.position.x = -0.32;
        leftWing.rotation.x = -Math.PI * 0.5;
        const rightWing = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.16), wingMat);
        rightWing.position.x = 0.32;
        rightWing.rotation.x = -Math.PI * 0.5;
        bird.add(leftWing, rightWing);
        const orbitRadius = 18 + i * 9;
        const baseZ = -48 - i * 11;
        const baseY = 9 + (i % 3) * 4.5;
        const speed = 0.22 + (i % 4) * 0.05;
        const phase = i * 1.4;
        flock.add(bird);
        birds.push({ bird, leftWing, rightWing, orbitRadius, baseZ, baseY, speed, phase });
    }
    function update(elapsed) {
        for (const b of birds) {
            const a = elapsed * b.speed + b.phase;
            b.bird.position.set(Math.cos(a) * b.orbitRadius + 12, b.baseY + Math.sin(elapsed * 1.4 + b.phase) * 0.9, b.baseZ + Math.sin(a) * 14);
            b.bird.rotation.y = -a + Math.PI * 0.5;
            const flap = Math.sin(elapsed * 6.5 + b.phase * 2.0) * 0.42;
            b.leftWing.rotation.z = flap;
            b.rightWing.rotation.z = -flap;
        }
    }
    return { flock, update };
}
export function createOceanAndSkySystem() {
    const group = new THREE.Group();
    group.name = 'ocean_enoshima_and_sky';
    // 1. Anime Sky Dome (2600m radius, follows camera XZ so player never reaches edge over 2.3km!)
    const skyMat = createAnimeSkyMaterial();
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 24), skyMat);
    skyDome.name = 'anime_sky_dome';
    group.add(skyDome);
    // 2. Sparkling Shonan Ocean (4800m x 2400m covering full 1:1 2.3km coast + 389m Enoshima bridge!)
    const oceanMat = createAnimeOceanMaterial();
    const oceanGeo = new THREE.PlaneGeometry(4800, 2400, 96, 56);
    oceanGeo.rotateX(-Math.PI * 0.5);
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.position.set(250, -4.5, -1220);
    ocean.name = 'shonan_ocean';
    group.add(ocean);
    // 3. Distant Enoshima Island & Sea Candle Lighthouse + Distant Mount Fuji (298° WNW)
    const enoshima = buildEnoshimaIsland();
    group.add(enoshima);
    const mountFuji = buildMountFuji();
    group.add(mountFuji);
    // 4. Seagulls gliding along the Shonan breeze
    const seagulls = buildSeagulls();
    group.add(seagulls.flock);
    function update(elapsed, camX = 0) {
        skyMat.uniforms.uTime.value = elapsed;
        oceanMat.uniforms.uTime.value = elapsed;
        skyDome.position.x = camX;
        seagulls.update(elapsed);
    }
    return {
        group,
        skyDome,
        skyMat,
        oceanMat,
        ocean,
        enoshima,
        mountFuji,
        update,
    };
}
