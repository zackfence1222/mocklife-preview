// Stage 04 — T01: Continuous Metric Karst Basin Terrain Mesh
// Uses shared getTerrainHeight(x,z) so Visual and Collision align within ±0.01m.
import * as THREE from 'three/webgpu';
import { getTerrainHeight, getTerrainNormal, getTrackDistance, TRACK_WIDTH_M } from './terrainHeight.mjs';
import { createTerrainMaterial } from './materials.mjs';
import { fbm2D, smoothstep, clamp } from '../utils/noise.mjs';
export function buildTerrain(heroBoulders = []) {
    const size = 460;
    const segments = 200; // 2.3m grid spacing, smooth karst undulations
    const geom = new THREE.PlaneGeometry(size, size, segments, segments);
    geom.rotateX(-Math.PI / 2);
    // Shift center north so we cover z in [+130, -330] (centered around the basin at z=-100)
    const centerZ = -100;
    const pos = geom.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    // Photo-calibrated Canterbury High-Country palette (from Castle_Hill_rock_formations.jpg & Castle_Hill_New_Zealand.jpg)
    const colTussockGold = new THREE.Color('#8e6e35');
    const colOliveGrass = new THREE.Color('#5a682c');
    const colDryEarth = new THREE.Color('#9c844c');
    const colLimestoneScree = new THREE.Color('#9a968c');
    const colTrackEdge = new THREE.Color('#c8bea6');
    const tmpColor = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i) + centerZ;
        const y = getTerrainHeight(x, z);
        pos.setXYZ(i, x, y, z);
        const n = getTerrainNormal(x, z);
        const slope = 1.0 - n.y; // 0 = flat, higher = steeper
        // World-space macro variation (zero tiling seams)
        const patch = fbm2D(x * 0.032 + 1.9, z * 0.032 - 3.4, 3) * 0.5 + 0.5;
        const finePatch = fbm2D(x * 0.11 - 4.1, z * 0.11 + 2.2, 2) * 0.5 + 0.5;
        // Base meadow blend: golden tussock + olive high-country grass
        tmpColor.copy(colOliveGrass).lerp(colTussockGold, clamp(patch * 1.15, 0, 1));
        tmpColor.lerp(colDryEarth, smoothstep(0.55, 0.9, finePatch) * 0.35);
        // Steep slopes expose pale limestone scree & dry Canterbury earth
        const screeSlope = smoothstep(0.08, 0.28, slope);
        tmpColor.lerp(colLimestoneScree, screeSlope * 0.65);
        // Scree aprons around hero limestone boulders
        let nearRock = 0;
        for (let b = 0; b < heroBoulders.length; b++) {
            const hb = heroBoulders[b];
            if (!hb)
                continue;
            const d = Math.hypot(x - hb.x, z - hb.z) - hb.radius;
            if (d < 5.5) {
                nearRock = Math.max(nearRock, 1.0 - smoothstep(-0.5, 5.5, d));
            }
        }
        tmpColor.lerp(colLimestoneScree, nearRock * 0.72);
        // Subtle dusty limestone edge feathering alongside the DOC gravel track
        const tDist = getTrackDistance(x, z);
        const trackShoulder = 1.0 - smoothstep(TRACK_WIDTH_M * 0.5, TRACK_WIDTH_M * 1.9, tDist);
        tmpColor.lerp(colTrackEdge, trackShoulder * 0.68);
        colors[i * 3] = tmpColor.r;
        colors[i * 3 + 1] = tmpColor.g;
        colors[i * 3 + 2] = tmpColor.b;
    }
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.computeVertexNormals();
    const material = createTerrainMaterial();
    const mesh = new THREE.Mesh(geom, material);
    mesh.name = 'T01_basin_terrain';
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.userData = {
        taskId: 'T01-terrain-heightfield',
        evidenceRole: 'Inferred',
        layerRole: 'Visual+Occluder'
    };
    return mesh;
}
