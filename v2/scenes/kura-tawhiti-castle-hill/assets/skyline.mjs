// Stage 04 — T02: Real 65x65 SRTM/LINZ DEM Torlesse & Craigieburn Mountains + TSL Sky Fallback (WebGPU v3)
// Uses actual real-world elevation data (8.9km x 8.9km centered on -43.2334, 171.7224, 754.7m ASL)
// with eroded scree chutes and dramatic alpine cloud shadows matching Castle_Hill_Canterbury_NZ.jpg.
// Strictly world-locked (never moves with camera translation — passes Probe 01).
import * as THREE from 'three/webgpu';
import { positionLocal, normalize, clamp as tslClamp, mix, smoothstep as tslSmoothstep, dot, max, pow, exp, abs, vec3, color, uniform } from 'three/tsl';
import { fbm2D, smoothstep, clamp } from '../utils/noise.mjs';
import { REAL_DEM } from './kuraTawhitiDem.mjs';
export function buildSkyAndRanges(sunDirectionWorld) {
    const group = new THREE.Group();
    group.name = 'T02_far_skyline_group';
    // 1. Instant TSL Sky Dome Fallback (automatically hidden once real 2K Poly Haven HDRI loads)
    const skyGeo = new THREE.SphereGeometry(5200, 48, 28);
    const skySunUniform = uniform(sunDirectionWorld.clone().normalize());
    const dir = normalize(positionLocal);
    const h = tslClamp(dir.y, 0.0, 1.0);
    const skyGrad = mix(mix(color('#dbe0e4'), color('#6ca6dc'), tslSmoothstep(0.0, 0.25, h)), color('#275fa8'), tslSmoothstep(0.22, 0.80, h));
    const sunDot = max(dot(dir, normalize(skySunUniform)), 0.0);
    const halo = pow(sunDot, 9.0).mul(0.42).add(pow(sunDot, 64.0).mul(0.55));
    const disk = tslSmoothstep(0.99935, 0.99975, sunDot).mul(2.2);
    const horizonBand = exp(abs(dir.y).mul(-9.0)).mul(pow(sunDot, 2.0).mul(0.34).add(0.14));
    const skyMat = new THREE.MeshBasicNodeMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false
    });
    skyMat.colorNode = skyGrad
        .add(color('#fff0cf').mul(halo.add(disk)))
        .add(vec3(0.28, 0.20, 0.10).mul(horizonBand));
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    skyDome.name = 'T02_sky_dome';
    skyDome.frustumCulled = false;
    group.add(skyDome);
    // 2. REAL 65x65 Copernicus/SRTM DEM Mountain Range (Torlesse Range & Craigieburn Range!)
    // Subdivided to 128x128 with bilinear DEM lookup + fine alpine gully micro-erosion
    const G = REAL_DEM.grid_size;
    const span = REAL_DEM.span_m; // 8920m
    const cElev = REAL_DEM.center_elev_m; // 754.7m ASL
    const elevs = REAL_DEM.elevations;
    function sampleDem(ux, uz) {
        const gx = clamp(ux * (G - 1), 0, G - 1.001);
        const gz = clamp(uz * (G - 1), 0, G - 1.001);
        const x0 = Math.floor(gx);
        const z0 = Math.floor(gz);
        const fx = gx - x0;
        const fz = gz - z0;
        const e00 = elevs[z0 * G + x0] ?? cElev;
        const e10 = elevs[z0 * G + x0 + 1] ?? cElev;
        const e01 = elevs[(z0 + 1) * G + x0] ?? cElev;
        const e11 = elevs[(z0 + 1) * G + x0 + 1] ?? cElev;
        const a = e00 + (e10 - e00) * fx;
        const b = e01 + (e11 - e01) * fx;
        return a + (b - a) * fz;
    }
    const segs = 128;
    const rangeGeo = new THREE.PlaneGeometry(span, span, segs, segs);
    rangeGeo.rotateX(-Math.PI / 2);
    const pos = rangeGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    // Photo-calibrated Torlesse & Craigieburn colors (Castle_Hill_Canterbury_NZ.jpg)
    const colTussockFlank = new THREE.Color('#5a4d34');
    const colGreywackeScree = new THREE.Color('#8e8b84');
    const colDarkSlatePeak = new THREE.Color('#3c4352');
    const colSnowDust = new THREE.Color('#cfd8e4');
    const tmpCol = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const zLocal = pos.getZ(i); // -span/2 (North) to +span/2 (South)
        const ux = (x / span) + 0.5;
        const uz = (zLocal / span) + 0.5;
        const realRelH = sampleDem(ux, uz) - cElev;
        // Add subtle sharp alpine erosion gullies between 140m DEM samples
        const gully = (1.0 - Math.abs(fbm2D(x * 0.0045 + 1.2, zLocal * 0.0045 - 2.3, 3))) * 28.0 - 10.0;
        // Shift center to z = -100 (basin center) and tuck smoothly under local walkable terrain (r < 240m)
        const wz = zLocal - 100;
        const distFromBasin = Math.hypot(x, zLocal);
        const blend = smoothstep(185, 340, distFromBasin);
        const wy = -18.0 * (1.0 - blend) + (realRelH + gully * smoothstep(250, 900, distFromBasin)) * blend;
        pos.setXYZ(i, x, wy, wz);
        // Distinct pale greywacke scree chutes slicing down dark tussock-brown alpine flanks
        const screeChute = smoothstep(0.24, 0.56, fbm2D(x * 0.0042 + wy * 0.0025, wz * 0.0022, 3));
        const altT = clamp((wy - 80) / 580, 0, 1);
        tmpCol.copy(colTussockFlank).lerp(colGreywackeScree, screeChute * 0.78);
        tmpCol.lerp(colDarkSlatePeak, smoothstep(0.45, 0.85, altT) * (1.0 - screeChute * 0.5));
        const snowMask = smoothstep(0.74, 0.96, altT) *
            smoothstep(-0.05, 0.45, fbm2D(x * 0.005, wz * 0.005, 2));
        tmpCol.lerp(colSnowDust, snowMask * 0.75);
        // Dramatic alpine cloud-shadow bands sweeping across distant ranges (Castle_Hill_Canterbury_NZ.jpg)
        const cloudShadow = 0.42 + 0.58 * smoothstep(-0.18, 0.34, fbm2D(x * 0.00065 + 1.4, wz * 0.00065 - 0.8, 2));
        tmpCol.multiplyScalar(cloudShadow);
        colors[i * 3] = tmpCol.r;
        colors[i * 3 + 1] = tmpCol.g;
        colors[i * 3 + 2] = tmpCol.b;
    }
    rangeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    rangeGeo.computeVertexNormals();
    const rangeMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.96,
        metalness: 0.0
    });
    const rangeMesh = new THREE.Mesh(rangeGeo, rangeMat);
    rangeMesh.name = 'T02_real_dem_torlesse_craigieburn';
    rangeMesh.receiveShadow = false;
    rangeMesh.castShadow = false;
    rangeMesh.userData = {
        taskId: 'T02-distant-skyline-ring',
        evidenceRole: 'Observed (Real AWS Terrarium SRTM/LINZ DEM)',
        layerRole: 'Visual'
    };
    group.add(rangeMesh);
    return { group, skyDome, skySunUniform, rangeMesh };
}
