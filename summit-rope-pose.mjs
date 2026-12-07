// A short backward step makes room for one knee. Torso and boot targets are
// measured in metres on the same snow as the capsule. The glove can stop at its
// reach limit without folding the pelvis or forcing the planted knee sideways.
export function createSummitRopePose(T, {bones, root, height, arms, leg, worldRotation}) {
  const sides = ['Left','Right'];
  const vector = () => new T.Vector3();
  const position = bone => bone.getWorldPosition(vector());
  const rotation = bone => bone.getWorldQuaternion(new T.Quaternion());
  const up = new T.Vector3(0,1,0), zero = new T.Vector3(), target = new T.Vector3();
  let amount = 0, gripSide = null, surfaceY = 0;

  function update(player, dt) {
    const grip = player.snowRopeGrip;
    if (!grip && !amount) return null;
    if (grip) target.copy(grip);
    amount = T.MathUtils.clamp(amount + dt * (grip ? 1/.72 : -1/.62), 0, 1);
    if (!amount) {gripSide = null; return null;}
    const step = T.MathUtils.smoothstep(amount, 0, .71);
    const bend = T.MathUtils.smoothstep(amount, .10, 1);
    const handsAtKnee = T.MathUtils.smoothstep(amount, .20, .95);
    const forward = new T.Vector3(0,0,1).applyQuaternion(root.quaternion);
    const right = new T.Vector3(1,0,0).applyQuaternion(root.quaternion);
    const feet = {}, freeHands = {};
    for (const side of sides) {
      feet[side] = position(bones[side+'Foot']);
      freeHands[side] = position(bones[side+'Hand']);
    }
    if (!gripSide) {
      gripSide = freeHands.Left.distanceToSquared(target) < freeHands.Right.distanceToSquared(target) ? 'Left' : 'Right';
      surfaceY = target.y;
    }
    const lead = gripSide === 'Left' ? 'Right' : 'Left';
    const sign = gripSide === 'Left' ? 1 : -1;
    const rearBoot = bones[gripSide+'Foot'], rearQ = rotation(rearBoot);
    const oldAnkle = feet[gripSide], ankle = oldAnkle.clone();
    const toeOffset = position(bones[gripSide+'ToeBase']).sub(oldAnkle);
    const bootPitch = new T.Quaternion().setFromAxisAngle(right, .52*bend);
    const forwardDistance = target.clone().sub(player.position).dot(forward);
    const backStep = T.MathUtils.clamp(.69-.32*forwardDistance,.43,.63);
    ankle.addScaledVector(forward, -backStep*step).addScaledVector(right, -.065*sign*step);
    ankle.y += height(ankle.x, ankle.z) - height(oldAnkle.x, oldAnkle.z);
    ankle.y += .065*Math.sin(Math.PI*step) + toeOffset.y-toeOffset.clone().applyQuaternion(bootPitch).y;

    const hip = position(bones.Hips), standingHipY = hip.y;
    const shift = T.MathUtils.clamp(forwardDistance-.52, -.23, .16);
    hip.addScaledVector(forward, shift*bend).addScaledVector(right, -.08*sign*bend);
    const kneeGround = height(hip.x, hip.z);
    const lifted = T.MathUtils.clamp(target.y-surfaceY,0,.16);
    const seat = T.MathUtils.clamp(surfaceY+.39, kneeGround+.35, kneeGround+.49) + .72*lifted;
    hip.y = T.MathUtils.lerp(hip.y, seat, bend);
    bones.Hips.position.copy(bones.Hips.parent.worldToLocal(hip));root.updateMatrixWorld(true);
    // The pack follows a single hip hinge with a small lumbar curve. The neck
    // looks toward the rope without curling the helmet down between the boots.
    for (const [joint, pitch] of [['Hips',.95-.48*lifted],['Spine',.28],['Spine1',.12],['Spine2',.055],['Neck',-.49],['Head',-.20]]) {
      const bone=bones[joint];
      worldRotation(bone,new T.Quaternion().setFromAxisAngle(right,pitch*bend).multiply(rotation(bone)));
    }
    worldRotation(bones.Spine,new T.Quaternion().setFromAxisAngle(forward,-sign*.15*bend).multiply(rotation(bones.Spine)));
    const knees = {}, footErrors = {};
    for (const side of sides) {
      const rear = side === gripSide;
      const boot = rear ? ankle : feet[side];
      const kneeAim = boot.clone().addScaledVector(forward, rear ? .35 : .15);
      kneeAim.y = height(kneeAim.x,kneeAim.z) + (rear ? .10 : .40);
      // At full kneel each knee has its own vertical bending plane through
      // its ankle, even when the thigh/ankle axis points nearly forward.
      const aim = kneeAim.sub(position(bones[side+'UpLeg']));
      const pole=forward.clone().lerp(aim.normalize(), bend);
      const bootQ=rear ? bootPitch.clone().multiply(rearQ) : rotation(bones[side+'Foot']);
      footErrors[side]=leg(side,boot,pole,zero,true);
      // A sloped surface may intercept the rear shin on one side of the
      // two-bone hinge circle. Raise the knee on that circle, keeping the
      // actual sole and both bone lengths. Prefer the original knee plane.
      if(rear && bend>.12){
        const top=position(bones[side+'UpLeg']), axis=boot.clone().sub(top).normalize();
        const knee=position(bones[side+'Leg']), base=top.clone().addScaledVector(axis,knee.clone().sub(top).dot(axis));
        const radial=knee.clone().sub(base), radius=radial.length();
        const upward=up.clone().addScaledVector(axis,-axis.y).normalize();
        const across=vector().crossVectors(axis,upward).normalize();
        if(across.dot(radial)<0)across.negate();
        let actual=knee;
        for(let i=0;i<3;i++){
          const minimum=height(actual.x,actual.z)+.078;
          if(actual.y>=minimum-.003 || radius*upward.y<.001)break;
          const latitude=T.MathUtils.clamp((minimum-base.y)/(radius*upward.y),-1,1);
          const supported=upward.clone().multiplyScalar(latitude).addScaledVector(across,Math.sqrt(1-latitude*latitude));
          footErrors[side]=leg(side,boot,supported,zero,true);
          actual=position(bones[side+'Leg']);
        }
      }
      worldRotation(bones[side+'Foot'],bootQ);
      knees[side]=position(bones[side+'Leg']);
    }
    const brace = knees[lead].clone().addScaledVector(up,.10).addScaledVector(forward,-.035);
    arms.solve(lead,freeHands[lead].lerp(brace,handsAtKnee),forward,right);
    const wrist = bones[gripSide+'Hand'];
    const knuckle = bones[gripSide+'HandMiddle1'] || bones[gripSide+'HandIndex1'] || bones[gripSide+'Hand_end'];
    const palmPosition=()=>{const p=position(wrist);return knuckle?p.lerp(position(knuckle),.78):p;};
    const gloveTarget=freeHands[gripSide].lerp(target,handsAtKnee), wristTarget=gloveTarget.clone();
    for(let i=0;i<3;i++){
      arms.solve(gripSide,wristTarget,forward,right);
      wristTarget.copy(gloveTarget).sub(palmPosition().sub(position(wrist)));
    }
    root.updateMatrixWorld(true);root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});
    const palm=palmPosition(), head=position(bones.Head);
    return {
      hipLoweringM:standingHipY-position(bones.Hips).y,
      ropePose:{
        gripSide,target:target.toArray(),palm:palm.toArray(),handErrorM:palm.distanceTo(target),footErrors,
        amount,headAboveSnowM:head.y-height(head.x,head.z),
        kneeClearanceM:Object.fromEntries(sides.map(s=>[s,knees[s].y-height(knees[s].x,knees[s].z)])),
        kneeWidthM:Math.abs(knees.Left.clone().sub(knees.Right).dot(right))
      }
    };
  }
  return {update};
}
