import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, TOON_GRADIENT_4, } from '../shaders/animeShaders.mjs';
import { createStationSignTexture, createShopBannerTexture, createKawaraRoofTexture, } from '../utils/animeTextures.mjs';
/**
 * Cute stylized anime Island Cat (江之岛岛猫 — safe homage Easter egg!)
 */
function buildIslandCat(furHex = 0xf5b35c) {
    const cat = new THREE.Group();
    const furMat = createAnimeToonMaterial({ color: furHex, gradient: TOON_GRADIENT_3 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), furMat);
    body.scale.set(1.25, 0.85, 0.9);
    body.position.y = 0.16;
    addInkOutline(body, 0.01);
    cat.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), furMat);
    head.position.set(0.16, 0.28, 0);
    addInkOutline(head, 0.009);
    cat.add(head);
    for (const ez of [-0.07, 0.07]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.09, 4), furMat);
        ear.position.set(0.17, 0.4, ez);
        cat.add(ear);
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.28, 6), furMat);
    tail.position.set(-0.22, 0.28, 0);
    tail.rotation.z = 0.65;
    cat.add(tail);
    return cat;
}
/**
 * EN06 江之岛站 → 真实 389 m 江之岛弁天跨海步行桥 → 青铜鸟居 → 仲见世通 → 海烛灯塔 (3.3 km)
 */
export function createEnoshimaStation() {
    const group = new THREE.Group();
    group.name = 'station_en06_enoshima';
    // Connects seaward directly from Route 134 (World Z = -14) at World X = +1400m!
    group.position.set(1400, 0, -14);
    const bridgeDeckMat = createAnimeToonMaterial({ color: 0xe6eaef, gradient: TOON_GRADIENT_3 });
    const railBlueMat = createAnimeToonMaterial({ color: 0x2498c9, gradient: TOON_GRADIENT_3 });
    const whiteMat = createAnimeToonMaterial({ color: 0xf8fcff, gradient: TOON_GRADIENT_3 });
    const bronzeMat = createAnimeToonMaterial({ color: 0x3b6e66, gradient: TOON_GRADIENT_3 });
    const redLanternMat = createAnimeToonMaterial({
        color: 0xe63939,
        emissive: 0xff5a36,
        emissiveIntensity: 0.35,
        gradient: TOON_GRADIENT_3,
    });
    const sandMat = createAnimeToonMaterial({ color: 0xf2d9ab, gradient: TOON_GRADIENT_4 });
    const foliageMat = createAnimeToonMaterial({ color: 0x339452, gradient: TOON_GRADIENT_3 });
    const cliffMat = createAnimeToonMaterial({ color: 0x6c7d8f, gradient: TOON_GRADIENT_3 });
    const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });
    // 1. TRUE 1:1 389-Meter Enoshima Benten Pedestrian Bridge (local Z = 0 to Z = -389m!)
    const bridgeLen = 389;
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.5, bridgeLen), bridgeDeckMat);
    bridgeDeck.position.set(0, 0.0, -bridgeLen * 0.5);
    bridgeDeck.receiveShadow = true;
    addInkOutline(bridgeDeck, 0.03);
    group.add(bridgeDeck);
    const dummy = new THREE.Object3D();
    const pierCount = 24;
    const piers = new THREE.InstancedMesh(new THREE.BoxGeometry(6.0, 5.2, 1.6), cliffMat, pierCount);
    for (let i = 0; i < pierCount; i++) {
        dummy.position.set(0, -2.6, -12 - i * 16);
        dummy.updateMatrix();
        piers.setMatrixAt(i, dummy.matrix);
    }
    piers.instanceMatrix.needsUpdate = true;
    group.add(piers);
    for (const side of [-1, 1]) {
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, bridgeLen), railBlueMat);
        topRail.position.set(side * 3.45, 1.05, -bridgeLen * 0.5);
        group.add(topRail);
    }
    const postZs = [];
    for (let z = -3; z >= -387; z -= 6)
        postZs.push(z);
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 1.05, 0.12), whiteMat, postZs.length * 2);
    let pIdx = 0;
    for (const z of postZs) {
        for (const side of [-1, 1]) {
            dummy.position.set(side * 3.45, 0.52, z);
            dummy.updateMatrix();
            posts.setMatrixAt(pIdx++, dummy.matrix);
        }
    }
    posts.instanceMatrix.needsUpdate = true;
    group.add(posts);
    const lampZs = [];
    for (let z = -10; z >= -382; z -= 22)
        lampZs.push(z);
    const lampPoles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.08, 3.8, 8), whiteMat, lampZs.length * 2);
    const lampGlobes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 10, 8), lampGlowMat, lampZs.length * 2);
    let lIdx = 0;
    for (const z of lampZs) {
        for (const side of [-1, 1]) {
            dummy.position.set(side * 3.3, 1.9, z);
            dummy.updateMatrix();
            lampPoles.setMatrixAt(lIdx, dummy.matrix);
            dummy.position.set(side * 3.3, 3.92, z);
            dummy.updateMatrix();
            lampGlobes.setMatrixAt(lIdx, dummy.matrix);
            lIdx++;
        }
    }
    lampPoles.instanceMatrix.needsUpdate = true;
    lampGlobes.instanceMatrix.needsUpdate = true;
    group.add(lampPoles, lampGlobes);
    const sandbar = new THREE.Mesh(new THREE.CylinderGeometry(28, 36, 1.2, 16), sandMat);
    sandbar.scale.set(1.2, 1.0, 4.8);
    sandbar.position.set(34, -4.3, -185);
    group.add(sandbar);
    const signTex = createStationSignTexture('江ノ島', 'Enoshima', 'EN06', '腰越', '湘南海岸公園');
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 0.09), createAnimeToonMaterial({ map: signTex, gradient: TOON_GRADIENT_3 }));
    signBoard.position.set(-4.6, 2.3, -6.0);
    signBoard.rotation.y = 0.22;
    addInkOutline(signBoard, 0.014);
    group.add(signBoard);
    // 2. Enoshima Island Landing Plaza, Bronze Torii Gate & Nakamise-dori Steps
    const islandZ = -389;
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(46, 5.4, 38), cliffMat);
    plaza.position.set(0, -2.5, islandZ - 16);
    plaza.receiveShadow = true;
    group.add(plaza);
    const torii = new THREE.Group();
    torii.position.set(0, 0.2, islandZ - 4);
    for (const tx of [-2.6, 2.6]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 6.0, 12), bronzeMat);
        pillar.position.set(tx, 3.0, 0);
        pillar.castShadow = true;
        addInkOutline(pillar, 0.02);
        torii.add(pillar);
    }
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.48, 0.58), bronzeMat);
    kasagi.position.set(0, 6.1, 0);
    addInkOutline(kasagi, 0.022);
    torii.add(kasagi);
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.34, 0.36), bronzeMat);
    nuki.position.set(0, 5.05, 0);
    addInkOutline(nuki, 0.018);
    torii.add(nuki);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.55, 0.14), createAnimeToonMaterial({
        map: createShopBannerTexture('江島', '神社', '#244a44', '#f7d972'),
        gradient: TOON_GRADIENT_3,
    }));
    plaque.position.set(0, 5.55, 0.18);
    torii.add(plaque);
    group.add(torii);
    const roofTex = createKawaraRoofTexture('#344c6e', '#4f709c');
    const roofMat = createAnimeToonMaterial({ map: roofTex, gradient: TOON_GRADIENT_3 });
    const shopWallMat = createAnimeToonMaterial({ color: 0xf7efe0, gradient: TOON_GRADIENT_3 });
    for (let i = 0; i < 4; i++) {
        const sz = islandZ - 11 - i * 6.8;
        const sy = 0.2 + i * 1.15;
        const step = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.25, 6.8), bridgeDeckMat);
        step.position.set(0, sy - 0.5, sz);
        group.add(step);
        for (const side of [-1, 1]) {
            const shop = new THREE.Mesh(new THREE.BoxGeometry(5.4, 4.4, 5.6), shopWallMat);
            shop.position.set(side * 6.9, sy + 2.2, sz);
            addInkOutline(shop, 0.024);
            group.add(shop);
            const sRoof = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.24, 6.0), roofMat);
            sRoof.position.set(side * 6.9, sy + 4.55, sz);
            group.add(sRoof);
            const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), redLanternMat);
            lantern.scale.set(0.85, 1.35, 0.85);
            lantern.position.set(side * 4.0, sy + 2.95, sz + 1.8);
            group.add(lantern);
        }
    }
    const senbeiSign = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.15, 0.1), createAnimeToonMaterial({
        map: createShopBannerTexture('たこせんべい', '江の島名物', '#c93434', '#fffef5'),
        gradient: TOON_GRADIENT_3,
    }));
    senbeiSign.position.set(4.3, 3.8, islandZ - 8.2);
    addInkOutline(senbeiSign, 0.014);
    group.add(senbeiSign);
    // 3. Grand Organic Rounded Enoshima Island Hills & Towering Sea Candle Lighthouse!
    const hillMain = new THREE.Mesh(new THREE.IcosahedronGeometry(56, 2), foliageMat);
    hillMain.position.set(0, 16, islandZ - 85);
    hillMain.scale.set(1.75, 0.72, 1.15);
    addInkOutline(hillMain, 0.16, 0x1d4238);
    group.add(hillMain);
    const hillLeft = new THREE.Mesh(new THREE.IcosahedronGeometry(40, 2), foliageMat);
    hillLeft.position.set(-48, 10, islandZ - 68);
    hillLeft.scale.set(1.3, 0.75, 1.0);
    group.add(hillLeft);
    const hillRight = new THREE.Mesh(new THREE.IcosahedronGeometry(42, 2), foliageMat);
    hillRight.position.set(48, 11, islandZ - 70);
    hillRight.scale.set(1.3, 0.75, 1.0);
    group.add(hillRight);
    const candle = new THREE.Group();
    candle.position.set(0, 50, islandZ - 80);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 4.2, 34, 12), whiteMat);
    tower.position.y = 17;
    addInkOutline(tower, 0.1);
    candle.add(tower);
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 5.0, 5.2, 14), whiteMat);
    deck.position.y = 30;
    addInkOutline(deck, 0.12);
    candle.add(deck);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.5, 9.5, 8), whiteMat);
    spire.position.y = 37;
    candle.add(spire);
    group.add(candle);
    // 4. Cute Sleeping/Sitting Anime Island Cats
    const cat1 = buildIslandCat(0xf5b35c);
    cat1.position.set(-2.5, 0.26, -12.0);
    cat1.rotation.y = 0.6;
    group.add(cat1);
    const cat2 = buildIslandCat(0xfffcf5);
    cat2.position.set(2.5, 0.26, -195.0);
    cat2.rotation.y = -2.1;
    group.add(cat2);
    const cat3 = buildIslandCat(0x3a4254);
    cat3.position.set(-2.2, 0.26, islandZ - 1.5);
    cat3.rotation.y = 0.9;
    group.add(cat3);
    // 5. Circling Anime Black Kites / Sea Eagles (鸢鸟)
    const kites = [];
    const kiteMat = createAnimeToonMaterial({ color: 0x4d372b, gradient: TOON_GRADIENT_3 });
    for (let i = 0; i < 5; i++) {
        const kite = new THREE.Group();
        const lw = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.4), kiteMat);
        lw.position.x = -0.65;
        const rw = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.4), kiteMat);
        rw.position.x = 0.65;
        kite.add(lw, rw);
        group.add(kite);
        kites.push({
            kite,
            lw,
            rw,
            r: 22 + i * 10,
            centerZ: i < 2 ? -120 : islandZ - 18,
            y: 16 + i * 3.2,
            speed: 0.32 + i * 0.05,
            phase: i * 1.4,
        });
    }
    return {
        id: 'en06_enoshima',
        code: 'EN06',
        name: '江之岛弁天桥',
        jpName: '江ノ島',
        mileage: '3.3 km',
        worldX: 1380,
        isContinuousCoastal: true,
        sightline: '195°–215° SSW（真实 389m 跨海桥→青铜鸟居+海烛灯塔）',
        missionHint: '漫步 389m 弁天跨海桥，定格青铜鸟居、海烛灯塔、盘旋鸢鸟与岛猫！',
        group,
        showOcean: true,
        showEnoshima: false,
        showFuji: true,
        walkBounds: { minX: 1397.2, maxX: 1402.8, minZ: -402.0, maxZ: -16.0, baseY: 0.26 },
        trainSystem: null,
        update(_dt, elapsed) {
            kites.forEach((k) => {
                const a = elapsed * k.speed + k.phase;
                k.kite.position.set(Math.cos(a) * k.r, k.y + Math.sin(elapsed * 1.5 + k.phase) * 0.8, k.centerZ + Math.sin(a) * (k.r * 0.8));
                k.kite.rotation.y = -a;
                const flap = Math.sin(elapsed * 4.5 + k.phase) * 0.24;
                k.lw.rotation.z = flap;
                k.rw.rotation.z = -flap;
            });
        },
        triggerTrain() { },
    };
}
