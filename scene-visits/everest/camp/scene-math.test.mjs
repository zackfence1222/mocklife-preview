import { test } from "node:test";
import assert from "node:assert/strict";
import {
  groundHeight,
  insideTent,
  canStand,
  route,
  sampleHeight,
} from "./scene-math.js";
import fs from "node:fs";
import zlib from "node:zlib";
const s = JSON.parse(
  fs.readFileSync(new URL("./assets/v05/scene.json", import.meta.url)),
);
const raw = zlib.gunzipSync(
  fs.readFileSync(
    new URL("./assets/v05/" + s.heightField.file, import.meta.url),
  ),
);
const heights = new Float32Array(
    raw.buffer,
    raw.byteOffset,
    raw.byteLength / 4,
  ),
  boxes = s.tentInstances.map((t) => t.collision);
test("height interpolation follows both triangles, not bilinear smoothing", () => {
  const a = new Float32Array([0, 0, 0, 1]);
  assert.equal(groundHeight(a, 0.75, -0.25, 2, 1, [0, 0]), 0.25);
  assert.equal(groundHeight(a, 0.25, -0.75, 2, 1, [0, 0]), 0.25);
});
test("rotated tent OBB handles its narrow and wide axes", () => {
  const b = { center: [0, 0, 0], halfExtents: [1, 1, 3], yaw: Math.PI / 2 };
  assert(insideTent(2, 0, b, 0));
  assert(!insideTent(0, 2, b, 0));
});
test("entire automatic route clears actual tent boxes and walk limits", () => {
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1],
      b = route[i],
      steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.04);
    let prev = groundHeight(heights, ...a);
    for (let j = 0; j <= steps; j++) {
      const x = a[0] + ((b[0] - a[0]) * j) / steps,
        z = a[1] + ((b[1] - a[1]) * j) / steps;
      assert(canStand(x, z, boxes), `blocked ${x},${z}`);
      const h = groundHeight(heights, x, z);
      assert(Math.abs(h - prev) < 0.28, `step ${x},${z}`);
      prev = h;
    }
  }
});
test("height field boundary queries are finite; movement bounds reject escape", () => {
  for (const p of [
    [-32, 28],
    [32, -36],
    [900, 900],
  ])
    assert(Number.isFinite(groundHeight(heights, ...p)));
  assert(!canStand(31, 0, boxes));
});
test("micro height samples wrap seamlessly", () => {
  const a = new Uint16Array([0, 65535, 65535, 0]);
  assert(
    Math.abs(sampleHeight(a, 0.2, 0.4, 2) - sampleHeight(a, 1.2, -0.6, 2)) <
      1e-10,
  );
});
