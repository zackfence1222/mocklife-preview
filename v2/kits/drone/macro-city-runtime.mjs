/**
 * WebGPU-first Whole-City Aerial Drone Runtime (`web/src/kits/drone/macro-city-runtime.ts`).
 * - Powered by `three/webgpu` + `three/tsl` + `createWebGPUSceneRenderer` (WebGPU primary, WebGL2 auto-fallback).
 * - Streams 40km–55km ESRI World Imagery + AWS Terrarium 3D DEM + OpenFreeMap MVT 3D buildings & highways
 *   with ZERO API keys and ZERO extra npm packages (`mvt-decoder.ts` + `THREE.ShapeUtils.triangulateShape`).
 * - Implements full MockLife lifecycle (`pause`, `resume`, `setMuted`, `captureCanvas`, `dispose`).
 */
import * as THREE from 'three/webgpu';
import { createWebGPUSceneRenderer } from '../../scenes/_helpers/webgpu-renderer.mjs';
import { createPlatformBridge } from '../../runtime/platform-bridge.mjs';
import { DroneAudioEngine } from './drone-audio.mjs';
import { DroneFlightController } from './drone-controller.mjs';
import { DroneSpatialHud } from './drone-hud.mjs';
import { AerialRingCourse } from './flight-rings.mjs';
import { LocalGeoProjection } from './geo-math.mjs';
import { createMacroBuildingMaterial, createMacroRoadMaterial, createMacroSharedUniforms, createMacroSkyMaterial, createMacroTerrainMaterial, } from './macro-city-shaders.mjs';
import { decodeMvtTile } from './mvt-decoder.mjs';
const TOD_PRESETS = {
    sunset: {
        label: '黄金日落',
        sunElevation: 9.5,
        sunAzimuth: 248,
        sunColor: [1.0, 0.72, 0.44],
        sunIntensity: 1.55,
        ambientColor: [0.28, 0.36, 0.56],
        fogColor: '#c48668',
        skyZenith: '#274870',
        fogDensity: 0.000046,
        nightFactor: 0.18,
        satTint: [1.04, 0.94, 0.85],
        satBright: 1.02,
    },
    day: {
        label: '晴朗正午',
        sunElevation: 48.0,
        sunAzimuth: 155,
        sunColor: [1.0, 0.98, 0.93],
        sunIntensity: 1.8,
        ambientColor: [0.46, 0.58, 0.78],
        fogColor: '#a6cceb',
        skyZenith: '#2e6db4',
        fogDensity: 0.000038,
        nightFactor: 0.0,
        satTint: [1.0, 1.0, 1.0],
        satBright: 1.05,
    },
    night: {
        label: '蓝调夜景',
        sunElevation: -1.5,
        sunAzimuth: 260,
        sunColor: [0.35, 0.50, 0.85],
        sunIntensity: 0.55,
        ambientColor: [0.10, 0.16, 0.32],
        fogColor: '#0e1b33',
        skyZenith: '#050a18',
        fogDensity: 0.000055,
        nightFactor: 1.0,
        satTint: [0.42, 0.54, 0.76],
        satBright: 0.40,
    },
};
const TERRARIUM_ZOOM = 12;
const INNER_ZOOM = 14;
const OUTER_ZOOM = 12;
const BLDG_ZOOM = 14;
const MVT_LAYER_FILTER = new Set(['building', 'transportation']);
function createPlaceholderTexture() {
    const data = new Uint8Array([36, 48, 62, 255]);
    const tex = new THREE.DataTexture(data, 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
}
class MacroTerrainStreamer {
    scene;
    proj;
    sharedUniforms;
    group = new THREE.Group();
    tileCount = 0;
    demCache = new Map();
    tiles = new Map();
    textureLoader = new THREE.TextureLoader();
    placeholderTex = createPlaceholderTexture();
    lastCenterInner = '';
    lastCenterOuter = '';
    disposed = false;
    constructor(scene, proj, sharedUniforms) {
        this.scene = scene;
        this.proj = proj;
        this.sharedUniforms = sharedUniforms;
        this.textureLoader.setCrossOrigin('anonymous');
        this.scene.add(this.group);
    }
    fetchDemTile(tx, ty) {
        const key = `${TERRARIUM_ZOOM}/${tx}/${ty}`;
        const existing = this.demCache.get(key);
        if (existing)
            return existing;
        const promise = new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
                if (this.disposed) {
                    resolve(new Float32Array(256 * 256));
                    return;
                }
                const cvs = document.createElement('canvas');
                cvs.width = 256;
                cvs.height = 256;
                const ctx = cvs.getContext('2d', { willReadFrequently: true });
                if (!ctx) {
                    const flat = new Float32Array(256 * 256);
                    this.demCache.set(key, flat);
                    resolve(flat);
                    return;
                }
                ctx.drawImage(img, 0, 0);
                const rgba = ctx.getImageData(0, 0, 256, 256).data;
                const elev = new Float32Array(256 * 256);
                for (let i = 0; i < 256 * 256; i++) {
                    const r = rgba[i * 4] ?? 0;
                    const g = rgba[i * 4 + 1] ?? 0;
                    const b = rgba[i * 4 + 2] ?? 0;
                    const h = r * 256.0 + g + b / 256.0 - 32768.0;
                    elev[i] = h > 0 ? h : 0.0;
                }
                this.demCache.set(key, elev);
                resolve(elev);
            };
            img.onerror = () => {
                const flat = new Float32Array(256 * 256);
                this.demCache.set(key, flat);
                resolve(flat);
            };
            img.src = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${TERRARIUM_ZOOM}/${tx}/${ty}.png`;
        });
        this.demCache.set(key, promise);
        return promise;
    }
    sampleElevation(wx, wz) {
        const n = 1 << TERRARIUM_ZOOM;
        const mx = this.proj.originMx + wx / this.proj.metersPerWorld;
        const my = this.proj.originMy + wz / this.proj.metersPerWorld;
        const fx = mx * n;
        const fy = my * n;
        const tx = Math.floor(fx);
        const ty = Math.floor(fy);
        const key = `${TERRARIUM_ZOOM}/${tx}/${ty}`;
        const arr = this.demCache.get(key);
        if (!(arr instanceof Float32Array))
            return 0.0;
        const u = Math.min(254.99, Math.max(0.0, (fx - tx) * 255.0));
        const v = Math.min(254.99, Math.max(0.0, (fy - ty) * 255.0));
        const x0 = Math.floor(u);
        const y0 = Math.floor(v);
        const dx = u - x0;
        const dy = v - y0;
        const h00 = arr[y0 * 256 + x0] ?? 0;
        const h10 = arr[y0 * 256 + x0 + 1] ?? 0;
        const h01 = arr[(y0 + 1) * 256 + x0] ?? 0;
        const h11 = arr[(y0 + 1) * 256 + x0 + 1] ?? 0;
        const h0 = h00 + (h10 - h00) * dx;
        const h1 = h01 + (h11 - h01) * dx;
        return h0 + (h1 - h0) * dy;
    }
    async ensureDemForArea(wx, wz) {
        const { tx, ty } = this.proj.xzToTile(wx, wz, TERRARIUM_ZOOM);
        const tasks = [];
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const res = this.fetchDemTile(tx + dx, ty + dy);
                if (res instanceof Promise)
                    tasks.push(res);
            }
        }
        await Promise.all(tasks);
    }
    applyElevationToGeo(geo) {
        const pos = geo.getAttribute('position');
        if (!(pos instanceof THREE.BufferAttribute))
            return;
        for (let i = 0; i < pos.count; i++) {
            const wx = pos.getX(i);
            const wz = pos.getZ(i);
            pos.setY(i, this.sampleElevation(wx, wz));
        }
        pos.needsUpdate = true;
        geo.computeVertexNormals();
    }
    createTile(z, tx, ty) {
        const key = `${z}/${tx}/${ty}`;
        if (this.tiles.has(key) || this.disposed)
            return;
        const segs = z === INNER_ZOOM ? 20 : 16;
        const yOffset = z === INNER_ZOOM ? 0.0 : -4.5;
        const b = this.proj.tileBoundsXZ(z, tx, ty);
        const geo = new THREE.PlaneGeometry(b.width, b.depth, segs, segs);
        geo.rotateX(-Math.PI / 2);
        geo.translate(0.5 * (b.x0 + b.x1), 0, 0.5 * (b.z0 + b.z1));
        this.applyElevationToGeo(geo);
        const matHandle = createMacroTerrainMaterial(this.placeholderTex, this.sharedUniforms, yOffset);
        const mesh = new THREE.Mesh(geo, matHandle.material);
        mesh.frustumCulled = true;
        this.group.add(mesh);
        const entry = { mesh, z, tx, ty, loadedTex: null, disposed: false };
        this.tiles.set(key, entry);
        const dtx = z >= TERRARIUM_ZOOM ? tx >> (z - TERRARIUM_ZOOM) : tx;
        const dty = z >= TERRARIUM_ZOOM ? ty >> (z - TERRARIUM_ZOOM) : ty;
        const demRes = this.fetchDemTile(dtx, dty);
        if (demRes instanceof Promise) {
            void demRes.then(() => {
                if (!entry.disposed && !this.disposed) {
                    this.applyElevationToGeo(entry.mesh.geometry);
                }
            });
        }
        const satUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${tx}`;
        this.textureLoader.load(satUrl, (tex) => {
            if (entry.disposed || this.disposed) {
                tex.dispose();
                return;
            }
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = 4;
            tex.wrapS = THREE.ClampToEdgeWrapping;
            tex.wrapT = THREE.ClampToEdgeWrapping;
            entry.loadedTex = tex;
            matHandle.setSatelliteTexture(tex);
        }, undefined, () => { });
    }
    update(camX, camZ, compactMobile) {
        if (this.disposed)
            return;
        const cIn = this.proj.xzToTile(camX, camZ, INNER_ZOOM);
        const cOut = this.proj.xzToTile(camX, camZ, OUTER_ZOOM);
        const kIn = `${cIn.tx},${cIn.ty}`;
        const kOut = `${cOut.tx},${cOut.ty}`;
        if (kIn === this.lastCenterInner && kOut === this.lastCenterOuter)
            return;
        this.lastCenterInner = kIn;
        this.lastCenterOuter = kOut;
        const needed = new Set();
        const rIn = compactMobile ? 1 : 2;
        for (let dy = -rIn; dy <= rIn; dy++) {
            for (let dx = -rIn; dx <= rIn; dx++) {
                const tx = cIn.tx + dx;
                const ty = cIn.ty + dy;
                const key = `${INNER_ZOOM}/${tx}/${ty}`;
                needed.add(key);
                this.createTile(INNER_ZOOM, tx, ty);
            }
        }
        const rOut = compactMobile ? 2 : 3;
        for (let dy = -rOut; dy <= rOut; dy++) {
            for (let dx = -rOut; dx <= rOut; dx++) {
                const tx = cOut.tx + dx;
                const ty = cOut.ty + dy;
                const key = `${OUTER_ZOOM}/${tx}/${ty}`;
                needed.add(key);
                this.createTile(OUTER_ZOOM, tx, ty);
            }
        }
        for (const [key, entry] of this.tiles.entries()) {
            if (!needed.has(key)) {
                entry.disposed = true;
                this.group.remove(entry.mesh);
                entry.mesh.geometry.dispose();
                entry.loadedTex?.dispose();
                if (entry.mesh.material instanceof THREE.Material) {
                    entry.mesh.material.dispose();
                }
                this.tiles.delete(key);
            }
        }
        this.tileCount = this.tiles.size;
    }
    dispose() {
        this.disposed = true;
        for (const entry of this.tiles.values()) {
            entry.disposed = true;
            this.group.remove(entry.mesh);
            entry.mesh.geometry.dispose();
            entry.loadedTex?.dispose();
            if (entry.mesh.material instanceof THREE.Material) {
                entry.mesh.material.dispose();
            }
        }
        this.tiles.clear();
        this.demCache.clear();
        this.placeholderTex.dispose();
        this.scene.remove(this.group);
    }
}
function ringSignedArea(ring) {
    let area = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[j];
        const b = ring[i];
        if (a && b)
            area += (a.x - b.x) * (a.y + b.y);
    }
    return area * 0.5;
}
function classifyRings(rings) {
    const polys = [];
    let cur = null;
    for (const r of rings) {
        if (r.length < 3)
            continue;
        const area = ringSignedArea(r);
        if (Math.abs(area) < 1e-4)
            continue;
        if (area > 0) {
            cur = [r];
            polys.push(cur);
        }
        else if (cur) {
            cur.push(r);
        }
    }
    return polys;
}
class MacroBuildingStreamer {
    scene;
    proj;
    terrain;
    group = new THREE.Group();
    totalBuildings = 0;
    tileTemplate = null;
    tiles = new Map();
    buildingMat;
    roadMat;
    readyPromise;
    abortCtrl = new AbortController();
    lastCenterKey = '';
    disposed = false;
    constructor(scene, proj, terrain, sharedUniforms) {
        this.scene = scene;
        this.proj = proj;
        this.terrain = terrain;
        this.scene.add(this.group);
        this.buildingMat = createMacroBuildingMaterial(sharedUniforms);
        this.roadMat = createMacroRoadMaterial(sharedUniforms);
        this.readyPromise = this.initTileJson();
    }
    async initTileJson() {
        try {
            const resp = await fetch('https://tiles.openfreemap.org/planet', { signal: this.abortCtrl.signal });
            if (!resp.ok)
                return;
            const tj = (await resp.json());
            if (Array.isArray(tj.tiles) && tj.tiles[0]) {
                this.tileTemplate = tj.tiles[0];
            }
        }
        catch {
            // Offline / aborted gracefully
        }
    }
    buildTileBuildingsGeometry(bLayer, bounds) {
        const extent = bLayer.extent || 4096;
        const scaleX = bounds.width / extent;
        const scaleZ = bounds.depth / extent;
        const positions = [];
        const normals = [];
        const metas = [];
        let count = 0;
        for (const feat of bLayer.features) {
            if (feat.type !== 3)
                continue;
            const rawH = Number(feat.properties['render_height'] ?? feat.properties['height'] ?? 12);
            const minH = Number(feat.properties['render_min_height'] ?? 0);
            const bH = Math.max(4.5, Math.min(620, Number.isFinite(rawH) ? rawH : 12));
            const safeMinH = Number.isFinite(minH) ? Math.max(0, minH) : 0;
            const polys = classifyRings(feat.geometry);
            for (const rings of polys) {
                const outer = rings[0];
                if (!outer || outer.length < 3)
                    continue;
                const firstPt = outer[0];
                const lastPt = outer[outer.length - 1];
                const isClosed = Boolean(firstPt && lastPt && firstPt.x === lastPt.x && firstPt.y === lastPt.y);
                const nOut = outer.length - (isClosed ? 1 : 0);
                if (nOut < 3)
                    continue;
                let cx = 0;
                let cz = 0;
                for (let k = 0; k < nOut; k++) {
                    const pt = outer[k];
                    if (!pt)
                        continue;
                    cx += bounds.x0 + pt.x * scaleX;
                    cz += bounds.z0 + pt.y * scaleZ;
                }
                cx /= nOut;
                cz /= nOut;
                const groundY = this.terrain.sampleElevation(cx, cz);
                const yBot = groundY + safeMinH - 4.0;
                const yTop = groundY + bH;
                const seed = Math.abs(Math.sin(cx * 0.0173 + cz * 0.0291)) % 1.0;
                // Roof triangulation via Three.js built-in Earcut (`ShapeUtils.triangulateShape`)
                const contour = [];
                for (let k = 0; k < nOut; k++) {
                    const pt = outer[k];
                    if (pt)
                        contour.push(new THREE.Vector2(bounds.x0 + pt.x * scaleX, bounds.z0 + pt.y * scaleZ));
                }
                const holes = [];
                for (let ri = 1; ri < rings.length; ri++) {
                    const hr = rings[ri];
                    if (!hr || hr.length < 3)
                        continue;
                    const hFirst = hr[0];
                    const hLast = hr[hr.length - 1];
                    const hLen = hr.length - (hFirst && hLast && hFirst.x === hLast.x && hFirst.y === hLast.y ? 1 : 0);
                    if (hLen < 3)
                        continue;
                    const holeVecs = [];
                    for (let k = 0; k < hLen; k++) {
                        const pt = hr[k];
                        if (pt)
                            holeVecs.push(new THREE.Vector2(bounds.x0 + pt.x * scaleX, bounds.z0 + pt.y * scaleZ));
                    }
                    holes.push(holeVecs);
                }
                const allPts = [...contour];
                for (const h of holes)
                    allPts.push(...h);
                const faces = THREE.ShapeUtils.triangulateShape(contour, holes);
                for (const tri of faces) {
                    const a = allPts[tri[0] ?? 0];
                    const b = allPts[tri[1] ?? 0];
                    const c = allPts[tri[2] ?? 0];
                    if (!a || !b || !c)
                        continue;
                    positions.push(a.x, yTop, a.y, c.x, yTop, c.y, b.x, yTop, b.y);
                    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
                    metas.push(bH, seed, 1.0, bH, seed, 1.0, bH, seed, 1.0);
                }
                // Extruded vertical walls
                for (let k = 0; k < nOut; k++) {
                    const p0 = outer[k];
                    const p1 = outer[(k + 1) % nOut];
                    if (!p0 || !p1)
                        continue;
                    const x0 = bounds.x0 + p0.x * scaleX;
                    const z0 = bounds.z0 + p0.y * scaleZ;
                    const x1 = bounds.x0 + p1.x * scaleX;
                    const z1 = bounds.z0 + p1.y * scaleZ;
                    const dx = x1 - x0;
                    const dz = z1 - z0;
                    const len = Math.hypot(dx, dz);
                    if (len < 0.2)
                        continue;
                    const nx = dz / len;
                    const nz = -dx / len;
                    positions.push(x0, yBot, z0, x1, yBot, z1, x1, yTop, z1, x0, yBot, z0, x1, yTop, z1, x0, yTop, z0);
                    for (let v = 0; v < 6; v++) {
                        normals.push(nx, 0, nz);
                        metas.push(bH, seed, 0.0);
                    }
                }
                count++;
            }
        }
        if (positions.length === 0)
            return { geo: null, count: 0 };
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        geo.setAttribute('aMeta', new THREE.Float32BufferAttribute(metas, 3));
        geo.computeBoundingSphere();
        return { geo, count };
    }
    buildRoadGeometry(rLayer, bounds) {
        const extent = rLayer.extent || 4096;
        const scaleX = bounds.width / extent;
        const scaleZ = bounds.depth / extent;
        const positions = [];
        const classes = [];
        for (const feat of rLayer.features) {
            if (feat.type !== 2)
                continue;
            const cls = feat.properties['class'];
            if (cls !== 'motorway' && cls !== 'trunk' && cls !== 'primary')
                continue;
            const isMajor = cls === 'motorway' || cls === 'trunk' ? 1.0 : 0.0;
            for (const line of feat.geometry) {
                for (let k = 0; k < line.length - 1; k++) {
                    const p0 = line[k];
                    const p1 = line[k + 1];
                    if (!p0 || !p1)
                        continue;
                    const x0 = bounds.x0 + p0.x * scaleX;
                    const z0 = bounds.z0 + p0.y * scaleZ;
                    const x1 = bounds.x0 + p1.x * scaleX;
                    const z1 = bounds.z0 + p1.y * scaleZ;
                    const y0 = this.terrain.sampleElevation(x0, z0) + 3.5;
                    const y1 = this.terrain.sampleElevation(x1, z1) + 3.5;
                    positions.push(x0, y0, z0, x1, y1, z1);
                    classes.push(isMajor, isMajor);
                }
            }
        }
        if (positions.length === 0)
            return null;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('aClass', new THREE.Float32BufferAttribute(classes, 1));
        geo.computeBoundingSphere();
        return geo;
    }
    async loadTile(tx, ty) {
        const key = `${BLDG_ZOOM}/${tx}/${ty}`;
        if (this.tiles.has(key) || this.disposed)
            return;
        if (!this.tileTemplate)
            await this.readyPromise;
        if (!this.tileTemplate || this.tiles.has(key) || this.disposed)
            return;
        const entry = { key, mesh: null, roadMesh: null, bldgCount: 0, disposed: false };
        this.tiles.set(key, entry);
        const url = this.tileTemplate
            .replace('{z}', String(BLDG_ZOOM))
            .replace('{x}', String(tx))
            .replace('{y}', String(ty));
        try {
            const resp = await fetch(url, { signal: this.abortCtrl.signal });
            if (!resp.ok || entry.disposed || this.disposed)
                return;
            const buf = await resp.arrayBuffer();
            if (entry.disposed || this.disposed)
                return;
            const tile = decodeMvtTile(new Uint8Array(buf), MVT_LAYER_FILTER);
            const bounds = this.proj.tileBoundsXZ(BLDG_ZOOM, tx, ty);
            const demRes = this.terrain.fetchDemTile(tx >> 2, ty >> 2);
            if (demRes instanceof Promise)
                await demRes;
            if (entry.disposed || this.disposed)
                return;
            const bLayer = tile.layers['building'];
            if (bLayer && bLayer.features.length > 0) {
                const { geo, count } = this.buildTileBuildingsGeometry(bLayer, bounds);
                if (geo && !entry.disposed && !this.disposed) {
                    const mesh = new THREE.Mesh(geo, this.buildingMat);
                    mesh.frustumCulled = true;
                    this.group.add(mesh);
                    entry.mesh = mesh;
                    entry.bldgCount = count;
                }
            }
            const rLayer = tile.layers['transportation'];
            if (rLayer && rLayer.features.length > 0) {
                const rGeo = this.buildRoadGeometry(rLayer, bounds);
                if (rGeo && !entry.disposed && !this.disposed) {
                    const rMesh = new THREE.LineSegments(rGeo, this.roadMat);
                    rMesh.frustumCulled = true;
                    this.group.add(rMesh);
                    entry.roadMesh = rMesh;
                }
            }
            this.recountStats();
        }
        catch {
            // Ignore transient network errors or aborts cleanly
        }
    }
    recountStats() {
        let total = 0;
        for (const e of this.tiles.values()) {
            if (e.mesh)
                total += e.bldgCount;
        }
        this.totalBuildings = total;
    }
    update(camX, camZ, compactMobile) {
        if (this.disposed)
            return;
        const c = this.proj.xzToTile(camX, camZ, BLDG_ZOOM);
        const keyC = `${c.tx},${c.ty}`;
        if (keyC === this.lastCenterKey)
            return;
        this.lastCenterKey = keyC;
        const needed = new Set();
        const r = compactMobile ? 1 : 2;
        const coords = [];
        for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
                coords.push({ tx: c.tx + dx, ty: c.ty + dy, d2: dx * dx + dy * dy });
            }
        }
        coords.sort((a, b) => a.d2 - b.d2);
        for (const item of coords) {
            const k = `${BLDG_ZOOM}/${item.tx}/${item.ty}`;
            needed.add(k);
            void this.loadTile(item.tx, item.ty);
        }
        for (const [key, entry] of this.tiles.entries()) {
            if (!needed.has(key)) {
                entry.disposed = true;
                if (entry.mesh) {
                    this.group.remove(entry.mesh);
                    entry.mesh.geometry.dispose();
                }
                if (entry.roadMesh) {
                    this.group.remove(entry.roadMesh);
                    entry.roadMesh.geometry.dispose();
                }
                this.tiles.delete(key);
            }
        }
        this.recountStats();
    }
    dispose() {
        this.disposed = true;
        this.abortCtrl.abort();
        for (const entry of this.tiles.values()) {
            entry.disposed = true;
            if (entry.mesh) {
                this.group.remove(entry.mesh);
                entry.mesh.geometry.dispose();
            }
            if (entry.roadMesh) {
                this.group.remove(entry.roadMesh);
                entry.roadMesh.geometry.dispose();
            }
        }
        this.tiles.clear();
        this.buildingMat.dispose();
        this.roadMat.dispose();
        this.scene.remove(this.group);
    }
}
function buildHeroLandmarks(heroGroup, beacons, landmarks, proj, terrain) {
    // Clear prior hero meshes cleanly
    while (heroGroup.children.length > 0) {
        const child = heroGroup.children[0];
        if (!child)
            break;
        child.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
                obj.geometry.dispose();
                if (obj.material instanceof THREE.Material) {
                    const matWithMap = obj.material;
                    matWithMap.map?.dispose();
                    obj.material.dispose();
                }
            }
        });
        heroGroup.remove(child);
    }
    beacons.length = 0;
    for (const lm of landmarks) {
        const { x, z } = proj.llToXZ(lm.lat, lm.lon);
        const gy = terrain.sampleElevation(x, z);
        if (lm.heroTower === 'pingan') {
            const grp = new THREE.Group();
            grp.position.set(x, gy, z);
            const bodyGeo = new THREE.CylinderGeometry(16, 34, 540, 4);
            bodyGeo.rotateY(Math.PI / 4);
            const bodyMat = new THREE.MeshStandardMaterial({
                color: 0x8fb5d9,
                metalness: 0.62,
                roughness: 0.24,
                emissive: 0x264666,
                emissiveIntensity: 0.65,
            });
            const tower = new THREE.Mesh(bodyGeo, bodyMat);
            tower.position.y = 270;
            grp.add(tower);
            const crownGeo = new THREE.ConeGeometry(16, 60, 4);
            crownGeo.rotateY(Math.PI / 4);
            const crown = new THREE.Mesh(crownGeo, new THREE.MeshStandardMaterial({
                color: 0xaad4f5,
                metalness: 0.82,
                roughness: 0.2,
                emissive: 0x4aa8e0,
                emissiveIntensity: 0.55,
            }));
            crown.position.y = 570;
            grp.add(crown);
            heroGroup.add(grp);
        }
        else if (lm.heroTower === 'chunsun') {
            const grp = new THREE.Group();
            grp.position.set(x, gy, z);
            const pts = [];
            for (let i = 0; i <= 16; i++) {
                const t = i / 16;
                const r = 32 * Math.pow(Math.max(0.04, 1 - Math.pow(t, 2.2)), 0.52);
                pts.push(new THREE.Vector2(r, t * 392));
            }
            const geo = new THREE.LatheGeometry(pts, 24);
            const mat = new THREE.MeshStandardMaterial({
                color: 0x9ab9d4,
                metalness: 0.65,
                roughness: 0.22,
                emissive: 0x355372,
                emissiveIntensity: 0.62,
            });
            grp.add(new THREE.Mesh(geo, mat));
            heroGroup.add(grp);
        }
        else if (lm.heroTower === 'kk100') {
            const grp = new THREE.Group();
            grp.position.set(x, gy, z);
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(58, 442, 42), new THREE.MeshStandardMaterial({
                color: 0x5c728c,
                metalness: 0.7,
                roughness: 0.26,
                emissive: 0x1a2838,
                emissiveIntensity: 0.45,
            }));
            mesh.position.y = 221;
            grp.add(mesh);
            heroGroup.add(grp);
        }
        else if (lm.heroTower === 'wilshire') {
            const grp = new THREE.Group();
            grp.position.set(x, gy, z);
            const body = new THREE.Mesh(new THREE.BoxGeometry(44, 290, 62), new THREE.MeshStandardMaterial({
                color: 0x8eaed0,
                metalness: 0.62,
                roughness: 0.22,
                emissive: 0x284566,
                emissiveIntensity: 0.6,
            }));
            body.position.y = 145;
            grp.add(body);
            const spire = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 4.5, 58, 8), new THREE.MeshBasicMaterial({ color: 0xe6f4ff }));
            spire.position.set(0, 315, 0);
            grp.add(spire);
            heroGroup.add(grp);
        }
        else if (lm.heroTower === 'hollywood_sign') {
            const cvs = document.createElement('canvas');
            cvs.width = 1024;
            cvs.height = 192;
            const ctx = cvs.getContext('2d');
            if (ctx) {
                ctx.clearRect(0, 0, cvs.width, cvs.height);
                ctx.fillStyle = '#ffffff';
                ctx.font = '900 132px Impact, Arial Black, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.shadowColor = 'rgba(0,0,0,0.45)';
                ctx.shadowBlur = 10;
                ctx.fillText('HOLLYWOOD', 512, 102);
            }
            const tex = new THREE.CanvasTexture(cvs);
            tex.colorSpace = THREE.SRGBColorSpace;
            const sign = new THREE.Mesh(new THREE.PlaneGeometry(240, 45), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, alphaTest: 0.2 }));
            sign.position.set(x, gy + 28, z);
            heroGroup.add(sign);
        }
        const beaconY = gy + (lm.height || 100) + 28;
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(7.0, 12, 12), new THREE.MeshBasicMaterial({ color: lm.accentColor }));
        beacon.position.set(x, beaconY, z);
        heroGroup.add(beacon);
        beacons.push(beacon);
    }
}
export async function mountMacroCityDroneScene(config, canvas, hudRoot) {
    const platform = createPlatformBridge();
    const isCompactMobile = window.innerWidth <= 820 || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
    const rendererHandle = await createWebGPUSceneRenderer({
        canvas,
        antialias: !isCompactMobile,
        alpha: false,
        maxPixelRatio: isCompactMobile ? 1.5 : 2,
        toneMappingExposure: 1.04,
        shadowMapEnabled: false,
    });
    const renderer = rendererHandle.renderer;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(62, window.innerWidth / Math.max(1, window.innerHeight), 3.0, 55000);
    const sharedUniforms = createMacroSharedUniforms();
    const sunLight = new THREE.DirectionalLight(0xffcf99, 1.8);
    scene.add(sunLight);
    const hemiLight = new THREE.HemisphereLight(0x88b4e8, 0x263246, 0.92);
    scene.add(hemiLight);
    const skyGeo = new THREE.SphereGeometry(46000, 32, 20);
    const skyMat = createMacroSkyMaterial(sharedUniforms);
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.frustumCulled = false;
    scene.add(skyMesh);
    const proj = new LocalGeoProjection(config.originLat, config.originLon);
    const terrain = new MacroTerrainStreamer(scene, proj, sharedUniforms);
    const buildings = new MacroBuildingStreamer(scene, proj, terrain, sharedUniforms);
    const heroGroup = new THREE.Group();
    scene.add(heroGroup);
    const beacons = [];
    const course = new AerialRingCourse(scene);
    const ringCoords = config.ringWaypoints.map((wp) => {
        const xz = proj.llToXZ(wp.lat, wp.lon);
        return [xz.x, wp.alt, xz.z];
    });
    course.load(ringCoords, 52, false);
    const audio = new DroneAudioEngine();
    let hud = null;
    const controller = new DroneFlightController(camera, canvas, {
        profile: 'macro-city',
        baseFov: 62,
        getTerrainHeight: (x, z) => terrain.sampleElevation(x, z),
        onModeAutoExit: () => hud?.setModeLabel(controller.mode),
    });
    const applyTimeOfDay = (todKey) => {
        const p = TOD_PRESETS[todKey];
        const phi = THREE.MathUtils.degToRad(90 - p.sunElevation);
        const theta = THREE.MathUtils.degToRad(p.sunAzimuth);
        const sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta).normalize();
        sharedUniforms.uSunDir.value.copy(sunDir);
        sharedUniforms.uSunColor.value.setRGB(p.sunColor[0], p.sunColor[1], p.sunColor[2]);
        sharedUniforms.uAmbientColor.value.setRGB(p.ambientColor[0], p.ambientColor[1], p.ambientColor[2]);
        sharedUniforms.uFogColor.value.set(p.fogColor);
        sharedUniforms.uSkyZenith.value.set(p.skyZenith);
        sharedUniforms.uFogDensity.value = p.fogDensity;
        sharedUniforms.uNightFactor.value = p.nightFactor;
        sharedUniforms.uSatTint.value.setRGB(p.satTint[0], p.satTint[1], p.satTint[2]);
        sharedUniforms.uSatBright.value = p.satBright;
        sunLight.position.copy(sunDir).multiplyScalar(8000);
        sunLight.color.setRGB(p.sunColor[0], p.sunColor[1], p.sunColor[2]);
        sunLight.intensity = p.sunIntensity;
        hemiLight.intensity = p.nightFactor > 0.7 ? 0.45 : 0.92;
        scene.background = new THREE.Color(p.fogColor);
    };
    applyTimeOfDay(config.defaultTod);
    const spawnXZ = proj.llToXZ(config.spawn.lat, config.spawn.lon);
    controller.setSpawnPose({
        position: [spawnXZ.x, config.spawn.alt, spawnXZ.z],
        yawDeg: config.spawn.yawDeg,
        pitchDeg: config.spawn.pitchDeg,
    });
    let disposed = false;
    let paused = false;
    let currentFps = 60;
    let fpsFrames = 0;
    let fpsLast = performance.now();
    let lastTime = fpsLast;
    const captureCleanSnapshot = () => {
        audio.playShutter();
        platform.triggerHaptic('light');
        hud?.flashShutter();
        const prevVis = course.group.visible;
        course.group.visible = false;
        renderer.render(scene, camera);
        const dataUrl = canvas.toDataURL('image/png');
        course.group.visible = prevVis;
        const a = document.createElement('a');
        const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        a.download = `mocklife-${config.id}-${ts}.png`;
        a.href = dataUrl;
        a.click();
        hud?.showToast('已保存全城高空航拍抓拍', 2000);
    };
    const jumpToLandmark = (lmId) => {
        const lm = config.landmarks.find((x) => x.id === lmId);
        if (!lm)
            return;
        const xz = proj.llToXZ(lm.spawnLat, lm.spawnLon);
        controller.flyToPose({
            position: [xz.x, lm.spawnAlt, xz.z],
            yawDeg: lm.yawDeg,
            pitchDeg: lm.pitchDeg,
            instant: true,
        });
        terrain.update(xz.x, xz.z, isCompactMobile);
        buildings.update(xz.x, xz.z, isCompactMobile);
        hud?.showToast(`已飞抵：${lm.name}`, 1800);
    };
    hud = new DroneSpatialHud({
        root: hudRoot,
        title: config.name,
        locationLabel: config.locationLabel,
        subtitle: config.subtitle,
        credit: config.credit,
        showRadar: true,
        showTodSwitcher: true,
        defaultTod: config.defaultTod,
        quickViews: config.landmarks.map((lm) => ({
            id: lm.id,
            label: lm.radarLabel,
            accentColor: lm.accentColor,
        })),
        onCycleMode: () => controller.cycleMode(),
        onSelectQuickView: jumpToLandmark,
        onSelectTod: (tod) => {
            applyTimeOfDay(tod);
            hud?.showToast(`已切换时相：${TOD_PRESETS[tod].label}`, 1400);
        },
        onToggleRings: () => {
            course.setEnabled(!course.enabled);
            return course.enabled;
        },
        onReturnHome: () => {
            controller.startReturnHome();
            hud?.showToast('正在返回起飞航点…', 1600);
        },
        onToggleAudio: () => audio.toggle(),
        onSnapshot: captureCleanSnapshot,
        onTouchStick: (s, f) => controller.setTouchStick(s, f),
        onTouchClimb: (d) => controller.setTouchClimb(d),
    });
    hud.setModeLabel(controller.mode);
    const cleanPreview = new URLSearchParams(window.location.search).get('clean') === '1';
    if (cleanPreview) {
        course.setEnabled(false);
        hud.setRingsActive(false);
        hud.toggleHud(true);
        hudRoot.style.display = 'none';
    }
    else {
        hud.showToast(`正在流式载入 ${config.shortName} 卫星地形与 3D 城市群…`, 2800);
    }
    terrain.update(spawnXZ.x, spawnXZ.z, isCompactMobile);
    buildings.update(spawnXZ.x, spawnXZ.z, isCompactMobile);
    buildHeroLandmarks(heroGroup, beacons, config.landmarks, proj, terrain);
    void terrain.ensureDemForArea(spawnXZ.x, spawnXZ.z).then(() => {
        if (!disposed) {
            buildHeroLandmarks(heroGroup, beacons, config.landmarks, proj, terrain);
        }
    });
    const drawRadar = (droneX, droneZ, yawRad) => {
        const cvs = hud?.radarCanvas;
        const ctx = hud?.radarCtx;
        if (!cvs || !ctx || hud?.hudHidden)
            return;
        const w = cvs.width;
        const h = cvs.height;
        const cx = w * 0.5;
        const cy = h * 0.5;
        const scale = (w * 0.45) / 8500;
        ctx.clearRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(216, 179, 106, 0.22)';
        ctx.lineWidth = 1;
        for (const frac of [0.34, 0.68, 0.96]) {
            ctx.beginPath();
            ctx.arc(cx, cy, w * 0.46 * frac, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(cx, 6);
        ctx.lineTo(cx, h - 6);
        ctx.moveTo(6, cy);
        ctx.lineTo(w - 6, cy);
        ctx.stroke();
        if (course.enabled) {
            course.allRings.forEach((r, idx) => {
                const rx = cx + (r.basePos.x - droneX) * scale;
                const ry = cy + (r.basePos.z - droneZ) * scale;
                if (rx < 4 || rx > w - 4 || ry < 4 || ry > h - 4)
                    return;
                ctx.strokeStyle = r.cleared ? '#6dd49f' : idx === course.activeIdx ? '#e5c176' : 'rgba(159, 188, 216, 0.6)';
                ctx.lineWidth = idx === course.activeIdx ? 2 : 1.1;
                ctx.beginPath();
                ctx.arc(rx, ry, idx === course.activeIdx ? 5 : 3.2, 0, Math.PI * 2);
                ctx.stroke();
            });
        }
        for (const lm of config.landmarks) {
            const xz = proj.llToXZ(lm.lat, lm.lon);
            const rx = cx + (xz.x - droneX) * scale;
            const ry = cy + (xz.z - droneZ) * scale;
            if (rx < 6 || rx > w - 6 || ry < 6 || ry > h - 6)
                continue;
            ctx.fillStyle = lm.accentColor;
            ctx.beginPath();
            ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
            ctx.font = '10px -apple-system, BlinkMacSystemFont, sans-serif';
            const tx = rx > w - 44 ? rx - 36 : rx + 5;
            ctx.fillText(lm.radarLabel, tx, ry + 3);
        }
        const radHeading = -yawRad - Math.PI * 0.5;
        ctx.fillStyle = 'rgba(216, 179, 106, 0.24)';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, 30, radHeading - 0.44, radHeading + 0.44);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
        ctx.fill();
    };
    const onResize = () => {
        if (disposed)
            return;
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        if (paused)
            renderer.render(scene, camera);
    };
    const onKeyDown = (e) => {
        if (disposed || paused)
            return;
        const tgt = e.target;
        if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA'))
            return;
        if (e.code === 'Tab') {
            e.preventDefault();
            hud?.setModeLabel(controller.cycleMode());
        }
        else if (e.code === 'KeyP') {
            captureCleanSnapshot();
        }
        else if (e.code === 'KeyR') {
            controller.startReturnHome();
            hud?.showToast('正在返回起飞航点…', 1600);
        }
        else if (e.code === 'KeyG') {
            course.setEnabled(!course.enabled);
            hud?.setRingsActive(course.enabled);
        }
        else if (e.code === 'KeyH') {
            hud?.toggleHud();
        }
        else if (e.code === 'KeyM') {
            hud?.setAudioActive(audio.toggle());
        }
    };
    const setPaused = (next) => {
        if (paused === next)
            return;
        paused = next;
        controller.setPaused(paused);
        audio.setPaused(paused);
        if (!paused) {
            lastTime = performance.now();
        }
    };
    const onVisibility = () => {
        setPaused(document.hidden);
    };
    const onMessage = (ev) => {
        const data = ev.data;
        if (!data || typeof data !== 'object')
            return;
        if (data.type === 'ml-set-muted') {
            audio.setHostMuted(Boolean(data.muted));
            hud?.setAudioActive(audio.isAudible);
        }
        else if (data.type === 'ml-set-paused') {
            setPaused(Boolean(data.paused));
        }
        else if (data.type === 'ml-stream-dispose') {
            handle.dispose();
        }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('message', onMessage);
    renderer.setAnimationLoop((now) => {
        if (disposed || paused)
            return;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        const tSec = now * 0.001;
        fpsFrames++;
        if (now - fpsLast >= 500) {
            currentFps = Math.round((fpsFrames * 1000) / (now - fpsLast));
            fpsFrames = 0;
            fpsLast = now;
        }
        const step = controller.update(dt);
        audio.update(step.speedNorm, step.climbRate, controller.isFastMode);
        skyMesh.position.copy(camera.position);
        terrain.update(controller.position.x, controller.position.z, isCompactMobile);
        buildings.update(controller.position.x, controller.position.z, isCompactMobile);
        for (let i = 0; i < beacons.length; i++) {
            const b = beacons[i];
            if (b)
                b.scale.setScalar(0.85 + 0.3 * Math.sin(tSec * 2.8 + i));
        }
        const ringGuide = course.update(dt, tSec, controller.position, camera, 1.0, (cnt, tot, done) => {
            audio.playRingChime(cnt - 1);
            controller.triggerBoost();
            platform.triggerHaptic('medium');
            hud?.showToast(done ? `全城航线通关 · 用时 ${course.elapsedSec.toFixed(1)}s` : `通过高空航点 ${cnt}/${tot}`, done ? 3000 : 1400);
        }, 1.35);
        const ll = proj.xzToLL(controller.position.x, controller.position.z);
        const gpsText = `${Math.abs(ll.lat).toFixed(3)}°${ll.lat >= 0 ? 'N' : 'S'} ${Math.abs(ll.lon).toFixed(3)}°${ll.lon >= 0 ? 'E' : 'W'} · ${buildings.totalBuildings.toLocaleString()} 栋建筑`;
        hud?.updateTelemetry({
            altitudeLabel: `海拔 ${Math.round(controller.position.y)}m · 离地 ${Math.round(step.agl)}m`,
            speedLabel: `${Math.round(step.speed * 3.6)} km/h`,
            yawRad: controller.yaw,
            pitchRad: controller.pitch,
            extraText: gpsText,
            ringsCleared: course.completedCount,
            ringsTotal: course.totalCount,
            ringsEnabled: course.enabled,
            ringGuide,
        });
        drawRadar(controller.position.x, controller.position.z, controller.yaw);
        renderer.render(scene, camera);
    });
    const getState = () => ({
        sceneId: config.id,
        backend: rendererHandle.backend,
        position: [
            Number(controller.position.x.toFixed(2)),
            Number(controller.position.y.toFixed(2)),
            Number(controller.position.z.toFixed(2)),
        ],
        yaw: Number(controller.yaw.toFixed(3)),
        pitch: Number(controller.pitch.toFixed(3)),
        mode: controller.mode,
        paused,
        hudHidden: Boolean(hud?.hudHidden),
        ringsEnabled: course.enabled,
        ringsCleared: course.completedCount,
        ringsTotal: course.totalCount,
        fps: currentFps,
        streamStats: {
            buildings: buildings.totalBuildings,
            terrainTiles: terrain.tileCount,
        },
    });
    const handle = {
        pause: () => setPaused(true),
        resume: () => setPaused(false),
        setMuted: (muted) => {
            audio.setHostMuted(muted);
            hud?.setAudioActive(audio.isAudible);
        },
        toggleHud: (forceHidden) => hud?.toggleHud(forceHidden) ?? false,
        captureCanvas: () => {
            if (disposed)
                return null;
            renderer.render(scene, camera);
            return canvas;
        },
        getState,
        dispose: () => {
            if (disposed)
                return;
            disposed = true;
            renderer.setAnimationLoop(null);
            window.removeEventListener('resize', onResize);
            window.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('visibilitychange', onVisibility);
            window.removeEventListener('message', onMessage);
            controller.dispose();
            audio.dispose();
            course.dispose();
            hud?.dispose();
            terrain.dispose();
            buildings.dispose();
            buildHeroLandmarks(heroGroup, beacons, [], proj, terrain);
            scene.remove(heroGroup);
            skyGeo.dispose();
            skyMat.dispose();
            renderer.dispose();
            if (window.__MOCKLIFE_DRONE__)
                delete window.__MOCKLIFE_DRONE__;
        },
    };
    window.__MOCKLIFE_DRONE__ = {
        getState,
        setPose: (x, y, z, yaw, pitch) => {
            controller.position.set(x, y, z);
            controller.yaw = yaw;
            controller.pitch = pitch;
            controller.velocity.set(0, 0, 0);
            controller.applyToCamera();
            terrain.update(x, z, isCompactMobile);
            buildings.update(x, z, isCompactMobile);
            renderer.render(scene, camera);
        },
        jumpToView: jumpToLandmark,
        toggleHud: (forceHidden) => handle.toggleHud(forceHidden),
        toggleRings: (flag) => {
            course.setEnabled(flag);
            hud?.setRingsActive(flag);
        },
    };
    return handle;
}
