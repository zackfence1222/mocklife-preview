import * as THREE from 'three/webgpu';
import { TOON_GRADIENT_3, TOON_GRADIENT_SKIN, TOON_GRADIENT_SOFT, addInkOutline, createAnimeToonMaterial, createReunionAuraMaterial, } from '../shaders/animeShaders.mjs';
import { createAnimeFaceTexture, createSoftGlowParticleTexture } from '../utils/animeTextures.mjs';
import { getStairHeightAtZ, STAIR_LANDMARKS } from './sugaStaircase.mjs';
function createTravelerRig({ isFemale = false }) {
    const root = new THREE.Group();
    root.name = isFemale ? 'traveler_twilight_girl' : 'traveler_noon_boy';
    const matsToFade = [];
    const makeMat = (opts) => {
        const m = createAnimeToonMaterial({
            emissive: isFemale ? 0x2c1e34 : 0x1e2838,
            emissiveIntensity: 0.24,
            ...opts,
            transparent: true,
            opacity: 1.0,
        });
        matsToFade.push(m);
        return m;
    };
    const skinMat = makeMat({ color: 0xffe5d4, gradient: TOON_GRADIENT_SKIN });
    const faceTex = createAnimeFaceTexture({
        eyeColor: isFemale ? '#6a4496' : '#2d5c9e',
        eyeHighlight: isFemale ? '#ffb6d9' : '#8edaff',
        blushAlpha: isFemale ? 0.36 : 0.18,
        isFemale,
    });
    const faceMat = makeMat({ color: 0xffffff, map: faceTex, gradient: TOON_GRADIENT_SKIN });
    const hairColor = isFemale ? 0x241e38 : 0x3b2c2a;
    const hairMat = makeMat({ color: hairColor, gradient: TOON_GRADIENT_3 });
    const shirtMat = makeMat({ color: isFemale ? 0xfff8f2 : 0xf7f9fc, gradient: TOON_GRADIENT_SOFT });
    const accentMat = makeMat({ color: isFemale ? 0xd9384a : 0x2a4578, gradient: TOON_GRADIENT_3 });
    const bottomMat = makeMat({ color: isFemale ? 0xb85268 : 0x353b4a, gradient: TOON_GRADIENT_3 });
    const shoeMat = makeMat({ color: 0x4c3228, gradient: TOON_GRADIENT_3 });
    const bagMat = makeMat({ color: isFemale ? 0xe8d5be : 0x5c6654, gradient: TOON_GRADIENT_3 });
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);
    const scaleH = isFemale ? 0.94 : 1.0;
    bodyPivot.scale.setScalar(scaleH);
    // --- Legs (articulated at hip) ---
    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.10, 0.84, 0);
    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.10, 0.84, 0);
    const buildLeg = (pivot) => {
        if (isFemale) {
            // Thigh + knee sock + loafer
            const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.42, 10), skinMat);
            thigh.position.y = -0.21;
            thigh.castShadow = true;
            addInkOutline(thigh, 0.008, 0x2a1a28);
            pivot.add(thigh);
            const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.038, 0.36, 10), makeMat({ color: 0x252738, gradient: TOON_GRADIENT_3 }));
            sock.position.y = -0.58;
            sock.castShadow = true;
            addInkOutline(sock, 0.008, 0x1a1524);
            pivot.add(sock);
        }
        else {
            const trouser = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.78, 10), bottomMat);
            trouser.position.y = -0.39;
            trouser.castShadow = true;
            addInkOutline(trouser, 0.009, 0x1c1828);
            pivot.add(trouser);
        }
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.075, 0.21), shoeMat);
        shoe.position.set(0, -0.80, 0.04);
        shoe.castShadow = true;
        addInkOutline(shoe, 0.008, 0x1d131a);
        pivot.add(shoe);
    };
    buildLeg(leftLegPivot);
    buildLeg(rightLegPivot);
    bodyPivot.add(leftLegPivot, rightLegPivot);
    // --- Torso, Collar Lapels & Skirt / Vest ---
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(isFemale ? 0.132 : 0.162, isFemale ? 0.105 : 0.136, 0.44, 14), shirtMat);
    torso.position.y = 1.08;
    torso.castShadow = true;
    addInkOutline(torso, 0.011, 0x261d34);
    bodyPivot.add(torso);
    // Crisp shirt collar wrapping around neck
    const collar = new THREE.Mesh(new THREE.TorusGeometry(isFemale ? 0.072 : 0.082, 0.018, 8, 14), shirtMat);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.y = 1.30;
    bodyPivot.add(collar);
    let skirt = null;
    let tiePivot = null;
    if (isFemale) {
        // Soft pastel cardigan vest accent over blouse
        const vestMat = makeMat({ color: 0x3b486b, gradient: TOON_GRADIENT_3 });
        const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.112, 0.36, 14), vestMat);
        vest.position.y = 1.05;
        vest.scale.set(1.02, 1.0, 0.94);
        bodyPivot.add(vest);
        // Layered pleated anime skirt with crisp white hem trim
        skirt = new THREE.Group();
        skirt.position.y = 0.88;
        const skirtCone = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.245, 0.35, 18), bottomMat);
        skirtCone.position.y = -0.15;
        skirtCone.castShadow = true;
        addInkOutline(skirtCone, 0.011, 0x2c1522);
        skirt.add(skirtCone);
        const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(0.236, 0.012, 6, 18), shirtMat);
        hemTrim.rotation.x = Math.PI * 0.5;
        hemTrim.position.y = -0.31;
        skirt.add(hemTrim);
        bodyPivot.add(skirt);
        // Blouse ribbon bow at collar with hanging twin tails
        const bow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.04), accentMat);
        bow.position.set(0, 1.25, 0.135);
        bodyPivot.add(bow);
        for (const s of [-1, 1]) {
            const bowTail = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.11, 0.018), accentMat);
            bowTail.position.set(s * 0.026, 1.18, 0.14);
            bowTail.rotation.z = s * 0.18;
            bodyPivot.add(bowTail);
        }
    }
    else {
        // Articulated fluttering necktie
        tiePivot = new THREE.Group();
        tiePivot.position.set(0, 1.27, 0.152);
        const knot = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.045, 0.03), accentMat);
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.27, 4), accentMat);
        blade.position.y = -0.15;
        blade.rotation.x = Math.PI;
        blade.scale.set(1.0, 1.0, 0.35);
        tiePivot.add(knot, blade);
        bodyPivot.add(tiePivot);
        // Belt with brass buckle
        const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.142, 0.05, 12), shoeMat);
        belt.position.y = 0.85;
        bodyPivot.add(belt);
        const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.03), makeMat({ color: 0xe6c36a, gradient: TOON_GRADIENT_SOFT }));
        buckle.position.set(0, 0.85, 0.14);
        bodyPivot.add(buckle);
        // Crossbody messenger bag diagonal strap across chest
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.56, 0.02), bagMat);
        strap.position.set(0.02, 1.06, 0.14);
        strap.rotation.z = 0.62;
        bodyPivot.add(strap);
    }
    // Crossbody / Shoulder Bag with flap detail
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.26), bagMat);
    bag.position.set(isFemale ? -0.19 : 0.20, 0.84, -0.02);
    bag.castShadow = true;
    addInkOutline(bag, 0.009, 0x231a24);
    bodyPivot.add(bag);
    // --- Arms (articulated at shoulder with seamless rounded shoulder caps) ---
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(isFemale ? -0.155 : -0.185, 1.25, 0);
    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(isFemale ? 0.155 : 0.185, 1.25, 0);
    const buildArm = (pivot) => {
        const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 10), shirtMat);
        shoulder.castShadow = true;
        pivot.add(shoulder);
        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.20, 8), shirtMat);
        sleeve.position.y = -0.10;
        sleeve.castShadow = true;
        addInkOutline(sleeve, 0.008, 0x261d34);
        pivot.add(sleeve);
        const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.30, 8), skinMat);
        forearm.position.y = -0.32;
        forearm.castShadow = true;
        addInkOutline(forearm, 0.007, 0x2a1a28);
        pivot.add(forearm);
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), skinMat);
        hand.position.y = -0.49;
        pivot.add(hand);
    };
    buildArm(leftArmPivot);
    buildArm(rightArmPivot);
    bodyPivot.add(leftArmPivot, rightArmPivot);
    // --- Head & Expressive Anime Hair ---
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.35, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.16, 10), skinMat);
    neck.position.y = 0.0;
    headPivot.add(neck);
    // Head sphere with anime face texture projected onto front (+Z)
    const headGeo = new THREE.SphereGeometry(0.155, 18, 16);
    const head = new THREE.Mesh(headGeo, faceMat);
    head.position.y = 0.13;
    head.rotation.y = -Math.PI * 0.5; // Align UV center with +Z front
    head.castShadow = true;
    addInkOutline(head, 0.011, 0x24172b);
    headPivot.add(head);
    // Sculpted ears
    for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), skinMat);
        ear.position.set(s * 0.152, 0.12, 0.0);
        ear.scale.set(0.65, 1.15, 0.8);
        headPivot.add(ear);
    }
    // Subtle anime ahoge / top hair accent tuft
    const ahoge = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.095, 5), hairMat);
    ahoge.position.set(0.02, 0.31, 0.02);
    ahoge.rotation.z = -0.45;
    headPivot.add(ahoge);
    // Layered Anime Hair Cap
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.166, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    hairCap.position.set(0, 0.15, -0.015);
    hairCap.rotation.x = -0.22;
    hairCap.castShadow = true;
    addInkOutline(hairCap, 0.01, 0x151020);
    headPivot.add(hairCap);
    // Front bangs / fringe strands
    const bangCount = isFemale ? 5 : 4;
    for (let i = 0; i < bangCount; i++) {
        const t = i / (bangCount - 1) - 0.5;
        const bang = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.13, 6), hairMat);
        bang.position.set(t * 0.18, 0.21, 0.135 - Math.abs(t) * 0.04);
        bang.rotation.x = Math.PI + 0.18;
        bang.rotation.z = -t * 0.35;
        headPivot.add(bang);
    }
    // Side hair locks framing cheeks
    for (const s of [-1, 1]) {
        const sideLock = new THREE.Mesh(new THREE.ConeGeometry(0.042, isFemale ? 0.28 : 0.16, 6), hairMat);
        sideLock.position.set(s * 0.135, isFemale ? 0.07 : 0.12, 0.04);
        sideLock.rotation.x = Math.PI;
        sideLock.rotation.z = s * 0.12;
        headPivot.add(sideLock);
    }
    // Back hair & fluttering braided-ribbon ponytail (for female traveler)
    let ponytailPivot = null;
    if (isFemale) {
        ponytailPivot = new THREE.Group();
        ponytailPivot.position.set(0, 0.18, -0.15);
        // Braided crimson ribbon hairtie (nod to the red cord motif!)
        const hairTie = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.014, 8, 14), accentMat);
        hairTie.rotation.x = Math.PI * 0.35;
        ponytailPivot.add(hairTie);
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.36, 8), hairMat);
        tail.position.set(0, -0.17, -0.05);
        tail.rotation.x = Math.PI + 0.24;
        tail.castShadow = true;
        addInkOutline(tail, 0.009, 0x151020);
        ponytailPivot.add(tail);
        // Two fluttering ribbon ends
        for (const s of [-1, 1]) {
            const rib = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.18, 0.008), accentMat);
            rib.position.set(s * 0.03, -0.09, -0.04);
            rib.rotation.z = s * 0.22;
            ponytailPivot.add(rib);
        }
        headPivot.add(ponytailPivot);
    }
    else {
        const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), hairMat);
        backHair.position.set(0, 0.13, -0.045);
        backHair.scale.set(1.0, 1.05, 0.9);
        headPivot.add(backHair);
    }
    bodyPivot.add(headPivot);
    return {
        root,
        bodyPivot,
        leftLegPivot,
        rightLegPivot,
        leftArmPivot,
        rightArmPivot,
        headPivot,
        ponytailPivot,
        skirt,
        tiePivot,
        matsToFade,
        setOpacity(val) {
            const clamped = THREE.MathUtils.clamp(val, 0.16, 1.0);
            for (const m of matsToFade) {
                m.opacity = clamped;
            }
            root.visible = clamped > 0.05;
        },
    };
}
/**
 * Braided Red Cord (编织红绳 / Kumihimo) tied around the center red handrail
 * Safe homage easter egg with organic wind flutter animation & generous mobile hitbox.
 */
function buildBraidedRedCordEasterEgg() {
    const cordGroup = new THREE.Group();
    cordGroup.name = 'braided_red_cord_easter_egg';
    const anchor = STAIR_LANDMARKS.midRedCord.clone();
    cordGroup.position.set(anchor.x, anchor.y + 0.92, anchor.z);
    const cordRedMat = createAnimeToonMaterial({
        color: 0xe82038,
        gradient: TOON_GRADIENT_3,
        emissive: 0x6b0818,
        emissiveIntensity: 0.35,
    });
    const cordGoldMat = createAnimeToonMaterial({
        color: 0xffc857,
        gradient: TOON_GRADIENT_SOFT,
        emissive: 0x804d00,
        emissiveIntensity: 0.28,
    });
    // Knot wrapped tightly around the tubular crimson handrail
    const wrap1 = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.014, 8, 18), cordRedMat);
    wrap1.rotation.y = Math.PI * 0.5;
    addInkOutline(wrap1, 0.005, 0x3b040c);
    cordGroup.add(wrap1);
    const wrap2 = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.009, 6, 16), cordGoldMat);
    wrap2.rotation.y = Math.PI * 0.5;
    wrap2.position.z = 0.018;
    cordGroup.add(wrap2);
    // Two fluttering braided ribbon tails hanging off the rail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0.04, -0.02, 0.01);
    const tailSegments = [];
    for (let t = 0; t < 2; t++) {
        const segGroup = new THREE.Group();
        const len = t === 0 ? 0.34 : 0.27;
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.022, len, 0.009), t === 0 ? cordRedMat : cordGoldMat);
        strip.position.y = -len * 0.5;
        addInkOutline(strip, 0.004, 0x3b040c);
        segGroup.add(strip);
        segGroup.position.set(t * 0.018, 0, t * 0.016);
        tailPivot.add(segGroup);
        tailSegments.push(segGroup);
    }
    cordGroup.add(tailPivot);
    // Subtle pulsing discovery ring (helps mobile players spot the interactive easter egg)
    const haloMat = new THREE.MeshBasicMaterial({
        color: 0xffa8c2,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.16, 20), haloMat);
    halo.position.set(0.06, -0.06, 0);
    cordGroup.add(halo);
    // Generous invisible hitbox for mobile touch tap
    const hitMesh = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 10), new THREE.MeshBasicMaterial({ visible: false }));
    hitMesh.userData = { easterEggId: 'braided_red_cord', label: '栏杆上的编织红绳' };
    cordGroup.add(hitMesh);
    return {
        group: cordGroup,
        tailPivot,
        tailSegments,
        halo,
        haloMat,
        hitMesh,
    };
}
/**
 * Floating Shinkai light motes / wind petals drifting along the staircase
 */
function buildAtmosphericParticles() {
    const count = 110;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
        positions[i * 3 + 0] = (Math.random() - 0.5) * 14.0;
        positions[i * 3 + 1] = 1.2 + Math.random() * 10.5;
        positions[i * 3 + 2] = -20.0 + Math.random() * 34.0;
        phases[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
        color: 0xfff5d6,
        map: createSoftGlowParticleTexture(),
        size: 0.22,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    points.name = 'shinkai_wind_motes';
    return { points, mat, phases };
}
export function buildTravelersAndEasterEggs() {
    const root = new THREE.Group();
    root.name = 'travelers_and_eggs_root';
    const boy = createTravelerRig({ isFemale: false });
    const girl = createTravelerRig({ isFemale: true });
    root.add(boy.root, girl.root);
    const redCord = buildBraidedRedCordEasterEgg();
    root.add(redCord.group);
    // Luminous Kataware-doki Reunion Aura cylinder
    const auraMat = createReunionAuraMaterial();
    const auraMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 3.4, 24, 1, true), auraMat);
    auraMesh.visible = false;
    root.add(auraMesh);
    const particles = buildAtmosphericParticles();
    root.add(particles.points);
    /**
     * Updates both travelers along their separate timelines based on timelineT [0..1]
     * and the active chapter's convergence target (targetT, meetingZ).
     */
    function update(elapsed, timelineT, resonanceIntensity = 0.0, chapterConfig = null) {
        const targetT = chapterConfig?.targetT ?? 0.56;
        const meetingZ = chapterConfig?.meetingZ ?? -9.4;
        // Signed offset from the spacetime convergence moment
        const dt = timelineT - targetT;
        // Boy walks in Noon Timeline (ascending -Z as t increases)
        // Girl walks in Twilight Timeline (descending +Z as t increases)
        // Both converge at exact meetingZ when timelineT === targetT!
        const boyZ = THREE.MathUtils.clamp(meetingZ - dt * 16.5, -19.2, -0.8);
        const girlZ = THREE.MathUtils.clamp(meetingZ + dt * 16.5, -19.2, -0.8);
        const boyX = 0.78; // Right lane going up
        const girlX = -0.78; // Left lane coming down
        const boyY = getStairHeightAtZ(boyZ);
        const girlY = getStairHeightAtZ(girlZ);
        boy.root.position.set(boyX, boyY, boyZ);
        girl.root.position.set(girlX, girlY, girlZ);
        // Facing directions: Boy walks up (-Z, rotY=PI), Girl walks down (+Z, rotY=0)
        // When resonance is high, both turn gracefully toward each other across the red handrail!
        const turnBlend = THREE.MathUtils.smoothstep(resonanceIntensity, 0.35, 0.92);
        boy.root.rotation.y = THREE.MathUtils.lerp(Math.PI, -Math.PI * 0.48, turnBlend);
        girl.root.rotation.y = THREE.MathUtils.lerp(0.0, Math.PI * 0.52, turnBlend);
        // Walking gait animation slows smoothly to a paused gaze when reunited
        const walkAmp = (1.0 - turnBlend * 0.88) * 0.42;
        const walkFreq = elapsed * 4.2 + timelineT * 28.0;
        boy.leftLegPivot.rotation.x = Math.sin(walkFreq) * walkAmp;
        boy.rightLegPivot.rotation.x = -Math.sin(walkFreq) * walkAmp;
        boy.leftArmPivot.rotation.x = -Math.sin(walkFreq) * walkAmp * 0.75;
        boy.rightArmPivot.rotation.x = Math.sin(walkFreq) * walkAmp * 0.75;
        boy.bodyPivot.position.y = Math.abs(Math.sin(walkFreq)) * 0.035 * (1.0 - turnBlend);
        const gFreq = elapsed * 4.0 + timelineT * 26.0 + 1.2;
        girl.leftLegPivot.rotation.x = Math.sin(gFreq) * walkAmp;
        girl.rightLegPivot.rotation.x = -Math.sin(gFreq) * walkAmp;
        girl.leftArmPivot.rotation.x = -Math.sin(gFreq) * walkAmp * 0.7;
        girl.rightArmPivot.rotation.x = Math.sin(gFreq) * walkAmp * 0.7;
        girl.bodyPivot.position.y = Math.abs(Math.sin(gFreq)) * 0.032 * (1.0 - turnBlend);
        // Wind flutter on girl's ponytail, pleated skirt & boy's necktie
        if (girl.ponytailPivot) {
            girl.ponytailPivot.rotation.z = Math.sin(elapsed * 2.8) * 0.14;
            girl.ponytailPivot.rotation.x = 0.18 + Math.sin(elapsed * 2.1 + 0.5) * 0.08;
        }
        if (girl.skirt) {
            girl.skirt.rotation.z = Math.sin(elapsed * 2.4) * 0.04;
            girl.skirt.rotation.x = Math.cos(elapsed * 1.9) * 0.03;
        }
        if (boy.tiePivot) {
            boy.tiePivot.rotation.x = -0.06 - Math.abs(Math.sin(elapsed * 2.6)) * 0.12;
            boy.tiePivot.rotation.z = Math.sin(elapsed * 2.1) * 0.07;
        }
        // Dual-layer visibility:
        // Boy belongs to Noon (stronger when t is low), Girl belongs to Twilight (stronger when t is high).
        // When resonanceIntensity rises, BOTH solidify to 1.0 in Kataware-doki!
        const boyBaseVis = THREE.MathUtils.lerp(1.0, 0.62, Math.pow(timelineT, 1.1));
        const girlBaseVis = THREE.MathUtils.lerp(0.62, 1.0, Math.pow(timelineT, 0.9));
        boy.setOpacity(Math.max(boyBaseVis, resonanceIntensity));
        girl.setOpacity(Math.max(girlBaseVis, resonanceIntensity));
        // Fluttering braided red cord in summer/twilight breeze
        redCord.tailPivot.rotation.z = 0.25 + Math.sin(elapsed * 3.1) * 0.22 + Math.sin(elapsed * 5.7) * 0.08;
        redCord.tailPivot.rotation.x = Math.cos(elapsed * 2.4) * 0.14;
        redCord.halo.rotation.z = elapsed * 0.8;
        redCord.haloMat.opacity = 0.35 + 0.28 * Math.sin(elapsed * 3.0);
        // Reunion Aura positioning
        const midZ = (boyZ + girlZ) * 0.5;
        const midY = getStairHeightAtZ(midZ);
        auraMat.uniforms.uTime.value = elapsed;
        auraMat.uniforms.uIntensity.value = resonanceIntensity;
        auraMesh.visible = resonanceIntensity > 0.08;
        auraMesh.position.set(0, midY + 1.55, meetingZ);
        // Drift atmospheric light motes
        const pos = particles.points.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const phase = particles.phases[i] ?? 0;
            const px = pos.getX(i) + Math.sin(elapsed * 0.6 + phase) * 0.006;
            let py = pos.getY(i) + 0.005 + Math.cos(elapsed * 0.9 + phase) * 0.003;
            if (py > 12.0)
                py = 1.0;
            pos.setXYZ(i, px, py, pos.getZ(i));
        }
        pos.needsUpdate = true;
        particles.mat.color.setHex(timelineT > 0.55 ? 0xffc6e0 : 0xfff8de);
        return {
            boyPos: boy.root.position,
            girlPos: girl.root.position,
            zDist: Math.abs(boyZ - girlZ),
            midPoint: new THREE.Vector3(0, midY + 1.1, midZ),
        };
    }
    return {
        group: root,
        boy,
        girl,
        redCord,
        update,
    };
}
