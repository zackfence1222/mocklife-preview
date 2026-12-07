import { MathUtils } from "three";
import { refineSnowMesh } from "./refine-snow-mesh.js";

const { lerp, smoothstep } = MathUtils;

// Drifts gathered in the lee of the crown. Length, half-width and relief are in metres.
const drifts = [
  [-1.82, -1.62, .49, 1.30, .57, .14],
  [-2.48, -.96, -.21, .68, .38, .105],
  [-2.92, 1.53, .74, 1.33, .67, .16],
  [-2.43, 4.78, .07, 1.76, .58, .17],
  [1.36, -4.33, -.20, 1.61, .67, .18],
  [1.18, -.15, -.80, .88, .64, .10],
  [1.63, 1.21, -.54, 1.03, .58, .12],
  [2.53, 3.38, .11, 1.56, .77, .15],
  [1.05, 5.63, -.43, .64, .48, .13],
].map(([x, z, yaw, length, width, height]) => ({
  x, z, length, width, height, sin: Math.sin(yaw), cos: Math.cos(yaw),
}));

// Offset and depth of the east shoulder down the ridge. Leave one broad washout
// close to the crown and shorter, broken banks near the rope and at the far end.
const banks = [
  [-6.5, 1.98, 0], [-4.5, 1.65, .68], [-3.4, 1.32, .85],
  [-2.3, 1.43, .78], [-.65, 1.91, .52], [.19, 2.10, .29],
  [1.54, 1.57, .73], [2.81, 1.71, .58], [4.89, 1.25, .38],
  [6.34, 1.67, .58], [8.45, 2.18, .33], [11.6, 2.27, 0],
];

function eastBank(z) {
  const next = banks.findIndex(point => point[0] > z);
  if (next < 1) return [2, 0];
  const [a, start, depth] = banks[next - 1];
  const [b, end, nextDepth] = banks[next];
  const blend = smoothstep(z, a, b);
  return [lerp(start, end, blend), lerp(depth, nextDepth, blend)];
}

function driftHeight(x, z) {
  let height = 0;
  for (const drift of drifts) {
    const dx = x - drift.x, dz = z - drift.z;
    if (Math.abs(dx) > drift.length || Math.abs(dz) > drift.length) continue;
    const along = (dx * drift.sin + dz * drift.cos) / drift.length;
    const across = (dx * drift.cos - dz * drift.sin) / drift.width;
    const lateral = across + .32 * along * along + .16 * along;
    const shape = smoothstep(lateral, -1.20, 0) * (1 - smoothstep(lateral, -.08, .49));
    const scour = .20 * Math.exp(-((lateral - .56) ** 2) / .25);
    height += drift.height * (1 - smoothstep(Math.abs(along), .16, 1)) * (shape - scour);
  }
  return height;
}

function brokenCrust(x, z, size) {
  const u = x / size, v = z / size;
  const a = Math.floor(u), b = Math.floor(v);
  const hash = (offset) => {
    const value = Math.sin(57.3 * a + 23.9 * b + offset) * 43758.5453;
    return value - Math.floor(value);
  };
  const dx = u - a - lerp(.31, .69, hash(3)), dz = v - b - lerp(.32, .68, hash(7));
  const radius = Math.hypot(dx + dz * .18, dz);
  return (1 - smoothstep(radius, .07, .30)) * (hash(13) - .23);
}

// Shallow heel and forefoot depressions beyond the anchors. The active boot imprints
// add detail on top of this older, compacted snow during gameplay.
function compressedTrail(x, z, center) {
  const along = smoothstep(z, -.30, .26) * (1 - smoothstep(z, 1.33, 1.53));
  const side = x - center;
  const tread = (1 - smoothstep(Math.abs(side), .23, .39)) * .049;
  const step = Math.round((z - .11) / .39);
  const stepZ = .11 + step * .39;
  const lateral = side - (step % 2 === 0 ? -.12 : .12);
  const front = (z - stepZ) / .16;
  const width = lerp(.085, .108, smoothstep(-front, -.4, .67));
  const sole = Math.hypot(lateral / width, front);
  const boot = .030 * (1 - smoothstep(sole, .46, .98));
  const crumbs = .012 * (smoothstep(sole, .64, .94) - smoothstep(sole, .98, 1.29));
  return along * (crumbs - boot - tread);
}

export function shapeSummitCrown(geometry, tracks) {
  refineSnowMesh(geometry);
  const vertices = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  const start = -8, stepSize = .10, samples = 221;
  const left = new Float32Array(samples), right = new Float32Array(samples);
  const bankEdge = new Float32Array(samples), bankDepth = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const z = start + i * stepSize;
    left[i] = tracks.pointAt(z, 0).x;
    right[i] = tracks.pointAt(z, 1).x;
    [bankEdge[i], bankDepth[i]] = eastBank(z);
  }
  function displacement(x, z) {
    if (x < -8 || x > 8 || z <= start || z >= 13.9) return 0;
    const t = (z - start) / stepSize, k = Math.floor(t);
    const line1 = lerp(left[k], left[k + 1], t - k);
    const line2 = lerp(right[k], right[k + 1], t - k);
    const center = lerp(-.08, (line1 + line2) * .5, smoothstep(z, 0, 1.75));
    const side = x - center;

    // Reference photos show a rounded shoulder on the windward side and an
    // intermittent, much steeper snow bank on the east side of the final ridge.
    const edge = lerp(bankEdge[k], bankEdge[k + 1], t - k);
    const depth = lerp(bankDepth[k], bankDepth[k + 1], t - k);
    const offset = side - edge;
    const ledge = .28 * depth * smoothstep(offset, -1.02, -.17) * (1 - smoothstep(offset, -.07, .32));
    const flank = depth * smoothstep(offset, -.03, .46)
      * (1 - smoothstep(offset, 1.42, 4.05));
    const windward = .24 * smoothstep(-side, .79, 1.88) * (1 - smoothstep(-side, 2.05, 5.7))
      * smoothstep(z, -6.4, -2.8) * (1 - smoothstep(z, 6.8, 12.8));
    const shoulders = ledge - flank - windward;

    const outsideBootPath = smoothstep(Math.abs(side), .53, 1.06);
    const fromRope = Math.min(Math.abs(x - line1), Math.abs(x - line2));
    const ropeClearance = lerp(1, smoothstep(fromRope, .22, .53), smoothstep(z, 1.19, 1.45));
    const crownFalloff = 1 - smoothstep(Math.hypot(x * .94, z * .62), 4.1, 7.5);
    const crestSnow = crownFalloff * (.057 * brokenCrust(x, z, .42)
      + .031 * brokenCrust(x + z * .29, z - 1.57, .27));
    const fines = crownFalloff * (.026 * brokenCrust(x - .29, z + x * .52, .155)
      + .015 * brokenCrust(x + z * .18, z + .49, .092));
    const floorGrains = .20 * (1 - smoothstep(z, 1.09, 1.44));
    return (shoulders + driftHeight(x, z) + crestSnow) * outsideBootPath * ropeClearance
      + fines * Math.max(outsideBootPath, floorGrains) * ropeClearance + compressedTrail(x, z, center);
  }

  // The source mesh has thin polar triangles at the summit. Face-area averaging
  // makes their interpolated normals streak across nearby boot depressions. Keep
  // the authored terrain slope, and differentiate the new snow in world metres.
  const epsilon = .038;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), z = vertices.getZ(i);
    if (x <= -8 || x >= 8 || z <= start || z >= 13.9) continue;
    vertices.setY(i, vertices.getY(i) + displacement(x, z));
    const dx = (displacement(x + epsilon, z) - displacement(x - epsilon, z)) / (2 * epsilon);
    const dz = (displacement(x, z + epsilon) - displacement(x, z - epsilon)) / (2 * epsilon);
    const ny = normals.getY(i);
    const nx = normals.getX(i) - ny * dx, nz = normals.getZ(i) - ny * dz;
    const length = Math.hypot(nx, ny, nz) || 1;
    normals.setXYZ(i, nx / length, ny / length, nz / length);
  }

  vertices.needsUpdate = true;
  normals.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}
