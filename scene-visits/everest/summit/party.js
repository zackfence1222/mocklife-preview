import * as T from "three";
import { loadClimber } from "../trail/character.js?v=crown-snow-1";

export async function placeSummitClimber(
  model,
  draw,
  { traverse = false } = {},
) {
  const group = new T.Group();
  group.name = "Summit_Party";
  model.add(group);
  const { geometry } = model.getObjectByName("Summit_Crown");
  const p = geometry.attributes.position,
    indices = geometry.index.array;
  const east = 0.69,
    south = -5.95,
    cells = new Map();
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2];
    const minX = Math.max(
      -10,
      Math.floor(Math.min(p.getX(a), p.getX(b), p.getX(c))),
    );
    const maxX = Math.min(
      10,
      Math.floor(Math.max(p.getX(a), p.getX(b), p.getX(c))),
    );
    const minZ = Math.max(
      -14,
      Math.floor(Math.min(p.getZ(a), p.getZ(b), p.getZ(c))),
    );
    const maxZ = Math.min(
      17,
      Math.floor(Math.max(p.getZ(a), p.getZ(b), p.getZ(c))),
    );
    if (maxX < minX || maxZ < minZ) continue;
    const triangle = [a, b, c].map((id) =>
      new T.Vector3().fromBufferAttribute(p, id),
    );
    for (let x = minX; x <= maxX; x++) {
      for (let z = minZ; z <= maxZ; z++) {
        const key = x + "," + z;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(triangle);
      }
    }
  }
  function surface(x, z) {
    const triangles = cells.get(Math.floor(x) + "," + Math.floor(z)) ?? [];
    for (const [a, b, c] of triangles) {
      const dx = x - a.x,
        dz = z - a.z,
        bx = b.x - a.x,
        bz = b.z - a.z,
        cx = c.x - a.x,
        cz = c.z - a.z;
      const det = bx * cz - bz * cx;
      if (Math.abs(det) < 1e-10) continue;
      const u = (dx * cz - dz * cx) / det,
        v = (bx * dz - bz * dx) / det;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001)
        return a.y + u * (b.y - a.y) + v * (c.y - a.y);
    }
    return null;
  }
  const character = await loadClimber(group, surface, { cinematic: traverse }),
    elevation = surface(east, south);
  if (elevation === null) throw Error("人物落脚点在峰顶网格外");
  character.update(
    {
      position: new T.Vector3(east, elevation, south),
      facing: 0.62,
      speed: 0,
      grounded: true,
    },
    1 / 30,
  );
  const contact = character.stats();
  const sink = Math.min(contact.leftSoleGap, contact.rightSoleGap);
  character.root.position.y -= sink;
  character.root.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(character.root, true);
  group.userData.support = {
    ...contact,
    standingHeight: bounds.max.y - bounds.min.y,
    leftSoleGap: contact.leftSoleGap - sink,
    rightSoleGap: contact.rightSoleGap - sink,
  };
  const report = document.querySelector("#human-scale");
  report.textContent = `人物按 1.78 米定标 · 当前站姿 ${group.userData.support.standingHeight.toFixed(2)} 米`;
  draw();
  return { character, surface };
}
