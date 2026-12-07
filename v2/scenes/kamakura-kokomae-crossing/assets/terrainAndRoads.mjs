import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, addInkOutline, TOON_GRADIENT_3, TOON_GRADIENT_4, } from '../shaders/animeShaders.mjs';
import { createRoute134AsphaltTexture, createHillRoadTexture, createRetainingWallTexture, } from '../utils/animeTextures.mjs';
/**
 * Exact metric elevation of the sloping hill road behind Kamakura-Kōkō-Mae Crossing.
 * Z <= 1.8: flat crossing apron (Y = 0)
 * Z > 1.8: climbs at ~7.6% grade up toward Kamakura High School.
 */
export function getHillY(z) {
    if (z <= 1.8)
        return 0.0;
    return (z - 1.8) * 0.076;
}
export function createTerrainAndRoads() {
    const group = new THREE.Group();
    group.name = 'terrain_and_roads';
    const concreteMat = createAnimeToonMaterial({ color: 0xd9dde2, gradient: TOON_GRADIENT_3 });
    const curbMat = createAnimeToonMaterial({ color: 0xe6eaef, gradient: TOON_GRADIENT_3 });
    const ballastMat = createAnimeToonMaterial({ color: 0x8a8780, gradient: TOON_GRADIENT_4 });
    const woodMat = createAnimeToonMaterial({ color: 0x6e5440, gradient: TOON_GRADIENT_3 });
    const steelMat = createAnimeToonMaterial({ color: 0x9aa6b5, gradient: TOON_GRADIENT_3 });
    const guardrailMat = createAnimeToonMaterial({ color: 0xf7fbff, gradient: TOON_GRADIENT_3 });
    const sandMat = createAnimeToonMaterial({ color: 0xeed5a8, gradient: TOON_GRADIENT_4 });
    const grassMat = createAnimeToonMaterial({ color: 0x4ca65a, gradient: TOON_GRADIENT_3 });
    // 1. Flat crossing apron & coastal terrace base (around tracks & Route 134)
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(340, 1.2, 18.5), concreteMat);
    terrace.position.set(0, -0.64, -7.0);
    terrace.receiveShadow = true;
    group.add(terrace);
    // 2. Enoden Railway Ballast Bed & 1.067m Cape-Gauge Tracks (along X at Z = 0)
    const ballast = new THREE.Mesh(new THREE.BoxGeometry(340, 0.14, 3.3), ballastMat);
    ballast.position.set(0, -0.02, 0);
    ballast.receiveShadow = true;
    group.add(ballast);
    // Instanced wooden sleepers (枕木)
    const sleeperGeo = new THREE.BoxGeometry(0.24, 0.09, 2.05);
    const sleeperCount = 340;
    const sleepers = new THREE.InstancedMesh(sleeperGeo, woodMat, sleeperCount);
    sleepers.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < sleeperCount; i++) {
        const x = -120 + i * 0.72;
        dummy.position.set(x, 0.03, 0);
        dummy.updateMatrix();
        sleepers.setMatrixAt(i, dummy.matrix);
    }
    sleepers.instanceMatrix.needsUpdate = true;
    group.add(sleepers);
    // Dual steel rails (1.067m gauge -> Z = +/- 0.5335m)
    for (const rz of [-0.5335, 0.5335]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(340, 0.11, 0.075), steelMat);
        rail.position.set(0, 0.095, rz);
        rail.castShadow = true;
        group.add(rail);
    }
    // Crossing concrete/timber deck flush with rails at X in [-3.6, +3.6]
    const crossingDeck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.12, 3.6), createAnimeToonMaterial({ color: 0x677385, gradient: TOON_GRADIENT_3 }));
    crossingDeck.position.set(0, 0.02, 0);
    crossingDeck.receiveShadow = true;
    group.add(crossingDeck);
    // Yellow tactile safety strips at crossing edges
    const tactileMat = createAnimeToonMaterial({ color: 0xf7c934, gradient: TOON_GRADIENT_3 });
    for (const tz of [-1.7, 1.7]) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.02, 0.24), tactileMat);
        strip.position.set(0, 0.085, tz);
        group.add(strip);
    }
    // 3. National Route 134 Coastal Highway (Z in [-13.6, -3.6])
    const r134Tex = createRoute134AsphaltTexture();
    const r134Mat = createAnimeToonMaterial({ map: r134Tex, gradient: TOON_GRADIENT_4 });
    const route134 = new THREE.Mesh(new THREE.PlaneGeometry(340, 10.0), r134Mat);
    route134.rotation.x = -Math.PI * 0.5;
    route134.position.set(0, -0.02, -8.6);
    route134.receiveShadow = true;
    group.add(route134);
    // Connecting junction apron between crossing (Z=-1.8) and Route 134 (Z=-3.6)
    const junctionApron = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 2.2), createAnimeToonMaterial({ color: 0x5c687a, gradient: TOON_GRADIENT_4 }));
    junctionApron.rotation.x = -Math.PI * 0.5;
    junctionApron.position.set(0, -0.015, -2.7);
    junctionApron.receiveShadow = true;
    group.add(junctionApron);
    // White crosswalk stripes on Route 134 T-junction
    const whitePaintMat = createAnimeToonMaterial({ color: 0xf7fbff, gradient: TOON_GRADIENT_3 });
    for (let i = -3; i <= 3; i++) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 2.0), whitePaintMat);
        stripe.rotation.x = -Math.PI * 0.5;
        stripe.position.set(i * 0.95, 0.0, -4.6);
        group.add(stripe);
    }
    // 4. Iconic White Japanese Guardrails along Route 134 (both trackside & seaward)
    function addGuardrailRun(xStart, xEnd, zPos) {
        const len = xEnd - xStart;
        const midX = (xStart + xEnd) * 0.5;
        const railBeam = new THREE.Mesh(new THREE.BoxGeometry(len, 0.24, 0.08), guardrailMat);
        railBeam.position.set(midX, 0.62, zPos);
        railBeam.castShadow = true;
        addInkOutline(railBeam, 0.012);
        group.add(railBeam);
        // Support posts every 2.8m
        for (let x = xStart + 0.4; x <= xEnd - 0.3; x += 2.8) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.78, 8), guardrailMat);
            post.position.set(x, 0.39, zPos);
            post.castShadow = true;
            group.add(post);
        }
    }
    // Trackside guardrails (gap at crossing X in [-4.2, +4.2])
    addGuardrailRun(-110, -4.3, -3.25);
    addGuardrailRun(4.3, 110, -3.25);
    // Seaward Route 134 continuous coastal guardrail
    addGuardrailRun(-115, 115, -13.9);
    // Seaward concrete promenade sidewalk & seawall embankment dropping to beach
    const promenade = new THREE.Mesh(new THREE.BoxGeometry(340, 0.22, 2.5), curbMat);
    promenade.position.set(0, -0.05, -14.9);
    promenade.receiveShadow = true;
    group.add(promenade);
    const seawall = new THREE.Mesh(new THREE.BoxGeometry(340, 5.0, 2.6), concreteMat);
    seawall.position.set(0, -2.55, -17.2);
    seawall.rotation.x = 0.22;
    seawall.receiveShadow = true;
    group.add(seawall);
    // Shonan sandy beach sloping into Sagami Bay (Y = -4.5m sea level)
    const beachGeo = new THREE.PlaneGeometry(420, 22, 24, 6);
    beachGeo.rotateX(-Math.PI * 0.5);
    const bPos = beachGeo.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
        const zLocal = bPos.getZ(i); // -11 (sea) to +11 (seawall)
        const t = (zLocal + 11) / 22; // 0 at sea edge, 1 at seawall
        const y = THREE.MathUtils.lerp(-5.1, -3.4, t);
        bPos.setY(i, y);
    }
    beachGeo.computeVertexNormals();
    const beach = new THREE.Mesh(beachGeo, sandMat);
    beach.position.set(0, 0, -26.5);
    beach.receiveShadow = true;
    group.add(beach);
    // 5. Iconic Sloping Hill Road (Z from +1.8 up to +46.0)
    const hillLength = 44.2;
    const hillWidth = 6.8;
    const hillGeo = new THREE.PlaneGeometry(hillWidth, hillLength, 4, 24);
    hillGeo.rotateX(-Math.PI * 0.5);
    const hPos = hillGeo.attributes.position;
    for (let i = 0; i < hPos.count; i++) {
        const zWorld = 1.8 + (hPos.getZ(i) + hillLength * 0.5);
        hPos.setY(i, getHillY(zWorld));
    }
    hillGeo.computeVertexNormals();
    const hillTex = createHillRoadTexture();
    const hillRoad = new THREE.Mesh(hillGeo, createAnimeToonMaterial({ map: hillTex, gradient: TOON_GRADIENT_4 }));
    hillRoad.position.set(0, 0.01, 1.8 + hillLength * 0.5);
    hillRoad.receiveShadow = true;
    group.add(hillRoad);
    // Sidewalks & Retaining Walls climbing both sides of the hill road
    const wallTex = createRetainingWallTexture(9, 2);
    const wallMat = createAnimeToonMaterial({ map: wallTex, gradient: TOON_GRADIENT_3 });
    for (const side of [-1, 1]) {
        // Sloped sidewalk strip
        const swGeo = new THREE.BoxGeometry(1.45, 0.22, hillLength);
        const swPos = swGeo.attributes.position;
        for (let i = 0; i < swPos.count; i++) {
            const zWorld = 1.8 + (swPos.getZ(i) + hillLength * 0.5);
            swPos.setY(i, swPos.getY(i) + getHillY(zWorld));
        }
        swGeo.computeVertexNormals();
        const sidewalk = new THREE.Mesh(swGeo, curbMat);
        sidewalk.position.set(side * 4.1, 0.08, 1.8 + hillLength * 0.5);
        sidewalk.receiveShadow = true;
        group.add(sidewalk);
        // Concrete block retaining wall climbing alongside the hill
        const rwGeo = new THREE.BoxGeometry(0.45, 2.35, hillLength - 1.5);
        const rwPos = rwGeo.attributes.position;
        for (let i = 0; i < rwPos.count; i++) {
            const zWorld = 3.2 + (rwPos.getZ(i) + (hillLength - 1.5) * 0.5);
            rwPos.setY(i, rwPos.getY(i) + getHillY(zWorld));
        }
        rwGeo.computeVertexNormals();
        const retainingWall = new THREE.Mesh(rwGeo, wallMat);
        retainingWall.position.set(side * 4.95, 1.15, 3.2 + (hillLength - 1.5) * 0.5);
        retainingWall.castShadow = true;
        retainingWall.receiveShadow = true;
        addInkOutline(retainingWall, 0.022);
        group.add(retainingWall);
        // Elevated green hillside terrace behind the retaining wall
        const hillSlopeGeo = new THREE.BoxGeometry(75, 4.0, 56);
        const hsPos = hillSlopeGeo.attributes.position;
        for (let i = 0; i < hsPos.count; i++) {
            const zLocal = hsPos.getZ(i);
            const zWorld = 30.0 + zLocal;
            hsPos.setY(i, hsPos.getY(i) + Math.max(0, getHillY(zWorld)));
        }
        hillSlopeGeo.computeVertexNormals();
        const hillGround = new THREE.Mesh(hillSlopeGeo, grassMat);
        hillGround.position.set(side * 42.5, 0.25, 30.0);
        hillGround.receiveShadow = true;
        group.add(hillGround);
    }
    return group;
}
