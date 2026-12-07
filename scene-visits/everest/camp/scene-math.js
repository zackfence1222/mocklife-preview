export function groundHeight(
  data,
  x,
  z,
  size = 1281,
  spacing = 0.05,
  origin = [-32, -28],
) {
  const col = Math.max(0, Math.min(size - 1.000001, (x - origin[0]) / spacing));
  const row = Math.max(
    0,
    Math.min(size - 1.000001, (-z - origin[1]) / spacing),
  );
  const i = Math.floor(col),
    j = Math.floor(row),
    u = col - i,
    v = row - j,
    k = j * size + i;
  const a = data[k],
    b = data[k + 1],
    c = data[k + size],
    d = data[k + size + 1];
  return v <= u ? a + u * (b - a) + v * (d - b) : a + v * (c - a) + u * (d - c);
}
export function insideTent(x, z, box, radius = 0.24) {
  const dx = x - box.center[0],
    dz = z - box.center[2],
    c = Math.cos(box.yaw),
    s = Math.sin(box.yaw);
  return (
    Math.abs(c * dx - s * dz) < box.halfExtents[0] + radius &&
    Math.abs(s * dx + c * dz) < box.halfExtents[2] + radius
  );
}
export function canStand(x, z, boxes) {
  return (
    x > -30 &&
    x < 30 &&
    z > -34 &&
    z < 26 &&
    !boxes.some((b) => insideTent(x, z, b))
  );
}
export const route = [
  [0, 18],
  [0, 8],
  [0, -3],
  [0, -12],
  [2, -17],
  [2, -25],
];
export function mixWeight(x, y) {
  let t = Math.max(
    0,
    Math.min(
      1,
      (0.5 + 0.32 * Math.sin(x * 0.37 + y * 0.19) * Math.cos(y * 0.43) - 0.43) /
        0.14,
    ),
  );
  return t * t * (3 - 2 * t);
}
export function sampleHeight(a, u, v, n = 1536) {
  const x = ((((u % 1) + 1) % 1) * n - 0.5 + n) % n,
    y = ((((v % 1) + 1) % 1) * n - 0.5 + n) % n,
    i = Math.floor(x),
    j = Math.floor(y),
    fx = x - i,
    fy = y - j;
  const read = (i, j) => (a[(j % n) * n + (i % n)] / 65535) * 0.4 - 0.15;
  return (
    read(i, j) * (1 - fx) * (1 - fy) +
    read(i + 1, j) * fx * (1 - fy) +
    read(i, j + 1) * (1 - fx) * fy +
    read(i + 1, j + 1) * fx * fy
  );
}
export function microHeight(a, b, x, y) {
  const ua = x / 2.5 + 0.12 * Math.sin(y * 0.37 + x * 0.13),
    va = y / 2.5 + 0.12 * Math.cos(x * 0.27 - y * 0.11),
    c = Math.cos(0.61),
    s = Math.sin(0.61),
    w = mixWeight(x, y);
  return (
    sampleHeight(a, ua, va) * (1 - w) +
    sampleHeight(
      b,
      (c * x - s * y) / 3.1 + 0.31,
      (s * x + c * y) / 3.1 + 0.73,
    ) *
      w
  );
}
