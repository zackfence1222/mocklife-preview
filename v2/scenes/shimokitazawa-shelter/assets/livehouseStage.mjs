import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, createSpotlightConeMaterial, TOON_GRADIENT_3, TOON_GRADIENT_4, } from '../shaders/animeShaders.mjs';
import { createCheckeredStageWallTexture, createPosterWallTexture, createShelterSignTexture, createSignboardTexture, } from '../utils/proceduralTextures.mjs';
export const LIVEHOUSE_FLOOR_Y = -3.4;
export const STAGE_DECK_Y = -2.85;
export function buildLivehouseStage() {
    const root = new THREE.Group();
    root.name = 'b1f_livehouse_interior';
    const floorMat = createAnimeToonMaterial({ color: 0x1d1b2a, gradient: TOON_GRADIENT_4 });
    const wallMat = createAnimeToonMaterial({ color: 0x221f33, gradient: TOON_GRADIENT_4 });
    const stageDeckMat = createAnimeToonMaterial({ color: 0x2c283d, gradient: TOON_GRADIENT_3 });
    const darkMetalMat = createAnimeToonMaterial({ color: 0x181724, gradient: TOON_GRADIENT_3 });
    const ampGrillMat = createAnimeToonMaterial({ color: 0x3a384c, gradient: TOON_GRADIENT_3 });
    const goldMat = createAnimeToonMaterial({ color: 0xf4c430, gradient: TOON_GRADIENT_3 });
    const chromeMat = createAnimeToonMaterial({ color: 0xd0d8e8, gradient: TOON_GRADIENT_3 });
    // 1. Main B1F Hall Enclosure (x: -5.8..+5.8, z: -7.6..-18.2, y: -3.4..-0.35)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(11.8, 10.8), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, LIVEHOUSE_FLOOR_Y, -13.0);
    floor.receiveShadow = true;
    root.add(floor);
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(11.8, 10.8), darkMetalMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, -0.35, -13.0);
    root.add(ceiling);
    // Poster-covered side walls of the Livehouse
    const wallPosterTex = createPosterWallTexture(256);
    wallPosterTex.repeat.set(2.5, 1.0);
    const sidePosterMat = createAnimeToonMaterial({
        map: wallPosterTex,
        color: 0xc2bfd6,
        gradient: TOON_GRADIENT_4,
    });
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 3.1), sidePosterMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-5.8, -1.85, -13.0);
    root.add(leftWall);
    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 3.1), sidePosterMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(5.8, -1.85, -13.0);
    root.add(rightWall);
    // Entry back wall (split around the stairwell door opening at x = -1.15..+1.15)
    const entryLeft = new THREE.Mesh(new THREE.BoxGeometry(4.65, 3.1, 0.25), wallMat);
    entryLeft.position.set(-3.48, -1.85, -7.65);
    root.add(entryLeft);
    const entryRight = new THREE.Mesh(new THREE.BoxGeometry(4.65, 3.1, 0.25), wallMat);
    entryRight.position.set(3.48, -1.85, -7.65);
    root.add(entryRight);
    // =========================================================================
    // 2. ICONIC SHELTER STAGE DECK & BLACK-WHITE CHECKERED BACK WALL
    // =========================================================================
    const stageDeck = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.55, 4.4), stageDeckMat);
    stageDeck.position.set(0, LIVEHOUSE_FLOOR_Y + 0.275, -16.0);
    stageDeck.receiveShadow = true;
    addInkOutline(stageDeck, 0.018);
    root.add(stageDeck);
    // Red neon stage front trim strip
    const stageTrim = new THREE.Mesh(new THREE.BoxGeometry(8.82, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: 0xff3d6b }));
    stageTrim.position.set(0, STAGE_DECK_Y - 0.03, -13.8);
    root.add(stageTrim);
    // Iconic B&W Checkered Stage Backdrop Wall
    const checkerTex = createCheckeredStageWallTexture();
    const stageBackWall = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 3.15), createAnimeToonMaterial({ map: checkerTex, gradient: TOON_GRADIENT_4 }));
    stageBackWall.position.set(0, -1.82, -18.12);
    root.add(stageBackWall);
    // Glowing "SHELTER" Stage Marquee Sign above the band
    const marqueeTex = createShelterSignTexture();
    const marquee = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 0.14), createAnimeToonMaterial({
        map: marqueeTex,
        emissive: 0xff2e55,
        emissiveIntensity: 0.75,
    }));
    marquee.position.set(0, -0.95, -17.98);
    addInkOutline(marquee, 0.015);
    root.add(marquee);
    // =========================================================================
    // 3. TWIN AMP STACKS, FLOOR MONITORS & 5-PIECE DRUM KIT
    // =========================================================================
    for (const ax of [-3.35, 3.35]) {
        const cab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.55), darkMetalMat);
        cab.position.set(ax, STAGE_DECK_Y + 0.48, -16.85);
        cab.rotation.y = ax < 0 ? 0.22 : -0.22;
        addInkOutline(cab, 0.015);
        root.add(cab);
        const grill = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.82, 0.04), ampGrillMat);
        grill.position.set(0, 0, 0.27);
        cab.add(grill);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.36, 0.42), darkMetalMat);
        head.position.set(0, 0.66, 0);
        addInkOutline(head, 0.012);
        cab.add(head);
        const faceplate = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.04), goldMat);
        faceplate.position.set(0, 0.66, 0.21);
        cab.add(faceplate);
        // Glowing red amp power pilot LED
        const powerLed = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2a55 }));
        powerLed.position.set(0.28, 0.66, 0.24);
        cab.add(powerLed);
    }
    // Guitar Multi-FX Pedalboard on stage floor near the hero guitarist
    const pedalboard = new THREE.Group();
    pedalboard.position.set(-0.48, STAGE_DECK_Y + 0.03, -14.28);
    const boardBase = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.30), darkMetalMat);
    addInkOutline(boardBase, 0.008);
    pedalboard.add(boardBase);
    const pedalCols = [0xffc300, 0xff4d8d, 0x38bdf8, 0x51cf66];
    pedalCols.forEach((col, i) => {
        const stomp = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.05, 0.14), createAnimeToonMaterial({ color: col, gradient: TOON_GRADIENT_3 }));
        stomp.position.set(-0.20 + i * 0.135, 0.05, 0);
        pedalboard.add(stomp);
    });
    root.add(pedalboard);
    // Floor wedge monitors along front edge of stage
    for (const mx of [-2.0, 0.0, 2.0]) {
        const wedge = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.38), darkMetalMat);
        wedge.position.set(mx, STAGE_DECK_Y + 0.13, -14.12);
        wedge.rotation.x = 0.28;
        addInkOutline(wedge, 0.01);
        root.add(wedge);
    }
    // Drum Kit on low riser (center-back)
    const drumKit = new THREE.Group();
    drumKit.name = 'stage_drum_kit';
    drumKit.position.set(0.0, STAGE_DECK_Y, -16.65);
    const drumBodyMat = createAnimeToonMaterial({ color: 0xffd43b, gradient: TOON_GRADIENT_3 });
    const drumHeadMat = createAnimeToonMaterial({ color: 0xf8f9fa, gradient: TOON_GRADIENT_3 });
    // Kick drum
    const kick = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.48, 18), drumBodyMat);
    kick.rotation.x = Math.PI / 2;
    kick.position.set(0, 0.38, 0);
    addInkOutline(kick, 0.012);
    drumKit.add(kick);
    const kickFront = new THREE.Mesh(new THREE.CircleGeometry(0.33, 18), drumHeadMat);
    kickFront.position.set(0, 0.38, 0.245);
    drumKit.add(kickFront);
    // Toms & Snare
    const toms = [
        [-0.22, 0.84, 0.02, 0.16],
        [0.22, 0.84, 0.02, 0.17],
        [-0.45, 0.64, -0.15, 0.18],
        [0.52, 0.56, -0.05, 0.22],
    ];
    for (const [tx, ty, tz, tr] of toms) {
        const tom = new THREE.Mesh(new THREE.CylinderGeometry(tr, tr, 0.22, 14), drumBodyMat);
        tom.position.set(tx, ty, tz);
        addInkOutline(tom, 0.008);
        drumKit.add(tom);
    }
    // Crash & Ride Cymbals on chrome stands
    const cymbalCoords = [
        [-0.78, 1.25, 0.12, 0.24],
        [0.78, 1.22, 0.10, 0.27],
        [-0.65, 0.96, -0.22, 0.18],
    ];
    const cymbals = [];
    for (const [cx, cy, cz, cr] of cymbalCoords) {
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, cy, 6), chromeMat);
        stand.position.set(cx, cy * 0.5, cz);
        drumKit.add(stand);
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(cr, cr, 0.015, 16), goldMat);
        disc.position.set(cx, cy, cz);
        disc.rotation.x = 0.14;
        addInkOutline(disc, 0.006);
        drumKit.add(disc);
        cymbals.push(disc);
    }
    root.add(drumKit);
    // =========================================================================
    // 4. DRINK BAR COUNTER (Right Back Corner of B1F Hall)
    // =========================================================================
    const barGroup = new THREE.Group();
    barGroup.position.set(4.5, LIVEHOUSE_FLOOR_Y, -9.8);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.05, 3.2), darkMetalMat);
    counter.position.set(0, 0.525, 0);
    addInkOutline(counter, 0.015);
    barGroup.add(counter);
    const drinkSignTex = createSignboardTexture({
        bg: '#151226',
        border: '#ff4d8d',
        title: 'DRINK BAR',
        subtitle: '1 DRINK ¥600',
        titleColor: '#ff4d8d',
        subColor: '#ffe066',
    });
    const drinkSign = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 1.4), createAnimeToonMaterial({ map: drinkSignTex, emissive: 0x331020, emissiveIntensity: 0.6 }));
    drinkSign.position.set(0.65, 2.25, 0);
    barGroup.add(drinkSign);
    root.add(barGroup);
    // =========================================================================
    // 5. OVERHEAD LIGHTING TRUSS & VOLUMETRIC SPOTLIGHT CONES
    // =========================================================================
    const trussBar = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.14, 0.14), chromeMat);
    trussBar.position.set(0, -0.58, -14.2);
    root.add(trussBar);
    const spotlightColors = [0xff4d8d, 0xffe066, 0x45f0df, 0xff70a6, 0x4dabf7, 0xff922b];
    const spotlightRig = [];
    for (let i = 0; i < 6; i++) {
        const lx = -3.0 + i * 1.2;
        const lampPivot = new THREE.Group();
        lampPivot.position.set(lx, -0.66, -14.2);
        const lampCan = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.24, 10), darkMetalMat);
        lampCan.rotation.x = 0.45;
        lampPivot.add(lampCan);
        // Volumetric cone pointing toward stage
        const coneMat = createSpotlightConeMaterial(spotlightColors[i] ?? 0xff4d8d, i === 2 ? 0.28 : 0.04);
        const coneGeo = new THREE.ConeGeometry(1.15, 4.2, 16, 1, true);
        coneGeo.translate(0, -2.1, 0);
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.rotation.x = 0.45;
        lampPivot.add(cone);
        root.add(lampPivot);
        spotlightRig.push({
            pivot: lampPivot,
            coneMat,
            baseX: lx,
            phase: i * 1.05,
            isHeroSpot: i === 2 || i === 3,
        });
    }
    // =========================================================================
    // 6. CHEERING ANIME AUDIENCE SILHOUETTES + GLOWSTICKS
    // =========================================================================
    const audienceGroup = new THREE.Group();
    audienceGroup.name = 'livehouse_audience';
    const audienceMembers = [];
    const silhouetteMat = createAnimeToonMaterial({ color: 0x1b192b, gradient: TOON_GRADIENT_3 });
    const glowColors = [0xff4d8d, 0xffe066, 0x45f0df, 0xb197fc, 0xff922b];
    const crowdPositions = [
        [-2.5, -12.6], [-1.4, -12.8], [-0.4, -12.7], [0.7, -12.9], [1.8, -12.6], [2.7, -12.8],
        [-3.0, -11.5], [-1.9, -11.6], [-0.8, -11.4], [0.3, -11.7], [1.4, -11.5], [2.4, -11.6],
    ];
    crowdPositions.forEach(([cx, cz], idx) => {
        const fan = new THREE.Group();
        fan.position.set(cx, LIVEHOUSE_FLOOR_Y, cz);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 1.05, 10), silhouetteMat);
        body.position.y = 0.58;
        fan.add(body);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), silhouetteMat);
        head.position.y = 1.24;
        fan.add(head);
        // Raised cheering arm with glowing concert glowstick!
        const armPivot = new THREE.Group();
        armPivot.position.set(idx % 2 === 0 ? 0.22 : -0.22, 1.02, 0);
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 6), new THREE.MeshBasicMaterial({ color: glowColors[idx % glowColors.length] ?? 0xff4d8d }));
        stick.position.set(0, 0.32, -0.08);
        armPivot.add(stick);
        fan.add(armPivot);
        audienceGroup.add(fan);
        audienceMembers.push({ fan, armPivot, phase: idx * 0.72, baseY: LIVEHOUSE_FLOOR_Y });
    });
    root.add(audienceGroup);
    // Animation update hook driven by main loop & rhythm hype level (0..1)
    function updateLivehouse(time, hypeLevel = 0.2, boxBroken = false) {
        const bounceSpeed = boxBroken ? 9.5 : 4.5 + hypeLevel * 3.5;
        const bounceAmp = boxBroken ? 0.12 : 0.03 + hypeLevel * 0.05;
        for (const m of audienceMembers) {
            m.fan.position.y = m.baseY + Math.abs(Math.sin(time * bounceSpeed + m.phase)) * bounceAmp;
            m.armPivot.rotation.z = Math.sin(time * bounceSpeed + m.phase) * (boxBroken ? 0.45 : 0.2);
            m.armPivot.rotation.x = -0.35 + Math.cos(time * bounceSpeed + m.phase) * 0.18;
        }
        for (const s of spotlightRig) {
            s.coneMat.uniforms.uTime.value = time;
            if (boxBroken) {
                // Full-venue dramatic sweeping concert spotlights!
                s.coneMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(s.coneMat.uniforms.uOpacity.value, 0.34, 0.08);
                s.pivot.rotation.z = Math.sin(time * 2.2 + s.phase) * 0.42;
                s.pivot.rotation.x = Math.cos(time * 1.6 + s.phase) * 0.18;
            }
            else {
                // Intimate dim spotlight focused on the Mango Box!
                const targetOp = s.isHeroSpot ? 0.22 + hypeLevel * 0.12 : 0.03 + hypeLevel * 0.06;
                s.coneMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(s.coneMat.uniforms.uOpacity.value, targetOp, 0.08);
                s.pivot.rotation.z = THREE.MathUtils.lerp(s.pivot.rotation.z, s.isHeroSpot ? 0 : (s.baseX > 0 ? 0.25 : -0.25), 0.06);
                s.pivot.rotation.x = 0;
            }
        }
        // Subtle cymbal shimmer on beat
        cymbals.forEach((c, idx) => {
            c.rotation.z = Math.sin(time * (boxBroken ? 12 : 5) + idx) * (boxBroken ? 0.06 : 0.015);
        });
    }
    return { root, updateLivehouse, spotlightRig };
}
