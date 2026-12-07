import * as THREE from 'three/webgpu';
import { TOON_GRADIENT_3, TOON_GRADIENT_4, TOON_GRADIENT_SOFT, addInkOutline, createAnimeToonMaterial, } from '../shaders/animeShaders.mjs';
import { createConcreteStepTexture, createStoneRetainingWallTexture, createShrineSignTexture, } from '../utils/animeTextures.mjs';
/**
 * Exact metric staircase profile of Suga Shrine Otokozaka (52 steps + 2 landings)
 * Origin (0,0,0) = center of bottom step threshold; ascending along -Z.
 */
export const STAIR_CONFIG = {
    width: 3.6,
    tread: 0.30,
    riser: 0.145,
    flight1Steps: 18, // z: 0.0 -> -5.40, y: 0.0 -> 2.61
    landing1Depth: 1.60, // z: -5.40 -> -7.00, y: 2.61
    flight2Steps: 16, // z: -7.00 -> -11.80, y: 2.61 -> 4.93
    landing2Depth: 1.70, // z: -11.80 -> -13.50, y: 4.93
    flight3Steps: 15, // z: -13.50 -> -18.00, y: 4.93 -> 7.105
    topPlazaDepth: 3.00, // z: -18.00 -> -21.00, y: 7.105
    shrineSteps: 3, // z: -21.00 -> -21.96, y: 7.105 -> 7.54
};
const F1_END_Z = -STAIR_CONFIG.flight1Steps * STAIR_CONFIG.tread; // -5.40
const F1_END_Y = STAIR_CONFIG.flight1Steps * STAIR_CONFIG.riser; // 2.61
const L1_END_Z = F1_END_Z - STAIR_CONFIG.landing1Depth; // -7.00
const F2_END_Z = L1_END_Z - STAIR_CONFIG.flight2Steps * STAIR_CONFIG.tread; // -11.80
const F2_END_Y = F1_END_Y + STAIR_CONFIG.flight2Steps * STAIR_CONFIG.riser; // 4.93
const L2_END_Z = F2_END_Z - STAIR_CONFIG.landing2Depth; // -13.50
const F3_END_Z = L2_END_Z - STAIR_CONFIG.flight3Steps * STAIR_CONFIG.tread; // -18.00
const F3_END_Y = F2_END_Y + STAIR_CONFIG.flight3Steps * STAIR_CONFIG.riser; // 7.105
const PLAZA_END_Z = F3_END_Z - STAIR_CONFIG.topPlazaDepth; // -21.00
const SHRINE_END_Z = PLAZA_END_Z - STAIR_CONFIG.shrineSteps * 0.32; // -21.96
const SHRINE_TOP_Y = F3_END_Y + STAIR_CONFIG.shrineSteps * STAIR_CONFIG.riser; // 7.54
export const STAIR_LANDMARKS = {
    bottom: new THREE.Vector3(0, 0, 0.4),
    landing1: new THREE.Vector3(0, F1_END_Y, (F1_END_Z + L1_END_Z) * 0.5),
    midRedCord: new THREE.Vector3(0, F1_END_Y + 8 * STAIR_CONFIG.riser, L1_END_Z - 8 * STAIR_CONFIG.tread),
    landing2: new THREE.Vector3(0, F2_END_Y, (F2_END_Z + L2_END_Z) * 0.5),
    topLanding: new THREE.Vector3(0, F3_END_Y, F3_END_Z - 0.9),
    shrineCourtyard: new THREE.Vector3(0, SHRINE_TOP_Y, SHRINE_END_Z - 2.0),
};
/**
 * Single source of truth for surface elevation along the staircase & Yotsuya approach lane.
 */
export function getStairHeightAtZ(z) {
    if (z >= 0) {
        // Gentle downhill slope along Yotsuya residential lane (+Z)
        return Math.max(-2.2, -z * 0.028);
    }
    if (z >= F1_END_Z) {
        return ((0 - z) / (0 - F1_END_Z)) * F1_END_Y;
    }
    if (z >= L1_END_Z) {
        return F1_END_Y;
    }
    if (z >= F2_END_Z) {
        return F1_END_Y + ((L1_END_Z - z) / (L1_END_Z - F2_END_Z)) * (F2_END_Y - F1_END_Y);
    }
    if (z >= L2_END_Z) {
        return F2_END_Y;
    }
    if (z >= F3_END_Z) {
        return F2_END_Y + ((L2_END_Z - z) / (L2_END_Z - F3_END_Z)) * (F3_END_Y - F2_END_Y);
    }
    if (z >= PLAZA_END_Z) {
        return F3_END_Y;
    }
    if (z >= SHRINE_END_Z) {
        return F3_END_Y + ((PLAZA_END_Z - z) / (PLAZA_END_Z - SHRINE_END_Z)) * (SHRINE_TOP_Y - F3_END_Y);
    }
    return SHRINE_TOP_Y;
}
function buildHandrailRow(xPos, redMat, darkMetalMat) {
    const group = new THREE.Group();
    group.name = `red_handrail_${xPos < 0 ? 'left' : xPos > 0 ? 'right' : 'center'}`;
    const railHeight = 0.92;
    const radius = 0.038;
    // Waypoints along the exact staircase profile
    const pts = [
        new THREE.Vector3(xPos, 0.02, 0.16),
        new THREE.Vector3(xPos, railHeight, 0.16),
        new THREE.Vector3(xPos, railHeight, 0.0),
        new THREE.Vector3(xPos, F1_END_Y + railHeight, F1_END_Z),
        new THREE.Vector3(xPos, F1_END_Y + railHeight, L1_END_Z),
        new THREE.Vector3(xPos, F2_END_Y + railHeight, F2_END_Z),
        new THREE.Vector3(xPos, F2_END_Y + railHeight, L2_END_Z),
        new THREE.Vector3(xPos, F3_END_Y + railHeight, F3_END_Z),
        new THREE.Vector3(xPos, F3_END_Y + railHeight, F3_END_Z - 0.55),
        new THREE.Vector3(xPos, F3_END_Y + 0.02, F3_END_Z - 0.55),
    ];
    // Build straight tubular segments + smooth spherical joints
    for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const diff = new THREE.Vector3().subVectors(b, a);
        const len = diff.length();
        const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
        const cylGeo = new THREE.CylinderGeometry(radius, radius, len, 12);
        const seg = new THREE.Mesh(cylGeo, redMat);
        seg.position.copy(mid);
        seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.clone().normalize());
        seg.castShadow = true;
        seg.receiveShadow = true;
        addInkOutline(seg, 0.011, 0x3b0b12);
        group.add(seg);
        // Joint sphere for crisp bends
        if (i > 0) {
            const joint = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.06, 10, 10), redMat);
            joint.position.copy(a);
            joint.castShadow = true;
            group.add(joint);
        }
    }
    // Secondary lower parallel bar (authentic Suga Shrine double-rail detail on outer sides)
    if (Math.abs(xPos) > 0.5) {
        const subOffset = -0.34;
        for (let i = 2; i < pts.length - 2; i++) {
            const a = pts[i].clone().add(new THREE.Vector3(0, subOffset, 0));
            const b = pts[i + 1].clone().add(new THREE.Vector3(0, subOffset, 0));
            const diff = new THREE.Vector3().subVectors(b, a);
            const len = diff.length();
            const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
            const subSeg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, len, 8), redMat);
            subSeg.position.copy(mid);
            subSeg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.clone().normalize());
            subSeg.castShadow = true;
            group.add(subSeg);
        }
    }
    // Vertical stanchion posts anchored solidly into the concrete steps
    const postZs = [
        -0.9, -2.4, -3.9, -5.2,
        -6.8, -8.3, -9.8, -11.3,
        -13.2, -14.8, -16.4, -17.8,
    ];
    for (const pz of postZs) {
        const groundY = getStairHeightAtZ(pz);
        const postH = railHeight + 0.04;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, postH, 10), redMat);
        post.position.set(xPos, groundY + postH * 0.5 - 0.03, pz);
        post.castShadow = true;
        post.receiveShadow = true;
        addInkOutline(post, 0.009, 0x3b0b12);
        group.add(post);
        // Base mounting flange
        const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.04, 10), darkMetalMat);
        flange.position.set(xPos, groundY + 0.015, pz);
        group.add(flange);
    }
    return group;
}
function buildStoneTorii(stoneMat, darkStoneMat) {
    const torii = new THREE.Group();
    torii.name = 'suga_shrine_stone_torii';
    const pillarX = 2.05;
    const pillarH = 4.35;
    for (const s of [-1, 1]) {
        // Base pedestal (kamebara)
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.45, 12), darkStoneMat);
        base.position.set(s * pillarX, 0.225, 0);
        base.castShadow = true;
        base.receiveShadow = true;
        addInkOutline(base, 0.022, 0x262133);
        torii.add(base);
        // Main granite column (hashira) with slight inward cant
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, pillarH, 14), stoneMat);
        col.position.set(s * pillarX, pillarH * 0.5 + 0.2, 0);
        col.rotation.z = s * 0.03;
        col.castShadow = true;
        col.receiveShadow = true;
        addInkOutline(col, 0.022, 0x262133);
        torii.add(col);
    }
    // Lower tie beam (nuki)
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.24, 0.28), stoneMat);
    nuki.position.set(0, 3.65, 0);
    nuki.castShadow = true;
    addInkOutline(nuki, 0.02, 0x262133);
    torii.add(nuki);
    // Upper lintel (shimaki + kasagi)
    const shimaki = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.24, 0.36), stoneMat);
    shimaki.position.set(0, 4.42, 0);
    shimaki.castShadow = true;
    addInkOutline(shimaki, 0.022, 0x262133);
    torii.add(shimaki);
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(5.85, 0.28, 0.48), darkStoneMat);
    kasagi.position.set(0, 4.66, 0);
    kasagi.castShadow = true;
    addInkOutline(kasagi, 0.024, 0x262133);
    torii.add(kasagi);
    // Curved upturned ends of kasagi
    for (const s of [-1, 1]) {
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.26, 0.46), darkStoneMat);
        tip.position.set(s * 3.05, 4.74, 0);
        tip.rotation.z = s * 0.22;
        tip.castShadow = true;
        torii.add(tip);
    }
    // Center name plaque (gakuzuka)
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.72, 0.16), darkStoneMat);
    plaque.position.set(0, 4.05, 0.08);
    addInkOutline(plaque, 0.015, 0x1d1729);
    torii.add(plaque);
    // Sacred Shimenawa rope (注連縄) & 4 white zigzag Shide paper streamers (紙垂)
    const ropeMat = createAnimeToonMaterial({ color: 0xd8b878, gradient: TOON_GRADIENT_3 });
    const shideMat = createAnimeToonMaterial({ color: 0xfffcf5, gradient: TOON_GRADIENT_SOFT, side: THREE.DoubleSide });
    const ropeCurve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-1.92, 3.56, 0.14), new THREE.Vector3(0, 3.26, 0.18), new THREE.Vector3(1.92, 3.56, 0.14));
    const ropeMesh = new THREE.Mesh(new THREE.TubeGeometry(ropeCurve, 18, 0.065, 8, false), ropeMat);
    addInkOutline(ropeMesh, 0.01, 0x3b2c1a);
    torii.add(ropeMesh);
    for (const sx of [-1.2, -0.45, 0.45, 1.2]) {
        const t = (sx + 1.92) / 3.84;
        const p = ropeCurve.getPoint(t);
        const shide = new THREE.Group();
        shide.position.set(p.x, p.y - 0.05, p.z + 0.02);
        for (let k = 0; k < 3; k++) {
            const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.13), shideMat);
            strip.position.set(k % 2 === 0 ? -0.025 : 0.025, -k * 0.10 - 0.06, 0);
            strip.rotation.z = k % 2 === 0 ? 0.22 : -0.22;
            shide.add(strip);
        }
        torii.add(shide);
    }
    return torii;
}
function buildEmaRack() {
    const rack = new THREE.Group();
    rack.name = 'shrine_ema_rack';
    const woodMat = createAnimeToonMaterial({ color: 0x7c5338, gradient: TOON_GRADIENT_3 });
    const roofMat = createAnimeToonMaterial({ color: 0x454f5e, gradient: TOON_GRADIENT_3 });
    const emaColors = [0xf7e4bd, 0xffe4d6, 0xf2d7a7, 0xffd6e0, 0xfff3d4];
    for (const sx of [-0.88, 0.88]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.9, 0.09), woodMat);
        post.position.set(sx, 0.95, 0);
        post.castShadow = true;
        addInkOutline(post, 0.01, 0x261812);
        rack.add(post);
    }
    // Pitched cedar roof over rack
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.09, 0.56), roofMat);
    roof.position.set(0, 1.96, 0);
    roof.castShadow = true;
    addInkOutline(roof, 0.014, 0x1e202c);
    rack.add(roof);
    // Horizontal hanging bars + colorful wooden ema plaques (絵馬)
    for (let row = 0; row < 3; row++) {
        const ry = 0.72 + row * 0.36;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.04, 0.04), woodMat);
        bar.position.set(0, ry, 0);
        rack.add(bar);
        for (let col = 0; col < 8; col++) {
            const ex = -0.72 + col * 0.205;
            const emaMat = createAnimeToonMaterial({
                color: emaColors[(row * 5 + col) % emaColors.length] ?? 0xf7e4bd,
                gradient: TOON_GRADIENT_SOFT,
            });
            const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.016), emaMat);
            plaque.position.set(ex, ry - 0.11, ((col % 2) - 0.5) * 0.025);
            plaque.rotation.y = (((col * 17 + row * 7) % 5) - 2) * 0.08;
            plaque.rotation.z = (((col + row) % 3) - 1) * 0.05;
            rack.add(plaque);
        }
    }
    return rack;
}
function buildHydrangeaBush(scale = 1.0, bloomHex = 0x7ba8ff) {
    const bush = new THREE.Group();
    const leafDark = createAnimeToonMaterial({ color: 0x2c6e44, gradient: TOON_GRADIENT_3 });
    const leafMid = createAnimeToonMaterial({ color: 0x459656, gradient: TOON_GRADIENT_SOFT });
    const bloomMat = createAnimeToonMaterial({ color: bloomHex, gradient: TOON_GRADIENT_SOFT });
    const bloomLight = createAnimeToonMaterial({
        color: new THREE.Color(bloomHex).lerp(new THREE.Color(0xffffff), 0.35),
        gradient: TOON_GRADIENT_SOFT,
    });
    // Layered foliage mound
    const leafCoords = [
        [0, 0.28, 0, 0.42, leafDark],
        [-0.32, 0.24, 0.14, 0.32, leafMid],
        [0.34, 0.25, -0.10, 0.34, leafMid],
        [0.08, 0.36, 0.22, 0.28, leafMid],
    ];
    for (const [x, y, z, r, mat] of leafCoords) {
        const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 1), mat);
        m.position.set(x * scale, y * scale, z * scale);
        m.scale.set(1.15, 0.85, 1.1);
        m.castShadow = true;
        m.receiveShadow = true;
        addInkOutline(m, 0.014, 0x1a3324);
        bush.add(m);
    }
    // Clustered Ajisai (hydrangea) flower globes
    const flowerCoords = [
        [-0.22, 0.52, 0.20, 0.15, bloomMat],
        [0.18, 0.58, 0.16, 0.16, bloomLight],
        [0.36, 0.44, -0.05, 0.13, bloomMat],
        [-0.06, 0.54, -0.18, 0.14, bloomLight],
        [-0.38, 0.40, 0.04, 0.12, bloomMat],
    ];
    for (const [x, y, z, r, mat] of flowerCoords) {
        const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(r * scale, 1), mat);
        fl.position.set(x * scale, y * scale, z * scale);
        addInkOutline(fl, 0.009, 0x2a2548);
        bush.add(fl);
    }
    return bush;
}
function buildStoneLantern(stoneMat, lanternGlowMat) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 0.68), stoneMat);
    base.position.y = 0.12;
    base.castShadow = true;
    g.add(base);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 1.05, 10), stoneMat);
    shaft.position.y = 0.76;
    shaft.castShadow = true;
    addInkOutline(shaft, 0.016, 0x262133);
    g.add(shaft);
    const midPlatform = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.56), stoneMat);
    midPlatform.position.y = 1.36;
    g.add(midPlatform);
    // Firebox with warm glowing paper core
    const glowBox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), lanternGlowMat);
    glowBox.position.y = 1.62;
    g.add(glowBox);
    // Corner pillars of firebox
    for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
            const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.06), stoneMat);
            p.position.set(sx * 0.18, 1.62, sz * 0.18);
            g.add(p);
        }
    }
    // Pyramidal stone roof (kasa)
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.38, 4), stoneMat);
    roof.position.y = 1.98;
    roof.rotation.y = Math.PI * 0.25;
    roof.castShadow = true;
    addInkOutline(roof, 0.018, 0x262133);
    g.add(roof);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), stoneMat);
    finial.position.y = 2.22;
    g.add(finial);
    return g;
}
function buildShrineTree(scale = 1.0, leafColor = 0x2f7d47, highlightColor = 0x62c268) {
    const tree = new THREE.Group();
    const trunkMat = createAnimeToonMaterial({ color: 0x5c4236, gradient: TOON_GRADIENT_3 });
    const leafShadowMat = createAnimeToonMaterial({
        color: new THREE.Color(leafColor).multiplyScalar(0.76),
        gradient: TOON_GRADIENT_3,
    });
    const leafMidMat = createAnimeToonMaterial({ color: leafColor, gradient: TOON_GRADIENT_3 });
    const leafLitMat = createAnimeToonMaterial({ color: highlightColor, gradient: TOON_GRADIENT_SOFT });
    // Root flare + main curved trunk
    const rootBase = new THREE.Mesh(new THREE.CylinderGeometry(0.30 * scale, 0.44 * scale, 0.65 * scale, 8), trunkMat);
    rootBase.position.y = 0.32 * scale;
    rootBase.castShadow = true;
    tree.add(rootBase);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.31 * scale, 3.2 * scale, 10), trunkMat);
    trunk.position.y = 1.85 * scale;
    trunk.rotation.z = 0.04;
    trunk.castShadow = true;
    addInkOutline(trunk, 0.022, 0x231922);
    tree.add(trunk);
    // Forked primary limbs spreading into the anime canopy
    const branches = [
        [-0.65, 3.15, 0.35, 0.10, 0.15, 1.8, 0.45, 0.55],
        [0.72, 3.25, -0.28, 0.09, 0.14, 1.7, -0.35, -0.52],
        [0.18, 3.35, 0.68, 0.08, 0.13, 1.5, 0.58, -0.15],
    ];
    for (const [bx, by, bz, r1, r2, len, rx, rz] of branches) {
        const limb = new THREE.Mesh(new THREE.CylinderGeometry(r1 * scale, r2 * scale, len * scale, 7), trunkMat);
        limb.position.set(bx * scale, by * scale, bz * scale);
        limb.rotation.set(rx, 0, rz);
        limb.castShadow = true;
        addInkOutline(limb, 0.015, 0x231922);
        tree.add(limb);
    }
    // 3-tone Shinkai cel-shaded foliage clusters (deep shadow core + vibrant mid + sunlit crown)
    const puffs = [
        [0.0, 3.65, 0.0, 1.55, leafShadowMat],
        [-1.25, 3.30, 0.72, 1.20, leafShadowMat],
        [1.25, 3.40, -0.52, 1.25, leafShadowMat],
        [-0.95, 4.10, -0.45, 1.22, leafMidMat],
        [0.98, 4.05, 0.68, 1.18, leafMidMat],
        [0.05, 4.35, 0.85, 1.05, leafMidMat],
        [0.35, 4.85, 0.25, 1.28, leafLitMat],
        [-0.58, 4.72, 0.12, 1.12, leafLitMat],
        [0.95, 4.55, -0.15, 0.96, leafLitMat],
        [-1.35, 3.92, 0.45, 0.88, leafLitMat],
    ];
    for (const [x, y, z, r, mat] of puffs) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 1), mat);
        puff.position.set(x * scale, y * scale, z * scale);
        puff.scale.set(1.18, 0.82, 1.12);
        puff.castShadow = true;
        puff.receiveShadow = true;
        addInkOutline(puff, 0.026, 0x173024);
        tree.add(puff);
    }
    return tree;
}
export function buildSugaStaircase() {
    const root = new THREE.Group();
    root.name = 'suga_shrine_staircase_root';
    const concreteTex = createConcreteStepTexture();
    const stoneWallTex = createStoneRetainingWallTexture();
    const signTex = createShrineSignTexture();
    const stepMat = createAnimeToonMaterial({
        color: 0xf4efe8,
        map: concreteTex,
        gradient: TOON_GRADIENT_3,
    });
    const riserMat = createAnimeToonMaterial({
        color: 0xd9d2c8,
        gradient: TOON_GRADIENT_3,
    });
    const curbMat = createAnimeToonMaterial({
        color: 0xe2dcd4,
        map: stoneWallTex,
        gradient: TOON_GRADIENT_3,
    });
    const redRailMat = createAnimeToonMaterial({
        color: 0xd92929,
        gradient: TOON_GRADIENT_4,
        emissive: 0x3b070c,
        emissiveIntensity: 0.14,
    });
    const darkMetalMat = createAnimeToonMaterial({
        color: 0x3a3b44,
        gradient: TOON_GRADIENT_3,
    });
    const graniteMat = createAnimeToonMaterial({
        color: 0xdad5cc,
        gradient: TOON_GRADIENT_3,
    });
    const darkGraniteMat = createAnimeToonMaterial({
        color: 0x9b968e,
        gradient: TOON_GRADIENT_3,
    });
    const lanternGlowMat = new THREE.MeshStandardMaterial({
        color: 0xfff0c8,
        emissive: 0xffa838,
        emissiveIntensity: 0.2,
        roughness: 0.6,
    });
    const { width, tread, riser } = STAIR_CONFIG;
    // Helper to build a flight of steps with solid underside so zero gaps exist
    const addFlight = (count, startZ, startY, customTread = tread) => {
        for (let i = 0; i < count; i++) {
            const yTop = startY + (i + 1) * riser;
            const zCenter = startZ - (i + 0.5) * customTread;
            const boxH = riser + 0.35; // deep overlap prevents any light leaks
            const step = new THREE.Mesh(new THREE.BoxGeometry(width, boxH, customTread + 0.03), i % 2 === 0 ? stepMat : [riserMat, riserMat, stepMat, riserMat, riserMat, riserMat]);
            step.position.set(0, yTop - boxH * 0.5, zCenter);
            step.castShadow = true;
            step.receiveShadow = true;
            root.add(step);
            // Crisp subtle nosing strip on each step for iconic anime line-art readability
            const nose = new THREE.Mesh(new THREE.BoxGeometry(width + 0.02, 0.022, 0.04), riserMat);
            nose.position.set(0, yTop - 0.008, startZ - i * customTread);
            nose.receiveShadow = true;
            root.add(nose);
        }
    };
    const addLanding = (startZ, depth, yTop, customWidth = width) => {
        const slabH = 1.6;
        const landing = new THREE.Mesh(new THREE.BoxGeometry(customWidth, slabH, depth + 0.06), stepMat);
        landing.position.set(0, yTop - slabH * 0.5, startZ - depth * 0.5);
        landing.castShadow = true;
        landing.receiveShadow = true;
        root.add(landing);
    };
    // Build all 3 main flights + 2 landings + top plaza + 3 shrine threshold steps
    addFlight(STAIR_CONFIG.flight1Steps, 0, 0);
    addLanding(F1_END_Z, STAIR_CONFIG.landing1Depth, F1_END_Y);
    addFlight(STAIR_CONFIG.flight2Steps, L1_END_Z, F1_END_Y);
    addLanding(F2_END_Z, STAIR_CONFIG.landing2Depth, F2_END_Y);
    addFlight(STAIR_CONFIG.flight3Steps, L2_END_Z, F2_END_Y);
    addLanding(F3_END_Z, STAIR_CONFIG.topPlazaDepth, F3_END_Y, 8.6);
    addFlight(STAIR_CONFIG.shrineSteps, PLAZA_END_Z, F3_END_Y, 0.32);
    // Shrine summit courtyard ground
    const courtyard = new THREE.Mesh(new THREE.BoxGeometry(22.0, 2.5, 16.0), stepMat);
    courtyard.position.set(0, SHRINE_TOP_Y - 1.25, SHRINE_END_Z - 8.0);
    courtyard.receiveShadow = true;
    root.add(courtyard);
    // Flanking sloped side curbs along the entire staircase
    for (const s of [-1, 1]) {
        const curbX = s * (width * 0.5 + 0.16);
        const curbSegments = [
            [0.0, 0.0, F1_END_Z, F1_END_Y],
            [F1_END_Z, F1_END_Y, L1_END_Z, F1_END_Y],
            [L1_END_Z, F1_END_Y, F2_END_Z, F2_END_Y],
            [F2_END_Z, F2_END_Y, L2_END_Z, F2_END_Y],
            [L2_END_Z, F2_END_Y, F3_END_Z, F3_END_Y],
        ];
        for (const [z1, y1, z2, y2] of curbSegments) {
            const dz = z2 - z1;
            const dy = y2 - y1;
            const len = Math.hypot(dz, dy);
            const angle = Math.atan2(dy, -dz);
            const curb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.85, len + 0.08), curbMat);
            curb.position.set(curbX, (y1 + y2) * 0.5 - 0.25, (z1 + z2) * 0.5);
            curb.rotation.x = angle;
            curb.castShadow = true;
            curb.receiveShadow = true;
            addInkOutline(curb, 0.018, 0x2b2435);
            root.add(curb);
        }
    }
    // Iconic 3 rows of Crimson Red Handrails (Left, Center, Right)
    root.add(buildHandrailRow(-1.72, redRailMat, darkMetalMat));
    root.add(buildHandrailRow(0.0, redRailMat, darkMetalMat));
    root.add(buildHandrailRow(1.72, redRailMat, darkMetalMat));
    // Summit Stone Torii
    const torii = buildStoneTorii(graniteMat, darkGraniteMat);
    torii.position.set(0, SHRINE_TOP_Y, SHRINE_END_Z - 0.8);
    root.add(torii);
    // Pair of Stone Lanterns flanking top plaza
    for (const s of [-1, 1]) {
        const lantern = buildStoneLantern(graniteMat, lanternGlowMat);
        lantern.position.set(s * 2.55, F3_END_Y, F3_END_Z - 1.5);
        root.add(lantern);
    }
    // Stone balustrade fence (玉垣) along summit edge overlooking Yotsuya
    for (const s of [-1, 1]) {
        const fenceRail = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 0.18), graniteMat);
        fenceRail.position.set(s * 3.7, F3_END_Y + 0.88, F3_END_Z - 0.25);
        fenceRail.castShadow = true;
        addInkOutline(fenceRail, 0.014, 0x262133);
        root.add(fenceRail);
        for (let i = 0; i < 4; i++) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.18), graniteMat);
            post.position.set(s * (2.25 + i * 0.95), F3_END_Y + 0.52, F3_END_Z - 0.25);
            post.castShadow = true;
            root.add(post);
        }
    }
    // Suga Shrine wooden noticeboard at top right
    const signGroup = new THREE.Group();
    const woodMat = createAnimeToonMaterial({ color: 0x6f4a33, gradient: TOON_GRADIENT_3 });
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.85, 0.08), createAnimeToonMaterial({ map: signTex, gradient: TOON_GRADIENT_SOFT }));
    signBoard.position.y = 1.45;
    addInkOutline(signBoard, 0.015, 0x24171d);
    signGroup.add(signBoard);
    for (const sx of [-0.55, 0.55]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.8, 0.09), woodMat);
        leg.position.set(sx, 0.9, 0);
        signGroup.add(leg);
    }
    const signRoof = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.1, 0.44), darkGraniteMat);
    signRoof.position.set(0, 1.96, 0);
    signGroup.add(signRoof);
    signGroup.position.set(2.95, F3_END_Y, F3_END_Z - 0.5);
    signGroup.rotation.y = -0.35;
    root.add(signGroup);
    // Wooden Ema Votive Plaque Rack at top left of shrine plaza
    const emaRack = buildEmaRack();
    emaRack.position.set(-3.25, F3_END_Y, F3_END_Z - 1.1);
    emaRack.rotation.y = 0.42;
    root.add(emaRack);
    // Blooming Japanese Hydrangea (紫陽花) bushes flanking stair landings & shrine entrance
    const hydrangeaSpecs = [
        [-2.55, F1_END_Y + 0.15, -6.2, 0.95, 0x7ba8ff],
        [2.65, F1_END_Y + 0.15, -6.5, 0.90, 0xd494ff],
        [-2.65, F2_END_Y + 0.15, -12.6, 1.0, 0xff9ec4],
        [2.65, F2_END_Y + 0.15, -12.8, 0.92, 0x7bbaff],
        [-3.8, F3_END_Y, -18.8, 1.15, 0x9aa4ff],
        [3.85, F3_END_Y, -18.5, 1.1, 0xffa6cf],
        [-2.5, 0.0, -0.4, 0.85, 0x7caeff],
        [2.45, 0.0, -0.6, 0.82, 0xc896ff],
    ];
    for (const [hx, hy, hz, sc, col] of hydrangeaSpecs) {
        const hBush = buildHydrangeaBush(sc, col);
        hBush.position.set(hx, hy, hz);
        root.add(hBush);
    }
    // Stylized anime grass & fern tufts tucked into stair curb crevices
    const fernMat = createAnimeToonMaterial({ color: 0x4ca35a, gradient: TOON_GRADIENT_SOFT });
    for (let i = 0; i < 14; i++) {
        const fz = -1.2 - i * 1.25;
        const fy = getStairHeightAtZ(fz);
        const side = i % 2 === 0 ? -1 : 1;
        const tuft = new THREE.Group();
        for (let b = 0; b < 4; b++) {
            const blade = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.26, 4), fernMat);
            blade.position.set((b - 1.5) * 0.05, 0.11, (b % 2) * 0.04);
            blade.rotation.z = (b - 1.5) * 0.28;
            blade.rotation.x = 0.18;
            tuft.add(blade);
        }
        tuft.position.set(side * 1.92, fy + 0.02, fz);
        root.add(tuft);
    }
    // Overhanging lush shrine trees framing the upper corners (signature Shinkai green foliage)
    const treeSpecs = [
        [-4.8, F3_END_Y, -17.2, 1.25, 0x2e7d47, 0x59b862],
        [4.6, F3_END_Y, -16.8, 1.2, 0x35884d, 0x68c46b],
        [-6.2, SHRINE_TOP_Y, -22.5, 1.45, 0x286e3e, 0x4ea658],
        [5.8, SHRINE_TOP_Y, -23.0, 1.4, 0x2f7a45, 0x5bb260],
        [-3.6, F2_END_Y + 0.5, -13.2, 0.92, 0x3c9152, 0x70c76f],
        [4.2, F2_END_Y + 0.4, -12.0, 0.88, 0x34844b, 0x64be68],
    ];
    for (const [x, y, z, sc, c1, c2] of treeSpecs) {
        const t = buildShrineTree(sc, c1, c2);
        t.position.set(x, y, z);
        root.add(t);
    }
    return {
        group: root,
        lanternGlowMat,
    };
}
