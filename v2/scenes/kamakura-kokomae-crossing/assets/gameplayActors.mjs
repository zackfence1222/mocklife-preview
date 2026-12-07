import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, } from '../shaders/animeShaders.mjs';
import { getHillY } from './terrainAndRoads.mjs';
/**
 * Builds the iconic anime coastal passerby (原创二次元海滨少女角色，无版权人物)
 * standing beside the crossing with refined anime proportions, sculpted hair with
 * anime highlight sheen, and silky non-clipping sea-breeze animation!
 */
function buildWindBlownPasserby() {
    const root = new THREE.Group();
    root.name = 'anime_coastal_passerby';
    const skinMat = createAnimeToonMaterial({ color: 0xffe6d2, gradient: TOON_GRADIENT_3 });
    const hairMat = createAnimeToonMaterial({ color: 0x1e2845, gradient: TOON_GRADIENT_3 });
    const hairSheenMat = new THREE.MeshBasicMaterial({
        color: 0x5674b8,
        transparent: true,
        opacity: 0.48,
    });
    const blouseMat = createAnimeToonMaterial({ color: 0xfffef9, gradient: TOON_GRADIENT_3 });
    const collarMat = createAnimeToonMaterial({ color: 0x22467d, gradient: TOON_GRADIENT_3 });
    const stripeMat = createAnimeToonMaterial({ color: 0xf7fbff, gradient: TOON_GRADIENT_3 });
    const ribbonMat = createAnimeToonMaterial({ color: 0xe64045, gradient: TOON_GRADIENT_3 });
    const skirtMat = createAnimeToonMaterial({ color: 0x1e3866, gradient: TOON_GRADIENT_3 });
    const shoeMat = createAnimeToonMaterial({ color: 0x422c20, gradient: TOON_GRADIENT_3 });
    const bagMat = createAnimeToonMaterial({ color: 0x2b3c57, gradient: TOON_GRADIENT_3 });
    // Slim anime legs, white crew socks & brown loafers
    for (const lx of [-0.088, 0.088]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.66, 12), skinMat);
        leg.position.set(lx, 0.37, 0);
        leg.castShadow = true;
        addInkOutline(leg, 0.007);
        root.add(leg);
        const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.21, 12), blouseMat);
        sock.position.set(lx, 0.145, 0);
        root.add(sock);
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.068, 0.185), shoeMat);
        shoe.position.set(lx, 0.036, -0.03);
        root.add(shoe);
    }
    // Upper body breathing/sway container
    const bodyPivot = new THREE.Group();
    bodyPivot.position.set(0, 0.68, 0);
    root.add(bodyPivot);
    // Flared pleated summer skirt with crisp white hem line
    const skirtPivot = new THREE.Group();
    skirtPivot.position.set(0, 0.34, 0);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.275, 0.44, 16), skirtMat);
    skirt.position.y = -0.2;
    skirt.castShadow = true;
    addInkOutline(skirt, 0.011);
    skirtPivot.add(skirt);
    const skirtStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.262, 0.278, 0.035, 16), stripeMat);
    skirtStripe.position.y = -0.37;
    skirtPivot.add(skirtStripe);
    bodyPivot.add(skirtPivot);
    // Tapered white summer sailor blouse torso
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.125, 0.44, 14), blouseMat);
    torso.position.set(0, 0.54, 0);
    torso.castShadow = true;
    addInkOutline(torso, 0.011);
    bodyPivot.add(torso);
    // Classic Japanese sailor collar
    const collarBack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.17, 0.05), collarMat);
    collarBack.position.set(0, 0.66, 0.115);
    bodyPivot.add(collarBack);
    const collarStripe = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.024, 0.054), stripeMat);
    collarStripe.position.set(0, 0.6, 0.117);
    bodyPivot.add(collarStripe);
    const collarShoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.155, 0.09, 14), collarMat);
    collarShoulder.position.set(0, 0.72, 0);
    bodyPivot.add(collarShoulder);
    // Graceful neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.05, 0.11, 10), skinMat);
    neck.position.set(0, 0.79, 0);
    bodyPivot.add(neck);
    // Fluttering red sailor scarf ribbon (front chest)
    const scarfPivot = new THREE.Group();
    scarfPivot.position.set(0, 0.65, -0.15);
    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.23, 0.022), ribbonMat);
    scarfTail.position.y = -0.11;
    scarfPivot.add(scarfTail);
    bodyPivot.add(scarfPivot);
    // Short puffed sailor sleeves + slim arms + school bag
    for (const side of [-1, 1]) {
        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.16, 10), blouseMat);
        sleeve.position.set(side * 0.185, 0.66, 0);
        sleeve.rotation.z = side * 0.22;
        addInkOutline(sleeve, 0.008);
        bodyPivot.add(sleeve);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.38, 10), skinMat);
        arm.position.set(side * 0.215, 0.44, 0);
        arm.rotation.z = side * 0.08;
        addInkOutline(arm, 0.007);
        bodyPivot.add(arm);
    }
    // Japanese leather school bag held neatly by right hand
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.34), bagMat);
    bag.position.set(0.255, 0.18, 0.03);
    bag.castShadow = true;
    addInkOutline(bag, 0.01);
    bodyPivot.add(bag);
    // Head pivot
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.9, 0);
    bodyPivot.add(headPivot);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.138, 16, 14), skinMat);
    head.castShadow = true;
    headPivot.add(head);
    // Sleek dark-indigo hair crown + subtle anime highlight halo ring (天使の輪)
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.162, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.66), hairMat);
    hairCap.position.set(0, 0.015, 0.012);
    addInkOutline(hairCap, 0.01);
    headPivot.add(hairCap);
    const hairHalo = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.014, 6, 20), hairSheenMat);
    hairHalo.rotation.x = Math.PI * 0.46;
    hairHalo.position.set(0, 0.088, 0.012);
    headPivot.add(hairHalo);
    // Soft side-locks framing cheeks
    for (const side of [-1, 1]) {
        const sideLock = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.26, 6), hairMat);
        sideLock.rotation.x = Math.PI;
        sideLock.position.set(side * 0.142, -0.07, -0.02);
        headPivot.add(sideLock);
    }
    // 5 Layered Articulated Long Hair Strands anchored CLEANLY behind the back
    const hairStrands = [];
    const strandConfigs = [
        { x: -0.105, z: 0.145, len: 0.5, w: 0.088, phase: 0.0, splayZ: -0.1 },
        { x: -0.052, z: 0.165, len: 0.56, w: 0.096, phase: 0.45, splayZ: -0.04 },
        { x: 0.0, z: 0.172, len: 0.58, w: 0.1, phase: 0.9, splayZ: 0.0 },
        { x: 0.052, z: 0.165, len: 0.56, w: 0.096, phase: 1.35, splayZ: 0.04 },
        { x: 0.105, z: 0.145, len: 0.5, w: 0.088, phase: 1.8, splayZ: 0.1 },
    ];
    strandConfigs.forEach((cfg) => {
        const upperPivot = new THREE.Group();
        upperPivot.position.set(cfg.x, -0.01, cfg.z);
        const upperSeg = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, cfg.len * 0.5, 0.032), hairMat);
        upperSeg.position.y = -cfg.len * 0.25;
        upperPivot.add(upperSeg);
        const lowerPivot = new THREE.Group();
        lowerPivot.position.y = -cfg.len * 0.48;
        const lowerSeg = new THREE.Mesh(new THREE.ConeGeometry(cfg.w * 0.56, cfg.len * 0.56, 6), hairMat);
        lowerSeg.rotation.x = Math.PI;
        lowerSeg.position.y = -cfg.len * 0.27;
        lowerPivot.add(lowerSeg);
        upperPivot.add(lowerPivot);
        headPivot.add(upperPivot);
        hairStrands.push({ upperPivot, lowerPivot, phase: cfg.phase, splayZ: cfg.splayZ });
    });
    // Standing on the left-side hill sidewalk near the crossing, facing the Shonan sea (-Z)
    const px = -2.25;
    const pz = 3.15;
    root.position.set(px, getHillY(pz), pz);
    root.rotation.y = 0.22;
    let hairPhase = 0;
    function update(dt, elapsed, windStrength) {
        hairPhase += dt * (2.4 + windStrength * 4.2);
        bodyPivot.position.y = 0.68 + Math.sin(elapsed * 2.1) * 0.008;
        headPivot.rotation.y = Math.sin(elapsed * 0.75) * 0.11;
        headPivot.rotation.x = 0.04 + Math.sin(elapsed * 1.1) * 0.025;
        const backClearance = -(0.22 + windStrength * 0.34);
        const sideSweep = 0.08 + windStrength * 0.78;
        hairStrands.forEach((s) => {
            const waveUpper = Math.sin(hairPhase - s.phase);
            const waveLower = Math.sin(hairPhase - s.phase - 0.85);
            s.upperPivot.rotation.x = backClearance - Math.abs(waveUpper) * (0.04 + windStrength * 0.09);
            s.upperPivot.rotation.z =
                sideSweep + s.splayZ + waveUpper * (0.04 + windStrength * 0.16);
            s.lowerPivot.rotation.x = -(0.06 + windStrength * 0.16) + waveLower * 0.06;
            s.lowerPivot.rotation.z =
                0.05 + windStrength * 0.34 + waveLower * (0.06 + windStrength * 0.2);
        });
        scarfPivot.rotation.z =
            0.06 + windStrength * 0.55 + Math.sin(hairPhase * 1.1) * (0.04 + windStrength * 0.14);
        scarfPivot.rotation.x = 0.06 + windStrength * 0.18;
        skirtPivot.rotation.z =
            windStrength * 0.06 + Math.sin(hairPhase * 0.8) * (0.015 + windStrength * 0.03);
    }
    return { root, update };
}
/**
 * Builds a sculpted, distinct anime coastal tourist (乱入游客).
 */
function buildPhotobombTourist({ style = 'selfie_girl', } = {}) {
    const root = new THREE.Group();
    const skinMat = createAnimeToonMaterial({ color: 0xffe2ca, gradient: TOON_GRADIENT_3 });
    const whiteMat = createAnimeToonMaterial({ color: 0xfffef8, gradient: TOON_GRADIENT_3 });
    const darkMat = createAnimeToonMaterial({ color: 0x1e283b, gradient: TOON_GRADIENT_3 });
    const palettes = {
        selfie_girl: {
            top: 0xff6b5c,
            bottom: 0x385e96,
            hair: 0x4a2f24,
            hat: 0xf7dc8b,
            hatRibbon: 0xe64553,
            bag: 0x2f9473,
            shoe: 0xfff8ee,
            isSkirt: true,
        },
        camera_boy: {
            top: 0x45b0e8,
            bottom: 0xd9c29c,
            hair: 0x252c3d,
            hat: 0x2e4c7d,
            hatRibbon: 0xfff8ee,
            bag: 0xe89035,
            shoe: 0x3b485e,
            isSkirt: false,
        },
        surfer_youth: {
            top: 0xffd045,
            bottom: 0x254878,
            hair: 0x3b2c20,
            hat: 0xff6f82,
            hatRibbon: 0xfffef8,
            bag: 0x3b4c68,
            shoe: 0x2f3b4f,
            isSkirt: false,
        },
    };
    const pal = palettes[style];
    const topMat = createAnimeToonMaterial({ color: pal.top, gradient: TOON_GRADIENT_3 });
    const bottomMat = createAnimeToonMaterial({ color: pal.bottom, gradient: TOON_GRADIENT_3 });
    const hairMat = createAnimeToonMaterial({ color: pal.hair, gradient: TOON_GRADIENT_3 });
    const hatMat = createAnimeToonMaterial({ color: pal.hat, gradient: TOON_GRADIENT_3 });
    const ribbonMat = createAnimeToonMaterial({ color: pal.hatRibbon, gradient: TOON_GRADIENT_3 });
    const bagMat = createAnimeToonMaterial({ color: pal.bag, gradient: TOON_GRADIENT_3 });
    const shoeMat = createAnimeToonMaterial({ color: pal.shoe, gradient: TOON_GRADIENT_3 });
    function makeLeg(xSign) {
        const legPivot = new THREE.Group();
        legPivot.position.set(xSign * 0.095, 0.72, 0);
        const shortLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.24, 10), bottomMat);
        shortLeg.position.y = -0.12;
        addInkOutline(shortLeg, 0.008);
        legPivot.add(shortLeg);
        const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.44, 10), skinMat);
        calf.position.y = -0.44;
        calf.castShadow = true;
        addInkOutline(calf, 0.007);
        legPivot.add(calf);
        const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.042, 0.09, 10), whiteMat);
        sock.position.y = -0.64;
        legPivot.add(sock);
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.075, 0.2), shoeMat);
        shoe.position.set(0, -0.685, -0.03);
        addInkOutline(shoe, 0.007);
        legPivot.add(shoe);
        return legPivot;
    }
    const legL = makeLeg(-1);
    const legR = makeLeg(1);
    root.add(legL, legR);
    const upperBody = new THREE.Group();
    upperBody.position.y = 0.72;
    root.add(upperBody);
    if (pal.isSkirt) {
        const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.25, 0.32, 14), bottomMat);
        skirt.position.y = 0.04;
        skirt.castShadow = true;
        addInkOutline(skirt, 0.011);
        upperBody.add(skirt);
    }
    else {
        const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.17, 0.18, 12), bottomMat);
        hips.position.y = 0.06;
        upperBody.add(hips);
    }
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.145, 0.48, 14), topMat);
    torso.position.y = 0.36;
    torso.castShadow = true;
    addInkOutline(torso, 0.012);
    upperBody.add(torso);
    const collarTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.07, 10), whiteMat);
    collarTrim.position.set(0, 0.58, -0.02);
    upperBody.add(collarTrim);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.1, 10), skinMat);
    neck.position.y = 0.65;
    upperBody.add(neck);
    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.16), bagMat);
    backpack.position.set(0, 0.38, 0.24);
    backpack.castShadow = true;
    addInkOutline(backpack, 0.011);
    upperBody.add(backpack);
    const bagPocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.05), whiteMat);
    bagPocket.position.set(0, 0.29, 0.33);
    upperBody.add(bagPocket);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.142, 14, 12), skinMat);
    head.position.y = 0.79;
    head.castShadow = true;
    upperBody.add(head);
    const hairDome = new THREE.Mesh(new THREE.SphereGeometry(0.162, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.68), hairMat);
    hairDome.position.set(0, 0.805, 0.01);
    addInkOutline(hairDome, 0.009);
    upperBody.add(hairDome);
    if (style === 'selfie_girl') {
        for (const s of [-1, 1]) {
            const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.032, 0.24, 8), hairMat);
            bob.position.set(s * 0.135, 0.69, 0.03);
            upperBody.add(bob);
        }
        const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.3, 0.03, 16), hatMat);
        hatBrim.position.y = 0.92;
        addInkOutline(hatBrim, 0.009);
        upperBody.add(hatBrim);
        const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.16, 0.11, 14), hatMat);
        hatCrown.position.y = 0.985;
        addInkOutline(hatCrown, 0.009);
        upperBody.add(hatCrown);
        const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.164, 0.032, 14), ribbonMat);
        hatBand.position.y = 0.948;
        upperBody.add(hatBand);
    }
    else if (style === 'camera_boy') {
        const capCrown = new THREE.Mesh(new THREE.SphereGeometry(0.168, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hatMat);
        capCrown.position.y = 0.83;
        addInkOutline(capCrown, 0.009);
        upperBody.add(capCrown);
        const capVisor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.18), hatMat);
        capVisor.position.set(0, 0.84, -0.17);
        capVisor.rotation.x = 0.12;
        upperBody.add(capVisor);
        const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.09), darkMat);
        camBody.position.set(0, 0.36, -0.19);
        upperBody.add(camBody);
        const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.08, 12), darkMat);
        camLens.rotation.x = Math.PI * 0.5;
        camLens.position.set(0, 0.36, -0.25);
        upperBody.add(camLens);
    }
    else {
        const bucketBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.07, 14), hatMat);
        bucketBrim.position.y = 0.9;
        addInkOutline(bucketBrim, 0.009);
        upperBody.add(bucketBrim);
        const bucketTop = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.165, 0.11, 14), hatMat);
        bucketTop.position.y = 0.96;
        upperBody.add(bucketTop);
    }
    function makeArm(xSign) {
        const armPivot = new THREE.Group();
        armPivot.position.set(xSign * 0.21, 0.54, 0);
        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.17, 10), topMat);
        sleeve.position.y = -0.07;
        addInkOutline(sleeve, 0.008);
        armPivot.add(sleeve);
        const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.36, 10), skinMat);
        forearm.position.y = -0.29;
        addInkOutline(forearm, 0.007);
        armPivot.add(forearm);
        return armPivot;
    }
    const armL = makeArm(-1);
    const armR = makeArm(1);
    upperBody.add(armL, armR);
    if (style === 'selfie_girl') {
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 6), darkMat);
        stick.position.set(0, -0.44, -0.24);
        stick.rotation.x = 0.9;
        armR.add(stick);
        const phone = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.026), darkMat);
        phone.position.set(0, -0.6, -0.5);
        addInkOutline(phone, 0.007);
        armR.add(phone);
        armR.rotation.x = -1.05;
    }
    else if (style === 'surfer_youth') {
        const board = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 1.35, 6, 12), createAnimeToonMaterial({ color: 0x35d6e6, gradient: TOON_GRADIENT_3 }));
        board.scale.set(0.28, 1.0, 1.15);
        board.rotation.x = Math.PI * 0.48;
        board.position.set(0.1, -0.24, -0.08);
        board.castShadow = true;
        addInkOutline(board, 0.012);
        armR.add(board);
        const boardStripe = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 1.42), whiteMat);
        boardStripe.position.set(0.1, -0.24, -0.08);
        armR.add(boardStripe);
        armR.rotation.x = -0.32;
    }
    return { root, upperBody, legL, legR, armL, armR, style };
}
/**
 * Animated anime sea-breeze wind-streak ribbons sweeping across the crossing during the gust!
 */
function buildWindStreaks() {
    const group = new THREE.Group();
    const streaks = [];
    const baseMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
    });
    for (let i = 0; i < 8; i++) {
        const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-2.4, 0, 0),
            new THREE.Vector3(-0.8, 0.22, 0.1),
            new THREE.Vector3(0.8, -0.1, -0.05),
            new THREE.Vector3(2.4, 0.18, 0.08),
        ]);
        const geo = new THREE.TubeGeometry(curve, 16, 0.022, 4, false);
        const mesh = new THREE.Mesh(geo, baseMat.clone());
        const baseY = 1.15 + (i % 4) * 0.65;
        const baseZ = 1.6 + (i % 3) * 1.4;
        mesh.position.set(-10 + i * 2.8, baseY, baseZ);
        group.add(mesh);
        streaks.push({ mesh, speed: 9.5 + (i % 3) * 2.2, baseY, phase: i * 1.1 });
    }
    function update(dt, elapsed, windStrength) {
        streaks.forEach((s) => {
            s.mesh.position.x += s.speed * (0.4 + windStrength * 1.2) * dt;
            if (s.mesh.position.x > 10)
                s.mesh.position.x = -10;
            s.mesh.position.y = s.baseY + Math.sin(elapsed * 4.5 + s.phase) * 0.18;
            s.mesh.material.opacity = windStrength * 0.58;
        });
    }
    return { group, update };
}
export function createGameplayActorsSystem() {
    const group = new THREE.Group();
    group.name = 'gameplay_actors';
    // 1. Hero wind-blown anime passerby
    const passerby = buildWindBlownPasserby();
    group.add(passerby.root);
    // 2. Wind-streak anime ribbons
    const windStreaks = buildWindStreaks();
    group.add(windStreaks.group);
    // 3. Photobombing tourists strolling across foreground / crossing zones
    const touristSpecs = [
        {
            actor: buildPhotobombTourist({ style: 'selfie_girl' }),
            z: 6.2,
            minX: -5.2,
            maxX: 5.2,
            speed: 1.55,
            x: -4.2,
            dir: 1,
            pauseTimer: 0,
            pauseAtX: 0.4,
            name: '自拍游客',
        },
        {
            actor: buildPhotobombTourist({ style: 'camera_boy' }),
            z: 9.8,
            minX: -5.0,
            maxX: 5.0,
            speed: 1.25,
            x: 4.4,
            dir: -1,
            pauseTimer: 0,
            pauseAtX: -0.9,
            name: '相机少年',
        },
        {
            actor: buildPhotobombTourist({ style: 'surfer_youth' }),
            z: -2.65,
            minX: -9.5,
            maxX: 9.5,
            speed: 1.75,
            x: 7.5,
            dir: -1,
            pauseTimer: 0,
            pauseAtX: 1.2,
            name: '冲浪青年',
        },
    ];
    touristSpecs.forEach((t) => {
        t.actor.root.position.set(t.x, getHillY(t.z), t.z);
        group.add(t.actor.root);
    });
    // Live wind gust state (synced to Enoden train nose approaching sea-horizon centerline!)
    const windState = {
        strength: 0.0,
        isPeak: false,
    };
    function update(dt, elapsed, trainNoseX, trainVisible) {
        let targetWind = 0.08 + 0.06 * Math.sin(elapsed * 1.3);
        if (trainVisible) {
            const distToCenter = Math.abs(trainNoseX);
            if (distToCenter < 9.5) {
                const gustCurve = Math.exp(-(distToCenter * distToCenter) / 14.0);
                targetWind = Math.max(targetWind, 0.2 + gustCurve * 0.85);
            }
        }
        windState.strength += (targetWind - windState.strength) * Math.min(1, dt * 8.5);
        windState.isPeak = windState.strength > 0.68;
        passerby.update(dt, elapsed, windState.strength);
        windStreaks.update(dt, elapsed, Math.max(0, windState.strength - 0.25) * 1.3);
        touristSpecs.forEach((t, idx) => {
            if (t.pauseTimer > 0) {
                t.pauseTimer -= dt;
                t.actor.root.rotation.y = Math.PI;
                t.actor.legL.rotation.x *= 0.85;
                t.actor.legR.rotation.x *= 0.85;
                t.actor.armL.rotation.x *= 0.85;
                t.actor.upperBody.position.y = 0.72 + Math.sin(elapsed * 2.5 + idx) * 0.008;
            }
            else {
                const prevX = t.x;
                t.x += t.dir * t.speed * dt;
                if (t.x > t.maxX) {
                    t.x = t.maxX;
                    t.dir = -1;
                }
                else if (t.x < t.minX) {
                    t.x = t.minX;
                    t.dir = 1;
                }
                if ((prevX - t.pauseAtX) * (t.x - t.pauseAtX) <= 0 &&
                    Math.sin(elapsed * 0.7 + idx * 2.1) > 0.2) {
                    t.pauseTimer = 1.35;
                }
                t.actor.root.position.set(t.x, getHillY(t.z), t.z);
                t.actor.root.rotation.y = t.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
                const stride = Math.sin(elapsed * 6.8 + idx * 1.9) * 0.42;
                t.actor.legL.rotation.x = stride;
                t.actor.legR.rotation.x = -stride;
                t.actor.armL.rotation.x = -stride * 0.65;
                if (t.actor.style === 'camera_boy') {
                    t.actor.armR.rotation.x = stride * 0.65;
                }
                t.actor.upperBody.position.y =
                    0.72 + Math.abs(Math.sin(elapsed * 6.8 + idx * 1.9)) * 0.025;
            }
        });
    }
    function getTouristPositions() {
        return touristSpecs.map((t) => ({
            name: t.name,
            pos: t.actor.root.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
        }));
    }
    return {
        group,
        windState,
        passerbyRoot: passerby.root,
        update,
        getTouristPositions,
    };
}
