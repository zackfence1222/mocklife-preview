/**
 * 100% WebGPU-first / WebGL2-compatible Three.js TSL Shaders for Whole-City Aerial Flight
 * (`web/src/kits/drone/macro-city-shaders.ts`).
 * Zero legacy GLSL `THREE.ShaderMaterial`; runs identically on WebGPU & WebGL2 via `three/tsl`.
 */
import * as THREE from 'three/webgpu';
import { abs, attribute, cameraPosition, clamp, dot, exp, float, floor, fract, length, max, mix, normalWorld, normalize, positionLocal, positionWorld, pow, smoothstep, step, texture, uniform, uv, vec2, vec3, } from 'three/tsl';
export function createMacroSharedUniforms() {
    return {
        uSunDir: uniform(new THREE.Vector3(0.6, 0.3, 0.7).normalize()),
        uSunColor: uniform(new THREE.Color(1.0, 0.72, 0.44)),
        uAmbientColor: uniform(new THREE.Color(0.28, 0.36, 0.56)),
        uFogColor: uniform(new THREE.Color('#c48668')),
        uSkyZenith: uniform(new THREE.Color('#274870')),
        uFogDensity: uniform(0.000046),
        uNightFactor: uniform(0.18),
        uSatTint: uniform(new THREE.Color(1.04, 0.94, 0.85)),
        uSatBright: uniform(1.02),
    };
}
/**
 * Physical atmospheric sky dome with Rayleigh horizon gradient, Mie solar disc/halo,
 * and smooth twilight/night transition (works seamlessly under WebGPU & WebGL2).
 */
export function createMacroSkyMaterial(u) {
    const mat = new THREE.MeshBasicNodeMaterial({
        side: THREE.BackSide,
        depthWrite: false,
    });
    const dir = normalize(positionLocal);
    const elev = clamp(dir.y, float(0.0), float(1.0));
    const horizMix = pow(float(1.0).sub(elev), float(2.4));
    const baseSky = mix(u.uSkyZenith, u.uFogColor, horizMix);
    const sunAlign = max(dot(dir, normalize(u.uSunDir)), float(0.0));
    const mieHalo = pow(sunAlign, float(18.0)).mul(0.45);
    const sunDisc = pow(sunAlign, float(380.0)).mul(1.8);
    const sunVis = float(1.0).sub(smoothstep(float(0.75), float(0.98), u.uNightFactor));
    const skyCol = baseSky.add(u.uSunColor.mul(mieHalo.add(sunDisc)).mul(sunVis));
    mat.colorNode = skyCol;
    return mat;
}
/**
 * Satellite terrain + realistic coastal ocean Fresnel/specular shading + aerial fog.
 * Uses a mutable TSL `TextureNode` so tiles upgrade seamlessly from neutral slate to
 * ESRI World Imagery once downloaded, with zero shader recompilation.
 */
export function createMacroTerrainMaterial(placeholderTex, u, yOffset) {
    const mat = new THREE.MeshBasicNodeMaterial();
    const satNode = texture(placeholderTex, uv());
    const uHasSat = uniform(0.0);
    if (yOffset !== 0) {
        mat.positionNode = positionLocal.add(vec3(0, yOffset, 0));
    }
    const fallbackCol = vec3(0.14, 0.19, 0.24);
    const baseCol = mix(fallbackCol, satNode.rgb, uHasSat);
    const N = normalize(normalWorld);
    const L = normalize(u.uSunDir);
    const V = normalize(cameraPosition.sub(positionWorld));
    const ndl = max(dot(N, L), float(0.0));
    const light = u.uAmbientColor.mul(1.15).add(u.uSunColor.mul(float(0.42).add(ndl.mul(0.82))));
    const terrainCol = baseCol.mul(u.uSatTint).mul(u.uSatBright).mul(light);
    // Coastal bay & ocean detection (low elevation + dark or blue satellite pixel)
    const luma = dot(baseCol, vec3(0.299, 0.587, 0.114));
    const elev = positionLocal.y;
    const seaFlat = smoothstep(float(1.2), float(0.05), elev);
    const isDarkSea = seaFlat.mul(float(1.0).sub(smoothstep(float(0.10), float(0.24), luma)));
    const isBlueSea = seaFlat.mul(smoothstep(float(0.01), float(0.07), baseCol.b.sub(baseCol.r.mul(0.9))));
    const waterHint = clamp(max(isDarkSea, isBlueSea), float(0.0), float(1.0));
    const H = normalize(L.add(V));
    const spec = pow(max(dot(N, H), float(0.0)), float(42.0));
    const fresnel = pow(float(1.0).sub(max(dot(N, V), float(0.0))), float(3.2));
    const deepOcean = mix(vec3(0.04, 0.14, 0.24), vec3(0.02, 0.06, 0.13), u.uNightFactor);
    const skyRefl = mix(vec3(0.14, 0.28, 0.44), u.uFogColor.mul(0.95), float(0.65));
    const waterBase = mix(deepOcean, skyRefl, float(0.22).add(fresnel.mul(0.62)));
    const waterCol = waterBase.add(u.uSunColor.mul(spec).mul(float(0.95).sub(u.uNightFactor.mul(0.65))));
    const surfaceCol = mix(terrainCol, waterCol, waterHint);
    // Nocturnal urban scatter shimmer on built-up lowlands
    const lowlandMask = smoothstep(float(1.5), float(4.0), elev).mul(float(1.0).sub(smoothstep(float(110.0), float(160.0), elev)));
    const urbanMask = smoothstep(float(0.26), float(0.58), luma).mul(lowlandMask).mul(u.uNightFactor).mul(0.24);
    const finalCol = surfaceCol.add(vec3(0.42, 0.25, 0.09).mul(urbanMask));
    // Smooth exponential aerial perspective fog
    const dist = length(cameraPosition.sub(positionWorld));
    const fogFactor = clamp(float(1.0).sub(exp(pow(dist.mul(u.uFogDensity), float(1.55)).negate())), float(0.0), float(1.0));
    mat.colorNode = mix(finalCol, u.uFogColor, fogFactor);
    return {
        material: mat,
        setSatelliteTexture: (tex) => {
            satNode.value = tex;
            uHasSat.value = 1.0;
        },
    };
}
/**
 * Anti-aliased whole-city 3D building facade + warm dusk/night windows + parapet crown LEDs.
 * Smoothly averages sub-pixel window detail beyond 900m–3200m so skylines never shimmer.
 */
export function createMacroBuildingMaterial(u) {
    const mat = new THREE.MeshBasicNodeMaterial();
    const aMeta = attribute('aMeta', 'vec3'); // x = bHeight, y = seed, z = isRoof
    const bHeight = aMeta.x;
    const seed = aMeta.y;
    const isRoof = aMeta.z;
    const N = normalize(normalWorld);
    const L = normalize(u.uSunDir);
    const V = normalize(cameraPosition.sub(positionWorld));
    const tall = smoothstep(float(28.0), float(110.0), bHeight);
    // Linear-space urban albedo tuned for WebGPU ACESFilmic + sRGB output (avoids washed-out white facades)
    const lowWall = mix(vec3(0.32, 0.28, 0.24), vec3(0.20, 0.22, 0.26), seed);
    const glassWall = mix(vec3(0.06, 0.11, 0.19), vec3(0.11, 0.15, 0.21), seed);
    const wallCol = mix(lowWall, glassWall, tall);
    const roofCol = mix(vec3(0.12, 0.13, 0.15), vec3(0.06, 0.08, 0.11), tall);
    const baseCol = mix(wallCol, roofCol, isRoof);
    const ndl = max(dot(N, L), float(0.0));
    const hemi = float(0.45).add(N.y.mul(0.55));
    let lit = baseCol.mul(u.uAmbientColor.mul(hemi).mul(0.95).add(u.uSunColor.mul(ndl).mul(1.05)));
    const dist = length(cameraPosition.sub(positionWorld));
    const detailFade = clamp(float(1.0).sub(smoothstep(float(900.0), float(3200.0), dist)), float(0.0), float(1.0));
    const wallMask = float(1.0).sub(isRoof);
    // Architectural glass Fresnel + sun specular
    const H = normalize(L.add(V));
    const fresnel = pow(float(1.0).sub(max(dot(N, V), float(0.0))), float(3.0));
    const spec = pow(max(dot(N, H), float(0.0)), float(28.0));
    lit = lit.add(mix(u.uAmbientColor, u.uFogColor, float(0.55)).mul(fresnel).mul(float(0.24).add(tall.mul(0.48))).mul(wallMask));
    lit = lit.add(u.uSunColor.mul(spec).mul(float(0.22).add(tall.mul(0.62))).mul(float(1.0).sub(u.uNightFactor.mul(0.55))).mul(wallMask));
    // Floor spandrels & glass panes
    const storyY = positionWorld.y.div(4.2);
    const floorRow = floor(storyY);
    const fY = fract(storyY);
    const useZ = step(abs(N.z), abs(N.x));
    const horizCoord = mix(positionWorld.x, positionWorld.z, useZ).div(4.8);
    const colIdx = floor(horizCoord);
    const fX = fract(horizCoord);
    const bandY = smoothstep(float(0.14), float(0.24), fY).mul(float(1.0).sub(smoothstep(float(0.78), float(0.88), fY)));
    const bandX = smoothstep(float(0.10), float(0.20), fX).mul(float(1.0).sub(smoothstep(float(0.82), float(0.92), fX)));
    const isGlassPane = bandY.mul(bandX);
    const paneShade = mix(float(1.0), mix(float(0.86), float(1.08), isGlassPane), detailFade.mul(float(0.35).add(tall.mul(0.45))).mul(wallMask));
    lit = lit.mul(paneShade);
    // Deterministic room window hash (hash21)
    const p0 = fract(vec2(colIdx.add(seed.mul(37.0)), floorRow.add(seed.mul(19.0))).mul(vec2(123.34, 456.21)));
    const p0Dot = dot(p0, p0.add(45.32));
    const roomHash = fract(p0.x.add(p0Dot).mul(p0.y.add(p0Dot)));
    const f0 = fract(vec2(floorRow.mul(1.7), seed.mul(91.0)).mul(vec2(123.34, 456.21)));
    const f0Dot = dot(f0, f0.add(45.32));
    const floorHash = fract(f0.x.add(f0Dot).mul(f0.y.add(f0Dot)));
    const occupancy = mix(float(0.24), float(0.50), tall);
    const isLit = step(float(1.0).sub(occupancy), roomHash.mul(0.55).add(floorHash.mul(0.45)));
    // Linear-space warm amber/gold night windows (rich golden city glow after ACESFilmic)
    const warmAmber = vec3(1.0, 0.34, 0.04);
    const warmGold = vec3(1.0, 0.56, 0.14);
    const coolOffice = vec3(0.22, 0.54, 0.95);
    const warmChoice = mix(warmAmber, warmGold, step(float(0.45), roomHash));
    const coolMask = step(float(0.55), tall).mul(step(float(0.85), roomHash));
    const winCol = mix(warmChoice, coolOffice, coolMask);
    const nearGlow = isGlassPane.mul(isLit);
    const farAvg = occupancy.mul(0.28);
    const glowMask = mix(farAvg, nearGlow, detailFade);
    const farCol = mix(warmAmber, warmGold, float(0.42));
    const finalWinCol = mix(farCol, winCol, detailFade);
    lit = lit.add(finalWinCol.mul(glowMask).mul(u.uNightFactor).mul(float(0.85).add(tall.mul(0.95))).mul(wallMask));
    // Supertall crown parapet accent at dusk/night
    const supertallMask = step(float(110.0), bHeight).mul(isRoof).mul(smoothstep(float(0.2), float(0.6), u.uNightFactor));
    const crownCol = mix(vec3(1.0, 0.74, 0.30), vec3(0.35, 0.78, 1.0), step(float(0.5), seed));
    lit = lit.add(crownCol.mul(supertallMask).mul(0.4));
    // Exponential aerial fog
    const fogFactor = clamp(float(1.0).sub(exp(pow(dist.mul(u.uFogDensity), float(1.55)).negate())), float(0.0), float(1.0));
    mat.colorNode = mix(lit, u.uFogColor, fogFactor);
    return mat;
}
/**
 * Glowing arterial highways at dusk and night (fades away cleanly in daylight).
 */
export function createMacroRoadMaterial(u) {
    const mat = new THREE.LineBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
    });
    const aClass = attribute('aClass', 'float');
    const dist = length(cameraPosition.sub(positionWorld));
    const fogFactor = clamp(float(1.0).sub(exp(pow(dist.mul(u.uFogDensity), float(1.55)).negate())), float(0.0), float(1.0));
    const roadCol = mix(vec3(1.0, 0.44, 0.18), vec3(1.0, 0.66, 0.28), aClass);
    const baseAlpha = smoothstep(float(0.15), float(0.85), u.uNightFactor).mul(mix(float(0.45), float(0.80), aClass));
    mat.colorNode = mix(roadCol, u.uFogColor, fogFactor);
    mat.opacityNode = baseAlpha.mul(float(1.0).sub(fogFactor.mul(0.85)));
    return mat;
}
