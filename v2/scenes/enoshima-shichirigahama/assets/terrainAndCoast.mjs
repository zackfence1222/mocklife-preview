import * as THREE from 'three/webgpu';
import { addInkOutline, createAnimeOceanMaterial, createAnimeSkyMaterial, createAnimeToonMaterial, TOON_GRADIENT_3, TOON_GRADIENT_4, } from '../shaders/animeShaders.mjs';
import { createSandBeachTexture, createSignboardTexture, } from '../utils/animeTextures.mjs';
/**
 * Shared analytical route elevation along the Z centerline:
 *  z >= 62         : Bridgehead / Mainland promenade (Y = 3.2m)
 *  14 <= z <= 62   : Enoshima Benten Bridge (Y = 3.2m)
 * -24 <= z < 14    : Nakamise-dori gentle climb (Y = 3.2m -> 6.6m)
 * -52 <= z < -24   : Enoshima Shrine Stone Steps with mid-landing (Y = 6.6m -> 18.6m)
 *  z < -52         : Summit Observation Deck (Y = 18.6m)
 */
export function getRouteElevation(z) {
    if (z >= 14)
        return 3.2;
    if (z >= -24) {
        const t = (14 - z) / 38;
        return 3.2 + t * 3.4;
    }
    if (z >= -36) {
        const t = (-24 - z) / 12;
        return 6.6 + t * 6.0;
    }
    if (z >= -39.5) {
        return 12.6; // Mid-landing at Zuishinmon Gate
    }
    if (z >= -52) {
        const t = (-39.5 - z) / 12.5;
        return 12.6 + t * 6.0;
    }
    return 18.6;
}
/**
 * Analytical elevation of Shichirigahama Sunset Beach (for z > 52)
 */
export function getBeachElevation(x, z) {
    const shoreZ = 59.0 + Math.sin(x * 0.032) * 5.0 - Math.abs(x) * 0.04;
    const distInland = z - shoreZ;
    if (distInland <= 0)
        return Math.max(-2.5, distInland * 0.16);
    // Gentle rise up to coastal promenade
    const sandH = Math.min(2.7, distInland * 0.095);
    // Smooth ramp up to bridgehead around x = 0, z = 62..76
    const bridgeRampX = Math.max(0, 1 - Math.abs(x) / 11.5);
    const bridgeRampZ = Math.max(0, 1 - Math.abs(z - 67) / 11.0);
    const rampBoost = bridgeRampX * bridgeRampZ * (3.2 - sandH);
    return sandH + Math.max(0, rampBoost);
}
/**
 * Builds stylized cel-shaded coastal pine tree cluster
 */
export function createCoastalPineTree(scale = 1.0, seed = 0) {
    const g = new THREE.Group();
    const trunkMat = createAnimeToonMaterial({
        color: 0x5c3e2c,
        gradient: TOON_GRADIENT_3,
    });
    const leafColors = [0x1f5e42, 0x2a734f, 0x3b8a5b];
    const leafMat = createAnimeToonMaterial({
        color: leafColors[Math.abs(seed) % leafColors.length] ?? 0x1f5e42,
        gradient: TOON_GRADIENT_3,
    });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 2.8, 7), trunkMat);
    trunk.position.y = 1.4;
    trunk.rotation.z = ((seed % 5) - 2) * 0.04;
    trunk.castShadow = true;
    addInkOutline(trunk, 0.025);
    g.add(trunk);
    const puffOffsets = [
        [0, 3.1, 0, 1.35],
        [0.85, 2.6, 0.45, 0.95],
        [-0.8, 2.75, -0.35, 1.05],
        [0.2, 3.85, -0.25, 0.95],
    ];
    puffOffsets.forEach(([px, py, pz, r]) => {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafMat);
        puff.position.set(px, py, pz);
        puff.scale.set(1.15, 0.72, 1.15);
        puff.castShadow = true;
        puff.receiveShadow = true;
        addInkOutline(puff, 0.03);
        g.add(puff);
    });
    g.scale.setScalar(scale);
    return g;
}
/**
 * Builds the entire coastal environment:
 * - Sky Dome & Anime Cumulus Clouds
 * - Sagami Bay Ocean
 * - Shichirigahama Sunset Beach + Beach Props + Kite Warning Sign
 * - Enoshima Island Rocky Terrain & Pines
 * - Distant Mt. Fuji & Kamakura Headland
 */
export function buildTerrainAndCoast() {
    const root = new THREE.Group();
    root.name = 'terrain_and_coast';
    // 1. Anime Sky Dome
    const skyMat = createAnimeSkyMaterial();
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(780, 48, 32), skyMat);
    skyDome.name = 'anime_sky_dome';
    root.add(skyDome);
    // 2. Sculpted Anime Sunset/Summer Cumulus Clouds
    const cloudGroup = new THREE.Group();
    cloudGroup.name = 'anime_cumulus_clouds';
    const cloudMat = createAnimeToonMaterial({
        color: 0xffead1,
        gradient: TOON_GRADIENT_3,
        emissive: 0xffa06b,
        emissiveIntensity: 0.22,
    });
    const cloudConfigs = [
        { pos: [-190, 95, -240], scale: 28 },
        { pos: [-80, 115, -280], scale: 34 },
        { pos: [95, 102, -250], scale: 30 },
        { pos: [210, 88, -170], scale: 26 },
        { pos: [-230, 82, -80], scale: 24 },
    ];
    const cloudSpheres = [
        [0, 0, 0, 1.0],
        [-0.95, -0.18, 0.15, 0.78],
        [0.92, -0.15, -0.1, 0.82],
        [0.32, 0.45, 0.05, 0.72],
        [-0.4, 0.35, -0.1, 0.65],
    ];
    cloudConfigs.forEach(({ pos, scale }) => {
        const c = new THREE.Group();
        cloudSpheres.forEach(([sx, sy, sz, sr]) => {
            const m = new THREE.Mesh(new THREE.SphereGeometry(sr, 12, 10), cloudMat);
            m.position.set(sx, sy, sz);
            m.scale.set(1.25, 0.78, 0.9);
            c.add(m);
        });
        c.position.set(pos[0], pos[1], pos[2]);
        c.scale.setScalar(scale);
        cloudGroup.add(c);
    });
    root.add(cloudGroup);
    // 3. Sagami Bay Anime Ocean
    const oceanMat = createAnimeOceanMaterial();
    const oceanGeo = new THREE.PlaneGeometry(1600, 1600, 128, 128);
    oceanGeo.rotateX(-Math.PI / 2);
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.name = 'sagami_bay_ocean';
    ocean.position.y = 0.0;
    ocean.receiveShadow = true;
    root.add(ocean);
    // 4. Shichirigahama Sunset Beach (Mainland Shore: z = 50..112, x = -140..140)
    const sandTex = createSandBeachTexture(12, 5);
    const beachMat = createAnimeToonMaterial({
        color: 0xffffff,
        map: sandTex,
        gradient: TOON_GRADIENT_4,
    });
    const beachGeo = new THREE.PlaneGeometry(260, 62, 96, 32);
    beachGeo.rotateX(-Math.PI / 2);
    const bPos = beachGeo.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
        const x = bPos.getX(i);
        const z = bPos.getZ(i) + 81; // spans z = 50 to 112
        bPos.setZ(i, z);
        bPos.setY(i, getBeachElevation(x, z));
    }
    beachGeo.computeVertexNormals();
    const beachMesh = new THREE.Mesh(beachGeo, beachMat);
    beachMesh.name = 'shichirigahama_sunset_beach';
    beachMesh.receiveShadow = true;
    root.add(beachMesh);
    // Coastal concrete seawall / promenade walkway along z = 92
    const seawallMat = createAnimeToonMaterial({
        color: 0xd8cfc2,
        gradient: TOON_GRADIENT_3,
    });
    const seawall = new THREE.Mesh(new THREE.BoxGeometry(250, 1.4, 8.0), seawallMat);
    seawall.position.set(0, 2.3, 96);
    seawall.receiveShadow = true;
    root.add(seawall);
    // Beach Props: Driftwood log on western sunset beach (near Bunny-ear Easter egg!),
    // Surfboards & small beach hut on eastern beach, and "Beware of Black Kites!" sign
    const woodMat = createAnimeToonMaterial({
        color: 0x8f6b4e,
        gradient: TOON_GRADIENT_3,
    });
    const driftLog = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 3.8, 8), woodMat);
    driftLog.rotation.z = Math.PI / 2;
    driftLog.rotation.y = 0.28;
    const dlY = getBeachElevation(-12, 72);
    driftLog.position.set(-12, dlY + 0.16, 72);
    driftLog.castShadow = true;
    driftLog.receiveShadow = true;
    addInkOutline(driftLog, 0.02);
    root.add(driftLog);
    // Surfboards leaning on eastern Shichirigahama beach
    const boardColors = [0xff6b6b, 0x3ec6e0, 0xffd166];
    boardColors.forEach((col, i) => {
        const bMat = createAnimeToonMaterial({ color: col, gradient: TOON_GRADIENT_3 });
        const board = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.65, 6, 10), bMat);
        board.scale.set(1.0, 1.0, 0.22);
        const bx = 17 + i * 1.1;
        const bz = 74 - i * 0.4;
        board.position.set(bx, getBeachElevation(bx, bz) + 0.95, bz);
        board.rotation.z = -0.18 + i * 0.08;
        board.rotation.y = -0.35;
        board.castShadow = true;
        addInkOutline(board, 0.02);
        root.add(board);
    });
    // "トビに注意!" (Beware of Black Kites!) Warning Sign at bridgehead beach entrance
    const signGroup = new THREE.Group();
    const postMat = createAnimeToonMaterial({
        color: 0x454f5e,
        gradient: TOON_GRADIENT_3,
    });
    const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8), postMat);
    signPost.position.y = 1.1;
    signGroup.add(signPost);
    const kiteSignTex = createSignboardTexture({
        title: 'トビに注意！',
        subtitle: '食べ物を狙われます',
        bgColor: '#fff066',
        borderColor: '#d93829',
        textColor: '#1f1a18',
        accentColor: '#c92a2a',
    });
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 0.08), createAnimeToonMaterial({ map: kiteSignTex, gradient: TOON_GRADIENT_3 }));
    signBoard.position.y = 1.95;
    signBoard.castShadow = true;
    addInkOutline(signBoard, 0.02);
    signGroup.add(signBoard);
    signGroup.position.set(-5.2, getBeachElevation(-5.2, 65.5), 65.5);
    signGroup.rotation.y = 0.35;
    root.add(signGroup);
    // 5. Enoshima Island Sculpted Rocky Base & Flanking Green Hillsides
    // Keeps the central corridor (|X| < 6.5, Z = +14 -> -52) completely clear of terrain clipping!
    const rockMat = createAnimeToonMaterial({
        color: 0x616068,
        gradient: TOON_GRADIENT_4,
    });
    const grassMat = createAnimeToonMaterial({
        color: 0x3b7a4c,
        gradient: TOON_GRADIENT_3,
    });
    const islandBase = new THREE.Group();
    islandBase.name = 'enoshima_island_bedrock';
    // Lower island cliff apron strictly beneath Nakamise-dori (top at Y = +2.6m)
    const lowerRock = new THREE.Mesh(new THREE.CylinderGeometry(28, 36, 6.4, 16), rockMat);
    lowerRock.position.set(0, -0.6, -12);
    lowerRock.scale.set(1.0, 1.0, 1.25);
    lowerRock.receiveShadow = true;
    islandBase.add(lowerRock);
    // Flanking left & right green coastal hillsides cradling Nakamise-dori & the Shrine Steps
    // (Placed at X = ±19m so the central staircase & Vermilion Torii remain 100% unobstructed!)
    [-1, 1].forEach((side) => {
        const sideHillLow = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 16.5, 12.5, 14), grassMat);
        sideHillLow.position.set(side * 19.5, 4.2, -26);
        sideHillLow.scale.set(0.95, 1.0, 1.35);
        sideHillLow.receiveShadow = true;
        islandBase.add(sideHillLow);
        const sideHillHigh = new THREE.Mesh(new THREE.CylinderGeometry(12.0, 17.0, 18.0, 14), grassMat);
        sideHillHigh.position.set(side * 18.5, 7.6, -45);
        sideHillHigh.scale.set(0.95, 1.0, 1.25);
        sideHillHigh.receiveShadow = true;
        islandBase.add(sideHillHigh);
    });
    // Sloped central bedrock spine strictly BELOW the shrine staircase (never poking through steps)
    const stairSpine = new THREE.Mesh(new THREE.BoxGeometry(10.5, 8.0, 30.0), rockMat);
    stairSpine.position.set(0, 7.2, -38.0);
    stairSpine.rotation.x = Math.atan2(12.0, 28.0);
    islandBase.add(stairSpine);
    // Summit plateau rock & verdant cap strictly under Sea Candle Observation Deck (Z <= -52, top <= 17.6m)
    const summitRock = new THREE.Mesh(new THREE.CylinderGeometry(19.5, 29.0, 19.6, 18), rockMat);
    summitRock.position.set(0, 6.8, -68);
    summitRock.scale.set(1.12, 1.0, 0.96);
    summitRock.receiveShadow = true;
    islandBase.add(summitRock);
    const summitCap = new THREE.Mesh(new THREE.CylinderGeometry(20.0, 21.5, 2.4, 18), grassMat);
    summitCap.position.set(0, 16.2, -68);
    summitCap.scale.set(1.08, 1.0, 0.94);
    summitCap.receiveShadow = true;
    islandBase.add(summitCap);
    // Side coastal cliff boulders framing the island shoreline
    const boulderCoords = [
        [-26, 2.5, 4, 7.5],
        [25, 2.2, 2, 7.0],
        [-30, 4.5, -24, 9.5],
        [29, 4.2, -22, 9.0],
        [-28, 6.5, -54, 10.5],
        [28, 6.0, -52, 10.0],
        [-16, 4.0, -86, 11.0],
        [15, 3.5, -85, 10.5],
    ];
    boulderCoords.forEach(([bx, by, bz, br]) => {
        const b = new THREE.Mesh(new THREE.DodecahedronGeometry(br, 1), rockMat);
        b.position.set(bx, by, bz);
        b.scale.set(1.2, 0.72, 1.1);
        b.receiveShadow = true;
        addInkOutline(b, 0.06);
        islandBase.add(b);
    });
    root.add(islandBase);
    // Lush coastal pine trees framing the hillsides, shrine steps, and summit
    const pinePlacements = [
        [-14, 5.0, 4, 1.3],
        [14, 5.0, 3, 1.2],
        [-16, 7.2, -12, 1.5],
        [16, 7.0, -14, 1.4],
        [-11, 8.8, -26, 1.4],
        [11, 8.8, -27, 1.5],
        [-12, 12.2, -34, 1.6],
        [12, 12.2, -35, 1.5],
        [-13, 15.6, -45, 1.6],
        [13, 15.6, -46, 1.5],
        [-19, 18.2, -56, 1.7],
        [19, 18.2, -58, 1.6],
        [-20, 18.2, -72, 1.8],
        [20, 18.2, -70, 1.7],
        [-10, 18.2, -82, 1.6],
        [11, 18.2, -83, 1.7],
    ];
    pinePlacements.forEach(([px, py, pz, ps], idx) => {
        const pine = createCoastalPineTree(ps, idx + 1);
        pine.position.set(px, py, pz);
        root.add(pine);
    });
    // 6. Distant Mount Fuji (富士山) Silhouette across Sagami Bay to the West-Northwest
    const fujiGroup = new THREE.Group();
    fujiGroup.name = 'distant_mount_fuji';
    const fujiBodyMat = createAnimeToonMaterial({
        color: 0x4b467a,
        gradient: TOON_GRADIENT_3,
        emissive: 0x6e476e,
        emissiveIntensity: 0.25,
    });
    const fujiSnowMat = createAnimeToonMaterial({
        color: 0xffe8d6,
        gradient: TOON_GRADIENT_3,
        emissive: 0xffb685,
        emissiveIntensity: 0.28,
    });
    const fujiBase = new THREE.Mesh(new THREE.ConeGeometry(135, 68, 28, 1, false), fujiBodyMat);
    fujiBase.position.y = 32;
    fujiGroup.add(fujiBase);
    const fujiSnow = new THREE.Mesh(new THREE.ConeGeometry(44, 23, 28), fujiSnowMat);
    fujiSnow.position.y = 55.2;
    fujiGroup.add(fujiSnow);
    // Flatten caldera top slightly
    const calderaCap = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 12.0, 2.5, 20), fujiSnowMat);
    calderaCap.position.y = 65.5;
    fujiGroup.add(calderaCap);
    fujiGroup.position.set(-290, -2, -165);
    root.add(fujiGroup);
    // 7. Distant Shichirigahama / Kamakura Headland Cliffs to the East
    const headlandMat = createAnimeToonMaterial({
        color: 0x455a6e,
        gradient: TOON_GRADIENT_3,
        emissive: 0x3b3554,
        emissiveIntensity: 0.14,
    });
    const headland = new THREE.Mesh(new THREE.CylinderGeometry(55, 85, 28, 14), headlandMat);
    headland.position.set(215, 10, 42);
    headland.scale.set(1.6, 1.0, 0.85);
    root.add(headland);
    return {
        root,
        skyMat,
        oceanMat,
        cloudMat,
        cloudGroup,
        fujiBodyMat,
        fujiSnowMat,
    };
}
