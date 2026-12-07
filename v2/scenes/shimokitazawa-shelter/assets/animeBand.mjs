import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, } from '../shaders/animeShaders.mjs';
import { createMangoBoxTexture } from '../utils/proceduralTextures.mjs';
import { STAGE_DECK_Y } from './livehouseStage.mjs';
import { buildElectricGuitar } from './streetAndBuildings.mjs';
/**
 * Helper to create an expressive anime face (layered eyes with lower crescent + dual catchlights,
 * delicate eyebrows, blush cheeks, subtle nose & mouth)
 */
function buildAnimeFace(eyeColorHex = 0x38bdf8, isShy = false) {
    const face = new THREE.Group();
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const irisMat = new THREE.MeshBasicMaterial({ color: eyeColorHex });
    const irisBright = new THREE.Color(eyeColorHex).lerp(new THREE.Color(0xffffff), 0.55);
    const irisGlowMat = new THREE.MeshBasicMaterial({ color: irisBright });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x161426 });
    const blushMat = new THREE.MeshBasicMaterial({
        color: 0xff7597,
        transparent: true,
        opacity: 0.58,
    });
    for (const side of [-1, 1]) {
        const ex = side * 0.055;
        // Rounded sclera
        const sclera = new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.066), whiteMat);
        sclera.position.set(ex, 0.008, 0.145);
        face.add(sclera);
        // Rich anime iris
        const iris = new THREE.Mesh(new THREE.PlaneGeometry(0.042, 0.054), irisMat);
        iris.position.set(ex, 0.006, 0.147);
        face.add(iris);
        // Bright lower iris crescent reflection (signature anime eye depth!)
        const crescent = new THREE.Mesh(new THREE.PlaneGeometry(0.032, 0.016), irisGlowMat);
        crescent.position.set(ex, -0.011, 0.148);
        face.add(crescent);
        // Deep pupil
        const pupil = new THREE.Mesh(new THREE.PlaneGeometry(0.020, 0.024), pupilMat);
        pupil.position.set(ex, 0.006, 0.149);
        face.add(pupil);
        // Dual crisp anime eye catchlights (big top-left + tiny bottom-right)
        const glintBig = new THREE.Mesh(new THREE.PlaneGeometry(0.015, 0.015), whiteMat);
        glintBig.position.set(ex - 0.010, 0.021, 0.151);
        face.add(glintBig);
        const glintSmall = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.008), whiteMat);
        glintSmall.position.set(ex + 0.010, -0.006, 0.151);
        face.add(glintSmall);
        // Thick expressive upper eyelash + outer flick
        const lash = new THREE.Mesh(new THREE.PlaneGeometry(0.064, 0.012), pupilMat);
        lash.position.set(ex, 0.043, 0.150);
        lash.rotation.z = isShy ? side * 0.12 : -side * 0.06;
        face.add(lash);
        // Delicate anime eyebrow
        const brow = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.006), pupilMat);
        brow.position.set(ex, 0.066, 0.148);
        brow.rotation.z = isShy ? side * 0.18 : -side * 0.05;
        face.add(brow);
        // Rosy anime cheek blush
        const blush = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.015), blushMat);
        blush.position.set(ex + side * 0.014, -0.032, 0.146);
        face.add(blush);
    }
    // Subtle anime nose shadow dot
    const nose = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.010), blushMat);
    nose.position.set(0, -0.018, 0.150);
    face.add(nose);
    // Expressive anime mouth
    const mouth = new THREE.Mesh(new THREE.PlaneGeometry(isShy ? 0.022 : 0.040, isShy ? 0.010 : 0.018), new THREE.MeshBasicMaterial({ color: isShy ? 0x5c374c : 0xe85d75 }));
    mouth.position.set(0, -0.056, 0.147);
    face.add(mouth);
    return face;
}
/**
 * Builds an articulated original anime band character (copyright-safe stylized design)
 */
function buildAnimeCharacter({ hairColor = 0xff8fab, eyeColor = 0x38bdf8, topColor = 0xff70a6, skirtColor = 0x343a40, shoeColor = 0xff8fab, longHair = true, hasHairCubes = false, hasPonytail = false, hasAhoge = false, hasDrumsticks = false, hasGigBag = false, isShy = false, instrument = null, }) {
    const root = new THREE.Group();
    const skinMat = createAnimeToonMaterial({ color: 0xffe8d6, gradient: TOON_GRADIENT_3 });
    const hairMat = createAnimeToonMaterial({ color: hairColor, gradient: TOON_GRADIENT_3 });
    const hairSheenMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(hairColor).lerp(new THREE.Color(0xffffff), 0.58),
        transparent: true,
        opacity: 0.55,
    });
    const topMat = createAnimeToonMaterial({ color: topColor, gradient: TOON_GRADIENT_3 });
    const trimWhiteMat = createAnimeToonMaterial({ color: 0xf8f9fa, gradient: TOON_GRADIENT_3 });
    const skirtMat = createAnimeToonMaterial({ color: skirtColor, gradient: TOON_GRADIENT_3 });
    const sockMat = createAnimeToonMaterial({ color: 0xf8f9fa, gradient: TOON_GRADIENT_3 });
    const shoeMat = createAnimeToonMaterial({ color: shoeColor, gradient: TOON_GRADIENT_3 });
    const darkMat = createAnimeToonMaterial({ color: 0x1e1d2b, gradient: TOON_GRADIENT_3 });
    // Legs, socks & detailed anime sneakers with white soles
    for (const lx of [-0.085, 0.085]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.62, 10), skinMat);
        leg.position.set(lx, 0.34, 0);
        addInkOutline(leg, 0.006);
        root.add(leg);
        const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.042, 0.22, 10), sockMat);
        sock.position.set(lx, 0.14, 0);
        root.add(sock);
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.060, 0.185), shoeMat);
        shoe.position.set(lx, 0.046, 0.03);
        addInkOutline(shoe, 0.006);
        root.add(shoe);
        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.022, 0.194), trimWhiteMat);
        sole.position.set(lx, 0.014, 0.03);
        root.add(sole);
    }
    // Upper body pivot
    const bodyPivot = new THREE.Group();
    bodyPivot.position.set(0, 0.62, 0);
    root.add(bodyPivot);
    // Pleated skirt with crisp anime hem trim stripe
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.245, 0.34, 16), skirtMat);
    skirt.position.y = 0.06;
    addInkOutline(skirt, 0.009);
    bodyPivot.add(skirt);
    const skirtHem = new THREE.Mesh(new THREE.CylinderGeometry(0.232, 0.248, 0.028, 16), trimWhiteMat);
    skirtHem.position.y = -0.095;
    bodyPivot.add(skirtHem);
    // Oversized jacket / top torso with collar & center zipper detail
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.165, 0.44, 12), topMat);
    torso.position.y = 0.36;
    addInkOutline(torso, 0.01);
    bodyPivot.add(torso);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.135, 0.08, 12), trimWhiteMat);
    collar.position.y = 0.56;
    bodyPivot.add(collar);
    const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.38, 0.016), trimWhiteMat);
    zipper.position.set(0, 0.36, 0.162);
    bodyPivot.add(zipper);
    // Optional Guitar Gig Bag slung on back (for street music fan NPC!)
    if (hasGigBag) {
        const bag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.88, 0.13), darkMat);
        bag.position.set(0.02, 0.38, -0.22);
        bag.rotation.z = 0.16;
        addInkOutline(bag, 0.01);
        bodyPivot.add(bag);
    }
    // Neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.10, 8), skinMat);
    neck.position.y = 0.60;
    bodyPivot.add(neck);
    // Articulated Arms with sleeve cuffs
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.20, 0.50, 0);
    const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.38, 10), topMat);
    lSleeve.position.y = -0.17;
    addInkOutline(lSleeve, 0.007);
    leftArm.add(lSleeve);
    const lCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.04, 10), trimWhiteMat);
    lCuff.position.y = -0.34;
    leftArm.add(lCuff);
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), skinMat);
    lHand.position.y = -0.38;
    leftArm.add(lHand);
    if (hasDrumsticks) {
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.34, 6), createAnimeToonMaterial({ color: 0xf2cc8f, gradient: TOON_GRADIENT_3 }));
        stick.position.set(0, -0.38, 0.16);
        stick.rotation.x = Math.PI / 2;
        leftArm.add(stick);
    }
    bodyPivot.add(leftArm);
    const rightArm = new THREE.Group();
    rightArm.position.set(0.20, 0.50, 0);
    const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.38, 10), topMat);
    rSleeve.position.y = -0.17;
    addInkOutline(rSleeve, 0.007);
    rightArm.add(rSleeve);
    const rCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.04, 10), trimWhiteMat);
    rCuff.position.y = -0.34;
    rightArm.add(rCuff);
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), skinMat);
    rHand.position.y = -0.38;
    rightArm.add(rHand);
    if (hasDrumsticks) {
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.34, 6), createAnimeToonMaterial({ color: 0xf2cc8f, gradient: TOON_GRADIENT_3 }));
        stick.position.set(0, -0.38, 0.16);
        stick.rotation.x = Math.PI / 2;
        rightArm.add(stick);
    }
    bodyPivot.add(rightArm);
    // Anime Head Group
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.76, 0);
    bodyPivot.add(headGroup);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.152, 16, 14), skinMat);
    head.scale.set(1.0, 1.04, 0.96);
    addInkOutline(head, 0.009);
    headGroup.add(head);
    // Anime Face
    headGroup.add(buildAnimeFace(eyeColor, isShy));
    // Sculpted Anime Hair Crown + Anime Halo Highlight Band (天使の光輪)
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.168, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    crown.position.set(0, 0.025, -0.01);
    addInkOutline(crown, 0.009);
    headGroup.add(crown);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.012, 6, 20, Math.PI * 1.15), hairSheenMat);
    halo.rotation.x = Math.PI * 0.42;
    halo.rotation.z = -Math.PI * 0.08;
    halo.position.set(0, 0.105, 0.01);
    headGroup.add(halo);
    // 7 Staggered Tapered Anime Front Bangs
    for (let b = -3; b <= 3; b++) {
        const bang = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.145 - Math.abs(b) * 0.008, 6), hairMat);
        bang.position.set(b * 0.034, 0.088, 0.140 - Math.abs(b) * 0.012);
        bang.rotation.x = 0.24;
        bang.rotation.z = Math.PI + b * 0.065;
        headGroup.add(bang);
    }
    // Tapered Side Face-Framing Locks
    for (const side of [-1, 1]) {
        const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.012, longHair ? 0.36 : 0.20, 8), hairMat);
        lock.position.set(side * 0.148, longHair ? -0.06 : 0.0, 0.055);
        addInkOutline(lock, 0.006);
        headGroup.add(lock);
    }
    // Optional bouncy anime ahoge (呆毛)
    if (hasAhoge) {
        const ahoge = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.12, 6), hairMat);
        ahoge.position.set(0.02, 0.21, 0.02);
        ahoge.rotation.z = -0.45;
        addInkOutline(ahoge, 0.004);
        headGroup.add(ahoge);
    }
    // Back hair flow / Energetic Side Ponytail
    if (longHair) {
        const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, 0.10), hairMat);
        backHair.position.set(0, -0.24, -0.125);
        addInkOutline(backHair, 0.009);
        headGroup.add(backHair);
        // Tapered bottom hair tips
        for (const tx of [-0.10, 0, 0.10]) {
            const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 6), hairMat);
            tip.position.set(tx, -0.64, -0.125);
            tip.rotation.z = Math.PI;
            headGroup.add(tip);
        }
    }
    else {
        const bobBack = new THREE.Mesh(new THREE.SphereGeometry(0.168, 12, 10), hairMat);
        bobBack.position.set(0, -0.01, -0.04);
        addInkOutline(bobBack, 0.008);
        headGroup.add(bobBack);
    }
    if (hasPonytail) {
        const pony = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.36, 8), hairMat);
        pony.position.set(-0.20, 0.06, -0.08);
        pony.rotation.z = 2.65;
        addInkOutline(pony, 0.008);
        headGroup.add(pony);
        const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.04), createAnimeToonMaterial({ color: 0xe63946, gradient: TOON_GRADIENT_3 }));
        ribbon.position.set(-0.15, 0.13, -0.05);
        ribbon.rotation.z = 0.4;
        headGroup.add(ribbon);
    }
    // Signature geometric yellow & blue hair cube clips (safe stylized homage!)
    if (hasHairCubes) {
        const yCube = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.042), createAnimeToonMaterial({ color: 0xffd43b, gradient: TOON_GRADIENT_3 }));
        yCube.position.set(-0.155, 0.06, 0.115);
        addInkOutline(yCube, 0.004);
        headGroup.add(yCube);
        const bCube = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.042), createAnimeToonMaterial({ color: 0x38bdf8, gradient: TOON_GRADIENT_3 }));
        bCube.position.set(-0.155, 0.012, 0.115);
        addInkOutline(bCube, 0.004);
        headGroup.add(bCube);
    }
    // Attach instrument + diagonal guitar strap across torso
    if (instrument) {
        instrument.position.set(0.02, 0.24, 0.22);
        instrument.rotation.set(0, 0, -1.18);
        bodyPivot.add(instrument);
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.48, 0.018), darkMat);
        strap.position.set(-0.04, 0.36, 0.17);
        strap.rotation.z = 0.48;
        bodyPivot.add(strap);
        leftArm.rotation.set(-0.75, 0, 0.35);
        rightArm.rotation.set(-0.85, 0, -0.55);
    }
    return { root, bodyPivot, headGroup, leftArm, rightArm };
}
/**
 * Builds the Hero Band on the SHELTER Stage, including the Breakable 3D Mango Cardboard Box!
 */
export function buildAnimeBand() {
    const root = new THREE.Group();
    root.name = 'shelter_anime_band';
    // =========================================================================
    // 1. HERO PROTAGONIST (Lead Guitarist in / bursting out of Mango Box!)
    // =========================================================================
    const heroGuitar = buildElectricGuitar(0x1b1a26, 0xf5c542, 0.007);
    const hero = buildAnimeCharacter({
        hairColor: 0xff9ec4,
        eyeColor: 0x38bdf8,
        topColor: 0xff7aa8,
        skirtColor: 0x3c3f52,
        shoeColor: 0xff7aa8,
        longHair: true,
        hasHairCubes: true,
        hasAhoge: true,
        isShy: true,
        instrument: heroGuitar,
    });
    hero.root.name = 'hero_lead_guitarist';
    hero.root.position.set(0.0, STAGE_DECK_Y, -14.85);
    root.add(hero.root);
    // =========================================================================
    // 2. BREAKABLE 3D MANGO CARDBOARD BOX ("完熟マンゴー纸箱")
    // =========================================================================
    const mangoBoxGroup = new THREE.Group();
    mangoBoxGroup.name = 'stage_mango_cardboard_box';
    mangoBoxGroup.position.set(0.0, STAGE_DECK_Y, -14.82);
    const mangoTex = createMangoBoxTexture();
    const panelMat = createAnimeToonMaterial({
        map: mangoTex,
        gradient: TOON_GRADIENT_3,
        side: THREE.DoubleSide,
    });
    // 5 separate breakable cardboard walls so they explode outward on 12 Combo!
    const panelDefs = [
        { name: 'front', size: [0.94, 1.06, 0.04], pos: [0, 0.53, 0.46], vel: [0, 2.2, 4.4], rotVel: [3.2, 0.8, 1.2] },
        { name: 'back', size: [0.94, 1.06, 0.04], pos: [0, 0.53, -0.46], vel: [0, 2.4, -3.2], rotVel: [-3.0, 0.6, -1.0] },
        { name: 'left', size: [0.04, 1.06, 0.92], pos: [-0.47, 0.53, 0], vel: [-4.2, 2.6, 1.2], rotVel: [1.5, -1.2, 4.2] },
        { name: 'right', size: [0.04, 1.06, 0.92], pos: [0.47, 0.53, 0], vel: [4.2, 2.6, 1.2], rotVel: [1.5, 1.2, -4.2] },
        { name: 'top', size: [0.96, 0.04, 0.94], pos: [0, 1.06, 0], vel: [0.4, 5.2, 1.5], rotVel: [4.5, 2.0, 2.8] },
    ];
    const boxPanels = [];
    for (const def of panelDefs) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(...def.size), panelMat);
        mesh.position.set(...def.pos);
        mesh.castShadow = true;
        addInkOutline(mesh, 0.012);
        mangoBoxGroup.add(mesh);
        boxPanels.push({
            mesh,
            initPos: new THREE.Vector3(...def.pos),
            vel: new THREE.Vector3(...def.vel),
            curVel: new THREE.Vector3(),
            rotVel: new THREE.Vector3(...def.rotVel),
        });
    }
    root.add(mangoBoxGroup);
    // Confetti / Starburst particles emitted when bursting out of the Mango Box!
    const confettiGroup = new THREE.Group();
    confettiGroup.position.set(0, STAGE_DECK_Y + 0.9, -14.82);
    const confettiColors = [0xff4d8d, 0xffd43b, 0x45f0df, 0xff922b, 0xb197fc, 0xffffff];
    const confettiBits = [];
    for (let i = 0; i < 36; i++) {
        const bit = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), new THREE.MeshBasicMaterial({
            color: confettiColors[i % confettiColors.length] ?? 0xff4d8d,
            side: THREE.DoubleSide,
        }));
        bit.visible = false;
        confettiGroup.add(bit);
        confettiBits.push({
            mesh: bit,
            vel: new THREE.Vector3(),
            rotVel: new THREE.Vector3(),
        });
    }
    root.add(confettiGroup);
    // =========================================================================
    // 3. THREE BANDMATES ON STAGE (Bassist, Vocalist/Guitarist, Drummer)
    // =========================================================================
    const bassGuitar = buildElectricGuitar(0x4ea8de, 0xffffff, 0.007);
    const bassist = buildAnimeCharacter({
        hairColor: 0x3b6cb7,
        eyeColor: 0xf4c430,
        topColor: 0x22263d,
        skirtColor: 0x1b1e2e,
        shoeColor: 0x2a2d3d,
        longHair: false,
        instrument: bassGuitar,
    });
    bassist.root.position.set(-2.05, STAGE_DECK_Y, -15.35);
    bassist.root.rotation.y = 0.24;
    root.add(bassist.root);
    const rhythmGuitar = buildElectricGuitar(0xe63946, 0xfff5f5, 0.007);
    const vocalist = buildAnimeCharacter({
        hairColor: 0xe63946,
        eyeColor: 0x52b788,
        topColor: 0xf8f9fa,
        skirtColor: 0xc92a2a,
        shoeColor: 0xe63946,
        longHair: true,
        instrument: rhythmGuitar,
    });
    vocalist.root.position.set(2.0, STAGE_DECK_Y, -15.25);
    vocalist.root.rotation.y = -0.24;
    root.add(vocalist.root);
    const drummer = buildAnimeCharacter({
        hairColor: 0xffd43b,
        eyeColor: 0xff6b6b,
        topColor: 0xff922b,
        skirtColor: 0x2b2d42,
        shoeColor: 0xffd43b,
        longHair: false,
        hasPonytail: true,
        hasDrumsticks: true,
    });
    drummer.root.position.set(0.0, STAGE_DECK_Y - 0.15, -17.15);
    root.add(drummer.root);
    // Chrome Vocal Microphone Stand in front of Vocalist
    const micStand = new THREE.Group();
    micStand.position.set(1.88, STAGE_DECK_Y, -14.78);
    const chromeMat = createAnimeToonMaterial({ color: 0xd0d8e8, gradient: TOON_GRADIENT_3 });
    const darkMicMat = createAnimeToonMaterial({ color: 0x1c1b29, gradient: TOON_GRADIENT_3 });
    const micPole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 1.32, 8), chromeMat);
    micPole.position.y = 0.66;
    micStand.add(micPole);
    const micBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 12), darkMicMat);
    micBase.position.y = 0.02;
    micStand.add(micBase);
    const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), chromeMat);
    micHead.position.set(0.02, 1.34, -0.06);
    addInkOutline(micHead, 0.005);
    micStand.add(micHead);
    root.add(micStand);
    // =========================================================================
    // 4. TWO STREET-LEVEL ANIME NPCs (Indie Music Fan + Vintage Shopper!)
    // =========================================================================
    const streetFan = buildAnimeCharacter({
        hairColor: 0x2c304a,
        eyeColor: 0x63e6be,
        topColor: 0x3b82f6,
        skirtColor: 0x22263b,
        shoeColor: 0xffffff,
        longHair: false,
        hasGigBag: true,
    });
    streetFan.root.name = 'street_npc_music_fan';
    streetFan.root.position.set(-1.72, 0.12, -0.78);
    streetFan.root.rotation.y = 2.65; // Looking toward SHELTER chalkboard & stairs
    root.add(streetFan.root);
    const vintageBrowser = buildAnimeCharacter({
        hairColor: 0x8d5524,
        eyeColor: 0xf59f00,
        topColor: 0xf4a261,
        skirtColor: 0x3d5a80,
        shoeColor: 0xe63946,
        longHair: true,
        hasPonytail: true,
    });
    vintageBrowser.root.name = 'street_npc_vintage_shopper';
    vintageBrowser.root.position.set(-5.15, 0.12, -0.82);
    vintageBrowser.root.rotation.y = 3.05; // Browsing the vintage clothing rack
    root.add(vintageBrowser.root);
    // State machine for Mango Box vs Full Spotlight Rock Star mode
    let isBoxMode = true;
    let isShattering = false;
    let shatterTime = 0;
    let hitPulse = 0;
    function resetBox(inBox = true) {
        isBoxMode = inBox;
        isShattering = false;
        shatterTime = 0;
        hitPulse = 0;
        mangoBoxGroup.visible = inBox;
        mangoBoxGroup.position.set(0, STAGE_DECK_Y, -14.82);
        mangoBoxGroup.rotation.set(0, 0, 0);
        for (const p of boxPanels) {
            p.mesh.position.copy(p.initPos);
            p.mesh.rotation.set(0, 0, 0);
            p.mesh.visible = true;
            p.mesh.scale.setScalar(1);
        }
        for (const c of confettiBits) {
            c.mesh.visible = false;
        }
    }
    function triggerBoxBreak() {
        if (!isBoxMode)
            return;
        isBoxMode = false;
        isShattering = true;
        shatterTime = 0;
        mangoBoxGroup.visible = true;
        for (const p of boxPanels) {
            p.curVel.copy(p.vel);
        }
        for (let i = 0; i < confettiBits.length; i++) {
            const c = confettiBits[i];
            if (!c)
                continue;
            c.mesh.visible = true;
            c.mesh.position.set(0, 0, 0);
            const angle = (i / confettiBits.length) * Math.PI * 2 + Math.random() * 0.4;
            const spd = 2.0 + Math.random() * 3.5;
            c.vel.set(Math.cos(angle) * spd, 2.5 + Math.random() * 3.5, Math.sin(angle) * spd);
            c.rotVel.set(Math.random() * 8, Math.random() * 8, Math.random() * 8);
        }
    }
    function triggerStrumPulse() {
        hitPulse = 1.0;
    }
    function updateBand(dt, time, hype = 0.25) {
        hitPulse = Math.max(0, hitPulse - dt * 5.2);
        // Hero posture: crouched inside Mango Box vs leaping rock pose outside!
        if (isBoxMode) {
            // Crouched down inside the box so only guitar neck & trembling pink hair peek out
            hero.root.position.y = STAGE_DECK_Y - 0.56 + hitPulse * 0.08;
            hero.bodyPivot.rotation.x = 0.16;
            hero.headGroup.rotation.z = Math.sin(time * 18) * 0.04;
            // Mango Box rattles & hops enthusiastically on every beat hit!
            mangoBoxGroup.position.y = STAGE_DECK_Y + hitPulse * 0.14;
            mangoBoxGroup.rotation.z = Math.sin(time * 22) * (0.018 + hitPulse * 0.08);
            mangoBoxGroup.scale.set(1 + hitPulse * 0.06, 1 - hitPulse * 0.05, 1 + hitPulse * 0.06);
        }
        else {
            // Heroic full-spotlight rockstar shredding pose!
            const rockBounce = Math.abs(Math.sin(time * 7.5)) * 0.09 + hitPulse * 0.11;
            hero.root.position.y = THREE.MathUtils.lerp(hero.root.position.y, STAGE_DECK_Y + rockBounce, 0.22);
            hero.bodyPivot.rotation.x = THREE.MathUtils.lerp(hero.bodyPivot.rotation.x, -0.06 + Math.sin(time * 7.5) * 0.06, 0.18);
            hero.bodyPivot.rotation.y = Math.sin(time * 3.8) * 0.16;
            hero.headGroup.rotation.x = Math.sin(time * 7.5) * 0.12;
            hero.rightArm.rotation.z = -0.55 + Math.sin(time * 16) * (0.2 + hitPulse * 0.4);
        }
        // Shattering Mango Box physics + confetti burst
        if (isShattering) {
            shatterTime += dt;
            for (const p of boxPanels) {
                p.curVel.y -= 9.8 * dt;
                p.mesh.position.addScaledVector(p.curVel, dt);
                p.mesh.rotation.x += p.rotVel.x * dt;
                p.mesh.rotation.y += p.rotVel.y * dt;
                p.mesh.rotation.z += p.rotVel.z * dt;
                if (shatterTime > 1.2) {
                    p.mesh.scale.setScalar(Math.max(0, 1 - (shatterTime - 1.2) * 1.4));
                }
            }
            for (const c of confettiBits) {
                c.vel.y -= 5.4 * dt;
                c.mesh.position.addScaledVector(c.vel, dt);
                c.mesh.rotation.x += c.rotVel.x * dt;
                c.mesh.rotation.y += c.rotVel.y * dt;
            }
            if (shatterTime > 2.2) {
                isShattering = false;
                mangoBoxGroup.visible = false;
                for (const c of confettiBits)
                    c.mesh.visible = false;
            }
        }
        // Bandmates grooving on beat
        const groove = 5.5 + hype * 3.5;
        bassist.bodyPivot.rotation.z = Math.sin(time * groove) * 0.08;
        bassist.headGroup.rotation.x = Math.sin(time * groove * 2) * 0.09;
        vocalist.bodyPivot.rotation.z = Math.cos(time * groove) * 0.08;
        vocalist.headGroup.rotation.y = Math.sin(time * groove * 0.7) * 0.14;
        drummer.leftArm.rotation.x = -0.9 + Math.sin(time * groove * 2.2) * 0.45;
        drummer.rightArm.rotation.x = -0.9 + Math.cos(time * groove * 2.2) * 0.45;
        // Gentle idle breathing & head-turn for street NPCs
        streetFan.bodyPivot.position.y = 0.62 + Math.sin(time * 2.2) * 0.012;
        streetFan.headGroup.rotation.y = Math.sin(time * 0.9) * 0.18;
        vintageBrowser.bodyPivot.position.y = 0.62 + Math.cos(time * 2.0) * 0.012;
        vintageBrowser.headGroup.rotation.y = Math.sin(time * 1.1 + 1.2) * 0.22;
    }
    return {
        root,
        hero,
        mangoBoxGroup,
        resetBox,
        triggerBoxBreak,
        triggerStrumPulse,
        updateBand,
        isBoxBroken: () => !isBoxMode,
    };
}
