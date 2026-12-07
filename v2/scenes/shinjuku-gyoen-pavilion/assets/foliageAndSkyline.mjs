import * as THREE from 'three/webgpu';
import { createAnimeToonMaterial, createGodRayMaterial, addInkOutline, TOON_GRADIENT_FOLIAGE, TOON_GRADIENT_3, } from '../shaders/animeShaders.mjs';
import { createMapleLeafClusterTexture, createWillowFrondTexture, createSkylineWindowTexture, } from '../utils/animeTextures.mjs';
import { getTerrainY } from './terrainAndPond.mjs';
/**
 * Builds Shinjuku Gyoen's high-saturation emerald foliage (overhanging Japanese maples,
 * weeping willows, sculpted pines, rain-kissed hydrangeas), distant misty Shinjuku skyline
 * (NTT Docomo Yoyogi Building spire), dynamic rain streaks, eave drips, and volumetric
 * Tyndall God Rays (丁达尔效应 / 耶稣光).
 */
export function buildFoliageAndSkyline() {
    const root = new THREE.Group();
    root.name = 'foliage_and_skyline';
    const trunkMat = createAnimeToonMaterial({ color: 0x4b3c32, gradient: TOON_GRADIENT_3 });
    const darkTrunkMat = createAnimeToonMaterial({ color: 0x3b312a, gradient: TOON_GRADIENT_3 });
    // High-saturation Makoto Shinkai emerald palette
    const leafPalette = [
        createAnimeToonMaterial({ color: 0x229944, gradient: TOON_GRADIENT_FOLIAGE }),
        createAnimeToonMaterial({ color: 0x38ba4e, gradient: TOON_GRADIENT_FOLIAGE }),
        createAnimeToonMaterial({ color: 0x62d656, gradient: TOON_GRADIENT_FOLIAGE }),
        createAnimeToonMaterial({ color: 0x1a7840, gradient: TOON_GRADIENT_FOLIAGE }),
    ];
    const willowFrondTex = createWillowFrondTexture();
    const willowMat = new THREE.MeshToonMaterial({
        map: willowFrondTex,
        color: 0xffffff,
        gradientMap: TOON_GRADIENT_FOLIAGE,
        alphaTest: 0.35,
        side: THREE.DoubleSide,
    });
    const mapleTexBright = createMapleLeafClusterTexture('#38ba4e', '#92f56e');
    const mapleTexDeep = createMapleLeafClusterTexture('#249442', '#68db60');
    const mapleCardMats = [
        new THREE.MeshToonMaterial({
            map: mapleTexBright,
            gradientMap: TOON_GRADIENT_FOLIAGE,
            alphaTest: 0.38,
            side: THREE.DoubleSide,
        }),
        new THREE.MeshToonMaterial({
            map: mapleTexDeep,
            gradientMap: TOON_GRADIENT_FOLIAGE,
            alphaTest: 0.38,
            side: THREE.DoubleSide,
        }),
    ];
    const leafCardGeo = new THREE.PlaneGeometry(1.45, 1.45);
    const swayNodes = [];
    // Helper: Overhanging Japanese Maple with forked boughs & painterly alpha-cutout maple leaf clusters
    function addEmeraldTree(x, z, scale = 1.0, leanX = 0, leanZ = 0, canopySpread = 1.0) {
        const ty = getTerrainY(x, z);
        const tree = new THREE.Group();
        tree.position.set(x, ty - 0.08, z);
        // Sculpted curved main trunk
        const trunkH = 3.2 * scale;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.28 * scale, trunkH, 8), trunkMat);
        trunk.position.set(leanX * 0.4, trunkH * 0.5, leanZ * 0.4);
        trunk.rotation.z = -leanX * 0.16;
        trunk.rotation.x = leanZ * 0.16;
        trunk.castShadow = true;
        addInkOutline(trunk, 0.02, 0x16241d);
        tree.add(trunk);
        // Forked secondary boughs extending into canopy
        for (let b = 0; b < 3; b++) {
            const ba = (b / 3) * Math.PI * 2 + x * 0.5;
            const bough = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * scale, 0.105 * scale, 1.45 * scale, 6), trunkMat);
            bough.position.set(leanX * 0.65 + Math.cos(ba) * 0.45 * scale, trunkH * 0.82, leanZ * 0.65 + Math.sin(ba) * 0.45 * scale);
            bough.rotation.z = -Math.cos(ba) * 0.55;
            bough.rotation.x = Math.sin(ba) * 0.55;
            tree.add(bough);
        }
        // Layered emerald crown with volumetric puffs + sunlit maple leaf cluster cards
        const crownGroup = new THREE.Group();
        crownGroup.position.set(leanX * 0.9, trunkH * 0.94, leanZ * 0.9);
        tree.add(crownGroup);
        const clusterCount = 7;
        const icoGeo = new THREE.IcosahedronGeometry(1.0, 1);
        for (let i = 0; i < clusterCount; i++) {
            const a = (i / clusterCount) * Math.PI * 2 + x * 0.3;
            const dist = (i === 0 ? 0.0 : 0.95 + (i % 3) * 0.42) * scale * canopySpread;
            const cy = (i === 0 ? 0.62 : 0.1 + (i % 2) * 0.52) * scale;
            const r = (1.08 + (i % 3) * 0.28) * scale * canopySpread;
            const puffMat = leafPalette[(i + Math.abs(Math.round(x))) % leafPalette.length] ?? leafPalette[0];
            const puff = new THREE.Mesh(icoGeo, puffMat);
            puff.position.set(Math.cos(a) * dist, cy, Math.sin(a) * dist);
            puff.scale.set(r * 1.12, r * 0.62, r * 1.02);
            puff.rotation.set(i * 0.5, a, i * 0.3);
            puff.castShadow = true;
            puff.receiveShadow = true;
            addInkOutline(puff, 0.022, 0x113220);
            crownGroup.add(puff);
            // Crossed painterly maple-leaf silhouette cards around outer crown for feathery anime foliage!
            const cardMat = mapleCardMats[i % 2] ?? mapleCardMats[0];
            const card = new THREE.Mesh(leafCardGeo, cardMat);
            card.position.set(Math.cos(a) * (dist + r * 0.45), cy + 0.18 * scale, Math.sin(a) * (dist + r * 0.45));
            card.scale.setScalar(scale * canopySpread * 0.95);
            card.rotation.set(0.32, a + Math.PI * 0.5, i * 0.4);
            crownGroup.add(card);
        }
        root.add(tree);
        swayNodes.push({ node: crownGroup, phase: x * 0.7 + z * 0.5, amp: 0.026 });
    }
    // Hero overhanging Japanese maples flanking the pavilion & pond (kept clear of pavilion roof & pond view corridor)
    addEmeraldTree(-7.4, 5.6, 1.15, 0.75, -0.4, 0.90);
    addEmeraldTree(7.6, 5.4, 1.12, -0.75, -0.4, 0.88);
    addEmeraldTree(-9.6, 1.0, 1.25, 0.85, 0.15, 0.95);
    addEmeraldTree(9.8, 0.6, 1.20, -0.80, 0.10, 0.95);
    addEmeraldTree(-8.0, -8.2, 1.32, 0.65, 0.55, 1.02);
    addEmeraldTree(8.4, -8.6, 1.35, -0.70, 0.50, 1.02);
    // Lush background Shinjuku Gyoen woodland ring (leaving a framed sightline to NTT Docomo Tower)
    const ringTrees = [
        [-14, -12, 1.85], [-10, -15, 1.75], [-4.5, -15.5, 1.65],
        [1.8, -16.2, 1.55], [11.5, -14.5, 1.85], [15.5, -10.5, 1.8],
        [-15.5, -4, 1.7], [-14.5, 5.5, 1.65], [-11.5, 12.5, 1.7],
        [14.5, -3.5, 1.75], [13.5, 6.2, 1.65], [10.8, 12.2, 1.6],
        [-5.8, 13.8, 1.5], [5.8, 13.5, 1.55], [0.2, 15.2, 1.65],
    ];
    ringTrees.forEach(([x, z, s]) => addEmeraldTree(x, z, s, 0, 0, 1.22));
    // Helper: Graceful Weeping Willow (垂柳) draping over pond surface
    function addWeepingWillow(x, z, leanX, leanZ) {
        const ty = getTerrainY(x, z);
        const willow = new THREE.Group();
        willow.position.set(x, ty - 0.1, z);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.30, 3.8, 8), darkTrunkMat);
        trunk.position.set(leanX * 0.45, 1.85, leanZ * 0.45);
        trunk.rotation.z = -leanX * 0.2;
        trunk.rotation.x = leanZ * 0.2;
        trunk.castShadow = true;
        addInkOutline(trunk, 0.02, 0x16241d);
        willow.add(trunk);
        const topCenter = new THREE.Vector3(leanX * 1.1, 3.65, leanZ * 1.1);
        const cap = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), leafPalette[1]);
        cap.position.copy(topCenter);
        cap.scale.set(1.25, 0.65, 1.25);
        addInkOutline(cap, 0.024, 0x113220);
        willow.add(cap);
        // Hanging willow frond ribbons
        const frondGeo = new THREE.PlaneGeometry(0.26, 2.75, 1, 5);
        frondGeo.translate(0, -1.38, 0);
        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            const r = 0.75 + (i % 3) * 0.48;
            const frond = new THREE.Mesh(frondGeo, willowMat);
            frond.position.set(topCenter.x + Math.cos(a) * r, topCenter.y - 0.15, topCenter.z + Math.sin(a) * r);
            frond.rotation.y = a;
            willow.add(frond);
            swayNodes.push({ node: frond, phase: i * 0.6 + x, amp: 0.075 });
        }
        root.add(willow);
    }
    addWeepingWillow(8.3, -2.6, -1.3, 0.35);
    addWeepingWillow(-8.4, -4.4, 1.25, 0.4);
    // =========================================================================
    // 2. RAIN-KISSED HYDRANGEA BUSHES (紫阳花 / 绣球花) along mossy banks
    // =========================================================================
    const bushLeafMat = createAnimeToonMaterial({ color: 0x1d7a3c, gradient: TOON_GRADIENT_FOLIAGE });
    const hydrangeaColors = [0x82aaff, 0xa892ff, 0xf2a6d4, 0x6ec6ff];
    const bushSpots = [
        [-3.6, 5.2], [-4.8, 3.2], [3.8, 5.1], [5.1, 3.1],
        [-6.2, -5.2], [6.0, -5.4], [-3.2, 8.8], [3.4, 8.9],
    ];
    bushSpots.forEach(([bx, bz], idx) => {
        const by = getTerrainY(bx, bz);
        const bush = new THREE.Group();
        bush.position.set(bx, by + 0.15, bz);
        const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 1), bushLeafMat);
        foliage.scale.set(1.25, 0.72, 1.15);
        foliage.castShadow = true;
        addInkOutline(foliage, 0.018, 0x0f2d1c);
        bush.add(foliage);
        const flowerMat = createAnimeToonMaterial({
            color: hydrangeaColors[idx % hydrangeaColors.length] ?? 0x82aaff,
            gradient: TOON_GRADIENT_3,
        });
        for (let f = 0; f < 5; f++) {
            const a = (f / 5) * Math.PI * 2 + idx;
            const bloom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18 + (f % 2) * 0.04, 1), flowerMat);
            bloom.position.set(Math.cos(a) * 0.44, 0.28 + (f % 2) * 0.14, Math.sin(a) * 0.38);
            addInkOutline(bloom, 0.01, 0x2a2444);
            bush.add(bloom);
        }
        root.add(bush);
    });
    // =========================================================================
    // 2B. WATERFRONT JAPANESE IRISES & REEDS (花菖蒲与水岸芦苇)
    // =========================================================================
    const reedMat = createAnimeToonMaterial({ color: 0x2fa04c, gradient: TOON_GRADIENT_FOLIAGE });
    const irisPetalMat = createAnimeToonMaterial({ color: 0x7a6bff, gradient: TOON_GRADIENT_3 });
    const irisSpots = [
        [-4.6, 3.8], [-6.8, 1.8], [-7.4, -2.6],
        [4.6, 3.6], [6.6, 1.6], [6.8, -4.6], [-4.8, -5.8],
    ];
    const bladeGeo = new THREE.ConeGeometry(0.032, 0.85, 4);
    bladeGeo.translate(0, 0.42, 0);
    irisSpots.forEach(([ix, iz], sIdx) => {
        const iy = getTerrainY(ix, iz);
        const clump = new THREE.Group();
        clump.position.set(ix, Math.max(-0.08, iy - 0.05), iz);
        for (let b = 0; b < 9; b++) {
            const a = (b / 9) * Math.PI * 2 + sIdx;
            const blade = new THREE.Mesh(bladeGeo, reedMat);
            blade.position.set(Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22);
            blade.scale.set(1, 0.72 + (b % 3) * 0.25, 1);
            blade.rotation.set(Math.sin(a) * 0.28, a, -Math.cos(a) * 0.28);
            clump.add(blade);
        }
        // 2 delicate June Japanese Iris blossoms per clump
        for (let f = 0; f < 2; f++) {
            const bloom = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), irisPetalMat);
            bloom.scale.set(1.2, 0.65, 1.2);
            bloom.position.set((f - 0.5) * 0.24, 0.68 + f * 0.1, (f - 0.5) * 0.16);
            addInkOutline(bloom, 0.008, 0x261d4a);
            clump.add(bloom);
        }
        root.add(clump);
        swayNodes.push({ node: clump, phase: ix + iz, amp: 0.045 });
    });
    // =========================================================================
    // 3. DISTANT MISTY SHINJUKU SKYLINE (NTT Docomo Yoyogi Building spire)
    // =========================================================================
    const skyline = new THREE.Group();
    skyline.name = 'shinjuku_misty_skyline';
    root.add(skyline);
    const skylineTex = createSkylineWindowTexture();
    const towerMat = new THREE.MeshBasicMaterial({
        map: skylineTex,
        color: 0x88a8ac,
        transparent: true,
        opacity: 0.66,
    });
    const towerHighlightMat = new THREE.MeshBasicMaterial({
        map: skylineTex,
        color: 0xa4c4c8,
        transparent: true,
        opacity: 0.58,
    });
    // Iconic NTT Docomo Yoyogi Building (stepped tapered tower + clock face + needle spire)
    const docomo = new THREE.Group();
    docomo.position.set(5.8, 0, -56);
    const dBase = new THREE.Mesh(new THREE.BoxGeometry(7.2, 22, 6.2), towerMat);
    dBase.position.y = 11;
    docomo.add(dBase);
    const dMid = new THREE.Mesh(new THREE.BoxGeometry(5.6, 10, 5.0), towerHighlightMat);
    dMid.position.y = 26;
    docomo.add(dMid);
    const dTop = new THREE.Mesh(new THREE.BoxGeometry(3.8, 7.5, 3.6), towerMat);
    dTop.position.y = 33.5;
    docomo.add(dTop);
    // Subtle clock circle & iconic spire needle
    const clockDisc = new THREE.Mesh(new THREE.CircleGeometry(1.15, 16), new THREE.MeshBasicMaterial({ color: 0xdff2ec, transparent: true, opacity: 0.55 }));
    clockDisc.position.set(0, 27.5, 2.55);
    docomo.add(clockDisc);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.5, 9.5, 4), towerHighlightMat);
    spire.position.y = 41.5;
    spire.rotation.y = Math.PI / 4;
    docomo.add(spire);
    const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 8.0, 6), towerHighlightMat);
    needle.position.y = 49.0;
    docomo.add(needle);
    skyline.add(docomo);
    // Flanking misty Shinjuku skyscrapers
    const sideTowers = [
        [-16, 17, -62, 6.5, 34, 6],
        [-8, 13, -64, 5.5, 26, 5.5],
        [16, 15, -60, 6.0, 30, 5.8],
        [24, 12, -62, 5.8, 24, 5.5],
    ];
    sideTowers.forEach(([x, y, z, w, h, d]) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), towerMat);
        b.position.set(x, y, z);
        skyline.add(b);
    });
    // =========================================================================
    // 4. VOLUMETRIC TYNDALL GOD RAYS (丁达尔效应 / 耶稣光)
    // =========================================================================
    const godRayMat = createGodRayMaterial();
    const godRayGroup = new THREE.Group();
    godRayGroup.name = 'tyndall_god_rays';
    root.add(godRayGroup);
    const rayConfigs = [
        { pos: [2.2, 6.4, -1.6], rotY: 0.3, width: 3.4, height: 15.5 },
        { pos: [-1.8, 6.8, 0.8], rotY: -0.25, width: 3.8, height: 16.0 },
        { pos: [4.8, 6.5, 2.6], rotY: 0.55, width: 2.8, height: 15.0 },
        { pos: [-4.2, 6.2, -3.5], rotY: -0.45, width: 3.2, height: 15.5 },
        { pos: [0.4, 6.6, 4.2], rotY: 0.15, width: 3.0, height: 14.5 },
    ];
    rayConfigs.forEach((cfg) => {
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(cfg.width, cfg.height), godRayMat);
        plane.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
        // Angled to match sun break coming from upper north-east through the canopy
        plane.rotation.set(0.28, cfg.rotY, -0.34);
        godRayGroup.add(plane);
    });
    // Sunlit golden bokeh dust / mist motes dancing in the Tyndall beams
    const moteCanvas = document.createElement('canvas');
    moteCanvas.width = 64;
    moteCanvas.height = 64;
    const mCtx = moteCanvas.getContext('2d');
    if (mCtx) {
        const mGrad = mCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
        mGrad.addColorStop(0, 'rgba(255, 252, 224, 1.0)');
        mGrad.addColorStop(0.45, 'rgba(255, 240, 175, 0.65)');
        mGrad.addColorStop(1, 'rgba(255, 240, 175, 0.0)');
        mCtx.fillStyle = mGrad;
        mCtx.fillRect(0, 0, 64, 64);
    }
    const moteTex = new THREE.CanvasTexture(moteCanvas);
    const moteCount = 120;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
        motePositions[i * 3 + 0] = (Math.random() - 0.5) * 16;
        motePositions[i * 3 + 1] = 0.5 + Math.random() * 6.5;
        motePositions[i * 3 + 2] = -6 + Math.random() * 16;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
        color: 0xfff5c0,
        map: moteTex,
        size: 0.24,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    const motePoints = new THREE.Points(moteGeo, moteMat);
    root.add(motePoints);
    // =========================================================================
    // 5. FINE ANIME RAIN STREAKS (绵绵细雨) + PAVILION EAVE DRIPS
    // =========================================================================
    const rainCount = 950;
    const rainPos = new Float32Array(rainCount * 6);
    const rainSeeds = new Float32Array(rainCount * 4); // x, y, z, speed
    for (let i = 0; i < rainCount; i++) {
        const rx = (Math.random() - 0.5) * 28;
        const ry = Math.random() * 14;
        const rz = -10 + Math.random() * 24;
        const spd = 11.5 + Math.random() * 4.5;
        rainSeeds[i * 4 + 0] = rx;
        rainSeeds[i * 4 + 1] = ry;
        rainSeeds[i * 4 + 2] = rz;
        rainSeeds[i * 4 + 3] = spd;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({
        color: 0xdff7f4,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
    });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.frustumCulled = false;
    root.add(rainLines);
    // Eave water drips falling from front roof edge of pavilion (z = 4.45, y = 2.7 -> 0.0)
    const dripCount = 24;
    const dripMeshes = [];
    const dripGeo = new THREE.SphereGeometry(0.022, 6, 6);
    dripGeo.scale(0.65, 2.2, 0.65);
    const dripMat = new THREE.MeshBasicMaterial({
        color: 0xe6ffff,
        transparent: true,
        opacity: 0.72,
    });
    for (let i = 0; i < dripCount; i++) {
        const d = new THREE.Mesh(dripGeo, dripMat);
        const x = -2.65 + (i / (dripCount - 1)) * 5.3;
        d.position.set(x, 2.7, 4.45);
        d.userData = { phase: Math.random() * 2.0, speed: 1.45 + Math.random() * 0.55 };
        root.add(d);
        dripMeshes.push(d);
    }
    return {
        root,
        godRayMat,
        towerMat,
        towerHighlightMat,
        update(time, dt, rainIntensity, sunlightProgress) {
            // Gentle wind sway on trees & willow fronds
            for (const s of swayNodes) {
                s.node.rotation.z = Math.sin(time * 1.35 + s.phase) * s.amp;
                s.node.rotation.x = Math.cos(time * 1.05 + s.phase * 0.8) * s.amp * 0.6;
            }
            // Tyndall God Rays & Golden Dust Motes scale smoothly with sunlightProgress
            const rayStrength = Math.max(0, (sunlightProgress - 0.18) / 0.82);
            godRayMat.uniforms.uTime.value = time;
            godRayMat.uniforms.uIntensity.value = rayStrength;
            moteMat.opacity = rayStrength * 0.75;
            // Animate drifting golden motes
            if (rayStrength > 0.02) {
                const motePosAttr = moteGeo.attributes.position;
                const mp = motePosAttr.array;
                for (let i = 0; i < moteCount; i++) {
                    const yIdx = i * 3 + 1;
                    const xIdx = i * 3 + 0;
                    const nextY = (mp[yIdx] ?? 0.5) + dt * 0.18;
                    mp[xIdx] = (mp[xIdx] ?? 0) + Math.sin(time * 0.7 + i) * dt * 0.08;
                    mp[yIdx] = nextY > 7.2 ? 0.4 : nextY;
                }
                motePosAttr.needsUpdate = true;
            }
            // Update distant Shinjuku skyline tint with weather
            towerMat.color.setRGB(0.41 + sunlightProgress * 0.16, 0.53 + sunlightProgress * 0.14, 0.55 + sunlightProgress * 0.18);
            towerMat.opacity = 0.55 + sunlightProgress * 0.18;
            // Update rain streaks
            const activeCount = Math.floor(rainCount * rainIntensity);
            rainMat.opacity = Math.min(0.55, 0.12 + rainIntensity * 0.46);
            const rainPosAttr = rainGeo.attributes.position;
            const arr = rainPosAttr.array;
            const streakLen = 0.55 + rainIntensity * 0.35;
            for (let i = 0; i < rainCount; i++) {
                if (i >= activeCount) {
                    arr[i * 6 + 1] = -50;
                    arr[i * 6 + 4] = -50;
                    continue;
                }
                let y = (rainSeeds[i * 4 + 1] ?? 0) - (rainSeeds[i * 4 + 3] ?? 12) * dt;
                if (y < 0.0) {
                    y = 13.5 + Math.random() * 2.0;
                }
                rainSeeds[i * 4 + 1] = y;
                const x = rainSeeds[i * 4 + 0] ?? 0;
                const z = rainSeeds[i * 4 + 2] ?? 0;
                // Keep rain outside the dry pavilion roof shelter box!
                const underRoof = Math.abs(x) < 2.6 && z > 4.4 && z < 9.2 && y < 3.2;
                if (underRoof) {
                    arr[i * 6 + 1] = -50;
                    arr[i * 6 + 4] = -50;
                    continue;
                }
                arr[i * 6 + 0] = x;
                arr[i * 6 + 1] = y;
                arr[i * 6 + 2] = z;
                arr[i * 6 + 3] = x - 0.07;
                arr[i * 6 + 4] = y - streakLen;
                arr[i * 6 + 5] = z + 0.03;
            }
            rainPosAttr.needsUpdate = true;
            // Update pavilion eave drips
            dripMat.opacity = rainIntensity > 0.08 ? 0.65 * Math.min(1, rainIntensity * 1.3) : 0;
            for (const d of dripMeshes) {
                if (rainIntensity <= 0.08) {
                    d.visible = false;
                    continue;
                }
                d.visible = true;
                const ud = d.userData;
                const t = (time * ud.speed + ud.phase) % 1.0;
                d.position.y = 2.72 - t * t * 2.68;
            }
        },
    };
}
