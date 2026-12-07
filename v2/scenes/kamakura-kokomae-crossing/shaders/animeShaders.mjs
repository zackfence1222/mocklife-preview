import * as THREE from 'three/webgpu';
import { abs, atan, cameraPosition, clamp, cos, dot, exp, float, floor, fract, length, max, mix, normalLocal, normalize, positionLocal, positionWorld, pow, sin, smoothstep, step, uniform, vec2, vec3, } from 'three/tsl';
// Shared 3-band & 4-band crisp anime cel-shading gradient maps (NearestFilter)
function makeToonGradient(steps) {
    const data = new Uint8Array(steps.length * 4);
    for (let i = 0; i < steps.length; i++) {
        const v = Math.round((steps[i] ?? 1) * 255);
        data[i * 4 + 0] = v;
        data[i * 4 + 1] = v;
        data[i * 4 + 2] = v;
        data[i * 4 + 3] = 255;
    }
    const tex = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
}
export const TOON_GRADIENT_3 = makeToonGradient([0.42, 0.78, 1.0]);
export const TOON_GRADIENT_4 = makeToonGradient([0.36, 0.64, 0.88, 1.0]);
export const TOON_GRADIENT_SOFT = makeToonGradient([0.52, 0.78, 0.94, 1.0]);
// Shared dark-navy anime ink outline material (TSL vertex-normal extrusion)
const outlineMaterialCache = new Map();
export function getInkOutlineMaterial(thickness = 0.025, colorHex = 0x1b263d) {
    const key = `${thickness.toFixed(4)}_${colorHex}`;
    const cached = outlineMaterialCache.get(key);
    if (cached)
        return cached;
    const uThickness = uniform(thickness);
    const uColor = uniform(new THREE.Color(colorHex));
    const mat = new THREE.MeshBasicNodeMaterial({
        side: THREE.BackSide,
        polygonOffset: true,
        polygonOffsetFactor: 2.0,
        polygonOffsetUnits: 2.0,
        fog: false,
    });
    mat.positionNode = positionLocal.add(normalize(normalLocal).mul(uThickness));
    mat.colorNode = uColor;
    mat.uniforms = {
        uThickness,
        uColor,
    };
    outlineMaterialCache.set(key, mat);
    return mat;
}
/**
 * Adds a crisp inverted-hull anime ink outline child mesh to a Mesh.
 */
export function addInkOutline(mesh, thickness = 0.022, colorHex = 0x1a253b) {
    const outline = new THREE.Mesh(mesh.geometry, getInkOutlineMaterial(thickness, colorHex));
    outline.name = `${mesh.name || 'mesh'}_ink_outline`;
    outline.renderOrder = -1;
    outline.castShadow = false;
    outline.receiveShadow = false;
    mesh.add(outline);
    return outline;
}
/**
 * Factory for crisp Japanese anime cel-shaded MeshToonMaterial.
 */
export function createAnimeToonMaterial({ color = 0xffffff, map = null, gradient = TOON_GRADIENT_3, emissive = 0x000000, emissiveIntensity = 0.0, transparent = false, opacity = 1.0, side = THREE.FrontSide, alphaTest = 0.0, } = {}) {
    return new THREE.MeshToonMaterial({
        color,
        map,
        gradientMap: gradient,
        emissive,
        emissiveIntensity,
        transparent,
        opacity,
        side,
        alphaTest,
    });
}
// ============================================================================
// TSL Procedural Noise Helpers (shared by Sky Dome & Shonan Ocean)
// ============================================================================
function tslSkyHash(p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453123));
}
function tslSkyNoise(p) {
    const i = floor(p);
    const fRaw = fract(p);
    const f = fRaw.mul(fRaw).mul(float(3.0).sub(fRaw.mul(2.0)));
    const a = tslSkyHash(i);
    const b = tslSkyHash(i.add(vec2(1.0, 0.0)));
    const c = tslSkyHash(i.add(vec2(0.0, 1.0)));
    const d = tslSkyHash(i.add(vec2(1.0, 1.0)));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
function rotate2D(p, c, s) {
    return vec2(p.x.mul(c).add(p.y.mul(s)), p.x.mul(-s).add(p.y.mul(c)));
}
// Billowy cauliflower FBM for classic Japanese anime cumulonimbus clouds
function tslBillowFbm(pIn) {
    let v = float(0.0);
    let amp = 0.52;
    let p = pIn;
    for (let i = 0; i < 5; i++) {
        const n = tslSkyNoise(p);
        const puff = float(1.0).sub(abs(n.mul(2.0).sub(1.0)));
        v = v.add(mix(n, puff.mul(puff), 0.38).mul(amp));
        // mat2(0.80, -0.60, 0.60, 0.80) * p * 2.07 + vec2(11.3, 7.1)
        p = rotate2D(p, 0.8, 0.6).mul(2.07).add(vec2(11.3, 7.1));
        amp *= 0.5;
    }
    return v;
}
function tslSmoothFbm(pIn) {
    let v = float(0.0);
    let amp = 0.5;
    let p = pIn;
    for (let i = 0; i < 4; i++) {
        v = v.add(tslSkyNoise(p).mul(amp));
        // mat2(0.80, 0.60, -0.60, 0.80) * p * 2.05 + vec2(5.2, 13.7)
        p = rotate2D(p, 0.8, -0.6).mul(2.05).add(vec2(5.2, 13.7));
        amp *= 0.5;
    }
    return v;
}
function tslCumulusDensity(azEl, drift) {
    const circle = vec2(cos(azEl.x.add(drift)), sin(azEl.x.add(drift)));
    const noiseUV = vec2(circle.x.mul(2.2).add(circle.y.mul(1.4)), azEl.y.mul(9.0).add(circle.y.mul(1.6)));
    const warp = vec2(tslSmoothFbm(noiseUV.mul(0.75).add(vec2(1.7, 3.1))), tslSmoothFbm(noiseUV.mul(0.85).add(vec2(8.3, 4.1)))).sub(0.5);
    const p = azEl.add(warp.mul(vec2(0.11, 0.065)));
    const heroTower = exp(pow(p.x.add(0.24).div(0.28), 2.0).negate()).mul(0.34);
    const midBank = exp(pow(p.x.sub(0.14).div(0.22), 2.0).negate()).mul(0.21);
    const rightBank = exp(pow(p.x.sub(0.82).div(0.32), 2.0).negate()).mul(0.24);
    const leftBank = exp(pow(p.x.add(0.96).div(0.36), 2.0).negate()).mul(0.26);
    const backBank = smoothstep(0.15, 0.95, cos(azEl.x).negate()).mul(0.2);
    const maxHeight = float(0.065).add(max(max(heroTower, midBank), max(max(rightBank, leftBank), backBank)));
    const baseCut = smoothstep(0.015, 0.052, p.y);
    const topFalloff = float(1.0).sub(smoothstep(maxHeight.mul(0.42), maxHeight, p.y));
    const detail = tslBillowFbm(noiseUV.mul(1.6).add(warp.mul(0.9)));
    const finePuff = tslBillowFbm(noiseUV.mul(3.4).add(vec2(3.1, 7.2)));
    return baseCut
        .mul(topFalloff)
        .mul(0.72)
        .add(detail.mul(0.48))
        .add(finePuff.mul(0.16))
        .sub(0.36);
}
/**
 * TSL Makoto-Shinkai / Slam-Dunk Anime Summer Sky Dome NodeMaterial
 * Features asymmetric hand-painted towering coastal cumulonimbus (入道雲) with
 * 2-sample sun self-shadowing, crisp cel-shaded contours, and high-altitude cirrus wisps.
 */
export function createAnimeSkyMaterial() {
    const uTime = uniform(0);
    const uSunDir = uniform(new THREE.Vector3(0.45, 0.52, -0.72).normalize());
    const uZenithColor = uniform(new THREE.Color('#1369e0'));
    const uMidSkyColor = uniform(new THREE.Color('#4eb4ff'));
    const uHorizonColor = uniform(new THREE.Color('#d2f4ff'));
    const uSunColor = uniform(new THREE.Color('#fff9de'));
    const uSunHaloColor = uniform(new THREE.Color('#ffe8a6'));
    const uCloudTint = uniform(new THREE.Color('#ffffff'));
    const uCloudMid = uniform(new THREE.Color('#e2f4ff'));
    const uCloudShadow = uniform(new THREE.Color('#8cbbe8'));
    const dir = normalize(positionLocal);
    const h = clamp(dir.y, 0.0, 1.0);
    const sunN = normalize(uSunDir);
    // 1. Vivid 3-stop anime summer sky gradient + horizon mist
    const skyGrad1 = mix(uHorizonColor, uMidSkyColor, smoothstep(0.0, 0.26, h));
    const skyGrad2 = mix(skyGrad1, uZenithColor, smoothstep(0.2, 0.8, h));
    const horizonGlow = exp(abs(dir.y).mul(-10.5));
    const colWithGlow = mix(skyGrad2, uHorizonColor.mul(1.05), horizonGlow.mul(0.42));
    // 2. High-altitude stretched anime cirrus wisps (upper sky)
    const cirrusDenom = max(dir.y.add(0.32), 0.1);
    const cirrusUV = vec2(dir.x, dir.z).div(cirrusDenom);
    const stretched = vec2(cirrusUV.x.mul(0.9).add(cirrusUV.y.mul(0.55)), cirrusUV.y.mul(2.4).sub(cirrusUV.x.mul(0.35)));
    const cn = tslSmoothFbm(stretched.mul(1.55).add(vec2(uTime.mul(0.003), uTime.mul(-0.0015))));
    const cn2 = tslSmoothFbm(stretched.mul(3.1).add(vec2(4.2, -2.7)));
    const wisp = smoothstep(0.57, 0.76, cn.mul(0.72).add(cn2.mul(0.28)))
        .mul(smoothstep(0.08, 0.24, dir.y))
        .mul(float(1.0).sub(smoothstep(0.55, 0.88, dir.y)));
    const wispCol = mix(uCloudMid, uCloudTint, smoothstep(0.55, 0.8, cn));
    const colWithCirrus = mix(colWithGlow, wispCol, wisp.mul(0.46));
    // 3. Hand-painted asymmetric towering coastal cumulonimbus clouds (入道雲)
    const az = atan(dir.x, dir.z.negate());
    const drift = uTime.mul(0.0045);
    const azEl = vec2(az, dir.y);
    const d = tslCumulusDensity(azEl, drift);
    const cloudBandMask = step(0.005, dir.y).mul(step(dir.y, 0.52));
    const cloudAlpha = smoothstep(0.45, 0.495, d).mul(cloudBandMask);
    const sunAz = atan(sunN.x, sunN.z.negate());
    const sunStep = normalize(vec2(sin(sunAz.sub(az)).mul(0.7), max(0.35, sunN.y))).mul(vec2(0.032, 0.024));
    const dSun = tslCumulusDensity(azEl.add(sunStep), drift);
    const selfLit = clamp(d.sub(dSun).mul(3.2).add(0.52), 0.0, 1.0);
    const heightLit = smoothstep(0.035, 0.26, dir.y);
    const lightVal = clamp(selfLit.mul(0.58).add(heightLit.mul(0.42)), 0.0, 1.0);
    const cloudCol1 = mix(uCloudShadow, uCloudMid, smoothstep(0.3, 0.44, lightVal));
    const cloudCol2 = mix(cloudCol1, uCloudTint, smoothstep(0.56, 0.68, lightVal));
    const sunAlign = max(dot(dir, sunN), 0.0);
    const silverLining = float(1.0)
        .sub(smoothstep(0.48, 0.58, d))
        .mul(pow(sunAlign, 4.0))
        .mul(0.45);
    const cloudColLit = cloudCol2.add(uSunHaloColor.mul(silverLining));
    const baseHaze = smoothstep(0.015, 0.065, dir.y);
    const cloudColFinal = mix(uHorizonColor, cloudColLit, float(0.45).add(baseHaze.mul(0.55)));
    const colWithClouds = mix(colWithCirrus, cloudColFinal, cloudAlpha);
    // 4. Crisp anime sun disc + radiant atmospheric glare halo
    const sunDot = max(dot(dir, sunN), 0.0);
    const sunHalo = pow(sunDot, 12.0).mul(0.34).add(pow(sunDot, 64.0).mul(0.48));
    const sunDisc = smoothstep(0.9975, 0.9992, sunDot);
    const colWithHalo = colWithClouds.add(uSunHaloColor.mul(sunHalo));
    const col = mix(colWithHalo, uSunColor.mul(1.25), sunDisc);
    const mat = new THREE.MeshBasicNodeMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
    });
    mat.colorNode = col;
    mat.uniforms = {
        uTime,
        uSunDir,
        uZenithColor,
        uMidSkyColor,
        uHorizonColor,
        uSunColor,
        uSunHaloColor,
        uCloudTint,
        uCloudMid,
        uCloudShadow,
    };
    return mat;
}
function tslOceanHash21(pIn) {
    const p0 = fract(pIn.mul(vec2(123.34, 456.21)));
    const p = p0.add(dot(p0, p0.add(45.32)));
    return fract(p.x.mul(p.y));
}
function tslOceanNoise(p) {
    const i = floor(p);
    const fRaw = fract(p);
    const f = fRaw.mul(fRaw).mul(float(3.0).sub(fRaw.mul(2.0)));
    const a = tslOceanHash21(i);
    const b = tslOceanHash21(i.add(vec2(1.0, 0.0)));
    const c = tslOceanHash21(i.add(vec2(0.0, 1.0)));
    const d = tslOceanHash21(i.add(vec2(1.0, 1.0)));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
/**
 * TSL Anime Shonan Ocean NodeMaterial
 * Features stepped cel-shaded turquoise-to-cobalt water bands, animated shoreline foam,
 * and iconic sparkling diamond sun glints!
 */
export function createAnimeOceanMaterial() {
    const uTime = uniform(0);
    const uSunDir = uniform(new THREE.Vector3(0.45, 0.52, -0.72).normalize());
    const uShallowColor = uniform(new THREE.Color('#2cd4df'));
    const uMidColor = uniform(new THREE.Color('#138be0'));
    const uDeepColor = uniform(new THREE.Color('#0c54ad'));
    const uFoamColor = uniform(new THREE.Color('#f7feff'));
    const uSparkleColor = uniform(new THREE.Color('#fffbe6'));
    const uHorizonColor = uniform(new THREE.Color('#c8f1ff'));
    const uShoreZ = uniform(-29.0);
    // Vertex swell displacement (gentle stylized coastal swell attenuated near shore)
    const wave = sin(positionWorld.x.mul(0.14).add(uTime.mul(1.4)))
        .mul(0.12)
        .add(cos(positionWorld.z.mul(0.22).add(uTime.mul(1.8))).mul(0.1));
    const shoreAtten = smoothstep(-26.0, -45.0, positionWorld.z);
    const displacedPos = vec3(positionLocal.x, positionLocal.y.add(wave.mul(shoreAtten)), positionLocal.z);
    // Fragment shading in world space
    const wp = positionWorld;
    const distFromShore = max(0.0, uShoreZ.sub(wp.z));
    // Stepped cel-shaded depth color bands (bright turquoise -> vivid azure -> Shonan cobalt)
    const band1 = smoothstep(14.0, 48.0, distFromShore);
    const band2 = smoothstep(110.0, 210.0, distFromShore);
    let col = mix(uShallowColor, uMidColor, band1);
    col = mix(col, uDeepColor, band2);
    // Stylized horizontal anime wave ripples (crisp cel stripes)
    const rippleUV = vec2(wp.x.mul(0.12).add(sin(wp.z.mul(0.08).add(uTime.mul(0.6))).mul(0.8)), wp.z.mul(0.28).add(uTime.mul(0.65)));
    const r1 = tslOceanNoise(rippleUV);
    const r2 = tslOceanNoise(rippleUV.mul(2.3).sub(vec2(uTime.mul(0.35), uTime.mul(0.5))));
    const waveCrest = smoothstep(0.62, 0.7, r1.mul(0.6).add(r2.mul(0.4)));
    const rippleFade = float(1.0).sub(smoothstep(180.0, 420.0, distFromShore));
    col = mix(col, mix(uShallowColor, uFoamColor, 0.52), waveCrest.mul(0.42).mul(rippleFade));
    // Rolling anime shoreline white foam lines (3 rhythmic surf bands)
    const shoreWave = sin(distFromShore
        .mul(0.65)
        .sub(uTime.mul(2.1))
        .add(tslOceanNoise(vec2(wp.x.mul(0.15), uTime.mul(0.25))).mul(2.4)));
    const foamZone = float(1.0).sub(smoothstep(0.0, 20.0, distFromShore));
    const foamLine = smoothstep(0.55, 0.72, shoreWave).mul(foamZone);
    const edgeFoam = float(1.0)
        .sub(smoothstep(0.0, 3.6, distFromShore))
        .mul(float(0.75).add(sin(wp.x.mul(0.45).add(uTime.mul(2.0))).mul(0.25)));
    const totalFoam = clamp(max(foamLine.mul(0.9), edgeFoam), 0.0, 1.0);
    col = mix(col, uFoamColor, smoothstep(0.25, 0.55, totalFoam));
    // Iconic Slam Dunk / Shonan sparkling sun glints on the sea surface
    const viewDir = normalize(cameraPosition.sub(wp));
    const wpXZ = vec2(wp.x, wp.z);
    const nWave = normalize(vec3(tslOceanNoise(wpXZ.mul(0.35).add(uTime.mul(0.9))).sub(0.5).mul(0.28), 1.0, tslOceanNoise(wpXZ.mul(0.52).sub(uTime.mul(1.1))).sub(0.5).mul(0.28)));
    const halfVec = normalize(normalize(uSunDir).add(viewDir));
    const spec = pow(max(dot(nWave, halfVec), 0.0), 14.0);
    const fresnel = pow(float(1.0).sub(max(dot(vec3(0.0, 1.0, 0.0), viewDir), 0.0)), 3.0);
    // Bright grazing sky reflection
    col = mix(col, mix(uShallowColor, uHorizonColor, 0.55), fresnel.mul(0.48));
    // Crisp twinkling anime glint cells
    const glintNoise = tslOceanNoise(wpXZ.mul(0.55).add(vec2(uTime.mul(0.8), uTime.mul(-1.2))));
    const glintNoise2 = tslOceanNoise(wpXZ.mul(1.25).sub(vec2(uTime.mul(1.1), uTime.mul(0.7))));
    const sparkle = step(0.62, glintNoise.mul(0.55).add(glintNoise2.mul(0.45))).mul(smoothstep(0.04, 0.28, spec));
    const broadGlint = smoothstep(0.24, 0.52, spec).mul(0.62);
    col = mix(col, uSparkleColor, clamp(sparkle.mul(0.95).add(broadGlint), 0.0, 1.0));
    // Aerial perspective blend into bright anime horizon
    const distCam = length(wpXZ.sub(vec2(cameraPosition.x, cameraPosition.z)));
    const horizonFade = smoothstep(520.0, 2100.0, distCam);
    col = mix(col, uHorizonColor, horizonFade.mul(0.78));
    const mat = new THREE.MeshBasicNodeMaterial({
        transparent: false,
        fog: false,
    });
    mat.positionNode = displacedPos;
    mat.colorNode = col;
    mat.uniforms = {
        uTime,
        uSunDir,
        uShallowColor,
        uMidColor,
        uDeepColor,
        uFoamColor,
        uSparkleColor,
        uHorizonColor,
        uShoreZ,
    };
    return mat;
}
