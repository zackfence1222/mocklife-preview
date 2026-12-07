import * as THREE from 'three/webgpu';
import { TOON_GRADIENT_3, TOON_GRADIENT_SOFT, addInkOutline, createAnimeToonMaterial, createCometTrailMaterial, } from '../shaders/animeShaders.mjs';
import { createAsphaltRoadTexture, createBlockWallTexture, createHouseFacadeTexture, createRoofTileTexture, createStoneRetainingWallTexture, createVendingMachineTexture, } from '../utils/animeTextures.mjs';
import { getStairHeightAtZ } from './sugaStaircase.mjs';
function createTokyoHouse({ w = 5.4, h = 6.2, d = 5.8, wallColor = '#f4efe6', roofColor = '#46546c', roofLine = '#2b3446', floors = 2, hasBalcony = true, isFlatRoof = false, windowGlowMats = [], }) {
    const house = new THREE.Group();
    const facadeTex = createHouseFacadeTexture({
        wallColor,
        floors,
        cols: w > 6 ? 4 : 3,
        windowGlow: false,
    });
    const facadeEmissiveTex = createHouseFacadeTexture({
        floors,
        cols: w > 6 ? 4 : 3,
        emissiveOnly: true,
    });
    const wallMat = createAnimeToonMaterial({
        color: 0xffffff,
        map: facadeTex,
        gradient: TOON_GRADIENT_3,
        emissive: 0xffc270,
        emissiveIntensity: 0.0,
    });
    wallMat.emissiveMap = facadeEmissiveTex;
    windowGlowMats.push(wallMat);
    const solidWallMat = createAnimeToonMaterial({
        color: new THREE.Color(wallColor),
        gradient: TOON_GRADIENT_3,
    });
    const roofTex = createRoofTileTexture(roofColor, roofLine);
    const roofMat = createAnimeToonMaterial({
        color: 0xffffff,
        map: roofTex,
        gradient: TOON_GRADIENT_3,
    });
    const metalMat = createAnimeToonMaterial({
        color: 0x5c6473,
        gradient: TOON_GRADIENT_3,
    });
    // Main building volume (razor-sharp emissiveMap aligned to exact window panes!)
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [wallMat, wallMat, solidWallMat, solidWallMat, wallMat, wallMat]);
    body.position.y = h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    addInkOutline(body, 0.032, 0x251e34);
    house.add(body);
    // Roof (Japanese pitched kawara roof with overhanging eaves & ridge beam, or Tokyo apartment flat parapet)
    if (isFlatRoof) {
        const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.48, d + 0.28), solidWallMat);
        parapet.position.y = h + 0.24;
        parapet.castShadow = true;
        addInkOutline(parapet, 0.024, 0x251e34);
        house.add(parapet);
        // Rooftop water tank + piping + AC condenser unit
        const unit = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.78, 0.92), metalMat);
        unit.position.set(w * 0.22, h + 0.68, -d * 0.18);
        addInkOutline(unit, 0.015, 0x232533);
        house.add(unit);
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.95, 10), solidWallMat);
        tank.position.set(-w * 0.24, h + 0.75, -d * 0.12);
        addInkOutline(tank, 0.015, 0x251e34);
        house.add(tank);
    }
    else {
        // Overhanging wooden soffit/eaves (軒)
        const eaves = new THREE.Mesh(new THREE.BoxGeometry(w + 0.72, 0.14, d + 0.72), metalMat);
        eaves.position.y = h + 0.04;
        eaves.castShadow = true;
        house.add(eaves);
        const roofH = 1.75;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, roofH, 4), roofMat);
        roof.position.y = h + roofH * 0.5 + 0.02;
        roof.rotation.y = Math.PI * 0.25;
        roof.scale.set((w / Math.max(w, d)) * 1.10, 1.0, (d / Math.max(w, d)) * 1.10);
        roof.castShadow = true;
        roof.receiveShadow = true;
        addInkOutline(roof, 0.03, 0x1d1c2e);
        house.add(roof);
        // Decorative roof ridge cap (棟瓦)
        const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.55), metalMat);
        ridge.position.y = h + roofH + 0.04;
        house.add(ridge);
    }
    // Corner vertical rain downspouts (雨樋)
    for (const sx of [-1, 1]) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, h, 6), metalMat);
        pipe.position.set(sx * (w * 0.5 + 0.04), h * 0.5, d * 0.5 + 0.02);
        house.add(pipe);
    }
    // Ground-floor Japanese Genkan entrance canopy & wood sliding door
    const woodMat = createAnimeToonMaterial({ color: 0x7c5439, gradient: TOON_GRADIENT_3 });
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.05, 0.08), woodMat);
    door.position.set(-w * 0.22, 1.04, d * 0.5 + 0.03);
    addInkOutline(door, 0.012, 0x241712);
    house.add(door);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.10, 0.72), metalMat);
    canopy.position.set(-w * 0.22, 2.18, d * 0.5 + 0.36);
    canopy.castShadow = true;
    house.add(canopy);
    // Second-floor balcony + vertical railing pickets + detailed AC unit + laundry pole
    if (hasBalcony && floors >= 2) {
        const balY = h * 0.52;
        const balW = w * 0.70;
        const balDeck = new THREE.Mesh(new THREE.BoxGeometry(balW, 0.14, 0.90), solidWallMat);
        balDeck.position.set(0, balY, d * 0.5 + 0.45);
        balDeck.castShadow = true;
        house.add(balDeck);
        // Top handrail + vertical metal pickets
        const topBar = new THREE.Mesh(new THREE.BoxGeometry(balW, 0.06, 0.06), metalMat);
        topBar.position.set(0, balY + 0.88, d * 0.5 + 0.86);
        house.add(topBar);
        const picketCount = 7;
        for (let p = 0; p < picketCount; p++) {
            const px = -balW * 0.46 + (p / (picketCount - 1)) * (balW * 0.92);
            const picket = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.84, 0.04), metalMat);
            picket.position.set(px, balY + 0.44, d * 0.5 + 0.86);
            house.add(picket);
        }
        // Detailed AC outdoor unit (室外機) with dark circular fan grille & wall conduit
        const ac = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.56, 0.34), solidWallMat);
        ac.position.set(w * 0.24, balY + 0.35, d * 0.5 + 0.32);
        addInkOutline(ac, 0.014, 0x2a2736);
        house.add(ac);
        const fanGrille = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 12), metalMat);
        fanGrille.rotation.x = Math.PI * 0.5;
        fanGrille.position.set(w * 0.20, balY + 0.35, d * 0.5 + 0.50);
        house.add(fanGrille);
        // Laundry pole (物干し竿) with 2 pastel hanging shirts/towels
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, balW * 0.72, 6), metalMat);
        pole.rotation.z = Math.PI * 0.5;
        pole.position.set(-w * 0.08, balY + 1.32, d * 0.5 + 0.56);
        house.add(pole);
        const clothColors = [0xffffff, 0xb8e0ff, 0xffd6e6];
        for (let c = 0; c < 2; c++) {
            const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.03), createAnimeToonMaterial({
                color: clothColors[(floors + c) % clothColors.length] ?? 0xffffff,
                gradient: TOON_GRADIENT_SOFT,
            }));
            cloth.position.set(-w * 0.18 + c * 0.52, balY + 1.04, d * 0.5 + 0.56);
            cloth.rotation.x = 0.08;
            house.add(cloth);
        }
    }
    return house;
}
function createUtilityPole(lampGlowMats) {
    const poleGroup = new THREE.Group();
    const concreteMat = createAnimeToonMaterial({ color: 0xb9b6b0, gradient: TOON_GRADIENT_3 });
    const darkMetal = createAnimeToonMaterial({ color: 0x3a3e48, gradient: TOON_GRADIENT_3 });
    const yellowBand = createAnimeToonMaterial({ color: 0xeec438, gradient: TOON_GRADIENT_SOFT });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 10.6, 10), concreteMat);
    pole.position.y = 5.3;
    pole.castShadow = true;
    addInkOutline(pole, 0.018, 0x241d31);
    poleGroup.add(pole);
    // Warning sleeve near base + vertical Tokyo street-name sign (新宿区 須賀町)
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.175, 1.1, 10), yellowBand);
    sleeve.position.y = 1.45;
    poleGroup.add(sleeve);
    const signPlate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 0.16), createAnimeToonMaterial({ color: 0x1f7a4c, gradient: TOON_GRADIENT_SOFT }));
    signPlate.position.set(-0.17, 2.75, 0);
    poleGroup.add(signPlate);
    // Crossarms & ceramic insulators
    for (const armY of [9.6, 8.6]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.09, 0.09), darkMetal);
        arm.position.y = armY;
        poleGroup.add(arm);
        for (const ix of [-0.72, 0.0, 0.72]) {
            const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.14, 8), concreteMat);
            ins.position.set(ix, armY + 0.1, 0);
            poleGroup.add(ins);
        }
    }
    // Cylindrical pole transformer
    const trans = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.88, 12), concreteMat);
    trans.position.set(0.32, 7.6, 0);
    addInkOutline(trans, 0.015, 0x241d31);
    poleGroup.add(trans);
    // Streetlamp arm & warm twilight bulb
    const lampArm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.06), darkMetal);
    lampArm.position.set(-0.55, 6.2, 0);
    poleGroup.add(lampArm);
    const lampGlow = new THREE.MeshBasicMaterial({ color: 0xffe49c });
    lampGlowMats.push(lampGlow);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.20), lampGlow);
    bulb.position.set(-0.98, 6.12, 0);
    poleGroup.add(bulb);
    return poleGroup;
}
function createOverheadWire(p1, p2, sag, wireMat) {
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
    const geo = new THREE.TubeGeometry(curve, 18, 0.016, 5, false);
    return new THREE.Mesh(geo, wireMat);
}
function createJapaneseBicycle(frameColor = 0x3b8ac4) {
    const bike = new THREE.Group();
    bike.name = 'mamachari_bicycle';
    const frameMat = createAnimeToonMaterial({ color: frameColor, gradient: TOON_GRADIENT_3 });
    const tireMat = createAnimeToonMaterial({ color: 0x24262e, gradient: TOON_GRADIENT_3 });
    const chromeMat = createAnimeToonMaterial({ color: 0xd8dee8, gradient: TOON_GRADIENT_SOFT });
    const leatherMat = createAnimeToonMaterial({ color: 0x5c3a28, gradient: TOON_GRADIENT_3 });
    // Front & rear wheels (tires + rims + hub)
    for (const wz of [-0.52, 0.52]) {
        const tire = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.032, 8, 18), tireMat);
        tire.rotation.y = Math.PI * 0.5;
        tire.position.set(0, 0.34, wz);
        tire.castShadow = true;
        addInkOutline(tire, 0.008, 0x181522);
        bike.add(tire);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.012, 6, 16), chromeMat);
        rim.rotation.y = Math.PI * 0.5;
        rim.position.set(0, 0.34, wz);
        bike.add(rim);
    }
    // Tubular step-through frame
    const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 6), frameMat);
    downTube.position.set(0, 0.52, 0.04);
    downTube.rotation.x = 1.15;
    bike.add(downTube);
    const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.58, 6), frameMat);
    seatTube.position.set(0, 0.62, -0.22);
    seatTube.rotation.x = -0.22;
    bike.add(seatTube);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6), frameMat);
    fork.position.set(0, 0.68, 0.45);
    fork.rotation.x = -0.22;
    bike.add(fork);
    // Handlebars & saddle
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.52, 6), chromeMat);
    bar.rotation.z = Math.PI * 0.5;
    bar.position.set(0, 1.02, 0.38);
    bike.add(bar);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.26), leatherMat);
    saddle.position.set(0, 0.92, -0.28);
    bike.add(saddle);
    // Front wire basket (signature Japanese mamachari detail)
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.24), chromeMat);
    basket.position.set(0, 0.86, 0.56);
    addInkOutline(basket, 0.008, 0x262838);
    bike.add(basket);
    return bike;
}
function createPottedPlant(scale = 1.0, flowerColor = 0xff8cb8) {
    const g = new THREE.Group();
    const potMat = createAnimeToonMaterial({ color: 0xc26c48, gradient: TOON_GRADIENT_3 });
    const leafMat = createAnimeToonMaterial({ color: 0x3f9654, gradient: TOON_GRADIENT_SOFT });
    const flMat = createAnimeToonMaterial({ color: flowerColor, gradient: TOON_GRADIENT_SOFT });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.16 * scale, 0.34 * scale, 10), potMat);
    pot.position.y = 0.17 * scale;
    pot.castShadow = true;
    addInkOutline(pot, 0.01, 0x2e1a18);
    g.add(pot);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 * scale, 1), leafMat);
    bush.position.y = 0.48 * scale;
    bush.scale.set(1.1, 0.95, 1.1);
    addInkOutline(bush, 0.012, 0x1a3622);
    g.add(bush);
    for (let i = 0; i < 3; i++) {
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.065 * scale, 8, 8), flMat);
        fl.position.set(Math.cos(i * 2.1) * 0.14 * scale, 0.64 * scale, Math.sin(i * 2.1) * 0.14 * scale);
        g.add(fl);
    }
    return g;
}
function createConvexMirror() {
    const g = new THREE.Group();
    const poleMat = createAnimeToonMaterial({ color: 0xe68b28, gradient: TOON_GRADIENT_3 });
    const hoodMat = createAnimeToonMaterial({ color: 0xd94b26, gradient: TOON_GRADIENT_3 });
    const mirrorMat = new THREE.MeshStandardMaterial({
        color: 0xd8eeff,
        metalness: 0.85,
        roughness: 0.12,
    });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 3.1, 8), poleMat);
    post.position.y = 1.55;
    post.castShadow = true;
    addInkOutline(post, 0.01, 0x2b1d28);
    g.add(post);
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), mirrorMat);
    mirror.position.set(0, 2.92, 0.14);
    mirror.rotation.x = Math.PI * 0.5;
    g.add(mirror);
    const hood = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 8, 20), hoodMat);
    hood.position.set(0, 2.92, 0.14);
    addInkOutline(hood, 0.012, 0x2b1522);
    g.add(hood);
    return g;
}
function buildSplittingComet() {
    const cometGroup = new THREE.Group();
    cometGroup.name = 'splitting_comet_easter_egg';
    const mainMat = createCometTrailMaterial();
    const splitMat = createCometTrailMaterial();
    splitMat.uniforms.uPrimaryColor.value.setHex(0xffb8e6);
    splitMat.uniforms.uSecondaryColor.value.setHex(0x8a64ff);
    // Main sweeping comet ribbon framed cleanly in the upper-right sky of the iconic top-down vista!
    const mainCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-42, 48, 165),
        new THREE.Vector3(-12, 39, 170),
        new THREE.Vector3(18, 30, 168),
        new THREE.Vector3(46, 21, 162),
    ]);
    const mainGeo = new THREE.TubeGeometry(mainCurve, 44, 1.85, 6, false);
    const mainMesh = new THREE.Mesh(mainGeo, mainMat);
    cometGroup.add(mainMesh);
    // Splitting fragment ribbon diverging gracefully downward-right
    const splitCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4, 36, 169),
        new THREE.Vector3(16, 26, 166),
        new THREE.Vector3(34, 17, 162),
        new THREE.Vector3(50, 10, 158),
    ]);
    const splitGeo = new THREE.TubeGeometry(splitCurve, 32, 1.15, 6, false);
    const splitMesh = new THREE.Mesh(splitGeo, splitMat);
    cometGroup.add(splitMesh);
    // Glowing comet nucleus star-cores
    const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
    });
    const headMain = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 14), coreMat);
    headMain.position.set(46, 21, 162);
    cometGroup.add(headMain);
    const headSplit = new THREE.Mesh(new THREE.SphereGeometry(1.25, 12, 12), coreMat);
    headSplit.position.set(50, 10, 158);
    cometGroup.add(headSplit);
    // Generous invisible hitbox for mobile tap discovery of the Comet Easter Egg
    const hitMesh = new THREE.Mesh(new THREE.SphereGeometry(26, 10, 10), new THREE.MeshBasicMaterial({ visible: false }));
    hitMesh.position.set(22, 27, 165);
    hitMesh.userData = { easterEggId: 'splitting_comet', label: '分裂彗星尾迹' };
    cometGroup.add(hitMesh);
    return {
        group: cometGroup,
        materials: [mainMat, splitMat],
        coreMat,
        hitMesh,
    };
}
export function buildYotsuyaTown() {
    const root = new THREE.Group();
    root.name = 'yotsuya_town_root';
    const windowGlowMats = [];
    const lampGlowMats = [];
    const roadTex = createAsphaltRoadTexture();
    const blockWallTex = createBlockWallTexture();
    const stoneWallTex = createStoneRetainingWallTexture();
    const vendingTex = createVendingMachineTexture();
    const roadMat = createAnimeToonMaterial({ color: 0xffffff, map: roadTex, gradient: TOON_GRADIENT_3 });
    const groundMat = createAnimeToonMaterial({ color: 0xc8c4be, gradient: TOON_GRADIENT_3 });
    const blockWallMat = createAnimeToonMaterial({ color: 0xf0ece5, map: blockWallTex, gradient: TOON_GRADIENT_3 });
    const retainWallMat = createAnimeToonMaterial({ color: 0xdad5cc, map: stoneWallTex, gradient: TOON_GRADIENT_3 });
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x201c2d });
    // Main Yotsuya narrow lane extending forward (+Z) from stair base
    const roadGeo = new THREE.PlaneGeometry(7.2, 62, 1, 16);
    roadGeo.rotateX(-Math.PI * 0.5);
    const posAttr = roadGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
        const z = posAttr.getZ(i) + 31;
        posAttr.setZ(i, z);
        posAttr.setY(i, getStairHeightAtZ(z));
    }
    roadGeo.computeVertexNormals();
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.receiveShadow = true;
    root.add(road);
    // Cross-street & surrounding urban ground plane
    const baseGround = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), groundMat);
    baseGround.rotation.x = -Math.PI * 0.5;
    baseGround.position.set(0, -2.35, 95);
    baseGround.receiveShadow = true;
    root.add(baseGround);
    // Hillside retaining walls flanking the staircase (stepped back cleanly outside stair corridor)
    for (const s of [-1, 1]) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(9.6, 8.6, 18.0), retainWallMat);
        wall.position.set(s * 7.6, 1.9, -13.0);
        wall.castShadow = true;
        wall.receiveShadow = true;
        root.add(wall);
        // Concrete block fence (ブロック塀) along the stair sides
        const blockFence = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.25, 17.2), blockWallMat);
        blockFence.position.set(s * 2.28, 3.85, -9.2);
        blockFence.rotation.x = 0.36;
        blockFence.castShadow = true;
        blockFence.receiveShadow = true;
        addInkOutline(blockFence, 0.016, 0x2a2335);
        root.add(blockFence);
    }
    // Immediate flanking Yotsuya houses & apartments (carefully framed to create the iconic corridor!)
    const nearHouses = [
        // Left side looking down (x > 0)
        { x: 6.4, y: 3.1, z: -10.5, w: 6.4, h: 6.4, d: 7.2, wallColor: '#f6f1e8', roofColor: '#485872', floors: 2, isFlatRoof: false },
        { x: 6.8, y: 0.4, z: -2.2, w: 6.8, h: 7.8, d: 6.6, wallColor: '#e9e4dc', roofColor: '#5a4e4a', floors: 3, isFlatRoof: true },
        { x: 7.4, y: -0.3, z: 7.4, w: 6.4, h: 6.6, d: 6.8, wallColor: '#f2eadc', roofColor: '#5c4b47', floors: 2, isFlatRoof: false },
        { x: 8.2, y: -0.8, z: 16.5, w: 7.4, h: 8.8, d: 7.2, wallColor: '#e5e8ef', roofColor: '#445168', floors: 3, isFlatRoof: true },
        { x: 8.8, y: -1.3, z: 26.8, w: 7.0, h: 6.5, d: 6.6, wallColor: '#f4eee2', roofColor: '#665047', floors: 2, isFlatRoof: false },
        // Right side looking down (x < 0)
        { x: -6.5, y: 3.0, z: -11.0, w: 6.2, h: 6.2, d: 7.0, wallColor: '#f3ede3', roofColor: '#404d66', floors: 2, isFlatRoof: false },
        { x: -6.7, y: 0.3, z: -1.8, w: 6.5, h: 7.4, d: 6.8, wallColor: '#ebe6df', roofColor: '#4c5970', floors: 3, isFlatRoof: true },
        { x: -7.2, y: -0.3, z: 8.2, w: 6.4, h: 6.0, d: 6.4, wallColor: '#f6efe4', roofColor: '#6b4f46', floors: 2, isFlatRoof: false },
        { x: -8.0, y: -0.9, z: 17.8, w: 7.2, h: 9.2, d: 7.4, wallColor: '#e4e9f0', roofColor: '#3f4b61', floors: 3, isFlatRoof: true },
        { x: -8.6, y: -1.4, z: 28.0, w: 6.8, h: 6.8, d: 6.8, wallColor: '#f1e9dc', roofColor: '#4a5a72', floors: 2, isFlatRoof: false },
    ];
    for (const cfg of nearHouses) {
        const hMesh = createTokyoHouse({ ...cfg, windowGlowMats });
        hMesh.position.set(cfg.x, cfg.y, cfg.z);
        hMesh.rotation.y = cfg.x > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
        root.add(hMesh);
    }
    // Street-level Japanese Vending Machine tucked beside lower-right wall
    const vmGroup = new THREE.Group();
    const vmMat = createAnimeToonMaterial({ map: vendingTex, gradient: TOON_GRADIENT_SOFT });
    const vmSideMat = createAnimeToonMaterial({ color: 0xe6eef6, gradient: TOON_GRADIENT_3 });
    const vmBody = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.84, 0.72), [vmSideMat, vmSideMat, vmSideMat, vmSideMat, vmMat, vmSideMat]);
    vmBody.position.y = 0.92;
    vmBody.castShadow = true;
    addInkOutline(vmBody, 0.018, 0x20273b);
    vmGroup.add(vmBody);
    vmGroup.position.set(-2.95, getStairHeightAtZ(2.2), 2.2);
    vmGroup.rotation.y = Math.PI * 0.5;
    root.add(vmGroup);
    // Adjacent PET/Can Recycling Bin beside the vending machine
    const binGroup = new THREE.Group();
    const binMat = createAnimeToonMaterial({ color: 0xdce4ee, gradient: TOON_GRADIENT_3 });
    const binLidMat = createAnimeToonMaterial({ color: 0x2b74c4, gradient: TOON_GRADIENT_3 });
    const binBody = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.84, 0.42), binMat);
    binBody.position.y = 0.42;
    binBody.castShadow = true;
    addInkOutline(binBody, 0.012, 0x20273b);
    const binLid = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.12, 0.44), binLidMat);
    binLid.position.y = 0.88;
    binGroup.add(binBody, binLid);
    binGroup.position.set(-2.95, getStairHeightAtZ(3.15), 3.15);
    root.add(binGroup);
    // Parked Japanese Mamachari Commuter Bicycle along the lower lane
    const bike = createJapaneseBicycle(0x3a8ec9);
    bike.position.set(-2.85, getStairHeightAtZ(6.8), 6.8);
    bike.rotation.y = 0.18;
    bike.rotation.z = -0.10; // Resting gently on kickstand
    root.add(bike);
    // Neighborhood Wooden Noticeboard (町会掲示板) with colorful mini posters
    const boardGroup = new THREE.Group();
    const boardWood = createAnimeToonMaterial({ color: 0x6f4d36, gradient: TOON_GRADIENT_3 });
    const boardBack = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.75, 0.07), boardWood);
    boardBack.position.y = 1.48;
    addInkOutline(boardBack, 0.012, 0x241812);
    boardGroup.add(boardBack);
    const posterCols = [0xfff2c6, 0xd8f0ff, 0xffd9e8];
    for (let p = 0; p < 3; p++) {
        const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.44), createAnimeToonMaterial({ color: posterCols[p] ?? 0xfff2c6, gradient: TOON_GRADIENT_SOFT }));
        poster.position.set(-0.34 + p * 0.34, 1.48, 0.042);
        boardGroup.add(poster);
    }
    for (const lx of [-0.46, 0.46]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.85, 0.07), boardWood);
        leg.position.set(lx, 0.92, 0);
        boardGroup.add(leg);
    }
    boardGroup.position.set(3.05, getStairHeightAtZ(7.2), 7.2);
    boardGroup.rotation.y = -Math.PI * 0.5;
    root.add(boardGroup);
    // Street-side terracotta potted plants & manicured boxwood hedges along Yotsuya houses
    const potSpecs = [
        [-3.15, 4.4, 1.05, 0xff92be],
        [-3.20, 5.1, 0.85, 0x8cc2ff],
        [3.12, 2.8, 0.95, 0xffc86b],
        [3.18, 5.9, 1.0, 0xd69cff],
        [-3.15, 9.8, 1.1, 0xff8ab8],
        [3.22, 10.6, 0.95, 0x7cb8ff],
    ];
    for (const [px, pz, sc, fl] of potSpecs) {
        const pot = createPottedPlant(sc, fl);
        pot.position.set(px, getStairHeightAtZ(pz), pz);
        root.add(pot);
    }
    const hedgeMat = createAnimeToonMaterial({ color: 0x357c48, gradient: TOON_GRADIENT_3 });
    const hedgeSpecs = [
        [-3.35, 13.5, 4.2],
        [3.42, 14.2, 3.8],
    ];
    for (const [hx, hz, len] of hedgeSpecs) {
        const hedge = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.92, len), hedgeMat);
        hedge.position.set(hx, getStairHeightAtZ(hz) + 0.46, hz);
        hedge.castShadow = true;
        addInkOutline(hedge, 0.016, 0x193322);
        root.add(hedge);
    }
    // Curved Orange Convex Traffic Mirror at stair foot corner
    const mirror = createConvexMirror();
    mirror.position.set(2.55, getStairHeightAtZ(1.4), 1.4);
    mirror.rotation.y = -0.65;
    root.add(mirror);
    // Classic Japanese Red Postbox
    const postboxMat = createAnimeToonMaterial({ color: 0xd9302a, gradient: TOON_GRADIENT_3 });
    const postbox = new THREE.Group();
    const pbBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.72, 8), postboxMat);
    pbBase.position.y = 0.36;
    const pbHead = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.38), postboxMat);
    pbHead.position.y = 1.02;
    pbHead.castShadow = true;
    addInkOutline(pbHead, 0.015, 0x330c14);
    postbox.add(pbBase, pbHead);
    postbox.position.set(2.95, getStairHeightAtZ(4.8), 4.8);
    root.add(postbox);
    // Japanese Utility Poles & Overhead Power Cables (iconic anime Tokyo sky framing)
    const polePositions = [
        new THREE.Vector3(3.15, getStairHeightAtZ(0.6), 0.6),
        new THREE.Vector3(-3.35, getStairHeightAtZ(11.5), 11.5),
        new THREE.Vector3(3.35, getStairHeightAtZ(22.5), 22.5),
        new THREE.Vector3(-3.45, getStairHeightAtZ(33.5), 33.5),
    ];
    for (let i = 0; i < polePositions.length; i++) {
        const curr = polePositions[i];
        const pole = createUtilityPole(lampGlowMats);
        pole.position.copy(curr);
        if (curr.x < 0)
            pole.rotation.y = Math.PI;
        root.add(pole);
        if (i > 0) {
            const prev = polePositions[i - 1];
            for (const hOff of [9.6, 8.6]) {
                for (const xOff of [-0.55, 0.55]) {
                    const p1 = new THREE.Vector3(prev.x + xOff, prev.y + hOff, prev.z);
                    const p2 = new THREE.Vector3(curr.x + xOff, curr.y + hOff, curr.z);
                    root.add(createOverheadWire(p1, p2, 0.68, wireMat));
                }
            }
        }
    }
    // Mid-far Tokyo Rooftop Sea receding into Yotsuya valley (+Z = 38 .. 115)
    const townColors = ['#e8e3dc', '#dce2ec', '#f0e7dc', '#cfd8e6', '#e4dcd4'];
    const roofPalette = ['#4b5c78', '#68524a', '#3f4e66', '#5a6375', '#73584f'];
    let seed = 42;
    const rand = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
    };
    for (let i = 0; i < 64; i++) {
        const z = 38 + rand() * 88;
        const x = (rand() - 0.5) * 145;
        if (Math.abs(x) < 4.2 && z < 56)
            continue; // Keep Yotsuya lane open
        const bw = 4.8 + rand() * 5.8;
        const bd = 4.8 + rand() * 5.6;
        const bh = 5.5 + rand() * (z > 75 ? 14.0 : 8.5);
        const col = townColors[i % townColors.length] ?? '#e8e3dc';
        const rCol = roofPalette[i % roofPalette.length] ?? '#4b5c78';
        const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), createAnimeToonMaterial({ color: new THREE.Color(col), gradient: TOON_GRADIENT_SOFT }));
        bMesh.position.set(x, -2.35 + bh * 0.5, z);
        bMesh.receiveShadow = true;
        root.add(bMesh);
        if (i % 3 !== 0) {
            const rMesh = new THREE.Mesh(new THREE.ConeGeometry(Math.max(bw, bd) * 0.72, 1.5, 4), createAnimeToonMaterial({ color: new THREE.Color(rCol), gradient: TOON_GRADIENT_3 }));
            rMesh.position.set(x, -2.35 + bh + 0.72, z);
            rMesh.rotation.y = Math.PI * 0.25;
            root.add(rMesh);
        }
    }
    // Distant Shinjuku High-Rise Skyline Silhouette (+Z = 145 .. 195)
    const skylineMat = createAnimeToonMaterial({
        color: 0x7e94bc,
        gradient: TOON_GRADIENT_SOFT,
    });
    const skylineSpecs = [
        [-58, 36, 158, 12, 12],
        [-42, 48, 165, 14, 14],
        [-26, 29, 155, 11, 11],
        [-12, 44, 172, 13, 13],
        [16, 38, 162, 12, 12],
        [34, 54, 170, 14, 14],
        [52, 34, 158, 13, 13],
        [68, 42, 166, 12, 12],
    ];
    for (const [sx, sh, sz, sw, sd] of skylineSpecs) {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), skylineMat);
        tower.position.set(sx, -2.35 + sh * 0.5, sz);
        root.add(tower);
    }
    // Iconic NTT Docomo Yoyogi Building inspired stepped spire in far distance + aviation beacons
    const docomoGroup = new THREE.Group();
    const dBase = new THREE.Mesh(new THREE.BoxGeometry(10, 42, 10), skylineMat);
    dBase.position.y = 21;
    const dMid = new THREE.Mesh(new THREE.BoxGeometry(7.2, 16, 7.2), skylineMat);
    dMid.position.y = 48;
    const dSpire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 15, 4), skylineMat);
    dSpire.position.y = 63;
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b52 });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 8), beaconMat);
    beacon.position.y = 71;
    docomoGroup.add(dBase, dMid, dSpire, beacon);
    docomoGroup.position.set(3.5, -2.35, 178);
    root.add(docomoGroup);
    // Splitting Comet Easter Egg in the upper sky
    const comet = buildSplittingComet();
    root.add(comet.group);
    return {
        group: root,
        windowGlowMats,
        lampGlowMats,
        skylineMat,
        comet,
    };
}
