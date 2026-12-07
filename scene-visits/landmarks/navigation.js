import * as THREE from 'three';
import { acceleratedRaycast, MeshBVH } from './vendor/mesh-bvh.js';

const down = new THREE.Vector3(0, -1, 0);
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);

function nearestOnRoute(position, route) {
  let distance = Infinity, frame = 0, y = route[0].position.y;
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i].position, b = route[i + 1].position;
    const dx = b.x - a.x, dz = b.z - a.z;
    const x = position.x - a.x, z = position.z - a.z;
    const along = THREE.MathUtils.clamp((x * dx + z * dz) / Math.max(1e-8, dx * dx + dz * dz), 0, 1);
    const d = (x - along * dx) ** 2 + (z - along * dz) ** 2;
    if (d < distance) {
      distance = d;
      frame = i + along;
      y = THREE.MathUtils.lerp(a.y, b.y, along);
    }
  }
  return { distance, frame, y };
}

export function walkingArea(parts, route, config) {
  const radius = config.walkRadius ?? 0.8;
  const eye = config.eyeHeight ?? 1.62;
  const bounds = new THREE.Box3().setFromPoints(route.map(p => p.position)).expandByScalar(radius + 4.5);
  const objectBox = new THREE.Box3();
  const collidable = [];
  const built = new Set();
  for (const root of parts) {
    root.updateMatrixWorld(true);
    root.traverse(mesh => {
      if (!mesh.isMesh || mesh.userData.passThrough) return;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (materials.every(m => m.transparent || m.alphaTest > 0.05)) return;
      const geometry = mesh.geometry;
      geometry.computeBoundingBox();
      if (!objectBox.copy(geometry.boundingBox).applyMatrix4(mesh.matrixWorld).intersectsBox(bounds)) return;
      if (!built.has(geometry)) {
        geometry.boundsTree = new MeshBVH(geometry, { maxLeafSize: 12, indirect: true });
        built.add(geometry);
      }
      mesh.raycast = acceleratedRaycast;
      collidable.push(mesh);
    });
  }
  const ray = new THREE.Raycaster();
  ray.firstHitOnly = true;
  const wanted = new THREE.Vector3(), direction = new THREE.Vector3(), origin = new THREE.Vector3();
  const contacts = [];

  function hasWall(pos, step, side) {
    const travel = step.length();
    direction.copy(step).normalize();
    right.crossVectors(direction, up).normalize();
    for (const height of [-0.95, -0.18]) {
      for (const offset of [-side, side]) {
        origin.copy(pos).addScaledVector(right, offset);
        origin.y += height;
        ray.set(origin, direction);
        ray.far = travel + 0.23;
        contacts.length = 0;
        if (ray.intersectObjects(collidable, false, contacts).length) return true;
      }
    }
    return false;
  }

  function travel(position, step, dt) {
    wanted.copy(position).add(step);
    const nearest = nearestOnRoute(wanted, route);
    if (nearest.distance > radius * radius || hasWall(position, step, 0.14)) return false;
    origin.copy(wanted);
    origin.y = Math.max(nearest.y, position.y) + 0.30;
    ray.set(origin, down);
    ray.far = eye + 0.95;
    contacts.length = 0;
    const floor = ray.intersectObjects(collidable, false, contacts)[0];
    if (!floor && !config.walkFloorFromRoute && nearest.distance > 0.18 ** 2) return false;
    const targetEye = floor ? floor.point.y + eye : nearest.y;
    if (Math.abs(targetEye - nearest.y) > 0.35 || targetEye > position.y + 0.27) return false;
    wanted.y = THREE.MathUtils.lerp(position.y, targetEye, 1 - Math.exp(-13 * dt));
    position.copy(wanted);
    return true;
  }

  const step = new THREE.Vector3(), slide = new THREE.Vector3();
  return {
    areaObjects: collidable.length,
    nearestFrame: position => nearestOnRoute(position, route).frame,
    move(position, orientation, x, z, dt) {
      if (!dt || (!x && !z)) return false;
      forward.set(0, 0, -1).applyQuaternion(orientation).setY(0).normalize();
      right.crossVectors(forward, up).normalize();
      step.copy(forward).multiplyScalar(z).addScaledVector(right, x).normalize().multiplyScalar(dt * 1.45);
      if (travel(position, step, dt)) return true;
      slide.set(step.x, 0, 0);
      if (Math.abs(slide.x) > 0.001 && travel(position, slide, dt)) return true;
      slide.set(0, 0, step.z);
      return Math.abs(slide.z) > 0.001 && travel(position, slide, dt);
    },
  };
}
