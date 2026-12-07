import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, TOON_GRADIENT_SOFT, } from '../shaders/animeShaders.mjs';
import { createFootwearSketchbookTexture, createChocolateWrapperTexture, createCoffeeLatteTexture, createAnimeFaceTexture, } from '../utils/animeTextures.mjs';
/**
 * Refined Makoto Shinkai-style Anime Head
 * Uses a 512x512 hand-painted canvas anime face texture (iris gradients, dual catchlights,
 * eyelashes, eyebrows, blush, serene lips) mapped cleanly onto the front face (-Z),
 * paired with sculpted layered hair & anime halo highlight!
 */
function buildAnimeHead({ hairColor = 0x2d201c, hairSheenColor = 0x6e544a, irisTop = '#1e3536', irisBottom = '#4c8e7c', browColor = '#3a261f', isFemale = true, }) {
    const headGroup = new THREE.Group();
    const faceTex = createAnimeFaceTexture({
        skinHex: isFemale ? '#ffe8d8' : '#ffe4cf',
        irisTop,
        irisBottom,
        browColor,
        isFemale,
    });
    // Sphere UV u=0.5 faces +X in Three.js default SphereGeometry; rotateY(Math.PI/2) aligns u=0.5 cleanly to -Z!
    const headGeo = new THREE.SphereGeometry(0.124, 24, 20);
    headGeo.rotateY(Math.PI / 2);
    const headMat = createAnimeToonMaterial({
        map: faceTex,
        color: 0xffffff,
        gradient: TOON_GRADIENT_SOFT,
    });
    const head = new THREE.Mesh(headGeo, headMat);
    head.scale.set(0.94, 1.04, 0.96);
    head.castShadow = true;
    addInkOutline(head, 0.007, 0x2a1f1b);
    headGroup.add(head);
    const skinMat = createAnimeToonMaterial({
        color: isFemale ? 0xffe8d8 : 0xffe4cf,
        gradient: TOON_GRADIENT_SOFT,
    });
    const hairMat = createAnimeToonMaterial({ color: hairColor, gradient: TOON_GRADIENT_3 });
    const sheenMat = new THREE.MeshBasicMaterial({
        color: hairSheenColor,
        transparent: true,
        opacity: 0.45,
    });
    // Subtle sculpted ears
    for (const sx of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), skinMat);
        ear.scale.set(0.55, 1.15, 0.7);
        ear.position.set(sx * 0.116, -0.01, 0.01);
        headGroup.add(ear);
    }
    // Sculpted Hair Crown Dome (stops cleanly above forehead hairline so painted eyebrows & eyes shine!)
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.43), hairMat);
    crown.position.set(0, 0.022, 0.010);
    addInkOutline(crown, 0.008, 0x181312);
    headGroup.add(crown);
    // Anime halo sheen band across crown
    const sheen = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.009, 6, 18, Math.PI * 0.72), sheenMat);
    sheen.position.set(0, 0.088, -0.008);
    sheen.rotation.set(Math.PI * 0.44, 0, Math.PI * 0.14);
    headGroup.add(sheen);
    // Delicate anime forehead bangs framing above the eyebrows (zero eye occlusion!)
    const bangCount = isFemale ? 5 : 6;
    for (let i = 0; i < bangCount; i++) {
        const u = (i / (bangCount - 1) - 0.5) * 2;
        const bang = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.040, 5), hairMat);
        bang.position.set(u * 0.068, 0.104 - Math.abs(u) * 0.010, -0.104 + Math.abs(u) * 0.018);
        bang.rotation.x = Math.PI + 0.14;
        bang.rotation.z = u * 0.14;
        headGroup.add(bang);
    }
    let hairBackPivot = null;
    if (isFemale) {
        // Graceful shoulder-length layered back hair positioned cleanly behind neck/ears (zero face clipping!)
        hairBackPivot = new THREE.Group();
        hairBackPivot.position.set(0, 0.01, 0.092);
        headGroup.add(hairBackPivot);
        const backFlow = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.148, 0.34, 16), hairMat);
        backFlow.scale.set(1.02, 1.0, 0.52);
        backFlow.position.y = -0.15;
        addInkOutline(backFlow, 0.008, 0x181312);
        hairBackPivot.add(backFlow);
        // Side framing locks sitting neatly behind cheekbones
        for (const sx of [-1, 1]) {
            const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.012, 0.27, 8), hairMat);
            lock.position.set(sx * 0.124, -0.095, 0.022);
            lock.rotation.z = sx * 0.05;
            headGroup.add(lock);
        }
    }
    else {
        const backShort = new THREE.Mesh(new THREE.SphereGeometry(0.132, 16, 12), hairMat);
        backShort.position.set(0, -0.008, 0.026);
        backShort.scale.set(1.0, 0.96, 0.92);
        headGroup.add(backShort);
        for (const sx of [-1, 1]) {
            const sideTrim = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.095, 5), hairMat);
            sideTrim.position.set(sx * 0.118, -0.022, 0.002);
            sideTrim.rotation.x = Math.PI;
            headGroup.add(sideTrim);
        }
    }
    return { headGroup, hairBackPivot };
}
/**
 * Character 1: Seated Young Woman on Pavilion Bench (原创二次元优雅女性)
 * Detailed cream blouse with buttons, sage cardigan, pleated midi skirt,
 * gold wristwatch, and sculpted crimson ankle-strap high heels!
 */
function buildSeatedWoman() {
    const root = new THREE.Group();
    root.name = 'anime_woman_seated';
    const skinMat = createAnimeToonMaterial({ color: 0xffe8d8, gradient: TOON_GRADIENT_SOFT });
    const blouseMat = createAnimeToonMaterial({ color: 0xfbf7ee, gradient: TOON_GRADIENT_3 });
    const cardiganMat = createAnimeToonMaterial({ color: 0x7ba891, gradient: TOON_GRADIENT_3 });
    const skirtMat = createAnimeToonMaterial({ color: 0x355452, gradient: TOON_GRADIENT_3 });
    const heelMat = createAnimeToonMaterial({ color: 0xa63746, gradient: TOON_GRADIENT_3 });
    const goldMat = createAnimeToonMaterial({ color: 0xe6c36e, gradient: TOON_GRADIENT_3 });
    // Seated hips & multi-pleated midi skirt resting cleanly on bench top (y = 0)
    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.195, 0.22, 16), skirtMat);
    hips.position.set(0, 0.08, 0.02);
    addInkOutline(hips, 0.009, 0x1a2826);
    root.add(hips);
    const skirtLap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.135, 0.39), skirtMat);
    skirtLap.position.set(0, 0.068, -0.16);
    addInkOutline(skirtLap, 0.009, 0x1a2826);
    root.add(skirtLap);
    // Pleat drape skirt hem falling softly over bench front edge
    const skirtDrape = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.185, 0.24, 14), skirtMat);
    skirtDrape.position.set(0, -0.06, -0.32);
    skirtDrape.rotation.x = -0.15;
    root.add(skirtDrape);
    // Graceful calves & sculpted crimson ankle-strap high heels resting at y = -0.44 (deck y = 0.36)
    for (const sx of [-1, 1]) {
        const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.030, 0.38, 12), skinMat);
        calf.position.set(sx * 0.066, -0.19, -0.34 - (sx > 0 ? 0.04 : 0));
        calf.rotation.x = sx > 0 ? -0.18 : -0.05;
        addInkOutline(calf, 0.006, 0x2c201b);
        root.add(calf);
        // Sculpted high-heel shoe group
        const shoeGroup = new THREE.Group();
        shoeGroup.position.set(sx * 0.066, -0.41, -0.39 - (sx > 0 ? 0.05 : 0));
        const vamp = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.042, 0.165), heelMat);
        vamp.position.set(0, 0.018, -0.02);
        addInkOutline(vamp, 0.004, 0x2b1015);
        shoeGroup.add(vamp);
        const stiletto = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.007, 0.065, 6), heelMat);
        stiletto.position.set(0, -0.005, 0.055);
        shoeGroup.add(stiletto);
        const ankleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.005, 6, 12), heelMat);
        ankleStrap.rotation.x = Math.PI / 2;
        ankleStrap.position.set(0, 0.062, 0.032);
        shoeGroup.add(ankleStrap);
        root.add(shoeGroup);
    }
    // Upper body breathing pivot
    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.16, 0.03);
    root.add(torsoPivot);
    const blouse = new THREE.Mesh(new THREE.CylinderGeometry(0.130, 0.116, 0.42, 16), blouseMat);
    blouse.position.set(0, 0.22, 0);
    blouse.castShadow = true;
    addInkOutline(blouse, 0.009, 0x262626);
    torsoPivot.add(blouse);
    // Delicate pearl blouse buttons
    for (let b = 0; b < 3; b++) {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), goldMat);
        btn.position.set(0, 0.16 + b * 0.075, -0.124);
        torsoPivot.add(btn);
    }
    // Draped sage-green summer cardigan + arms + gold wristwatch
    for (const sx of [-1, 1]) {
        const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.39, 0.19), cardiganMat);
        lapel.position.set(sx * 0.112, 0.22, 0.016);
        addInkOutline(lapel, 0.008, 0x1d3028);
        torsoPivot.add(lapel);
        const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.033, 0.22, 10), cardiganMat);
        upperArm.position.set(sx * 0.168, 0.27, -0.02);
        upperArm.rotation.x = 0.32;
        upperArm.rotation.z = sx * 0.16;
        torsoPivot.add(upperArm);
        const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.025, 0.20, 10), skinMat);
        foreArm.position.set(sx * 0.145, 0.12, -0.12);
        foreArm.rotation.x = 0.85;
        foreArm.rotation.z = -sx * 0.22;
        torsoPivot.add(foreArm);
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.030, 8, 8), skinMat);
        hand.position.set(sx * 0.115, 0.055, -0.205);
        torsoPivot.add(hand);
    }
    // Gold wristwatch on left wrist
    const watch = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.006, 6, 12), goldMat);
    watch.position.set(-0.126, 0.075, -0.185);
    watch.rotation.x = 0.7;
    torsoPivot.add(watch);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.10, 10), skinMat);
    neck.position.set(0, 0.46, 0);
    torsoPivot.add(neck);
    const { headGroup, hairBackPivot } = buildAnimeHead({
        hairColor: 0x3b261e,
        hairSheenColor: 0x946f5d,
        irisTop: '#243c3a',
        irisBottom: '#579986',
        browColor: '#3d2820',
        isFemale: true,
    });
    headGroup.position.set(0, 0.58, -0.01);
    torsoPivot.add(headGroup);
    return {
        root,
        update(time) {
            torsoPivot.rotation.x = Math.sin(time * 1.4) * 0.016;
            headGroup.rotation.y = Math.sin(time * 0.55) * 0.14;
            headGroup.rotation.x = -0.03 + Math.cos(time * 0.7) * 0.028;
            if (hairBackPivot) {
                hairBackPivot.rotation.z = Math.sin(time * 1.8) * 0.035;
            }
        },
    };
}
/**
 * Character 2: Sketching High School Student (原创二次元躲雨少年)
 * Crisp summer uniform white shirt with folded collar, pocket, dark slacks,
 * white crew socks, brown loafers, pencil in hand & navy leather school bag beside feet!
 */
function buildSketchingStudent() {
    const root = new THREE.Group();
    root.name = 'anime_student_sketching';
    const skinMat = createAnimeToonMaterial({ color: 0xffe4cf, gradient: TOON_GRADIENT_SOFT });
    const shirtMat = createAnimeToonMaterial({ color: 0xf7fbff, gradient: TOON_GRADIENT_3 });
    const pantsMat = createAnimeToonMaterial({ color: 0x223044, gradient: TOON_GRADIENT_3 });
    const beltMat = createAnimeToonMaterial({ color: 0x261d17, gradient: TOON_GRADIENT_3 });
    const loaferMat = createAnimeToonMaterial({ color: 0x3e2a1e, gradient: TOON_GRADIENT_3 });
    const bagMat = createAnimeToonMaterial({ color: 0x1e2c42, gradient: TOON_GRADIENT_3 });
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.38), pantsMat);
    seatBase.position.set(0, 0.07, -0.12);
    addInkOutline(seatBase, 0.009, 0x151d2a);
    root.add(seatBase);
    for (const sx of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.044, 0.37, 12), pantsMat);
        leg.position.set(sx * 0.092, -0.16, -0.32);
        leg.rotation.x = -0.08;
        addInkOutline(leg, 0.007, 0x151d2a);
        root.add(leg);
        const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.040, 0.08, 10), shirtMat);
        sock.position.set(sx * 0.092, -0.36, -0.335);
        root.add(sock);
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.062, 0.195), loaferMat);
        shoe.position.set(sx * 0.092, -0.405, -0.37);
        addInkOutline(shoe, 0.005, 0x1f140e);
        root.add(shoe);
    }
    // Japanese Navy Leather School Bag resting beside student's right foot on deck (y = -0.44)
    const schoolBag = new THREE.Group();
    schoolBag.position.set(0.32, -0.30, -0.24);
    schoolBag.rotation.y = -0.35;
    const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.25, 0.11), bagMat);
    addInkOutline(bagBody, 0.007, 0x101824);
    schoolBag.add(bagBody);
    const bagHandle = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 6, 12, Math.PI), bagMat);
    bagHandle.position.y = 0.125;
    schoolBag.add(bagHandle);
    root.add(schoolBag);
    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.16, 0.02);
    root.add(torsoPivot);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.140, 0.142, 0.04, 14), beltMat);
    belt.position.set(0, 0.02, 0);
    torsoPivot.add(belt);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.136, 0.45, 16), shirtMat);
    torso.position.set(0, 0.25, 0);
    torso.castShadow = true;
    addInkOutline(torso, 0.01, 0x1d2938);
    torsoPivot.add(torso);
    // Shirt breast pocket & folded open collar
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.068, 0.01), createAnimeToonMaterial({ color: 0xeaf2fa, gradient: TOON_GRADIENT_3 }));
    pocket.position.set(-0.068, 0.31, -0.148);
    torsoPivot.add(pocket);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.070, 0.082, 0.065, 12), shirtMat);
    collar.position.set(0, 0.465, 0);
    torsoPivot.add(collar);
    // Left arm resting naturally near knee
    const leftSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.060, 0.15, 10), shirtMat);
    leftSleeve.position.set(-0.185, 0.36, -0.03);
    leftSleeve.rotation.z = 0.24;
    torsoPivot.add(leftSleeve);
    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.030, 0.32, 10), skinMat);
    leftArm.position.set(-0.205, 0.18, -0.14);
    leftArm.rotation.x = 0.68;
    torsoPivot.add(leftArm);
    const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
    leftHand.position.set(-0.205, 0.06, -0.24);
    torsoPivot.add(leftHand);
    // Right sketching arm holding a sharp wooden pencil
    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.18, 0.36, -0.02);
    torsoPivot.add(rightArmPivot);
    const rightSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.060, 0.15, 10), shirtMat);
    rightSleeve.rotation.z = -0.22;
    rightArmPivot.add(rightSleeve);
    const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.030, 0.30, 10), skinMat);
    rightArm.position.set(-0.02, -0.15, -0.11);
    rightArm.rotation.x = 0.72;
    rightArm.rotation.z = 0.20;
    rightArmPivot.add(rightArm);
    const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
    rightHand.position.set(-0.055, -0.255, -0.205);
    rightArmPivot.add(rightHand);
    const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.15, 6), createAnimeToonMaterial({ color: 0xe6a832, gradient: TOON_GRADIENT_3 }));
    pencil.position.set(-0.075, -0.265, -0.235);
    pencil.rotation.set(1.1, 0.25, 0.55);
    rightArmPivot.add(pencil);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.050, 0.10, 10), skinMat);
    neck.position.set(0, 0.50, 0);
    torsoPivot.add(neck);
    const { headGroup } = buildAnimeHead({
        hairColor: 0x1a2230,
        hairSheenColor: 0x526b8c,
        irisTop: '#1c2838',
        irisBottom: '#436285',
        browColor: '#1b222e',
        isFemale: false,
    });
    headGroup.position.set(0, 0.62, -0.01);
    torsoPivot.add(headGroup);
    return {
        root,
        update(time) {
            torsoPivot.rotation.x = 0.04 + Math.sin(time * 1.2 + 1.0) * 0.015;
            rightArmPivot.rotation.x = Math.sin(time * 3.8) * 0.04;
            rightArmPivot.rotation.z = Math.cos(time * 2.6) * 0.025;
            headGroup.rotation.x = 0.10 + Math.sin(time * 0.65) * 0.06;
            headGroup.rotation.y = -0.14 + Math.cos(time * 0.45) * 0.10;
        },
    };
}
/**
 * Builds both refined anime characters + richly detailed interactive pavilion props & Easter Eggs:
 * 1. Open Footwear Design Sketchbook (arched pages, twin-ring wire, eraser, ruler & pencil)
 * 2. Clear Vinyl Umbrella (folded & open variants with glistening 3D raindrops & metallic ribs)
 * 3. Steaming Hot Coffee Cup (porcelain C-handle, metallic teaspoon, saucer & soft steam)
 * 4. Artisan Dark Chocolate Bar (silver foil inner edge, sculpted cocoa squares & broken piece)
 * 5. Rain-Kissed Hydrangea Vase (celadon vase, green leaves & clustered blue-violet blooms)
 * 6. Handcrafted Wooden Shoe Last (sculpted arch & brass hinge)
 */
export function buildCharactersAndProps() {
    const root = new THREE.Group();
    root.name = 'characters_and_props';
    const woman = buildSeatedWoman();
    woman.root.position.set(-0.88, 0.80, 7.78);
    woman.root.rotation.y = 0.24;
    root.add(woman.root);
    const student = buildSketchingStudent();
    student.root.position.set(0.92, 0.80, 7.78);
    student.root.rotation.y = -0.32;
    root.add(student.root);
    const clickableTargets = [];
    // -------------------------------------------------------------------------
    // PROP 1 (SAFE HOMAGE EASTER EGG): Open Footwear Design Sketchbook + Tools
    // -------------------------------------------------------------------------
    const sketchbookGroup = new THREE.Group();
    sketchbookGroup.name = 'prop_sketchbook';
    sketchbookGroup.position.set(0.26, 0.804, 7.72);
    sketchbookGroup.rotation.y = -0.18;
    // Hard navy cover base
    const bookCover = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.010, 0.32), createAnimeToonMaterial({ color: 0x2f3e4e, gradient: TOON_GRADIENT_3 }));
    bookCover.position.y = 0.005;
    addInkOutline(bookCover, 0.004, 0x161d26);
    sketchbookGroup.add(bookCover);
    // Open drawing pages with hand-drawn footwear sketch texture
    const sketchTex = createFootwearSketchbookTexture();
    const sketchPages = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.014, 0.295), [
        createAnimeToonMaterial({ color: 0xebe4d4 }),
        createAnimeToonMaterial({ color: 0xebe4d4 }),
        createAnimeToonMaterial({ map: sketchTex, color: 0xffffff, gradient: TOON_GRADIENT_SOFT }),
        createAnimeToonMaterial({ color: 0x3b4856 }),
        createAnimeToonMaterial({ color: 0xebe4d4 }),
        createAnimeToonMaterial({ color: 0xebe4d4 }),
    ]);
    sketchPages.position.y = 0.016;
    sketchPages.castShadow = true;
    sketchPages.receiveShadow = true;
    sketchPages.userData = {
        propId: 'sketchbook',
        isEasterEgg: true,
        title: '✨ 致敬彩蛋 · 鞋履设计草图本',
        desc: '长椅上摊开的素描本，纸页间留着细腻的女士高跟鞋侧影、橡皮与几滴六月梅雨的水痕。',
    };
    sketchbookGroup.add(sketchPages);
    clickableTargets.push(sketchPages);
    // Twin-wire metal spiral rings along spine
    const wireMat = createAnimeToonMaterial({ color: 0x38424a });
    for (let i = -4; i <= 4; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0025, 6, 10), wireMat);
        ring.position.set(0, 0.022, i * 0.032);
        ring.rotation.y = Math.PI / 2;
        sketchbookGroup.add(ring);
    }
    // Green drafting pencil + white sleeved eraser + wooden scale ruler
    const benchPencil = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.17, 6), createAnimeToonMaterial({ color: 0x2a6e58 }));
    benchPencil.rotation.set(0, 0.45, Math.PI / 2);
    benchPencil.position.set(0.08, 0.028, 0.04);
    sketchbookGroup.add(benchPencil);
    const eraser = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.014, 0.022), createAnimeToonMaterial({ color: 0xfafaf8 }));
    eraser.position.set(-0.24, 0.008, 0.09);
    eraser.rotation.y = 0.25;
    sketchbookGroup.add(eraser);
    const eraserSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.015, 0.023), createAnimeToonMaterial({ color: 0x3866a8 }));
    eraserSleeve.position.set(-0.236, 0.008, 0.09);
    eraserSleeve.rotation.y = 0.25;
    sketchbookGroup.add(eraserSleeve);
    root.add(sketchbookGroup);
    // -------------------------------------------------------------------------
    // PROP 2 (SAFE HOMAGE EASTER EGG): Clear Vinyl Umbrella with 3D Water Droplets
    // -------------------------------------------------------------------------
    const umbrellaContainer = new THREE.Group();
    umbrellaContainer.name = 'prop_umbrella';
    root.add(umbrellaContainer);
    const vinylMat = new THREE.MeshPhysicalMaterial({
        color: 0xeafaff,
        transparent: true,
        opacity: 0.36,
        roughness: 0.06,
        metalness: 0.04,
        side: THREE.DoubleSide,
        depthWrite: false,
    });
    const whitePlasticMat = createAnimeToonMaterial({ color: 0xf7fbfc, gradient: TOON_GRADIENT_3 });
    const ribMat = createAnimeToonMaterial({ color: 0xaab8be, gradient: TOON_GRADIENT_3 });
    const dropMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
    });
    // 2A. Folded Clear Vinyl Umbrella leaning against front-left pillar
    const foldedUmbrella = new THREE.Group();
    foldedUmbrella.position.set(-1.92, 0.36, 5.24);
    foldedUmbrella.rotation.set(0.24, 0.32, -0.14);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.88, 8), ribMat);
    shaft.position.y = 0.44;
    foldedUmbrella.add(shaft);
    const tipCap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.006, 0.07, 8), whitePlasticMat);
    tipCap.position.y = 0.035;
    foldedUmbrella.add(tipCap);
    const foldedCanopy = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.66, 8), vinylMat);
    foldedCanopy.position.y = 0.40;
    foldedCanopy.rotation.x = Math.PI;
    foldedCanopy.userData = {
        propId: 'umbrella',
        isEasterEgg: true,
        title: '✨ 致敬彩蛋 · 收起的透明塑料伞',
        desc: '一把晶莹剔透的便利店透明塑料伞斜倚在木柱旁，伞面仍挂着新宿御苑的雨珠。',
    };
    addInkOutline(foldedCanopy, 0.004, 0x89a8b2);
    foldedUmbrella.add(foldedCanopy);
    clickableTargets.push(foldedCanopy);
    // Snap strap around folded umbrella
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.006, 6, 12), whitePlasticMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.y = 0.46;
    foldedUmbrella.add(strap);
    const handleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.84, 0),
        new THREE.Vector3(0, 0.96, 0),
        new THREE.Vector3(0.045, 0.99, 0),
        new THREE.Vector3(0.086, 0.95, 0),
        new THREE.Vector3(0.086, 0.89, 0),
    ]);
    const jHandle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 14, 0.013, 8, false), whitePlasticMat);
    foldedUmbrella.add(jHandle);
    umbrellaContainer.add(foldedUmbrella);
    // 2B. Opened Clear Vinyl Umbrella with 8 ribs + glistening 3D raindrops
    const openUmbrella = new THREE.Group();
    openUmbrella.position.set(-2.35, 0.72, 4.55);
    openUmbrella.rotation.set(0.42, 0.55, 0.58);
    openUmbrella.visible = false;
    const openCanopy = new THREE.Mesh(new THREE.SphereGeometry(0.58, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), vinylMat);
    openCanopy.position.y = 0.14;
    openUmbrella.add(openCanopy);
    // White edge trim ring along open canopy rim
    const rimTrim = new THREE.Mesh(new THREE.TorusGeometry(0.565, 0.006, 6, 24), whitePlasticMat);
    rimTrim.rotation.x = Math.PI / 2;
    rimTrim.position.y = 0.28;
    openUmbrella.add(rimTrim);
    for (let r = 0; r < 8; r++) {
        const a = (r / 8) * Math.PI * 2;
        const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.58, 4), ribMat);
        rib.position.set(Math.cos(a) * 0.26, 0.48, Math.sin(a) * 0.26);
        rib.rotation.z = -Math.cos(a) * 1.05;
        rib.rotation.x = Math.sin(a) * 1.05;
        openUmbrella.add(rib);
        // Glistening 3D water beads clinging to clear vinyl canopy
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), dropMat);
        bead.position.set(Math.cos(a + 0.3) * 0.36, 0.55, Math.sin(a + 0.3) * 0.36);
        openUmbrella.add(bead);
    }
    const openShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.84, 8), ribMat);
    openShaft.position.y = 0.30;
    openUmbrella.add(openShaft);
    const openHandle = jHandle.clone();
    openHandle.position.y = -0.96;
    openHandle.rotation.z = Math.PI;
    openUmbrella.add(openHandle);
    umbrellaContainer.add(openUmbrella);
    // -------------------------------------------------------------------------
    // PROP 3: Steaming Hot Coffee Cup with C-Handle & Metallic Teaspoon
    // -------------------------------------------------------------------------
    const coffeeGroup = new THREE.Group();
    coffeeGroup.name = 'prop_coffee';
    coffeeGroup.position.set(-0.36, 0.80, 7.72);
    const porcelainMat = createAnimeToonMaterial({ color: 0xfbf8f2, gradient: TOON_GRADIENT_3 });
    const silverMat = createAnimeToonMaterial({ color: 0xcfdbe0, gradient: TOON_GRADIENT_3 });
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.064, 0.014, 16), porcelainMat);
    saucer.position.y = 0.007;
    addInkOutline(saucer, 0.003, 0x3b332e);
    coffeeGroup.add(saucer);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.042, 0.086, 16), porcelainMat);
    cup.position.y = 0.056;
    addInkOutline(cup, 0.004, 0x3b332e);
    coffeeGroup.add(cup);
    // Curved porcelain C-handle
    const cupHandle = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.007, 6, 12, Math.PI * 1.25), porcelainMat);
    cupHandle.position.set(0.054, 0.058, 0);
    cupHandle.rotation.z = -Math.PI * 0.62;
    coffeeGroup.add(cupHandle);
    // Metallic teaspoon resting on saucer edge
    const spoon = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.004, 0.011), silverMat);
    spoon.position.set(-0.02, 0.017, -0.062);
    spoon.rotation.y = 0.35;
    coffeeGroup.add(spoon);
    const coffeeLiquid = new THREE.Mesh(new THREE.CircleGeometry(0.050, 14), new THREE.MeshBasicMaterial({ map: createCoffeeLatteTexture() }));
    coffeeLiquid.rotation.x = -Math.PI / 2;
    coffeeLiquid.position.y = 0.096;
    coffeeGroup.add(coffeeLiquid);
    // Soft rising coffee steam wisps
    const steamWisps = [];
    const steamMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
    });
    for (let i = 0; i < 4; i++) {
        const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.020, 8, 8), steamMat.clone());
        wisp.position.set(0, 0.12 + i * 0.06, 0);
        wisp.userData = { phase: i * 0.25 };
        coffeeGroup.add(wisp);
        steamWisps.push(wisp);
    }
    root.add(coffeeGroup);
    // -------------------------------------------------------------------------
    // PROP 4: Artisan Dark Chocolate Bar (Foil Edge + Sculpted Squares + Broken Piece)
    // -------------------------------------------------------------------------
    const chocGroup = new THREE.Group();
    chocGroup.name = 'prop_chocolate';
    chocGroup.position.set(-0.15, 0.812, 7.82);
    chocGroup.rotation.y = 0.35;
    const wrapper = new THREE.Mesh(new THREE.BoxGeometry(0.140, 0.018, 0.078), createAnimeToonMaterial({ map: createChocolateWrapperTexture(), gradient: TOON_GRADIENT_SOFT }));
    addInkOutline(wrapper, 0.004, 0x26150f);
    chocGroup.add(wrapper);
    // Silver foil inner lip
    const foilEdge = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.017, 0.074), silverMat);
    foilEdge.position.set(0.074, 0, 0);
    chocGroup.add(foilEdge);
    // Exposed sculpted cocoa squares
    const darkChocMat = createAnimeToonMaterial({ color: 0x3b1e14, gradient: TOON_GRADIENT_3 });
    for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
            const sq = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.014, 0.030), darkChocMat);
            sq.position.set(0.092 + c * 0.024, -0.001, -0.017 + r * 0.034);
            chocGroup.add(sq);
        }
    }
    // Broken-off single chocolate square resting beside bar
    const brokenSq = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.013, 0.028), darkChocMat);
    brokenSq.position.set(0.145, -0.003, -0.024);
    brokenSq.rotation.y = 0.42;
    chocGroup.add(brokenSq);
    root.add(chocGroup);
    // -------------------------------------------------------------------------
    // PROP 5: Rain-Kissed Hydrangea Vase (Celadon Vase + Leaves + Multi-Blooms)
    // -------------------------------------------------------------------------
    const hydrangeaGroup = new THREE.Group();
    hydrangeaGroup.name = 'prop_hydrangea';
    hydrangeaGroup.position.set(-1.80, 0.80, 6.28);
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.088, 0.22, 14), createAnimeToonMaterial({ color: 0xd2e8e0, gradient: TOON_GRADIENT_3 }));
    vase.position.y = 0.11;
    addInkOutline(vase, 0.005, 0x263834);
    hydrangeaGroup.add(vase);
    const leafMat = createAnimeToonMaterial({ color: 0x2b8f48, gradient: TOON_GRADIENT_3 });
    for (let l = 0; l < 4; l++) {
        const a = (l / 4) * Math.PI * 2 + 0.4;
        const lf = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), leafMat);
        lf.scale.set(1.2, 0.25, 0.75);
        lf.position.set(Math.cos(a) * 0.095, 0.23, Math.sin(a) * 0.095);
        lf.rotation.y = -a;
        hydrangeaGroup.add(lf);
    }
    const bloomCols = [0x82b4ff, 0xab96ff, 0xf2a8d8, 0x6ec6ff];
    for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 1), createAnimeToonMaterial({ color: bloomCols[i] ?? 0x82b4ff, gradient: TOON_GRADIENT_3 }));
        fl.position.set(Math.cos(a) * 0.062, 0.29 + (i % 2) * 0.04, Math.sin(a) * 0.062);
        addInkOutline(fl, 0.004, 0x2a2444);
        hydrangeaGroup.add(fl);
    }
    root.add(hydrangeaGroup);
    // -------------------------------------------------------------------------
    // PROP 6: Handcrafted Wooden Shoe Last with Brass Hinge
    // -------------------------------------------------------------------------
    const shoeLastGroup = new THREE.Group();
    shoeLastGroup.name = 'prop_shoe_last';
    shoeLastGroup.position.set(1.80, 0.80, 6.32);
    shoeLastGroup.rotation.y = -0.45;
    const lastWoodMat = createAnimeToonMaterial({ color: 0xc28b58, gradient: TOON_GRADIENT_3 });
    const lastBody = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.105, 0.24), lastWoodMat);
    lastBody.position.set(0, 0.052, 0);
    addInkOutline(lastBody, 0.005, 0x3b2616);
    shoeLastGroup.add(lastBody);
    const lastToe = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), lastWoodMat);
    lastToe.scale.set(0.95, 0.72, 1.3);
    lastToe.position.set(0, 0.036, -0.11);
    shoeLastGroup.add(lastToe);
    const lastAnkle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.14, 10), lastWoodMat);
    lastAnkle.position.set(0, 0.13, 0.06);
    lastAnkle.rotation.x = 0.18;
    shoeLastGroup.add(lastAnkle);
    const brassHinge = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, 0.042), createAnimeToonMaterial({ color: 0xd9b55c }));
    brassHinge.position.set(0, 0.105, -0.01);
    shoeLastGroup.add(brassHinge);
    shoeLastGroup.visible = false;
    root.add(shoeLastGroup);
    const interactiveProps = {
        sketchbook: sketchbookGroup,
        umbrella: umbrellaContainer,
        umbrellaFolded: foldedUmbrella,
        umbrellaOpen: openUmbrella,
        coffee: coffeeGroup,
        chocolate: chocGroup,
        hydrangea: hydrangeaGroup,
        shoeLast: shoeLastGroup,
    };
    return {
        root,
        interactiveProps,
        clickableTargets,
        setUmbrellaState(state) {
            foldedUmbrella.visible = state === 'folded';
            openUmbrella.visible = state === 'open';
        },
        update(time) {
            woman.update(time);
            student.update(time);
            if (coffeeGroup.visible) {
                for (const w of steamWisps) {
                    const ud = w.userData;
                    const t = (time * 0.42 + ud.phase) % 1.0;
                    w.position.y = 0.11 + t * 0.25;
                    w.position.x = Math.sin(time * 2.1 + ud.phase * 6.0) * 0.022 * t;
                    w.scale.setScalar(0.65 + t * 1.1);
                    w.material.opacity = Math.sin(t * Math.PI) * 0.34;
                }
            }
        },
    };
}
