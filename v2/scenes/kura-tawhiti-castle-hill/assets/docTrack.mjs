// Stage 04 — T03: DOC Gravel Access Track, Timber Step Risers (0.18m), and Kura Tawhiti Signpost (1.65m)
// Strictly grounded to getTerrainHeight(x,z) with decoupled Visual + Collision proxy.
import * as THREE from 'three/webgpu';
import { getTerrainHeight, getTrackCenterX, TRACK_WIDTH_M } from './terrainHeight.mjs';
import { createGravelTrackMaterial, createDocSignTexture } from './materials.mjs';
export function buildDocTrackAndSignpost() {
    const group = new THREE.Group();
    group.name = 'T03_doc_track_and_signpost';
    const colliders = [];
    // 1. Spline-extruded 1.8m DOC gravel track from z = +8 to z = -164
    const zStart = 8;
    const zEnd = -164;
    const steps = 190;
    const crossSegs = 4; // Slight crowned cross-section (08 Road recipe)
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const z = zStart + (zEnd - zStart) * t;
        const cx = getTrackCenterX(z);
        const zNext = z - 0.5;
        const dx = getTrackCenterX(zNext) - cx;
        const dz = -0.5;
        const len = Math.hypot(dx, dz) || 1;
        // Perpendicular right vector
        const rx = -dz / len;
        const rz = dx / len;
        for (let j = 0; j <= crossSegs; j++) {
            const u = j / crossSegs;
            const lateral = (u - 0.5) * TRACK_WIDTH_M;
            const wx = cx + rx * lateral;
            const wz = z + rz * lateral;
            // Subtle 3cm crown at center, feathering cleanly into terrain at edges
            const crown = Math.cos((u - 0.5) * Math.PI) * 0.045 + 0.025;
            const wy = getTerrainHeight(wx, wz) + crown;
            positions.push(wx, wy, wz);
            uvs.push(u, t);
        }
    }
    const rowStride = crossSegs + 1;
    for (let i = 0; i < steps; i++) {
        for (let j = 0; j < crossSegs; j++) {
            const a = i * rowStride + j;
            const b = a + 1;
            const c = a + rowStride;
            const d = c + 1;
            indices.push(a, b, c);
            indices.push(b, d, c);
        }
    }
    const trackGeo = new THREE.BufferGeometry();
    trackGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    trackGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    trackGeo.setIndex(indices);
    trackGeo.computeVertexNormals();
    const trackMat = createGravelTrackMaterial();
    const trackMesh = new THREE.Mesh(trackGeo, trackMat);
    trackMesh.name = 'T03_doc_gravel_track';
    trackMesh.receiveShadow = true;
    trackMesh.userData = {
        taskId: 'T03-doc-track-and-signpost',
        evidenceRole: 'Observed',
        layerRole: 'Visual'
    };
    group.add(trackMesh);
    // 2. Parametric Treated-Timber Step Risers (0.18m high, 1.85m wide) on steeper crest segments
    const timberMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#6f5b43'),
        roughness: 0.9,
        metalness: 0.0
    });
    const stepZList = [-38, -42, -46, -50, -138, -142, -146];
    const stepGeo = new THREE.BoxGeometry(TRACK_WIDTH_M + 0.12, 0.18, 0.14);
    for (let k = 0; k < stepZList.length; k++) {
        const sz = stepZList[k];
        if (sz === undefined)
            continue;
        const sx = getTrackCenterX(sz);
        const sy = getTerrainHeight(sx, sz);
        const stepMesh = new THREE.Mesh(stepGeo, timberMat);
        stepMesh.position.set(sx, sy + 0.03, sz);
        const dx = getTrackCenterX(sz - 1) - sx;
        stepMesh.rotation.y = Math.atan2(dx, -1);
        stepMesh.castShadow = true;
        stepMesh.receiveShadow = true;
        group.add(stepMesh);
    }
    // 3. Authentic NZ DOC Trailhead Signpost (1.65m height — primary metric scale anchor!)
    // Positioned right side of track entry at (2.15, groundY, -3.5), facing visitor at cam_entry
    const signGroup = new THREE.Group();
    signGroup.name = 'T03_doc_trailhead_signpost';
    const signX = 2.15;
    const signZ = -3.5;
    const signGroundY = getTerrainHeight(signX, signZ);
    signGroup.position.set(signX, signGroundY, signZ);
    signGroup.rotation.y = -0.22; // Angled slightly toward approaching visitor
    // Two square timber posts (0.11m x 0.11m, grounded 0.25m deep into soil, top at 1.65m)
    const postGeo = new THREE.BoxGeometry(0.11, 1.9, 0.11);
    const leftPost = new THREE.Mesh(postGeo, timberMat);
    leftPost.position.set(-0.56, 0.7, 0);
    leftPost.castShadow = true;
    leftPost.receiveShadow = true;
    signGroup.add(leftPost);
    const rightPost = new THREE.Mesh(postGeo, timberMat);
    rightPost.position.set(0.56, 0.7, 0);
    rightPost.castShadow = true;
    rightPost.receiveShadow = true;
    signGroup.add(rightPost);
    // Backing timber board (1.36m x 0.68m x 0.045m, top edge at y = 1.62m)
    const boardBackGeo = new THREE.BoxGeometry(1.36, 0.68, 0.045);
    const boardBack = new THREE.Mesh(boardBackGeo, timberMat);
    boardBack.position.set(0, 1.28, 0.04);
    boardBack.castShadow = true;
    boardBack.receiveShadow = true;
    signGroup.add(boardBack);
    // Front crisp DOC enamel sign plate (PlaneGeometry facing +Z, non-mirrored UV!)
    const signTex = createDocSignTexture();
    const signFaceMat = new THREE.MeshStandardMaterial({
        map: signTex,
        roughness: 0.42,
        metalness: 0.08
    });
    const signFaceGeo = new THREE.PlaneGeometry(1.3, 0.65);
    const signFace = new THREE.Mesh(signFaceGeo, signFaceMat);
    signFace.position.set(0, 1.28, 0.065);
    signFace.receiveShadow = true;
    signGroup.add(signFace);
    signGroup.userData = {
        taskId: 'T03-doc-track-and-signpost',
        evidenceRole: 'Observed',
        layerRole: 'Visual+Occluder',
        measuredHeightM: 1.65
    };
    group.add(signGroup);
    // Register solid collision proxy for signpost
    colliders.push({
        id: 'col_doc_signpost',
        type: 'cylinder',
        x: signX,
        z: signZ,
        radius: 0.85,
        baseY: signGroundY,
        height: 1.7
    });
    // 4. Iconic NZ Wooden Paddock Entrance Gate (ajar open beside trailhead, welcoming hikers in!)
    const gateGroup = new THREE.Group();
    gateGroup.name = 'T03_nz_wooden_farm_gate';
    const gx = -1.65;
    const gz = -1.8;
    const gy = getTerrainHeight(gx, gz);
    gateGroup.position.set(gx, gy, gz);
    // Heavy strainer post on left of track
    const strainerPost = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 1.75, 10), timberMat);
    strainerPost.position.set(0, 0.65, 0);
    strainerPost.castShadow = true;
    strainerPost.receiveShadow = true;
    gateGroup.add(strainerPost);
    // Open 4-rail wooden paddock gate swung 75° outward (zero track blockage!)
    const gateLeaf = new THREE.Group();
    gateLeaf.rotation.y = 1.25;
    const railGeo = new THREE.BoxGeometry(2.15, 0.09, 0.035);
    for (const ry of [0.32, 0.58, 0.84, 1.12]) {
        const rail = new THREE.Mesh(railGeo, timberMat);
        rail.position.set(1.08, ry, 0);
        rail.castShadow = true;
        rail.receiveShadow = true;
        gateLeaf.add(rail);
    }
    const stileGeo = new THREE.BoxGeometry(0.08, 1.05, 0.05);
    for (const sx of [0.08, 1.08, 2.08]) {
        const stile = new THREE.Mesh(stileGeo, timberMat);
        stile.position.set(sx, 0.72, 0);
        stile.castShadow = true;
        gateLeaf.add(stile);
    }
    // Diagonal brace
    const brace = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.075, 0.032), timberMat);
    brace.position.set(1.08, 0.72, 0.025);
    brace.rotation.z = 0.36;
    brace.castShadow = true;
    gateLeaf.add(brace);
    gateGroup.add(gateLeaf);
    group.add(gateGroup);
    colliders.push({
        id: 'col_gate_strainer',
        type: 'cylinder',
        x: gx,
        z: gz,
        radius: 0.35,
        baseY: gy,
        height: 1.6
    });
    // 5. Small DOC orange/yellow track marker bollards along route for spatial readability
    const markerMat = new THREE.MeshStandardMaterial({ color: '#e07a16', roughness: 0.55 });
    const markerZ = [-28, -68, -104, -134];
    for (const mz of markerZ) {
        const mx = getTrackCenterX(mz) + 1.35;
        const my = getTerrainHeight(mx, mz);
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.08), timberMat);
        pole.position.set(mx, my + 0.38, mz);
        pole.castShadow = true;
        group.add(pole);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.22, 0.085), markerMat);
        cap.position.set(mx, my + 0.82, mz);
        group.add(cap);
    }
    return { group, colliders };
}
