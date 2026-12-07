import * as THREE from 'three/webgpu';
import { abs, cameraPosition, clamp, dot, exp, float, floor, fract, length, max, mix, normalLocal, normalize, positionLocal, positionWorld, pow, reflect, sin, smoothstep, step, uniform, uv, vec2, vec3, } from 'three/tsl';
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
export const TOON_GRADIENT_3 = makeToonGradient([0.46, 0.78, 1.0]);
export const TOON_GRADIENT_4 = makeToonGradient([0.36, 0.62, 0.85, 1.0]);
export const TOON_GRADIENT_SOFT = makeToonGradient([0.56, 0.82, 0.96, 1.0]);
export const TOON_GRADIENT_FOLIAGE = makeToonGradient([0.42, 0.72, 0.92, 1.0]);
// Procedural TSL 2D hash & value noise helpers (shared by sky dome & pond water)
function tslHash2D(p, scale = 43758.5453123) {
    return fract(sin(dot(p, vec2(127.1, 311.7))).mul(scale));
}
function tslNoise2D(p, scale = 43758.5453123) {
    const i = floor(p);
    const fRaw = fract(p);
    const f = fRaw.mul(fRaw).mul(vec2(3.0, 3.0).sub(fRaw.mul(2.0)));
    const a = tslHash2D(i, scale);
    const b = tslHash2D(i.add(vec2(1.0, 0.0)), scale);
    const c = tslHash2D(i.add(vec2(0.0, 1.0)), scale);
    const d = tslHash2D(i.add(vec2(1.0, 1.0)), scale);
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
function tslFbm4(pInit) {
    let p = pInit;
    let v = float(0.0);
    let amp = 0.52;
    for (let i = 0; i < 4; i++) {
        v = v.add(tslNoise2D(p).mul(amp));
        p = p.mul(2.04).add(vec2(1.7, 9.2));
        amp *= 0.48;
    }
    return v;
}
const outlineMaterialCache = new Map();
export function getInkOutlineMaterial(thickness = 0.022, colorHex = 0x162621) {
    const key = `${thickness.toFixed(4)}_${colorHex}`;
    const cached = outlineMaterialCache.get(key);
    if (cached)
        return cached;
    const uThickness = uniform(thickness);
    const uColor = uniform(new THREE.Color(colorHex));
    const mat = new THREE.MeshBasicNodeMaterial({
        side: THREE.BackSide,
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
export function addInkOutline(mesh, thickness = 0.018, colorHex = 0x162621) {
    const outline = new THREE.Mesh(mesh.geometry, getInkOutlineMaterial(thickness, colorHex));
    outline.name = `${mesh.name || 'mesh'}_ink_outline`;
    outline.renderOrder = -1;
    outline.castShadow = false;
    outline.receiveShadow = false;
    outline.raycast = () => { };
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
/**
 * Custom TSL Makoto Shinkai Rain-to-Sunbreak Anime Sky Dome (WebGPU-first / WebGL2 fallback)
 * Smoothly interpolates from June monsoon overcast (uSunlight = 0)
 * to radiant sun-shower sky with silver-lined cumulonimbus & subtle rainbow (uSunlight = 1).
 */
export function createAnimeRainSkyMaterial() {
    const uTime = uniform(0);
    const uSunlight = uniform(0.12);
    const uSunDir = uniform(new THREE.Vector3(0.42, 0.56, -0.71).normalize());
    const dir = normalize(positionWorld);
    const h = clamp(dir.y, 0.0, 1.0);
    const s = clamp(uSunlight, 0.0, 1.0);
    const sunDirNorm = normalize(uSunDir);
    // Rainy overcast emerald-slate palette vs radiant Shinkai cerulean sun-break
    const rainZenith = vec3(0.28, 0.40, 0.48);
    const rainMid = vec3(0.50, 0.63, 0.67);
    const rainHoriz = vec3(0.72, 0.83, 0.80);
    const sunZenith = vec3(0.11, 0.46, 0.88);
    const sunMid = vec3(0.42, 0.78, 0.98);
    const sunHoriz = vec3(0.88, 0.97, 0.94);
    const zenith = mix(rainZenith, sunZenith, s);
    const midSky = mix(rainMid, sunMid, s);
    const horiz = mix(rainHoriz, sunHoriz, s);
    let col = mix(horiz, midSky, smoothstep(0.0, 0.38, h));
    col = mix(col, zenith, smoothstep(0.32, 0.88, h));
    // Layered cel-painted anime clouds (above horizon)
    const cloudPlaneUV = dir.xz
        .div(max(dir.y, 0.0).add(0.24))
        .mul(1.15)
        .add(vec2(uTime.mul(0.008), uTime.mul(-0.005)));
    const c1 = tslFbm4(cloudPlaneUV.mul(1.6));
    const c2 = tslFbm4(cloudPlaneUV.mul(3.1).add(vec2(4.2, -1.8)));
    const cloudVal = c1.mul(0.68).add(c2.mul(0.32));
    const threshold = mix(0.34, 0.56, s);
    const cloudMask = smoothstep(threshold, threshold.add(0.14), cloudVal)
        .mul(smoothstep(0.01, 0.16, dir.y))
        .mul(step(0.01, dir.y));
    const sunDot = max(dot(dir, sunDirNorm), 0.0);
    const lit = smoothstep(0.45, 0.72, c1.add(sunDot.mul(0.22)));
    const rainCloudDark = vec3(0.44, 0.55, 0.60);
    const rainCloudLit = vec3(0.76, 0.84, 0.85);
    const sunCloudDark = vec3(0.68, 0.82, 0.95);
    const sunCloudLit = vec3(1.0, 0.99, 0.94);
    const celBlend = step(0.48, lit).mul(0.65).add(lit.mul(0.35));
    const cloudCol = mix(mix(rainCloudDark, sunCloudDark, s), mix(rainCloudLit, sunCloudLit, s), celBlend).add(vec3(1.0, 0.94, 0.76).mul(pow(sunDot, 5.0)).mul(s.mul(0.55).add(0.25)));
    col = mix(col, cloudCol, cloudMask.mul(mix(0.84, 0.72, s)));
    // Sun disc & warm atmospheric bloom
    const sunDisc = smoothstep(0.9965, 0.9992, sunDot);
    const sunGlow = pow(sunDot, 8.0).mul(0.45).add(pow(sunDot, 42.0).mul(0.65));
    col = col.add(vec3(1.0, 0.95, 0.78).mul(sunGlow).mul(s.mul(0.86).add(0.14)));
    col = mix(col, vec3(1.0, 0.99, 0.92), sunDisc.mul(s.mul(0.75).add(0.25)));
    // Subtle post-rain anime rainbow arc in the mist when sunlight > 0.55
    const antiSun = dot(dir, sunDirNorm.negate());
    const rbDist = abs(antiSun.sub(0.74));
    const rbMask = float(1.0)
        .sub(smoothstep(0.0, 0.055, rbDist))
        .mul(smoothstep(0.55, 0.95, s))
        .mul(smoothstep(0.04, 0.22, dir.y));
    const rbT = clamp(antiSun.sub(0.69).div(0.10), 0.0, 1.0);
    const rbCol = vec3(smoothstep(0.0, 0.35, rbT).mul(float(1.0).sub(smoothstep(0.45, 0.75, rbT))), smoothstep(0.2, 0.55, rbT).mul(float(1.0).sub(smoothstep(0.7, 0.95, rbT))), smoothstep(0.5, 0.85, rbT));
    col = col.add(rbCol.mul(rbMask).mul(0.22));
    // Mist band near horizon
    const mist = exp(max(dir.y, 0.0).mul(-9.5));
    const mistCol = mix(vec3(0.68, 0.82, 0.78), vec3(0.84, 0.96, 0.91), s);
    col = mix(col, mistCol, mist.mul(0.55));
    const mat = new THREE.MeshBasicNodeMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
    });
    mat.colorNode = col;
    mat.uniforms = {
        uTime,
        uSunlight,
        uSunDir,
    };
    return mat;
}
/**
 * Custom TSL Interactive Emerald Pond Water Material (WebGPU-first / WebGL2 fallback)
 * Supports up to 16 simultaneous interactive ripple rings + ambient raindrop ripples,
 * emerald foliage reflections, submerged depth tint, and sun-break water sparkles.
 */
export function createAnimePondWaterMaterial() {
    const ripples = [];
    const rippleUniforms = [];
    for (let i = 0; i < 16; i++) {
        const v = new THREE.Vector4(999, 999, 0, 0);
        ripples.push(v);
        rippleUniforms.push(uniform(v));
    }
    const uTime = uniform(0);
    const uSunlight = uniform(0.12);
    const uRainIntensity = uniform(0.85);
    const uSunDir = uniform(new THREE.Vector3(0.42, 0.56, -0.71).normalize());
    const s = clamp(uSunlight, 0.0, 1.0);
    const wp = positionWorld.xz;
    // Subtle organic water surface undulation
    const w1 = tslNoise2D(wp.mul(0.55).add(vec2(uTime.mul(0.16), uTime.mul(0.11))), 43758.5453);
    const w2 = tslNoise2D(wp.mul(1.25).sub(vec2(uTime.mul(0.12), uTime.mul(-0.18))), 43758.5453);
    const wave = w1.mul(0.6).add(w2.mul(0.4));
    // Distance from pond center for shore shallowness
    const radial = length(wp.mul(vec2(0.115, 0.145)));
    const shore = smoothstep(0.75, 1.08, radial);
    // Emerald garden reflection base color (Makoto Shinkai deep jade-green reflection)
    const deepRain = vec3(0.08, 0.25, 0.22);
    const shallowRain = vec3(0.17, 0.42, 0.34);
    const deepSun = vec3(0.09, 0.38, 0.36);
    const shallowSun = vec3(0.22, 0.60, 0.48);
    const baseCol = mix(mix(deepRain, shallowRain, shore), mix(deepSun, shallowSun, shore), s);
    // Cel-banded reflected emerald canopy bands + sky reflection
    const viewDir = normalize(cameraPosition.sub(positionWorld));
    const upVec = vec3(0.0, 1.0, 0.0);
    const fresnel = pow(float(1.0).sub(max(dot(viewDir, upVec), 0.0)), 2.4);
    const canopyRefl = mix(vec3(0.16, 0.48, 0.30), vec3(0.26, 0.68, 0.38), s);
    const skyRefl = mix(vec3(0.60, 0.74, 0.74), vec3(0.68, 0.90, 0.98), s);
    const reflBand = smoothstep(0.32, 0.68, wave.add(sin(wp.x.mul(0.45).add(wp.y.mul(0.3))).mul(0.18)));
    const reflCol = mix(canopyRefl, skyRefl, reflBand.mul(0.55).add(fresnel.mul(0.45)));
    let col = mix(baseCol, reflCol, fresnel.mul(0.38).add(0.42));
    // Procedural ambient raindrop concentric rings across 2 tiled cell layers
    let ambAcc = float(0.0);
    for (let layer = 0; layer < 2; layer++) {
        const scale = layer === 0 ? 0.62 : 1.05;
        const p = wp.mul(scale).add(vec2(layer * 13.7, layer * 7.3));
        const cell = floor(p);
        const local = fract(p);
        const rnd = tslHash2D(cell, 43758.5453);
        const rnd2 = tslHash2D(cell.add(vec2(19.31, 19.31)), 43758.5453);
        const speed = rnd.mul(0.45).add(0.62);
        const life = fract(uTime.mul(speed).add(rnd2));
        const center = vec2(rnd.mul(0.56).add(0.22), rnd2.mul(0.56).add(0.22));
        const dist = length(local.sub(center));
        const r = life.mul(0.44);
        const ring = float(1.0)
            .sub(smoothstep(0.004, 0.028, abs(dist.sub(r))))
            .mul(float(1.0).sub(life));
        const innerRing = float(1.0)
            .sub(smoothstep(0.004, 0.022, abs(dist.sub(r.mul(0.58)))))
            .mul(float(1.0).sub(life))
            .mul(0.55);
        ambAcc = ambAcc.add(ring.add(innerRing).mul(step(0.18, rnd)));
    }
    const ambRip = clamp(ambAcc.mul(uRainIntensity).mul(step(0.02, uRainIntensity)), 0.0, 1.0);
    const ambRingCol = mix(vec3(0.74, 0.92, 0.88), vec3(0.95, 1.0, 0.96), s);
    col = mix(col, ambRingCol, ambRip.mul(0.46));
    // Interactive gameplay & tap ripples (16 slots synced via uRipples.value[i])
    let interactiveAcc = float(0.0);
    for (let i = 0; i < 16; i++) {
        const rp = rippleUniforms[i];
        const active = step(0.001, rp.w);
        const d = length(wp.sub(rp.xy));
        const mainRing = float(1.0).sub(smoothstep(0.015, 0.11, abs(d.sub(rp.z))));
        const echoRing = float(1.0)
            .sub(smoothstep(0.012, 0.075, abs(d.sub(rp.z.mul(0.66)))))
            .mul(0.6);
        interactiveAcc = interactiveAcc.add(mainRing.add(echoRing).mul(rp.w).mul(active));
    }
    const interactiveRing = clamp(interactiveAcc, 0.0, 1.35);
    const heroRingCol = mix(vec3(0.84, 0.98, 1.0), vec3(1.0, 0.96, 0.74), s);
    col = col.add(heroRingCol.mul(interactiveRing).mul(0.68));
    // Sun-break anime water sparkles (intensifies dramatically as weather clears!)
    const sparkNoise = tslNoise2D(wp.mul(3.4).add(vec2(uTime.mul(0.7), uTime.mul(-0.55))), 43758.5453);
    const spark = step(float(0.84).sub(s.mul(0.10)), sparkNoise).mul(smoothstep(0.18, 0.85, s));
    const reflView = reflect(viewDir.negate(), upVec);
    const sunAlign = pow(max(dot(reflView, normalize(uSunDir)), 0.0), 3.0);
    col = col.add(vec3(1.0, 0.97, 0.82).mul(spark).mul(sunAlign.mul(0.85).add(0.28)));
    // Soft translucent water so submerged stones & koi fish remain clearly visible!
    const alphaBase = mix(0.74, 0.56, shore);
    const alpha = clamp(alphaBase.add(interactiveRing.mul(0.22)).add(ambRip.mul(0.1)), 0.45, 0.94);
    const mat = new THREE.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
    });
    mat.colorNode = col;
    mat.opacityNode = alpha;
    mat.uniforms = {
        uTime,
        uSunlight,
        uRainIntensity,
        uSunDir,
        uRipples: { value: ripples },
    };
    return mat;
}
/**
 * Volumetric Tyndall Effect (丁达尔效应 / 耶稣光) God-Ray Material (TSL NodeMaterial)
 * Additive soft shafts piercing through the Shinjuku Gyoen emerald canopy.
 */
export function createGodRayMaterial() {
    const uTime = uniform(0);
    const uIntensity = uniform(0.0);
    const uColor = uniform(new THREE.Color('#fff4c4'));
    const vUv = uv();
    // Horizontal bell-curve soft beam edges
    const edgeX = pow(max(sin(vUv.x.mul(3.14159265)), 0.0), 1.9);
    // Vertical fade (brighter near upper canopy break, feathering softly toward pond/pavilion)
    const fadeY = smoothstep(0.0, 0.28, vUv.y).mul(float(1.0).sub(smoothstep(0.72, 1.0, vUv.y)));
    // Animated fine ray striations inside each volumetric shaft
    const streaks = float(0.68)
        .add(sin(vUv.x.mul(18.0).add(uTime.mul(0.45))).mul(0.20))
        .add(sin(vUv.x.mul(31.0).sub(uTime.mul(0.3))).mul(0.12));
    const visibleMask = step(0.005, uIntensity);
    const alpha = edgeX.mul(fadeY).mul(streaks).mul(uIntensity).mul(0.28).mul(visibleMask);
    const mat = new THREE.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
    });
    mat.colorNode = uColor;
    mat.opacityNode = alpha;
    mat.uniforms = {
        uTime,
        uIntensity,
        uColor,
    };
    return mat;
}
