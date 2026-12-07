import * as THREE from 'three/webgpu';
import { abs, cameraPosition, clamp, cos, dot, exp, float, floor, Fn, fract, length, max, min, mix, normalLocal, normalize, positionLocal, positionWorld, pow, sin, smoothstep, step, uniform, vec2, vec3, } from 'three/tsl';
function makeToonGradient(steps) {
    const data = new Uint8Array(steps.length * 4);
    for (let i = 0; i < steps.length; i++) {
        const stepVal = steps[i] ?? 1.0;
        const v = Math.round(stepVal * 255);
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
export const TOON_GRADIENT_3 = makeToonGradient([0.44, 0.78, 1.0]);
export const TOON_GRADIENT_4 = makeToonGradient([0.36, 0.62, 0.86, 1.0]);
export const TOON_GRADIENT_SOFT = makeToonGradient([0.55, 0.8, 0.95, 1.0]);
const outlineMaterialCache = new Map();
export function getInkOutlineMaterial(thickness = 0.025, colorHex = 0x261d34) {
    const key = `${thickness.toFixed(4)}_${colorHex}`;
    const cached = outlineMaterialCache.get(key);
    if (cached)
        return cached;
    const uThickness = uniform(thickness);
    const uColor = uniform(new THREE.Color(colorHex));
    const mat = new THREE.MeshBasicNodeMaterial({
        side: THREE.BackSide,
    });
    mat.positionNode = positionLocal.add(normalize(normalLocal).mul(uThickness));
    mat.colorNode = uColor;
    mat.uniforms = {
        uThickness: uThickness,
        uColor: uColor,
    };
    outlineMaterialCache.set(key, mat);
    return mat;
}
export function addInkOutline(mesh, thickness = 0.022, colorHex = 0x261d34) {
    const outline = new THREE.Mesh(mesh.geometry, getInkOutlineMaterial(thickness, colorHex));
    outline.name = `${mesh.name || 'mesh'}_ink_outline`;
    outline.renderOrder = -1;
    outline.castShadow = false;
    outline.receiveShadow = false;
    outline.raycast = () => { }; // Never block gameplay clicks!
    mesh.add(outline);
    return outline;
}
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
function skyHash(p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453123));
}
function skyNoise(p) {
    const i = floor(p);
    const f0 = fract(p);
    const f = f0.mul(f0).mul(vec2(3.0, 3.0).sub(f0.mul(2.0)));
    const a = skyHash(i);
    const b = skyHash(i.add(vec2(1.0, 0.0)));
    const c = skyHash(i.add(vec2(0.0, 1.0)));
    const d = skyHash(i.add(vec2(1.0, 1.0)));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
function skyFbm(p) {
    const n0 = skyNoise(p).mul(0.5);
    const n1 = skyNoise(p.mul(2.03)).mul(0.25);
    const n2 = skyNoise(p.mul(4.1209)).mul(0.125);
    const n3 = skyNoise(p.mul(8.365427)).mul(0.0625);
    return n0.add(n1).add(n2).add(n3);
}
function oceanHash21(p) {
    const q0 = fract(p.mul(vec2(123.34, 456.21)));
    const q = q0.add(dot(q0, q0.add(45.32)));
    return fract(q.x.mul(q.y));
}
function oceanNoise(p) {
    const i = floor(p);
    const f0 = fract(p);
    const f = f0.mul(f0).mul(vec2(3.0, 3.0).sub(f0.mul(2.0)));
    const a = oceanHash21(i);
    const b = oceanHash21(i.add(vec2(1.0, 0.0)));
    const c = oceanHash21(i.add(vec2(0.0, 1.0)));
    const d = oceanHash21(i.add(vec2(1.0, 1.0)));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
/**
 * Custom TSL Anime Coastal Sky Dome NodeMaterial
 * Supports Shonan Golden Sunset (Bunny Girl Senpai / TARI TARI),
 * Clear Summer Afternoon, and Blue-Hour Dusk with cel-painted clouds & twilight stars.
 */
export function createAnimeSkyMaterial() {
    const uTime = uniform(0);
    const uSunDir = uniform(new THREE.Vector3(-0.82, 0.22, -0.52).normalize());
    const uZenithColor = uniform(new THREE.Color('#273578'));
    const uUpperMidColor = uniform(new THREE.Color('#8e518d'));
    const uMidSkyColor = uniform(new THREE.Color('#f47c5d'));
    const uHorizonColor = uniform(new THREE.Color('#ffd48d'));
    const uSunColor = uniform(new THREE.Color('#fff9db'));
    const uSunHaloColor = uniform(new THREE.Color('#ffaa5b'));
    const uCloudTint = uniform(new THREE.Color('#ffe2b8'));
    const uCloudShadow = uniform(new THREE.Color('#7a4d7d'));
    const uStarIntensity = uniform(0.18);
    const skyColorFn = Fn(() => {
        const dir = normalize(positionWorld);
        const h = clamp(dir.y, 0.0, 1.0);
        // 4-stop anime sky gradient
        const g1 = mix(uHorizonColor, uMidSkyColor, smoothstep(0.0, 0.17, h));
        const g2 = mix(g1, uUpperMidColor, smoothstep(0.14, 0.42, h));
        const g3 = mix(g2, uZenithColor, smoothstep(0.38, 0.85, h));
        // Warm sunset horizon glow strongest toward sun azimuth
        const sunDirN = normalize(uSunDir);
        const dirXZ = normalize(vec3(dir.x, 0.0, dir.z).add(vec3(1e-5, 0.0, 0.0)));
        const sunXZ = normalize(vec3(sunDirN.x, 0.0, sunDirN.z).add(vec3(1e-5, 0.0, 0.0)));
        const sunAzimuthAlign = max(dot(dirXZ, sunXZ), 0.0);
        const horizonGlow = exp(abs(dir.y).mul(-8.0)).mul(float(0.45).add(pow(sunAzimuthAlign, 2.0).mul(0.55)));
        const colWithGlow = mix(g3, uHorizonColor.mul(1.12), clamp(horizonGlow.mul(0.58), 0.0, 1.0));
        // Painted anime cloud wisps & twilight streaks
        const safeY = max(dir.y, 0.0);
        const skyUV = vec2(dir.x, dir.z)
            .div(safeY.add(0.24))
            .mul(1.3)
            .add(vec2(uTime.mul(0.0035), uTime.mul(-0.0018)));
        const n = skyFbm(skyUV.mul(1.55));
        const n2 = skyFbm(skyUV.mul(3.1).sub(vec2(uTime.mul(0.005), 0.0)));
        const cloudVal = n.mul(0.72).add(n2.mul(0.28));
        const bandMask = smoothstep(0.02, 0.14, dir.y).mul(float(1.0).sub(smoothstep(0.45, 0.82, dir.y)));
        const wisp = smoothstep(0.5, 0.72, cloudVal).mul(bandMask);
        const wispStep = smoothstep(0.12, 0.28, wisp)
            .mul(0.55)
            .add(smoothstep(0.42, 0.6, wisp).mul(0.45));
        const litFactor = smoothstep(0.28, 0.72, cloudVal.add(sunAzimuthAlign.mul(0.28)));
        const wispCol = mix(uCloudShadow, uCloudTint, litFactor);
        const colWithClouds = mix(colWithGlow, wispCol, wispStep.mul(0.68));
        // Subtle anime twilight stars near zenith
        const starCell = floor(vec2(dir.x, dir.z).div(safeY.add(0.1)).mul(110.0));
        const sRand = skyHash(starCell);
        const isStar = step(0.992, sRand)
            .mul(step(0.01, uStarIntensity))
            .mul(step(0.22, dir.y));
        const twinkle = float(0.6).add(sin(uTime.mul(2.5).add(sRand.mul(80.0))).mul(0.4));
        const starMask = smoothstep(0.22, 0.55, dir.y)
            .mul(uStarIntensity)
            .mul(twinkle)
            .mul(isStar);
        const colWithStars = colWithClouds.add(vec3(1.0, 0.97, 0.88).mul(starMask));
        // Radiant anime sun disc & bloom halo
        const sunDot = max(dot(dir, sunDirN), 0.0);
        const sunHalo = pow(sunDot, 7.0)
            .mul(0.36)
            .add(pow(sunDot, 48.0).mul(0.55));
        const sunDisc = smoothstep(0.9972, 0.999, sunDot);
        const colWithHalo = colWithStars.add(uSunHaloColor.mul(sunHalo));
        return mix(colWithHalo, uSunColor.mul(1.25), sunDisc);
    });
    const mat = new THREE.MeshBasicNodeMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
    });
    mat.colorNode = skyColorFn();
    mat.uniforms = {
        uTime: uTime,
        uSunDir: uSunDir,
        uZenithColor: uZenithColor,
        uUpperMidColor: uUpperMidColor,
        uMidSkyColor: uMidSkyColor,
        uHorizonColor: uHorizonColor,
        uSunColor: uSunColor,
        uSunHaloColor: uSunHaloColor,
        uCloudTint: uCloudTint,
        uCloudShadow: uCloudShadow,
        uStarIntensity: uStarIntensity,
    };
    return mat;
}
/**
 * Custom TSL Anime Sagami Bay Ocean NodeMaterial
 * Dual-shoreline foam around both Shichirigahama mainland beach AND Enoshima Island,
 * stepped cel-shaded water colors, and sparkling sunset/summer sun glints.
 */
export function createAnimeOceanMaterial() {
    const uTime = uniform(0);
    const uSunDir = uniform(new THREE.Vector3(-0.82, 0.22, -0.52).normalize());
    const uShallowColor = uniform(new THREE.Color('#289eb0'));
    const uMidColor = uniform(new THREE.Color('#20508c'));
    const uDeepColor = uniform(new THREE.Color('#19285e'));
    const uFoamColor = uniform(new THREE.Color('#ffeed8'));
    const uSparkleColor = uniform(new THREE.Color('#ffdd96'));
    const uHorizonColor = uniform(new THREE.Color('#f7b585'));
    const waveDisp = sin(positionLocal.x.mul(0.13).add(uTime.mul(1.35)))
        .mul(0.11)
        .add(cos(positionLocal.z.mul(0.18).add(uTime.mul(1.65))).mul(0.09));
    const oceanColorFn = Fn(() => {
        const wp = positionWorld;
        const wpXZ = vec2(wp.x, wp.z);
        // Distance to mainland Shichirigahama curved beach (around Z = 60 + gentle curve)
        const beachZ = float(59.0)
            .add(sin(wp.x.mul(0.032)).mul(5.0))
            .sub(abs(wp.x).mul(0.04));
        const distMainland = max(0.0, beachZ.sub(wp.z));
        // Distance to Enoshima island elliptical shoreline centered at (0, -34)
        const islandRel = vec2(wp.x, wp.z.add(34.0)).div(vec2(32.0, 44.0));
        const distIsland = max(0.0, length(islandRel).sub(1.0).mul(34.0));
        const distShore = min(distMainland, distIsland);
        // Stepped cel-shaded depth bands
        const band1 = smoothstep(8.0, 32.0, distShore);
        const band2 = smoothstep(65.0, 160.0, distShore);
        const colDepth = mix(mix(uShallowColor, uMidColor, band1), uDeepColor, band2);
        // Stylized horizontal anime wave ripples
        const rippleUV = vec2(wp.x.mul(0.11).add(sin(wp.z.mul(0.07).add(uTime.mul(0.55))).mul(0.9)), wp.z.mul(0.24).add(uTime.mul(0.58)));
        const r1 = oceanNoise(rippleUV);
        const r2 = oceanNoise(rippleUV.mul(2.2).sub(vec2(uTime.mul(0.3), uTime.mul(0.45))));
        const waveCrest = smoothstep(0.62, 0.7, r1.mul(0.6).add(r2.mul(0.4)));
        const colRipples = mix(colDepth, mix(uShallowColor, uFoamColor, 0.48), waveCrest.mul(0.38).mul(float(1.0).sub(smoothstep(140.0, 380.0, distShore))));
        // Rolling anime shoreline white/warm foam lines
        const shoreWave = sin(distShore
            .mul(0.68)
            .sub(uTime.mul(2.0))
            .add(oceanNoise(vec2(wp.x.mul(0.14), wp.z.mul(0.14).add(uTime.mul(0.2)))).mul(2.4)));
        const foamZone = float(1.0).sub(smoothstep(0.0, 15.0, distShore));
        const foamLine = smoothstep(0.56, 0.74, shoreWave).mul(foamZone);
        const edgeFoam = float(1.0)
            .sub(smoothstep(0.0, 3.0, distShore))
            .mul(float(0.76).add(sin(wp.x.mul(0.4).add(wp.z.mul(0.3)).add(uTime.mul(2.0))).mul(0.24)));
        const totalFoam = clamp(max(foamLine.mul(0.88), edgeFoam), 0.0, 1.0);
        const colFoam = mix(colRipples, uFoamColor, smoothstep(0.25, 0.55, totalFoam));
        // Sunset / summer sparkling sun reflection path
        const viewDir = normalize(cameraPosition.sub(wp));
        const nWave = normalize(vec3(oceanNoise(wpXZ.mul(0.32).add(uTime.mul(0.85))).sub(0.5).mul(0.3), 1.0, oceanNoise(wpXZ.mul(0.48).sub(uTime.mul(1.05))).sub(0.5).mul(0.3)));
        const halfVec = normalize(normalize(uSunDir).add(viewDir));
        const spec = pow(max(dot(nWave, halfVec), 0.0), 18.0);
        const fresnel = pow(float(1.0).sub(max(dot(vec3(0.0, 1.0, 0.0), viewDir), 0.0)), 3.0);
        // Luminous sky-tint Fresnel reflection
        const colFresnel = mix(colFoam, mix(uShallowColor, uHorizonColor, 0.68), fresnel.mul(0.52));
        // Twinkling anime diamond glint cells
        const g1 = oceanNoise(wpXZ.mul(0.52).add(vec2(uTime.mul(0.75), uTime.mul(-1.1))));
        const g2 = oceanNoise(wpXZ.mul(1.2).sub(vec2(uTime.mul(1.0), uTime.mul(0.65))));
        const sparkle = step(0.6, g1.mul(0.55).add(g2.mul(0.45))).mul(smoothstep(0.03, 0.24, spec));
        const sunRoad = smoothstep(0.18, 0.48, spec).mul(0.68);
        const colSparkle = mix(colFresnel, uSparkleColor, clamp(sparkle.mul(0.95).add(sunRoad), 0.0, 1.0));
        // Aerial perspective blend into horizon
        const camXZ = vec2(cameraPosition.x, cameraPosition.z);
        const distCam = length(wpXZ.sub(camXZ));
        const horizonFade = smoothstep(230.0, 680.0, distCam);
        return mix(colSparkle, uHorizonColor, horizonFade.mul(0.78));
    });
    const mat = new THREE.MeshBasicNodeMaterial({
        transparent: false,
        fog: false,
    });
    mat.positionNode = vec3(positionLocal.x, positionLocal.y.add(waveDisp), positionLocal.z);
    mat.colorNode = oceanColorFn();
    mat.uniforms = {
        uTime: uTime,
        uSunDir: uSunDir,
        uShallowColor: uShallowColor,
        uMidColor: uMidColor,
        uDeepColor: uDeepColor,
        uFoamColor: uFoamColor,
        uSparkleColor: uSparkleColor,
        uHorizonColor: uHorizonColor,
    };
    return mat;
}
