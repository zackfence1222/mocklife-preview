import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, TOON_GRADIENT_4, } from '../shaders/animeShaders.mjs';
import { createRoute134AsphaltTexture, createShopBannerTexture, createRetainingWallTexture, createKawaraRoofTexture, createJapaneseWallTexture, } from '../utils/animeTextures.mjs';
/**
 * Stylized Japanese coastal fishing boat (腰越漁港の漁船) bobbing on Sagami Bay.
 */
function buildFishingBoat(stripeHex = 0x1a86e8) {
    const boat = new THREE.Group();
    const hullMat = createAnimeToonMaterial({ color: 0xfffef8, gradient: TOON_GRADIENT_3 });
    const stripeMat = createAnimeToonMaterial({ color: stripeHex, gradient: TOON_GRADIENT_3 });
    const cabinMat = createAnimeToonMaterial({ color: 0xe6f0fa, gradient: TOON_GRADIENT_3 });
    const glassMat = createAnimeToonMaterial({ color: 0x3b78b8, gradient: TOON_GRADIENT_3 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.9, 2.0), hullMat);
    hull.position.y = 0.25;
    addInkOutline(hull, 0.022);
    boat.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.08, 1.7, 4), hullMat);
    bow.rotation.z = -Math.PI * 0.5;
    bow.rotation.x = Math.PI * 0.25;
    bow.position.set(3.2, 0.35, 0);
    boat.add(bow);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.26, 0.18, 2.04), stripeMat);
    stripe.position.y = 0.54;
    boat.add(stripe);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.25, 1.38), cabinMat);
    cabin.position.set(-0.4, 1.22, 0);
    addInkOutline(cabin, 0.018);
    boat.add(cabin);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 1.15), glassMat);
    win.position.set(-0.4, 1.4, 0);
    boat.add(win);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.4, 6), createAnimeToonMaterial({ color: 0x3b485e, gradient: TOON_GRADIENT_3 }));
    mast.position.set(-0.3, 2.55, 0);
    boat.add(mast);
    return boat;
}
/**
 * Stylized Shonan Coastal Villa (海滨度假民居) for spaced hillside neighborhoods along the 2.3 km coast.
 */
function buildMiniVilla(wallHex = '#f7f1e3', roofHex = '#344c6e') {
    const g = new THREE.Group();
    const wallMat = createAnimeToonMaterial({
        map: createJapaneseWallTexture(wallHex, '#cfc7b8'),
        gradient: TOON_GRADIENT_3,
    });
    const roofMat = createAnimeToonMaterial({
        map: createKawaraRoofTexture(roofHex, '#52739e'),
        gradient: TOON_GRADIENT_3,
    });
    const glassMat = createAnimeToonMaterial({ color: 0x4b87c4, gradient: TOON_GRADIENT_3 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(8.2, 5.6, 6.4), wallMat);
    body.position.y = 2.8;
    addInkOutline(body, 0.03);
    g.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.4, 2.2, 4), roofMat);
    roof.rotation.y = Math.PI * 0.25;
    roof.position.y = 6.6;
    roof.scale.set(1.15, 1.0, 0.9);
    addInkOutline(roof, 0.025);
    g.add(roof);
    for (const wx of [-2.0, 2.0]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 0.12), glassMat);
        win.position.set(wx, 4.1, -3.22);
        g.add(win);
    }
    return g;
}
/**
 * 1:1 TRUE OFFICIAL MILEAGE Shonan Coastal Corridor (2,300 m span: X in [-1020m, +1480m])
 */
export function createCoastalCorridor() {
    const group = new THREE.Group();
    group.name = 'true_scale_2300m_shonan_corridor';
    const concreteMat = createAnimeToonMaterial({ color: 0xd9dde2, gradient: TOON_GRADIENT_3 });
    const steelMat = createAnimeToonMaterial({ color: 0x99a6b5, gradient: TOON_GRADIENT_3 });
    const darkSteelMat = createAnimeToonMaterial({ color: 0x364861, gradient: TOON_GRADIENT_3 });
    const woodMat = createAnimeToonMaterial({ color: 0x6e5440, gradient: TOON_GRADIENT_3 });
    const ballastMat = createAnimeToonMaterial({ color: 0x8a8780, gradient: TOON_GRADIENT_4 });
    const guardrailMat = createAnimeToonMaterial({ color: 0xf7fbff, gradient: TOON_GRADIENT_3 });
    const sandMat = createAnimeToonMaterial({ color: 0xf0d6a7, gradient: TOON_GRADIENT_4 });
    const cliffMat = createAnimeToonMaterial({ color: 0x67788a, gradient: TOON_GRADIENT_3 });
    const wallMat = createAnimeToonMaterial({
        map: createRetainingWallTexture(48, 2),
        gradient: TOON_GRADIENT_3,
    });
    const redMat = createAnimeToonMaterial({ color: 0xd9352e, gradient: TOON_GRADIENT_3 });
    const whiteMat = createAnimeToonMaterial({ color: 0xf8fbff, gradient: TOON_GRADIENT_3 });
    const greenMat = createAnimeToonMaterial({ color: 0x1e6b45, gradient: TOON_GRADIENT_3 });
    const riverMat = createAnimeToonMaterial({ color: 0x26b8d8, gradient: TOON_GRADIENT_3 });
    const pineTrunkMat = createAnimeToonMaterial({ color: 0x6e4e38, gradient: TOON_GRADIENT_3 });
    const pineLeafMat = createAnimeToonMaterial({ color: 0x2a7d4a, gradient: TOON_GRADIENT_3 });
    // 1. Continuous 2,500m Track, Route 134, Seawall & Beach Segments
    function addCoastalStretch(xStart, xEnd, { hasRoute134 = true, hasBeach = true } = {}) {
        const len = xEnd - xStart;
        const midX = (xStart + xEnd) * 0.5;
        const terrace = new THREE.Mesh(new THREE.BoxGeometry(len, 1.2, 23.5), concreteMat);
        terrace.position.set(midX, -0.64, -4.5);
        terrace.receiveShadow = true;
        group.add(terrace);
        const ballast = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 3.3), ballastMat);
        ballast.position.set(midX, -0.02, 0);
        group.add(ballast);
        for (const rz of [-0.5335, 0.5335]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.11, 0.075), steelMat);
            rail.position.set(midX, 0.095, rz);
            group.add(rail);
        }
        if (hasRoute134) {
            const r134Tex = createRoute134AsphaltTexture();
            r134Tex.repeat.set(Math.max(4, Math.round(len / 18)), 1);
            const r134 = new THREE.Mesh(new THREE.PlaneGeometry(len, 10.0), createAnimeToonMaterial({ map: r134Tex, gradient: TOON_GRADIENT_4 }));
            r134.rotation.x = -Math.PI * 0.5;
            r134.position.set(midX, -0.02, -8.6);
            r134.receiveShadow = true;
            group.add(r134);
            const seaRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.24, 0.08), guardrailMat);
            seaRail.position.set(midX, 0.62, -13.9);
            group.add(seaRail);
            const trackRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.22, 0.08), guardrailMat);
            trackRail.position.set(midX, 0.6, -3.25);
            group.add(trackRail);
        }
        if (hasBeach) {
            const seawall = new THREE.Mesh(new THREE.BoxGeometry(len, 5.0, 2.6), concreteMat);
            seawall.position.set(midX, -2.55, -17.2);
            seawall.rotation.x = 0.22;
            group.add(seawall);
            const beach = new THREE.Mesh(new THREE.PlaneGeometry(len, 24), sandMat);
            beach.rotation.x = -Math.PI * 0.5;
            beach.position.set(midX, -4.15, -27.5);
            group.add(beach);
        }
    }
    addCoastalStretch(-1020, -168, { hasRoute134: true, hasBeach: true });
    addCoastalStretch(168, 710, { hasRoute134: true, hasBeach: true });
    addCoastalStretch(710, 1136, { hasRoute134: false, hasBeach: false });
    addCoastalStretch(1184, 1470, { hasRoute134: true, hasBeach: true });
    // 2. Instanced Sleepers, Catenary Poles & Coastal Pine Forest
    const dummy = new THREE.Object3D();
    const sleeperXs = [];
    for (let x = -1010; x <= -122; x += 0.95)
        sleeperXs.push(x);
    for (let x = 122; x <= 708; x += 0.95)
        sleeperXs.push(x);
    for (let x = 892; x <= 1134; x += 0.95)
        sleeperXs.push(x);
    for (let x = 1186; x <= 1455; x += 0.95)
        sleeperXs.push(x);
    const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 0.09, 2.05), woodMat, sleeperXs.length);
    sleeperXs.forEach((sx, i) => {
        dummy.position.set(sx, 0.03, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        sleepers.setMatrixAt(i, dummy.matrix);
    });
    sleepers.instanceMatrix.needsUpdate = true;
    group.add(sleepers);
    const poleXs = [];
    for (let x = -1000; x <= 1440; x += 32) {
        if (Math.abs(x) < 95)
            continue;
        if (x > 700 && x < 900)
            continue;
        if (x > 1130 && x < 1190)
            continue;
        poleXs.push(x);
    }
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.14, 6.4, 8), darkSteelMat, poleXs.length);
    const brackets = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.08, 2.85), darkSteelMat, poleXs.length);
    poleXs.forEach((cx, i) => {
        dummy.position.set(cx, 3.2, 2.25);
        dummy.updateMatrix();
        poles.setMatrixAt(i, dummy.matrix);
        dummy.position.set(cx, 5.15, 0.95);
        dummy.updateMatrix();
        brackets.setMatrixAt(i, dummy.matrix);
    });
    poles.instanceMatrix.needsUpdate = true;
    brackets.instanceMatrix.needsUpdate = true;
    group.add(poles, brackets);
    const fullWire = new THREE.Mesh(new THREE.BoxGeometry(2500, 0.035, 0.035), darkSteelMat);
    fullWire.position.set(220, 4.68, 0);
    group.add(fullWire);
    const pineSpots = [];
    for (let x = -840; x <= -55; x += 22) {
        pineSpots.push([x, 2.4, 6.8 + ((Math.abs(x) * 7) % 5)]);
        if (x % 44 === 0)
            pineSpots.push([x + 11, 4.2, 13.5]);
    }
    for (let x = 95; x <= 680; x += 24) {
        pineSpots.push([x, 2.4, 6.8 + ((x * 5) % 5)]);
        if (x % 48 === 0)
            pineSpots.push([x + 12, 4.6, 14.0]);
    }
    const pineTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 4.2, 7), pineTrunkMat, pineSpots.length);
    const pineCrowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.3, 1), pineLeafMat, pineSpots.length);
    pineSpots.forEach(([px, py, pz], i) => {
        const s = 0.85 + (i % 4) * 0.14;
        dummy.position.set(px, py + 2.0 * s, pz);
        dummy.rotation.set(0, 0, (i % 2 === 0 ? 1 : -1) * 0.07);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        pineTrunks.setMatrixAt(i, dummy.matrix);
        dummy.position.set(px, py + 4.2 * s, pz);
        dummy.rotation.set(0, i * 0.7, 0);
        dummy.scale.set(1.35 * s, 0.65 * s, 1.2 * s);
        dummy.updateMatrix();
        pineCrowns.setMatrixAt(i, dummy.matrix);
    });
    pineTrunks.instanceMatrix.needsUpdate = true;
    pineCrowns.instanceMatrix.needsUpdate = true;
    group.add(pineTrunks, pineCrowns);
    const hillGrassMat = createAnimeToonMaterial({ color: 0x4ca65a, gradient: TOON_GRADIENT_3 });
    const ridgeForestMat = createAnimeToonMaterial({ color: 0x2f854b, gradient: TOON_GRADIENT_3 });
    const upperWallMat = createAnimeToonMaterial({
        map: createRetainingWallTexture(36, 2),
        gradient: TOON_GRADIENT_3,
    });
    const eastHillWall = new THREE.Mesh(new THREE.BoxGeometry(975, 3.6, 0.7), wallMat);
    eastHillWall.position.set(-532.5, 1.7, 4.6);
    group.add(eastHillWall);
    const westHillWall = new THREE.Mesh(new THREE.BoxGeometry(665, 3.6, 0.7), wallMat);
    westHillWall.position.set(377.5, 1.7, 4.6);
    group.add(westHillWall);
    function buildSculptedBluff(xStart, xEnd, maxRise = 34) {
        const len = xEnd - xStart;
        const midX = (xStart + xEnd) * 0.5;
        const depth = 135;
        const segX = Math.max(18, Math.round(len / 28));
        const geo = new THREE.PlaneGeometry(len, depth, segX, 14);
        geo.rotateX(-Math.PI * 0.5);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const lx = pos.getX(i);
            const lz = pos.getZ(i);
            const wx = midX + lx;
            const t = (lz + depth * 0.5) / depth;
            const terraceRise = Math.pow(t, 1.15) * maxRise;
            const undulation = Math.sin(wx * 0.015) * 4.5 * t +
                Math.cos(wx * 0.032 + lz * 0.025) * 2.8 * Math.sin(t * Math.PI);
            const y = 3.1 + terraceRise + undulation;
            pos.setY(i, y);
        }
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, hillGrassMat);
        mesh.position.set(midX, 0, 4.8 + depth * 0.5);
        mesh.receiveShadow = true;
        return mesh;
    }
    group.add(buildSculptedBluff(-1020, -44, 34));
    group.add(buildSculptedBluff(44, 710, 32));
    const tier2East = new THREE.Mesh(new THREE.BoxGeometry(820, 3.2, 0.7), upperWallMat);
    tier2East.position.set(-460, 8.2, 24.0);
    group.add(tier2East);
    const tier2West = new THREE.Mesh(new THREE.BoxGeometry(580, 3.2, 0.7), upperWallMat);
    tier2West.position.set(370, 8.0, 24.0);
    group.add(tier2West);
    for (const sx of [-780, -520, -240, 210, 390]) {
        const hillStair = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.4, 22), concreteMat);
        hillStair.position.set(sx, 5.8, 14.5);
        hillStair.rotation.x = -0.25;
        addInkOutline(hillStair, 0.016);
        group.add(hillStair);
    }
    const katasePlain = new THREE.Mesh(new THREE.BoxGeometry(770, 1.4, 95), createAnimeToonMaterial({ color: 0x738278, gradient: TOON_GRADIENT_4 }));
    katasePlain.position.set(1095, -0.72, 52.0);
    group.add(katasePlain);
    const kataseRidge = buildSculptedBluff(720, 1480, 26);
    kataseRidge.position.set(1100, -2.5, 138.0);
    group.add(kataseRidge);
    // 2B. Rich Instanced Hillside Neighborhoods, Broadleaf Forest & Hydrangeas
    const housePositions = [];
    for (let hx = -950; hx <= -65; hx += 28) {
        housePositions.push([hx, 4.8, 13.5, 0]);
        if (Math.abs(hx) % 56 < 28) {
            housePositions.push([hx + 12, 10.6, 32.0, 0.06]);
        }
        if (Math.abs(hx) % 84 < 28) {
            housePositions.push([hx - 6, 17.5, 56.0, -0.05]);
        }
    }
    for (let hx = 68; hx <= 410; hx += 30) {
        housePositions.push([hx, 4.8, 13.5, 0]);
        if (hx % 60 < 30) {
            housePositions.push([hx + 14, 10.5, 32.0, -0.05]);
        }
    }
    for (let hx = 915; hx <= 1420; hx += 24) {
        housePositions.push([hx, 0.2, 14.0, 0]);
        housePositions.push([hx + 10, 0.2, 32.0, 0.04]);
        if (hx % 48 < 24) {
            housePositions.push([hx + 4, 0.2, 52.0, -0.04]);
        }
    }
    const instHouseBody = new THREE.InstancedMesh(new THREE.BoxGeometry(8.4, 5.4, 6.4), createAnimeToonMaterial({
        map: createJapaneseWallTexture('#f7f1e3', '#cfc7b8'),
        gradient: TOON_GRADIENT_3,
    }), housePositions.length);
    const instHouseRoof = new THREE.InstancedMesh(new THREE.ConeGeometry(6.5, 2.3, 4), createAnimeToonMaterial({
        map: createKawaraRoofTexture('#344c6e', '#50729e'),
        gradient: TOON_GRADIENT_3,
    }), housePositions.length);
    const instHouseWin = new THREE.InstancedMesh(new THREE.BoxGeometry(4.8, 1.35, 6.55), createAnimeToonMaterial({ color: 0x4b87c4, gradient: TOON_GRADIENT_3 }), housePositions.length);
    const roofTintPalette = [
        new THREE.Color(0x9bb2cc),
        new THREE.Color(0x7ca698),
        new THREE.Color(0xb88682),
        new THREE.Color(0x889cb8),
    ];
    housePositions.forEach(([hx, hy, hz, rot], i) => {
        const scaleW = 0.88 + (i % 4) * 0.09;
        const scaleH = 0.85 + (i % 3) * 0.14;
        dummy.position.set(hx, hy + 2.7 * scaleH, hz);
        dummy.rotation.set(0, rot, 0);
        dummy.scale.set(scaleW, scaleH, 1.0);
        dummy.updateMatrix();
        instHouseBody.setMatrixAt(i, dummy.matrix);
        dummy.position.set(hx, hy + 3.6 * scaleH, hz);
        dummy.updateMatrix();
        instHouseWin.setMatrixAt(i, dummy.matrix);
        dummy.position.set(hx, hy + 5.4 * scaleH + 1.05, hz);
        dummy.rotation.set(0, rot + Math.PI * 0.25, 0);
        dummy.scale.set(scaleW * 1.12, 1.0, 0.92);
        dummy.updateMatrix();
        instHouseRoof.setMatrixAt(i, dummy.matrix);
        instHouseRoof.setColorAt(i, roofTintPalette[i % roofTintPalette.length]);
    });
    instHouseBody.instanceMatrix.needsUpdate = true;
    instHouseWin.instanceMatrix.needsUpdate = true;
    instHouseRoof.instanceMatrix.needsUpdate = true;
    if (instHouseRoof.instanceColor)
        instHouseRoof.instanceColor.needsUpdate = true;
    group.add(instHouseBody, instHouseWin, instHouseRoof);
    const canopySpots = [];
    for (let x = -980; x <= -50; x += 18) {
        canopySpots.push([x, 15.5, 42 + ((Math.abs(x) * 3) % 14), 5.2]);
        canopySpots.push([x + 9, 24.5, 76 + ((Math.abs(x) * 5) % 18), 7.4]);
    }
    for (let x = 55; x <= 680; x += 20) {
        canopySpots.push([x, 14.8, 42 + ((x * 3) % 14), 5.4]);
        canopySpots.push([x + 10, 23.5, 74 + ((x * 7) % 16), 7.2]);
    }
    for (let x = 760; x <= 1440; x += 28) {
        canopySpots.push([x, 11.0, 96 + ((x * 5) % 18), 6.8]);
    }
    const instCanopies = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.0, 1), ridgeForestMat, canopySpots.length);
    const forestColors = [
        new THREE.Color(0x359652),
        new THREE.Color(0x2a7d47),
        new THREE.Color(0x45ab5e),
        new THREE.Color(0x2e8a4e),
    ];
    canopySpots.forEach(([cx, cy, cz, r], i) => {
        dummy.position.set(cx, cy, cz);
        dummy.rotation.set(0, i * 0.8, 0);
        dummy.scale.set(r * 1.25, r * 0.82, r * 1.15);
        dummy.updateMatrix();
        instCanopies.setMatrixAt(i, dummy.matrix);
        instCanopies.setColorAt(i, forestColors[i % forestColors.length]);
    });
    instCanopies.instanceMatrix.needsUpdate = true;
    if (instCanopies.instanceColor)
        instCanopies.instanceColor.needsUpdate = true;
    group.add(instCanopies);
    const hydSpots = [];
    for (let x = -880; x <= -55; x += 24)
        hydSpots.push([x, 3.6, 4.9]);
    for (let x = 55; x <= 680; x += 24)
        hydSpots.push([x, 3.6, 4.9]);
    const instHydrangeas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.62, 1), createAnimeToonMaterial({ color: 0xffffff, gradient: TOON_GRADIENT_3 }), hydSpots.length);
    const hydColors = [
        new THREE.Color(0x639bff),
        new THREE.Color(0x967dff),
        new THREE.Color(0x52c8f5),
        new THREE.Color(0x7c8cf5),
    ];
    hydSpots.forEach(([hx, hy, hz], i) => {
        dummy.position.set(hx, hy, hz);
        dummy.rotation.set(0, i, 0);
        dummy.scale.set(1.3, 0.85, 1.0);
        dummy.updateMatrix();
        instHydrangeas.setMatrixAt(i, dummy.matrix);
        instHydrangeas.setColorAt(i, hydColors[i % hydColors.length]);
    });
    instHydrangeas.instanceMatrix.needsUpdate = true;
    if (instHydrangeas.instanceColor)
        instHydrangeas.instanceColor.needsUpdate = true;
    group.add(instHydrangeas);
    // 3. En-Route Landmarks — Section 1 (EN09 -900m -> EN08 0m)
    const parkingLot = new THREE.Mesh(new THREE.BoxGeometry(68, 0.2, 8.2), createAnimeToonMaterial({ color: 0x6b7788, gradient: TOON_GRADIENT_4 }));
    parkingLot.position.set(-740, -0.02, -16.8);
    group.add(parkingLot);
    const vanColors = [0xffcf40, 0x45c4e8, 0xff7563, 0xfff8eb, 0x52c482, 0xff8fab];
    vanColors.forEach((hex, idx) => {
        const van = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(4.3, 1.65, 1.85), createAnimeToonMaterial({ color: hex, gradient: TOON_GRADIENT_3 }));
        body.position.y = 1.05;
        addInkOutline(body, 0.02);
        van.add(body);
        const roofBoard = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 1.8, 4, 8), whiteMat);
        roofBoard.rotation.z = Math.PI * 0.5;
        roofBoard.scale.set(1, 1, 0.3);
        roofBoard.position.set(0, 2.02, 0);
        van.add(roofBoard);
        van.position.set(-766 + idx * 9.8, 0.05, -16.6);
        van.rotation.y = 0.28;
        group.add(van);
    });
    for (const sx of [-560, -280]) {
        const stairs = new THREE.Mesh(new THREE.BoxGeometry(4.6, 5.2, 4.5), concreteMat);
        stairs.position.set(sx, -2.5, -17.5);
        stairs.rotation.x = 0.45;
        addInkOutline(stairs, 0.02);
        group.add(stairs);
    }
    const eastVillas = [
        [-680, '#f7f1e3', '#344c6e'],
        [-620, '#ebf3fa', '#2a574b'],
        [-460, '#fcefe0', '#6e3b3b'],
        [-400, '#f4efe0', '#364d6e'],
        [-220, '#eef6f0', '#2d5c5e'],
    ];
    eastVillas.forEach(([vx, wc, rc]) => {
        const villa = buildMiniVilla(wc, rc);
        villa.position.set(vx, 3.2, 10.5);
        group.add(villa);
    });
    for (const bx of [-640, -340, -140]) {
        const bs = new THREE.Group();
        bs.position.set(bx, 0, -3.2);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), whiteMat);
        pole.position.y = 1.2;
        bs.add(pole);
        const sign = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 14), greenMat);
        sign.rotation.x = Math.PI * 0.5;
        sign.position.y = 2.25;
        bs.add(sign);
        group.add(bs);
    }
    // 4. En-Route Landmarks — Section 2 (EN08 0m -> EN07 +800m)
    const westVillas = [
        [175, '#f8f2e4', '#344c6e'],
        [240, '#ebf3fa', '#2a574b'],
        [310, '#fcefe0', '#6e3b3b'],
        [370, '#eef6f0', '#364d6e'],
    ];
    westVillas.forEach(([vx, wc, rc]) => {
        const villa = buildMiniVilla(wc, rc);
        villa.position.set(vx, 3.2, 10.5);
        group.add(villa);
    });
    const capeCliff = new THREE.Mesh(new THREE.IcosahedronGeometry(24, 1), cliffMat);
    capeCliff.scale.set(1.8, 0.9, 0.95);
    capeCliff.position.set(460, 8.0, 22.0);
    addInkOutline(capeCliff, 0.06);
    group.add(capeCliff);
    const capeTorii = new THREE.Group();
    capeTorii.position.set(460, 19.5, 14.5);
    for (const tx of [-1.8, 1.8]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.4, 8), redMat);
        p.position.set(tx, 2.2, 0);
        capeTorii.add(p);
    }
    const capeBeam = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.36, 0.4), redMat);
    capeBeam.position.set(0, 4.45, 0);
    capeTorii.add(capeBeam);
    group.add(capeTorii);
    const harborPier = new THREE.Mesh(new THREE.BoxGeometry(110, 2.4, 6.2), concreteMat);
    harborPier.position.set(615, -3.5, -26.0);
    addInkOutline(harborPier, 0.03);
    group.add(harborPier);
    const harborLight = new THREE.Group();
    harborLight.position.set(668, -2.3, -26.0);
    const hlTower = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.95, 6.8, 10), whiteMat);
    hlTower.position.y = 3.4;
    addInkOutline(hlTower, 0.025);
    harborLight.add(hlTower);
    const hlTop = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.2, 10), redMat);
    hlTop.position.y = 7.1;
    harborLight.add(hlTop);
    group.add(harborLight);
    const fishingBoats = [];
    const boatColors = [0x1a86e8, 0xe64545, 0x1e6b45, 0xf09c2b];
    for (let i = 0; i < 8; i++) {
        const b = buildFishingBoat(boatColors[i % boatColors.length]);
        b.position.set(568 + i * 13.5, -4.45, -32.0 - (i % 2) * 3.5);
        b.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.22;
        group.add(b);
        fishingBoats.push({ mesh: b, phase: i * 1.1 });
    }
    const streetEntrySign = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.2, 0.1), createAnimeToonMaterial({
        map: createShopBannerTexture('併用軌道', '路面電車注意', '#e6a817', '#172238'),
        gradient: TOON_GRADIENT_3,
    }));
    streetEntrySign.position.set(706, 3.7, 3.6);
    streetEntrySign.rotation.y = -Math.PI * 0.5;
    addInkOutline(streetEntrySign, 0.015);
    group.add(streetEntrySign);
    // 5. En-Route Landmarks — Section 3 (EN07 +890m -> EN06 +1400m)
    for (let vx = 945; vx <= 1095; vx += 38) {
        const vN = buildMiniVilla('#f6efe0', '#344c6e');
        vN.position.set(vx, 0.2, 9.5);
        group.add(vN);
        const vS = buildMiniVilla('#ebf4fa', '#2d574b');
        vS.position.set(vx + 16, 0.2, -9.5);
        vS.rotation.y = Math.PI;
        group.add(vS);
    }
    const riverWater = new THREE.Mesh(new THREE.PlaneGeometry(48, 160), riverMat);
    riverWater.rotation.x = -Math.PI * 0.5;
    riverWater.position.set(1160, -4.2, -20);
    group.add(riverWater);
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(1160, 0, 0);
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(48, 0.5, 3.8), darkSteelMat);
    bridgeDeck.position.y = -0.2;
    addInkOutline(bridgeDeck, 0.02);
    bridgeGroup.add(bridgeDeck);
    for (const rz of [-0.5335, 0.5335]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(48, 0.11, 0.075), steelMat);
        rail.position.set(0, 0.095, rz);
        bridgeGroup.add(rail);
    }
    for (const side of [-1, 1]) {
        const topChord = new THREE.Mesh(new THREE.BoxGeometry(44, 0.28, 0.28), greenMat);
        topChord.position.set(0, 4.1, side * 2.0);
        addInkOutline(topChord, 0.018);
        bridgeGroup.add(topChord);
        for (let bx = -20; bx <= 20; bx += 5) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.2, 0.24), greenMat);
            post.position.set(bx, 2.05, side * 2.0);
            bridgeGroup.add(post);
            if (bx < 20) {
                const diag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 6.1, 0.18), greenMat);
                diag.position.set(bx + 2.5, 2.05, side * 2.0);
                diag.rotation.z = 0.85;
                bridgeGroup.add(diag);
            }
        }
    }
    group.add(bridgeGroup);
    for (let vx = 1230; vx <= 1340; vx += 36) {
        const shop = buildMiniVilla('#faf2e4', '#44546b');
        shop.position.set(vx, 0.2, 9.8);
        group.add(shop);
    }
    const en06Platform = new THREE.Mesh(new THREE.BoxGeometry(28, 0.92, 3.6), concreteMat);
    en06Platform.position.set(1380, 0.46, 3.2);
    addInkOutline(en06Platform, 0.02);
    group.add(en06Platform);
    const en06Roof = new THREE.Mesh(new THREE.BoxGeometry(18, 0.22, 3.4), createAnimeToonMaterial({
        map: createKawaraRoofTexture('#1d5e3d', '#2e8055'),
        gradient: TOON_GRADIENT_3,
    }));
    en06Roof.position.set(1380, 3.45, 3.2);
    addInkOutline(en06Roof, 0.02);
    group.add(en06Roof);
    for (let i = 0; i < 4; i++) {
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 8), whiteMat);
        bollard.position.set(1375 + i * 0.75, 0.48, 5.5);
        group.add(bollard);
        const bird = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), createAnimeToonMaterial({
            color: i % 2 === 0 ? 0xff7b6b : 0x52c4e8,
            gradient: TOON_GRADIENT_3,
        }));
        bird.position.set(1375 + i * 0.75, 1.02, 5.5);
        group.add(bird);
    }
    function update(elapsed) {
        fishingBoats.forEach((fb) => {
            fb.mesh.position.y = -4.45 + Math.sin(elapsed * 1.8 + fb.phase) * 0.14;
            fb.mesh.rotation.z = Math.sin(elapsed * 1.4 + fb.phase) * 0.045;
        });
    }
    return {
        group,
        update,
    };
}
