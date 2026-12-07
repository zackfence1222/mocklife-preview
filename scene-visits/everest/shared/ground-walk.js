import { MathUtils, Vector3 } from "three";

export const walkKeys = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function walkingInput(keys, stick) {
  let side = stick.x;
  let forward = -stick.y;
  for (const key of keys) {
    side += walkKeys[key][0];
    forward += walkKeys[key][1];
  }
  const magnitude = Math.max(1, Math.hypot(side, forward));
  return [side / magnitude, forward / magnitude];
}

export function moveGrounded(position, dx, dz, heightAt, walkable, stepLimit) {
  const startX = position.x;
  const startZ = position.z;
  for (const [stepX, stepZ] of [
    [dx, 0],
    [0, dz],
  ]) {
    if (!stepX && !stepZ) continue;
    const x = position.x + stepX;
    const z = position.z + stepZ;
    if (!walkable(x, z)) continue;
    const height = heightAt(x, z);
    if (height !== null && Math.abs(height - position.y) <= stepLimit)
      position.set(x, height, z);
  }
  return Math.hypot(position.x - startX, position.z - startZ);
}

export function turnTowardHeading(current, dx, dz, elapsed) {
  const target = Math.atan2(dx, dz);
  const delta =
    MathUtils.euclideanModulo(target - current + Math.PI, 2 * Math.PI) -
    Math.PI;
  return current + delta * (1 - Math.exp(-12 * elapsed));
}

export function followOnGround(
  camera,
  position,
  yaw,
  pitch,
  range,
  heightAt,
  clear,
) {
  const aim = new Vector3(position.x, position.y + 1.12, position.z);
  const direction = new Vector3(
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(yaw) * Math.cos(pitch),
  );
  let distance = range;
  if (clear) {
    for (let sample = 0.6; sample <= range; sample += 0.25) {
      const x = aim.x + direction.x * sample;
      const z = aim.z + direction.z * sample;
      if (!clear(x, z)) {
        distance = Math.max(0.65, sample - 0.26);
        break;
      }
    }
  }
  camera.position.copy(aim).addScaledVector(direction, distance);
  const elevation = heightAt(camera.position.x, camera.position.z);
  if (elevation !== null)
    camera.position.y = Math.max(camera.position.y, elevation + 0.52);
  camera.lookAt(aim);
}
