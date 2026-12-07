// Calibrated existing arm rig with anatomical length limits for wall contact.
import * as T from "three";

function limbFrame(direction, normal) {
  const along = direction.clone().normalize();
  const across = normal
    .clone()
    .addScaledVector(along, -normal.dot(along))
    .normalize();
  const front = new T.Vector3().crossVectors(across, along).normalize();
  return new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(across, along, front),
  );
}

function orient(bone, worldRotation) {
  const inverseParent = bone.parent
    .getWorldQuaternion(new T.Quaternion())
    .invert();
  bone.quaternion.copy(inverseParent.multiply(worldRotation)).normalize();
  bone.updateWorldMatrix(false, true);
}

export function createTrekkingArmRig(root, bones) {
  root.updateMatrixWorld(true);
  const arms = ["Left", "Right"].map((side) => {
    const upper = bones[side + "Arm"];
    const forearm = bones[side + "ForeArm"];
    const hand = bones[side + "Hand"];
    const shoulder = upper.getWorldPosition(new T.Vector3());
    const elbow = forearm.getWorldPosition(new T.Vector3());
    const wrist = hand.getWorldPosition(new T.Vector3());
    const upperAxis = elbow.clone().sub(shoulder);
    const lowerAxis = wrist.sub(elbow);
    const bend = new T.Vector3().crossVectors(upperAxis, lowerAxis).normalize();
    const upperRest = limbFrame(upperAxis, bend).invert();
    const lowerRest = limbFrame(lowerAxis, bend).invert();
    return {
      side,
      upper,
      forearm,
      hand,
      armLength: upperAxis.length(),
      forearmLength: lowerAxis.length(),
      upperOffset: upperRest.multiply(
        upper.getWorldQuaternion(new T.Quaternion()),
      ),
      lowerOffset: lowerRest
        .clone()
        .multiply(forearm.getWorldQuaternion(new T.Quaternion())),
      handOffset: lowerRest.multiply(
        hand.getWorldQuaternion(new T.Quaternion()),
      ),
    };
  });

  return (phase, grade, posture, contact) => {
    const forward = new T.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
    const right = new T.Vector3(1, 0, 0).applyQuaternion(root.quaternion);
    for (const arm of arms) {
      const { side, upper, forearm, hand, armLength, forearmLength } = arm;
      const sign = side === "Left" ? 1 : -1;
      const reachCycle = Math.sin(phase + (sign > 0 ? 0 : Math.PI));
      const shoulder = upper.getWorldPosition(new T.Vector3());
      const reach = posture === "brace" ? 0.18 : 0.26 + 0.11 * reachCycle;
      const vertical =
        posture === "brace"
          ? -0.22 + 0.06 * reachCycle
          : -0.38 + grade * 0.28 + 0.12 * reachCycle;
      const direction =
        contact?.(
          side,
          shoulder,
          forward,
          right,
          armLength + forearmLength,
        )?.sub(shoulder) ??
        new T.Vector3(0, vertical, 0)
          .addScaledVector(forward, reach)
          .addScaledVector(right, sign * 0.045);
      const min = Math.abs(armLength - forearmLength) + .008;
      const max = armLength + forearmLength - .004;
      const length = T.MathUtils.clamp(direction.length(), min, max);
      direction.normalize();
      const bendHint = new T.Vector3(0, -1, 0)
        .addScaledVector(right, sign * 0.22)
        .addScaledVector(forward, -0.12);
      bendHint.addScaledVector(direction, -bendHint.dot(direction)).normalize();
      const along =
        (armLength ** 2 + length ** 2 - forearmLength ** 2) / (2 * length);
      const elbow = shoulder
        .clone()
        .addScaledVector(direction, along)
        .addScaledVector(
          bendHint,
          Math.sqrt(Math.max(0, armLength ** 2 - along ** 2)),
        );
      const wrist = shoulder.clone().addScaledVector(direction, length);
      const upperAxis = elbow.clone().sub(shoulder);
      const lowerAxis = wrist.sub(elbow);
      const bend = new T.Vector3()
        .crossVectors(upperAxis, lowerAxis)
        .normalize();
      orient(upper, limbFrame(upperAxis, bend).multiply(arm.upperOffset));
      const lowerFrame = limbFrame(lowerAxis, bend);
      orient(forearm, lowerFrame.clone().multiply(arm.lowerOffset));
      orient(hand, lowerFrame.multiply(arm.handOffset));
    }
  };
}
