// Stage 04 — T04 & T05: Kura Tawhiti Oligocene Karst Limestone Monoliths, Peripheral Tors & Scree (r2)
// Stage 06 QA Route-Back Fixes:
// - Fixed P1 flat-shaded faceting: computes smooth position-welded vertex normals across all triangles
//   (IcosahedronGeometry is non-indexed in Three.js, which caused flat face normals before!).
// - Fixed P1 collider alignment: computes tight walkable-height (0..3.5m) actual radial hull for every monolith
//   and visualizes ALL registered walkable colliders (hero + peripheral) when Collision Proxies are toggled.
// - Fixed P1/P2 perched/floating boulders on slopes: grounds every rock to the MINIMUM terrain height across
//   its 4-point footprint plus deep skirt embedding.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getTerrainHeight, getTrackDistance } from './terrainHeight.mjs';
import { createLimestoneMaterial } from './materials.mjs';
import { fbm3D, ridged3D, mulberry32, clamp, smoothstep } from '../utils/noise.mjs';
/**
 * Computes smooth interpolated vertex normals on a non-indexed BufferGeometry by
 * averaging face normals across vertices sharing identical 3D positions.
 * Eliminates all flat-shaded triangle faceting while preserving clean UVs.
 */
function computeSmoothWeldedNormals(geo) {
    geo.computeVertexNormals(); // First get per-triangle face normals
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const accum = new Map();
    for (let i = 0; i < pos.count; i++) {
        const key = `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
        let entry = accum.get(key);
        if (!entry) {
            entry = [0, 0, 0];
            accum.set(key, entry);
        }
        entry[0] += norm.getX(i);
        entry[1] += norm.getY(i);
        entry[2] += norm.getZ(i);
    }
    for (let i = 0; i < pos.count; i++) {
        const key = `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
        const e = accum.get(key);
        if (!e)
            continue;
        const len = Math.hypot(e[0], e[1], e[2]) || 1;
        norm.setXYZ(i, e[0] / len, e[1] / len, e[2] / len);
    }
    norm.needsUpdate = true;
}
/**
 * Returns the minimum terrain elevation around a rock's footprint so sloped ground never exposes gaps.
 */
function getMinFootprintGroundY(x, z, r) {
    const c = getTerrainHeight(x, z);
    const n = getTerrainHeight(x, z - r);
    const s = getTerrainHeight(x, z + r);
    const e = getTerrainHeight(x + r, z);
    const w = getTerrainHeight(x - r, z);
    return Math.min(c, n, s, e, w);
}
/**
 * Generates a watertight, smooth-shaded Oligocene karst limestone monolith geometry
 * AND returns its measured tight walkable-height bounding radius (y in [0, 3.5m]).
 */
function createKarstMonolithGeometry({ rx = 5.0, ry = 11.0, rz = 4.5, seed = 1, detail = 4, overhang = 0.22, fluting = 0.24, strataAmp = 0.12, tiltX = 0.0, tiltZ = 0.0 }) {
    const geo = new THREE.IcosahedronGeometry(1.0, detail);
    const pos = geo.attributes.position;
    const uvs = new Float32Array(pos.count * 2);
    const sx = seed * 13.7 + 1.1;
    const sy = seed * 7.3 - 2.4;
    const sz = seed * 19.1 + 3.7;
    let walkableMaxR = 0;
    let upperMaxR = 0;
    for (let i = 0; i < pos.count; i++) {
        const nx = pos.getX(i);
        const ny = pos.getY(i);
        const nz = pos.getZ(i);
        const h = clamp((ny + 1.0) * 0.5, 0, 1);
        // 1. Macro blockiness & weathered karst sculpting
        const macro = fbm3D(nx * 1.35 + sx, ny * 1.05 + sy, nz * 1.35 + sz, 3);
        const ridge = ridged3D(nx * 2.0 - sx, ny * 1.4 + sy, nz * 2.0 + sz, 2);
        // 2. Horizontal Oligocene sedimentary bedding ledges
        const strataWave = Math.sin(h * Math.PI * 6.5 + macro * 1.8) * strataAmp;
        // 3. Vertical solution fluting (rillenkarren)
        const angle = Math.atan2(nz, nx);
        const fluteNoise = fbm3D(Math.cos(angle) * 3.4 + sx, h * 1.4 + sy, Math.sin(angle) * 3.4 + sz, 2);
        const fluteDisp = fluteNoise * fluting * smoothstep(0.12, 0.55, h);
        // 4. Karst overhang profile: subtle undercut near lower wall, weathered shoulder above
        const overhangCurve = 1.0 -
            overhang * Math.exp(-Math.pow((h - 0.22) / 0.18, 2)) +
            overhang * 0.52 * Math.exp(-Math.pow((h - 0.60) / 0.24, 2));
        const topCap = 1.0 - 0.20 * smoothstep(0.75, 1.0, h);
        const radialMod = clamp((0.88 + macro * 0.28 + (ridge - 0.5) * 0.18 + strataWave + fluteDisp) * overhangCurve, 0.48, 1.42);
        let x = nx * rx * radialMod;
        let z = nz * rz * radialMod;
        let y = (h * ry * topCap - 2.6) + macro * (ry * 0.06);
        x += y * tiltX;
        z += y * tiltZ;
        pos.setXYZ(i, x, y, z);
        const rXZ = Math.hypot(x, z);
        if (y >= -0.5 && y <= 3.5) {
            walkableMaxR = Math.max(walkableMaxR, rXZ);
        }
        upperMaxR = Math.max(upperMaxR, rXZ);
        // Triplanar-style box UV projection (eliminates cylindrical atan2 pole/seam stretching!)
        const ax = Math.abs(nx);
        const ay = Math.abs(ny);
        const az = Math.abs(nz);
        let uCoord, vCoord;
        if (ay >= ax && ay >= az) {
            uCoord = x / 6.0;
            vCoord = z / 6.0;
        }
        else if (ax >= az) {
            uCoord = z / 6.0;
            vCoord = y / 6.0;
        }
        else {
            uCoord = x / 6.0;
            vCoord = y / 6.0;
        }
        uvs[i * 2] = uCoord;
        uvs[i * 2 + 1] = vCoord;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    computeSmoothWeldedNormals(geo);
    return {
        geo,
        walkableRadius: walkableMaxR > 0 ? walkableMaxR * 0.94 : (rx + rz) * 0.5,
        upperRadius: upperMaxR * 0.92
    };
}
// Choreographed Kura Tawhiti Central Basin Hero Monoliths (14 iconic formations)
export const HERO_MONOLITH_SPECS = [
    { id: 'hero-castle-keep', x: -16.5, z: -118.0, rx: 7.2, ry: 18.5, rz: 6.4, seed: 101, overhang: 0.26, tiltX: 0.03, rotY: 0.4 },
    { id: 'hero-north-citadel', x: -24.0, z: -136.0, rx: 6.5, ry: 16.0, rz: 5.8, seed: 102, overhang: 0.22, tiltZ: -0.04, rotY: 1.2 },
    { id: 'hero-east-sentinel', x: 10.8, z: -116.5, rx: 5.4, ry: 14.2, rz: 5.0, seed: 103, overhang: 0.24, tiltX: -0.04, rotY: -0.6 },
    { id: 'hero-overhang-slab', x: -13.8, z: -102.5, rx: 5.2, ry: 12.6, rz: 4.8, seed: 104, overhang: 0.30, tiltX: 0.05, rotY: 0.2 },
    { id: 'hero-spittle-spire', x: 17.5, z: -96.0, rx: 5.8, ry: 15.0, rz: 5.2, seed: 105, overhang: 0.20, tiltZ: 0.03, rotY: 2.1 },
    { id: 'hero-quantum-block', x: -26.5, z: -90.0, rx: 6.8, ry: 11.5, rz: 5.4, seed: 106, overhang: 0.16, tiltX: -0.02, rotY: 0.9 },
    { id: 'hero-alley-gate-w', x: -10.2, z: -133.5, rx: 4.8, ry: 13.4, rz: 4.6, seed: 107, overhang: 0.24, tiltX: 0.03, rotY: 1.7 },
    { id: 'hero-alley-gate-e', x: 11.5, z: -136.0, rx: 5.2, ry: 12.8, rz: 4.9, seed: 108, overhang: 0.22, tiltX: -0.03, rotY: 2.8 },
    { id: 'hero-dark-side-wall', x: 28.0, z: -126.0, rx: 7.5, ry: 16.8, rz: 6.0, seed: 109, overhang: 0.18, tiltZ: -0.02, rotY: -1.1 },
    { id: 'hero-approach-west', x: -15.5, z: -72.0, rx: 4.9, ry: 9.8, rz: 4.2, seed: 110, overhang: 0.20, tiltX: 0.02, rotY: 0.5 },
    { id: 'hero-approach-east', x: 14.8, z: -76.5, rx: 4.6, ry: 9.2, rz: 4.4, seed: 111, overhang: 0.20, tiltX: -0.03, rotY: 1.9 },
    { id: 'hero-north-crown', x: -16.0, z: -154.0, rx: 6.2, ry: 14.5, rz: 5.5, seed: 112, overhang: 0.22, tiltZ: 0.04, rotY: 0.3 },
    { id: 'hero-east-bastion', x: 23.0, z: -152.0, rx: 5.8, ry: 13.2, rz: 5.2, seed: 113, overhang: 0.18, tiltX: -0.04, rotY: 2.4 },
    { id: 'hero-welcome-tor', x: -11.5, z: -42.0, rx: 3.6, ry: 6.8, rz: 3.2, seed: 114, overhang: 0.20, tiltX: 0.03, rotY: 1.1 }
];
export function buildLimestoneBoulders() {
    const heroGroup = new THREE.Group();
    heroGroup.name = 'T04_hero_limestone_monoliths';
    const peripheralGroup = new THREE.Group();
    peripheralGroup.name = 'T05_peripheral_boulders_and_scree';
    const colliderVisualGroup = new THREE.Group();
    colliderVisualGroup.name = 'Collision_Proxy_Visualizer';
    colliderVisualGroup.visible = false;
    const limestoneMat = createLimestoneMaterial();
    const colliderWireMat = new THREE.MeshBasicMaterial({
        color: 0x00ffaa,
        wireframe: true,
        transparent: true,
        opacity: 0.5
    });
    const colliders = [];
    const heroFootprints = [];
    // 1. Build 14 Hero Monoliths (Smooth-shaded watertight Mesh + tight walkable-envelope Collision Proxy)
    for (const spec of HERO_MONOLITH_SPECS) {
        const { geo, walkableRadius, upperRadius } = createKarstMonolithGeometry({
            rx: spec.rx,
            ry: spec.ry,
            rz: spec.rz,
            seed: spec.seed,
            detail: 4,
            overhang: spec.overhang,
            tiltX: spec.tiltX || 0,
            tiltZ: spec.tiltZ || 0
        });
        const groundY = getMinFootprintGroundY(spec.x, spec.z, Math.max(spec.rx, spec.rz) * 0.75);
        const mesh = new THREE.Mesh(geo, limestoneMat);
        mesh.name = spec.id;
        mesh.position.set(spec.x, groundY, spec.z);
        mesh.rotation.y = spec.rotY;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = {
            taskId: 'T04-hero-limestone-monoliths',
            evidenceRole: 'Inferred',
            layerRole: 'Visual+Occluder',
            heightM: spec.ry
        };
        heroGroup.add(mesh);
        // Tight walkable-height collision proxy (measured from actual displaced geometry!)
        colliders.push({
            id: `col_${spec.id}`,
            type: 'cylinder',
            x: spec.x,
            z: spec.z,
            radius: walkableRadius,
            baseY: groundY - 2,
            height: spec.ry
        });
        heroFootprints.push({ x: spec.x, z: spec.z, radius: Math.max(spec.rx, spec.rz) * 1.15 });
        // Tapered frustum visualizer matching lower walkable radius & upper overhang shoulder
        const colGeo = new THREE.CylinderGeometry(upperRadius * 0.85, walkableRadius, spec.ry * 0.78, 18, 1, true);
        const colMesh = new THREE.Mesh(colGeo, colliderWireMat);
        colMesh.position.set(spec.x, groundY + spec.ry * 0.36, spec.z);
        colliderVisualGroup.add(colMesh);
    }
    // 2. Build 64 Peripheral Mid-Field Karst Tors (smooth-shaded, deeply grounded on slopes)
    const rng = mulberry32(20261127);
    const periphVariants = [
        createKarstMonolithGeometry({ rx: 3.4, ry: 6.5, rz: 3.0, seed: 201, detail: 3, overhang: 0.18 }),
        createKarstMonolithGeometry({ rx: 4.2, ry: 8.0, rz: 3.2, seed: 202, detail: 3, overhang: 0.16 })
    ];
    const periphTransforms = [[], []];
    let attempts = 0;
    while (periphTransforms[0].length + periphTransforms[1].length < 64 && attempts < 1400) {
        attempts++;
        const x = (rng() - 0.5) * 210;
        const z = -26 - rng() * 175;
        // Exclude DOC gravel track corridor (>= 8.5m clearance)
        if (getTrackDistance(x, z) < 8.5)
            continue;
        // Exclude steep upper crest edges where small rocks look perched
        if (Math.abs(x) > 82)
            continue;
        // Exclude the central Blender-sculpted Castle Hill citadel ridge (38 Blender rocks occupy this zone!)
        if (z < -55 && z > -162 && Math.abs(x) < 58.0)
            continue;
        // Exclude overlap with hero monoliths
        let tooClose = false;
        for (const hf of heroFootprints) {
            if (Math.hypot(x - hf.x, z - hf.z) < hf.radius + 7.5) {
                tooClose = true;
                break;
            }
        }
        if (tooClose)
            continue;
        // Keep central walkable alley clear
        if (z < -95 && z > -145 && Math.abs(x) < 10.5)
            continue;
        const variant = rng() < 0.55 ? 0 : 1;
        const scaleXZ = 0.68 + rng() * 0.95;
        const scaleY = 0.60 + rng() * 1.05;
        const footprintR = (variant === 0 ? 3.4 : 4.2) * scaleXZ;
        // Ground deeply to the lowest corner of the footprint so zero boulders ever float!
        const groundY = getMinFootprintGroundY(x, z, footprintR * 0.8) - 0.45;
        const rotY = rng() * Math.PI * 2;
        const mat4 = new THREE.Matrix4();
        mat4.compose(new THREE.Vector3(x, groundY, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rng() - 0.5) * 0.08, rotY, (rng() - 0.5) * 0.08)), new THREE.Vector3(scaleXZ, scaleY, scaleXZ * (0.82 + rng() * 0.36)));
        periphTransforms[variant].push(mat4);
        // Register collision + visualizer for every peripheral boulder in walkable basin
        if (Math.abs(x) < 66 && z > -175) {
            const pVariant = periphVariants[variant];
            if (!pVariant)
                continue;
            const colR = pVariant.walkableRadius * scaleXZ;
            colliders.push({
                id: `col_periph_${periphTransforms[0].length + periphTransforms[1].length}`,
                type: 'cylinder',
                x,
                z,
                radius: colR,
                baseY: groundY - 2,
                height: 7.0 * scaleY
            });
            const pColGeo = new THREE.CylinderGeometry(colR * 0.85, colR, 5.2 * scaleY, 12, 1, true);
            const pColMesh = new THREE.Mesh(pColGeo, colliderWireMat);
            pColMesh.position.set(x, groundY + 2.6 * scaleY, z);
            colliderVisualGroup.add(pColMesh);
        }
    }
    periphVariants.forEach((v, idx) => {
        const list = periphTransforms[idx];
        const inst = new THREE.InstancedMesh(v.geo, limestoneMat, list.length);
        inst.name = `T05_peripheral_tors_v${idx}`;
        inst.castShadow = true;
        inst.receiveShadow = true;
        list.forEach((m, i) => inst.setMatrixAt(i, m));
        inst.instanceMatrix.needsUpdate = true;
        inst.userData = { taskId: 'T05-peripheral-boulders-and-scree', evidenceRole: 'Designed' };
        peripheralGroup.add(inst);
    });
    // 3. Build 320 Ground-Hugging Limestone Scree / Talus Stones (deeply embedded -0.15m)
    const screeVariant = createKarstMonolithGeometry({
        rx: 0.72,
        ry: 0.65,
        rz: 0.58,
        seed: 303,
        detail: 2,
        overhang: 0.04,
        fluting: 0.10
    });
    const screeMatrices = [];
    for (let i = 0; i < 320; i++) {
        let sx, sz;
        const host = i < 210 ? HERO_MONOLITH_SPECS[i % HERO_MONOLITH_SPECS.length] : undefined;
        if (host) {
            const ang = rng() * Math.PI * 2;
            const dist = Math.max(host.rx, host.rz) * (0.85 + rng() * 0.90);
            sx = host.x + Math.cos(ang) * dist;
            sz = host.z + Math.sin(ang) * dist;
        }
        else {
            sx = (rng() - 0.5) * 120;
            sz = -14 - rng() * 165;
        }
        if (getTrackDistance(sx, sz) < 2.4)
            continue;
        const sc = 0.45 + rng() * 1.35;
        // Deeply embedded into soil so scree stones sit naturally in turf (zero floating!)
        const sy = getMinFootprintGroundY(sx, sz, 0.5 * sc) - 0.15;
        const mat4 = new THREE.Matrix4();
        mat4.compose(new THREE.Vector3(sx, sy, sz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rng() * 0.3, rng() * Math.PI * 2, rng() * 0.3)), new THREE.Vector3(sc, sc * (0.45 + rng() * 0.40), sc * (0.72 + rng() * 0.45)));
        screeMatrices.push(mat4);
    }
    const screeInst = new THREE.InstancedMesh(screeVariant.geo, limestoneMat, screeMatrices.length);
    screeInst.name = 'T05_scree_talus_stones';
    screeInst.castShadow = true;
    screeInst.receiveShadow = true;
    screeMatrices.forEach((m, i) => screeInst.setMatrixAt(i, m));
    screeInst.instanceMatrix.needsUpdate = true;
    peripheralGroup.add(screeInst);
    return {
        heroGroup,
        peripheralGroup,
        colliderVisualGroup,
        colliders,
        heroFootprints,
        limestoneMat
    };
}
/**
 * Loads the Blender 5.2.5 LTS Cycles-baked Hero Limestone Monoliths (.glb)
 * and swaps them seamlessly into heroGroup while preserving exact collision proxies.
 * Falls back cleanly to procedural monoliths if the GLB cannot be fetched.
 */
export async function loadBlenderHeroMonoliths(heroGroup, url = './assets/kura_tawhiti_hero_monoliths.glb') {
    const loader = new GLTFLoader();
    // Real scanned photogrammetry rock material (rock_wall_10 CC0) with Blender vertex Crevice AO enabled!
    const scannedRockMatAO = createLimestoneMaterial(true);
    try {
        const gltf = await loader.loadAsync(url);
        const loadedMeshes = [];
        gltf.scene.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
                // Apply real scanned photogrammetry rock PBR + preserve Blender's baked vertex Crevice/Ground AO!
                obj.material = scannedRockMatAO;
                obj.userData = {
                    taskId: 'T04-hero-limestone-monoliths',
                    source: 'blender-5.2-multislab-ao + polyhaven-rock-scan',
                    evidenceRole: 'Inferred',
                    layerRole: 'Visual+Occluder'
                };
                loadedMeshes.push(obj);
            }
        });
        if (loadedMeshes.length > 0) {
            // Clear procedural fallback hero meshes and mount the Blender GLB scene root
            while (heroGroup.children.length > 0) {
                const first = heroGroup.children[0];
                if (!first)
                    break;
                heroGroup.remove(first);
            }
            heroGroup.add(gltf.scene);
            return { loaded: true, meshCount: loadedMeshes.length, source: 'Blender GLB' };
        }
        return { loaded: false, meshCount: heroGroup.children.length, source: 'Procedural Fallback' };
    }
    catch (err) {
        console.warn('[Stage 04 Fallback] Could not load Blender GLB, keeping procedural monoliths:', err);
        return { loaded: false, meshCount: heroGroup.children.length, source: 'Procedural Fallback' };
    }
}
/**
 * Loads the Blender-modeled NZ Wooden Post-and-Wire Paddock Fence (.glb)
 * matching Castle_Hill_rock_formations.jpg.
 */
export async function loadBlenderPaddockProps(scene, url = './assets/kura_tawhiti_paddock_props.glb') {
    const loader = new GLTFLoader();
    try {
        const gltf = await loader.loadAsync(url);
        gltf.scene.name = 'Blender_NZ_Paddock_Fence';
        gltf.scene.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
            }
        });
        scene.add(gltf.scene);
        return true;
    }
    catch (err) {
        console.warn('[Stage 04] Paddock props GLB skipped:', err);
        return false;
    }
}
