// Stage 04 (v5 TSL Anti-Tiling & Multi-Material Weathering)
// Native WebGPU TSL MeshStandardNodeMaterial shaders (zero extra draw calls!):
//   1. Terrain: Dual-scale 37° rotated anti-tiling + 3-material Height-Lerp splatting
//               (aerial_grass_rock + brown_mud_leaves_01 + gravel_road) driven by slope & world noise.
//   2. Limestone: True World-Space Triplanar Projection + vertical charcoal rainwater streaks +
//                 warm ochre spall patches + top-face alpine lichen + Blender baked vertex Crevice AO.
//   3. DOC Gravel Track: Dual-scale rotated crushed gravel + dusty earth shoulder breakup.
import * as THREE from 'three/webgpu';
import { positionWorld, normalWorld, attribute, texture, normalMap, mx_noise_float, mx_fractal_noise_float, vec2, vec3, float, color, mix, smoothstep, abs, pow, clamp } from 'three/tsl';
const texLoader = new THREE.TextureLoader();
function loadTileTex(url, srgb = false) {
    const tex = texLoader.load(url);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = 8;
    return tex;
}
// Shared cached real CC0 Poly Haven photogrammetry textures
let _texCache = null;
function getPbrTextures() {
    if (_texCache)
        return _texCache;
    _texCache = {
        rockDiff: loadTileTex('./assets/textures/rock_diff.jpg', true),
        rockNor: loadTileTex('./assets/textures/rock_nor.jpg', false),
        rockRough: loadTileTex('./assets/textures/rock_rough.jpg', false),
        grassDiff: loadTileTex('./assets/textures/grass_diff.jpg', true),
        grassNor: loadTileTex('./assets/textures/grass_nor.jpg', false),
        grassRough: loadTileTex('./assets/textures/grass_rough.jpg', false),
        soilDiff: loadTileTex('./assets/textures/soil_diff.jpg', true),
        soilNor: loadTileTex('./assets/textures/soil_nor.jpg', false),
        soilRough: loadTileTex('./assets/textures/soil_rough.jpg', false),
        gravelDiff: loadTileTex('./assets/textures/gravel_diff.jpg', true),
        gravelNor: loadTileTex('./assets/textures/gravel_nor.jpg', false),
        gravelRough: loadTileTex('./assets/textures/gravel_rough.jpg', false)
    };
    return _texCache;
}
/**
 * Rotates a 2D world coordinate by ~37° (cos=0.7986, sin=0.6018) to break periodic tiling grids.
 */
function rotate37(uv2) {
    return vec2(uv2.x.mul(0.7986).sub(uv2.y.mul(0.6018)), uv2.x.mul(0.6018).add(uv2.y.mul(0.7986)));
}
/**
 * Dual-scale anti-tiling texture sampler in world XZ space:
 * Mixes fine near-scale with 37°-rotated macro-scale via organic world noise.
 */
function sampleAntiTile(tex, worldXZ, scaleNear, scaleFar, mixNoise) {
    const uvNear = worldXZ.mul(scaleNear);
    const uvFar = rotate37(worldXZ).mul(scaleFar).add(vec2(17.3, -9.1));
    return mix(texture(tex, uvNear), texture(tex, uvFar), mixNoise);
}
/**
 * World-space Triplanar texture sampler (eliminates all UV seams & makes every boulder unique!).
 */
function sampleWorldTriplanar(tex, worldPos, scale) {
    const blend = pow(abs(normalWorld), vec3(4.0));
    const w = blend.div(blend.x.add(blend.y).add(blend.z).add(0.0001));
    const xProj = texture(tex, worldPos.zy.mul(scale));
    const yProj = texture(tex, worldPos.xz.mul(scale));
    const zProj = texture(tex, worldPos.xy.mul(scale));
    return xProj.mul(w.x).add(yProj.mul(w.y)).add(zProj.mul(w.z));
}
/**
 * 07 Stone — WebGPU TSL World-Space Triplanar Weathered Oligocene Limestone
 * Features:
 *   - World-space dual-scale triplanar sampling of real scanned rock_wall_10 (zero repetition across 38 rocks!)
 *   - Vertical dark charcoal rainwater run-off streaks (world XZ stretched noise)
 *   - Sparse warm cream-ochre freshly spalled limestone patches
 *   - Sun-bleached pale grey & olive crustose alpine lichen on upward-facing tops (normalWorld.y > 0.6)
 *   - Multiplied with Blender's baked per-vertex Crevice & Ground-Contact AO (COLOR_0)
 */
export function createLimestoneMaterial(useVertexAO = false) {
    const T = getPbrTextures();
    const mat = new THREE.MeshStandardNodeMaterial({
        roughness: 0.94,
        metalness: 0.02
    });
    const wp = positionWorld;
    const nw = normalWorld;
    // Dual-scale world triplanar sampling of scanned rock_wall_10 -> zero tiling on 20m tall cliffs!
    const scaleBlend = smoothstep(-0.35, 0.45, mx_noise_float(wp.mul(0.075)));
    const rockNear = sampleWorldTriplanar(T.rockDiff, wp, 0.24);
    const rockFar = sampleWorldTriplanar(T.rockDiff, wp.add(vec3(11.7, 4.3, -8.9)), 0.075);
    const baseRock = mix(rockNear, rockFar, scaleBlend.mul(0.55));
    // Macro cool-slate vs pale-silver weathering variation per world location
    const macroVar = mx_fractal_noise_float(wp.mul(0.06), 3, 2.0, 0.5);
    let rockCol = baseRock.rgb.mul(color('#b9bec4')).mul(float(0.84).add(macroVar.mul(0.32)));
    // Vertical dark charcoal rainwater streaks (matches Castle_Hill_Canterbury_NZ.jpg)
    const streakCoord = vec3(wp.x.mul(0.48), wp.y.mul(0.055), wp.z.mul(0.48));
    const streakNoise = mx_fractal_noise_float(streakCoord, 3, 2.1, 0.55);
    const verticalMask = float(1.0).sub(smoothstep(0.55, 0.92, abs(nw.y)));
    const streakMask = smoothstep(0.12, 0.58, streakNoise).mul(verticalMask).mul(0.58);
    rockCol = mix(rockCol, color('#2a2e33'), streakMask);
    // Sparse warm cream-ochre freshly spalled limestone faces
    const spallNoise = mx_noise_float(wp.mul(0.095).add(vec3(5.2, -3.1, 8.4)));
    const spallMask = smoothstep(0.34, 0.66, spallNoise).mul(0.42);
    rockCol = mix(rockCol, color('#c2a982').mul(baseRock.rgb.mul(1.25)), spallMask);
    // Upward-facing crown weathering: sun-bleached silver + subtle olive-ochre alpine crustose lichen
    const topMask = smoothstep(0.58, 0.88, nw.y);
    const lichenNoise = smoothstep(0.15, 0.62, mx_noise_float(wp.mul(0.35).add(vec3(-4.0, 1.0, 6.0))));
    rockCol = mix(rockCol, color('#8c8b68'), topMask.mul(lichenNoise).mul(0.38));
    // Multiply Blender's baked per-vertex Crevice & Ground-Contact AO (COLOR_0)
    if (useVertexAO) {
        const vertAO = attribute('color', 'vec3');
        rockCol = rockCol.mul(vertAO);
    }
    mat.colorNode = rockCol;
    // Triplanar roughness + slightly rougher lichen patches
    const roughSample = sampleWorldTriplanar(T.rockRough, wp, 0.22).r;
    mat.roughnessNode = clamp(roughSample.mul(0.35).add(0.68).add(topMask.mul(0.08)), 0.70, 0.98);
    // Tangent-space normal map from scanned rock (blended dual-scale)
    const norSample = mix(sampleWorldTriplanar(T.rockNor, wp, 0.24), sampleWorldTriplanar(T.rockNor, wp.add(vec3(11.7, 4.3, -8.9)), 0.075), float(0.35));
    mat.normalNode = normalMap(norSample.rgb, vec2(1.35, 1.35));
    return mat;
}
/**
 * 15 Soil & 06 Grassland — WebGPU TSL 3-Material Anti-Tiling Height-Lerp Terrain Shader
 * Eliminates all tiling repetition across 460m basin by combining:
 *   - Layer 1: aerial_grass_rock (highland olive pasture)
 *   - Layer 2: brown_mud_leaves_01 (warm golden-brown dry tussock litter & Canterbury earth)
 *   - Layer 3: gravel_road (pale exposed limestone scree on slopes & rock aprons)
 * Driven by dual-scale 37° rotated world coordinates, terrain slope, macro world noise & Height-Lerp!
 */
export function createTerrainMaterial() {
    const T = getPbrTextures();
    const mat = new THREE.MeshStandardNodeMaterial({
        roughness: 0.96,
        metalness: 0.0
    });
    const wxz = positionWorld.xz;
    const nw = normalWorld;
    const vertTint = attribute('color', 'vec3');
    // Organic world-space masks (completely breaks grid periodicity!)
    const antiTileMix = smoothstep(-0.4, 0.5, mx_noise_float(positionWorld.mul(0.045)));
    const soilPatch = smoothstep(-0.18, 0.38, mx_fractal_noise_float(positionWorld.mul(0.028).add(vec3(3.1, 0, -2.7)), 3, 2.0, 0.5));
    const macroShade = float(0.84).add(mx_fractal_noise_float(positionWorld.mul(0.014).add(vec3(-7.0, 0, 5.0)), 2, 2.0, 0.5).mul(0.32));
    // Sample 3 distinct real scanned PBR materials with dual-scale 37° rotation
    const grassDiff = sampleAntiTile(T.grassDiff, wxz, 0.28, 0.065, antiTileMix).rgb;
    const soilDiff = sampleAntiTile(T.soilDiff, wxz, 0.26, 0.058, antiTileMix).rgb;
    const screeDiff = sampleAntiTile(T.gravelDiff, wxz, 0.34, 0.085, antiTileMix).rgb;
    // Height-Lerp between highland grass and dry tussock earth (crisp organic clumping, not muddy fade)
    const grassHeight = grassDiff.g.mul(0.7).add(0.15);
    const soilHeight = soilDiff.r.mul(0.7).add(0.1);
    const soilWeight = smoothstep(0.0, 1.0, soilPatch.mul(1.25).add(soilHeight.sub(grassHeight).mul(0.45)));
    let groundCol = mix(grassDiff, soilDiff.mul(color('#c7ad78')), soilWeight);
    // Slope-driven exposed pale limestone scree (steep flanks & karst scree aprons)
    const slopeFactor = smoothstep(0.06, 0.24, float(1.0).sub(nw.y));
    const screeNoise = smoothstep(0.15, 0.55, mx_noise_float(positionWorld.mul(0.085)));
    const screeHeight = screeDiff.r;
    const screeWeight = clamp(slopeFactor.mul(0.95).add(screeNoise.mul(0.22)).add(screeHeight.sub(0.45).mul(0.35)), 0.0, 0.85);
    groundCol = mix(groundCol, screeDiff.mul(color('#c6bfb0')), screeWeight);
    // Blend with terrain's macro geographic vertexColors (tussock valley / boulder scree aprons / track shoulder) + macro cloud/turf variation
    mat.colorNode = groundCol.mul(vertTint).mul(1.48).mul(macroShade);
    // Blend normals across all 3 scanned materials
    const grassNor = sampleAntiTile(T.grassNor, wxz, 0.28, 0.065, antiTileMix).rgb;
    const soilNor = sampleAntiTile(T.soilNor, wxz, 0.26, 0.058, antiTileMix).rgb;
    const screeNor = sampleAntiTile(T.gravelNor, wxz, 0.34, 0.085, antiTileMix).rgb;
    const blendedNor = mix(mix(grassNor, soilNor, soilWeight), screeNor, screeWeight);
    mat.normalNode = normalMap(blendedNor, vec2(1.15, 1.15));
    // Blend roughness across all 3 scanned materials
    const grassR = sampleAntiTile(T.grassRough, wxz, 0.28, 0.065, antiTileMix).r;
    const soilR = sampleAntiTile(T.soilRough, wxz, 0.26, 0.058, antiTileMix).r;
    const screeR = sampleAntiTile(T.gravelRough, wxz, 0.34, 0.085, antiTileMix).r;
    mat.roughnessNode = clamp(mix(mix(grassR, soilR, soilWeight), screeR, screeWeight).mul(0.3).add(0.72), 0.75, 0.98);
    return mat;
}
/**
 * 08 Road / 17 Gravel — WebGPU TSL Anti-Tiling Crushed Limestone DOC Track
 * Uses world-space dual-scale rotated gravel_road + subtle dusty earth patches (zero strip repetition!).
 */
export function createGravelTrackMaterial() {
    const T = getPbrTextures();
    const mat = new THREE.MeshStandardNodeMaterial({
        roughness: 0.95,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
    });
    const wxz = positionWorld.xz;
    const antiMix = smoothstep(-0.35, 0.45, mx_noise_float(positionWorld.mul(0.09)));
    const dustPatch = smoothstep(0.1, 0.6, mx_noise_float(positionWorld.mul(0.12).add(vec3(2.4, 0, -5.1))));
    const gravelCol = sampleAntiTile(T.gravelDiff, wxz, 0.55, 0.14, antiMix).rgb;
    const soilCol = sampleAntiTile(T.soilDiff, wxz, 0.45, 0.12, antiMix).rgb;
    // Pale sandy-cream Canterbury crushed gravel with organic earth/pebble variation
    mat.colorNode = mix(gravelCol.mul(color('#e8dec8')), soilCol.mul(color('#cabd9e')), dustPatch.mul(0.32));
    const gravelNor = sampleAntiTile(T.gravelNor, wxz, 0.55, 0.14, antiMix).rgb;
    mat.normalNode = normalMap(gravelNor, vec2(1.1, 1.1));
    const gravelR = sampleAntiTile(T.gravelRough, wxz, 0.55, 0.14, antiMix).r;
    mat.roughnessNode = clamp(gravelR.mul(0.28).add(0.72), 0.78, 0.98);
    return mat;
}
/**
 * 15 Signpost — Crisp non-mirrored NZ DOC Kura Tawhiti Trailhead Signboard
 */
export function createDocSignTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('Failed to create 2D canvas context for DOC sign texture');
    }
    ctx.fillStyle = '#1b4332';
    ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = '#e9b949';
    ctx.fillRect(0, 0, 1024, 72);
    ctx.fillStyle = '#1b4332';
    ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
    ctx.fillText('Department of Conservation  ·  Te Papa Atawhai', 44, 48);
    ctx.fillStyle = '#f8f9fa';
    ctx.font = 'bold 74px system-ui, -apple-system, sans-serif';
    ctx.fillText('Kura Tāwhiti', 44, 178);
    ctx.fillStyle = '#e9b949';
    ctx.font = '600 44px system-ui, -apple-system, sans-serif';
    ctx.fillText('Castle Hill Conservation Area', 44, 238);
    ctx.fillStyle = 'rgba(233, 185, 73, 0.55)';
    ctx.fillRect(44, 268, 936, 4);
    ctx.fillStyle = '#e6ece8';
    ctx.font = '32px system-ui, -apple-system, sans-serif';
    ctx.fillText('Access Track  →  Boulder Basin Loop (1.7 km · 710 m ASL)', 44, 330);
    ctx.fillText('Tōpuni Heritage Site of Ngāi Tahu  ·  Please protect the rocks', 44, 386);
    ctx.fillStyle = '#b7ccb9';
    ctx.font = '26px system-ui, -apple-system, sans-serif';
    ctx.fillText('43°14′00″S  171°43′25″E  ·  Canterbury High Country, Aotearoa NZ', 44, 456);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
}
