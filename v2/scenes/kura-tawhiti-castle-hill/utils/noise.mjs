// Deterministic PRNG, 2D/3D Value Noise, fBM, and Voronoi utilities
// Used across terrain, karst limestone geometry, and procedural PBR textures.
export function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
function hash2(ix, iz) {
    let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function hash3(ix, iy, iz) {
    let n = Math.imul(ix, 374761393) +
        Math.imul(iy, 668265263) +
        Math.imul(iz, 2147483647);
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function smooth(t) {
    return t * t * (3 - 2 * t);
}
export function lerp(a, b, t) {
    return a + (b - a) * t;
}
export function clamp(x, minVal, maxVal) {
    return Math.max(minVal, Math.min(maxVal, x));
}
export function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
}
export function noise2D(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = smooth(x - ix);
    const fz = smooth(z - iz);
    const v00 = hash2(ix, iz);
    const v10 = hash2(ix + 1, iz);
    const v01 = hash2(ix, iz + 1);
    const v11 = hash2(ix + 1, iz + 1);
    return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fz) * 2 - 1;
}
export function noise3D(x, y, z) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = smooth(x - ix);
    const fy = smooth(y - iy);
    const fz = smooth(z - iz);
    const c000 = hash3(ix, iy, iz);
    const c100 = hash3(ix + 1, iy, iz);
    const c010 = hash3(ix, iy + 1, iz);
    const c110 = hash3(ix + 1, iy + 1, iz);
    const c001 = hash3(ix, iy, iz + 1);
    const c101 = hash3(ix + 1, iy, iz + 1);
    const c011 = hash3(ix, iy + 1, iz + 1);
    const c111 = hash3(ix + 1, iy + 1, iz + 1);
    const x00 = lerp(c000, c100, fx);
    const x10 = lerp(c010, c110, fx);
    const x01 = lerp(c001, c101, fx);
    const x11 = lerp(c011, c111, fx);
    return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz) * 2 - 1;
}
export function fbm2D(x, z, octaves = 4, lacunarity = 2.0, gain = 0.5) {
    let sum = 0;
    let amp = 0.5;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
        sum += amp * noise2D(x * freq, z * freq);
        norm += amp;
        freq *= lacunarity;
        amp *= gain;
    }
    return sum / norm;
}
export function fbm3D(x, y, z, octaves = 4, lacunarity = 2.05, gain = 0.5) {
    let sum = 0;
    let amp = 0.5;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
        sum += amp * noise3D(x * freq, y * freq, z * freq);
        norm += amp;
        freq *= lacunarity;
        amp *= gain;
    }
    return sum / norm;
}
export function ridged3D(x, y, z, octaves = 3) {
    let sum = 0;
    let amp = 0.5;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
        const n = 1.0 - Math.abs(noise3D(x * freq, y * freq, z * freq));
        sum += amp * n * n;
        norm += amp;
        freq *= 2.1;
        amp *= 0.5;
    }
    return sum / norm;
}
// 2D Voronoi returning { f1, f2 } for stone pitting & cracks (06-recipes-index.md)
export function voronoi2D(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    let f1 = 10.0;
    let f2 = 10.0;
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            const cx = ix + dx;
            const cy = iy + dy;
            const px = cx + hash2(cx * 17 + 3, cy * 31 + 7);
            const py = cy + hash2(cx * 53 + 11, cy * 19 + 5);
            const d = Math.hypot(x - px, y - py);
            if (d < f1) {
                f2 = f1;
                f1 = d;
            }
            else if (d < f2) {
                f2 = d;
            }
        }
    }
    return { f1, f2 };
}
