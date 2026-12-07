// Authored activity inside the metre-registered camp. Local -Z leads out of camp.
const carrierWaypoints = [
  [2.55, 7.1], [3.1, 3.1], [4.2, 1.4], [6.1, -3.4], [8.2, -4.6],
  [11.8, -5.9], [15, -6.1], [16.0, -5.0], [13.6, 0],
  [10.2, 5], [9.8, 10.2], [8.6, 15.5], [4.1, 15.7],
];
const ramp = (low, high, value) => {
  const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
};

export function campCarrierTrack(T, camp, sample) {
  if (!camp) return null;
  const curve = new T.CatmullRomCurve3(carrierWaypoints.map(([x, z]) => {
    const [wx, wz] = camp.world(x, z);
    return new T.Vector3(wx, 0, wz);
  }), true);
  curve.arcLengthDivisions = 384;
  const metres = curve.getLength();
  const a = new T.Vector3(), b = new T.Vector3();
  let previousY;
  // The walker follows the same registered terrain as the player and gives tent cloth room.
  for (let i = 0, count = Math.ceil(metres / .18); i <= count; i++) {
    curve.getPointAt(i / count, a);
    const y = sample(a.x, a.z);
    if (!Number.isFinite(y) || (i > 0 && Math.abs(y - previousY) > .13)
        || camp.solidXYZ(a.x, a.z, undefined, .52)) return null;
    previousY = y;
  }
  return {
    metres,
    at(distanceM) {
      const u = ((distanceM % metres) + metres) % metres / metres;
      curve.getPointAt(u, a);
      curve.getTangentAt(u, b);
      return { x:a.x, z:a.z, y:sample(a.x, a.z), yaw:Math.atan2(b.x, b.z) };
    },
  };
}

// The camp's prevailing wind direction is simulated along local +X. Its acoustic
// shadow starts at the actual mess tent footprint and blends back into open wind.
export function campWindExposure(camp, x, z) {
  const tent = camp?.messTent;
  if (!tent) return 1;
  const [lx, lz] = camp.local(x, z);
  const dx = lx - tent.center[0], dz = lz - tent.center[2];
  const reach = tent.halfExtents[1] * 6;
  if (dx < 0 || dx > reach + 3 || Math.abs(dz) > 7) return 1;
  const cos = Math.cos(tent.yaw), sin = Math.sin(tent.yaw);
  const bounds = [tent.halfExtents[0], tent.halfExtents[2]];
  // Horizontal line through the rotated collision box at the player's local Z.
  const line = (offset, slope, extent) => {
    if (Math.abs(slope) < 1e-7) return Math.abs(offset) < extent ? [-Infinity, Infinity] : null;
    const a = (-extent - offset) / slope, b = (extent - offset) / slope;
    return [Math.min(a, b), Math.max(a, b)];
  };
  const along = line(-sin * dz, cos, bounds[0]);
  const across = line(cos * dz, sin, bounds[1]);
  if (!along || !across) return 1;
  const near = Math.max(along[0], across[0]), far = Math.min(along[1], across[1]);
  if (near >= far || dx < far) return 1;
  const behind = dx - far;
  const cover = ramp(0, 1.3, far - near);
  return 1 - .79 * cover * ramp(0, .7, behind) * (1 - ramp(1, reach, behind));
}

export function createCampWindRibbons({ T, scene, camp, support }) {
  if (!camp?.messTent) return null;
  const root = new T.Group();
  root.name = '大本营 · 帐篷夹道风布';
  const poleGeometry = new T.CylinderGeometry(.014, .026, 1.4, 6);
  const poleMaterial = new T.MeshStandardMaterial({ color:0x645b4a, roughness:.86 });
  const fabricMaterial = new T.MeshStandardMaterial({
    color:0xd59b65, roughness:.95, side:T.DoubleSide,
  });
  const markers = [];
  const [centerX, , centerZ] = camp.messTent.center;
  const align = new T.Vector3(camp.c, 0, -camp.s);
  for (const side of [-1, 1]) {
    const [x, z] = camp.world(centerX + side * 4.2, centerZ + .55);
    if (camp.solidXYZ(x, z)) continue;
    const assembly = new T.Group();
    assembly.rotation.y = Math.atan2(-align.z, align.x);
    const pole = new T.Mesh(poleGeometry, poleMaterial);
    pole.position.y = .7;
    const geometry = new T.PlaneGeometry(1, 1, 7, 2);
    const fabric = new T.Mesh(geometry, fabricMaterial);
    fabric.frustumCulled = false;
    assembly.add(pole, fabric);
    root.add(assembly);
    const exposure = campWindExposure(camp, x, z);
    markers.push({ x, z, assembly, geometry, exposure });
  }
  scene.add(root);
  let lastFrame = -1;
  return {
    update(player, seconds, zoom, wind) {
      root.visible = zoom < 45 && Math.hypot(player[0]-camp.entry.x, player[2]-camp.entry.z) < 80;
      if (!root.visible || Math.floor(seconds * 16) === lastFrame) return;
      lastFrame = Math.floor(seconds * 16);
      for (const { x, z, assembly, geometry, exposure } of markers) {
        const y = support(x, z);
        assembly.visible = Number.isFinite(y);
        if (!assembly.visible) continue;
        assembly.position.set(x, y, z);
        const air = ramp(.35, 5.1, wind) * exposure;
        const lift = air * 1.43;
        const reach = .70 * Math.sin(lift);
        const hang = .70 * Math.cos(lift);
        const positions = geometry.attributes.position;
        for (let n = 0; n < positions.count; n++) {
          const u = n % 8 / 7, v = Math.floor(n / 8) / 2 - .5;
          const flutter = Math.sin(seconds * 7.9 - u * 7) * u * air;
          positions.setXYZ(n,
            u * reach,
            1.31 - u * hang + v * (.14 - .06 * u) + .06 * flutter,
            .058 * flutter + u * v * .03);
        }
        positions.needsUpdate = true;
        geometry.computeVertexNormals();
      }
    },
    stats: () => markers.map(({ x, z, exposure }) => ({ x, z, exposure })),
    dispose() {
      root.removeFromParent();
      poleGeometry.dispose();
      poleMaterial.dispose();
      fabricMaterial.dispose();
      for (const marker of markers) marker.geometry.dispose();
    },
  };
}
