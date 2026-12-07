import * as THREE from 'three/webgpu';
import { abs, clamp, dot, float, floor, fract, max, mix, normalLocal, normalize, normalView, positionLocal, positionViewDirection, positionWorld, pow, sin, smoothstep, step, uniform, uv, vec2, vec3, } from 'three/tsl';
function makeToonGradient(steps) {
    const data = new Uint8Array(steps.length * 4);
    for (let i = 0; i < steps.length; i++) {
        const v = Math.round((steps[i] ?? 1.0) * 255);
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
export const TOON_GRADIENT_3 = makeToonGradient([0.38, 0.76, 1.0]);
export const TOON_GRADIENT_4 = makeToonGradient([0.32, 0.60, 0.86, 1.0]);
export const TOON_GRADIENT_SOFT = makeToonGradient([0.48, 0.76, 0.94, 1.0]);
const outlineMaterialCache = new Map();
export function getInkOutlineMaterial(thickness = 0.018, colorHex = 0x161224) {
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
export function addInkOutline(mesh, thickness = 0.016, colorHex = 0x161224) {
    const outline = new THREE.Mesh(mesh.geometry, getInkOutlineMaterial(thickness, colorHex));
    outline.name = `${mesh.name || 'mesh'}_ink_outline`;
    outline.renderOrder = -1;
    outline.castShadow = false;
    outline.receiveShadow = false;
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
 * TSL Shimokitazawa Anime Twilight/Night/Afternoon Sky Dome
 * Renders crisp cel-shaded Tokyo evening clouds, subtle twinkling stars at night,
 * and warm urban horizon glow.
 */
export function createTokyoAnimeSkyMaterial() {
    const uTime = uniform(0);
    const uZenithColor = uniform(new THREE.Color('#0c1130'));
    const uMidSkyColor = uniform(new THREE.Color('#27295e'));
    const uHorizonColor = uniform(new THREE.Color('#ff6e8c'));
    const uCloudColor = uniform(new THREE.Color('#ffb5c9'));
    const uCloudShadow = uniform(new THREE.Color('#3a2e66'));
    const uStarStrength = uniform(0.9);
    const uSunDir = uniform(new THREE.Vector3(-0.6, 0.25, -0.75).normalize());
    const hash2D = (p) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453123));
    const noise2D = (p) => {
        const i = floor(p);
        const fRaw = fract(p);
        const f = fRaw.mul(fRaw).mul(float(3.0).sub(fRaw.mul(2.0)));
        return mix(mix(hash2D(i), hash2D(i.add(vec2(1.0, 0.0))), f.x), mix(hash2D(i.add(vec2(0.0, 1.0))), hash2D(i.add(vec2(1.0, 1.0))), f.x), f.y);
    };
    const fbm2D = (p) => {
        const o1 = noise2D(p).mul(0.5);
        const p2 = p.mul(2.05).add(vec2(7.3, 4.1));
        const o2 = noise2D(p2).mul(0.25);
        const p3 = p2.mul(2.05).add(vec2(7.3, 4.1));
        const o3 = noise2D(p3).mul(0.125);
        const p4 = p3.mul(2.05).add(vec2(7.3, 4.1));
        const o4 = noise2D(p4).mul(0.0625);
        return o1.add(o2).add(o3).add(o4);
    };
    const dir = normalize(positionWorld);
    const h = clamp(dir.y, 0.0, 1.0);
    // 3-stop Tokyo anime sky gradient
    const gradMid = mix(uHorizonColor, uMidSkyColor, smoothstep(0.0, 0.34, h));
    const gradSky = mix(gradMid, uZenithColor, smoothstep(0.28, 0.85, h));
    // Soft anime sun/moon glow near horizon
    const sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    const withSun = gradSky
        .add(uHorizonColor.mul(pow(max(sunDot, 0.0001), 10.0)).mul(0.45))
        .add(vec3(1.0, 0.95, 0.85).mul(smoothstep(0.994, 0.998, sunDot)).mul(0.8));
    // Stylized cel-shaded drifting evening clouds
    const safeY = max(dir.y, 0.0);
    const cloudUv = dir.xz.div(safeY.add(0.22)).mul(1.4).add(vec2(uTime.mul(0.008), 0.0));
    const c = fbm2D(cloudUv.mul(1.35));
    const cMask = smoothstep(0.50, 0.62, c)
        .mul(smoothstep(0.02, 0.16, h))
        .mul(float(1.0).sub(smoothstep(0.6, 0.92, h)))
        .mul(step(0.02, dir.y));
    const lit = smoothstep(0.45, 0.72, fbm2D(cloudUv.mul(1.35).add(vec2(0.18, 0.12))));
    const cloudCol = mix(uCloudShadow, uCloudColor, step(0.48, lit));
    const withClouds = mix(withSun, cloudCol, cMask.mul(0.72));
    // Twinkling anime stars in upper zenith
    const starUv = floor(dir.xz.div(safeY.add(0.1)).mul(95.0));
    const s = hash2D(starUv);
    const starMask = step(0.992, s).mul(step(0.18, dir.y)).mul(step(0.01, uStarStrength));
    const twinkle = float(0.6).add(sin(uTime.mul(3.0).add(s.mul(60.0))).mul(0.4));
    const finalCol = withClouds.add(vec3(1.0, 0.96, 0.90)
        .mul(twinkle)
        .mul(uStarStrength)
        .mul(smoothstep(0.18, 0.55, h))
        .mul(starMask));
    const mat = new THREE.MeshBasicNodeMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
    });
    mat.colorNode = finalCol;
    mat.uniforms = {
        uTime,
        uZenithColor,
        uMidSkyColor,
        uHorizonColor,
        uCloudColor,
        uCloudShadow,
        uStarStrength,
        uSunDir,
    };
    return mat;
}
/**
 * Volumetric Additive Anime Stage Spotlight Cone NodeMaterial (TSL)
 * Used in the B1F Livehouse for dramatic concert beams!
 */
export function createSpotlightConeMaterial(colorHex = 0xff5fa2, opacity = 0.28) {
    const uColor = uniform(new THREE.Color(colorHex));
    const uOpacity = uniform(opacity);
    const uTime = uniform(0);
    const vUv = uv();
    const rim = abs(dot(normalize(normalView), normalize(positionViewDirection)));
    const edge = pow(max(rim, 0.0001), 1.45);
    const vertical = smoothstep(0.0, 0.25, vUv.y).mul(pow(max(vUv.y, 0.0001), 0.75));
    const dust = float(0.9).add(sin(vUv.y.mul(18.0).sub(uTime.mul(2.5))).mul(0.1));
    const alpha = edge.mul(vertical).mul(uOpacity).mul(dust);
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
        uColor,
        uOpacity,
        uTime,
    };
    return mat;
}
