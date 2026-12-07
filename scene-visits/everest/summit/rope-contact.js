import * as T from "three";
import { loadPhysics } from "../trail/physics.js";
import { braidedSheath, compactedSnow } from "./contact-materials.js";

export async function summitRopes(model, draw) {
  const R = await loadPhysics(),
    world = new R.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / 90;
  world.numSolverIterations = 20;
  const crown = model.getObjectByName("Summit_Crown"),
    rope = model.getObjectByName("Summit_Details");
  const terrain = crown.geometry.attributes.position,
    idx = crown.geometry.index.array;
  const verts = [],
    faces = [],
    remap = new Map(),
    buckets = new Map();
  function key(x, z) {
    return Math.floor(x * 5) + ":" + Math.floor(z * 5);
  }
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i];
    if (
      Math.abs(terrain.getX(a)) > 4 ||
      terrain.getZ(a) < -1 ||
      terrain.getZ(a) > 14
    )
      continue;
    for (let j = i; j < i + 3; j++) {
      const id = idx[j];
      if (!remap.has(id)) {
        remap.set(id, verts.length / 3);
        const x = terrain.getX(id),
          y = terrain.getY(id),
          z = terrain.getZ(id);
        verts.push(x, y, z);
        const k = key(x, z);
        if (!buckets.has(k)) buckets.set(k, []);
        buckets.get(k).push([id, x, y, z]);
      }
      faces.push(remap.get(id));
    }
  }
  const floor = world.createCollider(
    R.ColliderDesc.trimesh(
      new Float32Array(verts),
      new Uint32Array(faces),
      R.TriMeshFlags.FIX_INTERNAL_EDGES,
    ).setFriction(1.2),
  );
  const geom = rope.geometry,
    points = geom.attributes.position,
    normal = geom.attributes.normal,
    colors = geom.attributes.color;
  const per = points.count / 16,
    ends = 128,
    stride = 2,
    paths = [],
    radius = 0.012;
  braidedSheath(rope, per);
  const press = compactedSnow(crown.material);
  const rest = new T.Vector3(),
    tangent = new T.Vector3(),
    side = new T.Vector3(),
    up = new T.Vector3(),
    center = new T.Vector3();
  for (let n = 0; n < 2; n++) {
    const knots = [],
      base = [];
    for (let ring = 0; ring <= ends; ring++) {
      const p = new T.Vector3();
      for (let j = 0; j < 8; j++)
        p.add(rest.fromBufferAttribute(points, (per * n + ring) * 8 + j));
      base.push(p.multiplyScalar(1 / 8));
    }
    for (let ring = 0; ring <= ends; ring += stride) {
      const p = base[ring],
        pin = n !== 0 || ring <= 10 || ring >= 38;
      const desc = pin
        ? R.RigidBodyDesc.fixed()
        : R.RigidBodyDesc.dynamic()
            .lockRotations()
            .setLinearDamping(4.2)
            .setCcdEnabled(true);
      const body = world.createRigidBody(desc.setTranslation(p.x, p.y, p.z));
      world.createCollider(
        R.ColliderDesc.ball(radius)
          .setMass(0.22 * (ring ? p.distanceTo(base[ring - stride]) : 0.15))
          .setFriction(1.5)
          .setRestitution(0)
          .setCollisionGroups(0x00020001),
        body,
      );
      if (n === 0 && ring > 10 && ring <= 38) {
        const zero = { x: 0, y: 0, z: 0 };
        world.createImpulseJoint(
          R.JointData.rope(
            p.distanceTo(base[ring - stride]) * 1.004,
            zero,
            zero,
          ),
          knots.at(-1),
          body,
          true,
        );
      }
      knots.push(body);
    }
    paths.push({ knots, base, n });
  }
  floor.setCollisionGroups(0x00010002);
  for (let ring = 0; ring < per; ring++)
    for (let n = 0; n < 2; n++)
      for (let j = 0; j < 8; j++) {
        const i = (per * n + ring) * 8 + j,
          fleck = (ring + 2 * j) % 11 < 2,
          shade = 0.84 + 0.13 * Math.sin(ring * 0.6 + j * 1.7);
        const rgb = n ? [0.22, 0.19, 0.13] : [0.38, 0.066, 0.028];
        colors.setXYZ(
          i,
          ...rgb.map((c) => (fleck ? c * 0.52 + 0.16 : c * shade)),
        );
      }
  colors.needsUpdate = true;
  let grabbed = null,
    elapsed = 0,
    request = 0,
    last = 0,
    acc = 0,
    disturbed = false,
    contacts = 0,
    maxDepth = 0;
  function stamp(p) {
    for (let k = -1; k <= 1; k++)
      for (let j = -1; j <= 1; j++)
        for (const [id, x, y, z] of buckets.get(
          key(p.x + k * 0.2, p.z + j * 0.2),
        ) || []) {
          const d = Math.hypot(x - p.x, z - p.z);
          if (d > 0.052 || Math.abs(p.y - y) > 0.043) continue;
          const next = y - 0.008 * (1 - d / 0.052) ** 2;
          if (next < terrain.getY(id)) {
            terrain.setY(id, next);
            terrain.needsUpdate = true;
            maxDepth = Math.max(maxDepth, y - next);
          }
        }
  }
  function step() {
    if (grabbed) {
      const u = Math.min(1, elapsed / 0.95),
        lift = u * u * (3 - 2 * u);
      for (const { body, origin, weight } of grabbed) {
        const pos = body.translation(),
          v = body.linvel(),
          mass = body.mass(),
          dt = world.timestep;
        const clamp = (a) => Math.max(-18, Math.min(18, a));
        body.applyImpulse(
          {
            x:
              mass *
              dt *
              clamp(
                115 * (origin.x + 0.018 * weight * lift - pos.x) - 18 * v.x,
              ),
            y:
              mass *
              dt *
              clamp(
                9.81 +
                  115 * (origin.y + 0.17 * weight * lift - pos.y) -
                  18 * v.y,
              ),
            z: mass * dt * clamp(115 * (origin.z - pos.z) - 18 * v.z),
          },
          true,
        );
      }
      elapsed += world.timestep;
      if (elapsed > 1.18) grabbed = null;
    }
    world.step();
    if (disturbed && !grabbed) {
      const body = paths[0].knots[11];
      releaseTime += world.timestep;
      world.contactPair(floor, body.collider(0), (m) => {
        if (m.numSolverContacts() && !landed) {
          landed = true;
          low = body.translation().y;
        }
      });
      if (landed) {
        let y = body.translation().y;
        low = Math.min(low, y);
        rebound = Math.max(rebound, y - low);
        const quiet = paths[0].knots.slice(6, 19).every((k) => {
          const v = k.linvel();
          return Math.hypot(v.x, v.y, v.z) < 0.025;
        });
        quietFor = quiet ? quietFor + world.timestep : 0;
        if (quietFor > 0.2 && !settled) settled = releaseTime;
      }
    }
  }
  function update() {
    for (const { knots, n, base } of paths) {
      const nodes = knots.map((body) =>
        new T.Vector3().copy(body.translation()),
      );
      for (let r = 0; r <= ends; r++) {
        const k = Math.min(nodes.length - 2, Math.floor(r / stride));
        center.lerpVectors(nodes[k], nodes[k + 1], r / stride - k);
        const t = r / stride - k;
        const p0 = nodes[Math.max(0, k - 1)],
          p1 = nodes[k],
          p2 = nodes[k + 1],
          p3 = nodes[Math.min(nodes.length - 1, k + 2)];
        center.addScaledVector(
          rest
            .copy(p2)
            .sub(p0)
            .multiplyScalar(0.5)
            .sub(tangent.copy(p2).sub(p1)),
          t * (1 - t) * (1 - t),
        );
        center.addScaledVector(
          rest
            .copy(p3)
            .sub(p1)
            .multiplyScalar(0.5)
            .sub(tangent.copy(p2).sub(p1)),
          -t * t * (1 - t),
        );
        tangent.subVectors(p2, p0).lerp(rest.copy(p3).sub(p1), t).normalize();
        side.set(1, 0, 0).crossVectors(tangent, side).normalize();
        up.crossVectors(tangent, side);
        for (let j = 0; j < 8; j++) {
          const phi = (j * Math.PI) / 4;
          rest
            .copy(side)
            .multiplyScalar(Math.cos(phi))
            .addScaledVector(up, Math.sin(phi));
          const i = (per * n + r) * 8 + j;
          normal.setXYZ(i, rest.x, rest.y, rest.z);
          rest.multiplyScalar(radius).add(center);
          points.setXYZ(i, rest.x, rest.y, rest.z);
        }
      }
      let prevHit = false;
      for (let k = 1; k < knots.length - 1; k++) {
        let hit = false;
        world.contactPair(floor, knots[k].collider(0), (m) => {
          if (m.numSolverContacts()) hit = true;
        });
        if (hit) {
          stamp(nodes[k]);
          press(nodes[k].x, nodes[k].z, disturbed ? 0.95 : 0.66);
          if (prevHit)
            for (let s = 1; s < 10; s++) {
              center.lerpVectors(nodes[k - 1], nodes[k], s / 10);
              press(center.x, center.z, disturbed ? 0.95 : 0.66);
            }
          contacts++;
        }
        prevHit = hit;
      }
    }
    points.needsUpdate = true;
    normal.needsUpdate = true;
    draw();
  }
  function tick(now) {
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    last = now;
    acc += dt;
    while (acc >= world.timestep) {
      step();
      acc -= world.timestep;
    }
    update();
    if (now < until && !document.hidden) request = requestAnimationFrame(tick);
    else {
      request = 0;
      last = 0;
      if (
        document.querySelector("#caption").textContent.startsWith("绳索与雪面")
      )
        document.querySelector("#caption").textContent =
          contacts > 0
            ? "绳索与雪面 · 已松手，落地回弹 " +
              (rebound * 1000).toFixed(0) +
              " 毫米" +
              (settled ? " · " + settled.toFixed(1) + " 秒平稳" : "")
            : "绳索与雪面 · 已松手";
    }
  }
  let until = 0;
  let landed = false,
    low = 0,
    rebound = 0,
    releaseTime = 0,
    settled = 0,
    quietFor = 0;
  function wake(ms) {
    until = performance.now() + ms;
    if (!request) request = requestAnimationFrame(tick);
  }
  for (let i = 0; i < 100; i++) step();
  update();
  return {
    pluck() {
      if (request) return;
      landed = false;
      low = rebound = releaseTime = settled = quietFor = 0;
      grabbed = [9, 10, 11, 12, 13].map((k, i) => {
        const body = paths[0].knots[k];
        return {
          body,
          origin: { ...body.translation() },
          weight: [0.32, 0.75, 1, 0.75, 0.32][i],
        };
      });
      elapsed = 0;
      disturbed = true;
      wake(4800);
    },
    dispose() {
      cancelAnimationFrame(request);
      world.free();
    },
  };
}
