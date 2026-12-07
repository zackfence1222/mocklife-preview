import * as T from 'three';
import {loadClimber} from '../trail/character.js';
import {createTrekkingArmRig} from './climb-arms.js';
import {equipClimber} from '../journey/gear.js';
import {frontWallDepth, clearKnee} from './leg-clearance.js';
const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
// Named-bone contacts follow the existing V25 procedural climb approach. The
// source model, walk/standing clip and calibrated arm solver remain in use.
export async function createClimber(scene,loadout,landingHeight,wallDepth){
 let onShelf=false;
 const base=await loadClimber(scene,(x,z)=>onShelf?landingHeight(x,z):null),root=base.root,bones={};root.traverse(o=>{if(o.isBone)bones[o.name]=o;});
 const arms=createTrekkingArmRig(root,bones),lengths={},armLengths={},faceZ=wallDepth??frontWallDepth(scene);
 for(const side of ['Left','Right'])lengths[side]=[bones[side+'UpLeg'].getWorldPosition(V()).distanceTo(bones[side+'Leg'].getWorldPosition(V())),bones[side+'Leg'].getWorldPosition(V()).distanceTo(bones[side+'Foot'].getWorldPosition(V()))];
 for(const side of ['Left','Right']){
  const shoulder=bones[side+'Arm'].getWorldPosition(V());
  const elbow=bones[side+'ForeArm'].getWorldPosition(V());
  armLengths[side]=shoulder.distanceTo(elbow)+elbow.distanceTo(bones[side+'Hand'].getWorldPosition(V()));
 }
 function orient(b,q){b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(q));b.updateWorldMatrix(false,true);}
 function aim(name,child,target){const b=bones[name],p=b.getWorldPosition(V());orient(b,Q().setFromUnitVectors(bones[child].getWorldPosition(V()).sub(p).normalize(),target.clone().sub(p).normalize()).multiply(b.getWorldQuaternion(Q())));}
 function leg(side,target,strength){
  const hip=bones[side+'UpLeg'].getWorldPosition(V());
  const footRotation=bones[side+'Foot'].getWorldQuaternion(Q()), [a,b]=lengths[side];
  const axis=target.clone().sub(hip),len=T.MathUtils.clamp(axis.length(),Math.abs(a-b)+.003,a+b-.003);
  axis.normalize();
  const along=a*T.MathUtils.clamp((a*a+len*len-b*b)/(2*a*len),-.999,.999);
  const knee=clearKnee({hip,ankle:target,centre:hip.clone().addScaledVector(axis,along),
    radius:Math.sqrt(Math.max(0,a*a-along*along)),axis,sign:side==='Left'?1:-1,faceZ,strength});
  aim(side+'UpLeg',side+'Leg',knee);
  aim(side+'Leg',side+'Foot',hip.clone().addScaledVector(axis,len));
  orient(bones[side+'Foot'],footRotation);
  return bones[side+'Foot'].getWorldPosition(V()).distanceTo(target);
 }
 let supportWeight=0;
 function loadStandingLeg(pose,strength,dt){
  const leftHeight=pose.contacts.LeftFoot[1], rightHeight=pose.contacts.RightFoot[1];
  const heightDiff=rightHeight-leftHeight;
  const lowerFoot=T.MathUtils.clamp(heightDiff/.16,-1,1);
  // As one boot rises the low boot bears the weight. When both are set,
  // transfer onto the foot just planted instead of squatting on both knees.
  const newFoot=pose.activeHand==='Right'?-1:1;
  const requested=T.MathUtils.lerp(newFoot,lowerFoot,T.MathUtils.smoothstep(Math.abs(heightDiff),.025,.13));
  supportWeight=T.MathUtils.lerp(supportWeight,requested,1-Math.exp(-dt*8));
  const weight=supportWeight*strength;
  // Raise the loaded hip, keep the chest more level than the pelvis.
  const lateralAxis=new T.Vector3(0,0,1), pitchAxis=new T.Vector3(1,0,0);
  orient(bones.Hips,Q().setFromAxisAngle(lateralAxis,weight*.11).multiply(bones.Hips.getWorldQuaternion(Q())));
  orient(bones.Spine,Q().setFromAxisAngle(pitchAxis,.31*strength).multiply(Q().setFromAxisAngle(lateralAxis,-weight*.07)).multiply(bones.Spine.getWorldQuaternion(Q())));
  const constraints=[];
  for(const side of ['Left','Right']){
   for(const [joint,tip,span] of [['Arm','Hand',armLengths[side]],['UpLeg','Foot',lengths[side][0]+lengths[side][1]]]){
    const from=bones[side+joint].getWorldPosition(V()), target=V().fromArray(pose.contacts[side+tip]);
    const reach=Math.max(span-.005,from.distanceTo(target));
    constraints.push({side,tip,from,target,reach,span});
   }
  }
  // With X/Z fixed, each planted limb allows an exact vertical interval for
  // the body. Their intersection lets the climber stand up without stretching
  // either axe or taking a boot off its original contact.
  let best=-Infinity, correction=V();
  for(let sample=0;sample<=12;sample++){
   const travel=sample/12,dx=.06*weight*(.55+.45*travel), dz=-.17*strength*travel;
   let lo=-.02,hi=.235,ideal=0;
   for(const {side,tip,from,target,reach,span} of constraints){
    const horizontal=(target.x-from.x-dx)**2+(target.z-from.z-dz)**2;
    if(horizontal>reach*reach){lo=Infinity;break;}
    const dy=target.y-from.y, limit=Math.sqrt(reach*reach-horizontal);
    lo=Math.max(lo,dy-limit);hi=Math.min(hi,dy+limit);
    if(tip==='Foot' && side===(weight>=0?'Left':'Right')){
      ideal=dy+Math.sqrt(Math.max(0,(.987*span)**2-horizontal));
    }
   }
   if(lo<=hi){
    const rise=strength*T.MathUtils.clamp(ideal,lo,hi);
    const score=rise+.25*Math.min(-dz,.10*strength);
    if(score>best){correction.set(dx,rise,dz);best=score;}
   }
  }
  root.position.add(correction);root.updateMatrixWorld(true);
 }
 const axes=[];
 for(const side of ['Left','Right']){const axe=new T.Group();const shaft=new T.Mesh(new T.CylinderGeometry(.011,.014,.40,8),new T.MeshStandardMaterial({color:0xdd9e42,roughness:.5,metalness:.35}));shaft.position.y=.16;axe.add(shaft);const steel=new T.MeshStandardMaterial({color:0x89969e,roughness:.26,metalness:.8});const pick=new T.CatmullRomCurve3([new T.Vector3(0,.35,-.045),new T.Vector3(0,.385,.025),new T.Vector3(0,.365,.085),new T.Vector3(0,.35,.125)]);axe.add(new T.Mesh(new T.TubeGeometry(pick,12,.009,5,false),steel));const grip=new T.Mesh(new T.CylinderGeometry(.018,.016,.105,8),new T.MeshStandardMaterial({color:0x263841,roughness:.9}));grip.position.y=.015;axe.add(grip);scene.add(axe);axes.push({side,axe});}
 function equip(value){equipClimber(T,root,value);root.traverse(o=>{if(o.userData.appearanceSlot==='iceTool')o.visible=false;});}
 equip(loadout);
 let report={}, idleRotations;
 return {root,equip,update(pose,dt){
  const position=new T.Vector3(...pose.position);
  const settle=pose.phase==='mantle'?T.MathUtils.smoothstep(pose.mantle,.73,.985):0;
  onShelf=settle>0;
  base.update({position,facing:0,speed:0,grounded:onShelf},dt);
  const settledLegs=new Map();
  if(onShelf){
   for(const [name,bone] of Object.entries(bones))if(/(UpLeg|Leg|Foot|Toe)/.test(name))settledLegs.set(bone,bone.quaternion.clone());
   // The generic trek solver keeps clearance for walking over rough terrain.
   // Settle these stationary crampon tips onto their measured contact surface.
   root.position.y=T.MathUtils.lerp(position.y,root.position.y-.013,settle);
  }
  idleRotations ??= Object.values(bones).map(bone=>[bone,bone.quaternion.clone()]);
  for(const [bone,rotation] of idleRotations)bone.quaternion.copy(rotation);
  root.updateMatrixWorld(true);
  const handErrors={},footErrors={};
  if(!pose.standing){
   // Reach to fixed wall-space targets; the calibrated arm solver operates on
   // original named bones. The torso leans toward the ice during weight transfer.
   const lean=pose.phase==='mantle'?.13*Math.sin(Math.PI*pose.mantle):0;
   bones.Spine.quaternion.multiply(Q().setFromAxisAngle(new T.Vector3(1,0,0),lean));root.updateMatrixWorld(true);
   const wallStrength=pose.phase==='mantle'?1-T.MathUtils.smoothstep(pose.mantle,.625,.73):1;
   if(wallStrength) loadStandingLeg(pose,wallStrength,dt);
   if(!pose.releaseHands||pose.phase==='mantle')arms(0,0,'climb',side=>new T.Vector3(...pose.contacts[side+'Hand']));
   for(const side of ['Left','Right'])footErrors[side]=leg(side,new T.Vector3(...pose.contacts[side+'Foot']),wallStrength);
  }
  if(pose.phase==='mantle'){
   
   const lowerHands=T.MathUtils.smoothstep(pose.mantle,.28,.68);
   for(const [bone,rotation] of idleRotations){
    const arm=/(Shoulder|Arm|Hand|Thumb|Index|Middle|Ring|Pinky)/.test(bone.name);
    bone.quaternion.slerp(settledLegs.get(bone)??rotation,arm?lowerHands:settle);
   }
  }
  root.updateMatrixWorld(true);root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});
  for(const {side,axe} of axes){axe.visible=!pose.standing&&!pose.releaseHands&&pose.phase!=='mantle';axe.position.copy(bones[side+'Hand'].getWorldPosition(V()));if(!pose.releaseHands)handErrors[side]=axe.position.distanceTo(new T.Vector3(...pose.contacts[side+'Hand']));}
  report={handTargetErrorsM:handErrors,footTargetErrorsM:footErrors,phase:pose.phase,contacts:pose.contacts,landed:pose.landed};
 },harness(){return bones.Hips.getWorldPosition(V());},stats(){return {model:'shared/climber-web.glb',pose:'rule-driven fixed wall contacts',...base.stats(),...report};}};
}
