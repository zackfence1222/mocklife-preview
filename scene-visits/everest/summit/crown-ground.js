const footRadius = 0.32;
const maxRise = 0.34;
const diagonal = footRadius / Math.SQRT2;
const footing = [
  [footRadius, 0], [-footRadius, 0], [0, footRadius], [0, -footRadius],
  [diagonal, diagonal], [-diagonal, diagonal],
  [diagonal, -diagonal], [-diagonal, -diagonal],
];

export function createCrownExploration(surface) {
  return (x, z) => {
    // The high-resolution crown is the collision surface for on-foot views.
    if (x < -8 || x > 6 || z < -8 || z > 9) return false;
    const height = surface(x, z);
    if (height === null) return false;
    return footing.every(([dx, dz]) => {
      const neighbor = surface(x + dx, z + dz);
      return neighbor !== null && Math.abs(neighbor - height) <= maxRise;
    });
  };
}
