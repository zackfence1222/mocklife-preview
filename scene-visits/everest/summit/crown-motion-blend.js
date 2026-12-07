import * as T from "three";

// The rope solver and the walking clip use different reference poses. Preserve
// their local bone offset briefly at release, then return fully to the walk clip.
export function createCrownMotionBlend(character) {
  const bones = [], skins = [];
  character.root.traverse(node => {
    if (node.isBone) bones.push(node);
    if (node.isSkinnedMesh) skins.push(node);
  });
  let wasRope = false;
  let transition = null;
  return function update(pose, dt) {
    const rope = pose.posture === "rope";
    if (transition?.unmodified) {
      for (let i = 0; i < bones.length; i++)
        bones[i].quaternion.copy(transition.unmodified[i]);
    }
    const releasing = wasRope && !rope;
    const before = releasing ? bones.map(b => b.quaternion.clone()) : null;
    const beforeY = character.root.position.y;
    character.update(pose, dt);
    if (releasing) {
      transition = {
        elapsed: 0,
        output: before,
        lastHeight: beforeY - pose.position.y,
      };
    }
    if (transition) {
      const a = 1 - T.MathUtils.smoothstep(transition.elapsed, 0, .36);
      const follow = a === 0 ? 1 : 1 - Math.exp(-dt / (.115*a));
      transition.unmodified = bones.map(b => b.quaternion.clone());
      for (let i = 0; i < bones.length; i++) {
        transition.output[i].slerp(bones[i].quaternion, follow);
        bones[i].quaternion.copy(transition.output[i]);
      }
      transition.lastHeight=T.MathUtils.lerp(transition.lastHeight, character.root.position.y-pose.position.y,follow);
      character.root.position.y=pose.position.y+transition.lastHeight;
      character.root.updateMatrixWorld(true);
      skins.forEach(mesh => mesh.skeleton.update());
      transition.elapsed += dt;
      if (a === 0) transition = null;
    }
    wasRope = rope;
  };
}
