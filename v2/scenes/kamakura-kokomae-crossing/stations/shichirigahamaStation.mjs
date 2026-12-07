import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, } from '../shaders/animeShaders.mjs';
import { createStationSignTexture, createShopBannerTexture, } from '../utils/animeTextures.mjs';
/**
 * EN09 七里滨海岸 (Shichirigahama Coast, 5.6 km)
 */
export function createShichirigahamaStation() {
    const group = new THREE.Group();
    group.name = 'station_en09_shichirigahama';
    const concreteMat = createAnimeToonMaterial({ color: 0xdce1e6, gradient: TOON_GRADIENT_3 });
    const woodDeckMat = createAnimeToonMaterial({ color: 0xc99666, gradient: TOON_GRADIENT_3 });
    const whiteMat = createAnimeToonMaterial({ color: 0xf7fbff, gradient: TOON_GRADIENT_3 });
    const greenMat = createAnimeToonMaterial({ color: 0x1e6b45, gradient: TOON_GRADIENT_3 });
    const palmTrunkMat = createAnimeToonMaterial({ color: 0x8c6849, gradient: TOON_GRADIENT_3 });
    const palmLeafMat = createAnimeToonMaterial({ color: 0x3ba858, gradient: TOON_GRADIENT_3 });
    // Positioned at World X = -900m (exact 1:1 official 900m east of EN08!)
    group.position.set(-900, 0, 0);
    // 1. Iconic Shichirigahama Sea-View Wooden Promenade Deck & Coastal Railings (64m section)
    const promenade = new THREE.Mesh(new THREE.BoxGeometry(64, 0.24, 4.2), woodDeckMat);
    promenade.position.set(0, 0.06, -15.4);
    promenade.receiveShadow = true;
    group.add(promenade);
    const railBeam = new THREE.Mesh(new THREE.BoxGeometry(64, 0.12, 0.08), whiteMat);
    railBeam.position.set(0, 0.98, -17.3);
    addInkOutline(railBeam, 0.014);
    group.add(railBeam);
    for (let x = -30; x <= 30; x += 3.2) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.0, 8), whiteMat);
        post.position.set(x, 0.52, -17.3);
        group.add(post);
    }
    // Colorful anime surfboards planted in the golden Shichirigahama sand!
    const boardColors = [0xff6b57, 0x35d6e6, 0xffd045, 0x52c482, 0xff7fa8];
    for (let i = 0; i < 9; i++) {
        const bx = -22 + i * 6.8;
        const bz = -22.5 - (i % 3) * 2.2;
        const board = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.6, 5, 10), createAnimeToonMaterial({
            color: boardColors[i % boardColors.length] ?? 0xff6b57,
            gradient: TOON_GRADIENT_3,
        }));
        board.scale.set(0.25, 1, 1);
        board.position.set(bx, -3.35, bz);
        board.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.18;
        board.rotation.y = i * 0.5;
        addInkOutline(board, 0.015);
        group.add(board);
    }
    // 3. EN09 Shichirigahama Station Platform Shelter & Official Signboard
    const platform = new THREE.Mesh(new THREE.BoxGeometry(28, 0.92, 3.6), concreteMat);
    platform.position.set(-10, 0.46, 3.2);
    platform.receiveShadow = true;
    addInkOutline(platform, 0.02);
    group.add(platform);
    const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(16, 0.18, 3.2), greenMat);
    shelterRoof.position.set(-10, 3.4, 3.2);
    shelterRoof.castShadow = true;
    addInkOutline(shelterRoof, 0.02);
    group.add(shelterRoof);
    for (const sx of [-16.5, -10, -3.5]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.5, 8), whiteMat);
        col.position.set(sx, 2.15, 3.2);
        group.add(col);
    }
    const signTex = createStationSignTexture('七里ヶ浜', 'Shichirigahama', 'EN09', '稲村ヶ崎', '鎌倉高校前');
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.25, 0.09), createAnimeToonMaterial({ map: signTex, gradient: TOON_GRADIENT_3 }));
    signBoard.position.set(-6.5, 2.35, 1.8);
    addInkOutline(signBoard, 0.015);
    group.add(signBoard);
    // 4. Shichirigahama Coastal Surf Cafe ("PACIFIC SHONAN") & Coastal Palms
    const cafe = new THREE.Group();
    cafe.position.set(-22, 0, 7.5);
    const cafeBody = new THREE.Mesh(new THREE.BoxGeometry(11, 4.4, 6.2), createAnimeToonMaterial({ color: 0xfff8eb, gradient: TOON_GRADIENT_3 }));
    cafeBody.position.y = 2.2;
    cafeBody.castShadow = true;
    addInkOutline(cafeBody, 0.028);
    cafe.add(cafeBody);
    const cafeAwning = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.22, 2.2), createAnimeToonMaterial({ color: 0x1a86e8, gradient: TOON_GRADIENT_3 }));
    cafeAwning.position.set(0, 3.2, -3.8);
    cafeAwning.rotation.x = 0.25;
    addInkOutline(cafeAwning, 0.018);
    cafe.add(cafeAwning);
    const cafeSign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.2), new THREE.MeshBasicMaterial({
        map: createShopBannerTexture('七里ヶ浜 CAFE', 'SHONAN SURF DECK', '#1368b8', '#fffef5'),
    }));
    cafeSign.position.set(0, 4.0, -3.15);
    cafeSign.rotation.y = Math.PI;
    cafe.add(cafeSign);
    group.add(cafe);
    const palmSpots = [
        [-26, -14.2],
        [-15, 6.5],
        [14, 5.5],
        [32, -14.2],
    ];
    for (const [px, pz] of palmSpots) {
        const palm = new THREE.Group();
        palm.position.set(px, 0, pz);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 5.8, 8), palmTrunkMat);
        trunk.position.y = 2.9;
        trunk.rotation.z = px > 0 ? -0.08 : 0.08;
        trunk.castShadow = true;
        addInkOutline(trunk, 0.016);
        palm.add(trunk);
        for (let f = 0; f < 6; f++) {
            const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.8, 5), palmLeafMat);
            frond.position.set(0, 5.75, 0);
            frond.rotation.y = (f / 6) * Math.PI * 2;
            frond.rotation.z = 1.15;
            frond.scale.set(1, 1, 0.3);
            palm.add(frond);
        }
        group.add(palm);
    }
    for (let cx = -60; cx <= 60; cx += 24) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 6.2, 8), createAnimeToonMaterial({ color: 0x3b4a61, gradient: TOON_GRADIENT_3 }));
        pole.position.set(cx, 3.1, 1.9);
        group.add(pole);
    }
    return {
        id: 'en09_shichirigahama',
        code: 'EN09',
        name: '七里滨海岸',
        jpName: '七里ヶ浜',
        mileage: '5.6 km',
        worldX: -900,
        isContinuousCoastal: true,
        sightline: '265°–298° WNW（海堤→江之岛+富士山）',
        missionHint: '定格江之电、七里滨海浪与远处江之岛/富士山同框！',
        group,
        showOcean: true,
        showEnoshima: false,
        showFuji: true,
        walkBounds: { minX: -930, maxX: -870, minZ: -16.8, maxZ: -13.8, baseY: 0.18 },
        trainSystem: null,
        update() { },
        triggerTrain() { },
    };
}
