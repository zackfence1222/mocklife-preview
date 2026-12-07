import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, } from '../shaders/animeShaders.mjs';
import { createRoute134SignTexture, createStopSignTexture, createKawaraRoofTexture, createJapaneseWallTexture, } from '../utils/animeTextures.mjs';
import { getHillY } from './terrainAndRoads.mjs';
/**
 * Draws a drooping catenary wire curve between two 3D points.
 */
function createWire(p1, p2, sag = 0.45, color = 0x1a2436) {
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
    const geo = new THREE.TubeGeometry(curve, 14, 0.016, 5, false);
    const mat = new THREE.MeshBasicMaterial({ color });
    return new THREE.Mesh(geo, mat);
}
/**
 * Builds a stylized Japanese concrete utility pole (電柱) with crossarms & transformer.
 */
function buildUtilityPole(height = 8.4) {
    const poleGroup = new THREE.Group();
    const poleMat = createAnimeToonMaterial({ color: 0xcfd6de, gradient: TOON_GRADIENT_3 });
    const steelMat = createAnimeToonMaterial({ color: 0x3b495e, gradient: TOON_GRADIENT_3 });
    const transMat = createAnimeToonMaterial({ color: 0x9aa6b5, gradient: TOON_GRADIENT_3 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, height, 10), poleMat);
    shaft.position.y = height * 0.5;
    shaft.castShadow = true;
    addInkOutline(shaft, 0.015);
    poleGroup.add(shaft);
    // Two upper steel crossarms
    for (const cy of [height - 0.55, height - 1.25]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.08), steelMat);
        arm.position.y = cy;
        poleGroup.add(arm);
        for (const ix of [-0.72, 0.0, 0.72]) {
            const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 8), poleMat);
            ins.position.set(ix, cy + 0.09, 0);
            poleGroup.add(ins);
        }
    }
    // Iconic Japanese pole-mounted transformer cylinder
    const transformer = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 12), transMat);
    transformer.position.set(0.32, height - 2.1, 0);
    addInkOutline(transformer, 0.014);
    poleGroup.add(transformer);
    return poleGroup;
}
/**
 * Builds a richly detailed Japanese coastal anime residence (湘南海滨民居):
 */
function buildCoastalHouse({ width = 7.5, depth = 6.2, height = 5.4, wallHex = '#f7f1e3', roofHex = '#344966', roofHighlight = '#4f6c96', towelHex = 0x52c4e8, facingRoadSign = 1, } = {}) {
    const house = new THREE.Group();
    const wallTex = createJapaneseWallTexture(wallHex, '#cfc7b8');
    const roofTex = createKawaraRoofTexture(roofHex, roofHighlight);
    const wallMat = createAnimeToonMaterial({ map: wallTex, gradient: TOON_GRADIENT_3 });
    const roofMat = createAnimeToonMaterial({ map: roofTex, gradient: TOON_GRADIENT_3 });
    const woodMat = createAnimeToonMaterial({ color: 0x6e4e37, gradient: TOON_GRADIENT_3 });
    const trimMat = createAnimeToonMaterial({ color: 0x263347, gradient: TOON_GRADIENT_3 });
    const whiteMat = createAnimeToonMaterial({ color: 0xf7fbff, gradient: TOON_GRADIENT_3 });
    const metalMat = createAnimeToonMaterial({ color: 0xbac4d0, gradient: TOON_GRADIENT_3 });
    const glassMat = createAnimeToonMaterial({
        color: 0x4b87c4,
        emissive: 0x1c3d63,
        emissiveIntensity: 0.28,
        gradient: TOON_GRADIENT_3,
    });
    const streakMat = new THREE.MeshBasicMaterial({
        color: 0xdcf5ff,
        transparent: true,
        opacity: 0.55,
    });
    // Main 2-story structure
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
    body.position.y = height * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    addInkOutline(body, 0.03);
    house.add(body);
    // Mid-floor horizontal timber fascia band (separates 1F & 2F)
    const midBand = new THREE.Mesh(new THREE.BoxGeometry(width + 0.14, 0.18, depth + 0.14), woodMat);
    midBand.position.y = height * 0.5;
    house.add(midBand);
    // Authentic Japanese Gable Roof (切妻屋根) with overhanging eaves & ridge beam
    const eavesW = width + 0.9;
    const eavesD = depth + 0.9;
    const roofH = 2.05;
    const slopeLen = Math.hypot(eavesD * 0.5, roofH);
    const slopeAngle = Math.atan2(roofH, eavesD * 0.5);
    for (const s of [-1, 1]) {
        const slope = new THREE.Mesh(new THREE.BoxGeometry(eavesW, 0.18, slopeLen), roofMat);
        slope.position.set(0, height + roofH * 0.5, s * eavesD * 0.25);
        slope.rotation.x = s * slopeAngle;
        slope.castShadow = true;
        addInkOutline(slope, 0.024);
        house.add(slope);
    }
    // Gable triangle wall fills on both ends (+X & -X)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-depth * 0.5, 0);
    gableShape.lineTo(depth * 0.5, 0);
    gableShape.lineTo(0, roofH - 0.05);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
        depth: width - 0.06,
        bevelEnabled: false,
    });
    gableGeo.rotateY(Math.PI * 0.5);
    gableGeo.translate(-(width - 0.06) * 0.5, height, 0);
    const gableFill = new THREE.Mesh(gableGeo, wallMat);
    house.add(gableFill);
    // Ornamental Kawara ridge cap beam (棟瓦)
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(eavesW + 0.16, 0.26, 0.34), trimMat);
    ridge.position.set(0, height + roofH + 0.04, 0);
    addInkOutline(ridge, 0.018);
    house.add(ridge);
    // Helper to attach detailed anime window with frame, shutters & diagonal reflection streak
    function addWindow(wx, wy, wz, rotY = 0, w = 1.4, h = 1.15) {
        const wg = new THREE.Group();
        wg.position.set(wx, wy, wz);
        wg.rotation.y = rotY;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), trimMat);
        wg.add(frame);
        const pane = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, h - 0.16, 0.14), glassMat);
        wg.add(pane);
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.05, h - 0.12, 0.16), trimMat);
        wg.add(mullion);
        const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.24, h - 0.26), streakMat);
        streak.position.set(-w * 0.18, 0, 0.09);
        streak.rotation.z = -0.32;
        wg.add(streak);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.08, 0.22), whiteMat);
        sill.position.set(0, -h * 0.5 - 0.04, 0.05);
        wg.add(sill);
        house.add(wg);
    }
    // Windows on Front (-Z, facing ocean), Back (+Z), and Road-facing Side
    for (const zSign of [-1, 1]) {
        const zFace = zSign * (depth * 0.5 + 0.02);
        const rotY = zSign > 0 ? 0 : Math.PI;
        addWindow(-width * 0.25, height * 0.74, zFace, rotY, 1.55, 1.15);
        addWindow(width * 0.25, height * 0.74, zFace, rotY, 1.55, 1.15);
        addWindow(-width * 0.24, height * 0.3, zFace, rotY, 1.45, 1.05);
    }
    const sideX = facingRoadSign * (width * 0.5 + 0.02);
    const sideRot = facingRoadSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    addWindow(sideX, height * 0.74, -depth * 0.16, sideRot, 1.8, 1.35);
    addWindow(sideX, height * 0.3, depth * 0.18, sideRot, 1.35, 1.05);
    // 2nd-Floor Japanese Balcony (ベランダ)
    const balcGroup = new THREE.Group();
    balcGroup.position.set(facingRoadSign * (width * 0.5 + 0.52), height * 0.52, -depth * 0.12);
    const balcFloor = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.16, 3.1), whiteMat);
    balcFloor.castShadow = true;
    addInkOutline(balcFloor, 0.016);
    balcGroup.add(balcFloor);
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 3.1), trimMat);
    railTop.position.set(facingRoadSign * 0.46, 0.88, 0);
    balcGroup.add(railTop);
    for (let bz = -1.45; bz <= 1.46; bz += 0.36) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.84, 0.05), trimMat);
        bar.position.set(facingRoadSign * 0.46, 0.45, bz);
        balcGroup.add(bar);
    }
    const towel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.95), createAnimeToonMaterial({ color: towelHex, gradient: TOON_GRADIENT_3 }));
    towel.position.set(facingRoadSign * 0.47, 0.62, 0.55);
    addInkOutline(towel, 0.012);
    balcGroup.add(towel);
    house.add(balcGroup);
    // 1st-Floor Wooden Porch Awning (庇)
    const awning = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 2.2), roofMat);
    awning.position.set(facingRoadSign * (width * 0.5 + 0.42), height * 0.42, depth * 0.22);
    awning.rotation.z = -facingRoadSign * 0.22;
    addInkOutline(awning, 0.014);
    house.add(awning);
    // Iconic Japanese Outdoor AC Unit (室外機)
    const acBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.64, 0.86), metalMat);
    acBox.position.set(facingRoadSign * (width * 0.5 + 0.24), 0.52, -depth * 0.36);
    addInkOutline(acBox, 0.014);
    house.add(acBox);
    const acFan = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 12), trimMat);
    acFan.rotation.z = Math.PI * 0.5;
    acFan.position.set(facingRoadSign * (width * 0.5 + 0.45), 0.54, -depth * 0.36);
    house.add(acFan);
    // Rooftop Japanese TV Antenna (テレビアンテナ)
    const antPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.8, 6), trimMat);
    antPole.position.set(-width * 0.22, height + roofH + 0.9, 0);
    house.add(antPole);
    const antCross = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 0.03), trimMat);
    antCross.position.set(-width * 0.22, height + roofH + 1.55, 0);
    house.add(antCross);
    return house;
}
/**
 * Builds the Kamakura High School (鎌倉高校) hilltop building visible at the crest of look_back_hill.
 */
function buildHilltopSchoolBuilding() {
    const school = new THREE.Group();
    const wallMat = createAnimeToonMaterial({
        map: createJapaneseWallTexture('#faf5e8', '#d4ccb8'),
        gradient: TOON_GRADIENT_3,
    });
    const trimMat = createAnimeToonMaterial({ color: 0x355070, gradient: TOON_GRADIENT_3 });
    const glassMat = createAnimeToonMaterial({
        color: 0x4b87c4,
        emissive: 0x1c3d63,
        emissiveIntensity: 0.25,
        gradient: TOON_GRADIENT_3,
    });
    const whiteMat = createAnimeToonMaterial({ color: 0xf7fbff, gradient: TOON_GRADIENT_3 });
    const w = 18.0;
    const h = 8.4;
    const d = 7.4;
    const main = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    main.position.y = h * 0.5;
    main.castShadow = true;
    main.receiveShadow = true;
    addInkOutline(main, 0.035);
    school.add(main);
    // Roof parapet & iconic Japanese school rooftop safety fence
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.45, d + 0.3), trimMat);
    parapet.position.y = h + 0.2;
    addInkOutline(parapet, 0.02);
    school.add(parapet);
    const roofRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.06), whiteMat);
    roofRail.position.set(0, h + 1.35, -d * 0.46);
    school.add(roofRail);
    for (let fx = -w * 0.46; fx <= w * 0.47; fx += 2.2) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 0.06), whiteMat);
        post.position.set(fx, h + 0.85, -d * 0.46);
        school.add(post);
    }
    // 3 stories of classroom windows facing down the slope (-Z)
    for (const fy of [1.8, 4.3, 6.7]) {
        for (let i = -3; i <= 3; i++) {
            const frame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.35, 0.14), trimMat);
            frame.position.set(i * 2.25, fy, -d * 0.5 - 0.02);
            school.add(frame);
            const pane = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.15, 0.16), glassMat);
            pane.position.set(i * 2.25, fy, -d * 0.5 - 0.03);
            school.add(pane);
        }
    }
    // Classic round Japanese school wall clock on the top center facade
    const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 18), whiteMat);
    clockFace.rotation.x = Math.PI * 0.5;
    clockFace.position.set(0, h - 0.25, -d * 0.5 - 0.08);
    addInkOutline(clockFace, 0.018);
    school.add(clockFace);
    return school;
}
/**
 * Builds a cel-shaded summer foliage cluster (bush or coastal tree).
 */
function buildAnimeFoliage(radius = 1.6, colorHex = 0x3b9c54, isHydrangea = false) {
    const cluster = new THREE.Group();
    const mat = createAnimeToonMaterial({ color: colorHex, gradient: TOON_GRADIENT_3 });
    const highlightMat = createAnimeToonMaterial({
        color: new THREE.Color(colorHex).offsetHSL(0.02, 0.08, 0.14),
        gradient: TOON_GRADIENT_3,
    });
    const offsets = [
        [0, 0, 0, 1.0],
        [-0.65, -0.22, 0.35, 0.78],
        [0.68, -0.18, -0.25, 0.82],
        [0.15, 0.58, 0.1, 0.72],
    ];
    offsets.forEach(([ox, oy, oz, s], idx) => {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * s, 1), idx === 3 ? highlightMat : mat);
        puff.position.set(ox * radius, oy * radius, oz * radius);
        puff.castShadow = true;
        puff.receiveShadow = true;
        addInkOutline(puff, 0.024);
        cluster.add(puff);
    });
    // Kamakura summer hydrangea blooms (紫陽花)
    if (isHydrangea) {
        const bloomColors = [0x6e9eff, 0x9c82ff, 0x56c2f5];
        for (let i = 0; i < 6; i++) {
            const bloom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), createAnimeToonMaterial({
                color: bloomColors[i % bloomColors.length] ?? 0x6e9eff,
                gradient: TOON_GRADIENT_3,
            }));
            const a = (i / 6) * Math.PI * 2;
            bloom.position.set(Math.cos(a) * radius * 0.75, 0.25 + (i % 2) * 0.35, Math.sin(a) * radius * 0.75);
            cluster.add(bloom);
        }
    }
    return cluster;
}
/**
 * Builds an orange-hooded Japanese convex traffic mirror (カーブミラー).
 */
function buildConvexMirror() {
    const mirror = new THREE.Group();
    const orangeMat = createAnimeToonMaterial({ color: 0xff7b24, gradient: TOON_GRADIENT_3 });
    const mirrorMat = createAnimeToonMaterial({
        color: 0xdff4ff,
        emissive: 0x7cb8e8,
        emissiveIntensity: 0.3,
        gradient: TOON_GRADIENT_3,
    });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 3.1, 10), orangeMat);
    post.position.y = 1.55;
    post.castShadow = true;
    addInkOutline(post, 0.012);
    mirror.add(post);
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 18), orangeMat);
    housing.rotation.x = Math.PI * 0.5;
    housing.position.set(0.18, 2.95, 0);
    housing.rotation.y = 0.45;
    addInkOutline(housing, 0.015);
    mirror.add(housing);
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.4), mirrorMat);
    glass.rotation.x = Math.PI * 0.5;
    glass.position.set(0.22, 2.95, 0.04);
    glass.rotation.y = 0.45;
    mirror.add(glass);
    return mirror;
}
/**
 * Builds a stylized anime coastal car cruising along National Route 134.
 */
function buildCoastalCar(bodyHex = 0xfff8eb) {
    const car = new THREE.Group();
    const bodyMat = createAnimeToonMaterial({ color: bodyHex, gradient: TOON_GRADIENT_3 });
    const glassMat = createAnimeToonMaterial({ color: 0x457cb8, gradient: TOON_GRADIENT_3 });
    const tireMat = createAnimeToonMaterial({ color: 0x1e2636, gradient: TOON_GRADIENT_3 });
    const hubMat = createAnimeToonMaterial({ color: 0xdce4ed, gradient: TOON_GRADIENT_3 });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff9d6 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.72, 1.72), bodyMat);
    chassis.position.y = 0.62;
    chassis.castShadow = true;
    addInkOutline(chassis, 0.02);
    car.add(chassis);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.62, 1.52), bodyMat);
    cabin.position.set(-0.2, 1.24, 0);
    cabin.castShadow = true;
    addInkOutline(cabin, 0.02);
    car.add(cabin);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.46, 1.56), glassMat);
    windshield.position.set(-0.2, 1.24, 0);
    car.add(windshield);
    // Headlights & taillights
    for (const lz of [-0.56, 0.56]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.34), headMat);
        hl.position.set(2.05, 0.68, lz);
        car.add(hl);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.34), tailMat);
        tl.position.set(-2.05, 0.68, lz);
        car.add(tl);
    }
    for (const wx of [-1.25, 1.25]) {
        for (const wz of [-0.86, 0.86]) {
            const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14), tireMat);
            wheel.rotation.x = Math.PI * 0.5;
            wheel.position.set(wx, 0.32, wz);
            car.add(wheel);
            const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.24, 12), hubMat);
            hub.rotation.x = Math.PI * 0.5;
            hub.position.set(wx, 0.32, wz);
            car.add(hub);
        }
    }
    return car;
}
export function createHillsideAndProps() {
    const group = new THREE.Group();
    group.name = 'hillside_and_props';
    const steelMat = createAnimeToonMaterial({ color: 0x3b4a61, gradient: TOON_GRADIENT_3 });
    const whiteMat = createAnimeToonMaterial({ color: 0xf7fbff, gradient: TOON_GRADIENT_3 });
    const darkMat = createAnimeToonMaterial({ color: 0x222d40, gradient: TOON_GRADIENT_3 });
    // 1. Enoden Overhead Catenary Poles & Contact Wire (at Y = 4.68m touching pantograph!)
    const catenaryXs = [-90, -64, -38, -14, 14, 38, 64, 90];
    for (let i = 0; i < catenaryXs.length; i++) {
        const cx = catenaryXs[i];
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 6.4, 10), steelMat);
        pole.position.set(cx, 3.2, 2.25);
        pole.castShadow = true;
        addInkOutline(pole, 0.015);
        group.add(pole);
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.85), steelMat);
        bracket.position.set(cx, 5.15, 0.95);
        group.add(bracket);
        const dropper = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.52, 0.05), steelMat);
        dropper.position.set(cx, 4.9, 0.0);
        group.add(dropper);
        const nextX = catenaryXs[i + 1];
        if (nextX !== undefined) {
            const contactWire = createWire(new THREE.Vector3(cx, 4.68, 0), new THREE.Vector3(nextX, 4.68, 0), 0.04);
            group.add(contactWire);
            const messengerWire = createWire(new THREE.Vector3(cx, 5.25, 0), new THREE.Vector3(nextX, 5.25, 0), 0.42);
            group.add(messengerWire);
        }
    }
    // 2. Iconic Japanese Utility Poles (電柱) along the sloping hill road & Route 134
    const hillPolePositions = [
        [-4.35, 6.2],
        [-4.35, 21.5],
        [-4.35, 36.5],
        [4.45, 13.5],
        [4.45, 29.0],
        [-16.0, -3.5],
        [16.5, -3.5],
    ];
    const poleTops = [];
    hillPolePositions.forEach(([px, pz]) => {
        const py = getHillY(pz);
        const pole = buildUtilityPole(8.6);
        pole.position.set(px, py, pz);
        group.add(pole);
        poleTops.push(new THREE.Vector3(px, py + 8.05, pz));
    });
    // Crisscrossing anime power lines silhouetted against the bright blue sky
    const wirePairs = [
        [0, 1],
        [1, 2],
        [3, 4],
        [0, 3],
        [1, 4],
        [0, 5],
        [3, 6],
        [5, 6],
    ];
    wirePairs.forEach(([a, b]) => {
        const topA = poleTops[a];
        const topB = poleTops[b];
        if (!topA || !topB)
            return;
        for (const offset of [-0.55, 0.0, 0.55]) {
            const p1 = topA.clone().add(new THREE.Vector3(offset, 0, 0));
            const p2 = topB.clone().add(new THREE.Vector3(offset, 0, 0));
            group.add(createWire(p1, p2, 0.55 + Math.abs(offset) * 0.2));
        }
    });
    // 3. Orange-Hooded Japanese Convex Road Mirror (カーブミラー)
    const mirror = buildConvexMirror();
    mirror.position.set(-4.1, getHillY(3.1), 3.1);
    group.add(mirror);
    // 4. Japanese "止まれ" Stop Sign on left of hill road approaching crossing
    const stopPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.5, 8), whiteMat);
    stopPole.position.set(-3.9, getHillY(5.6) + 1.25, 5.6);
    group.add(stopPole);
    const stopSign = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), new THREE.MeshBasicMaterial({
        map: createStopSignTexture(),
        transparent: true,
        side: THREE.DoubleSide,
    }));
    stopSign.position.set(-3.9, getHillY(5.6) + 2.35, 5.65);
    group.add(stopSign);
    // 5. Route 134 Blue Coastal Highway Sign ("← 鎌倉 / 江の島 → 134") & Traffic Signal
    const r134Post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 5.6, 10), whiteMat);
    r134Post.position.set(5.4, 2.8, -14.1);
    addInkOutline(r134Post, 0.015);
    group.add(r134Post);
    const r134Arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 8), whiteMat);
    r134Arm.rotation.z = Math.PI * 0.5;
    r134Arm.position.set(3.8, 5.2, -14.1);
    group.add(r134Arm);
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 0.08), createAnimeToonMaterial({ map: createRoute134SignTexture(), gradient: TOON_GRADIENT_3 }));
    signBoard.position.set(3.4, 4.95, -14.05);
    addInkOutline(signBoard, 0.016);
    group.add(signBoard);
    // Coastal Traffic Signal at T-junction (-X side of Route 134)
    const sigPole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 5.8, 10), whiteMat);
    sigPole.position.set(-5.8, 2.9, -14.1);
    addInkOutline(sigPole, 0.014);
    group.add(sigPole);
    const sigArm = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.09, 0.09), whiteMat);
    sigArm.position.set(-4.1, 5.35, -14.1);
    group.add(sigArm);
    const sigHousing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.36, 0.24), darkMat);
    sigHousing.position.set(-3.4, 5.35, -13.95);
    addInkOutline(sigHousing, 0.014);
    group.add(sigHousing);
    const lightColors = [0x38e89e, 0x454020, 0x4a1d1d];
    lightColors.forEach((hex, idx) => {
        const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), new THREE.MeshBasicMaterial({ color: hex }));
        bulb.position.set(-3.75 + idx * 0.35, 5.35, -13.82);
        group.add(bulb);
    });
    // 6. Kamakura-Kōkō-Mae Station (EN08) Platform Shelter Silhouette further right (+X = 48m)
    const stationGroup = new THREE.Group();
    stationGroup.position.set(48, 0, 2.5);
    const platform = new THREE.Mesh(new THREE.BoxGeometry(28, 0.95, 3.2), createAnimeToonMaterial({ color: 0xd6dce2, gradient: TOON_GRADIENT_3 }));
    platform.position.y = 0.48;
    stationGroup.add(platform);
    const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(14, 0.18, 2.8), createAnimeToonMaterial({ color: 0x1e6b45, gradient: TOON_GRADIENT_3 }));
    shelterRoof.position.set(0, 3.3, 0);
    addInkOutline(shelterRoof, 0.02);
    stationGroup.add(shelterRoof);
    for (const sx of [-5.5, 0, 5.5]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 8), whiteMat);
        col.position.set(sx, 2.1, 0);
        stationGroup.add(col);
    }
    group.add(stationGroup);
    const houseSpecs = [
        { pos: [-11.5, 11.5], rot: 0.05, wall: '#f8f2e4', roof: '#344c6e', roofHi: '#50709c', towel: 0x4cc7eb, side: 1, w: 7.2, d: 6.4, h: 5.5 },
        { pos: [-11.8, 25.0], rot: -0.02, wall: '#ebf3fa', roof: '#2a574b', roofHi: '#427d6d', towel: 0xff7b6b, side: 1, w: 7.8, d: 6.8, h: 5.8 },
        { pos: [-12.0, 38.5], rot: 0.03, wall: '#fcefe0', roof: '#733e3e', roofHi: '#9c5a5a', towel: 0xffd24c, side: 1, w: 7.0, d: 6.2, h: 5.2 },
        { pos: [11.2, 14.5], rot: -0.04, wall: '#f6efe0', roof: '#3b4f6b', roofHi: '#58749c', towel: 0xff8a65, side: -1, w: 7.4, d: 6.5, h: 5.6 },
        { pos: [11.6, 28.5], rot: 0.02, wall: '#eef6f0', roof: '#2d5c5e', roofHi: '#458487', towel: 0x5cc4e8, side: -1, w: 7.6, d: 6.2, h: 5.4 },
        { pos: [-24.0, 8.5], rot: 0.0, wall: '#f7ecd8', roof: '#44546b', roofHi: '#627896', towel: 0xffe066, side: 1, w: 8.5, d: 6.5, h: 5.2 },
        { pos: [25.5, 9.5], rot: 0.0, wall: '#f2f5fa', roof: '#31506e', roofHi: '#4d769e', towel: 0xff7070, side: -1, w: 8.2, d: 6.4, h: 5.4 },
    ];
    houseSpecs.forEach((h) => {
        const mesh = buildCoastalHouse({
            width: h.w,
            depth: h.d,
            height: h.h,
            wallHex: h.wall,
            roofHex: h.roof,
            roofHighlight: h.roofHi,
            towelHex: h.towel,
            facingRoadSign: h.side,
        });
        mesh.position.set(h.pos[0], getHillY(h.pos[1]) + 1.85, h.pos[1]);
        mesh.rotation.y = h.rot;
        group.add(mesh);
    });
    // Lush summer foliage & blue-purple Kamakura hydrangeas spilling over retaining walls
    const foliageSpots = [
        [-6.5, 7.6, 1.25, 0x389c52, true],
        [-6.2, 12.2, 1.55, 0x2f8a48, false],
        [-6.0, 18.2, 1.55, 0x42ab59, true],
        [-6.1, 24.5, 1.75, 0x318c4a, false],
        [-6.0, 33.0, 1.75, 0x3fa656, true],
        [6.1, 6.2, 1.3, 0x389c52, true],
        [6.2, 11.5, 1.65, 0x2e8747, false],
        [6.0, 19.8, 1.6, 0x42ab59, true],
        [6.2, 27.0, 1.85, 0x318c4a, false],
        [6.0, 35.5, 1.75, 0x3da355, false],
        [-14.5, 4.8, 2.1, 0x2c8545, false],
        [15.2, 4.8, 2.2, 0x33914d, false],
    ];
    foliageSpots.forEach(([fx, fz, rad, col, hyd]) => {
        const bush = buildAnimeFoliage(rad, col, hyd);
        bush.position.set(fx, getHillY(fz) + 2.35, fz);
        group.add(bush);
    });
    // Uphill Kamakura High School (鎌倉高校) hilltop building behind crest (Z = +54)
    const hilltopY = getHillY(46.0);
    const schoolBuilding = buildHilltopSchoolBuilding();
    schoolBuilding.position.set(-1.5, hilltopY - 0.5, 54.5);
    group.add(schoolBuilding);
    const hilltopTrees = [
        [-12, 50, 3.2],
        [8.5, 51, 3.4],
        [1.5, 58, 3.8],
        [-6, 57, 3.5],
    ];
    for (const [tx, tz, tr] of hilltopTrees) {
        const hilltopTree = buildAnimeFoliage(tr, 0x34964f, false);
        hilltopTree.position.set(tx, hilltopY + 2.6, tz);
        group.add(hilltopTree);
    }
    // 8. Safe Homage Easter Eggs
    //    (a) Orange basketball resting by the hill road curb!
    const bballGroup = new THREE.Group();
    const bball = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 14), createAnimeToonMaterial({ color: 0xf26422, gradient: TOON_GRADIENT_3 }));
    bball.castShadow = true;
    addInkOutline(bball, 0.012);
    bballGroup.add(bball);
    const seam = new THREE.Mesh(new THREE.TorusGeometry(0.141, 0.008, 6, 20), new THREE.MeshBasicMaterial({ color: 0x1a2230 }));
    bballGroup.add(seam);
    bballGroup.position.set(-3.15, getHillY(4.4) + 0.16, 4.4);
    group.add(bballGroup);
    //    (b) White sports wristband looped on the first utility pole
    const wristband = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 14), whiteMat);
    wristband.position.set(-4.35, getHillY(6.2) + 1.45, 6.2);
    addInkOutline(wristband, 0.01);
    group.add(wristband);
    // 9. Animated Coastal Cars & Surf Van cruising along Route 134 (eastbound & westbound)
    const car1 = buildCoastalCar(0xfff9ee);
    car1.position.set(-48, 0.02, -6.2);
    group.add(car1);
    const car2 = buildCoastalCar(0x52a8e8);
    car2.rotation.y = Math.PI;
    car2.position.set(54, 0.02, -10.8);
    group.add(car2);
    // Retro yellow Shonan surf van (higher silhouette, classic photobomb hazard on Route 134!)
    const surfVan = buildCoastalCar(0xffcf40);
    surfVan.scale.set(1.18, 1.32, 1.06);
    surfVan.position.set(-108, 0.02, -6.2);
    group.add(surfVan);
    const vehicles = [
        { mesh: car1, name: '白色轿车' },
        { mesh: car2, name: '蓝色掀背车' },
        { mesh: surfVan, name: '黄色冲浪面包车' },
    ];
    function update(dt) {
        car1.position.x += 11.5 * dt;
        if (car1.position.x > 115)
            car1.position.x = -115;
        car2.position.x -= 13.0 * dt;
        if (car2.position.x < -115)
            car2.position.x = 115;
        surfVan.position.x += 9.4 * dt;
        if (surfVan.position.x > 115)
            surfVan.position.x = -115;
    }
    function getVehiclePositions() {
        return vehicles.map((v) => ({
            name: v.name,
            pos: v.mesh.position.clone().add(new THREE.Vector3(0, 1.1, 0)),
        }));
    }
    return {
        group,
        update,
        getVehiclePositions,
    };
}
