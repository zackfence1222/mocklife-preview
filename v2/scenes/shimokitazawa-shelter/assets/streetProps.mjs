import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, } from '../shaders/animeShaders.mjs';
import { createMangoBoxTexture, createVendingFrontTexture, createStickerGraffitiTexture, } from '../utils/proceduralTextures.mjs';
/**
 * Builds a stylized Japanese anime urban planter tree with branching trunk
 * and multi-tone layered cel-shaded foliage puffs.
 */
function buildAnimeStreetTree(swayTargets) {
    const tree = new THREE.Group();
    const trunkMat = createAnimeToonMaterial({ color: 0x5c4033, gradient: TOON_GRADIENT_3 });
    const soilMat = createAnimeToonMaterial({ color: 0x3a2a24, gradient: TOON_GRADIENT_3 });
    const woodBoxMat = createAnimeToonMaterial({ color: 0x8d5b3c, gradient: TOON_GRADIENT_3 });
    const leafDark = createAnimeToonMaterial({ color: 0x1e6b43, gradient: TOON_GRADIENT_3 });
    const leafMid = createAnimeToonMaterial({ color: 0x2fa35c, gradient: TOON_GRADIENT_3 });
    const leafBright = createAnimeToonMaterial({ color: 0x69db7c, gradient: TOON_GRADIENT_3 });
    // Wooden street planter box
    const planter = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.56, 1.15), woodBoxMat);
    planter.position.y = 0.28;
    planter.castShadow = true;
    addInkOutline(planter, 0.014);
    tree.add(planter);
    const soil = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.06, 1.02), soilMat);
    soil.position.y = 0.55;
    tree.add(soil);
    // Tapered main trunk + two Y-branches
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.16, 2.35, 8), trunkMat);
    trunk.position.y = 1.68;
    trunk.castShadow = true;
    addInkOutline(trunk, 0.014);
    tree.add(trunk);
    const branchL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 1.05, 7), trunkMat);
    branchL.position.set(-0.28, 2.85, 0.08);
    branchL.rotation.z = 0.52;
    addInkOutline(branchL, 0.01);
    tree.add(branchL);
    const branchR = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 1.0, 7), trunkMat);
    branchR.position.set(0.30, 2.95, -0.06);
    branchR.rotation.z = -0.48;
    addInkOutline(branchR, 0.01);
    tree.add(branchR);
    // Layered cel-shaded anime canopy cluster (sways gently in evening breeze!)
    const canopy = new THREE.Group();
    canopy.position.set(0, 3.35, 0);
    const puffs = [
        { pos: [0, 0.15, 0], r: 0.92, mat: leafMid },
        { pos: [-0.65, -0.05, 0.22], r: 0.68, mat: leafDark },
        { pos: [0.68, 0.02, -0.18], r: 0.72, mat: leafDark },
        { pos: [-0.28, 0.62, 0.18], r: 0.64, mat: leafBright },
        { pos: [0.35, 0.58, 0.14], r: 0.58, mat: leafBright },
        { pos: [0.05, 0.02, 0.62], r: 0.56, mat: leafMid },
        { pos: [-0.12, -0.04, -0.58], r: 0.60, mat: leafDark },
    ];
    for (const p of puffs) {
        const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(p.r, 1), p.mat);
        mesh.position.set(...p.pos);
        mesh.castShadow = true;
        addInkOutline(mesh, 0.018);
        canopy.add(mesh);
    }
    tree.add(canopy);
    swayTargets.push({ obj: canopy, phase: Math.random() * 6.28, amp: 0.028 });
    return tree;
}
/**
 * Builds a wooden Shimokitazawa shopfront planter box with layered foliage,
 * colorful anime blossoms, and cascading ivy vines!
 */
function buildFlowerPlanter(width = 1.1, swayTargets = []) {
    const g = new THREE.Group();
    const boxMat = createAnimeToonMaterial({ color: 0x9c6644, gradient: TOON_GRADIENT_3 });
    const leafDark = createAnimeToonMaterial({ color: 0x227046, gradient: TOON_GRADIENT_3 });
    const leafBright = createAnimeToonMaterial({ color: 0x51cf66, gradient: TOON_GRADIENT_3 });
    const flowerColors = [0xff6b9d, 0xffd43b, 0xffffff, 0xff922b];
    const box = new THREE.Mesh(new THREE.BoxGeometry(width, 0.34, 0.36), boxMat);
    box.position.y = 0.17;
    box.castShadow = true;
    addInkOutline(box, 0.01);
    g.add(box);
    const foliage = new THREE.Group();
    foliage.position.y = 0.38;
    const count = Math.max(3, Math.round(width * 3.5));
    for (let i = 0; i < count; i++) {
        const fx = -width * 0.38 + (i / (count - 1)) * width * 0.76;
        const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16 + (i % 2) * 0.04, 1), i % 2 === 0 ? leafDark : leafBright);
        bush.position.set(fx, 0.08 + (i % 2) * 0.05, ((i % 3) - 1) * 0.04);
        addInkOutline(bush, 0.009);
        foliage.add(bush);
        // Cute anime blossom cluster
        const flower = new THREE.Mesh(new THREE.SphereGeometry(0.042, 7, 7), createAnimeToonMaterial({ color: flowerColors[i % flowerColors.length] ?? 0xff6b9d, gradient: TOON_GRADIENT_3 }));
        flower.position.set(fx + 0.04, 0.22 + (i % 2) * 0.04, 0.09);
        foliage.add(flower);
        // Trailing ivy vine hanging down over the front of the planter
        if (i % 2 === 0) {
            const vine = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.24, 5), leafBright);
            vine.position.set(fx, -0.08, 0.18);
            vine.rotation.x = Math.PI;
            foliage.add(vine);
        }
    }
    g.add(foliage);
    swayTargets.push({ obj: foliage, phase: width * 3.1, amp: 0.035 });
    return g;
}
/**
 * Builds a hanging potted fern suspended under the vintage shop awning
 */
function buildHangingFern(swayTargets) {
    const g = new THREE.Group();
    const ropeMat = createAnimeToonMaterial({ color: 0xe6ccb2, gradient: TOON_GRADIENT_3 });
    const potMat = createAnimeToonMaterial({ color: 0xc85a3b, gradient: TOON_GRADIENT_3 });
    const leafMat = createAnimeToonMaterial({ color: 0x40c057, gradient: TOON_GRADIENT_3 });
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 6), ropeMat);
    cord.position.y = -0.21;
    g.add(cord);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.16, 10), potMat);
    pot.position.y = -0.48;
    addInkOutline(pot, 0.008);
    g.add(pot);
    // Radiating cascading fern fronds
    for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.34, 5), leafMat);
        frond.position.set(Math.cos(ang) * 0.13, -0.45, Math.sin(ang) * 0.13);
        frond.rotation.z = Math.cos(ang) * -1.15;
        frond.rotation.x = Math.sin(ang) * 1.15;
        addInkOutline(frond, 0.005);
        g.add(frond);
    }
    swayTargets.push({ obj: g, phase: Math.random() * 6.28, amp: 0.05 });
    return g;
}
export function buildStreetProps() {
    const root = new THREE.Group();
    root.name = 'shimokitazawa_street_props';
    const swayTargets = [];
    const darkMat = createAnimeToonMaterial({ color: 0x222334, gradient: TOON_GRADIENT_3 });
    const chromeMat = createAnimeToonMaterial({ color: 0xd0d8e8, gradient: TOON_GRADIENT_3 });
    const whiteMat = createAnimeToonMaterial({ color: 0xf1f5fb, gradient: TOON_GRADIENT_3 });
    const yellowMat = createAnimeToonMaterial({ color: 0xffd43b, gradient: TOON_GRADIENT_3 });
    const tealMat = createAnimeToonMaterial({ color: 0x2ec4b6, gradient: TOON_GRADIENT_3 });
    const crateMat = createAnimeToonMaterial({ color: 0x3b82f6, gradient: TOON_GRADIENT_3 });
    // =========================================================================
    // 1. JAPANESE VENDING MACHINE WITH STICKER-BOMBED GRAFFITI SIDES (彩蛋1)
    // =========================================================================
    const vending = new THREE.Group();
    vending.name = 'vending_machine_with_graffiti';
    vending.position.set(2.05, 0.12, -1.92);
    const frontTex = createVendingFrontTexture();
    const sideTex = createStickerGraffitiTexture();
    const vendMaterials = [
        createAnimeToonMaterial({ map: sideTex, gradient: TOON_GRADIENT_3 }), // +X right (stickers!)
        createAnimeToonMaterial({ map: sideTex, gradient: TOON_GRADIENT_3 }), // -X left (stickers!)
        whiteMat,
        darkMat,
        createAnimeToonMaterial({
            map: frontTex,
            emissive: 0x3b6ca8,
            emissiveIntensity: 0.45,
            gradient: TOON_GRADIENT_3,
        }),
        whiteMat,
    ];
    const vendBody = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.83, 0.72), vendMaterials);
    vendBody.position.y = 0.915;
    vendBody.castShadow = true;
    vendBody.receiveShadow = true;
    addInkOutline(vendBody, 0.018);
    vending.add(vendBody);
    // 3D Top weather hood & glowing green power indicator
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.08, 0.80), darkMat);
    hood.position.set(0, 1.86, 0.03);
    vending.add(hood);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), new THREE.MeshBasicMaterial({ color: 0x51cf66 }));
    led.position.set(0.36, 0.86, 0.37);
    vending.add(led);
    // Recycling bottle bin right next to vending machine
    const bin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.78, 0.44), whiteMat);
    bin.position.set(0.82, 0.39, 0.02);
    bin.castShadow = true;
    addInkOutline(bin, 0.012);
    vending.add(bin);
    const binHole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12), darkMat);
    binHole.rotation.x = Math.PI / 2;
    binHole.position.set(0.82, 0.56, 0.24);
    vending.add(binHole);
    root.add(vending);
    // =========================================================================
    // 2. FRUIT-PATTERNED MANGO CARDBOARD BOX STACK IN ALLEY CORNER (彩蛋2)
    // =========================================================================
    const mangoTex = createMangoBoxTexture();
    const mangoMat = createAnimeToonMaterial({ map: mangoTex, gradient: TOON_GRADIENT_3 });
    const plainBoxMat = createAnimeToonMaterial({ color: 0xc29563, gradient: TOON_GRADIENT_3 });
    const boxStack = new THREE.Group();
    boxStack.name = 'mango_cardboard_boxes';
    boxStack.position.set(-2.15, 0.12, -1.85);
    const box1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.52), mangoMat);
    box1.position.set(0, 0.23, 0);
    box1.rotation.y = 0.14;
    box1.castShadow = true;
    box1.receiveShadow = true;
    addInkOutline(box1, 0.012);
    boxStack.add(box1);
    const box2 = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.38, 0.46), plainBoxMat);
    box2.position.set(-0.56, 0.19, 0.08);
    box2.rotation.y = -0.18;
    box2.castShadow = true;
    addInkOutline(box2, 0.011);
    boxStack.add(box2);
    const box3 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.40), mangoMat);
    box3.position.set(-0.52, 0.55, 0.04);
    box3.rotation.y = 0.26;
    box3.castShadow = true;
    addInkOutline(box3, 0.011);
    boxStack.add(box3);
    for (const side of [-1, 1]) {
        const flap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.50), plainBoxMat);
        flap.position.set(side * 0.32, 0.50, 0);
        flap.rotation.z = side * 0.72;
        addInkOutline(flap, 0.006);
        boxStack.add(flap);
    }
    root.add(boxStack);
    // =========================================================================
    // 3. DETAILED RETRO JAPANESE BICYCLE (Mamachari with Spokes, Lamp & Tote)
    // =========================================================================
    const bike = new THREE.Group();
    bike.name = 'shimokitazawa_bicycle';
    bike.position.set(-3.4, 0.12, -1.12);
    bike.rotation.y = 0.18;
    for (const wx of [-0.52, 0.52]) {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.032, 8, 20), darkMat);
        wheel.position.set(wx, 0.30, 0);
        addInkOutline(wheel, 0.008);
        bike.add(wheel);
        // Chrome wheel hub & crossed spokes
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 8), chromeMat);
        hub.rotation.x = Math.PI / 2;
        hub.position.set(wx, 0.30, 0);
        bike.add(hub);
        for (let s = 0; s < 4; s++) {
            const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.58, 4), chromeMat);
            spoke.position.set(wx, 0.30, 0);
            spoke.rotation.z = (s / 4) * Math.PI;
            bike.add(spoke);
        }
    }
    const frameBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.05, 8), tealMat);
    frameBar.rotation.z = Math.PI / 2 - 0.12;
    frameBar.position.set(0, 0.46, 0);
    bike.add(frameBar);
    const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 8), tealMat);
    seatPost.position.set(-0.18, 0.58, 0);
    seatPost.rotation.z = 0.18;
    bike.add(seatPost);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.14), darkMat);
    saddle.position.set(-0.22, 0.86, 0);
    bike.add(saddle);
    // Rear luggage rack
    const rearRack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.03, 0.16), chromeMat);
    rearRack.position.set(-0.56, 0.64, 0);
    bike.add(rearRack);
    const handlePost = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.65, 8), tealMat);
    handlePost.position.set(0.42, 0.62, 0);
    handlePost.rotation.z = 0.16;
    bike.add(handlePost);
    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8), chromeMat);
    handleBar.rotation.x = Math.PI / 2;
    handleBar.position.set(0.36, 0.94, 0);
    bike.add(handleBar);
    // Wire basket + glowing headlamp + canvas tote bag peeking out!
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.34), darkMat);
    basket.position.set(0.56, 0.78, 0);
    addInkOutline(basket, 0.008);
    bike.add(basket);
    const tote = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.22, 0.24), createAnimeToonMaterial({ color: 0xffe066, gradient: TOON_GRADIENT_3 }));
    tote.position.set(0.56, 0.84, 0);
    tote.rotation.z = 0.12;
    addInkOutline(tote, 0.006);
    bike.add(tote);
    const headlamp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfff3bf }));
    headlamp.position.set(0.62, 0.64, 0);
    bike.add(headlamp);
    root.add(bike);
    // =========================================================================
    // 4. MUSIC SHOP INDIE CLUTTER (Vinyl Milk Crate + Tweed Guitar Hardcase)
    // =========================================================================
    const vinylCrate = new THREE.Group();
    vinylCrate.position.set(3.42, 0.12, -1.62);
    const crateBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.42), crateMat);
    crateBox.position.y = 0.17;
    addInkOutline(crateBox, 0.01);
    vinylCrate.add(crateBox);
    const lpColors = [0xff4d8d, 0xffd43b, 0x45f0df, 0xffffff, 0xb197fc];
    for (let i = 0; i < 5; i++) {
        const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.025), createAnimeToonMaterial({ color: lpColors[i] ?? 0xff4d8d, gradient: TOON_GRADIENT_3 }));
        sleeve.position.set(0, 0.24, -0.12 + i * 0.06);
        sleeve.rotation.x = -0.15 + i * 0.03;
        vinylCrate.add(sleeve);
    }
    root.add(vinylCrate);
    // Leaning vintage guitar hardcase outside the music shop
    const hardcase = new THREE.Mesh(new THREE.BoxGeometry(0.40, 1.06, 0.14), darkMat);
    hardcase.position.set(9.45, 0.62, -2.05);
    hardcase.rotation.set(-0.18, -0.22, 0.08);
    addInkOutline(hardcase, 0.012);
    root.add(hardcase);
    // Road bollards
    for (const bx of [-9.4, -4.5, 4.5, 9.4]) {
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.72, 10), yellowMat);
        bollard.position.set(bx, 0.36, -1.45);
        addInkOutline(bollard, 0.01);
        root.add(bollard);
        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.14, 10), darkMat);
        stripe.position.set(bx, 0.52, -1.45);
        root.add(stripe);
    }
    // =========================================================================
    // 5. LUSH ANIME URBAN VEGETATION (Street Trees, Planters & Hanging Ferns!)
    // =========================================================================
    const leftTree = buildAnimeStreetTree(swayTargets);
    leftTree.position.set(-10.5, 0.12, -1.55);
    root.add(leftTree);
    const rightTree = buildAnimeStreetTree(swayTargets);
    rightTree.position.set(10.6, 0.12, -1.55);
    rightTree.rotation.y = 1.4;
    root.add(rightTree);
    // Flower & trailing ivy planter boxes along Vintage Shop & Music Shop
    const planter1 = buildFlowerPlanter(1.35, swayTargets);
    planter1.position.set(-9.1, 0.12, -1.92);
    root.add(planter1);
    const planter2 = buildFlowerPlanter(1.05, swayTargets);
    planter2.position.set(-3.15, 0.12, -2.15);
    root.add(planter2);
    const planter3 = buildFlowerPlanter(1.15, swayTargets);
    planter3.position.set(8.45, 0.12, -2.05);
    root.add(planter3);
    // Opposite-side planter boxes softening the south alley wall
    for (const px of [-6.0, 0.5, 6.2]) {
        const sp = buildFlowerPlanter(1.5, swayTargets);
        sp.position.set(px, 0.14, 6.25);
        sp.rotation.y = Math.PI;
        root.add(sp);
    }
    // Hanging ferns swaying under the Vintage Shop striped awning
    for (const fx of [-8.2, -5.8]) {
        const fern = buildHangingFern(swayTargets);
        fern.position.set(fx, 2.75, -1.55);
        root.add(fern);
    }
    function updateStreetProps(time) {
        for (const item of swayTargets) {
            item.obj.rotation.z = Math.sin(time * 1.65 + item.phase) * item.amp;
            item.obj.rotation.x = Math.cos(time * 1.25 + item.phase) * (item.amp * 0.6);
        }
    }
    return { root, updateStreetProps };
}
