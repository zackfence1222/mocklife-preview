import * as THREE from 'three/webgpu';
import { addInkOutline, createAnimeToonMaterial, TOON_GRADIENT_3, TOON_GRADIENT_4, } from '../shaders/animeShaders.mjs';
import { createRoofTileTexture, createStonePavingTexture, createToriiPlaqueTexture, } from '../utils/animeTextures.mjs';
import { getRouteElevation } from './terrainAndCoast.mjs';
/**
 * Builds:
 * 1. Vermilion Enoshima Shrine Torii (朱红鸟居) at Z = -24m
 * 2. Enoshima Shrine Stone Steps (江岛神社石阶) from Z = -24m to -52m (Y = 6.6 -> 18.6m)
 * 3. Ryugu-inspired Zuishinmon Gate (瑞心门) at mid-landing Z = -37.5m
 * 4. Stone Lanterns (石灯笼) & Votive Ema Plaque Rack (绘马架)
 * 5. Summit Observation Terrace (展望台) & Enoshima Sea Candle Lighthouse (海烛灯塔)
 */
export function buildShrineAndLighthouse() {
    const root = new THREE.Group();
    root.name = 'shrine_and_lighthouse';
    const glowMaterials = [];
    const vermilionMat = createAnimeToonMaterial({
        color: 0xe33d2b,
        gradient: TOON_GRADIENT_3,
    });
    const blackCapMat = createAnimeToonMaterial({
        color: 0x222530,
        gradient: TOON_GRADIENT_3,
    });
    const stoneMat = createAnimeToonMaterial({
        color: 0xbcb6ad,
        gradient: TOON_GRADIENT_4,
    });
    const stoneDarkMat = createAnimeToonMaterial({
        color: 0x8f8a82,
        gradient: TOON_GRADIENT_3,
    });
    const whitePlasterMat = createAnimeToonMaterial({
        color: 0xf7f1e6,
        gradient: TOON_GRADIENT_3,
    });
    const tealRoofMat = createAnimeToonMaterial({
        map: createRoofTileTexture('#276b63', '#43968b'),
        gradient: TOON_GRADIENT_3,
    });
    const woodDeckMat = createAnimeToonMaterial({
        color: 0x996d49,
        gradient: TOON_GRADIENT_3,
    });
    const metalWhiteMat = createAnimeToonMaterial({
        color: 0xe8edf5,
        gradient: TOON_GRADIENT_3,
    });
    const glassTowerMat = createAnimeToonMaterial({
        color: 0x7bc3e8,
        emissive: 0xffb36b,
        emissiveIntensity: 0.32,
        transparent: true,
        opacity: 0.78,
        gradient: TOON_GRADIENT_3,
    });
    const lanternFireMat = new THREE.MeshBasicMaterial({ color: 0xffd782 });
    glowMaterials.push(lanternFireMat);
    // =========================================================================
    // 1. GRAND VERMILION SHRINE TORII (朱红鸟居) at Z = -24.2m
    // =========================================================================
    const shrineTorii = new THREE.Group();
    shrineTorii.name = 'vermilion_shrine_torii';
    [-2.75, 2.75].forEach((px) => {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 0.8, 10), blackCapMat);
        base.position.set(px, 0.4, 0);
        shrineTorii.add(base);
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 6.2, 12), vermilionMat);
        pillar.position.set(px, 3.4, 0);
        pillar.castShadow = true;
        addInkOutline(pillar, 0.03);
        shrineTorii.add(pillar);
    });
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.42, 0.36), vermilionMat);
    nuki.position.set(0, 5.15, 0);
    addInkOutline(nuki, 0.025);
    shrineTorii.add(nuki);
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.46, 0.62), vermilionMat);
    kasagi.position.set(0, 6.35, 0);
    addInkOutline(kasagi, 0.03);
    shrineTorii.add(kasagi);
    const kasagiCap = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.24, 0.72), blackCapMat);
    kasagiCap.position.set(0, 6.66, 0);
    shrineTorii.add(kasagiCap);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.25, 0.16), createAnimeToonMaterial({
        map: createToriiPlaqueTexture('江島神社', '#1c1824', '#ffd86b'),
    }));
    plaque.position.set(0, 5.72, 0.12);
    addInkOutline(plaque, 0.02);
    shrineTorii.add(plaque);
    shrineTorii.position.set(0, getRouteElevation(-24.2), -24.2);
    root.add(shrineTorii);
    // =========================================================================
    // 2. ENOSHIMA SHRINE STONE STEPS (Z = -24 -> -52, with mid-landing)
    // =========================================================================
    const stepsGroup = new THREE.Group();
    stepsGroup.name = 'shrine_stone_steps';
    // Lower flight: z = -24 to -36 (20 steps, Y = 6.6 -> 12.6)
    const buildFlight = (zStart, zEnd, yStart, yEnd, count) => {
        const dz = (zEnd - zStart) / count;
        const dy = (yEnd - yStart) / count;
        for (let i = 0; i < count; i++) {
            const sy = yStart + (i + 0.5) * dy;
            const sz = zStart + (i + 0.5) * dz;
            const step = new THREE.Mesh(new THREE.BoxGeometry(6.4, Math.abs(dy) + 1.8, Math.abs(dz) + 0.18), i % 2 === 0 ? stoneMat : stoneDarkMat);
            step.position.set(0, sy - 0.9, sz);
            step.receiveShadow = true;
            step.castShadow = true;
            stepsGroup.add(step);
        }
        // Vermilion sloped handrails on both sides
        const flightLen = Math.hypot(zEnd - zStart, yEnd - yStart);
        const angle = Math.atan2(yEnd - yStart, Math.abs(zEnd - zStart));
        [-3.1, 3.1].forEach((rx) => {
            const wall = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.4, flightLen), stoneDarkMat);
            wall.position.set(rx, (yStart + yEnd) * 0.5 - 0.1, (zStart + zEnd) * 0.5);
            wall.rotation.x = angle;
            stepsGroup.add(wall);
            const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, flightLen, 8), vermilionMat);
            rail.position.set(rx, (yStart + yEnd) * 0.5 + 1.05, (zStart + zEnd) * 0.5);
            rail.rotation.x = Math.PI / 2 - angle;
            addInkOutline(rail, 0.015);
            stepsGroup.add(rail);
        });
    };
    buildFlight(-24.0, -36.0, 6.6, 12.6, 20);
    // Mid-landing platform
    const landing = new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.2, 4.4), stoneMat);
    landing.position.set(0, 12.6 - 1.1, -37.8);
    landing.receiveShadow = true;
    stepsGroup.add(landing);
    buildFlight(-39.5, -52.0, 12.6, 18.6, 20);
    // =========================================================================
    // 3. ZUISHINMON-INSPIRED DRAGON PALACE GATE (瑞心门) at Z = -37.8m
    // =========================================================================
    const gate = new THREE.Group();
    gate.name = 'zuishinmon_gate';
    [-3.2, 3.2].forEach((gx) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.4, 2.4), whitePlasterMat);
        wing.position.set(gx, 2.2, 0);
        wing.castShadow = true;
        addInkOutline(wing, 0.025);
        gate.add(wing);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.45, 2.55), vermilionMat);
        trim.position.set(gx, 4.15, 0);
        gate.add(trim);
    });
    // Upper dragon-palace arch bridge & curved teal roof
    const upperBridge = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.4, 2.5), vermilionMat);
    upperBridge.position.set(0, 4.95, 0);
    upperBridge.castShadow = true;
    addInkOutline(upperBridge, 0.03);
    gate.add(upperBridge);
    const gateRoofWrap = new THREE.Group();
    gateRoofWrap.position.set(0, 6.75, 0);
    gateRoofWrap.scale.set(1.38, 1.0, 0.62);
    const gateRoof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.4, 4), tealRoofMat);
    gateRoof.rotation.y = Math.PI / 4;
    gateRoof.castShadow = true;
    addInkOutline(gateRoof, 0.035);
    gateRoofWrap.add(gateRoof);
    gate.add(gateRoofWrap);
    gate.position.set(0, 12.6, -37.8);
    stepsGroup.add(gate);
    // Traditional Stone Lanterns (石灯笼) lining the shrine steps
    const buildStoneLantern = () => {
        const l = new THREE.Group();
        const ped = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.35, 0.62), stoneDarkMat);
        ped.position.y = 0.175;
        l.add(ped);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.15, 8), stoneMat);
        shaft.position.y = 0.92;
        l.add(shaft);
        const fireBox = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.46, 0.44), lanternFireMat);
        fireBox.position.y = 1.68;
        l.add(fireBox);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.42, 4), stoneDarkMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 2.08;
        addInkOutline(roof, 0.02);
        l.add(roof);
        return l;
    };
    const lanternPositions = [
        [-3.7, -26.5],
        [3.7, -26.5],
        [-3.7, -33.0],
        [3.7, -33.0],
        [-3.7, -42.5],
        [3.7, -42.5],
        [-3.7, -49.5],
        [3.7, -49.5],
    ];
    lanternPositions.forEach(([lx, lz]) => {
        const sl = buildStoneLantern();
        sl.position.set(lx, getRouteElevation(lz), lz);
        stepsGroup.add(sl);
    });
    // Votive Ema Wooden Plaque Rack (绘马架) on the mid-landing right side
    const emaRack = new THREE.Group();
    const woodMat = createAnimeToonMaterial({
        color: 0x734a2c,
        gradient: TOON_GRADIENT_3,
    });
    [-1.1, 1.1].forEach((ex) => {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 0.14), woodMat);
        p.position.set(ex, 1.1, 0);
        emaRack.add(p);
    });
    const eRoof = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.18, 0.72), tealRoofMat);
    eRoof.position.set(0, 2.25, 0);
    emaRack.add(eRoof);
    const emaCols = [0xffe09e, 0xffb3c1, 0xa8e0ff, 0xf7d07a];
    for (let row = 0; row < 2; row++) {
        for (let c = 0; c < 6; c++) {
            const plaqueEma = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.04), createAnimeToonMaterial({
                color: emaCols[(row * 6 + c) % emaCols.length] ?? 0xffe09e,
            }));
            plaqueEma.position.set(-0.88 + c * 0.35, 1.65 - row * 0.42, 0.02);
            emaRack.add(plaqueEma);
        }
    }
    emaRack.position.set(4.1, 12.6, -36.5);
    emaRack.rotation.y = -0.65;
    stepsGroup.add(emaRack);
    // Wooden bench near the lower shrine steps (where the Pink Guitar Pick easter egg rests!)
    const bench = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.56), woodDeckMat);
    seat.position.y = 0.48;
    addInkOutline(seat, 0.015);
    bench.add(seat);
    [-0.7, 0.7].forEach((bx) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.46), woodMat);
        leg.position.set(bx, 0.24, 0);
        bench.add(leg);
    });
    bench.position.set(-4.1, 12.6, -36.8);
    bench.rotation.y = 0.55;
    stepsGroup.add(bench);
    root.add(stepsGroup);
    // =========================================================================
    // 4. SUMMIT OBSERVATION DECK (展望台) at Z = -52..-82, Y = 18.6m
    // =========================================================================
    const deckGroup = new THREE.Group();
    deckGroup.name = 'observation_deck';
    const terraceTex = createStonePavingTexture(6, 6);
    const terraceMat = createAnimeToonMaterial({
        map: terraceTex,
        gradient: TOON_GRADIENT_3,
    });
    const mainDeck = new THREE.Mesh(new THREE.CylinderGeometry(18.5, 19.5, 2.2, 24), terraceMat);
    mainDeck.position.set(0, 17.5, -66);
    mainDeck.receiveShadow = true;
    deckGroup.add(mainDeck);
    // Wooden Sunset Viewing Promenade facing West/South toward Mt. Fuji & Ocean
    const woodWalk = new THREE.Mesh(new THREE.RingGeometry(13.5, 18.2, 24, 1, 0, Math.PI * 2), woodDeckMat);
    woodWalk.rotation.x = -Math.PI / 2;
    woodWalk.position.set(0, 18.64, -66);
    woodWalk.receiveShadow = true;
    deckGroup.add(woodWalk);
    // Perimeter safety railing around observation deck (leaving opening for shrine steps at +Z)
    for (let i = 0; i < 24; i++) {
        const a1 = (i / 24) * Math.PI * 2;
        const rx = Math.cos(a1) * 18.0;
        const rz = -66 + Math.sin(a1) * 18.0;
        if (rz > -50.2 && Math.abs(rx) < 4.5)
            continue;
        const rPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 6), metalWhiteMat);
        rPost.position.set(rx, 19.18, rz);
        deckGroup.add(rPost);
        const a2 = ((i + 1) / 24) * Math.PI * 2;
        const rx2 = Math.cos(a2) * 18.0;
        const rz2 = -66 + Math.sin(a2) * 18.0;
        if (rz2 > -50.2 && Math.abs(rx2) < 4.5)
            continue;
        const segLen = Math.hypot(rx2 - rx, rz2 - rz);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.08, 0.08), metalWhiteMat);
        bar.position.set((rx + rx2) * 0.5, 19.72, (rz + rz2) * 0.5);
        bar.rotation.y = -Math.atan2(rz2 - rz, rx2 - rx);
        deckGroup.add(bar);
    }
    // Observation Deck Bench & Coin-Operated Coastal Binoculars facing Mt. Fuji (-X)
    const deckBench = bench.clone();
    deckBench.position.set(11.5, 18.62, -62);
    deckBench.rotation.y = -1.1;
    deckGroup.add(deckBench);
    const buildBinoculars = () => {
        const b = new THREE.Group();
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.32, 8), metalWhiteMat);
        stand.position.y = 0.66;
        b.add(stand);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.54), createAnimeToonMaterial({ color: 0x3b76b8 }));
        head.position.set(0, 1.38, 0);
        addInkOutline(head, 0.015);
        b.add(head);
        return b;
    };
    const bino1 = buildBinoculars();
    bino1.position.set(-15.5, 18.62, -61);
    bino1.rotation.y = 1.25; // aimed toward Mt. Fuji sunset
    deckGroup.add(bino1);
    const bino2 = buildBinoculars();
    bino2.position.set(15.2, 18.62, -59);
    bino2.rotation.y = -0.85; // aimed toward Shichirigahama
    deckGroup.add(bino2);
    // Colorful Samuel Cocking Garden flowerbeds (hydrangeas / coastal blooms)
    const flowerColors = [0xff7eb3, 0x69b8ff, 0xffe066, 0xc38cff];
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.4;
        const fx = Math.cos(a) * 11.2;
        const fz = -68 + Math.sin(a) * 11.2;
        const bed = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.45, 10), stoneDarkMat);
        bed.position.set(fx, 18.82, fz);
        deckGroup.add(bed);
        const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 1), createAnimeToonMaterial({
            color: flowerColors[i % flowerColors.length] ?? 0xff7eb3,
            gradient: TOON_GRADIENT_3,
        }));
        bush.scale.set(1.2, 0.6, 1.2);
        bush.position.set(fx, 19.25, fz);
        addInkOutline(bush, 0.025);
        deckGroup.add(bush);
    }
    root.add(deckGroup);
    // =========================================================================
    // 5. ENOSHIMA SEA CANDLE LIGHTHOUSE (江之岛海烛展望灯塔) at (0, 20.4, -68)
    // =========================================================================
    const tower = new THREE.Group();
    tower.name = 'enoshima_sea_candle';
    // Pedestal base building
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.2, 2.2, 16), whitePlasterMat);
    pedestal.position.y = 1.1;
    pedestal.castShadow = true;
    addInkOutline(pedestal, 0.04);
    tower.add(pedestal);
    // Central illuminated glass/steel elevator core
    const coreMat = createAnimeToonMaterial({
        color: 0xdcebf7,
        emissive: 0x70b8ff,
        emissiveIntensity: 0.25,
        gradient: TOON_GRADIENT_3,
    });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 25.0, 12), coreMat);
    core.position.y = 14.5;
    tower.add(core);
    // Iconic inverted-cone lattice exoskeleton (12 diagonal steel struts + horizontal rings)
    const strutCount = 12;
    const rBottom = 5.4;
    const rTop = 3.2;
    const hStart = 2.2;
    const hEnd = 25.0;
    for (let i = 0; i < strutCount; i++) {
        const a1 = (i / strutCount) * Math.PI * 2;
        const a2 = ((i + 2.5) / strutCount) * Math.PI * 2;
        const a3 = ((i - 2.5) / strutCount) * Math.PI * 2;
        const pBot = new THREE.Vector3(Math.cos(a1) * rBottom, hStart, Math.sin(a1) * rBottom);
        const pTop1 = new THREE.Vector3(Math.cos(a2) * rTop, hEnd, Math.sin(a2) * rTop);
        const pTop2 = new THREE.Vector3(Math.cos(a3) * rTop, hEnd, Math.sin(a3) * rTop);
        [pTop1, pTop2].forEach((pTop) => {
            const dir = new THREE.Vector3().subVectors(pTop, pBot);
            const len = dir.length();
            const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, len, 6), metalWhiteMat);
            strut.position.copy(pBot).add(pTop).multiplyScalar(0.5);
            strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
            strut.castShadow = true;
            tower.add(strut);
        });
    }
    // Horizontal glowing structural rings along the tower
    const towerLightRingMat = new THREE.MeshBasicMaterial({ color: 0x99e6ff });
    glowMaterials.push(towerLightRingMat);
    for (let k = 0; k < 5; k++) {
        const t = k / 4;
        const ry = hStart + t * (hEnd - hStart);
        const rr = rBottom + t * (rTop - rBottom);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.14, 8, 24), metalWhiteMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = ry;
        tower.add(ring);
    }
    // Panoramic Glass Observation Cabin (Y = 25..29.2m local)
    const cabinFloor = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 3.8, 0.7, 20), metalWhiteMat);
    cabinFloor.position.y = 25.2;
    addInkOutline(cabinFloor, 0.035);
    tower.add(cabinFloor);
    const cabinGlass = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 3.4, 20), glassTowerMat);
    cabinGlass.position.y = 27.2;
    tower.add(cabinGlass);
    const skyDeckSlab = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.6, 0.65, 20), metalWhiteMat);
    skyDeckSlab.position.y = 29.2;
    addInkOutline(skyDeckSlab, 0.035);
    tower.add(skyDeckSlab);
    // Glowing accent ring around observation deck
    const accentRing = new THREE.Mesh(new THREE.TorusGeometry(4.78, 0.14, 8, 28), towerLightRingMat);
    accentRing.rotation.x = Math.PI / 2;
    accentRing.position.y = 29.2;
    tower.add(accentRing);
    // Lighthouse Beacon Lantern & Spire (Y = 29.5..35.5m local)
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xfff4c2 });
    const beaconCore = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 2.2, 12), beaconMat);
    beaconCore.position.y = 30.6;
    tower.add(beaconCore);
    // Rotating lighthouse volumetric light beam (subtle anime cone)
    const beamGroup = new THREE.Group();
    beamGroup.position.y = 30.8;
    const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffe8a3,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });
    const beam1 = new THREE.Mesh(new THREE.ConeGeometry(4.5, 38, 16, 1, true), beamMat);
    beam1.rotation.z = Math.PI / 2;
    beam1.position.x = 19;
    beamGroup.add(beam1);
    const beam2 = beam1.clone();
    beam2.rotation.z = -Math.PI / 2;
    beam2.position.x = -19;
    beamGroup.add(beam2);
    tower.add(beamGroup);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.25, 4.2, 8), metalWhiteMat);
    spire.position.y = 33.8;
    tower.add(spire);
    tower.position.set(0, 18.6, -68);
    root.add(tower);
    return {
        root,
        beamGroup,
        beamMat,
        towerLightRingMat,
        glassTowerMat,
        glowMaterials,
    };
}
