import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, createAnimePondWaterMaterial, createAnimeRainSkyMaterial, addInkOutline, TOON_GRADIENT_3, TOON_GRADIENT_4, } from '../shaders/animeShaders.mjs';
import { createMossyStoneTexture, createGravelPathTexture, } from '../utils/animeTextures.mjs';
/**
 * Computes terrain ground elevation Y at world (x, z).
 * Pond basin sits centered around (0, -0.8) with water surface at y = 0.0.
 * South bank rises gently to y = 0.34 around the wooden pavilion (z = 6.8).
 */
export function getTerrainY(x, z) {
    // Elliptical pond depression
    const px = x / 9.2;
    const pz = (z + 1.2) / 6.6;
    const r2 = px * px + pz * pz;
    if (r2 < 0.72) {
        // Submerged pond floor
        return -1.15 + r2 * 0.65;
    }
    if (r2 < 1.18) {
        // Smooth mossy shoreline bank
        const t = (r2 - 0.72) / (1.18 - 0.72);
        const smooth = t * t * (3 - 2 * t);
        return -0.68 + smooth * 1.04;
    }
    // Gentle rolling Shinjuku Gyoen lawn & mossy mounds around pond
    let y = 0.36;
    // Keep pavilion pad flat around (0, 6.8)
    const dp = Math.hypot(x, z - 6.8);
    const padFlat = Math.max(0, Math.min(1, (dp - 3.6) / 4.0));
    y += padFlat * (Math.sin(x * 0.16) * 0.32 + Math.cos(z * 0.14) * 0.28 + 0.18);
    // Rise softly into wooded perimeter hills
    const edgeR = Math.hypot(x, z);
    if (edgeR > 16) {
        y += Math.min(3.5, (edgeR - 16) * 0.16);
    }
    return y;
}
/**
 * Builds the Shinjuku Gyoen Japanese Garden terrain, emerald pond with interactive
 * ripple shader, mossy shore boulders, stepping stones, swimming Nishikigoi koi,
 * and dynamic rain-to-sunbreak anime sky dome.
 */
export function buildTerrainAndPond() {
    const root = new THREE.Group();
    root.name = 'terrain_and_pond';
    // 1. Dynamic Anime Sky Dome
    const skyMat = createAnimeRainSkyMaterial();
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(210, 32, 24), skyMat);
    skyDome.name = 'anime_rain_sky_dome';
    root.add(skyDome);
    // 2. Sculpted Garden Ground & Submerged Pond Basin
    const terrainGeo = new THREE.PlaneGeometry(76, 76, 96, 96);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const cPondBed = new THREE.Color('#193830');
    const cMoss = new THREE.Color('#2d7a42');
    const cLushGrass = new THREE.Color('#3ca34c');
    const cBrightLawn = new THREE.Color('#5ec258');
    const tmpColor = new THREE.Color();
    for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i);
        const z = posAttr.getZ(i);
        const y = getTerrainY(x, z);
        posAttr.setY(i, y);
        if (y < -0.1) {
            tmpColor.copy(cPondBed);
        }
        else if (y < 0.34) {
            tmpColor.copy(cMoss).lerp(cLushGrass, (y + 0.1) / 0.44);
        }
        else {
            const n = 0.5 + 0.5 * Math.sin(x * 0.35 + z * 0.25);
            tmpColor.copy(cLushGrass).lerp(cBrightLawn, n * 0.65);
        }
        colors[i * 3 + 0] = tmpColor.r;
        colors[i * 3 + 1] = tmpColor.g;
        colors[i * 3 + 2] = tmpColor.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();
    const terrainMat = new THREE.MeshToonMaterial({
        vertexColors: true,
        gradientMap: TOON_GRADIENT_4,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    terrainMesh.name = 'garden_terrain';
    root.add(terrainMesh);
    // 3. Wet Raked Gravel Garden Path behind/around Pavilion
    const gravelTex = createGravelPathTexture();
    const pathMat = createAnimeToonMaterial({
        map: gravelTex,
        color: 0xdce4df,
        gradient: TOON_GRADIENT_3,
    });
    const pathGeo = new THREE.RingGeometry(4.2, 6.2, 32, 1, Math.PI * 0.08, Math.PI * 0.84);
    pathGeo.rotateX(-Math.PI / 2);
    const pathMesh = new THREE.Mesh(pathGeo, pathMat);
    pathMesh.position.set(0, 0.37, 7.6);
    pathMesh.receiveShadow = true;
    root.add(pathMesh);
    // 4. Interactive Emerald Pond Water Surface (y = 0.0)
    const waterMat = createAnimePondWaterMaterial();
    const waterGeo = new THREE.PlaneGeometry(24, 18, 1, 1);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.set(0, 0.0, -1.2);
    waterMesh.name = 'interactive_pond_water';
    root.add(waterMesh);
    // 5. Mossy Shore Boulders & Stepping Stones
    const stoneTex = createMossyStoneTexture();
    const stoneMat = createAnimeToonMaterial({
        map: stoneTex,
        color: 0xd0dcd6,
        gradient: TOON_GRADIENT_3,
    });
    const boulderGeo = new THREE.DodecahedronGeometry(1.0, 1);
    const shoreRocks = [
        [-4.2, 0.06, 4.4, 0.95, 0.55, 0.8],
        [-6.6, 0.08, 2.8, 1.25, 0.72, 1.05],
        [-8.4, 0.12, 0.2, 1.4, 0.85, 1.15],
        [-8.1, 0.06, -3.2, 1.15, 0.65, 0.95],
        [-5.8, 0.08, -6.2, 1.35, 0.75, 1.1],
        [4.4, 0.06, 4.3, 1.05, 0.58, 0.85],
        [7.2, 0.10, 2.4, 1.35, 0.78, 1.15],
        [8.8, 0.12, -0.8, 1.45, 0.88, 1.2],
        [7.8, 0.08, -4.4, 1.2, 0.68, 1.0],
        [5.4, 0.08, -6.6, 1.3, 0.74, 1.05],
        // Mossy stone islet for Yukimi-doro lantern
        [5.6, 0.02, -2.4, 1.85, 0.42, 1.55],
        [4.6, -0.04, -1.8, 0.82, 0.35, 0.75],
    ];
    shoreRocks.forEach(([x, y, z, sx, sy, sz], idx) => {
        const rock = new THREE.Mesh(boulderGeo, stoneMat);
        rock.position.set(x, y, z);
        rock.scale.set(sx, sy, sz);
        rock.rotation.set(idx * 0.4, idx * 1.1, idx * 0.25);
        rock.castShadow = true;
        rock.receiveShadow = true;
        addInkOutline(rock, 0.024, 0x1a2c26);
        root.add(rock);
    });
    // Wet stepping stones leading to pavilion entrance
    const stepPositions = [
        [-3.1, 0.37, 8.6],
        [-3.8, 0.37, 9.6],
        [-4.3, 0.37, 10.7],
        [3.1, 0.37, 8.7],
        [3.9, 0.37, 9.7],
        [0.0, 0.26, 4.35],
        [0.95, 0.22, 4.25],
        [-0.95, 0.22, 4.25],
    ];
    const stepGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.14, 9);
    stepPositions.forEach(([x, y, z], i) => {
        const st = new THREE.Mesh(stepGeo, stoneMat);
        st.position.set(x, y, z);
        st.scale.set(1.0 + (i % 2) * 0.18, 1, 0.85);
        st.rotation.y = i * 0.9;
        st.receiveShadow = true;
        addInkOutline(st, 0.015, 0x1a2c26);
        root.add(st);
    });
    // 6. Floating Lily Pads & Lotus Buds on Pond
    const lilyMat = createAnimeToonMaterial({
        color: 0x3fa852,
        gradient: TOON_GRADIENT_3,
        side: THREE.DoubleSide,
    });
    const lotusMat = createAnimeToonMaterial({
        color: 0xffc6d9,
        gradient: TOON_GRADIENT_3,
    });
    const padGeo = new THREE.CircleGeometry(0.32, 16, 0.2, Math.PI * 1.85);
    padGeo.rotateX(-Math.PI / 2);
    const lilyClusters = [
        [-5.6, 1.4], [-5.0, 1.9], [-6.1, 0.8],
        [5.2, 1.6], [5.8, 1.1], [4.7, 2.2],
        [-3.6, -4.4], [-4.2, -3.9], [3.4, -4.2], [4.1, -3.7],
    ];
    lilyClusters.forEach(([x, z], i) => {
        const pad = new THREE.Mesh(padGeo, lilyMat);
        pad.position.set(x, 0.018, z);
        pad.scale.setScalar(0.75 + (i % 3) * 0.26);
        pad.rotation.y = i * 1.4;
        root.add(pad);
        if (i % 3 === 0) {
            const bud = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.15, 6), lotusMat);
            bud.position.set(x, 0.09, z);
            root.add(bud);
        }
    });
    // 7. Swimming Nishikigoi (红白 / 金黄锦鲤 with pectoral fins & calico pattern)
    const koiList = [];
    const koiColors = [0xff6b35, 0xfff4e6, 0xf2a93b, 0xff4c3b, 0xf7e3af];
    const koiSpotColors = [0xffffff, 0xe84838, 0xfff0c2, 0xffffff, 0xe67c32];
    for (let i = 0; i < 5; i++) {
        const koiGroup = new THREE.Group();
        const kMat = createAnimeToonMaterial({
            color: koiColors[i] ?? 0xff6b35,
            gradient: TOON_GRADIENT_3,
        });
        const spotMat = createAnimeToonMaterial({
            color: koiSpotColors[i] ?? 0xffffff,
            gradient: TOON_GRADIENT_3,
        });
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), kMat);
        body.scale.set(0.72, 0.56, 2.35);
        koiGroup.add(body);
        const dorsalSpot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), spotMat);
        dorsalSpot.scale.set(0.75, 0.45, 1.3);
        dorsalSpot.position.set(0, 0.032, 0.03);
        koiGroup.add(dorsalSpot);
        // Delicate pectoral fins
        for (const sx of [-1, 1]) {
            const fin = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.07), spotMat);
            fin.rotation.x = -Math.PI / 2;
            fin.rotation.z = sx * 0.45;
            fin.position.set(sx * 0.09, -0.01, 0.06);
            koiGroup.add(fin);
        }
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.23, 4), spotMat);
        tail.rotation.x = Math.PI / 2;
        tail.position.z = -0.26;
        koiGroup.add(tail);
        const radiusX = 2.4 + i * 0.85;
        const radiusZ = 1.6 + i * 0.62;
        const speed = (i % 2 === 0 ? 1 : -1) * (0.14 + i * 0.025);
        const phase = i * 1.35;
        koiGroup.position.set(Math.cos(phase) * radiusX, -0.22 - (i % 2) * 0.08, -1.0 + Math.sin(phase) * radiusZ);
        root.add(koiGroup);
        koiList.push({ group: koiGroup, tail, radiusX, radiusZ, speed, phase });
    }
    return {
        root,
        skyMat,
        waterMat,
        waterMesh,
        update(time) {
            skyMat.uniforms.uTime.value = time;
            waterMat.uniforms.uTime.value = time;
            for (const k of koiList) {
                const a = time * k.speed + k.phase;
                const nx = Math.cos(a) * k.radiusX;
                const nz = -1.0 + Math.sin(a) * k.radiusZ;
                const dx = -Math.sin(a) * k.radiusX * k.speed;
                const dz = Math.cos(a) * k.radiusZ * k.speed;
                k.group.position.x = nx;
                k.group.position.z = nz;
                k.group.rotation.y = Math.atan2(dx, dz);
                k.tail.rotation.y = Math.sin(time * 7.5 + k.phase) * 0.38;
            }
        },
    };
}
