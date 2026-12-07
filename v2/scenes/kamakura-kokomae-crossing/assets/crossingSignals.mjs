import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, } from '../shaders/animeShaders.mjs';
import { createRedWhiteStripeTexture, createYellowBlackStripeTexture, } from '../utils/animeTextures.mjs';
function createFlashGlowTexture(innerColor = '#ff3838', outerColor = 'rgba(255, 56, 56, 0)') {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.28, innerColor);
        grad.addColorStop(1, outerColor);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}
/**
 * Builds one complete Japanese Level Crossing Signal Post + Red-White Animated Barrier Gate
 * + Dual Flashing Warning Lights + Flashing/Ringing Warning Bell Dome.
 */
function buildSingleCrossingPost({ mirrorX = false } = {}) {
    const root = new THREE.Group();
    const dir = mirrorX ? -1 : 1; // direction barrier arm extends across road
    const ybTex = createYellowBlackStripeTexture(7);
    const rwTex = createRedWhiteStripeTexture(7);
    const redGlowTex = createFlashGlowTexture('#ff2e2e', 'rgba(255, 46, 46, 0)');
    const bellGlowTex = createFlashGlowTexture('#ffd94a', 'rgba(255, 140, 30, 0)');
    const mastMat = createAnimeToonMaterial({ map: ybTex, gradient: TOON_GRADIENT_3 });
    const darkMetalMat = createAnimeToonMaterial({ color: 0x202b3e, gradient: TOON_GRADIENT_3 });
    const redMat = createAnimeToonMaterial({ color: 0xe63535, gradient: TOON_GRADIENT_3 });
    const whiteMat = createAnimeToonMaterial({ color: 0xfffaf2, gradient: TOON_GRADIENT_3 });
    const yellowMat = createAnimeToonMaterial({ color: 0xffcf2e, gradient: TOON_GRADIENT_3 });
    const barrierMat = createAnimeToonMaterial({ map: rwTex, gradient: TOON_GRADIENT_3 });
    const concreteMat = createAnimeToonMaterial({ color: 0xc9cfd6, gradient: TOON_GRADIENT_3 });
    // Concrete pedestal
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.68), concreteMat);
    pedestal.position.y = 0.17;
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    addInkOutline(pedestal, 0.016);
    root.add(pedestal);
    // Main striped signal mast (3.75m)
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 3.65, 14), mastMat);
    mast.position.y = 2.02;
    mast.castShadow = true;
    addInkOutline(mast, 0.014);
    root.add(mast);
    // Top Warning Bell Dome (警示铃) + Flashing Visual Ring
    const bellDome = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), createAnimeToonMaterial({ color: 0xd5dde8, gradient: TOON_GRADIENT_3 }));
    bellDome.position.y = 3.88;
    addInkOutline(bellDome, 0.014);
    root.add(bellDome);
    const bellRingSprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: bellGlowTex,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    }));
    bellRingSprite.position.set(0, 3.92, 0);
    bellRingSprite.scale.set(0.95, 0.95, 1);
    root.add(bellRingSprite);
    // Iconic X-Crossbuck sign (踏切警標) at Y = 3.15m
    const crossbuckGroup = new THREE.Group();
    crossbuckGroup.position.set(0, 3.16, 0.12);
    const crossMat = createAnimeToonMaterial({
        map: createYellowBlackStripeTexture(4),
        gradient: TOON_GRADIENT_3,
    });
    for (const angle of [Math.PI * 0.25, -Math.PI * 0.25]) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.08, 0.04), crossMat);
        blade.rotation.z = angle;
        addInkOutline(blade, 0.012);
        crossbuckGroup.add(blade);
    }
    root.add(crossbuckGroup);
    // Direction Indicator Box (列車進行方向指示器) at Y = 2.52m
    const dirBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 0.16), darkMetalMat);
    dirBox.position.set(0, 2.52, 0.08);
    addInkOutline(dirBox, 0.012);
    root.add(dirBox);
    const leftArrowMat = new THREE.MeshBasicMaterial({ color: 0x3b1515 });
    const rightArrowMat = new THREE.MeshBasicMaterial({ color: 0x3b1515 });
    const arrowGeo = new THREE.ConeGeometry(0.085, 0.18, 3);
    const leftArrow = new THREE.Mesh(arrowGeo, leftArrowMat);
    leftArrow.rotation.z = Math.PI * 0.5;
    leftArrow.position.set(-0.14, 2.52, 0.17);
    root.add(leftArrow);
    const rightArrow = new THREE.Mesh(arrowGeo, rightArrowMat);
    rightArrow.rotation.z = -Math.PI * 0.5;
    rightArrow.position.set(0.14, 2.52, 0.17);
    root.add(rightArrow);
    // Dual Alternating Flashing RED Warning Lights (閃光灯) at Y = 2.02m
    const lampBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.09, 0.09), darkMetalMat);
    lampBar.position.set(0, 2.02, 0.06);
    root.add(lampBar);
    const lamps = [];
    for (const lx of [-0.36, 0.36]) {
        const lampGroup = new THREE.Group();
        lampGroup.position.set(lx, 2.02, 0.12);
        // Hooded lamp housing (visible front & back)
        const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.18, 16), darkMetalMat);
        housing.rotation.x = Math.PI * 0.5;
        addInkOutline(housing, 0.012);
        lampGroup.add(housing);
        // Visor hood
        const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 16, 1, true, -Math.PI * 0.45, Math.PI * 0.9), darkMetalMat);
        visor.rotation.x = Math.PI * 0.5;
        visor.position.z = 0.11;
        lampGroup.add(visor);
        const lensMat = new THREE.MeshBasicMaterial({ color: 0x451212 });
        const lensFront = new THREE.Mesh(new THREE.CircleGeometry(0.125, 16), lensMat);
        lensFront.position.z = 0.1;
        lampGroup.add(lensFront);
        const lensBack = new THREE.Mesh(new THREE.CircleGeometry(0.125, 16), lensMat);
        lensBack.rotation.y = Math.PI;
        lensBack.position.z = -0.1;
        lampGroup.add(lensBack);
        // Additive red glow halo sprite
        const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: redGlowTex,
            transparent: true,
            opacity: 0.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        }));
        glowSprite.position.z = 0.15;
        glowSprite.scale.set(1.25, 1.25, 1);
        lampGroup.add(glowSprite);
        root.add(lampGroup);
        lamps.push({ lensMat, glowSprite });
    }
    // Barrier Gate Motor Box + Red-White Striped Barrier Arm (红白栏杆)
    const gateMotor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.92, 0.42), yellowMat);
    gateMotor.position.set(dir * 0.48, 0.62, 0);
    gateMotor.castShadow = true;
    addInkOutline(gateMotor, 0.015);
    root.add(gateMotor);
    const motorCap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.46), redMat);
    motorCap.position.set(dir * 0.48, 1.12, 0);
    addInkOutline(motorCap, 0.012);
    root.add(motorCap);
    // Pivot for the red-and-white barrier arm
    const barrierPivot = new THREE.Group();
    barrierPivot.position.set(dir * 0.48, 0.98, 0.24);
    const armLength = 4.35;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.068, armLength, 12), barrierMat);
    arm.rotation.z = Math.PI * 0.5;
    arm.position.x = dir * (armLength * 0.5 - 0.3);
    arm.castShadow = true;
    addInkOutline(arm, 0.012);
    barrierPivot.add(arm);
    // Counterweight behind pivot
    const counterWeight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.18), redMat);
    counterWeight.position.x = -dir * 0.36;
    addInkOutline(counterWeight, 0.012);
    barrierPivot.add(counterWeight);
    // Red-white reflective end cap
    const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), whiteMat);
    tipCap.position.x = dir * (armLength - 0.3);
    barrierPivot.add(tipCap);
    // Hanging anime warning strips along the barrier arm (gravity-aligned in update)
    const hangingStrips = [];
    for (let i = 0; i < 4; i++) {
        const stripPivot = new THREE.Group();
        stripPivot.position.set(dir * (0.95 + i * 0.86), 0, 0);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.42, 0.025), i % 2 === 0 ? redMat : whiteMat);
        strip.position.y = -0.23;
        stripPivot.add(strip);
        barrierPivot.add(stripPivot);
        hangingStrips.push(stripPivot);
    }
    root.add(barrierPivot);
    return {
        root,
        barrierPivot,
        hangingStrips,
        dir,
        lamps,
        leftArrowMat,
        rightArrowMat,
        bellRingSprite,
        bellDome,
    };
}
/**
 * Builds the complete dual-gate Kamakura-Kōkō-Mae Level Crossing system.
 */
export function createCrossingSignalSystem() {
    const group = new THREE.Group();
    group.name = 'kamakura_level_crossing_signals';
    // Post 1: Landward right side (+X, +Z), arm extends toward -X across hill road
    const postNorth = buildSingleCrossingPost({ mirrorX: true });
    postNorth.root.position.set(3.55, 0.04, 2.05);
    group.add(postNorth.root);
    // Post 2: Seaward left side (-X, -Z), arm extends toward +X across road
    const postSouth = buildSingleCrossingPost({ mirrorX: false });
    postSouth.root.position.set(-3.55, 0.02, -2.05);
    postSouth.root.rotation.y = Math.PI;
    group.add(postSouth.root);
    // Subtle red point light near crossing when warning is active (for anime glow on rails/road)
    const flashLight = new THREE.PointLight(0xff2e2e, 0, 9.0, 1.8);
    flashLight.position.set(3.4, 2.2, 2.2);
    group.add(flashLight);
    let currentBarrierClosed = 0.0; // 0 = open (up), 1 = closed (down)
    const posts = [postNorth, postSouth];
    function update(dt, elapsed, trainState) {
        const target = trainState.barrierTarget;
        currentBarrierClosed += (target - currentBarrierClosed) * Math.min(1, dt * 2.6);
        const openAngle = 1.42; // ~81 degrees upright
        const closedAngle = 0.0;
        // Alternating flash phase (~1.65 Hz authentic Japanese crossing rhythm)
        const flashOn = trainState.warningActive;
        const altPhase = Math.floor(elapsed * 3.3) % 2;
        const bellPulse = flashOn ? 0.5 + 0.5 * Math.sin(elapsed * 22.0) : 0.0;
        for (const post of posts) {
            // Swing barrier arm smoothly & keep hanging strips gravity-vertical
            const angle = THREE.MathUtils.lerp(openAngle, closedAngle, currentBarrierClosed);
            post.barrierPivot.rotation.z = post.dir * angle;
            for (const sp of post.hangingStrips) {
                sp.rotation.z = -post.barrierPivot.rotation.z;
            }
            // Dual alternating flashing red lights
            post.lamps.forEach((lamp, idx) => {
                const lit = flashOn && idx === altPhase;
                lamp.lensMat.color.setHex(lit ? 0xff2a2a : 0x451212);
                lamp.glowSprite.material.opacity = lit ? 0.92 : 0.0;
                const s = lit ? 1.25 + 0.18 * Math.sin(elapsed * 26.0) : 0.8;
                lamp.glowSprite.scale.set(s, s, 1);
            });
            // Direction arrow glow
            const showLeft = flashOn && trainState.direction < 0;
            const showRight = flashOn && trainState.direction > 0;
            post.leftArrowMat.color.setHex(showLeft ? 0xff4040 : 0x3b1515);
            post.rightArrowMat.color.setHex(showRight ? 0xff4040 : 0x3b1515);
            // Warning bell dome vibration + golden-red visual flash halo
            post.bellRingSprite.material.opacity = flashOn ? bellPulse * 0.78 : 0.0;
            const bs = 0.75 + bellPulse * 0.55;
            post.bellRingSprite.scale.set(bs, bs, 1);
            post.bellDome.position.x = flashOn ? Math.sin(elapsed * 55.0) * 0.012 : 0;
        }
        flashLight.intensity = flashOn ? 1.8 + 0.7 * Math.sin(elapsed * 18.0) : 0;
    }
    return {
        group,
        update,
    };
}
