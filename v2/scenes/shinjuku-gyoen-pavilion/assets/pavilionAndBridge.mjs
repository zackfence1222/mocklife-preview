import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, TOON_GRADIENT_4, } from '../shaders/animeShaders.mjs';
import { createHinokiWoodTexture, createRoofTileTexture, createMossyStoneTexture, } from '../utils/animeTextures.mjs';
/**
 * High-detail Shinjuku Gyoen Wooden Pavilion (新宿御苑·木质凉亭 / 东屋),
 * Arched Japanese Garden Bridge (太鼓桥), and Yukimi-doro Stone Lantern (雪见灯笼).
 *
 * Upgraded architectural details:
 * - Diagonal timber knee braces, exposed eave rafters, 4 hipped ridge ribs & eave-end tiles
 * - Vertical wooden lattice balustrades behind benches & stone plinth entry step
 * - Copper rain chain (Kusari-doi / 锁樋) dripping into a mossy stone catch-basin
 * - Translucent glass wind chime (风铃) with swaying paper tanzaku strip
 * - Arched bridge structural under-girders, mid-rails & stone end bollards
 */
export function buildPavilionAndBridge() {
    const root = new THREE.Group();
    root.name = 'pavilion_and_bridge';
    const woodLightTex = createHinokiWoodTexture(false);
    const woodDarkTex = createHinokiWoodTexture(true);
    const roofTex = createRoofTileTexture();
    const stoneTex = createMossyStoneTexture();
    const timberMat = createAnimeToonMaterial({
        map: woodDarkTex,
        color: 0xd9c3ad,
        gradient: TOON_GRADIENT_3,
    });
    const benchWoodMat = createAnimeToonMaterial({
        map: woodLightTex,
        color: 0xf2dec8,
        gradient: TOON_GRADIENT_3,
    });
    const roofMat = createAnimeToonMaterial({
        map: roofTex,
        color: 0xbfd8cf,
        gradient: TOON_GRADIENT_4,
    });
    const roofTrimMat = createAnimeToonMaterial({
        color: 0x243a34,
        gradient: TOON_GRADIENT_3,
    });
    const copperMat = createAnimeToonMaterial({
        color: 0x5d8d7e,
        gradient: TOON_GRADIENT_3,
    });
    const stoneMat = createAnimeToonMaterial({
        map: stoneTex,
        color: 0xcad6d0,
        gradient: TOON_GRADIENT_3,
    });
    const darkMetalMat = createAnimeToonMaterial({
        color: 0x2b3438,
        gradient: TOON_GRADIENT_3,
    });
    // =========================================================================
    // 1. WOODEN PAVILION (新宿御苑·木质凉亭) at (0, 0, 6.8)
    // =========================================================================
    const pavilion = new THREE.Group();
    pavilion.name = 'shinjuku_wooden_pavilion';
    pavilion.position.set(0, 0, 6.8);
    root.add(pavilion);
    // Tiered stone foundation plinth + front cut-stone step
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.16, 0.34, 4.34), stoneMat);
    plinth.position.set(0, 0.16, 0);
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    addInkOutline(plinth, 0.02, 0x182622);
    pavilion.add(plinth);
    const frontStep = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.18, 0.48), stoneMat);
    frontStep.position.set(0, 0.09, -2.35);
    frontStep.receiveShadow = true;
    addInkOutline(frontStep, 0.015, 0x182622);
    pavilion.add(frontStep);
    // Raised Hinoki wooden deck floor (top at y = 0.36) + perimeter trim frame
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.74, 0.08, 3.92), timberMat);
    deck.position.set(0, 0.34, 0);
    deck.receiveShadow = true;
    pavilion.add(deck);
    // 6 Main Cypress Columns (y = 0.36 to y = 2.86) with stone plinth boots & diagonal knee braces
    const postGeo = new THREE.CylinderGeometry(0.11, 0.128, 2.52, 12);
    const postFootGeo = new THREE.CylinderGeometry(0.165, 0.19, 0.14, 10);
    const braceGeo = new THREE.BoxGeometry(0.085, 0.56, 0.085);
    const postCoords = [
        [-2.12, -1.72],
        [2.12, -1.72],
        [-2.12, 0.0],
        [2.12, 0.0],
        [-2.12, 1.72],
        [2.12, 1.72],
    ];
    postCoords.forEach(([px, pz]) => {
        const foot = new THREE.Mesh(postFootGeo, stoneMat);
        foot.position.set(px, 0.43, pz);
        pavilion.add(foot);
        // Dark bronze base collar
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.136, 0.08, 12), darkMetalMat);
        collar.position.set(px, 0.52, pz);
        pavilion.add(collar);
        const post = new THREE.Mesh(postGeo, timberMat);
        post.position.set(px, 1.62, pz);
        post.castShadow = true;
        post.receiveShadow = true;
        addInkOutline(post, 0.015, 0x1a1512);
        pavilion.add(post);
        // Traditional Masugumi (斗拱) capital block
        const capital = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.34), timberMat);
        capital.position.set(px, 2.74, pz);
        addInkOutline(capital, 0.01, 0x1a1512);
        pavilion.add(capital);
        // Diagonal knee braces along X (inward toward center)
        const dirX = px < 0 ? 1 : -1;
        const kbX = new THREE.Mesh(braceGeo, timberMat);
        kbX.position.set(px + dirX * 0.25, 2.52, pz);
        kbX.rotation.z = dirX * -0.78;
        pavilion.add(kbX);
        // Diagonal knee braces along Z for corner posts
        if (Math.abs(pz) > 0.5) {
            const dirZ = pz < 0 ? 1 : -1;
            const kbZ = new THREE.Mesh(braceGeo, timberMat);
            kbZ.position.set(px, 2.52, pz + dirZ * 0.25);
            kbZ.rotation.x = dirZ * 0.78;
            pavilion.add(kbZ);
        }
    });
    // Perimeter Eave Beams (桁 / 梁)
    const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(4.72, 0.18, 0.18), timberMat);
    frontBeam.position.set(0, 2.82, -1.72);
    frontBeam.castShadow = true;
    addInkOutline(frontBeam, 0.014, 0x1a1512);
    pavilion.add(frontBeam);
    const backBeam = frontBeam.clone();
    backBeam.position.z = 1.72;
    pavilion.add(backBeam);
    for (const sx of [-2.12, 2.12]) {
        const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 3.84), timberMat);
        sideBeam.position.set(sx, 2.82, 0);
        sideBeam.castShadow = true;
        addInkOutline(sideBeam, 0.014, 0x1a1512);
        pavilion.add(sideBeam);
    }
    // Interior Ceiling Cross-Tie Beams & Exposed Eave Rafters (垂木)
    for (const bz of [-0.6, 0.6]) {
        const tie = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.13, 0.13), timberMat);
        tie.position.set(0, 2.86, bz);
        pavilion.add(tie);
    }
    // Exposed wooden rafters lining front & back eaves
    const rafterGeoFB = new THREE.BoxGeometry(0.055, 0.065, 1.05);
    for (let i = -8; i <= 8; i++) {
        const rx = i * 0.34;
        const rf = new THREE.Mesh(rafterGeoFB, benchWoodMat);
        rf.position.set(rx, 2.69, -2.02);
        rf.rotation.x = 0.22;
        pavilion.add(rf);
        const rb = new THREE.Mesh(rafterGeoFB, benchWoodMat);
        rb.position.set(rx, 2.69, 2.02);
        rb.rotation.x = -0.22;
        pavilion.add(rb);
    }
    // Exposed rafters on left & right eaves
    const rafterGeoLR = new THREE.BoxGeometry(1.02, 0.065, 0.055);
    for (let i = -6; i <= 6; i++) {
        const rz = i * 0.36;
        const rl = new THREE.Mesh(rafterGeoLR, benchWoodMat);
        rl.position.set(-2.42, 2.69, rz);
        rl.rotation.z = -0.22;
        pavilion.add(rl);
        const rr = new THREE.Mesh(rafterGeoLR, benchWoodMat);
        rr.position.set(2.42, 2.69, rz);
        rr.rotation.z = 0.22;
        pavilion.add(rr);
    }
    // Sweeping Traditional Japanese Hipped Roof (宝形造)
    const roofLowerGeo = new THREE.ConeGeometry(4.42, 1.18, 4);
    roofLowerGeo.rotateY(Math.PI / 4);
    const roofLower = new THREE.Mesh(roofLowerGeo, roofMat);
    roofLower.scale.set(1.06, 1.0, 0.90);
    roofLower.position.set(0, 3.30, 0);
    roofLower.castShadow = true;
    roofLower.receiveShadow = true;
    addInkOutline(roofLower, 0.026, 0x16241f);
    pavilion.add(roofLower);
    const roofUpperGeo = new THREE.ConeGeometry(2.28, 0.72, 4);
    roofUpperGeo.rotateY(Math.PI / 4);
    const roofUpper = new THREE.Mesh(roofUpperGeo, roofTrimMat);
    roofUpper.scale.set(1.08, 1.0, 0.88);
    roofUpper.position.set(0, 3.94, 0);
    roofUpper.castShadow = true;
    pavilion.add(roofUpper);
    // 4 Prominent Hipped Ridge Ribs (降栋) with upturned corner tips
    const corners = [
        [-3.12, -2.65],
        [3.12, -2.65],
        [-3.12, 2.65],
        [3.12, 2.65],
    ];
    corners.forEach(([cx, cz]) => {
        const ridgeCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 4.26, 0),
            new THREE.Vector3(cx * 0.55, 3.32, cz * 0.55),
            new THREE.Vector3(cx, 2.76, cz),
            new THREE.Vector3(cx * 1.05, 2.84, cz * 1.05),
        ]);
        const ridge = new THREE.Mesh(new THREE.TubeGeometry(ridgeCurve, 14, 0.068, 6, false), roofTrimMat);
        addInkOutline(ridge, 0.012, 0x121f1a);
        pavilion.add(ridge);
    });
    // Row of Round Eave-End Tiles (轩丸瓦) along front roofline
    const tileDiscGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10);
    tileDiscGeo.rotateX(Math.PI / 2);
    for (let i = -11; i <= 11; i++) {
        const disc = new THREE.Mesh(tileDiscGeo, copperMat);
        disc.position.set(i * 0.26, 2.72, -2.56);
        pavilion.add(disc);
    }
    // Ornamental Roof Finial (宝珠 / Giboshi)
    const finialBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), darkMetalMat);
    finialBase.position.set(0, 4.26, 0);
    pavilion.add(finialBase);
    const finialOrb = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), copperMat);
    finialOrb.position.set(0, 4.44, 0);
    addInkOutline(finialOrb, 0.01, 0x121f1a);
    pavilion.add(finialOrb);
    const finialTip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 8), copperMat);
    finialTip.position.set(0, 4.62, 0);
    pavilion.add(finialTip);
    // Exposed wooden soffit panel
    const soffit = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.055, 4.5), timberMat);
    soffit.position.set(0, 2.72, 0);
    pavilion.add(soffit);
    // =========================================================================
    // 2. COPPER RAIN CHAIN (锁樋) + STONE CATCH-BASIN & GLASS WIND CHIME (风铃)
    // =========================================================================
    const rainChain = new THREE.Group();
    rainChain.position.set(2.58, 0, -2.08);
    pavilion.add(rainChain);
    const cupGeo = new THREE.CylinderGeometry(0.055, 0.028, 0.085, 8, 1, true);
    for (let c = 0; c < 11; c++) {
        const cup = new THREE.Mesh(cupGeo, copperMat);
        cup.position.y = 2.60 - c * 0.205;
        addInkOutline(cup, 0.005, 0x182b24);
        rainChain.add(cup);
    }
    const chainWire = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 2.32, 6), darkMetalMat);
    chainWire.position.y = 1.50;
    rainChain.add(chainWire);
    // Mossy stone catch basin (水钵) at base of rain chain
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.28, 10), stoneMat);
    basin.position.y = 0.14;
    addInkOutline(basin, 0.012, 0x182622);
    rainChain.add(basin);
    const basinWater = new THREE.Mesh(new THREE.CircleGeometry(0.24, 12), new THREE.MeshBasicMaterial({ color: 0x5caea0 }));
    basinWater.rotation.x = -Math.PI / 2;
    basinWater.position.y = 0.285;
    rainChain.add(basinWater);
    // Translucent Glass Wind Chime (江户玻璃风铃) hanging from front-left eave
    const windChime = new THREE.Group();
    windChime.position.set(-1.55, 2.68, -1.78);
    pavilion.add(windChime);
    const chimeString = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.18, 4), darkMetalMat);
    chimeString.position.y = -0.09;
    windChime.add(chimeString);
    const glassBellMat = new THREE.MeshPhysicalMaterial({
        color: 0x9ef0ff,
        transparent: true,
        opacity: 0.58,
        roughness: 0.08,
        side: THREE.DoubleSide,
    });
    const chimeBell = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.72), glassBellMat);
    chimeBell.position.y = -0.22;
    windChime.add(chimeBell);
    const tanzakuPivot = new THREE.Group();
    tanzakuPivot.position.y = -0.28;
    const tanzaku = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 0.22), createAnimeToonMaterial({ color: 0xf7fbff, side: THREE.DoubleSide }));
    tanzaku.position.y = -0.14;
    tanzakuPivot.add(tanzaku);
    windChime.add(tanzakuPivot);
    // =========================================================================
    // 3. BUILT-IN SLATTED WOODEN BENCH (木质凉亭长椅) + VERTICAL LATTICE BALUSTRADES
    // =========================================================================
    const backSeatGroup = new THREE.Group();
    backSeatGroup.name = 'pavilion_wooden_bench';
    pavilion.add(backSeatGroup);
    for (let s = 0; s < 4; s++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(3.88, 0.055, 0.135), benchWoodMat);
        slat.position.set(0, 0.772, 0.78 + s * 0.152);
        slat.castShadow = true;
        slat.receiveShadow = true;
        addInkOutline(slat, 0.007, 0x241911);
        backSeatGroup.add(slat);
    }
    for (const lx of [-1.65, -0.55, 0.55, 1.65]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.42, 0.52), timberMat);
        leg.position.set(lx, 0.56, 1.02);
        leg.castShadow = true;
        backSeatGroup.add(leg);
    }
    for (const ry of [1.04, 1.32]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(4.12, 0.072, 0.065), timberMat);
        rail.position.set(0, ry, 1.64);
        addInkOutline(rail, 0.008, 0x1d140e);
        backSeatGroup.add(rail);
    }
    // Vertical Japanese lattice balusters along the back railing
    for (let b = -9; b <= 9; b++) {
        const baluster = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.54, 0.036), benchWoodMat);
        baluster.position.set(b * 0.21, 1.04, 1.64);
        backSeatGroup.add(baluster);
    }
    // Left & Right Side Benches + Side Lattice Balustrades
    for (const side of [-1, 1]) {
        for (let s = 0; s < 3; s++) {
            const sideSlat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 2.05), benchWoodMat);
            sideSlat.position.set(side * (1.66 + s * 0.155), 0.772, -0.22);
            sideSlat.castShadow = true;
            sideSlat.receiveShadow = true;
            addInkOutline(sideSlat, 0.007, 0x241911);
            backSeatGroup.add(sideSlat);
        }
        for (const lz of [-0.95, 0.45]) {
            const sLeg = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.09), timberMat);
            sLeg.position.set(side * 1.82, 0.56, lz);
            backSeatGroup.add(sLeg);
        }
        for (const ry of [1.04, 1.32]) {
            const sRail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.072, 3.34), timberMat);
            sRail.position.set(side * 2.06, ry, 0);
            addInkOutline(sRail, 0.008, 0x1d140e);
            backSeatGroup.add(sRail);
        }
        for (let b = -7; b <= 7; b++) {
            const sBal = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.54, 0.042), benchWoodMat);
            sBal.position.set(side * 2.06, 1.04, b * 0.22);
            backSeatGroup.add(sBal);
        }
    }
    // =========================================================================
    // 4. ARCHED JAPANESE GARDEN BRIDGE (太鼓桥) at z = -7.4
    // =========================================================================
    const bridge = new THREE.Group();
    bridge.name = 'arched_garden_bridge';
    bridge.position.set(0, 0, -7.4);
    root.add(bridge);
    const plankCount = 26;
    const span = 9.4;
    const archHeight = 1.22;
    for (let i = 0; i < plankCount; i++) {
        const u = i / (plankCount - 1);
        const x = (u - 0.5) * span;
        const archY = 0.34 + Math.sin(u * Math.PI) * archHeight;
        const slope = Math.cos(u * Math.PI) * ((archHeight * Math.PI) / span);
        const angle = Math.atan(slope);
        const plank = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.08, 1.98), benchWoodMat);
        plank.position.set(x, archY, 0);
        plank.rotation.z = angle;
        plank.castShadow = true;
        plank.receiveShadow = true;
        bridge.add(plank);
        if (i % 4 === 0 || i === plankCount - 1) {
            for (const rz of [-0.94, 0.94]) {
                const bPost = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.94, 0.11), timberMat);
                bPost.position.set(x, archY + 0.45, rz);
                addInkOutline(bPost, 0.011, 0x1a1512);
                bridge.add(bPost);
                if (i === 0 || i === plankCount - 1 || i === Math.floor(plankCount / 2)) {
                    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), copperMat);
                    cap.position.set(x, archY + 0.96, rz);
                    bridge.add(cap);
                }
            }
        }
    }
    // Smooth arched handrails, mid-rails & structural curved under-girders
    for (const rz of [-0.94, 0.94]) {
        const topPts = [];
        const midPts = [];
        const girderPts = [];
        for (let k = 0; k <= 20; k++) {
            const u = k / 20;
            const x = (u - 0.5) * span;
            const y = 0.34 + Math.sin(u * Math.PI) * archHeight;
            topPts.push(new THREE.Vector3(x, y + 0.84, rz));
            midPts.push(new THREE.Vector3(x, y + 0.44, rz));
            girderPts.push(new THREE.Vector3(x, y - 0.11, rz * 0.82));
        }
        const topRail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(topPts), 24, 0.055, 8, false), timberMat);
        addInkOutline(topRail, 0.011, 0x1a1512);
        bridge.add(topRail);
        const midRail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(midPts), 24, 0.032, 6, false), benchWoodMat);
        bridge.add(midRail);
        const girder = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(girderPts), 24, 0.085, 8, false), timberMat);
        addInkOutline(girder, 0.012, 0x1a1512);
        bridge.add(girder);
    }
    // Bridge wooden pilings & stone entrance bollards
    for (const bx of [-2.4, 2.4]) {
        for (const bz of [-0.76, 0.76]) {
            const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.135, 1.95, 10), timberMat);
            pile.position.set(bx, 0.15, bz);
            bridge.add(pile);
        }
    }
    for (const bx of [-4.95, 4.95]) {
        for (const bz of [-1.18, 1.18]) {
            const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.72, 8), stoneMat);
            bollard.position.set(bx, 0.42, bz);
            addInkOutline(bollard, 0.012, 0x182622);
            bridge.add(bollard);
        }
    }
    // =========================================================================
    // 5. YUKIMI-DORO STONE LANTERN (雪见灯笼) on Mossy Islet (5.6, 0.34, -2.4)
    // =========================================================================
    const lantern = new THREE.Group();
    lantern.name = 'yukimi_stone_lantern';
    lantern.position.set(5.6, 0.34, -2.4);
    root.add(lantern);
    for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.095, 0.54, 8), stoneMat);
        leg.position.set(Math.cos(a) * 0.24, 0.25, Math.sin(a) * 0.24);
        leg.rotation.z = -Math.cos(a) * 0.24;
        leg.rotation.x = Math.sin(a) * 0.24;
        lantern.add(leg);
    }
    const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.36, 0.13, 6), stoneMat);
    basePlate.position.y = 0.53;
    lantern.add(basePlate);
    const fireCore = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.34, 6), new THREE.MeshBasicMaterial({ color: 0xffe4a0 }));
    fireCore.position.y = 0.75;
    lantern.add(fireCore);
    // Carved stone lattice struts & crossbars on firebox
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.36, 0.055), stoneMat);
        strut.position.set(Math.cos(a) * 0.23, 0.75, Math.sin(a) * 0.23);
        lantern.add(strut);
    }
    const midBand = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.018, 6, 6), stoneMat);
    midBand.rotation.x = Math.PI / 2;
    midBand.position.y = 0.75;
    lantern.add(midBand);
    const lanternRoof = new THREE.Mesh(new THREE.ConeGeometry(0.80, 0.36, 6), stoneMat);
    lanternRoof.position.y = 1.09;
    lanternRoof.castShadow = true;
    addInkOutline(lanternRoof, 0.018, 0x1a2c26);
    lantern.add(lanternRoof);
    const lanternFinial = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), stoneMat);
    lanternFinial.position.y = 1.31;
    lantern.add(lanternFinial);
    const lanternLight = new THREE.PointLight(0xffcb78, 1.25, 6.8, 1.8);
    lanternLight.position.set(0, 0.78, 0);
    lantern.add(lanternLight);
    return {
        root,
        pavilion,
        bridge,
        lanternLight,
        update(time) {
            lanternLight.intensity = 1.18 + Math.sin(time * 5.2) * 0.12 + Math.cos(time * 8.7) * 0.06;
            // Gentle rain-breeze sway on glass wind chime & paper strip
            windChime.rotation.z = Math.sin(time * 1.9) * 0.05;
            tanzakuPivot.rotation.z = Math.sin(time * 2.6 + 0.5) * 0.16;
            tanzakuPivot.rotation.x = Math.cos(time * 2.1) * 0.10;
        },
    };
}
