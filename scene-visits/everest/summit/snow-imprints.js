import * as T from "three";

const width = 1024;
const height = 1024;
const minX = -8.5;
const minZ = -8.5;
const spanX = 15;
const spanZ = 18;
const limit = 100;
const soft = T.MathUtils.smoothstep;

function roundedBox(x, y, w, h, radius) {
  const dx = Math.abs(x) - w + radius;
  const dy = Math.abs(y) - h + radius;
  return (
    Math.hypot(Math.max(0, dx), Math.max(0, dy)) +
    Math.min(0, Math.max(dx, dy)) -
    radius
  );
}

export function createSnowImprints() {
  const pixels = new Uint8Array(width * height * 2);
  const texture = new T.DataTexture(pixels, width, height, T.RGFormat);
  texture.minFilter = T.LinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  const stamps = [];
  const boundary = new T.Vector4(minX, minZ, 1 / spanX, 1 / spanZ);

  function paint({ x, z, heading, side }) {
    const u = (x - minX) / spanX * width;
    const v = (z - minZ) / spanZ * height;
    const radiusX = width * 0.23 / spanX;
    const radiusZ = height * 0.23 / spanZ;
    const s = Math.sin(heading);
    const c = Math.cos(heading);
    const sign = side === "Left" ? 1 : -1;
    const endRow = Math.min(height, Math.ceil(v + radiusZ));
    const endColumn = Math.min(width, Math.ceil(u + radiusX));
    for (let row = Math.max(0, Math.floor(v - radiusZ)); row < endRow; row++) {
      for (let col = Math.max(0, Math.floor(u - radiusX)); col < endColumn; col++) {
        const dx = (col + 0.5 - u) * spanX / width;
        const dz = (row + 0.5 - v) * spanZ / height;
        const along = dx * s + dz * c;
        const across = (dx * c - dz * s) * sign;
        const fore = roundedBox(
          across - 0.008, along - 0.059, 0.079, 0.116, 0.047,
        );
        const heel = roundedBox(
          across + 0.006, along + 0.102, 0.064, 0.078, 0.034,
        );
        const edge = Math.min(fore, heel);
        const organic =
          Math.sin(71 * along + 43 * across + x) *
          Math.cos(53 * along - 91 * across + z);
        const tread = soft(
          Math.cos(114 * (along + 0.36 * Math.abs(across))),
          0,
          0.9,
        );
        const depth =
          (1 - soft(edge + organic * 0.006, -0.024, 0.015)) *
          (0.6 + 0.12 * tread + 0.12 * soft(-along, 0.02, 0.15));
        const rim =
          soft(edge, -0.022, 0.008) *
          (1 - soft(edge, 0.015, 0.047)) *
          (0.65 + organic * 0.28);
        const index = (row * width + col) * 2;
        pixels[index] = Math.max(pixels[index], Math.round(depth * 255));
        pixels[index + 1] = Math.max(pixels[index + 1], Math.round(rim * 255));
      }
    }
  }

  return {
    uniforms: {
      snowStepMap: { value: texture },
      snowStepBounds: { value: boundary },
    },
    stamp(contact) {
      stamps.push(contact);
      if (stamps.length > limit) {
        stamps.shift();
        pixels.fill(0);
        stamps.forEach(paint);
      } else {
        paint(contact);
      }
      texture.needsUpdate = true;
    },
    dispose() {
      texture.dispose();
    },
  };
}
