import * as T from '../vendor/three.module.js';
const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
// Calibrate the longitudinal and hinge axes from this mesh's actual bind pose.
// A bone is oriented from a complete frame, not an unconstrained direction delta.
function frame(direction,normal){const y=direction.clone().normalize(),x=normal.clone().addScaledVector(y,-normal.dot(y)).normalize(),z=V().crossVectors(x,y).normalize();return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));}
export function createTrekkingArmRig(root,bones){
 root.updateMatrixWorld(true);const bind={};
 for(const side of ['Left','Right']){const a=bones[side+'Arm'],b=bones[side+'ForeArm'],h=bones[side+'Hand'],pa=a.getWorldPosition(V()),pb=b.getWorldPosition(V()),ph=h.getWorldPosition(V()),upper=pb.clone().sub(pa),lower=ph.clone().sub(pb),normal=V().crossVectors(upper,lower).normalize(),uf=frame(upper,normal),lf=frame(lower,normal);bind[side]={upperLength:upper.length(),lowerLength:lower.length(),upperOffset:uf.invert().multiply(a.getWorldQuaternion(Q())),lowerOffset:lf.clone().invert().multiply(b.getWorldQuaternion(Q())),handOffset:lf.clone().invert().multiply(h.getWorldQuaternion(Q()))};}
 function rotate(b,q){b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(q)).normalize();b.updateWorldMatrix(false,true);}
 return {solve(side,target,forward,right){const ref=bind[side],a=bones[side+'Arm'],b=bones[side+'ForeArm'],h=bones[side+'Hand'],shoulder=a.getWorldPosition(V()),direction=target.clone().sub(shoulder),u=ref.upperLength,v=ref.lowerLength;
  // Keep an elbow bend and avoid the straight-arm pole singularity.
  const minFlex=T.MathUtils.degToRad(30),maxFlex=T.MathUtils.degToRad(120),minReach=Math.sqrt(u*u+v*v+2*u*v*Math.cos(maxFlex)),maxReach=Math.sqrt(u*u+v*v+2*u*v*Math.cos(minFlex)),reach=T.MathUtils.clamp(direction.length(),minReach,maxReach);direction.normalize();
  // Elbows hang down near the ribs, with a small outward clearance for the pack.
  const sign=side==='Left'?1:-1,hint=new T.Vector3(0,-1,0).addScaledVector(right,sign*.13).addScaledVector(forward,-.10);hint.addScaledVector(direction,-hint.dot(direction)).normalize();
  const along=(u*u+reach*reach-v*v)/(2*reach),elbow=shoulder.clone().addScaledVector(direction,along).addScaledVector(hint,Math.sqrt(Math.max(0,u*u-along*along))),wrist=shoulder.clone().addScaledVector(direction,reach),upper=elbow.clone().sub(shoulder),lower=wrist.clone().sub(elbow),normal=V().crossVectors(upper,lower).normalize();
  rotate(a,frame(upper,normal).multiply(ref.upperOffset));const lowerFrame=frame(lower,normal);rotate(b,lowerFrame.clone().multiply(ref.lowerOffset));rotate(h,lowerFrame.clone().multiply(ref.handOffset));
  const actual=h.getWorldPosition(V());return {wrist:actual,elbow,shoulder,flexDeg:T.MathUtils.radToDeg(Math.PI-upper.angleTo(lower.clone().negate())),reachLimited:Math.abs(reach-target.distanceTo(shoulder))>.002,errorM:actual.distanceTo(target)};
 }};
}
