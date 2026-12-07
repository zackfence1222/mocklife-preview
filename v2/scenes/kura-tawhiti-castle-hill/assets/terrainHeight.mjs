// Stage 03 Parent Frozen Contract: Shared Metric Terrain Height & DOC Track Spline
// Both Visual terrain mesh and Player Collision query this EXACT function (zero mismatch).
// Coordinate system: Origin (0,0,0) at DOC track entry (~710m ASL), +Y up, -Z = NNW into basin.
import * as THREE from 'three/webgpu';
import { fbm2D, smoothstep, clamp } from '../utils/noise.mjs';
export const TRACK_WIDTH_M = 1.8;
/**
 * DOC Kura Tawhiti Access Track centerline X(z) for z in [12, -168].
 * Gently curves NNW from car park entry (0, 2) through crest (-1.5, -52),
 * skirts east of Castle Keep (-1.5, -108), threads the boulder alley (0.5, -122),
 * and climbs to the basin overlook (-2.0, -158).
 */
export function getTrackCenterX(z) {
    if (z > 10)
        return 0;
    const s = clamp(-z / 165, 0, 1);
    return (Math.sin(s * Math.PI * 1.45) * -3.8 +
        Math.sin(s * Math.PI * 3.1) * 1.8 +
        smoothstep(0.55, 0.78, s) * 3.2 -
        smoothstep(0.78, 1.0, s) * 3.8);
}
/**
 * Distance from (x, z) to the DOC access track centerline (only active along track z-range).
 */
export function getTrackDistance(x, z) {
    if (z > 12)
        return Math.hypot(x, z - 12);
    if (z < -166)
        return Math.hypot(x - getTrackCenterX(-166), z + 166);
    const cx = getTrackCenterX(z);
    return Math.abs(x - cx);
}
/**
 * Shared analytical + deterministic karst heightfield in meters (relative to 710m ASL).
 * Matches observed Kura Tawhiti gentle undulating climb (~10m rise across 165m slice)
 * with amphitheatre slopes rising on east/west flanks and karst swales.
 */
export function getTerrainHeight(x, z) {
    // Base NNW ascent from entry (z=0, y=0) into the central boulder basin & overlook (z=-160, y~10m)
    const northProgress = clamp(-z / 170, 0, 1.35);
    const mainClimb = northProgress * 9.8 +
        Math.sin(northProgress * Math.PI * 1.15) * 1.4;
    // Amphitheatre bowl: rises gently on W (-X) and E (+X) flanks framing the central boulder valley
    const valleyOffset = x - getTrackCenterX(clamp(z, -165, 10));
    const flankRise = Math.pow(Math.abs(valleyOffset) / 68, 1.85) * 14.5 +
        smoothstep(45, 180, Math.abs(x)) * 18.0;
    // Northern back ridge beyond overlook (z < -165)
    const backRidge = smoothstep(-155, -240, z) * 26.0;
    // Southern highway valley drop behind car park (z > 18)
    const southDrop = -smoothstep(18, 95, z) * 6.5;
    // Natural Canterbury karst undulations (broad swells + medium hummocks + subtle dolines)
    const broadSwell = fbm2D(x * 0.014 + 3.1, z * 0.014 - 1.7, 3) * 4.2;
    const medHummock = fbm2D(x * 0.045 - 2.3, z * 0.045 + 4.4, 3) * 1.15;
    const microRoll = fbm2D(x * 0.14 + 7.2, z * 0.14 - 5.1, 2) * 0.18;
    // Flatten micro-roughness directly on the graded DOC gravel track for smooth walking
    const trackDist = getTrackDistance(x, z);
    const trackFlatten = smoothstep(TRACK_WIDTH_M * 0.65, TRACK_WIDTH_M * 2.6, trackDist);
    // Entry gate pad (around z=0..8, x=-6..6) kept gently graded
    const entryPad = smoothstep(5, 22, Math.hypot(x, z - 2));
    const rawHeight = mainClimb +
        flankRise +
        backRidge +
        southDrop +
        (broadSwell * 0.65 + (broadSwell * 0.35 + medHummock) * trackFlatten + microRoll * trackFlatten) *
            (0.25 + 0.75 * entryPad);
    return rawHeight;
}
/**
 * Analytical finite-difference terrain normal at (x, z).
 */
export function getTerrainNormal(x, z, eps = 0.25) {
    const hL = getTerrainHeight(x - eps, z);
    const hR = getTerrainHeight(x + eps, z);
    const hD = getTerrainHeight(x, z - eps);
    const hU = getTerrainHeight(x, z + eps);
    return new THREE.Vector3(hL - hR, 2 * eps, hD - hU).normalize();
}
