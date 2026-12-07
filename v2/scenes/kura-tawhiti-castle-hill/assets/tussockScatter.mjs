// Stage 04 (v4 Photoreal) — Complete 3-Layer Canterbury Highland Vegetation:
//   Layer A: 6,500 Chionochloa golden-amber Snow Tussock clumps (multi-blade arching tufts)
//   Layer B: 4,200 Low foreground pasture grass & Canterbury white/yellow wildflowers (Castle_Hill_rock_formations.jpg)
//   Layer C: 240 Branching woody Matagouri / Coprosma scrub bushes at boulder bases (Castle_Hill_New_Zealand.jpg)
import * as THREE from 'three/webgpu';
import { getTerrainHeight, getTerrainNormal, getTrackDistance, TRACK_WIDTH_M } from './terrainHeight.mjs';
import { mulberry32, clamp } from '../utils/noise.mjs';
function createTussockClumpGeometry() {
    const blades = 14;
    const segsPerBlade = 3;
    const positions = [];
    const normals = [];
    const colors = [];
    const indices = [];
    // Rich Canterbury golden-ochre to olive-brown tussock palette (Castle_Hill_New_Zealand.jpg)
    const colBase = new THREE.Color('#3b3c1e');
    const colMid = new THREE.Color('#8e6f30');
    const colTip = new THREE.Color('#d4b468');
    const tmpCol = new THREE.Color();
    const rng = mulberry32(8842);
    let vOffset = 0;
    for (let b = 0; b < blades; b++) {
        const angle = (b / blades) * Math.PI * 2 + (rng() - 0.5) * 0.38;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const perpX = -sinA;
        const perpZ = cosA;
        const bladeHeight = 0.45 + rng() * 0.42;
        const archReach = 0.25 + rng() * 0.28;
        const baseWidth = 0.052 + rng() * 0.025;
        const baseRadius = 0.03 + rng() * 0.06;
        for (let s = 0; s <= segsPerBlade; s++) {
            const t = s / segsPerBlade;
            const r = baseRadius + archReach * Math.pow(t, 1.35);
            const y = bladeHeight * (t * 1.45 - t * t * 0.58) - 0.05;
            const halfW = baseWidth * (1.0 - t * 0.88);
            const cx = cosA * r;
            const cz = sinA * r;
            positions.push(cx - perpX * halfW, y, cz - perpZ * halfW);
            positions.push(cx + perpX * halfW, y, cz + perpZ * halfW);
            const nx = cosA * 0.35;
            const ny = 0.88;
            const nz = sinA * 0.35;
            normals.push(nx, ny, nz, nx, ny, nz);
            if (t < 0.45) {
                tmpCol.copy(colBase).lerp(colMid, t / 0.45);
            }
            else {
                tmpCol.copy(colMid).lerp(colTip, (t - 0.45) / 0.55);
            }
            colors.push(tmpCol.r, tmpCol.g, tmpCol.b, tmpCol.r, tmpCol.g, tmpCol.b);
        }
        for (let s = 0; s < segsPerBlade; s++) {
            const i0 = vOffset + s * 2;
            const i1 = i0 + 1;
            const i2 = i0 + 2;
            const i3 = i0 + 3;
            indices.push(i0, i1, i2);
            indices.push(i1, i3, i2);
        }
        vOffset += (segsPerBlade + 1) * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
}
/**
 * Low foreground pasture grass tuft with tiny white/yellow Canterbury daisies (Castle_Hill_rock_formations.jpg)
 */
function createWildflowerTurfGeometry() {
    const positions = [];
    const normals = [];
    const colors = [];
    const indices = [];
    const rng = mulberry32(9911);
    let vOff = 0;
    const colGrassBase = new THREE.Color('#3e4e20');
    const colGrassTip = new THREE.Color('#778439');
    const colDaisy = new THREE.Color('#f4f2e8');
    // 7 short grass blades
    for (let b = 0; b < 7; b++) {
        const a = (b / 7) * Math.PI * 2 + rng() * 0.4;
        const ca = Math.cos(a), sa = Math.sin(a);
        const px = -sa, pz = ca;
        const h = 0.16 + rng() * 0.15;
        const reach = 0.08 + rng() * 0.09;
        const w = 0.03;
        positions.push(ca * 0.02 - px * w, -0.04, sa * 0.02 - pz * w, ca * 0.02 + px * w, -0.04, sa * 0.02 + pz * w, ca * reach, h, sa * reach);
        normals.push(0, 1, 0, 0, 1, 0, ca * 0.3, 0.9, sa * 0.3);
        colors.push(colGrassBase.r, colGrassBase.g, colGrassBase.b, colGrassBase.r, colGrassBase.g, colGrassBase.b, colGrassTip.r, colGrassTip.g, colGrassTip.b);
        indices.push(vOff, vOff + 1, vOff + 2);
        vOff += 3;
    }
    // 2 tiny Canterbury white wildflower blossoms on slender stalks
    for (let f = 0; f < 2; f++) {
        const ox = (rng() - 0.5) * 0.22;
        const oz = (rng() - 0.5) * 0.22;
        const fy = 0.20 + rng() * 0.12;
        const r = 0.028;
        positions.push(ox - r, fy, oz - r, ox + r, fy, oz - r, ox + r, fy, oz + r, ox - r, fy, oz + r);
        normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
        for (let k = 0; k < 4; k++)
            colors.push(colDaisy.r, colDaisy.g, colDaisy.b);
        indices.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
        vOff += 4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
}
/**
 * Branching Woody Matagouri / Coprosma Scrub Bush Geometry (real gnarled stems + tiny dark-olive leaf cards!)
 * Matches the dark branching bushes nestled at the boulder bases in Castle_Hill_New_Zealand.jpg.
 */
function createMatagouriScrubGeometry() {
    const positions = [];
    const normals = [];
    const colors = [];
    const indices = [];
    const rng = mulberry32(432301);
    let vOff = 0;
    const colBark = new THREE.Color('#3b2f24');
    const colLeafDark = new THREE.Color('#273318');
    const colLeafLit = new THREE.Color('#4a5b26');
    const tmp = new THREE.Color();
    // 9 radiating gnarled woody branches with clustered leaf-cards along each branch
    for (let b = 0; b < 9; b++) {
        const yaw = (b / 9) * Math.PI * 2 + (rng() - 0.5) * 0.4;
        const tilt = 0.35 + rng() * 0.65;
        const len = 0.65 + rng() * 0.65;
        const dx = Math.cos(yaw) * Math.sin(tilt);
        const dy = Math.cos(tilt);
        const dz = Math.sin(yaw) * Math.sin(tilt);
        const px = -Math.sin(yaw);
        const pz = Math.cos(yaw);
        // Tapered woody stem triangle
        const w0 = 0.032;
        positions.push(-px * w0, -0.08, -pz * w0, px * w0, -0.08, pz * w0, dx * len, dy * len, dz * len);
        normals.push(0, 1, 0, 0, 1, 0, dx, dy, dz);
        for (let k = 0; k < 3; k++)
            colors.push(colBark.r, colBark.g, colBark.b);
        indices.push(vOff, vOff + 1, vOff + 2);
        vOff += 3;
        // 7 irregular crossed foliage leaflets clustered along upper 65% of branch
        for (let l = 0; l < 7; l++) {
            const t = 0.35 + (l / 6) * 0.68;
            const cx = dx * len * t + (rng() - 0.5) * 0.24;
            const cy = dy * len * t + (rng() - 0.5) * 0.18;
            const cz = dz * len * t + (rng() - 0.5) * 0.24;
            const sz = 0.14 + rng() * 0.14;
            const a = rng() * Math.PI * 2;
            const ux = Math.cos(a) * sz, uz = Math.sin(a) * sz;
            const vx = -Math.sin(a) * sz * 0.6, vy = sz * 0.85, vz = Math.cos(a) * sz * 0.6;
            positions.push(cx - ux, cy - vy * 0.35, cz - uz, cx + ux, cy - vy * 0.35, cz + uz, cx + vx, cy + vy, cz + vz);
            normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
            tmp.copy(colLeafDark).lerp(colLeafLit, rng());
            for (let k = 0; k < 3; k++)
                colors.push(tmp.r, tmp.g, tmp.b);
            indices.push(vOff, vOff + 1, vOff + 2);
            vOff += 3;
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
}
export function buildTussockScatter(heroFootprints = [], maxCount = 6500) {
    const group = new THREE.Group();
    group.name = 'T06_canterbury_flora_group';
    const rng = mulberry32(432334);
    const foliageMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.9,
        metalness: 0.0,
        side: THREE.DoubleSide
    });
    // --- Layer A: 6,500 Chionochloa Golden-Amber Tussock Clumps ---
    const tussockGeo = createTussockClumpGeometry();
    const tMatrices = [];
    const tColors = [];
    const tint = new THREE.Color();
    let attempts = 0;
    while (tMatrices.length < maxCount && attempts < maxCount * 5) {
        attempts++;
        const isNear = rng() < 0.78;
        const x = isNear ? (rng() - 0.5) * 105 : (rng() - 0.5) * 215;
        const z = isNear ? 12 - rng() * 182 : 25 - rng() * 230;
        if (getTrackDistance(x, z) < TRACK_WIDTH_M * 0.68)
            continue;
        const normal = getTerrainNormal(x, z);
        if (normal.y < 0.88)
            continue;
        let insideRock = false;
        for (let b = 0; b < heroFootprints.length; b++) {
            const hf = heroFootprints[b];
            if (!hf)
                continue;
            if (Math.hypot(x - hf.x, z - hf.z) < hf.radius * 0.92) {
                insideRock = true;
                break;
            }
        }
        if (insideRock)
            continue;
        const y = getTerrainHeight(x, z) - 0.12;
        const sXZ = 0.72 + rng() * 0.92;
        const sY = 0.70 + rng() * 0.95;
        const m = new THREE.Matrix4();
        m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rng() * Math.PI * 2, 0)), new THREE.Vector3(sXZ, sY, sXZ));
        tMatrices.push(m);
        const warm = (rng() - 0.45) * 0.08;
        const lit = 0.82 + rng() * 0.34;
        tint.setRGB(clamp(lit + warm, 0.65, 1.2), clamp(lit, 0.65, 1.15), clamp(lit - warm, 0.58, 1.08));
        tColors.push(tint.clone());
    }
    const tussockInst = new THREE.InstancedMesh(tussockGeo, foliageMat, tMatrices.length);
    tussockInst.name = 'T06_chionochloa_tussock_scatter';
    tussockInst.receiveShadow = true;
    for (let i = 0; i < tMatrices.length; i++) {
        const mat4 = tMatrices[i];
        const col = tColors[i];
        if (mat4)
            tussockInst.setMatrixAt(i, mat4);
        if (col)
            tussockInst.setColorAt(i, col);
    }
    tussockInst.instanceMatrix.needsUpdate = true;
    if (tussockInst.instanceColor)
        tussockInst.instanceColor.needsUpdate = true;
    tussockInst.userData.fullCount = tMatrices.length;
    group.add(tussockInst);
    // --- Layer B: 4,200 Low Foreground Pasture Grass & Canterbury Wildflowers ---
    const flowerGeo = createWildflowerTurfGeometry();
    const fMatrices = [];
    const fMax = 4200;
    attempts = 0;
    while (fMatrices.length < fMax && attempts < fMax * 4) {
        attempts++;
        // Concentrated along approach paddock & track shoulders
        const x = (rng() - 0.5) * 70;
        const z = 10 - rng() * 155;
        if (getTrackDistance(x, z) < TRACK_WIDTH_M * 0.58)
            continue;
        if (getTerrainNormal(x, z).y < 0.89)
            continue;
        const y = getTerrainHeight(x, z) - 0.05;
        const sc = 0.8 + rng() * 0.9;
        const m = new THREE.Matrix4();
        m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rng() * Math.PI * 2, 0)), new THREE.Vector3(sc, sc, sc));
        fMatrices.push(m);
    }
    const flowerInst = new THREE.InstancedMesh(flowerGeo, foliageMat, fMatrices.length);
    flowerInst.name = 'T06_pasture_wildflowers';
    flowerInst.receiveShadow = true;
    fMatrices.forEach((m, i) => flowerInst.setMatrixAt(i, m));
    flowerInst.instanceMatrix.needsUpdate = true;
    flowerInst.userData.fullCount = fMatrices.length;
    group.add(flowerInst);
    // --- Layer C: 240 Branching Woody Matagouri / Coprosma Scrub Bushes at Boulder Bases ---
    const scrubGeo = createMatagouriScrubGeometry();
    const sMatrices = [];
    for (let i = 0; i < 240; i++) {
        let sx, sz;
        const hf = heroFootprints.length > 0 && i < 180 ? heroFootprints[i % heroFootprints.length] : undefined;
        if (hf) {
            const ang = rng() * Math.PI * 2;
            const dist = hf.radius * (0.95 + rng() * 0.75);
            sx = hf.x + Math.cos(ang) * dist;
            sz = hf.z + Math.sin(ang) * dist;
        }
        else {
            sx = (rng() - 0.5) * 95;
            sz = -18 - rng() * 155;
        }
        if (getTrackDistance(sx, sz) < TRACK_WIDTH_M * 1.15)
            continue;
        const sy = getTerrainHeight(sx, sz) - 0.1;
        const sc = 0.75 + rng() * 1.15;
        const m = new THREE.Matrix4();
        m.compose(new THREE.Vector3(sx, sy, sz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rng() * Math.PI * 2, 0)), new THREE.Vector3(sc, sc * (0.85 + rng() * 0.4), sc));
        sMatrices.push(m);
    }
    const scrubInst = new THREE.InstancedMesh(scrubGeo, foliageMat, sMatrices.length);
    scrubInst.name = 'T06_matagouri_branching_scrub';
    scrubInst.castShadow = true;
    scrubInst.receiveShadow = true;
    sMatrices.forEach((m, i) => scrubInst.setMatrixAt(i, m));
    scrubInst.instanceMatrix.needsUpdate = true;
    scrubInst.userData.fullCount = sMatrices.length;
    group.add(scrubInst);
    return {
        mesh: group,
        getTotalCount: () => tussockInst.count + flowerInst.count + scrubInst.count,
        setTier(tier) {
            const k = tier === 'base' ? 0.45 : 1.0;
            tussockInst.count = Math.floor(tussockInst.userData.fullCount * k);
            flowerInst.count = Math.floor(flowerInst.userData.fullCount * k);
            scrubInst.count = Math.floor(scrubInst.userData.fullCount * (tier === 'base' ? 0.65 : 1.0));
        }
    };
}
