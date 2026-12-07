import * as T from "three";
import { approachTransfers, openingEye, openingFocus, openingFov } from "./opening-layout.mjs";

export function createBridgeCamera(camera, bridge) {
  const anchor = new T.Vector3();
  const worldEye = new T.Vector3();
  const worldTarget = new T.Vector3();
  const focus = new T.Vector3();
  const shoulder = new T.Vector3();
  const fitEye = new T.Vector3(...openingEye);
  const fitTarget = new T.Vector3(...openingFocus);
  const up = new T.Vector3(0, 1, 0);
  const shift = new T.Vector3();
  const startAnchor = new T.Vector3();
  const framing = new T.Vector3();
  let initialized = false;

  return {
    reset() {
      initialized = false;
    },
    update(character, { orbit = 0, pitch = 0, zoom = 1, dt = 0, time = 0 } = {}) {
      anchor.copy(character.position);
      anchor.x *= 0.4;
      if (!initialized) startAnchor.copy(anchor);
      const portrait = camera.aspect < 0.8;
      const scale = T.MathUtils.clamp(1 / zoom, 0.85, 1.15);
      shoulder.set(-.80, 0, 2.05).multiplyScalar(scale);
      shoulder.applyAxisAngle(up, T.MathUtils.clamp(orbit, -0.38, 0.52) * 0.8);
      worldEye.copy(anchor).add(shoulder);
      worldEye.y += 1.89 + pitch * 2.3;
      worldTarget.set(anchor.x * 0.14 + 0.05, anchor.y + 0.62 - pitch * 2.8, anchor.z - 0.75);
      const opening = 1 - T.MathUtils.smoothstep(time, 0.3, approachTransfers + 1.5);
      if (opening > 0) {
        shift.copy(anchor).sub(startAnchor).multiplyScalar(.35);
        worldEye.lerp(shoulder.copy(fitEye).add(shift).add(framing.set(orbit * .65,pitch * 2.3,(scale - 1) * 2.0)),opening);
        worldTarget.lerp(shoulder.copy(fitTarget).add(shift).add(framing.set(0,-pitch * 2.8,0)),opening);
      }
      bridge.localToWorld(worldEye);
      bridge.localToWorld(worldTarget);
      if (!initialized) {
        camera.position.copy(worldEye);
        focus.copy(worldTarget);
        initialized = true;
      } else {
        const settle = 1 - Math.exp(-13 * dt);
        camera.position.lerp(worldEye, settle);
        focus.lerp(worldTarget, settle);
      }
      camera.fov = T.MathUtils.lerp(portrait ? 60 : 55, portrait ? 68 : openingFov + 6, opening);
      camera.lookAt(focus);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
  };
}
