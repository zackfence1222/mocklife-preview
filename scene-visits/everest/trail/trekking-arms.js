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
    const palmPoint = bones[side + "Hand_end"].getWorldPosition(new T.Vector3()).lerp(wrist, 0.65);
    const upperAxis = elbow.clone().sub(shoulder);
    const lowerAxis = wrist.clone().sub(elbow);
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
      palmOffset: palmPoint.sub(wrist).applyQuaternion(hand.getWorldQuaternion(new T.Quaternion()).invert()),
      restHandOrientation: hand.getWorldQuaternion(new T.Quaternion()),
      restHandAxis: bones[side + "Hand_end"].getWorldPosition(new T.Vector3()).sub(wrist).normalize(),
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
      const target = contact?.(
          side,
          shoulder,
          forward,
          right,
          armLength + forearmLength,
        );
      let palmRotation;
      let palmOffset;
      if (target?.grip?.strength > 0) {
        const wristAxis = target.clone().sub(shoulder).normalize();
        const wristRoll = new T.Quaternion().setFromAxisAngle(wristAxis, -sign * 0.75);
        palmRotation = wristRoll
          .multiply(new T.Quaternion().setFromUnitVectors(arm.restHandAxis, wristAxis))
          .multiply(arm.restHandOrientation);
        palmOffset = arm.palmOffset.clone().applyQuaternion(palmRotation);
      }
      const direction = target?.clone().sub(shoulder) ??
        new T.Vector3(0, vertical, 0)
          .addScaledVector(forward, reach)
          .addScaledVector(right, sign * 0.045);
      if (palmOffset) direction.addScaledVector(palmOffset, -target.grip.strength);
      const min =
        posture === "rope"
          ? Math.abs(armLength - forearmLength) + 0.028
          : Math.sqrt(
              armLength ** 2 + forearmLength ** 2 - armLength * forearmLength,
            );
      const max = Math.sqrt(
        armLength ** 2 + forearmLength ** 2 + 1.73 * armLength * forearmLength,
      );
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
      const handOrientation = lowerFrame.multiply(arm.handOffset);
      if (palmRotation) handOrientation.slerp(palmRotation, target.grip.strength);
      orient(hand, handOrientation);
    }
  };
}
