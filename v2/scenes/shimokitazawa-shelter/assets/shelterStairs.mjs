import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, TOON_GRADIENT_4, } from '../shaders/animeShaders.mjs';
import { createPosterWallTexture, createShelterSignTexture, createSignboardTexture, } from '../utils/proceduralTextures.mjs';
export const STAIR_PARAMS = {
    startZ: -2.2,
    endZ: -7.0,
    startY: 0.0,
    endY: -3.4,
    steps: 16,
    width: 2.2,
};
/**
 * Helper to compute exact stair floor height at any world Z inside the stairwell
 */
export function getStairFloorY(z) {
    if (z >= STAIR_PARAMS.startZ)
        return 0.0;
    if (z <= STAIR_PARAMS.endZ)
        return STAIR_PARAMS.endY;
    const t = (STAIR_PARAMS.startZ - z) / (STAIR_PARAMS.startZ - STAIR_PARAMS.endZ);
    return THREE.MathUtils.lerp(STAIR_PARAMS.startY, STAIR_PARAMS.endY, t);
}
export function buildShelterStairs() {
    const root = new THREE.Group();
    root.name = 'shelter_underground_stairs';
    const stepMat = createAnimeToonMaterial({ color: 0x4b4e63, gradient: TOON_GRADIENT_4 });
    const nosingMat = createAnimeToonMaterial({ color: 0xf5c542, gradient: TOON_GRADIENT_3 });
    const darkMetalMat = createAnimeToonMaterial({ color: 0x1e1d2b, gradient: TOON_GRADIENT_3 });
    const redCanopyMat = createAnimeToonMaterial({ color: 0xd92638, gradient: TOON_GRADIENT_3 });
    const ceilingMat = createAnimeToonMaterial({ color: 0x242334, gradient: TOON_GRADIENT_3 });
    const bulbGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe9b0 });
    // 1. 16 Concrete Steps descending from y=0.0 (z=-2.2) to y=-3.4 (z=-7.0)
    const stepDepth = (STAIR_PARAMS.startZ - STAIR_PARAMS.endZ) / STAIR_PARAMS.steps;
    const stepRise = (STAIR_PARAMS.startY - STAIR_PARAMS.endY) / STAIR_PARAMS.steps;
    for (let i = 0; i < STAIR_PARAMS.steps; i++) {
        const sy = -stepRise * (i + 0.5);
        const sz = STAIR_PARAMS.startZ - stepDepth * (i + 0.5);
        const tread = new THREE.Mesh(new THREE.BoxGeometry(STAIR_PARAMS.width, stepRise + 0.04, stepDepth + 0.04), stepMat);
        tread.position.set(0, sy, sz);
        tread.receiveShadow = true;
        root.add(tread);
        // High-contrast anime yellow anti-slip stair nosing on the leading front edge (-Z)
        const nosing = new THREE.Mesh(new THREE.BoxGeometry(STAIR_PARAMS.width - 0.14, 0.025, 0.045), nosingMat);
        nosing.position.set(0, sy + stepRise * 0.5 + 0.015, sz - stepDepth * 0.5 + 0.025);
        root.add(nosing);
    }
    // Bottom landing slab (z = -7.0 to -7.8, y = -3.4)
    const landing = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.2, 1.0), stepMat);
    landing.position.set(0, STAIR_PARAMS.endY - 0.1, -7.4);
    landing.receiveShadow = true;
    root.add(landing);
    // 2. HIGH-DENSITY INDIE BAND POSTER WALLS (Left & Right concrete walls!)
    const posterTexLeft = createPosterWallTexture(42);
    posterTexLeft.repeat.set(2.2, 1.4);
    const posterTexRight = createPosterWallTexture(137);
    posterTexRight.repeat.set(2.2, 1.4);
    const leftPosterWall = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.4), createAnimeToonMaterial({ map: posterTexLeft, gradient: TOON_GRADIENT_4 }));
    leftPosterWall.rotation.y = Math.PI / 2;
    leftPosterWall.position.set(-1.12, -0.7, -4.9);
    leftPosterWall.receiveShadow = true;
    root.add(leftPosterWall);
    const rightPosterWall = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.4), createAnimeToonMaterial({ map: posterTexRight, gradient: TOON_GRADIENT_4 }));
    rightPosterWall.rotation.y = -Math.PI / 2;
    rightPosterWall.position.set(1.12, -0.7, -4.9);
    rightPosterWall.receiveShadow = true;
    root.add(rightPosterWall);
    // 24 Extra 3D Layered Protruding Indie Flyers on the stairwell walls for crisp depth!
    const flyerPalette = [0xff4d79, 0xffd43b, 0x38d9a9, 0x4dabf7, 0xff922b, 0xb197fc, 0xffffff];
    for (let i = 0; i < 24; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const t = (i / 24) * 0.88 + 0.06;
        const fz = THREE.MathUtils.lerp(-2.4, -6.9, t);
        const fy = getStairFloorY(fz) + 0.95 + ((i * 37) % 10) * 0.14;
        const fw = 0.28 + (i % 3) * 0.08;
        const fh = 0.38 + ((i + 1) % 3) * 0.09;
        const flyer = new THREE.Mesh(new THREE.BoxGeometry(0.012, fh, fw), createAnimeToonMaterial({
            color: flyerPalette[i % flyerPalette.length] ?? 0xff4d79,
            gradient: TOON_GRADIENT_3,
        }));
        flyer.position.set(side * 1.095, fy, fz);
        flyer.rotation.x = ((i % 5) - 2) * 0.06;
        addInkOutline(flyer, 0.005);
        root.add(flyer);
    }
    // Sloped ceiling enclosing the stairwell — slopes DOWNWARD (-slopeAngle around +X)
    // from street canopy (z=-2.0, y≈+2.7m) down to B1F Livehouse ceiling (z=-7.4, y≈-0.75m)!
    const slopeAngle = Math.atan2(3.4, 4.8);
    const slopeLen = Math.hypot(3.4, 4.8) + 0.9;
    const stairCeiling = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.22, slopeLen), ceilingMat);
    stairCeiling.position.set(0, 0.92, -4.6);
    stairCeiling.rotation.x = -slopeAngle;
    root.add(stairCeiling);
    // Tubular Metal Handrails along both sides + vertical support brackets
    const railLen = Math.hypot(3.4, 4.8);
    for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, railLen, 8), darkMetalMat);
        rail.position.set(side * 0.98, -0.82, -4.6);
        rail.rotation.x = Math.PI / 2 - slopeAngle;
        addInkOutline(rail, 0.006);
        root.add(rail);
        for (const pz of [-2.5, -4.6, -6.7]) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.88, 6), darkMetalMat);
            post.position.set(side * 0.98, getStairFloorY(pz) + 0.44, pz);
            root.add(post);
        }
    }
    // Caged Overhead Bulkhead Lights down the stairwell
    for (const lz of [-3.0, -4.8, -6.5]) {
        const ly = getStairFloorY(lz) + 2.35;
        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.22), darkMetalMat);
        housing.position.set(0, ly, lz);
        root.add(housing);
        const glow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.16), bulbGlowMat);
        glow.position.set(0, ly - 0.06, lz);
        root.add(glow);
    }
    // 3. ICONIC SHELTER ENTRANCE CANOPY & SIGNBOARD (Street Level)
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.28, 1.45), redCanopyMat);
    canopy.position.set(0, 2.75, -1.95);
    canopy.castShadow = true;
    addInkOutline(canopy, 0.02);
    root.add(canopy);
    const shelterSignTex = createShelterSignTexture();
    const shelterSign = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.05, 0.18), createAnimeToonMaterial({
        map: shelterSignTex,
        emissive: 0x331218,
        emissiveIntensity: 0.65,
    }));
    shelterSign.position.set(0, 2.95, -1.25);
    addInkOutline(shelterSign, 0.018);
    root.add(shelterSign);
    // Steel canopy support rods
    for (const sx of [-1.15, 1.15]) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 8), darkMetalMat);
        rod.position.set(sx, 3.25, -1.95);
        rod.rotation.x = 0.65;
        root.add(rod);
    }
    // 4. Chalkboard A-Frame "TONIGHT'S LIVE" Stand at top of stairs
    const chalkboard = new THREE.Group();
    chalkboard.name = 'tonights_live_chalkboard';
    chalkboard.position.set(-1.38, 0.0, -1.62);
    chalkboard.rotation.y = 0.28;
    const chalkTex = createSignboardTexture({
        bg: '#1b2621',
        border: '#d9a05b',
        title: "TONIGHT'S LIVE",
        subtitle: 'B1F · 19:00 OPEN · ¥2000',
        titleColor: '#ffe066',
        subColor: '#ffffff',
    });
    const boardFront = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.92, 0.06), createAnimeToonMaterial({ map: chalkTex, gradient: TOON_GRADIENT_3 }));
    boardFront.position.set(0, 0.48, 0.12);
    boardFront.rotation.x = -0.18;
    boardFront.castShadow = true;
    addInkOutline(boardFront, 0.01);
    chalkboard.add(boardFront);
    const boardBack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.92, 0.06), createAnimeToonMaterial({ color: 0x5c3d2e, gradient: TOON_GRADIENT_3 }));
    boardBack.position.set(0, 0.48, -0.12);
    boardBack.rotation.x = 0.18;
    chalkboard.add(boardBack);
    root.add(chalkboard);
    // 5. Heavy Acoustic Metal Doorway Frame at Bottom of Stairs (open into B1F Livehouse!)
    const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.26, 0.3), darkMetalMat);
    doorFrameTop.position.set(0, -1.05, -7.65);
    root.add(doorFrameTop);
    // Swung-open soundproof door leaf on the left with "PUSH / LIVE" sticker
    const openDoor = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.25, 1.05), redCanopyMat);
    openDoor.position.set(-1.05, -2.25, -8.15);
    openDoor.rotation.y = 0.25;
    addInkOutline(openDoor, 0.012);
    root.add(openDoor);
    return root;
}
