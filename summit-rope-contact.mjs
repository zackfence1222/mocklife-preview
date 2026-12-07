import {loadPhysics} from './snow-field-physics.mjs?build=khumbu-stride-31';
import {createRopeSnowBed, installRopeSheath} from './summit-rope-surface.mjs';

// The source has two 790-ring, eight-sided tubes. Only rings 10..38 of
// the red tube carry joints, with fixed pins at either end. All units are m.
const SIDES = 8, FIRST = 10, LAST = 38, STRIDE = 2, RADIUS = .012;
const STEP = 1 / 90;
const REACH_SECONDS = .72;
const GRIP_WEIGHTS = [.32, .75, 1, .75, .32];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function ropeGeometry(T, mesh) {
  const geometry = mesh.geometry;
  const positions = geometry.getAttribute('position'), normals = geometry.getAttribute('normal');
  const rings = positions.count / (2 * SIDES);
  if (rings !== 790 || normals.count !== positions.count || geometry.getAttribute('color')?.count !== positions.count) {
    throw new Error('峰顶绳网格与接触段不匹配');
  }
  const start = (FIRST + 1) * SIDES * 3, count = (LAST - FIRST - 1) * SIDES * 3;
  const originalPosition = positions.array.slice(start, start + count);
  const originalNormal = normals.array.slice(start, start + count);
  const v = new T.Vector3();
  function getCenters(line) {
    const centers = [];
    // Keep the nearby fixed line and the anchors in the same tap test. Their
    // actual projection can be closer to a finger than the active red strand.
    for (let r = 0; r <= LAST + 10; r++) {
      const p = new T.Vector3();
      for (let j = 0; j < SIDES; j++) p.add(v.fromBufferAttribute(positions, (line * rings + r) * SIDES + j));
      centers.push(p.multiplyScalar(1 / SIDES));
    }
    return centers;
  }
  const centers = [getCenters(0), getCenters(1)];
  const origins = centers[0].filter((_, r) => r >= FIRST && r <= LAST && (r - FIRST) % STRIDE === 0);
  const side = new T.Vector3(), up = new T.Vector3(), tangent = new T.Vector3();
  const cos = [], sin = [];
  for (let j = 0; j < SIDES; j++) {cos.push(Math.cos(j * Math.PI / 4)); sin.push(Math.sin(j * Math.PI / 4));}
  function dirty() {
    for (const attr of [positions, normals]) {
      attr.addUpdateRange(start, count);
      attr.needsUpdate = true;
    }
  }
  function update(nodes) {
    const line = centers[0];
    for (let r = FIRST + 1; r < LAST; r++) {
      const f = (r - FIRST) / STRIDE, k = Math.floor(f), t = f - k;
      const p0 = k > 0 ? nodes[k - 1] : line[FIRST - STRIDE];
      const p1 = nodes[k], p2 = nodes[k + 1], p3 = nodes[k + 2] ?? line[LAST + STRIDE];
      const t2 = t*t, t3 = t2*t;
      const point = line[r];
      point.copy(p0).multiplyScalar((2*t2 - t - t3)/2);
      point.addScaledVector(p1, (2 - 5*t2 + 3*t3)/2);
      point.addScaledVector(p2, (t + 4*t2 - 3*t3)/2);
      point.addScaledVector(p3, (t3 - t2)/2);
    }
    for (let r = FIRST + 1; r < LAST; r++) {
      const p = line[r];
      tangent.subVectors(line[r + 1], line[r - 1]).normalize();
      side.set(1, 0, 0).crossVectors(tangent, side).normalize();
      up.crossVectors(tangent, side);
      for (let j = 0; j < SIDES; j++) {
        const index = r * SIDES + j;
        v.copy(side).multiplyScalar(cos[j]).addScaledVector(up, sin[j]);
        normals.setXYZ(index, v.x, v.y, v.z);
        positions.setXYZ(index, p.x + v.x*RADIUS, p.y + v.y*RADIUS, p.z + v.z*RADIUS);
      }
    }
    dirty();
  }
  return {
    centers, origins, rings, update,
    restore() {
      positions.array.set(originalPosition, start);
      normals.array.set(originalNormal, start);
      dirty();
    }
  };
}

/**
 * Attach to the loaded, metre-scale scene_asset model. The host provides its
 * Three namespace and owns all input, drawing, simulation seconds and audio.
 * pull() accepts a world raycaster, the player's foot position (XYZ array or
 * Vector3), and optionally the viewport height in CSS px. It returns true once
 * on a visible, reachable moving strand. Destroy before disposing the model.
 */
export async function createSummitRopeContact({THREE: T, model, signal, onTension}) {
  signal?.throwIfAborted();
  const mesh = model.getObjectByName('Summit_Details'), crown = model.getObjectByName('Summit_Crown');
  if (!mesh?.isMesh || !crown?.isMesh || !crown.geometry.index) throw new Error('峰顶绳与雪冠未就绪');
  const R = await loadPhysics();
  signal?.throwIfAborted();
  const shape = ropeGeometry(T, mesh);
  const bed = createRopeSnowBed(T, crown, shape.origins);
  const world = new R.World({x: 0, y: -9.81, z: 0});
  let restoreSheath;
  try {
    world.timestep = STEP;
    world.numSolverIterations = 20;
    const floor = world.createCollider(R.ColliderDesc.trimesh(bed.vertices, bed.indices, R.TriMeshFlags.FIX_INTERNAL_EDGES)
      .setFriction(1.2).setCollisionGroups(0x00010002));
    const bodies = [], colliders = [];
    const end = shape.origins.length - 1;
    const zero = {x: 0, y: 0, z: 0};
    for (let k = 0; k <= end; k++) {
      const p = shape.origins[k];
      const span = k ? p.distanceTo(shape.origins[k - 1]) : .15;
      const desc = k === 0 || k === end ? R.RigidBodyDesc.fixed() :
        R.RigidBodyDesc.dynamic().lockRotations().setLinearDamping(4.2).setCcdEnabled(true);
      const body = world.createRigidBody(desc.setTranslation(p.x, p.y, p.z));
      colliders.push(world.createCollider(R.ColliderDesc.ball(RADIUS).setMass(.22 * span)
        .setFriction(1.5).setRestitution(0).setCollisionGroups(0x00020001), body));
      if (k) world.createImpulseJoint(R.JointData.rope(span * 1.004, zero, zero), bodies[k - 1], body, true);
      bodies.push(body);
    }
    restoreSheath = installRopeSheath(mesh, shape.rings);
    const nodes = shape.origins.map(p => p.clone());
    const lerpPoint = new T.Vector3();
    let contacts = 0, grippedContact = false;
    let phase = 'ready', paused = false, disposed = false, fraction = 0;
    let center = Math.floor(end / 2), grip = [], pullCount = 0, stepCount = 0;
    let tensionReported = false;
    let liftTime = 0, releaseTime = 0, quietTime = 0, settleSeconds = null;
    let initialHeight = nodes[center].y, maxLift = 0, landed = false, lowestY = 0, rebound = 0;
    function readContacts() {
      contacts = 0;
      grippedContact = false;
      let lastHit = false;
      for (let k = 0; k <= end; k++) {
        const p = nodes[k].copy(bodies[k].translation());
        let hit = false;
        world.contactPair(floor, colliders[k], manifold => {if (manifold.numSolverContacts()) hit = true;});
        if (hit) {
          contacts++;
          if (k === center) grippedContact = true;
          bed.stamp(p);
          bed.pressure(p.x, p.z, pullCount ? .95 : .66);
          if (lastHit) for (let i = 1; i < 10; i++) {
            lerpPoint.lerpVectors(nodes[k - 1], p, i / 10);
            bed.pressure(lerpPoint.x, lerpPoint.z, pullCount ? .95 : .66);
          }
        }
        lastHit = hit;
      }
      bed.flush();
    }
    function release() {
      if (phase !== 'lifting') return false;
      grip.length = 0;
      phase = 'settling';
      return true;
    }
    function step() {
      if (phase === 'lifting') {
        const t = clamp((liftTime - REACH_SECONDS) / .95, 0, 1), u = t*t*(3 - 2*t);
        if (liftTime >= REACH_SECONDS) {
          for (const {body, origin, weight} of grip) {
            const p = body.translation(), v = body.linvel(), m = body.mass() * STEP;
            body.applyImpulse({
              x: m * clamp(115*(origin.x + .018*weight*u - p.x) - 18*v.x, -18, 18),
              y: m * clamp(9.81 + 115*(origin.y + .17*weight*u - p.y) - 18*v.y, -18, 18),
              z: m * clamp(115*(origin.z - p.z) - 18*v.z, -18, 18)
            }, true);
          }
        }
        liftTime += STEP;
        if (liftTime >= REACH_SECONDS + 1.18) release();
      }
      world.step();
      stepCount++;
      if (phase === 'settling') releaseTime += STEP;
    }
    function checkLanding(dt) {
      const y = nodes[center].y;
      maxLift = Math.max(maxLift, y - initialHeight);
      if (phase === 'lifting' && !tensionReported && liftTime >= REACH_SECONDS && maxLift >= .006) {
        tensionReported = true;
        onTension?.();
      }
      if (phase !== 'settling') return;
      if (!landed && grippedContact) {landed = true; lowestY = y;}
      if (landed) {
        lowestY = Math.min(lowestY, y);
        rebound = Math.max(rebound, y - lowestY);
      }
      const quiet = contacts > 0 && bodies.every(body => {
        const v = body.linvel();
        return v.x*v.x + v.y*v.y + v.z*v.z < .025**2;
      });
      quietTime = quiet ? quietTime + dt : 0;
      if (quietTime >= .2) settleSeconds = releaseTime;
      if (settleSeconds !== null || releaseTime >= 4.8) {phase = 'ready'; fraction = 0;}
    }
    // A one-time equilibrium for the two pins and their short length of slack.
    // No idle simulation, RAF, audio event or host-time consumption follows.
    for (let i = 0; i < 100; i++) world.step();
    readContacts();
    shape.update(nodes);
    initialHeight = nodes[center].y;

    const inverse = new T.Matrix4(), localRay = new T.Ray();
    const foot = new T.Vector3(), onRay = new T.Vector3(), atStrand = new T.Vector3();
    const sight = new T.Vector3(), target = new T.Vector3();
    const groundRay = new T.Raycaster();
    function pull(raycaster, player, viewportHeight) {
      if (disposed || paused || phase !== 'ready' || !raycaster?.ray || !player) return false;
      for (let object = mesh; object; object = object.parent) if (!object.visible) return false;
      mesh.updateWorldMatrix(true, false);
      inverse.copy(mesh.matrixWorld).invert();
      localRay.copy(raycaster.ray).applyMatrix4(inverse);
      if (Array.isArray(player) || ArrayBuffer.isView(player)) foot.fromArray(player);
      else foot.copy(player);
      foot.applyMatrix4(inverse);
      if (!Number.isFinite(foot.x + foot.y + foot.z) || foot.distanceToSquared(nodes[Math.floor(end / 2)]) > 7) return false;
      let nearest = Infinity, ring = 0, lineId = -1, distance = 0;
      for (let line = 0; line < shape.centers.length; line++) {
        const points = shape.centers[line];
        for (let r = 1; r < points.length; r++) {
          const a = points[r - 1], b = points[r];
          const gap = localRay.distanceSqToSegment(a, b, onRay, atStrand);
          if (gap >= nearest || onRay.distanceToSquared(localRay.origin) < .001) continue;
          nearest = gap; lineId = line; distance = localRay.origin.distanceTo(onRay);
          ring = r - 1 + a.distanceTo(atStrand)/a.distanceTo(b);
        }
      }
      if (lineId !== 0 || ring <= FIRST + .5 || ring >= LAST - .5 || distance > 14) return false;
      const halfAngle = (raycaster.camera?.getEffectiveFOV?.() ?? 60) * Math.PI / 360;
      const touchRadius = viewportHeight > 0 ? 22 * 2 * distance * Math.tan(halfAngle) / viewportHeight : .12;
      if (nearest > clamp(touchRadius, .035, .22)**2) return false;
      const selected = clamp(Math.round((ring - FIRST) / STRIDE), 1, end - 1);
      const here = nodes[selected];
      // A kneeling climber can reach beside the planted boot. Reaching
      // downslope costs more horizontal range while the uphill knee supports the load.
      const drop=foot.y-here.y, flat=Math.hypot(foot.x-here.x,foot.z-here.z);
      if (Math.abs(drop) > .23 || flat + Math.max(0,drop-.04)*1.15 > .76) return false;

      // A finger may land beside the narrow tube. Check visibility from the
      // camera to the chosen ring itself, through the actual rendered crown.
      target.copy(here).applyMatrix4(mesh.matrixWorld);
      sight.subVectors(target, raycaster.ray.origin);
      groundRay.set(raycaster.ray.origin, sight.normalize());
      groundRay.near = 0;
      groundRay.far = Math.max(0, target.distanceTo(groundRay.ray.origin) - .025);
      if (groundRay.intersectObject(crown, false).length) return false;

      center = selected;
      grip = [];
      for (let k = Math.max(1, center - 2); k <= Math.min(end - 1, center + 2); k++) {
        grip.push({body: bodies[k], origin: nodes[k].clone(), weight: GRIP_WEIGHTS[k - center + 2]});
      }
      pullCount++;
      tensionReported = false;
      phase = 'lifting';
      initialHeight = here.y;
      liftTime = releaseTime = quietTime = maxLift = rebound = 0;
      settleSeconds = null;
      landed = false;
      return true;
    }

    return {
      pull, release,
      update(dtSeconds) {
        if (disposed || paused || phase === 'ready' || !(dtSeconds > 0 && dtSeconds <= .1001)) return;
        fraction += dtSeconds;
        const steps = Math.floor((fraction + 1e-10) / STEP);
        if (!steps) return;
        fraction = Math.max(0, fraction - steps * STEP);
        for (let i = 0; i < steps; i++) step();
        readContacts();
        shape.update(nodes);
        checkLanding(steps * STEP);
      },
      handTarget(out) {
        if (phase !== 'lifting' || paused) return null;
        return mesh.localToWorld(out.copy(nodes[center]));
      },
      pause() {if (!disposed) {release(); paused = true; fraction = 0;}},
      resume() {if (!disposed) {paused = false; fraction = 0;}},
      stats() {
        return {
          phase, paused, pullCount, stepCount, pickWorld: [3, 7, 11].map(k => mesh.localToWorld(target.copy(nodes[k])).toArray()),
          liftM: nodes[center].y - initialHeight, maxLiftM: maxLift, contactKnots: contacts, reboundM: rebound, landed,
          settleSeconds, dynamicKnots: end - 1, floorTriangles: bed.indices.length / 3, ...bed.stats()
        };
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        phase = 'disposed';
        grip.length = 0;
        world.free();
        shape.restore();
        restoreSheath();
        bed.dispose();
      }
    };
  } catch (error) {
    world.free();
    shape.restore();
    restoreSheath?.();
    bed.dispose();
    throw error;
  }
}
