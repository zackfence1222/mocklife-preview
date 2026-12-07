import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, TOON_GRADIENT_4, } from '../shaders/animeShaders.mjs';
import { createAsphaltTexture, createSignboardTexture, createPosterWallTexture, createTileFacadeTexture, createBrickWallTexture, createTealSidingTexture, createWindowInteriorTexture, } from '../utils/proceduralTextures.mjs';
function buildACUnit() {
    const g = new THREE.Group();
    const bodyMat = createAnimeToonMaterial({ color: 0xdce0e8, gradient: TOON_GRADIENT_3 });
    const darkMat = createAnimeToonMaterial({ color: 0x262838, gradient: TOON_GRADIENT_3 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.52, 0.30), bodyMat);
    addInkOutline(box, 0.01);
    g.add(box);
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 14), darkMat);
    fan.rotation.x = Math.PI / 2;
    fan.position.set(-0.12, 0, 0.15);
    g.add(fan);
    // Wall mounting L-brackets
    for (const bx of [-0.28, 0.28]) {
        const br = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.34), darkMat);
        br.position.set(bx, -0.28, -0.02);
        g.add(br);
    }
    return g;
}
export function buildElectricGuitar(bodyColor, pickguardColor = 0xf8f9fa, outline = 0.008) {
    const g = new THREE.Group();
    const bodyMat = createAnimeToonMaterial({ color: bodyColor, gradient: TOON_GRADIENT_3 });
    const guardMat = createAnimeToonMaterial({ color: pickguardColor, gradient: TOON_GRADIENT_3 });
    const neckMat = createAnimeToonMaterial({ color: 0xe6be8a, gradient: TOON_GRADIENT_3 });
    const darkMat = createAnimeToonMaterial({ color: 0x1d1c28, gradient: TOON_GRADIENT_3 });
    const goldMat = createAnimeToonMaterial({ color: 0xf5c542, gradient: TOON_GRADIENT_3 });
    // Lower & upper sculpted guitar body
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 16), bodyMat);
    lower.rotation.x = Math.PI / 2;
    lower.position.set(0, -0.06, 0);
    addInkOutline(lower, outline);
    g.add(lower);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.05, 16), bodyMat);
    upper.rotation.x = Math.PI / 2;
    upper.position.set(0, 0.11, 0);
    addInkOutline(upper, outline);
    g.add(upper);
    // Pickguard & pickups
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.012), guardMat);
    guard.position.set(0.03, 0.01, 0.028);
    g.add(guard);
    for (const py of [-0.07, 0.03]) {
        const pickup = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.032, 0.018), goldMat);
        pickup.position.set(0, py, 0.034);
        g.add(pickup);
    }
    // Neck & fretboard
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.56, 0.026), neckMat);
    neck.position.set(0, 0.44, 0.006);
    addInkOutline(neck, outline * 0.7);
    g.add(neck);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.52, 0.012), darkMat);
    board.position.set(0, 0.43, 0.02);
    g.add(board);
    // Headstock
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.15, 0.024), bodyMat);
    head.position.set(0.012, 0.77, 0.004);
    head.rotation.z = -0.08;
    addInkOutline(head, outline * 0.7);
    g.add(head);
    return g;
}
export function buildStreetAndBuildings() {
    const root = new THREE.Group();
    root.name = 'shimokitazawa_street_and_buildings';
    const asphaltTex = createAsphaltTexture();
    const roadMat = createAnimeToonMaterial({ map: asphaltTex, color: 0xffffff, gradient: TOON_GRADIENT_4 });
    const sidewalkMat = createAnimeToonMaterial({ color: 0x73768f, gradient: TOON_GRADIENT_3 });
    const concreteMat = createAnimeToonMaterial({ color: 0x8e92a8, gradient: TOON_GRADIENT_3 });
    const darkTrimMat = createAnimeToonMaterial({ color: 0x262538, gradient: TOON_GRADIENT_3 });
    const pipeMat = createAnimeToonMaterial({ color: 0x5c6278, gradient: TOON_GRADIENT_3 });
    const woodMat = createAnimeToonMaterial({ color: 0x9c6644, gradient: TOON_GRADIENT_3 });
    const brickMat = createAnimeToonMaterial({ map: createBrickWallTexture(), color: 0xffffff, gradient: TOON_GRADIENT_3 });
    const tealWallMat = createAnimeToonMaterial({ map: createTealSidingTexture(), color: 0xffffff, gradient: TOON_GRADIENT_3 });
    const creamWallMat = createAnimeToonMaterial({ map: createTileFacadeTexture(), color: 0xffffff, gradient: TOON_GRADIENT_3 });
    const windowGlowWarm = new THREE.MeshBasicMaterial({ map: createWindowInteriorTexture('warm_cafe') });
    const windowGlowCool = new THREE.MeshBasicMaterial({ map: createWindowInteriorTexture('cool_studio') });
    const windowGlowVintage = new THREE.MeshBasicMaterial({ map: createWindowInteriorTexture('vintage_display') });
    const bulbWarmMat = new THREE.MeshBasicMaterial({ color: 0xffe9b0 });
    const neonPinkMat = new THREE.MeshBasicMaterial({ color: 0xff4d8d });
    const neonCyanMat = new THREE.MeshBasicMaterial({ color: 0x45f0df });
    const neonYellowMat = new THREE.MeshBasicMaterial({ color: 0xffd43b });
    // 1. Ground street asphalt (split around the SHELTER stairwell cutout so there's zero z-fighting!)
    const mainRoad = new THREE.Mesh(new THREE.PlaneGeometry(34, 10.2), roadMat);
    mainRoad.rotation.x = -Math.PI / 2;
    mainRoad.position.set(0, 0, 2.9);
    mainRoad.receiveShadow = true;
    root.add(mainRoad);
    // Sidewalk left & right of SHELTER stairwell entrance (z = -2.2 to -3.2)
    const leftWalk = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.14, 1.4), sidewalkMat);
    leftWalk.position.set(-8.1, 0.05, -2.25);
    leftWalk.receiveShadow = true;
    root.add(leftWalk);
    const rightWalk = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.14, 1.4), sidewalkMat);
    rightWalk.position.set(8.1, 0.05, -2.25);
    rightWalk.receiveShadow = true;
    root.add(rightWalk);
    // Opposite side sidewalk (south side, z = +5.2)
    const southWalk = new THREE.Mesh(new THREE.BoxGeometry(34, 0.16, 2.6), sidewalkMat);
    southWalk.position.set(0, 0.06, 6.2);
    southWalk.receiveShadow = true;
    root.add(southWalk);
    // =========================================================================
    // 2. CENTER BUILDING: SHELTER BUILDING (x = -2.4 to +2.4, above stairwell)
    // =========================================================================
    const shelterBldg = new THREE.Group();
    shelterBldg.name = 'shelter_building';
    // Left & right structural piers framing the open stairwell (x = -1.2 to +1.2 is OPEN!)
    const leftPier = new THREE.Mesh(new THREE.BoxGeometry(1.2, 8.8, 5.8), concreteMat);
    leftPier.position.set(-1.8, 4.4, -5.5);
    leftPier.castShadow = true;
    leftPier.receiveShadow = true;
    addInkOutline(leftPier, 0.025);
    shelterBldg.add(leftPier);
    const rightPier = new THREE.Mesh(new THREE.BoxGeometry(1.2, 8.8, 5.8), concreteMat);
    rightPier.position.set(1.8, 4.4, -5.5);
    rightPier.castShadow = true;
    rightPier.receiveShadow = true;
    addInkOutline(rightPier, 0.025);
    shelterBldg.add(rightPier);
    // Upper stories spanning above the stairwell entrance (y = 2.9 to 8.8)
    const upperBlock = new THREE.Mesh(new THREE.BoxGeometry(2.5, 5.9, 5.8), creamWallMat);
    upperBlock.position.set(0, 5.85, -5.5);
    upperBlock.castShadow = true;
    addInkOutline(upperBlock, 0.025);
    shelterBldg.add(upperBlock);
    // 2F & 3F glowing windows with balconies
    for (const wy of [4.3, 6.6]) {
        for (const wx of [-1.25, 0, 1.25]) {
            const frame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, 0.12), darkTrimMat);
            frame.position.set(wx, wy, -2.58);
            shelterBldg.add(frame);
            const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.1), wy > 5 ? windowGlowCool : windowGlowWarm);
            pane.position.set(wx, wy, -2.51);
            shelterBldg.add(pane);
        }
        const balcony = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 0.55), darkTrimMat);
        balcony.position.set(0, wy - 0.72, -2.35);
        shelterBldg.add(balcony);
        // Iron balcony safety handrail + vertical balusters
        const railTop = new THREE.Mesh(new THREE.BoxGeometry(4.42, 0.06, 0.06), darkTrimMat);
        railTop.position.set(0, wy - 0.12, -2.09);
        shelterBldg.add(railTop);
        for (let bx = -2.1; bx <= 2.15; bx += 0.42) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 6), darkTrimMat);
            post.position.set(bx, wy - 0.42, -2.09);
            shelterBldg.add(post);
        }
    }
    // Rooftop parapet trim + galvanized vertical rain downspouts on SHELTER piers
    const roofParapet = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.24, 6.0), darkTrimMat);
    roofParapet.position.set(0, 8.92, -5.5);
    shelterBldg.add(roofParapet);
    for (const dx of [-2.38, 2.38]) {
        const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 8.6, 8), pipeMat);
        drain.position.set(dx, 4.3, -2.54);
        addInkOutline(drain, 0.008);
        shelterBldg.add(drain);
    }
    // Wall-mounted AC outdoor units on 2F & 3F balconies
    const ac1 = buildACUnit();
    ac1.position.set(1.78, 3.92, -2.32);
    shelterBldg.add(ac1);
    const ac2 = buildACUnit();
    ac2.position.set(-1.78, 6.22, -2.32);
    shelterBldg.add(ac2);
    // Vertical glowing side neon sign "SHELTER"
    const vertSignFrame = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.7, 0.22), darkTrimMat);
    vertSignFrame.position.set(-2.55, 4.7, -2.35);
    addInkOutline(vertSignFrame, 0.015);
    shelterBldg.add(vertSignFrame);
    const vertGlow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.5, 0.25), neonPinkMat);
    vertGlow.position.set(-2.55, 4.7, -2.35);
    shelterBldg.add(vertGlow);
    // Rooftop AC units & water tank silhouette
    const roofUnit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.2), darkTrimMat);
    roofUnit.position.set(0.8, 9.25, -4.4);
    addInkOutline(roofUnit, 0.02);
    shelterBldg.add(roofUnit);
    root.add(shelterBldg);
    // =========================================================================
    // 3. LEFT BUILDING: RETRO VINTAGE CLOTHING SHOP (复古古着店)
    // =========================================================================
    const vintageShop = new THREE.Group();
    vintageShop.name = 'vintage_clothing_shop';
    vintageShop.position.set(-6.5, 0, -2.6);
    const vBody = new THREE.Mesh(new THREE.BoxGeometry(8.0, 7.6, 5.4), brickMat);
    vBody.position.set(0, 3.8, -2.7);
    vBody.castShadow = true;
    vBody.receiveShadow = true;
    addInkOutline(vBody, 0.025);
    vintageShop.add(vBody);
    // Warm wooden shopfront paneling
    const vFront = new THREE.Mesh(new THREE.BoxGeometry(7.8, 3.1, 0.25), woodMat);
    vFront.position.set(0, 1.55, -0.05);
    vintageShop.add(vFront);
    // Large glowing vintage shop display window (painted anime vintage interior!)
    const vWindow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.05), windowGlowVintage);
    vWindow.position.set(-0.8, 1.55, 0.09);
    vintageShop.add(vWindow);
    // Hanging warm retro pendant lanterns beneath vintage awning
    for (const lx of [-2.4, -0.8, 0.8]) {
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.34, 6), darkTrimMat);
        cord.position.set(lx, 2.74, 0.92);
        vintageShop.add(cord);
        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bulbWarmMat);
        lantern.scale.set(1, 1.25, 1);
        lantern.position.set(lx, 2.52, 0.92);
        addInkOutline(lantern, 0.008);
        vintageShop.add(lantern);
    }
    // Vintage shop AC unit & rooftop trim
    const vAc = buildACUnit();
    vAc.position.set(-3.4, 4.4, 0.16);
    vintageShop.add(vAc);
    // Wooden door on right side of vintage shop
    const vDoor = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.35, 0.14), darkTrimMat);
    vDoor.position.set(2.55, 1.25, 0.06);
    addInkOutline(vDoor, 0.012);
    vintageShop.add(vDoor);
    const vDoorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.35), windowGlowWarm);
    vDoorGlass.position.set(2.55, 1.55, 0.14);
    vintageShop.add(vDoorGlass);
    // Striped retro burgundy & mustard awning
    const awningColors = [0xb02e3a, 0xf2c14e];
    for (let i = 0; i < 10; i++) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 1.25), createAnimeToonMaterial({ color: awningColors[i % 2] ?? 0xb02e3a, gradient: TOON_GRADIENT_3 }));
        stripe.position.set(-3.42 + i * 0.76, 2.95, 0.58);
        stripe.rotation.x = 0.28;
        stripe.castShadow = true;
        vintageShop.add(stripe);
    }
    // Vintage shop signboard
    const vintageSignTex = createSignboardTexture({
        bg: '#2c1e1a',
        border: '#f2c14e',
        title: 'SHIMO-KITA 古着',
        subtitle: 'RETRO VINTAGE CLOTHING',
        titleColor: '#fff5dc',
        subColor: '#f2c14e',
    });
    const vSign = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.92, 0.18), createAnimeToonMaterial({ map: vintageSignTex, emissive: 0x332211, emissiveIntensity: 0.45 }));
    vSign.position.set(0, 3.65, 0.18);
    addInkOutline(vSign, 0.016);
    vintageShop.add(vSign);
    // Outdoor Rolling Vintage Clothing Racks with colorful hanging clothes!
    const shirtColors = [0xe63946, 0x457b9d, 0xf4a261, 0x2a9d8f, 0xe9c46a, 0x9b5de5, 0xf15bb5, 0x3a86ff];
    for (const rackX of [-2.1, 0.4]) {
        const rack = new THREE.Group();
        rack.position.set(rackX, 0.12, 0.85);
        const barMat = createAnimeToonMaterial({ color: 0x36394c, gradient: TOON_GRADIENT_3 });
        for (const px of [-0.75, 0.75]) {
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.42, 8), barMat);
            pole.position.set(px, 0.71, 0);
            rack.add(pole);
        }
        const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.56, 8), barMat);
        topBar.rotation.z = Math.PI / 2;
        topBar.position.set(0, 1.4, 0);
        rack.add(topBar);
        const baseShelf = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.05, 0.42), woodMat);
        baseShelf.position.set(0, 0.12, 0);
        rack.add(baseShelf);
        // 7 colorful hanging vintage shirts/jackets per rack
        for (let s = 0; s < 7; s++) {
            const sx = -0.62 + s * 0.205;
            const col = shirtColors[(s + (rackX > 0 ? 3 : 0)) % shirtColors.length] ?? 0xe63946;
            const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.72 + (s % 2) * 0.12, 0.34), createAnimeToonMaterial({ color: col, gradient: TOON_GRADIENT_3 }));
            shirt.position.set(sx, 0.98, 0);
            shirt.rotation.y = (s % 2 === 0 ? 1 : -1) * 0.06;
            shirt.castShadow = true;
            addInkOutline(shirt, 0.008);
            rack.add(shirt);
        }
        vintageShop.add(rack);
    }
    // Retro neon "OPEN" glowing tube in window
    const openNeon = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.24, 0.05), neonCyanMat);
    openNeon.position.set(-2.1, 2.15, 0.12);
    vintageShop.add(openNeon);
    // Upper floor windows on vintage shop
    for (const wx of [-2.4, 0, 2.4]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.5, 0.14), darkTrimMat);
        win.position.set(wx, 5.4, 0.02);
        vintageShop.add(win);
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.32), windowGlowWarm);
        glass.position.set(wx, 5.4, 0.10);
        vintageShop.add(glass);
    }
    root.add(vintageShop);
    // =========================================================================
    // 4. RIGHT BUILDING: CLUTTERED INDIE MUSIC & GUITAR SHOP (杂乱的乐器行)
    // =========================================================================
    const musicShop = new THREE.Group();
    musicShop.name = 'indie_music_shop';
    musicShop.position.set(6.5, 0, -2.6);
    const mBody = new THREE.Mesh(new THREE.BoxGeometry(8.0, 8.2, 5.4), tealWallMat);
    mBody.position.set(0, 4.1, -2.7);
    mBody.castShadow = true;
    mBody.receiveShadow = true;
    addInkOutline(mBody, 0.025);
    musicShop.add(mBody);
    // Music shop signboard
    const musicSignTex = createSignboardTexture({
        bg: '#161426',
        border: '#45f0df',
        title: 'FUZZ & STRING',
        subtitle: '下北沢 楽器 · GUITARS & AMPS',
        titleColor: '#45f0df',
        subColor: '#ff70a6',
    });
    const mSign = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.98, 0.20), createAnimeToonMaterial({ map: musicSignTex, emissive: 0x102833, emissiveIntensity: 0.55 }));
    mSign.position.set(0, 3.65, 0.18);
    addInkOutline(mSign, 0.016);
    musicShop.add(mSign);
    // Open-front recessed guitar & amp alcove (rich cluttered depth!)
    const alcoveBg = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.95, 0.18), darkTrimMat);
    alcoveBg.position.set(0, 1.55, -0.05);
    musicShop.add(alcoveBg);
    // Poster corkboard inside music shop entrance
    const corkPosterTex = createPosterWallTexture(99);
    const corkBoard = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.9), createAnimeToonMaterial({ map: corkPosterTex, gradient: TOON_GRADIENT_3 }));
    corkBoard.position.set(-2.2, 1.72, 0.06);
    musicShop.add(corkBoard);
    // Illuminated guitar display showcase window
    const mWindowGlow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), windowGlowWarm);
    mWindowGlow.position.set(1.2, 1.65, 0.06);
    musicShop.add(mWindowGlow);
    // 6 Vibrant Electric Guitars on display rack & wall hangers!
    const guitarConfigs = [
        { x: -0.45, y: 1.05, z: 0.58, col: 0x1a1a24, guard: 0xf5c542, ry: 0.18 }, // Black & gold LP
        { x: 0.15, y: 1.05, z: 0.62, col: 0xe63946, guard: 0xffffff, ry: -0.1 }, // Cherry red
        { x: 0.78, y: 1.05, z: 0.55, col: 0xf4d35e, guard: 0x1a1a24, ry: 0.12 }, // Butterscotch Tele
        { x: 1.42, y: 1.05, z: 0.60, col: 0x4ea8de, guard: 0xffffff, ry: -0.15 }, // Sky blue Jazz Bass
        { x: 2.05, y: 1.05, z: 0.56, col: 0xff70a6, guard: 0xfff0f6, ry: 0.1 }, // Pastel pink Strat
        { x: 2.65, y: 1.05, z: 0.58, col: 0x52b788, guard: 0x1b1a26, ry: -0.12 }, // Mint green
    ];
    for (const cfg of guitarConfigs) {
        const g = buildElectricGuitar(cfg.col, cfg.guard, 0.009);
        g.position.set(cfg.x, cfg.y, cfg.z);
        g.rotation.set(-0.18, cfg.ry, 0);
        musicShop.add(g);
        // Mini A-frame guitar stand
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.34), darkTrimMat);
        stand.position.set(cfg.x, 0.16, cfg.z);
        musicShop.add(stand);
    }
    // Stacked vintage guitar amps & crates outside the music shop!
    const ampMat = createAnimeToonMaterial({ color: 0x1f1e2c, gradient: TOON_GRADIENT_3 });
    const ampGrillMat = createAnimeToonMaterial({ color: 0x454357, gradient: TOON_GRADIENT_3 });
    const goldTrimMat = createAnimeToonMaterial({ color: 0xf0c14b, gradient: TOON_GRADIENT_3 });
    const ampPositions = [
        { x: -2.6, y: 0.52, z: 0.65, w: 0.85, h: 0.80, d: 0.45 },
        { x: -2.6, y: 1.15, z: 0.63, w: 0.72, h: 0.44, d: 0.38 },
        { x: -1.55, y: 0.46, z: 0.72, w: 0.68, h: 0.68, d: 0.42 },
        { x: 3.25, y: 0.48, z: 0.65, w: 0.74, h: 0.72, d: 0.42 },
    ];
    for (const a of ampPositions) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(a.w, a.h, a.d), ampMat);
        box.position.set(a.x, a.y, a.z);
        box.castShadow = true;
        addInkOutline(box, 0.014);
        musicShop.add(box);
        const grill = new THREE.Mesh(new THREE.BoxGeometry(a.w - 0.1, a.h - 0.18, 0.04), ampGrillMat);
        grill.position.set(a.x, a.y - 0.04, a.z + a.d * 0.5 + 0.01);
        musicShop.add(grill);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(a.w - 0.08, 0.1, 0.04), goldTrimMat);
        panel.position.set(a.x, a.y + a.h * 0.5 - 0.09, a.z + a.d * 0.5 + 0.012);
        musicShop.add(panel);
    }
    // Neon guitar silhouette sign
    const neonBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.08), neonYellowMat);
    neonBar.position.set(-2.2, 2.85, 0.22);
    musicShop.add(neonBar);
    // Upper windows on music shop
    for (const wx of [-2.4, 0, 2.4]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.5, 0.14), darkTrimMat);
        win.position.set(wx, 5.7, 0.02);
        musicShop.add(win);
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.32), windowGlowCool);
        glass.position.set(wx, 5.7, 0.10);
        musicShop.add(glass);
    }
    root.add(musicShop);
    // =========================================================================
    // 5. JAPANESE UTILITY POLES, STREETLAMPS & OVERHEAD POWER WIRES
    // =========================================================================
    const poleMat = createAnimeToonMaterial({ color: 0x52566b, gradient: TOON_GRADIENT_3 });
    const poleCoords = [
        [-8.8, -1.6],
        [3.8, -1.65],
        [-4.2, 5.4],
        [6.8, 5.4],
    ];
    const poleTops = [];
    for (const [px, pz] of poleCoords) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 9.2, 10), poleMat);
        pole.position.set(px, 4.6, pz);
        pole.castShadow = true;
        addInkOutline(pole, 0.015);
        root.add(pole);
        // Crossbar
        const cross = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.1), darkTrimMat);
        cross.position.set(px, 8.3, pz);
        root.add(cross);
        // Warm streetlamp fixture
        const lampArm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, 0.07), darkTrimMat);
        lampArm.position.set(px + (pz < 0 ? 0.3 : -0.3), 5.6, pz + (pz < 0 ? 0.45 : -0.45));
        root.add(lampArm);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bulbWarmMat);
        bulb.position.set(px + (pz < 0 ? 0.5 : -0.5), 5.48, pz + (pz < 0 ? 0.72 : -0.72));
        root.add(bulb);
        poleTops.push(new THREE.Vector3(px, 8.3, pz));
    }
    // Tangled Shimokitazawa overhead power cables (iconic anime urban framing!)
    const wireMat = new THREE.LineBasicMaterial({ color: 0x161426 });
    const wirePairs = [
        [0, 1],
        [2, 3],
        [0, 2],
        [1, 3],
        [1, 2],
    ];
    for (const [a, b] of wirePairs) {
        const topA = poleTops[a];
        const topB = poleTops[b];
        if (!topA || !topB)
            continue;
        for (const offset of [-0.35, 0, 0.35]) {
            const p1 = topA.clone().add(new THREE.Vector3(offset, 0, 0));
            const p2 = topB.clone().add(new THREE.Vector3(offset, 0, 0));
            const mid = p1.clone().lerp(p2, 0.5);
            mid.y -= 0.75 + Math.abs(offset) * 0.5;
            const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
            const pts = curve.getPoints(16);
            const geo = new THREE.BufferGeometry().setFromPoints(pts);
            root.add(new THREE.Line(geo, wireMat));
        }
    }
    // Japanese street manhole cover & roadside storm drain grates
    const manhole = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.015, 16), pipeMat);
    manhole.position.set(-1.1, 0.01, 1.6);
    addInkOutline(manhole, 0.008);
    root.add(manhole);
    for (const gx of [-5.2, 2.8, 7.6]) {
        const grate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.28), darkTrimMat);
        grate.position.set(gx, 0.01, -1.38);
        root.add(grate);
    }
    // Opposite south-side Shimokitazawa wooden fence & low shopfront (for rich look-back views!)
    const southFenceMat = createAnimeToonMaterial({ color: 0x3b354c, gradient: TOON_GRADIENT_3 });
    const southShop = new THREE.Mesh(new THREE.BoxGeometry(26, 2.4, 1.6), southFenceMat);
    southShop.position.set(0, 1.2, 7.6);
    addInkOutline(southShop, 0.02);
    root.add(southShop);
    // Distant Tokyo / Shimokitazawa skyline silhouette backdrop
    const skylineMat = createAnimeToonMaterial({ color: 0x20223b, gradient: TOON_GRADIENT_3 });
    const skylinePositions = [
        [-16, 6.5, -14, 7, 13, 6],
        [-8, 8.0, -17, 9, 16, 6],
        [10, 7.5, -15, 8, 15, 6],
        [17, 6.0, -10, 6, 12, 8],
        [-16, 5.5, 11, 7, 11, 6],
        [15, 6.5, 11, 8, 13, 6],
        [0, 6.5, 13.5, 18, 13, 5],
    ];
    for (const [x, y, z, w, h, d] of skylinePositions) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), skylineMat);
        b.position.set(x, y, z);
        root.add(b);
    }
    return root;
}
