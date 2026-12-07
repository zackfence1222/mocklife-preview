import * as THREE from 'three/webgpu';
import { abs, atan, clamp, cos, dot, exp, float, floor, fract, max, mix, normalLocal, normalize, positionLocal, pow, select, sin, smoothstep, step, uniform, uv, vec2, vec3, } from 'three/tsl';
function makeToonGradient(steps) {
    const data = new Uint8Array(steps.length * 4);
    for (let i = 0; i < steps.length; i++) {
        const s = steps[i] ?? 1.0;
        const v = Math.round(s * 255);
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
export const TOON_GRADIENT_4 = makeToonGradient([0.38, 0.64, 0.86, 1.0]);
export const TOON_GRADIENT_SOFT = makeToonGradient([0.58, 0.82, 0.96, 1.0]);
export const TOON_GRADIENT_SKIN = makeToonGradient([0.74, 0.90, 1.0]);
const outlineMaterialCache = new Map();
export function getInkOutlineMaterial(thickness = 0.022, colorHex = 0x221833) {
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
        uThickness,
        uColor,
    };
    outlineMaterialCache.set(key, mat);
    return mat;
}
export function addInkOutline(mesh, thickness = 0.02, colorHex = 0x221833) {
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
// --- TSL Procedural 2D Value Noise & 5-Octave fBM Helpers ---
function tslHash2D(p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453123));
}
function tslNoise2D(p) {
    const i = floor(p);
    const f = fract(p);
    const u = f.mul(f).mul(vec2(3.0, 3.0).sub(f.mul(2.0)));
    const a = tslHash2D(i);
    const b = tslHash2D(i.add(vec2(1.0, 0.0)));
    const c = tslHash2D(i.add(vec2(0.0, 1.0)));
    const d = tslHash2D(i.add(vec2(1.0, 1.0)));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
function tslFbm2D(pIn) {
    let v = float(0.0);
    let a = 0.52;
    let p = pIn;
    for (let i = 0; i < 5; i++) {
        v = v.add(tslNoise2D(p).mul(a));
        // Matches GLSL column-major mat2(0.80, 0.60, -0.60, 0.80) * p * 2.04
        const rx = p.x.mul(0.80).sub(p.y.mul(0.60)).mul(2.04);
        const ry = p.x.mul(0.60).add(p.y.mul(0.80)).mul(2.04);
        p = vec2(rx, ry);
        a *= 0.5;
    }
    return v;
}
/**
 * Makoto Shinkai Inspired Dual-Time Anime Sky Dome (TSL NodeMaterial)
 * Smoothly blends between:
 *   uTwilight = 0.0 -> 晴朗正午 (High-saturation cobalt sky + towering sunlit cumulonimbus)
 *   uTwilight = 1.0 -> 黄昏逢魔时刻 (Kataware-doki violet-magenta-amber twilight + stars)
 */
export function createShinkaiSkyMaterial() {
    const uTime = uniform(0.0);
    const uTwilight = uniform(0.35);
    const uSunDir = uniform(new THREE.Vector3(0.32, 0.36, 0.87).normalize());
    const uCloudDrift = uniform(0.0);
    const dir = normalize(positionLocal);
    const y = clamp(dir.y, -0.25, 1.0);
    const h = clamp(y, 0.0, 1.0);
    const hSafe = max(h, 0.0001);
    // --- Noon Palette (High-saturation Shinkai Summer Sky) ---
    const noonZenith = vec3(0.06, 0.36, 0.84);
    const noonMid = vec3(0.20, 0.64, 0.98);
    const noonHoriz = vec3(0.76, 0.93, 1.00);
    const noonSkyBase = mix(noonHoriz, noonMid, pow(hSafe, 0.42));
    const noonSky = mix(noonSkyBase, noonZenith, smoothstep(0.18, 0.85, h));
    // --- Golden Transition Palette (Mid-afternoon glow) ---
    const goldZenith = vec3(0.14, 0.25, 0.64);
    const goldMid = vec3(0.56, 0.45, 0.78);
    const goldHoriz = vec3(1.00, 0.76, 0.52);
    const goldSkyBase = mix(goldHoriz, goldMid, pow(hSafe, 0.45));
    const goldSky = mix(goldSkyBase, goldZenith, smoothstep(0.22, 0.88, h));
    // --- Kataware-doki Twilight Palette (Violet-Magenta-Peach) ---
    const duskZenith = vec3(0.09, 0.07, 0.28);
    const duskUpper = vec3(0.38, 0.14, 0.48);
    const duskMid = vec3(0.86, 0.32, 0.50);
    const duskHoriz = vec3(1.00, 0.68, 0.44);
    const duskSky1 = mix(duskHoriz, duskMid, smoothstep(0.0, 0.24, h));
    const duskSky2 = mix(duskSky1, duskUpper, smoothstep(0.20, 0.55, h));
    const duskSky = mix(duskSky2, duskZenith, smoothstep(0.48, 0.92, h));
    // Smooth 3-stop blend
    let skyCol = select(uTwilight.lessThan(0.5), mix(noonSky, goldSky, smoothstep(0.0, 0.5, uTwilight)), mix(goldSky, duskSky, smoothstep(0.5, 1.0, uTwilight)));
    // --- Sun Glow & Disc ---
    const sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    const sunTint = mix(vec3(1.0, 0.98, 0.90), vec3(1.0, 0.56, 0.38), uTwilight);
    const sunHalo = pow(sunDot, 6.0).mul(mix(0.28, 0.62, uTwilight));
    const sunCore = smoothstep(0.9965, 0.9992, sunDot);
    skyCol = skyCol.add(sunTint.mul(sunHalo));
    skyCol = mix(skyCol, vec3(1.0, 0.97, 0.92), sunCore.mul(0.92));
    // --- Towering Cumulonimbus Clouds (积雨云) ---
    const aboveCloudMask = step(-0.02, dir.y);
    const az = atan(dir.x, dir.z);
    const cloudUV = vec2(az.mul(2.15).add(uCloudDrift.mul(0.12)), dir.y.mul(4.4));
    const baseNoise = tslFbm2D(cloudUV.mul(1.45).add(vec2(0.4, -0.2)));
    const puffNoise = tslFbm2D(cloudUV.mul(3.1).sub(vec2(uCloudDrift.mul(0.08), 0.0)));
    const towerMask = smoothstep(0.01, 0.10, dir.y).mul(float(1.0).sub(smoothstep(0.32, 0.68, dir.y)));
    const vistaFocus = float(0.65).add(cos(az.sub(0.18)).mul(0.35));
    const cloudDensity = baseNoise.mul(0.72).add(puffNoise.mul(0.42)).mul(vistaFocus).sub(0.44).mul(towerMask);
    // High-altitude wispy cirrus streaks
    const cirrusUV = vec2(az.mul(3.4).add(uCloudDrift.mul(0.22)), dir.y.mul(8.5));
    const cirrus = tslFbm2D(cirrusUV.mul(vec2(1.2, 2.6)))
        .mul(smoothstep(0.18, 0.45, dir.y))
        .mul(float(1.0).sub(smoothstep(0.62, 0.90, dir.y)));
    const cirrusAlpha = smoothstep(0.54, 0.78, cirrus).mul(0.45).mul(aboveCloudMask);
    // Cel-stepped cumulonimbus lighting
    const cloudAlpha = smoothstep(0.02, 0.14, cloudDensity).mul(aboveCloudMask);
    const cloudLit = smoothstep(0.06, 0.24, cloudDensity.add(puffNoise.mul(0.18)).add(dir.y.mul(0.22)));
    const noonCloudShadow = vec3(0.56, 0.72, 0.94);
    const noonCloudLit = vec3(1.00, 0.99, 0.97);
    const duskCloudShadow = vec3(0.36, 0.20, 0.46);
    const duskCloudLit = vec3(1.00, 0.74, 0.62);
    const cShadow = mix(noonCloudShadow, duskCloudShadow, uTwilight);
    const cLit = mix(noonCloudLit, duskCloudLit, uTwilight);
    const celStep = floor(cloudLit.mul(3.0).add(0.35)).div(3.0);
    const cloudCol = mix(cShadow, cLit, clamp(celStep, 0.0, 1.0)).add(sunTint.mul(pow(sunDot, 4.0)).mul(0.35).mul(float(1.0).sub(cloudLit.mul(0.3))));
    skyCol = mix(skyCol, cloudCol, cloudAlpha.mul(0.94));
    const cirrusCol = mix(vec3(0.95, 0.98, 1.0), vec3(1.0, 0.68, 0.76), uTwilight);
    skyCol = mix(skyCol, cirrusCol, cirrusAlpha);
    // --- Early Twilight Stars in Zenith (Kataware-doki) ---
    const starProj = vec2(dir.x, dir.z).div(max(dir.y, 0.0).add(0.15)).mul(95.0);
    const starGrid = floor(starProj);
    const s = tslHash2D(starGrid);
    const starMask = step(0.45, uTwilight).mul(step(0.22, dir.y)).mul(step(0.992, s));
    const twinkle = float(0.55).add(sin(uTime.mul(3.2).add(s.mul(60.0))).mul(0.45));
    const starVis = smoothstep(0.45, 0.95, uTwilight).mul(smoothstep(0.22, 0.58, dir.y));
    skyCol = skyCol.add(vec3(0.95, 0.94, 1.0).mul(twinkle).mul(starVis).mul(0.85).mul(starMask));
    // Below horizon atmospheric fade (WGSL-safe ascending smoothstep)
    const groundMist = mix(vec3(0.68, 0.82, 0.94), vec3(0.42, 0.24, 0.42), uTwilight);
    const belowFactor = smoothstep(0.0, 0.18, dir.y.negate());
    skyCol = mix(skyCol, groundMist, belowFactor);
    const mat = new THREE.MeshBasicNodeMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
    });
    mat.colorNode = skyCol;
    mat.uniforms = {
        uTime,
        uTwilight,
        uSunDir,
        uCloudDrift,
    };
    return mat;
}
/**
 * Splitting Comet Trail Material (TSL NodeMaterial - Safe Homage Easter Egg)
 */
export function createCometTrailMaterial() {
    const uTime = uniform(0.0);
    const uOpacity = uniform(0.85);
    const uPrimaryColor = uniform(new THREE.Color(0x9ceeff));
    const uSecondaryColor = uniform(new THREE.Color(0xff78c8));
    const vUv = uv();
    const crossDist = abs(vUv.y.sub(0.5)).mul(2.0);
    const crossSq = crossDist.mul(crossDist);
    const core = exp(crossSq.mul(-14.0));
    const halo = exp(crossSq.mul(-3.2));
    // WGSL-safe ascending smoothstep equivalent to smoothstep(1.0, 0.94, vUv.x)
    const headFade = float(1.0).sub(smoothstep(0.94, 1.0, vUv.x));
    const lengthFade = pow(max(vUv.x, 0.0001), 1.35).mul(headFade);
    const shimmer = float(0.85).add(sin(vUv.x.mul(26.0).sub(uTime.mul(5.0))).mul(0.15));
    const baseCol = mix(uSecondaryColor, uPrimaryColor, smoothstep(0.15, 0.85, vUv.x));
    const col = mix(baseCol, vec3(1.0, 0.99, 1.0), core.mul(0.85));
    const alpha = core.mul(0.95).add(halo.mul(0.42)).mul(lengthFade).mul(shimmer).mul(uOpacity);
    const mat = new THREE.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
    });
    mat.colorNode = col;
    mat.opacityNode = alpha;
    mat.uniforms = {
        uTime,
        uOpacity,
        uPrimaryColor,
        uSecondaryColor,
    };
    return mat;
}
/**
 * Luminous Kataware-doki Reunion Aura Material (TSL NodeMaterial)
 */
export function createReunionAuraMaterial() {
    const uTime = uniform(0.0);
    const uIntensity = uniform(0.0);
    const vUv = uv();
    const vertical = sin(vUv.y.mul(3.14159));
    const stripe = float(0.5).add(sin(vUv.x.mul(18.8495).add(uTime.mul(2.2))).mul(0.5));
    const pulse = float(0.72).add(sin(uTime.mul(3.8)).mul(0.28));
    const col = mix(vec3(1.0, 0.54, 0.78), vec3(1.0, 0.86, 0.48), vUv.y);
    const alpha = vertical.mul(float(0.35).add(stripe.mul(0.65))).mul(pulse).mul(uIntensity).mul(0.65);
    const mat = new THREE.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
    });
    mat.colorNode = col;
    mat.opacityNode = alpha;
    mat.uniforms = {
        uTime,
        uIntensity,
    };
    return mat;
}
